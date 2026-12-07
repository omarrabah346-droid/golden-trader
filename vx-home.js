/* VEXORA home 3D: يبني واجهة الرئيسية الجديدة. يستعمل أيقونات القائمة الجانبية نفسها وإحصائيات قاعدة البيانات الحقيقية فقط */
(function(){
"use strict";
var SVC=[
 ["deep","app.html#deep","التحليل الذكي","قراءة احترافية لحركة الأسواق"],
 ["ai","app.html#ai","VEXORA AI PRO","تحليل متقدم بالذكاء الاصطناعي"],
 ["scan","app.html#scanner","ماسح الأسواق","اكتشاف الفرص لحظة بلحظة"],
 ["risk","app.html#risk","حارس المخاطر","إدارة رأس المال وحماية حسابك"],
 ["strat","app.html#strategy","بناء الاستراتيجيات","إنشاء واختبار استراتيجياتك"],
 ["cap","#courses","الأكاديمية","دورات ودروس احترافية"],
 ["bars","app.html#trades","التوصيات","فرص مدروسة وقابلة للتنفيذ"],
 ["copy","app.html#copier","ناسخ الصفقات","نسخ استراتيجيات المتداولين"],
 ["wave","#indicators","المؤشرات","مؤشرات فيكسورا الحصرية"],
 ["news","app.html#news","أخبار الأسواق","أخبار وتقويم اقتصادي"],
 ["tool","#tools","أدوات المتداول","أدوات تحليل وحاسبات"],
 ["crown","#plans","الاشتراكات","باقات وجلسات خاصة"]
];
var GL={
 deep:'<path d="M3.5 17.5 9 12l4 3.2L20.5 7"/><path d="M15.5 6.5h5v5"/><path d="M3.5 20.5h17"/>',
 ai:'<rect x="6.5" y="6.5" width="11" height="11" rx="2.6"/><path d="M10 10h4v4h-4z"/><path d="M9.5 3v3.5M14.5 3v3.5M9.5 17.5V21M14.5 17.5V21M3 9.5h3.5M3 14.5h3.5M17.5 9.5H21M17.5 14.5H21"/>',
 scan:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.2"/><path d="M12 12 18 6.5"/><circle cx="12" cy="12" r="1" />',
 risk:'<path d="M12 3 4.8 6v5.6c0 4.4 3 7.7 7.2 9.4 4.2-1.7 7.2-5 7.2-9.4V6z"/><path d="m8.6 12.2 2.5 2.5 4.4-4.9"/>',
 strat:'<rect x="4.5" y="4.5" width="5" height="5" rx="1.2"/><rect x="14.5" y="4.5" width="5" height="5" rx="1.2"/><rect x="9.5" y="14.5" width="5" height="5" rx="1.2"/><path d="M7 9.5V12h10V9.5M12 12v2.5"/>',
 cap:'<path d="M12 4 2.5 9 12 14l9.5-5z"/><path d="M6 11.6v4.2c0 1.5 2.7 2.9 6 2.9s6-1.4 6-2.9v-4.2M21.5 9v5.6"/>',
 bars:'<path d="M5 20v-5M10 20V9.5M15 20v-8M20 20V5"/><path d="M3.5 20.5h17"/>',
 copy:'<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.4"/><path d="M5.5 15.5v-9a2 2 0 0 1 2-2h9"/>',
 wave:'<path d="M3 14.5 7 8.5l4 8 4-10.5 3 6.5 3-2"/><path d="M3.5 20.5h17"/>',
 news:'<path d="M4 5.5h13v12.5a1.5 1.5 0 0 1-1.5 1.5H6A2 2 0 0 1 4 17.5z"/><path d="M17 9.5h3v8a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12.2h7M7 15.4h4"/>',
 tool:'<path d="M14.2 6.8a4.2 4.2 0 0 1 5.4-2.7l-2.6 2.6.9 2.4 2.4.9 2.6-2.6a4.2 4.2 0 0 1-5.5 5.5l-8.5 8.5a2.1 2.1 0 0 1-3-3l8.6-8.6a4.2 4.2 0 0 1-.3-2z"/>',
 crown:'<path d="m3.5 8.5 4.4 4 4.1-7.5 4.1 7.5 4.4-4-1.9 10.5H5.4z"/><path d="M5.6 21h12.8"/>'
};
function gi(k){return '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="17" fill="url(#vhPl)" stroke="url(#vhBv)" stroke-width="1.6"/><path d="M10 6h44a8 8 0 0 1 8 8v4C44 15 20 15 2 20v-6a8 8 0 0 1 8-8z" fill="url(#vhHl)" opacity=".7"/><g transform="translate(14 14) scale(1.5)" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#2a1d04" stroke-width="3.1" transform="translate(0 1.1)">'+GL[k]+'</g><g stroke="url(#vhGd)" stroke-width="2.3">'+GL[k]+'</g><g stroke="#fff8dc" stroke-width=".7" opacity=".7" transform="translate(-.25 -.35)">'+GL[k]+'</g></g></svg>'}
var DEFS='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="vhGd" gradientUnits="userSpaceOnUse" x1="0" y1="14" x2="0" y2="52"><stop offset="0" stop-color="#fff3c4"/><stop offset=".38" stop-color="#ecc255"/><stop offset=".72" stop-color="#a9790e"/><stop offset="1" stop-color="#e3bb55"/></linearGradient><linearGradient id="vhPl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2417"/><stop offset=".5" stop-color="#14120c"/><stop offset="1" stop-color="#0a0907"/></linearGradient><linearGradient id="vhBv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#8c6512"/><stop offset="1" stop-color="#f0c95a"/></linearGradient><linearGradient id="vhHl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs></svg>';


var I={
 pill:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5l2.6 6.9 6.9 2.6-6.9 2.6L12 21.5l-2.6-6.9L2.5 12l6.9-2.6z"/></svg>',
 arrow:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
 play:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M10 8.5l5.5 3.5-5.5 3.5z" fill="currentColor"/></svg>',
 cap:'<path d="M12 4 2.5 9 12 14l9.5-5zM6 11.5v4.2c0 1.4 2.7 2.8 6 2.8s6-1.4 6-2.8v-4.2M21.5 9v5.5"/>',
 bars:'<path d="M5 20V12M12 20V5M19 20v-9"/>',
 bolt:'<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
 shield:'<path d="M12 2.8 4.5 5.8v5.7c0 4.6 3.2 8 7.5 9.7 4.3-1.7 7.5-5.1 7.5-9.7V5.8z"/><path d="m8.8 12 2.4 2.4 4.2-4.6"/>'
};
function ft(p,t){return '<span><i><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg></i>'+t+'</span>'}
var SW=640,SH=400,QUAD=[[146,76],[720,152],[770,420],[212,404]];
function matrix(q){/* homography: مستطيل 640x400 -> رباعي الشاشة داخل الصورة */
 var x0=q[0][0],y0=q[0][1],x1=q[1][0],y1=q[1][1],x2=q[2][0],y2=q[2][1],x3=q[3][0],y3=q[3][1];
 var dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
 var den=dx1*dy2-dx2*dy1,g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den;
 var a=x1-x0+g*x1,b=x3-x0+h*x3,c=x0,d=y1-y0+g*y1,e=y3-y0+h*y3,f=y0;
 a/=SW;d/=SW;g/=SW;b/=SH;e/=SH;h/=SH;
 return "matrix3d("+[a,d,0,g,b,e,0,h,0,0,1,0,c,f,0,1].map(function(n){return n.toFixed(6)}).join(",")+")"}
function chart(){var r=function(s){return function(){s=(s*16807)%2147483647;return(s-1)/2147483646}}(42),y=250,pts=[],c="";
 for(var i=0;i<30;i++){var o=y,d=(r()-.4)*34;y=Math.max(50,Math.min(280,y-d));var hi=Math.min(o,y)-r()*14,lo=Math.max(o,y)+r()*14,up=y<o,x=14+i*17,col=up?"#1fbf80":"#e5414f";
  c+='<path d="M'+x+' '+hi.toFixed(0)+'V'+lo.toFixed(0)+'" stroke="'+col+'" stroke-width="2"/><rect x="'+(x-5)+'" y="'+Math.min(o,y).toFixed(0)+'" width="10" height="'+Math.max(4,Math.abs(o-y)).toFixed(0)+'" rx="1.5" fill="'+col+'"/>';pts.push(x+","+((o+y)/2+8).toFixed(0))}
 return '<svg viewBox="0 0 540 300" preserveAspectRatio="none" aria-hidden="true" style="position:absolute;inset:78px 22px 40px 70px;width:calc(100% - 92px);height:calc(100% - 118px)"><g stroke="rgba(255,255,255,.05)"><path d="M0 60h540M0 130h540M0 200h540M0 270h540"/></g><polyline points="'+pts.join(" ")+'" fill="none" stroke="#d4af37" stroke-width="2" opacity=".85"/>'+c+'</svg>'}
function screen(){return '<div class="vh-sc"><div class="sb"><b>V</b><i></i><i></i><i></i><i></i></div>'+
 '<div class="tp"><strong>VEXORA AI PRO</strong><span class="sy">XAUUSD</span><span>5m</span><span>15m</span><span>1H</span><span>4H</span></div>'+chart()+
 '<div class="ai"><b>VEXORA AI</b><small>تحليل ذكي للسوق</small><u></u><u style="width:72%"></u><u style="width:50%"></u></div><span class="tg">معاينة توضيحية للواجهة</span><div class="gl"></div></div>'}
function html(o){o=o||{};
 var cards=SVC.map(function(s){return '<a class="vh-card rv" href="'+s[1]+'"><span class="ic" aria-hidden="true">'+gi(s[0])+'</span><b>'+s[2]+'</b><small>'+s[3]+'</small></a>'}).join("");
 return '<section class="vh" id="vxHome">'+DEFS+'<div class="vh-floor"></div><div class="vh-aura"></div>'+
 '<div class="vh-wrap"><div class="vh-txt"><span class="vh-pill">'+I.pill+'منصة متكاملة للمتداول العربي</span>'+
 '<h1>الأسواق تتغير.<em>ارتقِ بطريقة تداولك.</em></h1>'+
 '<p class="vh-sub">الذكاء الاصطناعي، التحليل الفني، التعليم وأدوات إدارة المخاطر في منصة واحدة.</p>'+
 '<div class="vh-cta"><a class="vh-btn gold" href="app.html">استكشف المنصة'+I.arrow+'</a>'+(o.watch||'')+(o.reg||'')+'</div>'+
 '<div class="vh-join">'+(o.join||'')+'</div>'+
 '<div class="vh-feats">'+ft(I.cap,"تعليم وتطوير")+ft(I.bars,"تحليل متقدم")+ft(I.bolt,"ذكاء اصطناعي")+ft(I.shield,"أدوات احترافية")+'</div></div>'+
 '<div class="vh-stage"><div class="vh-art" aria-hidden="true"><div class="vh-in"><img src="hero-art.webp" srcset="hero-art-sm.webp 640w, hero-art.webp 1080w" sizes="(max-width:900px) 100vw, 780px" width="1080" height="500" alt="" decoding="async" fetchpriority="high"><div class="vh-sheen"></div><div class="vh-scr" style="transform:'+matrix(QUAD)+'">'+screen()+'</div></div></div></div></div>'+
 '<nav class="vh-svc" aria-label="خدمات المنصة">'+cards+'</nav>'+
 '<div class="vh-stats" id="vhStats"><div></div></div></section>';}
function team(h){return h?'<section class="vh-team" id="team"><h2>فريق فيكسورا</h2><p>الكوتشات المسؤولون عن المحتوى والدروس.</p><div class="vx-coaches">'+h+'</div></section>':""}
function reveal(root){if(!("IntersectionObserver"in window)||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 var host=root.parentNode,els=[].slice.call(root.querySelectorAll(".rv,.vh-stats,.vh-team"));
 [].slice.call(host.children).forEach(function(n){if(n!==root&&n.nodeType===1&&!n.hidden&&n.id!=="v4AHero")els.push(n)});
 document.documentElement.classList.add("vh-rv");var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}})},{threshold:.08,rootMargin:"0px 0px -6% 0px"});
 els.forEach(function(el,i){el.classList.add("rv");el.style.setProperty("--d",((i%6)*60)+"ms");if(el.getBoundingClientRect().top<innerHeight*.9)el.classList.add("in");else io.observe(el)});
 setTimeout(function(){els.forEach(function(el){el.classList.add("in")})},6000)}
