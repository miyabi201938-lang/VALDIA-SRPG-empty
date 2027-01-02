/* 戦闘演出モーション統合 v0.3 / ゲーム未接続 */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./engine.js"),require("./weapon-motion.js"),require("../character-graphics-editor/motion-model.js"));else root.ValdiaBattleMotion=factory(root.ValdiaBattlePresentation,root.ValdiaWeaponMotion,root.ValdiaMotionModel)})(typeof globalThis!=="undefined"?globalThis:this,function(B,W,M){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),id=v=>typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(v);
function settings(raw){
 const v=raw??{},sides={};if(v.enabled!==undefined&&typeof v.enabled!=="boolean")throw Error("モーション方式が不正です");
 const range=v.range??2;if(!Number.isInteger(range)||range<1||range>20)throw Error("距離は1〜20");
 for(const side of B.SIDES){const a=v.sides?.[side]??{},character=a.character??(side==="ally"?"mira":"enemy"),weapon=a.weapon??"sword",source=a.source??"auto",preferred={};if(!id(character)||!Object.hasOwn(W.templates,weapon)||!["auto","local","shared"].includes(source))throw Error("人物・武器・保管先が不正です");for(const p of Object.keys(M.poses)){const value=a.preferred?.[p];if(value!==undefined&&value!==""){if(!id(value))throw Error("モーションIDが不正です");preferred[p]=value}}const classId=a.classId??null,baseClassId=a.baseClassId??null;if(classId!==null&&!id(classId)||baseClassId!==null&&!id(baseClassId))throw Error("兵科IDが不正です");sides[side]={character,weapon,source,preferred,...(classId?{classId}:{}),...(baseClassId?{baseClassId}:{})}}
 return {enabled:v.enabled??false,range,sides}
}
// Presentation snapshots of the eight existing squad profiles. They never
// choose a move or change an AI order on the map.
const aiProfiles=Object.freeze({assault:'突撃',wait:'待機',guard:'防衛',cautious:'慎重',
 cooperate:'連携',support:'支援',retreat:'撤退',commander:'指揮官'});
