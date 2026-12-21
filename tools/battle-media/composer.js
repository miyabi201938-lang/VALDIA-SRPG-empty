/* 作業中／未採用／公開機能から未接続。素材索引の自動合成 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./catalog.js'));else root.ValdiaBattleComposer=factory(root.ValdiaBattleMedia)})(typeof globalThis!=='undefined'?globalThis:this,function factory(C){
"use strict";
function create(raw=C.empty()){
 const index=C.normalize(raw),backgrounds=new Map(),cues=new Map();
 for(const e of index.entries){
  const map=e.type==="background"?backgrounds:cues,key=e.type==="background"?[e.terrain,e.time].join(":"):[e.type,e.weapon,e.cue].join(":");
  if(!map.has(key))map.set(key,[]);map.get(key).push(e)
 }
 const first=(map,key)=>map.get(key)?.[0]||null;
 function background(terrain,night){return first(backgrounds,terrain+":"+(night?"night":"day"))||first(backgrounds,terrain+":both")}
 function cue(type,weapon,kind){return first(cues,[type,weapon,kind].join(":"))||first(cues,[type,"common",kind].join(":"))}
 function actionSound(action,context={}){
  const weapon=context.weapon||"common",ranged=context.style==="ranged"||context.style==="magic"||weapon==="bow"||weapon==="magic";
  const order=action==="followup"?["followup","attack",...(ranged?["release"]:[])]:action==="attack"?["attack",...(ranged?["release"]:[])]:[action];
  for(const k of order){const e=cue("se",weapon,k);if(e)return {seId:e.id,sound:C.assetURL(e)}}
  return null;
 }
 function compile(c){
  const s=c.scene,night=s.night,common=background(s.terrain,night),bg={common,ally:background(s.layout.sides.ally.terrain==="inherit"?s.terrain:s.layout.sides.ally.terrain,night),enemy:background(s.layout.sides.enemy.terrain==="inherit"?s.terrain:s.layout.sides.enemy.terrain,night)};
  const events=[];
  for(const seg of c.segments){
   const weapon=s.motion?.enabled?s.motion.sides[seg.actor].weapon:seg.style==="magic"?"magic":seg.style==="ranged"?"bow":"common";
   const release=seg.release??seg.launch,kind=({hit:"impact",miss:"miss",guard:"guard",critical:"critical"})[seg.outcome];
   function add(name,time,side,manual="",fallback=null,settings=null){
    const se=!settings||settings.sound==="auto"?(cue("se",weapon,name)||(fallback?cue("se",weapon,fallback):null)):null,effect=!settings||settings.effect==="auto"?(cue("effect",weapon,name)||(fallback?cue("effect",weapon,fallback):null)):null;
    if(settings&&settings.sound!=="auto")manual="";
    if(!se&&!effect&&!manual)return;
    const frames=effect?effect.frames.map((f,i)=>({...f,url:C.assetURL(effect,i)})):[],duration=frames.reduce((a,f)=>a+f.ms,0);
    events.push({id:seg.index+":"+name,time,end:time+duration/1000,kind:name,side,weapon,seId:manual?null:se?.id??null,sound:manual||(se?C.assetURL(se):""),effectId:effect?.id??null,frames})
   }
   add("ready",seg.start,seg.actor);
   if(seg.style!=="melee")add("release",release,seg.actor);
   add(kind,seg.impact,seg.target,seg.sound,kind==="critical"?"impact":null,s.reactionMedia?.[seg.outcome]??null);
   if(seg.after.hp[seg.target]===0)add("defeat",seg.impact,seg.target);
  }
  events.sort((a,b)=>a.time-b.time);
  const bgURLs=Object.fromEntries(Object.entries(bg).map(([k,v])=>[k,v?{id:v.id,url:C.assetURL(v),time:v.time}:null]));
  const preload=[...new Set([...Object.values(bgURLs).filter(Boolean).map(x=>x.url),...events.flatMap(e=>e.frames.map(f=>f.url))])].slice(0,48);
  return {backgrounds:bgURLs,events,preload,duration:c.duration}
 }
 function frame(plan,f){
  const t=f.time,bg=f.layout.split?{ally:plan.backgrounds.ally,enemy:plan.backgrounds.enemy}:{ally:plan.backgrounds.common,enemy:null};
  const effects=[];
  for(const e of plan.events){if(t+1e-9<e.time||t>=e.end||!e.frames.length)continue;let ms=Math.max(0,(t-e.time)*1000);for(const fr of e.frames){if(ms<fr.ms){const u=f.units[e.side];effects.push({id:e.id,assetId:e.effectId,url:fr.url,x:u.x,y:u.y-.31,mirror:e.side==="enemy",kind:e.kind});break}ms-=fr.ms}}
  return {backgrounds:bg,effects}
 }
 function soundCursor(plan){let time=-1,played=new Set();return {advance(t){if(t<time){time=t;return []}const result=plan.events.filter(e=>e.sound&&e.time>time&&e.time<=t&&!played.has(e.id));for(const e of result)played.add(e.id);time=t;return result},seek(t){time=t},reset(){time=-1;played.clear()}}}
 function soundById(id){const e=index.entries.find(x=>x.type==="se"&&x.id===id);return e?{seId:e.id,sound:C.assetURL(e)}:null}
 return {compile,frame,soundCursor,actionSound,soundById,soundOptions:index.entries.filter(e=>e.type==="se").map(e=>["shared:"+e.id,"共有："+e.name+"（"+e.weapon+" / "+e.cue+"）"]),count:index.entries.length}
}
async function load(fetcher,url="../../assets/battle-library/index.json"){const r=await fetcher(url,{cache:"no-store"});if(!r.ok)throw Error("素材索引 HTTP "+r.status);return create(await r.json())}
return {create,load}
});


