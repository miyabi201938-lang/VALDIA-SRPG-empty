"use strict";
(async function(){
const $=id=>document.getElementById(id),ctx=$("canvas").getContext("2d"),I=window.ValdiaStageTrial;let rules,project,game,chosen=null,selected=null,miss=false,resolveLine=null,lineIndex=0,partner="partner",shared=null,loader=null,loading=false;
const status=s=>$("status").textContent=s;
function center(k){const [x,y]=k.split(",").map(Number),r=36;return [45+Math.sqrt(3)*r*(x+(y%2)*.5),45+1.5*r*y]}
function path(k){const [x,y]=center(k);ctx.beginPath();for(let i=0;i<6;i++){const a=(60*i-90)*Math.PI/180,u=x+35*Math.cos(a),v=y+35*Math.sin(a);i?ctx.lineTo(u,v):ctx.moveTo(u,v)}ctx.closePath()}
function draw(){
 if(!game)return;const s=game.snapshot(),deploy=s.phase==="deploy",units=deploy?[...game.stage.placements,...(chosen?[{id:"deploy-partner",characterId:partner,side:"ally",cell:chosen}]:[])]:s.units.filter(u=>u.hp>0);
 const possible=new Set(deploy?game.stage.deployment.cells:selected?game.reachable(selected):[]),targets=new Set(selected?game.targets(selected):[]),occupied=new Map(units.map(u=>[u.cell,u]));
 ctx.clearRect(0,0,600,340);
 for(let r=0;r<game.map.rows;r++)for(let c=0;c<game.map.cols;c++){const k=c+","+r,e=game.map.effect(k,"infantry");path(k);ctx.fillStyle=!e.canEnter?"#386e87":e.moveCost>1?"#55734a":"#38473e";ctx.fill();ctx.strokeStyle=possible.has(k)?"#70b6ff":"#89998d";ctx.lineWidth=possible.has(k)?3:1;ctx.stroke();const u=occupied.get(k);if(u){const [x,y]=center(k);ctx.beginPath();ctx.arc(x,y,21,0,Math.PI*2);ctx.fillStyle=u.side==="ally"?"#447db1":s.squads[u.group]?.active?"#b34c4c":"#717982";ctx.fill();ctx.lineWidth=3;if(u.id===selected||targets.has(u.id)){ctx.strokeStyle=u.id===selected?"#f2d486":"#ff8a80";ctx.stroke()}ctx.fillStyle="#fff";ctx.textAlign="center";ctx.font="bold 12px sans-serif";ctx.fillText(u.side==="ally"?u.id==="leader-fixed"?"隊長":"重装":u.group+"："+u.id,x,y-1);ctx.font="11px sans-serif";ctx.fillText(deploy?"初期":u.hp+"/"+u.maxHp,x,y+12);if(u.acted)ctx.fillText("済",x,y-13)}}
 $("heading").textContent=deploy?"出撃準備":s.phase==="ended"?"戦闘終了":"戦闘操作";
 $("instruction").textContent=deploy?"青い範囲をタップして重装兵を配置。隊長は固定。":s.phase==="ally"?"味方を選択→青枠へ移動、または赤枠の敵をタップして攻撃。":s.phase==="enemy"?"敵部隊が行動中。会話があれば最後まで進めてください。":s.result==="victory"?"勝利！":s.result==="defeat"?"敗北":"試験停止";
 $("state").textContent="ターン "+s.round+" / "+s.phase+" / "+(s.alerted?"警戒中":"未警戒")+"\n"+Object.entries(s.squads).map(([k,f])=>k+"部隊："+(f.active?"行動可能":f.readyRound!==null?"開始待ち":"待機")).join("　");
 $("selection").textContent=deploy?(chosen?"重装兵の出撃位置："+chosen:"未配置"):selected?(s.units.find(u=>u.id===selected)?.name??"")+" を選択中":"味方を選択してください";
 $("start").hidden=!deploy;$("start").disabled=s.busy||!chosen;$("wait").hidden=$("miss").hidden=$("turn").hidden=deploy;$("turn").disabled=s.busy||s.phase!=="ally";$("wait").disabled=$("miss").disabled=s.busy||s.phase!=="ally"||!selected||!s.units.some(u=>u.id===selected&&u.hp>0&&!u.acted);$("miss").textContent=miss?"次の攻撃：ミス設定中":"次の攻撃をミスにする";$("reset").disabled=$("mode").disabled=$("source").disabled=s.busy||loading;$("log").textContent=s.logs.join("\n");
 if(s.fault)status(s.fault)
}
function show(){const l=project.lines[lineIndex];$("speaker").textContent=l.name;$("line").textContent=l.text;$("position").textContent=(lineIndex+1)+"/"+project.lines.length;$("next").textContent=lineIndex===project.lines.length-1?"会話終了・戦闘へ":"次の台詞"}
function dialogue(){return new Promise(resolve=>{resolveLine=resolve;lineIndex=0;$("dialogue").hidden=false;show();$("next").focus()})}
$("next").onclick=()=>{if(!resolveLine)return;if(lineIndex<project.lines.length-1){lineIndex++;show();return}const r=resolveLine;resolveLine=null;$("dialogue").hidden=true;r(true)};
async function reset(){if(loading)return;loading=true;try{let input=I.sample(rules,$("mode").value),spawn=null;partner="partner";if($("source").value==="shared"){status("育成共有版を読み込み中");$("source").disabled=$("reset").disabled=$("mode").disabled=true;loader??=await import("./shared-character-loader.js");shared??=await loader.loadShared();const x=loader.sampleFromShared(shared,rules,$("mode").value);input=x.input;spawn=x.spawn;partner=x.partner}chosen=selected=null;miss=false;game=I.create(input,{dialogue,onChange:draw,spawn});status($("source").value==="shared"?"共有育成版：ミラLv5・ガレスLv3・仮敵（試験値）":"操作できます")}finally{loading=false;draw()}}
function guard(fn){return async(...a)=>{try{await fn(...a);draw()}catch(e){status(e.message);draw()}}}
function pick(ev){const b=$("canvas"),rect=b.getBoundingClientRect(),x=(ev.clientX-rect.left)*b.width/rect.width,y=(ev.clientY-rect.top)*b.height/rect.height;let best=null,min=Infinity;for(let r=0;r<game.map.rows;r++)for(let c=0;c<game.map.cols;c++){const k=c+","+r,[a,b]=center(k),d=Math.hypot(a-x,b-y);if(d<min){min=d;best=k}}return min<=36?best:null}
try{
 const [rr,dd]=await Promise.all([fetch("../terrain-effects/terrain-draft.json"),fetch("trial-dialogue.json")]);if(!rr.ok||!dd.ok)throw Error("試験データ取得失敗");rules=await rr.json();project=await dd.json();await reset();
 $("reset").onclick=guard(reset);$("mode").onchange=guard(reset);$("source").onchange=guard(reset);
 $("canvas").onclick=guard(async ev=>{const s=game.snapshot();if(s.busy||loading)return;const k=pick(ev);if(!k)return;if(s.phase==="deploy"){if(game.stage.deployment.cells.includes(k))chosen=k;return}if(s.phase!=="ally")return;const u=s.units.find(u=>u.hp>0&&u.cell===k);if(u?.side==="ally"){selected=u.id;return}if(!selected)return;if(u?.side==="enemy"){if(game.targets(selected).includes(u.id)){const m=miss;miss=false;await game.allyAttack(selected,u.id,m)}return}if(game.reachable(selected).includes(k)&&s.units.find(u=>u.id===selected)?.cell!==k)await game.move(selected,k)});
 $("start").onclick=guard(()=>game.start([{characterId:partner,cell:chosen}]));$("wait").onclick=guard(()=>game.wait(selected));$("miss").onclick=guard(()=>{miss=!miss});$("turn").onclick=guard(async()=>{selected=null;miss=false;await game.enemyTurn()});
}catch(e){status("起動失敗: "+e.message)}
})();