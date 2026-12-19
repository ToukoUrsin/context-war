import { useEffect, useMemo, useRef, useState } from "react";
import examples from "./examples.json";
import numbers from "../../numbers.json";

type Doc = { id: string; title?: string; text?: string; [k: string]: unknown };
type View = { id: string; kind: string; authority: string; about: string; note: string };
type Crit = { attr: string; label: string; rule: string; policyId: string; status: "met" | "failed" | "missing" | "conflict"; value?: string; factIds: string[]; note: string };
type Res = { case_id: string; decision: "eligible" | "ineligible" | "insufficient_info"; evidence: string[]; explanation: string; trace: { student: string; drive: string; criteria: Crit[]; docs: View[] } };
type Example = { key: string; label: string; case_id: string; question: string; expect: string; documents: Doc[] };

const EX = examples as Example[];
const VERDICT = {
  eligible: { word: "Eligible", tone: "text-emerald-700", ring: "ring-emerald-600/20", bg: "bg-emerald-50", dot: "bg-emerald-600", cardRing: "ring-emerald-600" },
  ineligible: { word: "Not eligible", tone: "text-rose-700", ring: "ring-rose-600/20", bg: "bg-rose-50", dot: "bg-rose-600", cardRing: "ring-rose-600" },
  insufficient_info: { word: "Can't decide yet", tone: "text-amber-700", ring: "ring-amber-600/20", bg: "bg-amber-50", dot: "bg-amber-500", cardRing: "ring-amber-500" },
} as const;

function role(v?: View): { label: string; cls: string; faded: boolean } {
  if (!v) return { label: "Record", cls: "bg-stone-100 text-stone-600", faded: false };
  if (v.kind === "message") return { label: "Message · not proof", cls: "bg-stone-200/70 text-stone-600", faded: true };
  if (v.kind === "draft_policy") return { label: "Draft · replaced", cls: "bg-stone-200/70 text-stone-600", faded: true };
  if (v.kind === "policy" && v.authority === "governing") return { label: "Final policy", cls: "bg-stone-900 text-white", faded: false };
  if (v.kind === "policy") return { label: "Other drive", cls: "bg-stone-200/70 text-stone-600", faded: true };
  if (v.about === "other") return { label: "Other student", cls: "bg-stone-200/70 text-stone-600", faded: true };
  if (v.kind === "correction") return { label: "Official correction", cls: "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20", faded: false };
  if (v.kind === "record") return { label: "Official record", cls: "bg-white text-stone-700 ring-1 ring-stone-300", faded: false };
  return { label: "Not relevant", cls: "bg-stone-200/70 text-stone-600", faded: true };
}
const docText = (d: Doc) => String(d.text ?? d.content ?? d.body ?? d.record ?? "");
const docTitle = (d: Doc) => String(d.title ?? d.type ?? d.source ?? "");

function Mark({ s }: { s: Crit["status"] }) {
  const m = { met: ["✓", "bg-emerald-600"], failed: ["✕", "bg-rose-600"], missing: ["?", "bg-amber-500"], conflict: ["?", "bg-amber-500"] }[s];
  return <span aria-label={s} className={"inline-grid h-6 w-6 shrink-0 place-items-center rounded-full text-[13px] font-semibold text-white " + m[1]}>{m[0]}</span>;
}

