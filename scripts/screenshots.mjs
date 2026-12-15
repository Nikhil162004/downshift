// Capture README screenshots (desktop 1440 + mobile 390) from a running server.
// Usage: node scripts/screenshots.mjs [baseUrl]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = "docs/screenshots";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

async function shot(page, name, { fullPage = false } = {}) {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  console.log("saved", name);
}

// ── Desktop ──────────────────────────────────────────────────────────────
const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await desktop.goto(`${BASE}/`, { waitUntil: "networkidle" });
await shot(desktop, "01-landing-hero");

await desktop.goto(`${BASE}/analyze`, { waitUntil: "networkidle" });
// Fill a line via the form controls to show the live estimate
await desktop.fill("#description", "We run a support bot on GPT-6.3 Astra, about 40k chats a month. Long system prompt (~2,000 tokens) plus 500 tokens of user text, 300-token replies. Good enough is fine. About 70% of input is the same system prompt. Also a nightly job tagging 200,000 tickets on GPT-6.1 Terra, 600 tokens in / 50 out, can wait 24h.");
await desktop.fill("input[id$='-rpm']", "40000");
await desktop.fill("input[id$='-in']", "2500");
await desktop.fill("input[id$='-out']", "300");
await desktop.locator("input[type='range']").first().fill("70");
await shot(desktop, "02-analyze-form", { fullPage: true });

await desktop.goto(`${BASE}/r/demo`, { waitUntil: "networkidle" });
await shot(desktop, "03-report-hero");
await shot(desktop, "04-report-full", { fullPage: true });

// open per-line details for one line to show the step-by-step waterfall
const summary = desktop.locator("details summary").first();
if (await summary.count()) {
  await summary.click();
  await shot(desktop, "05-report-steps");
}

// ── Mobile ───────────────────────────────────────────────────────────────
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
await mobile.goto(`${BASE}/`, { waitUntil: "networkidle" });
await shot(mobile, "06-mobile-landing");
await mobile.goto(`${BASE}/r/demo`, { waitUntil: "networkidle" });
await shot(mobile, "07-mobile-report");

// ── Long input for the intake screenshot is captured by the flows above ──
await browser.close();
console.log("done");
