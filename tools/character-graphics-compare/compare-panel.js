/* 作業中／未採用／公開機能から未接続。比較は目視確認専用。 */
(function moduleFactory(root){
"use strict";
const C=root.ValdiaReferenceCompare;
function mount(api){
 const $=id=>document.getElementById(id),host=$("refCompare");if(!host||!C)return;
 let picks=C.empty(),list=[],character="",token=0,urls=[],validStorage=true,dirty=false;
 const controls=["refBase","refCandidate","refMode","refBackground","refScale","refX","refY","refOpacity"];
 function note(s){$("refStatus").textContent=s}
 try{const raw=localStorage.getItem(C.key);if(raw)picks=C.normalize(JSON.parse(raw))}catch(e){validStorage=false;note("基準指定を読み込めません。元の保存は保持します。")}
 function release(){for(const side of ["refImage","refCandidateImage"]){const im=$(side);im.onload=null;im.onerror=null;im.removeAttribute("src");im.hidden=true}for(const u of urls)URL.revokeObjectURL(u);urls=[]}
 function options(el,items,value){el.replaceChildren(...items.map(([v,label])=>{const o=document.createElement("option");o.value=v;o.textContent=label;return o}));if(items.some(x=>x[0]===value))el.value=value}
 function label(a){return (a.reference?"参考｜":"")+(a.source==="local"?"端末｜":"共有｜")+a.name+(a.angle?" ／ "+a.angle:"")}
 function clearCheck(){for(const n of $("refChecklist").querySelectorAll("input"))n.checked=false;$("refNotes").value="";dirty=false}
 async function refresh(){
  const g=++token,owner=api.selected(),changed=character!==owner,previous=changed?"":$("refBase").value,candidateKey=changed?"":$("refCandidate").value;character=owner;
  if(changed){release();list=[];options($("refBase"),[["","基準を選択"]],"");options($("refCandidate"),[["","比較画像を選択"]],"");clearCheck();$("refBaseMeta").textContent="未選択";$("refCandidateMeta").textContent="未選択";}
  $("refOwner").textContent=api.characters().find(a=>a.id===owner)?.name||owner;
  try{const local=await api.local();if(g!==token)return;list=C.entries(owner,local,api.shared());
   const saved=C.resolve(picks,owner,list),hasSaved=picks.picks.some(x=>x.character===owner);
   options($("refBase"),[["","基準を選択"],...list.map(a=>[a.key,label(a)])],previous||saved?.key||"");
   const current=api.current();
   options($("refCandidate"),[["","比較画像を選択"],...(current&&current.character===owner?[["current","現在の未採用候補"]]:[]),...list.map(a=>[a.key,label(a)])],candidateKey||(current&&current.character===owner?"current":""));
   $("refSave").disabled=!validStorage;
   note(list.length+"件｜"+(saved?"保存基準："+saved.name:hasSaved?"保存基準が見つかりません（上書きせず保持）":"基準未指定")+"。参考画像は自動採用しません。");draw();
  }catch(e){if(g===token)note("比較一覧取得失敗："+e.message)}
 }
 function source(key){
  if(key==="current"){const a=api.current();return a?.character===character?a:null}
  return list.find(x=>x.key===key)||null
 }
 function display(img,meta,item){
  img.hidden=true;meta.textContent=item?item.name+" ／ 読み込み中…":"未選択";if(!item)return;
  let src=C.url(item);if(item.blob){src=URL.createObjectURL(item.blob);urls.push(src)}if(!src){meta.textContent="画像参照なし";return}
  img.onload=()=>{img.hidden=false;meta.textContent=item.name+" ／ "+img.naturalWidth+"×"+img.naturalHeight+"px"+(item.hasAlpha===null||item.hasAlpha===undefined?" ／ 透過未確認":item.hasAlpha?" ／ 透過あり":" ／ 透過なし")};
  img.onerror=()=>{img.hidden=true;meta.textContent=item.name+" ／ 画像取得失敗（元画像は変更なし）"};img.src=src
 }
 function transform(){
  const s=C.settings({mode:$("refMode").value,background:$("refBackground").value,scale:$("refScale").value,x:$("refX").value,y:$("refY").value,opacity:$("refOpacity").value});
  $("refCanvas").dataset.mode=s.mode;$("refCanvas").dataset.background=s.background;
  $("refCandidateImage").style.transform="translate("+s.x+"%,"+s.y+"%) scale("+s.scale/100+")";$("refCandidateImage").style.opacity=s.mode==="overlay"?String(s.opacity/100):"1";
  $("refValues").textContent=s.scale+"% ／ X "+s.x+"% ／ Y "+s.y+"% ／ 透明度 "+s.opacity+"%";
 }
 function draw(){release();display($("refImage"),$("refBaseMeta"),source($("refBase").value));display($("refCandidateImage"),$("refCandidateMeta"),source($("refCandidate").value));transform()}
 for(const id of ["refBase","refCandidate"])$(id).onchange=()=>{clearCheck();draw()};
 for(const id of controls.slice(2))$(id).oninput=transform;
 $("refReset").onclick=()=>{for(const [id,v] of [["refScale",100],["refX",0],["refY",0],["refOpacity",50]])$(id).value=String(v);transform()};
 $("refRefresh").onclick=refresh;
 $("refSave").onclick=()=>{if(!validStorage)return;try{const item=source($("refBase").value);const next=C.select(picks,character,item);localStorage.setItem(C.key,JSON.stringify(next));picks=next;note("基準画像IDを端末に保存："+item.name+"（画像本体は変更していません）")}catch(e){note(e.message)}};
 for(const check of C.checks){const l=document.createElement("label"),n=document.createElement("input");n.type="checkbox";n.onchange=()=>{dirty=true};l.append(n,document.createTextNode(" "+check));$("refChecklist").append(l)}
 $("refNotes").oninput=()=>{dirty=true};
 $("refReport").onclick=()=>{const a=source($("refBase").value),b=source($("refCandidate").value);if(!a||!b){note("比較する2枚を選択してください");return}const report={schema:"valdia-character-reference-review",version:1,character,reference:{source:a.source,id:a.id,name:a.name},candidate:{source:b.source,id:b.id||null,name:b.name},checks:C.checks.map((name,i)=>({name,confirmed:$("refChecklist").querySelectorAll("input")[i].checked})),notes:$("refNotes").value,reviewOnly:true};api.download("valdia-reference-review.json",JSON.stringify(report,null,2));note("目視確認メモを書き出しました。採用・画像保存は行っていません。")};
 root.addEventListener("pagehide",()=>{token++;release()});
 return {refresh,release}
}
root.ValdiaReferenceComparePanel={mount};
})(window);