function stats(root,base,getPub){var box=root.querySelector("#vhStats>div");
 function draw(items){box.innerHTML=items.map(function(i){return '<div class="it"><b><bdi dir="ltr">'+i[0]+'</bdi></b><span>'+i[1]+'</span></div>'}).join("")}
 var f=function(n){return Number(n||0).toLocaleString("en-US")};
 draw(base);
 if(!getPub)return;Promise.resolve().then(getPub).then(function(r){if(!r)return;
  var it=base.slice();if(r.members!=null)it.push([f(r.members),"عضو بالمنصة"]);if(r.signals!=null)it.push([f(r.signals),"توصية منشورة"]);
  if(r.win_rate!=null)it.push([r.win_rate+"%","نسبة نجاح التوصيات (آخر 90 يوم)"]);if(r.certs!=null)it.push([f(r.certs),"شهادة صادرة"]);draw(it)}).catch(function(){})}
function fit(root){var art=root.querySelector(".vh-art"),inn=root.querySelector(".vh-in");if(!art||!inn)return;
 function f(){var s=art.clientWidth/1080;inn.style.transform="scale("+s+")";art.style.height=(500*s)+"px"}f();
 if("ResizeObserver"in window)new ResizeObserver(f).observe(art);else addEventListener("resize",f)}
