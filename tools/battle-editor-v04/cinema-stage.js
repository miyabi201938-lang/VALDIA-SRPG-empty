/* 演出ビュー。共通エンジンの同じフレームをカメラ・作画・字幕用に合成する。 */
(function(root){
  'use strict';
  const M=root.ValdiaModel,V=root.ValdiaRender,R=root.ValdiaRig,D=root.ValdiaDirectorData;
  const {sin,cos,PI:pi,floor,max,min,abs}=Math;
  const W=1280,H=720,Y=534,skyURL='../../assets/title-screen/Valdia_Title_Background_Master.png';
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
  function background(c,pool,v,layers){
    const {scene,backgrounds,layout}=v;
    const terrain=scene.terrain;
    const manual=pool.get(backgrounds.common);
    const picture=manual||pool.get(skyURL);
    const charge=v.s?.approach==='charge'&&!v.reduced;
    const runTime=charge?clamp(v.mt-v.s.start,0,v.s.launch-v.s.start):0;
    const follow=charge&&scene.layout.charge.scroll?scene.layout.charge.speed/100:0;
    const flow=runTime*follow*(v.s?.weaponMotion?.moveRate??1);
    const track=clamp((v.mid-.50)*120,-48,48)+flow*dir(v.s?.actor)*16;
    const horizon=418;
    c.save();
    rect(c,-200,-130,1720,1000,shade(c,0,0,0,640,'#202039','#73505c','#efa66a','#2e2430'));
    if(picture){
      c.save();if(v.grade&&'filter' in c)c.filter=v.grade;
      if(manual)cover(c,picture,-18,-12,W+36,H+24);
      else cover(c,picture,-74-track,-95,W+170,H+56,.46,.55,1.04);
      c.restore();
    }
    if(!manual){
      rect(c,-60,260,W+120,240,shade(c,0,258,0,496,'#e5925100','#eeb37538','#432a3699'));
      if(layers.terrain!==terrain){layers.terrain=terrain;layers.plate=terrace(terrain)}
      const speed=pairSpeed(v);
      const delta=-track*.54-(flow*dir(v.s?.actor)*speed)%1792;
      for(let i=-1;i<=1;i++)c.drawImage(layers.plate,-256+delta+i*1792,horizon-32);
      const light=glow(c,185-track,294,570,'#ffcf806d','#fab46b10','#e58d4100');
      rect(c,-10,0,W+20,H,light);
    }
    if(layout.split||layout.chargeTransition){
      for(const side of sides){
        if(layout.chargeTransition&&side!==layout.chargeActor&&!layout.split)continue;
        const mask=side==='ally'?[0,0,layout.top*.01,0,layout.bottom*.01,1,0,1]:
          [layout.top*.01,0,1,0,1,1,layout.bottom*.01,1];
        if(!mask)continue;
        const src=pool.get(backgrounds[side]),cfg=scene.layout.sides[side];
        c.save();c.globalAlpha=layout.splitOpacity??1;
        c.beginPath();
        for(let i=0;i<mask.length;i+=2)c.lineTo(mask[i]*W,mask[i+1]*H);
        c.closePath();c.clip();
        if(src)cover(c,src,0,0,W,H,cfg.x/100,cfg.y/100,cfg.zoom);
        if(!src&&side==='enemy')rect(c,0,0,W,H,'#181b3861');
        c.restore();
      }
      const divider=layout.divider?.match(/[-.0-9]+%/g)?.map(x=>parseFloat(x)*.01);
      if(divider&&layout.split){
        const points=[];for(let i=0;i<divider.length;i+=2)points.push([divider[i]*W,divider[i+1]*H]);
        c.save();c.globalAlpha=layout.splitOpacity??1;poly(c,points,scene.layout.color,'#f1c57a',1.4);c.restore();
      }
    }
    if(scene.night)rect(c,-30,-12,W+60,H+24,'#091939af');
    if(v.rear?.width)c.drawImage(v.rear,0,0,W,H);
    rect(c,-10,-10,W+20,H+20,glow(c,670,390,790,'#1c172100','#211c2907','#17152888'));
    c.restore();
  }
  function pairSpeed(v){
    const s=v.s,side=s?.actor;
    if(!s||!v.pos[side].onHorse)return 565;
    const scale=v.pos[side].scale*.759*1.02;
    return R.gaitTiming('gallop','R').speed*scale*sin(67*pi/180)/.552;
  }
  function compose(v) {
    const {frame,compiled,reduced,layout}=v,t=frame.time;
    const s=compiled.segments.find(x=>x.end>t)??compiled.segments.at(-1);
    const u=frame.units,mid=(u.ally.x+u.enemy.x)/2;
    const cavalry=side=>D.mounted(v.scene,side,s);
    const pair=sides.some(cavalry);
    const spread=u.enemy.x-u.ally.x;
    const close=ease(.52-spread,0,.36);
    const staging=layout.chargeTransition?1-layout.chargeMerge:0;
    const offset=(mid-.5)*W;
    const pos={};
    const phase=s?t-s.impact:0,live=s&&t>=s.start&&t<s.end;
    const crit=s?.outcome==='critical',mt=s?v.E.motionTime(s,t):t;
    const fx=!v.reduced&&v.dramatic&&live;
    const zoom=fx?1+(.035+(crit?.064:0))*pulse(phase,-.65,-.1,.08,.37)*s.camera+
        .42*(frame.camera.zoom-1):1;
    const shake=fx?frame.camera.shake*.64:0;
    const mountedDodge=live&&s.outcome==='miss'&&cavalry(s.target)&&s.style==='melee';
    const brace=mountedDodge?.5*ease(mt-s.impact,-.385,-.012)+.5*ease(mt-s.impact,.18,.697):0;
    for(const side of sides){
      const a=v.actors[side],onHorse=cavalry(side);
      const check=live&&!v.actors[s.actor].url&&!pair&&s.style==='melee'?pulse(mt-s.impact,-.35,-.1,.15,.57):0;
      const width=77+check*(s?.outcome==='guard'?33:s?.outcome==='miss'?67:27);
      let space=width*close;
      if(pair){
        // A horse fills the space between the saddle and the swordsman.
        // Clear its muzzle even at the furthest point of a missed cut.
        const minSpan=337+251*sin(pi*brace);
        const base=spread*W+56*close;
        space=28*close+max(0,(minSpan-base)/2);
      }
      let x=u[side].x*W-offset-space*dir(side);
      if(staging)x=lerp(x,u[side].x*W,staging);
      if(s?.fall&&t>=s.impact){
        const actor=side===s.actor,elapsed=mt-s.impact;
        x-=dir(side)*(actor?ease(elapsed,.18,.8)*(onHorse?139:97):ease(elapsed,.02,.4)*61);
      }
      const y=Y+(side==='enemy'?-3:0);
      const scale=(onHorse?1.16:.887)*a.scale;
      pos[side]={x,y,onHorse,scale,brace:onHorse?brace:0};
    }
    return {...v,s,t,mt,mid,live,crit,zoom,shake,pos,phase,fx};
  }
  function vector(p,side,v,unit,point) {
    const a=v.scene.motion.sides[side],other=!Object.hasOwn(p.cast,a.character);
    // The anonymous guard needs his own costume even if Gareth later enters this slot.
    const id=other?'$guard':a.character;
    if(other&&!p.cast[id])p.cast[id]=M.guardModel(id,null,a.weapon);
    const who=p.cast[id];
    who.weapon=({sword:'sword',spear:'spear',bow:'bow',axe:'axe',unarmed:'none',cavalry:'spear'})[a.weapon]||'sword';
    const s=v.s,w=s?.weaponMotion;
    const continuing=!v.single&&s&&s.actor===side&&v.live&&v.mt>=D.windup(s)&&v.mt<D.returnAt(s)&&!point.onHorse&&s.style==='melee';
    const pose=continuing?(w?.attackPose??(s.attackKind==='followup'?'followup':'attack')):unit.pose,riding=point.onHorse;
    const move=pose==='move',attack=['attack','critical','followup'].includes(pose);
    const name=riding?(move?'gallop':attack?'charge':pose==='defeat'?'collapse':'stand'):
        ({idle:'ready',move:'run',ready:'ready',followup:'thrust',attack:'slash',critical:'slash',guard:'guard',
          hit:'hurt',evade:'dodge',defeat:'collapse',recover:'ready'}[pose]??'ready');
    M.select(p,id,riding?'rider':'foot',name);
    const c=M.clip(p);
    let f=v.mt*1000/c.ms;
    if(v.single)f=unit.poseTime*1000/c.ms;
    else if(move)f=(v.mt-(s?.start||0)-(w?.ready||0)/1000)*(w?.moveRate??1)*1000/c.ms;
    else if(attack&&s){
      const hit=c.impact??(c.frames-1)*.5;
      if(!riding&&s.style==='melee')f=D.swing(s,v.mt,hit,c.frames-1);
      else{
        const release=s.release??s.impact;
        const before=(v.mt-s.launch)/max(.01,release-s.launch);
        const after=(v.mt-release)/max(.01,(w?w.attack/1000:s.settle-s.launch)-(release-s.launch));
        f=v.mt<release?hit*clamp(before):lerp(hit,c.frames-1,clamp(after));
      }
    }else if(name==='collapse')f=unit.poseTime*1000/c.ms;
    else if(['hurt','guard','dodge'].includes(name)&&s){
      const span=max(.1,(w?w.reaction/1000:s.settle-s.impact));
      f=(c.frames-1)*clamp((v.mt-s.impact+(w?.anticipation??0)/1000)/span);
    }
    f=M.spec(p).loop?((f%c.frames)+c.frames)%c.frames:clamp(f,0,c.frames-1);
    const during=riding&&attack&&s?.actor===side;
    const mountedRun=during&&s.approach==='charge'?(v.mt-s.start)*(w?.moveRate??1)/.552:undefined;
    const atRest=name==='ready'?1:attack?1-pulse(f,0,2,c.frames-3,c.frames-1):
      name==='collapse'?1-ease(f,0,1.5):['guard','dodge','hurt'].includes(name)?1-pulse(f,0,2,c.frames-3,c.frames-1):0;
    const bladeOffset=!riding&&who.weapon==='sword'?-15*atRest:0;
    const stationary=during&&s.approach!=='charge';
    return R.solve(p,f,side==='ally'?67:302,{gaitPhase:mountedRun,parry:attack&&s?.outcome==='guard',
      bladeOffset,brace:point.brace,stationary});
  }
  function scaleFor(a,p,rider) {
    if(rider)return p.scale;
    const k=p.onHorse?p.scale*.887/1.16:p.scale;
    return k*V.figureScale(D.isRecoil(a.unit.motionFrame));
  }
  function bladeAxis(p,z,k){
    if(!z.weapon.reach||z.a.weapon==='bow')return;
    const K=z.worldScale*k;
    p.tip={x:p.x+z.weapon.tip[0]*K,y:p.y+z.weapon.tip[1]*K,angle:z.weapon.blade*pi/180};
    p.hand={x:p.x+z.weapon.grip[0]*K,y:p.y+z.weapon.grip[1]*K};
  }
  // Evaluate from the scored instant even if the playhead skips the contact.
  // Never follow a retracting sword or a recoiling target with the same spark.
  function impactPositions(v,cache,images,projects){
    const s=v.s;
    if(cache.has(s))return cache.get(s);
    const sample=compose({...v,...v.impactSample(s)});
    let ready=true;
    for(const side of sides){
      const a=sample.actors[side],p=sample.pos[side];
      if(a.weaponAxis){
        const img=images.get(a.url),mf=a.unit.motionFrame;
        if(!img&&!mf?.width)ready=false;
        const w=img?img.naturalWidth/img.naturalHeight:mf?.width/mf?.height||1.5;
        Object.assign(p,D.placeAxis(a.weaponAxis,p,512*p.scale*w,512*p.scale,a));
      }else if(!a.url||images.failed(a.url)){
        const z=vector(projects[side],side,sample,a.unit,p);
        bladeAxis(p,z,scaleFor(a,p,z.horse));
      }
    }
    if(ready)cache.set(s,sample.pos);
    return sample.pos;
  }
  function actor(c,pool,projects,v,side){
    const a=v.actors[side],p=v.pos[side],u=a.unit,mirror=a.mirror,sgn=dir(side);
    if(u.opacity<=0)return;
    let img=pool.get(a.url);
    const slot=v.previous[side];
    const identity=v.scene.motion.sides[side].character;
    if(img)v.previous[side]={identity,img,anchorX:a.anchorX,anchorY:a.anchorY,mirror};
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
    const k=z?scaleFor(a,p,z.horse):p.scale;
    if(z&&['attack','critical','followup','guard'].includes(u.pose))bladeAxis(p,z,k);
    const launch=p.onHorse&&u.pose==='move';
    const alpha=u.opacity;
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
    if(launch||u.pose==='move'){
      for(let i=0;i<17;i++){
        const r=(v.mt*2+rand(i+7))%1,y=-12-28*r*rand(i);
        const x=-sgn*((launch?122:38)+r*112);
        c.globalAlpha=alpha*.38*(1-r);
        oval(c,x,y,14+22*r,5+11*r,'#edc488');
      }
    }
    c.globalAlpha=alpha;
    if(img) {
      const height=k*512,width=height*img.naturalWidth/img.naturalHeight;
      const anchor=v.previous[side];
      if(a.weaponAxis&&['attack','followup','critical','guard'].includes(u.pose)){
        const axis=D.placeAxis(a.weaponAxis,p,width,height,anchor);
        p.hand=axis.hand;p.tip=axis.tip;
      }
      c.scale(anchor.mirror?-1:1,1);
      const x=-width*(anchor.mirror?1-anchor.anchorX:anchor.anchorX),y=-height*anchor.anchorY;
      c.drawImage(img,x,y,width,height);
    }else if(z) {
      c.scale(k,k);c.translate(-z.origin[0],-z.origin[1]);
      V.scene(c,z,{art:false,sprite:parts?V.recoilParts(parts):null});
    }
    c.restore();
    if(fallen&&v.s.fall&&!v.reduced&&v.showFx){
      for(const [start,offset,scale] of [[v.s.fall.knee,10,.58],[v.s.fall.body,152,1]]){
        const q=(v.t-start)/.44;
        if(q<0||q>=1)continue;
        c.save();
        for(let i=1;i<=13;i++) {
          const x=p.x+sgn*offset*k+(rand(i)-.46)*(45+210*q)*scale;
          const y=p.y-4-47*(1-(1-q)**2)*rand(9*i)*scale;
          c.globalAlpha=(1-q)**2*.31;
          oval(c,x,y,(8+25*q)*scale,(6+18*q)*scale,'#e8bd90');
        }
        c.restore();
      }
    }
  }
  function particles(c,v){
    if(v.reduced)return;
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
    const hasTip=a.onHorse&&a.tip;
    const bind=guard&&D.crossing(a,p);
    const x=bind?bind.x:hasTip?a.tip.x:a.tip&&a.hand?
      clamp(p.x-d*(guard?83:18),min(a.hand.x,a.tip.x),max(a.hand.x,a.tip.x)):p.x-d*(guard?78:14);
    const slope=a.tip&&a.hand?(a.tip.y-a.hand.y)/((a.tip.x-a.hand.x)||1):0;
    const swordHeight=a.hand?a.hand.y+(x-a.hand.x)*slope:p.y-228;
    const y=bind?bind.y:hasTip?a.tip.y:clamp(swordHeight,p.y-288,p.y-172);
    return {x,y,a,d,guard};
  }
  function actionFx(c,v,contact){
    const {s,t,phase,crit,fx,frame}=v;
    if(!s||!v.live)return;
    const {x,y,a,d,guard}=contactPoint(s,contact??v.pos);
    const blade=s.style==='melee',stab=s.attackKind==='followup'||a.onHorse,dodge=s.outcome==='miss';
    const attackAt=phase<0?phase:phase-min(phase,s.hitStopSeconds||0);
    const proj=frame.effect;
    if(proj?.kind==='projectile'){
      c.save();
      const progress=clamp((t-s.release)/(s.impact-s.release)),dx=lerp(a.x,x,progress);
      c.translate(dx,y-29*sin(progress*pi));c.scale(d,1);
      oval(c,0,0,90,90,glow(c,0,0,90,'#dceaff','#83bfff6b','#2647cc00'));
      poly(c,[[-82,0],[0,-5],[21,0],[0,5]],'#fff8d3');
      c.restore();
    }
    if(!v.showFx||v.reaction?.effect==='none'||v.reaction?.effect==='shared')return;
    if(fx&&blade&&attackAt>-.056&&attackAt<.125&&(!guard||attackAt<0)){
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
    const edge=guard||v.reaction?.effect==='ring'?'#8adeff':crit?'#ff9636':'#ffd479';
    c.globalCompositeOperation='lighter';
    c.globalAlpha=(1-ease(q,.04,.88))*(v.reduced?.32:.77);
    const rr=guard?76:crit?111:88;
    oval(c,0,0,rr,rr,glow(c,0,0,rr,'#fff9e4','#ffb44a3f','#ec621100'));
    if(guard||v.reaction?.effect==='ring'){c.beginPath();c.ellipse(0,0,38+q*20,93+q*40,-.12,0,pi*2);c.strokeStyle=edge;c.lineWidth=5*(1-q);c.stroke()}
    if(!v.reduced){
      const n=crit?48:24;
      for(let i=0;i<n;i++){
        const r=(rand(i+5)*2-.96)*pi;
        const len=(.36+rand(i)*1.24)*(crit?158:98);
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
    text(c,v.compact?a.name.split('・')[0]:a.name,0,14,v.compact?32:27,'#fff9ee',align,serif,800,284);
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
      c.translate(clamp(p.x-dir(side)*(miss?211:crit?197:167),118,1162),max(172,p.y-263-(v.reduced?0:65*ease(t,0,.28))));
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
    if(!v.subtitles||!v.fx||!v.crit||!lineData?.portrait||v.s.actor!==lineData.side||v.phase>-.12||v.phase<-.82)return;
    const face=pool.get(lineData.portrait);if(!face)return;
    const strength=pulse(v.phase,-.82,-.69,-.29,-.12);
    const slide=clamp((v.phase+.82)/.7);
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
    c.drawImage(face,x,225-h*.546,h,h);
    if(v.overlay)c.drawImage(v.overlay,x,225-h*.546,h,h);
    c.restore();
    c.shadowColor='#230c0e';c.shadowBlur=12;
    text(c,'必 殺',1045,193,87,'#ffe2a5','center',serif,900);
    text(c,'C R I T I C A L',1045,256,21,'#ffde8e','center','Georgia,serif');
    c.restore();
  }
  function create(canvas,redraw) {
    const c=canvas.getContext('2d',{alpha:false}),images=pool(redraw),layers={};
    const projects={ally:M.project(),enemy:M.project()},previous={},contacts=new WeakMap();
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
      const v=compose({...raw,previous,compact:view.width<590});
      c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      c.lineJoin='round';c.lineCap='round';c.imageSmoothingEnabled=true;
      c.save();
      c.translate(640+v.shake,365);c.scale(v.zoom,v.zoom);c.translate(-640,-365);
      background(c,images,v,layers);
      const first=v.s?.target??'enemy';
      for(const side of [first,first==='enemy'?'ally':'enemy'])actor(c,images,projects,v,side);
      const contact=v.live&&v.phase>=0&&v.phase<=.63&&raw.impactSample?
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
      canvas.dataset.segment=String(v.s?.index??-1);
      canvas.dataset.pending=String(images.pending());
    }
    // The detailed editor keeps its DOM layout and source images.
    // Supply the very same figure for missing poses instead of a static dummy.
    function figures(raw){
      const v=compose(raw);
      // In the detailed view an actor is 75% of the stage and a cel is
      // 78% of the actor. Apply that same scale to the distance between feet.
      const melee=!raw.preview&&v.scene.motion?.enabled&&v.s?.style==='melee'&&
        !v.layout.split&&!v.layout.chargeTransition&&v.scene.layout.mode==='auto';
      const ratio=.75*.78*H/(512*.887);
      const left=x=>50+(x/W-.5)*100*ratio;
      const flash=document.getElementById('reactionFlash');
      if(melee&&v.live&&!flash.hidden){
        const {x,y}=contactPoint(v.s,impactPositions(v,contacts,images,projects));
        flash.style.left=left(x)+'%';
        flash.style.top=(v.frame.units[v.s.target].y+(y-Y)*ratio/H)*100+'%';
      }
      for(const side of sides){
        const a=v.actors[side],art=document.querySelector('#'+side+'Actor .art');
        const single=raw.preview===side,point=v.pos[side];
        if(melee){
          const x=left(point.x);
          document.getElementById(side+'Actor').style.left=x+'%';
          document.getElementById(side+'Damage').style.left=clamp(x-9*dir(side),6,94)+'%';
        }
        const show=a.falling||(!a.url&&v.scene.motion?.enabled)||(single&&a.collapse);
        art.classList.toggle('has-rig',!!show);
        let cv=art.querySelector('.rig-frame');
        if(!show){if(cv)cv.hidden=true;continue}
        if(!cv){
          cv=screen(1152,588);cv.className='rig-frame';cv.setAttribute('aria-hidden','true');art.append(cv);
        }
        cv.hidden=false;cv.style.height=78*a.scale*cv.height/512+'%';
        const z=vector(projects[side],side,{...v,single},a.unit,point);
        const parts=D.isRecoil(a.unit.motionFrame)&&images.get(a.url);
        const ctx=cv.getContext('2d');
        ctx.clearRect(0,0,cv.width,cv.height);
        ctx.save();ctx.translate(cv.width/2,cv.height-3);
        const k=scaleFor(a,point,z.horse)/(.887*a.scale);
        ctx.scale(k,k);ctx.translate(-z.origin[0],-z.origin[1]);
        V.scene(ctx,z,{art:false,sprite:parts?V.recoilParts(parts):null});
        ctx.restore();
      }
    }
    return {render,figures,preload:images.get,trim(){images.trim();delete previous.ally;delete previous.enemy}};
  }
  root.ValdiaCinemaStage={create};
})(globalThis);
