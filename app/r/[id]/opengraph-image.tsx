import { ImageResponse } from "next/og";
import { analyzeWorkload, formatUsd } from "@/lib/engine";
import { DEMO_LINES } from "@/lib/demo";
import { getStore, isValidReportId } from "@/lib/server/report-store";

export const alt = "Downshift LLM savings report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Dynamically generated OG image per report — the growth loop. Shows the
 * savings figure, current → optimised spend, and never any PII (the stored
 * report only holds workload lines).
 */
export default async function OgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let lines = null;
  if (id === "demo") lines = DEMO_LINES;
  else if (isValidReportId(id)) lines = (await getStore().getReport(id))?.lines ?? null;

  let headline = "What should your LLM bill be?";
  let sub = "Free, defensible savings report for LLM API spend.";
  let now = "";
  let next = "";
  let save = "";

  if (lines) {
    try {
      const r = analyzeWorkload(lines);
      now = formatUsd(r.currentMonthlyCost, { cents: false });
      next = formatUsd(r.optimizedMonthlyCost, { cents: false });
      save = `${formatUsd(r.monthlySavings, { cents: false })}/mo`;
      headline = `${formatUsd(r.annualSavings, { cents: false })} a year left on the table`;
      sub =
        r.band === "efficient"
          ? "Already lean — the honest verdict from Downshift."
          : "Found with official list prices · 5 levers · no double-counting";
    } catch {
      /* fall through to generic card */
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#12140f",
          color: "#f5f2ea",
          fontFamily: "sans-serif",
          backgroundImage: "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {/* Same mark as the app header, drawn as SVG: Satori has no glyph for
              "⇣" and tries (and fails) to fetch a dynamic font for it. */}
          <svg width="42" height="42" viewBox="0 0 26 26">
            <rect x="1" y="1" width="24" height="24" rx="6" fill="#0e5a3a" />
            <path d="M6 8.5h5.2l3.8 5.2 3.8-5.2H21" fill="none" stroke="#f5f2ea" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M6 17.5h5.2" fill="none" stroke="#149a5c" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M14.5 17.5H20" fill="none" stroke="#f5f2ea" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
          <div style={{ fontSize: 30, fontWeight: 600 }}>Downshift</div>
          <div style={{ fontSize: 18, color: "#8b877d", marginLeft: 8 }}>by Meterline</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {save && (
            <div style={{ fontSize: 26, color: "#8fd3ab", letterSpacing: 4, textTransform: "uppercase" }}>
              LLM SAVINGS REPORT
            </div>
          )}
          <div style={{ fontSize: save ? 96 : 76, fontWeight: 700, lineHeight: 1.02, maxWidth: 1000, letterSpacing: -2 }}>
            {save ? `${save} saved` : headline}
          </div>
          {save && (
            <div style={{ display: "flex", fontSize: 36, color: "#c9c5ba", fontWeight: 400 }}>
              {now}/mo today → {next}/mo optimised
            </div>
          )}
          <div style={{ fontSize: 24, color: "#8b877d", maxWidth: 900 }}>{sub}</div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22 }}>
          <div style={{ color: "#8b877d" }}>downshift — free LLM cost audit, no login</div>
          <div style={{ height: 10, width: 300, borderRadius: 5, background: "#2c3026", display: "flex" }}>
            <div style={{ height: 10, width: 240, borderRadius: 5, background: "#149a5c" }} />
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
