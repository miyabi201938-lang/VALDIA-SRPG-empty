// 作業中／未採用／公開機能から未接続。部隊の開始条件・状態管理。
(function(root){const createSquadAI=function createSquadAI(){
"use strict";
const id=x=>typeof x==="string"&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(x)&&!["constructor","prototype","__proto__"].includes(x);
const integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const cell=x=>typeof x==="string"&&/^\d+,\d+$/.test(x);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const copy=x=>JSON.parse(JSON.stringify(x));
const need=(c,m)=>{if(!c)throw Error(m)};
const authoringGroupIds=Object.freeze(Array.from({length:26},(_,i)=>String.fromCharCode(65+i)));
const profiles=["wait","assault","guard","cautious","cooperate","support","retreat","commander"];
function normalize(config){
 need(config&&config.schemaVersion===1&&["immediate","sight","firstAttack"].includes(config.alertMode),"部隊設定の版・警戒方式が不正");
 need(Array.isArray(config.groups)&&config.groups.length<=100,"部隊一覧が不正");
 const groups=[],ids=new Set(),members=new Set();
 for(const raw of config.groups){
  need(raw&&id(raw.id)&&!ids.has(raw.id)&&typeof raw.name==="string"&&raw.name.trim()&&raw.name.length<=80,"部隊ID・名称が不正または重複");
  ids.add(raw.id);
  need(Array.isArray(raw.members)&&raw.members.length>0&&raw.members.length<=500&&raw.members.every(id),"配置個体IDが不正");
  for(const m of raw.members){need(!members.has(m),"配置個体の重複: "+m);members.add(m)}
  need(raw.commander==null||raw.members.includes(raw.commander),"指揮官は自部隊の配置個体を指定");
  const start=raw.start??{mode:"all",conditions:[{type:"immediate"}]};
  need(["all","any"].includes(start.mode)&&Array.isArray(start.conditions)&&start.conditions.length>=1&&start.conditions.length<=20,"開始条件が不正");
  need(integer(start.delayRounds??0,0,99),"開始後の待機ターンが不正");
  const conditions=start.conditions.map(c=>{
   need(c&&["immediate","round","groupAttacked","groupEngaged","groupLoss","proximity","commanderDefeated","signal"].includes(c.type),"未知の開始条件");
   switch(c.type){
    case "immediate":case "groupAttacked":return {type:c.type};
    case "round":need(integer(c.round,1,9999),"開始ターンが不正");return {type:c.type,round:c.round};
    case "groupEngaged":case "commanderDefeated":need(id(c.groupId),"参照部隊が不正");return {type:c.type,groupId:c.groupId};
    case "groupLoss":need(id(c.groupId)&&integer(c.percent,1,100),"損害率条件が不正");return {type:c.type,groupId:c.groupId,percent:c.percent};
    case "proximity":need(id(c.zoneId),"接近範囲IDが不正");return {type:c.type,zoneId:c.zoneId};
    case "signal":need(id(c.signalId),"合図IDが不正");return {type:c.type,signalId:c.signalId};
   }
  });
  const r=raw.mission??{},mission={};
  for(const k of ["objective","anchor","fallback"]){if(r[k]!=null){need(cell(r[k]),"任務セルが不正");mission[k]=r[k]}}
  if(r.reliefGroupId!=null){need(id(r.reliefGroupId)&&integer(r.reliefRadius??2,1,8),"救援先・合流距離不正");mission.reliefGroupId=r.reliefGroupId;mission.reliefRadius=r.reliefRadius??2}
  else need(r.reliefRadius==null,"救援先なしの合流距離");
  if(r.guardRadius!=null){need(integer(r.guardRadius,0,80)&&mission.anchor,"守備範囲には陣地指定が必要");mission.guardRadius=r.guardRadius}
  if(r.profile!=null){need(profiles.includes(r.profile),"部隊既定AIが不正");mission.profile=r.profile}
  if(r.guardRadius!=null){need(r.profile==="guard","守備範囲を指定する部隊は防衛型にする");}
  groups.push({id:raw.id,name:raw.name.trim(),members:[...raw.members],commander:raw.commander??null,start:{mode:start.mode,delayRounds:start.delayRounds??0,conditions},mission})
 }
 const byId=Object.fromEntries(groups.map(g=>[g.id,g]));
 for(const g of groups)for(const c of g.start.conditions)if(c.groupId){
  need(own(byId,c.groupId)&&c.groupId!==g.id,"部隊の自己参照または不明ID: "+c.groupId);
  if(c.type==="commanderDefeated")need(byId[c.groupId].commander!==null,"参照部隊の指揮官が未指定");
 }
 for(const g of groups)if(g.mission.reliefGroupId)need(own(byId,g.mission.reliefGroupId)&&g.mission.reliefGroupId!==g.id,"救援先の自己参照または不明ID");
 const rescueDone=new Set(),rescueStack=new Set();function rescueVisit(k){need(!rescueStack.has(k),"救援任務の循環");if(rescueDone.has(k))return;rescueStack.add(k);const next=byId[k].mission.reliefGroupId;if(next)rescueVisit(next);rescueStack.delete(k);rescueDone.add(k)}for(const g of groups)rescueVisit(g.id);
 // Active offensive engagement can only be recorded after activation. Reject cycles
 // conservatively, even if an OR branch might eventually break them.
 const done=new Set(),stack=new Set();function visit(k){need(!stack.has(k),"交戦開始依存の循環: "+k);if(done.has(k))return;stack.add(k);for(const c of byId[k].start.conditions)if(c.type==="groupEngaged")visit(c.groupId);stack.delete(k);done.add(k)}
 for(const g of groups)visit(g.id);
 return {schemaVersion:1,alertMode:config.alertMode,groups};
}
function create(config){
 const c=normalize(config),byId=Object.fromEntries(c.groups.map(g=>[g.id,g])),memberGroup=Object.fromEntries(c.groups.flatMap(g=>g.members.map(m=>[m,g.id])));
 function condition(s,g,x){
  switch(x.type){
   case "immediate":return true;
   case "round":return s.round>=x.round;
   case "groupAttacked":return s.facts[g.id].attacked;
   case "groupEngaged":return s.facts[x.groupId].engaged;
   case "groupLoss":return s.facts[x.groupId].lost.length*100>=byId[x.groupId].members.length*x.percent;
   case "commanderDefeated":return s.facts[x.groupId].lost.includes(byId[x.groupId].commander);
   case "proximity":return s.facts[g.id].zones.includes(x.zoneId);
   case "signal":return s.signals.includes(x.signalId);
  }
 }
 function evaluate(s){
  if(!s.alerted||s.ended)return s;
  for(const g of c.groups){const f=s.facts[g.id];if(f.active)continue;const results=g.start.conditions.map(x=>condition(s,g,x));const met=g.start.mode==="all"?results.every(Boolean):results.some(Boolean);if(met&&f.readyRound===null)f.readyRound=s.round;if(f.readyRound!==null&&s.round>=f.readyRound+g.start.delayRounds){f.active=true;f.activationRound=s.round}}
  return s;
 }
 function initial(){return evaluate({schemaVersion:1,alertMode:c.alertMode,alerted:c.alertMode==="immediate",round:1,ended:false,signals:[],facts:Object.fromEntries(c.groups.map(g=>[g.id,{active:false,readyRound:null,activationRound:null,engaged:false,attacked:false,lost:[],zones:[]}]))})}
 function restore(value){
  need(value&&value.schemaVersion===1&&value.alertMode===c.alertMode&&typeof value.alerted==="boolean"&&typeof value.ended==="boolean"&&integer(value.round,1,9999)&&Array.isArray(value.signals)&&value.signals.every(id)&&new Set(value.signals).size===value.signals.length&&value.facts&&Object.keys(value.facts).length===c.groups.length,"部隊状態が不正");
  for(const g of c.groups){const f=value.facts[g.id];need(f&&typeof f.active==="boolean"&&typeof f.engaged==="boolean"&&(f.attacked===undefined||typeof f.attacked==="boolean")&&[f.readyRound,f.activationRound].every(x=>x===null||integer(x,1,value.round))&&f.active===(f.activationRound!==null)&&(!f.active||f.readyRound!==null&&f.activationRound>=f.readyRound+g.start.delayRounds)&&(!f.engaged||f.active)&&(!f.active||value.alerted)&&Array.isArray(f.lost)&&f.lost.every(m=>g.members.includes(m))&&new Set(f.lost).size===f.lost.length&&Array.isArray(f.zones)&&f.zones.every(id)&&new Set(f.zones).size===f.zones.length,"部隊状態が不正: "+g.id)}
  const restored=copy(value);for(const g of c.groups)restored.facts[g.id].attacked??=false;return restored
 }
 function advance(state,event){
  const s=restore(state),e=event??{};
  if(s.ended)return s;
  if(e.type==="battleEnded"&&e.confirmed===true){s.ended=true;return s}
  if(e.type==="round"){need(integer(e.round,s.round,9999),"ターン逆行・不正");s.round=e.round}
  else if(e.type==="alert"&&e.confirmed===true&&c.alertMode==="immediate")s.alerted=true;
  else if(e.type==="attackStarted"&&e.accepted===true){
   if(c.alertMode==="firstAttack"&&(e.hostile===true||e.attackerSide==="ally"&&e.defenderSide==="enemy"))s.alerted=true;
   const defenderGroup=own(memberGroup,e.defenderId)?memberGroup[e.defenderId]:null;
   if((e.hostile===true||e.attackerSide==="ally"&&e.defenderSide==="enemy")&&defenderGroup&&!s.facts[defenderGroup].lost.includes(e.defenderId))s.facts[defenderGroup].attacked=true;
   const group=own(memberGroup,e.actorId)?memberGroup[e.actorId]:null;
   if(s.alerted&&(e.hostile===true||e.attackerSide==="enemy"&&e.defenderSide==="ally")&&group&&s.facts[group].active&&!s.facts[group].lost.includes(e.actorId))s.facts[group].engaged=true;
  }else if(e.type==="detected"&&e.confirmed===true){
   if(c.alertMode==="sight"&&(e.hostile===true||e.observerSide==="enemy"&&e.detectedSide==="ally"))s.alerted=true;
  }else if(e.type==="loss"&&e.confirmed===true&&own(memberGroup,e.actorId)){
   const f=s.facts[memberGroup[e.actorId]];if(!f.lost.includes(e.actorId))f.lost.push(e.actorId);
  }else if(e.type==="proximity"&&e.confirmed===true&&own(byId,e.groupId)&&id(e.zoneId)){
   const f=s.facts[e.groupId];if(!f.zones.includes(e.zoneId))f.zones.push(e.zoneId);
  }else if(e.type==="signal"&&e.confirmed===true&&id(e.signalId)){
   if(!s.signals.includes(e.signalId))s.signals.push(e.signalId)
  }
  return evaluate(s)
 }
 function eligible(state,actor){if(state.ended||!state.alerted||!actor||actor.hp<=0||actor.acted||actor.waited)return false;const g=own(memberGroup,actor.id)?memberGroup[actor.id]:null;return g?state.facts[g].active&&!state.facts[g].lost.includes(actor.id):true}
 function missionFor(actorId,individual={}){
  const g=own(memberGroup,actorId)?byId[memberGroup[actorId]]:null,m=g?.mission??{};
  const out={...individual};
  for(const k of ["anchor","guardRadius","fallback","objective","reliefGroupId","reliefRadius"])if(own(m,k))out[k]=m[k];
  if(m.guardRadius!=null)out.profile="guard";
  else if(out.profile==null&&m.profile!=null)out.profile=m.profile;
  return out
 }
 return {config:copy(c),initial,restore,advance,eligible,missionFor,groupFor:actorId=>own(memberGroup,actorId)?memberGroup[actorId]:null};
}
return {normalize,create,authoringGroupIds};
};const api=createSquadAI();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaSquadAI=api;})(typeof globalThis!=="undefined"?globalThis:this);
