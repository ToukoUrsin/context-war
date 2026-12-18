import { Doc, CaseInput } from "./normalize";

// ---------- small helpers ----------
const WORDNUM: Record<string, number> = { zero: 0, nil: 0, none: 0, no: 0, one: 1, single: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const DIGITW: Record<string, string> = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };
// "seven point two" -> "7.2"
export function wordsToNumbers(s: string): string {
  return s.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\s+point\s+((?:zero|one|two|three|four|five|six|seven|eight|nine)(?:\s+(?:zero|one|two|three|four|five|six|seven|eight|nine))*)\b/gi,
    (_m, a: string, b: string) => (a.toLowerCase() === "ten" ? "10" : DIGITW[a.toLowerCase()]) + "." + b.split(/\s+/).map((w) => DIGITW[w.toLowerCase()]).join(""));
}

export function splitClauses(text: string): string[] {
  // split on sentence ends (not decimals), semicolons, bullets, newlines
  return text
    .replace(/(\d)\.(\d)/g, "$1\u0000$2")
    .split(/(?<=[.!?])\s+|[;\n\u2022]|\s+-\s+(?=[A-Z])/)
    .map((s) => s.replace(/\u0000/g, ".").trim())
    .filter((s) => s.length > 1);
}

// ---------- attributes ----------
export type Attr = "cgpa" | "backlogs" | "backlog_history" | "attendance" | "tenth" | "twelfth" | "diploma" | "batch" | "branch" | "placed" | "gap" | "disciplinary" | "dues" | "registered";
export const ATTR_LABEL: Record<Attr, string> = {
  cgpa: "CGPA", backlogs: "Active backlogs", backlog_history: "Backlog history", attendance: "Attendance", tenth: "Class 10 marks", twelfth: "Class 12 marks", diploma: "Diploma marks",
  batch: "Graduating batch", branch: "Branch", placed: "Not already placed", gap: "Education gap", disciplinary: "No disciplinary action", dues: "No pending dues", registered: "Registered for placements",
};

const RX = {
  cgpa: /\b(c\.?\s?g\.?\s?p\.?\s?a\.?|cgpi|c\.?p\.?i\.?|gpa|grade point average|aggregate grade|pointer)\b/i,
  backlog: /\b(backlogs?|arrears?|a\.?t\.?k\.?t\.?|back[- ]?papers?|supplementar(?:y|ies)|re-?appears?|kt|failed (?:subjects?|papers?|courses?))\b/i,
  backlogHistory: /\b(history of (?:any )?(?:backlogs?|arrears?)|(?:backlog|arrear)s? history|(?:dead|cleared|past|previous|total|cumulative) (?:backlogs?|arrears?)|ever (?:had|failed)|any backlogs? (?:in the past|ever)|(?:backlogs?|arrears?) (?:at any (?:time|point)|ever))\b/i,
  attendance: /\battendance\b/i,
  tenth: /\b(10th|tenth|class (?:x|10)\b|x(?:th)? (?:std|standard|class|board)|ssc|sslc|secondary school|matric(?:ulation)?)\b/i,
  twelfth: /\b(12th|twelfth|class (?:xii|12)\b|xii(?:th)?|hsc|higher secondary|intermediate|puc|pre-university|senior secondary)\b/i,
  diploma: /\bdiploma\b/i,
  batch: /\b(batch|graduat\w*|pass(?:ing)?[- ]?out|passout|year of (?:passing|graduation|completion)|class of|completing (?:in|by)|degree completion|final[- ]year students?)\b/i,
  branch: /\b(branch(?:es)?|department|dept\.?|stream|discipline|specialization|specialisation|programme|program|degree)\b/i,
  placed: /\b(already placed|placed students?|is placed|was placed|been placed|got placed|placed (?:at|with|in)|holding an? (?:offer|job)|holds an? (?:offer|job)|has an? (?:offer|job)|accepted an? (?:offer|job)|offer letter|one (?:student|candidate),? one (?:offer|job)|one[- ]offer|unplaced|not (?:yet )?placed|no (?:job )?offers?|existing offer|prior offer|signed an? offer|joining letter)\b/i,
  gap: /\b(gap (?:year|years|in (?:studies|education|academics))|year gap|education(?:al)? gap|academic gap|break in (?:studies|education)|years? of gap)\b/i,
  disciplinary: /\b(disciplinary|misconduct|suspen\w*|debarred|malpractice|ragging|show[- ]cause)\b/i,
  dues: /\b(fee dues|fees? (?:due|pending|unpaid|outstanding)|no[- ]dues|dues (?:pending|outstanding|cleared)|pending dues|outstanding (?:fees?|dues))\b/i,
  registered: /\b(registered (?:on|with|for|in) (?:the )?(?:placement|portal|drive|t&p|tpo|campus)|placement registration|registration (?:status|form|for placements?)|opted (?:in|out)|not registered|unregistered|has registered|is registered)\b/i,
};

