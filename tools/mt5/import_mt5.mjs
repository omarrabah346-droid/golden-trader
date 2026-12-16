// VEXORA · استيراد شموع تاريخية (MT5 أو CSV) وتوحيدها + تقرير جودة البيانات
// الصيغ المدعومة:
//   1) ملف VexoraExportHistory.mq5   (#vexora-mt5 ... ثم server_time,open,high,low,close,tick_volume,spread_points)
//   2) تصدير MT5 الافتراضي (Symbols ← Bars ← Export):  <DATE>\t<TIME>\t<OPEN>\t<HIGH>\t<LOW>\t<CLOSE>\t<TICKVOL>\t<VOL>\t<SPREAD>
//   3) CSV عام فيه أعمدة time (أو date) و open/high/low/close  (الوقت: ثواني Unix أو ISO)
// توقيت سيرفر MT5 ← UTC:  --tz eet-us (افتراضي لملفات MT5: GMT+2 شتاءً و +3 من ثاني أحد بمارس لأول أحد بنوفمبر)، أو --tz utc، أو --tz +2
// الاستعمال: node import_mt5.mjs <in.csv> <out.csv> --tf M5 [--tz eet-us] [--point 0.01] [--report out.json]
import fs from "node:fs";
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const [IN, OUT] = a; const TF = { M1: 60, M5: 300, M15: 900, M30: 1800, H1: 3600, H4: 14400, D1: 86400 }[arg("--tf", "")];
if (!IN || !OUT || !TF) { console.error("usage: node import_mt5.mjs <in> <out.csv> --tf M5|H1|... [--tz eet-us|utc|+2] [--point x] [--report r.json]"); process.exit(2); }
let txt = fs.readFileSync(IN); if (txt[0] === 0xff && txt[1] === 0xfe) txt = txt.toString("utf16le"); else txt = txt.toString("utf8");
const lines = txt.replace(/^﻿/, "").split(/\r?\n/).filter(l => l.trim());
const meta = {}; let fmt = "generic", start = 0;
if (lines[0].startsWith("#vexora-mt5")) { fmt = "vexora"; for (const kv of lines[0].split(",").slice(1)) { const [k, ...v] = kv.split("="); meta[k.trim()] = v.join("=").trim(); } start = 2; }
else if (/^<DATE>/i.test(lines[0])) { fmt = "mt5"; start = 1; }
const tzArg = arg("--tz", fmt === "generic" ? "utc" : "eet-us"), point = +arg("--point", meta.point || 0) || 0;
// قاعدة التوقيت الصيفي الأمريكي (اللي يتبعها أغلب بروكرات MT5 بتوقيت GMT+2/+3)
const nthSunday = (y, m, n) => { const d = new Date(Date.UTC(y, m, 1)); const first = (7 - d.getUTCDay()) % 7; return Date.UTC(y, m, 1 + first + 7 * (n - 1)); };
const offsetAt = serverSec => {
  if (tzArg === "utc") return 0;
  if (/^[+-]?\d+(\.\d+)?$/.test(tzArg)) return +tzArg * 3600;
  const y = new Date(serverSec * 1000).getUTCFullYear(), s = nthSunday(y, 2, 2) / 1000 + 2 * 3600, e = nthSunday(y, 10, 1) / 1000 + 2 * 3600;
  return serverSec >= s + 3 * 3600 && serverSec < e + 3 * 3600 ? 3 * 3600 : 2 * 3600;
};
const parseTime = s => { s = s.trim(); if (/^\d{9,11}$/.test(s)) return +s; const t = Date.parse(s.replace(/\./g, "-").replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? "" : "Z")); return isFinite(t) ? Math.floor(t / 1000) : NaN; };
let rows = [], bad = 0;
if (fmt === "generic") {
  const h = lines[0].toLowerCase().split(/[,;\t]/).map(x => x.trim().replace(/[<>"]/g, "")), ix = k => h.findIndex(x => x === k || x.startsWith(k));
  const it = ix("time") >= 0 ? ix("time") : ix("date"), io = ix("open"), ih = ix("high"), il = ix("low"), ic = ix("close"), isp = ix("spread");
  for (const l of lines.slice(1)) { const c = l.split(/[,;\t]/); const t = parseTime(c[it]); rows.push({ s: t, o: +c[io], h: +c[ih], l: +c[il], c: +c[ic], sp: isp >= 0 ? +c[isp] : null }); }
} else if (fmt === "mt5") {
  for (const l of lines.slice(start)) { const c = l.split(/\t|,/); const t = parseTime(c[0] + " " + (c[1] && c[1].includes(":") ? c[1] : "00:00:00")); const off = c[1] && c[1].includes(":") ? 2 : 1;
    rows.push({ s: t, o: +c[off], h: +c[off + 1], l: +c[off + 2], c: +c[off + 3], sp: c[off + 6] != null ? +c[off + 6] : null }); }
} else {
  for (const l of lines.slice(start)) { const c = l.split(","); rows.push({ s: +c[0], o: +c[1], h: +c[2], l: +c[3], c: +c[4], sp: c[6] != null ? +c[6] : null }); }
}
// ← UTC + تنظيف موثّق (ما نخترع شموع)
const q = { format: fmt, tz: tzArg, meta, inputRows: rows.length, badRows: 0, duplicates: 0, outOfOrder: 0, ohlcFixedNone: true, invalidOhlc: 0, zeroRange: 0 };
rows = rows.filter(r => { const ok = isFinite(r.s) && [r.o, r.h, r.l, r.c].every(isFinite) && r.o > 0; if (!ok) q.badRows++; return ok; })
  .map(r => ({ ...r, t: fmt === "generic" ? r.s : r.s - offsetAt(r.s) }));
for (let i = 1; i < rows.length; i++) if (rows[i].t < rows[i - 1].t) q.outOfOrder++;
rows.sort((x, y) => x.t - y.t);
const seen = new Set(); rows = rows.filter(r => { if (seen.has(r.t)) { q.duplicates++; return false; } seen.add(r.t); return true; });
for (const r of rows) { if (r.h < Math.max(r.o, r.c) || r.l > Math.min(r.o, r.c) || r.h < r.l) q.invalidOhlc++; if (r.h === r.l) q.zeroRange++; }
// فجوات: أكثر من 3 شموع، مع استثناء عطلة نهاية الأسبوع (الجمعة 20:00 لحد الأحد 23:59 UTC) للأسواق غير المشفّرة
const weekendGap = (a0, b0) => { const d = new Date(a0 * 1000); return (d.getUTCDay() === 5 && d.getUTCHours() >= 20 || d.getUTCDay() === 6) && b0 - a0 <= 3 * 86400; };
const gaps = []; for (let i = 1; i < rows.length; i++) { const g = rows[i].t - rows[i - 1].t; if (g > 3 * TF && !weekendGap(rows[i - 1].t, rows[i].t)) gaps.push([new Date(rows[i - 1].t * 1000).toISOString(), Math.round(g / TF)]); }
const sp = rows.map(r => r.sp).filter(x => x != null && isFinite(x)).sort((x, y) => x - y), pct = p => sp.length ? sp[Math.floor((sp.length - 1) * p)] : null;
Object.assign(q, { bars: rows.length, firstUTC: rows.length ? new Date(rows[0].t * 1000).toISOString() : null, lastUTC: rows.length ? new Date(rows.at(-1).t * 1000).toISOString() : null,
  days: rows.length ? +((rows.at(-1).t - rows[0].t) / 86400).toFixed(1) : 0, offGridBars: rows.filter(r => r.t % TF !== 0).length,
  gapsOver3Bars: gaps.length, largestGaps: gaps.sort((x, y) => y[1] - x[1]).slice(0, 8),
  spreadPoints: sp.length ? { median: pct(0.5), p95: pct(0.95), max: sp.at(-1) } : null, point: point || null,
  spreadPriceMedian: sp.length && point ? +(pct(0.5) * point).toFixed(6) : null });
q.fullYear = q.days >= 365;
fs.writeFileSync(OUT, rows.map(r => [r.t, r.o, r.h, r.l, r.c, r.sp != null && point ? +(r.sp * point).toFixed(8) : ""].join(",")).join("\n") + "\n");
const rep = arg("--report"); if (rep) fs.writeFileSync(rep, JSON.stringify(q, null, 1));
console.log(JSON.stringify(q, null, 1));
