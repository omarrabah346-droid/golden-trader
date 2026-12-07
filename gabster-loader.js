/* فيكسورا: تحميل مساعد خدمة العملاء Gabster مرة واحدة فقط، بعد اكتمال الصفحة حتى لا يبطّئ الموقع */
(function(){
  if(window.__vxGabster)return;window.__vxGabster=1;
  /* مكان الأيقونة: فوق الشريط السفلي بالموبايل حتى ما تغطي أزراره */
  var st=document.createElement('style');
  st.textContent='@media(max-width:820px){body>div[style*="2147483647"]:not(#gabster-widget-container),gabster-ask-bar{bottom:calc(96px + env(safe-area-inset-bottom,0px))!important}}';
  document.head.appendChild(st);
  function load(){
    if(document.querySelector('script[data-gabster-widget]'))return;
    var s=document.createElement('script');
    s.setAttribute('data-gabster-widget','');
    s.src='https://widget.gabster.ai/loader?cbid=6b16d30aa5cddbc529b40ce1';
    s.setAttribute('data-embed-type','widget');
    s.async=true;
    (document.body||document.documentElement).appendChild(s);
  }
  function later(){
    if('requestIdleCallback' in window)requestIdleCallback(load,{timeout:3000});
    else setTimeout(load,1500);
  }
  if(document.readyState==='complete')later();
  else window.addEventListener('load',later,{once:true});
})();
