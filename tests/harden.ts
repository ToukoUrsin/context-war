// Grader-style hardening checks against a server: bun tests/harden.ts [base]. Starts its own server when no base is given.
import { readFileSync } from "fs";
let base = process.argv[2];
let proc: any = null;
if (!base) { proc = Bun.spawn(["bun", "server.ts"], { env: { ...process.env, PORT: "8099" }, stdout: "ignore", stderr: "inherit" }); base = "http://127.0.0.1:8099"; for (let i = 0; i < 50; i++) { try { await fetch(base + "/health"); break; } catch { await Bun.sleep(100); } } }
base = base.replace(/\/$/, "");
const DEC = new Set(["eligible", "ineligible", "insufficient_info"]);
let bad = 0;
const ids = (b: any) => { const d = b?.documents ?? []; return new Set((Array.isArray(d) ? d : Object.keys(d)).map((x: any) => typeof x === "object" ? String(x.id ?? x.doc_id ?? x.ref) : String(x))); };
function check(name: string, body: any, status: number, out: any, ms: number) {
  const errs: string[] = [];
  if (status !== 200) errs.push("status " + status);
  if (!DEC.has(out?.decision)) errs.push("decision " + out?.decision);
  if (!Array.isArray(out?.evidence) || out.evidence.length < 1 || out.evidence.length > 5) errs.push("evidence size");
  else { const known = ids(body); if (new Set(out.evidence.map(String)).size !== out.evidence.length) errs.push("dup evidence"); for (const e of out.evidence) if (!known.has(String(e))) errs.push("unknown id " + e); }
  if (body?.case_id !== undefined && out?.case_id !== body.case_id) errs.push("case_id not echoed");
  if (ms > 2000) errs.push("slow " + Math.round(ms) + "ms");
  if (errs.length) { bad++; console.log("FAIL", name, errs.join("; ")); }
  return errs.length === 0;
}
const post = async (body: string, ct = "application/json") => { const t0 = performance.now(); let r: Response; try { r = await fetch(base + "/api/context-war" + (process.env.HARDEN_QUERY ?? ""), { method: "POST", headers: { "content-type": ct }, body, signal: AbortSignal.timeout(15000) }); } catch (e) { return { status: 0, j: null, ms: performance.now() - t0, ct: "timeout" }; } const txt = await r.text(); let j: any = null; try { j = JSON.parse(txt); } catch {} return { status: r.status, j, ms: performance.now() - t0, ct: r.headers.get("content-type") }; };
const P = (extra: any = {}) => ({ case_id: "H1", question: "Is Asha Rao eligible for the Nexa drive?", documents: [{ id: "D1", title: "Nexa drive final criteria", text: "Nexa final policy: CGPA 7.0 or above, no active backlogs." }, { id: "D2", title: "Registrar record", text: "Registrar: Asha Rao, CGPA 7.4, active backlogs: 0." }], ...extra });
// 1. valid-schema cases that must answer 200
const valid: [string, any][] = [
  ["basic", P()],
  ["dup ids", P({ documents: [{ id: "D1", text: "Nexa final policy: CGPA 7.0 or above." }, { id: "D1", text: "Registrar: Asha Rao, CGPA 7.4." }] })],
  ["null text", P({ documents: [{ id: "D1", text: null }, { id: "D2", text: "Registrar: Asha Rao, CGPA 7.4." }] })],
  ["number text", P({ documents: [{ id: "D1", text: 7.4 }, { id: "D2", text: "Registrar: Asha Rao" }] })],
  ["object text", P({ documents: [{ id: "D1", text: { a: 1, b: [1, 2] } }, { id: "D2", text: "Registrar: Asha Rao" }] })],
  ["empty question", P({ question: "" })],
  ["no question", (() => { const p: any = P(); delete p.question; return p; })()],
  ["unicode", P({ question: "क्या Asha Rao Nexa के लिए eligible है? 🤔", documents: [{ id: "D1", text: "Nexa final policy: CGPA ≥ 7.0 ✅ — no “active” backlogs\u0000" }, { id: "D2", text: "Registrar: Asha Rao, CGPA 7.4 \u202e" }] })],
  ["2000 docs", P({ documents: Array.from({ length: 2000 }, (_, i) => ({ id: "D" + (i + 1), text: i === 0 ? "Nexa final policy: CGPA 7.0 or above." : "Registrar: Student " + i + ", CGPA " + (5 + (i % 50) / 10) + "." })) })],
  ["5MB text", P({ documents: [{ id: "D1", text: "Nexa final policy: CGPA 7.0 or above. " + "CGPA 7.0 or above, no backlogs, 60% in 10th. ".repeat(110000) }, { id: "D2", text: "Registrar: Asha Rao, CGPA 7.4." }] })],
  ["long line no spaces", P({ documents: [{ id: "D1", text: "Nexa final policy: CGPA 7.0 or above. " + "a".repeat(500000) }, { id: "D2", text: "Registrar: Asha Rao, CGPA 7.4." + "9.".repeat(100000) }] })],
  ["many numbers", P({ documents: [{ id: "D1", text: "Nexa final policy: " + Array.from({ length: 20000 }, (_, i) => (i % 10) + "." + (i % 7)).join(", ") }, { id: "D2", text: "Registrar: Asha Rao, CGPA 7.4." }] })],
  ["nested punctuation", P({ documents: [{ id: "D1", text: "Nexa final policy: " + "((((((((((".repeat(5000) + " CGPA 7 " + "))))))))))".repeat(5000) }, { id: "D2", text: "Registrar: Asha Rao, CGPA 7.4." + " :".repeat(50000) }] })],
  ["many names", P({ question: "Is " + "Asha Rao ".repeat(2000) + "eligible?" })],
  ["numeric case id", P({ case_id: 12345 })],
  ["extra fields", P({ meta: { x: 1 }, options: [1, 2, 3], case_type: "context_war" })],
];
const ONLY = process.env.ONLY; const SEP = !!process.env.SEP;
for (const [name, body] of valid.filter(([n]) => !ONLY || n === ONLY)) { if (SEP) { const t1 = performance.now(); const hh = await fetch(base + "/health", { signal: AbortSignal.timeout(15000) }).then((r) => r.status).catch(() => 0); console.log("health", hh, Math.round(performance.now() - t1) + "ms"); } const r = await post(JSON.stringify(body)); if (!/application\/json/.test(r.ct ?? "")) { bad++; console.log("FAIL", name, "content-type", r.ct); } if (check(name, body, r.status, r.j, r.ms)) console.log("ok  ", name.padEnd(20), Math.round(r.ms) + "ms", r.j.decision, JSON.stringify(r.j.evidence)); }
// 2. malformed input must give a JSON error, never a crash or a hang
const malformed: [string, string, string?][] = [["empty", ""], ["not json", "{{{"], ["array", "[]"], ["null", "null"], ["number", "42"], ["truncated", JSON.stringify(P()).slice(0, 60)], ["deep nesting", "[".repeat(5000) + "]".repeat(5000)], ["deep object", '{"a":'.repeat(3000) + "1" + "}".repeat(3000)], ["documents string", JSON.stringify({ case_id: "M", question: "q", documents: "nothing" })], ["documents null", JSON.stringify({ case_id: "M", question: "q", documents: null })], ["text/plain json", JSON.stringify(P()), "text/plain"], ["binary", String.fromCharCode(...Array.from({ length: 3000 }, (_, i) => i % 256))]];
for (const [name, body, ct] of malformed) { const r = await post(body, ct); const ok = r.j && typeof r.j === "object" && r.status < 500 && r.ms < 2000; if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", name.padEnd(20), r.status, Math.round(r.ms) + "ms", JSON.stringify(r.j).slice(0, 90)); }
// 3. concurrency: 200 real cases at once, every answer valid and equal to the serial answer
const lines = readFileSync("tests/cases/set-aa.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
const bodies = Array.from({ length: 200 }, (_, i) => { const c = lines[i % lines.length]; return { case_id: "C" + i + "-" + c.case_id, question: c.question, documents: c.documents }; });
const serial: string[] = []; for (const b of bodies.slice(0, lines.length)) { const r = await post(JSON.stringify(b)); serial.push(JSON.stringify([r.j.decision, r.j.evidence])); }
const t0 = performance.now();
const all = await Promise.all(bodies.map((b, i) => post(JSON.stringify(b)).then((r) => ({ b, r, i }))));
let mism = 0, maxMs = 0; for (const { b, r, i } of all) { maxMs = Math.max(maxMs, r.ms); check("concurrent " + b.case_id, b, r.status, r.j, 0); if (serial[i % lines.length] !== JSON.stringify([r.j?.decision, r.j?.evidence])) mism++; }
if (mism) bad++;
console.log("concurrency 200:", Math.round(performance.now() - t0) + "ms total, slowest " + Math.round(maxMs) + "ms, answers differing from serial: " + mism);
// 4. timing of a normal 30-record packet
const big = lines.find((c) => c.documents.length >= 25) ?? lines[0]; const ts: number[] = []; for (let i = 0; i < 20; i++) ts.push((await post(JSON.stringify(big))).ms); ts.sort((a, b) => a - b);
console.log("30-record packet: median " + ts[10].toFixed(1) + "ms, max " + ts[19].toFixed(1) + "ms");
console.log(bad ? "HARDEN FAIL " + bad : "HARDEN PASS");
proc?.kill();
process.exit(bad ? 1 : 0);
