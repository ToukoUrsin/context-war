// Measures the engine and three cheap alternatives on every test set with the official case formula,
// and writes numbers.json (the only source of numbers shown in the UI, README and submission).
// bun tests/numbers.ts
import { answer } from "../src/engine";
import { normalize } from "../src/engine/normalize";
import { caseScore } from "./score";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { execSync } from "child_process";

const load = (f: string) => existsSync(f) ? readFileSync(f, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)) : [];
import { readdirSync } from "fs";
const files = (d: string) => (existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".jsonl")).sort().map((f) => d + "/" + f) : []);
const dev = files("tests/cases").flatMap(load);
const held = files("tests/heldout").flatMap(load);
// final held-out sets are measured once (FINAL=1) and the result is frozen in final.json
const finalSets = process.env.FINAL === "1" ? files("tests/final").flatMap(load) : [];

const POLICYISH = /polic|criteria|eligib|cut-?off|minimum/i;
const baselines: Record<string, (c: any) => any> = {
  // 1. play safe: always "insufficient_info", cite the first policy-looking record
  always_insufficient: (c) => { const d = normalize(c).docs; const p = d.find((x) => POLICYISH.test(x.full)) ?? d[0]; return { decision: "insufficient_info", evidence: p ? [p.id] : [] }; },
  // 2. keyword grab: say eligible and cite up to five records that name the student
  keyword_grab: (c) => { const d = normalize(c).docs; const name = (c.question.match(/\b[A-Z][a-z]+\b/g) ?? []).find((w: string) => !["Is", "Does", "Can", "Should", "Will", "Would", "The"].includes(w)) ?? ""; const hits = d.filter((x) => name && x.full.includes(name)).slice(0, 4).map((x) => x.id); const p = d.find((x) => POLICYISH.test(x.full)); return { decision: "eligible", evidence: [...new Set([...(p ? [p.id] : []), ...hits])].slice(0, 5) }; },
  // 3. same parser, authority rules switched off (drafts, corrections and messages all treated as equal records)
  no_authority_rules: (c) => answer({ case_id: c.case_id, question: c.question, documents: c.documents }, { ignoreAuthority: true }),
};

function measure(cases: any[], fn: (c: any) => any) {
  const rows = cases.map((c) => caseScore(c, fn(c)));
  const n = rows.length || 1;
  return { cases: rows.length, mean_score: +(rows.reduce((a, r) => a + r.total, 0) / n).toFixed(1), decision_accuracy_pct: +(100 * rows.filter((r) => r.decision === 40).length / n).toFixed(1), mean_evidence_points: +(rows.reduce((a, r) => a + r.evidence, 0) / n).toFixed(1), invalid: rows.filter((r) => !r.valid).length, per_case: rows.map((r) => r.total) };
}
// bootstrap 95% interval of the mean difference engine - baseline
function boot(a: number[], b: number[], iters = 5000) {
  const d = a.map((x, i) => x - b[i]); const n = d.length; const means: number[] = []; let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let k = 0; k < iters; k++) { let t = 0; for (let i = 0; i < n; i++) t += d[Math.floor(rnd() * n)]; means.push(t / n); }
  means.sort((x, y) => x - y); return [+means[Math.floor(iters * 0.025)].toFixed(1), +means[Math.floor(iters * 0.975)].toFixed(1)];
}

const engine = (c: any) => answer({ case_id: c.case_id, question: c.question, documents: c.documents });
const out: any = { engine_commit: process.env.ENGINE_COMMIT || "unknown", commit: process.env.GIT_COMMIT || (() => { try { return execSync("git rev-parse --short HEAD").toString().trim(); } catch { return "unknown"; } })(), measured_at: new Date().toISOString(), repo: "https://github.com/ToukoUrsin/context-war", sets: {}, baselines: {} };
for (const [name, cases] of [["dev", dev], ["heldout", held], ["final", finalSets]] as const) {
  if (!cases.length) continue;
  const e = measure(cases, engine);
  out.sets[name] = { ...e, per_case: undefined };
  out.baselines[name] = {};
  for (const [bn, fn] of Object.entries(baselines)) { const b = measure(cases, fn); out.baselines[name][bn] = { ...b, per_case: undefined, engine_minus_baseline_ci95: boot(e.per_case, b.per_case) }; }
}
if (out.sets.final) writeFileSync("final.json", JSON.stringify({ measured_at: out.measured_at, commit: out.commit, engine_commit: out.engine_commit, final: out.sets.final, baselines: out.baselines.final }, null, 1) + "\n");
let frozen: any = null; try { frozen = JSON.parse(readFileSync("final.json", "utf8")); } catch {}
if (frozen) { out.sets.final = frozen.final; out.baselines.final = frozen.baselines; out.final_measured_on = frozen.engine_commit; }
const h = out.sets.final ?? out.sets.heldout ?? out.sets.dev;
const hb = (out.baselines.final ?? out.baselines.heldout ?? out.baselines.dev).no_authority_rules;
out.headline = [
  { label: "mean case score out of 100 on " + h.cases + (out.sets.final ? " final test packets, run once" : out.sets.heldout ? " held-out test packets (not opened while building)" : " test packets used while building"), value: String(h.mean_score) },
  { label: "decisions correct on the same packets", value: h.decision_accuracy_pct + "%" },
  { label: "same parser without the authority rules (drafts, corrections, messages treated alike)", value: String(hb.mean_score) },
];
out.note = "Test packets were written and labelled by separate AI agents from the problem statement alone. They are ours, not the organiser's: the organiser's qualifying cases are hidden. Packets used while building: " + (out.sets.dev?.cases ?? 0) + ", mean " + (out.sets.dev?.mean_score ?? "-") + "." + (out.sets.heldout ? " Held-out packets (never opened; their totals were used to choose fixes): " + out.sets.heldout.cases + ", mean " + out.sets.heldout.mean_score + "." : "") + (out.sets.final ? " Final packets (written last, run once on reader " + out.final_measured_on + "): " + out.sets.final.cases + ", mean " + out.sets.final.mean_score + "." : "") + " Commit " + out.commit + ".";
writeFileSync("numbers.json", JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out, null, 1));
