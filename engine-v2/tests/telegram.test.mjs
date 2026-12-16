// رسالة تيليجرام v2: توضح المحرك والفريم، وتقول تجريبية، وما تعرض التقييم كنسبة نجاح
import assert from "node:assert/strict"; import { telegramText, ENGINES } from "../core/v2-core.mjs";
for (const engine of Object.keys(ENGINES)) {
  const t = telegramText({ engine, side: 1, entry: 4000.123, sl: 3990, tp1: 4010, tp2: 4020, tp3: 4030, score: 64, why: ["اتجاه H4 موافق"], regime: { trend: "up", vol: "normal", liq: "ok", news: true } });
  assert.ok(t.includes(ENGINES[engine].name) && t.includes(ENGINES[engine].tf), "اسم المحرك والفريم");
  assert.ok(t.includes("تجريبية") && t.includes("ليست توصية حقيقية"));
  assert.ok(t.includes("64/100") && t.includes("مو نسبة نجاح") && !/نسبة النجاح المتوقعة|احتمال الربح/.test(t));
  assert.ok(t.includes("4000.12") && t.includes("قرب خبر قوي") && t.includes("ليس نصيحة استثمارية"));
}
console.log("telegram: 3 engines OK");
