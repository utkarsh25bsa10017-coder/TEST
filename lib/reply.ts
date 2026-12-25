import "server-only";

/** Live data is private: no browser, proxy or CDN may keep a copy. */
export const reply = (x: unknown, status = 200) =>
  new Response(typeof x === "string" ? x : JSON.stringify(x), { status, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" } });