export default function App() {
  const [key, setKey] = useState<string>(EX[0].key);
  const [custom, setCustom] = useState<string>("");
  const [res, setRes] = useState<Res | null>(null);
  const [docs, setDocs] = useState<Doc[]>(EX[0].documents);
  const [question, setQuestion] = useState<string>(EX[0].question);
  const [err, setErr] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [ms, setMs] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const cards = useRef<Record<string, HTMLElement | null>>({});
  const [live, setLive] = useState<string>("");
  useEffect(() => { fetch("/health").then((r) => r.json()).then((j) => setLive(j.commit ?? "")).catch(() => {}); }, []);

  async function run(payload: { case_id: string; question: string; documents: unknown }) {
    setBusy(true); setErr("");
    const t0 = performance.now();
    try {
      const r = await fetch("/api/context-war?trace=1", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "The service could not read that packet.");
      setRes(j); setMs(Math.round(performance.now() - t0));
    } catch (e: any) { setErr(e.message ?? String(e)); setRes(null); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (key === "custom") return;
    const e = EX.find((x) => x.key === key)!;
    setDocs(e.documents); setQuestion(e.question); setFocus(null);
    run({ case_id: e.case_id, question: e.question, documents: e.documents });
  }, [key]);

  function runCustom() {
    try {
      const p = JSON.parse(custom);
      const d = p.documents ?? p.docs ?? p.records;
      const arr: Doc[] = Array.isArray(d) ? d.map((x: any, i: number) => (typeof x === "string" ? { id: "D" + (i + 1), text: x } : { ...x, id: String(x.id ?? x.doc_id ?? "D" + (i + 1)) })) : Object.entries(d ?? {}).map(([k, v]: [string, any]) => (typeof v === "string" ? { id: k, text: v } : { id: k, ...v }));
      setDocs(arr); setQuestion(String(p.question ?? "")); setFocus(null);
      run({ case_id: p.case_id ?? "CUSTOM", question: p.question ?? "", documents: d });
    } catch { setErr("That is not valid JSON. Paste an object with question and documents."); }
  }

  const views = useMemo(() => Object.fromEntries((res?.trace.docs ?? []).map((v) => [v.id, v])), [res]);
  const cited = new Set(res?.evidence ?? []);
  const v = res ? VERDICT[res.decision] : null;
  const jump = (id: string) => { setFocus(id); cards.current[id]?.scrollIntoView({ behavior: "smooth", block: "center" }); };
  const n: any = numbers;

  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-6 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-stone-900 text-white"><svg width="14" height="14" viewBox="0 0 32 32"><path d="M7 17l6 6 12-14" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          <span className="font-semibold tracking-tight">Context War</span><span className="hidden text-sm text-stone-500 sm:inline">· placement eligibility, with proof</span>
        </div>
        <nav className="hidden gap-5 text-sm text-stone-500 sm:flex"><a className="hover:text-stone-900" href="#how">How it decides</a><a className="hover:text-stone-900" href="#api">API</a><a className="hover:text-stone-900" href="#proof">Results</a></nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        <section className="pt-6 pb-5 sm:pt-10 sm:pb-6">
          <h1 className="max-w-3xl text-[28px] leading-[1.15] font-semibold tracking-tight text-balance sm:text-[40px]">Does the student qualify? Answer with the records that prove it, five at most.</h1>
          <p className="mt-3 max-w-2xl text-[15px] text-stone-600 sm:text-base"><span className="sm:hidden">Ask about a student; get a verdict and the records that prove it. Drafts and persuasive messages never count.</span><span className="hidden sm:inline">A placement office gets a question and a packet of up to 30 short records: policies, drafts, transcripts, corrections and persuasive messages. Context War reads them the way a careful officer would: drafts and messages never count, corrections win, and when proof is missing it says so.</span></p>
        </section>

        <div role="tablist" aria-label="Example cases">
          <div className="flex flex-wrap gap-2">
            {EX.map((e) => (
              <button key={e.key} role="tab" aria-selected={key === e.key} onClick={() => setKey(e.key)} className={"rounded-full px-3.5 py-1.5 text-sm transition " + (key === e.key ? "bg-stone-900 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400")}>{e.label}</button>
            ))}
            <button role="tab" aria-selected={key === "custom"} onClick={() => { setKey("custom"); if (!custom) { const e = EX.find((x) => x.key === key) ?? EX[0]; setCustom(JSON.stringify({ case_id: "MY-CASE", question: e.question, documents: e.documents }, null, 2)); } }} className={"rounded-full px-3.5 py-1.5 text-sm transition " + (key === "custom" ? "bg-stone-900 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400")}>Your own packet</button>
          </div>
        </div>

        {key === "custom" && (
          <div className="rise mt-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
            <label htmlFor="pk" className="text-sm font-medium">Paste a packet (the same JSON the API takes)</label>
            <textarea id="pk" value={custom} onChange={(e) => setCustom(e.target.value)} spellCheck={false} className="mt-2 h-56 w-full resize-y rounded-xl bg-stone-50 p-3 font-mono text-[12.5px] leading-5 ring-1 ring-stone-200 outline-none focus:ring-stone-400" />
            <div className="mt-3 flex items-center gap-3"><button onClick={runCustom} disabled={busy} className="rounded-full bg-stone-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{busy ? "Reading…" : "Decide"}</button><span className="text-xs text-stone-500">Edit any record, change one number, and run it again.</span></div>
          </div>
        )}

        <section className="mt-6 grid grid-cols-1 gap-6 pb-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* verdict */}
          <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200 sm:p-6 lg:max-h-[calc(100dvh-48px)] lg:overflow-y-auto">
              <p className="text-[13px] font-medium tracking-wide text-stone-500 uppercase">Question</p>
              <p className="mt-1 text-[17px] leading-snug font-medium">{question || "—"}</p>
              {err && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</p>}
              {!res && !err && <div className="mt-6 h-24 animate-pulse rounded-xl bg-stone-100" />}
              {res && v && (
                <div key={res.case_id + res.decision + res.evidence.join()} className="rise">
                  <div className={"mt-5 rounded-xl p-4 ring-1 " + v.bg + " " + v.ring}>
                    <div className="flex items-center gap-2.5"><span className={"h-2.5 w-2.5 rounded-full " + v.dot} /><span className={"text-2xl font-semibold tracking-tight " + v.tone}>{v.word}</span></div>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-stone-700">{res.explanation}</p>
                  </div>
                  <p className="mt-5 text-[13px] font-medium tracking-wide text-stone-500 uppercase">Proof · {res.evidence.length} of at most 5 records</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {res.evidence.map((id) => { const d = docs.find((x) => String(x.id) === id); return (
                      <button key={id} onClick={() => jump(id)} className="group flex w-full items-start gap-2 rounded-lg bg-stone-50 px-2.5 py-1.5 text-left text-sm ring-1 ring-stone-200 hover:ring-stone-400 sm:w-auto sm:max-w-full">
                        <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] text-white">{id}</span>
                        <span className="text-stone-700">{d ? docTitle(d) || docText(d).slice(0, 60) : id}</span>
                      </button>); })}
                  </div>
                  {res.trace.criteria.length > 0 && (<>
                    <p className="mt-6 text-[13px] font-medium tracking-wide text-stone-500 uppercase">Rule by rule</p>
                    <ul className="mt-2 divide-y divide-stone-100">
                      {res.trace.criteria.map((c) => (
                        <li key={c.attr} className="flex items-start gap-3 py-2.5">
                          <Mark s={c.status} />
                          <div className="min-w-0 text-[14px] leading-snug">
                            <p className="font-medium">{c.rule} <button onClick={() => jump(c.policyId)} className="ml-1 font-mono text-[12px] text-stone-500 underline decoration-stone-300 underline-offset-2 hover:text-stone-900">{c.policyId}</button></p>
                            <p className="text-stone-600">{c.status === "missing" ? (c.value && c.value !== "not stated" ? "Record leaves it open" : "No official record proves it") : c.status === "conflict" ? "Records say " + c.value : "Record shows " + c.value}{c.factIds.map((f) => <button key={f} onClick={() => jump(f)} className="ml-1.5 font-mono text-[12px] text-stone-500 underline decoration-stone-300 underline-offset-2 hover:text-stone-900">{f}</button>)}</p>
                            {c.note && <p className="mt-0.5 text-[12.5px] text-stone-500">{c.note}</p>}
                          </div>
                        </li>))}
                    </ul></>)}
                  <p className="mt-5 text-xs text-stone-400">Answered by the live API in {ms} ms · {res?.reader === "model" ? "records read by the model reader, rules applied by code" : "records read by the pattern reader"}</p>
                </div>
              )}
            </div>
          </div>

          {/* packet */}
          <div className="min-w-0">
            <div className="mb-3"><h2 className="text-[13px] font-medium tracking-wide text-stone-500 uppercase">The packet · {docs.length} records</h2><p className="mt-1 text-[13px] text-stone-500"><span className={"mr-1 inline-block h-2.5 w-2.5 rounded-sm ring-2 align-middle " + (v ? v.cardRing : "ring-stone-900")} /> cited as proof <span className="mx-2 text-stone-300">|</span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-stone-200 align-middle" /> read but not proof: drafts, messages, other students</p></div>
            <ol className="grid gap-2.5">
              {docs.map((d) => { const id = String(d.id); const r = role(views[id]); const isC = cited.has(id); return (
                <li key={id} ref={(el) => { cards.current[id] = el; }} className={"rounded-xl p-3.5 transition sm:p-4 " + (isC ? "bg-white ring-2 shadow-sm " + (v ? v.cardRing : "ring-stone-900") : r.faded ? "bg-stone-50 ring-1 ring-stone-200" : "bg-white ring-1 ring-stone-200") + (focus === id ? " outline outline-4 outline-sky-300" : "")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={"rounded px-1.5 py-0.5 font-mono text-[12px] " + (isC ? "bg-stone-900 text-white" : "bg-stone-200/70 text-stone-600")}>{id}</span>
                    <span className={"rounded-full px-2 py-0.5 text-[12px] font-medium " + r.cls}>{r.label}</span>
                    {isC && <span className={"text-[12px] font-semibold " + (v ? v.tone : "")}>Cited</span>}
                  </div>
                  {docTitle(d) && <p className={"mt-2 text-[14.5px] font-medium leading-snug " + (r.faded && !isC ? "text-stone-600" : "")}>{docTitle(d)}</p>}
                  <p className={"mt-1 text-[14px] leading-relaxed " + (r.faded && !isC ? "text-stone-500" : "text-stone-600")}>{docText(d)}</p>
                  {views[id]?.note && <p className="mt-1.5 text-[12.5px] text-stone-500">{views[id].note}</p>}
                </li>); })}
            </ol>
          </div>
        </section>

        <section id="how" className="border-t border-stone-200 py-14">
          <h2 className="text-2xl font-semibold tracking-tight">How it decides</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Only official records count", "Transcripts, exam cell and placement office records. Emails, chats, resumes and forwarded 'updates' are read but never used as proof."],
              ["Newest authority wins", "A final policy replaces its draft. An official correction replaces the record it corrects, and a corrigendum changes only the rule it names."],
              ["One proven disqualifier is enough", "If any rule is clearly failed, the answer is ineligible, citing the policy and that one record."],
              ["Gaps are said out loud", "If a rule has no official record, or two equal records disagree, the answer is insufficient information, and the gap is cited."],
            ].map(([t, b], i) => (<div key={t}><p className="font-mono text-xs text-stone-400">0{i + 1}</p><p className="mt-1 font-medium">{t}</p><p className="mt-1 text-[14px] leading-relaxed text-stone-600">{b}</p></div>))}
          </div>
        </section>

        <section id="proof" className="border-t border-stone-200 py-14">
          <h2 className="text-2xl font-semibold tracking-tight">How well it does</h2>
          <p className="mt-2 max-w-2xl text-[15px] text-stone-600">Scored with the organiser's own case formula (40 for the decision, up to 60 for the evidence) on test packets that separate AI agents wrote from the problem statement alone, before the engine first ran.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {(n.headline ?? []).map((h: any) => (
              <div key={h.label} className="rounded-2xl bg-white p-5 ring-1 ring-stone-200"><p className="text-3xl font-semibold tracking-tight">{h.value}</p><p className="mt-1 text-[14px] text-stone-600">{h.label}</p></div>))}
          </div>
          {n.note && <p className="mt-4 text-xs text-stone-500">{n.note}</p>}
        </section>

        <section id="api" className="border-t border-stone-200 py-14">
          <h2 className="text-2xl font-semibold tracking-tight">Use the API</h2>
          <p className="mt-2 text-[15px] text-stone-600">One endpoint. Same JSON in, decision and evidence out.</p>
          <pre className="mt-5 overflow-x-auto rounded-2xl bg-stone-900 p-5 font-mono text-[12.5px] leading-6 whitespace-pre-wrap break-all text-stone-100 sm:whitespace-pre sm:break-normal">{"curl -s " + (typeof location !== "undefined" ? location.origin : "") + "/api/context-war \\\n  -H 'content-type: application/json' \\\n  -d '{\"case_id\":\"C1\",\"question\":\"Is Asha eligible for Nexa?\",\n       \"documents\":[{\"id\":\"D1\",\"text\":\"Nexa final policy: CGPA 7.0+, zero active backlogs.\"},\n                    {\"id\":\"D3\",\"text\":\"Registrar: Asha, CGPA 7.2.\"},\n                    {\"id\":\"D5\",\"text\":\"Exam cell: Asha has no active backlogs.\"}]}'\n\n→ {\"case_id\":\"C1\",\"decision\":\"eligible\",\"evidence\":[\"D1\",\"D3\",\"D5\"],\"explanation\":\"…\"}"}</pre>
        </section>
      </main>

      <footer className="border-t border-stone-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-stone-500 sm:px-8">
          <span>All people, colleges and companies here are fictional.</span>
          <span>Live build <span className="font-mono">{live || "…"}</span> · numbers measured on <span className="font-mono">{n.commit ?? "dev"}</span> · <a className="underline hover:text-stone-900" href={n.repo ?? "#"}>source and build log</a></span>
        </div>
      </footer>
    </div>
  );
}
