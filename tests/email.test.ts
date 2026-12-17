import { afterEach, describe, expect, it, vi } from "vitest";
import { reportEmailHtml, sendReportEmail } from "@/lib/server/email";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("transactional report email", () => {
  it("does not attempt delivery without a configured key", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await sendReportEmail({ to: "owner@example.test", reportUrl: "https://example.test/r/a", savingsLine: "$10" })).toEqual({ sent: false, transport: "noop" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the report using the configured sender and marks API errors as unsent", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubEnv("EMAIL_FROM", "Downshift <onboarding@resend.dev>");
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response("{}", { status: 200 })).mockResolvedValueOnce(new Response("{}", { status: 403 }));
    vi.stubGlobal("fetch", fetchMock);
    const args = { to: "owner@example.test", reportUrl: "https://example.test/r/a", savingsLine: "$10" };
    expect(await sendReportEmail(args)).toEqual({ sent: true, transport: "resend" });
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(request.body)).toMatchObject({ from: "Downshift <onboarding@resend.dev>", to: [args.to], subject: "Your Downshift LLM cost report" });
    expect(await sendReportEmail(args)).toEqual({ sent: false, transport: "resend" });
  });

  it("escapes the savings line in the HTML email", () => {
    const html = reportEmailHtml("https://example.test/r/a", '<script>alert("x")</script>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
