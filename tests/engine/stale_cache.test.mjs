// المتابعة ما تعتمد على كاش قديم (فرع التحقيق): trackable من ملف المحرك نفسه
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "x", ENGINE_TEST: "1" })[k] } };
const tmp = path.join(here, `.engine.${process.pid}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, "supabase/functions/albasha-engine/index.ts"), "utf8").replace('from "./vx-signal-core.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(ROOT, "engine-core/vx-signal-core.mjs")).href)}`).replace('from "./tg-messages.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(ROOT, "engine-core/tg-messages.mjs")).href)}`));
const E = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
const now = 1797000000, H = 3600, bars = lastOpen => Array.from({ length: 50 }, (_, k) => ({ time: lastOpen - (49 - k) * H, open: 1, high: 1, low: 1, close: 1 }));
const cur = now - (now % H);                          // الشمعة الحالية (غير مكتملة) تبدي هنا
assert.equal(E.trackable(bars(cur - H), H, now), true, "آخر شمعة مكتملة = السابقة مباشرة");
assert.equal(E.trackable(bars(cur - 3 * H), H, now), true, "متأخر شمعتين = مقبول");
assert.equal(E.trackable(bars(cur - 4 * H), H, now), false, "متأخر 3 شموع = كاش قديم، المتابعة تتأجل");
assert.equal(E.trackable([], H, now), false);
console.log("4 passed");
