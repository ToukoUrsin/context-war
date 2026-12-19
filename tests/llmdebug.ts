// Shows the model's reading and the rule trace for cases: bun tests/llmdebug.ts file id...
import { normalize, solve } from "../src/engine";
import { readWithModel, applyReading } from "../src/engine/llm";
import { readFileSync } from "fs";
const [f, ...ids] = process.argv.slice(2);
const files = f.split(",");
for (const ff of files) for (const l of readFileSync(ff, "utf8").split("\n").filter(Boolean)) { const c = JSON.parse(l); if (!ids.includes(c.case_id)) continue;
  const { expected, why, tags, ...body } = c; const input = normalize(body);
  const m = await readWithModel(input, { timeoutMs: 30000 });
  console.log("=== " + c.case_id + " exp " + expected.decision + " " + JSON.stringify(expected.evidence_sets) + " | " + why);
  console.log("MODEL " + JSON.stringify(m));
  if (!m) continue; const r = solve(applyReading(input, m));
  console.log("GOT " + r.decision + " " + JSON.stringify(r.evidence) + " student=" + r.trace.student + " drive=" + r.trace.drive);
  for (const cr of r.trace.criteria) console.log("  " + cr.status.padEnd(8) + cr.rule + " [" + cr.policyId + "] value=" + cr.value + " facts=" + cr.factIds.join(","));
}