const BRANCHES: [string, RegExp][] = [
  ["CSE", /\b(cse|c\.s\.e\.?|computer science(?: (?:and|&) engineering)?|computer engineering|comp(?:uter)? sci\.?|cs)\b/i],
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
  ["DS", /\b(data science)\b/i],
  ["MCA", /\bmca\b/i], ["MBA", /\bmba\b/i], ["BCA", /\bbca\b/i], ["BSC", /\bb\.?\s?sc\b/i], ["MTECH", /\bm\.?\s?tech\b/i],
  ["ISE", /\b(ise|information science)\b/i],
  ["INSTR", /\binstrumentation\b/i], ["AERO", /\baero(?:nautical|space)?\b/i], ["AUTO", /\bautomobile\b/i],
];
export function branchesIn(s: string): string[] {
  const out = new Set<string>();
  for (const [code, rx] of BRANCHES) {
    if (code === "IT" && rx.source.includes("\\b(it|")) { if (/\bIT\b/.test(s) || /\bI\.T\.?/.test(s)) out.add("IT"); continue; }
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
  const rx = /(?<![\w.])(\d{1,4}(?:\.\d+)?)(\s*%|\s*percent\b|\s*per cent\b)?(?:\s*\/\s*(10|100|4)(?:\.0+)?)?/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(s))) out.push({ v: parseFloat(m[1]), i: m.index, raw: m[0], pct: !!m[2] || m[3] === "100" });
  return out;
}

// ---------- comparators ----------
export type Op = ">=" | ">" | "<=" | "<" | "==" | "in" | "notin" | "false" | "true";
export interface Criterion { attr: Attr; op: Op; value: number | string[] | boolean; text: string; docId: string; }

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
export const REQ_RX = /\b(must|should|required?|requires|requirement|need(?:s|ed)?|eligib\w*|criteri\w*|cut-?off|minimum|maximum|at least|at most|no more than|not more than|not below|allowed|permitted|only (?:for|students|candidates|open)|open (?:to|for)|qualif\w*|mandatory|not eligible|ineligible|disqualif\w*|barred|cannot apply|can apply|may apply|shall)\b/i;

