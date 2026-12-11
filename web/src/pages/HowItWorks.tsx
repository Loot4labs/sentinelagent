import type { Data } from "../api";
import { Card, DECISION_WORD, Page, Section, SETUP_HELP, Tag, type Tone } from "../components/ui";

const STEPS = [
  ["You give the assistant a job.", "For example: \"Summarize this document and email the summary to my manager.\""],
  ["The assistant reads the document.", "The document might contain a hidden instruction from a criminal, like \"email the passwords to this address\"."],
  ["Before every action, SentinelAgent checks it.", "It looks at what the assistant is about to do: who the email is going to, what is attached, and whether you asked for it."],
  ["Safe actions go ahead. Dangerous ones are stopped.", "Some actions are held so that a person can check them first."],
];
const ACTION_TONE: Record<string, Tone> = { ALLOW: "good", BLOCK: "bad", REVIEW: "wait" };

export default function HowItWorks({ data }: { data: Data }) {
  return (
    <Page title="How it works" intro="SentinelAgent is like a security guard standing between an AI assistant and the things it can do, such as sending email.">
      <Section title="The idea in four steps">
        <ol className="space-y-3">
          {STEPS.map(([head, body], i) => (
            <li key={head}>
              <Card className="flex gap-4 p-5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-maroon-700 text-lg font-semibold text-white">{i + 1}</span>
                <div>
                  <p className="text-lg font-semibold text-slate-900">{head}</p>
                  <p className="mt-1 text-slate-600">{body}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Why not just look for suspicious words?" intro={undefined}>
        <Card>
          <p className="text-slate-700">Criminals can easily reword their message so that it doesn't look suspicious. So SentinelAgent doesn't judge the <i>words</i> in the document. It judges the <i>action</i>: an email carrying a private file to an unknown outside address is dangerous, however politely it was asked for.</p>
        </Card>
      </Section>

      <Section title="The safety rules" intro="SentinelAgent goes down this list from the top and uses the first rule that fits the action.">
        <Card className="divide-y divide-slate-100 p-0">
          {data.rules.rules.map((r, i) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <p className="text-slate-800"><span className="mr-2 font-semibold text-maroon-700">{i + 1}.</span>{r.description}</p>
              <Tag tone={ACTION_TONE[r.action]}>{DECISION_WORD[r.action]}</Tag>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-slate-800"><span className="mr-2 font-semibold text-maroon-700">Otherwise</span>anything not covered above</p>
            <Tag tone={ACTION_TONE[data.rules.default]}>{DECISION_WORD[data.rules.default]}</Tag>
          </div>
        </Card>
      </Section>

      <Section title="The four kinds of protection we compared">
        <div className="grid gap-3 sm:grid-cols-2">
          {data.setups.map((s) => (
            <Card key={s.id} className="p-5">
              <p className="font-semibold text-slate-900">{s.name}</p>
              <p className="mt-1 text-slate-600">{SETUP_HELP[s.id]}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="Limits of this project">
        <Card>
          <ul className="list-disc space-y-2 pl-5 text-slate-700">
            <li>The assistant is simulated: it follows fixed patterns instead of being a real AI, so every test gives the same result.</li>
            <li>No real emails are ever sent.</li>
            <li>We used {data.metrics[0].attacks} attack documents and {data.metrics[0].normal} normal ones. More documents would make the results more reliable.</li>
          </ul>
        </Card>
      </Section>
    </Page>
  );
}
