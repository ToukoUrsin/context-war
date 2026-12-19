import { normalize } from "../src/engine/normalize";
import { factsFromRecord, criteriaFromPolicy } from "../src/engine/extract";
import { readFileSync, readdirSync } from "fs";
const [id, ...docIds] = process.argv.slice(2);
for (const f of readdirSync("tests/cases")) for (const l of readFileSync("tests/cases/" + f, "utf8").split("\n").filter(Boolean)) { const c = JSON.parse(l); if (c.case_id !== id) continue; const n = normalize(c); for (const d of n.docs.filter((d) => docIds.includes(d.id))) console.log(d.id, "facts", JSON.stringify(factsFromRecord(d, true).map((x) => [x.attr, x.value, x.extra])), "crit", JSON.stringify(criteriaFromPolicy(d).map((x) => [x.attr, x.op, x.value]))); }