function speechAI(mission={},individual={},stageProfile){
 const profile=mission?.guardRadius!=null?'guard':individual?.profile??mission?.profile??stageProfile;
 return Object.hasOwn(aiProfiles,profile)?profile:null;
}
// Preview pacing and stamina never consume SP or change a combat result.
function direction(raw) {
 if (!raw || typeof raw!=="object" || Array.isArray(raw)) throw Error("試写設定が不正です");
 const result={};
 for(const [k,max] of [["attackSta",999],["defenseSta",999],["openingMs",5000],["closingMs",5000]]){
  const n=raw[k]??0;
  if(!Number.isInteger(n)||n<0||n>max)throw Error("試写のSTA消費量または時間が範囲外です");
  result[k]=n;
 }
 for(const key of ["enemyTemper","enemyNation","enemyRank"]){
  if(raw[key]===undefined)continue;
  if(!id(raw[key]))throw Error("敵役の設定IDが不正です");
  result[key]=raw[key];
 }
 if(raw.lineSet!=null){
  if(!['acted','standard'].includes(raw.lineSet))throw Error('戦闘の台詞集が不正です');
  result.lineSet=raw.lineSet;
 }
 // An explicitly auditioned script line is scoped to one speaker and one
 // situation. Keep its conditions on save and accept no URLs here.
 if(raw.reading!==undefined){
  const r=raw.reading;
  if(!r||typeof r!=='object'||Array.isArray(r)||!id(r.actor)||
     !Object.hasOwn(M.heights??{},r.actor)||!speechActions.includes(r.action)||
     typeof r.text!=='string'||!r.text.trim()||r.text.length>240||
     (r.health!=null&&!speechHp.includes(r.health))||
     (r.staBand!=null&&!speechSta.includes(r.staBand))||
     (r.portraitExpression!=null&&!portraitExpressions.includes(r.portraitExpression)))
    throw Error('試写する台詞と条件を確認してください');
  result.reading={actor:r.actor,action:r.action,text:r.text.trim()};
  for(const k of ['health','staBand','portraitExpression'])if(r[k])result.reading[k]=r[k];
 }
 for(const key of ['enemyAI','enemyDefaultAI']){
  if(raw[key]==null||raw[key]==='')continue;
  if(typeof raw[key]!=='string'||!Object.hasOwn(aiProfiles,raw[key]))throw Error('部隊AIの種類が不正です');
  result[key]=raw[key];
 }
 return result;
}
// An optional opening hold shifts all cues and contacts by the same amount.
function opening(c) {
 const seconds=(c.scene.direction?.openingMs??0)/1000;
 if(!seconds)return c;
 for(const s of c.segments)for(const k of ["start","launch","release","impact","settle","end"]){
  if(Number.isFinite(s[k]))s[k]+=seconds;
 }
 for(const cue of c.cues)cue.time+=seconds;
 c.duration+=seconds;
 return c;
}
function techniqueFor(config,strike){
 const riding=/cavalry|knight-rider|horse/.test(config.classId??'')||strike.approach==='charge';
 if(riding)return config.weapon==='spear'?'couch':undefined;
 if(config.weapon==='sword')return config.character==='felix'?'lunge':'cleave';
 if(config.weapon==='axe')return 'breaker';
}
function normalize(input){const scene={...B.normalize(input),motion:settings(input.motion)};
 if(scene.motion.enabled)for(const side of B.SIDES){
  const id=scene.motion.sides[side].character;
  if(input.units[side].heightCm==null&&Object.hasOwn(M.heights??{},id))scene.units[side].heightCm=M.heights[id];
 }
 if(input.direction!==undefined)scene.direction=direction(input.direction);
 for(const [i,s] of scene.strikes.entries()){
  const a=input.strikes[i].approach;
  if(a!==undefined&&a!=="normal"&&a!=="charge")throw Error("攻撃の接近演出が不正");
  if(a==="charge"&&s.attackKind!=="followup")s.approach=a;
  const move=input.strikes[i].technique;
  if(move!=null){
   if(typeof move!=='string'||!Object.hasOwn(M.techniques??{},move))throw Error('攻撃動作が不正です');
   if(move===techniqueFor(scene.motion.sides[s.actor],s))s.technique=move;
  }
  const shot=input.strikes[i].shooting;
  if(shot!==undefined&&shot!=="standing"&&shot!=="snipe")throw Error("射撃の構えが不正です");
  if(shot==="snipe"&&s.attackKind!=="followup"&&scene.motion.sides[s.actor].weapon==="bow"&&
    !/cavalry|knight-rider|horse/.test(scene.motion.sides[s.actor].classId??""))s.shooting=shot;
 }
 return scene;
}

