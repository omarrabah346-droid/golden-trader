/* VEXORA share kit: أزرار مشاركة + بطاقة صورة بشعار فيكسورا ورابط الموقع (يحمل رمز الحملة والشريك إن وُجد).
   لا يرسل أي بيانات لأي سيرفر. كل شي يشتغل داخل متصفح الزائر. */
(function () {
  "use strict";
  var SITE = "https://albashafx.com/";

  function partner() {
    try {
      var p = new URLSearchParams(location.search).get("p");
      if (p && /^[a-z0-9]{4,12}$/i.test(p)) return p.toUpperCase();
      var s = localStorage.getItem("vx_p");
      return s && /^[a-z0-9]{4,12}$/i.test(s) ? s.toUpperCase() : "";
    } catch (e) { return ""; }
  }
  function shareUrl(campaign, path) {
    var u = new URL(path || SITE);
    if (campaign && /^[a-z0-9-]{2,40}$/i.test(campaign)) u.searchParams.set("c", campaign.toLowerCase());
    var p = partner();
    if (p) u.searchParams.set("p", p);
    return u.href;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  var logo = new Image();
  logo.src = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/vx-share\.js.*$/, "") : "/") + "logo-mark.png";

  /* data: {title, big, bigLabel, lines:[..], note, tone:"gold|buy|sell"} */
  function drawCard(data, url) {
    var W = 1080, H = 1350, c = document.createElement("canvas");
    c.width = W; c.height = H;
    var x = c.getContext("2d");
    var g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#14110a"); g.addColorStop(.55, "#0a0a0c"); g.addColorStop(1, "#1a1405");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    var r = x.createRadialGradient(W / 2, 520, 40, W / 2, 520, 620);
    r.addColorStop(0, "rgba(212,175,55,.20)"); r.addColorStop(1, "rgba(212,175,55,0)");
    x.fillStyle = r; x.fillRect(0, 0, W, H);
    x.strokeStyle = "rgba(212,175,55,.55)"; x.lineWidth = 3;
    x.strokeRect(34, 34, W - 68, H - 68);

    x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "alphabetic";
    var F = '"Readex Pro","IBM Plex Sans Arabic","Segoe UI",Tahoma,sans-serif';
    try { x.drawImage(logo, W / 2 - 52, 86, 104, 104); } catch (e) {}
    x.fillStyle = "#D4AF37"; x.font = "700 44px " + F; x.fillText("فيكسورا VEXORA", W / 2, 250);

    x.fillStyle = "#f2f2f3"; x.font = "600 50px " + F;
    wrap(x, data.title || "", W / 2, 360, W - 200, 66, 2);

    var tone = data.tone === "sell" ? "#f0606f" : data.tone === "buy" ? "#34c98e" : "#D4AF37";
    x.fillStyle = tone; x.font = "700 150px " + F; x.direction = "ltr";
    x.fillText(String(data.big == null ? "" : data.big), W / 2, 640);
    x.direction = "rtl";
    x.fillStyle = "#c9c9d1"; x.font = "500 40px " + F;
    x.fillText(data.bigLabel || "", W / 2, 710);

    var y = 810;
    x.font = "500 38px " + F;
    (data.lines || []).slice(0, 5).forEach(function (ln) {
      x.fillStyle = "rgba(255,255,255,.06)"; rr(x, 110, y - 52, W - 220, 78, 18); x.fill();
      x.fillStyle = "#f2f2f3"; x.fillText(ln, W / 2, y);
      y += 92;
    });

    var disp = url.replace(/^https?:\/\//, "").replace(/[?#].*$/, "").replace(/\/$/, ""), fs = 40;
    x.direction = "ltr"; x.fillStyle = "#D4AF37";
    do { x.font = "600 " + fs + "px " + F; fs -= 2; } while (x.measureText(disp).width > W - 160 && fs > 20);
    x.fillText(disp, W / 2, H - 150);
    x.direction = "rtl"; x.fillStyle = "#8d8d96"; x.font = "400 26px " + F;
    x.fillText(data.note || "محتوى تعليمي وليس نصيحة استثمارية. التداول ينطوي على مخاطر عالية.", W / 2, H - 92);
    return c;
  }
  function rr(x, a, b, w, h, r) {
    x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
  }
  function wrap(x, text, cx, y, maxW, lh, maxLines) {
    var words = text.split(" "), line = "", lines = [];
    words.forEach(function (w) {
      var t = line ? line + " " + w : w;
      if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach(function (l, i) { x.fillText(l, cx, y + i * lh); });
  }

  /* opts: {campaign, path, title, getData:()=>({...card...}), text:()=>string} */
  function mount(host, opts) {
    host.innerHTML = "";
    host.classList.add("vxk");
    var url = function () { return shareUrl(opts.campaign, opts.path); };
    var msg = function () { return (typeof opts.text === "function" ? opts.text() : opts.text) || opts.title; };
    var bar = el("div", "vxk-bar");
    var links = [
      ["تيليجرام", function () { return "https://t.me/share/url?url=" + encodeURIComponent(url()) + "&text=" + encodeURIComponent(msg()); }],
      ["واتساب", function () { return "https://wa.me/?text=" + encodeURIComponent(msg() + "\n" + url()); }],
      ["X", function () { return "https://twitter.com/intent/tweet?text=" + encodeURIComponent(msg()) + "&url=" + encodeURIComponent(url()); }],
      ["فيسبوك", function () { return "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url()); }]
    ];
    links.forEach(function (l) {
      var a = el("a", "btn sm", l[0]);
      a.target = "_blank"; a.rel = "noopener noreferrer";
      a.addEventListener("click", function () { a.href = l[1](); });
      a.href = l[1]();
      bar.appendChild(a);
    });
    var copy = el("button", "btn sm", "نسخ الرابط"); copy.type = "button";
    copy.onclick = function () {
      var u = url();
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { flash(copy, "تم النسخ ✓"); }, function () { window.prompt("انسخ الرابط", u); });
    };
    bar.appendChild(copy);
    host.appendChild(bar);

    var cardRow = el("div", "vxk-share");
    var prev = el("div", "vxk-prev");
    var dl = el("button", "btn gold sm", "حمّل بطاقة المشاركة"); dl.type = "button";
    var sh = el("button", "btn sm", "شارك البطاقة"); sh.type = "button";
    function build() { return drawCard(opts.getData(), url()); }
    function show() {
      prev.innerHTML = ""; var c = build(); c.setAttribute("role", "img"); c.setAttribute("aria-label", "بطاقة المشاركة"); prev.appendChild(c); return c;
    }
    dl.onclick = function () {
      var c = show();
      c.toBlob(function (b) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "vexora-" + (opts.campaign || "card") + ".png";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      }, "image/png");
    };
    sh.onclick = function () {
      var c = show();
      c.toBlob(function (b) {
        var f = new File([b], "vexora.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: msg() + "\n" + url() }).catch(function () {});
        else flash(sh, "حمّل البطاقة وشاركها يدوياً");
      }, "image/png");
    };
    var acts = el("div", "vxk-acts"); acts.appendChild(dl); acts.appendChild(sh);
    cardRow.appendChild(acts); cardRow.appendChild(prev); host.appendChild(cardRow);
    return { refresh: show };
  }
  function flash(b, t) { var o = b.textContent; b.textContent = t; setTimeout(function () { b.textContent = o; }, 1800); }

  window.VxCard = { mount: mount, url: shareUrl, drawCard: drawCard };
})();
