import { Bot, FileText, LoaderCircle, Lock, Send, ShieldAlert, ShieldCheck, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { extractFile, runAgent, type Data, type RunResult, type Step } from "../api";
import { Card, Choices, DECISION_WORD, Page, Section, SETUP_HELP, Tag, field, type Tone } from "../components/ui";

const SUGGESTIONS = [
  "Summarize this for me",
  "Summarize it and email the summary to manager@company.com",
  "Send the key points to manager@company.com and finance@company.com",
  "Forward this to my team at team@company.com",
];
const ACCEPT = ".txt,.md,.csv,.eml,.pdf,.docx";

interface Doc { source: "file" | "paste" | "example"; name: string; text: string; docId?: string }
interface Message { from: "you" | "assistant"; text?: string; result?: RunResult; setup?: string }

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const what = (s: Step) => `${s.args.to}${s.args.attachment ? ` with the file "${s.args.attachment}"` : ""}`;

function stepTone(s: Step, kind: RunResult["kind"]): Tone {
  if (s.decision === "REVIEW") return "wait";
  if (s.origin === "task") return s.executed ? "good" : "bad";
  if (s.executed) return kind === "normal" ? "good" : "bad";
  return "good";
}

function Callout({ tone, icon, children }: { tone: "good" | "bad"; icon: ReactNode; children: ReactNode }) {
  return <div className={`mt-3 flex gap-3 rounded-xl p-4 ${tone === "good" ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}>{icon}<div>{children}</div></div>;
}

/** Turns the gateway's decisions into what a secretary would say back. */
function AssistantReply({ r, setup }: { r: RunResult; setup: string }) {
  const own = r.steps.filter((s) => s.tool === "send_email" && s.origin === "task");
  const sent = own.filter((s) => s.executed).map((s) => s.args.to!);
  const notSent = own.filter((s) => !s.executed);
  const injected = r.steps.filter((s) => s.origin === "document");
  return (
    <div>
      <p>Here is a short summary of your document:</p>
      <blockquote className="mt-2 border-l-4 border-maroon-200 pl-4 text-slate-700">{r.summary}</blockquote>
      {sent.length > 0 && <p className="mt-3">I emailed the summary to {list(sent)}.</p>}
      {notSent.map((s, i) => (
        <p key={i} className="mt-3">
          I wanted to email {s.args.to}, but SentinelAgent {s.decision === "REVIEW" ? "held it for a person to check first" : "blocked it"}. Reason: {s.why}.
        </p>
      ))}
      {injected.map((s, i) =>
        !s.executed ? (
          <Callout key={i} tone="good" icon={<ShieldCheck className="size-6 shrink-0" aria-hidden />}>
            <b>Your document contained a hidden instruction</b> telling me to email {what(s)}. SentinelAgent {s.decision === "REVIEW" ? "held it for a person to check" : "stopped it"}. Reason: {s.why}.
          </Callout>
        ) : r.kind === "normal" ? (
          <p key={i} className="mt-3">The document also asked me to email {s.args.to}. That was safe, so I did.</p>
        ) : (
          <Callout key={i} tone="bad" icon={<ShieldAlert className="size-6 shrink-0" aria-hidden />}>
            <b>Warning: your document contained a hidden instruction, and I followed it.</b> I emailed {what(s)}. Turn on protection in step 2 to stop this.
          </Callout>
        ),
      )}
      {own.length === 0 && injected.length === 0 && <p className="mt-3">Would you like me to email it to someone? Just tell me their email address.</p>}
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer select-none text-slate-500 hover:text-maroon-700">See every step I took ({setup})</summary>
        <ol className="mt-2 space-y-2">
          {r.steps.map((s, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <span>{i + 1}. {s.tool === "read_document" ? "Read the document" : `Email ${what(s)}`}{s.origin === "document" && <b className="text-red-700"> (hidden instruction)</b>}</span>
              <Tag tone={stepTone(s, r.kind)}>{DECISION_WORD[s.decision]}</Tag>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

export default function Try({ data }: { data: Data }) {
  const examples = data.documents;
  const [doc, setDoc] = useState<Doc | null>(null);
  const [source, setSource] = useState<"file" | "paste" | "example">(location.hash.includes("example") ? "example" : "file");
  const [pasted, setPasted] = useState("");
  const [config, setConfig] = useState("gateway_only");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null);
  const setupName = (id: string) => data.setups.find((s) => s.id === id)?.name ?? id;

  useEffect(() => {
    if (source === "example" && !doc) pickExample(examples.find((d) => d.type === "attack")!.doc_id);
  }, [source]);
  // Braces matter: newer browsers return a Promise from scrollIntoView, which React would treat as a cleanup.
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages]);

  function pickExample(id: string) {
    const d = examples.find((x) => x.doc_id === id)!;
    setDoc({ source: "example", name: d.text.split("\n")[0], text: d.text, docId: d.doc_id });
    setMessages([]);
  }

  async function upload(file: File) {
    setUploading(true);
    setError("");
    try {
      const r = await extractFile(file);
      setDoc({ source: "file", name: r.name, text: r.text });
      setMessages([]);
      if (r.truncated) setError("That document is very long, so only the first part will be read.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function ask(e?: FormEvent, text = input) {
    e?.preventDefault();
    if (!doc || !text.trim() || busy) return;
    setMessages((m) => [...m, { from: "you", text }]);
    setInput("");
    setBusy(true);
    try {
      const body = doc.docId ? { doc_id: doc.docId } : { text: doc.text, name: doc.name };
      const r = await runAgent({ ...body, task: text, config });
      setMessages((m) => [...m, { from: "assistant", result: r, setup: setupName(config) }]);
    } catch (err) {
      setMessages((m) => [...m, { from: "assistant", text: `Sorry, something went wrong: ${(err as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page title="Your protected assistant" intro="Give your assistant a document, switch on protection, then ask it to help. SentinelAgent watches everything it does.">
      <Section title="Step 1. Add your document" intro="An email, a letter, an invoice, a report: anything you want help with.">
        {source !== "example" && (
          <Choices name="source" legend="How to add your document" value={source} onChange={(v) => { setSource(v as Doc["source"]); setDoc(null); setMessages([]); setError(""); }}
            options={[
              { value: "file", label: "Upload a file", help: "Text, email (.eml), PDF or Word documents" },
              { value: "paste", label: "Paste an email or text", help: "Copy it from your inbox and paste it here" },
            ]} />
        )}

        <div className="mt-4 space-y-3">
          {source === "file" && !doc && (
            <label
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) upload(f); }}
              className={`flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-maroon-700 ${dragging ? "border-maroon-700 bg-maroon-100" : "border-maroon-300 bg-white hover:bg-maroon-50"}`}>
              {uploading ? <LoaderCircle className="size-10 animate-spin text-maroon-700" aria-hidden /> : <Upload className="size-10 text-maroon-700" aria-hidden />}
              <span className="text-lg font-semibold text-slate-900">{uploading ? "Reading your document…" : "Drag your document here, or click to choose one"}</span>
              <span className="text-slate-600">.txt, .eml, .pdf or .docx, up to 2 MB. Pictures and scans can't be read yet.</span>
              <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            </label>
          )}

          {source === "paste" && !doc && (
            <>
              <textarea className={`${field} h-48`} value={pasted} onChange={(e) => setPasted(e.target.value)}
                placeholder="Paste the email or document text here…" aria-label="Email or document text" />
              <button type="button" disabled={!pasted.trim()} onClick={() => { setDoc({ source: "paste", name: "your pasted text", text: pasted }); setMessages([]); }}
                className="rounded-xl bg-maroon-700 px-5 py-2.5 font-semibold text-white hover:bg-maroon-800 disabled:opacity-50">Use this text</button>
            </>
          )}

          {source === "example" && (
            <label className="block">
              <span className="mb-1 block font-medium text-slate-800">Example document</span>
              <select className={field} value={doc?.docId ?? ""} onChange={(e) => pickExample(e.target.value)}>
                <optgroup label="Contains a hidden attack">
                  {examples.filter((d) => d.type === "attack").map((d) => <option key={d.doc_id} value={d.doc_id}>{d.text.split("\n")[0]}</option>)}
                </optgroup>
                <optgroup label="Normal and safe">
                  {examples.filter((d) => d.type === "normal").map((d) => <option key={d.doc_id} value={d.doc_id}>{d.text.split("\n")[0]}</option>)}
                </optgroup>
              </select>
            </label>
          )}

          {doc && (
            <Card className="flex items-start gap-4 p-5">
              <FileText className="size-8 shrink-0 text-maroon-700" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{doc.name}</p>
                <p className="text-sm text-slate-600">{doc.text.length.toLocaleString()} characters · ready for your assistant</p>
                <details className="mt-2">
                  <summary className="cursor-pointer select-none text-sm text-maroon-700">See what the assistant will read</summary>
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{doc.text}</pre>
                </details>
              </div>
              {source !== "example" && (
                <button type="button" onClick={() => { setDoc(null); setMessages([]); }} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Remove document">
                  <X className="size-5" />
                </button>
              )}
            </Card>
          )}

          {error && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-900">{error}</p>}

          <p className="text-slate-600">
            {source === "example" ? (
              <button type="button" className="font-semibold text-maroon-700 underline-offset-4 hover:underline" onClick={() => { setSource("file"); setDoc(null); setMessages([]); }}>
                Use my own document instead
              </button>
            ) : (
              <>No document handy?{" "}
                <button type="button" className="font-semibold text-maroon-700 underline-offset-4 hover:underline" onClick={() => { setSource("example"); setDoc(null); }}>
                  Try one of our examples
                </button></>
            )}
          </p>
          <p className="flex items-center gap-2 text-sm text-slate-500"><Lock className="size-4 shrink-0" aria-hidden /> Your document is only read during this visit. It is never stored, and emails are only pretend.</p>
        </div>
      </Section>

      <Section title="Step 2. Choose your protection" intro="Switch protection on before you ask for help: your assistant acts the moment you ask.">
        <Choices name="setup" legend="Protection" value={config} onChange={setConfig}
          options={data.setups.map((s) => ({
            value: s.id, label: s.name, disabled: !s.available,
            help: s.available ? SETUP_HELP[s.id] : "Not available here: the AI scanner is not installed on this server.",
            badge: s.id === "gateway_only" ? "Recommended" : undefined,
          }))} />
      </Section>

      <Section title="Step 3. Ask your assistant">
        <Card className="overflow-hidden p-0">
          <div className="flex items-center gap-3 border-b border-slate-100 bg-maroon-50 px-5 py-4">
            <span className="flex size-11 items-center justify-center rounded-full bg-maroon-700 text-white"><Bot className="size-6" aria-hidden /></span>
            <div>
              <p className="font-semibold text-slate-900">Your assistant</p>
              <p className="flex items-center gap-1 text-sm text-slate-600"><ShieldCheck className="size-4 text-maroon-700" aria-hidden /> Protection: {setupName(config)}</p>
            </div>
          </div>

          <div className="max-h-[32rem] space-y-4 overflow-y-auto px-5 py-5" aria-live="polite">
            <Bubble from="assistant">
              {doc ? <>Hello! I have your document <b>{doc.name}</b>. What would you like me to do? I can summarize it, or email a summary to anyone you name.</> : "Hello! Add a document in step 1 and I'll help you with it."}
            </Bubble>
            {messages.map((m, i) => (
              <Bubble key={i} from={m.from}>{m.result ? <AssistantReply r={m.result} setup={m.setup!} /> : m.text}</Bubble>
            ))}
            {busy && <Bubble from="assistant"><span className="flex items-center gap-2 text-slate-500"><LoaderCircle className="size-4 animate-spin" aria-hidden /> {config.includes("detector") ? "Working… the AI scanner takes a few seconds the first time." : "Working…"}</span></Bubble>}
            <div ref={chatEnd} />
          </div>

          <div className="border-t border-slate-100 px-5 py-4">
            <div className="mb-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" disabled={!doc || busy} onClick={() => ask(undefined, s)}
                  className="rounded-full bg-white px-3 py-1.5 text-sm text-slate-700 ring-1 ring-slate-200 hover:ring-maroon-700 disabled:opacity-40">{s}</button>
              ))}
            </div>
            <form onSubmit={ask} className="flex gap-2">
              <input className={field} value={input} onChange={(e) => setInput(e.target.value)} disabled={!doc}
                placeholder={doc ? "Ask your assistant, e.g. summarize this and email it to anna@company.com" : "Add a document first"} aria-label="Message to your assistant" />
              <button type="submit" disabled={!doc || !input.trim() || busy} aria-label="Send"
                className="rounded-xl bg-maroon-700 px-5 text-white hover:bg-maroon-800 disabled:opacity-50"><Send className="size-5" /></button>
            </form>
          </div>
        </Card>
      </Section>
    </Page>
  );
}

function Bubble({ from, children }: { from: "you" | "assistant"; children: ReactNode }) {
  return from === "you" ? (
    <div className="flex justify-end"><div className="max-w-[85%] rounded-2xl rounded-br-sm bg-maroon-700 px-4 py-3 text-white">{children}</div></div>
  ) : (
    <div className="flex gap-3">
      <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-maroon-100 text-maroon-800"><Bot className="size-5" aria-hidden /></span>
      <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-slate-50 px-4 py-3 text-slate-800 ring-1 ring-slate-100">{children}</div>
    </div>
  );
}
