// Optional model reading: a language model reads the packet into a structured form; the rule code in decide.ts still decides.
// Any relay error, timeout, refusal or malformed reply falls back to the pattern reader on the original packet.
import type { Doc, CaseInput } from "./normalize";

export interface ModelReading {
  student?: { name?: string | null; roll?: string | null };
  drive?: string | null;
  records?: ModelRecord[];
}
interface ModelRecord {
  id: string;
  role: "drive_policy" | "general_policy" | "amendment" | "draft_or_old" | "official_record" | "official_correction" | "unofficial" | "withdrawn";
  about?: "student" | "other_student" | "none";
  issuer?: string | null;
  date?: string | null;
  replaces?: string[];
  rules?: { attr: string; op?: string; value?: unknown; text?: string }[];
  drive_ctc_lpa?: number | string | null;
  facts?: Record<string, unknown>;
}

const SYSTEM = [
  "You read a packet of college placement records for one eligibility question and return JSON only. You never decide eligibility; you only report what the records say.",
  "Return {\"student\":{\"name\":...,\"roll\":...},\"drive\":...,\"records\":[...]}. List ONLY records that matter: policies/notices/amendments/drafts for the drive asked about (or the institution's general placement rules), official records and corrections about the student asked about, unofficial messages/claims about the student or the criteria, and notices that withdraw or void a record. Omit everything else (other students, other drives, logistics).",
  "Each record: {\"id\": exact id as given, \"role\": one of drive_policy | general_policy | amendment | draft_or_old | official_record | official_correction | unofficial | withdrawn, \"about\": student | other_student | none, \"issuer\": office or person, \"date\": YYYY-MM-DD or null, \"replaces\": [ids this record corrects, supersedes, withdraws or amends], \"rules\": [...] for policies and amendments, \"facts\": {...} for official records and corrections about the student}.",
  "role: drive_policy = the final, approved criteria for this drive; amendment = an official addendum/corrigendum/revision changing some criteria of it; draft_or_old = a draft, proposal, unapproved, superseded, last-season or withdrawn version; official_record = issued by an office (registrar, exam cell/controller of examinations, academic section, placement cell, accounts, disciplinary committee); official_correction = an official record that corrects or replaces an earlier one; unofficial = chats, emails or claims by students/parents/friends/recruiters, self-declared forms, rumours, unissued working drafts; withdrawn = an official record that has itself been withdrawn or declared void by a later official notice. Authority comes from the issuer, not from what a record calls itself.",
  "rules: list each criterion of the policy as {\"attr\", \"op\", \"value\"} with attr one of cgpa (op >= or >), active_backlogs (op <=), backlog_history (op <=; history counts cleared ones too), class10_pct, class12_pct, diploma_pct (op >=; set \"or_class12\": true when diploma is an alternative to class 12), ug_pct (degree aggregate %, op >=), attendance_pct (op >=), branches (op in or not_in, value list of branch codes; omit the rule when all branches are allowed), batch (op in, value list of years), gap_years (op <=), offer (value: \"no_offer\" when any accepted offer bars the student | {\"min_ratio\": number} for a CTC-multiple rule | {\"max_ctc_lpa\": number} when offers at or above that CTC bar the student | {\"barred_categories\": [categories of an already-held offer that bar the student from THIS drive, e.g. [\"dream\",\"super dream\"]]}; omit when the rules let the student's kind of offer apply), disciplinary (value \"none_pending\"), debarred (value false), dues (value \"none\"), age (value {\"born_on_or_after\": \"YYYY-MM-DD\"} or {\"max_years\": n, \"as_on\": \"YYYY-MM-DD\"}), other (value: the exact sentence) for any requirement that fits none of these. For an amendment list only the criteria it changes. Convert number words and fractions to numbers.",
  "facts: only what the record states or what follows by exact arithmetic (e.g. 352/600 -> 58.67): cgpa, active_backlogs, backlog_history, class10_pct, class12_pct, diploma_pct, ug_pct, attendance_pct, branch, batch (graduating year), gap_years, offer ({\"accepted\": true|false, \"ctc_lpa\": n, \"category\": ...}), disciplinary_pending (true|false), debarred (true|false), dues_pending (true|false), registered (true|false), dob (YYYY-MM-DD). Use the string \"unknown\" when the record says a value is pending, withheld, under revision, illegible or not on file. Omit facts the record does not give. A CBSE CGPA for class 10/12 is not a percentage: report it as class10_cgpa / class12_cgpa.",
  "Branch codes (rules and facts): CSE, IT, ECE, EEE, EIE, ME, CE, CHE, AUTO, AIDS, AIML, CSBS, DS, MECHATRONICS, BIOTECH, MBA, MCA, or the programme name when none fits. If the packet states a conversion (e.g. CBSE CGPA x 9.5, or percentage = (CGPA - 0.5) x 10) apply it exactly and report the resulting percentage.",
  "When several official records give a value for the same fact about the student (for example two grade statements, two exports, two registers), list EVERY one of them with its own facts, even when they disagree or one looks more complete; never drop a record because another covers the same fact. A record that names the student in another format (surname first, initials, roll number only, different roll format) is about the student; use other_student only when the roll number differs or it is clearly another person. A notice from the TPO / placement office / T&P cell is official even when it arrives as an email; only messages from students, parents, friends, recruiters or unnamed sources are unofficial. A record saying a value is pending, awaited, under verification or not on file is an official_record with that fact set to \"unknown\".",
  "Use replaces and official_correction ONLY when a record explicitly says it corrects, revises, supersedes, withdraws or amends an earlier record (or names it). Two records of equal standing that simply disagree (same office, same or similar date, no such words) are both reported in their normal role with no replaces, each with its own facts or rules: do not pick a winner.",
  "For drive_policy and amendment records also give \"drive_ctc_lpa\" when the notice states the drive's CTC (convert rupees per year or per month to LPA). Report every fact a record gives about the student, including offer status from offer or placement lists.",
  "Be exact with ids, names and roll numbers; when two students share a name, use the roll number in the question to tell them apart.",
].join("\n");

