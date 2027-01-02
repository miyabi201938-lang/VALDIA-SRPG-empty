/* 独立開発ツール v0.2／ゲーム本体未接続 */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaBattlePresentation=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const SIDES=["ally","enemy"],OUTCOMES=["hit","miss","guard","critical"],STYLES=["melee","ranged","magic"],POSES=["idle","ready","attack","followup","hit","evade","guard","defeat"];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),lerp=(a,b,t)=>a+(b-a)*clamp(t,0,1),other=s=>s==="ally"?"enemy":"ally",copy=x=>JSON.parse(JSON.stringify(x));
const terrainNames={plain:"平地",forest:"森林",road:"街道",water:"河川",city:"都市",fort:"城塞",camp:"野営地"};
const defaults={windup:.38,travel:.42,impact:.42,recover:.55};
 const hitStopDefaults=Object.freeze({hit:80,guard:100,followup:60,critical:150});
 function normalizeHitStop(raw){
  if(raw!==undefined&&(!raw||typeof raw!=="object"||Array.isArray(raw)))throw Error("ヒットストップ設定が不正です");
  return Object.fromEntries(Object.keys(hitStopDefaults).map(k=>[k,integer(raw?.[k]??0,0,300,"ヒットストップ(ms)")]));
 }
 function hitStopSeconds(scene,strike){
  if(strike.outcome==="miss")return 0;
  const key=strike.outcome==="guard"?"guard":strike.outcome==="critical"?"critical":strike.attackKind==="followup"?"followup":"hit";
  return (scene.hitStop?.[key]??0)/1000;
 }
 function normalizeMotionSpeed(raw){
  if(raw!==undefined&&(!raw||typeof raw!=="object"||Array.isArray(raw)))throw Error("動作速度が不正です");
  return {move:number(raw?.move??1,.5,2,"走行速度"),attack:number(raw?.attack??1,.5,2,"攻撃速度")};
 }
 function damageAt(compiled,time){
  const duration=compiled.scene.damageDisplayMs/1000,result={};
  if(!(duration>0))return result;
  for(const s of compiled.segments){
   if(s.impact>time)break;
   const elapsed=time-s.impact;
   if(elapsed>=duration){delete result[s.target];continue}
   const fade=Math.min(.2,duration*.25);
   result[s.target]={kind:s.outcome,damage:s.damage,opacity:clamp((duration-elapsed)/fade,0,1)};
  }
  return result;
 }
 function durationWithDamage(scene,segments,base){
  const last=segments[segments.length-1];return last?Math.max(base,last.impact+scene.damageDisplayMs/1000):base;
 }
 // Timeline time includes the pause; character motion time does not.
 function motionTime(segment,time){return time-Math.min(segment.hitStopSeconds??0,Math.max(0,time-segment.impact))}
