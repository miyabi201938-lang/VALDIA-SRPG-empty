/* 作業中／未採用／公開機能から未接続。実ゲームの監査済みソースのみ起動。 */
(function(root){
"use strict";
const $=id=>document.getElementById(id),P=root.ValdiaPreviewGamePatch,R=root.ValdiaGamePresentation;
const pins={"game.js":"9667c202ac63e4e40706e2f76f379c81a43df993","audio-manager.js":"1bae8a9fdd4559e25525d84a8776a14123fe192c"};
async function readPinned(path){
 const r=await fetch(path,{cache:"no-store"});if(!r.ok)throw Error(path+" HTTP "+r.status);
 const bytes=new Uint8Array(await r.arrayBuffer()),prefix=new TextEncoder().encode("blob "+bytes.length+"\0"),all=new Uint8Array(prefix.length+bytes.length);all.set(prefix);all.set(bytes,prefix.length);
 if(!root.crypto?.subtle)throw Error("HTTPSで起動してください");
 const hash=Array.from(new Uint8Array(await root.crypto.subtle.digest("SHA-1",all)),x=>x.toString(16).padStart(2,"0")).join("");
 if(hash!==pins[path])throw Error(path+" が監査時から変更されています。接続差分の再確認が必要です。");
 return new TextDecoder().decode(bytes)
}
let started=false;
$("qaStart").onclick=async()=>{
 if(started)return;started=true;$("qaStart").disabled=true;
 try{
  if(!P||!R||!root.ValdiaBattleMapAdapter||!root.ValdiaCampaign)throw Error("必要なモジュールが読み込めません");
  R.note("現行ソース照合中…");
  const [game,audio]=await Promise.all([readPinned("game.js"),readPinned("audio-manager.js")]);
  const g=new Function(P.patchGame(game)),a=new Function(P.patchAudio(audio));
  root.ValdiaPreviewStorage=P.storage(root.localStorage);
  a();R.loadLocal();g();
  if(!root.ValdiaPreviewGame)throw Error("接続フックを初期化できません");
  for(const [id,kind] of [["qaDuel","duel"],["qaEnemy","enemy"],["qaLethal","lethal"]]){$(id).disabled=false;$(id).onclick=()=>{if(!root.ValdiaPreviewGame.scenario(kind))R.note("現在の行動・カメラ演出の終了後に試してください。")}}
  $("qaBoot").textContent="採用候補ゲーム起動済み（試作用セーブ）";R.note("隣接戦闘を選ぶと戦闘確認が開きます。戦闘開始を押してください。");
 }catch(e){$("qaBoot").textContent="起動を中止しました";R.note(e.message+"／再試行するにはページを再読込。既存ゲームは変更していません。");console.error(e)}
};
})(window);