// Optional character-owned dialogue rules. Specific matches override generic lines.
const portraitExpressions=["normal","attack","guard","evade","hurt","lowhp","defeat","victory","surprise","anxiety","anger","roar","fatiguelight","fatiguemedium","fatigueheavy"];
const speechActions=["attack","followup","counter","preemptive","cover","area","critical","hit","guard","evade","defeat","victory","brace"];
const speechHp=["healthy","wounded","heavy","critical","defeated"],speechRank=["stronger","equal","weaker"];
const speechSta=["fresh","light","medium","heavy"];
function staBand(sta,maxSta){
 if(!Number.isFinite(sta)||!Number.isFinite(maxSta)||maxSta<=0||sta<0||sta>maxSta)return null;
 const ratio=sta/maxSta;
 return ratio<=.1?"heavy":ratio<=.3?"medium":ratio<=.6?"light":"fresh";
}
function speechContext(unit,opponent,hp,action){
 const ratio=hp/unit.maxHp,health=hp===0?"defeated":ratio<=.2?"critical":ratio<=.4?"heavy":ratio<.75?"wounded":"healthy";
 const rank=Number.isFinite(unit.level)&&Number.isFinite(opponent.level)?unit.level-opponent.level:null;
 return {action,health,staBand:staBand(unit.sta,unit.maxSta),opponentId:opponent.characterId,rank:rank===null?null:rank>=5?"weaker":rank<=-5?"stronger":"equal"};
}
function pickSpeech(rows,context,seed=0){
 if(!Array.isArray(rows))return undefined;
 const choices=rows.filter(r=>r&&typeof r.text==="string"&&r.text.trim()&&r.action===context.action&&(!r.health||r.health===context.health)&&(!r.rank||r.rank===context.rank)&&(!r.staBand||r.staBand===context.staBand)&&(!r.opponentId||r.opponentId===context.opponentId));
 if(!choices.length)return undefined;
 const score=r=>(r.opponentId?4:0)+(r.health?1:0)+(r.rank?1:0)+(r.staBand?1:0);
 const best=Math.max(...choices.map(score)),pool=choices.filter(r=>score(r)===best),v=pool[Math.abs(Math.trunc(Number.isFinite(seed)?seed:0))%pool.length];
 return {text:v.text,portrait:v.portrait??"",...(v.portraitExpression?{portraitExpression:v.portraitExpression}:{})};
}
function selectSpeech(event,profiles,seed=0,faces=[],base=""){
 const {attacker:a,defender:b,strike:s,kind}=event;
 const action=kind==="追撃："||s.attackKind==="followup"?"followup":kind==="先制反撃："?"preemptive":kind==="反撃："?"counter":kind==="援護："?"cover":kind==="範囲："?"area":"attack";
 const reaction=s.hpAfter===0?"defeat":!s.hit?"evade":s.reason==="guard"?"guard":"hit";
 const choose=(u,v,h,actions,isReaction=false)=>{const rows=Object.hasOwn(profiles??{},u.characterId)?profiles[u.characterId]:[];for(const action of actions){const context=speechContext(u,v,h,action),line=pickSpeech(rows,context,seed);if(line)return {...line,portrait:line.portrait||faceURL(faces,u.characterId,action,base,line.portraitExpression,{...context,criticalHit:isReaction&&!!s.hit&&!!s.critical})}}};
 const afterSta=Number.isFinite(b.sta)&&Number.isFinite(b.maxSta)&&b.maxSta>0?Math.round(Math.max(0,Math.min(b.maxSta,b.sta-Math.max(0,Number(s.extraFatigue)||0)))*100)/100:b.sta;
 const attack=choose(a,b,a.hp,action==="followup"?["followup","attack"]:[...(s.critical?["critical"]:[]),action,"attack"]),reply=choose({...b,sta:afterSta},a,s.hpAfter,[reaction,...(reaction==="guard"?["hit"]:[])],true);
 return {...(attack?{attack}:{}),...(reply?{reaction:reply}:{})};
}

