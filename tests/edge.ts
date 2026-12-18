// Edge cases against a running server: bun tests/edge.ts https://host
const base = (process.argv[2] ?? "http://localhost:8080").replace(/\/$/, "");
const post = async (body: string, ct = "application/json") => { const r = await fetch(base + "/api/context-war", { method: "POST", headers: { "content-type": ct }, body }); return [r.status, await r.text()] as const; };
const cases: [string, string, string?][] = [
  ["empty body", ""],
  ["not json", "hello"],
  ["no documents", JSON.stringify({ case_id: "E1", question: "Is Asha eligible?" })],
  ["numeric ids", JSON.stringify({ case_id: 7, question: "Is Asha eligible for Nexa?", documents: [{ id: 1, text: "Nexa final policy: CGPA 7.0 or above." }, { id: 2, text: "Registrar: Asha, CGPA 7.4." }] })],
  ["string docs", JSON.stringify({ case_id: "E3", question: "Is Asha eligible for Nexa?", documents: ["D1: Nexa final policy: CGPA 7.0 or above.", "D2: Registrar: Asha, CGPA 6.4."] })],
  ["object map", JSON.stringify({ caseId: "E4", question: "Is Asha eligible for Nexa?", documents: { D1: "Nexa final policy: CGPA 7.0 or above, no active backlogs.", D2: "Registrar: Asha, CGPA 7.4.", D3: "Exam cell: Asha has no active backlogs." } })],
  ["no policy", JSON.stringify({ case_id: "E5", question: "Is Asha eligible for Nexa?", documents: [{ id: "D1", text: "Registrar: Asha, CGPA 7.4." }] })],
  ["only messages", JSON.stringify({ case_id: "E6", question: "Is Asha eligible for Nexa?", documents: [{ id: "D1", title: "WhatsApp", text: "Nexa cutoff is 6 now" }] })],
  ["huge text", JSON.stringify({ case_id: "E7", question: "Is Asha eligible for Nexa?", documents: [{ id: "D1", text: "Nexa final policy: CGPA 7.0 or above. " + "x ".repeat(200000) }, { id: "D2", text: "Registrar: Asha, CGPA 7.4." }] })],
  ["form encoded", "payload=" + encodeURIComponent(JSON.stringify({ case_id: "E8", question: "Is Asha eligible for Nexa?", documents: [{ id: "D1", text: "Nexa final policy: CGPA 7.0 or above." }, { id: "D2", text: "Registrar: Asha, CGPA 7.4." }] })), "application/x-www-form-urlencoded"],
  ["wrapped", JSON.stringify({ input: { case_id: "E9", question: "Is Asha eligible for Nexa?", documents: [{ id: "D1", text: "Nexa final policy: CGPA 7.0 or above." }, { id: "D2", text: "Registrar: Asha, CGPA 7.4." }] } })],
];
for (const [name, body, ct] of cases) { const t0 = performance.now(); const [s, t] = await post(body, ct); console.log(name.padEnd(14), s, Math.round(performance.now() - t0) + "ms", t.slice(0, 160)); }
const g = await fetch(base + "/api/context-war"); console.log("GET".padEnd(14), g.status, (await g.text()).slice(0, 80));
const o = await fetch(base + "/api/context-war", { method: "OPTIONS" }); console.log("OPTIONS".padEnd(14), o.status, o.headers.get("access-control-allow-origin"));
