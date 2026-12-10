/* 作業中／未採用／公開機能から未接続。実ゲーム用の戦闘演出表示。 */
(function(root){
"use strict";
const $=id=>document.getElementById(id),E=root.ValdiaBattleMotion.create(),M=root.ValdiaMotionModel,S=root.ValdiaMotionStorage,A=root.ValdiaBattleMotionAssets;
let running=null,local=M.empty(),shared=M.empty(),catalog=null,loading=false;
const assets=A.create({read:id=>A.readLocal(root.indexedDB,id),makeURL:b=>URL.createObjectURL(b),revokeURL:u=>URL.revokeObjectURL(u),notify:()=>{if(running)running.draw()}});
function note(s){$("qaNote").textContent=String(s)}
function enabled(){return $("qaEnabled").checked}
function setImage(img,src,dummy){
 if(img.dataset.src===src)return;
 img.dataset.src=src;img.hidden=true;dummy.hidden=false;
 if(!src){img.removeAttribute("src");return}
 img.onload=()=>{if(img.dataset.src!==src)return;img.hidden=false;dummy.hidden=true};
 img.onerror=()=>{if(img.dataset.src!==src)return;img.hidden=true;dummy.hidden=false};img.src=src
}
function loadLocal(){try{const raw=root.localStorage.getItem("valdia-character-motion-library-v1");local=raw?M.normalize(JSON.parse(raw)):M.empty();E.setLibraries(local,shared);note("端末モーション "+local.motions.length+"件")}catch(e){note("端末読込失敗："+e.message)}}
async function loadShared(){if(loading||running)return;loading=true;$("qaShared").disabled=true;try{catalog=await S.fetchCatalog(root.fetch.bind(root));shared=S.asLibrary(catalog.shared,catalog.images);E.setLibraries(local,shared);assets.setIndex(catalog.images);note("共有モーション "+shared.motions.length+"件")}catch(e){note("共有読込失敗："+e.message)}finally{loading=false;$("qaShared").disabled=false}}
function sound(cue){
 if(!cue.sound||!root.ValdiaAudio?.getSeEnabled(true))return;
 // 正式SE参照が設定された場合のみ再生。BGMと設定値は変更しない。
 try{const a=new Audio(cue.sound);a.volume=.5;root.ValdiaAudio.registerAudio(a,"se");running?.sounds.add(a);a.play().catch(()=>{})}catch(_){}
}
function play(scene,h){
 if(running)throw Error("演出はすでに表示中");
 if($("qaFail").checked){$("qaFail").checked=false;throw Error("試験用演出失敗")}
 const c=E.compile(scene),overlay=$("qaOverlay"),prior=document.activeElement,game=$("test");
 let t=0,last=null,raf=0,live=true;
 const previousInert=game.inert;const previousOverflow=document.body.style.overflow;
 function stop(){if(!live)return;live=false;cancelAnimationFrame(raf);for(const a of state.sounds)try{a.pause()}catch(_){}state.sounds.clear();running=null;assets.clear();overlay.hidden=true;game.inert=previousInert;document.body.style.overflow=previousOverflow;for(const side of ["ally","enemy"])setImage($("qaArt"+side),"",$("qaDummy"+side));try{prior?.focus()}catch(_){}}
 function draw(){const f=E.evaluate(c,t);$("qaPhase").textContent=f.phase;const split=f.layout.split;
  $("qaStage").classList.toggle("night",scene.night);$("qaWorld").style.transform="translateX("+f.camera.shake+"px) scale("+f.camera.zoom+")";
  for(const side of ["ally","enemy"]){const u=f.units[side],cfg=c.scene.units[side],b=$("qaBg"+side),node=$("qaActor"+side),img=$("qaArt"+side),dummy=$("qaDummy"+side),mf=u.motionFrame,src=assets.resolve(mf);
   b.hidden=!split&&side==="enemy";b.dataset.terrain=split?(scene.layout.sides[side].terrain==="inherit"?scene.terrain:scene.layout.sides[side].terrain):scene.terrain;b.style.clipPath=split?f.layout[side]:"none";
   node.style.left=u.x*100+"%";node.style.top=u.y*100+"%";node.style.opacity=u.opacity;node.dataset.pose=u.pose;
   img.style.height=(cfg.heightCm/178*74)+"%";img.style.transform="translate("+(-(mf?.anchorX??.5)*100)+"%,"+(-(mf?.anchorY??.95)*100)+"%) scaleX("+(mf?.mirror?-1:1)+")";setImage(img,src,dummy);dummy.textContent=side==="ally"?"味方":"敵";
   $("qaPose"+side).textContent=u.pose;$("qaName"+side).textContent=cfg.name+"｜"+cfg.weapon;$("qaHp"+side).textContent="HP "+u.hp+"/"+cfg.maxHp;$("qaMeter"+side).style.width=u.hp/cfg.maxHp*100+"%";
  }
  const d=$("qaDivider");d.hidden=!split;d.style.clipPath=f.layout.divider;d.style.background=c.scene.layout.color;
  const fx=$("qaFx");fx.hidden=!f.effect;if(f.effect){const p=f.effect;fx.style.left=p.x*100+"%";fx.style.top=p.y*100+"%";fx.style.opacity=p.opacity;fx.textContent=p.kind==="projectile"?"◆":p.kind==="miss"?"MISS":p.kind==="critical"?"必殺 "+p.damage:p.kind==="guard"?"GUARD "+p.damage:String(p.damage)}
  $("qaTime").textContent=t.toFixed(2)+" / "+c.duration.toFixed(2)+" 秒";
 }
 const state={stop,draw,handle:h,sounds:new Set()};running=state;
 try{game.inert=true;document.body.style.overflow="hidden";overlay.hidden=false;$("qaSkip").focus();draw();
 function tick(now){if(!live)return;try{const old=t;if(last!==null)t=Math.min(c.duration,t+Math.min(.25,Math.max(0,(now-last)/1000))*Number($("qaSpeed").value));last=now;for(const cue of c.cues)if(cue.time>old&&cue.time<=t)sound(cue);draw();if(t>=c.duration){h.complete();return}raf=requestAnimationFrame(tick)}catch(e){note("描画失敗："+e.message);h.fail()}}
 raf=requestAnimationFrame(tick);return stop;
 }catch(e){stop();throw e}
}
$("qaSkip").onclick=()=>running?.handle.skip();$("qaShared").onclick=loadShared;$("qaLocal").onclick=()=>{if(!running)loadLocal()};
document.addEventListener("keydown",e=>{if(running&&e.key==="Escape"){e.preventDefault();e.stopPropagation();running.handle.skip()}},true);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&running)running.handle.skip()});
root.addEventListener("valdiaaudiochange",e=>{if(e.detail?.kind==="se"&&!e.detail.enabled&&running)for(const a of running.sounds)a.pause()});
root.ValdiaGamePresentation={play,enabled,note,loadLocal,loadShared};
})(window);
