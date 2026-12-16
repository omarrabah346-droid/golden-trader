// VEXORA · اختبار معزول لسلامة سجل التوصيات (PGlite، بدون أي اتصال بالإنتاج)
// يحمّل: جداول signals/signal_events كما بالإنتاج + signal_audit و on_signal_push الحيين (نسخة 2026-11-23)
// + Migration 20261215_01، ثم يشغّل بيانات الإنتاج المصدّرة (إذا متوفرة محلياً) ويقارن SQL مع engine-core (JS).
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const C = await import(path.join(ROOT, "engine-core/vx-signal-core.mjs"));
const MIG = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261215_01_signal_integrity.sql"), "utf8");
const BASE = fs.readFileSync(path.join(here, "fixtures/signals_base.sql"), "utf8");
const C_TF = { M5: 300, M15: 900, M30: 1800, H1: 3600, H4: 14400, D1: 86400 };
const SIG = process.env.VX_SIGNALS_FULL, MC = process.env.VX_MARKET_CACHE;
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };

async function fresh(withMig = true) {
  const db = new PGlite();
  await db.exec(BASE);
  if (withMig) await db.exec(MIG);
  return db;
}
const q = async (db, sql, p) => (await db.query(sql, p)).rows;
const ins = (db, s) => db.query(`insert into public.signals (id,sym,tf,side,sig_time,entry,sl,tp1,tp2,tp3,order_type,status,status_label,tg_sent)
  values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,coalesce($12,'pending'),coalesce($13,''),$14)`,
  [s.id, s.sym, s.tf, s.side, s.sig_time, s.entry, s.sl, s.tp1, s.tp2, s.tp3, s.order_type, s.status, s.status_label, s.tg_sent]);
const base = { id: "XAU/USD|M5|1", sym: "XAU/USD", tf: "M5", side: "buy", sig_time: "2026-12-01T10:00:00Z", entry: 4000, sl: 3990, tp1: 4010, tp2: 4020, tp3: 4030, order_type: "market", tg_sent: 1 };

await t("(1) قبل الإصلاح: تعديل الوقف بعد النشر يمر (يثبت المشكلة)", async () => {
  const db = await fresh(false); await ins(db, base);
  await db.query(`update public.signals set sl = 3995 where id = $1`, [base.id]);
  assert.equal((await q(db, `select sl from public.signals`))[0].sl, 3995);
});
await t("(1) بعد الإصلاح: التعديل يُرفض والسجل يبقى على المنشور ويتسجّل edit_blocked", async () => {
  const db = await fresh(); await ins(db, base);
  await db.query(`update public.signals set sl = 3995, tp1 = 4050, status = 'open' where id = $1`, [base.id]);
  const r = (await q(db, `select sl, tp1, status from public.signals`))[0];
  assert.equal(r.sl, 3990); assert.equal(r.tp1, 4010); assert.equal(r.status, "open");      // الحالة تتغير، المستويات لا
  const ev = await q(db, `select kind, changes from public.signal_events where kind = 'edit_blocked'`);
  assert.equal(ev.length, 1); assert.deepEqual(Object.keys(ev[0].changes).sort(), ["sl", "tp1"]);
  assert.equal((await q(db, `select count(*)::int c from public.signal_events where kind = 'edited'`))[0].c, 0);
});
await t("(1) قبل النشر التعديل مسموح", async () => {
  const db = await fresh(); await ins(db, { ...base, tg_sent: 0 });
  await db.query(`update public.signals set sl = 3995 where id = $1`, [base.id]);
  assert.equal((await q(db, `select sl from public.signals`))[0].sl, 3995);
});
await t("منع إلغاء النشر ومنع رجوع الصفقة المسكّرة لمفتوحة", async () => {
  const db = await fresh(); await ins(db, { ...base, status: "loss", status_label: "ضربت الوقف" });
  await db.query(`update public.signals set tg_sent = 0, status = 'open' where id = $1`, [base.id]);
  const r = (await q(db, `select tg_sent, status from public.signals`))[0]; assert.equal(r.tg_sent, 1); assert.equal(r.status, "loss");
});
await t("حذف التوصية ممنوع (الحماية الموجودة باقية)", async () => {
  const db = await fresh(); await ins(db, base);
  await db.exec(`set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'`);
  await assert.rejects(db.query(`delete from public.signals`));
});
await t("(3)(4)(5) مخالفات النشر تتسجّل بدون إخفاء التوصية", async () => {
  const db = await fresh();
  const now = Math.floor(Date.now() / 1000), forming = new Date((now - 60) * 1000).toISOString();
  await ins(db, { ...base, id: "a", sig_time: forming });                                  // شمعة لسه مفتوحة + ما أكو market_cache
  await ins(db, { ...base, id: "b", sig_time: forming, entry: 4002 });                     // تكرار لـ a
  const ev = await q(db, `select signal_id, changes->'rules' rules from public.signal_events where kind = 'publish_violation' order by signal_id`);
  assert.deepEqual(ev[0].rules.sort(), ["forming_candle", "stale_data"]);
  assert.ok(ev[1].rules.includes("duplicate"));
  assert.equal((await q(db, `select count(*)::int c from public.signals where tg_sent = 1`))[0].c, 2);   // ما انخفت
});
await t("(6) الإحصائيات: المفتوحة بعد هدف ما تنحسب ربح", async () => {
  const db = await fresh(); await ins(db, { ...base, status: "win", status_label: "الهدف 1 ✓ مفتوحة" });
  assert.equal((await q(db, `select public.vx_sig_r(s) r from public.signals s`))[0].r, null);
});

