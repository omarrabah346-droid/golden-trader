// VEXORA AI LAB · عامل توليد الإشارات: نفس دوال المحرك الحالي (newSignals + qualityCheck) بنفس إعدادات اختبار V2
// (year_bt.mjs: نافذة 1000 شمعة مكتملة، qf_min_rr 1.5، أوامر سوق فقط). ما يرسل شي ولا يتصل بأي جهة: يقرأ سطر JSON من stdin ويكتب سطر JSON.
// الطلب: {"tf":"M15"|"H1","close_ts":<إغلاق آخر شمعة>,"bars":[[t,o,h,l,c,sp],...]}  ← آخر شمعة = الشمعة اللي سكرت عند close_ts
import fs from "node:fs"; import path from "node:path"; import readline from "node:readline"; import { fileURLToPath, pathToFileURL } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..");
// بيئة وهمية بدون أي اتصال: ENGINE_TEST يمنع تشغيل الخادم، والعنوان وهمي وما ينطلب أبداً (نفس year_bt.mjs)
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "x", ENGINE_TEST: "1" })[k] } };
const tmp = path.join(here, `.engine.${process.pid}.mjs`);
// نسخة مجمّدة من المحرك (لحظة تثبيت قواعد المختبر) — مستقلة عن أي تعديل لاحق على محرك الإنتاج
fs.writeFileSync(tmp, fs.readFileSync(path.join(here, "vendor/engine/index.ts"), "utf8").replace('from "./vx-signal-core.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(here, "vendor/engine/vx-signal-core.mjs")).href)}`));
const E = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
const sym = E.SYMS.find(s => s.s === "XAU/USD");
const cfg = { qf_min_rr: "1.5", qf_max_age_bars: "3", qf_max_active: "4", qf_spread: JSON.stringify({ "XAU/USD": 0.27 }), qf_market_only: "1" };
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
process.stdout.write(JSON.stringify({ ready: true }) + "\n");
for await (const line of rl) {
  let out;
  try {
    const q = JSON.parse(line), T = E.TFS[q.tf].s;
    const win = q.bars.slice(-1000).map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] }));
    const last = win.at(-1);
    if (last.time + T !== q.close_ts) throw new Error("آخر شمعة لا تطابق لحظة الإغلاق");
    const gs = E.newSignals(sym, win, q.tf).filter(g => g.time === last.time);
    const sigs = [];
    for (const g of gs) {
      const realNow = Date.now; Date.now = () => q.close_ts * 1000;
      let ok; try { ok = E.qualityCheck(g, sym, win, q.tf, cfg, []); } finally { Date.now = realNow; }
      const p = g.plan;
      sigs.push({ time: g.time, side: g.d > 0 ? 1 : -1, type: p.type, entry: p.entry, sl: p.sl, tps: p.tps.map(x => x.p), ok: ok.ok && p.type === "market", why: ok.why || [] });
    }
    out = { ok: true, signals: sigs };
  } catch (e) { out = { ok: false, error: String(e && e.message || e) }; }
  process.stdout.write(JSON.stringify(out) + "\n");
}
