// نسخة JS (الخادم والواجهة) لازم تعطي نفس التقييم وحالة السوق مثل نسخة Python (البحث)
import fs from "node:fs"; import assert from "node:assert/strict"; import * as V from "../core/v2-core.mjs";
const [csv, dump] = process.argv.slice(2);
const b = fs.readFileSync(csv, "utf8").trim().split("\n").map(l => l.split(",").map(Number)).map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], sp: r[5] }));
const F = V.features(b, 3600), S = JSON.parse(fs.readFileSync(dump, "utf8")); let bad = 0;
for (const s of S) {
  const j = V.score(F, s.i, s.side, s.e, s.sl, s.tp2), rg = V.regime(F, s.i);
  if (j.score !== s.score || JSON.stringify(rg) !== JSON.stringify(s.regime) || Math.abs(F.atr[s.i] - s.atr) > 1e-6) { bad++; if (bad < 4) console.log("mismatch", s.i, j.score, s.score, j.parts, s.parts, rg, s.regime); }
}
assert.equal(bad, 0); console.log("parity", S.length, "samples OK");
