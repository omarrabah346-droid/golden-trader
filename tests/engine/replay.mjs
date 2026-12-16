// VEXORA · إعادة تشغيل المحرك الحقيقي (index.ts) على خط زمني محاكى: قبل وبعد الإصلاح.
// - نفس ملف Edge Function بالضبط، يشتغل بـ Node مع Deno shim.
// - الوقت مزيّف (Date)، و Twelve Data مزيّف: يرجع آخر 1000 شمعة لحظة التشغيل مع الشمعة غير المكتملة (مثل الحقيقي).
// - تيليجرام مزيّف: الرسائل تنحفظ بس، ما ينرسل شي.
// - قاعدة البيانات: PGlite معزولة + PostgREST مبسّط. قبل = تعريفات الإنتاج، بعد = نفسها + Migration 20261215_01.
// الاستعمال: node replay.mjs <old|new> <scenario> [out.json]
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const { PGlite } = await import(pathToFileURL(path.join(ROOT, "tests/db/node_modules/@electric-sql/pglite/dist/index.js")).href);
const C = await import(path.join(ROOT, "engine-core/vx-signal-core.mjs"));
const [, , WHICH = "new", SCEN = "synthetic", OUT] = process.argv;

// ===== الوقت المزيّف =====
const RealDate = Date; let NOW = 0;
class FakeDate extends RealDate { constructor(...a) { if (a.length === 0) super(NOW); else super(...a); } static now() { return NOW; } }
FakeDate.parse = RealDate.parse; FakeDate.UTC = RealDate.UTC;
globalThis.Date = FakeDate;
const realSetTimeout = setTimeout; globalThis.setTimeout = (f, ms, ...a) => realSetTimeout(f, 0, ...a);
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://sb", SUPABASE_SERVICE_ROLE_KEY: "test", ENGINE_TEST: "1" })[k] } };

// ===== البيانات =====
const TF = { M1: 60, M5: 300, M15: 900, H1: 3600, H4: 14400, D1: 86400 };
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function synthM1(p0, dailyVol, start, minutes, seed) {
  const r = rng(seed), s = dailyVol / Math.sqrt(1440), out = []; let p = p0, drift = 0;
  for (let i = 0; i < minutes; i++) {
    if (r() < 0.002) drift = (r() - 0.5) * s * 0.6;
    const o = p, c = o * (1 + drift + gauss(r) * s), h = Math.max(o, c) * (1 + Math.abs(gauss(r)) * s * 0.4), l = Math.min(o, c) * (1 - Math.abs(gauss(r)) * s * 0.4);
    out.push({ time: start + i * 60, open: o, high: h, low: l, close: c }); p = c;
  }
  return out;
}
// شموع فريم tf لحظة nowS: من الشموع الدقيقة (fine) + تاريخ أقدم (hist). الشمعة الأخيرة غير مكتملة.
function makeProvider(fine, fsec, hist = {}, limit = 1000) {
  const f0 = fine[0].time;
  return (tf, nowS) => {
    const T = TF[tf]; if (!T || T < fsec) return null;
    const out = (hist[tf] || []).filter(b => b.time + T <= Math.ceil(f0 / T) * T && b.time < f0);
    const firstB = Math.ceil(f0 / T) * T; let cur = null;
    for (const b of fine) {
      if (b.time < firstB) continue;
      if (b.time > nowS) break;
      let x = b;
      if (b.time + fsec > nowS) { const k = Math.max(0.05, (nowS - b.time) / fsec); const c = b.open + (b.close - b.open) * k;
        x = { time: b.time, open: b.open, close: c, high: Math.max(b.open, c) + (b.high - Math.max(b.open, b.close)) * k, low: Math.min(b.open, c) - (Math.min(b.open, b.close) - b.low) * k }; }
      const bt = Math.floor(x.time / T) * T;
      if (!cur || cur.time !== bt) { cur && out.push(cur); cur = { time: bt, open: x.open, high: x.high, low: x.low, close: x.close }; }
      else { cur.high = Math.max(cur.high, x.high); cur.low = Math.min(cur.low, x.low); cur.close = x.close; }
    }
    cur && out.push(cur);
    return out.slice(-limit);
  };
}
let SC;
const mc = () => JSON.parse(fs.readFileSync(process.env.VX_MARKET_CACHE || "/home/claude/sig/mc.json", "utf8"));
const bars = (m, s, tf) => m.find(x => x.sym === s && x.tf === tf).data.map(x => ({ time: +x[0], open: +x[1], high: +x[2], low: +x[3], close: +x[4] })).sort((a, b) => a.time - b.time);
if (SCEN === "synthetic") {
  const start = Date.UTC(2026, 9, 1) / 1000, days = +(process.env.VX_DAYS || 7), warm = 12;
  const xau = synthM1(4100, 0.011, start, (warm + days) * 1440, 11), btc = synthM1(90000, 0.028, start, (warm + days) * 1440, 22);
  SC = { from: start + warm * 86400, to: start + (warm + days) * 86400, prov: { "XAU/USD": makeProvider(xau, 60), "BTC/USD": makeProvider(btc, 60) }, truth: { "XAU/USD": { M5: makeProvider(xau, 60, {}, Infinity), H1: makeProvider(xau, 60, {}, Infinity) }, "BTC/USD": { M5: makeProvider(btc, 60, {}, Infinity), H1: makeProvider(btc, 60, {}, Infinity) } } };
} else if (SCEN === "historical") {
  // حقيقي: BTC/USD H1 (21-24 نوفمبر، الشموع غير المكتملة مبنية من M5) و XAU/USD M5 + H1 (11-14 ديسمبر)
  const m = mc(), xm5 = bars(m, "XAU/USD", "M5"), bm5 = bars(m, "BTC/USD", "M5");
  const xp = makeProvider(xm5, 300, { H1: bars(m, "XAU/USD", "H1") }), bp = makeProvider(bm5, 300, { H1: bars(m, "BTC/USD", "H1") });
  const xT = makeProvider(xm5, 300, { H1: bars(m, "XAU/USD", "H1") }, Infinity), bT = makeProvider(bm5, 300, { H1: bars(m, "BTC/USD", "H1") }, Infinity);
  SC = { segments: [{ sym: "BTC/USD", from: bm5[0].time + 3600, to: bm5.at(-1).time }, { sym: "XAU/USD", from: xm5[260].time, to: xm5.at(-1).time }],
    prov: { "XAU/USD": xp, "BTC/USD": bp }, truth: { "XAU/USD": { M5: xT, H1: xT }, "BTC/USD": { H1: bT, M5: bT } } };
}

