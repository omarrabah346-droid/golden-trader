global.window={LANG:"ar"};
// VEXORA signal engine, extracted verbatim from app.js (analyze/planFor/decide/indicators/trackPlan + deps)
const fs=require('fs');
const src=fs.readFileSync(__dirname+'/engine_src.js','utf8');
module.exports=new Function(src+'\nreturn {analyze,planFor,decide,indicators,trackPlan,SYMS,TFS,TH,setSym:(s)=>{S.sym=SYMS.find(x=>x.s===s)},S};')();
