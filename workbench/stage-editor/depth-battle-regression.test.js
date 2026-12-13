// Actual trial and terrain engines with mock SVG (not browser E2E).
"use strict";
const assert=require("node:assert/strict"),I=require("./integration-trial.js"),V=require("./integration-map-view.js"),D=require("./depth-order.js"),rules=require("../terrain-effects/terrain-draft.json");
class N{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.parent=null}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}
 append(n){this.insertBefore(n,null)}insertBefore(n,ref){if(n.parent)n.parent.removeChild(n);this.children.splice(ref===null?this.children.length:this.children.indexOf(ref),0,n);n.parent=this}
 removeChild(n){this.children.splice(this.children.indexOf(n),1);n.parent=null}
 replaceChildren(...ns){for(const n of this.children.slice())this.removeChild(n);for(const n of ns){if(n.tag==="fragment"){for(const p of n.children.slice())this.append(p)}else this.append(n)}}
 querySelectorAll(sel){const k=sel.slice(1,-1),out=[];for(const n of this.children){if(n.getAttribute(k)!==null)out.push(n);out.push(...n.querySelectorAll(sel))}return out}
}
globalThis.document={createElementNS:(_,tag)=>new N(tag),createDocumentFragment:()=>new N("fragment")};
async function main(){
 let n=0;const check=(v,label)=>{assert.ok(v,label);n++};
 const input=I.sample(rules),bridge={kind:"object",type:"bridge",name:"試験木橋",image:"bridge.png",width:300,height:300,destruction:{kind:"bridge",repairable:true,image:"broken.png"}};
 const grass="plain-grass-day-master-no-tufts-560x440";
 Object.assign(input.rules.bindings,{"depth-bridge":"bridge","depth-tree":"plain","depth-light":"plain"});input.rules.bridgeMasters={"depth-bridge":bridge};
 input.stage.map.objects.push({id:"depth-bridge",c:6,r:2},{id:"depth-tree",c:5,r:4,offsetY:-296},{id:"depth-light",c:7,r:4});input.stage.map.view={night:true};
 input.stage.events.push({id:"depth-wave",name:"増援",once:true,trigger:{type:"stageStart"},actions:[{type:"reinforcement",required:true,retryRounds:0,units:[{id:"depth-enemy",characterId:"reserve",side:"enemy",level:1,movementClass:"infantry",group:"B",cells:["0,0"]}]}]});
 const original=JSON.stringify(input),game=I.create(input),tiles=new Map([[grass,{kind:"ground",image:"grass.png"}],["depth-bridge",bridge],["depth-tree",{kind:"object",type:"tree",image:"tree.png",width:900,height:1200,animation:{frame2Src:"tree2.png",frameMs:500}}],["depth-light",{kind:"object",type:"torch",lightSource:true,image:"torch.png",width:100,height:200}]]);
 const svg=new N("svg"),rangeSvg=new N("svg"),makeScene=()=>V.renderTerrain(svg,game.map.placementRevision()?game.map.renderMap():game.stage.map,tiles,null,600,340,{depth:D});
 const actors=(s,p=null)=>s.units.filter(u=>u.hp>0).map(u=>({id:u.id,cell:p?.id===u.id?p.cell:u.cell,color:u.side==="ally"?"blue":"red"}));
 const hrefs=()=>svg.querySelectorAll("[href]").map(v=>v.getAttribute("href")),row=(rs,id)=>rs.find(r=>r.entry.id===id);
 let report=makeScene();check(hrefs().includes("bridge.png"),"intact image");check(svg.querySelectorAll("[data-night-glow]").length===1,"night glow");check(report.frames.length===1,"animation");
 const deployed=report.scene.update(game.stage.placements.map(u=>({id:u.id,cell:u.cell,color:"blue"})));check(!row(deployed,"unit:depth-enemy"),"future unit absent");
 await game.start([{characterId:"partner",cell:"6,1"}]);
 const s=game.snapshot(),rows=report.scene.update(actors(s),"leader-fixed"),leader=row(rows,"unit:leader-fixed");
 check(s.phase==="ally","battle starts");check(s.units.filter(u=>u.id==="depth-enemy").length===1,"actual reinforcement once");check(row(rows,"unit:depth-enemy")?.entry.foot.y===D.cellFoot(0,0).y,"reinforcement foot");check(leader.entry.node===row(deployed,"unit:leader-fixed").entry.node,"node reuse");
 check(game.map.effect("5,3","infantry").canEnter,"adjacent ground unchanged");
 const before=JSON.stringify(game.snapshot()),ranges=game.displayRanges("leader-fixed");V.overlay(rangeSvg,ranges,600,340);check(rangeSvg.children.length===ranges.move.length+ranges.attack.length,"separate ranges");check(V.pick(game.map.cols,game.map.rows,...V.center("5,2"))==="5,2","cell picking");
 const move=game.reachable("leader-fixed").find(k=>k!=="5,2"&&k!=="6,2");check(!!move,"legal move");
 const preview=game.previewMove("leader-fixed",move);check(Array.isArray(preview.ranges.move)&&JSON.stringify(game.snapshot())===before,"preview read-only");
 const projected=report.scene.update(actors(game.snapshot(),{id:"leader-fixed",cell:move}),"leader-fixed"),foot=D.cellFoot(...move.split(",").map(Number));
 check(row(projected,"unit:leader-fixed").entry.foot.x===foot.x&&row(projected,"unit:leader-fixed").entry.foot.y===foot.y,"projected foot");check(V.cancelLevel({move:true,selected:true})==="move","cancel priority");
 const restored=report.scene.update(actors(game.snapshot()),"leader-fixed");check(row(restored,"unit:leader-fixed").entry.foot.y===leader.entry.foot.y&&row(restored,"unit:leader-fixed").entry.foot.x===leader.entry.foot.x,"cancel restores actual position");check(row(restored,"unit:leader-fixed").entry.node===leader.entry.node,"cancel node reused");check(JSON.stringify(game.snapshot())===before,"display read-only");
 check(game.map.effect("6,2","infantry").canEnter,"bridge passable");game.map.setBridgeState({cell:"6,2",action:"destroy",isOccupied:()=>false});
 check(game.map.placementRevision()===1&&!game.map.effect("6,2","infantry").canEnter,"destroy blocks");report=makeScene();report.scene.update(actors(game.snapshot()));check(hrefs().includes("broken.png")&&!hrefs().includes("bridge.png"),"broken image");check(!game.reachable("leader-fixed").includes("6,2"),"broken range excluded");
 game.map.setBridgeState({cell:"6,2",action:"repair",isOccupied:()=>false});check(game.map.placementRevision()===2&&game.map.effect("6,2","infantry").canEnter,"repair terrain");report=makeScene();report.scene.update(actors(game.snapshot()));check(hrefs().includes("bridge.png")&&!hrefs().includes("broken.png"),"repaired image");check(game.reachable("leader-fixed").includes("6,2"),"repair range restored");check(svg.querySelectorAll("[data-night-glow]").length===1&&report.frames.length===1,"night/animation survive");check(report.scene.update(actors(game.snapshot())).filter(r=>r.entry.id==="unit:depth-enemy").length===1,"no duplicate reinforcement");check(JSON.stringify(input)===original,"source immutable");return n
}
module.exports=main;if(require.main===module)main().then(n=>console.log(n+" depth battle regression assertions PASS")).catch(e=>{console.error(e);process.exitCode=1});
