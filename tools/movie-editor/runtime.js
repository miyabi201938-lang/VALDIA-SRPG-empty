// Shared movie-editor playback, with cancellable loads and waits.
(function(global){"use strict";
function create({baseUrl,layers,empty=null,onStatus=()=>{},onMusic=()=>{},loadImage=null,frame=null}){
 const root=new URL(baseUrl);let active=0,job=null;
 function url(src){if(typeof src!=="string")throw Error("素材パスが不正");if(/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/.test(src))return src;const u=new URL(src,root);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname)||!/\.(png|jpe?g|webp|gif)$/i.test(u.pathname))throw Error("リポジトリ内の画像パスを指定してください");return u.href;}

 function bgm(b){
  if(b===undefined||b===null)return null;
  if(!b||typeof b!=="object"||Array.isArray(b)||typeof b.src!=="string"||!b.src||b.src.length>1024||/^[a-z][a-z0-9+.-]*:|^[\\/]|[\\?#]/i.test(b.src)||b.src.split("/").some(p=>p===".."||p==="."||!p))throw Error("BGMはリポジトリ内の音源パスを指定してください");
  const u=new URL(b.src,root);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname)||!/\.(mp3|ogg|wav|m4a|aac|webm)$/i.test(u.pathname))throw Error("BGM音源形式不正");
  if(!Number.isFinite(b.volume)||b.volume<0||b.volume>1||typeof b.loop!=="boolean")throw Error("BGM設定不正");
  return {src:u.href,volume:b.volume,loop:b.loop}
 }
 function releaseMusic(j){if(j.musicStarted){j.musicStarted=false;onMusic(null)}}
 function validate(d,{requireClips=false}={}){
  if(d?.version!==1||!Array.isArray(d.scenes)||!d.scenes.length||d.scenes.length>100)throw Error("対応外のプロジェクト");
  for(const s of d.scenes){if(typeof s.name!=="string"||!Array.isArray(s.clips)||s.clips.length>1000)throw Error("シーン形式が不正");if(s.original&&!/^opening-mv\/[A-Za-z0-9_/-]+\.(gif|html)$/.test(s.original))throw Error("原本リンクが不正");for(const c of s.clips){url(c.src);for(const [k,min,max] of [["ms",50,600000],["fade",0,60000],["zoom",1,8],["x",-100,100],["y",-100,100]])if(!Number.isFinite(c[k])||c[k]<min||c[k]>max)throw Error("カットの数値が不正");}}
  bgm(d.bgm);
  if(requireClips&&!d.scenes.some(s=>s.clips.length))throw Error("ムービーに再生カットがありません");return d
 }
 function clear(){active=0;for(const i of layers??[]){i.style.transition="none";i.style.opacity="0";i.removeAttribute("src")}if(empty)empty.hidden=false}
 function stop(reason="stopped"){if(job){job.reason=reason;for(const cancel of [...job.cancels])cancel();releaseMusic(job);job=null}clear()}
 function begin(){stop();return job={reason:null,cancels:new Set()}}
 function step(j,setup){return new Promise((resolve,reject)=>{if(j.reason)return resolve(false);let cleanup=()=>{},done=false;const finish=(ok,error)=>{if(done)return;done=true;j.cancels.delete(cancel);cleanup();error?reject(error):resolve(ok)};const cancel=()=>finish(false);j.cancels.add(cancel);try{cleanup=setup(()=>finish(true),e=>finish(false,e))??(()=>{});if(done)cleanup()}catch(e){finish(false,e)}})}
 const wait=(j,ms)=>step(j,ok=>{const t=setTimeout(ok,ms);return ()=>clearTimeout(t)});
 function probe(j,src){return step(j,(ok,fail)=>{if(loadImage){Promise.resolve().then(()=>loadImage(src)).then(ok,fail);return}const img=new Image(),timer=setTimeout(()=>fail(Error("画像読込タイムアウト")),15000);img.onload=ok;img.onerror=()=>fail(Error("画像を読み込めません"));img.src=src;return ()=>{clearTimeout(timer);img.onload=img.onerror=null}})}
 function paint(j){return step(j,ok=>{if(frame){Promise.resolve().then(frame).then(ok,ok);return}const t=setTimeout(ok,100);let a=requestAnimationFrame(()=>{a=requestAnimationFrame(ok)});return ()=>{clearTimeout(t);cancelAnimationFrame(a)}})}
 async function cut(c,j){const src=url(c.src);if(!await probe(j,src)||job!==j)return false;const incoming=layers[1-active],outgoing=layers[active];incoming.style.transition="none";incoming.style.opacity="0";incoming.style.transform="translate("+c.x+"%,"+c.y+"%) scale("+c.zoom+")";incoming.src=src;if(empty)empty.hidden=true;if(!await paint(j)||job!==j)return false;incoming.style.transition=outgoing.style.transition="opacity "+c.fade+"ms linear";incoming.style.opacity="1";outgoing.style.opacity="0";active=1-active;if(j.music&&!j.musicStarted){j.musicStarted=true;onMusic(j.music)}return await wait(j,c.fade)&&job===j}
 async function show(c){const j=begin();try{return await cut(c,j)}finally{if(job===j)job=null}}
 async function play(scenes,options={}){const music=bgm(options.bgm),j=begin();j.music=music;try{for(const s of scenes)for(let i=0;i<s.clips.length;i++){if(j.reason)return j.reason;onStatus(s.name+" / "+(i+1)+" / "+s.clips.length);if(!await cut(s.clips[i],j)||!await wait(j,s.clips[i].ms))return j.reason??"stopped"}return "completed"}finally{if(job===j){releaseMusic(j);job=null}}}
 return {url,bgm,validate,show,play,stop,skip:()=>stop("skipped")}
}
const api={create};if(typeof module!=="undefined"&&module.exports)module.exports=api;else global.ValdiaMovie=api
})(typeof globalThis!=="undefined"?globalThis:this);
