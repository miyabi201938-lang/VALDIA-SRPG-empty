// 作業中／未採用／公開機能から未接続
"use strict";
(async function(){
 const $=id=>document.getElementById(id),canvas=$("canvas"),ctx=canvas.getContext("2d"),status=s=>$("status").textContent=s;
 const create=window.ValdiaTerrainMap.createMapAdapter;
 let rules, map, adapter, selected=null, reach=null, radius=25, width=0,height=0;
 const palette={plain:"#34463a",blocked:"#a74242",unknown:"#936d36",cheap:"#477b52",slow:"#9c8842",bonus:"#466b9e",penalty:"#a74242",neutral:"#39444d"};
 function center(c,r){return [12+width*(c+.5+(r%2)*.5),12+radius+r*radius*1.5]}
 function polygon(c,r){const [x,y]=center(c,r);ctx.beginPath();for(let i=0;i<6;i++){const a=(60*i-90)*Math.PI/180,px=x+radius*Math.cos(a),py=y+radius*Math.sin(a);if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py)}ctx.closePath()}
 function cls(){return $("cls").value}
 function fill(k){
  const mode=$("mode").value;if(mode==="off")return palette.plain;
  const e=adapter.effect(k,cls());
  if(e.warnings.length)return palette.unknown;
  if(mode==="pass")return !e.canEnter?palette.blocked:e.moveCost===1?palette.cheap:palette.slow;
  const v=mode==="defense"?(e.defensePercent||e.defenseBonus):mode==="hit"?e.hitBonus:e.avoidBonus;
  return v>0?palette.bonus:v<0?palette.penalty:palette.neutral;
 }
 function paint(){
  if(!adapter)return;
  const mode=$("mode").value;
  radius=Math.max(12,Math.min(34,Math.floor(900/(Math.sqrt(3)*(adapter.cols+.5)))));
  width=Math.sqrt(3)*radius;height=radius*1.5;
  canvas.width=Math.ceil(24+width*(adapter.cols+.5));canvas.height=Math.ceil(24+radius*2+height*(adapter.rows-1));
  ctx.lineWidth=1;
  for(let r=0;r<adapter.rows;r++)for(let c=0;c<adapter.cols;c++){
   const k=c+","+r;polygon(c,r);ctx.fillStyle=fill(k);ctx.fill();
   if(reach?.distance.has(k)){ctx.fillStyle="rgba(96,174,235,.45)";ctx.fill()}
   ctx.strokeStyle="#78858b";ctx.stroke();
   if(selected===k){ctx.strokeStyle="#fff";ctx.lineWidth=3;ctx.stroke();ctx.lineWidth=1}
   if(radius>=22&&reach?.distance.has(k)){const [x,y]=center(c,r);ctx.fillStyle="#fff";ctx.font="12px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(reach.distance.get(k)),x,y)}
  }
  const entries=mode==="off"?[]:mode==="pass"?[[palette.cheap,"移動コスト1"],[palette.slow,"移動コスト2以上"],[palette.blocked,"通行不可"],[palette.unknown,"未設定・警告"]]:[[palette.bonus,"プラス補正"],[palette.penalty,"マイナス補正"],[palette.neutral,"補正なし"],[palette.unknown,"未設定・警告"]];
  if(reach)entries.push(["#60aeeb","移動可能範囲"]);
  $("legend").replaceChildren(...entries.map(([color,label])=>{const span=document.createElement("span"),i=document.createElement("i");i.style.background=color;span.append(i,document.createTextNode(label));return span}));
  detail();
 }
 function detail(){
  if(!selected){$("detail").textContent="未選択";return}
  const e=adapter.effect(selected,cls()),cell=adapter.getCell(selected);
  $("detail").textContent=["座標: "+selected,"地面: "+(cell.ground||"なし"),"中間: "+(cell.middle.join(" / ")||"なし"),"物体: "+(cell.objects.join(" / ")||"なし"),"進入: "+(e.canEnter?"可能":"不可"),"移動コスト: "+(e.canEnter?e.moveCost:"—"),"防御: "+(1+(e.defensePercent??0)/100).toFixed(2)+"倍（旧固定 "+e.defenseBonus+"）","回避: "+e.avoidBonus+"pt","命中: "+(e.hitBonus??0)+"pt","高さ: "+e.elevation,...e.warnings,...e.conflicts.map(c=>"上書き: "+c.field+" / "+c.previous+" → "+c.next)].join("\n");
  const s=adapter.stats();$("stats").textContent="地形キャッシュ: "+s.entries+" 件 / 再利用 "+s.hits+" 回";
 }
 function select(k){adapter.getCell(k);selected=k;$("coord").value=k;reach=null;paint()}
 function load(nextMap,nextRules){
  const next=create(nextMap,nextRules);
  for(const v of Object.values(nextRules.definitions))window.ValdiaTerrainEffects.validate(v);
  const ids=Object.keys(nextRules.movementClasses);if(!ids.length)throw Error("兵種定義なし");
  for(const v of Object.values(nextRules.bindings))if(v!==null&&!Object.prototype.hasOwnProperty.call(nextRules.definitions,v))throw Error("不明な地形定義参照");
  map=nextMap;rules=nextRules;adapter=next;selected=null;reach=null;
  $("cls").replaceChildren(...ids.map(id=>{const o=document.createElement("option");o.value=id;o.textContent=rules.movementClasses[id];return o}));
  $("coord").value="";$("mode").value="off";$("stats").textContent="";paint();status((map.name||"名称なし")+" / "+map.cols+" × "+map.rows);
 }
 function demo(){
  const grass="plain-grass-day-master-no-tufts-560x440",road="decal-road-reference-440x560",river="decal-river-straight-composite";
  const cells={},objects=[];for(let r=0;r<6;r++)for(let c=0;c<8;c++){cells[c+","+r]=grass;if(c===3)objects.push({id:river,c,r,layer:"decoration"});if(r===2&&c!==3)objects.push({id:road,c,r,layer:"decoration"})}
  return {format:"valdia-hex-map",version:3,name:"確認用サンプル",geometry:{type:"regular-hex-flat-side",oddRowOffsetX:256.7},cols:8,rows:6,cells,objects};
 }
 function guard(fn){return async()=>{try{await fn()}catch(e){status("エラー: "+e.message)}}}
 try{
  const response=await fetch("terrain-draft.json");if(!response.ok)throw Error("地形定義の取得失敗");rules=await response.json();load(demo(),rules);
  $("demo").onclick=guard(()=>load(demo(),rules));
  for(const [id,isMap] of [["mapFile",true],["ruleFile",false]])$(id).onchange=guard(async()=>{const f=$(id).files[0];if(!f)return;try{const value=JSON.parse(await f.text());if(isMap)load(value,rules);else load(map,value)}finally{$(id).value=""}});
  $("mode").onchange=guard(()=>paint());
  $("cls").onchange=guard(()=>{reach=null;paint()});
  $("range").onclick=guard(()=>{if(!selected)throw Error("開始マスを選んでください");if(!adapter.effect(selected,cls()).canEnter)throw Error("開始マスは進入不可");const n=Number($("budget").value);if(!Number.isInteger(n)||n<0||n>80)throw Error("移動力は0〜80");reach=adapter.reachable(selected,n,cls());paint()});
  $("clear").onclick=guard(()=>{reach=null;paint()});
  $("selectCell").onclick=guard(()=>select($("coord").value.trim()));
  canvas.onclick=e=>{try{const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*canvas.width/rect.width,y=(e.clientY-rect.top)*canvas.height/rect.height;const row=Math.round((y-12-radius)/height);for(let r=Math.max(0,row-1);r<=Math.min(adapter.rows-1,row+1);r++){const col=Math.round((x-12)/width-.5-(r%2)*.5);for(let c=Math.max(0,col-1);c<=Math.min(adapter.cols-1,col+1);c++){polygon(c,r);if(ctx.isPointInPath(x,y)){select(c+","+r);return}}}}catch(err){status("エラー: "+err.message)}};
 }catch(e){status("起動失敗: "+e.message)}
})();
