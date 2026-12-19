// The organiser's case score, implemented from the brief:
// "A correct decision earns 40 points. Evidence earns up to 60 points independently.
//  Evidence points = 120 x matching IDs / (submitted ID count + expected ID count).
//  The best match among accepted minimal evidence sets is used. Invalid responses earn zero."
export interface Expected { decision: string; evidence_sets: string[][]; }
const ciKey = (x: any) => { for (const k of Object.keys(x ?? {})) if (/^(id|doc_?id|document_?id|record_?id|ref)$/i.test(k)) return x[k]; return undefined; };
export function packetIds(c: any): string[] {
  const d = c.documents ?? c.docs ?? c.records;
  if (Array.isArray(d)) return d.map((x: any, i: number) => typeof x === "string" ? (x.match(/^\s*\[?([A-Za-z]{0,6}[-_ ]?\d{1,4}[A-Za-z]?)\]?\s*[:.\-|]/)?.[1] ?? "D" + (i + 1)) : String(x.id ?? x.doc_id ?? x.docId ?? x.document_id ?? x.documentId ?? x.record_id ?? x.recordId ?? x.ref ?? x.key ?? ciKey(x) ?? "D" + (i + 1)));
  if (d && typeof d === "object") return Object.entries(d).map(([k, v]: [string, any]) => (v && typeof v === "object" && (v.id ?? v.doc_id ?? v.ref)) ? String(v.id ?? v.doc_id ?? v.ref) : k);
  return [];
}
export function caseScore(c: any, resp: any): { total: number; decision: number; evidence: number; valid: boolean; why?: string } {
  const ids = new Set(packetIds(c));
  const ev = resp?.evidence;
  if (!resp || !["eligible", "ineligible", "insufficient_info"].includes(resp.decision)) return { total: 0, decision: 0, evidence: 0, valid: false, why: "bad decision" };
  if (!Array.isArray(ev) || ev.length < 1 || ev.length > 5) return { total: 0, decision: 0, evidence: 0, valid: false, why: "evidence count" };
  if (new Set(ev).size !== ev.length) return { total: 0, decision: 0, evidence: 0, valid: false, why: "duplicate id" };
  if (ev.some((x: any) => !ids.has(String(x)))) return { total: 0, decision: 0, evidence: 0, valid: false, why: "unknown id" };
  const exp: Expected = c.expected;
  const decision = resp.decision === exp.decision ? 40 : 0;
  let best = 0;
  for (const set of exp.evidence_sets) {
    const match = ev.filter((x: string) => set.includes(x)).length;
    best = Math.max(best, (120 * match) / (ev.length + set.length));
  }
  return { total: decision + best, decision, evidence: best, valid: true };
}
