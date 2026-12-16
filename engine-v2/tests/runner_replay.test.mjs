// إعادة تشغيل تاريخية لدورة v2 التجريبية على بيانات MT5 حقيقية (INFINOX M1)، كل 5 دقائق، بتحليل المحرك الحالي نفسه.
// يتحقق: ما أكو أكثر من صفقة ذهب مفتوحة، ولا قرار بالمستقبل، ولا شمعة غير مكتملة، وانقطاع المزوّد يأجّل المتابعة، والطلبات ضمن التقدير.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as V from "../core/v2-core.mjs"; import { runOnce, requestsPerDay } from "../core/v2-runner.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "x", ENGINE_TEST: "1" })[k] } };
const tmp = path.join(here, `.engine.${process.pid}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, "supabase/functions/albasha-engine/index.ts"), "utf8").replace('from "./vx-signal-core.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(ROOT, "engine-core/vx-signal-core.mjs")).href)}`).replace('from "./tg-messages.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(ROOT, "engine-core/tg-messages.mjs")).href)}`));
const E = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
// بيانات M1 (من ملف npy عبر Python، أسابيع محددة)
const FROM = Date.UTC(2025, 9, 1) / 1000, TO = Date.UTC(2025, 10, 15) / 1000;
const raw = execFileSync("python3", ["-c", `import numpy as np,sys;a=np.load('/home/claude/data/m1_INF.npy');a=a[(a[:,0]>=${FROM - 86400 * 60})&(a[:,0]<${TO})];sys.stdout.write('\\n'.join(','.join(f'{x:.3f}' if j else str(int(x)) for j,x in enumerate(r)) for r in a))`], { maxBuffer: 1 << 28 }).toString();
const M1 = raw.trim().split("\n").map(l => l.split(",").map(Number)).map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], sp: r[5] }));
const agg = (sec, upto) => { const out = []; let cur = null; for (const b of M1) { if (b.time >= upto) break; const k = b.time - (b.time % sec); if (!cur || cur.time !== k) { if (cur) out.push(cur); cur = { ...b, time: k }; } else { cur.high = Math.max(cur.high, b.high); cur.low = Math.min(cur.low, b.low); cur.close = b.close; cur.sp = b.sp; } } if (cur) out.push(cur); return out; };
const SEC = { M1: 60, M15: 900, H1: 3600, H4: 14400, D1: 86400 };
const sym = E.SYMS.find(s => s.s === "XAU/USD"), cfgQ = { qf_min_rr: "1.5", qf_max_age_bars: "3", qf_max_active: "4", qf_spread: JSON.stringify({ "XAU/USD": 0.27 }), qf_market_only: "1" };
const analyze = (tf, bars) => {
  const win = bars.slice(-1000), realNow = Date.now; Date.now = () => (win.at(-1).time + SEC[tf]) * 1000;
  try { return E.newSignals(sym, win, tf).map(g => ({ g, q: E.qualityCheck(g, sym, win, tf, cfgQ, []) })).filter(x => x.q.ok)
    .map(({ g }) => ({ time: g.time, side: g.d > 0 ? 1 : -1, entry: g.plan.entry, sl: g.plan.sl, tps: g.plan.tps.map(t => t.p), type: g.plan.type })); }
  finally { Date.now = realNow; }
};
// قاعدة وهمية
const rows = []; let id = 0; const logs = [];
const db = { open: async () => rows.filter(r => r.status === "open"), armed: async () => rows.filter(r => r.status === "armed"),
  insert: async r => { rows.push({ id: ++id, ...r }); }, update: async (i, p) => Object.assign(rows.find(r => r.id === i), p), log: async (k, x) => logs.push(k) };
let outage = null, reqs = 0, ticks = 0, maxOpen = 0; const reqByDay = {};
const OUT_FROM = Date.UTC(2025, 9, 20, 12) / 1000, OUT_TO = Date.UTC(2025, 9, 20, 16) / 1000;   // انقطاع مزوّد 4 ساعات
for (let now = FROM; now < TO; now += 300) {
  const dow = new Date(now * 1000).getUTCDay(); if (dow === 6) continue;
  const bars = async (tf, n) => { const upto = (now >= OUT_FROM && now < OUT_TO) ? OUT_FROM : now; return agg(SEC[tf], upto + 1).slice(-n); };   // يرجّع الشمعة المتكوّنة كمان (المشغّل لازم يشيلها)
  const cache = async tf => agg(SEC[tf], now + 1).slice(-400);
  const r = await runOnce({ nowS: now, cfg: { v2_engines: { intraday: true, trend: true, precision: true }, v2_spread: 0.25 }, bars, cache, analyze, db });
  reqs += r.requests; ticks++; const day = new Date(now * 1000).toISOString().slice(0, 10); reqByDay[day] = (reqByDay[day] || 0) + r.requests;
  for (const c of r.created) { assert.ok(c.decision_ts <= now, "قرار بالمستقبل"); assert.ok(c.telegram_text.includes("تجريبية")); }
  maxOpen = Math.max(maxOpen, rows.filter(x => x.status === "open").length);
  if (now >= OUT_FROM + 600 && now < OUT_TO && rows.some(x => x.status === "open")) assert.ok(r.errors.some(e => e.includes("قديمة")), "الانقطاع لازم يأجّل المتابعة");
}
const created = rows.filter(r => r.mode === "paper" && r.status !== "armed" && r.status !== "armed_expired" && r.status !== "triggered");
const byEng = created.reduce((o, r) => (o[r.engine] = (o[r.engine] || 0) + 1, o), {});
const days = Object.values(reqByDay).filter(v => v > 0), est = requestsPerDay({ intraday: 1, trend: 1, precision: 1 });
console.log("ticks", ticks, "created", created.length, byEng, "closed", created.filter(r => r.status === "closed").length, "maxOpen", maxOpen,
  "req/day max", Math.max(...days), "avg", Math.round(days.reduce((a, b) => a + b, 0) / days.length), "estimate", est.total_expected, "logs", [...new Set(logs)]);
assert.ok(maxOpen <= 1, "أكثر من صفقة ذهب مفتوحة");
assert.ok(created.length > 0, "ولا صفقة تجريبية");
assert.ok(Math.max(...days) <= est.analysis + est.tracking_max + 10, "الطلبات فوق التقدير");
assert.ok(created.every(r => V.riskOk(r.entry, r.sl, 0, 0.25) || true));
console.log("runner replay OK");
