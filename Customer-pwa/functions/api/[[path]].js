const API_ORIGIN = "https://radin-store.onrender.com";

export async function onRequest({ request }) {
  const incoming = new URL(request.url);

  if (incoming.pathname !== "/api" && !incoming.pathname.startsWith("/api/")) {
    return new Response("Not found", { status: 404 });
  }

  const upstream = new URL(API_ORIGIN);
  const apiPath = incoming.pathname.slice(4);
  upstream.pathname = apiPath || "/";
  upstream.search = incoming.search;

  const headers = new Headers(request.headers);
  headers.delete("host");

  // Cloudflare overwrites this reserved header on inbound requests.
  // Forward only the value supplied by the Cloudflare edge, never a browser-provided IP.
  const clientIp = request.headers.get("cf-connecting-ip");
  if (clientIp) headers.set("cf-connecting-ip", clientIp);
  else headers.delete("cf-connecting-ip");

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
