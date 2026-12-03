/* VEXORA GLASS: خلفية ثابتة + بارالاكس ناعم على الكمبيوتر فقط */
(function(){
  if(document.querySelector('.vxbg'))return;
  var b=document.createElement('div');b.className='vxbg';b.setAttribute('aria-hidden','true');b.innerHTML='<i></i>';
  (document.body||document.documentElement).insertBefore(b,(document.body||document.documentElement).firstChild);
  var ok=false;try{ok=matchMedia('(min-width:821px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches}catch(e){}
  if(!ok)return;
  var el=b.firstChild,mx=0,my=0,sy=0,tx=0,ty=0,raf=0;
  function loop(){raf=0;tx+=(mx-tx)*.07;ty+=(my+sy-ty)*.07;el.style.setProperty('--px',tx.toFixed(1)+'px');el.style.setProperty('--py',ty.toFixed(1)+'px');if(Math.abs(mx-tx)>.1||Math.abs(my+sy-ty)>.1)raf=requestAnimationFrame(loop)}
  function kick(){if(!raf)raf=requestAnimationFrame(loop)}
  addEventListener('mousemove',function(e){mx=-(e.clientX/innerWidth-.5)*26;my=-(e.clientY/innerHeight-.5)*16;kick()},{passive:true});
  addEventListener('scroll',function(){sy=Math.max(-40,-scrollY*.04);kick()},{passive:true});
})();
