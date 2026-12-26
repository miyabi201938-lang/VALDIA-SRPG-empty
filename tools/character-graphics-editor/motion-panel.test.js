/* DOM mock only, not actual browser rendering. node tools/character-graphics-editor/motion-panel.test.js */
"use strict";
const fs=require("node:fs"),path=require("node:path"),M=require("./motion-model.js"),S=require("./motion-storage.js");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8"),js=fs.readFileSync(path.join(__dirname,"motion-panel.js"),"utf8");
class Node{
 constructor(tag="div"){this.tagName=tag;this.children=[];this.style={};this._value=undefined;this.checked=false;this.hidden=false;this.textContent=""}
 get value(){return this._value??(this.tagName==="select"?this.children[0]?.value??"":"")}
 set value(v){this._value=String(v)}
 insertBefore(el,before){const i=this.children.indexOf(before);this.children.splice(i<0?this.children.length:i,0,el)}
 append(...a){this.children.push(...a)}
 replaceChildren(...a){this.children=a;if(this.tagName==="select")this._value=undefined}
 querySelector(sel){return ids[sel.slice(1)]}
 closest(sel){if(sel!=="label")throw Error("Unexpected container "+sel);return {after(label){for(const field of label.children)if(field.id)ids[field.id]=field}}}
 removeAttribute(k){delete this[k]}
 getAttribute(k){return this[k]??null}
 click(){return this.onclick?.()}
}
const ids={};for(const m of html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\bid="([^"]+)"/g))ids[m[2]]=new Node(m[1]);
const $=id=>{if(!ids[id])throw Error("Missing "+id);return ids[id]};
async function test(){
 const store=new Map(),window={ValdiaMotionModel:M,ValdiaMotionStorage:S,addEventListener(){}},document={getElementById:$,createElement:tag=>new Node(tag),addEventListener(){},hidden:false};
 let tick=0,seq=0;const rafs=new Map(),raf=f=>{rafs.set(++seq,f);return seq},cancel=id=>rafs.delete(id);
 let exported="";class TestBlob{constructor(parts){this.parts=parts}}
 const url={createObjectURL:o=>{if(o instanceof TestBlob)exported=o.parts.join("");return "blob:mock"},revokeObjectURL(){}};
 const local=[{id:"frame-a",character:"mira",category:"battle",mime:"image/png",name:"A",width:1024,height:1024,hasAlpha:true,blob:new TestBlob([])}];
 new Function("window","document","localStorage","confirm","requestAnimationFrame","cancelAnimationFrame","performance","URL","Blob","setTimeout",js)(window,document,{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},()=>true,raf,cancel,{now:()=>tick},url,TestBlob,f=>f());
 $("motionSpeed").value="1";
 const sharedMotion=M.blank("mira","sword","attack",()=>"shared-mira-attack");sharedMotion.frames=[{...M.frame(()=>"shared-frame-1"),source:"github",assetId:"shared-image"}];const sharedIndex={...S.empty(),entries:[{status:"ready",motion:sharedMotion}]};const sharedImages={schema:"valdia-github-character-library",version:1,mode:"read-only",assets:[{id:"shared-image",character:"mira",category:"battle",path:"characters/mira/battle/attack.png",width:1024,height:1024,hasAlpha:true}]};let fetchCount=0;
 const api=window.ValdiaMotionPanel.mount({fetch:async u=>{fetchCount++;return {ok:true,json:async()=>u.endsWith("motion-index.json")?sharedIndex:sharedImages}},characters:()=>[{id:"mira",name:"ミラ"},{id:"gina",name:"ジーナ"}],selected:()=>"mira",local:async()=>local,shared:()=>[]});
 await api.refreshAssets();
 let count=0;function ok(v,l){if(!v)throw Error("FAIL "+l);count++}
 ok($("motionCharacter").value==="mira","initial character");ok($("motionFrames").children.length===0,"empty draft");
 $("motionAdd").click();$("motionAdd").click();ok($("motionFrames").children.length===2,"placeholder frames");
 const first=$("motionFrames").children[0],second=$("motionFrames").children[1];
 first.children[0].click();const firstMs=$("motionFrames").children[0].children[2];firstMs.value="180";firstMs.onchange();
 const secondMs=$("motionFrames").children[1].children[2];secondMs.value="80";secondMs.onchange();$("motionFrames").children[1].children[0].click();
 $("motionImpact").click();ok($("motionDuration").textContent.includes("命中 180ms"),"impact offset");
 $("motionUp").click();ok($("motionDuration").textContent.includes("命中 0ms"),"impact stays on reorder");
 let selection=$("motionFrames").children[0].children[1];selection.value="local:frame-a";selection.onchange();
 ok($("motionFrames").children[0].children[3].textContent==="寸法・透過一致","reuse asset by ID");
 $("motionPose").value="attack";$("motionPose").onchange();$("motionName").value="テスト攻撃";$("motionName").onchange();
 $("motionSave").click();const saved=JSON.parse(store.get("valdia-character-motion-library-v1"));ok(saved.motions.length===1,"saved");ok(saved.motions[0].frames[0].assetId==="frame-a","asset ID saved");ok(saved.motions[0].frames[0].ms===80,"individual timing saved");ok(!api.hasUnsaved(),"dirty cleared");
 $("motionPlay").click();tick=20;for(const f of [...rafs.values()])f(tick);ok($("motionPlayLabel").textContent.includes("1/2"),"play");$("motionStop").click();
 $("motionExport").click();ok(JSON.parse(exported).motions.length===1,"export");
 $("motionNew").click();ok($("motionFrames").children.length===0,"new draft");
 $("motionList").value=saved.motions[0].id;$("motionList").onchange();ok($("motionFrames").children.length===2,"restore");
 $("motionCharacter").value="gina";$("motionCharacter").onchange();await api.refreshAssets();ok($("motionFrames").children.length===0,"character isolation");
 $("motionImportFile").files=[{size:100,text:async()=>exported}];await $("motionImportFile").onchange();ok(JSON.parse(store.get("valdia-character-motion-library-v1")).motions.length===1,"no duplicate overwrite");
 $("motionCharacter").value="mira";$("motionCharacter").onchange();await api.refreshAssets();$("motionList").value=saved.motions[0].id;$("motionList").onchange();$("motionRemove").click();ok($("motionDuration").textContent.includes("未設定"),"remove marked frame clears impact");
 await $("motionSharedFetch").click();
 ok(fetchCount===2,"shared metadata only");ok($("motionSharedStatus").textContent.includes("共有モーション 1件"),"catalog shown");
 $("motionSharedList").value="shared-mira-attack";$("motionSharedList").onchange();ok(!$("motionSharedCopy").disabled,"shared copy available");$("motionSharedCopy").click();
 ok($("motionFrames").children.length===1,"shared motion copied");ok($("motionFrames").children[0].children[1].value==="github:shared-image","shared asset selectable");
 $("motionSharedMode").value="ready";$("motionSharedRequest").click();const req=JSON.parse(exported);ok(req.schema===S.requestSchema&&req.entry.status==="ready","request JSON");ok(req.entry.motion.id!==sharedMotion.id,"copy has unique ID");ok(sharedIndex.entries.length===1,"source shared index unchanged");ok(JSON.parse(store.get("valdia-character-motion-library-v1")).motions.length===1,"request does not write local saved library");
 $("motionCharacter").value="gina";$("motionCharacter").onchange();await api.refreshAssets();ok($("motionSharedList").children.length===1,"shared character isolation");
 console.log("Motion panel mock: "+count+" assertions passed");
}
test().catch(e=>{console.error(e);process.exitCode=1});