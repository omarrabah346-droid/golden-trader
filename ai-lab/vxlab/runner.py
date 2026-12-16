"""VEXORA AI LAB · المشغّل. وضع تجريبي فقط: ما يرسل أي رسالة، ما يتصل بـ Supabase ولا بخادم البث، ما ينفّذ أي صفقة.
لكل شمعة مكتملة (M15، و H1 عند رأس الساعة):
  1) يولّد إشارات المحركات بدوال المحرك نفسه (عامل Node).
  2) لكل مسار من المسارات الستة يقرر: نشر / حجب / تخطي (المسار مشغول بصفقة) — ويكتب القرار بالسلسلة **قبل** أي نتيجة.
  3) يتابع الصفقات المنشورة والمحجوبة (المحجوبة كظل للمقارنة) على شموع M1 بنموذج تنفيذ V2، ويكتب النتيجة كسجل لاحق.
بعد انقطاع الجهاز أو الإنترنت أو MT5: يكمل من آخر شمعة معالجة، والقرارات المتأخرة تنعلّم catchup=1 وتنعرض منفصلة."""
import json, time, hashlib, pathlib, traceback, datetime as dt, numpy as np
from .common import LAB, ROOT, DATA, TF_SEC
from . import feats as FT
from .signals import SignalWorker, precision_trigger
from .store import Store
from .sources import SourceDown

RULES_FILE = LAB / "rules" / "lab_rules.v2.json"   # v1 ما اشتغل مباشرة؛ v2 = نفس القواعد + محرك مجمّد داخل ai-lab
PRI = {"precision": 0, "trend": 1, "intraday": 2}
SLIP, COMM, FLOOR = 0.10, 0.07, 0.10
N_M15, N_H1 = 20000, 8000

def sha(p): return hashlib.sha256(open(p, "rb").read().replace(b"\r\n", b"\n")).hexdigest()   # نهايات الأسطر موحّدة (ويندوز/لينكس)
def load_rules(check_code=True):
    R = json.load(open(RULES_FILE, encoding="utf-8")); rh = sha(RULES_FILE)
    if check_code:
        bad = [f for f, hx in R["frozen_files"].items() if sha(ROOT / f) != hx]
        if bad: raise SystemExit("ملفات مجمّدة تغيّرت بعد تثبيت القواعد (لازم نسخة قواعد جديدة v2): " + ", ".join(bad))
    return R, rh

