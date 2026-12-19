// Fills the numbers and commit blocks of README.md from numbers.json.
import { readFileSync, writeFileSync } from "fs";
const n = JSON.parse(readFileSync("numbers.json", "utf8"));
const row = (name: string, s: any) => s ? "| " + name + " | " + s.cases + " | " + s.mean_score + " | " + s.decision_accuracy_pct + "% | " + s.invalid + " |" : "";
const b = n.baselines.final ?? n.baselines.heldout ?? n.baselines.dev;
const lines = [
  "| Set | Packets | Mean case score (of 100) | Decisions correct | Invalid responses |",
  "|---|---|---|---|---|",
  row("Final (written last, run once on reader " + (n.final_measured_on ?? "") + ")", n.sets.final),
  row("Held-out (never opened; totals read while choosing fixes)", n.sets.heldout),
  row("Used while building", n.sets.dev),
  "",
  "Cheaper alternatives on the " + (n.baselines.final ? "final" : n.baselines.heldout ? "held-out" : "dev") + " set (engine minus alternative, bootstrap 95% interval):",
  "",
  "| Alternative | Mean case score | Engine minus it (95% CI) |",
  "|---|---|---|",
  ...Object.entries(b).map(([k, v]: [string, any]) => "| " + ({ always_insufficient: "Always answer insufficient_info, cite the policy", keyword_grab: "Say eligible, cite records naming the student", no_authority_rules: "Same reader, authority rules off (drafts, corrections, messages treated alike)" } as any)[k] + " | " + v.mean_score + " | " + v.engine_minus_baseline_ci95.join(" to ") + " |"),
  "",
  "Measured on commit " + n.commit + " at " + n.measured_at + ".",
].filter((l) => l !== undefined);
let r = readFileSync("README.md", "utf8");
r = r.replace(/<!--numbers-->[\s\S]*?<!--\/numbers-->/, "<!--numbers-->\n" + lines.join("\n") + "\n<!--/numbers-->");
r = r.replace(/<!--commit-->[\s\S]*?<!--\/commit-->/, "<!--commit-->the live server reports its build commit at `/health`; the reader itself last changed in `" + n.engine_commit + "`, and the numbers below were measured on `" + n.commit + "`<!--/commit-->");
writeFileSync("README.md", r);
console.log("README filled for " + n.commit);