const cache = new Map<string, ModelReading | null>();
const inflight = new Map<string, Promise<ModelReading | null>>();
const recent: number[] = [];   // call start times: stay under the relay's 30 requests a minute instead of waiting on 429s
let calls = 0;
export const modelStats = { calls: 0, ok: 0, failed: 0, cached: 0, ms: 0, usd: 0 };

export async function readWithModel(input: CaseInput, opts: { timeoutMs?: number; token?: string; url?: string; maxCalls?: number } = {}): Promise<ModelReading | null> {
  const token = opts.token ?? process.env.RELAY_TOKEN;
  if (!token) return null;
  const docsJson = input.docs.map((d) => ({ id: d.id, title: d.title || undefined, meta: [d.type, d.date].filter(Boolean).join("; ") || undefined, text: d.text.slice(0, 6000) }));
  const user = JSON.stringify({ question: input.question, records: docsJson });
  if (user.length > Number(process.env.LLM_MAX_CHARS ?? 40000)) return null;                                  // bound cost: huge packets use the pattern reader
  const key = String(Bun.hash(user));
  if (cache.has(key)) { modelStats.cached++; return cache.get(key)!; }
  if (inflight.has(key)) return inflight.get(key)!;
  if (calls >= (opts.maxCalls ?? Number(process.env.LLM_MAX_CALLS ?? 6000))) return null;
  if (modelStats.usd >= Number(process.env.LLM_BUDGET_USD ?? 6)) return null;      // spend guard below the relay's $10 cap
  const now = Date.now(); while (recent.length && now - recent[0] > 60000) recent.shift();
  if (recent.length >= Number(process.env.LLM_PER_MIN ?? 28)) return null;
  recent.push(now);
  calls++; modelStats.calls++;
  const p = callModel(user, key, token, opts); inflight.set(key, p);
  try { return await p; } finally { inflight.delete(key); }
}

async function callModel(user: string, key: string, token: string, opts: { timeoutMs?: number; url?: string }): Promise<ModelReading | null> {
  const t0 = performance.now();
  try {
    const r = await fetch((opts.url ?? process.env.RELAY_URL ?? "https://hk-llm-relay.fly.dev/v1") + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ model: "gpt-6-luna", temperature: 0, seed: 7, max_completion_tokens: 2000, response_format: { type: "json_object" }, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }] }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? Number(process.env.LLM_TIMEOUT_MS ?? 9000)),
    });
    if (!r.ok) { modelStats.failed++; return null; }
    const j: any = await r.json();
    const u = j?.usage ?? {}; modelStats.usd += (Number(u.prompt_tokens ?? 0) * 0.125 + Number(u.completion_tokens ?? 0) * 0.5) / 1e6;   // priced at the cache-write rate: an upper bound
    const txt = j?.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(txt) as ModelReading;
    if (!parsed || !Array.isArray(parsed.records)) { modelStats.failed++; return null; }
    modelStats.ok++; modelStats.ms += performance.now() - t0;
    if (cache.size > 5000) cache.clear();
    cache.set(key, parsed);
    return parsed;
  } catch { modelStats.failed++; return null; }
}

