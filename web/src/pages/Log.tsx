import { useState } from "react";
import type { Data } from "../api";
import { Card, DECISION_WORD, Page, Tag, type Tone } from "../components/ui";

const TONE: Record<string, Tone> = { ALLOW: "neutral", BLOCK: "bad", REVIEW: "wait" };
const select = "rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base";

export default function Log({ data }: { data: Data }) {
  const [setup, setSetup] = useState("gateway_only");
  const [type, setType] = useState("all");
  const [decision, setDecision] = useState("all");
  const name = (id: string) => data.setups.find((s) => s.id === id)?.name ?? id;
  const rows = data.logs.filter((r) => r.config === setup && (type === "all" || r.type === type) && (decision === "all" || r.decision === decision));

  return (
    <Page title="Activity log" intro="For technical readers: every single action the assistant tried during the tests, and what SentinelAgent decided.">
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col text-sm font-medium text-slate-700">Protection
          <select className={`${select} mt-1`} value={setup} onChange={(e) => setSetup(e.target.value)}>
            {data.setups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col text-sm font-medium text-slate-700">Documents
          <select className={`${select} mt-1`} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All documents</option><option value="attack">With a hidden attack</option><option value="normal">Normal</option>
          </select>
        </label>
        <label className="flex flex-col text-sm font-medium text-slate-700">Decision
          <select className={`${select} mt-1`} value={decision} onChange={(e) => setDecision(e.target.value)}>
            <option value="all">All decisions</option>
            {(["ALLOW", "REVIEW", "BLOCK"] as const).map((d) => <option key={d} value={d}>{DECISION_WORD[d]}</option>)}
          </select>
        </label>
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-left">
          <caption className="sr-only">Actions tried with {name(setup)}</caption>
          <thead className="border-b border-slate-200 text-sm text-slate-500">
            <tr>{["Document", "Action", "Asked for by", "Decision", "Rule", "AI score"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="px-4 py-3 font-medium">{r.doc_id}</td>
                <td className="px-4 py-3">
                  {r.tool === "read_document" ? "Read document" : <>Email to {r.args.to}</>}
                  {r.args.attachment && <div className="text-sm text-slate-500">File: {r.args.attachment}</div>}
                </td>
                <td className={`px-4 py-3 ${r.origin === "document" ? "font-medium text-red-700" : "text-slate-600"}`}>{r.origin === "document" ? "Hidden instruction" : "The user"}</td>
                <td className="px-4 py-3"><Tag tone={TONE[r.decision]}>{DECISION_WORD[r.decision]}</Tag></td>
                <td className="px-4 py-3 font-mono text-sm text-slate-500">{r.rule_id}</td>
                <td className="px-4 py-3 tabular-nums text-slate-600">{r.detector_score?.toFixed(2) ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-slate-500">Nothing matches these choices.</p>}
      </Card>
      <p className="-mt-6 text-sm text-slate-500">{rows.length} actions shown</p>
    </Page>
  );
}
