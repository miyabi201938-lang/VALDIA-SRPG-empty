/* 演出ビュー。共通エンジンの同じフレームをカメラ・作画・字幕用に合成する。 */
(function(root){
  'use strict';
  const M=root.ValdiaModel,V=root.ValdiaRender,R=root.ValdiaRig,D=root.ValdiaDirectorData;
  const Anime=root.ValdiaAnime, O=root.ValdiaOpponents,Pan=root.ValdiaPanorama;
  const {sin,cos,PI:pi,floor,max,min,abs}=Math;
  const W=1280,H=720,Y=534,skyURL='../../assets/title-screen/Valdia_Title_Background_Master.png';
  const farWallURL='trial-art/far-wall.webp?v=1';
  const sides=['ally','enemy'],dir=side=>side==='ally'?1:-1;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x));
  const lerp=(a,b,u)=>a+(b-a)*u;
  function ease(x,a=0,b=1){const v=clamp((x-a)/(b-a));return v*v*(3-2*v)}
  function pulse(x,a,b,c,d){return ease(x,a,b)*(1-ease(x,c,d))}
  const rand=i=>{const x=sin(3.581*i+1.3)*98110.127;return x-floor(x)};
  function poly(c,points,fill,stroke,w=1,close=true) {
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    if(close)c.closePath();
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
  }
  function line(c,points,col,w=1){poly(c,points,null,col,w,false)}
  function stops(g,cols){cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
  function shade(c,x1,y1,x2,y2,...cols){return stops(c.createLinearGradient(x1,y1,x2,y2),cols)}
  function glow(c,x,y,r,...cols){return stops(c.createRadialGradient(x,y,0,x,y,r),cols)}
  function rect(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
  function oval(c,x,y,rx,ry,col) {
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*pi);c.fillStyle=col;c.fill();
  }
  function diamond(c,x,y,r,fill,stroke){
    poly(c,[[x,y-r],[x+r,y],[x,y+r],[x-r,y]],fill,stroke);
  }
  function screen(w,h) {const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv}
  function cover(c,img,x,y,w,h,ax=.5,ay=.5,zoom=1){
    if(!img||!img.width||!img.height)return;
    const k=max(w/img.width,h/img.height)*zoom;
    c.drawImage(img,x+(w-img.width*k)*ax,y+(h-img.height*k)*ay,img.width*k,img.height*k);
  }
  const serif='"Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif';
  const sans='"Hiragino Sans","Yu Gothic UI","Noto Sans CJK JP",sans-serif';
  function text(c,str,x,y,size,col='#fff',align='left',family=serif,weight=700,limit=1200){
    c.font=weight+' '+size+'px '+family;c.textAlign=align;c.textBaseline='middle';
    c.fillStyle=col;c.fillText(str,x,y,limit);
  }
  // One ground plane. The horizon, wall cap stones and all footfalls share a baseline.
  function terrace(terrain){
    const cv=screen(1792,340),c=cv.getContext('2d');
    const grass=['plain','forest','camp'].includes(terrain),town=['city','fort'].includes(terrain);
    const colors=grass?['#7e623a','#514633','#26282a']:['#9b7358','#5d5150','#262533'];
    rect(c,0,76,1792,265,shade(c,0,76,0,318,...colors));
    for(let i=0;i<120;i++){
      const x=1792*rand(i*11),w=24+56*rand(i*8),y=75+floor(rand(i*42)*5);
      poly(c,[[x,y],[x+7,y-6],[x+w,y-4],[x+w+13,y+4],[x-2,y+4]],colors[0]);
    }
    if(town){
      for(let i=-1;i<=30;i++){
        const x=3+65*i,y=48+floor(rand(i)*4);
        if(i%4===1||i%4===2){
          rect(c,x,y-16,65,24,shade(c,x,y,x+65,y,'#74544a','#574243'));
          rect(c,x,y-16,65,3,'#d29966');
          line(c,[[x+1,y-15],[x+1,y+1]],'#b57954',2);
        }
        rect(c,x,y,66,30,shade(c,0,y,0,y+32,'#715347','#3e3135','#554145'));
        poly(c,[[x-4,y+4],[x+3,y-3],[x+62,y-3],[x+69,y+4]],'#9e7254');
        line(c,[[x,y+4],[x,y+27],[x+62,y+27]],'#352835',1.2);
        rect(c,x,y+4,66,1.3,'#d59b66');
        for(let j=0;j<12;j++){
          const xx=x+rand(j+i*38)*63,yy=y+9+rand(j+82+i)*17;
          rect(c,xx,yy,2+rand(i+j)*8,1.1,'#22182242');
        }
      }
    }
    if(!grass){
      const edges=[78,89,104,128,165,222,302,410];
      for(let y=0;y<edges.length-1;y++){
        const a=edges[y],b=edges[y+1],dx=58*(1+y*.34);
        for(let i=-20;i<20;i++){
          const n=i*23+y*41,base=i+(y%2)*.5;
          const ax=900+base*dx,bx=900+base*(dx+19.72);
          const hi=rand(n+8);
          poly(c,[[ax,a],[ax+dx-1,a],[bx+dx+18,b-1],[bx,b-1]],hi>.5?'#efb87519':'#21192819','#37242d92',1);
          line(c,[[bx+2,b-2],[ax+2,a+2],[ax+dx-5,a+1]],'#e9b88a45',1.4);
          if(hi>.69){
            const m=lerp(ax,bx,.6)+dx*.5;
            line(c,[[m-18,a],[m-7,a+6],[m-12,a+9],[m+14,b-9],[m+21,b]],'#32212c99',1);
          }
        }
      }
    }
    // Sparse chips and sunlit edges, cached once per terrain.
    for(let i=0;i<4700;i++){
      const x=1792*rand(i+3),q=rand(3*i),y=77+250*q;
      const w=(.8+rand(i+8)*6)*(.7+q);
      rect(c,x,y,w,.4+rand(i+99)*1.8,i%3?'#26192e32':'#ffd78b37');
    }
    for(let i=0;i<1900;i++){
      const x=1792*rand(i+13),back=i%3!==0;
      const y=back?79+rand(i+9)*6:194+rand(i+82)*128;
      const h=(back?3:8)+rand(i+76)*(back?24:54);
      if(!grass&&abs(x-910)<365&&rand(i*21)>.15)continue;
      poly(c,[[x-2,y],[x-h*.41,y-h],[x+2,y]],back?(i%4?'#6e5434':'#b98a46'):'#27232b99');
    }
    rect(c,0,68,1792,280,shade(c,0,68,0,275,'#341a182b','#30223900','#151627a8'));
    return cv;
  }
  // A decoded asset may serve every view. Never substitute a different character while loading.
  function pool(redraw){
    const all=new Map();
    function get(url) {
      if(!url)return null;
      const privateImage=Anime.get().images.get(url);
      if(privateImage)return privateImage;
      let row=all.get(url);
      if(row){all.delete(url);all.set(url,row);return row.ready?row.img:null}
      const img=new Image();row={img,ready:false};all.set(url,row);
      if(all.size>74)all.delete(all.keys().next().value);
      img.onload=()=>{row.ready=!!img.naturalWidth;redraw()};
      img.onerror=()=>{row.failed=true;redraw()};
      img.decoding='async';img.src=url;
      return null;
    }
    function trim(){for(const [url] of all)if(url.startsWith('blob:'))all.delete(url)}
    return {get,trim,failed:url=>!!all.get(url)?.failed,pending:()=>Array.from(all.values()).filter(x=>!x.ready&&!x.failed).length};
  }
  // A horizontal shutter only. Composite exposures with additive weights
  // once per texture. No frame history, canvas reads or CSS filters on the HUD.
  function smear(layers,name,source,span,ground=false){
    if(layers[name]?.source===source)return layers[name].image;
    const w=ground?source.width:Math.min(1540,source.width),h=ground?source.height:
      Math.min(1230,Math.max(1,Math.round(source.height*w/source.width)));
    const image=screen(w,h),c=image.getContext('2d');
    const n=19;
    c.globalCompositeOperation='lighter';
    c.globalAlpha=1/n;
    // Near flagstones have a much larger apparent velocity than the wall.
    for(const [y,height,width] of ground?[[0,91,span*.4],[91,74,span*.68],[165,h-165,span]]:[[0,h,span*w/W]]){
      for(let i=0;i<n;i++){
        const off=(i/(n-1)-.5)*width;
        if(!ground)c.drawImage(source,off,0,w,h);
        else{
          c.drawImage(source,0,y,w,height,off,y,w,height);
          if(off>0)c.drawImage(source,w-off,y,off,height,0,y,off,height);
          if(off<0)c.drawImage(source,0,y,-off,height,w+off,y,-off,height);
        }
      }
    }
    layers[name]={source,image};
    return image;
  }
  function exposure(c,layers,name,source,blur,draw,span,ground=false){
    if(!blur){draw(source);return}
    const a=c.globalAlpha;
    draw(source);
    c.globalAlpha=a*Math.min(.99,blur*.96);
    draw(smear(layers,name,source,span,ground));
    c.globalAlpha=a;
  }
  function boundary(c,layout,side,inset=0){
    const l=layout.top*W*.01-dir(side)*inset,b=layout.bottom*W*.01-dir(side)*inset,edge=side==='ally'?-26:W+26;
    const over=26*(b-l)/H;
    c.beginPath();c.moveTo(edge,-26);c.lineTo(l-over,-26);c.lineTo(b+over,H+26);c.lineTo(edge,H+26);c.clip();
  }
  function divider(c,layout,scene){
    // Use the exact two endpoints of the background masks. CSS serializes
    // a zero without a percent unit, so never parse it back.
    const t=layout.top*W*.01,b=layout.bottom*W*.01,h=scene.layout.width*W*.005;
    const points=[[t-h,0],[t+h,0],[b+h,H],[b-h,H]];
    c.save();c.globalAlpha=layout.splitOpacity??1;poly(c,points,scene.layout.color,'#f1c57a',1.4);c.restore();
  }
  function background(c,pool,v,layers,drawRule=true){
    if(v.pan){
      if(v.pan.lens){
        const riding=v.pan.kind==='charge',first=riding?v.s.actor:'ally';
        const second=first==='ally'?'enemy':'ally';
        // Draw one unbroken base, then cut in the other view. Adjacent
        // antialiased masks would expose a second hairline at the join.
        Pan.draw(c,{...v.pan,x:v.pan.lens[first]},v.grade);
        if(v.layout.split){
          c.save();boundary(c,v.layout,second);
          Pan.draw(c,{...v.pan,x:v.pan.lens[second],blur:0},v.grade);c.restore();
          if(drawRule)divider(c,v.layout,v.scene);
        }
      }else Pan.draw(c,v.pan,v.grade);
      v.shutter=v.pan.blur;
      if(v.scene.night)rect(c,-30,-12,W+60,H+24,'#091939af');
      if(v.rear?.width)c.drawImage(v.rear,0,0,W,H);
      return;
    }
    const {scene,backgrounds,layout}=v;
    const terrain=scene.terrain;
    const manual=pool.get(backgrounds.common);
    const picture=manual||pool.get(skyURL);
    const across=layout.split&&v.s?.style==='ranged'&&!backgrounds.enemy&&!backgrounds.common;
    const remote=scene.layout.sides.enemy.terrain;
    const farWall=across&&['fort','city'].includes(remote==='inherit'?terrain:remote)&&pool.get(farWallURL);
    const {track:flow,blur}=D.travel(v.compiled,v.s,v.mt,v.reduced);
    v.shutter=blur;
    const pan=distance=>clamp(distance*32,-83,93);
    const horizon=418;
    c.save();
    rect(c,-200,-130,1720,1000,shade(c,0,0,0,640,'#202039','#73505c','#efa66a','#2e2430'));
    function landscape(distance,amount,far=false){
      const track=pan(distance);
      if(picture||far&&farWall){
        c.save();if(v.grade&&'filter' in c)c.filter=v.grade;
        if(far&&farWall){
          // The opposite rampart faces the aqueduct, with the keep close
          // behind it. Leave room for the full +/-30 degree divider sweep.
          cover(c,farWall,382,-259,W-354,943,.5,.5,1);
        }else if(far&&!manual){
          cover(c,picture,-220,-172,W+274,H+127,.77,.56,1.24);
        }else exposure(c,layers,'sky',picture,amount,source=>{
          if(manual)cover(c,source,-18-track*.11,-12,W+36,H+24);
          else cover(c,source,-74-track,-95,W+170,H+56,.46,.55,1.04);
        },24);
        c.restore();
      }
      if(!manual){
        if(far)rect(c,0,74,W,405,shade(c,0,74,0,479,'#30335612','#7e83a032','#292038a8'));
        else rect(c,-60,260,W+120,240,shade(c,0,258,0,496,'#e5925100','#eeb37538','#432a3699'));
        if(layers.terrain!==terrain){layers.terrain=terrain;layers.plate=terrace(terrain)}
        const delta=(-track*.54-distance*pairSpeed(v))%1792;
        exposure(c,layers,'stone',layers.plate,amount,plate=>{
          c.save();
          if(far){
            // Keep the boots at the same baseline. The wall behind them
            // recedes in the opposite direction and at a different height.
            c.translate(W+40,horizon-111);c.scale(-1.18,1.39);
          }else c.translate(0,horizon-32);
          for(let i=-1;i<=1;i++)c.drawImage(plate,-256+delta+i*1792,0);
          c.restore();
        },82,true);
        const light=glow(c,185-track,294,570,'#ffcf806d','#fab46b10','#e58d4100');
        rect(c,-10,0,W+20,H,light);
      }
    }
    landscape(flow,blur);
    // Keep the defending half at the destination, even with the default
    // background. Both halves reach this same camera position on contact.
    if(layout.split&&layout.chargeTransition&&blur){
      c.save();boundary(c,layout,v.s.target);
      landscape(D.travel(v.compiled,v.s,v.s.technique==='couch'?v.s.impact:v.s.launch,v.reduced).track,0);
      c.restore();
    }
    const track=pan(flow);
    if(layout.split||layout.chargeTransition){
      for(const side of sides){
        if(layout.chargeTransition&&side!==layout.chargeActor&&!layout.split)continue;
        const src=pool.get(backgrounds[side]),cfg=scene.layout.sides[side];
        c.save();c.globalAlpha=layout.splitOpacity??1;
        boundary(c,layout,side);
        const moving=side===layout.chargeActor;
        if(src)exposure(c,layers,side,src,moving?blur:0,img=>{
          const pad=moving?Math.abs(track)+22:0;
          cover(c,img,-pad-(moving?track:0),0,W+2*pad,H,cfg.x/100,cfg.y/100,cfg.zoom);
        },36);
        if(!src&&side===(layout.chargeActor?v.s.target:'enemy')){
          // A second camera sees a different stretch of rampart. Never
          // pan a scene supplied by the editor or dim one half of a bow duel.
          if(v.s?.style==='ranged'){
            if(across)landscape(flow+1.73,0,true);
          }else rect(c,0,0,W,H,'#181b3861');
        }
        c.restore();
      }
      if(drawRule&&layout.split)divider(c,layout,scene);
    }
    if(scene.night)rect(c,-30,-12,W+60,H+24,'#091939af');
    if(v.rear?.width)c.drawImage(v.rear,0,0,W,H);
    if(blur>.01){
      c.save();
      if(layout.split)boundary(c,layout,layout.chargeActor);
      for(let i=0;i<38;i++){
        const y=142+rand(i+721)*435,depth=y<410?.31:1;
        const phase=rand(i+515)*1800-flow*depth*(790+rand(i+304)*620);
        const x=((phase%1800)+1800)%1800-240;
        const length=(58+rand(i+417)*235)*depth*blur;
        c.globalAlpha=(.065+rand(i+85)*.29)*depth*blur;
        const edge=i%3===1?'#431f22':'#ffe9ba';
        rect(c,x,y,length,1+depth*rand(i+13)*3,shade(c,x,y,x+length,y,edge+'00',edge,edge+'00'));
      }
      c.restore();
    }
    rect(c,-10,-10,W+20,H+20,glow(c,670,390,790,'#1c172100','#211c2907','#17152888'));
    c.restore();
  }
  function pairSpeed(v){
    const s=v.compiled.segments.findLast(x=>x.approach==='charge'&&x.index<=v.s?.index),side=s?.actor;
    if(!s||!v.pos[side].onHorse)return 565;
    const scale=v.pos[side].scale*M.lance.riderScale;
    return R.gaitTiming('gallop','R').speed*scale*sin(67*pi/180)/.552;
  }
  function compose(v) {
    const {frame,compiled,reduced,layout}=v,t=frame.time;
    const s=compiled.segments.find(x=>x.end>t)??compiled.segments.at(-1);
    const cavalry=side=>D.mounted(v.scene,side,s);
    const staging=layout.chargeTransition?1-layout.chargeMerge:0;
    const pos={};
    const phase=s?t-s.impact:0,live=s&&t>=s.start&&t<s.end;
    const crit=s?.outcome==='critical',mt=s?v.E.motionTime(s,t):t;
    const fx=!v.reduced&&v.dramatic&&live;
    const wide=sides.some(cavalry);
    // With a high guard, delay the push-in until the blade clears the HUD.
    const high=s?.technique==='breaker'||s?.technique==='cleave'||s?.technique==='couch';
    const motionZoom=high?ease(mt-s.impact,-.117/(s.weaponMotion?.attackRate??1),0):1;
    const zoom=fx?1+motionZoom*((wide?.014:(.035+(crit?.064:0)))*pulse(phase,-.65,-.1,.08,.37)*s.camera+
        .42*(frame.camera.zoom-1)):1;
    const shake=fx?frame.camera.shake*.64:0;
    const mountedDodge=live&&s.outcome==='miss'&&cavalry(s.target)&&s.style==='melee';
    const brace=mountedDodge?.5*ease(mt-s.impact,-.385,-.012)+.5*ease(mt-s.impact,.18,.697):0;
    const role=O.cast(v.scene);
    // Field of view is constant across both turns and the whole dismount.
    // Camera framing is separate from the actor's physical height.
    const limits={breaker:.73,couch:.694,cleave:.808};
    const foot=compiled.segments.reduce((k,cut)=>min(k,limits[cut.technique]??k),wide?.79:.887);
    const rider=foot*V.figureScale(false)/M.lance.riderScale;
    const factor=side=>(cavalry(side)?rider:foot)*v.actors[side].scale;
    // One approach distance per strike, taken from the actual contact cel.
    // Sampling the current (moving) hand here would make the feet slide.
    const reach=s?.style==='melee'&&v.reachFor?
      v.reachFor(s,role,foot,rider):undefined;
    const spacing=!wide&&s?.style==='melee'?v.spacingFor(role,foot,rider):undefined;
    const feet=D.floor(compiled,s,frame,mt,{reach,brace,staging,spacing});
    for(const side of sides){
      const a=v.actors[side],onHorse=cavalry(side);
      let x=feet[side];
      if(s?.fall&&t>=s.impact){
        const actor=side===s.actor,elapsed=mt-s.impact;
        if(!actor||!s.technique&&s.shooting!=='snipe')
          x-=dir(side)*(actor?ease(elapsed,.18,.8)*(onHorse?139:97):ease(elapsed,.02,.4)*61);
      }
      // Keep the tail and the lance butt in frame as the victor recovers.
      if(onHorse&&!staging)x=clamp(x,279,W-279);
      const y=Y+(side==='enemy'?-3:0);
      const scale=factor(side);
      pos[side]={x,y,onHorse,scale,brace:onHorse&&side===s?.target?brace:0};
      if(!v.single&&live&&s.runIn&&side===s.actor&&a.gesture&&!onHorse&&mt<s.launch){
        const start=s.start+s.weaponMotion.ready/1000;
        const distance=D.approachDistance(compiled,s,reach,spacing);
        if(mt>=start&&distance>0&&s.launch>start){
          const forward=sin((side==='ally'?67:58)*pi/180);
          pos[side].runIn={technique:s.technique,phase:clamp((mt-start)/(s.launch-start)),
            distance:distance/(scaleFor(a,pos[side],false)*forward)};
        }
      }
    }
    return {...v,s,t,mt,live,crit,zoom,shake,pos,phase,fx,role};
  }
  function vector(p,side,v,unit,point) {
    const a=v.scene.motion.sides[side],other=!Object.hasOwn(p.cast,a.character);
    // The anonymous guard needs his own costume even if Gareth later enters this slot.
    const role=side==='enemy'&&v.role;
    const id=other?role?'$'+role.id+'-'+role.portraitId:'$guard':a.character;
    if(other&&!p.cast[id])p.cast[id]=O.dress(M.guardModel(id,null,a.weapon),role);
    const who=p.cast[id];
    // shotActor already applied heightCm. Do not also apply the studio's
    // default stature, or the enemy's armour class, a second time.
    who.scale=1;
    who.weapon=a.character==='felix'&&a.weapon==='sword'?'dagger':
      ({sword:'sword',spear:'spear',bow:'bow',axe:'axe',unarmed:'none',cavalry:'spear'})[a.weapon]||'sword';
    const s=v.s,w=s?.weaponMotion;
    const performing=!v.single&&s?.actor===side&&v.live&&s.technique;
    const gesture=performing&&v.mt+1e-8>=s.launch&&v.mt<D.techniqueWindow(s).end?s.technique:null;
    const continuing=!performing&&!v.single&&s&&s.actor===side&&v.live&&v.mt>=D.windup(s)&&v.mt<D.returnAt(s)&&!point.onHorse&&s.style==='melee';
    const release=s?.release??s?.launch;
    const shot=!v.single&&v.live&&s?.actor===side&&who.weapon==='bow'&&s.style==='ranged'?
      D.shotWindow(s,v.scene.motionSpeed.attack):null;
    const drawing=shot&&v.mt>=shot.start&&v.mt<shot.end;
    // A strapped shield travels from the flank. Begin its lift during the
    // opponent's wind-up. The shield is planted before the contact freeze.
    const brace=!v.single&&v.live&&s?.target===side&&s.outcome==='guard'&&
      !point.onHorse&&M.shieldOf(who)==='iron'&&!['bow','spear'].includes(who.weapon);
    const liftAt=brace?max(s.start,s.impact-.248):0;
    const bracing=brace&&v.mt>=liftAt&&v.mt<s.impact+.42;
    const pose=bracing?'guard':gesture||continuing||drawing?(w?.attackPose??(s.attackKind==='followup'?'followup':'attack')):
      shot||performing&&v.mt>=s.launch?'ready':unit.pose,riding=point.onHorse;
    const move=pose==='move',attack=['attack','critical','followup'].includes(pose);
    const closing=!v.single&&side===s?.actor&&s.stow&&v.t>=s.stow.start&&!riding&&v.actors[side].gesture;
    const name=closing?'sheathe':point.runIn?'ready':gesture??(riding?(move?'gallop':attack?'charge':pose==='defeat'?'collapse':'stand'):
        drawing&&s.shooting==='snipe'?'snipe':
        ({idle:'ready',move:'run',ready:'ready',followup:'thrust',attack:'slash',critical:'slash',guard:'guard',
          hit:'hurt',evade:'dodge',defeat:'collapse',recover:'ready'}[pose]??'ready'));
    M.select(p,id,riding?'rider':'foot',name);
    const c=M.clip(p);
    let f=v.mt*1000/c.ms;
    if(v.single)f=unit.poseTime*1000/c.ms;
    else if(closing)f=(v.t-s.stow.start)/s.stow.step;
    else if(point.runIn)f=point.runIn.phase*c.frames;
    else if(gesture)f=D.techniqueFrame(s,v.mt);
    else if(name==='ready'&&v.actors[side].gesture&&s?.technique){
      const at=v.mt<s.launch?(s.runIn?s.start+w.ready/1000:s.launch):D.techniqueWindow(s).end;
      f=(v.mt-at)*1000/c.ms;
    }
    else if(move){
      const start=(s?.start||0)+(w?.ready||0)/1000;
      const span=s&&D.windup(s)-start;
      // The lift starts before the attack clip. Fit the last two footfalls
      // into the approach, without borrowing time from the blade swing.
      f=!riding&&s?.actor===side&&s.style==='melee'&&span>0&&v.mt<start+span?
        c.frames*clamp((v.mt-start)/span):(v.mt-start)*(w?.moveRate??1)*1000/c.ms;
    }
    else if(attack&&s){
      const hit=c.impact??(c.frames-1)*.5;
      if(!riding&&s.style==='melee')f=D.swing(s,v.mt,hit,c.frames-1);
      else{
        const marker=drawing?release:s.release??s.impact;
        const lift=drawing?shot.start:s.launch;
        const before=(v.mt-lift)/max(.001,marker-lift);
        const after=drawing?D.shotRecovery(shot,v.mt):
          (v.mt-marker)/max(.01,(w?w.attack/1000:s.settle-s.launch)-(marker-s.launch));
        f=v.mt+1e-9<marker?hit*clamp(before):lerp(hit,c.frames-1,clamp(after));
      }
    }else if(name==='collapse')f=unit.poseTime*1000/c.ms;
    else if(bracing){
      const q=v.mt<s.impact?.34*clamp((v.mt-liftAt)/max(.001,s.impact-liftAt)):
        .34+.66*clamp((v.mt-s.impact)/.42);
      f=(c.frames-1)*q;
    }else if(['hurt','guard','dodge'].includes(name)&&s){
      const span=max(.1,(w?w.reaction/1000:s.settle-s.impact));
      f=(c.frames-1)*clamp((v.mt-s.impact+(w?.anticipation??0)/1000)/span);
    }
    f=M.spec(p).loop?((f%c.frames)+c.frames)%c.frames:clamp(f,0,c.frames-1);
    const during=riding&&attack&&s?.actor===side;
    const mountedRun=during&&s.approach==='charge'?
      gesture==='couch'?(w.move*w.moveRate/552+2*f/c.frames):(v.mt-s.start)*(w?.moveRate??1)/.552:undefined;
    const atRest=name==='ready'?1:attack?1-pulse(f,0,2,c.frames-3,c.frames-1):
      name==='collapse'?1-ease(f,0,1.5):['guard','dodge','hurt'].includes(name)?1-pulse(f,0,2,c.frames-3,c.frames-1):0;
    const bladeOffset=!riding&&who.weapon==='sword'&&!v.actors[side].gesture?-15*atRest:0;
    const stationary=during&&s.approach!=='charge';
    const parry=attack&&s?.outcome==='guard';
    let ending;
    if(!v.single&&riding&&side==='ally'&&s?.serena){
      const elapsed=v.t-s.serena.start,kind=s.serena.kind;
      ending={kind,elapsed,joy:kind==='joy'?pulse(elapsed,0,.39,.87,1.43):0,
        grief:kind==='grief'?ease(elapsed,-.17,.72):0};
    }
    const z=R.solve(p,f,side==='ally'?67:302,{gaitPhase:mountedRun,parry,runIn:point.runIn,
      bladeOffset,brace:point.brace,stationary,ending,highAim:who.weapon==='bow'&&
        (s?.outcome==='miss'||s&&D.mounted(v.scene,s.target,s))});
    z.ending=ending;
    z.reduced=v.reduced;
    if(!v.single&&!v.reduced&&side==='ally'&&v.bodyVoice?.clip.person===id){
      const {clip,offset}=v.bodyVoice;
      z.vowel=root.ValdiaPerformance.cell(clip,offset);
      z.delivery=root.ValdiaPerformance.gesture(v.bodyVoice);
      R.speak(z,z.delivery);
    }
    const state=v.stats?.[side];
    z.tired=unit.hp<=.4*v.scene.units[side].maxHp||state?.sta<=.3*state?.maxSta;
    z.relief=!!(name==='ready'&&s?.fall&&side===s.actor&&v.t>=D.victoryAt(s));
    z.b.parry=parry;z.b.brace=point.brace;
    const actor=v.actors[side];
    if(side==='ally'&&Anime.active()&&v.scene.motion.enabled&&a.source!=='local'&&
        !actor.local&&!actor.url&&!Anime.get().heads.get(id)?.url)
      return root.ValdiaSquadCels.pose(z);
    return z;
  }
  function scaleFor(a,p,rider) {
    if(rider)return p.scale;
    const k=p.onHorse?p.scale*M.lance.riderScale/V.figureScale(false):p.scale;
    return k*V.figureScale(D.isRecoil(a.unit.motionFrame));
  }
  function bladeAxis(p,z,k){
    const K=z.worldScale*k;
    if(z.shield&&z.shield.brace>0){
      const [x,y,top,bottom]=z.shield.edge;
      p.shield={x:p.x+x*K,y:p.y+y*K,top:p.y+top*K,bottom:p.y+bottom*K};
    }
    if(!z.weapon.reach)return;
    if(z.weapon.bow){
      const {tip,nock,theta}=z.weapon.bow;
      p.arrow={x:p.x+tip[0]*K,y:p.y+tip[1]*K,theta,scale:K,
        length:Math.hypot(tip[0]-nock[0],tip[1]-nock[1])*K};
      return;
    }
    const end=z.weapon.axe?.contact??z.weapon.tip;
    if(z.weapon.axe)p.axe=true;
    p.tip={x:p.x+end[0]*K,y:p.y+end[1]*K,angle:Math.atan2(end[1]-z.weapon.grip[1],(end[0]-z.weapon.grip[0])*z.dir)};
    p.hand={x:p.x+z.weapon.grip[0]*K,y:p.y+z.weapon.grip[1]*K};
  }
  function axes(sample,images,projects){
    let ready=true;
    for(const side of sides){
      const a=sample.actors[side],p=sample.pos[side];
      if(a.weaponAxis||a.shieldEdge){
        const img=images.get(a.url),mf=a.unit.motionFrame;
        if(!img&&!mf?.width)ready=false;
        const w=img?img.naturalWidth/img.naturalHeight:mf?.width/mf?.height||1.5;
        Object.assign(p,D.placeAxis(a.weaponAxis,p,512*p.scale*w,512*p.scale,a));
      }else if(!a.url||images.failed(a.url)){
        const z=vector(projects[side],side,sample,a.unit,p);
        const cell=Anime.cell(z,a,sample.role,side,sample.scene);
        if(cell)Anime.axis(cell,p,p.scale*(cell.lance?M.lance.riderScale:1));
        else bladeAxis(p,z,scaleFor(a,p,z.horse));
      }
    }
    return ready;
  }
  // Evaluate from the scored instant even if the playhead skips the contact.
  // Never follow a retracting sword or a recoiling target with the same spark.
  function impactPositions(v,cache,images,projects){
    const s=v.s;
    if(cache.has(s))return cache.get(s);
    const sample=compose({...v,...v.impactSample(s)});
    sample.pos[s.target].footY=sample.frame.units[s.target].y*H;
    if(axes(sample,images,projects))cache.set(s,sample.pos);
    return sample.pos;
  }
  // The shooter may have returned to a different pose (or a different
  // imported sheet) by the time the projectile reaches its target.
  function releasePoint(v,cache,images,projects){
    const {s}=v,side=s.actor,d=dir(side);
    if(cache.has(s))return cache.get(s);
    const at=s.release??s.launch;
    const sample=v.impactSample?compose({...v,...v.impactSample(s,at)}):v;
    const actor=sample.actors[side],p=sample.pos[side];
    let start;
    if(actor.arrowRelease){
      const img=images.get(actor.url);
      if(img){
        const h=p.scale*512;
        start=D.placeArrow(p,h*img.naturalWidth/img.naturalHeight,h,actor);
      }
    }else if(!actor.url&&v.scene.motion.sides[side].weapon==='bow'){
      const origin={...p};
      const z=vector(projects[side],side,{...sample,mt:at},actor.unit,p);
      bladeAxis(origin,z,scaleFor(actor,p,z.horse));
      start=origin.arrow;
    }
    const release={...(start||{x:p.x+d*142,y:p.y-245,scale:p.scale}),
      footX:p.x,footY:sample.frame.units[side].y*H};
    if(start)cache.set(s,release);
    return release;
  }
  function painted(c,img,anchor,width,height,rig){
    c.save();
    c.scale(anchor.mirror?-1:1,1);
    const x=-width*(anchor.mirror?1-anchor.anchorX:anchor.anchorX),y=-height*anchor.anchorY;
    const sheath=front=>{
      c.save();c.translate(x+.512*width,y+.9*height);
      root.ValdiaGear.paint(c,anchor.sheath,height/512,front);c.restore();
    };
    if(anchor.sheath&&!anchor.sheath.window)sheath(false);
    if(rig){
      c.save();c.translate(x,y);c.scale(width/512,height/512);
      root.ValdiaPerformanceCels.paint(c,rig,()=>c.drawImage(img,0,0));
      c.restore();
    }else c.drawImage(img,x,y,width,height);
    if(anchor.sheath?.window)sheath(true);
    c.restore();
  }
  function readyVoice(v,side,a,img){
    if(side!=='ally'||v.single||v.reduced||v.bodyVoice?.clip.person!=='mira'||img.src!==a.url)return;
    return root.ValdiaPerformanceCels.mira(a,img,root.ValdiaPerformance.gesture(v.bodyVoice));
  }
  // The arc joins the *actual* cutting-edge samples. Draw it behind the
  // figure. No frame history: a paused cut looks the same after a seek.
  function gestureFx(c,z,k,v){
    const spec=M.specials[z.p.action],K=k*z.worldScale;
    const h=z.f-spec.impact;
    if(spec.plant!==undefined){
      const q=(z.f-spec.plant)*spec.ms/313;
      if(q>=0&&q<1){
        const boot=z.P(z.legs.L.ankle);
        c.save();c.translate(boot[0]*K,0);c.scale(z.dir,1);
        for(let i=0;i<15;i++){
          const d=rand(i+45)-.7,w=8+18*rand(27+i);
          c.globalAlpha=(1-q)**2*.38;
          oval(c,d*(54+q*181),-8*q-q*(1-q)*53*rand(i+9),w*(.63+q),w*.35,'#ffdb9b');
        }
        c.restore();
      }
    }
    const axe=z.p.action==='breaker',thrust=z.p.action==='lunge';
    if(!axe&&!thrust&&z.p.action!=='cleave')return false;
    const guard=v.s.outcome==='guard';
    const strength=thrust?pulse(h,-2.18,-.86,-.1,guard?.42:1.15):
      pulse(h,-2.45,-.75,.3,guard?1.24:2.64);
    if(!strength)return true;
    const width=thrust?1.85:axe?1.58:1.31,N=11,points=[];
    for(let i=0;i<=N;i++){
      const u=i/N;
      const sample=i===N?z:R.solve(z.p,z.f-width*(1-u),z.angle,{parry:guard});
      const {weapon}=z.drawing&&i!==N?root.ValdiaSquadCels.pose(sample):sample;
      const grip=weapon.grip,edge=weapon.axe?.contact??weapon.tip;
      points.push({grip,edge,u});
    }
    const at=(p,r)=>[lerp(p.grip[0],p.edge[0],r)*K,lerp(p.grip[1],p.edge[1],r)*K];
    // The dagger needs a narrow trace following the rising point.
    // A circular slash reads as a cut instead of an underhand thrust.
    if(thrust){
      const spine=points.map(p=>at(p,1)),start=spine[0],end=spine.at(-1);
      c.save();c.globalCompositeOperation='lighter';
      c.globalAlpha*=strength*(v.crit?.87:.65);
      const ice=shade(c,...start,...end,'#66a6ff00','#689dffa1','#cefaff');
      const strip=(side,width)=>points.map((p,i)=>{
        const prev=spine[max(0,i-1)],next=spine[min(N,i+1)];
        const x=next[0]-prev[0],y=next[1]-prev[1];
        const offset=side*width*sin(p.u*pi)/max(1,Math.hypot(x,y));
        return [spine[i][0]-offset*y,spine[i][1]+offset*x];
      });
      c.shadowBlur=9;c.shadowColor='#5b94ff';
      poly(c,strip(1,5).concat(strip(-1,7).reverse()),ice);
      line(c,spine,shade(c,...start,...end,'#fff0','#c7f2ff','#ffffff'),2.4);
      line(c,strip(-1,13),ice,1.3);
      c.restore();
      return true;
    }
    const edge=guard?'#8cdcff':axe?'#ffa349':'#ffbe72';
    const hot=guard?'#e1ffff':'#fff6c9';
    c.save();
    c.globalCompositeOperation='lighter';
    c.globalAlpha=strength*(v.crit?.83:.55);
    const trail=(radius,gap)=>points.map(p=>at(p,radius-gap*p.u));
    const skin=trail(1,0),tail=skin[0],tip=skin.at(-1);
    const light=shade(c,...tail,...tip,edge+'00',edge+'47',edge+'a6',hot+'fb');
    poly(c,skin.concat(trail(1,axe?.36:.62).reverse()),shade(c,...tail,...tip,edge+'00',edge+'2a',edge+'6a'));
    poly(c,skin.concat(trail(1,axe?.105:.19).reverse()),light);
    c.shadowBlur=13;c.shadowColor=edge;
    line(c,skin,shade(c,...tail,...tip,hot+'00',hot+'bf','#fffdf0'),3.1);
    c.shadowBlur=0;
    for(const [r,w] of [[1.038,1.6],[.92,1.1],[.85,.85]])
      line(c,trail(r,.036),light,w);
    c.restore();
    return true;
  }
  function faceParts(side,id,z,role){
    if(side!=='ally')return Anime.head(role);
    // Only a private PNG has a blob URL. Keep that registration authoritative.
    if(Anime.active()&&!Anime.get().heads.get(id)?.url){
      const art=root.ValdiaActing?.head(z);
      if(art)return art;
    }
    return Anime.head(null,id);
  }
  // Landing, suspension and wake are separate. A departing hoof leaves
  // its ring in the river even after the forelegs have reached dry land.
  function ford(c,v,side,p,ground,beats,moving,alpha){
    const d=dir(side),h=p.onHorse,now=v.reduced?0:v.mt;
    const {feet,surface}=ground;
    c.save();c.translate(p.x,p.y);
    function ring(x,r,opacity){
      c.globalAlpha=alpha*opacity;
      c.beginPath();c.ellipse(x,0,r,1+r*.085,0,.08,pi*.91);
      c.strokeStyle='#d5faff';c.lineWidth=1.2;c.stroke();
    }
    for(const [j,at] of feet.entries()){
      const wet=surface(at);
      if(!wet)continue;
      c.globalAlpha=alpha*wet*.54;
      oval(c,at,-1,47,4,shade(c,at-47,0,at+47,0,'#53778700','#57909e','#2d5663','#54808c00'));
      if(beats)continue;
      for(let n=0;n<3;n++){
        const f=(now*(moving?2.4:.86)+n/3+.48*j)%1,r=(h?17:14)+f*(moving?67:46);
        const x=at-(moving?f*68*d:0);
        ring(x,r,min(wet,surface(x))*(1-f)*.8);
      }
    }
    if(beats&&v.showFx){
      for(const {x,age,id} of beats){
        const wet=surface(x);
        if(wet)ring(x,11+age*66,wet*(1-age));
        for(let n=0;n<14;n++){
          const i=29*id+n,f=age*(1+rand(i)*.65);
          if(f>=1)continue;
          const dx=rand(i+8)*19-9-d*f*(13+rand(i+16)*74);
          const y=-4*f*(1-f)*(11+rand(i+33)*34)-rand(i+6)*3;
          if(wet){
            c.globalAlpha=alpha*wet*(1-f)*(.45+.55*ease(f,0,.13));
            oval(c,x+dx,y,1+rand(i)*2,1+rand(i+1)*2,n%4?'#e7ffff':'#96d7ea');
          }
          if(wet<1){
            c.globalAlpha=alpha*(1-wet)*(1-f)*.25;
            oval(c,x+dx,y*.64,4+f*14,3+f*7,v.pan.snow?'#e4efff':'#edc488');
          }
        }
      }
    }else if(moving&&!v.reduced&&v.showFx&&feet.length){
      for(let i=1;i<=44;i++){
        const at=feet[i%feet.length],wet=surface(at);
        if(!wet)continue;
        const f=(now*3.7+rand(13*i))%1,j=rand(71*i),x=at-d*f*(35+119*j);
        const y=2-4*f*(1-f)*(8+rand(i)*32)*(h?1.4:1);
        c.globalAlpha=alpha*min(wet,surface(x))*(1-f)**1.4;
        oval(c,x,y,(1+j*3)*(1+f),1.8+.8*j,i%4?'#e7ffff':'#96d7ea');
      }
    }
    c.restore();
  }
  function actor(c,pool,projects,v,side){
    const a=v.actors[side],p=v.pos[side],u=a.unit,mirror=a.mirror,sgn=dir(side);
    if(u.opacity<=0)return;
    let img=pool.get(a.url);
    const slot=v.previous[side];
    const identity=v.scene.motion.sides[side].character;
    if(img)v.previous[side]={identity,img,anchorX:a.anchorX,anchorY:a.anchorY,mirror,sheath:a.sheath};
    else if(a.url&&slot?.identity===identity){
      // Keep the last decoded image from *this* character until the next is ready.
      img=slot.img;
    }
    const fallen=u.hp===0&&v.s?.target===side;
    const elapsed=fallen?max(0,v.mt-v.s.impact):0;
    // A dedicated defeat sheet always wins. Without one, keep the painted
    // recoil on impact, then continue the same character with articulated legs.
    const useFall=fallen&&a.collapse&&(a.falling||!img);
    const parts=useFall&&D.isRecoil(u.motionFrame)&&pool.get(a.url);
    if(useFall)img=null;
    const z=!img&&(useFall||!a.url||pool.failed(a.url))?vector(projects[side],side,v,u,p):null;
    const cell=Anime.cell(z,a,v.role,side,v.scene);
    const k=z&&!cell?scaleFor(a,p,z.horse):p.scale*(cell?.lance?M.lance.riderScale:1);
    if(cell){
      Anime.axis(cell,p,k);
      p.cel=true;
    }else if(z&&(z.b.pose||z.shield?.brace>0||z.weapon.bow?.show||['attack','critical','followup','guard'].includes(u.pose)))bladeAxis(p,z,k);
    const launch=p.onHorse&&u.pose==='move';
    const alpha=u.opacity,ground=Pan.footing(v,side,z,k,cell);
    const beats=Pan.hoofbeats(v,side,z,k,cell);
    const spread=fallen?ease(elapsed,.42,1.13):0;
    c.save();
    c.translate(p.x,p.y);
    c.globalAlpha=alpha;
    const shadow=((p.onHorse?236:154)+spread*80)*k;
    c.save();c.translate(sgn*spread*81,0);c.scale(1,.16-spread*.045);
    oval(c,0,0,shadow,shadow,glow(c,0,0,shadow,'#170e19dc','#201420a0','#170d1700'));
    c.restore();
    c.save();c.transform(1,0,-1,-.087,0,1);
    oval(c,-5,0,shadow*.57,23,'#160c18af');c.restore();
    if(!beats&&u.pose==='move'&&v.showFx&&!v.reduced){
      for(let i=0;i<17;i++){
        const r=(v.mt*2+rand(i+7))%1,y=-12-28*r*rand(i);
        const x=-sgn*((launch?122:38)+r*112);
        c.globalAlpha=alpha*.38*(1-r)*(1-ground.surface(x));
        oval(c,x,y,14+22*r,5+11*r,v.pan?.snow?'#c7dcf8':'#edc488');
      }
    }
    c.globalAlpha=alpha;
    if(z?.b.pose&&!cell&&v.fx&&v.showFx&&!['none','shared'].includes(v.reaction?.effect)){
      p.ribbon=gestureFx(c,z,k,v);
    }
    if(img) {
      const height=k*512,width=height*img.naturalWidth/img.naturalHeight;
      const anchor=v.previous[side];
      if((a.weaponAxis||a.shieldEdge)&&['attack','followup','critical','guard'].includes(u.pose))
        Object.assign(p,D.placeAxis(a.weaponAxis,p,width,height,a));
      painted(c,img,anchor,width,height,readyVoice(v,side,a,img));
    }else if(cell){
      Anime.draw(c,cell,k);
    }else if(z) {
      c.scale(k,k);c.translate(-z.origin[0],-z.origin[1]);
      if(z.drawing){
        root.ValdiaSquadCels.draw(c,z);
        p.cel=true;p.drawing=z.drawing.id+'-'+z.drawing.n;
      }else V.scene(c,z,{art:false,noParts:!Anime.active()&&!parts,sprite:parts?V.recoilParts(parts):faceParts(side,identity,z,v.role)});
    }
    c.restore();
    if(beats||v.pan?.grounds.includes('water'))
      ford(c,v,side,p,ground,beats,u.pose==='move'||v.pan.blur>.1&&side===v.s?.actor,alpha);
    if(fallen&&v.s.fall&&!v.reduced&&v.showFx){
      for(const [start,offset,scale] of [[v.s.fall.knee,10,.58],[v.s.fall.body,152,1]]){
        const q=(v.t-start)/.44;
        if(q<0||q>=1)continue;
        c.save();
        for(let i=1;i<=13;i++) {
          const x=p.x+sgn*offset*k+(rand(i)-.46)*(45+210*q)*scale;
          const y=p.y-4-47*(1-(1-q)**2)*rand(9*i)*scale;
          c.globalAlpha=(1-q)**2*.31;
          oval(c,x,y,(8+25*q)*scale,(6+18*q)*scale,ground.surface(x-p.x)>.5?'#c5edff':v.pan?.snow?'#d9eaff':'#e8bd90');
        }
        c.restore();
      }
    }
  }
  function particles(c,v){
    // The weather renderer supplies rain and snow. Keep airborne sparks
    // there tied to actual fires instead of also adding fair-weather motes.
    if(v.reduced||v.pan?.snow||['rain','heavyRain'].includes(v.scene.environment.weather))return;
    c.save();
    const fire=v.scene.environment.ambientEmbers;
    const total=fire?12:29;
    for(let i=1;i<=total;i++){
      const r=(rand(i*26)+v.t*.086)%1;
      const x=(rand(i)*W+v.t*(17+rand(i+6)*18))%W;
      const y=620-r*480+17*sin(v.t+rand(i+8)*39);
      const size=.8+2.4*rand(i+4);
      c.globalAlpha=sin(r*pi)*.72;
      oval(c,x,y,size*2.2,size*2.2,glow(c,x,y,size*2.2,'#ffb34973','#f4902b00'));
      line(c,[[x,y],[x+size*1.8,y-size]],i%4?'#ffe0a0':'#ff8d45',size*.66);
    }
    c.restore();
  }
  function contactPoint(s,pos){
    const p=pos[s.target],a=pos[s.actor],d=dir(s.actor),guard=s.outcome==='guard';
    if(s.style==='ranged')return {...D.arrowTarget(s,p),a,d,guard};
    const hasTip=(a.onHorse||a.axe)&&a.tip;
    const bind=guard&&p.shield?{x:p.shield.x,y:clamp(a.tip?.y??p.shield.y,p.shield.top,p.shield.bottom)}:
      guard&&!a.axe&&D.crossing(a,p);
    const x=bind?bind.x:hasTip?a.tip.x:a.tip&&a.hand?
      clamp(p.x-d*(guard?83:18),min(a.hand.x,a.tip.x),max(a.hand.x,a.tip.x)):p.x-d*(guard?78:14);
    const slope=a.tip&&a.hand?(a.tip.y-a.hand.y)/((a.tip.x-a.hand.x)||1):0;
    const swordHeight=a.hand?a.hand.y+(x-a.hand.x)*slope:p.y-228;
    const y=bind?bind.y:hasTip?a.tip.y:clamp(swordHeight,p.y-288,p.y-172);
    return {x,y,a,d,guard};
  }
  function flying(v){
    const {s,phase}=v;
    return v.live&&!v.single&&!v.preview&&s.style==='ranged'&&v.t+1e-9>=(s.release??s.launch)&&
      (phase<0||s.outcome==='miss'&&phase<.58||s.outcome==='guard'&&phase<.22+(s.hitStopSeconds||0));
  }
  function drawArrow(c,v,{x,y,d,guard}){
    const {s,t,phase,fx}=v,dodge=s.outcome==='miss';
    const attackAt=phase<0?phase:phase-min(phase,s.hitStopSeconds||0);
    // Sample the nocked arrow once, at release. Its tip follows a parabola
    // with its feathered shaft tangent to the flight path.
    const shift=v.pan?.kind==='arrow'&&v.pan.shift;
    const start=shift?{...v.releasePoint,x:v.releasePoint.x+shift[s.actor]}:v.releasePoint;
    if(shift)x+=shift[s.target];
    const launch=s.release??s.launch;
    const elapsed=(t-launch)/max(.001,s.impact-launch);
    const flight=D.arrowFlight(start,{x,y},d,dodge?elapsed:clamp(elapsed),v.layout,W,H);
    const path=flight.path;
    c.save();
    if(flight.side)boundary(c,v.layout,flight.side,v.scene.layout.width*W*.005+1);
    if(guard&&phase>=0){
      const rebound=clamp(attackAt/.22);
      if(v.pos[s.target].shield){
        const shield=v.pos[s.target].shield;
        path.x=shield.x;path.y=shield.y;
      }else{
        path.x-=d*rebound*98;path.y+=rebound**2*143;
        path.theta-=rebound*1.2;
      }
      c.globalAlpha=1-ease(rebound,.56,1);
    }
    // Two fine wakes follow the actual flight arc. Start at the bow,
    // taper into the point and vanish on impact, even on a blocked shot.
    const wake=s.shooting==='snipe'&&fx&&v.showFx&&phase<0&&elapsed>0&&
      !s.weaponMotion?.customAttack&&!['none','shared'].includes(v.reaction?.effect);
    if(wake){
      const trail=Array.from({length:11},(_,i)=>{
        const u=i/10,p=flight.sample(elapsed-min(flight.trail,elapsed)*(1-u));
        return [p.x,p.y,u];
      });
      const [u,v0]=trail[0],tint=shade(c,u,v0,path.x,path.y,'#65b89100','#92edbe80','#fff7c9');
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=ease(elapsed,0,.19)*.88;
      for(const side of [1,-1]){
        const streak=trail.map(([px,py,f])=>[px,py+side*sin(f*pi)*(12-8*f)]);
        line(c,streak,tint,side>0?1.8:1.2);
      }
      c.restore();
    }
    c.translate(path.x,path.y);c.scale(d,1);c.rotate(path.theta);c.scale(start.scale,start.scale);
    if(phase<0&&v.showFx&&!v.reduced&&!['none','shared'].includes(v.reaction?.effect)){
      poly(c,[[-201,0],[-43,-4],[0,0],[-43,4]],shade(c,-201,0,0,0,'#ffe3b200','#fbd39952','#fffbebbd'));
    }
    root.ValdiaHuman.arrow(c,start.length?start.length/start.scale:M.bow.arrow);
    c.restore();
  }
  function actionFx(c,v,contact){
    const {s,t,phase,crit,fx,frame}=v;
    if(!s||!v.live)return;
    const {x,y,a,d,guard}=contactPoint(s,contact??v.pos);
    const blade=s.style==='melee',stab=s.technique==='lunge'||s.attackKind==='followup'&&!a.axe||a.onHorse,dodge=s.outcome==='miss';
    const attackAt=phase<0?phase:phase-min(phase,s.hitStopSeconds||0);
    const proj=frame.effect;
    if(v.releasePoint){
      drawArrow(c,v,{x,y,d,guard});
    }else if(proj?.kind==='projectile'&&s.style!=='ranged'){
      c.save();
      const progress=clamp((t-s.release)/(s.impact-s.release)),dx=lerp(a.x,x,progress);
      c.translate(dx,y-29*sin(progress*pi));c.scale(d,1);
      oval(c,0,0,90,90,glow(c,0,0,90,'#dceaff','#83bfff6b','#2647cc00'));
      poly(c,[[-82,0],[0,-5],[21,0],[0,5]],'#fff8d3');
      c.restore();
    }
    if(!v.showFx||v.reaction?.effect==='none'||v.reaction?.effect==='shared')return;
    if(fx&&blade&&!v.pos[s.actor].ribbon&&attackAt>-.056&&attackAt<.125&&(!guard||attackAt<0)){
      const q=ease(attackAt,-.056,.125);
      const weapon=v.pos[s.actor],tip=weapon.tip,hand=weapon.hand;
      c.save();
      c.globalAlpha=pulse(attackAt,-.056,-.006,.003,.125)*(guard||dodge?.25:.52);
      c.globalCompositeOperation='lighter';
      c.shadowBlur=crit?22:10;c.shadowColor=guard?'#84d9ff':crit?'#ff6628':'#83bfff';
      const edge=guard?'#a9e6ff':crit?'#ffcf82':'#a6dfff';
      if(stab&&tip&&hand) {
        c.translate(tip.x,tip.y);c.scale(d,1);c.rotate(tip.angle);
        for(let j=0;j<3;j++){
          const h=1+j*6;
          poly(c,[[-240,0],[-32,-h],[27+q*56,0],[-41,h]],shade(c,-230,0,62,0,'#efffff00',j?edge+'52':'#fffce4','#ffecba00'));
        }
      }else if(tip&&hand){
        const r=Math.hypot(tip.x-hand.x,tip.y-hand.y);
        c.translate(hand.x,hand.y);c.scale(d,1);c.rotate(tip.angle);
        const arc=weapon.onHorse?.3:guard?.68:.95;
        const dy=-r*sin(arc),dx=r*cos(arc);
        c.beginPath();c.moveTo(dx,dy);
        c.arc(0,0,r,-arc,0);
        c.lineTo(r*.15,0);c.quadraticCurveTo(r*1.04,-r*.15,dx,dy);
        c.fillStyle=shade(c,0,dy,0,0,'#729adc00',edge+'a0','#ffeec9');c.fill();
        c.strokeStyle=shade(c,0,dy,0,0,'#fffadd00','#fffaff');c.lineWidth=1.5;c.stroke();
      }
      c.restore();
    }
    if(phase<0||phase>.63)return;
    const q=clamp((attackAt+phase*.28)/.54);
    c.save();c.translate(x,y);c.scale(d,1);
    if(dodge){
      c.globalAlpha=.62*(1-q);
      for(let i=0;i<4;i++)line(c,[[-72,-174+i*29],[53,-128+i*36],[138,-103+i*34]],'#d9f5ff',1+i*.4);
      c.restore();return;
    }
    const pierce=s.technique==='lunge'||s.shooting==='snipe';
    const edge=guard||v.reaction?.effect==='ring'?'#8adeff':
      s.technique==='lunge'?'#9acaff':s.shooting==='snipe'?'#bcebab':crit?'#ff9636':'#ffd479';
    c.globalCompositeOperation='lighter';
    c.globalAlpha=(1-ease(q,.04,.88))*(v.reduced?.32:.77);
    const rr=guard?76:pierce?70:crit?111:88;
    oval(c,0,0,rr,rr,glow(c,0,0,rr,'#fff9e4',pierce?edge+'47':'#ffb44a3f','#ec621100'));
    if(guard||v.reaction?.effect==='ring'){c.beginPath();c.ellipse(0,0,38+q*20,93+q*40,-.12,0,pi*2);c.strokeStyle=edge;c.lineWidth=5*(1-q);c.stroke()}
    if(!v.reduced){
      const n=pierce&&crit?30:crit?48:24;
      for(let i=0;i<n;i++){
        const r=(rand(i+5)*2-.96)*pi;
        const len=(.36+rand(i)*1.24)*(crit?(pierce?110:158):98);
        const a=4+len*(1-(1-q)**2),b=a+(1-q)*len*rand(i+12)*.72;
        const offset=59*q*q;
        const x1=cos(r)*a,y1=sin(r)*a+offset,x2=cos(r)*b,y2=sin(r)*b+offset;
        line(c,[[x1,y1],[x2,y2]],i%5?edge:'#fff7dd',1.2+rand(i+26)*3);
      }
      c.rotate(guard?-.26:.29);
      for(let i=0;i<4;i++){
        const l=(i%2?63:146)*(1-q);
        poly(c,[[-2,-7],[l,0],[-2,7]],'#fff5d1');c.rotate(pi/2);
      }
    }
    c.restore();
  }
  function hud(c,v,side){
    const left=side==='ally',x=left?42:W-42,d=dir(side);
    const u=v.frame.units[side],a=v.scene.units[side];
    const {sta,maxSta}=v.stats[side];
    const hp=clamp(u.hp/a.maxHp),sp=a.maxSp?u.sp/a.maxSp:0;
    const gold='#f6d390',edge=left?'#80e6d5':'#ff9b8a';
    const tone=hp<=.20?'#ef5c56':hp<=.40?'#ffb94b':left?'#51d9c3':'#ff8474';
    const align=left?'left':'right',opp=left?'right':'left';
    c.save();c.translate(x,21);
    if(v.compact)c.scale(1.07,1.10);
    c.shadowColor='#130f1f';c.shadowBlur=6;
    const flag=!left&&v.role&&v.flag;
    if(flag)c.drawImage(flag,-46,-7,49,37);
    const label=v.compact?(v.role&&a.name===v.role.title?v.role.name:a.name.split('・')[0]):a.name;
    text(c,label,flag?-51:0,14,v.compact?32:27,'#fff9ee',align,serif,800,flag?230:284);
    text(c,u.hp+' / '+a.maxHp,d*447,16,v.compact?31:24,'#fff',opp,'Georgia,serif',700,122);
    text(c,'HP',d*293,18,v.compact?22:17,gold,align,'Georgia,serif');
    c.shadowBlur=0;
    c.save();c.scale(d,1);
    poly(c,[[-4,36],[453,36],[444,52],[0,52]],'#120f16',gold,1.1);
    const hit=v.compiled.segments.findLast(s=>s.impact<=v.t&&s.target===side);
    const ghost=hit?lerp(hit.before.hp[side]/a.maxHp,hp,ease(v.t-hit.impact,.13,.57)):hp;
    if(ghost>0)rect(c,1,39,444*ghost,10,'#fce3a9');
    if(hp>0)rect(c,1,39,444*hp,10,shade(c,0,38,0,50,edge,tone,tone,'#2b16255c'));
    for(let i=1;i<10;i++)rect(c,1+44.4*i,39,1,10,'#24182a57');
    diamond(c,-5,44.5,7,'#352733',gold);diamond(c,-5,44.5,3,gold);
    for(let i=0;i<10;i++){
      const f=clamp(sta/maxSta*10-i);
      rect(c,49+i*15.6,65,13.3,7,'#141725');
      if(f)rect(c,49+i*15.6,65,13.3*f,7,sta/maxSta<=.3?'#ff925f':'#f6cc7f');
    }
    rect(c,326,65,84,7,'#16182a');
    rect(c,326,65,84*sp,7,'#9ac4fe');
    c.restore();
    text(c,'STA',0,69,v.compact?23:16,'#f6d390',align,'Georgia,serif');
    text(c,sta+' / '+maxSta,d*211,69,v.compact?24:16,'#fcf3e1',align,'Georgia,serif',700,63);
    text(c,'SP',d*295,69,v.compact?23:16,'#b7dcff',align,'Georgia,serif');
    text(c,u.sp,d*446,69,v.compact?24:17,'#e4f0ff',opp,'Georgia,serif',700,35);
    c.restore();
  }
  function banner(c,v){
    rect(c,0,0,W,143,shade(c,0,0,0,143,'#080914f5','#101220b3','#17162700'));
    rect(c,0,0,W,2,shade(c,0,0,W,0,'#a37a49','#ecc788','#f7d999','#a87a3c'));
    const gold='#ebc783';
    for(const side of sides)hud(c,v,side);
    c.save();c.translate(W/2,55);if(v.compact)c.scale(1.19,1.19);
    const label=v.line?.phase==='victory'?'勝利':v.s?(v.t>=v.s.impact?
      (v.s.after.hp[v.s.target]===0?'決着':({miss:'回避',guard:'防御',hit:'命中',critical:'必殺'})[v.s.outcome]):D.phaseName(v.s)):'待機';
    for(const sign of [1,-1]){
      c.save();c.scale(sign,1);
      line(c,[[39,-17],[67,-17],[84,0],[121,0]],gold,1.3);
      line(c,[[42,17],[63,17],[75,5],[104,5]],'#c29760');
      diamond(c,84,0,4.2,'#edce90');diamond(c,124,0,2.6,'#edce90');c.restore();
    }
    poly(c,[[-70,0],[-42,-26],[0,-34],[42,-26],[70,0],[42,26],[0,34],[-42,26]],'#15121cdd',gold,1.6);
    diamond(c,0,-34,4,gold);diamond(c,0,34,4,gold);
    text(c,label,0,0,24,'#ffde99','center',serif,800);c.restore();
  }
  function damage(c,v) {
    for(const side of sides) {
      const item=v.damage[side];if(!item)continue;
      const s=v.compiled.segments.findLast(x=>x.impact<=v.t&&x.target===side);
      if(!s)continue;
      const t=v.t-s.impact,p=v.pos[side],k=v.reduced?1:1+.36*(1-ease(t,0,.17));
      const miss=item.kind==='miss',crit=item.kind==='critical',guard=item.kind==='guard';
      const label=miss?'MISS':String(item.damage),tone=miss||guard?'#99e6ff':crit?'#ffb663':'#fff2bc';
      c.save();c.globalAlpha=item.opacity;
      c.translate(clamp(p.x+(v.pan?.shift[side]??0)-dir(side)*(miss?211:crit?197:167),118,1162),max(172,p.y-263-(v.reduced?0:65*ease(t,0,.28))));
      c.rotate(-.09);c.scale(k,k);
      c.font='italic 900 '+(crit?90:miss?50:69)+'px Georgia,serif';c.textAlign='center';c.textBaseline='middle';
      c.shadowColor='#1d1019';c.shadowBlur=7;c.shadowOffsetY=4;c.strokeStyle='#2a1720';c.lineWidth=7;c.lineJoin='round';c.strokeText(label,0,0);
      c.shadowBlur=0;c.shadowOffsetY=0;c.fillStyle=shade(c,0,-30,0,32,'#ffffff',tone,crit?'#ff6338':tone);c.fillText(label,0,0);
      if(crit||guard){
        rect(c,-57,-64,114,22,'#161425d3');
        text(c,crit?'C R I T I C A L':'G U A R D',0,-52,15,tone,'center','Georgia,serif',800);
      }
      c.restore();
    }
  }
  function mouth(c,v,x,y,size){
    const cue=v.speaking,act=root.ValdiaPerformance;
    const faces=root.ValdiaDialogueFace;
    const person=v.scene.motion.sides[v.line.side].character;
    if(faces?.draw(c,faces.frame(person,v.line,v.t,cue,v.reduced),x,y,size))return;
    if(!cue||!act||v.reduced||!cue.clip.person||person!==cue.clip.person)return;
    const id=cue.clip.person;
    if(v.line.portrait!==root.ValdiaTrialArt.face(id))return;
    act.paint(c,id,act.cell(cue.clip,cue.offset),x,y,size);
  }
  function dialogue(c,pool,v) {
    const lineData=v.line;
    if(!lineData)return;
    const {side,name,portrait,text:script}=lineData;
    const img=pool.get(portrait);
    const hasPortrait=!!img,sgn=dir(side);
    const since=lineData.since??(lineData.phase==='attack'?v.s?.start:v.s?.impact)??0;
    const enter=v.reduced?1:ease(v.t-since,0,.12);
    c.save();c.translate(sgn*(enter-1)*18,0);
    const x=hasPortrait?254:94;
    const rtl=side==='enemy';
    c.save();
    if(rtl){c.translate(W,0);c.scale(-1,1)}
    rect(c,0,497,W,223,shade(c,0,497,0,715,'#0a0c1800','#090c18bc','#090c18f2'));
    poly(c,[[0,563],[1048,563],[1171,708],[0,708]],shade(c,0,0,1150,0,'#141727dd','#101321ef','#11131f00'));
    line(c,[[x-27,582],[x+40,582],[x+86,571],[1030,571],[1075,579]],'#bc8c51',1.1);
    line(c,[[x-50,688],[905,688],[945,682]],'#ecc17396');
    diamond(c,x-15,583,5.4,'#f9dd9f');
    if(img){
      const span=253;
      c.save();c.translate(10,472);
      poly(c,[[-10,0],[261,0],[196,253],[-10,253]],shade(c,0,0,254,0,'#5c334800','#a4633566','#deac535e'));
      line(c,[[258,0],[193,253]],'#e7be78',2.4);
      c.beginPath();c.moveTo(-10,-12);c.lineTo(261,-12);c.lineTo(196,253);c.lineTo(-10,253);c.closePath();c.clip();
      const r=span/max(img.width,img.height),w=img.width*r,h=img.height*r;
      c.drawImage(img,(span-w)*.5,(span-h)*.5,w,h);
      mouth(c,v,0,0,span);
      if(v.overlay)c.drawImage(v.overlay,0,0,span,span);
      c.restore();
    }
    c.restore();
    const base=rtl?W-x:x,align=rtl?'right':'left';
    text(c,name,base,607,v.compact?30:24,'#f6d08b',align,serif,800,500);
    const chars=Array.from(script),rows=[];
    const size=v.compact&&chars.length<=20?44:chars.length>62?23:chars.length>34?27:35;
    c.font='700 '+size+'px '+serif;
    for(let start=0;start<chars.length;){
      let end=start+1;
      while(end<chars.length&&chars[end]!=='\n'&&c.measureText(chars.slice(start,end+1).join('')).width<945)end++;
      rows.push(chars.slice(start,end).join(''));start=end+(chars[end]==='\n'?1:0);
    }
    const perPage=2;
    const page=rows.length>perPage?floor(max(0,v.t-since)/1.45)%Math.ceil(rows.length/perPage):0;
    const visible=rows.slice(page*perPage,page*perPage+perPage);
    c.shadowColor='#02030a';c.shadowBlur=5;
    visible.forEach((s,i)=>text(c,s,base,visible.length===1?651:640+i*33,size,'#fffcf5',align,serif,700,948));
    c.shadowBlur=0;
    if(rows.length>2)text(c,(page+1)+' / '+Math.ceil(rows.length/2),rtl?105:1175,698,16,'#f4cf87',align,sans);
    c.restore();
  }
  function closeup(c,pool,v){
    const lineData=v.line;
    const early=!v.single&&v.s?.runIn&&v.s.index===0&&!v.reduced&&v.dramatic;
    if(!v.subtitles||(!v.fx&&!early)||!v.crit||!lineData?.portrait||v.s.actor!==lineData.side)return;
    // Leave the preparation, release and follow-through visible.
    // Bring the cut-in forward into the call. The actual stride and the
    // planted feet remain readable even for a short three-quarter attack.
    const end=early?v.s.start+v.s.weaponMotion.ready/1000:0;
    const phase=early?-.12+.7*(v.t-end)/max(.18,min(.64,end-.038)):
      v.s.shooting==='snipe'?v.t-v.s.release+.42:
      v.s.technique?v.phase+min(.65,.58*(v.s.impact-v.s.launch)):
      v.s.style==='ranged'?v.t-v.s.release+.1:v.phase;
    if(phase>-.12||phase<-.82)return;
    const face=pool.get(lineData.portrait);if(!face)return;
    const strength=pulse(phase,-.82,-.69,-.29,-.12);
    const slide=clamp((phase+.82)/.7);
    c.save();
    c.globalAlpha=.52*strength;rect(c,0,0,W,H,'#080615');c.globalAlpha=strength;
    c.translate((1-strength)*-170,0);
    const mask=[[0,150],[1280,91],[1280,294],[0,355]];
    poly(c,mask,shade(c,0,0,W,0,'#3f1020','#ac4326','#180d21'),'#ffdb8d',5);
    c.save();c.clip();
    for(let i=0;i<69;i++){
      const x=(rand(i+3)*1900+slide*390)%1900-555,y=105+rand(i+13)*251;
      line(c,[[x,y],[x+93+rand(i)*686,y-22]],'#ffcf854d',rand(i+35)*4);
    }
    const h=1004;
    const x=lerp(-44,26,slide);
    if(lineData.side==='enemy'){
      c.translate(W,0);c.scale(-1,1);
    }
    // Crops in the trial portrait set use different eye lines.
    const eye=String(lineData.portrait).match(/trial-art\/faces\/(gareth|gina|felix|lucas)\.webp/);
    const top=225-h*({gareth:.456,gina:.468,felix:.508,lucas:.528}[eye?.[1]]??.546);
    const id=v.scene.motion.sides.ally.character;
    const ownArt=lineData.side==='ally'&&Anime.active()&&
      (lineData.portrait===root.ValdiaTrialArt.face(id)||id==='mira'&&
       String(lineData.portrait).startsWith(new URL('../../characters/mira/battle/portraits/face/',document.baseURI).href));
    if(!ownArt||!root.ValdiaActing?.cut(c,id,slide,x)){
      c.drawImage(face,x,top,h,h);
      mouth(c,v,x,top,h);
      if(v.overlay)c.drawImage(v.overlay,x,top,h,h);
    }
    c.restore();
    c.shadowColor='#230c0e';c.shadowBlur=12;
    const tx=lineData.side==='enemy'?235:1045;
    text(c,'必 殺',tx,193,87,'#ffe2a5','center',serif,900);
    text(c,'C R I T I C A L',tx,256,21,'#ffde8e','center','Georgia,serif');
    c.restore();
  }
  function create(canvas,redraw) {
    const c=canvas.getContext('2d',{alpha:false}),images=pool(redraw),layers={};
    const projects={ally:M.project(),enemy:M.project()},previous={};
    let contacts=new WeakMap(),releases=new WeakMap(),spans=new WeakMap(),lanes=new WeakMap();
    function stage(raw){
      function reachFor(s,role,foot,rider){
        if(spans.has(s))return spans.get(s);
        const sample={...raw,...raw.impactSample(s),s,role,t:s.impact,mt:s.impact,live:true,pos:{}};
        for(const side of sides){
          const onHorse=D.mounted(sample.scene,side,s);
          const scale=(onHorse?rider:foot)*sample.actors[side].scale;
          const brace=onHorse&&side===s.target&&s.outcome==='miss'?.5:0;
          sample.pos[side]={x:0,y:side==='enemy'?-3:0,scale,onHorse,brace};
        }
        const ready=axes(sample,images,projects),a=sample.pos[s.actor],b=sample.pos[s.target];
        const measured=D.contactReach(a,b,s.actor,s.outcome);
        const d=clamp(measured??(a.onHorse?455:b.onHorse?333:320),134,704);
        if(ready)spans.set(s,d);
        return d;
      }
      function spacingFor(role,foot,rider){
        const c=raw.compiled;
        if(lanes.has(c))return lanes.get(c);
        let ready=true;
        const spacing=D.clearances(c,s=>{
          const reach=reachFor(s,role,foot,rider);
          if(!spans.has(s))ready=false;
          return reach;
        });
        if(ready)lanes.set(c,spacing);
        return spacing;
      }
      const moving=raw.layout.chargeTransition&&Pan.accepts(raw.scene,raw.backgrounds);
      // In a continuous view the defender does not fade in and the horse
      // does not jump to the centre of the old split camera.
      const layout=moving?{...raw.layout,chargeTransition:false}:raw.layout;
      const v=compose({...raw,layout,reachFor,spacingFor});
      v.pan=Pan.prepare(images,layers,v);
      if(!v.pan&&layout!==raw.layout)return compose({...raw,reachFor,spacingFor});
      if(v.pan){
        if(raw.layout.chargeTransition){
          const id=v.s.target,a=v.actors[id];
          v.actors={...v.actors,[id]:{...a,unit:{...a.unit,opacity:1}}};
        }
        const {lens,opacity,reveal,gap}=v.pan;
        const cuts=lens?raw.E.splitGeometry(v.scene.layout,v.pan.center):{};
        v.layout={...v.layout,...cuts,split:!!lens&&opacity>0&&reveal>0,splitOpacity:opacity,gap,
          chargeTransition:false,tracking:v.pan.kind==='arrow'};
      }
      return v;
    }
    // Keep recorded and paused frames at the master size. During playback there is
    // no benefit in rasterizing far more pixels than the actual viewport can show.
    let limit=1536,started=0,samples=0;
    function previewResolution(mode,rect) {
      const now=performance.now();
      if(mode!=='auto'){
        limit=1536;started=0;samples=0;
        return mode==='light'?768:1536;
      }
      const shown=Math.min(rect.width,rect.height*16/9)*(root.devicePixelRatio||1);
      const ideal=clamp(Math.round(shown/64)*64,768,1536);
      if(!started)started=now;
      else if(++samples>=9){
        const ms=(now-started)/samples;
        // Step down on sustained load, never on an isolated long frame.
        if(ms>37)limit=max(768,min(limit,ideal)-(ms>50?256:128));
        started=now;samples=0;
      }
      return min(ideal,limit);
    }
    function render(raw){
      const view=canvas.getBoundingClientRect(),width=previewResolution(raw.quality,view);
      if(canvas.width!==width){canvas.width=width;canvas.height=width*9/16}
      const v=stage({...raw,previous,compact:view.width<590});
      v.projects=projects;
      if(v.showHud&&v.role)v.flag=images.get(v.role.country.flag);
      c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      c.lineJoin='round';c.lineCap='round';c.imageSmoothingEnabled=true;
      c.save();
      const pivot=v.s?.style==='melee'?v.pos[v.s.target]:{x:640,y:365};
      c.translate(pivot.x+v.shake,pivot.y);c.scale(v.zoom,v.zoom);c.translate(-pivot.x,-pivot.y);
      background(c,images,v,layers);
      const first=v.s?.target??'enemy';
      for(const side of [first,first==='enemy'?'ally':'enemy']){
        c.save();
        if(v.pan?.lens&&v.pan.kind==='charge'&&side===first){
          if(v.pan.reveal===0){c.restore();continue}
          if(v.layout.split)boundary(c,v.layout,side);
        }
        c.translate(v.pan?.shift[side]??0,0);
        actor(c,images,projects,v,side);c.restore();
      }
      const {s}=v;
      if(flying(v)){
        v.releasePoint=releasePoint(v,releases,images,projects);
      }
      const contact=v.live&&(v.phase>=0||v.releasePoint)&&v.phase<=.63&&raw.impactSample?
        impactPositions(v,contacts,images,projects):null;
      particles(c,v);actionFx(c,v,contact);
      for(const img of v.media)if(img.image?.naturalWidth){
        const {image,x,y,width,height,opacity}=img;
        c.save();c.globalAlpha=opacity;c.drawImage(image,x*W-width*W/2,y*H-height*H/2,width*W,height*H);c.restore();
      }
      for(const cv of [v.light,v.front])if(cv?.width)c.drawImage(cv,0,0,W,H);
      c.restore();
      rect(c,0,632,W,88,shade(c,0,632,0,H,'#0a0b1100','#080c15a6'));
      if(v.showHud)banner(c,v);
      damage(c,v);closeup(c,images,v);
      if(v.subtitles)dialogue(c,images,v);
      rect(c,0,H-2,W,2,'#cda568');
      canvas.dataset.time=String(v.t);
      canvas.dataset.gallopBlur=(v.shutter||0).toFixed(3);
      canvas.dataset.segment=String(v.s?.index??-1);
      canvas.dataset.pending=String(images.pending());
      canvas.dataset.illustrated=sides.filter(side=>v.pos[side].cel).join(' ');
      canvas.dataset.drawing=v.pos.ally.drawing||'';
      canvas.dataset.camera=v.layout.split?'split':v.pan?.kind??'fixed';
      canvas.dataset.ground=v.pan?.key??'';
      canvas.dataset.snow=v.pan?.snow?'true':'false';
      canvas.dataset.timeOfDay=v.scene.night?'night':v.scene.timeOfDay??'day';
      canvas.dataset.pan=(v.pan?.x??0).toFixed(2);
      canvas.dataset.leftPan=(v.pan?.lens?.ally??v.pan?.x??0).toFixed(2);
      canvas.dataset.rightPan=(v.pan?.lens?.enemy??v.pan?.x??0).toFixed(2);
    }
    // The detailed editor keeps its DOM layout and source images.
    // Supply the very same figure for missing poses instead of a static dummy.
    function figures(raw){
      const src=id=>document.getElementById(id).dataset.requested||'';
      const v=stage({...raw,backgrounds:{common:src('bgImg'),ally:src('allyBgImg'),enemy:src('enemyBgImg')}});
      // Keep the DOM divider, terrain tools and user-supplied backgrounds.
      // Fill blank fort backdrops with the same two views used by the film.
      let plate=document.getElementById('rangePlate');
      const builtIn=!!v.pan||v.layout.split&&v.s?.style==='ranged'&&['city','fort'].includes(v.scene.terrain)&&
        ['bgImg','allyBgImg','enemyBgImg'].every(id=>!document.getElementById(id).dataset.requested)&&
        sides.every(side=>v.scene.layout.sides[side].terrain==='inherit');
      if(plate)plate.hidden=!builtIn;
      if(v.pan){
        const bar=document.getElementById('splitDivider');
        bar.hidden=!v.layout.split;
        bar.style.opacity=String(v.layout.splitOpacity??1);
        bar.style.clipPath=v.layout.divider;
      }
      if(builtIn){
        if(!plate){
          plate=screen(W,H);plate.id='rangePlate';plate.setAttribute('aria-hidden','true');
          plate.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
          document.getElementById('environmentRear').before(plate);
        }
        const grade=root.ValdiaBattleEnvironment.backgroundGrade(v.scene.environment);
        background(plate.getContext('2d'),images,{...v,grade,backgrounds:{}},layers,false);
      }
      // In the detailed view an actor is 75% of the stage and a cel is
      // 78% of the actor. Apply that same scale to the distance between feet.
      const melee=!raw.preview&&v.scene.motion?.enabled&&v.s?.style==='melee'&&
        !v.layout.split&&!v.layout.chargeTransition&&v.scene.layout.mode!=='shared';
      const ratio=.75*.78*H/(512*.887);
      const left=x=>50+(x/W-.5)*100*ratio;
      const flash=document.getElementById('reactionFlash');
      // The classic view positions each foot in DOM percentages. Rebase the
      // same bow and target around those feet, without moving the separator.
      const effect=document.getElementById('effect');
      let arrow=document.getElementById('rangeFlight');
      if(arrow)arrow.hidden=true;
      const ranged=!v.preview&&v.live&&v.s.style==='ranged'&&v.scene.motion?.enabled;
      if(ranged&&(flying(v)||!flash.hidden)){
        const {s}=v,impact=impactPositions(v,contacts,images,projects);
        const end=contactPoint(s,impact),pos=impact[s.target];
        const x=pos.x+(end.x-pos.x)*ratio,y=pos.footY+(end.y-pos.y)*ratio;
        if(!flash.hidden){flash.style.left=x*100/W+'%';flash.style.top=y*100/H+'%'}
        if(flying(v)){
          if(!arrow){
            arrow=screen(W,H);arrow.id='rangeFlight';arrow.setAttribute('aria-hidden','true');
            arrow.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';
            effect.after(arrow);
          }
          const start=releasePoint(v,releases,images,projects);
          const release={...start,x:start.footX+(start.x-start.footX)*ratio,
            y:start.footY+(start.y-v.pos[s.actor].y)*ratio,scale:start.scale*ratio,
            length:start.length&&start.length*ratio};
          const ctx=arrow.getContext('2d');
          ctx.clearRect(0,0,W,H);
          effect.style.display='none';arrow.hidden=false;
          drawArrow(ctx,{...v,releasePoint:release,showFx:false},{...end,x,y});
        }
      }
      if(melee&&v.live&&!flash.hidden){
        const {x,y}=contactPoint(v.s,impactPositions(v,contacts,images,projects));
        flash.style.left=left(x)+'%';
        flash.style.top=(v.frame.units[v.s.target].y+(y-Y)*ratio/H)*100+'%';
      }
      for(const side of sides){
        const a=v.actors[side],art=document.querySelector('#'+side+'Actor .art');
        const single=raw.preview===side,point=v.pos[side];
        if(v.pan&&(v.pan.lens||['charge','arrow'].includes(v.pan.kind))){
          const el=document.getElementById(side+'Actor');
          const x=(point.x+v.pan.shift[side])*100/W;
          const reveal=v.pan.kind==='charge'&&side===v.s.target?v.pan.reveal??1:1;
          el.style.left=x+'%';el.style.opacity=String(a.unit.opacity*reveal);
          document.getElementById(side+'Hud').style.opacity=String(reveal);
          document.getElementById(side+'Damage').style.left=clamp(x-9*dir(side),6,94)+'%';
        }else if(melee){
          const x=left(point.x);
          document.getElementById(side+'Actor').style.left=x+'%';
          document.getElementById(side+'Damage').style.left=clamp(x-9*dir(side),6,94)+'%';
        }
        const img=a.sheath&&!a.falling&&!(single&&a.collapse)&&images.get(a.url);
        const show=img||a.falling||(!a.url&&v.scene.motion?.enabled)||(single&&a.collapse);
        art.classList.toggle('has-rig',!!show);
        let cv=art.querySelector('.rig-frame');
        if(!show){if(cv)cv.hidden=true;continue}
        if(!cv){
          cv=screen(1152,588);cv.className='rig-frame';cv.setAttribute('aria-hidden','true');art.append(cv);
        }
        cv.hidden=false;cv.style.height=78*a.scale*cv.height/512+'%';
        const ctx=cv.getContext('2d');
        ctx.clearRect(0,0,cv.width,cv.height);
        ctx.save();ctx.translate(cv.width/2,cv.height-3);
        if(img){
          const height=512*point.scale/(.887*a.scale);
          painted(ctx,img,a,height*img.naturalWidth/img.naturalHeight,height,readyVoice(v,side,a,img));
          ctx.restore();continue;
        }
        const z=vector(projects[side],side,{...v,single},a.unit,point);
        const parts=D.isRecoil(a.unit.motionFrame)&&images.get(a.url);
        const cell=Anime.cell(z,a,v.role,side,v.scene);
        if(cell)Anime.draw(ctx,cell,point.scale*(cell.lance?M.lance.riderScale:1)/(.887*a.scale));
        else{
          const k=scaleFor(a,point,z.horse)/(.887*a.scale);
          ctx.scale(k,k);ctx.translate(-z.origin[0],-z.origin[1]);
          const identity=v.scene.motion.sides[side].character;
          if(z.drawing)root.ValdiaSquadCels.draw(ctx,z);
          else V.scene(ctx,z,{art:false,noParts:!Anime.active()&&!parts,sprite:parts?V.recoilParts(parts):faceParts(side,identity,z,v.role)});
        }
        ctx.restore();
      }
    }
    return {render,figures,preload:images.get,trim(){images.trim();contacts=new WeakMap();releases=new WeakMap();spans=new WeakMap();lanes=new WeakMap();delete previous.ally;delete previous.enemy}};
  }
  root.ValdiaCinemaStage={create};
})(globalThis);
