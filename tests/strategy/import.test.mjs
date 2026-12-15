// أداة الاستيراد: الصيغ، تحويل توقيت السيرفر لـ UTC (شتاء/صيف)، حذف التكرار، السبريد. (ملفات صيغة فقط، مو بيانات أسعار)
import { execFileSync } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), tool = path.resolve(here, "../../tools/mt5/import_mt5.mjs");
const run = (f, ...x) => JSON.parse(execFileSync("node", [tool, path.join(here, "fixtures", f), "/tmp/vx_imp.csv", ...x], { encoding: "utf8" }));
let n = 0; const t = (m, f) => { f(); n++; console.log("✓", m); };
t("ملف VexoraExportHistory: GMT+2 شتاءً و +3 صيفاً، والتكرار ينحذف، والسبريد بالسعر", () => {
  const q = run("format_vexora.csv", "--tf", "M5");
  assert.equal(q.format, "vexora"); assert.equal(q.duplicates, 1); assert.equal(q.bars, 6);
  assert.equal(q.firstUTC, "2026-01-05T08:00:00.000Z"); assert.equal(q.lastUTC, "2026-07-06T07:10:00.000Z");
  assert.equal(q.spreadPriceMedian, 0.27); assert.equal(q.offGridBars, 0); assert.equal(q.fullYear, false);
  assert.equal(fs.readFileSync("/tmp/vx_imp.csv", "utf8").split("\n")[0], "1767600000,4000,4001,3999,4000.5,0.27");
});
t("تصدير MT5 الافتراضي (UTF-16 بتبويب)", () => {
  const q = run("format_mt5_utf16.csv", "--tf", "H1", "--point", "0.01");
  assert.equal(q.format, "mt5"); assert.equal(q.bars, 2); assert.equal(q.firstUTC, "2026-01-05T08:00:00.000Z"); assert.equal(q.spreadPriceMedian, 25);
});
t("CSV عام بوقت UTC", () => {
  fs.writeFileSync(path.join(here, "fixtures/.g.csv"), "time,open,high,low,close\n2026-01-05T10:00:00Z,1,2,0.5,1.5\n2026-01-05T11:00:00Z,1.5,2,1,1.2\n");
  const q = run(".g.csv", "--tf", "H1"); fs.unlinkSync(path.join(here, "fixtures/.g.csv"));
  assert.equal(q.format, "generic"); assert.equal(q.firstUTC, "2026-01-05T10:00:00.000Z");
});
console.log(n + " passed");
