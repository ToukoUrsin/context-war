import { normalize } from "./normalize";
import { solve, Result, SolveOptions } from "./decide";
export { normalize, solve };
export type { Result, SolveOptions };

/** The public contract: { case_id, decision, evidence } plus explanation and a trace the UI draws. */
export function answer(body: unknown, opts: SolveOptions = {}): Result {
  const input = normalize(body);
  try {
    return solve(input, opts);
  } catch (e) {
    // never return an invalid response: fall back to a valid, cautious answer
    const first = input.docs[0]?.id;
    return { case_id: input.caseId, decision: "insufficient_info", evidence: first ? [first] : [], explanation: "The packet could not be read completely.", trace: { student: "", drive: "", criteria: [], docs: [] } };
  }
}
