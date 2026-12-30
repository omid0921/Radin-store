import test from "node:test";
import assert from "node:assert/strict";
import {
  hashInvoiceToken,
  registerInvoiceVerificationRoutes
} from "../src/invoice-verification.js";

const SECRET = "radin-preview-signing-secret-".padEnd(48, "x");

function fixture() {
  return {
    id: "order-test-1",
    orderNumber: "RD-TEST-1001",
    createdAt: new Date("2026-12-30T10:00:00.000Z"),
    customerName: "Private Customer",
    mobile: "09120000000",
    status: "DELIVERED",
    paymentStatus: "PAID",
    notes: "private internal note",
    totalAmount: 1250000n,
    items: [{
      id: "item-1",
      productTitle: "Phone case",
      variantTitle: "Black",
      quantity: 2,
      unitPrice: 500000n,
      lineTotal: 1000000n,
      warrantyEnabled: true,
      warrantyMonths: 12,
      warrantyStartAt: new Date("2026-12-30T10:00:00.000Z"),
      warrantyEndAt: new Date("2027-12-30T10:00:00.000Z"),
      warrantyTerms: "Private warranty details"
    }],
    invoiceVerificationTokenHash: null,
    invoiceContentHash: null,
    invoiceSnapshot: null,
    invoiceSignature: null,
    invoiceSignatureVersion: null,
    invoiceSignedAt: null,
    invoiceSignedById: null
  };
}

function response() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    set(name, value) { this.headers[name] = value; return this; },
    type(value) { this.contentType = value; return this; },
    send(value) { this.body = value; return this; }
  };
}

function register(prisma) {
  const routes = new Map();
  const app = {
    post(path, ...handlers) { routes.set("POST " + path, handlers.at(-1)); },
    get(path, ...handlers) { routes.set("GET " + path, handlers.at(-1)); }
  };
  registerInvoiceVerificationRoutes(app, {
    prisma,
    requireAuth: (_req, _res, next) => next(),
    allowRoles: () => (_req, _res, next) => next(),
    asyncRoute: (handler) => handler
  });
  return routes;
}

test("signing, admin link recovery and public QR verification preserve privacy", async () => {
  const order = fixture();
  const prisma = {
    order: {
      async findUnique({ where }) {
        if (where.id === order.id) return order;
        if (where.invoiceVerificationTokenHash === order.invoiceVerificationTokenHash) return order;
        return null;
      },
      async updateMany({ where, data }) {
        if (where.id !== order.id || order.invoiceSignature !== null) return { count: 0 };
        Object.assign(order, data);
        return { count: 1 };
      }
    }
  };
  process.env.RADIN_INVOICE_SIGNING_SECRET = SECRET;
  try {
    const routes = register(prisma);
    const signedResponse = response();
    await routes.get("POST /admin/orders/:id/invoice/sign")(
      { params: { id: order.id }, staff: { id: "staff-test-1" } },
      signedResponse
    );

    assert.equal(signedResponse.statusCode, 201);
    assert.equal(order.invoiceSignedById, "staff-test-1");
    assert.ok(order.invoiceSignature);
    assert.equal(order.invoiceVerificationTokenHash.length, 64);
    assert.ok(signedResponse.body.verificationPath.startsWith("/public/invoices/"));

    const token = signedResponse.body.verificationPath.split("/").at(-1);
    assert.equal(hashInvoiceToken(token), order.invoiceVerificationTokenHash);

    const linkResponse = response();
    await routes.get("GET /admin/orders/:id/invoice/verification-link")(
      { params: { id: order.id } },
      linkResponse
    );
    assert.equal(linkResponse.body.verificationPath, signedResponse.body.verificationPath);

    const publicResponse = response();
    await routes.get("GET /public/invoices/:token")({ params: { token } }, publicResponse);
    assert.equal(publicResponse.statusCode, 200);
    assert.equal(publicResponse.contentType, "html");
    assert.match(publicResponse.body, /امضای دیجیتال معتبر است/);
    assert.match(publicResponse.body, /Phone case/);
    assert.doesNotMatch(publicResponse.body, /Private Customer|09120000000|private internal note|Private warranty details/);
    assert.equal(publicResponse.headers["Cache-Control"], "no-store, private");
    assert.equal(publicResponse.headers["Referrer-Policy"], "no-referrer");
    assert.equal(publicResponse.headers["X-Robots-Tag"], "noindex, nofollow");
  } finally {
    delete process.env.RADIN_INVOICE_SIGNING_SECRET;
  }
});

test("a second concurrent signing attempt cannot replace the original signature", async () => {
  const order = fixture();
  const prisma = {
    order: {
      async findUnique() { return order; },
      async updateMany({ data }) {
        if (order.invoiceSignature !== null) return { count: 0 };
        Object.assign(order, data);
        return { count: 1 };
      }
    }
  };
  process.env.RADIN_INVOICE_SIGNING_SECRET = SECRET;
  try {
    const routes = register(prisma);
    const invoke = async () => {
      const res = response();
      await routes.get("POST /admin/orders/:id/invoice/sign")(
        { params: { id: order.id }, staff: { id: "staff-test" } },
        res
      );
      return res;
    };
    const [first, second] = await Promise.all([invoke(), invoke()]);
    assert.deepEqual([first.statusCode, second.statusCode].sort(), [201, 409]);
    assert.ok(order.invoiceSignature);
  } finally {
    delete process.env.RADIN_INVOICE_SIGNING_SECRET;
  }
});
