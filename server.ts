// Context War: HTTP server. POST /api/context-war is the judged contract; everything else serves the UI.
import { answer, answerWithModel, modelStats } from "./src/engine";
import { join } from "path";

const PORT = Number(process.env.PORT ?? 8080);
const DIST = join(import.meta.dir, "web", "dist");
const COMMIT = process.env.GIT_COMMIT ?? "dev";
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "*", "access-control-max-age": "86400" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...CORS } });

const USAGE = {
  endpoint: "POST /api/context-war",
  input: { case_id: "string", question: "string", documents: "[{ id, title?, text }] (also accepts content/body/type/source/date fields, or an object keyed by ID)" },
  output: { case_id: "echoed", decision: "eligible | ineligible | insufficient_info", evidence: "1 to 5 distinct document IDs from the packet", explanation: "one sentence" },
  options: "add ?trace=1 to also get the rule-by-rule trace the UI draws",
  commit: COMMIT,
};

async function readBody(req: Request): Promise<unknown> {
  const raw = await req.text();
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch {}
  // form-encoded fallback: payload=<json> or the fields themselves
  if (/x-www-form-urlencoded/i.test(req.headers.get("content-type") ?? "")) { try { const p = new URLSearchParams(raw); const one = p.get("payload") ?? p.get("data") ?? p.get("json"); if (one) return JSON.parse(one); return Object.fromEntries(p); } catch {} }
  return raw;
}

Bun.serve({
  port: PORT,
  hostname: "0.0.0.0",
  maxRequestBodySize: 8 * 1024 * 1024,
  idleTimeout: 30,
  error(e) { return json({ error: "internal error: " + String((e as Error)?.message ?? e).slice(0, 200) }, 500); },
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (path === "/health" || path === "/api/health") return json({ ok: true, commit: COMMIT, model_reader: !!process.env.RELAY_TOKEN, model: { calls: modelStats.calls, ok: modelStats.ok, failed: modelStats.failed, cached: modelStats.cached } });
    if (path === "/api/context-war" || path === "/context-war" || path === "/api/context_war") {
      if (req.method === "GET") return json(USAGE);
      if (req.method !== "POST") return json({ error: "use POST" }, 405);
      let body: unknown;
      try { body = await readBody(req); } catch { return json({ error: "the request body could not be read", ...USAGE }, 400); }
      if (typeof body === "string") return json({ error: "the request body is not valid JSON", ...USAGE }, 400);
      const useModel = !!process.env.RELAY_TOKEN && url.searchParams.get("reader") !== "patterns";
      const r: any = useModel ? await answerWithModel(body, { timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 7000) }) : { ...answer(body), reader: "patterns" };
      if (!r.evidence.length) return json({ case_id: r.case_id, error: "no documents found in the request", ...USAGE }, 400);
      const out: Record<string, unknown> = { case_id: r.case_id, decision: r.decision, evidence: r.evidence, explanation: r.explanation };
      if (url.searchParams.get("trace") === "1") { out.trace = r.trace; out.reader = r.reader; }
      return json(out);
    }
    if (path === "/api/meta") return json({ commit: COMMIT });
    // static UI
    let file = Bun.file(join(DIST, path === "/" ? "index.html" : path));
    if (!(await file.exists())) file = Bun.file(join(DIST, "index.html"));
    const cache = path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache";
    return new Response(file, { headers: { "cache-control": cache } });
  },
});
console.log("listening on " + PORT + " commit " + COMMIT);
