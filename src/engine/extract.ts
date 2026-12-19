import { Doc, CaseInput } from "./normalize";

// ---------- small helpers ----------
export const escRx = (s: string) => s.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
const WORDNUM: Record<string, number> = { zero: 0, nil: 0, none: 0, no: 0, one: 1, single: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const DIGITW: Record<string, string> = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };
// "seven point two" -> "7.2"
export function wordsToNumbers(s: string): string {
  const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const UNITS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
  s = s.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](one|two|three|four|five|six|seven|eight|nine))?\b(?=\s*(?:per\s?cent|percent|%|marks|months?|years?))/gi, (_m, t: string, u?: string) => String(TENS[t.toLowerCase()] + (u ? UNITS[u.toLowerCase()] : 0)));
  s = s.replace(/\b(three[- ]fourths?|three[- ]quarters?)\b(?:\s+of(?:\s+the)?)?/gi, "75%").replace(/\btwo[- ]thirds\b(?:\s+of(?:\s+the)?)?/gi, "66.67%");
  s = s.replace(/(\d)\s*(?:per\s?cent|percent)\b/gi, "$1%");
  // "Roll No. 23EC064", "Ref No 12": an identifier label, not the word "no"
  s = s.replace(/\b(roll|reg(?:istration)?|ref(?:erence)?|seat|enrol+ment|enrl|serial|sr|sl|s|certificate|cert|order|receipt|admission|application|form|record|circular|notice|memo|letter|file|batch|hall ticket|prn|usn|id|sanction|office order)(\.?\s*)no\b\.?/gi, "$1$2number");
  s = s.replace(/\b(?:printed|shown|stated|mentioned|given|written|typed|entered|recorded)\s+as\s+(\d+(?:\.\d+)?%?)([^]{0,140}?)\b(?:should|shall|is to|must|may|will)\s+(?:now\s+)?be\s+read\s+as\s+(\d+(?:\.\d+)?%?)/gi, (_m, _a: string, mid: string, b: string) => "revised to " + b + mid.replace(/\b(?:\d+(?:\.\d+)?)\b/g, " "));
  s = s.replace(/\b(?:should|shall|is to|must|may)\s+be\s+read\s+as\s+(\d+(?:\.\d+)?%?)/gi, "revised to $1");
  s = s.replace(/\b(not lower than|not less than|not below|at least|minimum(?: of)?|above|over|more than|less than|below|under|up to|at most|maximum(?: of)?)\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b(?!\s+point)/gi, (_m, a: string, w: string) => a + " " + ({ one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" } as Record<string, string>)[w.toLowerCase()]);
  s = s.replace(/\b(?:back[- ]?papers?|carry[- ]?overs?(?=\s*(?:\(|:|-|papers?|subjects?|courses?))|re-?sits?(?!\s+(?:exam|examination|result)))\b/gi, "backlogs");
  s = s.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+(?=(?:or (?:above|more|higher|below|less|fewer)|and above|cgpa|(?:gap |drop |break )?years?|(?:live |active |standing |pending |current )?(?:backlogs?|arrears?|kts?|atkts?)|lpa)\b)/gi, (w) => ({ one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" } as Record<string, string>)[w.trim().toLowerCase()] + " ");
  s = s.replace(/\b(cgpa|gpa|attendance)(\s*(?:of|is|:|=|-)?\s*)(one|two|three|four|five|six|seven|eight|nine|ten)\b(?!\s+point)/gi, (_m, a: string, sep: string, w: string) => a + sep + ({ one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" } as Record<string, string>)[w.toLowerCase()]);
  return s.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\s+point\s+((?:zero|one|two|three|four|five|six|seven|eight|nine)(?:\s+(?:zero|one|two|three|four|five|six|seven|eight|nine))*)\b/gi,
    (_m, a: string, b: string) => (a.toLowerCase() === "ten" ? "10" : DIGITW[a.toLowerCase()]) + "." + b.split(/\s+/).map((w) => DIGITW[w.toLowerCase()]).join(""));
}

export function splitClauses(text: string): string[] {
  // split on sentence ends (not decimals or abbreviations), semicolons, bullets, newlines
  text = text
    .replace(/\b([BM])\.\s?(E|Tech|Sc|Com|A|S|Des|Arch|Pharm|Ed|C\.A)\.?(?=[\s,/)(]|$)/g, "$1$2")
    .replace(/\b(No|Ref|Dr|Mr|Ms|Mrs|St|Govt|Dept|vs|approx|Sr|Jr|Prof|Rs|Reg|Sl|Sec|Sem|Std|viz|etc)\.(?=\s|\d)/gi, "$1")
    .replace(/\b(e\.g|i\.e)\./gi, (m) => m.replace(/\./g, ""))
    .replace(/\b([A-Z])\.(?=\s?[A-Z][a-z])/g, "$1");
  return text
    .replace(/(\d)\.(\d)/g, "$1\u0000$2")
    .split(/(?:^|\s)\(?1\)\s[\s\S]*\s\(?2\)\s/.test(text) ? /(?<=[.!?])\s+|[;\n\u2022]|\s+-\s+(?=[A-Z])|\s(?=\(?\d{1,2}\)\s)|\s(?=\([a-h]\)\s)/ : /(?<=[.!?])\s+|[;\n\u2022]|\s+-\s+(?=[A-Z])|\s(?=\([a-h]\)\s)/)
    .map((s) => s.replace(/\u0000/g, ".").trim())
    .filter((s) => s.length > 1);
}

// ---------- attributes ----------
export type Attr = "yeardown" | "special" | "subject" | "cert" | "age" | "debarred" | "internship" | "degree" | "lateral" | "ug" | "cgpa" | "backlogs" | "backlog_history" | "attendance" | "tenth" | "twelfth" | "diploma" | "batch" | "branch" | "placed" | "gap" | "disciplinary" | "dues" | "registered";
export const ATTR_LABEL: Record<Attr, string> = {
  yeardown: "No year down or detention", special: "Specialisation", subject: "Subject marks", cert: "Required certification", age: "Age", debarred: "Not debarred from placements", internship: "Verified internship", degree: "Degree programme", lateral: "Not a lateral-entry student",
  ug: "Degree aggregate",
  cgpa: "CGPA", backlogs: "Active backlogs", backlog_history: "Backlog history", attendance: "Attendance", tenth: "Class 10 marks", twelfth: "Class 12 marks", diploma: "Diploma marks",
  batch: "Graduating batch", branch: "Branch", placed: "Not already placed", gap: "Education gap", disciplinary: "No disciplinary action", dues: "No pending dues", registered: "Registered for placements",
};

const RX = {
  cgpa: /\b(c\.?\s?g\.?\s?p\.?\s?a\.?(?:'?s)?|cgpis?|c\.?p\.?i\.?|gpa|grade point average|aggregate grade|pointer)\b/i,
  backlog: /\b(failed or pending (?:courses|subjects|papers)|live kts?|backlogs?|arrears?|a\.?t\.?k\.?t\.?s?|back[- ]?papers?|supplementar(?:y|ies)|re-?appears?|kts?|failed (?:subjects?|papers?|courses?))\b/i,
  backlogHistory: /\b((?:any |a )?history of (?:any )?(?:backlogs?|arrears?|kts?)|(?:backlog|arrear)s? history|(?:dead|cleared|past|previous|total|cumulative) (?:backlogs?|arrears?)|(?:backlogs?|arrears?|kts?) (?:cleared|history)|ever (?:had|failed)|any backlogs? (?:in the past|ever)|(?:backlogs?|arrears?) (?:at any (?:time|point)|ever))\b/i,
  attendance: /\battendance\b/i,
  ug: /\b((?<=\d\s*%\s*)aggregate|aggregate\s+(?:in|of)\s+(?:the\s+)?(?:b\.?\s?tech|b\.?\s?e|ug|degree|graduation)|(?:in|of)\s+(?:the\s+)?(?:ug|u\.g\.|under-?graduation|graduation|degree)\b|aggregate(?=\s*(?:>=|≥|of|:|-)?\s*\d+(?:\.\d+)?\s*%)|graduation|(?:b\.?\s?tech|b\.?\s?e|ug|graduation|degree|b\.?\s?sc|bca|b\.?\s?com|engineering)\s+(?:aggregate|percentage|marks|programme)|aggregate (?:percentage|marks|score)|aggregate up to|ug programme|ug aggregate)\b/i,
  tenth: /\b(10th|tenth|class (?:x|10)\b|x(?:th)? (?:std|standard|class|board)|ssc|sslc|secondary school|matric(?:ulation)?)\b/i,
  twelfth: /\b(12th|twelfth|class (?:xii|12)\b|xii(?:th)?|hsc|higher secondary|intermediate|puc|pre-university|senior secondary)\b/i,
  diploma: /\bdiploma\b/i,
  batch: /\b(batch|graduat\w*|pass(?:ing|ed)?[- ]?outs?|passouts?|year of (?:passing|graduation|completion)|class of|completing (?:in|by)|degree completion|final[- ]year students?)\b/i,
  branch: /\b(branch(?:es)?|department|dept\.?|stream|discipline|specialization|specialisation|programme|program|degree)\b/i,
  placed: /\b(offer status\s*[:=-]\s*(?:held|accepted|active)|(?:was |been )?issued an offer|offer[^.;]{0,40}\b(?:status\s*:?\s*)?accepted|status\s*:?\s*accepted|offer[^.;]{0,30}\bdeclined|offer (?:accepted|letter issued|received|confirmed)|accepted the offer|status\s*:?\s*placed|(?:hold|holds|holding|has|have|having|accepted|with)\s+(?:an?\s+)?(?:[\w-]+\s+){0,2}(?:offer|job)s?|already placed|placed students?|is placed|was placed|been placed|got placed|placed (?:at|with|in)|holding an? (?:offer|job)|holds an? (?:offer|job)|has an? (?:offer|job)|accepted an? (?:offer|job)|offer letter|one (?:student|candidate),? one (?:offer|job)|one[- ]offer|unplaced|not (?:yet )?placed|no (?:job )?offers?|existing offer|prior offer|signed an? offer|joining letter)\b/i,
  gap: /\b(gap (?:year|years|in (?:studies|education|academics))|year gap|education(?:al)? gap|academic gap|break in (?:studies|education)|years? of gap)\b/i,
  disciplinary: /\b(disciplinary action|disciplinary proceedings?|disciplinary record|disciplinary penalty|disciplinary committee|probation|misconduct|malpractice|ragging|show[- ]cause|suspended from (?:the )?(?:college|institute|classes))\b/i,
  dues: /\b(pending (?:\w+ )?fees?|(?:\w+ )?fees? of rs\.?|dues statement|no-dues certificate|fee dues|fees? (?:due|pending|unpaid|outstanding)|no[- ]dues|dues (?:pending|outstanding|cleared)|pending dues|outstanding (?:fees?|dues))\b/i,
  registered: /\b(registered (?:on|with|for|in) (?:the )?(?:placement|portal|drive|t&p|tpo|campus)|placement registration|registration (?:status|form|for placements?)|opted (?:in|out)|not registered|unregistered|has registered|is registered)\b/i,
};

const BRANCHES: [string, RegExp][] = [
  ["CSBS", /\b(csbs|cs\s?&\s?bs|computer science (?:and|&) business systems)\b/i],
  ["CSE", /\b(cse|c\.s\.e\.?|computer science(?! (?:and|&) business)(?: (?:and|&) engineering)?|computer engineering|comp(?:uter)? sci\.?|cs|comps|computer(?=\s*(?:\/|,|&)\s*(?:it|ece|e&tc|entc|ai|aids|ai-ds|eee|ee|mech|civil|it\b))|computer(?=\s*(?:\)|$|\n|sem\b|semester\b|engg\b|dept\b|branch\b|batch\b|20\d\d)))\b/i],
  ["IT", /\b(it|information technology|i\.t\.)\b/],
  ["IT", /\binformation technology\b/i],
  ["ECE", /\b(ece|e\.c\.e\.?|electronics (?:and|&) communication(?: engineering)?|electronics and telecommunication|e&tc|entc|etc)\b/i],
  ["EEE", /\b(eee|e\.e\.e\.?|electrical (?:and|&) electronics(?: engineering)?|electrical engineering|ee)\b/i],
  ["ME", /\b(mech(?:anical)?(?: engineering)?|me)\b/i],
  ["CE", /\b(civil(?: engineering)?|ce)\b/i],
  ["CHE", /\b(chemical(?: engineering)?|che)\b/i],
  ["BT", /\b(biotech(?:nology)?|bt)\b/i],
  ["AIDS", /\b(ai\s?&\s?ds|aids|ai\s?(?:and|&)\s?data science|artificial intelligence (?:and|&) data science)\b/i],
  ["AIML", /\b(ai\s?&\s?ml|aiml|ai\s?(?:and|&)\s?ml|artificial intelligence (?:and|&) machine learning)\b/i],
  ["DS", /(?<!\b(?:ai|intelligence)\s?(?:and|&)\s?)\b(data science)\b/i],
  ["ISE", /\b(ise|information science)\b/i],
  ["MECHATRONICS", /\bmechatronics\b/i], ["PROD", /\bproduction\b/i], ["META", /\bmetallurg(?:y|ical)\b/i], ["TEXT", /\btextile\b/i], ["MINING", /\bmining engineering\b/i], ["BIOMED", /\bbiomedical\b/i], ["PETRO", /\bpetroleum\b/i],
  ["INSTR", /\binstrumentation\b/i], ["AERO", /\baero(?:nautical|space)?\b/i], ["AUTO", /\bautomobile\b/i],
];
export function branchesIn(s: string): string[] {
  const out = new Set<string>();
  for (const [code, rx] of BRANCHES) {
    if (code === "IT" && rx.source.includes("\\b(it|")) { if (/\bIT\b(?!\s+(?:services|support|help|helpdesk|cell|team|department|dept|office|policy|act|infrastructure|admin))/.test(s) || /\bI\.T\.?/.test(s)) out.add("IT"); continue; }
    if ((code === "ME" || code === "CE" || code === "EEE" || code === "BT" || code === "CSE" || code === "CHE") && /^\\b\(/.test(rx.source)) {
      // short codes must be upper-case in source text to count
      const m = s.match(new RegExp(rx.source, "gi"));
      if (m && m.some((x) => x.length > 3 || x === x.toUpperCase())) out.add(code);
      continue;
    }
    if (rx.test(s)) out.add(code);
  }
  return [...out];
}

// ---------- numbers ----------
interface Num { v: number; i: number; raw: string; pct: boolean; }
function numbersIn(s: string): Num[] {
  const out: Num[] = [];
  const rx = /(?<![\w./-])(?<!(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s)(\d{1,4}(?:\.\d+)?)(?![A-Za-z]{1,4}\d)(?![\d])(?!(?:st|nd|rd|th)\b)(?!(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))(\s*%|\s*percent\b|\s*per cent\b)?(?:\s*\/\s*(10|100|4)(?:\.0+)?)?/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(s))) out.push({ v: parseFloat(m[1]), i: m.index, raw: m[0], pct: !!m[2] || m[3] === "100" });
  return out;
}

// choose the number that belongs to a keyword: skip semester/year/ref numbers, prefer the first one after the keyword
const NOT_VALUE_BEFORE = /(sem(?:ester)?|year|yr|batch|class|std|standard|roll|ref|no\.?|#|part|phase|round|level|version|v|section|sec|after|till|until)\s*$/i;
export function pickNum(c: string, kwi: number, ok: (n: Num) => boolean, preferPct = false): Num | undefined {
  const all = numbersIn(c).filter(ok).filter((n) => (preferPct && n.pct) || !NOT_VALUE_BEFORE.test(c.slice(Math.max(0, n.i - 12), n.i)) || /(?:cgpa|gpa|of|:)\s*$/i.test(c.slice(Math.max(0, n.i - 8), n.i)) && !/(sem(?:ester)?|year|batch|class|roll|ref)\s*(of\s*)?$/i.test(c.slice(Math.max(0, n.i - 14), n.i)));
  if (!all.length) return undefined;
  if (preferPct && all.some((n) => n.pct)) { const p = all.filter((n) => n.pct); const pa = p.filter((n) => n.i >= kwi); return pa.length ? pa[0] : p.sort((a, b) => Math.abs(a.i - kwi) - Math.abs(b.i - kwi))[0]; }
  const after = all.filter((n) => n.i >= kwi);
  if (after.length) return after[0];
  return all.sort((a, b) => Math.abs(a.i - kwi) - Math.abs(b.i - kwi))[0];
}

// ---------- comparators ----------
export type Op = ">=" | ">" | "<=" | "<" | "==" | "in" | "notin" | "false" | "true";
export interface Criterion { attr: Attr; op: Op; value: number | string[] | boolean; text: string; docId: string; extra?: number; byBranch?: Record<string, number>; upToSem?: number; soft?: boolean; append?: "add" | "remove"; ratio?: number; ctc?: number; minDob?: number; refDate?: number; subject?: { name: string; code?: string }; certKey?: string; conv?: [number, number]; cat?: string; }

function comparatorFor(clause: string, kw: number, defaultOp: Op): Op {
  const c = clause.toLowerCase();
  const near = c; // whole clause is short
  if (/(at least|minimum|\bmin\.?\b|not (?:be )?(?:less|lower) than|no less than|not below|not be below|should not (?:be )?(?:fall )?below|(?:or|and) (?:above|more|higher|better)|>=|cut-?off|threshold|qualifying (?:mark|score))/.test(near)) return ">=";
  if (/(at most|maximum|\bmax\.?\b|not more than|no more than|not exceed|up to|upto|(?:or|and) (?:less|fewer|below)|<=|not (?:have )?more than)/.test(near)) return "<=";
  if (/(more than|greater than|higher than|above|exceed|over)\s*\d/.test(near)) return ">";
  if (/(less than|fewer than|lower than|below|under)\s*\d/.test(near)) return "<";
  return defaultOp;
}

// does the clause state a requirement (policy language)?
export const REQ_RX = /\b(may not|will not be allowed|not allowed|cannot|can not|barred|only|must|should|required?|requires|requirement|need(?:s|ed)?|eligib\w*|criteri\w*|cut-?off|minimum|maximum|at least|at most|no more than|not more than|not below|allowed|permitted|only (?:for|students|candidates|open)|open (?:to|for)|qualif\w*|mandatory|not eligible|ineligible|disqualif\w*|barred|cannot apply|can apply|may apply|shall)\b/i;

export function romanOrInt(s: string): number { if (/^\d+$/.test(s)) return +s; const v: Record<string, number> = { I: 1, V: 5, X: 10 }; let t = 0; const u = s.toUpperCase(); for (let i = 0; i < u.length; i++) { const a = v[u[i]], b = v[u[i + 1]] ?? 0; t += a < b ? -a : a; } return t; }
// ---------- dates and degrees ----------
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function parseDate(s: string): number | null {
  let m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?[\s,-]+(\d{4})\b/i);
  if (m) return Date.UTC(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), +m[1]);
  m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i);
  if (m) return Date.UTC(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), +m[2]);
  m = s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/); if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
  return null;
}
const DEGREES: [string, RegExp][] = [["BTECH", /\b(b\.?\s?tech|b\.?\s?e\.?(?=[\s/,)])|btech|bachelor of (?:technology|engineering))\b/i], ["MTECH", /\b(?:[mM]\.?\s?[tT][eE][cC][hH]\b|M\.\s?E\.?(?=[\s/,)]|$)|ME(?=\s+(?:in|\(|-|\u2013)\s*[A-Z][a-z]))/], ["MCA", /\b(mca|master of computer applications)\b/i], ["BCA", /\bbca\b/i], ["MBA", /\bmba\b/i], ["BSC", /\bb\.?\s?sc\b/i], ["MSC", /\bm\.?\s?sc\b/i], ["DIPLOMA", /\bdiploma (?:holders?|students?|programme)\b/i]];
export function degreesIn(s: string): string[] { return DEGREES.filter(([, rx]) => rx.test(s)).map(([d]) => d); }

// ---------- policy criteria extraction ----------
const PCT_ATTRS = new Set<Attr>(["attendance", "tenth", "twelfth", "diploma", "ug"]);
function splitParts(clause: string): string[] {
  return clause.replace(/(\d),(\d)/g, "$1\u0001$2").split(/,|\band\b|\bplus\b|\balong with\b|\bas well as\b/i).map((p) => p.replace(/\u0001/g, ",").trim()).filter(Boolean);
}
const NEG_ELIG = /\b(not eligible|ineligible|not be eligible|disqualif\w*|barred|cannot (?:apply|register|sit|participate)|will not be (?:considered|allowed|shortlisted)|not (?:be )?(?:allowed|permitted|considered)|are excluded|is excluded|rejected)\b/i;
function invert(op: Op): Op { return ({ ">=": "<", ">": "<=", "<=": ">", "<": ">=" } as Record<string, Op>)[op] ?? op; }
const HAS_OP = /(greater than|strictly|at least|minimum|\bmin\b|not (?:be )?(?:less|lower) than|no less than|not below|below|above|more than|less than|or (?:above|more|higher|better)|and above|>=|<=|>|<|cut-?off|at most|maximum|\bmax\b|no more than|not more than|up to|upto)/i;

/** the part of a notice that is in force: quoted earlier notices ("> ...", "--- earlier notice (superseded) ---") are history, not rules */
export function inForceText(t: string): string {
  const cut = t.search(/\n[ \t-]*(?:-{2,}|={2,}|\*{2,})?\s*(?:earlier|previous|old|original|superseded|quoted)\s+(?:notice|circular|version|criteria|text|message|mail)\b[^\n]*(?:superseded|withdrawn|for reference|quoted|below|follows|:|-{2,})|\n[ \t]*(?:-{3,}\s*)?(?:original message|forwarded message)\b|\n[ \t]*on [^\n]{5,80}\bwrote:/i);
  let s = cut > 0 ? t.slice(0, cut) : t;
  const unq = s.split("\n").filter((l) => !/^\s*>/.test(l)).join("\n");
  if (unq.trim().length > 20 && /\d/.test(unq)) s = unq;
  return s;
}
export function criteriaFromPolicy(doc: Doc): Criterion[] {
  const out: Criterion[] = [];
  const text = wordsToNumbers(doc.title + ". " + inForceText(doc.text)).replace(/\b(batch|graduating batch|year of passing|branch(?:es)?|cgpa|attendance)\s*\|\s*/gi, "$1 only ").replace(/\s*\|\s*/g, ": ");
  const add = (attr: Attr, op: Op, value: number | string[] | boolean, c: string, extra?: number) => {
    const cr: Criterion = { attr, op, value, text: c, docId: doc.id, ...(extra != null ? { extra } : {}) };
    const i = out.findIndex((x) => x.attr === attr);
    if (i < 0) out.push(cr); else out[i] = cr;
  };
  for (const clause of splitClauses(text)) {
    const c = clause;
    { const cn = c.replace(/\([^)]*\)/g, " "); if (/\b(is|are) not (?:considered|counted|relevant|required|applicable)\b|\bnot a (?:criterion|requirement)\b|\bdoes not matter\b|\bno (?:cgpa|minimum) (?:requirement|cut-?off)\b/i.test(cn) && !/\bmust|required|minimum\b/i.test(cn.replace(/not required/i, ""))) continue; }
    const parts = splitParts(c);
    const numericAttr = (attr: Attr, rx: RegExp, ok: (n: Num) => boolean, defOp: Op) => {
      if (rx.test(c)) { const mv = c.match(/\b(?:now\s+)?(?:relaxed|lowered|raised|revised|reduced|increased|changed|amended|updated|set)\s+(?:it\s+)?to\s+(\d+(?:\.\d+)?)/i) || c.match(/\bfrom\s+(\d+(?:\.\d+)?)\s*%?\s*to\s+(\d+(?:\.\d+)?)/i); if (mv) { const v = parseFloat(mv[mv.length - 1]); if (ok({ v, i: 0, raw: "", pct: PCT_ATTRS.has(attr) })) { add(attr, ">=", v, c); return; } } }
      for (let pi = 0; pi < parts.length; pi++) {
        const p = parts[pi]; const m = p.match(rx); if (!m) continue;
        const kwi = m.index ?? 0;
        let n = pickNum(p, kwi, ok, PCT_ATTRS.has(attr));
        let opSrc = p;
        if (!n && pi > 0) { n = pickNum(parts[pi - 1], 0, ok, PCT_ATTRS.has(attr)); opSrc = parts[pi - 1]; }   // "60% in Class 10 and Class 12"
        if (!n && pi + 1 < parts.length && !parts[pi + 1].match(RX.cgpa) ) { n = pickNum(parts[pi + 1], 0, ok, PCT_ATTRS.has(attr)); opSrc = parts[pi + 1]; }
        if (!n && PCT_ATTRS.has(attr)) { for (let k = pi - 2; k >= 0 && !n; k--) { const m2 = pickNum(parts[k], 0, ok, true); if (m2 && m2.pct) { n = m2; opSrc = parts[k]; } } }
        if (!n) continue;
        const moved = p.match(/\bfrom\s+(\d+(?:\.\d+)?)\s*%?\s*to\s+(\d+(?:\.\d+)?)/i) || p.match(/\b(?:lowered|raised|revised|reduced|increased|relaxed|changed|amended|updated|corrected|set)\s+(?:it\s+)?to\s+(\d+(?:\.\d+)?)/i);
        const v = moved ? parseFloat(moved[moved.length - 1]) : n.v;
        let op = /\d\s*\+/.test(opSrc) && !HAS_OP.test(opSrc) ? ">=" : HAS_OP.test(opSrc) ? comparatorFor(opSrc.replace(/from\s+\d+(?:\.\d+)?\s*%?\s*to/i, ""), 0, defOp) : defOp;
        if (NEG_ELIG.test(opSrc) && HAS_OP.test(opSrc)) op = invert(op);
        add(attr, op, v, c);
        return;
      }
    };
    numericAttr("cgpa", RX.cgpa, (n) => !n.pct && n.v > 0 && n.v <= 10, ">=");
    { const th = c.match(/\b(\d{2}(?:\.\d+)?)\s*%\s*(?:or above\s+|and above\s+)?(?:marks\s+)?throughout\b/i) || c.match(/\bthroughout\b[^.;]{0,30}?(\d{2}(?:\.\d+)?)\s*%/i); if (th && !RX.tenth.test(c) && !RX.twelfth.test(c)) { const v = parseFloat(th[1]); const orCg = RX.cgpa.test(c) && /\bor\b/i.test(c); for (const a of (orCg ? ["tenth", "twelfth"] : ["tenth", "twelfth", "ug"]) as Attr[]) if (!out.some((x) => x.attr === a)) add(a, ">=", v, c); } }
    { const dl = c.match(/^\s*(b\.?\s?tech|m\.?\s?tech|b\.?\s?e|m\.?\s?e|mca|mba|bca|b\.?\s?sc|m\.?\s?sc)\s*(?:students?)?\s*[:\-]/i); const cr = out.find((x) => x.attr === "cgpa"); if (dl && cr && cr.text === c) { const deg = degreesIn(dl[1] + " ")[0] ?? (/^m\.?\s?e/i.test(dl[1]) ? "MTECH" : "BTECH"); const prev = (out as any)._byDegree ?? {}; prev[deg] = cr.value as number; (out as any)._byDegree = prev; (cr as any).byDegree = { ...prev }; cr.value = Math.min(...Object.values(prev) as number[]); } }
    if (/\bprovisional\b[^.]{0,30}\bnot (?:be )?accepted\b|\bfinal declared results\b/i.test(c)) (out as any)._noProvisional = true;
    if (RX.backlog.test(c) && /\b(?:at the time of|before|by|on or before) (?:the )?joining\b/i.test(c)) (out as any)._backlogAtJoining = true;
    { const a4 = c.match(/\b(?:gpa|cgpa)\s+of\s+at least\s+(\d(?:\.\d+)?)\s*\/\s*4(?:\.0)?\b|\b(\d(?:\.\d+)?)\s*\/\s*4(?:\.0)?\s+(?:or above|and above|minimum)/i); const cr = out.find((x) => x.attr === "cgpa"); if (!a4 && cr && cr.text === c && (cr.value as number) <= 4 && /\b4(?:\.0)?[- ]point|\b4\.0 scale|\bout of 4\b|\/\s*4(?:\.0)?\b/i.test(c)) (cr as any).alt4 = cr.value; if (a4 && cr) { (cr as any).alt4 = parseFloat(a4[1] ?? a4[2]); if ((cr.value as number) <= 4) { const ten = c.match(/(\d+(?:\.\d+)?)\s+on the 10-point/i); if (ten) cr.value = parseFloat(ten[1]); } } }
    let perBranch = false;
    if (RX.cgpa.test(c)) {
      // "Minimum CGPA 7.0 for CSE and IT, 6.5 for all other branches"
      const segs = [...c.matchAll(/(\d+(?:\.\d+)?)\s*(?:cgpa\s*)?(?:and above\s*|or above\s*)?(?:for|in case of|from)\s+([^,;.]*?)(?=,|;|\.|$|\s\d)/gi)];
      if (segs.length >= 2) {
        const map: Record<string, number> = {};
        for (const s of segs) { const v = parseFloat(s[1]); if (!(v > 0 && v <= 10)) continue; if (/\b(all )?other|rest|remaining|everyone else\b/i.test(s[2])) map._other = v; else for (const b of branchesIn(s[2])) map[b] = v; }
        if (Object.keys(map).length >= 2) { const cr = out.find((x) => x.attr === "cgpa"); if (cr) { cr.byBranch = map; cr.value = Math.min(...Object.values(map)); perBranch = true; } }
      }
      const sem = c.match(/\b(?:up to|upto|through|till|until|after|including)\s+(?:and including\s+)?(?:semester|sem)\s*(\d)/i);
      if (sem) { const cr = out.find((x) => x.attr === "cgpa"); if (cr) cr.upToSem = +sem[1]; }
    }
    numericAttr("attendance", RX.attendance, (n) => n.v > 1 && n.v <= 100, ">=");
    { const sm = RX.attendance.test(c) && c.match(/\b(?:semester|sem)\s*([IVX]{1,4}|\d{1,2})\b/i); const cr = out.find((x) => x.attr === "attendance"); if (sm && cr && cr.text === c) (cr as any).sem = romanOrInt(sm[1]); }
    const pctOk = (n: Num) => (n.pct || n.v > 10) && n.v <= 100;
    const orDiploma = /\b(or|\/)\s*diploma\b/i.test(c) || /\bOR\b[^.;]{0,10}\bdiploma\b/i.test(c);
    // "60% or 6.5 CGPA in degree": one requirement with two ways to meet it
    { const om = c.match(/\b(\d+(?:\.\d+)?)\s*%\s*(?:aggregate\s*|marks\s*)?(?:or|\/)\s*(?:a\s+)?(?:cgpa\s*(?:of\s*)?)?\d+(?:\.\d+)?\s*(?:cgpa|cgpi)?\b/i) || c.match(/\bcgpa\b[^.;]{0,20}\d+(?:\.\d+)?\s*(?:or|\/)\s*(\d+(?:\.\d+)?)\s*%/i); const cr = out.find((x) => x.attr === "cgpa"); if (om && cr) (cr as any).altPct = parseFloat(om[1]); }
    // "either a CGPA of at least 7.0 or an aggregate of at least 70% (meeting either one is sufficient)"
    let eitherOr = false;
    { const em = /\b(?:aggregate|percentage)\b(?:[^.;]|\.\d){0,40}\bor\b(?:[^.;]|\.\d){0,10}\b(?:cgpa|cpi)\b|\b(?:either\b(?:[^.;]|\.\d){0,20}\b(?:cgpa|cpi|gpa)\b(?:[^.;]|\.\d){0,40}\bor\b(?:[^.;]|\.\d){0,30}\b(?:aggregate|percentage)|\b(?:cgpa|cpi|gpa)\b(?:[^.;]|\.\d){0,40}\bor\b(?:[^.;]|\.\d){0,30}\b(?:aggregate|percentage)\b(?:[^.;]|\.\d){0,60}\b(?:either|any one|whichever)\b)/i.test(c); const pm = em ? c.match(/\b(?:aggregate|percentage)\b[^.;%]{0,30}?(\d+(?:\.\d+)?)\s*%/i) : null; const cr = out.find((x) => x.attr === "cgpa"); if (pm && cr) { (cr as any).altPct = parseFloat(pm[1]); eitherOr = true; } }
    if (!eitherOr && !/\b\d+(?:\.\d+)?\s*%\s*(?:aggregate\s*|marks\s*)?(?:or|\/)\s*(?:a\s+)?(?:cgpa\s*(?:of\s*)?)?\d+(?:\.\d+)?\s*(?:cgpa|cgpi)?\b/i.test(c) && !/\bcgpa\b[^.;]{0,20}\d+(?:\.\d+)?\s*(?:or|\/)\s*\d+(?:\.\d+)?\s*%/i.test(c)) numericAttr("ug", RX.ug, pctOk, ">=");
    numericAttr("tenth", RX.tenth, pctOk, ">=");
    numericAttr("twelfth", RX.twelfth, pctOk, ">=");
    if (!orDiploma) numericAttr("diploma", RX.diploma, pctOk, ">=");
    // backlogs: active vs history
    for (let p of parts) {
      const mb = p.match(RX.backlog); if (!mb) continue;
      const HP = /\(?\s*(?:\bhistory of (?:backlogs?|arrears?|kts?)\b[^.;)]{0,20}\b(?:is |are )?(?:permitted|allowed|accepted|not considered|no bar|fine)\b|\b(?:permitted|allowed)\b[^.;)]{0,10}\bhistory of (?:backlogs?|arrears?|kts?))\s*\)?/i;
      const hup = c.match(/\bhistory of (?:backlogs?|arrears?|kts?)\b[^.;]{0,20}\b(?:permitted|allowed|accepted)\s+(?:up ?to|upto|maximum(?: of)?|max\.?)\s*(\d+|one|two|three|four)\b/i);
      if (hup && /history of/i.test(p)) { add("backlog_history", "<=", /^\d+$/.test(hup[1]) ? +hup[1] : WORDNUM[hup[1].toLowerCase()], c); continue; }
      if (HP.test(p)) { p = p.replace(HP, " "); if (!RX.backlog.test(p)) continue; }
      const history = (RX.backlogHistory.test(p) || /\b(ever|even if (?:since )?cleared|at any (?:time|point)|in the past|including cleared|cleared or not|over the (?:whole|entire) (?:programme|program|course|degree)|during the (?:whole |entire )?(?:programme|program|course|degree)|in total|altogether)\b/i.test(c) || /\bhad\b[^.;]{0,20}\b(?:backlogs?|arrears?)\b/i.test(p)) && !/\b(active|current|live|pending|standing|outstanding|uncleared)\b/i.test(p);
      const attr: Attr = history ? "backlog_history" : "backlogs";
      const mt = c.match(/\b(?:more than|above|over|exceeding)\s+(\d+|one|two|three|four)\s+(?:active\s+|standing\s+|live\s+|pending\s+)?(?:backlogs?|arrears?|kts?)\b/i);
      if (mt && (NEG_ELIG.test(c) || /\bno (?:student|candidate)s?\b/i.test(c) || /\bmay (?:not )?(?:register|apply|sit)\b/i.test(c))) { add(attr, "<=", /^\d+$/.test(mt[1]) ? +mt[1] : WORDNUM[mt[1].toLowerCase()], c); continue; }
      if (/\b(no|zero|nil|without|free of|clear of|not (?:have|carry) any|none)\b[^.,]{0,40}\b(backlogs?|arrears?|atkt|kt|back[- ]?papers?)/i.test(p) || /\b(?:koi\s+(?:bhi\s+)?)?(?:active\s+|live\s+)?(?:backlogs?|arrears?|kts?|atkts?)\b[^.,;]{0,25}\b(?:nahi|nahin|nai|na)\b(?:\s+(?:hona|hone|hon|chahiye))?/i.test(p) || /\b(backlogs?|arrears?)\b[^.]{0,25}\b(not (?:allowed|permitted|accepted)|disqualif\w*|must be (?:zero|nil|cleared|none)|should be (?:zero|nil|cleared|none)|: ?(?:0|nil|none|zero))\b/i.test(p) || /\ball (?:backlogs?|arrears?) (?:must|should) (?:be )?cleared\b/i.test(p) || /\bany (?:backlog|arrear)\b[^.]{0,40}\bdisqualif/i.test(c)) { add(attr, "<=", 0, c); continue; }
      if (/\b(?:who|that)\s+(?:have|has|had)\b[^.]{0,60}\b(?:had|have|has|carried)\s+(?:a|an|any)?\s*(?:backlogs?|arrears?|kts?|atkts?)\b/i.test(c) && NEG_ELIG.test(c) && /\b(at any time|ever|whether or not|even if|subsequently cleared|cleared or not)\b/i.test(c)) { add("backlog_history", "<=", 0, c); continue; }
      if (/\b(with|having|carrying|who have|who has)\s+(?:any\s+)?(?:history of\s+)?(?:live|active|pending|standing|current|outstanding)?\s*(?:backlogs?|arrears?|kts?|atkts?)\b/i.test(p) && NEG_ELIG.test(c) && !/\d/.test(p.replace(/\b(?:kt|atkt)s?\b/gi, ""))) { add(attr, "<=", 0, c); continue; }
      const n = pickNum(p, 0, (x) => !x.pct && Number.isInteger(x.v) && x.v <= 20);
      if (n) { let op = comparatorFor(p, 0, "<="); if (NEG_ELIG.test(c) && HAS_OP.test(p)) op = invert(op); else if (op === ">=" || op === ">") op = "<="; add(attr, op, n.v, c); continue; }
      const w = p.match(/\b(one|two|three|four|five)\b/i);
      if (w && REQ_RX.test(c)) { let op = comparatorFor(p, 0, "<="); if (op === ">=" || op === ">") op = "<="; add(attr, op, WORDNUM[w[1].toLowerCase()], c); }
    }
    if (RX.backlog.test(c) && /\bnone\s+(?:may|shall|should|can|must)\s+(?:be|remain)\s+(?:pending|active|live|outstanding|uncleared)\b/i.test(c)) add("backlogs", "<=", 0, c);
    if (/\b(?:cleared|passed)\s+all\s+(?:the\s+)?(?:subjects|papers|courses|exams?)\s+in\s+(?:the\s+|their\s+)?first attempt\b|\bwithout any (?:re-?appear|arrear|backlog)s?\b[^.]{0,20}\b(?:ever|history)\b/i.test(c)) add("backlog_history", "<=", 0, c);
    if (/\b(?:must have |should have |having )?cleared (?:every|all) (?:the )?(?:courses?|subjects?|papers?)\b(?! in the first attempt)/i.test(c) && !/first attempt/i.test(c) && !out.some((x) => x.attr === "backlogs")) add("backlogs", "<=", 0, c);
    // batch / graduation year
    const cNoDates = c.replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+20\d\d\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+20\d\d\b|\b\d{1,2}[./-]\d{1,2}[./-]20\d\d\b|\b20\d\d-\d{2}-\d{2}\b/gi, " ");
    const yrs = [...cNoDates.matchAll(/\b(20[1-4]\d)\b/g)].map((m) => +m[1]);
    if (yrs.length && RX.batch.test(c)) {
      const negative = /\b(not (?:be )?(?:considered|eligible|allowed)|excluded|ineligible|cannot apply|barred|will not)\b/i.test(c);
      const range = cNoDates.match(/\b(20[1-4]\d)\s*[-\u2013/]\s*(20[1-4]\d|\d{2})\b/);
      let years: string[];
      if (range) { let end = range[2]; if (end.length === 2) end = "20" + end; years = [end]; }
      else years = [...new Set(yrs.map(String))];
      const inParens = years.every((y) => new RegExp("\\([^)]*" + y + "[^)]*\\)").test(c)) && !/\b(only|restricted|exclusively)\b[^.]{0,30}\b20[1-4]\d/i.test(c.replace(/\([^)]*\)/g, ""));
      if (negative) { if (!out.some((x) => x.attr === "batch")) add("batch", "notin", years, c); }
      else if (REQ_RX.test(c) || /\bonly\b/i.test(c)) { add("batch", "in", years, c); const cr = out.find((x) => x.attr === "batch"); if (cr) cr.soft = inParens; }
    }
    // "MCA students of the 2027 batch may also apply. For MCA students the CGPA cut-off is 7.5"
    { const dg = degreesIn(c); if (dg.length && /\b(may also apply|are also eligible|can also apply|also open to|now also eligible)\b/i.test(c)) { const cr: Criterion = { attr: "degree", op: "in", value: dg, text: c, docId: doc.id, append: "add" }; out.push(cr); }
      const dc = c.match(/\bfor\s+(mca|m\.?\s?tech|mba|bca|b\.?\s?sc|m\.?\s?sc)\s+students?\b[^.]{0,40}?\b(?:cgpa|cut-?off)[^.]{0,20}?(\d+(?:\.\d+)?)/i);
      if (dc) { const d = degreesIn(dc[1])[0]; if (d) out.push({ attr: "cgpa", op: ">=", value: parseFloat(dc[2]), text: c, docId: doc.id, byDegree: { [d]: parseFloat(dc[2]) } } as any); }
      if (dg.length && /\b(may also apply|are also eligible|can also apply)\b/i.test(c)) continue; }
    // amendments to the branch list
    const addB = c.match(/\b(is|are)\s+(added to|included in)\s+(?:the\s+)?(?:list of\s+)?(?:eligible|allowed|permitted)?\s*branch/i) || (/\b(?:students?|branch(?:es)?|candidates?)\b[^.]{0,20}\b(?:is|are)\s+(?:now\s+)?also\s+(?:eligible|allowed|permitted|included)\b|\bnow also open to\b|\bextended to (?:include )?\b/i.test(c) ? [c] as any : null) || c.match(/\b(add(?:s|ed)?|include[sd]?)\b[^.]{0,60}\bto (?:the )?(?:list of )?(?:eligible )?branches\b/i);
    const remB = c.match(/\b(is|are)\s+(removed from|excluded from|dropped from)\s+(?:the\s+)?(?:list of\s+)?(?:eligible|allowed)?\s*branch/i);
    if ((addB || remB) && branchesIn(c).length) { const cr: Criterion = { attr: "branch", op: "in", value: branchesIn(c), text: c, docId: doc.id, append: addB ? "add" : "remove" }; const i = out.findIndex((x) => x.attr === "branch"); if (i < 0) out.push(cr); else out[i] = cr; continue; }
    // branch
    if (!perBranch && (RX.branch.test(c) || /\b(open (?:only )?(?:to|for)|only for|students of|hiring from|recruit(?:ing|s)? from)\b/i.test(c) || (/\b(BE|BTech|B\.?E|B\.?Tech|MTech|MCA)\b/.test(c) && branchesIn(c).length >= 1) || (branchesIn(c).length >= 2 && /^\W*(?:[A-Z&/ .,-]|and\b|or\b)+\b(?:only)?\b/.test(c)) || (branchesIn(c).length >= 1 && /\bonly\b/i.test(c) && !/\b(cgpa|%|backlog)\b[^.]{0,20}\bonly\b/i.test(c)))) {
      const br = branchesIn(c);
      if (br.length && (REQ_RX.test(c) || /\b(open|only|eligible branches|branches|hiring from|recruit\w* from)\b/i.test(c) || br.length >= 2)) {
        if (/\b(all branches|any branch|every branch|all (?:engineering )?disciplines|all streams)\b/i.test(c) && !/\b(except|other than|excluding)\b/i.test(c)) { /* no constraint */ }
        else if (/\b(except|other than|excluding|not (?:open|eligible|allowed)|barred|cannot)\b/i.test(c)) add("branch", "notin", br, c);
        else add("branch", "in", br, c);
      }
    }
    // already placed / offer rules
    if (RX.placed.test(c) || /\bholding (?:an? )?(?:[\w-]+ )?(?:offer|job)\b|\b(?:one|1) (?:student|candidate),? (?:one|1)\b|\bdream\b|\balready hold\b/i.test(c)) {
      const neg = /\b(not|no|ineligible|cannot|can't|barred|excluded|only unplaced|unplaced only|disqualif\w*)\b/i.test(c) || /\bunplaced\b/i.test(c) && /\b(only|must|eligible|open to|allowed|may apply)\b/i.test(c);
      const cw = c.replace(/\b(double|twice)\b/gi, "2 times").replace(/\b(triple|thrice)\b/gi, "3 times");
      const ratio = cw.match(/\bat least\s*(\d+(?:\.\d+)?)\s*(?:x|times)\b/i) || cw.match(/(\d+(?:\.\d+)?)\s*(?:x|times)\s+(?:their|the|his|her)\s+(?:accepted |current |existing )?(?:offer|ctc|package)/i);
      if (ratio) { const ctc = c.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?)/i) || text.match(/\bctc\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?)/i) || text.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?)/i); add("placed", "false", false, c); const cr = out.find((x) => x.attr === "placed")!; cr.ratio = parseFloat(ratio[1]); if (ctc) cr.ctc = parseFloat(ctc[1]); }
      else if (neg && /\bdream\b/i.test(c) && /\b(regular|non-?dream|normal)\b[^.]{0,60}\b(may|can|are allowed|eligible)\b/i.test(c) && !/\bsuper[- ]dream\b/i.test(c)) { add("placed", "false", false, c); out.find((x) => x.attr === "placed")!.cat = "dream"; }
      else if (neg && /\bdream[- ]?(?:category|company|offer)\b/i.test(c) && !/\bnon-?dream\b[^.]{0,30}\bnot\b/i.test(c)) { add("placed", "false", false, c); out.find((x) => x.attr === "placed")!.cat = "dream"; }
      else if (neg) { const lpa = c.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?|l\.p\.a)/i); add("placed", "false", false, c, lpa ? parseFloat(lpa[1]) : undefined); }
      else if (/\b(?:may|can) apply only if\b|\bonly if\b/i.test(c)) { const cap = c.match(/\b(?:below|less than|under|lower than)\s*(?:rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?)/i); if (cap) add("placed", "false", false, c, parseFloat(cap[1])); }
    }
    { const f = c.match(/percentage(?:\s+equivalent)?\s*=\s*\(?\s*(?:cgpa|cgpi|gpa)\s*[-\u2212]\s*(\d+(?:\.\d+)?)\s*\)?\s*[x\u00d7*]\s*(\d+(?:\.\d+)?)/i) || c.match(/percentage(?:\s+equivalent)?\s*=\s*(?:cgpa|cgpi|gpa)\s*[x\u00d7*]\s*(\d+(?:\.\d+)?)/i); if (f) { const cr = out.find((x) => x.attr === "ug"); const conv: [number, number] = f.length === 3 ? [parseFloat(f[1]), parseFloat(f[2])] : [0, parseFloat(f[1])]; if (cr) cr.conv = conv; else (out as any)._conv = conv; } }
    { const sp = c.match(/\bspeciali[sz]ation\s+(?:in\s+)?((?:[A-Z][A-Za-z&]*\s*(?:,|or|and|\/)?\s*){1,6})(?:\s+only|[.;]|$)/); if (sp) { const list = sp[1].split(/\s*(?:,|\bor\b|\band\b|\/)\s*/).map((s) => s.trim().toLowerCase()).filter(Boolean); if (list.length) add("special", "in", list, c); } }
    if (/\b(year[- ]?down|year[- ]?drop|year[- ]?back|detained|detention)\b/i.test(c) && (/\bno\b/i.test(c) || NEG_ELIG.test(c) || REQ_RX.test(c))) add("yeardown", "false", false, c);
    // marks in a named subject ("at least 60 out of 100 in Digital Electronics (EC302)")
    {
      const sm = c.match(/\b(?:at least|minimum(?: of)?|not less than)\s+(\d+(?:\.\d+)?)\s*(?:%|percent|out of 100|\/100|marks)?\s+(?:marks\s+)?in\s+(?:the\s+)?([A-Z][A-Za-z&-]*(?:\s+(?:and\s+|&\s+|of\s+)?[A-Z][A-Za-z&-]*){0,5})(?:\s*\(([A-Z]{2,4}\s?-?\d{3,4})\))?/);
      if (sm && !/^(Class|Std|Standard|SSC|HSC|Attendance|CGPA|GPA|B|BTech|Degree|Graduation|Aggregate|X|XII|Diploma|UG|Semester|Sem)\b/i.test(sm[2])) { add("subject", ">=", parseFloat(sm[1]), c); const cr = out.find((x) => x.attr === "subject")!; cr.subject = { name: sm[2].trim(), code: sm[3]?.replace(/\s|-/g, "") }; }
    }
    // a required certification
    if (/\bcertif\w*\b/i.test(c) && /\b(must|should|required|mandatory|compulsory|need(?:s|ed)?)\b/i.test(c) && !/\bnot (?:required|mandatory|needed)\b/i.test(c)) {
      const key = (c.match(/\b([A-Z]{2,}[A-Za-z0-9]*|Azure|Google|Oracle|Salesforce|Cisco|Microsoft|Red Hat|NPTEL|Coursera)\b/g) ?? []).find((w) => !/^(CGPA|GPA|CSE|IT|ECE|EEE|ME|CE|MCA|LPA|TPO|B|FINAL)$/.test(w));
      if (key) { add("cert", "true", true, c); out.find((x) => x.attr === "cert")!.certKey = key; }
    }
    // age
    if (/\b(age|aged|older than|younger than|years? old|years? of age|born (?:on or )?(?:after|before))\b/i.test(c)) {
      const born = c.match(/\bborn (on or )?after\s+(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|[^.;,]+?\d{4})/i);
      if (born) { const d = parseDate(born[2]); if (d) { add("age", "<=", 0, c); const cr = out.find((x) => x.attr === "age")!; cr.minDob = born[1] ? d : d + 86400000; } }
      else {
        const n = pickNum(c, 0, (x) => x.v >= 15 && x.v <= 60 && Number.isInteger(x.v));
        if (n) { let op: Op = /\b(older than|more than|above|over|exceed)/i.test(c) && NEG_ELIG.test(c) ? "<=" : /\b(not older than|at most|maximum|max|up to|upto|below|under|less than|not exceed)/i.test(c) ? (/\b(below|under|less than)\b/i.test(c) ? "<" : "<=") : "<="; add("age", op, n.v, c); const ref = c.match(/\b(?:on|as on|as of)\s+([^.;]+?\d{4})/i); const cr = out.find((x) => x.attr === "age")!; if (ref) { const d = parseDate(ref[1]); if (d) cr.refDate = d; } }
      }
    }
    // debarment, internship, degree programme, lateral entry
    if (/\b(debar\w*|blacklist\w*|barred from (?:placements?|campus)|suspended from placements?)\b/i.test(c) && (NEG_ELIG.test(c) || REQ_RX.test(c) || /\bno\b/i.test(c))) add("debarred", "false", false, c);
    if (/\binternship\b/i.test(c) && /\b(mandatory|must|required|compulsory|need(?:s|ed)?|should have|completed|verified)\b/i.test(c) && !/\bnot (?:required|mandatory|needed)\b/i.test(c)) add("internship", "true", true, c);
    if (/\blateral[- ]entry\b/i.test(c) && NEG_ELIG.test(c)) add("lateral", "false", false, c);
    { const dg = degreesIn(c); if (dg.length && /\b(only|open to|open for|eligible|students of|programmes?|degrees?|allowed|also)\b/i.test(c) && !/\b(all degrees|any degree)\b/i.test(c)) {
      if (/\b(also eligible|also allowed|are also|is also|added)\b/i.test(c) && out.some((x) => x.attr === "degree")) { const cr = out.find((x) => x.attr === "degree")!; cr.value = [...new Set([...(cr.value as string[]), ...dg])]; }
      else if (/\b(not eligible|excluded|except|other than|cannot)\b/i.test(c)) add("degree", "notin", dg, c);
      else if (!out.some((x) => x.attr === "degree")) { add("degree", "in", dg, c); const cr = out.find((x) => x.attr === "degree")!; cr.soft = true; }
    } }
    // gap
    if (RX.gap.test(c) || /\bgap\b/i.test(c) && /\b(year|years)\b/i.test(c) && REQ_RX.test(c)) { const gp = parts.find((p) => /\bgap\b/i.test(p)) ?? c; const zero = /\b(no|zero|nil|without)\b[^.]{0,25}gap/i.test(gp) && !/\b(?:no|not) more than\b/i.test(gp) && !NEG_ELIG.test(gp); const gm = gp.match(/\b(\d{1,2})\s*months?\b/i); const n = gm ? { v: +(+gm[1] / 12).toFixed(3), i: 0, raw: gm[0], pct: false } as any : pickNum(gp, 0, (x) => x.v <= 10); if (zero && !gm) add("gap", "<=", 0, c); else if (n) { let op = comparatorFor(gp, 0, "<="); if (NEG_ELIG.test(gp)) op = invert(op); if (/\bnot\b[^.;]{0,30}\b(?:more than|exceed\w*|over|above|longer than)\b/i.test(gp) && !/\b(?:shall not be|not be)\s+(?:eligible|considered|allowed)\b/i.test(gp)) op = "<="; add("gap", op, n.v, c); } else if (NEG_ELIG.test(gp)) add("gap", "<=", 0, c); }
    if (RX.disciplinary.test(c) && (REQ_RX.test(c) || /\bno\b/i.test(c))) { add("disciplinary", "false", false, c); if (/\b(clearance|certificate|noc|no objection|confirming|confirmation|certif\w+ by|issued by)\b/i.test(c)) { const cr = out.find((x) => x.attr === "disciplinary"); if (cr) cr.soft = false; } }
    if (RX.dues.test(c) && (REQ_RX.test(c) || /\bno\b/i.test(c))) add("dues", "false", false, c);
    if (RX.registered.test(c) && REQ_RX.test(c)) add("registered", "true", true, c);
  }
  return out;
}

