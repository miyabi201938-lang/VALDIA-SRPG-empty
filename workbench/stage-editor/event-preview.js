"use strict";
(async function(){
 const $=id=>document.getElementById(id),R=window.ValdiaStageRuntime,key="valdia-stage-event-preview-v1";
 let project,controller,serial=0,battles=0,logs=[],resolveDialogue=null,lineIndex=0,locked=false,mode="once";
 function validate(p){if(!p||p.schema!=="valdia-adv-dialogue"||p.version!==1||!Array.isArray(p.lines)||p.lines.length<1||p.lines.length>5000||p.lines.some(l=>!l||typeof l.name!=="string"||typeof l.text!=="string"))throw Error("ADV会話JSONの形式が不正");return p}
 function log(s){logs.push(s);$("log").textContent=logs.join("\n");$("log").scrollTop=$("log").scrollHeight}
 function controls(){for(const id of ["attack","cancel","other","save","load","reset","once","file"])$(id).disabled=locked;$("count").textContent="戦闘実行回数："+battles}
 function showLine(){const l=project.lines[lineIndex];$("speaker").textContent=l.name;$("line").textContent=l.text;$("position").textContent=(lineIndex+1)+"/"+project.lines.length;$("next").textContent=lineIndex===project.lines.length-1?"会話終了・戦闘へ":"次の台詞"}
 function play(){return new Promise(resolve=>{resolveDialogue=resolve;lineIndex=0;$("scene").hidden=false;showLine();log("会話開始：戦闘処理を待機")})}
 $("next").onclick=()=>{if(!resolveDialogue)return;if(lineIndex<project.lines.length-1){lineIndex++;showLine();return}const done=resolveDialogue;resolveDialogue=null;$("scene").hidden=true;log("会話終了");done(true)};
 function reset(saved=null){mode=saved?.mode??$("once").value;$("once").value=mode;controller=R.createEvents([{id:"trial-talk",name:"確認用戦闘会話",once:mode==="once",trigger:{type:"beforeBattle",first:"trial-ally",second:"trial-enemy",directional:false},actions:[{type:"dialogue",path:"workbench/stage-editor/trial-dialogue.json"}]}],{dialogue:play},saved?.history??null);serial=saved?.serial??0;battles=saved?.battles??0;logs=[];$("scene").hidden=true;log(saved?"保存履歴を復元":"試験開始");controls()}
 async function fight(confirmed,other=false){if(locked)return;locked=true;controls();try{const result=await controller.dispatch({type:"beforeBattle",noticeId:"battle-"+(++serial),confirmed,first:"trial-ally",second:other?"other-enemy":"trial-enemy"});if(result.accepted){battles++;log("戦闘処理を実行（試験）")}else log("攻撃取消：会話も戦闘もなし")}catch(e){$("status").textContent=e.message}finally{locked=false;controls()}}
 try{const response=await fetch("trial-dialogue.json");if(!response.ok)throw Error("確認台詞を取得できません");project=validate(await response.json());reset();$("status").textContent="操作できます";
 $("attack").onclick=()=>fight(true);$("cancel").onclick=()=>fight(false);$("other").onclick=()=>fight(true,true);
 $("reset").onclick=()=>reset();$("once").onchange=()=>reset();
 $("save").onclick=()=>{try{localStorage.setItem(key,JSON.stringify({mode,serial,battles,history:controller.snapshot()}));$("status").textContent="履歴を保存しました"}catch(e){$("status").textContent=e.message}};
 $("load").onclick=()=>{try{const s=JSON.parse(localStorage.getItem(key)||"null");if(!s||!["once","repeat"].includes(s.mode)||!Number.isSafeInteger(s.serial)||s.serial<0||!Number.isSafeInteger(s.battles)||s.battles<0||s.battles>s.serial||!s.history)throw Error("保存履歴がありません、または不正");reset(s);$("status").textContent="履歴を復元しました"}catch(e){$("status").textContent=e.message}};
 $("file").onchange=async()=>{try{const f=$("file").files[0];if(!f)return;if(f.size>25000000)throw Error("会話JSONが大きすぎます");project=validate(JSON.parse(await f.text()));reset();$("status").textContent="会話JSONを読み込みました（台詞のみ）"}catch(e){$("status").textContent=e.message}finally{$("file").value=""}}
 }catch(e){$("status").textContent=e.message}
})();
