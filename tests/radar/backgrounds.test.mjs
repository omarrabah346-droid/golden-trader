// اختيار الخلفية حسب الموضوع + المكتبة المرخّصة (كل ملف موجود وله نسبة ورخصة حرة) + الاستوديو الجديد
import assert from "node:assert/strict"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { pickBackground, bgCategory, bgByCat, BG_CATS } from "../../radar/core/backgrounds.mjs";
import { renderSVG, TEMPLATES, SIZES } from "../../radar/studio/studio.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let n = 0; const t = (name, f) => { f(); n++; console.log("✓", name); };
t("كل فئة بيها 4 صور أو أكثر (والأغلب 5+)، وكل ملف موجود بالموقع", () => {
  for (const c of Object.keys(BG_CATS)) { const l = bgByCat(c); assert.ok(l.length >= 4, c + " " + l.length); for (const b of l) assert.ok(fs.existsSync(path.join(ROOT, "media/radar/bg", b.file)), b.file); }
  assert.ok(Object.keys(BG_CATS).filter(c => bgByCat(c).length >= 5).length >= 12);
});
t("الرخص كلها حرة لإعادة الاستخدام (ملكية عامة/CC0/CC BY/CC BY-SA) ولكل صورة صاحب", () => {
  const cr = JSON.parse(fs.readFileSync(path.join(ROOT, "media/radar/bg/credits.json"), "utf8"));
  for (const x of cr) { assert.match(x.license, /^(Public domain|CC0|CC BY(-SA)? [0-9.]+)$/); assert.ok(x.artist && x.page.startsWith("https://commons.wikimedia.org/")); }
});
t("الموضوع يحدد الخلفية: الفيدرالي، المركزي الأوروبي، النفط، البيتكوين، الحرب، التضخم، الوظائف", () => {
  const c = text => bgCategory({ template: "breaking", text });
  assert.equal(c("Fed holds rates, Powell says"), "fed"); assert.equal(c("البنك المركزي الأوروبي يرفع الفائدة"), "ecb"); assert.equal(c("OPEC+ agrees output cut"), "oil");
  assert.equal(c("Bitcoin jumps above 100k"), "crypto"); assert.equal(c("صواريخ إيرانية على إسرائيل"), "war"); assert.equal(c("US CPI rises 0.4%"), "inflation");
  assert.equal(c("Nonfarm payrolls beat"), "jobs"); assert.equal(c("بنك إنجلترا يثبت الفائدة"), "cb"); assert.equal(c("خبر عام"), "breaking");
  assert.equal(bgCategory({ template: "trump", text: "Fed" }), "trump"); assert.equal(bgCategory({ template: "gold_down" }), "gold_down");
});
t("نفس الخبر ياخذ نفس الصورة دائماً، والأخبار المختلفة تتوزع، والمستخدمة مؤخراً تتجنب", () => {
  const a = pickBackground({ template: "fed", text: "FOMC", key: "x1" }), b = pickBackground({ template: "fed", text: "FOMC", key: "x1" });
  assert.equal(a.id, b.id); const ids = new Set(Array.from({ length: 30 }, (_, i) => pickBackground({ template: "fed", text: "FOMC", key: "k" + i }).id)); assert.ok(ids.size >= 4);
  const c = pickBackground({ template: "fed", text: "FOMC", key: "x1", avoid: [a.id] }); assert.notEqual(c.id, a.id);
  assert.match(a.url, /^https:\/\/albashafx\.com\/media\/radar\/bg\/fed_\d\.jpg$/); assert.match(a.credit, /Wikimedia Commons/);
});
const measure = (s, { size }) => String(s).length * size * .5;
t("الاستوديو الجديد: 12 قالب × 3 مقاسات، الصورة والنسبة والشعار والتصنيف والرابط موجودين", () => {
  const { SAMPLES } = { SAMPLES: null };
  for (const tp of TEMPLATES) for (const sz of Object.keys(SIZES)) {
    const d = { title: "عنوان تجريبي", summary: "ملخص.", head: "عنوان", now: 10, prev: 9, series: [1, 2, 3], rows: [], items: [], events: [], options: ["أ", "ب"], n: 1, wins: 1, losses: 0, net: 1, up: 1, down: 0, wait: 0, agreement: 100, decision: "4%", previous: "4%", quote: "نص", net_: 0, change: 1, time: "17/12 16:00 بتوقيت بغداد" };
    const svg = renderSVG(tp.id, d, sz, { measure, bg: { href: "data:image/jpeg;base64,AAAA", credit: "Photo: X · CC0 · Wikimedia Commons" } });
    assert.match(svg, /<image href="data:image\/jpeg/); assert.match(svg, /t\.me\/vexoranews123/); assert.match(svg, /Photo: X/); assert.ok(svg.includes(">السوق<") && svg.includes(">رادار<"));
    assert.ok(!/ذكاء|اصطناعي|AI/.test(svg.replace(/Photo:[^<]*/g, "")), "ما يبين ذكاء صناعي");
  }
});
t("بدون خلفية (فشل تحميل الصورة) القالب يرسم خلفية متجهة وما يوقف", () => { const svg = renderSVG("breaking", { title: "x", summary: "y" }, "square", { measure }); assert.ok(!svg.includes("<image")); assert.match(svg, /url\(#grid\)/); });
console.log(`${n} passed`);
