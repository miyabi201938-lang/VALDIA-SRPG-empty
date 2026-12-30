(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaReactionFX=api})(globalThis,function(){
"use strict";
const effects=[["auto","自動（共通素材／標準）"],["spark","金属火花"],["flash","斬撃閃光"],["ring","防御の光輪"],["dust","回避の風"],["none","なし"]];
const sounds=[["auto","自動（共通素材／標準）"],["metal","金属の打ち合い"],["heavy","重い衝撃音"],["swing","風切り音"],["sharp","鋭い斬撃音"],["sword","剣を振る"],["thrust","突き・槍"],["axe","斧の振り下ろし"],["bow","弓の発射"],["magic","魔法の発射"],["punch","打撃"],["stepDirt","土・草の足音"],["stepStone","石畳の足音"],["stepArmor","鎧の足音"],["stepWater","水辺の足音"],["hoof","馬の蹄"],["armor","鎧を構える音"],["fall","倒れる音"],["none","なし"]];
const defaults={guard:{effect:"spark",sound:"metal"},hit:{effect:"flash",sound:"heavy"},miss:{effect:"dust",sound:"swing"},critical:{effect:"spark",sound:"sharp"}};
function resolve(outcome,settings={},shared=null,manual=""){
 const d=defaults[outcome];if(!d)return {effect:"none",sound:"none",url:""};
 const fx=settings.effect??"auto",se=settings.sound??"auto";
 return {effect:fx==="auto"?(shared?.effectId?"shared":d.effect):fx,
 sound:se==="auto"?(manual||shared?.sound?"url":d.sound):se,
 url:se==="auto"?manual||shared?.sound||"":""};
}
const actions={attack:"通常攻撃",followup:"追撃",move:"走行・踏み込み",ready:"構え",defeat:"撃破・倒れる"};
function actionDefault(action,{weapon="common",terrain="plain",style="melee",mounted=false,technique}={}){
 if(action==="ready")return ["sword","axe","spear","cavalry"].includes(weapon)?"armor":"none";
 if(action==="defeat")return "fall";
 if(action==="move")return mounted||weapon==="cavalry"?"hoof":terrain==="water"?"stepWater":["city","fort","road"].includes(terrain)?"stepStone":"stepDirt";
 if(technique==="lunge"||action==="followup"&&weapon==="sword")return "thrust";
 return ({sword:"sword",spear:"thrust",axe:"axe",bow:"bow",magic:"magic",cavalry:"thrust",unarmed:"punch"})[weapon]||(style==="ranged"?"bow":style==="magic"?"magic":"sword")
}
function resolveAction(action,settings={},context={},shared=null){
 const sound=settings.sound??"auto";
 return {sound:sound==="auto"?(shared?.sound?"url":actionDefault(action,context)):sound,url:sound==="auto"?shared?.sound||"":"",effect:"none"}
}
function actionCues(compiled){
 const a=[];for(const s of compiled.segments){
 const w=s.weaponMotion,weapon=compiled.scene.motion?.enabled?compiled.scene.motion.sides[s.actor].weapon:"common",terrain=compiled.scene.layout?.sides?.[s.actor]?.terrain,context={weapon,style:s.style,terrain:terrain&&terrain!=="inherit"?terrain:compiled.scene.terrain};
 const rider=w?.charge||compiled.scene.motion?.sides?.[s.actor]?.classId==="cavalry";
 if(rider)context.mounted=true;
 if(s.technique)context.technique=s.technique;
 const add=(action,time,sharedKind=null)=>a.push({action,time,index:s.index,context,sharedKind});
 if(!w||w.ready>0)add("ready",s.start+.001,"ready");
 let moveStart=w?s.start+w.ready/1000:s.launch,moveEnd=w?s.launch:s.impact;
 if(s.style==="melee"&&s.positions?.advance>.001&&moveEnd>moveStart+.015){
 if(rider){
  // Ground contacts of the studio's four-beat gallop. SP / weapon classification stay intact.
  const cycle=.552/(w?.moveRate??1);
  for(let step=0;moveStart+step*cycle<moveEnd;step++)for(const phase of [0,.15,.39,.54]){
    const at=moveStart+(step+phase)*cycle+.001;if(at<moveEnd)add("move",at);
  }
 }else{
   const motion=w?.actorSet?.move?.motion,rate=w?.moveRate??1;
   if(!s.technique&&!w?.customMove&&motion?.id==="mira-mobile-infantry-sword-move-20261226"&&motion.frames.length===6){
     // The running sheet lands on cels 1 and 4. The forward boot then
     // plants on the lunge in the next sheet, before the blade connects.
     const at=i=>motion.frames.slice(0,i).reduce((t,f)=>t+f.ms,0);
     for(const i of [0,3]){
       const t=moveStart+at(i)/rate/1000;
       if(t<moveEnd)add("move",t);
     }
     const next=w.actorSet[w.attackPose]?.motion;
     if(!w.customAttack&&next?.id==="mira-mobile-infantry-sword-attack-20261226"&&next.frames.length===6){
       const t=s.launch+next.frames[0].ms/(w.attackRate??1)/1000;
       if(t<s.impact)add("move",t);
     }
   }else if(s.footfalls){
     add("move",s.footfalls.right);add("move",s.footfalls.left);
   }else{
     const interval=.19/rate;
     const count=Math.max(1,Math.ceil((moveEnd-moveStart)/interval));
     for(let i=0;i<count;i++)add("move",moveStart+(i+.35)*(moveEnd-moveStart)/count);
   }
 }
 }
 if(w?.technique&&Number.isFinite(w.plant)){
  if(!rider)add("move",s.start+w.plant/1000);
  else if(w.charge){
   // Continue the same gallop phase while lowering the lance. Account for
   // independently retimed approach and attack and the frozen impact.
   const phase=w.move*w.moveRate/552,cycle=.552/w.attackRate;
   for(let step=Math.floor(phase);step<=phase+2;step++)for(const beat of [0,.15,.39,.54]){
    const u=step+beat-phase;
    if(u>=-1e-8&&u<1.64){
     const at=s.launch+Math.max(0,u)*cycle+.001;
     add("move",at+(at>=s.impact?s.hitStopSeconds||0:0));
    }
   }
  }
 }
 // Centre the passing blade just ahead of contact, after the wind-up.
 const action=s.attackKind==="followup"?"followup":"attack";
 const kind=actionDefault(action,context);
 const ahead=({axe:.167,sword:s.index%2?.116:.153,thrust:.097,punch:.063})[kind]??.106;
 const onset=s.style==="melee"?Math.max(s.launch,s.impact-ahead):(s.release??s.launch);
 add(action,onset,s.style!=="melee"?"release":null);
 if(s.after.hp[s.target]===0)add("defeat",s.fall?.body??Math.min(s.end-.001,s.impact+(s.hitStopSeconds||0)+.16),"defeat");
 }return a.sort((x,y)=>x.time-y.time)
}
// One ordered list drives preview, recorder, timeline and offline review.
// Every occurrence has a stable variation, including after backwards seeks.
function soundPlan(compiled,resolveAct,resolveHit,actions=actionCues(compiled)){
 const result=[],counts={};
 const add=(c,choice,side,extra={})=>{
   if(!choice?.sound||choice.sound==="none")return;
   const kind=choice.sound;
   const variant=counts[kind]??0;counts[kind]=variant+1;
   result.push({...c,...choice,side,variant,...extra});
 };
 for(const c of actions){
   const s=compiled.segments[c.index],fall=c.action==="defeat";
   const choice=resolveAct?resolveAct(c):resolveAction(c.action,compiled.scene.reactionMedia?.[c.action],c.context);
   const side=fall?s.target:s.actor;
   const pan=(side==="ally"?-1:1)*(c.action==="move"?.32:.18);
   const mountedFall=!!s.fall?.hooves,weapon=compiled.scene.motion?.sides?.[side].weapon;
   if(fall&&s.fall&&choice.sound==="fall"&&(compiled.scene.reactionMedia?.defeat?.sound??"auto")==="auto"){
     add(c,{sound:"knee"},side,{time:s.fall.knee,label:"膝の接地",pan,variant:mountedFall?1:0});
     if((compiled.scene.reactionMedia?.move?.sound??"auto")==="auto")
       for(const [i,time] of (s.fall.hooves||[]).entries())
         add(c,{sound:"hoof"},side,{time,label:"後ずさり",pan:pan*1.7,gain:.86-.13*i});
     if(!["unarmed","magic","bow"].includes(weapon))
       add(c,{sound:"drop"},side,{time:s.fall.weapon,label:"武器の落下",pan,
         variant:["spear","axe","cavalry"].includes(weapon)?1:0});
   }
   const swing=["attack","followup"].includes(c.action)&&s.style==="melee";
   const variation=swing?{variant:s.index}:fall&&choice.sound==="fall"?{variant:mountedFall?1:0}:
     c.action==="ready"&&choice.sound==="armor"?{variant:c.context.mounted?3:side==="enemy"?1:s.index?2:0}:{};
   add(c,choice,side,{pan,label:fall?"倒れる":null,...variation});
 }
 const final=compiled.segments.at(-1);
 if(final?.stow&&(compiled.scene.reactionMedia?.ready?.sound??"auto")==="auto"){
   const variant=final.technique==="lunge"?1:0;
   const cue={index:final.index,action:"ready",pan:-.16,variant};
   add(cue,{sound:"slide"},final.actor,{variant,time:final.stow.mouth,label:"鞘を滑る刃"});
   add(cue,{sound:"latch"},final.actor,{variant,time:final.stow.seat,label:"鍔が収まる音"});
 }
 for(const c of compiled.cues){
   if(c.kind!=="impact")continue;
   const s=compiled.segments[c.index],settings=compiled.scene.reactionMedia?.[s.outcome];
   const choice=resolveHit?resolveHit(s):resolve(s.outcome,settings,null,s.sound);
   const whoosh=s.outcome==="miss"&&s.style==="melee"&&choice.sound==="swing"&&(settings?.sound??"auto")==="auto";
   // A dodge is a single air pass. Preserve any explicit or shared cue.
   if(whoosh&&result.some(x=>x.index===s.index&&["attack","followup"].includes(x.action)&&["sword","swing","axe","thrust"].includes(x.sound)))continue;
   add(c,choice,s.target,{pan:s.target==="ally"?-.12:.12});
 }
 return result.sort((a,b)=>a.time-b.time);
}
function geometry(frame,segment){
 const u=frame.units[segment.target],dir=segment.actor==="ally"?1:-1;
 const p=Math.max(0,(frame.time-segment.impact)/.28);
 return {x:u.x-(segment.style==="melee"?dir*.048:0),y:u.y-.31,p};
}
function waveform(kind,rate=24000){
 const durations={metal:.32,heavy:.23,swing:.22,sharp:.18,sword:.28,thrust:.16,axe:.34,bow:.19,magic:.48,punch:.15,stepDirt:.15,stepStone:.12,stepArmor:.18,stepWater:.23,hoof:.14,armor:.28,fall:.42};
 const d=durations[kind]??.22,n=Math.floor(rate*d),data=new Float32Array(n);let seed=901,low=0,slow=0;
 const tone=(f,t)=>Math.sin(2*Math.PI*f*t);
 for(let i=0;i<n;i++){
 const t=i/rate,p=t/d;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;low+=(noise-low)*.12;slow+=(noise-slow)*.023;const high=noise-low;
 const attack=Math.min(1,t*1000),tail=Math.min(1,(d-t)*80),env=Math.exp(-t*24),sw=Math.sin(Math.PI*p)**2;let s=0;
 switch(kind){
 case "metal":s=(.45*tone(1670,t)+.26*tone(2437,t)+.14*tone(3589,t)+.15*noise)*Math.exp(-t*17);break;
 case "heavy":s=(.64*tone(110-90*t,t)+.26*noise)*env;break;
 case "swing":s=high*sw*.65;break;
 case "sharp":s=(.55*noise+.3*tone(1120,t))*env;break;
 case "sword":s=(.85*high+.2*tone(1240-2200*t,t))*sw;break;
 case "thrust":s=(.9*high+.24*low)*Math.sin(Math.PI*p)*Math.exp(-p*1.5);break;
 case "axe":s=(.9*low+.48*noise+.24*tone(240-270*t,t))*sw;break;
 case "bow":s=(.44*tone(195-320*t,t)+.31*tone(880,t)+.53*high)*Math.exp(-t*29);break;
 case "magic":s=(.34*tone(260+640*t,t)+.20*tone(520+1100*t,t)+.16*high)*sw;break;
 case "punch":s=(.64*tone(100-120*t,t)+.6*low)*env;break;
 case "stepDirt":s=(.75*low+.35*noise+.24*tone(85,t))*Math.exp(-t*27);break;
 case "stepStone":s=(.35*tone(410,t)+.33*tone(710,t)+.55*high)*Math.exp(-t*44);break;
 case "stepArmor":s=(.29*tone(920,t)+.23*tone(1480,t)+.5*low+.25*noise)*Math.exp(-t*27);break;
 case "stepWater":s=(.65*high+.6*slow)*Math.sin(Math.PI*p)*Math.exp(-t*9);break;
 case "hoof":s=(.65*tone(135,t)+.35*tone(290,t)+.45*low)*Math.exp(-t*35);break;
 case "armor":s=(.24*tone(1240,t)+.24*tone(1950,t)+.32*high)*Math.exp(-t*13)*(.6+.4*Math.cos(t*68));break;
 case "fall":s=(.66*tone(76-75*t,t)+.6*low+.24*noise)*Math.exp(-t*12);break;
 }data[i]=Math.max(-.9,Math.min(.9,s*attack*tail*.46));
 }return data
}
function createAudio(){return globalThis.ValdiaFoley.create(waveform)}
return {effects,sounds,defaults,actions,resolve,resolveAction,actionDefault,actionCues,soundPlan,geometry,waveform,createAudio}
});
