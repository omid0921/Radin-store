const API_ORIGIN = "https://radin-store.onrender.com";

export async function onRequest({ request, env }) {
  const incoming = new URL(request.url);

  if (incoming.pathname !== "/api" && !incoming.pathname.startsWith("/api/")) {
    return new Response("Not found", { status: 404 });
  }

  const proxySecret = String(env?.RADIN_PAGES_PROXY_SECRET || "").trim();
  if (!proxySecret) {
    return new Response(
      JSON.stringify({ message: "درگاه امن ارتباط با سرور هنوز تنظیم نشده است." }),
      { status: 503, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }
    );
  }

  const upstream = new URL(API_ORIGIN);
  const apiPath = incoming.pathname.slice(4);
  upstream.pathname = apiPath || "/";
  upstream.search = incoming.search;

  const headers = new Headers(request.headers);
  headers.delete("host");

  // This Pages Function runs at Cloudflare's edge. Forward the edge-provided
  // visitor IP only; never trust a value supplied directly by the browser.
  const clientIp = request.headers.get("cf-connecting-ip");
  if (clientIp) headers.set("cf-connecting-ip", clientIp);
  else headers.delete("cf-connecting-ip");

  // Location metadata must come from Cloudflare's trusted request.cf object,
  // never from browser-supplied headers.
  const country = String(request.cf?.country || "").toUpperCase();
  if (/^[A-Z]{2}$/.test(country)) headers.set("cf-ipcountry", country);
  else headers.delete("cf-ipcountry");

  const city = String(request.cf?.city || "").trim().slice(0, 120);
  if (city) headers.set("cf-ipcity", encodeURIComponent(city));
  else headers.delete("cf-ipcity");

  headers.set("x-radin-pages-proxy-secret", proxySecret);

  const init = {
    method: request.method,
    headers,
    redirect: "manual"
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  }

  const upstreamResponse = await fetch(new Request(upstream.toString(), init));
  const responseHeaders = new Headers(upstreamResponse.headers);
  responseHeaders.set("Cache-Control", "no-store");

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders
  });
}
