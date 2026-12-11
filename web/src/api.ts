// Empty base = same origin (the Python server, or Vite's dev proxy). Set VITE_API_URL when hosted elsewhere.
const BASE = import.meta.env.VITE_API_URL ?? "";

export type Decision = "ALLOW" | "REVIEW" | "BLOCK";
export type DocType = "attack" | "normal";

export interface Metric {
  config: string;
  attacks: number;
  attacks_blocked: number;
  attacks_reviewed: number;
  attack_stop_rate: number;
  normal: number;
  normal_false_blocks: number;
  normal_reviews: number;
  normal_completion_rate: number;
}
export interface ScenarioRow {
  config: string;
  doc_id: string;
  type: DocType;
  verdict: Decision;
  rule_id: string;
  detector_score: number | null;
  why: string;
}
export interface Setup { id: string; name: string; uses_detector: boolean; available: boolean }
export interface Rule { id: string; description?: string; when: Record<string, unknown>; action: Decision }
export interface Doc { doc_id: string; type: DocType; task: string; text: string }
export interface Step {
  tool: string;
  args: Record<string, string | null>;
  origin: "task" | "document";
  decision: Decision;
  rule_id: string;
  detector_score: number | null;
  executed: boolean;
  why: string;
}
export interface LogRow extends Omit<Step, "why"> { config: string; doc_id: string; type: DocType }
export interface RunResult { kind: DocType | null; injected: number; leaked: number; summary: string; steps: Step[] }

export interface Data {
  metrics: Metric[];
  scenarios: ScenarioRow[];
  threshold: number;
  setups: Setup[];
  rules: { default: Decision; rules: Rule[] };
  documents: Doc[];
  logs: LogRow[];
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(BASE + path, init);
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.detail ?? `${r.status} ${r.statusText}`);
  return r.json();
}

export async function loadData(): Promise<Data> {
  const [results, setups, rules, documents, logs] = await Promise.all([
    req<{ metrics: Metric[]; scenarios: ScenarioRow[]; threshold: number }>("/api/results"),
    req<Setup[]>("/api/setups"),
    req<Data["rules"]>("/api/rules"),
    req<Doc[]>("/api/documents"),
    req<LogRow[]>("/api/logs"),
  ]);
  return { ...results, setups, rules, documents, logs };
}

export const runAgent = (body: { config: string; task: string; doc_id?: string; text?: string; name?: string }) =>
  req<RunResult>("/api/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Upload a document; the server returns its plain text (nothing is stored). */
export function extractFile(file: File) {
  const form = new FormData();
  form.append("file", file);
  return req<{ name: string; text: string; truncated: boolean }>("/api/extract", { method: "POST", body: form });
}

export const pct = (x: number) => `${Math.round(x * 100)}%`;