// ---------- facts from a record ----------
export interface Fact { attr: Attr; value: number | string[] | boolean | "unknown"; docId: string; text: string; extra?: number; sem?: number; dob?: number; cat?: string; }

function correctedNumber(c: string, nums: Num[]): Num | undefined {
  // "from 7.2 to 6.8" -> 6.8 ; "6.8 instead of 7.2" -> 6.8 ; "should read 6.8" ; "revised to 6.8"
  const ft = c.match(/from\s+(\d+(?:\.\d+)?)\s*%?\s*(?:\/\s*10\s*)?(?:\)|,)?\s*to\s+(\d+(?:\.\d+)?)/i);
  if (ft) return nums.find((n) => n.v === parseFloat(ft[2]) && n.i > (ft.index ?? 0)) ?? { v: parseFloat(ft[2]), i: 0, raw: ft[2], pct: false };
  const io = c.match(/(\d+(?:\.\d+)?)\s*%?\s*(?:\/\s*10\s*)?\(?\s*(?:instead of|in place of|and not|not)\s+(\d+(?:\.\d+)?)/i);
  if (io) return { v: parseFloat(io[1]), i: io.index ?? 0, raw: io[1], pct: false };
  const sr = c.match(/(?:should (?:read|be)|correct(?:ed)? (?:value|figure|cgpa|count|number)?\s*(?:is|=|:)?|revised to|updated to|amended to|changed to|corrected to|now (?:reads|stands at|is)|actual (?:value|cgpa|count)?\s*(?:is|=|:)?)\s*(?:as\s+)?(\d+(?:\.\d+)?)/i);
  if (sr) return { v: parseFloat(sr[1]), i: sr.index ?? 0, raw: sr[1], pct: false };
  const cf = c.match(/\bcorrect(?:ed)? (?:figure|value|percentage|cgpa|marks?|count|number|grade)\b[^.]{0,50}?\b(?:is|reads|=|:)\s*(\d+(?:\.\d+)?)/i);
  if (cf) return { v: parseFloat(cf[1]), i: cf.index ?? 0, raw: cf[1], pct: false };
  const ea = c.match(/\b(?:entered|recorded|shown|printed|mentioned|listed|captured|uploaded)\s+as\s+(\d+(?:\.\d+)?)/i);
  if (ea && nums.length >= 2) { const o = nums.find((n) => n.v !== parseFloat(ea[1])); if (o) return o; }
  const wrong = c.match(/(\d+(?:\.\d+)?)[^.]{0,30}\b(wrong(?:ly)?|incorrect(?:ly)?|erroneous(?:ly)?|mistaken(?:ly)?|typo|clerical error)\b/i);
  if (wrong && nums.length >= 2) return nums.find((n) => n.v !== parseFloat(wrong[1]));
  return undefined;
}

