(async()=>{"use strict";
const publishedPath=new URLSearchParams(location.search).get("source");
let originalMovie=null;

const $=id=>document.getElementById(id),root=new URL("../../",location.href),m=window.ValdiaOpeningScenes;
const clip=(src,ms=2000,fade=150,zoom=1,x=0,y=0)=>({src,ms,fade,zoom,x,y});
function defaults(){const s=m.swordClash,a=m.archerVolley;return [
{name:"01 進軍する兵士",original:m.marching.animation,clips:[clip(m.marching.footHold,m.marching.footHoldMs,0),clip(m.marching.animation,m.marching.animationToNextMs,m.marching.fadeMs)]},
{name:"02 剣の攻防",original:"opening-mv/02_sword_clash/valdia_sword_clash_test_fade.gif",clips:[clip(s.faceDuelImage,s.faceZoom.displayMs),...s.order.map((n,i)=>clip(s.frames[n-1],i===s.order.length-1?s.finalHoldMs:s.holdMs+(i===s.extraHoldAfterIndex?s.extraHoldMs:0),s.transitionMs))]},
{name:"03 弓兵の一斉射撃",original:"opening-mv/03_archer_volley/preview.html",clips:[clip(a.frames[0],a.firstHoldMs+a.zoomInMs+a.zoomHoldMs+a.zoomOutHoldMs+a.zoomOutMs,0),clip(a.frames[1],a.frame2HoldMs),clip(a.frames[2],a.frame3HoldMs),clip(a.frames[3],a.frame4HoldMs)]},
{name:"04 燃える民家",clips:["04_0001_master.png","04_0002.png","04_0003.png","04_0004.png"].map(n=>clip("opening-mv/04_burning_houses/"+n))},
...["05 逃げる人々","06 戦場に倒れた人","07 人形を持って泣く子供","08 戦乱の大地・遠景","09 タイトル演出"].map(name=>({name,clips:[]}))];}
let scenes=defaults(),selected=0,token=0;const layers=[$("a"),$("b")];
function status(s){$("status").textContent=s;}
const audio=window.ValdiaAudio,mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);audio.configureSession({mobile});
let bgm=null,previewTrack=null;
function previewMusic(m){audio.stopBgm();if(!m)return;if(!previewTrack)previewTrack=new Audio();previewTrack.src=m.src;audio.registerBgm("movie-editor-preview",previewTrack,{volume:m.volume,loop:m.loop,managedVolume:true,preload:"none"});audio.setBgmScene("movie-editor-preview").catch(e=>status("BGM再生不可："+e.message))}
const player=window.ValdiaMovie.create({baseUrl:root.href,layers,empty:$("empty"),onStatus:status,onMusic:previewMusic}),url=player.url;
function renderBgm(){$("bgmPath").value=bgm?.src??"";$("bgmVolume").value=Math.round((bgm?.volume??.8)*100);$("bgmValue").textContent=$("bgmVolume").value+"%";$("bgmLoop").checked=bgm?.loop??false}
function readBgm(){const src=$("bgmPath").value.trim(),next=src?{src,volume:Number($("bgmVolume").value)/100,loop:$("bgmLoop").checked}:null;player.bgm(next);return next}
for(const id of ["bgmPath","bgmVolume","bgmLoop"])$(id).onchange=()=>{try{const next=readBgm();stop();bgm=next;renderBgm();showFirst()}catch(e){status(e.message);renderBgm()}};
$("bgmVolume").oninput=()=>{$("bgmValue").textContent=$("bgmVolume").value+"%"};
document.addEventListener("visibilitychange",()=>{if(document.hidden)audio.pauseBgm();else audio.resumeBgm().catch(()=>{})});window.addEventListener("pagehide",()=>stop());
function stop(){token++;player.stop();$("play").disabled=$("all").disabled=false;}
function btn(t,fn){const b=document.createElement("button");b.textContent=t;b.onclick=fn;return b;}
function field(label,value,type,change){const l=document.createElement("label"),i=document.createElement("input");l.append(label,i);i.type=type;i.value=value;i.onchange=()=>change(i.value);return l;}
function render(){draft.save();const sc=scenes[selected];$("scenes").replaceChildren();scenes.forEach((s,i)=>{const b=btn(s.name+(s.clips.length?"":"（未制作）"),()=>{stop();selected=i;render();showFirst();});b.setAttribute("aria-pressed",i===selected);$("scenes").append(b);});$("name").value=sc.name;$("clips").replaceChildren();$("original").replaceChildren();if(sc.original){const a=document.createElement("a");a.href=new URL(sc.original,root);a.target="_blank";a.rel="noopener";a.textContent="既存の演出プレビュー（原本）を開く";$("original").append(a);}const game=document.createElement("a");game.href=new URL("title-preview.html",root);game.target="_blank";game.rel="noopener";game.textContent="ゲーム本編プレビュー";$("original").append(document.createElement("br"),game);
sc.clips.forEach((c,i)=>{const d=document.createElement("div");d.className="clip";d.dataset.index=i;const title=document.createElement("strong");title.textContent="カット "+(i+1);d.append(title);d.append(field("素材パス",c.src.startsWith("data:")?"端末画像（内包済み）":c.src,"text",v=>{try{url(v);c.src=v;stop();showFirst();}catch(e){status(e.message);render();}}));const nums=document.createElement("div");nums.className="nums";for(const [k,l,min,max] of [["ms","表示時間 (ms)",50,600000],["fade","切替 (ms)",0,60000],["zoom","拡大倍率",1,c.map?16:8],["x","横移動 (%)",c.map?-800:-100,c.map?800:100],["y","縦移動 (%)",c.map?-800:-100,c.map?800:100]]){const f=field(l,c[k],"number",v=>{c[k]=Math.max(min,Math.min(max,Number(v)||min));stop();render();showFirst();});f.lastChild.min=min;f.lastChild.max=max;f.lastChild.step=k==="zoom"?"0.1":"1";nums.append(f);}d.append(nums);const bar=document.createElement("div");bar.className="bar";bar.append(btn("表示",()=>{stop();show(c).catch(e=>status(e.message));}),btn("↑",()=>move(i,-1)),btn("↓",()=>move(i,1)),btn("削除",()=>{stop();sc.clips.splice(i,1);render();showFirst();}));d.append(bar);$("clips").append(d);});}
function move(i,delta){const a=scenes[selected].clips,j=i+delta;if(j<0||j>=a.length)return;stop();[a[i],a[j]]=[a[j],a[i]];render();showFirst();}
const show=c=>player.show(c);
function showFirst(){draft.save();const c=scenes[selected].clips[0];if(c)show({...c,fade:0}).catch(e=>status(e.message));else status("未制作のシーンです。素材を追加できます。");}
async function play(all){stop();audio.resumeFromGesture().catch(()=>{});const t=token;$("play").disabled=$("all").disabled=true;try{const result=await player.play(all?scenes:[scenes[selected]],{bgm,allowCutSkip:true});if(t===token&&result==="completed")status("再生終了");}catch(e){if(t===token)status(e.message)}finally{if(t===token)$("play").disabled=$("all").disabled=false;}}
$("play").onclick=()=>play(false);$("all").onclick=()=>play(true);$("stop").onclick=()=>{stop();status("停止");};$("name").onchange=()=>{scenes[selected].name=$("name").value.trim()||"無題";render();};
if(publishedPath){
 const main=document.querySelector("main");
 main.inert=true;
 try{
  if(!/^stages\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(publishedPath))throw Error("映像参照不正");
  const response=await fetch(new URL(publishedPath,root),{cache:"no-store"});
  if(!response.ok)throw Error("映像読み込み失敗 "+response.status);
  originalMovie=await response.json();player.validate(originalMovie);
  scenes=structuredClone(originalMovie.scenes);bgm=originalMovie.bgm??null;
  $("introDedicated").hidden=true;
  const note=document.createElement("p");note.textContent="本編映像の端末編集　"+publishedPath;main.prepend(note);
  main.inert=false
 }catch(e){main.textContent=e.message;return}
}
const draft=ValdiaEditorDraft.create({key:publishedPath?"movie:source:"+publishedPath:"movie",snapshot:()=>({version:1,scenes,bgm,selected}),restore:d=>{player.validate(d);stop();scenes=d.scenes;bgm=d.bgm??null;selected=Math.max(0,Math.min(scenes.length-1,Math.trunc(Number(d.selected)||0)));renderBgm();render();showFirst()},notice:s=>$("draftStatus").textContent=s,reset:()=>{stop();scenes=originalMovie?structuredClone(originalMovie.scenes):defaults();bgm=originalMovie?.bgm??null;renderBgm();selected=0;render();showFirst()}});
draft.bind({saveButton:$("draftSave"),restoreButton:$("draftRestore"),resetButton:$("draftReset")});
$("addScene").onclick=()=>{stop();scenes.push({name:"新規シーン "+(scenes.length+1),clips:[]});selected=scenes.length-1;render();showFirst();};
$("add").onclick=()=>{const p=prompt("画像パス（リポジトリのルートから）","opening-mv/");if(!p)return;try{url(p);stop();scenes[selected].clips.push(clip(p));render();showFirst();}catch(e){status(e.message);}};
$("imageAdd").onclick=()=>$("images").click();$("images").onchange=async()=>{const target=scenes[selected];try{for(const f of $("images").files){if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type)||f.size>10*1024*1024)throw Error("PNG/JPEG/WebP/GIF・1枚10MB以内");const data=await new Promise((r,j)=>{const a=new FileReader();a.onload=()=>r(a.result);a.onerror=j;a.readAsDataURL(f);});url(data);target.clips.push(clip(data));}stop();render();showFirst();}catch(e){status(e.message);}finally{$("images").value="";}};
$("save").onclick=()=>{const blob=new Blob([JSON.stringify({version:1,scenes,bgm},null,2)],{type:"application/json"}),u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download="valdia-movie-project.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$("load").onclick=()=>$("json").click();$("json").onchange=async()=>{try{const f=$("json").files[0];if(!f)return;const d=JSON.parse(await f.text());player.validate(d);stop();scenes=d.scenes;bgm=d.bgm??null;renderBgm();selected=0;render();showFirst();status("読み込み完了");}catch(e){status(e.message);}finally{$("json").value="";}};
// Separate project for the authored opening. Only numeric settings cross the file boundary.
const introKey="valdia.opening.timings.v1", fields=new Map();
const groups=[
 ["01　進軍（1回）",m.marching,{footHoldMs:"足元の静止",animationToNextMs:"行進の表示",fadeMs:"暗転"}],
 ["02　斜めの顔アップ",m.swordClash.faceZoom,{peelMs:"片側の幕を開く時間",betweenPeelMs:"左から右までの間",displayMs:"両者の顔を表示"}],
 ["03　剣戟",{...m.swordClash,cycles:(m.swordClash.order.length-1)/3},{cycles:"3コマの繰り返し回数",holdMs:"1コマの表示",transitionMs:"コマの切り替え",extraHoldMs:"決着直前の追加時間",finalHoldMs:"最後の一撃",finalFlashDelayMs:"閃光までの時間"}],
 ["04　弓兵と火矢",m.archerVolley,{firstHoldMs:"最初の静止",zoomInMs:"ズームイン",zoomHoldMs:"拡大後の静止",zoomOutHoldMs:"火矢の静止",zoomOutMs:"ズームアウト",frame2HoldMs:"引いた後の静止",frame2EmberCount:"火矢の数"}],
 ["05　野営地とロゴ",{...m.archerVolley,emberHoldMs:2500,logoHoldMs:1800},{frame3HoldMs:"夜の野営地",frame4EmberDelayMs:"火の粉が出るまで",emberHoldMs:"火の粉の表示",frame4EmberCount:"火の粉の数",logoHoldMs:"タイトルロゴ"}]
];
for(const [title,defaults,labels] of groups){
 const d=document.createElement("details"),summary=document.createElement("summary");
 summary.textContent=title;d.append(summary);$("introFields").append(d);
 for(const [key,label] of Object.entries(labels)){
  const wrap=document.createElement("label"),input=document.createElement("input");
  const min=key==="peelMs"||key==="cycles"?1:0,max=key==="cycles"?12:key.endsWith("Count")?500:60000;
  Object.assign(input,{type:"number",inputMode:"numeric",required:true,min,max,step:1,value:defaults[key]});
  wrap.textContent=label;wrap.append(input);d.append(wrap);
  fields.set(key,{input,min,max,initial:defaults[key],label});
 }
}
const note=message=>{$("introMsg").textContent=message};
function values(source=null){
 const out={};
 for(const [k,f] of fields){
  const v=source===null?f.input.valueAsNumber:source[k];
  if(!Number.isInteger(v)||v<f.min||v>f.max){
   if(source===null){f.input.closest("details").open=true;f.input.focus()}
   throw Error(f.label+"は"+f.min+"〜"+f.max+"の整数で指定してください")
  }
  out[k]=v
 }
 if(out.finalFlashDelayMs>out.finalHoldMs)throw Error("閃光までの時間を最後の一撃の表示時間以内にしてください");
 return out
}
function makeOpening(v){
 const project=JSON.parse(JSON.stringify(m)),s=project.swordClash;
 for(const dest of [project.marching,s,s.faceZoom,project.archerVolley])
  for(const key of Object.keys(dest))if(Object.hasOwn(v,key))dest[key]=v[key];
 s.order=Array.from({length:v.cycles},()=>[1,2,3]).flat().concat(4);
 s.extraHoldAfterIndex=s.order.length-2;
 project.archerVolley.emberHoldMs=v.emberHoldMs;
 project.archerVolley.frame4HoldMs=v.frame4EmberDelayMs+v.emberHoldMs;
 project.logoHoldMs=v.logoHoldMs;
 return project
}
const pack=()=>JSON.stringify({format:introKey,timing:values()},null,2);
function restore(raw){
 if(!raw)throw Error("保存された設定がありません");
 const data=JSON.parse(raw);
 if(data?.format!==introKey||!data.timing)throw Error("オープニング専用の設定ファイルを選んでください");
 const v=values(data.timing);
 for(const [k,f] of fields)f.input.value=v[k];
 note("オープニング設定を読み込みました")
}
const attempt=fn=>async()=>{try{await fn()}catch(e){note(e.message)}};
$("introSave").onclick=attempt(()=>{localStorage.setItem(introKey,pack());note("この端末に保存しました")});
$("introRead").onclick=attempt(()=>restore(localStorage.getItem(introKey)));
$("introReset").onclick=()=>{for(const f of fields.values())f.input.value=f.initial;note("本編の値に戻しました。端末保存は変更していません")};
$("introExport").onclick=attempt(()=>{
 const a=document.createElement("a"),u=URL.createObjectURL(new Blob([pack()],{type:"application/json"}));
 a.href=u;a.download="valdia-opening-v1.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)
});
$("introImport").onclick=()=>$("introFile").click();
$("introFile").onchange=attempt(async()=>{const f=$("introFile").files[0];$("introFile").value="";if(f)restore(await f.text())});
$("introFields").oninput=()=>note("編集中。変更を残すには端末に保存してください");
const intro=window.ValdiaOpeningHost.create({mount:$("introMount"),baseUrl:root,logoPath:"assets/title-screen/Valdia_Title_Logo_Master.png",
 onMusic:scene=>previewMusic(scene&&$("introSound").checked?{src:new URL("music/鉄と灰 - Chant Take 2.mp3",root).href,volume:.82,loop:false}:null)});
async function previewIntro(swordOnly){
 const dialog=$("introPreview");
 if(dialog.open)return;
 const project=makeOpening(values());
 stop();audio.resumeFromGesture().catch(()=>{});dialog.showModal();
 try{await intro.play({swordOnly,project})}finally{dialog.close()}
}
$("exactIntro").onclick=attempt(()=>previewIntro(false));
$("exactDuel").onclick=attempt(()=>previewIntro(true));
$("introClose").onclick=()=>intro.abort();
$("introPreview").oncancel=e=>{e.preventDefault();intro.abort()};
window.addEventListener("pagehide",()=>intro.abort());
attempt(()=>{const raw=localStorage.getItem(introKey);if(raw)restore(raw)})();
draft.start().finally(()=>{renderBgm();render();showFirst()});
})();