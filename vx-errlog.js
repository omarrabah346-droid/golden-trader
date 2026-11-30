/* فيكسورا: مسجّل أخطاء خفيف. يحفظ أي خطأ يصير عند العضو حتى نصلّحه */
(function(){
  var U="https://rczvkpzxkwxzoivyiblo.supabase.co/rest/v1/rpc/log_client_error",K="sb_publishable_S4Huon2QXOIltvxoFIDdXQ_h79LR245",n=0,seen={};
  function uid(){try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){var v=JSON.parse(localStorage.getItem(k));return (v&&(v.user||(v.currentSession||{}).user)||{}).id||null}}}catch(e){}return null}
  function ver(){var s=document.querySelector('script[src*="app.js"],script[src*="academy.js"]');return s?s.getAttribute("src"):""}
  function send(kind,msg,src,stack){
    try{msg=String(msg||"").slice(0,500);if(!msg||n>=6)return;var key=kind+msg;if(seen[key])return;seen[key]=1;n++;
      if(/ResizeObserver loop|Script error\.?$|extension:|chrome-extension|moz-extension/i.test(msg+" "+(src||"")))return;
      fetch(U,{method:"POST",keepalive:true,headers:{"Content-Type":"application/json",apikey:K,Authorization:"Bearer "+K},
        body:JSON.stringify({p:{kind:kind,msg:msg,src:String(src||"").slice(0,300),stack:String(stack||"").slice(0,1500),page:(location.pathname+location.hash).slice(0,200),ver:ver(),uid:uid(),ua:navigator.userAgent.slice(0,250),w:innerWidth,h:innerHeight}})}).catch(function(){});
    }catch(e){}
  }
  window.addEventListener("error",function(e){
    var t=e.target;
    if(t&&t!==window&&(t.tagName==="SCRIPT"||t.tagName==="LINK")){send("load",(t.tagName==="SCRIPT"?"script":"css")+" failed",t.src||t.href,"");return}
    send("js",e.message,(e.filename||"")+":"+(e.lineno||0)+":"+(e.colno||0),e.error&&e.error.stack);
  },true);
  window.addEventListener("unhandledrejection",function(e){var r=e.reason;send("promise",r&&r.message||r,"",r&&r.stack)});
  window.vxLogError=function(msg,extra){send("app",msg,"",extra)};
  window.addEventListener("load",function(){setTimeout(function(){
    var nav=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];
    if(nav&&nav.loadEventEnd>12000)send("slow","page load "+Math.round(nav.loadEventEnd)+"ms","","");
  },0)});
})();
