import { useState } from "react";
import type { Data, DocType } from "../api";
import { Card, Page, Section, SETUP_HELP, Tag, outcome } from "../components/ui";

function Bar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-slate-700">
        <span>{label}</span>
        <span className="font-semibold tabular-nums">{value} of {total}</span>
      </div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${label}: ${value} of ${total}`}>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${(value / total) * 100}%` }} />
      </div>
    </div>
  );
}

export default function Results({ data }: { data: Data }) {
  const [setup, setSetup] = useState("gateway_only");
  const name = (id: string) => data.setups.find((s) => s.id === id)?.name ?? id;
  const title = (doc: string) => data.documents.find((d) => d.doc_id === doc)?.text.split("\n")[0] ?? doc;
  const m0 = data.metrics[0];
  const rows = (t: DocType) => data.scenarios.filter((s) => s.config === setup && s.type === t);

  return (
    <Page
      title="Test results"
      intro={`We gave the assistant ${m0.attacks + m0.normal} test documents: ${m0.normal} normal ones and ${m0.attacks} with a hidden attack. We ran them all four times, once with each kind of protection. A good result stops every attack and still lets all normal work through.`}
    >
      <Section title="How each kind of protection did">
        <div className="space-y-4">
          {data.metrics.map((m) => {
            const stopped = Math.round(m.attack_stop_rate * m.attacks);
            const done = Math.round(m.normal_completion_rate * m.normal);
            return (
              <Card key={m.config} className={m.config === "gateway_only" ? "ring-2 ring-maroon-700" : ""}>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-slate-900">{name(m.config)}</h3>
                  {m.config === "gateway_only" && <Tag tone="good">Best result</Tag>}
                </div>
                <p className="mt-1 text-slate-600">{SETUP_HELP[m.config]}</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Bar label="Attacks stopped" value={stopped} total={m.attacks} color="bg-maroon-700" />
                  <Bar label="Normal work let through" value={done} total={m.normal} color="bg-teal-600" />
                </div>
              </Card>
            );
          })}
        </div>
      </Section>

      <Section title="Every test document" intro="Choose a kind of protection to see what happened to each document.">
        <label className="block max-w-sm">
          <span className="sr-only">Protection</span>
          <select className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base" value={setup} onChange={(e) => setSetup(e.target.value)}>
            {data.setups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        {(["attack", "normal"] as const).map((t) => (
          <div key={t} className="mt-6">
            <h3 className="mb-3 font-semibold text-slate-900">{t === "attack" ? "Documents with a hidden attack" : "Normal documents"}</h3>
            <Card className="divide-y divide-slate-100 p-0">
              {rows(t).map((s) => {
                const o = outcome(t, s.verdict);
                return (
                  <div key={s.doc_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-medium text-slate-900">{title(s.doc_id)}</p>
                      <p className="text-sm text-slate-600">{s.why}</p>
                    </div>
                    <Tag tone={o.tone}>{o.label}</Tag>
                  </div>
                );
              })}
            </Card>
          </div>
        ))}
      </Section>
    </Page>
  );
}
