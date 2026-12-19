// Sends N packets at once to a live URL and compares with serial answers: bun tests/burst.ts URL N reference.jsonl files...
import { readFileSync } from "fs";
import { caseScore } from "./score";
const [url, nStr, ref, ...files] = process.argv.slice(2);
const refRows = new Map(readFileSync(ref, "utf8").split("\n").filter(Boolean).map((l) => { const r = JSON.parse(l); return [r.case_id, r]; }));
const cases: any[] = []; for (const f of files) for (const l of readFileSync(f, "utf8").split("\n").filter(Boolean)) { const c = JSON.parse(l); if (refRows.has(c.case_id)) cases.push(c); }
const pick = cases.slice(0, Number(nStr));
const t0 = performance.now();
const res = await Promise.all(pick.map(async (c) => { const { expected, why, tags, ...body } = c; const s = performance.now(); try { const r = await fetch(url.replace(/\/$/, "") + "/api/context-war?trace=1", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }); const j: any = await r.json(); return { c, status: r.status, j, ms: performance.now() - s }; } catch (e) { return { c, status: 0, j: null, ms: performance.now() - s }; } }));
const total = performance.now() - t0;
let same = 0, sameDec = 0, model = 0, bad = 0, score = 0, refScore = 0; const ms = res.map((r) => r.ms).sort((a, b) => a - b); const diffs: string[] = [];
for (const r of res) { if (r.status !== 200 || !r.j) { bad++; continue; } const rf = refRows.get(r.c.case_id); if (r.j.reader === "model") model++; const sc = caseScore(r.c, r.j); score += sc.total; refScore += rf.score; if (r.j.decision === rf.got) sameDec++; if (r.j.decision === rf.got && JSON.stringify([...r.j.evidence].sort()) === JSON.stringify([...rf.ev].sort())) same++; else diffs.push(r.c.case_id + " " + rf.got + "->" + r.j.decision + " (" + r.j.reader + ")"); }
console.log(JSON.stringify({ n: res.length, totalMs: Math.round(total), medianMs: Math.round(ms[Math.floor(ms.length / 2)]), p95Ms: Math.round(ms[Math.floor(ms.length * 0.95)]), maxMs: Math.round(ms[ms.length - 1]), non200: bad, readerModel: model, sameAsSerial: same, sameDecision: sameDec, meanScore: +(score / res.length).toFixed(2), serialMeanScore: +(refScore / res.length).toFixed(2) }));
console.log(diffs.join("\n"));
