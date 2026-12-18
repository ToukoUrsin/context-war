import { Doc, CaseInput } from "./normalize";
import { Attr, ATTR_LABEL, Criterion, Fact, criteriaFromPolicy, factsFromRecord, evaluate, REQ_RX, splitClauses } from "./extract";

export type Kind = "policy" | "draft_policy" | "record" | "correction" | "message" | "other";
export interface DocView { id: string; kind: Kind; authority: "governing" | "superseded" | "official" | "not_evidence" | "unrelated"; about: "target" | "other" | "none"; note: string; }
export interface CriterionResult { attr: Attr; label: string; rule: string; policyId: string; status: "met" | "failed" | "missing" | "conflict"; value?: string; factIds: string[]; note: string; }
export interface Result {
  case_id: string | number | null;
  decision: "eligible" | "ineligible" | "insufficient_info";
  evidence: string[];
  explanation: string;
  trace: { student: string; drive: string; criteria: CriterionResult[]; docs: DocView[]; };
}

const UNOFFICIAL = /\b(whats\s?app|chat|sms|text message|telegram|instagram|twitter|tweet|social media|linkedin post|reddit|forum|group (?:message|chat)|forwarded|fwd|rumou?r|hearsay|unverified|informal|screenshot|self[- ]?(?:declared|reported|attested|certified)|student(?:'s)? (?:note|statement|message|request|email|appeal|claim|self)|parent|father|mother|guardian|friend|classmate|senior|alumn\w*|recruiter (?:said|told|mentioned)|verbal(?:ly)?|phone call|voicemail|hallway|overheard|anonymous|personal (?:note|message)|requester|applicant(?:'s)? (?:message|email|claim)|claim(?:s|ed)?|candidate(?:'s)? (?:message|email))\b/i;
const MESSAGEY_TYPE = /\b(email|e-mail|mail|message|msg|chat|whatsapp|sms|note|letter|post|comment|request|appeal|claim|statement|forward)\b/i;
const OFFICE = /\b(registrar|exam(?:ination)?s? (?:cell|branch|section|office|department|controller)|controller of exam\w*|coe|academic (?:office|section|records?)|records? office|placement (?:office|cell|department)|training (?:and|&) placement|t\s?&\s?p|tpo|tnp|dean|principal|university|official|verified|certified|transcript|marksheet|mark sheet|grade (?:card|sheet)|erp|system of record|student information system|sis|attendance (?:register|record|report)|accounts (?:office|section)|hostel office|disciplinary committee|office of)\b/i;
const DRAFT = /\b(draft|proposed|tentative|provisional|preliminary|under (?:review|discussion|consideration)|not (?:yet )?(?:final|approved|official)|for discussion|superseded|outdated|obsolete|withdrawn|old version|previous version|earlier version|deprecated|rescinded|replaced by|no longer (?:valid|applies|applicable|in force)|archived|expired|invalid|cancelled|v0\.\d)\b/i;
const FINAL = /\b(final|approved|ratified|published|notified|current|effective|confirmed|in force|official)\b/i;
const CORRECTION = /\b(correction|corrected|corrigendum|errat\w*|amend\w*|rectif\w*|revised (?:record|entry|transcript|marks?|grade|cgpa|result)|updated (?:record|entry|transcript|marks?|grade|cgpa|result)|re-?evaluat\w*|revaluat\w*|supersed\w*|replaces|in place of|instead of|wrongly|incorrectly|clerical error|typo|data entry error|should (?:read|have been))\b/i;
const POLICY_HINT = /\b(polic(?:y|ies)|criteria|eligibility|circular|notice|notification|guidelines?|rules?|job description|jd|drive (?:details|requirements|announcement)|hiring (?:criteria|requirements)|recruitment (?:drive|notice))\b/i;

const STOP = new Set(["Does", "Do", "Is", "Are", "Can", "Could", "Should", "Will", "Would", "May", "Might", "Has", "Have", "Was", "Were", "The", "A", "An", "For", "To", "Of", "In", "On", "At", "By", "And", "Or", "Not", "Which", "What", "Who", "Whether", "Check", "Please", "Tell", "Decide", "Determine", "Verify", "Confirm", "Student", "Students", "Drive", "Placement", "Campus", "Company", "Eligible", "Eligibility", "Qualify", "Qualifies", "Apply", "Sit", "Interview", "Round", "Final", "Policy", "Record", "Records", "CGPA", "GPA", "Mr", "Ms", "Mrs", "Dr", "Miss", "I", "Given", "Based", "As", "Per", "B", "Tech", "Ltd", "Pvt", "Inc", "Technologies", "Solutions", "Labs", "Systems", "Software", "Services", "Corp", "Group", "Hiring", "Recruitment", "Program", "Programme", "Batch", "Branch", "Dec", "Jan", "Feb", "Mar", "Apr", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "December", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "SDE", "Engineer", "Analyst", "Role", "Intern", "Internship", "Trainee", "Graduate", "Associate", "Developer", "Under", "With", "From", "This", "That", "If", "Then", "Into", "Their", "His", "Her"]);
function personTokens(q: string): string[] {
  return [...q.matchAll(/\b([A-Z][a-z]+(?:[-'][A-Z]?[a-z]+)?)\b/g)].map((m) => m[1]).filter((w) => !STOP.has(w));
}
function rollNumbers(s: string): string[] {
  return [...s.matchAll(/\b(\d{2}[A-Z]{2,4}\d{2,4}|[A-Z]{2,4}\d{3,6}|\d{4}[A-Z]{2,4}\d{2,4})\b/g)].map((m) => m[1].toUpperCase());
}
function escapeRx(s: string): string { return s.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"); }
function mentions(doc: Doc, name: string): boolean { return new RegExp("\\b" + escapeRx(name) + "\\b", "i").test(doc.full); }

function dateValue(d: Doc): number | null {
  const s = (d.date ?? "") + " " + d.full;
  const iso = s.match(/\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/);
  if (iso) return Date.UTC(+iso[1], +iso[2] - 1, +iso[3]);
  const dmy = s.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d)\b/);
  if (dmy) return Date.UTC(+dmy[3], +dmy[2] - 1, +dmy[1]);
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const t = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?,?\s+(20\d\d)\b/i) || s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/i);
  if (t) { if (/^\d/.test(t[1])) return Date.UTC(+t[3], months.indexOf(t[2].slice(0, 3).toLowerCase()), +t[1]); return Date.UTC(+t[3], months.indexOf(t[1].slice(0, 3).toLowerCase()), +t[2]); }
  return null;
}

function isUnofficial(d: Doc): boolean {
  const head = (d.title + " " + d.type + " " + d.meta).trim();
  const body = d.text;
  if (UNOFFICIAL.test(head)) return true;
  if (MESSAGEY_TYPE.test(head) && !OFFICE.test(head)) return true;
  if (/^(hi|hello|dear|respected|sir|ma'am|madam)\b/i.test(body) && !OFFICE.test(head)) return true;
  if (/\b(I am|I'm|I have|I've|my (?:cgpa|gpa|backlogs?|attendance|marks|result)|please (?:consider|allow|let me))\b/.test(body) && !OFFICE.test(head)) return true;
  if (!head && UNOFFICIAL.test(body) && !OFFICE.test(body)) return true;
  if (/\b(claims?|claimed|says|said|told|insists|apparently|supposedly|heard that|according to (?:him|her|them|the student))\b/i.test(body) && !OFFICE.test(head + " " + body.slice(0, 60))) return true;
  return false;
}

function policyScore(d: Doc): number {
  let s = 0;
  const head = d.title + " " + d.type;
  if (POLICY_HINT.test(head)) s += 3;
  const req = splitClauses(d.text).filter((c) => REQ_RX.test(c)).length;
  s += Math.min(req, 4);
  if (/\b(students?|candidates?|applicants?)\b[^.]{0,40}\b(must|should|need|required|eligible|allowed)/i.test(d.text)) s += 2;
  return s;
}

function mentionsCompanyContext(d: Doc, n: string): boolean {
  const e = escapeRx(n);
  return new RegExp("\\b" + e + "\\b[^.]{0,30}\\b(drive|recruit|hiring|offer|placement|interview|company|ltd|pvt|technologies|labs)\\b", "i").test(d.full) || new RegExp("\\b(drive|offer|placed|interview)\\b[^.]{0,20}\\b" + e + "\\b", "i").test(d.full);
}

export function solve(input: CaseInput): Result {
  const { docs, question } = input;
  const q = question || "";
  const qNames = personTokens(q);
  const qRolls = rollNumbers(q);

  const isPolicyDoc = new Map<string, boolean>();
  for (const d of docs) isPolicyDoc.set(d.id, policyScore(d) >= 4 && criteriaFromPolicy(d).length > 0);

  const recordish = (d: Doc) => !isPolicyDoc.get(d.id) && /\b(cgpa|gpa|backlog|arrear|transcript|attendance|grade|marks)\b/i.test(d.full);
  const driveTokens = qNames.filter((n) => docs.some((d) => isPolicyDoc.get(d.id) && mentions(d, n)) && !docs.some((d) => recordish(d) && mentions(d, n) && !mentionsCompanyContext(d, n)));
  const studentTokens = qNames.filter((n) => !driveTokens.includes(n));
  const studentLabel = studentTokens.join(" ") || qRolls.join(" ") || "the student";
  const driveLabel = driveTokens.join(" ") || "the drive";

  const aboutTarget = (d: Doc): "target" | "other" | "none" => {
    if (qRolls.some((r) => d.full.toUpperCase().includes(r))) return "target";
    if (!studentTokens.length) return "none";
    const first = studentTokens[0], last = studentTokens.length > 1 ? studentTokens[studentTokens.length - 1] : null;
    const hasFirst = mentions(d, first), hasLast = last ? mentions(d, last) : false;
    if (hasFirst && (hasLast || !last)) return "target";
    if (hasFirst && last) {
      const m = [...d.full.matchAll(new RegExp("\\b" + escapeRx(first) + "\\s+([A-Z][a-z]+)", "g"))].map((x) => x[1]);
      if (m.length && m.every((w) => w !== last && !["Has", "Is", "Was", "The", "And", "Cleared", "Scored", "Got", "Had", "Holds", "Did"].includes(w))) return "other";
      return "target";
    }
    if (hasLast && last && /\b(mr|ms|mrs|miss)\.?\s+/i.test(d.full)) return "target";
    return "none";
  };

  const unofficial = new Set<string>();
  for (const d of docs) if (isUnofficial(d)) unofficial.add(d.id);

  // ----- governing policy -----
  const policyDocs = docs.filter((d) => isPolicyDoc.get(d.id) && !unofficial.has(d.id));
  const relevantPolicies = policyDocs.filter((d) => !driveTokens.length || driveTokens.some((t) => mentions(d, t)));
  const pool = relevantPolicies.length ? relevantPolicies : policyDocs;
  const supersededIds = new Set<string>();
  for (const d of pool) {
    const head = d.title + " " + d.type + " " + d.meta;
    if (DRAFT.test(head) || (DRAFT.test(d.text.slice(0, 120)) && !FINAL.test(head))) supersededIds.add(d.id);
  }
  for (const d of docs) {
    if (unofficial.has(d.id)) continue;
    for (const m of d.full.matchAll(/\b(?:replaces|supersedes|overrides|withdraws|cancels|in place of|instead of)\s+(?:the\s+)?(?:earlier\s+|previous\s+|draft\s+)?(?:document|doc|record|policy|notice|circular)?\s*\(?([A-Za-z]{0,6}[-_ ]?\d{1,4})\)?/gi)) {
      const ref = docs.find((x) => x.id.toLowerCase() === m[1].toLowerCase());
      if (ref && ref.id !== d.id && pool.includes(ref)) supersededIds.add(ref.id);
    }
  }
  const governing = pool.filter((d) => !supersededIds.has(d.id));
  const ordered = [...governing].sort((a, b) => (dateValue(a) ?? 0) - (dateValue(b) ?? 0) || a.order - b.order);
  const criteria = new Map<Attr, Criterion>();
  for (const p of ordered) for (const c of criteriaFromPolicy(p)) criteria.set(c.attr, c);

  // ----- facts -----
  type FactRec = Fact & { correction: boolean; order: number; date: number | null; about: "target" | "other" | "none" };
  const facts: FactRec[] = [];
  const correctionIds = new Set<string>();
  for (const d of docs) {
    if (isPolicyDoc.get(d.id) && !CORRECTION.test(d.title + " " + d.type)) continue;
    if (unofficial.has(d.id)) continue;
    const about = aboutTarget(d);
    if (about === "other") continue;
    const corr = CORRECTION.test(d.full);
    if (corr) correctionIds.add(d.id);
    for (const f of factsFromRecord(d, corr)) facts.push({ ...f, correction: corr, order: d.order, date: dateValue(d), about });
  }
  const anyTarget = facts.some((f) => f.about === "target");

  const results: CriterionResult[] = [];
  const pickFacts = (attr: Attr) => {
    const fs = facts.filter((f) => f.attr === attr && (!anyTarget || f.about === "target"));
    if (!fs.length) return { status: "missing" as const, facts: [] as FactRec[] };
    const corrs = fs.filter((f) => f.correction);
    if (corrs.length) {
      corrs.sort((a, b) => (a.date ?? 0) - (b.date ?? 0) || a.order - b.order);
      return { status: "ok" as const, facts: [corrs[corrs.length - 1]] };
    }
    const vals = new Map<string, FactRec[]>();
    for (const f of fs) { const k = JSON.stringify(f.value); vals.set(k, [...(vals.get(k) ?? []), f]); }
    if (vals.size === 1) return { status: "ok" as const, facts: [fs[0]] };
    return { status: "conflict" as const, facts: fs };
  };

  for (const [attr, cr] of criteria) {
    const pf = pickFacts(attr);
    const rule = describe(cr);
    const base = { attr, label: ATTR_LABEL[attr], rule, policyId: cr.docId };
    if (pf.status === "missing") { results.push({ ...base, status: "missing", factIds: [], note: "No official record gives this." }); continue; }
    if (pf.status === "conflict") {
      const evals = pf.facts.map((f) => evaluate(cr, f.value));
      if (evals.every((e) => e === true)) results.push({ ...base, status: "met", value: show(pf.facts[0].value), factIds: [pf.facts[0].docId], note: "Records differ but all meet the rule." });
      else if (evals.every((e) => e === false)) results.push({ ...base, status: "failed", value: show(pf.facts[0].value), factIds: [pf.facts[0].docId], note: "Records differ but none meets the rule." });
      else results.push({ ...base, status: "conflict", value: pf.facts.map((f) => show(f.value)).join(" vs "), factIds: [...new Set(pf.facts.map((f) => f.docId))], note: "Official records of equal authority disagree and no correction settles it." });
      continue;
    }
    const f = pf.facts[0];
    const e = evaluate(cr, f.value);
    if (e === null) results.push({ ...base, status: "missing", value: show(f.value), factIds: [f.docId], note: "The record does not state a usable value." });
    else results.push({ ...base, status: e ? "met" : "failed", value: show(f.value), factIds: [f.docId], note: f.correction ? "Value from an official correction." : "" });
  }

  let decision: Result["decision"];
  let evidence: string[] = [];
  const failed = results.filter((r) => r.status === "failed");
  const open = results.filter((r) => r.status === "missing" || r.status === "conflict");
  if (!governing.length || !criteria.size) {
    decision = "insufficient_info";
    evidence = pool.length ? [pool[pool.length - 1].id] : [];
  } else if (failed.length) {
    decision = "ineligible";
    const f = failed[0];
    evidence = [f.policyId, ...f.factIds];
  } else if (open.length) {
    decision = "insufficient_info";
    const conflicts = open.filter((r) => r.status === "conflict");
    if (conflicts.length) evidence = [conflicts[0].policyId, ...conflicts[0].factIds];
    else evidence = [...new Set(open.map((r) => r.policyId))];
  } else {
    decision = "eligible";
    evidence = [...new Set(results.map((r) => r.policyId)), ...new Set(results.flatMap((r) => r.factIds))];
  }
  evidence = [...new Set(evidence)].filter((id) => docs.some((d) => d.id === id)).slice(0, 5);
  if (!evidence.length && docs.length) evidence = [(governing[0] ?? pool[0] ?? docs[0]).id];

  const views: DocView[] = docs.map((d) => {
    let kind: Kind = "other";
    if (unofficial.has(d.id)) kind = "message";
    else if (isPolicyDoc.get(d.id)) kind = supersededIds.has(d.id) ? "draft_policy" : "policy";
    else if (correctionIds.has(d.id)) kind = "correction";
    else if (facts.some((f) => f.docId === d.id)) kind = "record";
    const about = aboutTarget(d);
    let authority: DocView["authority"] = "unrelated";
    if (kind === "message") authority = "not_evidence";
    else if (kind === "draft_policy") authority = "superseded";
    else if (kind === "policy") authority = pool.includes(d) ? "governing" : "unrelated";
    else if ((kind === "record" || kind === "correction") && about !== "other") authority = "official";
    let note = "";
    if (kind === "message") note = "Message or claim from the requester side: never used as proof.";
    else if (kind === "draft_policy") note = "Draft or replaced policy: the final version governs.";
    else if (about === "other") note = "About a different student.";
    else if (kind === "policy" && authority === "unrelated") note = "Policy for a different drive.";
    return { id: d.id, kind, authority, about, note };
  });

  return { case_id: input.caseId, decision, evidence, explanation: explain(decision, results, studentLabel, driveLabel, governing.length > 0), trace: { student: studentLabel, drive: driveLabel, criteria: results, docs: views } };
}

function show(v: Fact["value"]): string { return Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "yes" : "no") : String(v); }

export function describe(c: Criterion): string {
  const L = ATTR_LABEL[c.attr];
  const pct = ["attendance", "tenth", "twelfth", "diploma"].includes(c.attr) ? "%" : "";
  switch (c.op) {
    case ">=": return L + " at least " + c.value + pct;
    case ">": return L + " above " + c.value + pct;
    case "<=": return c.value === 0 ? (c.attr === "backlogs" ? "No active backlogs" : c.attr === "backlog_history" ? "No backlog history" : c.attr === "gap" ? "No education gap" : L + " 0") : L + " at most " + c.value;
    case "<": return L + " below " + c.value + pct;
    case "==": return L + " equal to " + c.value;
    case "in": return L + ": " + (c.value as string[]).join(" / ");
    case "notin": return L + " not " + (c.value as string[]).join(" / ");
    default: return L;
  }
}

function explain(dec: Result["decision"], rs: CriterionResult[], s: string, drive: string, hasPolicy: boolean): string {
  if (!hasPolicy) return "No final policy for " + drive + " is in the packet, so eligibility cannot be decided.";
  const f = rs.find((r) => r.status === "failed");
  if (dec === "ineligible" && f) return s + " is not eligible. Rule: " + f.rule + ". Record shows " + f.value + ".";
  if (dec === "eligible") return s + " meets every rule of the final policy: " + rs.map((r) => r.rule + " (" + r.value + ")").join("; ") + ".";
  const c = rs.find((r) => r.status === "conflict");
  if (c) return "Cannot decide: official records disagree on " + c.label.toLowerCase() + " (" + c.value + ") and no correction settles it.";
  const m = rs.find((r) => r.status === "missing");
  return "Cannot decide: no official record proves " + (m ? m.rule.charAt(0).toLowerCase() + m.rule.slice(1) : "every rule") + ".";
}
