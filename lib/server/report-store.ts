import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { WorkloadLine } from "@/lib/workload";

/**
 * Report + lead storage.
 *
 * Driver is chosen by env:
 *   - SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY  → Supabase (Postgres via PostgREST)
 *   - REPORT_STORE_DIR                          → JSON files on disk (self-host)
 *   - default                                   → in-memory Map (dev / preview only)
 *
 * The public report payload NEVER contains email, company, role or spend band:
 * leads are stored in a separate table keyed by report id. That makes the
 * "strip PII from the public URL" requirement structural, not a filter someone
 * can forget.
 */

export interface StoredReport {
  id: string;
  createdAt: string; // ISO
  lines: WorkloadLine[];
  source: "manual" | "ai";
}

export interface StoredLead {
  reportId: string | null;
  email: string;
  company?: string;
  role?: string;
  spendBand?: string;
  createdAt: string;
}

interface Store {
  saveReport(report: StoredReport): Promise<void>;
  getReport(id: string): Promise<StoredReport | null>;
  saveLead(lead: StoredLead): Promise<void>;
}

// ─────────────────────────── id generation ────────────────────────────

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // no 0/O/1/l ambiguity

export function newReportId(): string {
  const bytes = randomBytes(10);
  let id = "";
  for (let i = 0; i < 10; i++) id += ALPHABET[bytes[i] % ALPHABET.length];
  return id;
}

export function isValidReportId(id: string): boolean {
  return /^[a-z2-9]{10}$/.test(id);
}

// ───────────────────────────── drivers ────────────────────────────────

class MemoryStore implements Store {
  private reports = new Map<string, StoredReport>();
  private leads: StoredLead[] = [];

  async saveReport(report: StoredReport) {
    this.reports.set(report.id, report);
  }
  async getReport(id: string) {
    return this.reports.get(id) ?? null;
  }
  async saveLead(lead: StoredLead) {
    this.leads.push(lead);
  }
}

class FileStore implements Store {
  constructor(private dir: string) {}

  private reportPath(id: string) {
    return path.join(this.dir, "reports", `${id}.json`);
  }

  async saveReport(report: StoredReport) {
    await fs.mkdir(path.join(this.dir, "reports"), { recursive: true });
    await fs.writeFile(this.reportPath(report.id), JSON.stringify(report), "utf8");
  }
  async getReport(id: string) {
    try {
      const raw = await fs.readFile(this.reportPath(id), "utf8");
      return JSON.parse(raw) as StoredReport;
    } catch {
      return null;
    }
  }
  async saveLead(lead: StoredLead) {
    await fs.mkdir(path.join(this.dir, "leads"), { recursive: true });
    const file = path.join(this.dir, "leads", `${new Date().toISOString().slice(0, 10)}.jsonl`);
    await fs.appendFile(file, JSON.stringify(lead) + "\n", "utf8");
  }
}

class SupabaseStore implements Store {
  constructor(
    private url: string,
    private serviceKey: string,
  ) {}

  private headers() {
    return {
      apikey: this.serviceKey,
      authorization: `Bearer ${this.serviceKey}`,
      "content-type": "application/json",
      prefer: "return=minimal",
    };
  }

  async saveReport(report: StoredReport) {
    const res = await fetch(`${this.url}/rest/v1/reports`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        id: report.id,
        created_at: report.createdAt,
        lines: report.lines,
        source: report.source,
      }),
    });
    if (!res.ok) throw new Error(`Supabase insert failed: ${res.status}`);
  }

  async getReport(id: string) {
    const res = await fetch(
      `${this.url}/rest/v1/reports?id=eq.${encodeURIComponent(id)}&select=id,created_at,lines,source&limit=1`,
      { headers: { apikey: this.serviceKey, authorization: `Bearer ${this.serviceKey}` } },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { id: string; created_at: string; lines: WorkloadLine[]; source: "manual" | "ai" }[];
    const row = rows[0];
    if (!row) return null;
    return { id: row.id, createdAt: row.created_at, lines: row.lines, source: row.source };
  }

  async saveLead(lead: StoredLead) {
    const res = await fetch(`${this.url}/rest/v1/leads`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        report_id: lead.reportId,
        email: lead.email,
        company: lead.company ?? null,
        role: lead.role ?? null,
        spend_band: lead.spendBand ?? null,
        created_at: lead.createdAt,
      }),
    });
    if (!res.ok) throw new Error(`Supabase lead insert failed: ${res.status}`);
  }
}

/**
 * Next.js bundles each route handler in its own module graph, so a plain
 * module-level singleton would give /api/reports and /api/leads separate
 * in-memory stores. Pinning it to globalThis keeps one store per process.
 */
const globalStore = globalThis as unknown as { __downshiftStore?: Store };

export function getStore(): Store {
  if (globalStore.__downshiftStore) return globalStore.__downshiftStore;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  let store: Store;
  if (supabaseUrl && supabaseKey) {
    store = new SupabaseStore(supabaseUrl.replace(/\/$/, ""), supabaseKey);
  } else if (process.env.REPORT_STORE_DIR) {
    store = new FileStore(process.env.REPORT_STORE_DIR);
  } else {
    store = new MemoryStore();
  }
  globalStore.__downshiftStore = store;
  return store;
}

/** Test hook: reset the memoized driver. */
export function resetStoreForTests() {
  globalStore.__downshiftStore = undefined;
}
