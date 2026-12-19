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


// ---------- structured exports (CSV rows, key=value pairs, JSON text, whitespace tables) into plain sentences ----------
const KNOWN_KEY = /^(?:s\.?\s?no|sr|sl|#|enr_?no|enr|act_?bklg|tot_?bklg|bklg|name|student(?:_?name)?|full_?name|roll(?:_?no)?|roll_?number|reg(?:_?no)?|regno|registration(?:_?no)?|usn|prn|enrl\.?(?:_?no)?|enrol+ment(?:_?no)?|seat_?no|student_?id|id|br|branch|dept|department|discipline|programme|program|degree|course|batch|year|grad(?:uation)?_?year|passing_?year|year_?of_?passing|yop|cgpa\w*|cpi\w*|cgpi|gpa|sgpa\w*|spi|backlogs?\w*|active_?\w*|activebl|bl|arrears?\w*|kts?|atkts?|live_?kts?|cleared_?\w*|dead_?kts?|history\w*|attendance\w*|attn\w*|dob|date_?of_?birth|birth_?date|age|10th\w*|12th\w*|x_?\w*|xii_?\w*|class_?(?:10|12|x|xii)\w*|ssc\w*|hsc\w*|sslc\w*|tenth\w*|twelfth\w*|diploma\w*|gap\w*|status|result|remarks?|offer\w*|company|ctc\w*|lpa|category|placed|verified_?by|issued_?by|date|sem(?:ester)?\w*|marks|percentage|pct|registered|registration_?status|dues|disciplinary\w*)$/i;
const normKey = (k: string) => k.trim().replace(/^["']|["']$/g, "").toLowerCase().replace(/%/g, "_pct").replace(/[\s.-]+/g, "_").replace(/[^a-z0-9_#]/g, "").replace(/_+/g, "_").replace(/^_|_$/g, "");
let keyContext = "";
function humanKey(k: string, v: string): [string, string] {
  const key = k.trim().replace(/^["']|["']$/g, "");
  const n = normKey(key);
  if (/^(?:active|current|live|pending|count|no|number|total_active)$/.test(n) && /\b(backlogs?|arrears?|kts?|atkts?)\b/i.test(keyContext)) return ["active backlogs", v];
  if (/^(?:history|cleared|past|total|dead)$/.test(n) && /\b(backlogs?|arrears?|kts?|atkts?)\b/i.test(keyContext)) return ["backlog history", v];
  const num = /^-?\d+(?:\.\d+)?$/.test(v.trim());
  const pct = (label: string) => [label, num && !/%/.test(v) && parseFloat(v) > 10 ? v.trim() + "%" : v] as [string, string];
  if (/^(?:(?:act|curr|cur)_?(?:bklgs?|bl|blogs?|backlogs?|arrears?)|(?:active|live|pending)_?(?:bklgs?|blogs?)|active_?(?:backlogs?|bl|arrears?|kts?|atkts?)|(?:backlogs?|arrears?|kts?)_?(?:active|current|live|standing|pending)|live_?kts?|activebl|current_?backlogs?|standing_?arrears?|pending_?backlogs?|bl|backlogs?|arrears?|kts?|atkts?|no_?of_?backlogs?)$/.test(n)) return ["active backlogs", v];
  if (/^(?:(?:tot|total|cum|hist)_?(?:bklgs?|bl|blogs?)|cleared_?(?:backlogs?|arrears?|kts?)|dead_?kts?|(?:backlog|arrear)s?_?history|history_?of_?(?:backlogs?|arrears?)|past_?backlogs?|total_?backlogs?|backlogs?_?(?:cleared|ever|total))$/.test(n)) return ["backlog history", v];
  if (/^(?:c?gpa|cgpa\w*|cpi\w*|cgpi|cum_?gpa|cumulative_?gpa)$/.test(n)) { const rest = n.replace(/^(?:cgpa|cpi|cgpi|gpa|cum_?gpa|cumulative_?gpa)_?/, ""); return ["CGPA", rest ? v + " (" + rest.replace(/_/g, " ") + ")" : v]; }
  if (/^(?:sgpa|spi)\w*$/.test(n)) return ["SGPA", n.replace(/^(?:sgpa|spi)_?/, "") ? v + " (" + n.replace(/^(?:sgpa|spi)_?/, "").replace(/_/g, " ") + ")" : v];
  if (/^(?:class_?)?(?:12|xii)(?:th)?(?:_\w+)?$|^hsc\w*|^twelfth\w*|^puc\w*|^intermediate\w*/.test(n)) return pct("Class 12 marks");
  if (/^(?:class_?)?(?:10|x)(?:th)?(?:_\w+)?$|^ssc\w*|^sslc\w*|^tenth\w*|^matric\w*/.test(n)) return pct("Class 10 marks");
  if (/^diploma\w*/.test(n)) return pct("Diploma marks");
  if (/^(?:lectures?|classes|sessions|periods)_?(?:attended|present)/.test(n)) return ["attendance", v];
  if (/^(?:attendance|attn)\w*/.test(n)) return pct("attendance" + (n.replace(/^(?:attendance|attn)_?/, "") ? " (" + n.replace(/^(?:attendance|attn)_?(?:pct|percent|percentage)?_?/, "").replace(/_/g, " ") + ")" : "").replace(/ \(\)$/, ""));
  if (/^(?:roll(?:_?no)?|roll_?number|reg(?:_?no)?|regno|registration_?no|usn|prn|enrl_?(?:no)?|enr_?(?:no)?|enrol+ment(?:_?no)?|enrol+ment_?number|seat_?no|student_?id|adm(?:ission)?_?no)$/.test(n)) return ["roll no", v];
  if (/^student$/.test(n)) return [/\d/.test(v) ? "roll no" : "name", v];
  if (/^(?:name|student_?name|full_?name)$/.test(n)) return ["name", v];
  if (/^(?:branch|br|dept|department|discipline)$/.test(n)) return ["branch", v];
  if (/^(?:batch|grad(?:uation)?_?year|passing_?year|year_?of_?passing|yop|pass_?out_?year|expected_?(?:passing|graduation)(?:_?year)?)$/.test(n)) return ["graduating batch", v];
  if (/^(?:dob|date_?of_?birth|birth_?date)$/.test(n)) return ["date of birth", v];
  return [key.replace(/_/g, " "), v];
}
const unq = (s: string) => s.trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1").trim();
function splitRow(l: string, d: string): string[] {
  if (d !== ",") return l.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split(d === "  " ? /\s{2,}|\t/ : d.trim() === "\u2014" || d.trim() === "\u2013" ? /\s+[\u2014\u2013]\s+/ : d).map((x) => x.trim());
  const out: string[] = []; let cur = "", q = false;
  for (const ch of l) { if (ch === '"') q = !q; else if (ch === "," && !q) { out.push(cur.trim()); cur = ""; } else cur += ch; }
  out.push(cur.trim()); return out;
}
function rowSentences(keys: string[], vals: string[]): string[] {
  const pairs = keys.map((k, i) => humanKey(k, unq(vals[i] ?? ""))).filter(([k, v]) => v !== "" && !/^(?:s\.?\s?no|sr|sl|#|sem|semester|current sem(?:ester)?|year|yr|page)$/i.test(k));
  for (const p of pairs) if (p[0] === "name" && /^[A-Z][A-Z .'-]+$/.test(p[1])) p[1] = p[1].toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const who = [pairs.find(([k]) => k === "name")?.[1], pairs.find(([k]) => k === "roll no")?.[1]].filter(Boolean);
  const tag = who.length === 2 ? who[0] + " (" + who[1] + ")" : who[0] ?? "";
  const rest = pairs.filter(([k]) => k !== "name" && k !== "roll no");
  if (!rest.length) return [tag];
  return rest.map(([k, v]) => (tag ? tag + ", " : "") + k + ": " + v + ".");
}
export function structuredToProse(text: string, context = ""): string {
  if (!text || text.length > 200000) return text;
  text = text.replace(/\bACT_?BKLGS?\b(?![ \t]*\|)([ \t]*[=:]?[ \t]*)(?=\d)/g, "active backlogs: ").replace(/\bTOT_?BKLGS?\b(?![ \t]*\|)([ \t]*[=:]?[ \t]*)(?=\d)/g, "backlog history: ");
  keyContext = context + " " + text.slice(0, 200);
  // JSON objects written on one line of the text ("[type: erp] {\"roll\": ...}")
  text = text.split("\n").map((l) => { if (l.length > 5000 || !/\}\s*\]?\s*$/.test(l) || l.indexOf("{") < 0) return l; const m = l.match(/^(.*?)(\{.*\}|\[\s*\{.*\}\s*\])\s*$/); if (!m || m[1].length > 120) return l; try { const j = JSON.parse(m[2]); if (j && typeof j === "object") { const inner = structuredToProse(JSON.stringify(j), context); return (m[1].trim() ? m[1].trim() + "\n" : "") + inner; } } catch {} return l; }).join("\n");
  keyContext = context + " " + text.slice(0, 200);
  // JSON written into the text
  const tt = text.trim();
  if (/^[\[{]/.test(tt)) { try { const j = JSON.parse(tt); const lines: string[] = []; const walk = (o: any, pre: string) => { if (Array.isArray(o)) o.forEach((x, i) => (x && typeof x === "object" ? (lines.push(...(Object.keys(x).length ? rowSentences(Object.keys(x).filter((k) => typeof x[k] !== "object"), Object.keys(x).filter((k) => typeof x[k] !== "object").map((k) => String(x[k] ?? ""))) : [])), Object.keys(x).filter((k) => x[k] && typeof x[k] === "object").forEach((k) => walk(x[k], k))) : lines.push((pre ? pre + ": " : "") + String(x)))); else if (o && typeof o === "object") { const flat = Object.keys(o).filter((k) => o[k] === null || typeof o[k] !== "object"); if (flat.length) lines.push(...rowSentences(flat, flat.map((k) => String(o[k] ?? "")))); for (const k of Object.keys(o).filter((k) => o[k] && typeof o[k] === "object")) walk(o[k], k); } }; walk(j, ""); if (lines.length) return lines.join("\n"); } catch {} }
  const L = text.split("\n");
  const out: string[] = [];
  for (let i = 0; i < L.length; i++) {
    const line = L[i];
    if (line.length > 2000) { out.push(line); continue; }
    // a header row followed by data rows
    let done = false;
    const hdrLine = /^[^,|\t;]{2,60}?\s(?:\u2014|\u2013|-|:)\s+(?=\S+[,|\t;])/.test(line) ? line.replace(/^[^,|\t;]{2,60}?\s(?:\u2014|\u2013|-|:)\s+/, "") : line;
    for (const d of ["\t", "|", " \u2014 ", " \u2013 ", ",", ";", "  ", " "]) {
      if (d === " " && /[,|\t;]/.test(hdrLine)) continue;
      const h = (d === " " ? hdrLine.trim().split(/\s+/) : splitRow(hdrLine, d)).filter((x) => x !== "");
      if (h.length < 3 || h.length > 14) continue;
      if (!h.every((x) => /^[A-Za-z#][A-Za-z0-9_ .()%#/'-]{0,30}$/.test(x))) continue;
      const known = h.filter((x) => KNOWN_KEY.test(x.trim().replace(/[\s.-]+/g, "_").replace(/_+$/, "")) || KNOWN_KEY.test(normKey(x))).length;
      if (known < 2 || known < h.length / 2) continue;
      const rows: string[][] = []; let j = i + 1;
      for (; j < L.length; j++) {
        const r = L[j]; if (/^\s*\|?\s*:?-{2,}/.test(r)) continue;
        if (!r.trim()) break;
        if (d === " " && (/[:"=]/.test(r) || !/^\s*\S*\d/.test(r))) break;
        let cells = d === " " ? r.trim().replace(/\[[^\]]*\]|\([^)]*\)/g, (m) => m.replace(/\s+/g, "\u0001")).split(/\s+/).map((x) => x.replace(/\u0001/g, " ")) : splitRow(r, d);
        if (d === " ") { const ni = h.findIndex((x) => /^(?:name|student_?name|full_?name)$/i.test(x)); if (ni >= 0 && cells.length > h.length) { const right = h.length - ni - 1; cells = [...cells.slice(0, ni), cells.slice(ni, cells.length - right).join(" "), ...cells.slice(cells.length - right)]; } }
        if (d !== " " && d !== "  ") { while (cells.length > h.length && cells[cells.length - 1] === "") cells.pop(); if (cells.length < h.length) { while (cells.length < h.length) cells.push(""); } }
        if (!cells.some((c) => /\d/.test(c))) { if (!rows.length && j + 1 < L.length && /\d/.test(L[j + 1])) continue; break; }
        if (cells.length > h.length && d !== " ") cells = cells.slice(0, h.length);
        if (cells.length !== h.length) break;
        rows.push(cells);
      }
      if (!rows.length) continue;
      for (const r of rows) out.push(...rowSentences(h, r));
      if (j < L.length && L[j] !== undefined && L[j].trim() && !rows.length) out.push(L[j]);
      i = j - 1; done = true; break;
    }
    if (done) continue;
    // rule expressions ("cgpa>=7.5 ; active_backlogs==0 ; branch in {CSE, IT}")
    if (/\b[A-Za-z][A-Za-z0-9_]{1,30}\s*(?:==|>=|<=|=>|=<|!=|>|<)\s*[\w.]+|\b[A-Za-z_]{2,30}\s+(?:in|not in)\s*[{\[(]/.test(line)) {
      const OPW: Record<string, string> = { "==": ":", ">=": "at least", "=>": "at least", "<=": "at most", "=<": "at most", ">": "more than", "<": "less than", "!=": "not" };
      let l2 = line.replace(/\b([A-Za-z][A-Za-z0-9_]{1,30})\s*(==|>=|<=|=>|=<|!=|>|<)\s*([\w.]+%?)/g, (m, k, op, v) => { if (!/_/.test(k) && op !== "==" && op !== "!=" && !/^[a-z]+$/.test(k)) return m; const [hk, hv] = humanKey(k, v); return hk + (OPW[op] === ":" ? ": " : " " + OPW[op] + " ") + hv; });
      l2 = l2.replace(/\b([A-Za-z_]{2,30})\s+(not in|in)\s*[{\[(]([^}\])]*)[}\])]/g, (m, k, op, v) => { const [hk] = humanKey(k, ""); return (op === "in" ? hk + " only: " : hk + " not: ") + v.replace(/["']/g, ""); });
      out.push(l2.replace(/\s+;\s+/g, "; ")); continue;
    }
    // key=value pairs ("student=22CS118; name=\"Ritika Bose\"; active_backlogs=0")
    const kv = [...line.matchAll(/(?:^|[\s;,|])([A-Za-z][A-Za-z0-9_]{1,30})\s*=\s*("[^"]*"|'[^']*'|[^;,|\n]+?)(?=\s*(?:[;,|]|$|\s+[A-Za-z][A-Za-z0-9_]{1,30}\s*=))/g)];
    if (kv.length >= 2 && kv.some((m) => /_/.test(m[1]) || KNOWN_KEY.test(m[1]))) { out.push(...rowSentences(kv.map((m) => m[1]), kv.map((m) => m[2]))); continue; }
    out.push(line);
  }
  return out.join("\n");
}

/** bounds on one request: a real packet is far below these, and they keep every regex fast on hostile input */
const MAX_DOC_TEXT = 40000, MAX_RAW_DOCS = 400;
function docFrom(raw: unknown, order: number, fallbackId?: string): Doc {
  let rawIdOut: unknown = fallbackId;
  let id = fallbackId ?? "", title = "", type = "", text = "", meta = "", date: string | undefined;
  if (typeof raw === "string") {
    raw = raw.slice(0, MAX_DOC_TEXT);
    const m = (raw as string).match(LEAD_ID);
    if (!fallbackId && m) { id = m[1]; rawIdOut = m[1]; text = raw.slice(m[0].length); } else text = raw;
    { const segs: string[] = []; let mm: RegExpMatchArray | null; while (segs.length < 4 && (mm = text.match(/^\s*([^|\n\[]{2,100}?)\s+\|\s+(?=\S)/)) && !/\d\s*$/.test(mm[1]) && !/(?:>=|<=|\d{2,})/.test(mm[1])) { segs.push(mm[1].trim()); text = text.slice(mm[0].length); } if (segs.length) title = segs.join(" - "); }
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
  // a leading "[issued_by: Exam Cell | date: 2026-11-12 | status: final]" block is the record's metadata
  { const mb = text.match(/^\s*\[([^\]\n]{3,300})\]\s*/); if (mb && /\b\w+\s*[:=]\s*\S/.test(mb[1])) { const parts = mb[1].split(/\s*[|;]\s*/).map((p) => p.match(/^([A-Za-z _-]{2,30})\s*[:=]\s*(.+)$/)).filter(Boolean) as RegExpMatchArray[]; if (parts.length) { for (const p of parts) { const k = p[1].trim().toLowerCase().replace(/[_-]/g, " "); if (/^(date|dated|issued on|on)$/.test(k)) { if (!date) date = p[2].trim(); } else type = [type, k + ": " + p[2].trim()].filter(Boolean).join("; "); } text = text.slice(mb[0].length); } } }
  // dotted leaders in forms ("Name.............. Pranjal Dubey")
  text = text.replace(/([A-Za-z)\]])[ \t]*\.{4,}[ \t]*/g, "$1: ");
  text = structuredToProse(text, title);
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