function parallax(root){if(matchMedia("(prefers-reduced-motion: reduce)").matches||matchMedia("(pointer:coarse)").matches)return;var art=root.querySelector(".vh-art");
 root.addEventListener("mousemove",function(e){var b=root.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5;art.style.transform="perspective(1400px) rotateY("+(x*5).toFixed(2)+"deg) rotateX("+(-y*3).toFixed(2)+"deg) translate3d("+(x*10).toFixed(1)+"px,"+(y*6).toFixed(1)+"px,0)"});
 root.addEventListener("mouseleave",function(){art.style.transform=""})}
function init(o){o=o||{};var root=document.getElementById("vxHome");if(!root)return;fit(root);parallax(root);reveal(root);stats(root,o.base||[],o.pub)}
(function(){function d(){if(document.getElementById("vhGs"))return;var e=document.createElement("div");e.style.cssText="position:absolute;width:0;height:0;overflow:hidden";e.innerHTML='<svg width="0" height="0" aria-hidden="true"><defs><linearGradient id="vhGs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#e6bb4a"/><stop offset="1" stop-color="#a9790e"/></linearGradient></defs></svg>';document.body.appendChild(e)}
 if(document.body)d();else document.addEventListener("DOMContentLoaded",d)})();
window.VXHOME={html:html,team:team,init:init};
})();
