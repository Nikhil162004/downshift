import { afterEach, describe, expect, it, vi } from "vitest";
import { emailReportUrl, readJsonLimited, RequestTooLarge } from "@/lib/server/request";
import { reportEmailHtml } from "@/lib/server/email";

afterEach(() => vi.unstubAllEnvs());
describe("request and email security", () => {
  it("accepts small valid JSON and rejects malformed JSON", async () => {
    expect(await readJsonLimited(new Request("https://example.test", { method: "POST", body: '{"x":1}' }))).toEqual({ x: 1 });
    await expect(readJsonLimited(new Request("https://example.test", { method: "POST", body: "{" }))).rejects.toThrow();
  });
  it("rejects large payloads even without a Content-Length header", async () => {
    const req = new Request("https://example.test", { method: "POST", body: JSON.stringify({ x: "x".repeat(40000) }) });
    expect(req.headers.has("content-length")).toBe(false);
    await expect(readJsonLimited(req)).rejects.toBeInstanceOf(RequestTooLarge);
  });
  it("rejects a declared oversized content length", async () => {
    const req = new Request("https://example.test", { method: "POST", headers: { "content-length": "999999" }, body: "{}" });
    await expect(readJsonLimited(req)).rejects.toBeInstanceOf(RequestTooLarge);
  });
  it("uses the configured site origin, never the incoming host", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://downshift.example.test");
    expect(emailReportUrl("/r/abcdefghij", "https://attacker.example.test/api/leads")).toBe("https://downshift.example.test/r/abcdefghij");
  });
  it("fails closed without a safe production origin", () => {
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(() => emailReportUrl("/r/abcdefghij", "https://attacker.example.test")).toThrow();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://example.test");
    expect(() => emailReportUrl("/r/abcdefghij", "https://example.test")).toThrow();
  });
  it("escapes injected attribute characters in email links", () => {
    const html = reportEmailHtml('https://example.test/" onmouseover="x', "ok");
    expect(html).not.toContain('href="https://example.test/" onmouseover=');
    expect(html).toContain("&quot;");
  });
});
