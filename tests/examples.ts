import { answer } from "../src/engine";
import ex from "../web/src/examples.json";
let ok = true;
for (const e of ex as any[]) { const r = answer({ case_id: e.case_id, question: e.question, documents: e.documents }); const pass = r.decision === e.expect; ok &&= pass; console.log((pass ? "PASS " : "FAIL ") + e.key + " -> " + r.decision + " " + JSON.stringify(r.evidence) + " | " + r.explanation); for (const c of r.trace.criteria) console.log("    " + c.status + " " + c.rule + " = " + c.value + " [" + c.policyId + " / " + c.factIds.join(",") + "]"); }
process.exit(ok ? 0 : 1);
