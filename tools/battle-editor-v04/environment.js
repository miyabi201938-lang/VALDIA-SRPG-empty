/* Valdia battle environment: procedural, asset-free, deterministic on timeline. */
(function(root){"use strict";
const mod=(x,m)=>((x%m)+m)%m, rand=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
function skyState(e){
 const auto=["heavyRain","blizzard"].includes(e.weather)?"storm":["cloudy","rain","snow","fog"].includes(e.weather)?"cloudy":"clear";
 const mode=(!e.sky||e.sky==="auto")?auto:e.sky;
 return {mode,cover:mode==="clear"?0:(e.cloudCover??90)/100,height:(e.skyHeight??34)/100};
}
function create(rear,light,front){
 const canvases=[rear,light,front], contexts=canvases.map(c=>c.getContext("2d"));
 function draw(e,time,night=false){
  if(!e||contexts.some(c=>!c))return;
  const W=640,H=360,t=Number.isFinite(time)?time:0,a=e.intensity/100,wind=e.wind/100,f=e.fire,fire=f.intensity/100;
  for(const [i,c] of canvases.entries()){const rect=c.getBoundingClientRect(),w=Math.max(1,Math.min(1280,Math.round(rect.width))),h=Math.max(1,Math.min(720,Math.round(rect.height)));if(c.width!==w||c.height!==h){c.width=w;c.height=h}const ctx=contexts[i];ctx.setTransform(w/W,0,0,h/H,0,0);ctx.clearRect(0,0,W,H)}
  const [r,l,p]=contexts;
  function fill(ctx,col){ctx.fillStyle=col;ctx.fillRect(0,0,W,H)}
  function haze(ctx,x,y,rx,ry,col,opacity){if(opacity<=0)return;ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,"transparent");ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()}
  const weather=e.weather;
  const sky=skyState(e);
  if(sky.cover>0){
   const storm=sky.mode==="storm",cover=sky.cover,depth=H*sky.height;
   if(depth>0){
    // Composite a drifting cloud bank with a soft lower edge, independently of precipitation.
    // The editor sets the visible sky height; set zero for enclosed terrain.
    r.save();r.beginPath();r.rect(0,0,W,depth);r.clip();
    const g=r.createLinearGradient(0,0,0,depth);
    const top=night?(storm?"32,39,55":"50,61,77"):(storm?"95,103,113":"158,169,178");
    const bottom=night?"76,87,103":storm?"134,140,148":"192,198,201";
    g.addColorStop(0,"rgba("+top+","+cover+")");g.addColorStop(.52,"rgba("+bottom+","+cover*.98+")");g.addColorStop(.78,"rgba("+bottom+","+cover*.62+")");g.addColorStop(1,"rgba("+bottom+",0)");
    r.fillStyle=g;r.fillRect(0,0,W,depth);
    for(let i=0;i<12;i++){const x=mod(rand(i+800)*900+t*(3+wind*8),900)-130,y=depth*(.05+.52*rand(i+811));haze(r,x,y,95+rand(i+823)*125,depth*(.12+.15*rand(i+829)),night?(i%2?"#717e91":"#232c40"):(i%2?"#e1e3e5":"#59636f"),cover*(storm?.38:.28))}
    r.restore();
   }
   // Ambient shade affects sprites and terrain, not HUD; independent from cloud height.
   fill(l,"rgba(39,47,59,"+(cover*(storm?.24:.13))+")");
  }
  if(weather==="fog"||weather==="sandstorm"||weather==="blizzard"){
   const color=weather==="sandstorm"?"#c8a16c":"#d7e4ed",strength=a*(weather==="fog"?.62:.42);
   for(let layer=0;layer<2;layer++)for(let i=0;i<7;i++){const x=mod(rand(i+layer*29)*900+t*(12+wind*35)*(layer+1),900)-130,y=H*(.22+.70*rand(i+11+layer*41));haze(layer?p:r,x,y,150+rand(i+4)*160,20+rand(i+7)*34,color,strength*(layer?.42:.75))}
  }
  if(["rain","heavyRain","snow","blizzard","sandstorm"].includes(weather)){
   const rain=weather==="rain"||weather==="heavyRain",sand=weather==="sandstorm",fast=weather==="heavyRain"||weather==="blizzard",n=Math.round(a*(rain?(fast?220:120):fast?140:80));
   for(let i=0;i<n;i++){const near=i%3===0,ctx=near?p:r,s=near?1:.55,dy=rain?160+rand(i+4)*160:25+rand(i+4)*55,dx=wind*(rain?100:125)+(sand?100:0),x=mod(rand(i+9)*W+t*dx+Math.sin(t+i)*(!rain?7:0),W+40)-20,y=mod(rand(i+20)*H+t*dy*(fast?1.5:1),H+30)-15;
    ctx.globalAlpha=(near?.65:.38)*a;ctx.strokeStyle=ctx.fillStyle=sand?"#d3b184":rain?"#c4e3ff":"#f4f8ff";ctx.beginPath();if(rain){ctx.lineWidth=s;ctx.moveTo(x,y);ctx.lineTo(x+dx/dy*16*s,y+16*s);ctx.stroke()}else{ctx.arc(x,y,(.7+rand(i+2)*1.7)*s,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
    if(rain&&near&&i%9===0){const splash=mod(t*2+rand(i+40),1);p.globalAlpha=(1-splash)*a*.38;p.strokeStyle="#d6ecff";p.beginPath();p.ellipse(x,H*(.66+.30*rand(i+30)),2+splash*5,1+splash*1.5,0,0,Math.PI*2);p.stroke();p.globalAlpha=1}
   }
  }
  if(fire>0){const x=f.x*W/100,y=f.y*H/100,span=f.width*W/100;
   haze(r,x,y,span*.85+30,100,"#fc6d22",fire*.4);
   for(let i=0;i<16;i++){const age=mod(t*.26+rand(i+100),1),xx=x+(rand(i+110)-.5)*span+age*wind*90,yy=y-age*150;haze(r,xx,yy,22+age*48,16+age*25,"#454048",fire*(1-age)*.38)}
   for(let i=0;i<Math.ceil(fire*10);i++){const xx=x+(rand(i+205)-.5)*span,h=(18+rand(i+209)*40)*(.7+.3*Math.sin(t*7+i))*fire,w=8+rand(i+212)*13;r.save();r.translate(xx,y);const g=r.createLinearGradient(0,-h,0,0);g.addColorStop(0,"#f24a18");g.addColorStop(.65,"#ff9b24");g.addColorStop(1,"#ffec95");r.fillStyle=g;r.beginPath();r.moveTo(-w,0);r.quadraticCurveTo(-w*1.3,-h*.45,Math.sin(t*5+i)*w,-h);r.quadraticCurveTo(w*1.5,-h*.35,w,0);r.closePath();r.fill();r.restore()}
   for(let i=0;i<Math.ceil(fire*45);i++){const age=mod(t*(.35+rand(i+303)*.3)+rand(i+304),1),xx=x+(rand(i+305)-.5)*span+age*wind*120,yy=y-age*155;const ctx=i%3?p:r;ctx.globalAlpha=(1-age)*fire;ctx.fillStyle=i%2?"#ffca70":"#ff7433";ctx.fillRect(xx,yy,1+rand(i+306)*2,1+rand(i+307)*2);ctx.globalAlpha=1}
   haze(l,x,y,span+90,120,"#ff7228",fire*(.10+.025*Math.sin(t*7)));
  }
  if(e.lightStrength>0){l.globalAlpha=e.lightStrength/100*.5;fill(l,e.lightColor);l.globalAlpha=1}
  if(e.brightness<100)fill(l,"rgba(0,0,0,"+((100-e.brightness)/100)+")");
  if(e.brightness>100)fill(l,"rgba(255,255,255,"+((e.brightness-100)/100*.5)+")");
  if(e.lightning){const phase=mod(t+3.8,8),flash=Math.max(0,1-Math.abs(phase-4)/.24);if(flash>0)fill(l,"rgba(220,235,255,"+flash*.38+")")}
 }
 return {draw};
}
root.ValdiaBattleEnvironment={create,skyState};
})(typeof globalThis!=="undefined"?globalThis:this);