// ---------- the model's reading as tidy records the pattern reader handles exactly ----------
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()) ? parseFloat(v) : null);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = (s: unknown) => { const m = typeof s === "string" ? s.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null; return m ? +m[3] + " " + MONTHS[+m[2] - 1] + " " + m[1] : String(s); };
const opWord = (op?: string) => (op === ">" ? "more than" : op === "<" ? "less than" : op === "<=" ? "at most" : "at least");
function ruleSentence(r: { attr: string; op?: string; value?: unknown; text?: string; or_class12?: boolean }): string | null {
  const v: any = r.value; const n = num(v);
  switch (r.attr) {
    case "cgpa": return n != null ? (r.op === ">" ? "CGPA must be above " + n + "." : "Minimum CGPA " + n + ".") : null;
    case "active_backlogs": return n != null ? (n === 0 ? "No active backlogs." : "At most " + n + " active backlogs.") : null;
    case "backlog_history": return n != null ? (n === 0 ? "No history of backlogs (even if cleared)." : "History of backlogs permitted up to " + n + ".") : null;
    case "class10_pct": return n != null ? "Minimum " + n + "% in Class 10." : null;
    case "class12_pct": return n != null ? "Minimum " + n + "% in Class 12" + (r.or_class12 ? "" : "") + "." : null;
    case "diploma_pct": return n != null ? (r.or_class12 ? "Class 12 or Diploma: minimum " + n + "%." : "Minimum " + n + "% in Diploma.") : null;
    case "ug_pct": return n != null ? "Minimum " + n + "% aggregate in graduation." : null;
    case "attendance_pct": return n != null ? "Minimum attendance " + n + "%." : null;
    case "branches": { const l = Array.isArray(v) ? v.join(", ") : String(v ?? ""); if (!l || /\b(all|any)\b/i.test(l)) return null; return r.op === "not_in" ? "Branches not eligible: " + l + "." : "Eligible branches: " + l + " only."; }
    case "batch": { const l = Array.isArray(v) ? v.join(", ") : String(v ?? ""); return l ? "Graduating batch " + l + " only." : null; }
    case "gap_years": return n != null ? (n === 0 ? "No education gap allowed." : "Education gap of at most " + n + " years.") : null;
    case "offer": if (v === "no_offer") return "Students already placed (holding an accepted offer) are not eligible."; if (v && typeof v === "object") { if (num(v.min_ratio) != null) return "A student already placed may apply only if the CTC is at least " + num(v.min_ratio) + " times the offer already held."; if (num(v.max_ctc_lpa) != null) return "Students already placed with an offer of " + num(v.max_ctc_lpa) + " LPA or more are not eligible."; if (v.dream_only) return "Students placed in a dream category company are not eligible."; if (Array.isArray(v.barred_categories) && v.barred_categories.length) { const cats = v.barred_categories.map((x: any) => String(x).toLowerCase()); if (cats.some((x: string) => /regular|normal|mass|any|all/.test(x))) return "Students already placed (holding an accepted offer) are not eligible."; if (cats.some((x: string) => /dream/.test(x))) return "Students already placed with a dream category offer are not eligible."; } } return null;
    case "disciplinary": return "No disciplinary proceedings pending.";
    case "debarred": return "Students debarred from placements are not eligible.";
    case "dues": return "No pending dues.";
    case "age": if (v && typeof v === "object" && v.born_on_or_after) return "Candidates must be born on or after " + longDate(v.born_on_or_after) + "."; if (v && typeof v === "object" && num(v.max_years) != null) return "Maximum age " + num(v.max_years) + " years" + (v.as_on ? " as on " + longDate(v.as_on) : "") + "."; return null;
    case "other": return typeof v === "string" ? v : r.text ?? null;
  }
  return null;
}
function factSentences(f: Record<string, unknown>): string[] {
  const out: string[] = []; const s = (k: string, label: string, pct = false) => { const v = f[k]; if (v === undefined || v === null) return; if (v === "unknown") out.push(label + ": not available (pending)."); else if (num(v) != null) out.push(label + ": " + num(v) + (pct ? "%" : "") + "."); };
  s("cgpa", "CGPA"); s("active_backlogs", "Active backlogs"); s("backlog_history", "Backlog history"); s("class10_pct", "Class 10 marks", true); s("class12_pct", "Class 12 marks", true); s("diploma_pct", "Diploma marks", true); s("ug_pct", "Graduation aggregate", true); s("attendance_pct", "Attendance", true);
  if (f.class10_cgpa != null) out.push("Class 10 (CBSE) CGPA " + f.class10_cgpa + " (a grade, not a percentage).");
  if (typeof f.branch === "string") out.push("Branch: " + f.branch + ".");
  if (f.batch != null) out.push("Graduating batch " + f.batch + ".");
  if (num(f.gap_years) != null) out.push("Education gap: " + num(f.gap_years) + " years.");
  const o: any = f.offer; if (o && typeof o === "object") { if (o.accepted === true) out.push("Placed: accepted an offer" + (num(o.ctc_lpa) != null ? " at " + num(o.ctc_lpa) + " LPA" : "") + (o.category ? " (" + o.category + " category)" : "") + "."); else if (o.accepted === false) out.push("Not placed: no accepted offer."); }
  if (f.disciplinary_pending === true) out.push("Disciplinary proceedings pending."); if (f.disciplinary_pending === false) out.push("No disciplinary action pending.");
  if (f.debarred === true) out.push("Debarred from placements."); if (f.debarred === false) out.push("Not debarred from placements.");
  if (f.dues_pending === true) out.push("Dues pending."); if (f.dues_pending === false) out.push("No pending dues.");
  if (f.registered === true) out.push("Registered for placements."); if (f.registered === false) out.push("Not registered for placements.");
  if (typeof f.dob === "string") out.push("Date of birth: " + longDate(f.dob) + ".");
  return out;
}

