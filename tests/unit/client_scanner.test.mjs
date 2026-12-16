// (8) ماسح الواجهة (app.js الحقيقي) يستعمل نفس النواة: شموع مكتملة بس، والمفتوحة بعد هدف ما تنحسب ربح، ونفس نتيجة المحرك
import { createRequire } from "module"; import path from "path"; import { fileURLToPath } from "url"; import assert from "node:assert/strict";
const require = createRequire(import.meta.url), here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const C = await import(path.join(ROOT, "engine-core/vx-signal-core.mjs"));
// الماسح يفحص "اليوم" بس؛ بالاختبار نوسّعه لكل الشموع حتى تطلع إشارات كافية (السطر الوحيد المعدّل بالنسخة المقتطعة)
const raw = require("./extract.cjs")(path.join(ROOT, "app.js"), ["scanSym", "stInfo", "simulate", "SYMS", "TFS", "SPR", "S"]);
const src = raw.replace("const ds=dayStart(),sigs=[];", "const ds=0,sigs=[];");
assert.notEqual(src, raw);
globalThis.window = { VXCore: C, LANG: "ar" };
const M = new Function("window", src + "\nreturn {scanSym, stInfo, simulate, SYMS, TFS, S};")(globalThis.window);
let n = 0; const t = (name, f) => { f(); n++; console.log("✓", name); };
for (const [s, tf] of [["XAU/USD", "M5"], ["BTC/USD", "H1"], ["EUR/USD", "M15"]]) {
  const sym = M.SYMS.find(x => x.s === s), cs = M.simulate(sym, tf), T = M.TFS[tf].s;
  const nowS = Math.floor(Date.now() / 1000), lastOpen = Math.floor(nowS / T) * T;
  cs.at(-1).time = lastOpen;                                       // آخر شمعة غير مكتملة
  for (let k = cs.length - 2; k >= 0; k--) cs[k].time = cs[k + 1].time - T;
  // نخلي بداية اليوم بعيدة حتى تطلع إشارات كافية
  const r = M.scanSym(sym, cs, tf);
  assert.ok(r.sigs.length >= 5, "إشارات قليلة: " + r.sigs.length);
  t(`${s} ${tf}: ما أكو إشارة من الشمعة غير المكتملة (${r.sigs.length} إشارة)`, () => assert.equal(r.sigs.filter(g => g.time >= lastOpen).length, 0));
  t(`${s} ${tf}: المفتوحة بعد هدف ما تنحسب ربح، والنتيجة نفس النواة`, () => {
    for (const g of r.sigs) {
      const i = M.stInfo(g); assert.ok(!(i.k === "win" && /مفتوحة/.test(i.l)));
      assert.ok(g.tr.cl, "يستعمل النواة");
      const closed = cs.filter(c => c.time + T <= nowS), p = g.plan;
      const ref = C.track({ side: p.d > 0 ? "buy" : "sell", order_type: p.type, entry: p.entry, sl: p.sl, tp1: p.tps[0].p, tp2: p.tps[1].p, tp3: p.tps[2].p, sig_time: g.time, tfSec: T }, closed, { spread: (({ "XAU/USD": 2.7, "EUR/USD": 1.2, "BTC/USD": 25 })[s] || 0) * sym.pip });
      assert.equal(i.k, C.classify(ref).status); assert.equal(g.tr.core.r, ref.r);
    }
  });
}
console.log(n + " passed");