class Lab:
    def __init__(self, source, db_path=None, fm=None, check_code=True, log=print):
        self.R, self.rules_hash = load_rules(check_code); self.src = source; self.log = log
        self.st = Store(db_path or (DATA / "lab.db")); self.sig = SignalWorker(); self.fm = fm
        self.meta = json.load(open(LAB / "models" / "models_meta.json", encoding="utf-8"))
        import xgboost as xgb, lightgbm as lgb
        self.xgb = xgb.XGBClassifier(); self.xgb.load_model(str(LAB / "models" / self.meta["xgb_intraday"]["file"]))
        self.lgb = lgb.Booster(model_file=str(LAB / "models" / self.meta["lgbm_router"]["file"]))
        if not any(r["_kind"] == "genesis" and r.get("rules_hash") == self.rules_hash for r in self.st.rows("genesis")):
            self.st.append("genesis", dict(rules_version=self.R["version"], rules_hash=self.rules_hash, frozen_at=self.R["frozen_at"], models={k: self.meta[k]["sha256"] for k in ("xgb_intraday", "lgbm_router")},
                                           note="بداية مقطع سلسلة بهذه القواعد. أي تعديل على القواعد أو الكود المجمّد = نسخة جديدة ومقطع جديد."))
        self._index()

    # ---------- حالة مشتقة من السلسلة فقط (ما في حالة قابلة للتعديل تأثر على النتائج) ----------
    def _index(self):
        self.dec = {}; self.out = {}; self.armed = []
        for r in self.st.rows():
            if r["_kind"] == "decision": self.dec[r["_hash"]] = r
            elif r["_kind"] == "outcome": self.out[r["decision_hash"]] = r
            elif r["_kind"] == "event" and r.get("type") == "precision_armed": self.armed.append(r)
    def busy(self, track, t):
        for hx, d in self.dec.items():
            if d["track"] != track or d["decision"] != "publish": continue
            o = self.out.get(hx)
            if o is None and d["decision_ts"] <= t: return d                         # مفتوحة
            if o is not None and o.get("exit_t") is not None and d["decision_ts"] <= t <= o["exit_t"]: return d
        return None

    # ---------- الميزات ----------
    def _feat(self, sec, until):
        import features as F, tempfile, os
        bars = self.src.bars(sec, until, N_M15 if sec == 900 else N_H1)
        fd, p = tempfile.mkstemp(suffix=".csv"); os.close(fd)
        np.savetxt(p, bars, delimiter=",", fmt=["%d", "%.3f", "%.3f", "%.3f", "%.3f", "%.4f"])
        try: return F.Feat(p, sec), bars
        finally: os.unlink(p)
    def candidate(self, engine, sig, close_ts, F_, bars):
        i = F_.idx(close_ts); atr = float(F_.atr[i]); c = float(bars[-1, 4]); s0 = max(float(bars[-1, 5]), FLOOR)
        side = sig["side"]; ref = c + s0 + SLIP if side > 0 else c - SLIP
        risk = abs(ref - sig["sl"]); full = s0 + 2 * SLIP + COMM
        tps = sig.get("tps") or [ref + side * risk * k for k in (1, 2, 3)]
        sc, parts, why = F_.score(i, side, ref, sig["sl"], tps[1]); reg = F_.regime(i)
        row = dict(engine=engine, t=int(close_ts), side=side, parts=parts, reg=reg, cost_R=round(full / risk, 4) if risk > 0 else 9.9)
        ok_risk = risk > 0 and side * (ref - sig["sl"]) > 0 and risk >= max(0.3 * atr, 4 * full)
        return dict(engine=engine, key=f"{engine}:{int(close_ts)}", decision_ts=int(close_ts), side=side, entry_ref=round(ref, 2), sl=round(sig["sl"], 2),
                    tps=[round(x, 2) for x in tps] if sig.get("tps") else None, atr=round(atr, 4), score=sc, why=why, regime=reg, row=row,
                    x_base=FT.base_x(row, {F_.sec: F_, 900: F_, 3600: F_}), ok_risk=ok_risk, bars=bars)

    # ---------- قرارات المسارات ----------
    def decide(self, cand, catchup):
        e = cand["engine"]; out = []
        tracks = [t for t in self.R["tracks"] if t["engine"] == e or (t["engine"] == "router" and self.R["router_picks"].get(cand["regime"]["trend"]) == e)]
        fmres = None
        need_fm = any(t["filter"] in ("xgboost", "chronos") for t in tracks)
        if need_fm and cand["ok_risk"] and self.fm is not None:
            seed = int(hashlib.sha256(cand["key"].encode()).hexdigest(), 16) % (2 ** 31)
            fmres, lat = self.fm.forecast(cand["bars"], TF_SEC["M15"] if e != "trend" else 3600, cand["side"], cand["atr"], seed)
            cand["fm_latency"] = lat
        for t in tracks:
            reasons = [f"إشارة {e}: " + "، ".join(cand["why"])] if cand["why"] else [f"إشارة {e}"]
            model = {}
            b = self.busy(t["id"], cand["decision_ts"])
            if not cand["ok_risk"]:
                decision = "skip_risk"; reasons.append("المخاطرة قريبة من الصفر أو الوقف بالجهة الغلط (نفس شرط V2) — ما تنحسب")
            elif b is not None:
                decision = "skip_busy"; reasons.append(f"المسار عنده صفقة مفتوحة من {dt.datetime.fromtimestamp(b['decision_ts'], dt.timezone.utc):%Y-%m-%d %H:%M} UTC (صفقة وحدة بنفس الوقت)")
            elif t["filter"] == "none":
                decision = "publish"; reasons.append("بدون فلتر")
            elif t["filter"] == "chronos":
                if fmres is None: decision = "error"; reasons.append("تنبؤ Chronos غير متاح (النماذج ما انحمّلت)")
                else:
                    d_ = fmres["chronos3"]["dir"]; model = dict(chronos_dir_atr=round(d_, 3), chronos_width_atr=round(fmres["chronos3"]["width"], 3))
                    decision = "publish" if d_ > 0 else "block"
                    reasons.append(f"Chronos يتوقع حركة {d_:+.2f} ATR باتجاه الإشارة خلال {16 if e != 'trend' else 8} شمعة → " + ("يوافق" if d_ > 0 else "يعاكس، تنحجب"))
            elif t["filter"] == "xgboost":
                if fmres is None: decision = "error"; reasons.append("ميزات النماذج الأساسية غير متاحة")
                else:
                    x = np.nan_to_num(np.array([cand["x_base"] + FT.fm_x(fmres)], float), nan=0.0); p = float(self.xgb.predict_proba(x)[0, 1]); thr = self.meta["xgb_intraday"]["threshold"]
                    model = dict(xgb_p=round(p, 4), threshold=round(thr, 4), **{f"{m}_dir": round(fmres[m]["dir"], 3) for m in FT.FMS})
                    decision = "publish" if p >= thr else "block"; reasons.append(f"XGBoost: احتمال {p:.3f} " + ("≥" if p >= thr else "<") + f" العتبة {thr:.3f}")
            elif t["filter"] == "lightgbm":
                x = np.nan_to_num(np.array([cand["x_base"]], float), nan=0.0); p = float(self.lgb.predict(x)[0]); thr = self.meta["lgbm_router"]["threshold"]
                model = dict(lgbm_p=round(p, 4), threshold=round(thr, 4), router_regime=cand["regime"]["trend"])
                reasons.insert(0, f"الموجّه: سوق {cand['regime']['trend']} → محرك {e}")
                decision = "publish" if p >= thr else "block"; reasons.append(f"LightGBM: احتمال {p:.3f} " + ("≥" if p >= thr else "<") + f" العتبة {thr:.3f}")
            body = dict(track=t["id"], engine=e, signal_key=cand["key"], decision_ts=cand["decision_ts"], side=cand["side"], entry_ref=cand["entry_ref"], sl=cand["sl"], tps=cand["tps"],
                        atr=cand["atr"], score=cand["score"], regime=cand["regime"], decision=decision, reasons=reasons, model=model, catchup=bool(catchup),
                        decided_at=int(time.time()), data_last_bar=int(cand["bars"][-1, 0]), rules_hash=self.rules_hash, fm_latency=cand.get("fm_latency"), mode="paper")
            hx = self.st.append("decision", body); body["_hash"] = hx; self.dec[hx] = body; out.append(body)
        return out

    # ---------- معالجة شمعة مكتملة ----------
    def process_close(self, c, catchup=False):
        made = []
        if c % 3600 == 0:
            h1 = self.src.bars(3600, c, 1000)
            if len(h1) and h1[-1, 0] + 3600 == c:
                sigs = [s for s in self.sig.signals("H1", c, h1) if s["ok"]]
                if sigs:
                    self.track(c)                                                   # نتائج كل شي سكر لحد هاي اللحظة قبل القرار
                    F_, bars = self._feat(3600, c)
                    for s in sigs:
                        made += self.decide(self.candidate("trend", s, c, F_, bars), catchup)
                        ev = dict(type="precision_armed", h1_close=int(c), side=s["side"], sl=s["sl"], expires=int(c) + 3600)
                        self.st.append("event", ev); self.armed.append(ev)
        m15 = self.src.bars(900, c, 1000)
        if not len(m15) or m15[-1, 0] + 900 != c: return made           # السوق مسكّر بهذي الشمعة
        cands = []
        sigs = [s for s in self.sig.signals("M15", c, m15) if s["ok"]]
        for a in [a for a in self.armed if a["h1_close"] < c <= a["expires"]]:
            j = precision_trigger(m15, a["h1_close"], a["side"])
            if j is not None and m15[j, 0] + 900 == c:
                cands.append(("precision", dict(side=a["side"], sl=a["sl"], tps=None)))
        cands += [("intraday", s) for s in sigs]
        if cands:
            self.track(c)
            F_, bars = self._feat(900, c)
            for e, s in sorted(cands, key=lambda x: PRI[x[0]]):
                made += self.decide(self.candidate(e, s, c, F_, bars), catchup)
        return made

    # ---------- المتابعة ----------
    def track(self, until):
        import exec_model as X
        pend = [(hx, d) for hx, d in self.dec.items() if d["decision"] in ("publish", "block") and hx not in self.out]
        if not pend: return 0
        t0 = min(d["decision_ts"] for _, d in pend); m1 = self.src.m1(t0 - 4 * 86400, until)   # لازم بيانات قبل لحظة القرار (حارس exec_model)، حتى لو القرار بفترة توقف السوق
        if not len(m1): return 0
        M = X.Market.__new__(X.Market); M.t = m1[:, 0].astype(np.int64); M.o, M.h, M.l, M.c, M.sp = (m1[:, k].copy() for k in range(1, 6))
        n = 0
        for hx, d in pend:
            r = M.trade(d["decision_ts"], d["side"], d["sl"], tps=d["tps"], mode="thirds", atr=d["atr"])
            if r is None: continue                                            # ما زالت مفتوحة
            if "r" in r: body = dict(decision_hash=hx, track=d["track"], r=r["r"], exit_t=r["exit_t"], fill_t=r["fill_t"], fill=round(r["fill"], 2), risk=round(r["risk"], 3), cost_R=r["cost_R"], status="closed")
            else: body = dict(decision_hash=hx, track=d["track"], r=None, exit_t=d["decision_ts"], status=r.get("rejected", "expired"))
            body["recorded_at"] = int(time.time()); body["shadow"] = d["decision"] == "block"
            hy = self.st.append("outcome", body); body["_hash"] = hy; self.out[hx] = body; n += 1
        return n

    # ---------- الحلقة ----------
    def step(self):
        """دورة وحدة: يعالج كل شموع M15 المكتملة اللي ما انعالجت (يشمل الاسترجاع بعد الانقطاع)، ثم المتابعة."""
        now = self.src.now(); last = self.st.get("last_close")
        latest = now - now % 900
        if last is None:
            last = latest - 900; self.st.set("last_close", last)
            self.st.append("event", dict(type="start_fresh", at=now, first_close=latest))
        c = last + 900; made = 0
        while c <= latest:
            catch = (now - c) > 600
            made += len(self.process_close(c, catchup=catch)); self.st.set("last_close", c); c += 900
        self.track(latest)
        self.st.set("heartbeat", dict(at=now, real=int(time.time()), last_close=self.st.get("last_close"), source=self.src.health()))
        return made

def run_forever(lab, poll=20):
    down_since = None
    while True:
        try:
            lab.step()
            if down_since is not None:
                lab.st.append("event", dict(type="source_up", down_from=down_since, up_at=int(time.time()))); down_since = None
            try: lab.st.daily_backup(DATA / "backups")
            except Exception as e: lab.log("backup", e)
            time.sleep(poll)
        except SourceDown as e:
            if down_since is None:
                down_since = int(time.time()); lab.st.append("event", dict(type="source_down", at=down_since, why=str(e)))
            time.sleep(min(300, poll * 3))
        except KeyboardInterrupt: break
        except Exception as e:
            lab.st.append("event", dict(type="error", at=int(time.time()), why=str(e)[:500], tb=traceback.format_exc()[-1500:])); time.sleep(60)
