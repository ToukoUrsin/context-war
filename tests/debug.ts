import { answer } from "../src/engine";
import { readFileSync, readdirSync } from "fs";
const ids = process.argv.slice(2);
const all: any[] = [];
for (const f of readdirSync("tests/cases").filter((f) => f.endsWith(".jsonl"))) for (const l of readFileSync("tests/cases/" + f, "utf8").split("\n").filter(Boolean)) all.push(JSON.parse(l));
for (const c of all.filter((c) => !ids.length || ids.includes(c.case_id))) {
  const r = answer({ case_id: c.case_id, question: c.question, documents: c.documents });
  console.log("=== " + c.case_id + " | exp " + c.expected.decision + " " + JSON.stringify(c.expected.evidence_sets) + " | got " + r.decision + " " + JSON.stringify(r.evidence));
  console.log("student=" + r.trace.student + " drive=" + r.trace.drive);
  for (const cr of r.trace.criteria) console.log("  " + cr.status.padEnd(8) + cr.rule + " [" + cr.policyId + "] value=" + cr.value + " facts=" + cr.factIds.join(","));
  console.log("  docs: " + r.trace.docs.filter((d) => d.kind !== "other" || d.about !== "none").map((d) => d.id + ":" + d.kind + "/" + d.authority + "/" + d.about).join(" "));
}