export interface Hints { subjects: { name: string; code?: string }[]; certKeys: string[]; skipClause?: (c: string) => boolean }
export function factsFromRecord(doc: Doc, isCorrection: boolean, hints: Hints = { subjects: [], certKeys: [] }): Fact[] {
  const out: Fact[] = [];
  // "1,197 of 1,624 sessions", "352/600": the percentage the rule compares
  const text = wordsToNumbers(doc.title + ". " + doc.text).replace(/\s*\|\s*/g, ": ").replace(/(?<![\d.\/-])(\d{1,3}(?:,\d{3})*|\d+)(\.\d+)?\s*(?:\/|out of|of)\s*(\d{1,3}(?:,\d{3})*|\d+)(?![\d\/.-])(?!\s*%)/gi, (m, a: string, ad: string | undefined, b: string) => { const x = parseFloat(a.replace(/,/g, "") + (ad ?? "")), y = parseFloat(b.replace(/,/g, "")); if (!(y >= 100 && y <= 5000 && x <= y && x >= 0.2 * y) || /^(?:19|20)\d\d$/.test(b)) return m; return m + " (" + (Math.floor((x / y) * 10000) / 100) + "%)"; });
  const add = (attr: Attr, value: Fact["value"], c: string) => { const i = out.findIndex((f) => f.attr === attr); const f = { attr, value, docId: doc.id, text: c }; if (i < 0) out.push(f); else if (isCorrection || (attr === "backlogs" && /\b(current(?:ly)?|now|at present)\b/i.test(c) && !/\b(current(?:ly)?|now|at present)\b/i.test(out[i].text))) out[i] = f; };
  let lastNumAttr: Attr | null = null;
  for (const c of splitClauses(text)) {
    if (hints.skipClause && hints.skipClause(c)) continue;
    const before = out.length;
    // a correction sentence with no attribute word ("It is corrected from 7.6 to 7.4") applies to the attribute just named
    if (lastNumAttr && !RX.cgpa.test(c) && !RX.attendance.test(c) && !RX.backlog.test(c) && !RX.tenth.test(c) && !RX.twelfth.test(c)) {
      const mv = c.match(/\bfrom\s+(\d+(?:\.\d+)?)\s*%?\s*to\s+(\d+(?:\.\d+)?)/i) || c.match(/\b(?:corrected|revised|amended|changed|updated|reduced|increased)\s+to\s+(\d+(?:\.\d+)?)/i) || c.match(/\b(?:should (?:read|be)|correct (?:value|figure) is|now (?:reads|stands at|is))\s+(\d+(?:\.\d+)?)/i) || c.match(/\bcorrect(?:ed)? (?:figure|value|percentage|cgpa|marks?|count|number|grade)\b[^.]{0,50}?\b(?:is|reads|=|:)\s*(\d+(?:\.\d+)?)/i);
      if (mv) { const v = parseFloat(mv[mv.length - 1]); const i = out.findIndex((f) => f.attr === lastNumAttr); const f = { attr: lastNumAttr, value: v, docId: doc.id, text: c }; if (i < 0) out.push(f); else out[i] = f; continue; }
    }
    if (isCorrection && /\b(suspended|withdrawn|cancel+ed|void|withheld|invalid(?:ated)?|not valid|no longer valid|retracted|rescinded|annulled|on hold|kept in abeyance|struck off)\b/i.test(c) && !/\b(?:to|now|revised to|corrected to|should read|is)\s+\d/i.test(c) && !/\b\d{1,2}\s+(?:active\s+|standing\s+|pending\s+)?(?:backlogs?|arrears?|kts?)\b|\b(?:now|since) (?:declared|marked|recorded) (?:fail|pass)\b/i.test(c)) {
      let hit = false;
      for (const [a, rx] of [["cgpa", RX.cgpa], ["attendance", RX.attendance], ["tenth", RX.tenth], ["twelfth", RX.twelfth], ["diploma", RX.diploma], ["ug", RX.ug]] as [Attr, RegExp][]) if (rx.test(c)) { const i = out.findIndex((f) => f.attr === a); const f = { attr: a, value: "unknown" as const, docId: doc.id, text: c }; if (i < 0) out.push(f); else if (!(typeof out[i].value === "number" && /\b(revised|corrected|amended|updated|new|now|stands|re-?evaluat\w*)\b/i.test(out[i].text))) out[i] = f; hit = true; }
      if (RX.backlog.test(c)) { const i = out.findIndex((f) => f.attr === "backlogs"); const f = { attr: "backlogs" as Attr, value: "unknown" as const, docId: doc.id, text: c }; if (i < 0) out.push(f); else out[i] = f; hit = true; }
      if (hit) continue;
    }
    { const sp = c.match(/\bspeciali[sz](?:ation|ing|es)\s*(?:[:=-]|in|is)?\s*([A-Z][A-Za-z&]*(?:\s+[A-Z][A-Za-z&]*){0,3})/); if (sp) add("special", [sp[1].trim().toLowerCase()], c); }
    if (/\b(year[- ]?down|year[- ]?drop|year[- ]?back|detained|detention)\b/i.test(c)) add("yeardown", /\b(no|never|without|nil|none)\b[^.]{0,15}\b(year[- ]?down|year[- ]?drop|year[- ]?back|detain|detention)/i.test(c) ? false : true, c);
    for (const s of hints.subjects) {
      const nm = c.toLowerCase().indexOf(s.name.toLowerCase()); const cd = s.code ? c.replace(/\s|-/g, "").toUpperCase().indexOf(s.code.toUpperCase()) : -1;
      if (nm < 0 && cd < 0) continue;
      const at = nm >= 0 ? nm : 0;
      const ok = (x: Num) => x.v <= 100 && !(x.v >= 1900) && !(s.code && s.code.includes(String(x.v)));
      const nums = numbersIn(c).filter(ok);
      const corr = isCorrection || /\b(revis|revaluat|correct)\w*/i.test(c) ? correctedNumber(c, nums) : undefined;
      const n = corr ?? pickNum(c, at, ok, true);
      if (n) add("subject", n.v, c);
      else if (/\b(pending|awaited|withheld|not (?:yet )?(?:declared|published|available))\b/i.test(c)) add("subject", "unknown", c);
    }
    for (const k of hints.certKeys) {
      if (!new RegExp("\\b" + escRx(k) + "\\b", "i").test(c) || !/\b(certif\w*|credential)\b/i.test(c)) continue;
      if (/\b(does not hold|no certification|not certified|has not (?:completed|cleared|passed))\b/i.test(c)) add("cert", false, c);
      else if (/\b(not verified|unverified|no record|re-?check|pending|awaiting|awaited|could not be verified|expired|invalid|under verification)\b/i.test(c)) add("cert", "unknown", c);
      else if (/\b(verified|valid|holds|has|completed|passed|issued|cleared|confirmed)\b/i.test(c)) add("cert", true, c);
    }
    const pendingWord = /\b(illegible|unreadable|smudged|cannot be (?:certified|confirmed|verified|determined|issued)|not on record|pending|awaited|not (?:yet )?(?:available|declared|published|updated|received|released|provided|submitted|verified)|withheld|unknown|to be (?:confirmed|declared|updated|verified)|under (?:review|revaluation|re-?evaluation|verification)|missing|not on (?:file|record)|unavailable|tbd|tbc|n\/a)\b/i;
    // CGPA
    const mc = c.match(RX.cgpa);
    if (mc && !/\bsgpa\b/i.test(mc[0])) {
      const nums = numbersIn(c).filter((n) => !n.pct && n.v > 0 && n.v <= 10 && !(n.v >= 1900));
      const kwi = mc.index ?? 0;
      let pickN: Num | undefined = isCorrection || /\b(correct|revis|amend|updat|chang|instead|wrong|error)\w*/i.test(c) ? correctedNumber(c, nums) : undefined;
      if (!pickN) pickN = pickNum(c, kwi, (n) => !n.pct && n.v > 0 && n.v <= 10);
      const voided = /\b(withdrawn|cancel+ed|void|null and void|withheld|invalid(?:ated)?|not valid|no longer valid|retracted|rescinded|annulled|on hold)\b/i.test(c) && !/\b(to|now|revised to|corrected to|should read|is)\s+\d/i.test(c);
      if (voided && (isCorrection || /\bofficial\b/i.test(c))) add("cgpa", "unknown", c);
      else if (pickN && pickN.v <= 4 && (/\/\s*4(?:\.0)?\b/.test(pickN.raw) || /\b(?:4-point|four-point|out of 4|4\.0 scale)\b/i.test(c))) { add("cgpa", pickN.v, c); const pf = out.find((x) => x.attr === "cgpa"); if (pf) (pf as any).scale4 = true; }
      else if (pickN && pickN.v <= 10) { add("cgpa", pickN.v, c); if (/\bprovisional\b/i.test(c) || /\bprovisional\b/i.test(doc.title) || (/\bprovisional\b/i.test(doc.text.slice(0, 80)) && !/\bnot provisional\b/i.test(doc.text.slice(0, 80)))) { const pf = out.find((x) => x.attr === "cgpa"); if (pf) (pf as any).provisional = true; } const sm = c.match(/\b(?:up to|upto|through|till|until|after|including|sem(?:ester)?s?\s*1\s*(?:-|to|\u2013))\s*(?:and including\s+)?(?:semester|sem)?\s*(\d)\b/i); const f = out.find((x) => x.attr === "cgpa"); if (f && sm) f.sem = +sm[1]; }
      else if (pendingWord.test(c)) add("cgpa", "unknown", c);
    }
    // backlogs: active count and history (a cleared backlog is history, not active)
    const mb = c.match(RX.backlog);
    if (mb) {
      const nums = numbersIn(c).filter((n) => !n.pct && Number.isInteger(n.v) && n.v <= 20 && !NOT_VALUE_BEFORE.test(c.slice(Math.max(0, n.i - 12), n.i)));
      const clearedCtx = /\b(cleared|passed|cleared in|since cleared|has cleared|was cleared|subsequently cleared|cleared later)\b/i.test(c) && !/\b(not (?:yet )?cleared|yet to clear|uncleared|not cleared)\b/i.test(c);
      const activeWord = /\b(active|current|currently|live|pending|standing|outstanding|uncleared|as on|as of|now)\b/i.test(c);
      const activeNil = /\b(?:active|current|standing|live|pending)\s+(?:backlogs?|arrears?|kts?)\s*(?:[:=-]|is|are)?\s*(?:nil|none|zero|0|no)\b/i.test(c);
      const historyOnly = !activeNil && !/\ball (?:the )?(?:courses|subjects|papers|exams)\s+(?:are\s+|have been\s+)?cleared\b/i.test(c) && (RX.backlogHistory.test(c) || (clearedCtx && !/\b(no|zero|nil|none)\b[^.,]{0,25}\b(active|current|pending|standing|live)/i.test(c))) && !(/\b(active|pending|standing|outstanding|uncleared|currently)\b[^.,]{0,15}\b(backlogs?|arrears?)\b\s*(?:[:=-]|count|is|are)?\s*(\d|one|two|three)/i.test(c));
      let count: number | "unknown" | null = null;
      const neverHad = /\bnever (?:had|have|has|carried|failed)\b[^.]{0,25}\b(backlogs?|arrears?|kts?)\b|\bnever failed\b/i.test(c);
      const zero = neverHad || /\bno (?:failed|pending|failed or pending|pending or failed) (?:courses|subjects|papers|exams)\b/i.test(c) || /\b(?:corrected|revised|updated|reduced|changed|reset|brought down)\s+to\s+(?:zero|nil|none|0)\b/i.test(c) || /\b(no|zero|nil|none|without|free of|clear of|not (?:have|carry) any|doesn't have any|does not have any)\b[^.]{0,30}\b(active |current |pending |live |standing |outstanding )?(backlogs?|arrears?|atkt|kt|back[- ]?papers?)/i.test(c) || /\b(backlogs?|arrears?|kts?|atkts?)\b\s*(?:\([^)]*\))?\s*(?:[:=-]|count|status|is|are|stands at|now|are now|is now|reduced to|now at)?\s*(?:0\b|nill?\b|none\b|zero\b|no\b)/i.test(c) || /\ball (?:backlogs?|arrears?)\b[^.]{0,20}\bcleared\b/i.test(c) || /\bcleared (?:all|every|his|her|the) (?:\w+ )?(?:backlogs?|arrears?)/i.test(c) || /\b(?:nil|zero|no) (?:standing |active |pending |live )?(?:backlogs?|arrears?|kts?)\b/i.test(c) || /\b(?:backlogs?|arrears?|kts?)\b[^;]{0,60}?[:=-]\s*(?:nil|none|zero|0|no)\b\.?\s*$/i.test(c) || /\b(?:backlogs?|arrears?|kts?|atkts?)\s+(?:pending|outstanding|standing|active)\s*(?:[:=-]|is|are)?\s*(?:nil|none|zero|0)\b/i.test(c);
      const corr = isCorrection || /\b(correct|revis|amend|updat|instead|wrong|error)\w*/i.test(c) ? correctedNumber(c, nums) : undefined;
      if (corr && Number.isInteger(corr.v)) count = corr.v;
      else if (zero) count = 0;
      else {
        const m1 = c.match(/(?<!\b(?:sem(?:ester)?|year|yr|part)\.?\s*)\b(\d{1,2}|one|two|three|four|five|six|a|an|single)\s+(?:active\s+|current\s+|pending\s+|live\s+|standing\s+|outstanding\s+|uncleared\s+)?(?:backlogs?|arrears?|kts?|back[- ]?papers?|atkts?)\b/i);
        const m2 = c.match(/\b(?:backlogs?|arrears?|kts?|atkts?)\b\s*(?:\([^)]*\))?\s*(?:[:=-]|count|status|is|are|stands at|of|now|is now|are now|now at|revised to|increased to)?\s*(\d{1,2}|one|two|three|four|five)\b/i);
        const m3 = c.match(/\b(?:active |current |standing |pending )?(?:backlogs?|arrears?|kts?)\b[^:;]{0,70}:\s*(\d{1,2})\b(?!\s*(?:\.|\/|:)\d)/i);
        const m = m1 || m2 || m3;
        if (m) { const w = m[1].toLowerCase(); count = /^\d+$/.test(w) ? +w : WORDNUM[w] ?? null; }
        else if (/\b(?:students?|candidates?)\s+(?:with|having|carrying)\s+(?:active|pending|live|standing|uncleared|current)\s+(?:backlogs?|arrears?|kts?)\b/i.test(c) && /[A-Z][a-z]+\s+[A-Z][a-z]+|\d{2}[A-Z]{2}/.test(c.replace(/^[^:]*:/, ""))) count = 1;
        else if (/\b(has|have|having|with|carries|carrying|had)\b[^.]{0,25}\b(?:an? )?(?:active |pending |current )?(backlog|arrear)\b/i.test(c)) count = 1;
        else if (/\b(pending|active|outstanding|uncleared)\b[^.]{0,15}\b(backlog|arrear)s?\b\s+in\b/i.test(c)) count = 1;
        else if (/\b(backlog|arrear|atkt|kt)s?\b\s+in\b/i.test(c)) count = 1;
        else if (/\b(?:atkt|kt|backlog|arrear)s?\b\s*(?:status\s*:?\s*)?(?:pending|outstanding|not cleared|uncleared)\b/i.test(c) || /\b(?:atkt|kt|backlog|arrear)s?\b[^.]{0,80}\bnot (?:yet )?cleared\b/i.test(c)) { const k = c.match(/\b(\d{1,2})\s+(?:subjects?|papers?|courses?)\b/i); count = k ? +k[1] : 1; }
        else if (/\b(?:atkt|kt|backlog|arrear)s?\b[^.]{0,80}\b(\d{1,2})\s+(?:subjects?|papers?|courses?)\b[^.]{0,30}\bpending\b/i.test(c)) { count = +c.match(/\b(\d{1,2})\s+(?:subjects?|papers?|courses?)\b/i)![1]; }
        else if (/\b(?:backlog|arrear)s?\s+history\s*[:=-]\s*(?:[A-Z]{2,4}\s?\d{3,4}|failed|one|\d+\s+(?:subjects?|papers?))/i.test(c) || /\bfailed\b[^.;]{0,30}\bcleared\b/i.test(c)) { if (!/\b(?:backlog|arrear)s?\s+history\s*[:=-]\s*(?:none|nil|zero|0)\b/i.test(c)) { const i = out.findIndex((f) => f.attr === "backlog_history"); const f = { attr: "backlog_history" as Attr, value: 1, docId: doc.id, text: c }; if (i < 0) out.push(f); else out[i] = f; } }
        else { const hm = c.match(/\b(?:backlog|arrear)s?\s+history\s*[:=-]?\s*(\d+|none|nil|zero)\b/i) || c.match(/\bhistory of (?:backlogs?|arrears?|kts?)\s*[:=-]\s*(\d+|none|nil|zero)\b/i); if (hm) count = /^\d+$/.test(hm[1]) ? +hm[1] : 0; }
      }
      if (count == null && pendingWord.test(c)) count = "unknown";
      if (count != null) {
        if (historyOnly && count !== "unknown") { add("backlog_history", count, c); }
        else if (historyOnly) { /* unknown history */ }
        else {
          add("backlogs", count, c);
          // a non-zero active count is also history; "no backlogs ever" is zero history
          if (typeof count === "number" && count > 0) add("backlog_history", count, c);
          if (count === 0 && (neverHad || /\b(ever|never had|no backlog history|no history of|at any (?:time|point)|clean (?:academic )?record|current or past|past or present|active or cleared)\b/i.test(c))) add("backlog_history", 0, c);
        }
      }
    }
    if (/\bin (?:the |their )?first attempt\b/i.test(c) && /\b(?:passed|cleared)\s+all\b/i.test(c)) add("backlog_history", 0, c);
    if (/\b(?:second|third|2nd|3rd) attempt\b|\bRA\b|\bre-?appear(?:ed|ance)?\b|\bsupplementary\b[^.]{0,40}\b(?:cleared|passed)\b/.test(c) && !/\bno\b[^.]{0,15}\b(?:re-?appear|RA)\b/i.test(c)) { const i = out.findIndex((f) => f.attr === "backlog_history"); if (i < 0 || out[i].value === 0) { const f = { attr: "backlog_history" as Attr, value: 1, docId: doc.id, text: c }; if (i < 0) out.push(f); else out[i] = f; } }
    if (/\baggregate\b/i.test(c) && !RX.tenth.test(c) && !RX.twelfth.test(c) && !out.some((f) => f.attr === "ug")) { const n = pickNum(c, c.search(/\baggregate\b/i), (x) => x.pct && x.v <= 100, true); if (n) add("ug", n.v, c); }
    if (/\bstatus\s*[:=-]\s*active backlog\b|\bbacklog status\s*[:=-]\s*active\b/i.test(c) && !out.some((f) => f.attr === "backlogs")) add("backlogs", 1, c);
    // attendance
    if (RX.attendance.test(c)) { const kwi = c.search(RX.attendance); const nums = numbersIn(c).filter((x) => x.v > 1 && x.v <= 100); const corr = isCorrection ? correctedNumber(c, nums) : undefined; const n = corr ?? pickNum(c, kwi, (x) => x.v > 1 && x.v <= 100, true); if (n) { add("attendance", n.v, c); const sm = c.match(/\b(?:semester|sem)\s*([IVX]{1,4}|\d{1,2})\b/i); const f = out.find((x) => x.attr === "attendance"); if (f && sm) f.sem = romanOrInt(sm[1]); } else if (pendingWord.test(c)) add("attendance", "unknown", c); }
    for (const [attr, rx] of [["tenth", RX.tenth], ["twelfth", RX.twelfth], ["diploma", RX.diploma], ["ug", RX.ug]] as [Attr, RegExp][]) {
      const m = c.match(rx); if (!m) continue;
      const kwi = m.index ?? 0;
      const ok = (x: Num) => (x.pct || x.v > 10) && x.v <= 100 && !(x.v >= 1900);
      const nums = numbersIn(c).filter(ok);
      const corr = isCorrection ? correctedNumber(c, nums) : undefined;
      const n = corr ?? pickNum(c, kwi, ok, true);
      if (n) add(attr, n.v, c); else if (pendingWord.test(c)) add(attr, "unknown", c);
    }
    // batch
    if (RX.batch.test(c) || /\bb\.?\s?tech\b|\bbatch\b|\b(?:b\.?\s?sc|m\.?\s?sc|bca|mca|mba|b\.?\s?com|b\.?\s?e)\b[^.;]{0,40}\b20\d\d\s*[-\u2013/]\s*(?:20)?\d\d\b/i.test(c)) {
      const range = c.match(/\b(20[1-4]\d)\s*[-\u2013/]\s*(20[1-4]\d|\d{2})\b/);
      if (range) { let end = range[2]; if (end.length === 2) end = "20" + end; add("batch", [end], c); }
      else {
        const near = c.match(/\b(?:batch|graduat\w*|pass(?:ing)?[- ]?out|passout|year of (?:passing|graduation|completion)|class of|graduate in|graduating in|completion)\b[^.;]{0,25}?\b(20[1-4]\d)\b/i) || c.match(/\b(20[1-4]\d)\s+(?:batch|graduat\w*|pass[- ]?out)/i);
        if (near) add("batch", [near[1]], c);
        else { const y = c.replace(/\b\d{1,2}[-/ ](?:\d{1,2}|[A-Za-z]{3,9})[-/ ](20\d\d)\b/g, "").match(/\b(20[1-4]\d)\b/); if (y && RX.batch.test(c)) add("batch", [y[1]], c); }
      }
    }
    // branch
    if (RX.branch.test(c) || /\b(b\.?\s?tech|b\.?\s?e\.?|be|btech|b\.?\s?sc|m\.?\s?sc|bca|mca|mba|b\.?\s?com|student of|studying|enrolled in|enrolment|admitted|engineering)\b/i.test(c)) { const br = branchesIn(c.replace(/\b(?:with )?(?:a )?(?:minor|honou?rs|specialisation|specialization|elective|open elective)\s+(?:degree\s+)?in\s+[A-Z][A-Za-z ]+/g, " ")); if (br.length === 1) add("branch", br, c); else if (br.length === 2 && /\b(?:computer science|cse|electronics|ece|electrical)\b[^()]{0,45}\(\s*[A-Za-z&, -]{2,30}\)/i.test(c)) add("branch", br, c); else if (br.length === 2 && br.includes("ME") && /\bmech/i.test(c) === false) add("branch", br.filter((b) => b !== "ME"), c); }
    { const tr = c.match(/\b(?:transferred|moved|changed|shifted|converted)\b[^.;]{0,40}?\bfrom\s+([A-Za-z&. ]{2,40}?)\s+to\s+([A-Za-z&. ]{2,50}?)(?:\s+(?:from|with effect|w\.e\.f|effective|starting)\b|[.;,(]|$)/i); if (tr) { const b = branchesIn(tr[2]); if (b.length === 1) { const i = out.findIndex((f) => f.attr === "branch"); const f = { attr: "branch" as Attr, value: b, docId: doc.id, text: c }; if (i < 0) out.push(f); else out[i] = f; } } }
    if (!out.some((f) => f.attr === "branch") && !REQ_RX.test(c)) { const seg = c.split(/\s*[,;]\s*/).filter((s) => s.split(/\s+/).length <= 4 && branchesIn(s).length === 1 && !/\d/.test(s)); if (seg.length === 1 && /\b(cgpa|gpa|batch|backlogs?|arrears?|20\d\d|roll)\b/i.test(c)) add("branch", branchesIn(seg[0]), c); }
    if (!out.some((f) => f.attr === "branch") && !REQ_RX.test(c)) { const br = branchesIn(c); if (br.length === 1 && /,\s*[A-Z&]{2,5}\s*[,:;]|\(\s*[A-Z&]{2,5}\s*\)|^\s*[A-Z&]{2,5}\b|\b[A-Z&]{2,5}\s*,\s*(?:cgpa|batch|20\d\d)/.test(c)) add("branch", br, c); }
    // placed
    if ((RX.placed.test(c) || (/\b(?:offer|placement) (?:register|log|list|ledger)|acceptance (?:list|register)\b/i.test(doc.title) && /\baccepted\b/i.test(c))) && !(/\bplaced students status\b/i.test(c) && !/\b(is|was|has been|got|accepted|holds?|status\s*:)\b/i.test(c))) {
      if (/\b(?:pending verification|not (?:yet )?confirmed|under verification|awaiting confirmation|to be confirmed|status (?:is )?pending)\b/i.test(c)) add("placed", "unknown", c);
      else if (/\bno (?:accepted )?offers? (?:on record|accepted)?\b|\bhas no (?:accepted )?offer\b|\bholds no offer\b/i.test(c)) add("placed", false, c);
      else if (/\b(unplaced|not (?:yet )?placed|no (?:job )?offers?|has not (?:received|accepted) any offer|without an? offer|not holding|does not hold|doesn't hold)\b/i.test(c)) add("placed", false, c);
      else if (/\b(withdrawn|revoked|rescinded|cancelled|declined)\b/i.test(c)) add("placed", false, c);
      else { const lpa = c.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?|l\.p\.a)/i) ?? text.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?|l\.p\.a)/i); out.filter((f) => f.attr === "placed").forEach(() => 0); add("placed", true, c); const f = out.find((x) => x.attr === "placed"); if (f && lpa) f.extra = parseFloat(lpa[1]); const cm = c.match(/\b(super[- ]dream|non-?dream|dream|regular|normal|mass|core)\b/i) ?? text.match(/\b(super[- ]dream|non-?dream|dream|regular|normal|mass|core)\b/i); if (f && cm) f.cat = cm[1].toLowerCase().replace(/[- ]/g, ""); }
    }
    if (/\b(date of birth|d\.?o\.?b|born on|born)\b/i.test(c)) { const d = parseDate(c); if (d) { add("age", 0, c); const f = out.find((x) => x.attr === "age")!; f.dob = d; f.value = ("dob:" + new Date(d).toISOString().slice(0, 10)) as any; } else if (/\b(?:date of birth|d\.?o\.?b)\b\.?\s*[:=-]?\s*(?:--|\?|blank|not (?:recorded|available|verified|updated)|to be (?:updated|verified)|pending|awaited|unverified|under verification)/i.test(c)) add("age", "unknown", c); }
    else if (/\b(aged|age|years old)\b/i.test(c)) { const n = pickNum(c, c.search(/\bage/i), (x) => x.v >= 15 && x.v <= 60 && Number.isInteger(x.v)); if (n) add("age", n.v, c); }
    if (/\bsuspended from (?:all )?(?:academic and )?(?:placement|campus|recruitment)/i.test(c) && !/\b(lifted|revoked|ended|withdrawn)\b/i.test(c)) add("debarred", true, c);
    if (/\b(debar\w*|blacklist\w*|barred from (?:placements?|campus))\b/i.test(c)) add("debarred", /\b(?:not|never|no longer)\s+(?:been\s+)?(?:debarred|blacklisted)|\b(?:debarment|blacklisting|ban)\b[^.]{0,90}\b(?:lifted|revoked|withdrawn|cancelled|ended|expired|set aside)\b|\b(?:lifted|revoked|withdrawn|cancelled|set aside)\b[^.]{0,40}\b(?:debar\w*|blacklist\w*)|\bno (?:active |current |pending )?(?:debarment|disciplinary)\b/i.test(c) ? false : true, c);
    if (/\binternship\b/i.test(c)) { if (/\b(no internship|not (?:yet )?(?:completed|verified|done)|pending|incomplete|unverified|awaited|not submitted)\b/i.test(c)) add("internship", /\b(pending|awaited|unverified|not (?:yet )?verified)\b/i.test(c) ? "unknown" : false, c); else if (/\b(completed|verified|done|certificate)\b/i.test(c)) add("internship", true, c); }
    if (/\blateral[- ]entry\b/i.test(c)) add("lateral", /\b(not|no)\b[^.]{0,15}lateral/i.test(c) ? false : true, c);
    { const dg = degreesIn(c); if (dg.length === 1 && (/\b(enrol\w*|student|studying|programme|program|pursuing|admitted|registrar|degree)\b/i.test(c) || /\b(cgpa|batch|20\d\d)\b/i.test(c) && !REQ_RX.test(c))) add("degree", dg, c); }
    { const py = c.match(/\b(?:12th|xii|class 12|puc|hsc|intermediate|higher secondary)\b[^.;]{0,40}?\b(20[0-4]\d|19\d\d)\b/i); const ay = c.match(/\b(?:admission|admitted|joined|enrolled)\b[^.;]{0,40}?\b(20[0-4]\d)\b/i); if (py && ay && !/\bgap\b/i.test(c)) add("gap", Math.max(0, +ay[1] - +py[1]), c); }
    if (RX.gap.test(c) || /\bgap of\b|\bgap\s*[:=-]|\bgap\b[^.;]{0,25}:\s*\d/i.test(c)) {
      const zero = /\b(no|zero|nil|without)\b[^.]{0,25}gap/i.test(c) || /\bgap\b[^.]{0,20}?(?:[:=-]|is|of)?\s*(?:none|nil|no|zero|0)\b/i.test(c);
      const yr = c.match(/\bgap\b[^.;]{0,25}?(\d{1,2}(?:\.\d)?)\s*(?:years?|yrs?)\b/i) || c.match(/(\d{1,2}(?:\.\d)?)[- ]?(?:years?|yrs?)(?:'s)?\s+(?:of\s+)?(?:education(?:al)?\s+)?gap\b/i);
      const mo = c.match(/\b(?:years?|yrs?)\s*(?:and\s+)?(\d{1,2})\s*months?\b/i);
      const gy = !yr ? c.match(/\b(\d{1,2}|a|an|single|one)\s+(?:gap|drop|break)\s+years?\b/i) : null;
      if (gy && !zero) { add("gap", /^\d+$/.test(gy[1]) ? +gy[1] : 1, c); continue; }
      const moOnly = !yr && c.match(/\bgap\b[^.;]{0,25}?(\d{1,2})\s*months?\b/i);
      if (zero) add("gap", 0, c); else if (yr) add("gap", +(parseFloat(yr[1]) + (mo ? +mo[1] / 12 : 0)).toFixed(3), c); else if (moOnly) add("gap", +(+moOnly[1] / 12).toFixed(3), c);
      else { const ys = [...c.matchAll(/\b(19|20)\d\d\b/g)].map((m) => +m[0]); if (/\bgap\b/i.test(c) && ys.length === 2) add("gap", Math.max(0, Math.abs(ys[1] - ys[0])), c); }
    }
    for (const a of ["cgpa", "attendance", "backlogs", "tenth", "twelfth", "diploma"] as Attr[]) if ((a === "cgpa" && RX.cgpa.test(c)) || (a === "attendance" && RX.attendance.test(c)) || (a === "backlogs" && RX.backlog.test(c)) || (a === "tenth" && RX.tenth.test(c)) || (a === "twelfth" && RX.twelfth.test(c)) || (a === "diploma" && RX.diploma.test(c))) lastNumAttr = a;
    { const cdx = RX.disciplinary.test(c) ? c : RX.disciplinary.test(doc.title) && /\b(proceedings?|case|hearing|closed|continuing|ongoing|pending|dismissed|exonerated|guilty|penalty|warning)\b/i.test(c) ? "disciplinary: " + c : ""; if (cdx) { const c = cdx; if (/\b(no|nil|none|clean|without|not (?:been )?(?:subject|involved))\b/i.test(c) || /\b(closed|dismissed|withdrawn|revoked|cleared|exonerated|lifted|ended|expired|removed|set aside|quashed|concluded|disposed of|good (?:academic )?standing)\b/i.test(c)) add("disciplinary", false, c); else if (/\b(action|proceedings?|pending|case|penalt\w*|suspen\w*|warning|fined?|debar\w*|misconduct|inquiry|enquiry|continuing|ongoing|hearing|charged?|guilty|punish\w*|rusticat\w*)\b/i.test(c)) add("disciplinary", true, c); } }
    if (RX.dues.test(c)) { if (/\b(no[- ]dues|no (?:pending|outstanding) (?:fees?|dues)|dues (?:cleared|paid|nil)|cleared (?:all )?(?:fees?|dues)|nil dues)\b/i.test(c)) add("dues", false, c); else add("dues", true, c); }
    if (RX.registered.test(c)) { if (/\b(not registered|unregistered|opted out|has not registered|did not register)\b/i.test(c)) add("registered", false, c); else add("registered", true, c); }
  }
  if (!out.some((f) => f.attr === "ug") && /\b(graduation|degree|ug|b\.?\s?com|b\.?\s?sc|bca|ba)\b[^.]{0,20}\b(marksheet|mark sheet|marks|result|percentage|aggregate)\b/i.test(doc.title)) { const ps = numbersIn(doc.text).filter((n) => n.pct && n.v <= 100); if (ps.length === 1) out.push({ attr: "ug", value: ps[0].v, docId: doc.id, text: doc.text }); }
  if (!out.some((f) => f.attr === "gap")) { const t = doc.title + ". " + doc.text; const py = t.match(/\b(?:12th|xii|class 12|puc|hsc|intermediate|higher secondary)\b[^.]{0,40}?\b(20[0-4]\d|19\d\d)\b/i); const ay = t.match(/\b(?:admission|admitted|joined|enrolled)\b[^;]{0,30}?\b(20[0-4]\d)\b/i) || t.match(/\b(20[0-4]\d)\b[^.;]{0,10}\b(?:admission|admitted|joined)\b/i); if (py && ay && +ay[1] >= +py[1]) out.push({ attr: "gap", value: +ay[1] - +py[1], docId: doc.id, text: t }); }
  // a school certificate graded in CGPA (CBSE): a Class 10/12 grade on a 10-point scale, not the degree CGPA
  { const head = doc.title + " " + doc.text.slice(0, 60); const a: Attr | null = /\b(aissce|class (?:xii|12)|12th|hsc|senior secondary)\b/i.test(head) ? "twelfth" : /\b(aisse|class (?:x|10)\b|10th|ssc|sslc|secondary school)\b/i.test(head) ? "tenth" : null;
    const cg = a && !/\b(b\.?\s?tech|b\.?\s?e\.?|degree|semester|sem\b)\b/i.test(doc.text) ? doc.text.match(/\b(?:cgpa|gpa)\b\s*[:=-]?\s*(\d{1,2}(?:\.\d{1,2})?)\b/i) : null;
    if (a && cg && +cg[1] <= 10 && !out.some((f) => f.attr === a)) { for (let i = out.length - 1; i >= 0; i--) if (out[i].attr === "cgpa") out.splice(i, 1); out.push({ attr: a, value: +cg[1], docId: doc.id, text: doc.title + ": " + cg[0], cgpaScale: true } as any); } }
  // attendance: "conducted 1,624 / attended 1,197", or a heading "attendance" over one line per student
  if (!out.some((f) => f.attr === "attendance") && /\battendance\b/i.test(doc.title + " " + doc.text.slice(0, 120))) {
    const held = doc.text.match(/\b(?:conducted|held|delivered|total (?:sessions|lectures|classes|periods|hours))\b[^\d\n]{0,20}([\d,]{2,7})/i), att = doc.text.match(/\b(?:attended|present)\b[^\d\n]{0,15}([\d,]{2,7})/i);
    if (held && att) { const y = +held[1].replace(/,/g, ""), x = +att[1].replace(/,/g, ""); if (y > 0 && x <= y) out.push({ attr: "attendance", value: Math.floor((x / y) * 1000) / 10, docId: doc.id, text: held[0] + "; " + att[0] }); }
    else for (const line of text.split("\n")) { const pm = line.match(/(\d{2,3}(?:\.\d{1,2})?)\s*%/g); if (!pm || pm.length !== 1 || /\b(?:required|minimum|at least|cut-?off|below|under|less than|shortage|above|threshold)\b/i.test(line)) continue; if (hints.skipClause && hints.skipClause(line)) continue; if (!/\d{5,}|[A-Z][a-z]+\s+[A-Z]/.test(line)) continue; out.push({ attr: "attendance", value: parseFloat(pm[0]), docId: doc.id, text: line.trim() }); break; }
  }
  // a record headed "CGPA - <student>" whose body gives the number
  if (!out.some((f) => f.attr === "cgpa") && /\b(cgpa|cpi|cgpi|grade statement|grade card|transcript)\b/i.test(doc.title) && !/\b(class|10th|12th|ssc|hsc|sslc|diploma)\b/i.test(doc.title)) { const m = doc.text.match(/(?<![\d.\/-])(\d{1,2}\.\d{1,2})(?![\d.\/-]|\s*%)/); if (m && +m[1] <= 10 && !(hints.skipClause && hints.skipClause(doc.text))) out.push({ attr: "cgpa", value: +m[1], docId: doc.id, text: doc.title + ": " + m[0] }); }
  // a mark sheet named in its heading ("SSLC mark sheet", "Diploma final statement"): the percentage in its body is that mark
  for (const [a, rx] of [["tenth", RX.tenth], ["twelfth", RX.twelfth], ["diploma", RX.diploma]] as [Attr, RegExp][]) {
    if (out.some((f) => f.attr === a) || !rx.test(doc.title)) continue;
    const others = [RX.tenth, RX.twelfth, RX.diploma].filter((r) => r !== rx && r.test(doc.title));
    if (others.length) continue;
    const pm = doc.text.match(/(\d{2,3}(?:\.\d{1,2})?)\s*%/) || doc.text.match(/\b(?:percentage|aggregate|total)\s*[:=-]?\s*(\d{2,3}(?:\.\d{1,2})?)\b(?!\s*\/)/i);
    if (pm && +pm[1] <= 100) out.push({ attr: a, value: +pm[1], docId: doc.id, text: doc.title + ": " + pm[0] });
  }
  // a supplementary / re-exam whose result is awaited: the backlog position is not known yet
  { const t = doc.title + ". " + doc.text; if (!out.some((f) => f.attr === "backlogs") && /\b(supplementary|re-?exam\w*|backlogs?|atkt|kts?|arrears?|re-?appear\w*)\b/i.test(t) && /\bresults?\s*(?:[:=-]\s*|is\s+|are\s+)?(?:awaited|pending|not (?:yet )?(?:declared|out|published)|due|expected)\b/i.test(t) && !(hints.skipClause && hints.skipClause(t))) out.push({ attr: "backlogs", value: "unknown", docId: doc.id, text: t.slice(0, 200) }); }
  // a CGPA put under revision or barred from use: no usable CGPA
  { const t = doc.title + ". " + doc.text; if (/\b(?:cgpa|cpi|gpa)\b[^.]{0,80}\b(?:under revision|shall not be used|not to be used|cannot be used|should not be used|stands? suspended|kept in abeyance|on hold|is being revised|to be revised)\b/i.test(t)) { const i = out.findIndex((f) => f.attr === "cgpa"); const f = { attr: "cgpa" as Attr, value: "unknown" as const, docId: doc.id, text: t.slice(0, 200) }; if (i < 0) out.push(f); else out[i] = f; } }
  // a result withheld for the student: the CGPA and backlog position are not known
  { const t = doc.title + ". " + doc.text; const lines = t.split(/\n/).filter((l) => /\b(?:RW|result withheld|withheld|result (?:kept )?(?:on hold|in abeyance)|result not declared)\b/.test(l) || /\bresult\s*(?:is\s*)?withheld\b/i.test(l));
    for (const l of lines) { if (hints.skipClause && hints.skipClause(l)) continue; if (/\b(cgpa|cpi|sgpa)\b[^\n]{0,10}\d/i.test(l) || /\b(?:now|since|subsequently|later)\s+(?:declared|released|published)\b|\bdeclared\s*(?::\s*)?(?:pass|fail)/i.test(l) || /\b\d{1,2}\s+(?:active\s+|live\s+)?(?:backlogs?|arrears?|kts?)\b/i.test(l)) continue; for (const a of ["cgpa", "backlogs"] as Attr[]) { const i = out.findIndex((f) => f.attr === a); const f = { attr: a, value: "unknown" as const, docId: doc.id, text: l.trim() }; if (i < 0) out.push(f); else if (out[i].value !== "unknown" && out[i].docId === doc.id) out[i] = f; } break; } }
  // an order that revokes or sets aside a disciplinary action or debarment clears it
  { const t = doc.title + ". " + doc.text; if ((/\b(revoked|set aside|quashed|withdrawn|lifted|rescinded|annulled|exonerated)\b/i.test(t) || /\b(?:case|proceedings?|matter|inquiry|enquiry)\b[^.]{0,40}\b(?:closed|concluded|dismissed|disposed of|dropped)\b|\bno (?:further )?proceedings (?:are )?pending\b|\bnot proved\b/i.test(t)) && !/\bnot (?:been )?(?:revoked|set aside|withdrawn|lifted|closed)\b/i.test(t) && /\b(debar\w*|disciplin\w*|suspen\w*)\b/i.test(t)) for (const f of out) if ((f.attr === "disciplinary" || f.attr === "debarred") && f.value === true) f.value = false; }
  // a backlog register row: "U23IT019 Hetal Parmar - 2 pending (OS; Prob & Stats)", "U23IT017 - nil"
  if (!out.some((f) => f.attr === "backlogs") && /\b(backlogs?|arrears?|kts?|atkts?|re-?sits?)\b/i.test(doc.title)) for (const line of doc.text.split(/\n|\.\s+(?=[A-Z0-9])/)) { if (hints.skipClause && hints.skipClause(line)) continue; const m = line.match(/\b(\d{1,2})\s+(?:pending|active|standing|live|uncleared|outstanding)\b/i) || line.match(/[-\u2013\u2014:]\s*(nil|none|zero)\b/i); if (m && /\d{2}[A-Z]{2}|[A-Z][a-z]+\s+[A-Z][a-z]+|\d{9,}/.test(line)) { out.push({ attr: "backlogs", value: /^\d+$/.test(m[1]) ? +m[1] : 0, docId: doc.id, text: line.trim() }); break; } }
  // backlog lists: "ATKT: Sem IV - AoA (live); Sem V - CN (live)", "Courses pending clearance: MA2102", "Arrears: nil"
  if (!out.some((f) => f.attr === "backlogs" && f.value !== "unknown")) {
    const t = wordsToNumbers(doc.text);
    { const hm = t.match(/(?:^|\n|\.\s)[ \t>*-]*(?:cleared|past|dead|previous)\s+(?:backlogs?|arrears?|kts?)\s*(?:\([^)\n]*\))?\s*[:=-]\s*([^\n.]+(?:\.\d[^\n.]*)*)/i); if (hm && !out.some((f) => f.attr === "backlog_history")) { const v = hm[1].trim(); const n = /^(?:nil|none|no|zero|0)\b/i.test(v) ? 0 : /^\d{1,2}\b/.test(v) ? parseInt(v, 10) : v.split(/\s*[;,]\s*|\s+and\s+/).filter((s) => s.trim().length > 1).length; out.push({ attr: "backlog_history", value: n, docId: doc.id, text: hm[0].trim() }); } }
    for (const m of t.matchAll(/(?:^|\n)[ \t>*-]*(?:active\s+|live\s+|current\s+|pending\s+|standing\s+)?(atkts?|kts?|backlogs?|arrears?|(?:courses?|subjects?|papers?)\s+(?:pending(?: clearance)?|not (?:yet )?cleared|uncleared|to be (?:cleared|repeated))|pending (?:courses?|subjects?|papers?))\s*(?:\([^)\n]*\))?\s*[:=-]\s*([^\n]+)/gi)) {
      const line = m[0];
      if (hints.skipClause && hints.skipClause(line)) continue;
      const v = m[2].trim();
      if (/\b(await\w*|cannot|can't|to be (?:updated|declared|confirmed|known)|withheld|not (?:yet )?(?:received|declared|available|known|updated)|pending (?:result|declaration|verification)|under (?:review|verification)|tbd|tba|unknown)\b|^(?:--|\?|\u2014\s*\()/i.test(v)) { const i = out.findIndex((f) => f.attr === "backlogs"); if (i < 0) out.push({ attr: "backlogs" as Attr, value: "unknown", docId: doc.id, text: line.trim() }); break; }
      let count: number | null = null, hist = 0;
      if (/^(?:nil|none|no|zero|0|-|\u2014|n\/?a)\b/i.test(v)) count = 0;
      else if (/^\d{1,2}\b(?![.\/:]\d)/.test(v)) count = parseInt(v, 10);
      else {
        const items = v.split(/\s*[;,]\s*|\s+and\s+/).map((s) => s.trim()).filter((s) => s.length > 1);
        if (!items.length) continue;
        const cleared = items.filter((s) => /\b(cleared|passed|cleared in|since cleared)\b/i.test(s) && !/\b(not|yet to|un)\s*cleared\b/i.test(s));
        count = items.length - cleared.length; hist = items.length;
      }
      if (count === null) continue;
      const i = out.findIndex((f) => f.attr === "backlogs"); const f = { attr: "backlogs" as Attr, value: count, docId: doc.id, text: line.trim() }; if (i < 0) out.push(f); else out[i] = f;
      if (count > 0 || hist > 0) { const j = out.findIndex((f) => f.attr === "backlog_history"); if (j < 0) out.push({ attr: "backlog_history" as Attr, value: Math.max(count, hist), docId: doc.id, text: line.trim() }); }
      break;
    }
  }
  // a required certification is judged on the whole record
  for (const k of hints.certKeys) {
    const t = doc.title + ". " + doc.text;
    if (!new RegExp("\\b" + escRx(k) + "\\b", "i").test(t) || !/\b(certif\w*|credential)\b/i.test(t)) continue;
    let v: Fact["value"] | null = null;
    if (/\b(does not hold|no certification|not certified|has not (?:completed|cleared|passed))\b/i.test(t)) v = false;
    else if (/\b(not verified|unverified|no record|re-?check|pending|awaiting|awaited|could not be verified|expired|invalid|under verification|returned no)\b/i.test(t)) v = "unknown";
    else if (/\b(verified|valid|holds|completed|passed|issued|cleared|confirmed)\b/i.test(t)) v = true;
    if (v !== null) { const i = out.findIndex((f) => f.attr === "cert"); const f = { attr: "cert" as Attr, value: v, docId: doc.id, text: t }; if (i < 0) out.push(f); else out[i] = f; }
  }
  return out;
}

export function evaluate(cr: Criterion, v: Fact["value"], extra?: number, dob?: number): boolean | null {
  if (v === "unknown") return null;
  if (cr.attr === "age") {
    if (cr.minDob != null) return dob != null ? dob >= cr.minDob : null;
    const ref = cr.refDate ?? Date.UTC(2026, 11, 31);
    const yrs = (a: number, b: number) => { const A = new Date(a), B = new Date(b); let y = B.getUTCFullYear() - A.getUTCFullYear(); if (B.getUTCMonth() < A.getUTCMonth() || (B.getUTCMonth() === A.getUTCMonth() && B.getUTCDate() < A.getUTCDate())) y--; return y; };
    const age = dob != null ? yrs(dob, ref) : typeof v === "number" ? v : null;
    if (age == null) return null;
    return cr.op === "<" ? age < (cr.value as number) : age <= (cr.value as number);
  }
  if (cr.attr === "placed" && v === true && cr.ratio != null && cr.ctc != null) return extra != null ? cr.ctc >= cr.ratio * extra - 1e-9 : null;
  if (cr.attr === "placed" && v === true && cr.extra != null) return extra != null ? extra < cr.extra : null;
  switch (cr.op) {
    case ">=": return typeof v === "number" ? v >= (cr.value as number) - 1e-9 : null;
    case ">": return typeof v === "number" ? v > (cr.value as number) : null;
    case "<=": return typeof v === "number" ? v <= (cr.value as number) + 1e-9 : null;
    case "<": return typeof v === "number" ? v < (cr.value as number) : null;
    case "==": return typeof v === "number" ? Math.abs(v - (cr.value as number)) < 1e-9 : null;
    case "in": if (cr.attr === "special" && Array.isArray(v)) { const syn = (s: string) => s.replace(/\bhr\b/, "human resources").replace(/\bmktg\b/, "marketing").replace(/\bfin\b/, "finance").replace(/\bops\b/, "operations"); return v.some((x) => (cr.value as string[]).some((y) => syn(x).includes(syn(y)) || syn(y).includes(syn(x)))); }
      return Array.isArray(v) ? v.some((x) => (cr.value as string[]).includes(x)) : null;
    case "notin": return Array.isArray(v) ? !v.some((x) => (cr.value as string[]).includes(x)) : null;
    case "false": return typeof v === "boolean" ? v === false : null;
    case "true": return typeof v === "boolean" ? v === true : null;
  }
}