// ===== قاعدة البيانات المعزولة + PostgREST مبسّط =====
const db = new PGlite();
if (process.env.VX_DEBUG) console.error('pglite created');
await db.exec(fs.readFileSync(path.join(ROOT, "tests/db/fixtures/signals_base.sql"), "utf8"));
await db.exec(`create table public.signal_rejections (id bigserial primary key, at timestamptz default now(), signal_id text, sym text, side text, tf text, reasons text[] default '{}');
  create table public.engine_runs (id bigserial primary key, at timestamptz default now(), ok boolean, tf text, syms int, sent int, updates int, rejected int, ms int, note text);
  create table public.econ_events (country text, title text, at timestamptz, impact text);
  alter table public.signals add column if not exists qscore int; alter table public.signals add column if not exists qparts jsonb;`);
if (WHICH === "new") await db.exec(fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261215_01_signal_integrity.sql"), "utf8"));
if (process.env.VX_DEBUG) console.error('schema ok');
const colTypes = {};
for (const r of (await db.query(`select table_name t, column_name c, data_type d from information_schema.columns where table_schema = 'public'`)).rows) (colTypes[r.t] = colTypes[r.t] || {})[r.c] = r.d;
const cfg = { scan_syms: "XAU/USD,BTC/USD", scan_tf: "M5", scan_tf_map: '{"BTC/USD":"H1"}', server_scan: "1", twelve_key: "test", tg_token: "test", tg_chat: "@test",
  qf_on: "1", qf_min_rr: "1.5", qf_max_active: "4", qf_max_age_bars: "3", qf_spread: '{"BTC/USD":25,"XAU/USD":0.27}', news_pause: "0", td_rpm: "600", scan_tz: "Asia/Baghdad", sum_hour: "23", engine_secret: "x" };
for (const [k, v] of Object.entries(cfg)) await db.query(`insert into public.config (key, value) values ($1, $2)`, [k, v]);

function parseFilters(params, t) {
  const w = [], vals = [], add = v => { vals.push(v); return "$" + vals.length; };
  const one = (col, expr) => {
    const m = expr.match(/^(eq|gte|lte|gt|lt|in)\.(.*)$/); if (!m) throw new Error("filter " + expr);
    if (m[1] === "in") return `${col} in (${m[2].replace(/^\(|\)$/g, "").split(",").map(x => add(x)).join(",")})`;
    const op = { eq: "=", gte: ">=", lte: "<=", gt: ">", lt: "<" }[m[1]]; return `${col} ${op} ${add(m[2])}`;
  };
  for (const [k, v] of params) {
    if (["select", "on_conflict", "order", "limit"].includes(k)) continue;
    if (k === "or") { const inner = v.replace(/^\(|\)$/g, ""); const parts = inner.match(/[a-z_]+\.(in\.\([^)]*\)|[a-z]+\.[^,]*)/g);
      w.push("(" + parts.map(p => { const i = p.indexOf("."); return one(p.slice(0, i), p.slice(i + 1)); }).join(" or ") + ")"); }
    else w.push(one(k, v));
  }
  return { where: w.length ? " where " + w.join(" and ") : "", vals };
}
const enc = (t, c, v) => v == null ? null : (colTypes[t]?.[c] === "jsonb" ? JSON.stringify(v) : colTypes[t]?.[c] === "ARRAY" ? v : (typeof v === "object" ? JSON.stringify(v) : v));
async function rest(method, url, headers, body) {
  const u = new URL(url), t = u.pathname.split("/").pop(), P = [...u.searchParams];
  if (method === "GET") {
    const sel = u.searchParams.get("select") || "*", f = parseFilters(P, t);
    return (await db.query(`select ${sel} from public.${t}${f.where}`, f.vals)).rows;
  }
  if (method === "POST") {
    const rows = JSON.parse(body), oc = u.searchParams.get("on_conflict"), pref = headers?.Prefer || "";
    for (const r of rows) {
      const cols = Object.keys(r).filter(c => colTypes[t]?.[c]), vals = cols.map(c => enc(t, c, r[c]));
      let q = `insert into public.${t} (${cols.join(",")}) values (${cols.map((_, i) => "$" + (i + 1)).join(",")})`;
      if (oc) q += /ignore-duplicates/.test(pref) ? ` on conflict (${oc}) do nothing` : ` on conflict (${oc}) do update set ${cols.map(c => `${c} = excluded.${c}`).join(",")}`;
      await db.query(q, vals);
    }
    return null;
  }
  if (method === "PATCH") {
    const r = JSON.parse(body), cols = Object.keys(r).filter(c => colTypes[t]?.[c]), f = parseFilters(P, t);
    const off = f.vals.length, sets = cols.map((c, i) => `${c} = $${off + i + 1}`);
    await db.query(`update public.${t} set ${sets.join(",")}${f.where}`, [...f.vals, ...cols.map(c => enc(t, c, r[c]))]);
    return null;
  }
  throw new Error(method);
}
const TG = []; let tdCalls = 0;
const fmtDT = s => new RealDate(s * 1000).toISOString().slice(0, 19).replace("T", " ");
globalThis.fetch = async (url, opt = {}) => {
  url = String(url); const ok = (o, st = 200) => ({ ok: st < 300, status: st, json: async () => o, text: async () => o == null ? "" : JSON.stringify(o) });
  if (url.startsWith("https://api.twelvedata.com/")) {
    tdCalls++; const u = new URL(url), sym = u.searchParams.get("symbol"), iv = u.searchParams.get("interval");
    const tf = { "5min": "M5", "15min": "M15", "1h": "H1", "4h": "H4", "1day": "D1" }[iv], p = SC.prov[sym];
    const cs = p && p(tf, Math.floor(NOW / 1000));
    if (!cs || cs.length < 250) return ok({ status: "error", message: "no data in replay for " + sym + " " + tf });
    return ok({ status: "ok", values: cs.slice().reverse().map(b => ({ datetime: fmtDT(b.time), open: String(b.open), high: String(b.high), low: String(b.low), close: String(b.close) })) });
  }
  if (url.startsWith("https://api.telegram.org/")) { TG.push({ at: NOW, text: JSON.parse(opt.body).text }); return ok({ ok: true }); }
  if (url.startsWith("http://sb/rest/v1/")) {
    try { return ok(await rest(opt.method || "GET", url, opt.headers, opt.body)); }
    catch (e) { return { ok: false, status: 400, text: async () => String(e.message || e), json: async () => ({}) }; }
  }
  throw new Error("blocked fetch " + url);
};

