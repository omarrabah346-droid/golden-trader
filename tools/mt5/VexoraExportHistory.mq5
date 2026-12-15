//+------------------------------------------------------------------+
//| VexoraExportHistory.mq5                                          |
//| يصدّر شموع تاريخية من MT5 إلى CSV لاختبار استراتيجية VEXORA.      |
//| قراءة فقط: ما يفتح صفقات ولا يعدّل أي شي بالحساب.                 |
//| التشغيل: MetaEditor ← File ← New ← Script (أو انسخ الملف لمجلد    |
//|   MQL5\Scripts) ← F7 للترجمة ← اسحبه على أي شارت بـ MT5.           |
//| قبلها: Tools ← Options ← Charts ← Max bars in chart = Unlimited    |
//| الملفات تطلع بـ: File ← Open Data Folder ← MQL5\Files             |
//+------------------------------------------------------------------+
#property script_show_inputs

input string   InpJobs      = "XAUUSD:M5,BTCUSD:H1"; // الرمز:الفريم (حسب أسماء الرموز عند البروكر)
input datetime InpFrom      = D'2025.12.01 00:00';     // من (سنة كاملة على الأقل)
input datetime InpTo        = 0;                       // إلى (0 = الآن)
input int      InpWaitSec   = 60;                      // مهلة تحميل التاريخ من السيرفر لكل رمز

ENUM_TIMEFRAMES TfOf(const string s)
{
   if(s=="M1")  return PERIOD_M1;  if(s=="M5")  return PERIOD_M5;  if(s=="M15") return PERIOD_M15;
   if(s=="M30") return PERIOD_M30; if(s=="H1")  return PERIOD_H1;  if(s=="H4")  return PERIOD_H4;
   if(s=="D1")  return PERIOD_D1;  return PERIOD_CURRENT;
}

bool ExportOne(const string sym, const string tfName)
{
   ENUM_TIMEFRAMES tf = TfOf(tfName);
   if(tf==PERIOD_CURRENT) { PrintFormat("فريم غير معروف: %s", tfName); return false; }
   if(!SymbolSelect(sym, true)) { PrintFormat("الرمز غير موجود عند البروكر: %s", sym); return false; }
   datetime to = (InpTo==0 ? TimeCurrent() : InpTo);
   MqlRates r[]; ArraySetAsSeries(r, false);
   int got = -1;
   // التاريخ ينزل من السيرفر تدريجياً: نعيد الطلب لحد ما يكتمل أو تخلص المهلة
   for(int k=0; k<InpWaitSec; k++)
   {
      ResetLastError();
      got = CopyRates(sym, tf, InpFrom, to, r);
      bool synced = (bool)SeriesInfoInteger(sym, tf, SERIES_SYNCHRONIZED);
      if(got>0 && synced && r[0].time <= InpFrom + PeriodSeconds(tf)*3) break;
      Sleep(1000);
   }
   if(got<=0) { PrintFormat("%s %s: ما نزل تاريخ (خطأ %d)", sym, tfName, GetLastError()); return false; }
   // فرق توقيت السيرفر الحالي عن UTC (للمعلومة فقط؛ أداة الاستيراد تحوّل حسب قاعدة التوقيت الصيفي)
   long offNow = (long)(TimeTradeServer() - TimeGMT());
   string fn = StringFormat("vexora_%s_%s.csv", sym, tfName);
   int h = FileOpen(fn, FILE_WRITE|FILE_CSV|FILE_ANSI, ',');
   if(h==INVALID_HANDLE) { PrintFormat("ما انفتح الملف %s (خطأ %d)", fn, GetLastError()); return false; }
   FileWrite(h, "#vexora-mt5", "symbol="+sym, "tf="+tfName, "server="+AccountInfoString(ACCOUNT_SERVER),
             "company="+AccountInfoString(ACCOUNT_COMPANY), "digits="+IntegerToString((int)SymbolInfoInteger(sym, SYMBOL_DIGITS)),
             "point="+DoubleToString(SymbolInfoDouble(sym, SYMBOL_POINT), 10), "server_utc_offset_now="+IntegerToString(offNow),
             "exported="+TimeToString(TimeGMT(), TIME_DATE|TIME_SECONDS)+"Z");
   FileWrite(h, "server_time", "open", "high", "low", "close", "tick_volume", "spread_points");
   int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   for(int i=0; i<got; i++)
      FileWrite(h, (long)r[i].time, DoubleToString(r[i].open, digits), DoubleToString(r[i].high, digits),
                DoubleToString(r[i].low, digits), DoubleToString(r[i].close, digits), (long)r[i].tick_volume, r[i].spread);
   FileClose(h);
   PrintFormat("✓ %s: %d شمعة من %s إلى %s", fn, got, TimeToString(r[0].time), TimeToString(r[got-1].time));
   return true;
}

void OnStart()
{
   string jobs[]; int n = StringSplit(InpJobs, ',', jobs);
   int ok = 0;
   for(int i=0; i<n; i++)
   {
      string p[]; StringTrimLeft(jobs[i]); StringTrimRight(jobs[i]);
      if(StringSplit(jobs[i], ':', p)!=2) continue;
      if(ExportOne(p[0], p[1])) ok++;
   }
   string msg = StringFormat("VEXORA: انصدّر %d من %d. الملفات بمجلد MQL5\\Files (File ← Open Data Folder).", ok, n);
   Print(msg); Alert(msg);
}
