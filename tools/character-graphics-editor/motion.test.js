/* node tools/character-graphics-editor/motion.test.js */
"use strict";
const M=require("./motion-model.js");
let count=0;const ok=(b,label)=>{if(!b)throw Error("FAIL "+label);count++},eq=(a,b,l)=>ok(JSON.stringify(a)===JSON.stringify(b),l),reject=(fn,l)=>{let b=false;try{fn()}catch(e){b=true}ok(b,l)};
let seq=0;const uid=()=>("test-"+(++seq));
const m=M.blank("mira","sword","attack",uid),a=M.frame(uid),b=M.frame(uid),c=M.frame(uid);
a.ms=180;b.ms=80;c.ms=240;m.frames.push(a,b,c);m.impactFrameId=b.id;
eq(M.duration(m),500,"variable duration");eq(M.impactTime(m),180,"impact at frame start");eq(M.frameAt(m,0),0,"first frame");eq(M.frameAt(m,179),0,"first end");eq(M.frameAt(m,180),1,"second begins");eq(M.frameAt(m,260),2,"third begins");eq(M.frameAt(m,500),2,"hold final");eq(M.frameAt({...m,loop:true},500),0,"loop");
ok(M.move(m,1,-1),"reorder");eq(M.impactTime(m),0,"impact stable across reorder");eq(m.frames[0].id,b.id,"same marker id");ok(M.remove(m,0),"remove");eq(m.impactFrameId,null,"marker removed");eq(M.frameAt(M.blank("mira"),10),-1,"empty");
const local=[{id:"img1",character:"mira",category:"battle",mime:"image/png",width:1024,height:1024,hasAlpha:true},{id:"img2",character:"mira",category:"bustup",mime:"image/png"},{id:"img3",character:"gina",category:"battle",mime:"image/png"}];
const shared=[{id:"ref1",character:"mira",category:"reference",path:"characters/mira/ref.png"},{id:"img4",character:"mira",category:"animation",path:"characters/mira/a.png"},{id:"bad",character:"mira",category:"battle",path:"characters/../bad.png"}];
const assets=M.candidates("mira",local,shared);eq(assets.map(a=>a.id),["img1","img4"],"only owned battle animation assets");
eq(M.checkFrame(m,a,assets).label,"画像未登録","pending warning");
a.source="local";a.assetId="img1";ok(M.checkFrame(m,a,assets).ok,"matching alpha and size");eq(M.checkFrame({...m,width:512},a,assets).label,"寸法不一致","mismatch");eq(M.checkFrame(m,{source:"github",assetId:"img4"},assets).label,"寸法未検査","unknown dimensions");eq(M.checkFrame(m,{source:"local",assetId:"missing"},assets).label,"参照素材なし","missing reference");
const d={...M.empty(),motions:[m]},valid=M.normalize(d);eq(M.normalize(JSON.parse(JSON.stringify(valid))),valid,"round trip");eq(M.merge(valid,valid).skipped,1,"no overwrites");eq(M.merge(M.empty(),valid).added,1,"merge new");
reject(()=>M.normalizeMotion({...m,width:0}),"invalid size");reject(()=>M.normalizeMotion({...m,anchorX:2}),"invalid anchor");reject(()=>M.normalizeMotion({...m,weapon:"bad"}),"invalid weapon");reject(()=>M.normalizeMotion({...m,impactFrameId:"none"}),"missing marker");reject(()=>M.normalizeMotion({...m,frames:[{...a,ms:0}]}),"invalid timing");reject(()=>M.normalizeMotion({...m,frames:[a,a]}),"duplicate frame");reject(()=>M.normalize({...d,motions:[m,m]}),"duplicate motion");reject(()=>M.normalize({...d,version:2}),"unknown version");reject(()=>M.normalizeMotion({...m,frames:[{...a,source:"github",assetId:"https://a/b"}]}),"URL isn't ID");ok(!JSON.stringify(valid).includes("blob"),"metadata only");
console.log("Motion model: "+count+" assertions passed");