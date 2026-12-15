import type { LeverId, LeverTotal } from "@/lib/engine";
import { formatUsd } from "@/lib/engine";

export const LEVER_COLORS: Record<LeverId, string> = {
  downgrade: "#0e5a3a",
  routing: "#149a5c",
  caching: "#5fb98a",
  batch: "#9d8ee0",
  committed: "#c98a2e",
};

/** Horizontal bars: contribution of each lever to monthly savings. */
export function LeverBarChart({ totals }: { totals: LeverTotal[] }) {
  const max = Math.max(...totals.map((t) => t.saving), 1);
  const total = totals.reduce((a, t) => a + t.saving, 0);
  return (
    <figure className="mt-6" role="img" aria-label={`Lever contributions: ${totals.map((t) => `${t.label} ${formatUsd(t.saving)}`).join(", ")}`}>
      <div className="space-y-3">
        {totals.map((t) => {
          const pct = total > 0 ? (t.saving / total) * 100 : 0;
          return (
            <div key={t.lever} className="grid grid-cols-[130px_1fr_86px] sm:grid-cols-[190px_1fr_100px] items-center gap-3">
              <span className="text-[12.5px] sm:text-[13.5px] font-medium text-ink-soft truncate">{t.label.replace("Meterline committed capacity (−20%)", "Committed capacity").replace("(−20%)", "(−20%)")}</span>
              <div className="relative h-6 rounded-md bg-paper border border-line overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded-sm"
                  style={{ width: `${Math.max((t.saving / max) * 100, t.saving > 0.005 ? 2 : 0)}%`, background: LEVER_COLORS[t.lever] }}
                />
              </div>
              <span className="tabular text-right text-[13.5px] font-semibold text-ink">
                {t.saving > 0.005 ? formatUsd(t.saving) : "—"}
                <span className="block text-[10.5px] font-normal text-ink-faint">{pct >= 0.5 ? `${Math.round(pct)}% of total` : ""}</span>
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="mt-3 text-right text-[12px] text-ink-faint">
        Total <span className="tabular font-semibold text-ink">{formatUsd(total)}</span>/mo
      </figcaption>
    </figure>
  );
}
