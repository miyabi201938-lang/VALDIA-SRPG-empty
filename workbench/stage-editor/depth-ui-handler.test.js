// Execute the actual integration-preview handlers with real battle/view engines and stub UI.
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const I=require("./integration-trial.js"),V=require("./integration-map-view.js"),D=require("./depth-order.js"),rules=require("../terrain-effects/terrain-draft.json");
const source=fs.readFileSync(path.join(__dirname,"integration-preview.js"),"utf8");
function extract(start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,"preview handler changed: "+start);return source.slice(i,j)
}
function line(start){return extract(start,"\n")}
function harness(game,scene){
 const controls=new Map(),$=id=>{if(!controls.has(id))controls.set(id,{value:"",replaceChildren(){},disabled:false});return controls.get(id)};
 const {width,height}=V.size(game.map.cols,game.map.rows);Object.assign($("canvas"),{width,height,getBoundingClientRect:()=>({left:10,top:20,width:width/2,height:height/2})});
 const code=`
 let pendingMove=null,selected=null,inspectedEnemy=null,pendingTarget=null,pendingArea=null,moveTarget=null;
 let unitMotion=null,loading=false,committing=false,cameraBusy=false,actionOpen=false,systemOpen=false,infoOpen=false,attackMode=false,moveSkillsOpen=false,moveAttackMode=false;
 let moveSkillOptions=[],moveSkillCommand=null,moveSkillPlan=null,lastStatus="",rows=[],terrainInspect=null;
 function status(s){lastStatus=s}
 async function presentAllyMove(m,route){if(route[0]===route.at(-1)||route.at(-1)!==m.cell)throw Error("invalid preview route")}
 function draw(){const s=game.snapshot(),occupied=new Map(s.units.filter(u=>u.hp>0).map(u=>[pendingMove?.id===u.id?pendingMove.cell:u.cell,u]));rows=scene.update([...occupied].map(([cell,u])=>({id:u.id,cell,color:u.side==="ally"?"blue":"red"})),selected||inspectedEnemy||null)}
 `+["clearMapSelection","backToAction","cancelPendingMove","cancelMap","clearMoveAttack","clearMoveSkills","clearOffense","selectedSkills","selectedMoveSkills","guard","pick"].map(n=>line("function "+n+"(")).join("\n")+"\n"+extract("function tapEmptyMap(","function renderTerrainInspection(")+"\n"+extract(' $("canvas").onclick=guard(', '\n $("battleWeapon").onchange=')+'\n$("mapCancel").onclick=guard(cancelMap,true);'+`
 return {click:async k=>{const [x,y]=MapView.center(k);await $("canvas").onclick({clientX:10+x/2,clientY:20+y/2})},cancel:()=>$("mapCancel").onclick(),state:()=>({pendingMove,selected,inspectedEnemy,actionOpen,systemOpen,terrainInspect,lastStatus,rows}),busy:v=>committing=v,draw};
 `;
 return new Function("game","MapView","scene","$",code)(game,V,scene,$)
}
class N{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.parent=null}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}
 append(n){this.insertBefore(n,null)}insertBefore(n,ref){if(n.parent)n.parent.removeChild(n);this.children.splice(ref===null?this.children.length:this.children.indexOf(ref),0,n);n.parent=this}
 removeChild(n){this.children.splice(this.children.indexOf(n),1);n.parent=null}
 replaceChildren(...ns){for(const n of this.children.slice())this.removeChild(n);for(const n of ns)this.append(n)}
 querySelectorAll(sel){const k=sel.slice(1,-1),out=[];for(const n of this.children){if(n.getAttribute(k)!==null)out.push(n);out.push(...n.querySelectorAll(sel))}return out}
}
globalThis.document={createElementNS:(_,tag)=>new N(tag)};
async function main(){
 const input=I.sample(rules);input.rules.bindings["depth-tree"]="plain";input.stage.map.objects.push({id:"depth-tree",c:5,r:4,offsetY:-296});
 const game=I.create(input);await game.start([{characterId:"partner",cell:"6,1"}]);
 const tiles=new Map([["plain-grass-day-master-no-tufts-560x440",{kind:"ground",image:"grass.png"}],["depth-tree",{kind:"object",type:"tree",image:"tree.png",width:900,height:1500}]]);
 const scene=V.renderTerrain(new N("svg"),game.stage.map,tiles,null,600,340,{depth:D}).scene,h=harness(game,scene);let n=0;const check=(v,m)=>{assert.ok(v,m);n++};
 const before=JSON.stringify(game.snapshot()),origin="5,2",move="5,3";
 const leader=()=>h.state().rows.find(r=>r.entry.id==="unit:leader-fixed").entry;
 const tree=()=>h.state().rows.find(r=>r.entry.id.startsWith("object:"));
 const at=k=>{const f=D.cellFoot(...k.split(",").map(Number));return leader().foot.x===f.x&&leader().foot.y===f.y};
 h.draw();const node=leader().node;
 await h.click(origin);check(h.state().selected==="leader-fixed"&&at(origin),"actual scaled click selects unit");
 check(tree().opacity===.42,"selected tree faded");
 await h.click(origin);check(h.state().actionOpen,"second click opens action");
 await h.cancel();check(!h.state().actionOpen&&h.state().selected==="leader-fixed","cancel action only");
 check(game.reachable("leader-fixed").includes(move),"legal projected move");
 await h.click(move);check(h.state().pendingMove?.cell===move&&at(move),"actual handler projects movement");check(leader().node===node,"projection reuses node");
 h.busy(true);await h.cancel();check(h.state().pendingMove?.cell===move,"busy guard blocks cancel");h.busy(false);
 await h.cancel();check(!h.state().pendingMove&&at(origin)&&h.state().selected==="leader-fixed","cancel restores position");
 check(h.state().lastStatus.includes("取り消し"),"cancel feedback");check(tree().opacity===.42,"selected occlusion restored");
 await h.cancel();check(!h.state().selected&&tree().opacity===1,"deselect restores opacity");
 await h.click("7,4");check(!h.state().systemOpen&&h.state().terrainInspect?.cell==="7,4","first empty hex inspects terrain");
 const other=Array.from({length:game.map.cols*game.map.rows},(_,i)=>(i%game.map.cols)+","+Math.floor(i/game.map.cols)).find(k=>k!=="7,4"&&!game.snapshot().units.some(u=>u.hp>0&&u.cell===k));assert.ok(other);
 await h.click(other);check(!h.state().systemOpen&&h.state().terrainInspect?.cell===other,"different hex switches inspection");
 await h.click(other);check(h.state().systemOpen,"same empty hex opens system window");
 await h.click("7,4");check(!h.state().systemOpen,"empty hex closes system window");
 await h.click(origin);await h.click(move);await h.click("7,4");check(!h.state().pendingMove&&at(origin),"another cell cancels preview");
 check(JSON.stringify(game.snapshot())===before,"actual battle data unchanged");
 const depthParent=node.parent,otherNodes=depthParent.children.filter(n=>n!==node);
 const from=V.center(origin),to=V.center(move),mid=V.footAt([(from[0]+to[0])/2,(from[1]+to[1])/2]);
 check(scene.moveVisual("leader-fixed",mid),"interpolated depth actor moved");
 check(Number(node.getAttribute("cx"))===mid.x&&Number(node.getAttribute("cy"))===mid.y,"interpolated coordinates");
 check(depthParent.children.filter(n=>n!==node).every((n,i)=>n===otherNodes[i]),"only moving unit reordered");
 check(!scene.moveVisual("absent",mid),"missing actor rejected");
 h.draw();check(leader().node===node&&at(origin),"normal draw restores confirmed location");

 return n
}
module.exports=main;if(require.main===module)main().then(n=>console.log(n+" depth UI handler assertions PASS")).catch(e=>{console.error(e);process.exitCode=1});
