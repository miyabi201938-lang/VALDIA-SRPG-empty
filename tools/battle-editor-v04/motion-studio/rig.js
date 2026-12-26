/* Valdia motion solver. +X character left, +Y down, +Z forward. Ground = 0.
 * World-space IK, camera-independent authoring. No integration into the battle rules. */
(function(root) {
  'use strict';
  if(typeof module!=='undefined'){require('./fk-data.js');require('./model.js');}
  const M=root.ValdiaModel, FK=root.ValdiaFK;
  const {wrap,clamp}=M, pi=Math.PI, tau=2*pi, D=pi/180, sin=Math.sin, cos=Math.cos;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,n)=>a.map(x=>x*n), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const length=v=>Math.hypot(...v), unit=v=>mul(v,1/(length(v)||1)), dist=(a,b)=>length(sub(a,b));
  const mix=(a,b,k)=>a+(b-a)*k;
  const between=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k));
  const smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const ease=(t,a,b)=>smooth((t-a)/(b-a));
  const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
  const project=(v,yaw)=>[v[0]*cos(yaw)+v[2]*sin(yaw),v[1],v[2]*cos(yaw)-v[0]*sin(yaw)];
  const turn=(v,d)=>project(v,d*D);
  const rotate=(v,a)=>[v[0],v[1]*cos(a)+v[2]*sin(a),v[2]*cos(a)-v[1]*sin(a)];
  function curve(t,table) {
    if(t<=table[0][0])return table[0][1];
    for(let i=1;i<table.length;i++){
      const [x,y]=table[i], [a,b]=table[i-1];
      if(t<=x)return mix(b,y,ease(t,a,x));
    }
    return table.at(-1)[1];
  }
  function ik(base,target,pole,l1,l2){
    const delta=sub(target,base), raw=length(delta);
    const len=clamp(raw,Math.abs(l1-l2)+.0001,l1+l2-.0001);
    const axis=raw>1e-8?unit(delta):[0,1,0];
    let orth=sub(pole,mul(axis,dot(axis,pole)));
    if(length(orth)<1e-7){
      const basis=Math.abs(axis[0])<.9?[1,0,0]:[0,1,0];
      orth=sub(basis,mul(axis,dot(axis,basis)));
    }
    const u=(l1*l1+len*len-l2*l2)/(2*len),v=Math.sqrt(Math.max(0,l1*l1-u*u));
    return {end:add(base,mul(axis,len)),mid:add(base,add(mul(axis,u),mul(unit(orth),v))),error:Math.abs(len-raw)};
  }
  function fkAt(mode,t) {
    const data=FK.samples[mode], f=wrap(t)*data.length, i=Math.floor(f);
    // Periodic Catmull-Rom samples keep the measured keys exactly and avoid
    // changes of velocity at each of the 12/24 authored samples.
    const at=n=>data[(i+n+data.length)%data.length], u=f-i;
    const row=data[i].map((b,j)=>{
      const a=at(-1)[j],c=at(1)[j],d=at(2)[j];
      return b+.5*u*((c-a)+u*((2*a-5*b+4*c-d)+u*(3*(b-c)+d-a)));
    });
    const out={rootY:row[0]};
    FK.keys.forEach((key,j)=>out[key]=row.slice(3*j+1,3*j+4));
    return out;
  }
  const rest=fkAt('stand',0);
  const skeleton={
    thigh:dist(rest['femur.R'],rest['tibia.R'])*.22,
    shin:dist(rest['tibia.R'],rest['foot.talus.R'])*.22,
    upper:dist(rest['humerus.R'],rest['ulna.R'])*.22,
    lower:dist(rest['ulna.R'],rest['wrist.R'])*.22,
    spine:-rest['humerus.R'][1]*.2075,
    half:Math.abs(rest['humerus.R'][0])*.226,
    hips:Math.abs(rest['femur.R'][0])*.227
  };
  // One material point travels at constant speed through stance. Swing is C1 at both
  // ends, with an asymmetric heel lift. Its extrema remain off the ground.
  function strideAt(phase,stance,stride,lift,kind) {
    const t=wrap(phase), contact=t<stance;
    const spread=stride*stance;
    if(contact)return {z:(stance*.5-t)*stride,lift:0,phase:t,contact,roll:0};
    const u=(t-stance)/(1-stance),w=sin(pi*u);
    const z=spread*(smooth(u)-.5)-stride*(1-stance)*u*(u-1)*(2*u-1);
    const isRun=kind==='run', fore=kind==='fore', rear=kind==='hind';
    let height=w*w*lift*(1+(fore?-.3:rear?.19:.32)*cos(pi*u));
    let forward=z;
    if(fore){forward+=lift*.48*w*w*sin((u-.46)*pi);}
    if(rear){forward+=lift*.69*w*w;}
    if(isRun) forward+=lift*.20*w*w;
    return {z:forward,lift:height,phase:t,contact,roll:w*w*(isRun?32:fore?52:rear?33:17)*(1+cos(pi*u))};
  }
  function gaitTiming(action,lead) {
    const left=lead==='L';
    const schedule={
      stand: [0,1,0,[0,0,0,0]],
      pace:  [265,.64,26,[0,.5,.25,.75]],
      trot:  [402,.42,52,[0,.5,.5,0]],
      gallop:[716,.215,82,[0,.15,.39,.54]],
      charge:[716,.215,82,[0,.15,.39,.54]]
    }[action];
    const [speed,stance,lift,beats]=schedule;
    const [h1,h2,f1,f2]=beats;
    const starts=left?{HR:h1,HL:h2,FR:f1,FL:f2}:{HL:h1,HR:h2,FL:f1,FR:f2};
    return {speed,stance,lift,starts};
  }
  function horseAt(action,time,a,k) {
    const t=wrap(time),w=t*tau,g=gaitTiming(action,a.lead),fast=g.speed>500;
    const bob=fast?10*cos(w*2-.8)-6*cos(w+.6):action==='trot'?9*sin(2*w-.6):action==='pace'?4*sin(2*w):1.8*sin(w);
    const pitch=D*(fast?5.4*sin(w-1.75):action==='trot'?2*sin(2*w):1.2*sin(w));
    const center=[0,-219+bob,0];
    const anchor=(x,y,z)=>add(center,rotate([x,y,z],pitch));
    const saddle=anchor(0,-66,-11), seat=add(saddle,[0,-11,0]);
    const neck=anchor(0,-29,90);
    const slope=(fast?39+6.5*sin(w-1):action==='pace'?23+4*sin(2*w):22+2*sin(w))+k.neck;
    const poll=add(neck,[0,-125*cos(slope*D),125*sin(slope*D)]);
    const headAngle=(fast?46:26)+3.5*sin(w-.62)+k.neck*.4+k.poll;
    const jaw=add(poll,[0,95*cos(headAngle*D),95*sin(headAngle*D)]);
    const legs=[];
    for(const id of ['HL','HR','FL','FR']) {
      const front=id[0]==='F',side=id[1]==='R'?-1:1;
      const step=strideAt(t-g.starts[id],g.stance,g.speed,g.lift*(front?1:.82),front?'fore':'hind');
      // During suspension the front feet fold back and the hinds recover below the belly.
      const home=front?105:-114;
      const toe=[side*24,-1-step.lift,home+step.z+(g.speed?0:side*(front?11:-12))];
      const small=clamp(step.roll,0,78)-14;
      const fetlock=add(toe,[0,-26*cos(small*D),26*sin(small*D)]);
      const upper=anchor(side*27,front?-6:-8,(front?96:-102)+step.z*(front?.14:.12));
      const axis0=front?-13:30;
      const axis=(axis0+step.z*(front?.26:.25)+(front?-.19:-.12)*step.lift)*D;
      const l0=front?67:72,l1=front?80:85,l2=front?69:77;
      let elbow=add(upper,[0,l0*cos(axis),l0*sin(axis)]);
      // Scapular glide and hip excursion keep pasterns on the track at full reach.
      const reach=dist(elbow,fetlock),max=l1+l2-(front?.12:2);
      if(reach>max||front){
        const straighten=front?1-smooth(step.lift/44):0;
        const adjusted=mix(Math.min(reach,max),max,straighten);
        const glide=mul(unit(sub(fetlock,elbow)),reach-adjusted);
        for(let j=0;j<3;j++)upper[j]+=glide[j];
        elbow=add(elbow,glide);
      }
      const solved=ik(elbow,fetlock,[side*.015,0,front?1:-1],l1,l2);
      legs.push({id,front,side,upper,elbow,knee:solved.mid,fetlock:solved.end,toe,step,l0,l1,l2});
    }
    const rump=anchor(0,-25,-129);
    const tailAngle=(fast?68:action==='trot'?43:19)+k.tail;
    const tail=[rump];
    for(let i=1;i<=8;i++){
      const h=(tailAngle+(fast?10:3)*sin(w*2-.55*i)-2*i)*D;
      tail.push(add(tail.at(-1),[1.4*sin(w-i*.48),24*cos(h),-24*sin(h)]));
    }
    return {center,legs,neck,poll,jaw,headAngle,saddle,seat,rump,tail,pitch,fast,bob,gait:g};
  }
  function actionAt(p,t,k,fk,h) {
    const mode=p.action, a=M.who(p), c=M.clip(p), w=t*tau;
    const run=mode==='run', walk=mode==='walk', go=run||walk;
    const drive=mode==='slash'||mode==='thrust'||mode==='charge';
    const slash=mode==='slash'&&!['spear','bow'].includes(a.weapon);
    const recover=mode==='recover', idle=mode==='idle';
    // Time warp the authored release so that the editable impact marker also moves the pose.
    const hitTime=clamp((c.impact??(c.frames-1)*.55)/(c.frames-1),.01,.99);
    const q=drive?(t<hitTime?.55*t/hitTime:.55+.45*(t-hitTime)/(1-hitTime)):t;
    const attack=drive?pulse(q,.255,.555,.635,.99):recover?1-ease(q,.04,.91):0;
    const coil=drive?pulse(q,0,.25,.26,.495):0;
    const over=drive?pulse(q,.46,.69,.71,.998):recover?1-ease(q,0,.78):0;
    const guard=mode==='guard'?pulse(q,0,.23,.67,1):0;
    const dodge=mode==='dodge'?pulse(q,.015,.31,.44,.99):0;
    const hurt=mode==='hurt'?pulse(q,0,.2,.24,.98):0;
    const win=mode==='win'?ease(t,.1,.69):0;
    const low=idle?.26:1;
    const torsoSample=fk['cervical.C7'], fromRig=Math.atan2(torsoSample[2],-torsoSample[1])/D;
    let lean=fromRig+(run?16:walk?2:idle?0:6)+attack*(slash?12:15)-coil*4+over*6+guard*7-dodge*23-hurt*29-win*10;
    if(h)lean=(h.fast?26+3.5*cos(w-.31):h.gait.speed?10+1.9*cos(2*w):4)+attack*12;
    const backStep=idle?-.1:1;
    const rootZ=attack*44-coil*14+over*8-guard*10-dodge*50-hurt*26;
    let drop=low*7+attack*21+coil*12+over*7+guard*19+dodge*20+hurt*8-win*6;
    const twist=(go?-11*cos(w-.35):h?-10:-13*low)-coil*(slash?38:19)+attack*(slash?31:19)+over*14+guard*10-hurt*22;
    const pelvicYaw=(go?6*cos(w):h?0:-9*low)-coil*13+attack*14+over*7;
    let flow=run||h?.fast?1:walk||h?.gait.speed?.43:.015;
    if(drive)flow+=.84*pulse(q,.18,.56,.7,1);
    const bladeCurve=slash?[[0,-36],[.24,-109],[.35,-120],[.46,-66],[.55,-12],[.67,16],[.79,21],[1,-36]]
      :[[0,-36],[.26,-16],[.56,-2],[.66,-3],[1,-36]];
    let blade=drive?curve(q,bladeCurve):recover?mix(20,-36,ease(t,0,1)):idle?49:run?27+5*sin(w):walk?40+5*sin(w):-36;
    if(a.weapon==='axe'&&mode==='slash')blade=curve(q,[[0,-47],[.31,-121],[.55,6],[.69,42],[1,-47]]);
    if(h)blade=-51+4*sin(w)+attack*46;
    // Lower the lance from the rider's shoulder to a foot soldier's upper torso.
    // The editable contact marker drives this pose in both the studio and stage.
    if(h&&mode==='charge'&&a.weapon==='spear')blade+=24*pulse(q,.32,.51,.63,.89);
    blade+=-33*guard+13*dodge+55*hurt-win*46;
    const breath=(fk.rootY+818.66)*.12;
    const step=drive?pulse(q,.17,.5,.73,1):recover?1-ease(t,.17,.87):0;
    const tension=Math.max(attack,over*.8,coil*.5,guard,dodge,hurt,win);
    const forced=k.expr!=='auto'?k.expr:null;
    const expr=forced||(hurt>.1?'hurt':guard>.1?'guard':dodge>.1?'evade':win>.26?'victory':attack>.3||coil>.33||over>.32?'attack':'normal');
    const blink=!forced&&['idle','ready','stand'].includes(mode)?pulse(t,.715,.75,.768,.805):0;
    return {q,go,run,walk,attack,coil,over,guard,dodge,hurt,win,step,low,backStep,slash,idle,
      lean:lean+k.lean,twist:twist+k.twist,pelvicYaw,rootZ:rootZ+k.rootZ,drop:drop+k.rootY,blade:blade+k.blade,
      tension,expr,blink,breath,flow:clamp((flow+k.wind*.01)*a.flow,-.65,1.4)};
  }
  function legsFor(p,t,k,b,fk,h,body,custom) {
    const a=M.who(p), {thigh,shin,hips}=skeleton;
    const stride=b.go?FK.gait[p.action].stride*.196:0;
    const legs={};
    for(const [id,s] of [['R',-1],['L',1]]){
      const near=id==='R', forward=near?-1:1, lower=id.toLowerCase();
      const step=b.go?strideAt(t+(near?.5:0),FK.gait[p.action].stance,stride,b.run?79:28,p.action):null;
      const hipLocal=turn([s*hips*a.width,0,0],b.pelvicYaw);
      let z=forward*(b.idle?16:40)+(!near?b.step*58:0)-(near?b.dodge*57:0)+forward*b.guard*10;
      let up=(!near?19*pulse(b.q,.17,.31,.32,.5)*+(p.action==='slash'||p.action==='thrust'):0);
      if(!near){
        // The leading foot returns through the air. While the foot is down
        // its horizontal position is constant, including the end of the cut.
        if(p.action==='recover')up=16*pulse(t,.17,.36,.53,.87);
        else if(p.action==='slash'||p.action==='thrust')up+=13*pulse(b.q,.73,.825,.892,1);
      }
      if(step){z=step.z;up=step.lift;}
      const offset=k[lower+'Foot'];
      const lift=k[lower+'Lift'];
      let target=h?add(h.seat,[s*55,118-lift,22+offset]):[s*(b.go?18:(b.idle?24:33)*a.width),-16-up-lift,z+offset];
      if(custom)target=add(custom.foot[id],[0,-lift,offset]);
      if(!h) {
        const dx=target[0]-body[0]-hipLocal[0],dz=target[2]-body[2]-hipLocal[2];
        const reach=Math.sqrt(Math.max(0,(thigh+shin-.45)**2-dx*dx-dz*dz));
        // Give both ankle targets priority over pelvis height, except for out-of-range edits.
        if(!lift&&Math.hypot(dx,dz)<thigh+shin-.45)body[1]=Math.max(body[1],target[1]-reach);
      }
      legs[id]={target,hipLocal,s,roll:custom?custom.roll[id]:step?.roll||0,contact:!h&&!lift&&(custom?Math.abs(target[1]+16)<.001:step?step.contact:up<.001)};
    }
    for(const leg of Object.values(legs)){
      leg.hip=add(body,leg.hipLocal);
      const ikLeg=ik(leg.hip,leg.target,[leg.s*(h?.55:b.go?.048:.18),0,1],thigh,shin);
      leg.knee=ikLeg.mid;leg.ankle=ikLeg.end;leg.error=ikLeg.error;
    }
    return {legs,stride};
  }
  function armsFor(p,t,k,b,fk,h,shoulders,custom) {
    const a=M.who(p), w=t*tau, arms={};
    const {attack:u,coil:c,over:o,twist,guard:g,dodge:d,hurt:e,win:v,go,run,slash}=b;
    for(const [id,s] of [['R',-1],['L',1]]) {
      const main=id==='R', low=id.toLowerCase();
      const shoulder=add(shoulders,turn([s*skeleton.half*a.width,custom?custom.shoulderY[id]:(go?fk['humerus.'+id][1]-fk['humerus.'+(main?'L':'R')][1]:0)*.075,0],twist));
      let rel=main?[-12,72,72]:[4,68,57];
      if(b.idle)rel=[s*10,106,main?31:13];
      if(go){
        const v=mul(sub(fk['wrist.'+id],fk['humerus.'+id]),.21);
        // Swing from the measured hand track, amplified in the travel plane for battle.
        rel=[s*(main?14:5),run?53+v[1]*.25+17*cos(w+(main?0:pi)):v[1]+7,
          v[2]*(run?1.65:1.26)+(run?17:4)];
      }
      if(h)rel=main?[-13,62,65]:[3,68,78];
      if(main) {
        rel=add(rel,[slash?-21*c+50*o+12*u:-5*c, -38*c-41*u+6*o-61*g-4*d+18*e-136*v,
          -80*c+43*u-(slash?31:4)*o+6*g-33*d-46*e-20*v]);
        if(a.weapon==='axe')rel[1]-=55*c;
      } else {
        rel=add(rel,[-11*c+19*u,-19*c-8*u-15*g-22*d-12*e,26*c-93*u-21*o+3*g+22*d-62*e]);
        if(h)rel=[0,66,80];
      }
      if(a.weapon==='bow'&&(p.action==='slash'||p.action==='thrust'||p.action==='charge')){
        const draw=pulse(b.q,.05,.30,.52,.64),aim=pulse(b.q,.02,.31,.69,.99);
        rel=between(rel,main?[26,4,72-66*draw]:[-12,4,111],aim);
      }
      // Ease into the reach limit ahead of IK. This leaves the elbow slightly
      // flexed at full extension and avoids a snap when the hand comes back.
      const reach=length(rel), end=skeleton.upper+skeleton.lower-.8, bend=run?19:6;
      if(reach>end-bend)rel=mul(rel,(end-bend*Math.exp(-(reach-end+bend)/bend))/reach);
      if(custom)rel=custom.hand[id];
      rel=add(rel,[k[low+'x'],k[low+'y'],k[low+'z']]);
      const pole=[s*.42,.78,-1.18];
      const chain=ik(shoulder,add(shoulder,rel),pole,skeleton.upper,skeleton.lower);
      arms[id]={shoulder,elbow:chain.mid,wrist:chain.end,s,error:chain.error,goal:add(shoulder,rel)};
    }
    return arms;
  }
  function mixPoses(p,f,k,b) {
    const pair=M.bracket(p,f);
    if(!pair)return null;
    const {from,to,u}=pair;
    const get=item=>solve(M.previewPose(p,item),item.frame);
    const a=get(from),z=u===0||from===to?a:get(to);
    const blend=(x,y)=>mix(x,y,u), point=(x,y)=>between(x,y,u);
    for(const field of ['lean','twist','pelvicYaw','flow','attack','coil','over','guard','dodge','hurt','win','tension','blink','q']){
      b[field]=blend(a.b[field],z.b[field]);
    }
    b.lean+=k.lean;b.twist+=k.twist;
    b.flow=clamp(b.flow+k.wind*.01*M.who(p).flow,-.65,1.4);
    b.expr=k.expr==='auto'?(u<.5?a:z).b.expr:k.expr;
    if(k.expr!=='auto')b.blink=0;
    const turn=z.weapon.blade-a.weapon.blade;
    b.blade=a.weapon.blade+Math.atan2(sin(turn*D),cos(turn*D))/D*u+k.blade;
    const foot={},roll={},hand={},shoulderY={};
    // Foot contacts are constraints, not a blend of two complete IK solutions.
    // If both contacts move, stagger swings to preserve a support leg.
    const shift=id=>Math.abs(a.legs[id].target[2]-z.legs[id].target[2]);
    const both=['R','L'].every(id=>a.legs[id].contact&&z.legs[id].contact&&shift(id)>4);
    for(const id of ['R','L']){
      const plant=a.legs[id].contact&&z.legs[id].contact&&shift(id)>4;
      const v=plant&&both?clamp(u*2-(id==='R'?1:0)):u;
      foot[id]=between(a.legs[id].target,z.legs[id].target,v);
      if(plant)foot[id][1]-=Math.min(31,shift(id)*.31)*Math.pow(sin(v*pi),2);
      roll[id]=blend(a.legs[id].roll,z.legs[id].roll);
      hand[id]=point(sub(a.arms[id].wrist,a.arms[id].shoulder),sub(z.arms[id].wrist,z.arms[id].shoulder));
      shoulderY[id]=blend(a.arms[id].shoulder[1]-a.shoulders[1],z.arms[id].shoulder[1]-z.shoulders[1]);
    }
    return {foot,roll,hand,shoulderY,headTurn:blend(a.headTurn,z.headTurn)+k.head,
      nod:blend(a.nod,z.nod)+k.nod,body:add(point(a.body,z.body),[0,k.rootY,k.rootZ])};
  }
  function solve(p,frame,angle=p.angle,options={}) {
    const a=M.who(p), c=M.clip(p), f=clamp(frame,0,M.period(p)), t=M.phase(p,f);
    const k=M.read(p,f);
    const fk=fkAt(p.action==='walk'||p.action==='run'?p.action:'ready',t);
    const h=p.role==='foot'?null:horseAt(p.action,options.gaitPhase??t,a,k);
    const b=actionAt(p,t,k,fk,h);
    const custom=p.action==='compose'?mixPoses(p,f,k,b):null;
    const body=custom?custom.body:h?add(h.seat,[0,k.rootY*.36-(h.fast?3+2*cos(2*tau*t):0),k.rootZ*.46])
      :[b.go?fk['pelvis'][0]+3.2*sin(t*tau):0,
        b.go?-175+(fk.rootY+830)*.135+b.drop-7:-180+b.drop+b.breath*.47,b.rootZ];
    const {legs,stride}=legsFor(p,t,k,b,fk,h,body,custom);
    const spine=rotate([0,-skeleton.spine,0],b.lean*D);
    const shoulders=add(body,spine);
    const neck=add(shoulders,rotate([0,-12,1],b.lean*.55*D));
    const head=add(neck,rotate([0,-24,3],b.lean*.31*D));
    const headTurn=custom?custom.headTurn:k.head+clamp(b.twist*.125,-6,6);
    const nod=custom?custom.nod:k.nod+b.lean*.22-8*b.win+3*b.coil-b.hurt*12;
    const arms=armsFor(p,t,k,b,fk,h,shoulders,custom);
    const knot=add(head,turn(rotate([0,-20,-20],nod*D),headTurn));
    const strand=[knot], ntail=a.style==='long'?10:6;
    // Position samples depend only on phase, including the lag. Reverse scrubbing
    // therefore gives the same hair and cape as real-time playback.
    for(let i=1;i<=ntail;i++){
      const u=i/ntail, q=t*tau*(b.go||h?.fast?2:1)-u*1.95;
      const theta=clamp(1.96-i*.55,-.32,1.62)+b.flow*(1.15-.55*(1-u))
        +(.075+.21*Math.abs(b.flow))*sin(q)-.22*u;
      strand.push(add(strand.at(-1),[.48*sin(q+.2),9.7*cos(theta),-9.7*sin(theta)]));
    }
    const tail=FK.preserveTailLengths(strand,[2.8*sin(t*tau)*b.flow, -7.5*b.flow*cos(t*tau*2),-31*b.flow]);
    const cape=[];
    const capeLen=h?163:226;
    for(let i=0;i<=10;i++) {
      const u=i/10, lag=u*.9;
      const lagWind=(b.slash||p.action==='thrust')?.85*pulse(b.q-lag*.16,.14,.55,.63,1):0;
      const wind=mix(b.flow,lagWind*a.flow,b.slash||p.action==='thrust'?u*.66:0);
      const angle=clamp((h?.fast?.32:h?.gait.speed?.48:h?.58:.17)+wind*(h?.86:1.04)
       +(.026+.105*Math.abs(wind))*sin(t*tau*(b.go?2:1)-lag*5)+.25*(1-u),-.05,1.77);
      const center=i===0?add(shoulders,[0,-4,-17]):add(cape[i-1].center,[1.3*sin(t*tau-4*u),capeLen/10*cos(angle),-capeLen/10*sin(angle)]);
      const half=(40+33*u)*a.width;
      const points=[-1,1].map(s=>add(center,turn([s*half,4*u*sin(u*6+s),s*u*8],b.twist*(1-u))));
      cape.push({center,points});
    }
    const yaw=angle*D, P=v=>project(v,yaw);
    const hand=a.weapon==='bow'?arms.L.wrist:arms.R.wrist;
    let blade=b.blade+(options.bladeOffset??0);
    if(a.weapon==='bow'&&!custom)blade=(p.action==='slash'||p.action==='thrust'||p.action==='charge'?-4:25)+k.blade;
    const dir=sin(yaw)<-1e-6?-1:1;
    // Screen-locked mode preserves the measured 2D weapon. A second mode
    // projects the unit axis of a world-space weapon into the camera.
    const projectWeapon=c.depth&&a.weapon!=='bow'&&a.weapon!=='none';
    const azimuth=(-12-b.coil*42+b.attack*7+b.over*29)*D;
    const vector=projectWeapon?project([sin(azimuth)*cos(blade*D),sin(blade*D),cos(azimuth)*cos(blade*D)],yaw)
      :[dir*cos(blade*D),sin(blade*D),0];
    const projected=Math.hypot(vector[0],vector[1]);
    const reach={sword:191,dagger:101,bow:21,axe:132,spear:226,none:0}[a.weapon];
    const grip=P(hand), tip=add(grip,mul(vector,reach));
    const sheath=add(body,turn([a.width*32,-1,-2],b.pelvicYaw));
    const sheathEnd=add(sheath,rotate([0,184,0],(b.run||h?1.22:.72)+b.attack*.4));
    // A single camera for the entire action, including recovery and airborne phases.
    const safeScale=p.action==='win'?.807:a.weapon==='spear'?.91:1;
    const worldScale=h?(p.role==='horse'?.95:(a.weapon==='spear'?.759:.825)*a.scale):a.scale*safeScale;
    const centerX=384-(h?6:a.weapon==='spear'?62:44)*sin(yaw);
    const origin=[centerX,460];
    const screen=v=>{const [x,y,z]=P(v);return [origin[0]+x*worldScale,origin[1]+y*worldScale,z*worldScale]};
    const handles={};
    if(p.role!=='horse'){
      Object.assign(handles,{root:body,lean:shoulders,head,r:arms.R.wrist,l:arms.L.wrist,rLeg:legs.R.ankle,lLeg:legs.L.ankle});
      if(a.weapon!=='none')handles.blade=project(tip,-yaw);
    }
    if(h)Object.assign(handles,{neck:h.poll,poll:h.jaw,tail:h.tail.at(-1)});
    const result={p,a,c,k,t,f,angle,yaw,dir,P,screen,origin,worldScale,b,body,legs,arms,head,neck,shoulders,headTurn,nod,tail,cape,
      horse:h,weapon:{grip,tip,blade,vector,reach,projected,hand},sheath,sheathEnd,stride:h?h.gait.speed:stride,handles};
    return result;
  }
  const api={solve,strideAt,ik,fkAt,horseAt,gaitTiming,project,rotate,turn,skeleton,math:{pi,tau,D,sin,cos,sub,add,dot,mul,unit,dist,mix,between,length,smooth,ease,pulse}};
  root.ValdiaRig=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
