/* 興亡のヴァルディア・試写の背景と移動撮影。地形効果と戦闘時刻は変更しない。 */
(function(root){
  'use strict';
  const W=1280,H=720,span=1024,width=W+span,pad=20;
  // Rear edge of the fighting surface in each full painting. The common
  // ground plane starts behind the boots. Never crop the sky to match a floor.
  const floors={fort:.788,plain:.669,forest:.629,road:.661,city:.656,water:.644,camp:.661};
  const eveningFloors={fort:.804,camp:.661};
  const snowFloors={fort:.714,plain:.660,forest:.660,road:.662,city:.679,water:.655,camp:.676};
  const weather=['clear','cloudy','rain','heavyRain','fog','denseFog','snow','blizzard','sandstorm'];
  const winter=scene=>['snow','blizzard'].includes(scene.environment?.weather);
  const art=(key,snow=false,time='day')=>'trial-art/scenery/'+(snow?'snow-':
    time!=='evening'&&Object.hasOwn(eveningFloors,key)?'day-':'')+key+'.webp?v=1';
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
  // Local and imported images keep their own framing and scale.
  function accepts(scene,backgrounds={}){
    return !backgrounds.common&&!backgrounds.ally&&!backgrounds.enemy&&terrains(scene).every(k=>Object.hasOwn(floors,k));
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
    if(weather.includes(get('weather')))scene.environment.weather=get('weather');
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
    const auto=scene.layout.mode!=='shared'&&!reduced&&!v.single&&!v.preview;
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
  // Two windows on the same painting. The part of the pan hidden behind
  // the diagonal is also the distance the arrow travels out of sight.
  // Divide camera displacement and actor displacement, never the clock.
  const drift=.075;
  function panels(v,view){
    const {s,scene,compiled,mt}=v;
    if(!s||v.single||v.preview||scene.layout.mode==='shared')return view;
    const magic=v.layout.split&&s.style==='magic';
    if(scene.layout.mode!=='split'&&!magic)return view;
    const prior=compiled.segments[s.index-1];
    const split=(lens,shift,opacity=1,reveal=1)=>({
      ...view,lens,shift,opacity,reveal,gap:Math.abs(lens.enemy-lens.ally)
    });
    if(magic||v.reduced){
      return v.layout.split&&s.style!=='melee'?split({ally:0,enemy:span},view.shift):view;
    }
    if(view.kind==='charge'&&mt<(s.technique==='couch'?s.impact:s.launch)){
      const direction=s.actor==='ally'?1:-1,to=bank(s.target);
      const p=clamp((mt-s.start)/Math.max(.01,s.launch-s.start));
      const fromArrow=prior?.style==='ranged'&&prior.target===s.actor;
      // Both banks are visible from the first stride. The rider advances
      // inside the near window while the defender stays on the far bank.
      const remaining=Math.abs(to-view.x);
      const x=lerp(to,view.x,ease(remaining/185));
      const shift={...view.shift};
      shift[s.target]=direction*span*drift*ease(Math.abs(to-x)/215);
      const lens={[s.actor]:x,[s.target]:to-shift[s.target]};
      // Give the raised lance room without moving the defender's feet
      // relative to their ground. Preserve the selected divider angle.
      const entry=fromArrow?ease(p/.3):1;
      const end=1-ease((p-.7)/.29);
      if(!prior||fromArrow)shift[s.actor]-=direction*88*end*entry;
      const tip=clamp(.48+direction*Math.tan(scene.layout.angle*Math.PI/180)*.81);
      const center=50+direction*tip*14*entry;
      const opacity=ease(Math.abs(to-x)/124);
      // The two exposures must be identical by the time the line is gone.
      return {...split(lens,shift,opacity),center,blur:view.blur*opacity};
    }
    const {ally,enemy}=view.shift;
    if(Math.abs(enemy-ally)<1e-7)return view;
    const shift={ally:ally*drift,enemy:enemy*drift};
    const lens={ally:view.x+ally-shift.ally,enemy:view.x+enemy-shift.enemy};
    return split(lens,shift,ease(Math.abs(lens.enemy-lens.ally)/145));
  }
  function surface(w,h){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    return canvas;
  }
  function paint(c,img,key,snow,time){
    const sunset=time==='evening'&&!snow&&Object.hasOwn(eveningFloors,key);
    const floor=Math.round((snow?snowFloors[key]:sunset?eveningFloors[key]:floors[key])*img.naturalHeight);
    const edge=450+pad,cw=width+2*pad;
    const lip=key==='water'?3:0;
    c.drawImage(img,0,0,img.naturalWidth,floor-lip,0,0,cw,edge);
    c.drawImage(img,0,floor+lip,img.naturalWidth,img.naturalHeight-floor-lip,0,edge,cw,H+2*pad-edge);
    // Colour the full painting at load time. Light stays in world space
    // when the windows slide, so the sky does not change at the divider.
    if(time==='day')return;
    const h=H+2*pad;
    const wash=(mode,colors)=>{
      const g=c.createLinearGradient(0,0,0,h);
      colors.forEach(([at,col])=>g.addColorStop(at,col));
      c.globalCompositeOperation=mode;c.fillStyle=g;c.fillRect(0,0,cw,h);
    };
    c.save();
    if(time==='morning'){
      wash('multiply',[[0,'#a5bae9'],[.42,'#ffeddf'],[1,'#a3b8de']]);
      wash('screen',[[0,'#33263a'],[.39,'#f49d5677'],[.65,'#aa999936'],[1,'#31466611']]);
    }else if(time==='evening'&&!sunset){
      wash('multiply',[[0,'#8a609a'],[.38,'#ff8b51'],[.61,'#da7952'],[1,'#774664']]);
      wash('screen',[[0,'#44233b'],[.34,'#f07138ad'],[.55,'#ba503868'],[1,'#3d1d4355']]);
    }else if(time==='night'){
      wash('multiply',[[0,'#637fb5'],[.48,'#9aaed8'],[1,'#8096bd']]);
    }
    c.restore();
  }
  function edgeAt(y){
    const h=H+pad*2;
    const center=width*.5+pad+(y-h*.62)*.18+16*Math.sin(y*.026)+5*Math.cos(y*.065)+2*Math.sin(y*.17);
    return {center,radius:75+(1-ease((y-170)/320))*167};
  }
  function join(left,right,a,b,snow,time){
    const w=width+pad*2,h=H+pad*2,cv=surface(w,h);
    const c=cv.getContext('2d');
    paint(c,left,a,snow,time);
    if(a===b)return cv;
    // Join the two paintings in *world* space only once. A broad atmospheric
    // transition high in the distance narrows to a soft bank on the ground.
    const mask=surface(w,h),ink=mask.getContext('2d');
    for(let y=0;y<h;y+=2){
      const {center,radius}=edgeAt(y);
      const g=ink.createLinearGradient(center-radius,0,center+radius,0);
      g.addColorStop(0,'#0000');g.addColorStop(.22,'#0001');
      g.addColorStop(.78,'#000e');g.addColorStop(1,'#000');
      ink.fillStyle=g;ink.fillRect(0,y,w,2);
    }
    const tile=surface(w,h),layer=tile.getContext('2d');
    paint(layer,right,b,snow,time);
    layer.globalCompositeOperation='destination-in';
    layer.drawImage(mask,0,0);
    c.drawImage(tile,0,0);return cv;
  }
  function prepare(pool,layers,v){
    if(!accepts(v.scene,v.backgrounds))return null;
    const [a,b]=terrains(v.scene);
    const time=v.scene.night?'night':v.scene.timeOfDay??'day';
    let snow=winter(v.scene)&&[a,b].every(k=>Object.hasOwn(snowFloors,k));
    let left=pool.get(art(a,snow,time)),right=pool.get(art(b,snow,time));
    // A missing winter plate should not blank the stage or leave only
    // one bank in summer. Keep the same two terrain IDs in the fallback.
    if(snow&&(pool.failed(art(a,true))||pool.failed(art(b,true)))){
      snow=false;left=pool.get(art(a,false,time));right=pool.get(art(b,false,time));
    }
    if(!left||!right)return null;
    if(layers.left!==left||layers.right!==right||layers.time!==time){
      layers.scenery=join(left,right,a,b,snow,time);
      layers.left=left;layers.right=right;layers.time=time;
    }
    const settings=panels(v,track(v));
    return {...settings,plate:layers.scenery,key:a+'-'+b,grounds:[a,b],snow,time};
  }
  function waterAt(view,x,side,y=534){
    if(!view)return 0;
    const [a,b]=view.grounds;
    if(a===b||a!=='water'&&b!=='water')return +(a==='water');
    const lens=view.lens?.[side??(x<W/2?'ally':'enemy')]??view.x;
    const {center,radius}=edgeAt(y+pad);
    return lerp(+(a==='water'),+(b==='water'),ease(.5+(x+lens+pad-center)/(radius*1.4)));
  }
  // Offsets from Serena's cel origin. Only planted hooves break the surface.
  // Empty entries are suspension frames. A personal sheet uses its own rig.
  const hooves={
    ride:[[],[-131,-38],[],[124,184],[30],[]],
    lance:[[-95,-61,66,98],[-162,-33],[],[-152,165],[18,150],[-154,-50,48]],
    horseStep:[[-43,112],[-32,15],[-65,-22,153],[-66,90],[-160,40,191],[-107,-59,81,120]],
    serena:[[-98,80],[-98,80],[-98,80],[-103,-62,91,130],[-30,16],[-99,-27,121]]
  };
  function footing(v,side,z,k,cell){
    const p=v.pos[side],view=v.pan;
    const center=p.x+(view?.shift?.[side]??0);
    const surface=x=>waterAt(view,center+x,side,p.y);
    let feet;
    const marks=cell?.bundled&&hooves[cell.sheet]?.[cell.index];
    if(marks)feet=marks.map(x=>x*k*cell.ratio);
    else if(z&&(!cell||p.onHorse)){
      const points=p.onHorse&&z.horse?z.horse.legs.filter(l=>l.step.contact).map(l=>l.toe):
        Object.values(z.legs).map(l=>l.ankle).filter(pt=>z.P(pt)[1]*k*z.worldScale>-36);
      feet=points.map(pt=>z.P(pt)[0]*k*z.worldScale);
    }else feet=p.onHorse?[-91,91]:[-52,52];
    return {feet,surface};
  }
  // Each hoof leaves a short-lived plume at impact. Reconstruct it from
  // the motion clock, including during suspension and backwards scrubbing.
  function hoofbeats(v,side,z,k,cell){
    if(!cell?.bundled||cell.sheet!=='ride'||!v.pan||v.reduced||v.single||v.preview||
      !v.s||v.s.actor!==side||v.pan.kind!=='charge')return null;
    const dt=z.c.ms*2/1000/(v.s.weaponMotion?.moveRate||1),beats=[];
    const offset=q=>q.shift[side]+(q.lens?.[side]??q.x);
    const now=offset(v.pan);
    for(const index of [1,3]){
      for(const [j,x] of hooves.ride[index].entries()){
        const age=((z.f*.5-index-j*.17+6)%6)*dt;
        if(age>.26||age>v.mt-v.s.start)continue;
        const then={...v,t:v.t-age,mt:v.mt-age};
        const origin=x*k*cell.ratio+offset(panels(then,track(then)))-now;
        beats.push({x:origin,age:age/.26,id:index*2+j});
      }
    }
    return beats;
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
  const api={floors,snowFloors,winter,art,terrains,accepts,fromQuery,follow,track,panels,prepare,waterAt,footing,hoofbeats,draw,span};
  if(typeof module==='object')module.exports=api;
  root.ValdiaPanorama=api;
})(globalThis);
