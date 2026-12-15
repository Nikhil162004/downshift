import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { analyzeWorkload, formatUsd } from "@/lib/engine";
import { ReportView } from "@/components/report/ReportView";
import { DEMO_LINES } from "@/lib/demo";
import { getStore, isValidReportId } from "@/lib/server/report-store";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ save?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (id !== "demo" && !isValidReportId(id)) return { title: "Report not found" };
  const stored = id === "demo" ? { lines: DEMO_LINES } : await getStore().getReport(id);
  if (!stored) return { title: "Report not found" };

  const report = analyzeWorkload(stored.lines);
  const title =
    report.band === "efficient"
      ? `Already lean: LLM spend report — ${formatUsd(report.monthlySavings)}/mo left to save`
      : `We found ${formatUsd(report.monthlySavings)}/mo in LLM savings (${formatUsd(report.annualSavings)}/yr)`;
  const description = `${analyzeLineCount(report.lines.length)} workload, ${formatUsd(report.currentMonthlyCost)}/mo today → ${formatUsd(report.optimizedMonthlyCost)}/mo optimised. Deterministic math on official prices, checked 15 Dec 2026.`;
  const og = `/r/${id}/opengraph-image`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: og, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [og],
    },
  };
}

function analyzeLineCount(n: number) {
  return n === 1 ? "1 workload line" : `${n} workload lines`;
}

export default async function ReportPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { save } = await searchParams;

  let lines = null;
  if (id === "demo") {
    lines = DEMO_LINES;
  } else if (isValidReportId(id)) {
    const stored = await getStore().getReport(id);
    lines = stored?.lines ?? null;
  }
  if (!lines) notFound();

  let report;
  try {
    report = analyzeWorkload(lines);
  } catch {
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-[13px] font-medium text-ink-faint hover:text-brand transition-colors">
          ← Downshift home
        </Link>
        <div className="flex items-center gap-2 text-[12.5px] text-ink-faint">
          {id === "demo" && (
            <span className="rounded-full border border-line bg-card px-2.5 py-1 text-[11.5px] font-medium uppercase tracking-wide">
              Sample report
            </span>
          )}
          <span>
            Report <code className="rounded bg-line/60 px-1.5 py-0.5 font-mono text-[12px]">{id}</code>
          </span>
        </div>
      </div>

      <ReportView report={report} reportId={id === "demo" ? undefined : id} lines={lines} initialSave={save === "1"} />

      <div className="mt-8 rounded-2xl border border-line bg-card p-5 text-center">
        <p className="text-[15px] text-ink-soft">
          Want numbers for <em className="font-medium text-ink">your</em> stack? It takes about a minute.
        </p>
        <Link
          href="/analyze"
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-[14.5px] font-semibold text-white hover:bg-brand-deep transition-colors"
        >
          Run my free report →
        </Link>
      </div>
    </div>
  );
}
