// Parse JSON while bounding bytes actually read, including chunked requests.
export class RequestTooLarge extends Error {}

export async function readJsonLimited(req: Request, maxBytes = 32 * 1024): Promise<unknown> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new RequestTooLarge();
  if (!req.body) throw new SyntaxError("Empty request body");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) { await reader.cancel(); throw new RequestTooLarge(); }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const data = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data));
}

// Do not use request Host / forwarded headers to build links in outgoing emails.
export function emailReportUrl(path: string, requestUrl: string): string {
  if (!/^\/r\/[a-z2-9]{10}$/.test(path)) throw new Error("Invalid report path");
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (!configured && process.env.NODE_ENV === "production") throw new Error("Public site URL not configured");
  const origin = new URL(configured || requestUrl);
  if (origin.username || origin.password || !["http:", "https:"].includes(origin.protocol)) throw new Error("Invalid site URL");
  if (process.env.NODE_ENV === "production" && origin.protocol !== "https:") throw new Error("HTTPS required");
  return new URL(path, origin.origin).toString();
}
