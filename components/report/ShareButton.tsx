"use client";

import { useState } from "react";

export default function ShareButton({ reportId, dark = true }: { reportId: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      const url = `${window.location.origin}/r/${reportId}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={copy}
        className={`inline-flex items-center gap-2 rounded-lg border bg-transparent px-3.5 py-2 text-[13.5px] font-medium transition-colors ${dark ? "border-[#3a4032] text-paper hover:border-[#5a6350]" : "border-line-strong text-ink hover:border-brand hover:text-brand"}`}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 10.5l1.5-1.5M9.5 5.5L11 4M7 12l-1.5 1.5a2.5 2.5 0 01-3.5-3.5L3.5 8.5M9 4l1.5-1.5a2.5 2.5 0 013.5 3.5L12.5 7.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        {copied ? "Link copied!" : "Copy shareable link"}
      </button>
      <span className={`text-[12px] ${dark ? "text-[#8b877d]" : "text-ink-faint"}`}>Public page — no email or company shown</span>
      <span aria-live="polite" className="sr-only">{copied ? "Link copied to clipboard" : ""}</span>
    </div>
  );
}
