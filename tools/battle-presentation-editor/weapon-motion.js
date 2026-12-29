/* 戦闘演出用武器モーション v0.2／ゲーム未接続。workbench原本から移植 */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("../character-graphics-editor/motion-model.js"));else root.ValdiaWeaponMotion=factory(root.ValdiaMotionModel)})(typeof globalThis!=="undefined"?globalThis:this,function(M){
"use strict";
if(!M)throw Error("Motion model required");
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,p)=>a+(b-a)*clamp(p,0,1),smooth=p=>{p=clamp(p,0,1);return p*p*(3-2*p)};
const templates={
 common:{label:"共通",style:"melee",ready:240,move:350,attack:340,marker:150,flight:0,recover:420,reach:.15,projectile:null},
 sword:{label:"剣",style:"melee",ready:220,move:360,attack:340,marker:130,flight:0,recover:400,reach:.13,projectile:null},
 axe:{label:"斧",style:"melee",ready:340,move:390,attack:430,marker:230,flight:0,recover:500,reach:.14,projectile:null},
 spear:{label:"槍",style:"melee",ready:270,move:300,attack:360,marker:160,flight:0,recover:390,reach:.22,projectile:null},
 bow:{label:"弓",style:"ranged",ready:420,move:0,attack:320,marker:160,flight:550,recover:360,reach:.0,projectile:"arrow"},
 magic:{label:"魔法",style:"magic",ready:650,move:0,attack:430,marker:220,flight:650,recover:460,reach:.0,projectile:"magic"},
 cavalry:{label:"騎兵",style:"melee",ready:250,move:700,attack:300,marker:125,flight:0,recover:650,reach:.16,projectile:null},
 unarmed:{label:"素手",style:"melee",ready:180,move:290,attack:260,marker:110,flight:0,recover:340,reach:.11,projectile:null}
};
for(const t of Object.values(templates))Object.freeze(t);Object.freeze(templates);
const poses=["idle","ready","move","attack","followup","critical","guard","evade","hit","defeat","recover"];
function library(raw){return M.normalize(raw??M.empty())}
function pick(data,character,weapon,pose,preferredId=null,classId=null,baseClassId=null,normalPreferred=null){
 const all=data.motions.filter(m=>m.character===character&&m.frames.length);
 // No class specified: legacy/basic motions only. Class-specific incomplete frames fall back.
 const scopes=[...new Set([classId,baseClassId].filter(Boolean)),null];
 const eligible=m=>(pose!=="followup"&&!m.classId)||m.frames.every(f=>f.source!=="pending");
 const orderFor=pose==="critical"?[[weapon,"critical"],["common","critical"],[weapon,"attack"],["common","attack"]]:[[weapon,pose],["common",pose]];
 let list=[];
 for(const scope of scopes){const candidates=all.filter(m=>(m.classId??null)===scope&&eligible(m)&&orderFor.some(([w,p])=>m.weapon===w&&m.pose===p));if(candidates.length){list=candidates;break}}

 const order=pose==="critical"?[[weapon,"critical"],["common","critical"],[weapon,"attack"],["common","attack"]]:[[weapon,pose],["common",pose]];
 if(preferredId){const chosen=list.find(m=>m.id===preferredId&&order.some(([w,p])=>m.weapon===w&&m.pose===p));if(chosen)return {motion:chosen,level:chosen.weapon===weapon?"weapon":"common",fallbackPose:chosen.pose!==pose,alternatives:list.filter(m=>order.some(([w,p])=>m.weapon===w&&m.pose===p)).map(m=>m.id)}}
 for(const [w,p] of order){
  const choices=list.filter(m=>m.weapon===w&&m.pose===p).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  if(choices.length){const m=choices.find(m=>m.id===preferredId)||choices[0];return {motion:m,level:w===weapon?"weapon":"common",fallbackPose:p!==pose,alternatives:list.filter(m=>order.some(([w,p])=>m.weapon===w&&m.pose===p)).map(x=>x.id)}}
 }
 if(pose==="followup"){const normal=pick(data,character,weapon,"attack",normalPreferred||preferredId,classId,baseClassId);return {...normal,fallbackPose:!!normal.motion}}
 return {motion:null,level:"placeholder",fallbackPose:false,alternatives:[]};
}
function chooseSet(data,character,weapon,preferred={},classId=null,baseClassId=null){
 const set={};for(const pose of poses)set[pose]=pick(data,character,weapon,pose,preferred[pose],classId,baseClassId,preferred.attack);return set
}
function checkWeapon(w){if(!Object.hasOwn(templates,w))throw Error("Unknown weapon");return templates[w]}
function length(choice,fallback){return choice.motion?M.duration(choice.motion):fallback}
function marker(choice,fallback,total){if(!choice.motion)return fallback;const explicit=M.impactTime(choice.motion);return explicit===null?Math.floor(total*.45):explicit}
function compile(raw,request){
 const data=library(raw),actor=request.actor??"ally",weapon=request.weapon??"common",outcome=request.outcome??"hit";
 if(!["ally","enemy"].includes(actor)||!["hit","miss","guard","critical","defeat"].includes(outcome))throw Error("Invalid actor/outcome");
 if(typeof request.character!=="string"||!request.character||typeof request.targetCharacter!=="string"||!request.targetCharacter)throw Error("Character IDs required");
 const base=checkWeapon(weapon),targetWeapon=request.targetWeapon??"common";checkWeapon(targetWeapon);
 const range=request.range??(base.flight?2:1);if(!Number.isInteger(range)||range<1||range>20)throw Error("Invalid range");
 const actorSet=chooseSet(data,request.character,weapon,request.preferred,request.classId,request.baseClassId),targetSet=chooseSet(request.targetLibrary?library(request.targetLibrary):data,request.targetCharacter,targetWeapon,request.targetPreferred,request.targetClassId,request.targetBaseClassId);
 const attackPose=request.attackKind==="followup"?"followup":outcome==="critical"?"critical":"attack",atk=actorSet[attackPose];
 const reactionPose=request.defeated?"defeat":({miss:"evade",guard:"guard",defeat:"defeat",hit:"hit",critical:"hit"}[outcome]);
 const positions=request.positions??null,charge=request.attackKind!=="followup"&&request.approach==="charge"&&base.style==="melee"&&(!positions||positions.advance>.30);
 const moveRate=request.motionSpeed?.move??1,attackRate=request.motionSpeed?.attack??1;
 if(!Number.isFinite(moveRate)||moveRate<.5||moveRate>2||!Number.isFinite(attackRate)||attackRate<.5||attackRate>2)throw Error("Invalid motion speed");
 // Per-cel exposure sheets from the preview editor. Omitted by the gameplay bridge.
 const tracks=request.previewTracks;
 const override=(data,original)=>Number.isInteger(data?.duration)&&data.duration>=40&&data.duration<=96000?data.duration:original;
 const hitTrack=tracks?.[attackPose]??(attackPose==="critical"&&atk.motion?.pose!=="critical"?tracks?.attack:null);
 // A selected gesture takes the place of automatic art. Assigned frames,
 // explicit motion IDs and local preview timing still have priority.
 const specific=request.poses?.[attackPose]||request.preferred?.[attackPose]||
   (attackPose!=='attack'&&(request.poses?.attack||request.preferred?.attack));
 const gesture=!specific&&Object.hasOwn(M.techniques??{},request.technique)?M.techniques[request.technique]:null;
 // The procedural approach has its own cadence. Do not inherit a long
 // hold or unrelated footstep markers from an automatically matched atlas.
 const approach=(pose,fallback)=>override(tracks?.[pose],gesture&&!request.preferred?.[pose]&&!request.poses?.[pose]?
   fallback:length(actorSet[pose],fallback));
 const ready=charge?0:approach('ready',base.ready),stride=approach('move',base.move);
 const rawMove=charge?clamp(Math.round((request.chargeDuration??2)*1000),1400,4000):base.flight?0:positions?positions.advance<.001?0:Math.max(80,Math.round(stride*Math.min(1,positions.advance/Math.max(.01,.52-base.reach)))):stride;
 const trialMs=override(hitTrack,attackPose==="followup"?request.previewFollowupMs:attackPose==="attack"?request.previewAttackMs:null),preview=Number.isInteger(trialMs)&&trialMs>=40&&trialMs<=96000?trialMs:null,useGesture=gesture&&preview===null,
   rawAttack=preview??(useGesture?gesture.frames*gesture.ms:length(atk,base.attack)),
   rawAt=useGesture?gesture.impact*gesture.ms:preview!==null?(Number.isInteger(hitTrack?.contact)&&hitTrack.contact>=0&&hitTrack.contact<preview?hitTrack.contact:Math.round(preview*.5)):marker(atk,base.marker,rawAttack),
   move=rawMove/moveRate,attack=rawAttack/attackRate,at=rawAt/attackRate,flight=base.flight?base.flight+Math.min(8,Math.max(0,range-2))*90:0;
 const linked=gesture&&hitTrack?.technique===request.technique&&preview!==null&&
   Array.isArray(hitTrack.exposures)&&hitTrack.exposures.reduce((t,n)=>t+n,0)===preview;
 const attackStart=ready+move,release=attackStart+at,impact=release+flight,reactionTrial=override(request.targetTracks?.[reactionPose],["hit","guard","evade"].includes(reactionPose)?request.previewReactionMs?.[reactionPose]:null),reaction=Number.isInteger(reactionTrial)&&reactionTrial>=40&&reactionTrial<=96000?reactionTrial:length(targetSet[reactionPose],360);
 // A reaction marker is the cel that must already be on screen at contact.
 // Unmarked imported drawings keep their original start-at-impact convention.
 const defensive=reactionPose==="guard"||reactionPose==="evade";
 const custom=Number.isInteger(reactionTrial),art=targetSet[reactionPose].motion;
 const mark=custom?request.targetTracks?.[reactionPose]?.contact:art?M.impactTime(art):
   (reactionPose==="guard"?120:reactionPose==="evade"?145:null);
 const anticipation=defensive&&Number.isFinite(mark)&&mark>0&&mark<reaction?mark:0;
 const lead=Math.min(impact,anticipation);
 // Keep later strikes at the times in the saved scene. The unused part of
 // anticipation may extend the procedural return, never a custom drawing.
 // A long defeat sheet can outlast the entire cut. Return the sword on
 // the normal beat while the target continues the remainder of the sheet.
 const response=reactionPose==="defeat"?Math.min(360,reaction):reaction;
 const original=Math.max(attackStart+attack,impact+response);
 const recoverStart=tracks?.recover||actorSet.recover.motion?original:Math.max(attackStart+attack,impact+response-anticipation);
 const recover=approach("recover",base.recover)+(original-recoverStart);
 const actorEnd=recoverStart+recover,end=reactionPose==="defeat"?Math.max(actorEnd,impact+reaction):actorEnd;
 const info={};
 if(linked||useGesture){
  info.technique=request.technique;
  if(linked)info.exposures=hitTrack.exposures;
  info.plant=attackStart+at*(gesture.plant??gesture.impact)/gesture.impact;
 }
 return {...info,weapon,actor,outcome,range,base,charge,positions,actorSet,targetSet,customMove:!!tracks?.move,customAttack:preview!==null,attackPose,reactionPose,reaction,anticipation,lead,ready,move,attack,moveRate,attackRate,attackStart,release,impact,flight,recoverStart,recover,end,split:base.style!=="melee"&&range>1};
}
function sample(choice,pose,ms,side,hold=false,forceLoop=false){
 const m=choice.motion,frame=m?M.frameAt(hold?{...m,loop:false}:forceLoop?{...m,loop:true}:m,ms):-1,f=frame>=0?m.frames[frame]:null;
 return {pose,sourcePose:m?.pose??null,motionId:m?.id??null,appearanceClassId:m?.classId??null,source:f?.source??"pending",assetId:f?.assetId??"",frameId:f?.id??null,frameIndex:frame,level:choice.level,placeholder:!f||f.source==="pending",anchorX:m?(m.facing===(side==="ally"?"right":"left")?m.anchorX:1-m.anchorX):.5,anchorY:m?.anchorY??.95,mirror:m?m.facing!==(side==="ally"?"right":"left"):false,width:m?.width??1024,height:m?.height??1024};
}
function evaluate(c,time){
 const t=clamp(Number.isFinite(time)?time:0,0,c.end),side=c.actor,other=side==="ally"?"enemy":"ally",dir=side==="ally"?1:-1,start=c.positions?.start[side]??(side==="ally"?.24:.76),target=c.positions?.start[other]??(side==="ally"?.76:.24);
 const origin=c.charge&&!c.positions?start-dir*.15:start,distance=c.positions?.advance??(c.base.flight?0:Math.max(0,Math.abs(target-start)-c.base.reach));
 let ax=start,bx=target,pose="idle",local=t,phase="待機";
 if(t<c.ready){pose="ready";phase="構え"}
 else if(t<c.attackStart){pose="move";phase=c.charge?"騎兵突撃":"踏み込み";local=t-c.ready;const p=clamp(local/Math.max(1,c.move),0,1);ax=c.charge?lerp(origin,start+dir*distance,.35*p+.65*p*p):start+dir*distance*smooth(p)}
 else if(t<c.recoverStart){pose=c.attackPose;local=t-c.attackStart;ax+=dir*distance;phase=t<c.release?"攻撃":t<c.impact?"飛翔":"命中・反応"}
 else if(t<c.recoverStart+c.recover){pose="recover";phase="復帰";local=t-c.recoverStart;if(c.positions){const p=smooth(local/Math.max(1,c.recover));ax=lerp(c.positions.contact[side],c.positions.end[side],p);bx=lerp(c.positions.contact[other],c.positions.end[other],p)}else ax+=dir*distance*(1-smooth(local/Math.max(1,c.recover)))}
 else{phase="終了";if(c.positions){ax=c.positions.end[side];bx=c.positions.end[other]}}
 const hit=t>=c.impact,reactDuration=c.reaction??length(c.targetSet[c.reactionPose],360);
 const lead=c.lead||0,mark=c.anticipation||0;
 const elapsed=hit?t-c.impact+mark:lead?mark*(1+(t-c.impact)/lead):-1;
 const react=elapsed>=0&&(c.reactionPose==="defeat"||elapsed<reactDuration),bp=react?c.reactionPose:"idle";
 if(react&&c.reactionPose!=="defeat"&&c.outcome!=="guard"){
   const p=mark?(hit?.5+.5*(elapsed-mark)/(reactDuration-mark):.5*elapsed/mark):elapsed/reactDuration;
   bx+=dir*(c.outcome==="miss"?.06:.025)*Math.sin(Math.PI*clamp(p,0,1));
 }
 const a={...sample(c.actorSet[pose],pose,local*(pose==="move"?(c.moveRate??1):pose===c.attackPose?(c.attackRate??1):1),side,pose===c.attackPose,c.charge&&pose==="move"),x:ax,y:.80},b={...sample(c.targetSet[bp],bp,react?elapsed:t,other,bp==="defeat"),x:bx,y:.80};
 if(react&&mark)b.reactionTime=elapsed/1000;
 const projectile=c.flight&&t>=c.release&&t<c.impact?{type:c.base.projectile,x:lerp(start,target,(t-c.release)/c.flight),y:.55,direction:dir}:null;
 return {time:t,phase,split:c.split,units:{[side]:a,[other]:b},projectile,impact:hit,done:t>=c.end};
}
return {templates,library,pick,chooseSet,compile,evaluate,sample}
});