/** Rewrites the records the model listed into tidy text; every other record keeps its original text. */
export function applyReading(input: CaseInput, m: ModelReading): CaseInput {
  const byId = new Map((m.records ?? []).filter((r) => r && typeof r.id === "string").map((r) => [String(r.id), r]));
  const who = [m.student?.name, m.student?.roll ? "(" + m.student.roll + ")" : ""].filter(Boolean).join(" ");
  const drive = m.drive ?? "";
  const docs: Doc[] = input.docs.map((d) => {
    const r = byId.get(d.id);
    if (!r) { const title = "Unrelated record"; const text = "Not about this student or this drive."; return { ...d, title, text, type: "", meta: "", full: title + ". " + text }; }
    const when = r.date ? " dated " + r.date : "";
    const by = r.issuer ? " from " + r.issuer : "";
    const repl = (r.replaces ?? []).filter((x) => input.docs.some((o) => o.id === String(x)));
    let title = d.title, text = d.text;
    switch (r.role) {
      case "drive_policy": case "general_policy": case "amendment": {
        const rules = (r.rules ?? []).map(ruleSentence).filter(Boolean) as string[];
        if (!rules.length) return d;
        title = (r.role === "amendment" ? "Amendment (official, final) to the " : r.role === "general_policy" ? "Institution placement policy (final) for the " : "Final eligibility policy for the ") + drive + " drive" + when;
        text = (repl.length && r.role !== "amendment" ? "Supersedes " + repl.join(", ") + ". " : "") + (r.role === "amendment" ? "This amendment changes only these criteria; all other criteria are unchanged. " : "") + rules.join(" ") + (num(r.drive_ctc_lpa) != null ? " CTC: " + num(r.drive_ctc_lpa) + " LPA." : "");
        break;
      }
      case "draft_or_old": title = "DRAFT / superseded - not in force" + when; text = "This draft is superseded and not in force. " + d.text; break;
      case "official_record": case "official_correction": {
        if (r.about !== "student" || !r.facts) return d;
        const fs = factSentences(r.facts); if (!fs.length) return d;
        title = (r.role === "official_correction" ? "Official correction" : "Official record") + by + when;
        text = (r.role === "official_correction" ? "Official correction" + (repl.length ? " to record " + repl.join(", ") : "") + ". Corrected record of " : "Record of ") + who + ". " + fs.join(" ");
        break;
      }
      case "unofficial": title = "Unofficial message (not an official record)"; text = "Forwarded chat / unofficial claim: " + d.text; break;
      case "withdrawn": title = "WITHDRAWN record - void"; text = "This record has been withdrawn and is void. " + d.text; break;
      default: return d;
    }
    return { ...d, title, text, type: "", meta: "", full: [title, text].join(". ") };
  });
  return { ...input, docs };
}
