// نسخة دالة الخادم من النواة والاستوديو لازم تطابق المصدر (radar/core, radar/studio). إذا فشل: شغّل node radar/build-edge.mjs
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath, pathToFileURL } from "node:url"; import assert from "node:assert/strict";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."), F = path.join(ROOT, "supabase/functions/market-radar"), CORE = path.join(ROOT, "radar/core");
assert.equal(fs.readFileSync(path.join(F, "studio.mjs"), "utf8"), fs.readFileSync(path.join(ROOT, "radar/studio/studio.mjs"), "utf8"), "studio.mjs مو مطابق");
const h = crypto.createHash("sha256"); for (const f of fs.readdirSync(CORE).filter(f => f.endsWith(".mjs")).sort()) h.update(f + "\0" + fs.readFileSync(path.join(CORE, f)));
const built = /core-sha256: ([0-9a-f]{16})/.exec(fs.readFileSync(path.join(F, "radar-core.mjs"), "utf8"))?.[1];
assert.equal(built, h.digest("hex").slice(0, 16), "radar-core.mjs مبني من نسخة قديمة من النواة");
const A = await import(pathToFileURL(path.join(CORE, "index.mjs")).href), B = await import(pathToFileURL(path.join(F, "radar-core.mjs")).href);
assert.deepEqual(Object.keys(A).sort(), Object.keys(B).sort()); assert.deepEqual(B.SOURCES, A.SOURCES);
console.log("✓ نسخة الخادم مطابقة للنواة والاستوديو\n1 passed");
