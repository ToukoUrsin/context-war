// Input normalization: accept every reasonable shape the harness might send.
export interface Doc {
  id: string;          // exact ID string as sent (what we cite)
  title: string;
  type: string;        // type / kind / category / source fields joined
  date?: string;
  text: string;        // body text
  meta: string;        // other string fields as "key: value"
  full: string;        // title + type + meta + text, cleaned
  order: number;       // position in the packet
  rawId?: unknown;     // the ID exactly as sent (number or string), echoed back in evidence
}
export interface CaseInput { caseId: string | number | null; question: string; docs: Doc[]; }

const ID_KEYS = ["id", "doc_id", "docId", "document_id", "documentId", "record_id", "recordId", "ref", "key", "doc", "code"];
const TEXT_KEYS = ["text", "content", "body", "record", "description", "details", "summary", "message", "value", "note", "notes", "excerpt", "snippet", "data"];
const TITLE_KEYS = ["title", "heading", "subject", "name", "label", "header"];
const TYPE_KEYS = ["type", "kind", "category", "doc_type", "docType", "document_type", "source", "issuer", "issued_by", "from", "author", "sender", "channel", "authority", "status", "version", "origin", "tag", "tags"];
const DATE_KEYS = ["date", "issued", "issued_on", "issuedOn", "effective", "effective_date", "effectiveDate", "timestamp", "created", "created_at", "updated_at", "sent", "sent_at", "time"];

// common misspellings of the words the reader relies on ("CGAP", "backlgos", "attendence")
const VOCAB = ["cgpa", "backlog", "backlogs", "attendance", "arrear", "arrears", "eligible", "eligibility", "percentage", "minimum", "maximum", "semester", "registrar", "correction", "corrected", "final", "draft", "policy", "criteria", "debarred", "internship", "certification", "graduation", "batch", "active", "cleared", "pending", "official", "superseded", "supersedes", "addendum", "corrigendum", "verified", "withdrawn"];
function dl(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const fixCache = new Map<string, string>();
export function fixTypos(s: string): string {
  return s.replace(/\b[A-Za-z]{4,14}\b/g, (w) => {
    const lw = w.toLowerCase();
    if (fixCache.has(lw)) { const f = fixCache.get(lw)!; return f === lw ? w : f; }
    let best = lw;
    if (!VOCAB.includes(lw)) for (const v of VOCAB) { if (Math.abs(v.length - lw.length) > 1 || v[0] !== lw[0] && !(v === "cgpa" && lw[0] === "c")) continue; const dist = dl(lw, v); if (dist === 1 && lw.length >= 4) { best = v; break; } }
    fixCache.set(lw, best);
    return best === lw ? w : best;
  });
}

export function clean(s: string): string {
  return fixTypos(s)
    .replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2265/g, ">=").replace(/\u2264/g, "<=")
    .replace(/\u00A0/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function str(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map(str).filter(Boolean).join("; ");
  if (typeof v === "object") return Object.entries(v as Record<string, unknown>).map(([k, x]) => k + ": " + str(x)).join("; ");
  return "";
}

function pick(o: Record<string, unknown>, keys: string[]): [string, unknown] | null {
  for (const k of keys) if (o[k] != null && o[k] !== "") return [k, o[k]];
  const lower: Record<string, string> = {};
  for (const k of Object.keys(o)) lower[k.toLowerCase()] = k;
  for (const k of keys) { const real = lower[k.toLowerCase()]; if (real && o[real] != null && o[real] !== "") return [real, o[real]]; }
  return null;
}

const LEAD_ID = /^\s*[\[(]?\s*([A-Za-z]{0,6}[-_ ]?\d{1,4}[A-Za-z]?)\s*[\])]?\s*[:.\-\u2013|)]\s+/;

/** bounds on one request: a real packet is far below these, and they keep every regex fast on hostile input */
const MAX_DOC_TEXT = 40000, MAX_RAW_DOCS = 400;
function docFrom(raw: unknown, order: number, fallbackId?: string): Doc {
  let rawIdOut: unknown = fallbackId;
  let id = fallbackId ?? "", title = "", type = "", text = "", meta = "", date: string | undefined;
  if (typeof raw === "string") {
    raw = raw.slice(0, MAX_DOC_TEXT);
    const m = (raw as string).match(LEAD_ID);
    if (!fallbackId && m) { id = m[1]; rawIdOut = m[1]; text = raw.slice(m[0].length); } else text = raw;
  } else if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const used = new Set<string>();
    const idp = fallbackId ? null : pick(o, ID_KEYS);
    if (idp) { id = str(idp[1]); used.add(idp[0]); rawIdOut = idp[1]; }
    const tp = pick(o, TEXT_KEYS); if (tp) { text = str(tp[1]).slice(0, MAX_DOC_TEXT); used.add(tp[0]); }
    const ti = pick(o, TITLE_KEYS); if (ti) { title = str(ti[1]); used.add(ti[0]); }
    const types: string[] = [];
    for (const k of TYPE_KEYS) { const p = pick({ [k]: undefined, ...o }, [k]); if (p && !used.has(p[0])) { types.push(p[0] + ": " + str(p[1])); used.add(p[0]); } }
    type = types.join("; ");
    const dp = pick(o, DATE_KEYS); if (dp) { date = str(dp[1]); used.add(dp[0]); }
    const rest: string[] = [];
    for (const [k, v] of Object.entries(o)) if (!used.has(k)) { const s = str(v); if (s) rest.push(k + ": " + s); }
    meta = rest.join("; ");
    if (!text && !title) text = meta;
  }
  // ERP-style "Key: Value" lines: lift the record type, status, issuer and date into the header fields
  const kvLines = text.split(/\n/).filter((l) => /^\s*[A-Z][A-Za-z /()-]{1,30}:\s*\S/.test(l));
  if (kvLines.length >= 3) {
    const kv: Record<string, string> = {};
    for (const l of kvLines) { const m = l.match(/^\s*([A-Z][A-Za-z /()-]{1,30}):\s*(.+)$/); if (m) kv[m[1].trim().toLowerCase()] = m[2].trim(); }
    const lift = ["record type", "type", "document type", "status", "issued by", "submitted by", "from", "source", "channel"].filter((k) => kv[k]).map((k) => k + ": " + kv[k]);
    if (lift.length) type = [type, ...lift].filter(Boolean).join("; ");
    if (!title && (kv["subject"] || kv["record type"])) title = kv["subject"] ? kv["subject"] : kv["record type"];
    if (!date && kv["date"]) date = kv["date"];
  }
  if (!id) id = "D" + (order + 1);
  const full = clean([title, type, date ? "date: " + date : "", meta, text].filter(Boolean).join(". "));
  if (rawIdOut === undefined || rawIdOut === "") rawIdOut = id;
  return { rawId: typeof rawIdOut === "number" ? rawIdOut : String(rawIdOut).trim(), id: id.trim(), title: clean(title), type: clean(type), date, text: clean(text), meta: clean(meta), full, order };
}