function number(v,min,max,label){if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)throw Error(label+" は "+min+"〜"+max+" の数値にしてください");return v}
function integer(v,min,max,label){number(v,min,max,label);if(!Number.isInteger(v))throw Error(label+" は整数にしてください");return v}
function string(v,label,max=120){if(typeof v!=="string"||v.length>max)throw Error(label+" が不正です");return v}
function ref(v){if(v===undefined||v==="")return "";string(v,"素材参照",1024);if(/[\u0000-\u0020\\]/.test(v)||/^(?:\/\/|\/|[a-z][a-z0-9+.-]*:)/i.test(v)&&!/^https:\/\//i.test(v))throw Error("素材は相対パスまたはHTTPSで指定してください");return v}
function defaultUnit(name,weapon,heightCm){return {name,weapon,heightCm,hp:30,maxHp:30,sp:10,maxSp:10}}
function example(){return {format:"valdia-battle-presentation",version:1,title:"剣による攻防（仮）",terrain:"forest",night:false,units:{ally:defaultUnit("ミラ・ローゼン","長剣",178),enemy:defaultUnit("敵一般兵","鉄の剣",175)},strikes:[{actor:"ally",outcome:"hit",style:"melee",damage:12,spCost:0,timing:{...defaults}},{actor:"enemy",outcome:"guard",style:"melee",damage:4,spCost:0,timing:{...defaults}},{actor:"ally",outcome:"critical",style:"melee",damage:18,spCost:2,timing:{...defaults}}],assets:{background:"",ally:{facing:"right",scale:1,anchorX:.5,anchorY:.97,poses:{}},enemy:{facing:"left",scale:1,anchorX:.5,anchorY:.97,poses:{}}}}}
function normalizeActorAsset(a,side){a=a||{};if(typeof a!=="object"||Array.isArray(a))throw Error("人物素材設定が不正です");const facing=a.facing??(side==="ally"?"right":"left");if(!["left","right"].includes(facing))throw Error("向きが不正です");const poses={};for(const pose of POSES){const p=a.poses?.[pose];if(p===undefined)continue;if(!p||!Array.isArray(p.frames)||p.frames.length<1||p.frames.length>32)throw Error("ポーズの画像枚数は1〜32");poses[pose]={frames:p.frames.map(ref),frameMs:integer(p.frameMs??120,40,3000,"フレーム間隔")};if(poses[pose].frames.some(x=>!x))throw Error("空のフレーム参照")}
return {facing,scale:number(a.scale??1,.2,3,"画像倍率"),anchorX:number(a.anchorX??.5,0,1,"足元X"),anchorY:number(a.anchorY??.97,0,1,"足元Y"),poses}}
function normalizeLayout(input){
 const l=input.layout??{},mode=l.mode??"auto";if(!["auto","shared","split"].includes(mode))throw Error("画面方式が不正です");
 const sides={};for(const side of SIDES){const a=l.sides?.[side]??{},terrain=a.terrain??"inherit";if(terrain!=="inherit"&&!Object.hasOwn(terrainNames,terrain))throw Error("左右背景分類が不正です");sides[side]={terrain,background:ref(a.background),zoom:number(a.zoom??1,1,2.5,"背景倍率"),x:number(a.x??50,0,100,"背景位置X"),y:number(a.y??50,0,100,"背景位置Y")}}
 const color=l.color??"#17191d";if(typeof color!=="string"||!/^#[0-9a-f]{6}$/i.test(color))throw Error("分割線の色が不正です");
 const c=l.charge??{},scroll=c.scroll??true;if(typeof scroll!=="boolean")throw Error("突撃背景設定が不正です");
 return {mode,angle:number(l.angle??15,-30,30,"分割角度"),width:number(l.width??1.2,.2,4,"分割線幅"),color,sides,charge:{scroll,speed:number(c.speed??100,0,200,"突撃背景速度"),duration:number(c.duration??2,1.4,4,"突撃走行時間")}};
}
function splitGeometry(layout,center=50){
 const offset=Math.tan(layout.angle*Math.PI/180)*9/16*50,top=center-offset,bottom=center+offset,h=layout.width/2;
 return {top,bottom,ally:"polygon(0 0, "+top+"% 0, "+bottom+"% 100%, 0 100%)",enemy:"polygon("+top+"% 0, 100% 0, 100% 100%, "+bottom+"% 100%)",divider:"polygon("+(top-h)+"% 0, "+(top+h)+"% 0, "+(bottom+h)+"% 100%, "+(bottom-h)+"% 100%)"};
}
function layoutAt(compiled,time){
 const l=compiled.scene.layout,segments=compiled.segments,s=segments.find(v=>time<v.end)||segments[segments.length-1];
 const split=l.mode!=="shared"&&(s?s.style!=="melee":l.mode==="split");
 return {split,...splitGeometry(l)};
}
function normalizeEnvironment(raw){
 const e=raw===undefined?{}:raw;if(!e||typeof e!=="object"||Array.isArray(e))throw Error("環境設定が不正です");
 const weather=e.weather??"clear";if(!["clear","cloudy","rain","heavyRain","fog","denseFog","snow","blizzard","sandstorm"].includes(weather))throw Error("天候が不正です");
 const sky=e.sky??"auto";if(!["auto","clear","cloudy","storm"].includes(sky))throw Error("空模様が不正です");
 const lightMode=e.lightMode??"solid";if(!["solid","gradient"].includes(lightMode))throw Error("照明方式が不正です");
 const lightColor2=e.lightColor2??"#ffbe72";if(typeof lightColor2!=="string"||!/^#[0-9a-f]{6}$/i.test(lightColor2))throw Error("照明終点色が不正です");
 const lightDirection=e.lightDirection??"top";if(!["top","bottom","left","right","diagonal"].includes(lightDirection))throw Error("照明方向が不正です");
 const color=e.lightColor??"#a9b9d0";if(typeof color!=="string"||!/^#[0-9a-f]{6}$/i.test(color))throw Error("環境照明色が不正です");
 function fireLayer(raw,front=false){
  const f=raw??{};if(typeof f!=="object"||Array.isArray(f))throw Error("火災設定が不正です");
  return {intensity:number(f.intensity??0,0,100,"火柱強度"),smoke:f.smoke==null?null:number(f.smoke,0,100,"黒煙強度"),x:number(f.x??50,0,100,"火災位置X"),y:number(f.y??(front?95:52),15,front?100:90,"火災位置Y"),width:number(f.width??(front?45:35),5,100,"火災範囲"),height:number(f.height??100,25,200,"炎の高さ"),spread:number(f.spread??65,0,100,"炎のばらつき"),count:integer(f.count??(front?3:4),1,8,"火元の数")};
 }
 const lightning=e.lightning??false;if(typeof lightning!=="boolean")throw Error("雷設定が不正です");
 return {weather,sky,cloudCover:number(e.cloudCover??90,0,100,"雲量"),skyHeight:number(e.skyHeight??34,0,60,"空の範囲"),intensity:number(e.intensity??50,0,100,"天候強度"),wind:number(e.wind??0,-100,100,"旧風設定"),windDirection:(()=>{const d=e.windDirection??"auto";if(!["auto","left","right"].includes(d))throw Error("風向が不正です");return d})(),windSpeed:e.windSpeed==null?null:number(e.windSpeed,0,200,"風速"),visibility:e.visibility==null?null:number(e.visibility,0,100,"視界"),fogSpeed:number(e.fogSpeed??100,0,200,"霧・雪煙の流速"),fogOverlay:number(e.fogOverlay??0,0,100,"追加の霧"),rainVolume:number(e.rainVolume??85,0,100,"雨音量"),windVolume:number(e.windVolume??75,0,100,"風音量"),particleAmount:number(e.particleAmount??100,0,300,"粒子量"),particleSize:number(e.particleSize??100,25,150,"粒子サイズ"),particleSpeed:number(e.particleSpeed??100,25,250,"落下速度"),lightMode,lightColor:color,lightColor2,lightDirection,fireAtmosphereStrength:e.fireAtmosphereStrength==null?null:number(e.fireAtmosphereStrength,0,100,"火災の空気強度"),fireTint:number(e.fireTint??45,0,100,"火災の赤み"),ambientEmbers:number(e.ambientEmbers??100,0,300,"舞う火の粉"),emberDirection:(()=>{const d=e.emberDirection??"auto";if(!["auto","left","right"].includes(d))throw Error("火の粉の風向が不正です");return d})(),emberWindSpeed:e.emberWindSpeed==null?null:number(e.emberWindSpeed,0,200,"火の粉の風速"),emberRise:number(e.emberRise??100,0,200,"火の粉の上昇速度"),emberSize:number(e.emberSize??100,25,200,"火の粉のサイズ"),emberWaver:number(e.emberWaver??100,0,200,"火の粉の揺らぎ"),gradeSaturation:number(e.gradeSaturation??100,0,160,"背景の彩度"),gradeExposure:number(e.gradeExposure??100,40,150,"背景の明度"),gradeWarmth:number(e.gradeWarmth??0,0,100,"背景の暖色補正"),lightStrength:number(e.lightStrength??0,0,100,"照明強度"),brightness:number(e.brightness??100,30,150,"環境明度"),lightning,lightningInterval:number(e.lightningInterval??10,6,60,"雷の間隔"),lightningStrength:number(e.lightningStrength??85,0,100,"閃光の強さ"),lightningDuration:number(e.lightningDuration??.85,.4,1.5,"落雷フラッシュの長さ"),thunderDelay:number(e.thunderDelay??.8,.2,4,"雷鳴の遅延"),thunderVolume:number(e.thunderVolume??85,0,100,"落雷音量"),rumbleVolume:number(e.rumbleVolume??35,0,100,"遠雷音量"),fire:fireLayer(e.fire),fireFront:fireLayer(e.fireFront,true)};
}
function normalizeReactionMedia(raw){
 if(raw!==undefined&&(!raw||typeof raw!=="object"||Array.isArray(raw)))throw Error("演出設定が不正です");
 const out={};for(const k of [...OUTCOMES,"attack","followup","move","ready","defeat"]){const v=raw?.[k]??{};if(!v||typeof v!=="object"||Array.isArray(v))throw Error("演出設定が不正です");
 const effect=v.effect??"auto",sound=v.sound??"auto";if(!["auto","spark","flash","ring","dust","none"].includes(effect)||!["auto","metal","heavy","swing","sharp","sword","thrust","axe","bow","magic","punch","stepDirt","stepStone","stepArmor","stepWater","hoof","armor","fall","none"].includes(sound)&&!(typeof sound==="string"&&/^shared:[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,119}$/.test(sound)))throw Error("演出の種類が不正です");out[k]={effect,sound};}return out
}
// Optional visual-only portrait effects. No changes to HP, SP or STA combat rules.
function normalizePortraitFx(raw){
 if(raw!==undefined&&(!raw||typeof raw!=="object"||Array.isArray(raw)))throw Error("顔グラ演出設定が不正です");
 const result={};for(const side of SIDES){const v=raw?.[side]??{};
  if(!v||typeof v!=="object"||Array.isArray(v))throw Error("顔グラ演出設定が不正です");
  const mode=v.mode??"manual",light=v.light??"normal",maxSta=integer(v.maxSta??10,1,999,"最大STA");
  if(!["manual","auto"].includes(mode)||!["normal","auto","night","fire","cool"].includes(light))throw Error("顔グラ演出の種類が不正です");
  result[side]={mode,sta:integer(v.sta??maxSta,0,maxSta,"現在STA"),maxSta,wound:integer(v.wound??0,0,100,"傷"),sweat:integer(v.sweat??0,0,100,"汗"),dirt:integer(v.dirt??0,0,100,"汚れ"),light,lightStrength:integer(v.lightStrength??50,0,100,"顔照明強度"),offsetX:integer(v.offsetX??0,-30,30,"顔演出横位置"),offsetY:integer(v.offsetY??0,-30,30,"顔演出縦位置"),scale:number(v.scale??1,.5,1.5,"顔演出倍率"),mirror:v.mirror===true};
  if(v.mirror!==undefined&&typeof v.mirror!=="boolean")throw Error("顔演出の反転設定が不正です");
 }return result;
}
function normalize(input){if(!input||input.format!=="valdia-battle-presentation"||input.version!==1)throw Error("対応外の戦闘演出JSONです");if(!Object.hasOwn(terrainNames,input.terrain))throw Error("背景分類が不正です");if(typeof input.night!=="boolean")throw Error("昼夜設定が不正です");if(input.timeOfDay!==undefined&&!["morning","day","evening","night"].includes(input.timeOfDay))throw Error("時間帯が不正です");const units={};for(const side of SIDES){const u=input.units?.[side];if(!u)throw Error("ユニットが必要です");const maxHp=integer(u.maxHp,1,9999,"最大HP"),maxSp=integer(u.maxSp,0,9999,"最大SP");units[side]={name:string(u.name,"名前"),weapon:string(u.weapon??"","武器"),heightCm:number(u.heightCm??175,50,500,"身長"),maxHp,maxSp,hp:integer(u.hp,1,maxHp,"開始HP"),sp:integer(u.sp,0,maxSp,"開始SP")}}
if(!Array.isArray(input.strikes)||input.strikes.length>32)throw Error("攻撃イベントは最大32件");const strikes=input.strikes.map((s,i)=>{if(!s||!SIDES.includes(s.actor)||!OUTCOMES.includes(s.outcome)||!STYLES.includes(s.style))throw Error("攻撃 "+(i+1)+" の分類が不正です");if(s.attackKind!==undefined&&!["normal","followup"].includes(s.attackKind))throw Error("攻撃種別が不正です");const damage=integer(s.damage,0,9999,"確定ダメージ");if(s.outcome==="miss"&&damage!==0)throw Error("回避時のダメージは0");const timing={};for(const k of Object.keys(defaults))timing[k]=number(s.timing?.[k]??defaults[k],.05,10,k);return {actor:s.actor,outcome:s.outcome,style:s.style,damage,...(s.attackKind==="followup"?{attackKind:"followup"}:{}),spCost:integer(s.spCost??0,0,9999,"消費SP"),timing,sound:ref(s.sound),camera:number(s.camera??1,0,2,"カメラ強度"),...(s.dialogue===undefined?{}:{dialogue:normalizeDialogue(s.dialogue)})}});
return {format:input.format,version:1,title:string(input.title??"戦闘演出","タイトル"),terrain:input.terrain,night:input.night,...(input.timeOfDay===undefined?{}:{timeOfDay:input.night?"night":input.timeOfDay==="night"?"day":input.timeOfDay}),layout:normalizeLayout(input),environment:normalizeEnvironment(input.environment),reactionMedia:normalizeReactionMedia(input.reactionMedia),hitStop:normalizeHitStop(input.hitStop),damageDisplayMs:integer(input.damageDisplayMs??0,0,3000,"ダメージ表示時間(ms)"),motionSpeed:normalizeMotionSpeed(input.motionSpeed),...(input.portraitFx===undefined?{}:{portraitFx:normalizePortraitFx(input.portraitFx)}),units,strikes,assets:{background:ref(input.assets?.background),ally:normalizeActorAsset(input.assets?.ally,"ally"),enemy:normalizeActorAsset(input.assets?.enemy,"enemy")}}}
// Optional per-strike preview dialogue; no combat calculation or timing changes.
function dialogueAt(compiled,time){
 const s=compiled.segments.find(v=>time>=v.start&&time<v.end);
 if(!s?.dialogue)return null;
 const phase=time<s.impact?"attack":"reaction",line=s.dialogue[phase];
 if(!line?.text)return null;
 const side=phase==="attack"?s.actor:s.target;
 return {side,name:compiled.scene.units[side].name,text:line.text,portrait:line.portrait,phase};
}
function normalizeDialogue(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("戦闘セリフ設定が不正です");
 const result={};
 for(const phase of ["attack","reaction"]){const v=raw[phase];if(v===undefined)continue;if(!v||typeof v!=="object"||Array.isArray(v))throw Error("戦闘セリフが不正です");const text=string(v.text??"","戦闘セリフ",240),portrait=ref(v.portrait);if(text||portrait)result[phase]={text,portrait}}
 return result;
}
// Deterministic positions shared by manual and registered-motion playback.
const initialPositions=()=>({ally:.24,enemy:.76});
function positionPlan(previous,actor,style,reach=.13,nextStyle=null,charge=false){
 const start={...(previous||initialPositions())},target=other(actor),dir=actor==="ally"?1:-1;
 if(charge&&!previous&&style==="melee")start[actor]-=dir*.15;
 const contact={...start};
 if(style==="melee")contact[actor]+=dir*Math.max(0,(start[target]-start[actor])*dir-reach);
 const end=style==="melee"&&nextStyle&&nextStyle!=="melee"?initialPositions():{...contact};
 return {start,contact,end,advance:Math.abs(contact[actor]-start[actor]),engaged:!!previous&&Math.abs(start.ally-start.enemy)<.50};
}
function compile(input){const scene=normalize(input),hp={ally:scene.units.ally.hp,enemy:scene.units.enemy.hp},sp={ally:scene.units.ally.sp,enemy:scene.units.enemy.sp},segments=[],cues=[];let cursor=.35,previous=null;
for(const [index,s] of scene.strikes.entries()){const a=s.actor,b=other(a);if(!hp[a]||!hp[b])throw Error("撃破後の攻撃は登録できません（"+(index+1)+"件目）");if(sp[a]<s.spCost)throw Error("SP不足（"+(index+1)+"件目）");const positions=positionPlan(previous,a,s.style,.13,scene.strikes[index+1]?.style),timing={...s.timing};if(s.style==="melee"&&positions.engaged)timing.travel=Math.max(.05,timing.travel*(.32+.68*Math.min(1,positions.advance/.39)));const start=cursor,launch=start+timing.windup,impact=launch+timing.travel,stop=hitStopSeconds(scene,s),settle=impact+stop+timing.impact,end=settle+timing.recover;const before={hp:{...hp},sp:{...sp}};sp[a]-=s.spCost;hp[b]=Math.max(0,hp[b]-s.damage);segments.push({...s,timing,positions,index,target:b,start,launch,impact,hitStopSeconds:stop,settle,end,before,after:{hp:{...hp},sp:{...sp}}});cues.push({time:impact,kind:"impact",index,actor:a,target:b,outcome:s.outcome,damage:s.damage,sound:s.sound});previous=positions.end;cursor=end+(s.style==="melee"&&scene.strikes[index+1]?.style==="melee"?.06:.18)}
const duration=durationWithDamage(scene,segments,cursor+.65);return {scene,segments,cues,duration,final:{hp:{...hp},sp:{...sp}}}}
function evaluate(compiled,time){const t=clamp(Number.isFinite(time)?time:0,0,compiled.duration),{scene,segments}=compiled;
const u={};for(const side of SIDES){const v=scene.units[side];u[side]={x:side==="ally"?.24:.76,y:.80,pose:"idle",poseTime:t,hp:v.hp,sp:v.sp,opacity:1}}
let effect=null,camera={zoom:1,shake:0},active=-1,phase="待機",hitStopping=false;
for(const s of segments){const a=u[s.actor],b=u[s.target],dir=s.actor==="ally"?1:-1;if(t<s.start)break;a.sp=s.after.sp[s.actor];if(t>=s.impact)b.hp=s.after.hp[s.target];if(t>=s.end){if(s.positions)for(const side of SIDES)u[side].x=s.positions.end[side];if(!b.hp){b.pose="defeat";b.poseTime=motionTime(s,t)-s.impact;b.opacity=.42}continue}
active=s.index;const mt=motionTime(s,t);hitStopping=t>=s.impact&&t<s.impact+(s.hitStopSeconds??0);const pos=s.positions||positionPlan(null,s.actor,s.style),distance=s.style==="melee"?pos.advance:.045;for(const side of SIDES)u[side].x=pos.start[side];
if(t<s.launch){phase="構え";a.pose="ready";a.poseTime=t-s.start;a.x-=dir*(s.style==="melee"&&pos.engaged?.008:.018)*clamp((t-s.start)/s.timing.windup,0,1)}
else if(t<s.impact){phase=s.style==="melee"?"突撃":"発射";const p=(t-s.launch)/s.timing.travel;a.pose=s.attackKind==="followup"?"followup":"attack";a.poseTime=t-s.launch;a.x+=dir*lerp(s.style==="melee"&&pos.engaged?-.008:-.018,distance,p);if(s.style!=="melee")effect={kind:"projectile",style:s.style,x:lerp(a.x,b.x,p),y:.55,opacity:1}}
else if(t<s.settle){phase={hit:"命中",miss:"回避",guard:"防御",critical:"必殺"}[s.outcome];const p=(mt-s.impact)/s.timing.impact;a.pose=s.attackKind==="followup"?"followup":"attack";a.poseTime=mt-s.launch;a.x+=dir*distance;b.pose=b.hp===0?"defeat":({miss:"evade",guard:"guard",hit:"hit",critical:"hit"}[s.outcome]);b.poseTime=mt-s.impact;b.x+=dir*(s.outcome==="guard"?0:s.outcome==="miss"?.08:.035)*Math.sin(p*Math.PI);if(!b.hp)b.opacity=lerp(1,.42,p);effect={kind:s.outcome,style:s.style,x:b.x,y:.49,opacity:1-p,damage:s.damage};camera={zoom:1+(s.outcome==="guard"?0:.04+(s.outcome==="critical"?.10:0))*Math.sin(Math.PI*p)*s.camera,shake:["miss","guard"].includes(s.outcome)?0:Math.sin(p*45)*(1-p)*(s.outcome==="critical"?9:4)*s.camera}}
else{phase="復帰";const p=(t-s.settle)/s.timing.recover;a.pose="ready";a.poseTime=t-s.settle;a.x=lerp(s.style==="melee"?pos.contact[s.actor]:pos.start[s.actor]+dir*distance,pos.end[s.actor],p);b.x=lerp(pos.contact[s.target],pos.end[s.target],p);if(!b.hp){b.pose="defeat";b.poseTime=mt-s.impact;b.opacity=.42}}
break}
return {time:t,units:u,effect,camera,layout:layoutAt(compiled,t),active,phase,hitStopping,done:t>=compiled.duration}}
function frameAt(asset,pose,seconds){const actual=asset?.poses?.[pose]?pose:pose==="followup"&&asset?.poses?.attack?"attack":"idle",p=asset?.poses?.[actual];if(!p?.frames?.length)return "";const i=Math.floor(Math.max(0,seconds)*1000/p.frameMs);return p.frames[actual==="idle"||actual==="ready"?i%p.frames.length:Math.min(i,p.frames.length-1)]}
return {SIDES,OUTCOMES,STYLES,POSES,terrainNames,defaults,hitStopDefaults,normalizeHitStop,hitStopSeconds,motionTime,damageAt,durationWithDamage,normalizeMotionSpeed,normalizePortraitFx,example,normalize,compile,evaluate,frameAt,layoutAt,splitGeometry,copy,dialogueAt,positionPlan,initialPositions}
});



