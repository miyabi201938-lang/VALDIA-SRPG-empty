/* Visual-only face overlays. Coordinates use the approved Mira portrait layout as an editable starting point. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaPortraitFX=api})(globalThis,function(){
"use strict";
const clamp=(n,a=0,b=100)=>Math.max(a,Math.min(b,n));
function evaluate(config,scene,segments=[],time=0,side="ally"){
 const u=scene.units[side],spent=segments.filter(s=>s.target===side&&s.impact<=time&&s.after.hp[side]<s.before.hp[side]);
 const hpLoss=spent.reduce((sum,s)=>sum+s.before.hp[side]-s.after.hp[side],0);
 const fatigue=1-config.sta/config.maxSta;
 const wet=["rain","heavyRain","blizzard"].includes(scene.environment?.weather);
 const wound=config.mode==="auto"?Math.max(config.wound,spent.length?Math.round(clamp(25+hpLoss/u.maxHp*85+Math.max(0,spent.length-1)*9)):0):config.wound;
 const sweat=config.mode==="auto"?Math.max(config.sweat,Math.round(clamp((fatigue-.12)*115))):config.sweat;
 const dirt=config.mode==="auto"?Math.max(config.dirt,Math.round(clamp(fatigue*(wet?74:50)+spent.length*(wet?8:5)))):config.dirt;
 const light=config.light==="auto"?((scene.environment?.fire?.intensity??0)>0||(scene.environment?.fireFront?.intensity??0)>0?"fire":scene.night?"night":"normal"):config.light;
 return {wound,sweat,dirt,light,lightStrength:config.lightStrength,offsetX:config.offsetX,offsetY:config.offsetY,scale:config.scale,mirror:config.mirror};
}
function selectLayer(assets,kind,opacity){
 const ready=slot=>assets[slot]?.complete&&assets[slot]?.naturalWidth;
 const graded=ready(kind+"-medium")||ready(kind+"-heavy");let slot=kind,alpha=opacity;
 if(graded){const tier=opacity>.65?2:opacity>.35?1:0;slot=tier===2&&ready(kind+"-heavy")?kind+"-heavy":tier>=1&&ready(kind+"-medium")?kind+"-medium":kind;alpha=slot===kind?Math.min(1,opacity/.35):1}
 return opacity>0&&ready(slot)?{slot,alpha}:null;
}
const cache=new WeakMap();
function paint(canvas,img,v,assets={},allowProcedural=true){
 if(!img||img.hidden||!img.complete||!img.naturalWidth||!v){canvas.hidden=true;cache.delete(canvas);return}
 const key=JSON.stringify([img.currentSrc||img.src,img.naturalWidth,img.naturalHeight,v,allowProcedural,Object.entries(assets).map(([k,a])=>[k,a?.currentSrc||a?.src||""])]);if(cache.get(canvas)===key)return;
 const ctx=canvas.getContext("2d");if(!ctx)return;cache.set(canvas,key);
 const size=canvas.width,ratio=Math.min(size/img.naturalWidth,size/img.naturalHeight),w=img.naturalWidth*ratio,h=img.naturalHeight*ratio,x=(size-w)/2,y=(size-h)/2;
 ctx.clearRect(0,0,size,size);canvas.hidden=false;
 ctx.save();ctx.translate(x,y);ctx.scale(w,h);
 // Each layer is independently adjustable. Offsets affect marks, not image or illumination.
 ctx.save();ctx.translate(.5+v.offsetX/100,.5+v.offsetY/100);ctx.scale(v.mirror?-v.scale:v.scale,v.scale);ctx.translate(-.5,-.5);
 const dirt=v.dirt/100,wound=v.wound/100,sweat=v.sweat/100;
 function picture(kind,opacity){
  const layer=selectLayer(assets,kind,opacity);if(!layer)return false;
  ctx.save();ctx.globalAlpha=layer.alpha;ctx.drawImage(assets[layer.slot],0,0,1,1);ctx.restore();return true
 }
 function smudge(cx,cy,rx,ry,opacity){
  ctx.save();ctx.translate(cx,cy);ctx.scale(rx,ry);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,"rgba(72,48,29,"+opacity+")");g.addColorStop(.55,"rgba(109,79,51,"+(opacity*.55)+")");g.addColorStop(1,"rgba(109,79,51,0)");
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 if(dirt&&!picture("dirt",dirt)&&allowProcedural){for(const [a,b,c,d] of [[.485,.635,.055,.031],[.68,.617,.043,.025],[.61,.757,.035,.016],[.55,.585,.017,.012]])smudge(a,b,c,d,dirt*.64)}
 function scratch(cx,cy,dx,dy,opacity){
  ctx.lineCap="round";ctx.beginPath();ctx.moveTo(cx,cy);ctx.quadraticCurveTo(cx+dx*.42,cy+dy*.7,cx+dx,cy+dy);ctx.strokeStyle="rgba(103,42,38,"+opacity+")";ctx.lineWidth=.0085;ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx+.002,cy+.004);ctx.lineTo(cx+dx*.9,cy+dy+.004);ctx.strokeStyle="rgba(244,144,121,"+(opacity*.65)+")";ctx.lineWidth=.0033;ctx.stroke();
 }
 if(wound&&!picture("wound",wound)&&allowProcedural){scratch(.46,.625,.073,.024,wound*.94);if(wound>.48)scratch(.672,.607,-.035,.031,(wound-.25)*.95)}
 function drop(cx,cy,scale,opacity){ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);ctx.beginPath();ctx.moveTo(0,-.02);ctx.bezierCurveTo(.006,-.007,.014,.005,.009,.014);ctx.bezierCurveTo(.003,.025,-.012,.019,-.011,.007);ctx.quadraticCurveTo(-.01,-.005,0,-.02);ctx.closePath();ctx.fillStyle="rgba(222,241,248,"+opacity*.65+")";ctx.fill();ctx.strokeStyle="rgba(97,131,154,"+opacity*.72+")";ctx.lineWidth=.003;ctx.stroke();ctx.beginPath();ctx.ellipse(-.003,.004,.003,.008,.2,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,"+opacity+")";ctx.fill();ctx.restore()}
 if(sweat&&!picture("sweat",sweat)&&allowProcedural){drop(.445,.585,1,sweat);if(sweat>.38)drop(.706,.583,.82,sweat*.88);if(sweat>.72)drop(.49,.681,.7,sweat*.8)}
 ctx.restore();
 // Light is a separate translucent layer clipped to the original alpha; gray background stays unchanged.
 const strength=v.lightStrength/100;
 if(v.light!=="normal"&&strength){const g=ctx.createLinearGradient(0,0,1,1);
  if(v.light==="fire"){g.addColorStop(0,"rgba(255,137,62,"+strength*.48+")");g.addColorStop(1,"rgba(92,22,26,"+strength*.18+")")}
  else if(v.light==="night"){g.addColorStop(0,"rgba(100,139,213,"+strength*.40+")");g.addColorStop(1,"rgba(23,35,75,"+strength*.53+")")}
  else {g.addColorStop(0,"rgba(164,219,255,"+strength*.40+")");g.addColorStop(1,"rgba(40,75,124,"+strength*.20+")")}
  ctx.fillStyle=g;ctx.fillRect(0,0,1,1);
 }
 ctx.restore();ctx.globalCompositeOperation="destination-in";ctx.drawImage(img,x,y,w,h);ctx.globalCompositeOperation="source-over";
}
return {evaluate,paint,selectLayer};
});
