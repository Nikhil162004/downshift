import type { Metadata } from "next";
import Link from "next/link";
import WorkloadForm from "@/components/analyze/WorkloadForm";

export const metadata: Metadata = {
  title: "Analyze your LLM spend",
  description:
    "Describe your LLM workload in plain English or fill in the form. Get a defensible monthly savings report in about a minute. No login.",
};

export default function AnalyzePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14">
      <div className="max-w-2xl">
        <Link href="/" className="text-[13px] font-medium text-ink-faint hover:text-brand transition-colors">
          ← Back to home
        </Link>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl leading-[1.05] tracking-[-0.01em]">
          What does your LLM setup <em className="text-brand">really</em> cost?
        </h1>
        <p className="mt-4 text-[16.5px] leading-relaxed text-ink-soft">
          Start with a sentence about your workload — the reader turns it into structured lines you
          check first. Or skip it and use the form. Either way the math is identical and nothing is
          calculated until you say so.
        </p>
      </div>
      <div className="mt-8">
        <WorkloadForm />
      </div>
    </div>
  );
}
