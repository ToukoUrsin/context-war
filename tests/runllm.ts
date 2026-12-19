// Runs packets through the model reader (rate-limited to the relay's 30/min) and scores them: bun tests/runllm.ts [--out file] files...
import { answerWithModel, modelStats } from "../src/engine";
import { caseScore } from "./score";
import { readFileSync, writeFileSync, existsSync } from "fs";
const args = process.argv.slice(2); let out = ""; const files: string[] = [];
for (let i = 0; i < args.length; i++) { if (args[i] === "--out") out = args[++i]; else files.push(args[i]); }
const cases: any[] = []; for (const f of files) for (const l of readFileSync(f, "utf8").split("\n").filter(Boolean)) cases.push(JSON.parse(l));
const done = new Map<string, any>(); if (out && existsSync(out)) for (const l of readFileSync(out, "utf8").split("\n").filter(Boolean)) { const r = JSON.parse(l); done.set(r.case_id, r); }
const gap = Number(process.env.PACE_MS ?? 2100);
let last = 0; const rows: any[] = [...done.values()];
const conc = Number(process.env.CONC ?? 1); const todo = cases.filter((c) => !done.has(c.case_id));
async function one(c: any) {
  const { expected, why, tags, ...body } = c;
  const t0 = performance.now();
  const r = await answerWithModel(JSON.parse(JSON.stringify(body)), { timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 20000) });
  const s = caseScore(c, r);
  const row = { case_id: c.case_id, exp: expected.decision, got: r.decision, ev: r.evidence, score: s.total, reader: r.reader, ms: Math.round(performance.now() - t0) };
  rows.push(row); if (out) writeFileSync(out, rows.map((x) => JSON.stringify(x)).join("\n") + "\n");
}
let idx = 0; await Promise.all(Array.from({ length: conc }, async () => { while (idx < todo.length) { const c = todo[idx++]; if (conc === 1) { const wait = last + gap - Date.now(); if (wait > 0) await Bun.sleep(wait); last = Date.now(); } await one(c); } }));
const m = (a: any[]) => a.length ? +(a.reduce((x, y) => x + y.score, 0) / a.length).toFixed(2) : 0;
console.log(JSON.stringify({ cases: rows.length, mean: m(rows), acc: +(rows.filter((r) => r.exp === r.got).length / rows.length).toFixed(3), model: rows.filter((r) => r.reader === "model").length, msMedian: rows.map((r) => r.ms).sort((a, b) => a - b)[Math.floor(rows.length / 2)], msMax: Math.max(...rows.map((r) => r.ms)), stats: modelStats }));