// ---------- policy criteria extraction ----------
export function criteriaFromPolicy(doc: Doc): Criterion[] {
  const out: Criterion[] = [];
  const text = wordsToNumbers(doc.title + ". " + doc.text);
  for (const clause of splitClauses(text)) {
    const c = clause;
    const lc = c.toLowerCase();
    const add = (attr: Attr, op: Op, value: number | string[] | boolean) => {
      if (!out.some((x) => x.attr === attr)) out.push({ attr, op, value, text: c, docId: doc.id });
      else { const i = out.findIndex((x) => x.attr === attr); out[i] = { attr, op, value, text: c, docId: doc.id }; }
    };
    // CGPA
    const mc = c.match(RX.cgpa);
    if (mc) {
      const nums = numbersIn(c.slice(0)).filter((n) => !n.pct && n.v > 0 && n.v <= 10);
      if (nums.length) {
        const kwi = mc.index ?? 0;
        nums.sort((a, b) => Math.abs(a.i - kwi) - Math.abs(b.i - kwi));
        add("cgpa", comparatorFor(c, kwi, ">="), nums[0].v);
      }
    }
    // backlogs
    const mb = c.match(RX.backlog);
    if (mb) {
      const history = RX.backlogHistory.test(c) && !/\b(active|current|live|pending|standing|outstanding|uncleared)\b/i.test(c);
      const attr: Attr = history ? "backlog_history" : "backlogs";
      let val: number | null = null; let op: Op = "<=";
      if (/\b(no|zero|nil|without|free of|clear of|not (?:have|carry) any|none)\b[^.]{0,40}\b(backlogs?|arrears?|atkt|kt|back[- ]?papers?)/i.test(c) || /\b(backlogs?|arrears?)\b[^.]{0,20}\b(not (?:allowed|permitted|accepted)|must be (?:zero|nil|cleared|none)|should be (?:zero|nil|cleared|none)|: ?(?:0|nil|none|zero))\b/i.test(c) || /\ball (?:backlogs?|arrears?) (?:must|should) (?:be )?cleared\b/i.test(c)) { val = 0; }
      else {
        const nums = numbersIn(c).filter((n) => !n.pct && Number.isInteger(n.v) && n.v <= 20);
        const kwi = mb.index ?? 0;
        if (nums.length) { nums.sort((a, b) => Math.abs(a.i - kwi) - Math.abs(b.i - kwi)); val = nums[0].v; op = comparatorFor(c, kwi, "<="); if (op === ">=" ) op = "<="; if (op === ">") op = "<="; }
        else { const w = c.match(/\b(one|two|three|four|five)\b[^.]{0,20}(backlog|arrear)/i) || c.match(/(backlogs?|arrears?)[^.]{0,20}\b(one|two|three|four|five)\b/i); if (w) { val = WORDNUM[(w[1].match(/one|two|three|four|five/i) ? w[1] : w[2]).toLowerCase()]; op = comparatorFor(c, 0, "<="); if (op === ">=" || op === ">") op = "<="; } }
      }
      if (val != null && REQ_RX.test(c)) add(attr, op, val);
      else if (val != null && /\b(no|zero|nil)\b/i.test(c)) add(attr, "<=", 0);
    }
    // attendance
    if (RX.attendance.test(c)) { const n = numbersIn(c).filter((x) => x.v > 1 && x.v <= 100); if (n.length) add("attendance", comparatorFor(c, 0, ">="), n[0].v); }
    // 10th / 12th / diploma (percentages or CGPA)
    for (const [attr, rx] of [["tenth", RX.tenth], ["twelfth", RX.twelfth], ["diploma", RX.diploma]] as [Attr, RegExp][]) {
      const m = c.match(rx);
      if (!m) continue;
      // if both 10th and 12th appear with one number ("60% in 10th and 12th"), apply to both
      const n = numbersIn(c).filter((x) => (x.pct || x.v > 10) && x.v <= 100 && !(x.v >= 1900 && x.v <= 2100));
      if (n.length) {
        const kwi = m.index ?? 0;
        n.sort((a, b) => Math.abs(a.i - kwi) - Math.abs(b.i - kwi));
        add(attr, comparatorFor(c, kwi, ">="), n[0].v);
      }
    }
    // batch / graduation year
    const yrs = [...c.matchAll(/\b(20[1-4]\d)\b/g)].map((m) => +m[1]);
    if (yrs.length && RX.batch.test(c) && REQ_RX.test(c)) {
      // "2022-2026 batch" -> graduating 2026
      const range = c.match(/\b(20[1-4]\d)\s*[-\u2013/]\s*(20[1-4]\d|\d{2})\b/);
      if (range) { let end = range[2]; if (end.length === 2) end = "20" + end; add("batch", "in", [String(end)]); }
      else add("batch", "in", [...new Set(yrs.map(String))]);
    }
    // branch
    if (RX.branch.test(c) || /\b(open to|only for|students of|from)\b/i.test(c)) {
      const br = branchesIn(c);
      if (br.length && REQ_RX.test(c) || br.length && /\b(open to|only|eligible branches|branches)\b/i.test(c)) {
        if (/\b(all branches|any branch|every branch|all (?:engineering )?disciplines)\b/i.test(c) && !/\bexcept|other than|excluding|not open\b/i.test(c)) { /* no constraint */ }
        else if (/\b(except|other than|excluding|not (?:open|eligible|allowed)|barred|cannot)\b/i.test(c)) add("branch", "notin", br);
        else add("branch", "in", br);
      }
    }
    // placed
    if (RX.placed.test(c) && (REQ_RX.test(c) || /\bonly\b/i.test(c))) {
      if (/\b(already placed|placed students?|holding an? (?:offer|job)|holds an? (?:offer|job)|has an? offer|accepted an? offer|existing offer|prior offer|one (?:student|candidate),? one (?:offer|job)|one[- ]offer)\b/i.test(c) && /\b(not|no|ineligible|cannot|can't|barred|excluded|only unplaced|unplaced only|disqualif)/i.test(c)) add("placed", "false", false);
      else if (/\bunplaced\b|\bnot (?:yet )?placed\b/i.test(c)) add("placed", "false", false);
    }
    // gap
    if (RX.gap.test(c)) { const n = numbersIn(c).filter((x) => x.v <= 10); const zero = /\b(no|zero|nil|without)\b[^.]{0,25}gap/i.test(c); if (zero) add("gap", "<=", 0); else if (n.length) add("gap", comparatorFor(c, 0, "<="), n[0].v); }
    // disciplinary
    if (RX.disciplinary.test(c) && (REQ_RX.test(c) || /\bno\b/i.test(c))) add("disciplinary", "false", false);
    // dues
    if (RX.dues.test(c) && (REQ_RX.test(c) || /\bno\b/i.test(c))) add("dues", "false", false);
    // registration
    if (RX.registered.test(c) && REQ_RX.test(c)) add("registered", "true", true);
  }
  return out;
}

// ---------- facts from a record ----------
export interface Fact { attr: Attr; value: number | string[] | boolean | "unknown"; docId: string; text: string; }

function correctedNumber(c: string, nums: Num[]): Num | undefined {
  // "from 7.2 to 6.8" -> 6.8 ; "6.8 instead of 7.2" -> 6.8 ; "should read 6.8" ; "revised to 6.8"
  const ft = c.match(/from\s+(\d+(?:\.\d+)?)\s*%?\s*(?:\/\s*10\s*)?(?:\)|,)?\s*to\s+(\d+(?:\.\d+)?)/i);
  if (ft) return nums.find((n) => n.v === parseFloat(ft[2]) && n.i > (ft.index ?? 0)) ?? { v: parseFloat(ft[2]), i: 0, raw: ft[2], pct: false };
  const io = c.match(/(\d+(?:\.\d+)?)\s*%?\s*(?:\/\s*10\s*)?\(?\s*(?:instead of|in place of|and not|not)\s+(\d+(?:\.\d+)?)/i);
  if (io) return { v: parseFloat(io[1]), i: io.index ?? 0, raw: io[1], pct: false };
  const sr = c.match(/(?:should (?:read|be)|correct(?:ed)? (?:value|figure|cgpa|count|number)?\s*(?:is|=|:)?|revised to|updated to|amended to|changed to|corrected to|now (?:reads|stands at|is)|actual (?:value|cgpa|count)?\s*(?:is|=|:)?)\s*(?:as\s+)?(\d+(?:\.\d+)?)/i);
  if (sr) return { v: parseFloat(sr[1]), i: sr.index ?? 0, raw: sr[1], pct: false };
  const wrong = c.match(/(\d+(?:\.\d+)?)[^.]{0,30}\b(wrong(?:ly)?|incorrect(?:ly)?|erroneous(?:ly)?|mistaken(?:ly)?|typo|clerical error)\b/i);
  if (wrong && nums.length >= 2) return nums.find((n) => n.v !== parseFloat(wrong[1]));
  return undefined;
}

export function factsFromRecord(doc: Doc, isCorrection: boolean): Fact[] {
  const out: Fact[] = [];
  const text = wordsToNumbers(doc.title + ". " + doc.text);
  const add = (attr: Attr, value: Fact["value"], c: string) => { const i = out.findIndex((f) => f.attr === attr); const f = { attr, value, docId: doc.id, text: c }; if (i < 0) out.push(f); else if (isCorrection) out[i] = f; };
  for (const c of splitClauses(text)) {
    const pendingWord = /\b(pending|awaited|not (?:yet )?(?:available|declared|published|updated|received|released|provided|submitted|verified)|withheld|unknown|to be (?:confirmed|declared|updated|verified)|under (?:review|revaluation|re-?evaluation|verification)|missing|not on (?:file|record)|unavailable|tbd|tbc|n\/a)\b/i;
    // CGPA
    const mc = c.match(RX.cgpa);
    if (mc && !/\bsgpa\b/i.test(mc[0])) {
      const nums = numbersIn(c).filter((n) => !n.pct && n.v > 0 && n.v <= 10 && !(n.v >= 1900));
      const kwi = mc.index ?? 0;
      let pickN: Num | undefined = isCorrection || /\b(correct|revis|amend|updat|chang|instead|wrong|error)\w*/i.test(c) ? correctedNumber(c, nums) : undefined;
      if (!pickN && nums.length) { const after = nums.filter((n) => n.i >= kwi); pickN = (after.length ? after : nums).sort((a, b) => Math.abs(a.i - kwi) - Math.abs(b.i - kwi))[0]; }
      if (pickN && pickN.v <= 10) add("cgpa", pickN.v, c);
      else if (pendingWord.test(c)) add("cgpa", "unknown", c);
    }
    // backlogs (active)
    const mb = c.match(RX.backlog);
    if (mb) {
      const lc = c.toLowerCase();
      const historyOnly = RX.backlogHistory.test(c) && !/\b(active|current|live|pending|standing|outstanding|uncleared)\b/i.test(c);
      let val: number | "unknown" | null = null;
      if (/\b(no|zero|nil|none|without|free of|clear of|not (?:have|carry) any|doesn't have any|does not have any)\b[^.]{0,30}\b(active |current |pending |live |standing |outstanding )?(backlogs?|arrears?|atkt|kt|back[- ]?papers?)/i.test(c) || /\b(backlogs?|arrears?)\b\s*(?:\(\w+\))?\s*(?:[:=-]|count|status|is|are|stands at)?\s*(?:0\b|nil\b|none\b|zero\b|no\b|cleared\b|clear\b)/i.test(c) || /\ball (?:backlogs?|arrears?)\b[^.]{0,20}\bcleared\b/i.test(c) || /\bcleared (?:all|every|his|her|the) (?:\w+ )?(?:backlogs?|arrears?)/i.test(c)) val = 0;
      const nums = numbersIn(c).filter((n) => !n.pct && Number.isInteger(n.v) && n.v <= 20);
      const corr = isCorrection || /\b(correct|revis|amend|updat|instead|wrong|error)\w*/i.test(c) ? correctedNumber(c, nums) : undefined;
      if (corr) val = corr.v;
      else if (val == null) {
        const m1 = c.match(/\b(\d{1,2}|one|two|three|four|five|six|a|an|single)\s+(?:active\s+|current\s+|pending\s+|live\s+|standing\s+|outstanding\s+|uncleared\s+)?(?:backlogs?|arrears?|kts?|back[- ]?papers?|atkts?)\b/i);
        const m2 = c.match(/\b(?:backlogs?|arrears?|kts?|atkts?)\b\s*(?:\([^)]*\))?\s*(?:[:=-]|count|status|is|are|stands at|of)?\s*(\d{1,2}|one|two|three|four|five)\b/i);
        const m = m1 || m2;
        if (m) { const w = m[1].toLowerCase(); val = /^\d+$/.test(w) ? +w : WORDNUM[w] ?? null; }
        else if (/\b(has|have|having|with|carries|carrying)\b[^.]{0,25}\b(?:an? )?(?:active |pending |current )?(backlog|arrear)\b/i.test(c) && !/\b(no|zero|nil|cleared)\b/i.test(c)) val = 1;
        else if (/\b(pending|active|outstanding|uncleared)\b[^.]{0,15}\b(backlog|arrear)s?\b\s+in\b/i.test(c)) val = 1;
      }
      if (val == null && pendingWord.test(c)) val = "unknown";
      if (val != null) add(historyOnly ? "backlog_history" : "backlogs", val, c);
      // a backlog that is mentioned as cleared still counts as history
      if (historyOnly === false && /\bcleared\b/i.test(lc) && /\b(\d|one|two|a)\b[^.]{0,20}backlog/i.test(lc)) add("backlog_history", 1, c);
    }
    // attendance
    if (RX.attendance.test(c)) { const n = numbersIn(c).filter((x) => x.v > 1 && x.v <= 100); const corr = isCorrection ? correctedNumber(c, n) : undefined; if (corr) add("attendance", corr.v, c); else if (n.length) add("attendance", n[0].v, c); else if (pendingWord.test(c)) add("attendance", "unknown", c); }
    for (const [attr, rx] of [["tenth", RX.tenth], ["twelfth", RX.twelfth], ["diploma", RX.diploma]] as [Attr, RegExp][]) {
      const m = c.match(rx); if (!m) continue;
      const n = numbersIn(c).filter((x) => (x.pct || x.v > 10) && x.v <= 100 && !(x.v >= 1900));
      const kwi = m.index ?? 0;
      if (n.length) { const corr = isCorrection ? correctedNumber(c, n) : undefined; n.sort((a, b) => Math.abs(a.i - kwi) - Math.abs(b.i - kwi)); add(attr, corr ? corr.v : n[0].v, c); }
    }
    // batch
    if (RX.batch.test(c) || /\bb\.?\s?tech\b|\bbatch\b/i.test(c)) {
      const range = c.match(/\b(20[1-4]\d)\s*[-\u2013/]\s*(20[1-4]\d|\d{2})\b/);
      if (range) { let end = range[2]; if (end.length === 2) end = "20" + end; add("batch", [end], c); }
      else { const y = c.match(/\b(20[1-4]\d)\b/); if (y && RX.batch.test(c)) add("batch", [y[1]], c); }
    }
    // branch
    if (RX.branch.test(c) || /\b(b\.?\s?tech|b\.?\s?e\.?|student of|studying|enrolled in)\b/i.test(c)) { const br = branchesIn(c); if (br.length === 1) add("branch", br, c); }
    // placed
    if (RX.placed.test(c)) {
      if (/\b(unplaced|not (?:yet )?placed|no (?:job )?offers?|has not (?:received|accepted) any offer|without an? offer|not holding|does not hold|doesn't hold)\b/i.test(c)) add("placed", false, c);
      else if (/\b(withdrawn|revoked|rescinded|cancelled|declined)\b/i.test(c)) add("placed", false, c);
      else add("placed", true, c);
    }
    if (RX.gap.test(c)) { const zero = /\b(no|zero|nil|without)\b[^.]{0,25}gap/i.test(c); const n = numbersIn(c).filter((x) => x.v <= 10); if (zero) add("gap", 0, c); else if (n.length) add("gap", n[0].v, c); }
    if (RX.disciplinary.test(c)) { if (/\b(no|nil|none|clean|without|not (?:been )?(?:subject|involved))\b/i.test(c) || /\b(closed|dismissed|withdrawn|revoked|cleared|exonerated)\b/i.test(c)) add("disciplinary", false, c); else add("disciplinary", true, c); }
    if (RX.dues.test(c)) { if (/\b(no[- ]dues|no (?:pending|outstanding) (?:fees?|dues)|dues (?:cleared|paid|nil)|cleared (?:all )?(?:fees?|dues)|nil dues)\b/i.test(c)) add("dues", false, c); else add("dues", true, c); }
    if (RX.registered.test(c)) { if (/\b(not registered|unregistered|opted out|has not registered|did not register)\b/i.test(c)) add("registered", false, c); else add("registered", true, c); }
  }
  return out;
}

export function evaluate(cr: Criterion, v: Fact["value"]): boolean | null {
  if (v === "unknown") return null;
  switch (cr.op) {
    case ">=": return typeof v === "number" ? v >= (cr.value as number) - 1e-9 : null;
    case ">": return typeof v === "number" ? v > (cr.value as number) : null;
    case "<=": return typeof v === "number" ? v <= (cr.value as number) + 1e-9 : null;
    case "<": return typeof v === "number" ? v < (cr.value as number) : null;
    case "==": return typeof v === "number" ? Math.abs(v - (cr.value as number)) < 1e-9 : null;
    case "in": return Array.isArray(v) ? v.some((x) => (cr.value as string[]).includes(x)) : null;
    case "notin": return Array.isArray(v) ? !v.some((x) => (cr.value as string[]).includes(x)) : null;
    case "false": return typeof v === "boolean" ? v === false : null;
    case "true": return typeof v === "boolean" ? v === true : null;
  }
}