function findDocsArray(o: Record<string, unknown>): unknown {
  for (const k of ["documents", "docs", "records", "packet", "context", "evidence", "files", "items", "sources", "corpus", "materials"]) {
    const p = pick(o, [k]); if (p) return p[1];
  }
  for (const v of Object.values(o)) {
    if (v && typeof v === "object" && !Array.isArray(v)) { const inner = findDocsArray(v as Record<string, unknown>); if (inner) return inner; }
  }
  return null;
}

export function normalize(body: unknown): CaseInput {
  let o: Record<string, unknown> = {};
  if (typeof body === "string") { try { o = JSON.parse(body); } catch { o = { question: body }; } }
  else if (body && typeof body === "object") o = body as Record<string, unknown>;
  // unwrap { case: {...} } / { input: {...} } / { data: {...} }
  for (const k of ["case", "input", "data", "payload", "request"]) {
    const v = o[k]; if (v && typeof v === "object" && !Array.isArray(v) && !findDocsArray(o)) { o = { ...(v as Record<string, unknown>), ...o }; }
    else if (v && typeof v === "object" && !Array.isArray(v) && !pick(o, ["question", "query"])) { o = { ...(v as Record<string, unknown>), ...o }; }
  }
  const cid = pick(o, ["case_id", "caseId", "case", "caseID", "id", "case_no", "caseNumber", "case_number"]);
  const caseId = cid && (typeof cid[1] === "string" || typeof cid[1] === "number") ? (cid[1] as string | number) : null;
  const q = pick(o, ["question", "query", "prompt", "ask", "q", "task", "instruction", "message"]);
  const question = q ? clean(str(q[1]).slice(0, 4000)) : "";
  const rawDocs = findDocsArray(o);
  const docs: Doc[] = [];
  if (Array.isArray(rawDocs)) rawDocs.slice(0, MAX_RAW_DOCS).forEach((d, i) => docs.push(docFrom(d, i)));
  else if (rawDocs && typeof rawDocs === "object") Object.entries(rawDocs as Record<string, unknown>).slice(0, MAX_RAW_DOCS).forEach(([k, v], i) => {
    if (v && typeof v === "object" && pick(v as Record<string, unknown>, ID_KEYS)) docs.push(docFrom(v, i));
    else docs.push(docFrom(v, i, k));
  });
  else if (typeof rawDocs === "string") rawDocs.slice(0, MAX_DOC_TEXT * 10).split(/\n(?=\s*[\[(]?[A-Za-z]{0,6}[-_ ]?\d{1,4}[A-Za-z]?[\])]?\s*[:.\-|])/).forEach((d, i) => docs.push(docFrom(d, i)));
  // de-duplicate IDs (keep first occurrence's ID; later duplicates keep raw but are still readable)
  return { caseId, question, docs };
}