// Character-owned speech definitions, separate from individual scene JSON and images.
const speechStorageKey="valdia-character-battle-speech-v1";
function emptySpeech(){return {schema:"valdia-character-battle-speech",version:1,profiles:{}}}
function normalizeSpeech(raw){
 if(raw?.schema!=="valdia-character-battle-speech"||raw.version!==1||!raw.profiles||typeof raw.profiles!=="object"||Array.isArray(raw.profiles))throw Error("戦闘セリフJSONの形式が不正です");
 const entries=Object.entries(raw.profiles);if(entries.length>500)throw Error("人物は最大500件");
 const profiles=Object.create(null);let total=0;
 for(const [character,rows] of entries){
  if(!id(character)||["__proto__","constructor","prototype"].includes(character)||!Array.isArray(rows)||rows.length>200)throw Error("人物IDまたはセリフ件数が不正です");
  total+=rows.length;if(total>10000)throw Error("セリフ件数が多すぎます");
  profiles[character]=rows.map(r=>{
   if(!r||!speechActions.includes(r.action)||typeof r.text!=="string"||!r.text.trim()||r.text.length>240)throw Error("行動分類・セリフが不正です");
   const health=r.health??"",rank=r.rank??"",opponentId=r.opponentId??"",portrait=r.portrait??"",sta=r.staBand??"";
   if(health&&!speechHp.includes(health)||rank&&!speechRank.includes(rank)||opponentId&&!id(opponentId)||sta&&!speechSta.includes(sta))throw Error("セリフ条件が不正です");
   if(r.action==="defeat"&&health&&health!=="defeated"||r.action!=="defeat"&&health==="defeated")throw Error("HP0%は撃破専用です");
   if(typeof portrait!=="string"||portrait.length>1024||/[\u0000-\u0020\\]/.test(portrait)||/^(?:\/\/|\/|[a-z][a-z0-9+.-]*:)/i.test(portrait)&&!/^https:\/\//i.test(portrait))throw Error("顔画像の参照が不正です");
   const portraitExpression=r.portraitExpression??"";if(portraitExpression&&!portraitExpressions.includes(portraitExpression))throw Error("顔画像の表情が不正です");
   return {action:r.action,health,rank,opponentId,text:r.text.trim(),portrait,...(sta?{staBand:sta}:{}),...(portraitExpression?{portraitExpression}:{})};
  });
 }
 return {schema:raw.schema,version:1,profiles};
}

// Existing character image index only; reference/unapproved art is excluded.
function faceIndex(raw){
 if(raw?.schema!=="valdia-github-character-library"||raw.version!==1||!Array.isArray(raw.assets))throw Error("人物画像索引が不正です");
 const faces=[];
 for(const x of raw.assets){
  if(!x||!id(x.id)||!id(x.character)||x.category!=="face"||!["ready","adopted","採用済み","正式採用"].includes(x.status))continue;
  if(typeof x.path!=="string"||!x.path.startsWith("characters/")||!/[.]png$/i.test(x.path)||/[\\?#%\u0000-\u001f]/.test(x.path)||x.path.split("/").some(s=>!s||s==="."||s===".."))continue;
  faces.push({id:x.id,character:x.character,expression:x.expression??"normal",path:x.path});
 }
 return faces;
}
function faceURL(faces,character,action,base,explicit="",context={}){
 const expression=({attack:"attack",followup:"attack",counter:"attack",preemptive:"attack",cover:"attack",area:"attack",critical:"attack",brace:"guard",hit:"hurt",guard:"guard",evade:"evade",defeat:"defeat",victory:"victory"})[action]??"normal";
 const own=faces.filter(x=>x.character===character);
 const fatigue=({heavy:["fatigueheavy","fatiguemedium","fatiguelight"],medium:["fatiguemedium","fatiguelight"],light:["fatiguelight"]})[context.staBand]??[];
 const candidates=explicit?[explicit]:action==="defeat"||context.health==="defeated"?["defeat","normal"]:[
  ...(context.criticalHit?["surprise"]:[]),
  ...(context.health==="critical"?["anxiety","lowhp"]:[]),
  ...fatigue,expression,"normal"];
 const x=candidates.map(e=>own.find(v=>v.expression===e)).find(Boolean);
 if(!x)return "";
 // Only the editor creates these in-memory object URLs from its own IndexedDB blobs.
 return typeof x.localURL==="string"&&x.localURL.startsWith("blob:")?x.localURL:typeof x.path==="string"?base+x.path.split("/").map(encodeURIComponent).join("/"):"";
}
function speechProfiles(shared,local){
 return {...normalizeSpeech(shared).profiles,...normalizeSpeech(local).profiles};
}

// Read-only bridge from a confirmed stage strike. Combat remains authoritative.
// Map weather levels 0..3 are fixed per stage. Battle-only settings are derived, not saved twice.
function environmentFromMap(raw){
 const level=k=>Math.max(0,Math.min(3,Math.round(Number(raw?.[k])||0))),rain=level("rain"),snow=level("snow"),fog=level("fog"),wind=level("wind"),thunder=level("thunder"),strength=[0,35,65,100];
 // One precipitation type is supported; choose the stronger, rain on ties.
 const wet=rain>0&&rain>=snow,icy=snow>rain;
 const weather=wet?(rain===3||wind===3&&thunder?"heavyRain":"rain"):icy?(snow===3||wind===3?"blizzard":"snow"):fog?(fog===3?"denseFog":"fog"):thunder?"cloudy":"clear";
 return {weather,intensity:strength[wet?rain:icy?snow:fog||thunder],fogOverlay:wet||icy?strength[fog]:0,windDirection:"right",windSpeed:[0,35,85,150][wind],lightning:thunder>0,lightningInterval:[60,24,14,8][thunder],lightningStrength:[0,35,65,85][thunder],rainVolume:wet?strength[rain]:0,windVolume:strength[wind],thunderVolume:strength[thunder],rumbleVolume:[0,12,24,35][thunder]};
}
function fromStrike({attacker,defender,strike,range=1,terrain="plain",terrains=null,night=false,timeOfDay,dialogue,approach,kind,battleTerrain,mapWeather,enemyMission,stageProfile,skillId}){
 if(!attacker||!defender||attacker.side===defender.side||!B.SIDES.includes(attacker.side)||!B.SIDES.includes(defender.side))throw Error("戦闘参加者が不正です");
 terrain=battleTerrain??terrains?.[defender.side]??terrain;
 const scene={format:"valdia-battle-presentation",version:1,title:attacker.name+" → "+defender.name,terrain,night:timeOfDay===undefined?night:timeOfDay==="night",...(timeOfDay===undefined?{}:{timeOfDay}),...(mapWeather===undefined?{}:{environment:environmentFromMap(mapWeather)}),...(terrains?{layout:{sides:Object.fromEntries(B.SIDES.map(side=>[side,{terrain:terrains[side]??terrain}]))}}:{}),units:{},strikes:[],motion:{enabled:true,range,sides:{}}};
 const types={lance:"spear",dagger:"sword",crossbow:"bow",longbow:"bow"};
 for(const u of [attacker,defender]){
  const mapped=types[u.weaponType]??u.weaponType,weapon=Object.hasOwn(W.templates,mapped)?mapped:u.weaponType==null?"unarmed":"common";
  scene.units[u.side]={name:u.name,weapon:W.templates[weapon].label,hp:u.hp,maxHp:u.maxHp,sp:u.sp??0,maxSp:u.maxSp??0,
   heightCm:u.heightCm??(Object.hasOwn(M.heights??{},u.characterId)?M.heights[u.characterId]:175)};
  scene.motion.sides[u.side]={character:u.characterId,weapon,source:"auto",classId:u.classId,baseClassId:u.baseClassId};
  if(u.side==='enemy'){
    const profile=speechAI(enemyMission??u.mission,u.ai,stageProfile);
    if(profile)scene.direction={enemyDefaultAI:profile};
  }
 }
 if(!strike||!Number.isInteger(strike.hpAfter)||strike.hpAfter<0||strike.hpAfter>defender.hp||(!strike.hit&&strike.hpAfter!==defender.hp))throw Error("確定戦闘結果が不正です");
 scene.strikes.push({actor:attacker.side,outcome:!strike.hit?"miss":strike.critical?"critical":"hit",style:W.templates[scene.motion.sides[attacker.side].weapon].style,damage:defender.hp-strike.hpAfter,spCost:0,...(kind==="追撃："||strike.attackKind==="followup"?{attackKind:"followup"}:{}),...(approach==="charge"&&!kind&&strike.attackKind!=="followup"?{approach:"charge"}:{}),...(dialogue===undefined?{}:{dialogue})});
 // Read the confirmed primary attack only. Older map events carry the
 // active passive IDs and movement on the unit, but omit passiveEffects.
 const effects=strike.passiveEffects;
 const snipe=Array.isArray(effects)?effects.some(e=>e?.side==="attacker"&&e.id==="snipe"):
   Array.isArray(attacker.passiveIds)&&attacker.passiveIds.includes("snipe");
 if(!kind&&(!strike.attackKind||strike.attackKind==="primary"||strike.attackKind==="normal")&&
    !attacker.moved&&(attacker.movedSteps??0)===0&&(snipe||skillId==="snipe"))
  scene.strikes[0].shooting="snipe";
 return normalize(scene);
}


function fromExchange(events){
 if(!Array.isArray(events)||events.length<1||events.length>3)throw Error("攻防イベント数が不正です");
 const first=events[0],primary=events.find(e=>!e.kind),battleTerrain=first.battleTerrain??(primary?primary.terrains?.[primary.defender.side]??primary.terrain:undefined);
 const scene=fromStrike({...first,battleTerrain});
 const hp=Object.fromEntries(B.SIDES.map(s=>[s,scene.units[s].hp]));
 const ids=Object.fromEntries([events[0].attacker,events[0].defender].map(u=>[u.side,u.id]));
 for(const [i,event] of events.entries()){
  const next=fromStrike(event);
  for(const u of [event.attacker,event.defender]){
   if(u.id!==ids[u.side]||u.hp!==hp[u.side])throw Error("攻防参加者・HPの連続性が不正です");
   const a=scene.motion.sides[u.side],b=next.motion.sides[u.side];
   if(a.character!==b.character||a.weapon!==b.weapon||a.classId!==b.classId||a.baseClassId!==b.baseClassId)throw Error("攻防中の外見条件が変化しました");
  }
  hp[event.defender.side]=event.strike.hpAfter;
  if(i)scene.strikes.push(next.strikes[0]);
 }
 return normalize(scene);
}

function create(){
 let local=M.empty(),shared=M.empty();
 function setLibraries(l,s){const a=M.normalize(l??M.empty()),b=M.normalize(s??M.empty());local=a;shared=b}
 function getLibrary(a){if(a.source==="local")return local;if(a.source==="shared")return shared;return M.merge(local,shared).data}
 function compile(input,previewFollowupMs={},previewAttackMs={},previewReactionMs={},previewTracks={}){
  const scene=normalize(input),c=B.compile(scene);c.scene=scene;if(!scene.motion.enabled)return opening(c);
  const first=scene.strikes[0],firstWeapon=first&&scene.motion.sides[first.actor].weapon;
  let cursor=first?.approach==="charge"&&W.templates[firstWeapon]?.style==="melee"?0:.35;const segments=[],cues=[];let previous=null;
  for(const s of c.segments){const a=scene.motion.sides[s.actor],b=scene.motion.sides[s.target],base=W.templates[a.weapon],next=scene.strikes[s.index+1],nextStyle=next?W.templates[scene.motion.sides[next.actor].weapon].style:null,positions=B.positionPlan(previous,s.actor,base.style,base.reach,nextStyle,scene.strikes[s.index].approach==="charge"),w=W.compile(getLibrary(a),{actor:s.actor,character:a.character,targetCharacter:b.character,weapon:a.weapon,targetWeapon:b.weapon,range:scene.motion.range,outcome:s.outcome,attackKind:s.attackKind,previewTracks:previewTracks[s.actor],targetTracks:previewTracks[s.target],previewFollowupMs:previewFollowupMs[s.actor],previewAttackMs:previewAttackMs[s.actor],previewReactionMs:previewReactionMs[s.target],motionSpeed:scene.motionSpeed,defeated:s.after.hp[s.target]===0,preferred:a.preferred,targetPreferred:b.preferred,targetLibrary:getLibrary(b),classId:a.classId,baseClassId:a.baseClassId,targetClassId:b.classId,targetBaseClassId:b.baseClassId,approach:scene.strikes[s.index].approach,positions,chargeDuration:scene.layout.charge.duration,
     technique:scene.strikes[s.index].technique,poses:scene.assets[s.actor].poses});
   if(w.technique)s.technique=w.technique;
   if(scene.strikes[s.index].shooting==="snipe"){
    s.shooting="snipe";
    // Extra anticipation belongs before the loose. Imported cels retain
    // their own exposure timings, including a marked first frame.
    if(!w.customAttack&&!w.actorSet[w.attackPose].motion&&!previewTracks[s.actor]?.ready){
     const hold=Math.max(0,960/scene.motionSpeed.attack-w.release);
     for(const key of ["ready","attackStart","release","impact","recoverStart","end"])w[key]+=hold;
    }
   }
   const start=cursor,launch=start+w.attackStart/1000,release=start+w.release/1000,impact=start+w.impact/1000,stop=B.hitStopSeconds(scene,s),settle=start+w.recoverStart/1000+stop,end=start+w.end/1000+stop;
   segments.push({...s,positions,...(w.charge?{approach:"charge"}:{}),style:w.base.style,start,launch,release,impact,hitStopSeconds:stop,settle,end,timing:{windup:launch-start,travel:impact-launch,impact:settle-impact-stop,recover:end-settle},weaponMotion:w});
   cues.push({time:impact,kind:"impact",index:s.index,actor:s.actor,target:s.target,outcome:s.outcome,damage:s.damage,sound:s.sound});previous=positions.end;cursor=end+(base.style==="melee"&&nextStyle==="melee"?.06:.18)
  }
  return opening({...c,segments,cues,duration:B.durationWithDamage(scene,segments,cursor+.65)})
 }
 function segmentAt(c,t){return c.segments.find(s=>t<s.end)||c.segments[c.segments.length-1]}
 function layoutAt(c,t){
  if(!c.scene.motion?.enabled)return B.layoutAt(c,t);
  const s=segmentAt(c,t),l=c.scene.layout,w=s?.weaponMotion,geometry=B.splitGeometry(l);
  if(l.mode!=="shared"&&w?.charge&&t<s.launch){
   const elapsed=Math.max(0,t-s.start),p=Math.max(0,Math.min(1,elapsed/Math.max(.001,s.launch-s.start))),ease=x=>{const v=Math.max(0,Math.min(1,x));return v*v*(3-2*v)};
   const paired=l.mode==="split";
   const reveal=paired?1:ease((p-.36)/.18),merge=ease((p-.77)/.17),dir=s.actor==="ally"?1:-1,center=50+dir*66*(1-reveal),cfg=l.charge;
   const stage=!paired&&p<.36?"solo":!paired&&p<.54?"reveal":p<.77?"split":p<.94?"merge":"contact";
   return {split:(paired||p>=.36)&&merge<1,chargeTransition:merge<1,chargeActor:s.actor,chargeStage:stage,chargeReveal:reveal,chargeMerge:merge,splitOpacity:1-merge,chargeTargetOpacity:ease((reveal-.18)/.65),chargeScroll:cfg.scroll?cfg.speed/100:0,chargeScrollTime:Math.min(elapsed,(s.launch-s.start)*.77),...B.splitGeometry(l,center)};
  }
  return {split:l.mode!=="shared"&&!!w?.split,splitOpacity:1,...geometry}
 }
 function evaluate(c,t){
  // A seek control yields 1.95 for a computed cue of 1.9500000000000002.
  // Quantize that round-off once, before HP, drawing and hit stop diverge.
  const at=Number.isFinite(t)&&segmentAt(c,t)?.impact;
  if(Number.isFinite(at)&&Math.abs(t-at)<1e-9)t=at;
  const f=B.evaluate(c,t);if(!c.scene.motion?.enabled)return f;
  const s=segmentAt(c,f.time);f.layout=layoutAt(c,f.time);
  if(!s)return f;
  const w=s.weaponMotion;let motion;
  if(f.time<s.start){
   motion={units:{}};for(const side of B.SIDES){const isActor=side===s.actor;motion.units[side]={...W.sample((isActor?w.actorSet:w.targetSet).idle,"idle",f.time*1000,side),x:s.positions.start[side],y:.8}}
  }else{
   const ms=(B.motionTime(s,f.time)-s.start)*1000;
   // Frame boundary compensation must never anticipate a lethal hit.
   motion=W.evaluate(w,f.time<s.impact?Math.min(w.impact-1e-9,ms+1e-7):Math.min(w.end,Math.max(w.impact,ms+1e-7)));
  }
  for(const side of B.SIDES){const u=motion.units[side];f.units[side]={...f.units[side],x:u.x,y:u.y,pose:u.pose,poseTime:u.reactionTime??f.units[side].poseTime,motionFrame:{...u,character:c.scene.motion.sides[side].character}}}
  if(f.layout.chargeTransition){
   const l=f.layout,a=f.units[s.actor],b=f.units[s.target],dir=s.actor==="ally"?1:-1,solo=.5-dir*.04,sideX=.5-dir*.25,staged=solo+(sideX-solo)*l.chargeReveal;
   a.x=staged+(a.x-staged)*l.chargeMerge;b.opacity*=l.chargeTargetOpacity;
  }
  if(f.time>=s.start&&f.time<s.end){
   f.phase=motion.phase;const p=motion.projectile;
   if(p)f.effect={kind:"projectile",style:s.style,x:p.x,y:p.y,opacity:1};
   else if(f.effect?.kind==="projectile")f.effect=null;
  }
  return f
 }
 function choices(sideConfig,pose){const a=sideConfig,l=getLibrary(a);const choice=W.pick(l,a.character,a.weapon,pose,a.preferred?.[pose],a.classId,a.baseClassId,a.preferred?.attack);return l.motions.filter(m=>choice.alternatives.includes(m.id))}
 return {...B,normalize,compile,evaluate,layoutAt,setLibraries,choices,templates:W.templates,motionPoses:M.poses,settings}
}
return {create,settings,techniqueFor,environmentFromMap,fromStrike,fromExchange,aiProfiles,speechAI,selectSpeech,pickSpeech,speechContext,speechActions,speechHp,speechRank,speechSta,staBand,portraitExpressions,emptySpeech,normalizeSpeech,speechStorageKey,faceIndex,faceURL,speechProfiles}
});