// ===== تشغيل =====
const file = WHICH === "new" ? "supabase/functions/albasha-engine/index.ts" : "supabase/functions/albasha-engine/ROLLBACK-index.2026-12-15.ts";
const tmp = path.join(here, `.run-${WHICH}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, file), "utf8").replace('from "./vx-signal-core.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(ROOT, "supabase/functions/albasha-engine/vx-signal-core.mjs")).href)}`).replace('from "./tg-messages.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(ROOT, "supabase/functions/albasha-engine/tg-messages.mjs")).href)}`));
const E = await import(pathToFileURL(tmp).href);
if (process.env.VX_DEBUG) console.error('engine loaded', RealDate.now());
const segs = SC.segments || [{ sym: null, from: SC.from, to: SC.to }];
let runs = 0, errs = 0; const t0 = RealDate.now();
for (const sg of segs) {
  if (sg.sym) await db.query(`update public.config set value = $1 where key = 'scan_syms'`, [sg.sym]);
  for (let t = Math.ceil(sg.from / 300) * 300 + 60; t <= sg.to; t += 300) {
    NOW = t * 1000 + 7000;
    const mark = new RealDate(RealDate.now() - 1);
    const r = await E.runOnce({}); runs++; if (r.errors?.length) errs++;
    if (process.env.VX_DEBUG && runs % 20 === 0) console.error(runs, new RealDate(NOW).toISOString().slice(0, 16), RealDate.now() - t0, "ms", JSON.stringify(r).slice(0, 200));
    if (runs >= (+process.env.VX_MAXRUNS || Infinity)) break;
    // created_at / at تنكتب بالوقت الحقيقي (now() بقاعدة البيانات): نرجعها للوقت المزيّف
    await db.query(`update public.signals set created_at = $1 where created_at >= $2`, [new RealDate(NOW).toISOString(), mark.toISOString()]);
    await db.query(`update public.signal_events set at = $1 where at >= $2`, [new RealDate(NOW).toISOString(), mark.toISOString()]);
  }
}
fs.unlinkSync(tmp);

// ===== القياس =====
const q = async s => (await db.query(s)).rows;
const sigs = await q(`select * from public.signals order by sig_time`), pub = sigs.filter(s => s.tg_sent === 1);
const ev = await q(`select signal_id, kind, at, changes from public.signal_events order by id`);
const evBy = {}; for (const e of ev) (evBy[e.signal_id] = evBy[e.signal_id] || []).push(e);
const endS = Math.max(...segs.map(s => s.to)), spread = { "XAU/USD": 0.27, "BTC/USD": 25 };
const tgKind = x => /منطقة الدخول/.test(x) ? "new" : /ملخص اليوم/.test(x) ? "summary" : /الهدف 3|ضربت الوقف|ثم الخروج|ثم الوقف|❌/.test(x) ? "close" : /الهدف/.test(x) ? "tp" : "other";
const tgBy = {}; for (const m of TG) tgBy[tgKind(m.text)] = (tgBy[tgKind(m.text)] || 0) + 1;
const rejBy = {}; for (const r of (await db.query(`select reasons from public.signal_rejections`)).rows) { const k = String((r.reasons || [""])[0]).replace(/[0-9.()%]+/g, "#").slice(0, 60); rejBy[k] = (rejBy[k] || 0) + 1; }
const perSig = {}; for (const m of TG) { const id = (m.text.match(/(XAU|BTC)\/USD/) || [""])[0]; }
const res = { which: WHICH, scenario: SCEN, runs, runsWithErrors: errs, tdCalls, telegram: TG.length, telegramByKind: tgBy, rejections: rejBy, signals: sigs.length, published: pub.length, perSym: {} };
let editsAfterPub = 0, editedSigs = new Set(), flips = 0, formingPub = 0, frozen = 0, openAsWin = 0, dup = 0, mismatch = 0, blocked = 0;
const truthRows = [];
for (const s of pub) {
  const T = TF[s.tf], es = evBy[s.id] || [], pubAt = Date.parse((es.find(e => e.kind === "created" && e.changes.tg_sent === 1) || es.find(e => e.kind === "published") || {}).at || s.created_at) / 1000;
  for (const e of es) if (e.kind === "edited" && Date.parse(e.at) / 1000 >= pubAt) { editsAfterPub++; editedSigs.add(s.id); }
  for (const e of es) if (e.changes?.status && ["open", "win", "loss"].includes(e.changes.status[0]) && e.changes.status[1] === "pending") flips++;
  blocked += es.filter(e => e.kind === "edit_blocked").length;
  if (pubAt < Date.parse(s.sig_time) / 1000 + T) formingPub++;
  if (s.status === "win" && /مفتوحة/.test(s.status_label)) openAsWin++;
  // الحقيقة: نفس المستويات المنشورة (حدث created)، من لحظة النشر، على كل البيانات لحد النهاية
  const c0 = (es.find(e => e.kind === "created") || {}).changes || s;
  const plan = { side: s.side, order_type: s.order_type, entry: +c0.entry, sl: +c0.sl, tp1: +c0.tp1, tp2: +c0.tp2, tp3: +c0.tp3, sig_time: Date.parse(s.sig_time) / 1000, tfSec: T };
  const full = C.closedOnly(SC.truth[s.sym][s.tf](s.tf, endS), T, endS);
  const tr = C.track(plan, full, { spread: spread[s.sym], publishTime: pubAt }), cl = C.classify(tr);
  if ((s.status === "open" || s.status === "pending") && cl.status !== "open" && cl.status !== "pending") frozen++;
  const recClosed = s.status === "win" || s.status === "loss" || s.status === "breakeven";
  const truthClosed = cl.status === "win" || cl.status === "loss" || cl.status === "breakeven";
  if (recClosed !== truthClosed || (recClosed && s.status !== cl.status)) { mismatch++; (res.mismatches = res.mismatches || []).push([s.id, s.status, s.status_label, cl.status, tr.r]); }
  if (process.env.VX_DEBUG) console.error('TRUTH', s.id, s.status, s.status_label, s.order_type, plan.entry, plan.sl, plan.tp1, pubAt, plan.sig_time, full.length, full.at(-1)?.time, tr.state, tr.r);
  truthRows.push({ sym: s.sym, r: tr.r, recR: WHICH === "new" ? (s.r_net == null ? null : Number(s.r_net)) : legacyR(s) });
}
function legacyR(s) { if (s.status === "loss") return -1; if (s.status !== "win") return null; const k = s.best || 1, tp = [s.tp1, s.tp2, s.tp3][k - 1]; return Math.abs(tp - s.entry) / Math.abs(s.entry - s.sl); }
// تكرار: توصية منشورة بنفس الزوج والاتجاه ودخول قريب بينما السابقة لسه فعّالة (حسب الحقيقة)
for (let i = 0; i < pub.length; i++) for (let j = 0; j < i; j++) {
  const a = pub[j], b = pub[i]; if (a.sym !== b.sym || a.side !== b.side) continue;
  const risk = Math.abs(b.entry - b.sl); if (Math.abs(a.entry - b.entry) > 0.5 * risk) continue;
  const aEnd = a.closed_at ? Date.parse(a.closed_at) : Infinity; if (Date.parse(b.sig_time) < aEnd && Date.parse(b.sig_time) > Date.parse(a.sig_time)) { dup++; (res.dups = res.dups || []).push([a.id, a.status, String(a.closed_at), b.id]); break; }
}
Object.assign(res, { editsAfterPublish: editsAfterPub, publishedSignalsEdited: editedSigs.size, statusFlipsToPending: flips, publishedFromFormingCandle: formingPub,
  frozenButActuallyClosed: frozen, openCountedAsWin: openAsWin, duplicatesPublished: dup, recordVsTruthMismatch: mismatch, editBlocked: blocked });
for (const s of [...new Set(pub.map(x => x.sym))]) {
  const a = truthRows.filter(x => x.sym === s);
  res.perSym[s] = { published: a.length, recorded: C.metrics(a.map(x => x.recR)), truth: C.metrics(a.map(x => x.r)) };
}
res.ms = RealDate.now() - t0;
console.log(JSON.stringify(res, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
await db.close(); process.exit(0);
