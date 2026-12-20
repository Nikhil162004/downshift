/**
 * Transactional email for the lead form.
 *
 * Driver by env:
 *   RESEND_API_KEY  → Resend HTTP API (free tier: 100 emails/day, no SDK needed)
 *   otherwise       → "noop": the lead is stored and we log a line; the UI still
 *                     shows the report link so nobody is blocked by missing SMTP.
 */

export interface EmailResult {
  sent: boolean;
  transport: "resend" | "brevo" | "noop";
}

export async function sendReportEmail(args: {
  to: string;
  reportUrl: string;
  savingsLine: string;
  unsubscribeish?: boolean;
}): Promise<EmailResult> {
  const brevoKey = process.env.BREVO_API_KEY;
  const brevoFrom = process.env.BREVO_FROM_EMAIL;
  if (brevoKey && brevoFrom) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": brevoKey, "content-type": "application/json" },
      body: JSON.stringify({ sender: { name: "Downshift", email: brevoFrom },
        to: [{ email: args.to }], subject: "Your Downshift LLM cost report",
        htmlContent: reportEmailHtml(args.reportUrl, args.savingsLine),
        textContent: `Your LLM cost report is ready: ${args.reportUrl}\n\n${args.savingsLine}` }),
    });
    return { sent: res.ok, transport: "brevo" };
  }
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "Downshift <reports@downshift.example>";
  if (!apiKey) {
    console.info(`[email:noop] would send report to ${args.to}: ${args.reportUrl}`);
    return { sent: false, transport: "noop" };
  }
  const html = reportEmailHtml(args.reportUrl, args.savingsLine);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [args.to],
      subject: "Your Downshift LLM cost report",
      html,
      text: `Your LLM cost report is ready: ${args.reportUrl}\n\n${args.savingsLine}\n\n— Downshift, by Meterline`,
    }),
  });
  return { sent: res.ok, transport: "resend" };
}

export function reportEmailHtml(reportUrl: string, savingsLine: string): string {
  return `<!doctype html>
<html><body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f6f7f9;margin:0;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:28px">
    <p style="margin:0 0 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6b7280">Downshift · by Meterline</p>
    <h1 style="margin:0 0 12px;font-size:22px;color:#111827">Your LLM cost report is ready</h1>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#374151">${escapeHtml(savingsLine)}</p>
    <a href="${escapeHtml(reportUrl)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:8px">Open my report →</a>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#6b7280">Public link (shareable, no personal details):<br><a href="${escapeHtml(reportUrl)}" style="color:#2563eb">${escapeHtml(reportUrl)}</a></p>
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af">You asked us to email you this report. We won't send anything else unless you ask.</p>
  </div>
</body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
