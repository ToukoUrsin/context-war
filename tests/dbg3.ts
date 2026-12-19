import { normalize } from "../src/engine/normalize";
import { factsFromRecord } from "../src/engine/extract";
import { readFileSync } from "fs";
const id = process.argv[2], did = process.argv[3];
for (const l of readFileSync(process.argv[4], "utf8").split("\n").filter(Boolean)) { const c = JSON.parse(l); if (c.case_id !== id) continue; const n = normalize(c); const d = n.docs.find((x) => x.id === did)!;
  const skip = (s: string) => { console.log("CLAUSE", JSON.stringify(s)); return false; };
  console.log(JSON.stringify(factsFromRecord(d, true, { subjects: [], certKeys: [], skipClause: skip }))); }
