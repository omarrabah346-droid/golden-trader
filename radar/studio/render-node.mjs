// VEXORA · رادار السوق · رسم القوالب محلياً (Node): SVG → PNG → WebP. نفس studio.mjs اللي تستخدمه دالة الخادم.
// الاستخدام: node radar/studio/render-node.mjs <مجلد الإخراج>   (يحتاج @resvg/resvg-js و sharp)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import { createRequire } from "node:module";
import { renderSVG, SIZES, TEMPLATES } from "./studio.mjs";
import { pickBackground } from "../core/backgrounds.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), FONT_DIR = path.join(here, "fonts");
const req = createRequire(process.env.RADAR_NODE_MODULES ? pathToFileURL(path.join(process.env.RADAR_NODE_MODULES, "x.js")) : import.meta.url);
const { Resvg } = req("@resvg/resvg-js"); let sharp = null; try { sharp = req("sharp"); } catch (_) {}
const fontFiles = fs.readdirSync(FONT_DIR).filter(f => f.endsWith(".ttf")).map(f => path.join(FONT_DIR, f));
const opts = { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Cairo" } };
export function measure(text, { size, weight }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="${size * 3}"><text x="10" y="${size * 2}" font-family="Cairo" font-weight="${weight}" font-size="${size}">${String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></svg>`;
  const b = new Resvg(svg, opts).getBBox(); return b ? b.width : 0;
}
export function bbox(svg) { const b = new Resvg(svg, opts).getBBox(); return b ? { x: b.x, y: b.y, width: b.width, height: b.height } : null; }
const BG_DIR = path.join(here, "../../media/radar/bg"), bgCache = new Map();
/** يختار خلفية حسب الموضوع ويحمّلها من مكتبة media/radar/bg كـ data URI */
export function bgFor(id, data, key) {
  const b = pickBackground({ template: id, text: data.bgText || [data.title, data.head, data.summary, data.bank, data.quote].filter(Boolean).join(" "), up: data.up ?? null, key: key || id, avoid: data.bgAvoid || [] });
  if (!bgCache.has(b.file)) bgCache.set(b.file, "data:image/jpeg;base64," + fs.readFileSync(path.join(BG_DIR, b.file)).toString("base64"));
  return { href: bgCache.get(b.file), credit: b.credit, id: b.id, cat: b.cat };
}
export async function renderPNG(id, data, size, extra = {}) {
  if (extra.bg === undefined) extra = { ...extra, bg: bgFor(id, data, data.bgKey) };
  const t0 = Date.now(), svg = renderSVG(id, data, size, { measure, bbox, ...extra });
  const png = new Resvg(svg, { ...opts, fitTo: { mode: "original" } }).render().asPng(); const t1 = Date.now();
  const webp = sharp ? await sharp(png).webp({ quality: 86 }).toBuffer() : null;
  return { svg, png, webp, bg_id: extra.bg?.id, ms_svg_png: t1 - t0, ms_webp: Date.now() - t1 };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] || "radar-previews"; fs.mkdirSync(out, { recursive: true });
  const { SAMPLES } = await import("./samples.mjs"); const report = [];
  for (const t of TEMPLATES) for (const size of Object.keys(SIZES)) {
    const r = await renderPNG(t.id, SAMPLES[t.id], size, { channel: "t.me/vexoranews123" });
    const base = path.join(out, `${t.id}_${size}`); fs.writeFileSync(base + ".png", r.png); if (r.webp) fs.writeFileSync(base + ".webp", r.webp);
    report.push({ id: t.id, size, bg: r.bg_id, png_kb: +(r.png.length / 1024).toFixed(1), webp_kb: r.webp ? +(r.webp.length / 1024).toFixed(1) : null, ms: r.ms_svg_png + r.ms_webp });
  }
  fs.writeFileSync(path.join(out, "render_report.json"), JSON.stringify(report, null, 1)); console.table(report);
}
