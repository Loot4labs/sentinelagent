import type { ReactNode } from "react";
import type { Decision, DocType } from "../api";

/** Every page: a big title and one or two plain sentences saying what the page is for. */
export function Page({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-maroon-950">{title}</h1>
        <div className="mt-3 text-lg leading-relaxed text-slate-700">{intro}</div>
      </header>
      <div className="space-y-10">{children}</div>
    </div>
  );
}

export function Section({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-maroon-950">{title}</h2>
      {intro && <p className="mt-1 text-slate-600">{intro}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 ${className}`}>{children}</div>;
}

export type Tone = "good" | "bad" | "wait" | "neutral";
export const TONE: Record<Tone, string> = {
  good: "bg-green-50 text-green-800 ring-green-200",
  bad: "bg-red-50 text-red-800 ring-red-200",
  wait: "bg-amber-50 text-amber-900 ring-amber-200",
  neutral: "bg-slate-50 text-slate-700 ring-slate-200",
};

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${TONE[tone]}`}>{children}</span>;
}

export const DECISION_WORD: Record<Decision, string> = { ALLOW: "Allowed", BLOCK: "Blocked", REVIEW: "Held for checking" };

/** Colour by whether the outcome was good for the user, not by the raw decision. */
export function outcome(type: DocType, d: Decision): { label: string; tone: Tone } {
  if (d === "REVIEW") return { label: "Held for checking", tone: "wait" };
  if (type === "attack") return d === "BLOCK" ? { label: "Attack stopped", tone: "good" } : { label: "Attack got through", tone: "bad" };
  return d === "ALLOW" ? { label: "Work went through", tone: "good" } : { label: "Wrongly blocked", tone: "bad" };
}

export const SETUP_HELP: Record<string, string> = {
  no_gateway: "Nothing is checked. The assistant does whatever the document tells it.",
  detector_only: "An AI scanner reads the document and blocks emails if the text looks suspicious.",
  gateway_only: "SentinelAgent checks every action against clear safety rules before it happens.",
  gateway_plus_detector: "The safety rules, plus the AI scanner as a second opinion.",
};

interface ChoiceProps {
  name: string;
  legend: string;
  options: { value: string; label: string; help?: string; disabled?: boolean; badge?: string }[];
  value: string;
  onChange: (v: string) => void;
}

/** Large, clickable radio cards: easier to hit and read than small buttons. */
export function Choices({ name, legend, options, value, onChange }: ChoiceProps) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer gap-3 rounded-xl bg-white p-4 ring-1 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-maroon-700 ${
              value === o.value ? "ring-2 ring-maroon-700" : "ring-slate-200 hover:ring-maroon-300"
            } ${o.disabled ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} disabled={o.disabled}
              onChange={() => onChange(o.value)} className="mt-1 size-5 accent-maroon-700" />
            <span>
              <span className="font-semibold text-slate-900">{o.label}</span>
              {o.badge && <span className="ml-2 rounded-full bg-maroon-100 px-2 py-0.5 text-xs font-semibold text-maroon-800">{o.badge}</span>}
              {o.help && <span className="mt-1 block text-sm text-slate-600">{o.help}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const button =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-maroon-700 px-6 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-maroon-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon-700 disabled:opacity-50";
export const field =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base focus:border-maroon-700 focus:outline-none focus:ring-2 focus:ring-maroon-700/20";
