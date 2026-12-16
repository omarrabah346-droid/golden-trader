// VEXORA · معاينة حقيقية على تيليجرام قبل أي نشر: يرسل كل أنواع الرسائل لقناتك التجريبية الخاصة فقط (Reply على رسالة الصفقة).
// التشغيل على جهازك (التوكن يبقى عندك، لا تدزه بأي محادثة):
//   ويندوز PowerShell:  $env:TG_TOKEN="<توكن البوت>"; $env:TG_TEST_CHAT="@قناتك_التجريبية"; node telegram/send_test.mjs
// يرفض إذا TG_TEST_CHAT فارغ، أو إذا TG_OFFICIAL (اختياري) يحتوي نفس القناة.
import { msgSignal, MSG } from "../engine-core/tg-messages.mjs";
const tok = process.env.TG_TOKEN, chat = (process.env.TG_TEST_CHAT || "").trim(), official = (process.env.TG_OFFICIAL || "").split(/[\s,]+/).filter(Boolean);
if (!tok || !chat) { console.error("لازم TG_TOKEN و TG_TEST_CHAT"); process.exit(1); }
if (official.includes(chat)) { console.error("القناة التجريبية هي نفسها قناة رسمية — مرفوض"); process.exit(1); }
async function send(text, reply) {
  const body = { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true };
  if (reply) body.reply_parameters = { message_id: reply, allow_sending_without_reply: true };
  const r = await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json(); if (!j.ok) throw new Error(j.description); await new Promise(r => setTimeout(r, 1200)); return j.result.message_id;
}
const e = +(process.env.TG_SAMPLE_ENTRY || 3300), R = 5, S = (side, tf) => { const d = side === "buy" ? 1 : -1; return { sym: "XAU/USD", side, entry: e, tp1: e + d * R, tp2: e + d * 2 * R, tp3: e + d * 3 * R, sl: e - d * R, tf, dec: 2 }; };
const flows = [["buy", "M15", ["tp1_secure", "tp2", "tp3"]], ["sell", "H1", ["tp1_secure", "be_hit"]], ["buy", "M15", ["sl"]], ["sell", "M15", ["be_alert", "tp1", "tp2", "tp3"]], ["buy", "H1", ["cancel"]]];
for (const [side, tf, ks] of flows) { const id = await send(msgSignal(S(side, tf))); for (const k of ks) await send(MSG[k](), id); }
console.log("تم: انرسلت المعاينة للقناة التجريبية", chat);
