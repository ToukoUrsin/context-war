// Runs every case file through the engine (or a live URL) and scores it with the official formula.
// bun tests/run.ts [--url https://host] [--json out.json] [files...]
import { answer } from "../src/engine";
import { caseScore } from "./score";
import { readFileSync, writeFileSync, readdirSync } from "fs";
const args = process.argv.slice(2);
const url = args.includes("--url") ? args[args.indexOf("--url") + 1] : null;
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const verbose = args.includes("-v");
let files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--url" && args[i - 1] !== "--json" && a !== "-v");
if (!files.length) files = readdirSync("tests/cases").filter((f) => f.endsWith(".jsonl")).map((f) => "tests/cases/" + f);
const rows: any[] = [];
for (const f of files) {
  const cases = readFileSync(f, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
  for (const c of cases) {
    const body = { case_id: c.case_id, question: c.question, documents: c.documents };
    let resp: any; const t0 = performance.now();
    if (url) { const r = await fetch(url.replace(/\/$/, "") + "/api/context-war", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); resp = await r.json().catch(() => null); }
    else resp = answer(body);
    const ms = performance.now() - t0;
    const s = caseScore(c, resp);
    rows.push({ file: f.split("/").pop(), case_id: c.case_id, tags: c.tags, expected: c.expected, got: { decision: resp?.decision, evidence: resp?.evidence }, ...s, ms: Math.round(ms) });
  }
}
const by = (k: string) => { const g: Record<string, any[]> = {}; for (const r of rows) (g[r[k]] ??= []).push(r); return g; };
const summary: any = { cases: rows.length, mean_score: +(rows.reduce((a, r) => a + r.total, 0) / rows.length).toFixed(2), decision_accuracy: +(rows.filter((r) => r.decision === 40).length / rows.length).toFixed(3), mean_evidence: +(rows.reduce((a, r) => a + r.evidence, 0) / rows.length).toFixed(2), invalid: rows.filter((r) => !r.valid).length, per_file: {} as any };
for (const [f, rs] of Object.entries(by("file"))) summary.per_file[f] = { cases: rs.length, mean_score: +(rs.reduce((a, r) => a + r.total, 0) / rs.length).toFixed(2), decision_accuracy: +(rs.filter((r) => r.decision === 40).length / rs.length).toFixed(3) };
console.log(JSON.stringify(summary, null, 1));
for (const r of rows) if (verbose || r.total < 100) console.log([r.file, r.case_id, "exp", r.expected.decision, JSON.stringify(r.expected.evidence_sets), "got", r.got.decision, JSON.stringify(r.got.evidence), "=", r.total.toFixed(1), r.why ?? ""].join(" "));
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ summary, rows }, null, 1));
