import { prisma } from "./db.js";
import { getClientIp } from "./client-ip.js";
import {
  generateCustomerSessionToken,
  hashCustomerSessionToken
} from "./customer-otp.js";

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export async function createCustomerSession(customer, req) {
  const token = generateCustomerSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const clientIp = getClientIp(req);

  const session = await prisma.customerSession.create({
    data: {
      tokenHash: hashCustomerSessionToken(token),
      customerId: customer.id,
      expiresAt,
      userAgent: req.get("user-agent")?.slice(0, 500) || null,
      ipAddress: clientIp === "unknown" ? null : clientIp
    }
  });

  return {
    token,
    expiresAt: session.expiresAt
  };
}

export async function requireCustomerAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) {
      return res.status(401).json({ message: "ورود به حساب مشتری لازم است." });
    }

    const tokenHash = hashCustomerSessionToken(token);
    const session = await prisma.customerSession.findUnique({
      where: { tokenHash },
      include: { customer: true }
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      !session.customer.isActive ||
      !session.customer.mobileVerifiedAt
    ) {
      return res.status(401).json({ message: "نشست مشتری معتبر نیست یا منقضی شده است." });
    }

    req.customer = session.customer;
    req.customerSession = session;
    next();
  } catch (error) {
    next(error);
  }
}


export async function optionalCustomerAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return next();
    const tokenHash = hashCustomerSessionToken(token);
    const session = await prisma.customerSession.findUnique({
      where: { tokenHash }, include: { customer: true }
    });
    if (session && !session.revokedAt && session.expiresAt > new Date() &&
        session.customer.isActive && session.customer.mobileVerifiedAt) {
      req.customer = session.customer;
      req.customerSession = session;
    }
    return next();
  } catch (error) { return next(error); }
}

export async function revokeCustomerSession(sessionId) {
  await prisma.customerSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() }
  });
}
