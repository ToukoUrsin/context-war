import { normalize } from "./normalize";
import { solve, Result, SolveOptions } from "./decide";
export { normalize, solve };
export type { Result, SolveOptions };

/** The public contract: { case_id, decision, evidence } plus explanation and a trace the UI draws. */
export const MAX_DOCS = 400, MAX_TEXT = 60000;
export function answer(body: unknown, opts: SolveOptions = {}): Result {
  let input: ReturnType<typeof normalize>;
  try { input = normalize(body); } catch { input = { caseId: null, question: "", docs: [] }; }
  // bound the work on very large packets: the reader's regexes stay fast on any input this size
  if (input.docs.length > MAX_DOCS) input.docs = input.docs.slice(0, MAX_DOCS);
  for (const d of input.docs) { if (d.text.length > MAX_TEXT) d.text = d.text.slice(0, MAX_TEXT); if ((d.title ?? "").length > 2000) d.title = d.title.slice(0, 2000); }
  try {
    const r = solve(input, opts);
    // echo IDs exactly as they were sent (a numeric ID stays a number)
    const raw = new Map(input.docs.map((d) => [d.id, d.rawId ?? d.id]));
    return { ...r, evidence: r.evidence.map((id) => raw.get(id) ?? id) as any };
  } catch (e) {
    // never return an invalid response: fall back to a valid, cautious answer
    const first = input.docs[0]?.id;
    return { case_id: input.caseId, decision: "insufficient_info", evidence: first ? [first] : [], explanation: "The packet could not be read completely.", trace: { student: "", drive: "", criteria: [], docs: [] } };
  }
}
