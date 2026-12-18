import { normalize } from "../src/engine/normalize";
import { solve } from "../src/engine/decide";
import { readFileSync } from "fs";
const id = process.argv[2];
for (const f of ["tests/cases/set-a.jsonl"]) for (const l of readFileSync(f, "utf8").split("\n").filter(Boolean)) { const c = JSON.parse(l); if (c.case_id === id) { try { console.log(JSON.stringify(solve(normalize(c)).evidence)); } catch (e: any) { console.log(e.stack); } } }
