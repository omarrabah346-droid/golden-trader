// VEXORA Engine v2 · Edge Function تجريبية (paper فقط). فرع feature/vexora-engine-v2 — غير منشورة.
// - ما ترسل تيليجرام أبداً، ونص الرسالة ينخزن بالجدول للعرض بلوحة المالك بس.
// - كل المحركات مطفية افتراضياً (config: v2_engines). الوضع لازم يكون paper.
// - تحليل الإشارات = نفس دوال المحرك الحالي (newSignals + qualityCheck) بعزل ENGINE_TEST داخل هذي العملية فقط.
import { runOnce } from "./v2-runner.mjs";
const SB = Deno.env.get("SUPABASE_URL")!, SK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: SK, Authorization: "Bearer " + SK, "Content-Type": "application/json" };
async function db(path: string, opt: RequestInit = {}) {
  const r = await fetch(SB + "/rest/v1/" + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  if (!r.ok) throw new Error("DB " + r.status + ": " + (await r.text()).slice(0, 200));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const TD: Record<string, string> = { M1: "1min", M15: "15min", H1: "1h", H4: "4h", D1: "1day" };
let E: any = null;
async function engine() {
  if (E) return E;
  Deno.env.set("ENGINE_TEST", "1");               // يمنع serve() بملف المحرك الحالي داخل هذي العملية فقط
  E = await import("../albasha-engine/index.ts");
  return E;
}
Deno.serve(async req => {
  try {
    const auth = req.headers.get("authorization") || "";
    if (!auth.endsWith(SK)) return new Response("forbidden", { status: 403 });
    const cfgRows = await db("config?select=key,value&key=in.(v2_engines,v2_mode,v2_spread,twelve_key,qf_min_rr,qf_max_age_bars,qf_max_active,qf_spread)");
    const cfg: any = {}; for (const r of cfgRows) cfg[r.key] = r.value;
    const engines = JSON.parse(cfg.v2_engines || "{}");
    if (!Object.values(engines).some(Boolean)) return Response.json({ ok: true, idle: "كل محركات v2 مطفية" });
    if ((cfg.v2_mode || "paper") !== "paper") return Response.json({ ok: false, error: "v2 يشتغل بوضع paper فقط" });
    const Eng = await engine(), sym = Eng.SYMS.find((s: any) => s.s === "XAU/USD");
    const q = { qf_min_rr: cfg.qf_min_rr, qf_max_age_bars: cfg.qf_max_age_bars, qf_max_active: "99", qf_spread: cfg.qf_spread, qf_market_only: "1" };
    const bars = async (tf: string, n: number) => {
      const u = `https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=${TD[tf]}&outputsize=${n}&timezone=UTC&apikey=${encodeURIComponent(cfg.twelve_key || "")}`;
      const j = await (await fetch(u)).json(); if (j.status === "error" || !j.values) throw new Error(j.message || "مزوّد الأسعار");
      return j.values.slice().reverse().map((v: any) => ({ time: Math.floor(Date.parse(v.datetime.length <= 10 ? v.datetime + "T00:00:00Z" : v.datetime.replace(" ", "T") + "Z") / 1000), open: +v.open, high: +v.high, low: +v.low, close: +v.close }));
    };
    const cache = async (tf: string) => { const m = await db(`market_cache?select=data&sym=eq.XAU%2FUSD&tf=eq.${tf}`); return m?.[0]?.data?.map((x: number[]) => ({ time: +x[0], open: +x[1], high: +x[2], low: +x[3], close: +x[4] })) ?? null; };
    const analyze = (tf: string, cs: any[]) => Eng.newSignals(sym, cs.slice(-1000), tf).map((g: any) => ({ g, ok: Eng.qualityCheck(g, sym, cs.slice(-1000), tf, q, []).ok })).filter((x: any) => x.ok)
      .map(({ g }: any) => ({ time: g.time, side: g.d > 0 ? 1 : -1, entry: g.plan.entry, sl: g.plan.sl, tps: g.plan.tps.map((t: any) => t.p), type: g.plan.type }));
    const store = {
      open: () => db("v2_paper_signals?select=*&status=eq.open&mode=eq.paper"),
      armed: () => db("v2_paper_signals?select=*&status=eq.armed&mode=eq.paper"),
      insert: (row: any) => db("v2_paper_signals", { method: "POST", body: JSON.stringify([row]) }),
      update: (id: number, p: any) => db("v2_paper_signals?id=eq." + id, { method: "PATCH", body: JSON.stringify(p) }),
      log: (kind: string, info: any) => db("v2_paper_events", { method: "POST", body: JSON.stringify([{ kind, info }]) }),
    };
    const out = await runOnce({ nowS: Math.floor(Date.now() / 1000), cfg: { v2_engines: engines, v2_mode: "paper", v2_spread: parseFloat(cfg.v2_spread) || 0.25 }, bars, cache, analyze, db: store });
    if (out.created.length || out.errors.length || out.skipped.length) await store.log("v2_run", { requests: out.requests, created: out.created.length, tracked: out.tracked, skipped: out.skipped, errors: out.errors });   // سجل بس لما يصير شي (حتى ما يكبر الجدول)
    return Response.json({ ok: true, ...out, created: out.created.length });
  } catch (e) { return Response.json({ ok: false, error: String((e as Error).message || e) }, { status: 500 }); }
});
