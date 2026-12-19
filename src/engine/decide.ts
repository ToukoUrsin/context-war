import { Doc, CaseInput } from "./normalize";
import { branchesIn, parseDate, Attr, ATTR_LABEL, Criterion, Fact, criteriaFromPolicy, factsFromRecord, evaluate, REQ_RX, splitClauses } from "./extract";

export type Kind = "policy" | "draft_policy" | "record" | "correction" | "message" | "other";
export interface DocView { id: string; kind: Kind; authority: "governing" | "superseded" | "official" | "not_evidence" | "unrelated"; about: "target" | "other" | "none"; note: string; }
export interface CriterionResult { attr: Attr; label: string; rule: string; policyId: string; alsoPolicy?: string; status: "met" | "failed" | "missing" | "conflict"; value?: string; factIds: string[]; note: string; }
export interface Result {
  case_id: string | number | null;
  decision: "eligible" | "ineligible" | "insufficient_info";
  evidence: string[];
  explanation: string;
  trace: { student: string; drive: string; criteria: CriterionResult[]; docs: DocView[]; };
}

const UNOFFICIAL = /\b(channel|slack|discord|teams chat|dm|direct message|thread|#\w+|unofficial|not (?:attested|verified|official)|unattested|self[- ]?(?:prepared|calculated|computed|submitted|uploaded)|uploaded by (?:the )?(?:student|candidate|applicant|him|her)|submitted by (?:the )?(?:student|candidate|applicant)|resume|curriculum vitae|whats\s?app|chat|sms|text message|telegram|instagram|twitter|tweet|social media|linkedin post|reddit|forum|group (?:message|chat)|forwarded|fwd|rumou?r|hearsay|unverified|informal|screenshot|self[- ]?(?:declared|reported|attested|certified)|student(?:'s)? (?:note|statement|message|request|email|appeal|claim|self)|parent(?!\s*(?:branch|department|dept|programme|program|discipline|institute|university|course|degree))|father|mother|guardian|friend|classmate|senior(?!\s+(?:secondary|school))|alumn\w*|recruiter (?:said|told|mentioned)|verbal(?:ly)?|phone call|voicemail|hallway|overheard|anonymous|personal (?:note|message)|requester|applicant(?:'s)? (?:message|email|claim)|claim(?:s|ed)?|candidate(?:'s)? (?:message|email))\b/i;
const MESSAGEY_TYPE = /\b(email|e-mail|mail|message|msg|chat|whatsapp|sms|letter|post|comment|request|appeal|claim|forward|resume|cv)\b/i;
const OFFICE = /\b(registrar|exam(?:ination)?s? (?:cell|branch|section|office|department|controller)|controller of exam\w*|coe|academic (?:office|section|records?)|records? office|placement (?:office|cell|department)|training (?:and|&) placement|t\s?&\s?p|tpo|tnp|dean|principal|university|official|verified|certified|transcript|marksheet|mark sheet|grade (?:card|sheet)|erp|system of record|student information system|sis|attendance (?:register|record|report)|accounts (?:office|section)|academic profile|student profile|statement of (?:grades|marks)|grade ?sheet|gradesheet|consolidated (?:marks|grade)\w*|exam(?:ination)? result|result sheet|master record|hostel office|disciplinary committee|office of)\b/i;
const DRAFT = /\b(draft|proposed|tentative|provisional|preliminary|under (?:review|discussion|consideration)|not (?:yet )?(?:final|approved|official)|for discussion|superseded|outdated|obsolete|withdrawn|old version|previous version|earlier version|deprecated|rescinded|replaced by|no longer (?:valid|applies|applicable|in force)|archived|expired|invalid|cancelled|v0\.\d)\b/i;
const FINAL = /\b(final|approved|ratified|published|notified|current|effective|confirmed|in force|official)\b/i;
const CORRECTION = /\b(supplementary (?:exam(?:ination)?|result)s?[^.]{0,60}\b(?:cleared|passed)|(?:cleared|passed)[^.]{0,60}\bsupplementary|update to|official update|superseding|supersedes|reset to|revoked|rescinded|withdrawn|correction|corrected|corrigendum|errat\w*|amend\w*|rectif\w*|revised (?:record|entry|transcript|marks?|grade|cgpa|result)|updated (?:record|entry|transcript|marks?|grade|cgpa|result)|re-?evaluat\w*|revaluat\w*|supersed\w*|replaces|in place of|instead of|wrongly|incorrectly|clerical error|typo|data entry error|should (?:read|have been))\b/i;
const POLICY_HINT = /\b(eligible branches|polic(?:y|ies)|criteria|eligibility|circular|notice|notification|guidelines?|rules?|job description|jd|drive (?:details|requirements|announcement)|hiring (?:criteria|requirements)|recruitment (?:drive|notice))\b/i;

const STOP = new Set(["Does", "Do", "Is", "Are", "Can", "Could", "Should", "Will", "Would", "May", "Might", "Has", "Have", "Was", "Were", "The", "A", "An", "For", "To", "Of", "In", "On", "At", "By", "And", "Or", "Not", "Which", "What", "Who", "Whether", "Check", "Please", "Tell", "Decide", "Determine", "Verify", "Confirm", "Student", "Students", "Drive", "Placement", "Campus", "Company", "Eligible", "Eligibility", "Qualify", "Qualifies", "Apply", "Sit", "Interview", "Round", "Final", "Policy", "Record", "Records", "CGPA", "GPA", "Mr", "Ms", "Mrs", "Dr", "Miss", "I", "Given", "Based", "As", "Per", "B", "Tech", "Ltd", "Pvt", "Inc", "Technologies", "Solutions", "Labs", "Systems", "Software", "Services", "Corp", "Group", "Hiring", "Recruitment", "Program", "Programme", "Batch", "Branch", "Dec", "Jan", "Feb", "Mar", "Apr", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "December", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "SDE", "Engineer", "Analyst", "Role", "Intern", "Internship", "Trainee", "Graduate", "Associate", "Developer", "Under", "With", "From", "This", "That", "If", "Then", "Into", "Their", "His", "Her", "No", "Reg", "Roll", "Kya", "Hai", "Kaun", "Ka", "Ki", "Ke", "Liye", "Bhai", "Yaar", "Batao", "Two", "Three", "Both", "My", "Our", "Sir", "Madam", "Actually", "Just", "Also", "Hi", "Hello", "Pls", "Please", "Ok", "Kindly", "Regd", "Cell", "Office", "Section", "Exam", "Registrar", "Department", "College", "Institute", "University", "Team", "Committee", "Notice", "Allow", "Let", "Officer", "Coordinator", "Board", "Status", "Ok", "Okay", "Eligible?"]);
function personTokens(q: string): string[] {
  return [...q.matchAll(/\b([A-Z][a-z]+(?:[-'][A-Z]?[a-z]+)?)\b/g)].map((m) => m[1]).filter((w) => !STOP.has(w));
}
function rollNumbers(s: string): string[] {
  // roll / registration numbers (21CS031, SIT23CS014, MCA25-031, 2022B0417, 21-0417); course codes like EC302 or CS3602 are not rolls
  const out = [...s.matchAll(/\b(\d{4}[A-Z]{2,4}\d{4,8}|[A-Z]{2,6}\/\d{2,4}\/[A-Z]{2,4}\/\d{2,4}|[A-Z]{2,6}\/\d{2}\/(?!(?:19|20)\d\d\b)\d{3,5}|(?:[A-Z]{2,4}-?)?\d{2}[A-Z]{2,4}-?\d{2,4}|\d{4}[A-Z]{1,4}\d{2,4}|\d{2}-\d{3,5}|[A-Z]\d{6,9}|[A-Z]{2,4}\d{2}-\d{3})\b/gi)].map((m) => m[1].toUpperCase());
  for (const m of s.matchAll(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s*\(([A-Z0-9][A-Z0-9-]{3,})\)/g)) if (/\d/.test(m[1]) && /[A-Z]/.test(m[1])) out.push(m[1].toUpperCase());
  for (const m of s.matchAll(/\b(?:roll|reg(?:istration)?|enrol(?:l)?ment|usn)\b\.?\s*(?:no\b\.?|number\b|#)?\s*[:#-]?\s*(?=[A-Z0-9-]*\d)([A-Z0-9][A-Z0-9-]{3,})\b/gi)) out.push(m[1].toUpperCase());
  return [...new Set(out)];
}
function escapeRx(s: string): string { return s.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"); }
function mentions(doc: Doc, name: string): boolean {
  if (new RegExp("\\b" + escapeRx(name) + "\\b", "i").test(doc.full)) return true;
  // a company named only by its mail domain or site ("hr@mulamutha.example" for Mula-Mutha)
  if (name.length < 4) return false;
  const n = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const m of doc.full.matchAll(/(?:@|\bwww\.|https?:\/\/)([a-z0-9-]{4,})\./gi)) if (m[1].toLowerCase().replace(/-/g, "").startsWith(n)) return true;
  return false;
}

function dateValue(d0: Doc): number | null {
  const noDob = (t: string) => t.replace(/\b(?:date of birth|d\.?o\.?b\.?|born(?: on)?)\s*[:=-]?\s*[^,;|\n]{0,24}/gi, " ");
  const d = { ...d0, title: noDob(d0.title), text: noDob(d0.text), full: noDob(d0.full), meta: noDob(d0.meta ?? "") } as Doc;
  const s = (d.date ?? "") + " " + d.full;
  // the record's own date: its date field, then its title, then the first date in the text
  for (const part of [d.date ?? "", d.title, d.type + " " + d.meta, d.text]) { const pd = parseDate(part); if (pd != null) return pd; }
  const iso = s.match(/\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/);
  if (iso) return Date.UTC(+iso[1], +iso[2] - 1, +iso[3]);
  const dmy = s.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d)\b/);
  if (dmy) return Date.UTC(+dmy[3], +dmy[2] - 1, +dmy[1]);
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const t = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?,?\s+(20\d\d)\b/i) || s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/i);
  if (t) { if (/^\d/.test(t[1])) return Date.UTC(+t[3], months.indexOf(t[2].slice(0, 3).toLowerCase()), +t[1]); return Date.UTC(+t[3], months.indexOf(t[1].slice(0, 3).toLowerCase()), +t[2]); }
  const my = (d.title + " " + d.text.slice(0, 100)).match(/(?<!\b(?:for|till|until|by|before|after|from|since|to)\s+)\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?[\s,'-]+(20\d\d)\b(?!\s+(?:drives?|batch|session|exams?|onwards))/i);
  if (my) return Date.UTC(+my[2], months.indexOf(my[1].slice(0, 3).toLowerCase()), 1);
  const ny = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i) || s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/i);
  if (ny) { if (/^\d/.test(ny[1])) return Date.UTC(2000, months.indexOf(ny[2].slice(0, 3).toLowerCase()), +ny[1]); return Date.UTC(2000, months.indexOf(ny[1].slice(0, 3).toLowerCase()), +ny[2]); }
  return null;
}

function isUnofficial(d: Doc): boolean {
  const head = (d.title + " " + d.type + " " + d.meta).trim();
  const body = d.text;
  // the issuer decides authority, not the words a record uses about itself
  if (/\b(?:entered|filled|typed|uploaded|self-entered) by the (?:student|candidate|applicant)\b|\bsubmitted by\s*:?\s*(?:the\s+)?(?:student|candidate|applicant)\b|\b(?:typed|unattested|unsigned) copy\b|\bno erp reference\b|\bfrom\s*:\s*\S*@(?:student\.|gmail|yahoo|outlook|hotmail|rediffmail|icloud|proton)/i.test(d.full)) return true;
  const from = body.match(/^\W*from\s*:?\s*([^."\n:]{2,60}?)(?:\s+to\b|\.|:|"|$)/i);
  if (from && OFFICE.test(from[1]) && !/@(?:gmail|yahoo|outlook|hotmail|rediffmail|icloud|proton)\./i.test(d.full)) return false;
  if (from && !OFFICE.test(from[1]) && (/^\s*(?:the\s+)?(?:student|candidate|applicant|parent)\b/i.test(from[1]) || /^\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\s*$/.test(from[1]))) return true;
  if (/@(?:gmail|yahoo|outlook|hotmail|rediffmail|icloud|proton)\.|\bpersonal (?:email|gmail|account|phone)\b|\b(?:sent|forwarded|posted|written|shared) by (?:the )?(?:student|candidate|applicant|[A-Z][a-z]+ [A-Z][a-z]+)\b(?![^.]{0,30}\b(?:office|cell|registrar|section)\b)/.test(d.full)) return true;
  if (/^\W*(?:message|email|e-mail|mail|chat|note|letter|whatsapp|sms)\s+(?:from|by)\s+(?!(?:the\s+)?(?:registrar|exam|placement|training|accounts|academic|controller|dean|principal|tpo|t\s?&\s?p|tnp|coe|office|hod|head)\b)/i.test(d.title || body)) return true;
  if (UNOFFICIAL.test(head) && !(/^\W*(?:office of the |the )?(?:registrar|controller of exam\w*|exam(?:ination)? (?:cell|section|branch)|academic section|placement cell|training (?:and|&) placement)/i.test(body) && !/\b(?:i |my |me\b|yaar|bro)\b/i.test(body.slice(0, 200)))) return true;
  // a self-declared form or an unissued working draft is not an official record
  if (/\b(self[- ]?declared|declared by the student|submitted by the student|entered by the student|not issued by|unissued|not valid for any purpose|for internal checking|working sheet|draft transcript)\b/i.test(d.title + " " + body.slice(0, 160))) return true;
  if (/^\W*[A-Z][a-z]+(?: [A-Z][a-z]+)?(?:'s)?\s+(?:email|e-mail|mail|message|whatsapp|chat|sms|letter|note|request|appeal)\b/i.test(d.title || body) && !OFFICE.test((d.title || body).slice(0, 60).split(/\s+to\s+/i)[0])) return true;
  if (/^[A-Z][a-z]+(?: [A-Z][a-z]+)? to (?:the )?[a-z]/.test(d.title) && !/^(Addendum|Amendment|Correction|Corrigendum|Update|Notice|Reply|Response|Circular|Changes?|Revision|Appendix|Annexure|Supplement|Erratum|Errata|Modification|Clarification|Extension|Change)\b/i.test(d.title) && !OFFICE.test(head)) return true;           // "Meghna to coordinator"
  if (/^[A-Z][a-z]+(?: [A-Z][a-z]+)?\s*:\s/.test(body) && !OFFICE.test(head + " " + body.slice(0, 40)) && /(\bI\b|\bme\b|\bmy\b|\byou\b|\bbro\b|\byaar\b|\?|!|\blol\b|\bhai\b|\bna\b)/.test(body.slice(0, 120)) && !POLICY_HINT.test(head)) return true; // chat speaker label
  if (/\b(yaar|bhai|bro|mein|tha|hai|kar|hoga|nahi|kya|lol|pls|plz)\b/.test(body) && !OFFICE.test(head + " " + body.slice(0, 80))) return true;
  if (/\b(submitted|uploaded|sent|written|prepared) by\s+[A-Z][a-z]+/.test(d.title) && !OFFICE.test(d.title)) return true;
  if (MESSAGEY_TYPE.test(head) && !OFFICE.test(head)) return true;
  if (/^(hi|hello|dear|respected|sir|ma'am|madam)\b/i.test(body) && !OFFICE.test(head)) return true;
  if (/\b(I am|I'm|I have|I've|[Mm]y (?:cgpa|CGPA|gpa|GPA|backlogs?|attendance|marks|result|branch|offer)|[Pp]lease (?:consider|allow|let me|add me))\b/.test(body) && !OFFICE.test(head)) return true;
  if (/(?:^|[.:;]\s*)I,?\s+[A-Z][a-z]+|\bI (?:hereby |request|declare|state|confirm|certify)\b|\b[Mm]y (?:cgpa|CGPA|gpa|backlogs?|attendance|marks|result|grade)\b/.test(body) && !/^\W*from\s*:?\s*[^:\n]{0,60}\b(?:registrar|exam|controller|placement|office|cell|dean|principal)\b/i.test(body)) return true;
  if (/\b(?:submitted|written|sent|signed) by (?:the )?(?:student|candidate|[A-Z][a-z]+(?: [A-Z][a-z]+)?)\b/.test(head) && !/\b(?:submitted|written|sent|signed) by (?:the )?(?:registrar|exam|controller|placement|office|cell|dean|principal)/i.test(head)) return true;
  const opener = body.match(/^\W*(?:chat|email|e-mail|mail|message|whatsapp|sms|text|note|letter|post|dm|comment|request|appeal|forward(?:ed)?)\b[^:]{0,90}/i);
  if (opener && !OFFICE.test(opener[0])) return true;
  if (!head && UNOFFICIAL.test(body) && !OFFICE.test(body)) return true;
  if (/\b(claims?|claimed|says|said|told|insists|apparently|supposedly|heard that|according to (?:him|her|them|the student))\b/i.test(body) && !OFFICE.test(head + " " + body.slice(0, 60))) return true;
  return false;
}

function isDraft(d: Doc): boolean {
  const head = (d.title + " " + d.type + " " + d.meta);
  const lead = d.text.slice(0, 110);
  // phrases that mention a draft only to replace it are final signals
  const strip = (s: string) => s.replace(/\b(supersed\w*|replac\w*|overrid\w*|in place of|instead of)\b[^.;]{0,40}\bdraft\w*/gi, " FINAL ").replace(/\bdraft\w*\b[^.;]{0,40}\b(?:stands|has been|is hereby|is now|now stands)\s+(?:withdrawn|cancelled|canceled|superseded|scrapped|void)\b/gi, " FINAL ").replace(/\bnot (?:yet )?(?:final|approved|official)\b|\bnon-?final\b|\bpre-?final\b|\b(?:final|approved)\s+nahi(?:n)?\b|\bfinal\b[^.]{0,30}\babhi baaki\b/gi, " DRAFTMARK ");
  const h = strip(head), l = strip(lead), all = strip(d.text);
  const DR = /\b(draft|proposed|tentative|provisional|preliminary|last (?:year|season)'?s?|previous (?:year|season)'?s?|placement statistics|for the naac file|for (?:discussion|comments?|review|feedback)|under (?:review|discussion|consideration)|do not circulate|working copy|DRAFTMARK|outdated|obsolete|old version|previous version|earlier version|deprecated|archived|v0\.\d)\b/gi;
  const DRH = /\b(superseded|withdrawn|rescinded|cancelled|expired|no longer (?:valid|applies|applicable|in force))\b/gi;
  const FI = /\b(final|FINAL|approved|ratified|published|notified|in force|effective|official notice)\b/gi;
  const ds = (h.match(DR)?.length ?? 0) * 2 + (h.match(DRH)?.length ?? 0) * 2 + (l.match(DR)?.length ?? 0) * 2 + ((all.match(/DRAFTMARK/g)?.length ?? 0) > 0 && !/DRAFTMARK/.test(l) ? 3 : 0) + (all.match(/\b(this (?:is a )?draft|has been (?:withdrawn|superseded|replaced)|is superseded|stands withdrawn)\b/gi)?.length ?? 0) * 2;
  const fs = (h.match(FI)?.length ?? 0) * 2 + (l.match(FI)?.length ?? 0) * 2;
  if (ds === 0) return false;
  return ds > fs || (ds === fs && DR.test(h));
}

function policyScore(d: Doc): number {
  let s = 0;
  const crit = criteriaFromPolicy(d).length;
  if (!crit) return 0;
  if (POLICY_HINT.test(d.full)) s += 3;
  else if (/\b(drive|recruitment|hiring)\b/i.test(d.title || d.text.slice(0, 90)) && /\b(final|criteria|eligib\w*|requirements?)\b/i.test(d.title + " " + d.type + " " + d.text.slice(0, 90))) s += 3;
  else if (/^\s*drive\s*:/im.test(d.text)) s += 3;
  else if (/\bfinal\b/i.test(d.title + " " + d.text.slice(0, 80)) && criteriaFromPolicy(d).length >= 1) s += 2;
  else if (/\b(campus (?:hiring|drive|recruitment)|recruitment drive|hiring 20\d\d|graduate engineer trainee)\b/i.test(d.title + " " + d.text.split("\n")[0]) && crit >= 2 && !/^\s*(?:from|to|subject|dear|hi)\b/im.test(d.text) && !/\b(roll|reg(?:istration)?\.? no|enrol(?:l)?ment|usn|prn)\b/i.test(d.full)) s += 2;
  if (/\bmin(?:imum)?\.?\s+(?:cgpa|gpa|attendance|percentage|marks)\b/i.test(d.text)) s += 1;
  s += Math.min(crit * 2, 4);
  if (/\b(students?|candidates?|applicants?)\b[^.]{0,40}\b(must|should|need|required|eligible|allowed|with)\b/i.test(d.text)) s += 2;
  if (/\b(minimum|at least|cut-?off|or above|or higher|and above|or more|not below|no more than|at most|maximum|required|must|only)\b|&\s*above\b/i.test(d.text) || /\d\s*\+/.test(d.text) || /(?:>=|<=|\u2265|\u2264)\s*\d|\bmin(?:imum)?\.?\s+[a-z ]{0,20}:\s*\d|\bnot allowed\b/i.test(d.text)) s += 2;
  // a list of registrations, attendance or offers is a record, not a rule
  if (/\b(registrations? received|registered students|portal export|list of (?:registered )?students|attendance (?:list|record|sheet)|offer (?:register|list)|acceptance list|no-?show list)\b/i.test(d.title + " " + d.text.slice(0, 80))) s -= 5;
  // looks like a student's record rather than a rule
  if (/\b(roll|reg(?:istration)?\.? no|enrol(?:l)?ment|usn)\b|\b\d{2}[A-Z]{2,4}\d{2,4}\b/i.test(d.full) || /\b\d{4}[A-Z]{2,4}\d{4,8}\b/.test(d.full)) s -= 4;
  if (/\b(has|had|scored|obtained|secured|holds|got|achieved)\b[^.]{0,30}\b(cgpa|gpa|backlogs?|attendance|marks|offer)/i.test(d.text) && !/\b(a|any|every|each|no) (?:student|candidate)s?\b|\b(?:students|candidates) who\b|\bwho has\b/i.test(d.text)) s -= 3;
  return s;
}

function mentionsCompanyContext(d: Doc, n: string): boolean {
  const e = escapeRx(n);
  return new RegExp("\\b" + e + "\\b[^.]{0,30}\\b(drive|recruit|hiring|offer|placement|interview|company|ltd|pvt|technologies|labs)\\b", "i").test(d.full) || new RegExp("\\b(drive|offer|placed|interview)\\b[^.]{0,20}\\b" + e + "\\b", "i").test(d.full);
}

const SOFT = new Set<Attr>(["batch", "placed", "disciplinary", "dues", "gap", "debarred", "lateral", "degree"]);
export interface SolveOptions { ignoreAuthority?: boolean }
export function solve(input: CaseInput, opts: SolveOptions = {}): Result {
  const { docs, question } = input;
  let q = (question || "").replace(/\(([^)]*\b(?:also|packet|other|ignore|not about)\b[^)]*)\)/gi, " ");
  // possessives ("Tushar Mahajan's mentor") name the student
  q = q.replace(/\b([A-Z][a-z]+)['\u2019]s\b/g, "$1");
  // middle initials ("Deepika T. Chowdary") are not name parts of their own
  q = q.replace(/\b([A-Z][a-z]+)\s+(?:[A-Z]\.\s*){1,2}(?=[A-Z][a-z])/g, "$1 ");
  // a lower-case question ("is arjun nair eligible for quantiva?"): restore capitals from the packet
  // lower-case names in the question ("helixa motors drive - is Lakshmi eligible?"): restore capitals the packet uses
  {
    const caps = new Map<string, string>(); const lowerSeen = new Set<string>();
    for (const d of docs) { for (const m of d.full.matchAll(/\b([A-Z][a-z]+)\b/g)) caps.set(m[1].toLowerCase(), m[1]); for (const m of d.full.matchAll(/(?<![.!?:]\s)\b([a-z]{3,})\b/g)) lowerSeen.add(m[1]); }
    q = q.replace(/\b([a-z]+)\b/g, (w) => (caps.has(w) && !STOP.has(caps.get(w)!) && w.length > 2 && (!lowerSeen.has(w) || q === q.toLowerCase()) ? caps.get(w)! : w));
  }
  const qRolls = rollNumbers(q);

  const isPolicyDoc = new Map<string, boolean>();
  for (const d of docs) isPolicyDoc.set(d.id, policyScore(d) >= 5);

  const recordish = (d: Doc) => !isPolicyDoc.get(d.id) && /\b(cgpa|gpa|backlog|arrear|transcript|attendance|grade|marks|roll|enrol)/i.test(d.full);
  // ----- who is the student, what is the drive -----
  // capitalised runs in the question ("Asha Raman", "Nexa Technologies")
  const runs: { words: string[]; start: number; end: number }[] = [];
  for (const m of q.matchAll(/\b[A-Z][a-zA-Z'-]*(?:\s+(?:[A-Z][a-zA-Z'-]*|&|of|and|de|van|von|bin))*\b/g)) {
    const ws = m[0].split(/\s+/);
    const isDriveWord = (w: string) => docs.some((d) => isPolicyDoc.get(d.id) && new RegExp("\\b" + escapeRx(w) + "\\b").test(d.full)) && !docs.some((d) => !isPolicyDoc.get(d.id) && /\b(cgpa|gpa|backlog|arrear|attendance|grade|marks|roll)/i.test(d.full) && new RegExp("\\b" + escapeRx(w) + "\\b").test(d.full));
    if (ws.length > 1 && ws.some(isDriveWord) && !ws.every(isDriveWord)) {
      let off = m.index ?? 0; let cur: string[] = []; let cs = off; let kind: boolean | null = null;
      for (const w of ws) { const k = isDriveWord(w); if (kind !== null && k !== kind && cur.length) { const words = cur.filter((x) => !STOP.has(x) && /^[A-Z]/.test(x)); if (words.length) runs.push({ words, start: cs, end: cs + cur.join(" ").length }); cur = []; cs = off; } cur.push(w); kind = k; off += w.length + 1; }
      const words = cur.filter((x) => !STOP.has(x) && /^[A-Z]/.test(x)); if (words.length) runs.push({ words, start: cs, end: cs + cur.join(" ").length });
      continue;
    }
    const words = m[0].split(/\s+/).filter((w) => !STOP.has(w) && /^[A-Z]/.test(w) && !/^[A-Z&]{2,6}$/.test(w) && !/^(Mech|Mechanical|Civil|Comp|Computer|Electrical|Electronics|IT|CSE|ECE|EEE|Chemical|Aero|Auto|Biotech)$/i.test(w));
    if (words.length) runs.push({ words, start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  const scoreRun = (r: { words: string[]; start: number; end: number }) => {
    const before = q.slice(Math.max(0, r.start - 25), r.start).toLowerCase();
    const after = q.slice(r.end, r.end + 30).toLowerCase();
    let drive = 0;
    if (/\b(for|to|at|with|by|from|in|into)\s+(the\s+)?$/.test(before)) drive += 2;
    if (/^\s*('s\s+)?(campus\s+|placement\s+|recruitment\s+|hiring\s+|off-campus\s+|on-campus\s+)?(drive|placement|recruitment|hiring|interview|role|internship|process|test|opening|job|offer|campus|position)/.test(after)) drive += 3;
    if (r.words.some((w) => /^(Technologies|Tech|Labs|Systems|Solutions|Software|Corp|Inc|Ltd|Pvt|Analytics|Networks|Bank|Finance|Motors|Consulting|Digital|Global|Infotech|Industries)$/.test(w))) drive += 3;
    const policyHits = docs.filter((d) => isPolicyDoc.get(d.id) && mentions(d, r.words[0])).length;
    const recordHits = docs.filter((d) => recordish(d) && mentions(d, r.words[0])).length;
    if (policyHits && !recordHits) drive += 2;
    if (recordHits && !policyHits) drive -= 2;
    if (/\b(is|does|can|should|will|would|has|may|was)\s+$/.test(before)) drive -= 3;
    // a name followed by its roll number in brackets is the student
    if (/^\s*[\[(]\s*(?:(?:roll|reg(?:istration)?|enrol+ment|enrl|enr|prn|usn|id|reg\.)\s*(?:no\.?|number)?\s*[:#.]?\s*)?[A-Z0-9][A-Z0-9/-]{3,}\s*[\])]/i.test(after) && /\d/.test(after.slice(0, 30))) drive -= 4;
    return drive;
  };
  const scored = runs.map((r) => ({ r, s: scoreRun(r) })).filter((x) => !(q.slice(Math.max(0, x.r.start - 1), x.r.start) === "(" && q.slice(x.r.end, x.r.end + 1) === ")") || rollNumbers(q.slice(Math.max(0, x.r.start - 25), x.r.start)).length > 0);
  const rollOnly = qRolls.length > 0 && !scored.some((x) => x.s < 0);
  const studentRun = rollOnly ? undefined : [...scored].sort((a, b) => a.s - b.s)[0];
  const studentTokens = studentRun && studentRun.s < 2 ? studentRun.r.words.filter((w) => !/^(Technologies|Tech|Labs|Systems|Solutions|Software|Corp|Inc|Ltd|Pvt)$/.test(w)) : [];
  const driveTokens = scored.filter((x) => x !== studentRun && (x.s >= 0 || rollOnly)).flatMap((x) => x.r.words.slice(0, 1));
  const studentLabel = studentTokens.join(" ") || qRolls.join(" ") || "the student";
  const driveLabel = scored.filter((x) => x !== studentRun && (x.s >= 0 || rollOnly)).map((x) => x.r.words.join(" ")).join(", ") || "the drive";

  const ORGW = /^(Exam|Cell|Office|Registrar|Placement|Training|Academic|Section|Controller|University|College|Institute|Department|Notice|Policy|Final|Draft|Drive|Record|Records|Transcript|Marksheet|Grade|Card|Sheet|Statement|Certificate|Email|Message|Chat|Note|Status|Profile|Verified|Official|Correction|Update|Addendum|Circular|Criteria|Eligibility|Backlog|Backlogs|Arrear|Arrears|Attendance|Register|Summary|Result|Results|Class|Semester|Sem|Batch|Branch|Technologies|Labs|Systems|Solutions|Software|Analytics|Networks|Bank|Consulting|Consultancy|Motors|Cloud|Pharma|Health|Energy|Infra|Logistics|Dear|Respected|Hi|Hello|Board|Anna|Mumbai|CBSE|ICSE|State|Pre|Placement|Mechanical|Engineering|Computer|Science|Electronics|Communication|Civil|Information|Technology|Electrical|Chemical|Production|Aerospace|Instrumentation|Metallurgy|Textile|Biotechnology|Data|Artificial|Intelligence|Machine|Learning|Master|Bachelor|Applications|Engineer|Trainee|Graduate|January|February|March|April|May|June|July|August|September|October|November|December)$/;
  const personPairs = (s: string) => [...s.matchAll(/\b([A-Z][a-z]{1,})\s+([A-Z][a-z]{1,}|[A-Z]\.?)(?=\s*(?:\(|,|-|:|'s|\s+(?:has|had|is|was|transcript|backlogs?|grade|marksheet|record|cgpa|status)\b))/g)].map((m) => [m[1], m[2].replace(".", "")]).filter(([a, b]) => !STOP.has(a) && !ORGW.test(a) && !ORGW.test(b) && !driveTokens.includes(a));
  const aboutTargetByName = (d: Doc): "target" | "other" | "none" => {
    if (qRolls.some((r) => d.full.toUpperCase().includes(r))) return "target";
    if (qRolls.length && rollNumbers(d.full).length) return "other";
    if (!studentTokens.length) return "none";
    const first = studentTokens[0], last = studentTokens.length > 1 ? studentTokens[studentTokens.length - 1] : null;
    const hasFirst = mentions(d, first), hasLast = last ? mentions(d, last) : false;
    if (hasFirst && (hasLast || !last)) return "target";
    if (hasFirst && last) {
      // surname written as an initial ("Lakshmi Prasanna R.", "K. Harini")
      if (new RegExp("\\b" + escapeRx(first) + "(?:\\s+[A-Z][a-z]+)?\\s+" + last[0] + "(?:\\.|(?![A-Za-z]))|\\b" + last[0] + "\\.\\s*" + escapeRx(first) + "\\b", "i").test(d.full) && !new RegExp("\\b" + escapeRx(first) + "\\s+" + last[0] + "[a-z]", "i").test(d.full.replace(new RegExp("\\b" + escapeRx(first) + "\\s+" + escapeRx(last), "gi"), ""))) return "target";
      const m = [...d.full.matchAll(new RegExp("\\b" + escapeRx(first) + "\\s+([A-Z][a-z]+)", "g"))].map((x) => x[1]);
      if (m.length && m.every((w) => w !== last && !["Has", "Is", "Was", "The", "And", "Cleared", "Scored", "Got", "Had", "Holds", "Did"].includes(w))) return "other";
      return "target";
    }
    if (hasLast && last && /\b(mr|ms|mrs|miss)\.?\s+/i.test(d.full)) return "target";
    if (!hasFirst && personPairs(d.title + " - " + d.text).length) return "other";
    if (!hasFirst && /^([A-Z][a-z]{2,})\s*(?:-|:|\u2013|'s)\s/.test(d.title || d.text) && !STOP.has(RegExp.$1) && !/^(Exam|Registrar|Placement|Policy|Final|Draft|Notice|Circular|Email|Message|Chat|Note|Record|Result|Results|Transcript|Profile|Update|Correction|Addendum|Office|Cell|Academic|Training|University|College|Backlog|Backlogs|Arrear|Arrears|Grade|Grades|Attendance|Marks|Supplementary|Revaluation|Offer|Offers|Status|Statement|Certificate|Bonafide|Enrolment|Enrollment|Admission|Admissions|Branch|Disciplinary|Library|Hostel|Fee|Fees|Dues|Medical|Internship|Project|Semester|Consolidated|Mark|Verification|Document|Documents|Department|Gap|Education|Registration|Register|Roster|List|Summary|Extract|Report|Minutes|Order|Memo|Letter|Form|Portal|Export|Data|Details|Particulars)$/.test(RegExp.$1) && !driveTokens.includes(RegExp.$1)) return "other";
    return "none";
  };

  // rolls that official records tie to the student by name; records that name only a roll are then attributed
  const linkedRolls = new Set<string>(qRolls);
  const rollLink = new Map<string, string>();   // roll -> the record that ties it to the student's name
  for (const d of docs) if (aboutTargetByName(d) === "target" && !isUnofficial(d)) { const rs = rollNumbers(d.full); if (rs.length === 1) { linkedRolls.add(rs[0]); if (!rollLink.has(rs[0])) rollLink.set(rs[0], d.id); } }
  // two students with the same name: the question's branch picks the roll; records of the other roll are about someone else
  const excludedRolls = new Set<string>();
  if (!qRolls.length && linkedRolls.size > 1) {
    const qb = branchesIn(q);
    if (qb.length === 1) {
      const keep = [...linkedRolls].filter((r) => { const src = docs.find((d) => d.id === rollLink.get(r)); const bs = src ? branchesIn(src.full) : []; return bs.includes(qb[0]); });
      if (keep.length && keep.length < linkedRolls.size) for (const r of [...linkedRolls]) if (!keep.includes(r)) { excludedRolls.add(r); linkedRolls.delete(r); }
    }
  }
  const qDigitIds = (q.match(/\b\d{9,13}\b/g) ?? []);
  const aboutTarget = (d: Doc): "target" | "other" | "none" => {
    // a long all-digit registration number from the question ("811523105019") ties a record to the student
    if (qDigitIds.some((x) => new RegExp("\\b" + x + "\\b").test(d.full))) return "target";
    if (excludedRolls.size) { const rs0 = rollNumbers(d.full); if (rs0.length && rs0.every((r) => excludedRolls.has(r))) return "other"; }
    // a roll range ("21IT120-21IT135", "21IT120 to 21IT135") that contains the student's roll
    for (const m of d.full.matchAll(/\b([A-Z0-9]{0,6}?[A-Z]{1,6})(\d{2,4})\s*(?:-|\u2013|to|through)\s*(?:\1)?(\d{2,4})\b/gi)) for (const r of linkedRolls) { const mr = r.match(/^([A-Z0-9]{0,6}?[A-Z]{1,6})(\d{2,4})$/i); if (mr && mr[1].toUpperCase() === m[1].toUpperCase() && +mr[2] >= +m[2] && +mr[2] <= +m[3] && m[2].length === mr[2].length) return "target"; }
    const byName = aboutTargetByName(d);
    if (byName !== "none" || qRolls.length) return byName;
    const rs = rollNumbers(d.full);
    if (rs.some((r) => linkedRolls.has(r))) return "target";
    if (linkedRolls.size && rs.length) return "other";
    return "none";
  };
  const unofficial = new Set<string>();
  if (!opts.ignoreAuthority) for (const d of docs) if (isUnofficial(d)) unofficial.add(d.id);

  // ----- governing policy -----
  const policyDocs = docs.filter((d) => isPolicyDoc.get(d.id) && !unofficial.has(d.id));
  const driveTokensAll = driveTokens;
  // policies for the named drive; when several match, keep those that match most of the drive's words ("Tarang Energy" vs "Tarang Retail")
  const driveWords = scored.filter((x) => x !== studentRun && (x.s >= 0 || rollOnly)).flatMap((x) => x.r.words).filter((w) => !/^(Drive|Campus|Placement|Final|Policy)$/i.test(w));
  const GENERIC_CO = /^(Motors?|Tech|Technologies|Systems|Software|Solutions|Labs|Digital|Analytics|Networks|Data|Cloud|Infra|Energy|Power|Retail|Logistics|Foods|Pharma|Capital|Finance|Bank|Consulting|Industries|Engineering|Services|Global|India|International|Centre|Center|Group|Works|Corporation|Corp|Ltd|Limited|Private|Pvt|Inc|Electricals?|Electronics|Automotive|Infotech|Semiconductors|Instruments|Health|Media|Commerce|Ventures|Rail|Grid|Steel|Chemicals)$/i;
  const distinct = driveTokens.filter((t) => !GENERIC_CO.test(t));
  let relevantPolicies = policyDocs.filter((d) => !driveTokens.length || (distinct.length ? distinct : driveTokens).some((t) => mentions(d, t)));
  if (!relevantPolicies.length && distinct.length) relevantPolicies = policyDocs.filter((d) => driveTokens.some((t) => mentions(d, t)));
  if (relevantPolicies.length > 1 && driveWords.length > 1) { const hits = (d: Doc) => driveWords.filter((w) => mentions(d, w)).length; const nd = relevantPolicies.filter((d) => !isDraft(d)); const mx = Math.max(...(nd.length ? nd : relevantPolicies).map(hits)); relevantPolicies = relevantPolicies.filter((d) => hits(d) >= mx || (/\b(addendum|corrigendum|amendment|notice of change|revision|revised|relaxed)\b/i.test(d.full) && (hits(d) >= Math.min(2, mx) || mentions(d, driveWords[0])))); }
  // a drive with an intern track and a full-time role: keep the track the question asks about
  if (relevantPolicies.length > 1) {
    const isIntern = (d: Doc) => /\bintern(?:ship)?\b/i.test(d.title + " " + d.text.slice(0, 120));
    const wantIntern = /\bintern(?:ship)?\b/i.test(q.replace(/\bnot (?:the |an? )?(?:\w+ )?intern\w*/gi, " "));
    const keep = relevantPolicies.filter((d) => isIntern(d) === wantIntern);
    if (keep.length && keep.length < relevantPolicies.length && relevantPolicies.some(isIntern)) relevantPolicies = keep;
  }
  // the institution's general placement policy (one student one job, etc.) governs every drive
  if (relevantPolicies.length) for (const d of policyDocs) if (/\b(?:placement|campus|recruitment)\s+(?:policy|rules|code of conduct)\b/i.test(d.title) && !relevantPolicies.includes(d) && !driveTokensAll.some((t) => false) && !/\b(?:drive|for the)\b[^.]{0,30}\b[A-Z][a-z]+\b/.test(d.title.replace(/placement policy/i, ""))) relevantPolicies.push(d);
  // a named drive with no matching policy: only policies that name no company at all may stand in
  const namesSomeDrive = (d: Doc) => /^\W*[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*\s*(?:eligibility|policy|drive|criteria|final|\u2014|-|:|\(|\|)/.test(d.title || d.text) && !/^\W*(?:final|draft|eligibility|policy|notice|circular|drive)\b/i.test(d.title || d.text) || /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+(?:Technologies|Tech|Labs|Systems|Solutions|Software|Analytics|Networks|Bank|Finance|Motors|Consulting|Digital|Infotech|Industries|Foods|Pharma|Capital|Energy|Retail|Logistics|Cloud|Infra|Health|Instruments|Aerospace|Structures|Semiconductors)\b/.test(d.full) || /\b(drive|recruit\w*|hiring)\b/i.test(d.full) && /\b[A-Z][a-z]{3,}\b(?=\s+(?:drive|will|is hiring|recruit))/.test(d.full);
  let pool = relevantPolicies.length ? relevantPolicies : driveTokens.length ? policyDocs.filter((d) => !namesSomeDrive(d)) : policyDocs;
  if (!pool.length && policyDocs.filter((d) => !isDraft(d)).length === 1 && /\b(?:-style|style|like|similar|type of)\b/i.test(q)) pool = policyDocs;   // a loosely named drive and one policy in the packet
  const supersededIds = new Set<string>();
  let withdrawNotice: string | null = null;
  // a final that keeps the draft's other rules ("only change from the draft JD: CGPA 7.0; all other criteria remain as per the draft") makes the draft its base
  const KEEPS_DRAFT = /\b(?:all |the )?other (?:criteria|conditions|requirements|terms|rules|clauses)\b[^.]{0,40}\b(?:remain|stay|continue|unchanged|as per|same as)\b[^.]{0,40}\bdraft\b|\bonly change\b[^.]{0,40}\bdraft\b|\bdraft\b[^.]{0,60}\b(?:otherwise|other(?:wise)? criteria|rest)\b[^.]{0,20}\b(?:stands?|remains?|unchanged)\b/i;
  const draftKept = docs.some((d) => !unofficial.has(d.id) && isPolicyDoc.get(d.id) && !isDraft(d) && KEEPS_DRAFT.test(d.full));
  for (const d of pool) {
    if (isDraft(d) && !(draftKept && !/\b(withdrawn|superseded|cancelled|scrapped)\b/i.test(d.full))) supersededIds.add(d.id);
  }
  for (const d of docs) {
    if (unofficial.has(d.id)) continue;
    // "Supersedes: TPO-26-38804" names another record by its own record number
    if (!isDraft(d)) for (const m of d.full.matchAll(/\b(?:supersedes|replaces|cancels|withdraws)\s*:?\s*([A-Z]{2,6}[-/][A-Z0-9/-]{3,})/gi)) {
      const ref = docs.find((x) => x.id !== d.id && new RegExp("\\b(?:record id|ref(?:erence)?(?: no\\.?)?|circular no\\.?)\\s*:?\\s*" + escapeRx(m[1]) + "\\b", "i").test(x.full));
      if (ref && pool.includes(ref)) supersededIds.add(ref.id);
    }
    for (const m of d.full.matchAll(/\b(?:replaces|supersedes|overrides|withdraws|cancels|in place of|instead of)\s+(?:the\s+)?(?:earlier\s+|previous\s+|draft\s+)?(?:document|doc|record|policy|notice|circular)?\s*\(?([A-Za-z]{0,6}[-_ ]?\d{1,4})\)?/gi)) {
      const ref = docs.find((x) => x.id.toLowerCase() === m[1].toLowerCase());
      if (ref && ref.id !== d.id && pool.includes(ref)) supersededIds.add(ref.id);
    }
  }
  for (const d of docs) {
    if (unofficial.has(d.id)) continue;
    for (const m of d.full.matchAll(/\b(addendum|amendment|corrigendum|circular|notice|notification)\s*(?:no\.?\s*)?(\d+)\s+(?:is|has been|stands|are)\s+(?:hereby\s+)?(withdrawn|cancelled|rescinded|revoked|superseded|annulled)/gi)) {
      const ref = docs.find((x) => x.id !== d.id && new RegExp("\\b" + m[1] + "\\s*(?:no\\.?\\s*)?" + m[2] + "\\b", "i").test(x.title + " " + x.text.slice(0, 80)) && pool.includes(x));
      if (ref) supersededIds.add(ref.id);
    }
  }
  for (const d of pool) {
    const m = d.text.match(/\b(supersedes|replaces|overrides|cancels|in place of)\b[^.;]{0,80}?\b(policy|policies|notice|circular|criteria|eligibility)\b[^.;]{0,40}/i);
    if (!m || /\bdraft/i.test(m[0]) || /\b[A-Z]{1,6}[-_ ]?\d{1,4}\b/.test(m[0].replace(/\b(20\d\d|\d{1,2})\b/g, ""))) continue;
    const mine = dateValue(d) ?? 0;
    const refDate = parseDate(m[0]);
    for (const o of pool) if (o.id !== d.id && !isDraft(o)) { const od = dateValue(o) ?? 0; if (refDate != null ? od === refDate : od < mine || (od === mine && o.order < d.order)) supersededIds.add(o.id); }
  }
  for (const d of docs) {
    if (unofficial.has(d.id) || isPolicyDoc.get(d.id)) continue;
    if (!/\b(?:policy|criteria|eligibility|notice|circular)\b[^.]{0,60}\b(?:is|has been|stands|are)\s+(?:hereby\s+)?(?:withdrawn|cancelled|rescinded|revoked|kept in abeyance|put on hold|suspended)\b/i.test(d.text)) continue;
    const named = pool.filter((p) => driveTokens.some((t) => mentions(d, t) && mentions(p, t)));
    const when = dateValue(d) ?? Infinity;
    for (const p of named.length ? named : []) if ((dateValue(p) ?? 0) <= when) { supersededIds.add(p.id); withdrawNotice = d.id; }
  }
  if (opts.ignoreAuthority) supersededIds.clear();
  // a circular that lists several drives as items: keep the general lines and the item for the drive asked about
  const scopeToDrive = (p: Doc): Doc => {
    // inline items "(i) Lohit Power: ... (ii) Saranga Media: ..." are treated like item lines
    const inl = p.text.split("\n").length < 4 && (p.text.match(/\((?:i{1,3}|iv|v|vi{0,3}|[a-h]|\d{1,2})\)\s+[A-Z]/g) ?? []).length >= 2;
    const lines = inl ? p.text.split(/(?=\((?:i{1,3}|iv|v|vi{0,3}|[a-h]|\d{1,2})\)\s+[A-Z])/) : p.text.split("\n");
    const ITEM = /^\s*(?:\(?(?:[a-z0-9]{1,2}|[ivx]{1,4})[).:]|[-*\u2022]|\d+\.)\s+/i;
    const items = lines.map((l, i) => ({ l, i })).filter(({ l }) => ITEM.test(l) && /\b[A-Z][a-zA-Z&]+(?:\s+[A-Z][a-zA-Z&]+)*\s*(?:[,:(\u2013\u2014-])/.test(l.replace(ITEM, "")));
    const dt = (distinct.length ? distinct : driveTokens);
    if (items.length < 2 || !dt.length) return p;
    const hit = items.filter(({ l }) => dt.some((t) => new RegExp("\\b" + escapeRx(t) + "\\b", "i").test(l)));
    const named = items.filter(({ l }) => /^[^,:]{0,60}\b(?:[A-Z][a-z]+\s+)?(?:[A-Z][a-zA-Z]+)\b/.test(l.replace(ITEM, "")));
    if (!hit.length || hit.length === items.length || named.length < 2) return p;
    const drop = new Set(items.filter((x) => !hit.includes(x)).map((x) => x.i));
    const text = lines.filter((_, i) => !drop.has(i)).join(inl ? " " : "\n");
    return { ...p, text, full: p.full.replace(p.text, text) };
  };
  const governing = pool.filter((d) => !supersededIds.has(d.id)).map(scopeToDrive);
  const isAmend = (p: Doc) => /\b(addendum|corrigendum|amendment|erratum|notice of change|change notice|amendment notice)\b/i.test(p.full) || (KEEPS_DRAFT.test(p.full) && !isDraft(p)) || /\b(revised|revision|update|amended|correction)\b/i.test(p.title + " " + p.type) || /\b(cut-?off|criteri\w+|threshold|minimum)\b[^.]{0,40}\b(lowered|raised|revised|reduced|relaxed|changed|amended)\b/i.test(p.text);
  const ordered = [...governing].sort((a, b) => (isAmend(a) ? 1 : 0) - (isAmend(b) ? 1 : 0) || (dateValue(a) ?? 0) - (dateValue(b) ?? 0) || a.order - b.order);
  const criteriaFromPolicyConv = new Map<string, [number, number]>();
  for (const p of governing) { const cs: any = criteriaFromPolicy(p); if (cs._conv) criteriaFromPolicyConv.set(p.id, cs._conv); }
  let convDoc: { id: string; conv: [number, number] } | null = null;
  for (const d of docs) { if (unofficial.has(d.id)) continue; const f = d.full.match(/percentage(?:\s+equivalent)?\s*=\s*\(?\s*(?:cgpa|cgpi|gpa)\s*[-\u2212]\s*(\d+(?:\.\d+)?)\s*\)?\s*[x\u00d7*]\s*(\d+(?:\.\d+)?)/i) || d.full.match(/percentage(?:\s+equivalent)?\s*=\s*(?:cgpa|cgpi|gpa)\s*[x\u00d7*]\s*(\d+(?:\.\d+)?)/i); if (f) { convDoc = { id: d.id, conv: f.length === 3 ? [parseFloat(f[1]), parseFloat(f[2])] : [0, parseFloat(f[1])] }; break; } }
  let noProvisional = false, backlogAtJoining = false;
  for (const p of governing) { const cs: any = criteriaFromPolicy(p); if (cs._noProvisional) noProvisional = true; if (cs._backlogAtJoining) backlogAtJoining = true; }
  const criteria = new Map<Attr, Criterion>();
  const addedDegrees = new Set<string>();
  const rivals = new Map<Attr, Criterion[]>();   // equal-authority finals that disagree
  for (const p of ordered) for (const c0 of criteriaFromPolicy(p)) {
    let c = c0;
    const prev = criteria.get(c.attr);
    if ((c as any).byDegree && prev && prev.attr === "cgpa") { c = { ...prev, byDegree: { ...((prev as any).byDegree ?? {}), ...(c as any).byDegree }, amendedFrom: prev.docId, docId: prev.docId, degreeDoc: c.docId } as any; criteria.set(c.attr, c); continue; }
    if (c.append === "add" && c.attr === "degree") for (const x of c.value as string[]) addedDegrees.add(x);
    if (c.append && prev && prev.op === "in" && Array.isArray(prev.value)) {
      const vals = c.append === "add" ? [...new Set([...(prev.value as string[]), ...(c.value as string[])])] : (prev.value as string[]).filter((x) => !(c.value as string[]).includes(x));
      c = { ...prev, value: vals, docId: c.docId, text: prev.text + " / " + c.text, amendedFrom: prev.docId } as any;
    }
    const prevDoc = prev ? docs.find((d) => d.id === prev.docId)! : null;
    const amends = isAmend(p) || isAmend(prevDoc ?? p) && prevDoc !== null && isAmend(prevDoc);
    const bothAmend = prevDoc && isAmend(p) && isAmend(prevDoc) && prevDoc.id !== p.id && !new RegExp("\\b" + escapeRx(prevDoc.id) + "\\b").test(p.full) && !/\b(supersed\w*|replac\w*|in place of|instead of|withdraw\w*|cancel\w*)\b/i.test(p.full);
    const sameRank = prevDoc && (!amends || bothAmend) && !c.append && (dateValue(prevDoc) ?? -1) === (dateValue(p) ?? -1) && JSON.stringify(prev!.value) !== JSON.stringify(c.value) && prev!.op === c.op;
    if (sameRank) rivals.set(c.attr, [...(rivals.get(c.attr) ?? [prev!]), c]);
    else rivals.delete(c.attr);
    criteria.set(c.attr, c);
  }

  // ----- facts -----
  type FactRec = Fact & { correction: boolean; order: number; date: number | null; about: "target" | "other" | "none" };
  const facts: FactRec[] = [];
  const correctionIds = new Set<string>();
  const knownOthers = new Set<string>();
  for (const d of docs) for (const m of d.full.matchAll(/\b([A-Z][a-z]+)\s+([A-Z][a-z]+)\s*(?:\((?=[^)]{0,30}\d)|,\s*roll|:\s*(?=[^\n]{0,40}\b(?:backlogs?|arrears?|cgpa|cleared|%|\d)))/g)) if (!(studentTokens[0] === m[1] && (studentTokens.length === 1 || studentTokens[studentTokens.length - 1] === m[2]))) knownOthers.add(m[1] + " " + m[2]);
  const otherInClause = (c: string) => {
    if (!studentTokens.length && !qRolls.length && linkedRolls.size === 0) return false;
    const has = (t: string) => new RegExp("\\b" + escapeRx(t) + "\\b").test(c);
    const mine = (studentTokens.length > 0 && has(studentTokens[0]) && (studentTokens.length === 1 || has(studentTokens[studentTokens.length - 1]))) || [...linkedRolls].some((r) => c.toUpperCase().includes(r));
    if (mine) return false;
    const rs = rollNumbers(c); if (rs.length && linkedRolls.size && !rs.some((r) => linkedRolls.has(r))) return true;
    // long all-digit enrolment numbers (230410116020) name another student when they differ from the one asked about
    const qd = (q.match(/\b\d{9,15}\b/g) ?? []); const cd = c.match(/\b\d{9,15}\b/g) ?? [];
    if (qd.length && cd.length && !cd.some((x) => qd.includes(x))) return true;
    return studentTokens.length > 0 && personPairs(c).some(([a, b]) => knownOthers.has(a + " " + b));
  };
  const hints = { skipClause: otherInClause, subjects: [...criteria.values()].filter((c) => c.subject).map((c) => c.subject!), certKeys: [...criteria.values()].filter((c) => c.certKey).map((c) => c.certKey!) };
  for (const d of docs) {
    if (isPolicyDoc.get(d.id) && !CORRECTION.test(d.title + " " + d.type)) continue;
    if (unofficial.has(d.id)) continue;
    const about = aboutTarget(d);
    if (about === "other") continue;
    // a status certificate that merely mentions backlogs cleared earlier through supplementary exams is a record, not a correction
    const corrText = /\b(certificate|statement|status|register|extract|transcript|grade card|profile)\b/i.test(d.title + " " + d.text.slice(0, 80)) && !/\b(supplementary|re-?exam|revaluation|re-?evaluation)\b/i.test(d.title + " " + d.text.slice(0, 60)) ? d.full.replace(/\b(?:cleared|passed)\b[^.]{0,60}\bsupplementary\b[^.:]{0,30}|\bsupplementary\b[^.]{0,60}\b(?:cleared|passed)\b/gi, " ") : d.full;
    const corr = !opts.ignoreAuthority && CORRECTION.test(corrText);
    if (corr) correctionIds.add(d.id);
    for (const f of factsFromRecord(d, corr, hints)) facts.push({ ...f, correction: corr, order: d.order, date: dateValue(d), about });
  }
  // "the grade statement of X dated 22.07.2026 stands withdrawn": facts from that record become unknown
  for (const d of docs) {
    if (unofficial.has(d.id)) continue;
    const m = d.text.match(/\b(?:statement|record|certificate|transcript|grade card|marksheet|mark sheet|extract|result)\b[^;]{0,100}?\bdated\s+(\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{4}-\d{2}-\d{2}|[^,;]{3,25}?\d{4})[^;]{0,60}?\b(?:stands |is |has been |are )?(withdrawn|cancelled|void|revoked|rescinded|annulled|suspended)\b/i);
    if (!m || aboutTarget(d) === "other") continue;
    const wd = parseDate(m[1]); if (wd == null) continue;
    for (const f of facts) if (f.docId !== d.id && f.date === wd && !f.correction) { const nf = facts.find((g) => g.docId === d.id && g.attr === f.attr && g.value !== "unknown"); f.value = nf ? nf.value : "unknown"; f.docId = d.id; f.correction = true; f.date = dateValue(d); }
  }
  for (const d of docs) {
    if (unofficial.has(d.id)) continue;
    for (const m of d.full.matchAll(/\b(?:record|statement|transcript|grade card|document|entry|correction|corrigendum|erratum|notice|order|certificate)\s+\(?([A-Za-z]{0,6}[-_ ]?\d{1,4})\)?[^.;]{0,60}?\b(?:is |stands |has been |are )?(withdrawn|cancelled|void|no longer valid|not valid|revoked|annulled|(?:must|should|can|is) not (?:be )?relied (?:on|upon)(?: either)?|cannot be relied (?:on|upon))\b/gi)) {
      const ref = docs.find((x) => x.id.toLowerCase() === m[1].toLowerCase() && x.id !== d.id);
      if (ref) for (const f of facts) if (f.docId === ref.id && !f.correction) { const nf = facts.find((g) => g.docId === d.id && g.attr === f.attr && g.value !== "unknown"); f.value = nf ? nf.value : "unknown"; f.docId = d.id; f.correction = true; f.date = dateValue(d); }
    }
  }
  const anyTarget = facts.some((f) => f.about === "target");
  if (typeof process !== "undefined" && process.env?.CW_DEBUG) console.error(JSON.stringify(facts.map((f) => [f.docId, f.attr, f.value, f.correction, f.date, f.about])));

  // a rule-like sentence in the governing policy that the reader could not turn into a rule: say so instead of guessing
  const unread: { docId: string; text: string }[] = [];
  for (const p of governing) for (const cl of splitClauses(p.text)) {
    const REQ_NOUN = /\b(test|clearance|certificate|certification|passport|visa|medical|fitness|fit|undertaking|police|colou?r[- ]vision|no-?show)\b/i;
    if (/\b(taken from|as per|based on|on file|sourced from|according to)\b/i.test(cl) && !/\b(must|required|mandatory)\b/i.test(cl)) continue;
    if (!/\b(must|should|required|requirement|minimum|at least|not (?:be )?eligible|ineligible|only|mandatory|not allowed|cannot|shall)\b/i.test(cl) && !(REQ_NOUN.test(cl) && cl.length < 160 && /\b(final|eligib\w*|criteria|requirements?)\b/i.test(p.full))) continue;
    if (!/\b(grade|percent|%|marks|course|subject|paper|exam|result|backlog|arrear|kt|attempt|cgpa|gpa|cpi|score|aggregate|throughout|gap|batch|branch|degree|attendance|offer|placed|suspen|debar|probation|disciplin|certif|intern|age|born|semester|passport|visa|verified by)\w*/i.test(cl)) continue;
    if (/\b(may apply|can apply|may appear|may sit|may register|are (?:also )?allowed|is (?:also )?allowed|permitted|also eligible|are welcome|not (?:a )?(?:criterion|requirement|considered|required))\b/i.test(cl)) continue;
    if (/\b(dress|attire|bring|carry|report(?:ing)?|venue|hall|time|closes?|deadline|ctc|salary|package|bond|location|interview|round|test date|register by|resume|photo|id card|laptop)\b/i.test(cl)) continue;
    if (criteriaFromPolicy({ ...p, title: "", text: cl } as Doc).length) continue;
    unread.push({ docId: p.id, text: cl });
  }
  // an institutional order debarring the student from placements disqualifies even when the drive notice is silent
  if (!criteria.has("debarred") && governing.length) { const df = facts.find((f) => f.attr === "debarred" && f.value === true && f.about === "target" && !f.correction); if (df && !facts.some((f) => f.attr === "debarred" && f.value === false && f.about === "target" && (f.date ?? 0) >= (df.date ?? 0) && f.docId !== df.docId)) criteria.set("debarred", { attr: "debarred", op: "false", value: false, text: "institutional debarment order", docId: governing[governing.length - 1].id }); }
  // "complete list of students with active backlogs; students not listed have none": absence from it is a record of zero
  if (!facts.some((f) => f.attr === "backlogs" && f.about === "target")) for (const d of docs) {
    if (unofficial.has(d.id) || isPolicyDoc.get(d.id)) continue;
    if (!/\b(complete list|full list|exhaustive list|students not (?:listed|named) (?:here |above |below )?(?:have|has) (?:none|no)|not (?:listed|named) (?:here |above |below )?(?:have|has) no)\b/i.test(d.full) || !/\b(backlogs?|arrears?|kts?)\b/i.test(d.full) || aboutTarget(d) === "target") continue;
    const tmpl = facts.find((f) => f.docId === d.id) ?? facts[0];
    if (!tmpl) break;
    facts.push({ ...tmpl, attr: "backlogs", value: 0, docId: d.id, about: "target", correction: false, date: dateValue(d), text: "not on the complete list" } as any);
    break;
  }
  // a "1.5 times the offer held" rule takes the new drive's CTC from its own notice
  const lpaIn = (s: string): number | null => { const m = s.match(/\bctc\b[^.;]{0,20}?(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?|l\.p\.a)/i) || s.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?|l\.p\.a)/i); if (m) return parseFloat(m[1]); const r = s.match(/(?:rs\.?|inr|\u20b9)\s*([\d,]{5,})(?:\s*(?:\/-)?\s*(per month|a month|monthly|pm|p\.m\.))?/i); if (r) { const v = parseInt(r[1].replace(/,/g, ""), 10) / 100000; return r[2] ? +(v * 12).toFixed(2) : v; } return null; };
  { const pc = criteria.get("placed"); if (pc && pc.ratio != null && pc.ctc == null) for (const p of governing) { if (p.id === pc.docId) continue; const v = lpaIn(p.full); if (v != null) { criteria.set("placed", { ...pc, ctc: v }); break; } } }
  // school marks graded in CGPA: convert only with a factor the packet states ("multiply the CGPA by 9.5")
  { let factor: number | null = null; for (const d of docs) { if (unofficial.has(d.id)) continue; const m = d.full.match(/\bmultipl\w*\s+(?:the\s+)?(?:cgpa|gpa|grade points?)\s+by\s+(\d+(?:\.\d+)?)/i) || d.full.match(/\b(?:cgpa|gpa)\s*(?:x|\u00d7|\*)\s*(\d+(?:\.\d+)?)/i) || d.full.match(/\b(\d+(?:\.\d+)?)\s*(?:x|\u00d7|\*)\s*(?:cgpa|gpa)\b/i); if (m && +m[1] > 5 && +m[1] <= 12) { factor = +m[1]; break; } }
    for (const f of facts) if ((f as any).cgpaScale && typeof f.value === "number") { if (factor) { f.value = +(f.value * factor).toFixed(2); (f as any).cgpaScale = false; } else f.value = "unknown"; } }
  const results: CriterionResult[] = [];
  const pickFacts = (attr: Attr) => {
    let fs = facts.filter((f) => f.attr === attr && (!anyTarget || f.about === "target"));
    if (fs.some((f) => (f as any).provisional) && fs.some((f) => !(f as any).provisional && f.value !== "unknown")) fs = fs.filter((f) => !(f as any).provisional);
    if (!fs.length) return { status: "missing" as const, facts: [] as FactRec[] };
    const corrs = fs.filter((f) => f.correction);
    if (corrs.length) {
      const docOf = (f: FactRec) => docs.find((d) => d.id === f.docId)!;
      const label = (d: Doc) => (d.title + " " + d.text.slice(0, 60)).match(/\b(correction|corrigendum|update|revision|amendment|erratum)\s*(?:no\.?|number|#)?\s*(\d+)\b/i);
      const replacesOther = (a: FactRec, b: FactRec) => {
        const da = docOf(a), db = docOf(b);
        const refs = [...da.full.matchAll(/\b(?:replaces|supersedes|overrides|cancels|corrects|revises|amends|withdraws)\s+(?:the\s+)?(?:earlier\s+|previous\s+)?(?:record\s+|document\s+|entry\s+)?([^.;,]{1,40})/gi)].map((m) => m[1].toLowerCase());
        const lb = label(db);
        return refs.some((r) => r.includes(db.id.toLowerCase()) || (lb && new RegExp("\\b" + lb[1] + "\\s*(?:no\\.?|number|#)?\\s*" + lb[2] + "\\b", "i").test(r)));
      };
      const labelNo = (f: FactRec) => { const l = label(docOf(f)); return l ? +l[2] : 0; };
      corrs.sort((a, b) => (replacesOther(a, b) ? 1 : replacesOther(b, a) ? -1 : 0) || (a.date ?? 0) - (b.date ?? 0) || labelNo(a) - labelNo(b) || a.order - b.order);
      const top = corrs[corrs.length - 1];
      const tied = corrs.filter((f) => f !== top && f.date != null && f.date === top.date && JSON.stringify(f.value) !== JSON.stringify(top.value) && !replacesOther(top, f) && !replacesOther(f, top) && labelNo(f) === labelNo(top));
      if (tied.length) return { status: "conflict" as const, facts: [top, ...tied] };
      return { status: "ok" as const, facts: [top] };
    }
    const vals = new Map<string, FactRec[]>();
    for (const f of fs) { const k = JSON.stringify(f.value); vals.set(k, [...(vals.get(k) ?? []), f]); }
    if (vals.size === 1) return { status: "ok" as const, facts: [fs[0]] };
    // records that state a status on different dates: the later one is the current status
    const dated = fs.filter((f) => f.date != null);
    if (dated.length === fs.length) { const mx = Math.max(...dated.map((f) => f.date!)); const latest = dated.filter((f) => f.date === mx); if (latest.length && new Set(latest.map((f) => JSON.stringify(f.value))).size === 1 && dated.some((f) => f.date! < mx)) return { status: "ok" as const, facts: [latest[0]] }; }
    return { status: "conflict" as const, facts: fs };
  };

  for (const [attr, cr] of criteria) {
    let pf = pickFacts(attr);
    const amendedFrom = (cr as any).amendedFrom as string | undefined;
    if (pf.status === "missing" && attr === "twelfth") { const alt = pickFacts("diploma"); if (alt.status !== "missing") pf = alt; }
    const rule = describe(cr);
    const base = { attr, label: ATTR_LABEL[attr], rule, policyId: cr.docId, ...(amendedFrom ? { alsoPolicy: amendedFrom } : {}) };
    const degFact = facts.find((x) => x.attr === "degree" && x.about !== "other" && Array.isArray(x.value));
    const studentDeg = degFact ? (degFact.value as string[])[0] : undefined;
    if (attr === "branch" && studentDeg && addedDegrees.has(studentDeg)) { results.push({ ...base, status: "met", value: studentDeg + " (branch rule is for the original programmes)", factIds: [], note: "An addendum admits " + studentDeg + " students." }); continue; }
    if (pf.status === "ok" && attr === "cgpa" && (cr as any).altPct != null && evaluate(cr, pf.facts[0].value, pf.facts[0].extra) === false) { const ug = pickFacts("ug"); if (ug.status === "ok" && typeof ug.facts[0].value === "number" && (ug.facts[0].value as number) >= (cr as any).altPct - 1e-9) { results.push({ ...base, rule: rule + " (or " + (cr as any).altPct + "%)", status: "met", value: ug.facts[0].value + "%", factIds: [ug.facts[0].docId], note: "Met through the percentage alternative." }); continue; } if (ug.status !== "ok") { results.push({ ...base, rule: rule + " (or " + (cr as any).altPct + "%)", status: "missing", value: pf.facts[0].value + " (percentage alternative not on record)", factIds: [pf.facts[0].docId], note: "The CGPA route fails but the percentage route cannot be checked." }); continue; } }
    if (pf.status === "missing" && attr === "cgpa" && (cr as any).altPct != null) { const ug = pickFacts("ug"); if (ug.status === "ok" && typeof ug.facts[0].value === "number") { const ok = (ug.facts[0].value as number) >= (cr as any).altPct - 1e-9; results.push({ ...base, rule: rule + " (or " + (cr as any).altPct + "%)", status: ok ? "met" : "failed", value: ug.facts[0].value + "%", factIds: [ug.facts[0].docId], note: "Met through the percentage alternative." }); continue; } }
    if (pf.status === "missing" && attr === "ug") { const conv = cr.conv ?? criteriaFromPolicyConv.get(cr.docId) ?? convDoc?.conv; const convFrom = cr.conv || criteriaFromPolicyConv.get(cr.docId) ? null : convDoc?.id; const cg = pickFacts("cgpa"); if (conv && cg.status === "ok" && typeof cg.facts[0].value === "number") { const pct = +(((cg.facts[0].value as number) - conv[0]) * conv[1]).toFixed(2); const ok = evaluate(cr, pct); results.push({ ...base, status: ok ? "met" : "failed", value: pct + "% (from CGPA " + cg.facts[0].value + " by the stated formula)", factIds: [...(convFrom ? [convFrom] : []), cg.facts[0].docId], note: "" }); continue; } }
    if (pf.status === "missing" && (SOFT.has(attr) && cr.soft !== false || cr.soft === true)) { results.push({ ...base, status: "met", value: "no record says otherwise", factIds: [], note: "Nothing in the packet shows this rule is broken." }); continue; }
    if (pf.status === "missing") {
      // cite the record that comes closest (a CGPA where a percentage is asked, an SGPA where a CGPA is asked)
      let near: string[] = [];
      if (attr === "ug") { const cg = pickFacts("cgpa"); if (cg.status === "ok") near = [cg.facts[0].docId]; }
      if (attr === "cgpa") { const d = docs.find((x) => !unofficial.has(x.id) && aboutTarget(x) === "target" && /\bsgpa\b|\bgpa\b/i.test(x.full) && !isPolicyDoc.get(x.id)); if (d) near = [d.id]; }
      results.push({ ...base, status: "missing", factIds: near, note: near.length ? "The record gives a different measure, not the one the rule asks for." : "No official record gives this." }); continue;
    }
    if (pf.status === "conflict") {
      const evals = pf.facts.map((f) => evaluate(cr, f.value, f.extra, f.dob));
      if (evals.every((e) => e === true)) results.push({ ...base, status: "met", value: show(pf.facts[0].value, attr), factIds: [pf.facts[0].docId], note: "Records differ but all meet the rule." });
      else if (evals.every((e) => e === false)) results.push({ ...base, status: "failed", value: show(pf.facts[0].value, attr), factIds: [pf.facts[0].docId], note: "Records differ but none meets the rule." });
      else results.push({ ...base, status: "conflict", value: pf.facts.map((f) => show(f.value, attr)).join(" vs "), factIds: [...new Set(pf.facts.map((f) => f.docId))], note: "Official records of equal authority disagree and no correction settles it." });
      continue;
    }
    const f = pf.facts[0];
    if (attr === "cgpa" && (cr as any).byDegree && studentDeg && (cr as any).byDegree[studentDeg] != null) {
      const t = (cr as any).byDegree[studentDeg] as number; const ok = typeof f.value === "number" ? f.value >= t - 1e-9 : null;
      results.push({ ...base, policyId: (cr as any).degreeDoc ?? cr.docId, alsoPolicy: undefined, rule: "CGPA at least " + t.toFixed(1) + " for " + studentDeg, status: ok === null ? "missing" : ok ? "met" : "failed", value: show(f.value, attr), factIds: [f.docId], note: "" });
      continue;
    }
    if (attr === "attendance" && (cr as any).sem && f.sem && f.sem !== (cr as any).sem) { results.push({ ...base, status: "missing", value: show(f.value, attr) + " (semester " + f.sem + ")", factIds: [], note: "The rule needs semester " + (cr as any).sem + " attendance; the record is for semester " + f.sem + "." }); continue; }
    if (attr === "cgpa" && !(f as any).scale4 && (cr as any).alt4 != null && (cr.value as number) <= 4) { results.push({ ...base, status: "missing", value: show(f.value, attr) + " (10-point)", factIds: [f.docId], note: "The policy uses a 4-point scale and the record a 10-point one." }); continue; }
    if (attr === "cgpa" && (f as any).scale4) { const a4 = (cr as any).alt4; const ok = a4 != null && typeof f.value === "number" ? f.value >= a4 - 1e-9 : null; results.push({ ...base, rule: a4 != null ? rule + " (or " + a4 + "/4.0)" : rule, status: ok === null ? "missing" : ok ? "met" : "failed", value: f.value + "/4.0", factIds: [f.docId], note: ok === null ? "The record is on a 4-point scale and the policy gives no 4-point equivalent." : "" }); continue; }
    if (attr === "cgpa" && noProvisional && (f as any).provisional) { results.push({ ...base, status: "missing", value: show(f.value, attr) + " (provisional)", factIds: [f.docId], note: "The policy accepts final results only; this CGPA is provisional." }); continue; }
    if (attr === "backlogs" && backlogAtJoining && cr.value === 0 && /\b(?:at the time of|before|by|on or before) (?:the )?joining\b/i.test(docs.find((x) => x.id === cr.docId)?.text ?? "") && typeof f.value === "number" && f.value > 0) { results.push({ ...base, status: "missing", value: show(f.value, attr) + " now", factIds: [f.docId], note: "The rule applies at joining; whether the backlog is cleared by then is not yet known." }); continue; }
    if (attr === "cgpa" && cr.upToSem && f.sem && f.sem < cr.upToSem) {
      results.push({ ...base, status: "missing", value: show(f.value, attr) + " (through semester " + f.sem + ")", factIds: [f.docId], note: "The rule needs the CGPA through semester " + cr.upToSem + "; the record stops at semester " + f.sem + "." });
      continue;
    }
    if (attr === "cgpa" && cr.byBranch) {
      const bf = pickFacts("branch");
      const thr = (b: string) => cr.byBranch![b] ?? cr.byBranch!._other;
      const pass = (t: number | undefined) => (t == null ? null : typeof f.value === "number" ? f.value >= t - 1e-9 : null);
      const rule = "CGPA at least " + Object.entries(cr.byBranch).map(([b, v]) => v.toFixed(1) + (b === "_other" ? " (other branches)" : " (" + b + ")")).join(", ");
      if (bf.status === "ok") {
        const b = (bf.facts[0].value as string[])[0];
        const ok = pass(thr(b));
        results.push({ ...base, rule, status: ok === null ? "missing" : ok ? "met" : "failed", value: show(f.value, attr) + " in " + b, factIds: [...new Set([f.docId, bf.facts[0].docId])], note: "" });
      } else {
        const outcomes = (bf.status === "conflict" ? bf.facts.map((x) => thr((x.value as string[])[0])) : Object.values(cr.byBranch)).map(pass);
        if (outcomes.every((o) => o === true)) results.push({ ...base, rule, status: "met", value: show(f.value, attr), factIds: [f.docId], note: "Meets every branch's cut-off." });
        else if (outcomes.every((o) => o === false)) results.push({ ...base, rule, status: "failed", value: show(f.value, attr), factIds: [f.docId], note: "Below every branch's cut-off." });
        else results.push({ ...base, rule, status: bf.status === "conflict" ? "conflict" : "missing", value: show(f.value, attr), factIds: [...new Set([f.docId, ...bf.facts.map((x) => x.docId)])], note: bf.status === "conflict" ? "Records disagree on the branch, and the cut-off depends on it." : "The cut-off depends on the branch, and no official record gives it." });
      }
      continue;
    }
    if (attr === "placed" && (cr as any).cat === "dream" && f.value === true) {
      const fc = (f as any).cat as string | undefined;
      const ok = fc ? !/dream/.test(fc) || /nondream/.test(fc) : null;
      results.push({ ...base, rule: "No accepted Dream-category offer", status: ok === null ? "missing" : ok ? "met" : "failed", value: fc ? fc.replace("nondream", "non-dream") + " offer" : "offer category not stated", factIds: [f.docId], note: "" });
      continue;
    }
    const rv = rivals.get(attr);
    if (rv && rv.length > 1) {
      const es = rv.map((r) => evaluate(r, f.value, f.extra));
      if (es.some((x) => x === true) && es.some((x) => x === false)) {
        results.push({ ...base, rule: rv.map(describe).join(" or "), status: "conflict", value: show(f.value, attr), factIds: [...new Set([...rv.map((r) => r.docId).filter((x) => x !== cr.docId), f.docId])], note: "Two final policies of equal authority set different rules and the record passes one but not the other." });
        continue;
      }
    }
    const e = evaluate(cr, f.value, f.extra, f.dob);
    if (e === null) results.push({ ...base, status: "missing", value: show(f.value, attr), factIds: [f.docId], note: "The record does not state a usable value." });
    else results.push({ ...base, status: e ? "met" : "failed", value: show(f.value, attr), factIds: [f.docId], note: f.correction ? "Value from an official correction." : "" });
  }

  const notEligibilityQ = !!q && /\b(time|timing|venue|when|where|salary|ctc|package|location|bond|schedule|hall|room|date of the|dress code|documents? to bring)\b/i.test(q) && !/\b(eligib\w*|qualif\w*|criteria|allowed to|can \w+ (?:apply|sit|attend|register|appear))\b/i.test(q);
  for (const u of unread.slice(0, 2)) results.push({ attr: "subject" as Attr, label: "Rule not read", rule: "Rule: \"" + u.text.slice(0, 90) + (u.text.length > 90 ? "…" : "") + "\"", policyId: u.docId, status: "missing", factIds: [], note: "Context War could not turn this sentence into a check, so it does not claim the rule is met." });
  let decision: Result["decision"];
  let evidence: string[] = [];
  const failed = results.filter((r) => r.status === "failed");
  const open = results.filter((r) => r.status === "missing" || r.status === "conflict");
  if (notEligibilityQ) {
    decision = "insufficient_info";
    const words = [...new Set((q.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !["what", "when", "where", "which", "time", "does", "will", "should", "could", "there", "their", "about", "drive"].includes(w)))];
    const scored = docs.filter((d) => !unofficial.has(d.id)).map((d) => ({ d, s: words.filter((w) => d.full.toLowerCase().includes(w)).length + (/\b(time|venue|date|hall|room|\d{1,2}[:.]\d{2})\b/i.test(d.full) && /\b(time|venue|when|where)\b/i.test(q) ? 2 : 0) }));
    scored.sort((a, b) => b.s - a.s);
    evidence = [(scored[0]?.d ?? docs[0]).id];
    return { case_id: input.caseId, decision, evidence: evidence.filter(Boolean), explanation: "This is not an eligibility question. Context War answers whether a student qualifies for a drive; the record most related to the question is cited.", trace: { student: studentLabel, drive: driveLabel, criteria: [], docs: [] } };
  } else if (!governing.length || !criteria.size) {
    decision = "insufficient_info";
    if (withdrawNotice) { decision = "insufficient_info"; evidence = [withdrawNotice, ...pool.filter((p) => supersededIds.has(p.id)).slice(-1).map((p) => p.id)]; }
    const namesDrive = driveTokens.length ? docs.filter((d) => driveTokens.some((t) => mentions(d, t)) && !unofficial.has(d.id)) : [];
    if (!withdrawNotice && !pool.length) evidence = docs.filter((d) => !unofficial.has(d.id) && aboutTarget(d) === "target").map((d) => d.id).slice(0, 5);
    if (!withdrawNotice && !evidence.length) evidence = pool.length && relevantPolicies.length ? [pool[pool.length - 1].id] : namesDrive.length ? [namesDrive[0].id] : pool.length ? [pool[pool.length - 1].id] : [];
  } else if (failed.length) {
    decision = "ineligible";
    const f = failed[0];
    evidence = [f.policyId, ...(f.alsoPolicy ? [f.alsoPolicy] : []), ...f.factIds];
  } else if (open.length) {
    decision = "insufficient_info";
    // the smallest set that shows the gap: the policy, what IS proven, and both sides of any conflict
    const conflicts = open.filter((r) => r.status === "conflict");
    const met = results.filter((r) => r.status === "met" && r.factIds.length);
    evidence = [...new Set([...open.map((r) => r.policyId), ...met.map((r) => r.policyId)])];
    evidence.push(...conflicts.flatMap((r) => r.factIds));
    evidence.push(...open.filter((r) => r.status === "missing").flatMap((r) => r.factIds));
    evidence.push(...met.flatMap((r) => r.factIds));
  } else {
    decision = "eligible";
    // scope rules (degree programme, batch given in brackets) that pass are not cited
    for (const r of results) if (r.status === "met" && (r.attr === "degree" || r.attr === "lateral" || (r.attr === "batch" && criteria.get("batch")?.soft === true))) r.factIds = [];
    const proven = results.filter((r) => r.factIds.length);
    evidence = [...new Set((proven.length ? proven : results).flatMap((r) => [r.policyId, ...(r.alsoPolicy ? [r.alsoPolicy] : [])])), ...new Set(results.flatMap((r) => r.factIds))];
  }
  // a record that names only a roll number needs the record that ties the roll to the student
  if (!qRolls.length) for (const id of [...evidence]) { const d = docs.find((x) => x.id === id); if (d && aboutTargetByName(d) === "none") { const r = rollNumbers(d.full).find((x) => rollLink.has(x)); if (r) evidence.push(rollLink.get(r)!); } }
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

function show(v: Fact["value"], attr?: Attr): string {
  if (v === "unknown") return "not stated";
  if (typeof v === "string" && (v as string).startsWith("dob")) return "date of birth " + (v as string).slice(4) + " on record";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "boolean") {
    if (attr === "placed") return v ? "already placed" : "not placed";
    if (attr === "disciplinary") return v ? "disciplinary action on record" : "no disciplinary action";
    if (attr === "dues") return v ? "dues pending" : "no dues";
    if (attr === "registered") return v ? "registered" : "not registered";
    if (attr === "debarred") return v ? "debarred" : "not debarred";
    if (attr === "internship") return v ? "internship verified" : "no verified internship";
    if (attr === "lateral") return v ? "lateral entry" : "regular entry";
    return v ? "yes" : "no";
  }
  if (attr === "cgpa") return Number.isInteger(v) ? v.toFixed(1) : String(v);
  if (attr === "backlogs" || attr === "backlog_history") return v === 0 ? "none" : String(v);
  if (attr && ["attendance", "tenth", "twelfth", "diploma"].includes(attr)) return v + "%";
  if (attr === "gap") return v + (v === 1 ? " year" : " years");
  return String(v);
}

export function describe(c: Criterion): string {
  const L = ATTR_LABEL[c.attr];
  const pct = ["attendance", "tenth", "twelfth", "diploma"].includes(c.attr) ? "%" : "";
  switch (c.op) {
    case ">=": return L + " at least " + (c.attr === "cgpa" && Number.isInteger(c.value) ? (c.value as number).toFixed(1) : c.value) + pct;
    case ">": return L + " above " + c.value + pct;
    case "<=": return c.attr === "placed" ? L : c.value === 0 ? (c.attr === "backlogs" ? "No active backlogs" : c.attr === "backlog_history" ? "No backlog history" : c.attr === "gap" ? "No education gap" : L + " 0") : L + " at most " + c.value;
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
  const lc = (t: string) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
  if (dec === "ineligible" && f && f.attr === "debarred") return "An official order (" + f.factIds.join(", ") + ") debars the student from placements, which rules them out of this drive.";
  if (dec === "ineligible" && f) return "The policy (" + f.policyId + ") requires " + lc(f.rule) + ", and " + f.factIds.join(", ") + " shows " + f.value + ".";
  if (/^\d|^[A-Z]{2,}\d/.test(s)) s = "The student (" + s + ")";
  if (dec === "eligible") return s + (rs.length === 1 ? " meets the one rule" : rs.length === 2 ? " meets both rules" : " meets all " + rs.length + " rules") + " of the final policy (" + [...new Set(rs.map((r) => r.policyId))].join(", ") + ")" + (rs.some((r) => !r.factIds.length) ? ", and nothing in the packet breaks the rest." : ", each proven by an official record.");
  const c = rs.find((r) => r.status === "conflict");
  if (c && / or /.test(c.rule)) return "Two final policies of equal standing set different rules (" + c.rule + "), and the record shows " + c.value + ", which passes one and fails the other.";
  if (c) return c.factIds.join(" and ") + " disagree on " + lc(c.label) + " (" + c.value + ") with equal authority, and no correction settles it.";
  const m = rs.find((r) => r.status === "missing");
  return "No official record proves " + (m ? lc(m.rule) : "every rule") + (m && m.factIds.length ? " (" + m.factIds.join(", ") + " leaves it open)" : "") + ".";
}
