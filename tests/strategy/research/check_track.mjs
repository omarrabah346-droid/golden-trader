// يتأكد إن محاكاة lab.py تطابق engine-core track() (إدارة الأثلاث) على نفس الشموع والخطط
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), C = await import(path.join(here, "../../../engine-core/vx-signal-core.mjs"));
const [csv, plans] = [process.argv[2], JSON.parse(fs.readFileSync(process.argv[3], "utf8"))];
const cs = fs.readFileSync(csv, "utf8").trim().split("\n").map(l => l.split(",").map(Number)).map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] }));
const out = plans.map(p => { const o = cs[p.i + 1].open, d = p.side, r0 = Math.abs(o - p.sl);
  const plan = { side: d > 0 ? "buy" : "sell", order_type: "market", entry: o, sl: p.sl, tp1: o + d * r0, tp2: o + d * 2 * r0, tp3: o + d * 3 * r0, sig_time: cs[p.i].time, tfSec: p.tf };
  const t = C.track(plan, cs.slice(p.i + 1, p.i + 2001), { spread: p.cost, fallback: false }); return t.state === "closed" ? t.r : null; });
console.log(JSON.stringify(out));
