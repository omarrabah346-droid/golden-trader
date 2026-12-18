// يبني نسخة دالة الخادم من النواة: radar/core → supabase/functions/market-radar/radar-core.mjs (ملف واحد)، و studio.mjs كما هو.
// الاستخدام: node radar/build-edge.mjs   (يحتاج esbuild؛ RADAR_NODE_MODULES لمكان التثبيت)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, ".."), OUT = path.join(ROOT, "supabase/functions/market-radar");
const req = createRequire(process.env.RADAR_NODE_MODULES ? pathToFileURL(path.join(process.env.RADAR_NODE_MODULES, "x.js")) : import.meta.url);
const esbuild = req("esbuild");
import crypto from "node:crypto";
export const coreHash = () => { const h = crypto.createHash("sha256"); for (const f of fs.readdirSync(path.join(here, "core")).filter(f => f.endsWith(".mjs")).sort()) h.update(f + "\0" + fs.readFileSync(path.join(here, "core", f))); return h.digest("hex").slice(0, 16); };
await esbuild.build({ entryPoints: [path.join(here, "core/index.mjs")], bundle: true, format: "esm", platform: "neutral", outfile: path.join(OUT, "radar-core.mjs"),
  banner: { js: `// نسخة مبنية تلقائياً من radar/core بـ radar/build-edge.mjs — لا تعدّلها يدوياً\n// core-sha256: ${coreHash()}` }, legalComments: "none" });
fs.copyFileSync(path.join(here, "studio/studio.mjs"), path.join(OUT, "studio.mjs"));
console.log("built", fs.statSync(path.join(OUT, "radar-core.mjs")).size, "bytes");
// نسخة المتصفح للوحة المالك: معاينة صورة المنشور قبل النشر (نفس الاستوديو + اختيار الخلفية). تنخدم من media/radar
fs.writeFileSync(path.join(here, ".preview-entry.mjs"), `export { renderSVG, TEMPLATES, SIZES } from "./studio/studio.mjs";\nexport { pickBackground } from "./core/backgrounds.mjs";\n`);
await esbuild.build({ entryPoints: [path.join(here, ".preview-entry.mjs")], bundle: true, format: "esm", platform: "browser", minify: true, outfile: path.join(ROOT, "media/radar/radar-preview.mjs"),
  banner: { js: `// VEXORA · رادار السوق · معاينة الصور بالمتصفح (مبنية تلقائياً من radar/ — لا تعدّلها يدوياً)` }, legalComments: "none" });
fs.unlinkSync(path.join(here, ".preview-entry.mjs"));
console.log("preview", fs.statSync(path.join(ROOT, "media/radar/radar-preview.mjs")).size, "bytes");
