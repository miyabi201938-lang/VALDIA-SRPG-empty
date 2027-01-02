/* 興亡のヴァルディア・試写の背景と移動撮影。地形効果と戦闘時刻は変更しない。 */
(function(root){
  'use strict';
  const W=1280,H=720,span=1024,width=W+span,pad=20;
  // Rear edge of the fighting surface in each full painting. The common
  // ground plane starts behind the boots. Never crop the sky to match a floor.
  const floors={fort:.804,plain:.669,forest:.629,road:.661,city:.656,water:.644,camp:.661};
  const art=key=>'trial-art/scenery/'+key+'.webp?v=1';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  const lerp=(a,b,t)=>a+(b-a)*t;
  function terrains(scene){
    const at=side=>{
      const name=scene.layout.sides[side].terrain;
      return !name||name==='inherit'?scene.terrain:name;
    };
    return [at('ally'),at('enemy')];
  }
  // Free camera movement in the editor only. Keep manual backgrounds and
  // the selected split layout on their own existing two-camera path.
  function builtIn(scene,backgrounds={}){
    return !backgrounds.common&&!backgrounds.ally&&!backgrounds.enemy&&terrains(scene).every(k=>Object.hasOwn(floors,k));
  }
  function accepts(scene,backgrounds){
    return scene.layout.mode!=='split'&&builtIn(scene,backgrounds);
  }
  function fromQuery(scene,params){
    if(!params)return;
    const get=k=>params.get(k);
    if(Object.hasOwn(floors,get('ground'))){
      scene.terrain=get('ground');
      for(const side of ['ally','enemy'])scene.layout.sides[side].terrain='inherit';
    }
    for(const [key,side] of [['left','ally'],['right','enemy']]){
      if(Object.hasOwn(floors,get(key)))scene.layout.sides[side].terrain=get(key);
    }
    if(['auto','split','shared'].includes(get('camera')))scene.layout.mode=get('camera');
  }
  // A short acceleration ramp at either end, with constant speed through
  // the middle. The tip stays inside the frame until it meets the target.
  function follow(t){
    t=clamp(t);
    const r=.18;
    if(t<r)return t*t/(2*r*(1-r));
    if(t>1-r)return 1-(1-t)**2/(2*r*(1-r));
    return (t-r*.5)/(1-r);
  }
  const bank=side=>side==='enemy'?span:0;
  const still=(x=span*.5)=>({x,shift:{ally:0,enemy:0},kind:'still',blur:0});
  const distant=x=>({x,shift:{ally:-x,enemy:span-x},kind:'arrow',blur:0});
  const rides=(s,cfg)=>s.approach==='charge'&&cfg.scroll&&cfg.speed>0;
  // A turn boundary is a time marker, not a camera cut. Compute both ends
  // from the score so that stepping backwards has the same result as playback.
  function between(from,to,t){
    const u=ease(t),mix=(a,b)=>lerp(a,b,u);
    return {...to,x:mix(from.x,to.x),shift:{
      ally:mix(from.shift.ally,to.shift.ally),enemy:mix(from.shift.enemy,to.shift.enemy)
    }};
  }
  function resting(segments,i,cfg){
    for(;i>=0;i--){
      const prev=segments[i];
      if(prev.style==='ranged')break;
      if(rides(prev,cfg))return still(bank(prev.target));
    }
    return still();
  }
  // Make room for the next bow during the withdrawal, after hit-stop.
  // This interval straddles two segments. Use battle time on both sides.
  function openDistance(near,far,blade,shot,time){
    const start=Math.min(blade.end,Math.max(blade.impact+(blade.hitStopSeconds||0)+.29,blade.settle,blade.end-.39));
    const end=Math.min((shot.release??shot.launch)-.055,blade.end+.52);
    return between(near,far,(time-start)/Math.max(.001,end-start));
  }
  function track(v){
    const {compiled,s,mt,scene,reduced}=v;
    const cfg=scene.layout.charge;
    const auto=scene.layout.mode==='auto'&&!reduced&&!v.single&&!v.preview;
    if(!auto||!s)return still();
    const cuts=compiled.segments,prior=cuts[s.index-1],next=cuts[s.index+1];
    const time=v.t??mt;
    const right=s.actor==='enemy';
    const at=right?span:0,to=span-at;
    if(s.style==='ranged'){
      const release=s.release??s.launch;
      if(prior?.style==='melee'&&mt<release)
        return openDistance(resting(cuts,prior.index,cfg),distant(at),prior,s,time);
      const u=clamp((mt-release)/Math.max(.001,s.impact-release));
      let x=lerp(at,to,follow(u));
      // A same-side follow-up must pick the archer back up first.
      if(prior?.style==='ranged'&&prior.actor===s.actor&&mt<release){
        const duration=Math.max(.001,release-s.start);
        x=lerp(to,at,ease((mt-s.start)/(.8*duration)));
      }
      return distant(x);
    }
    const rest=resting(cuts,s.index,cfg);
    if(s.style==='melee'&&next?.style==='ranged'&&mt>=s.impact){
      const view=openDistance(rest,distant(bank(next.actor)),s,next,time);
      view.kind=rides(s,cfg)?'charge':'still';
      return view;
    }
    if(rides(s,cfg)){
      const end=s.technique==='couch'?s.impact:s.launch;
      const u=clamp((mt-s.start)/Math.max(.01,end-s.start));
      const start=prior?.style==='ranged'?distant(bank(prior.target)):
        prior?resting(cuts,prior.index,cfg):distant(at);
      // Track the gallop, ease off as the leading hoof brakes, and let the
      // rider move across the remaining distance to the authored contact.
      const ramp=.72,tail=clamp((u-ramp)/(1-ramp));
      const travel=(Math.min(ramp,u)+(1-ramp)*(tail-tail**3+.5*tail**4))/.86;
      // At high settings accelerate from the first hoofbeat without ever
      // scrolling beyond the edge of the painting.
      const path=travel+Math.max(0,cfg.speed/100-1)*travel*(1-travel);
      // A slower take also starts over the correct terrain. Cover more of
      // the remaining distance in the middle, before the final deceleration.
      const fraction=lerp(path*path,path,clamp(cfg.speed/100));
      const x=lerp(start.x,to,fraction);
      const release=ease((u-.68)/.32);
      const rider=right?W-383:383;
      // After a shot the mount is already visible. Follow the first stride
      // into the gallop instead of teleporting the horse to the tracking mark.
      const enter=prior?ease(u/.22):1;
      const shift={[s.actor]:lerp(start.shift[s.actor],rider-v.pos[s.actor].x,enter)*(1-release),
        [s.target]:lerp(start.shift[s.target],0,fraction)};
      const blur=(cfg.speed/100)*ease(u/.13)*(1-ease((u-.72)/.26));
      return {x,shift,kind:'charge',blur};
    }
    if(s.style==='melee'&&prior?.style==='ranged'&&mt<s.impact){
      // Hold the receiver through their line. Only close the gap as the
      // counter actually starts moving, regardless of the recording length.
      const firstStep=s.launch-(s.weaponMotion?.move??0)/1000;
      const start=Math.max(prior.end,Math.min(firstStep-.078,s.impact-.46));
      const end=Math.max(start+.001,s.impact-.055);
      return between(distant(bank(prior.target)),rest,(mt-start)/(end-start));
    }
    return rest;
  }
  function surface(w,h){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    return canvas;
  }
  function paint(c,img,key){
    const floor=Math.round(floors[key]*img.naturalHeight);
    const edge=450+pad,cw=width+2*pad;
    const lip=key==='water'?3:0;
    c.drawImage(img,0,0,img.naturalWidth,floor-lip,0,0,cw,edge);
    c.drawImage(img,0,floor+lip,img.naturalWidth,img.naturalHeight-floor-lip,0,edge,cw,H+2*pad-edge);
  }
  function join(left,right,a,b){
    const w=width+pad*2,h=H+pad*2,cv=surface(w,h);
    const c=cv.getContext('2d');
    paint(c,left,a);
    if(a===b)return cv;
    // Join the two paintings in *world* space only once. A broad atmospheric
    // transition high in the distance narrows to a soft bank on the ground.
    const mask=surface(w,h),ink=mask.getContext('2d');
    for(let y=0;y<h;y+=2){
      const sky=1-ease((y-170)/320);
      const center=w*.5+(y-h*.62)*.18+16*Math.sin(y*.026)+5*Math.cos(y*.065)+2*Math.sin(y*.17);
      const radius=75+sky*167;
      const g=ink.createLinearGradient(center-radius,0,center+radius,0);
      g.addColorStop(0,'#0000');g.addColorStop(.22,'#0001');
      g.addColorStop(.78,'#000e');g.addColorStop(1,'#000');
      ink.fillStyle=g;ink.fillRect(0,y,w,2);
    }
    const tile=surface(w,h),layer=tile.getContext('2d');
    paint(layer,right,b);
    layer.globalCompositeOperation='destination-in';
    layer.drawImage(mask,0,0);
    c.drawImage(tile,0,0);return cv;
  }
  function prepare(pool,layers,v){
    if(!builtIn(v.scene,v.backgrounds))return null;
    const split=v.scene.layout.mode==='split'||v.layout.split&&v.s?.style==='magic';
    // Preserve the special reverse view of the gate in the two-camera fort.
    if(split&&(terrains(v.scene).every(k=>k==='fort')||v.s?.approach==='charge'))return null;
    const [a,b]=terrains(v.scene),left=pool.get(art(a)),right=pool.get(art(b));
    if(!left||!right)return null;
    if(layers.left!==left||layers.right!==right){
      layers.scenery=join(left,right,a,b);
      layers.left=left;layers.right=right;
    }
    const settings=track(v);
    if(split&&v.layout.split)settings.kind='split';
    return {...settings,plate:layers.scenery,key:a+'-'+b,grounds:[a,b]};
  }
  function waterAt(view,x){
    if(!view)return 0;
    const [a,b]=view.grounds;
    const lens=view.kind==='split'?(x<W/2?0:span):view.x;
    return lerp(+(a==='water'),+(b==='water'),ease((x+lens-width/2+57)/128));
  }
  function draw(c,view,grade){
    const x=-pad-view.x;
    c.save();
    if(grade&&'filter' in c)c.filter=grade;
    c.drawImage(view.plate,x,-pad);
    if(view.blur>.01){
      for(let n=1;n<=4;n++){
        c.globalAlpha=1/(n+1);
        c.drawImage(view.plate,x+[0,-5,5,-10,10][n]*view.blur,-pad);
      }
    }
    c.restore();
    c.save();
    const fade=c.createLinearGradient(0,0,0,H);
    fade.addColorStop(0,'#0d112383');fade.addColorStop(.21,'#0f172c0a');
    fade.addColorStop(.66,'#18132c22');fade.addColorStop(.8,'#0e122555');
    fade.addColorStop(1,'#090f22cc');
    c.fillStyle=fade;c.fillRect(-pad,-pad,W+pad*2,H+pad*2);c.restore();
  }
  const api={floors,art,terrains,accepts,fromQuery,follow,track,prepare,waterAt,draw,span};
  if(typeof module==='object')module.exports=api;
  root.ValdiaPanorama=api;
})(globalThis);
