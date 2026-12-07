// VEXORA · td-proxy — وسيط آمن لـ Twelve Data (Supabase Edge Function)
// السر TWELVE_DATA_KEY يبقى في أسرار الخادم ولا يصل المتصفح أبداً.
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY تُحقن تلقائياً من Supabase.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ORIGINS = ["https://albashafx.com", "https://www.albashafx.com"];
// قائمة بيضاء ثابتة: لا يمكن استعمال الدالة كوسيط مفتوح لأي رمز أو نقطة نهاية أخرى
const SYMBOLS = new Set(["XAU/USD","EUR/USD","GBP/USD","USD/JPY","AUD/USD","USD/CAD","USD/CHF","GBP/JPY","XAG/USD","BTC/USD","ETH/USD"]);
const TTL: Record<string, number> = { "5min": 120, "15min": 300, "30min": 600, "1h": 900, "4h": 1800, "1day": 3600 }; // ثوانٍ
const OUTPUTSIZE = 1000;
const USER_LIMIT_PER_MIN = 20;   // طلبات لكل مستخدم في الدقيقة (حتى لو من الكاش)
const TD_MIN_BUDGET = 7;         // أقل من حد Twelve Data (8/دقيقة) بهامش أمان
const TD_DAY_BUDGET = 760;       // أقل من 800/يوم بهامش أمان

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const KEY = Deno.env.get("TWELVE_DATA_KEY") ?? "";

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, content-type, apikey",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req: Request, body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store", ...extra } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { status: "error", message: "method" }, 405);
  if (!KEY) return json(req, { status: "error", message: "not configured" }, 503);

  // 1) هوية المستخدم من JWT (يُتحقَّق منه عند Supabase Auth)
  const auth = req.headers.get("authorization") ?? "";
  const jwt = auth.replace(/^Bearer\s+/i, "");
  if (!jwt) return json(req, { status: "error", message: "login required" }, 401);
  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return json(req, { status: "error", message: "invalid session" }, 401);
  const uid = u.user.id;

  // 2) صلاحية الاشتراك: عضو معتمد أو مدير (نفس دالة is_member() الموجودة في القاعدة)
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false },
  });
  const { data: ok, error: me } = await userClient.rpc("is_member");
  if (me || ok !== true) return json(req, { status: "error", message: "subscription required" }, 403);

  // 3) التحقق من المدخلات (قائمة بيضاء)
  let body: { symbol?: string; interval?: string } = {};
  try { body = await req.json(); } catch { return json(req, { status: "error", message: "bad request" }, 400); }
  const symbol = String(body.symbol ?? ""), interval = String(body.interval ?? "");
  if (!SYMBOLS.has(symbol) || !(interval in TTL)) return json(req, { status: "error", message: "not allowed" }, 400);

  // 4) تحديد المعدل لكل مستخدم
  const { data: allowed } = await admin.rpc("td_rate_hit", { p_uid: uid, p_limit: USER_LIMIT_PER_MIN });
  if (allowed !== true) return json(req, { status: "error", message: "too many requests" }, 429, { "Retry-After": "30" });

  // 5) الكاش المشترك بين كل المستخدمين
  const k = `${symbol}|${interval}|${OUTPUTSIZE}`;
  const { data: c } = await admin.from("td_cache").select("payload,fetched_at").eq("k", k).maybeSingle();
  const age = c ? (Date.now() - Date.parse(c.fetched_at)) / 1000 : Infinity;
  if (c && age < TTL[interval]) return json(req, { ...c.payload, cached: true, age: Math.round(age) });

  // 6) جلب من Twelve Data فقط ضمن الميزانية؛ وإلا نرجع آخر نسخة محفوظة
  const { data: got } = await admin.rpc("td_budget_take", { p_min: TD_MIN_BUDGET, p_day: TD_DAY_BUDGET });
  if (got !== true) {
    if (c) return json(req, { ...c.payload, cached: true, stale: true, age: Math.round(age) });
    return json(req, { status: "error", message: "run out of API credits, try later" }, 429, { "Retry-After": "60" });
  }
  try {
    const url = new URL("https://api.twelvedata.com/time_series");
    url.search = new URLSearchParams({ symbol, interval, outputsize: String(OUTPUTSIZE), timezone: "UTC", apikey: KEY }).toString();
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    if (j.status === "error" || !Array.isArray(j.values)) {
      const msg = String(j.message ?? "provider error").split(KEY).join("***");
      if (c) return json(req, { ...c.payload, cached: true, stale: true, age: Math.round(age) });
      return json(req, { status: "error", message: msg }, 502);
    }
    const payload = { status: "ok", values: j.values };   // لا نعيد meta ولا أي حقل قد يحتوي المفتاح
    await admin.from("td_cache").upsert({ k, payload, fetched_at: new Date().toISOString() });
    return json(req, { ...payload, cached: false });
  } catch (_e) {
    if (c) return json(req, { ...c.payload, cached: true, stale: true, age: Math.round(age) });
    return json(req, { status: "error", message: "provider unreachable" }, 502);
  }
});
