// 画像なしの仮試験戦闘。正式ゲームの戦闘ルールではない。
(function(root){const T=typeof module!=="undefined"&&module.exports?require('../terrain-effects/map-adapter.js'):root.ValdiaTerrainMap,R=typeof module!=="undefined"&&module.exports?require('./battle-adapter.js'):root.ValdiaEnemyRuntime;const api=(function trialTools(T,R){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x));
function create(rules,mode="squads"){
 const grass="plain-grass-day-master-no-tufts-560x440",river="decal-river-straight-composite",r=clone(rules);
 r.bindings["trial-forest"]="forest";
 const mapData={format:"valdia-hex-map",version:3,name:"AI確認用",geometry:{type:"regular-hex-flat-side",oddRowOffsetX:256.7},cols:8,rows:5,cells:{},objects:[]};
 for(let y=0;y<5;y++)for(let x=0;x<8;x++){mapData.cells[x+","+y]=grass;if(x===3&&y!==2)mapData.objects.push({id:river,c:x,r:y,layer:"decoration"});if(x===4&&y===2)mapData.objects.push({id:"trial-forest",c:x,r:y,layer:"decoration"})}
 const map=T.createMapAdapter(mapData,r),group=(id,members,conditions,delayRounds=0,mission={})=>({id,name:id+"部隊",members,start:{mode:"all",conditions,delayRounds},mission});
 let units=[{id:"p",name:"味方",side:"ally",cell:"5,2",hp:35,maxHp:35,move:3,range:1,atk:9,def:3,dex:7,agi:5,movementClass:"infantry"},{id:"a1",name:"A1",side:"enemy",cell:"4,2",hp:20,maxHp:20,move:3,range:1,atk:6,def:2,dex:5,agi:4,movementClass:"infantry"},{id:"a2",name:"A2",side:"enemy",cell:"2,2",hp:20,maxHp:20,move:3,range:1,atk:6,def:2,dex:5,agi:4,movementClass:"heavy"},{id:"b1",name:"B1",side:"enemy",cell:"1,3",hp:20,maxHp:20,move:4,range:1,atk:6,def:2,dex:5,agi:4,movementClass:"infantry"}];
 const config={schemaVersion:1,alertMode:"firstAttack",groups:mode==="allA"?[group("A",["a1","a2","b1"],[{type:"groupAttacked"}],0,{profile:"assault"})]:[group("A",["a1","a2"],[{type:"groupAttacked"}],0,{profile:"assault"}),group("B",["b1"],[{type:"groupEngaged",groupId:"A"}],1,{profile:"cooperate"})]};
 function distance(a,b){const d=new Map([[a,0]]),q=[a];for(let i=0;i<q.length;i++){if(q[i]===b)return d.get(b);for(const k of map.neighbors(q[i]))if(!d.has(k)){d.set(k,d.get(q[i])+1);q.push(k)}}return Infinity}
 const canAttack=(a,b)=>a.hp>0&&b.hp>0&&a.side!==b.side&&distance(a.cell,b.cell)>=1&&distance(a.cell,b.cell)<=a.range;
 // Trial-only forecast based on existing game.js normal-attack formula and terrain draft.
 // No criticals, reaction menus, skill effects or actual hit RNG in this demonstration.
 const damage=(a,b)=>Math.max(1,a.atk-b.def-map.effect(b.cell,b.movementClass).defenseBonus);
 const hit=(a,b)=>Math.max(20,Math.min(95,75+(a.dex-b.agi)*3-map.effect(b.cell,b.movementClass).avoidBonus))/100;
 const forecast=(a,b)=>({damage:damage(a,b),hitChance:hit(a,b),counterExpected:canAttack(b,a)?damage(b,a)*hit(b,a):0});
 const ended=()=>!units.some(u=>u.side==="ally"&&u.hp>0)||!units.some(u=>u.side==="enemy"&&u.hp>0);
 const runtime=R.create({map,config,readUnits:()=>units,visibleIds:(a,us)=>us.filter(u=>u.side==="ally"&&u.hp>0).map(u=>u.id),canAttack,forecast,battleEnded:ended,execute(plan){
  const a=units.find(u=>u.id===plan.actorId);a.cell=plan.moveTo;a.acted=true;
  if(plan.action==="attack"){const b=units.find(u=>u.id===plan.targetId);if(!canAttack(a,b))throw Error("試験攻撃範囲外");const n=damage(a,b);b.hp=Math.max(0,b.hp-n);return {accepted:true,damage:n}}
  return {accepted:true,damage:0}
 }});
 function allyAttack(id,miss=true){
  const a=units.find(u=>u.id==="p"),b=units.find(u=>u.id===id);
  if(runtime.snapshot().phase!=="ally"||a.acted||!b||!canAttack(a,b))return false;
  runtime.notify({type:"attackStarted",actorId:a.id,defenderId:b.id,accepted:true});
  if(!miss){b.hp=Math.max(0,b.hp-damage(a,b));if(!b.hp)runtime.notify({type:"loss",actorId:b.id,confirmed:true})}a.acted=true;return true
 }
 function begin(){if(runtime.snapshot().phase!=="ally")return false;for(const u of units)if(u.side==="enemy")u.acted=false;const started=runtime.beginEnemyTurn();if(!started)units.find(u=>u.id==="p").acted=false;return started}
 function step(){const action=runtime.step();if(runtime.snapshot().phase==="ally")units.find(u=>u.id==="p").acted=false;return action}
 return {map,mapData,config,units:()=>clone(units),snapshot:runtime.snapshot,groupFor:runtime.groupFor,allyAttack,begin,step,canAttack};
}
return {create};
})(T,R);if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaEnemyTrial=api;})(typeof globalThis!=="undefined"?globalThis:this);