// ===== بيانات الإنتاج =====
if (SIG && MC && fs.existsSync(SIG) && fs.existsSync(MC)) {
  const sigs = JSON.parse(fs.readFileSync(SIG, "utf8")), mc = JSON.parse(fs.readFileSync(MC, "utf8"));
  const db = await fresh(false);
  for (const m of mc) await db.query(`insert into public.market_cache (sym, tf, data, updated_at) values ($1,$2,$3,$4)`, [m.sym, m.tf, JSON.stringify(m.data), m.updated_at]);
  await db.exec(`insert into public.config (key, value) values ('qf_spread', '{"BTC/USD":25,"ETH/USD":2,"EUR/USD":0.00012,"GBP/USD":0.00016,"USD/JPY":0.016,"XAG/USD":0.03,"XAU/USD":0.27}'), ('qf_max_age_bars','3')`);
  await db.exec(`alter table public.signals disable trigger user`);
  for (const s of sigs) await db.query(`insert into public.signals (id,sym,tf,side,sig_time,pct,entry,lo,hi,sl,tp1,tp2,tp3,order_type,dec,status,status_label,pips,best,tg_sent,created_at,updated_at,qscore)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
    [s.id, s.sym, s.tf, s.side, s.sig_time, s.pct, s.entry, s.lo, s.hi, s.sl, s.tp1, s.tp2, s.tp3, s.order_type, s.dec, s.status, s.status_label, s.pips, s.best, s.tg_sent, s.created_at, s.updated_at, s.qscore]);
  await db.exec(`alter table public.signals enable trigger user`);
  const before = await q(db, `select public.vx_sig_r(s) r, status, status_label, sym from public.signals s where tg_sent = 1`);
  const evBefore = await q(db, `select count(*)::int c from public.signal_events`);
  await db.exec(MIG);
  const bars = {}; for (const m of mc) bars[m.sym + "|" + m.tf] = m.data.map(x => ({ time: +x[0], open: +x[1], high: +x[2], low: +x[3], close: +x[4] })).sort((a, b) => a.time - b.time);
  const SP = { "BTC/USD": 25, "XAU/USD": 0.27, "EUR/USD": 0.00012, "GBP/USD": 0.00016, "USD/JPY": 0.016 };

  await t("(8) المتابع بـ SQL يطابق engine-core (JS) على كل توصية منشورة", async () => {
    let cmp = 0;
    for (const s of sigs.filter(x => x.tg_sent === 1)) {
      for (const tf of [s.tf, "H1"]) {
        const cs = bars[s.sym + "|" + tf]; if (!cs) continue;
        const L = (await q(db, `select (p).side, (p).entry, (p).sl, (p).tp1, (p).tp2, (p).tp3, pt from (select public.vx_pub_levels(g) p,
            extract(epoch from coalesce(g.published_at, (select min(at) from public.signal_events where signal_id = g.id and kind = 'published'),
              (select min(at) from public.signal_events where signal_id = g.id and kind = 'created' and changes->>'tg_sent' = '1'), g.created_at))::bigint pt
            from public.signals g where id = $1) z`, [s.id]))[0];
        const js = C.track({ side: L.side, order_type: s.order_type || "market", entry: L.entry, sl: L.sl, tp1: L.tp1, tp2: L.tp2, tp3: L.tp3, sig_time: Date.parse(s.sig_time) / 1000, tfSec: C_TF[s.tf] }, cs, { spread: SP[s.sym] || 0, fallback: tf !== s.tf, publishTime: Number(L.pt), barSec: C_TF[tf] });
        const sq = (await q(db, `select public.vx_track(public.vx_pub_levels(g), m.data, public.tf_sec(g.tf), $3, 12, $2 <> g.tf, $4, public.tf_sec($2)) r from public.signals g, public.market_cache m where g.id = $1 and m.sym = g.sym and m.tf = $2`, [s.id, tf, SP[s.sym] || 0, Number(L.pt)]))[0].r;
        if (js.state === "pending" && !sq.started) continue;
        assert.equal(sq.state, js.state, s.id + " " + tf); assert.equal(sq.best, js.best, s.id);
        if (js.r != null) assert.ok(Math.abs(Number(sq.r) - js.r) < 0.002, `${s.id} ${sq.r} vs ${js.r}`); else assert.equal(sq.r, null);
        cmp++;
      }
    }
    console.log("    مقارنات متطابقة:", cmp);
    assert.ok(cmp > 30);
  });
  await t("(7) بدون تعارض: إذا المحرك شغّال (الأسعار محدّثة آخر 20 دقيقة) المتابع ما يلمس ولا توصية", async () => {
    await db.exec(`insert into public.config (key, value) values ('tracker_mode','stale_only')`);
    await db.exec(`update public.market_cache set updated_at = now() - interval '2 minutes'`);
    const h0 = (await q(db, `select md5(string_agg(s::text, '|' order by id)) h from public.signals s`))[0].h, e0 = (await q(db, `select count(*)::int c from public.signal_events`))[0].c;
    assert.equal((await q(db, `select public.signal_track() k`))[0].k, 0);
    assert.equal((await q(db, `select md5(string_agg(s::text, '|' order by id)) h from public.signals s`))[0].h, h0);
    assert.equal((await q(db, `select count(*)::int c from public.signal_events`))[0].c, e0);
  });
  await t("(2)(7) المحرك واقف (الأسعار أقدم من 20 دقيقة): المتابع يعالج المتجمدة بأحداث جديدة بدون حذف أو تعديل القديم", async () => {
    await db.exec(`update public.market_cache set updated_at = now() - interval '45 minutes'`);
    const oldEvents = await q(db, `select id, kind, changes::text c from public.signal_events order by id`);
    const k = (await q(db, `select public.signal_track() k`))[0].k;
    const after = await q(db, `select id, status, status_label, r_net, track_tf from public.signals where track_ver is not null order by sig_time`);
    console.log("    تحدّثت:", k); for (const a of after) console.log("     ", a.id.padEnd(24), a.status.padEnd(9), String(a.r_net ?? "").padEnd(7), a.status_label);
    const still = await q(db, `select id, kind, changes::text c from public.signal_events where id <= $1 order by id`, [oldEvents.at(-1)?.id ?? 0]);
    assert.deepEqual(still, oldEvents);
    assert.equal((await q(db, `select count(*)::int c from public.signals`))[0].c, sigs.length);
    const frozen = await q(db, `select count(*)::int c from public.signals where tg_sent = 1 and status in ('pending','open') and updated_at < now() - interval '30 minutes' and track_ver is null`);
    console.log("    بقت بدون معالجة:", frozen[0].c);
  });
  await t("قبل/بعد: الإحصائيات بوحدة R حسب السوق", async () => {
    const after = await q(db, `select public.vx_sig_r(s) r, status, sym from public.signals s where tg_sent = 1`);
    const byTf = await q(db, `select sym, tf, coalesce(track_tf,'—') track_tf, count(*)::int n, round(avg(r_net),3) exp from public.signals where tg_sent = 1 and r_net is not null group by 1,2,3 order by 1,2,3`);
    for (const r of byTf) console.log("     تقييم", r.sym, r.tf, "على", r.track_tf, "عدد", r.n, "متوسط R", r.exp);
    fs.writeFileSync(path.join(here, "results/signal_integrity_after.json"), JSON.stringify(await q(db, `select id, sym, tf, side, sig_time, status, status_label, r_net, track_tf, track_ver, published_at, public.vx_sig_r(s) r from public.signals s where tg_sent = 1 order by sig_time`), null, 1));
    for (const sym of ["XAU/USD", "BTC/USD"]) {
      const b = C.metrics(before.filter(x => x.sym === sym).map(x => x.r == null ? null : Number(x.r)));
      const a = C.metrics(after.filter(x => x.sym === sym).map(x => x.r == null ? null : Number(x.r)));
      console.log("    ", sym, "قبل:", JSON.stringify({ n: b.n, rate: b.rate, exp: b.exp, pf: b.pf }), "بعد:", JSON.stringify({ n: a.n, rate: a.rate, exp: a.exp, pf: a.pf }));
    }
  });
  await t("(4) بعد الترحيل: كل نتيجة معاد بناؤها تاريخياً (وخصوصاً على فريم بديل) تنعرض «تقديرية» بالواجهة", async () => {
    const { createRequire } = await import("node:module"); const req = createRequire(import.meta.url);
    const src = req("../unit/extract.cjs")(path.join(ROOT, "app.js"), ["vxRecordRow", "SYMS", "SPR"], []);
    const vxRecordRow = new Function(src + "; return vxRecordRow;")();
    const rows = await q(db, `select id, sym, tf, side, sig_time, entry, sl, tp1, tp2, tp3, status, status_label, best, pips, r_net, track_tf, track_ver, published_at from public.signals where tg_sent = 1 and r_net is not null`);
    const v = rows.map(r => vxRecordRow({ ...r, r_net: Number(r.r_net) })), alt = v.filter(r => r.track_tf !== r.tf);
    console.log("    معاد بناؤها:", v.length, "· منها على فريم بديل:", alt.length, "· تقديري:", v.filter(r => r.rk === "est").length);
    assert.ok(v.length > 30); assert.ok(alt.length > 0);
    assert.ok(v.every(r => r.rk === "est"), "أكو معاد بناؤها انعرضت حقيقية");
    // المحرك الجديد: نفس الفريم + منشورة بعد الإصدار = حقيقي؛ وإذا كمّل على H1 = تقديري
    const e = { ...rows[0], tf: "M5", r_net: 0.5, track_ver: "engine-2026-12-15.1+core", published_at: "2026-12-16T10:00:00Z" };
    assert.equal(vxRecordRow({ ...e, track_tf: "M5" }).rk, "real");
    assert.equal(vxRecordRow({ ...e, track_tf: "H1" }).rk, "est");
    assert.equal(vxRecordRow({ ...e, track_tf: "M5", published_at: null }).rk, "est");
  });
}
console.log(n + " passed");
