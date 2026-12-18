import {
  BaRCookie,
  BaRFinalResult,
  IBaRDispatcher,
} from "../../interfaces/IDispatcher.interface";

function serializeCookie(cookie: BaRCookie): string {
  const parts = [`${encodeURIComponent(cookie.name)}=${encodeURIComponent(cookie.value)}`];
  const opts = cookie.options;
  if (opts) {
    if (opts.maxAge !== undefined) parts.push(`Max-Age=${Math.floor(opts.maxAge)}`);
    if (opts.expires) parts.push(`Expires=${opts.expires.toUTCString()}`);
    if (opts.domain) parts.push(`Domain=${opts.domain}`);
    if (opts.path) parts.push(`Path=${opts.path}`);
    if (opts.secure) parts.push("Secure");
    if (opts.httpOnly) parts.push("HttpOnly");
    if (opts.sameSite) {
      const sameSite = opts.sameSite.charAt(0).toUpperCase() + opts.sameSite.slice(1);
      parts.push(`SameSite=${sameSite}`);
    }
  }
  return parts.join("; ");
}

export class WebDispatcher implements IBaRDispatcher {
  public dispatch(result: BaRFinalResult): Response {
    const headers = new Headers();

    for (const [key, value] of Object.entries(result.headers)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          headers.append(key, String(item));
        }
      } else {
        headers.set(key, String(value));
      }
    }

    for (const cookie of result.cookies ?? []) {
      headers.append("Set-Cookie", serializeCookie(cookie));
    }

    if (result.statusCode === 204 || result.statusCode === 304) {
      return new Response(null, { status: result.statusCode, headers });
    }

    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json; charset=utf-8");
    }

    return new Response(JSON.stringify(result.body), {
      status: result.statusCode,
      headers,
    });
  }
}
