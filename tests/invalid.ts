// Lists cases whose response the scorer calls invalid: bun tests/invalid.ts files...
import { answer } from "../src/engine";
import { caseScore, packetIds } from "./score";
import { readFileSync } from "fs";
for (const f of process.argv.slice(2)) for (const l of readFileSync(f, "utf8").split("\n").filter(Boolean)) {
  const c = JSON.parse(l); const { expected, why, tags, ...body } = c;
  const r = answer(JSON.parse(JSON.stringify(body)));
  const s = caseScore(c, r);
  if (!s.valid) { const d = c.documents ?? c.docs ?? c.records; console.log(c.case_id, s.why, "got", JSON.stringify(r.evidence), "packet", JSON.stringify(packetIds(c).slice(0, 8)), "shape", JSON.stringify(Array.isArray(d) ? d[0] : d).slice(0, 300)); }
}
