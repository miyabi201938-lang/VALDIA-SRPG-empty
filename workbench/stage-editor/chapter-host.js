// 作業中／未採用／正式画面から未接続。制作データを仮データに置換せず戦闘へ渡す。
(function(root){const M=typeof module!=="undefined"&&module.exports?require("./model.js"):root.ValdiaStage,R=typeof module!=="undefined"&&module.exports?require("./runtime.js"):root.ValdiaStageRuntime;const api=(function(){
"use strict";
const need=(x,m)=>{if(!x)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x)),own=(o,k)=>Object.hasOwn(o,k),id=x=>typeof x==="string"&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(x);
function validateDialogue(d,path){
 const D=typeof module!=="undefined"&&module.exports?require("../../tools/dialogue-editor/runtime.js"):root.ValdiaDialogue;
 const baseUrl=typeof location!=="undefined"?new URL("../../",location.href).href:"https://example.invalid/valdia/";
 try{return clone(D.create({baseUrl}).validate(d))}catch(e){throw Error("会話形式不正: "+path+"／"+e.message)}
}
async function prepare({stage,rules,bridge,levels,readJson,chapterScenes=null,factionTrial=false}){
 need(stage?.factionConfig===undefined||factionTrial===true,"多陣営戦は実戦ホスト接続前です");
 need(bridge&&stage?.designVersion===bridge.designVersion,"人物制作版不一致");
 need(levels&&Object.keys(levels).length>0&&Object.entries(levels).every(([k,v])=>own(bridge.characters,k)&&bridge.characters[k].faction==="ally"&&Number.isInteger(v)&&v>=1&&v<=50),"出撃人物・Lv不正");
 const input=bridge.prepare(stage,rules,Object.keys(levels),levels),opened=M.open(input.stage,rules,bridge.characters),d=opened.data;
 need(opened.squad!==null&&!opened.warnings.length,"未解決のステージ設定: "+opened.warnings.join("／"));
 need(d.placements.some(u=>u.side==="enemy")&&d.placements.filter(u=>u.side==="enemy").every(u=>u.group!==null&&u.group!==undefined),"敵配置・部隊未登録");
 need(d.placements.every(u=>own(bridge.characters,u.characterId)&&bridge.characters[u.characterId].faction===u.side),"未登録人物・陣営不一致");
 need(d.deployment.required.every(k=>own(levels,k)),"必須人物の現在Lvがありません");
 need(d.deployment.min>0&&d.deployment.min<=Object.keys(levels).length,"出撃可能人数不足");
 const dialogues={},movies={};
 const S=typeof module!=="undefined"&&module.exports?require("./campaign-save.js"):root.ValdiaCampaignTrial;
 const scenes=chapterScenes===null?{}:S.validateChapterScenes(chapterScenes);
 const sceneEvents=Object.entries(scenes).filter(([,actions])=>actions.length).map(([kind,actions])=>({id:"chapter-"+kind,name:"章演出 "+kind,once:true,trigger:{type:"chapter-"+kind},actions}));
 for(const e of [...d.events,...sceneEvents])for(const a of e.actions){
  need((["dialogue","movie","signal","changeGoals"].includes(a.type)||factionTrial&&a.type==="changeRelation"||a.type==="reinforcement"&&Array.isArray(a.units)),"未接続イベント: "+a.type+"（"+e.name+"）");
  if(a.type==="dialogue"&&!own(dialogues,a.path)){need(typeof readJson==="function","会話取得未接続");dialogues[a.path]=validateDialogue(await readJson(a.path),a.path)}
  if(a.type==="movie"&&!own(movies,a.path)){need(typeof readJson==="function","MV取得未接続");const V=typeof module!=="undefined"&&module.exports?require("../../tools/movie-editor/runtime.js"):root.ValdiaMovie;const baseUrl=typeof location!=="undefined"?new URL("../../",location.href).href:"https://example.invalid/valdia/";movies[a.path]=clone(V.create({baseUrl}).validate(await readJson(a.path),{requireClips:true}))}
 }
 return {input,dialogues,movies,sceneEvents,spawn:bridge.spawn};
}
function deployment(input,{factionTrial=false}={}){
 const {stage,rules,characters,availableIds,levels}=input,{map}=M.open(stage,rules,characters),fixed=new Set(stage.placements.map(u=>u.characterId)),choices=new Map(),allowed=availableIds.filter(k=>!fixed.has(k)&&characters[k]?.faction==="ally");
 function select(characterId,cell){
  need(allowed.includes(characterId),"自由出撃人物ではありません");
  need(stage.deployment.cells.includes(cell)&&map.effect(cell,characters[characterId].movementClass).canEnter,"出撃不可セル");
  need(![...choices].some(([id,k])=>id!==characterId&&k===cell),"他の人物の出撃位置です");
  need(choices.has(characterId)||stage.placements.filter(u=>u.side==="ally").length+choices.size<stage.deployment.max,"最大出撃人数です");
  choices.set(characterId,cell);return list()
 }
 const list=()=>[...choices].map(([characterId,cell])=>({characterId,cell}));
 function ready(){try{R.finalizeDeployment(stage,list(),rules,characters,availableIds,levels,{factionTrial});return true}catch{return false}}
 // Re-apply through the ordinary selection validator; do not keep invalid cells.
 function restore(previous){need(Array.isArray(previous),"出撃配置が不正");choices.clear();const rejected=[];
  for(const p of previous){try{select(p.characterId,p.cell)}catch(e){rejected.push({characterId:p.characterId,cell:p.cell,reason:e.message})}}
  return {choices:list(),rejected};
 }
 return {allowed:[...allowed],select,remove:id=>choices.delete(id),list,ready,restore};
}
// The approved opening chapter has no initial intermission. A saved deployment
// also records that its cinematic and chapter dialogue have already completed.
function openingPlan(story,stageId,mode,saved=null){
 const direct=story?.id==="valdia-main"&&stageId==="stage-01-night-forest-ambush"&&story.stageIds?.[0]===stageId&&mode!=="resume"&&!saved?.lastDefeat&&!(saved?.completed?.length);
 return {direct,before:direct&&(mode==="new"||saved?.deployment?.stageId!==stageId)};
}
function createChapterScenes(prepared,handlers){
 const events=R.createEvents(prepared.sceneEvents??[],handlers);
 return {run(kind){need(["before","victory","defeat"].includes(kind),"章演出区分不正");return events.dispatch({type:"chapter-"+kind,noticeId:"chapter-"+kind,confirmed:true})},status:events.status}
}
return {prepare,deployment,validateDialogue,createChapterScenes,openingPlan};
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaChapterHost=api;})(typeof globalThis!=="undefined"?globalThis:this);
