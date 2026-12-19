// Shared ADV project validation and line rendering for editor and game.
(function(root){"use strict";function create({baseUrl}){
const root=new URL(baseUrl),positions=["left","center","right"];
function safePath(path){if(typeof path!=="string")throw Error("画像パスが不正");const u=new URL(path,root);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname)||!/\.(png|jpe?g|webp|gif)$/i.test(u.pathname))throw Error("リポジトリ内の画像パスを指定してください");return u.href;}
function safeData(s){return typeof s==="string"&&/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/.test(s);}
function validate(d){if(!d||d.schema!=="valdia-adv-dialogue"||d.version!==1||typeof d.title!=="string"||!d.assets||typeof d.assets!=="object"||Array.isArray(d.assets)||!Array.isArray(d.lines)||!d.lines.length||d.lines.length>5000)throw Error("会話プロジェクト形式が不正");for(const [id,a] of Object.entries(d.assets)){if(!/^[a-zA-Z0-9_-]+$/.test(id)||!a||typeof a.name!=="string"||!["background","portrait"].includes(a.kind))throw Error("素材形式が不正");if(a.path)safePath(a.path);else if(!safeData(a.data))throw Error("画像データが不正");}const check=(id,kind)=>typeof id==="string"&&(!id||(Object.hasOwn(d.assets,id)&&d.assets[id].kind===kind));for(const l of d.lines){if(!l||(l.focusMode!=null&&!["","enemy","ally","character","unit"].includes(l.focusMode))||(l.focusZoom!=null&&![0,1,1.25,1.5,2].includes(l.focusZoom))||(l.focusAlert!=null&&typeof l.focusAlert!=="boolean")||(l.focusCharacter!=null&&typeof l.focusCharacter!=="string")||(l.layout!=null&&!["adv","battlefield"].includes(l.layout))||(l.faceSide!=null&&!["left","right","auto"].includes(l.faceSide))||(l.faceId!=null&&typeof l.faceId!=="string")||typeof l.name!=="string"||typeof l.text!=="string"||!["",...positions].includes(l.position)||!check(l.bg,"background")||!l.actors)throw Error("台詞形式が不正");for(const p of positions){const a=l.actors[p];if(!a||!check(a.asset,"portrait")||typeof a.flip!=="boolean"||!Number.isFinite(a.zoom)||a.zoom<.2||a.zoom>3||!Number.isFinite(a.x)||Math.abs(a.x)>100||!Number.isFinite(a.y)||Math.abs(a.y)>100)throw Error("キャラクター配置が不正");}}return d;}
function image(el,src){el.hidden=!src;if(!src){el.removeAttribute("src");return}if(el.getAttribute("src")!==src)el.src=src}
function renderLine(line,{background,actors,speaker,text},resolve){
 const stage=background.closest?.(".stage"),field=line.layout==="battlefield";
 stage?.classList.toggle("battlefield",field);
 stage?.closest("#dialogue")?.classList.toggle("battlefield-panel",field);
 if(field){
  const pos=line.position||"center",actor=line.actors[pos],id=actor.asset;
  const portraits=globalThis.ValdiaDialoguePlaceholders;
  const key=id.startsWith("builtin-placeholder-")?id.slice("builtin-placeholder-".length):(!id&&line.faceId);
  const person=key&&portraits?.identify(key,line.name);
  const side=["left","right"].includes(line.faceSide)?line.faceSide:
   pos==="center"?(person?.enemy?"right":"left"):pos;
  let url=resolve(id);
  if(person)url=portraits.previewUrl(person.id,line.name,"",person.enemy?"enemy":"ally","face");
  if(stage)stage.dataset.face=url?side:"none";
  image(background,"");
  for(const p of positions){
   const el=actors[p];
   image(el,p===side?url:"");
   el.classList.toggle("speaking",p===side);
   el.style.transform=actor.flip?"scaleX(-1)":"none";
  }
  speaker.textContent=line.name;speaker.hidden=!line.name;text.textContent=line.text;
  return;
 }
 image(background,resolve(line.bg));for(const p of positions){const a=line.actors[p],el=actors[p];image(el,resolve(a.asset));el.classList.toggle("speaking",!line.position||p===line.position);el.style.transform="translate("+a.x+"%,"+a.y+"%) scale("+a.zoom+") scaleX("+(a.flip?-1:1)+")"}speaker.textContent=line.name;speaker.hidden=!line.name;text.textContent=line.text;
}
// Measure real wrapping in the displayed fixed-height box, preserve every character.
function textPages(value,el){const chars=Array.from(String(value??""));if(!chars.length)return [""];const prior=el.textContent;const pages=[];let start=0;try{const height=el.clientHeight;if(!(height>0))return [chars.join("")];while(start<chars.length){let lo=1,hi=chars.length-start,best=1;while(lo<=hi){const mid=Math.floor((lo+hi)/2);el.textContent=chars.slice(start,start+mid).join("");if(el.scrollHeight<=height+1){best=mid;lo=mid+1}else hi=mid-1}pages.push(chars.slice(start,start+best).join(""));start+=best}return pages}finally{el.textContent=prior;el.scrollTop=0}}
function showTextPage(el,pages,index){el.textContent=pages[index]??"";el.scrollTop=0}
// One shared typewriter per player; elapsed time pauses with the backlog.
function createTypewriter(el,{requestFrame=globalThis.requestAnimationFrame,cancelFrame=globalThis.cancelAnimationFrame,onState=()=>{}}={}){let chars=[],count=0,elapsed=0,last=null,raf=null,active=false,paused=false,serial=0;function cancel(){serial++;if(raf!==null)cancelFrame(raf);raf=null;active=false;paused=false;last=null}function paint(){el.textContent=chars.slice(0,count).join("");el.scrollTop=0}function finish(){if(!active)return false;cancel();count=chars.length;paint();onState(false);return true}function schedule(){if(!active||paused||raf!==null)return;const token=serial;raf=requestFrame(now=>{if(token!==serial)return;raf=null;if(!active||paused)return;if(last!==null)elapsed+=Math.max(0,now-last);last=now;const next=Math.min(chars.length,Math.floor(elapsed/35));if(next!==count){count=next;paint()}if(count>=chars.length){active=false;onState(false);return}schedule()})}function start(value,animate=true){cancel();chars=Array.from(String(value??""));count=animate?0:chars.length;elapsed=0;active=count<chars.length;paint();onState(active);schedule()}function pause(){if(!active||paused)return;paused=true;serial++;if(raf!==null)cancelFrame(raf);raf=null;last=null}function resume(){if(!active||!paused)return;paused=false;last=null;schedule()}return {start,finish,cancel,pause,resume,get active(){return active}}}
function assetSrc(project,id){if(!id)return "";const a=Object.hasOwn(project.assets,id)?project.assets[id]:null;if(!a)throw Error("素材未登録: "+id);return a.path?safePath(a.path):a.data;}
return {validate,safePath,safeData,renderLine,assetSrc,textPages,showTextPage,createTypewriter}
}const api={create};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaDialogue=api})(typeof globalThis!=="undefined"?globalThis:this);
