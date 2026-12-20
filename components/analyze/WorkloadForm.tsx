"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PROVIDERS, PROVIDER_IDS, modelsByProvider, type ModelId } from "@/lib/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES, TASK_TYPE_INFO, type TaskType } from "@/lib/tiers";
import { EXAMPLE_DESCRIPTIONS, emptyLine, workloadSchema, type WorkloadLine } from "@/lib/workload";
import { formatUsd, analyzeWorkload, formatUsdCompact } from "@/lib/engine";
import type { InferrableField } from "@/lib/intake-schema";

const STORAGE_KEY = "downshift.draft.v1";
const MAX_CHARS = 2000;

type IntakeState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "review"; questions: string[] };

interface Draft {
  lines: WorkloadLine[];
  description: string;
  inferred: Record<string, InferrableField[]>;
}

function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    const parsed = workloadSchema.safeParse({ lines: d.lines });
    if (!parsed.success) return null;
    return { lines: parsed.data.lines, description: typeof d.description === "string" ? d.description : "", inferred: d.inferred ?? {} };
  } catch {
    return null;
  }
}

function newLine(): WorkloadLine {
  return emptyLine(`line-${Math.random().toString(36).slice(2, 9)}`);
}

export default function WorkloadForm() {
  const router = useRouter();
  const [lines, setLines] = useState<WorkloadLine[]>([newLine()]);
  const [description, setDescription] = useState("");
  const [inferred, setInferred] = useState<Record<string, InferrableField[]>>({});
  const [intake, setIntake] = useState<IntakeState>({ status: "idle" });
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  // Hydrate persisted draft on mount.
  useEffect(() => {
    const d = loadDraft();
    if (d) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage is intentional
      setLines(d.lines);
      setDescription(d.description);
      setInferred(d.inferred);
    }
    setHydrated(true);
  }, []);

  // Persist to localStorage whenever the draft changes.
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, description, inferred } satisfies Draft));
    } catch {
      /* storage full or blocked — the form still works in-memory */
    }
  }, [lines, description, inferred, hydrated]);

  const validation = useMemo(() => workloadSchema.safeParse({ lines }), [lines]);
  const preview = useMemo(() => {
    try {
      return reviewConfirmed && validation.success ? analyzeWorkload(validation.data.lines) : null;
    } catch {
      return null;
    }
  }, [validation, reviewConfirmed]);

  const updateLine = useCallback((id: string, patch: Partial<WorkloadLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    setInferred((prev) => {
      if (!prev[id]) return prev;
      const next: Record<string, InferrableField[]> = { ...prev };
      for (const key of Object.keys(patch)) {
        if (next[id].includes(key as InferrableField)) {
          next[id] = next[id].filter((f) => f !== key);
          if (next[id].length === 0) delete next[id];
        }
      }
      return next;
    });
  }, []);

  const addLine = () => setLines((prev) => (prev.length >= 12 ? prev : [...prev, newLine()]));
  const removeLine = (id: string) => {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.id !== id)));
    setInferred((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  async function extractFromDescription() {
    const text = description.trim();
    if (text.length < 20) {
      setIntake({ status: "error", message: "Add a bit more detail — mention the model, volume, or what the task does." });
      return;
    }
    setReviewConfirmed(false);
    setIntake({ status: "loading" });
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ description: text }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        lines?: (Omit<WorkloadLine, "id"> & { inferredFields: InferrableField[] })[];
        questions?: string[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.lines) {
        setIntake({ status: "error", message: data.error ?? "Couldn't read that description — use the manual form below." });
        return;
      }
      const extracted: WorkloadLine[] = data.lines.map((l, i) => ({
        id: `line-${Date.now().toString(36)}-${i}`,
        name: l.name,
        model: l.model,
        requestsPerMonth: l.requestsPerMonth,
        avgInputTokens: l.avgInputTokens,
        avgOutputTokens: l.avgOutputTokens,
        task: l.task,
        quality: l.quality,
        cacheableShare: l.cacheableShare,
        batchableShare: l.batchableShare,
      }));
      const inf: Record<string, InferrableField[]> = {};
      data.lines.forEach((l, i) => {
        if (l.inferredFields && l.inferredFields.length > 0) inf[extracted[i].id] = l.inferredFields;
      });
      setLines(extracted);
      setInferred(inf);
      setIntake({ status: "review", questions: data.questions ?? [] });
      // Show the review panel and move focus to it for keyboard/screen-reader users.
      requestAnimationFrame(() => {
        editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        editorRef.current?.focus();
      });
    } catch {
      setIntake({
        status: "error",
        message: "Couldn't reach the description reader. The manual form below does the same math — nothing is blocked.",
      });
    }
  }

  async function saveReport(prefill: boolean) {
    if (!reviewConfirmed) return;
    if (!validation.success) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lines: validation.data.lines, source: Object.keys(inferred).length > 0 ? "ai" : "manual" }),
      });
      const data = (await res.json()) as { id?: string; url?: string; error?: string };
      if (!res.ok || !data.url) {
        setSaveError(data.error ?? "Couldn't save the report right now.");
        return;
      }
      const suffix = prefill ? "?save=1" : "";
      router.push(`${data.url}${suffix}`);
    } catch {
      setSaveError("Network error — try again.");
    } finally {
      setSaving(false);
    }
  }

  const inferredCount = Object.values(inferred).reduce((a, v) => a + v.length, 0);

  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-8 items-start">
      <div className="space-y-8 min-w-0">
        {/* ─────────────────── Step 1: plain-English intake ─────────────────── */}
        <section aria-labelledby="intake-heading" className="rounded-2xl border border-line bg-card p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="intake-heading" className="text-xl font-semibold tracking-tight">
                Describe your workload in plain English
              </h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">
                One or more sentences. We&apos;ll turn it into structured lines you can check and edit before any
                math runs.
              </p>
            </div>
            <span className="hidden sm:inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-ink-faint">
              <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1l1.3 3.2L10.5 5 7.3 6.3 6 9.5 4.7 6.3 1.5 5l3.2-.8L6 1z" fill="currentColor" /></svg>
              Optional · AI-assisted
            </span>
          </div>

          <label htmlFor="description" className="sr-only">
            Describe your LLM workload in plain English
          </label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, MAX_CHARS))}
            rows={5}
            placeholder="e.g. We run a support bot on GPT-6.3 Astra, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
            className="mt-4 w-full resize-y rounded-xl border border-line-strong bg-paper px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Example descriptions">
              {EXAMPLE_DESCRIPTIONS.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => setDescription(ex.text)}
                  className="rounded-full border border-line bg-paper px-3 py-1 text-[12.5px] text-ink-soft hover:border-brand hover:text-brand transition-colors"
                >
                  Try: {ex.label}
                </button>
              ))}
            </div>
            <span className="text-[12px] text-ink-faint tabular">{description.length}/{MAX_CHARS}</span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={extractFromDescription}
              disabled={intake.status === "loading"}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-[14.5px] font-semibold text-white hover:bg-brand-deep transition-colors disabled:opacity-60"
            >
              {intake.status === "loading" ? (
                <>
                  <Spinner /> Reading your description…
                </>
              ) : (
                <>
                  Extract workload lines
                  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </>
              )}
            </button>
            <span className="text-[13px] text-ink-faint">
              Or skip this and fill the form below by hand — the calculator is identical.
            </span>
          </div>

          {intake.status === "error" && (
            <div role="alert" className="mt-4 rounded-xl border border-amber-line bg-amber-soft px-4 py-3 text-[14px] leading-relaxed text-amber">
              <strong className="font-semibold">We couldn&apos;t read that description.</strong> {intake.message}
            </div>
          )}
        </section>

        {/* ─────────────────── Step 2: structured lines editor ─────────────── */}
        <section
          aria-labelledby="lines-heading"
          ref={editorRef}
          tabIndex={-1}
          className="rounded-2xl border border-line bg-card p-5 sm:p-7 focus:outline-none scroll-mt-20"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="lines-heading" className="text-xl font-semibold tracking-tight">
                {intake.status === "review" ? "Check what we extracted — edit anything" : "Your workload lines"}
              </h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">
                 One line per distinct workload.{" "}
                {intake.status === "review" && inferredCount > 0 && (
                  <>Fields marked <InferredTag /> were inferred by the reader — change any that look wrong.</>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={addLine}
              disabled={lines.length >= 12}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-paper px-3.5 py-2 text-[13.5px] font-medium text-ink hover:border-brand hover:text-brand transition-colors disabled:opacity-50"
            >
              <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
              Add line
            </button>
          </div>

          {intake.status === "review" && intake.questions.length > 0 && (
            <div className="mt-4 rounded-xl border border-line bg-paper px-4 py-3 text-[14px] leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">The reader had questions:</span>{" "}
              {intake.questions.join(" ")}
            </div>
          )}

          <div className="mt-5 space-y-5">
            {lines.map((line, i) => (
              <LineCard
                key={line.id}
                index={i}
                line={line}
                inferredFields={inferred[line.id] ?? []}
                canRemove={lines.length > 1}
                onChange={(patch) => updateLine(line.id, patch)}
                onRemove={() => removeLine(line.id)}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => { if (validation.success) setReviewConfirmed(true); else setShowErrors(true); }}
            disabled={intake.status === "loading"}
            className="mt-5 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-60"
          >
            {reviewConfirmed ? "Workload reviewed" : "I reviewed these fields — calculate estimate"}
          </button>

          {showErrors && !validation.success && (
            <div role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-[14px] text-danger">
              Some fields need attention: {validation.error.issues.slice(0, 3).map((x) => `${String(x.path[1] ?? "")} ${String(x.path[2] ?? "")} ${x.message}`.trim()).join(" · ")}
            </div>
          )}
        </section>
      </div>

      {/* ─────────────────── Sticky summary rail ─────────────────── */}
      <aside className="lg:sticky lg:top-20 space-y-4" aria-label="Estimated savings summary">
        <div className="rounded-2xl border border-line bg-card p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-faint">Live estimate</div>
          {preview ? (
            <>
              <div className="mt-3">
                <div className="text-[12px] text-ink-faint">You spend today</div>
                <div className="tabular text-2xl font-semibold text-ink">{formatUsd(preview.currentMonthlyCost)}<span className="text-sm font-normal text-ink-faint">/mo</span></div>
              </div>
              <div className="mt-3">
                <div className="text-[12px] text-ink-faint">You could save</div>
                <div className="tabular text-3xl font-semibold text-brand">{formatUsdCompact(preview.monthlySavings)}<span className="text-sm font-normal text-ink-faint">/mo</span></div>
                <div className="tabular mt-0.5 text-[13px] text-ink-soft">{formatUsd(preview.annualSavings)} per year · {Math.round(preview.savingsPercent)}% off</div>
              </div>
              <div className="mt-4 space-y-1.5">
                {preview.leverTotals.filter((l) => l.saving > 0.005).map((l) => (
                  <div key={l.lever} className="flex items-baseline justify-between gap-2 text-[12.5px]">
                    <span className="text-ink-soft">{l.label.replace("Meterline committed capacity", "Committed capacity")}</span>
                    <span className="tabular text-ink">{formatUsdCompact(l.saving)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-2 text-[14px] text-ink-soft">Review the workload fields and confirm above to calculate an estimate.</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => saveReport(false)}
          disabled={saving || !validation.success || !reviewConfirmed}
          className="w-full rounded-xl bg-ink px-4 py-3 text-[15px] font-semibold text-paper hover:bg-brand-deep transition-colors disabled:opacity-60"
        >
          {saving ? "Creating your report…" : "See my full report →"}
        </button>
        {saveError && (
          <p role="alert" className="text-[13px] text-danger">{saveError}</p>
        )}
        <p className="text-[12.5px] leading-relaxed text-ink-faint">
          Creates a private-by-default report with a shareable link. No login. Your draft is kept in this browser only.
        </p>
      </aside>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin" width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.3" />
      <path d="M8 1.8a6.2 6.2 0 0 1 6.2 6.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function InferredTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-line bg-amber-soft px-1.5 py-px text-[10.5px] font-medium uppercase tracking-wide text-amber align-middle">
      <svg width="9" height="9" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1l1.3 3.2L10.5 5 7.3 6.3 6 9.5 4.7 6.3 1.5 5l3.2-.8L6 1z" fill="currentColor" /></svg>
      inferred
    </span>
  );
}

function FieldLabel({ htmlFor, children, inferred }: { htmlFor: string; children: React.ReactNode; inferred?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink-soft">
      {children}
      {inferred && <InferredTag />}
    </label>
  );
}

function LineCard({
  index,
  line,
  inferredFields,
  canRemove,
  onChange,
  onRemove,
}: {
  index: number;
  line: WorkloadLine;
  inferredFields: InferrableField[];
  canRemove: boolean;
  onChange: (patch: Partial<WorkloadLine>) => void;
  onRemove: () => void;
}) {
  const fid = (k: string) => `${line.id}-${k}`;
  const isInf = (k: InferrableField) => inferredFields.includes(k);

  return (
    <div className="rounded-xl border border-line bg-paper p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-semibold text-paper">{index + 1}</span>
          <label htmlFor={fid("name")} className="sr-only">Line name</label>
          <input
            id={fid("name")}
            value={line.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Name this workload (e.g. Support bot)"
            maxLength={80}
            className="w-full min-w-0 bg-transparent text-[15px] font-semibold text-ink placeholder:text-ink-faint focus:outline-none focus:ring-0 border-b border-transparent focus:border-line-strong"
          />
        </div>
        {canRemove && (
          <button type="button" onClick={onRemove} className="shrink-0 rounded-md px-2 py-1 text-[12.5px] text-ink-faint hover:text-danger hover:bg-danger-soft transition-colors" aria-label={`Remove ${line.name}`}>
            Remove
          </button>
        )}
      </div>

      <div className="mt-4 grid sm:grid-cols-2 gap-x-4 gap-y-4">
        <div>
          <FieldLabel htmlFor={fid("model")} inferred={isInf("model")}>Provider &amp; model</FieldLabel>
          <select
            id={fid("model")}
            value={line.model}
            onChange={(e) => onChange({ model: e.target.value as ModelId })}
            className="mt-1.5 w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-[14px] text-ink focus:border-brand focus:outline-none"
          >
            {PROVIDER_IDS.map((p) => (
              <optgroup key={p} label={PROVIDERS[p].name}>
                {modelsByProvider(p).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div>
          <FieldLabel htmlFor={fid("task")} inferred={isInf("task")}>Task type</FieldLabel>
          <select
            id={fid("task")}
            value={line.task}
            onChange={(e) => onChange({ task: e.target.value as TaskType })}
            className="mt-1.5 w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-[14px] text-ink focus:border-brand focus:outline-none"
          >
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>{TASK_TYPE_INFO[t].label}</option>
            ))}
          </select>
        </div>

        <div>
          <FieldLabel htmlFor={fid("rpm")} inferred={isInf("requestsPerMonth")}>Requests per month</FieldLabel>
          <input
            id={fid("rpm")}
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={line.requestsPerMonth}
            onChange={(e) => onChange({ requestsPerMonth: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
            className="tabular mt-1.5 w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-[14px] text-ink focus:border-brand focus:outline-none"
          />
        </div>

        <div>
          <FieldLabel htmlFor={fid("quality")} inferred={isInf("quality")}>Quality requirement</FieldLabel>
          <select
            id={fid("quality")}
            value={line.quality}
            onChange={(e) => onChange({ quality: e.target.value as WorkloadLine["quality"] })}
            className="mt-1.5 w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-[14px] text-ink focus:border-brand focus:outline-none"
          >
            {QUALITY_REQUIREMENTS.map((q) => (
              <option key={q.id} value={q.id}>{q.label}</option>
            ))}
          </select>
          <p className="mt-1 text-[12px] text-ink-faint">{QUALITY_REQUIREMENTS.find((q) => q.id === line.quality)?.help}</p>
        </div>

        <div>
          <FieldLabel htmlFor={fid("in")} inferred={isInf("avgInputTokens")}>Avg input tokens / request</FieldLabel>
          <input
            id={fid("in")}
            type="number"
            min={1}
            step={10}
            inputMode="numeric"
            value={line.avgInputTokens}
            onChange={(e) => onChange({ avgInputTokens: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
            className="tabular mt-1.5 w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-[14px] text-ink focus:border-brand focus:outline-none"
          />
        </div>

        <div>
          <FieldLabel htmlFor={fid("out")} inferred={isInf("avgOutputTokens")}>Avg output tokens / request</FieldLabel>
          <input
            id={fid("out")}
            type="number"
            min={1}
            step={10}
            inputMode="numeric"
            value={line.avgOutputTokens}
            onChange={(e) => onChange({ avgOutputTokens: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
            className="tabular mt-1.5 w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-[14px] text-ink focus:border-brand focus:outline-none"
          />
        </div>

        <div>
          <FieldLabel htmlFor={fid("cache")} inferred={isInf("cacheableShare")}>
            Repeated prefix share — {Math.round(line.cacheableShare * 100)}%
          </FieldLabel>
          <input
            id={fid("cache")}
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(line.cacheableShare * 100)}
            onChange={(e) => onChange({ cacheableShare: Number(e.target.value) / 100 })}
            className="mt-3 w-full accent-[#0e5a3a]"
            aria-valuetext={`${Math.round(line.cacheableShare * 100)} percent of input tokens are a repeated prefix`}
          />
          <p className="mt-0.5 text-[12px] text-ink-faint">System prompt or shared context reused on every call.</p>
        </div>

        <div>
          <FieldLabel htmlFor={fid("batch")} inferred={isInf("batchableShare")}>
            Can wait up to 24h — {Math.round(line.batchableShare * 100)}%
          </FieldLabel>
          <input
            id={fid("batch")}
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(line.batchableShare * 100)}
            onChange={(e) => onChange({ batchableShare: Number(e.target.value) / 100 })}
            className="mt-3 w-full accent-[#0e5a3a]"
            aria-valuetext={`${Math.round(line.batchableShare * 100)} percent of requests can wait up to 24 hours`}
          />
          <p className="mt-0.5 text-[12px] text-ink-faint">Nightly jobs and background work qualify for batch/off-peak pricing.</p>
        </div>
      </div>
    </div>
  );
}
