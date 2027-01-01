/* Valdia motion solver. +X character left, +Y down, +Z forward. Ground = 0.
 * World-space IK, camera-independent authoring. No integration into the battle rules. */
(function(root) {
  'use strict';
  if(typeof module!=='undefined'){require('./fk-data.js');require('./model.js');}
  const M=root.ValdiaModel, FK=root.ValdiaFK;
  const techniques=typeof module!=='undefined'?require('./techniques'):root.ValdiaTechniques;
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
  // One cut per build, measured before the actor's overall height scale.
  // The riding coat clears the saddle. Nothing here depends on wind or pose.
  function capeCut(a,riding){
    const length=riding?163:226,neck=80*a.width,hem=146*a.width;
    return {length,neck,hem,area:(neck+hem)*.5*length};
  }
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
    if(action==='couch')action='gallop';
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
  // Each planted pair holds its ground while the other two hooves step
  // backwards. The chest translates by the mean of the four footfalls.
  function backSteps(f) {
    const pair=[0,0],height=[0,0];
    M.retreatSteps.forEach((end,i)=>{
      const start=i?M.retreatSteps[i-1]-.5:0;
      const u=clamp((f-start)/(end-start));
      pair[i%2]+=[49,86,95,58][i]*smooth(u);
      if(u>0&&u<1)height[i%2]=sin(pi*u)**2*(i===0?47:34);
    });
    return {center:(pair[0]+pair[1])*.5,pair,height};
  }
  function horseAt(action,time,a,k,brace=0,ending,brake=0) {
    const retreat=action==='collapse'?backSteps(time*M.fall.last):null;
    if(retreat){action='stand';brace=pulse(time,0,.24,.32,.89)*.66}
    const t=wrap(time),w=t*tau,g=gaitTiming(action,a.lead),fast=g.speed>500;
    // Decelerate into the last pair of contacts. Solve the legs *after*
    // the stride has shortened so bones never shrink as the rider sits up.
    const speed=fast?1-brake:0;
    const bob=fast?mix(0,10*cos(w*2-.8)-6*cos(w+.6),speed)+5.3*sin(pi*brake):action==='trot'?9*sin(2*w-.6):action==='pace'?4*sin(2*w):1.8*sin(w);
    const joy=ending?.joy||0,grief=ending?.grief??(retreat?ease(time,.73,1):0);
    const weight=Math.max(sin(pi*brace),joy*.95);
    const pitch=D*((fast?speed*5.4*sin(w-1.75)+2.6*sin(pi*brake):action==='trot'?2*sin(2*w):1.2*sin(w))-weight*6);
    const center=[0,-219+bob-6*weight,-(retreat?.center??0)];
    const anchor=(x,y,z)=>add(center,rotate([x,y,z],pitch));
    const saddle=anchor(0,-66,-11), seat=add(saddle,[0,-11,0]);
    const neck=anchor(0,-29,90);
    const slope=(fast?mix(22,39+6.5*sin(w-1),speed):action==='pace'?23+4*sin(2*w):22+2*sin(w))+k.neck-weight*12+grief*107;
    const poll=add(neck,[0,-125*cos(slope*D),125*sin(slope*D)]);
    const headAngle=26+20*speed+3.5*mix(sin(w-.62),sin(-.62),brake)+k.neck*.4+k.poll-weight*16+joy*66-grief*35;
    const jaw=add(poll,[0,95*cos(headAngle*D),95*sin(headAngle*D)]);
    const legs=[];
    for(const id of ['HL','HR','FL','FR']) {
      const front=id[0]==='F',side=id[1]==='R'?-1:1;
      const step=strideAt(t-g.starts[id],g.stance,g.speed,g.lift*(front?1:.82),front?'fore':'hind');
      if(brake){
        step.z*=speed;
        step.lift*=speed;step.roll*=speed;
        step.contact=step.lift<.001;
      }
      if(retreat){
        const pair=front===(side===1)?0:1;
        step.lift=retreat.height[pair];step.contact=step.lift<.001;
        step.z=retreat.center-retreat.pair[pair];
        step.roll=step.lift*.71;
      }else if(brace>0&&brace<1){
        // A short diagonal pair of steps to draw back, then push off again.
        const u=clamp((brace-((front===(side===1))?0:.115))/.885);
        step.lift=sin(2*pi*u)**2*(front?47:33);
        step.z=-sin(4*pi*u)*23*weight;
        step.roll=step.lift*.73;step.contact=step.lift<.1;
      }
      // During suspension the front feet fold back and the hinds recover below the belly.
      const home=front?105:-114;
      const toe=[side*24,-1-step.lift,center[2]+home+step.z+(g.speed?brake:1)*side*(front?11:-12)];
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
    const tailAngle=(fast?mix(19,68,speed):action==='trot'?43:19)+k.tail;
    const tail=[rump];
    for(let i=1;i<=8;i++){
      const h=(tailAngle+(3+7*speed)*sin(w*2*(1-brake)-.55*i)-2*i)*D;
      tail.push(add(tail.at(-1),[1.4*sin(w-i*.48),24*cos(h),-24*sin(h)]));
    }
    return {center,legs,neck,poll,jaw,headAngle,saddle,seat,rump,tail,pitch,fast,speed,bob,gait:brake?{...g,speed:g.speed*speed}:g,joy,grief};
  }
  function actionAt(p,t,k,fk,h,options) {
    const mode=p.action, a=M.who(p), c=M.clip(p), w=t*tau;
    const run=mode==='run', walk=mode==='walk', go=run||walk;
    const snipe=mode==='snipe'&&a.weapon==='bow'&&!h;
    const special=Object.hasOwn(M.specials,mode)&&M.accepts(mode,a.weapon);
    const drive=mode==='slash'||mode==='thrust'||mode==='charge'||snipe||special;
    const axe=a.weapon==='axe'&&!h;
    const shielded=M.shieldOf(a)==='iron'&&!h&&!['bow','spear'].includes(a.weapon);
    const slash=(mode==='slash'&&!['spear','bow'].includes(a.weapon))||(mode==='thrust'&&axe);
    const recover=mode==='recover', idle=mode==='idle';
    // Time warp the authored release so that the editable impact marker also moves the pose.
    const hitTime=(c.impact??(c.frames-1)*.55)/(c.frames-1);
    const q=!drive?t:t===hitTime?.55:t<hitTime?.55*t/hitTime:.55+.45*(t-hitTime)/(1-hitTime);
    const attack=drive?pulse(q,.255,.555,.635,.99):recover?1-ease(q,.04,.91):0;
    const coil=drive?pulse(q,0,.25,.26,.495):0;
    const over=drive?pulse(q,.46,.69,.71,.998):recover?1-ease(q,0,.78):0;
    const guard=mode==='guard'?pulse(q,0,shielded?.31:.23,shielded?.57:.67,1):0;
    const check=mode==='guard'&&shielded?pulse(q,.34,.42,.44,.57):0;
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
    if(axe){
      // Both blows lead with the cutting edge. The second cut travels a
      // shorter arc. Parrying checks the swing at that same scored beat.
      const follow=mode==='thrust',hit=options.parry?-40:follow?-24:-22;
      blade=drive?curve(q,[[0,-82],[.29,follow?-104:-128],[.39,follow?-90:-109],
        [.55,hit],[.69,options.parry?-48:follow?9:15],[.78,options.parry?-58:7],[1,-82]])
        :recover?mix(15,-82,ease(t,0,1)):idle?-74:go?-74+6*sin(w):-82;
      drop+=drive?7*over+3*coil:0;
    }
    // The parried blade stops on the other sword and recoils out of the bind.
    if(options.parry&&drive&&!h&&!axe){
      const contact=slash?-23:-5;
      if(q<.55)blade+=ease(q,.39,.55)*(contact-(slash?-12:-2));
      else blade=curve(q,[[.55,contact],[.61,contact-5],[.83,contact-18],[1,-36]]);
    }
    if(h)blade=-51+4*sin(w)+attack*46;
    // Lower the lance from the rider's shoulder to a foot soldier's upper torso.
    // The editable contact marker drives this pose in both the studio and stage.
    if(h&&a.weapon==='spear'){
      blade=-20+2.3*sin(w);
      if(mode==='charge')blade+=33*pulse(q,.18,.55,.63,.95);
    }
    blade+=axe?34*guard+11*dodge+36*hurt-26*win:-25*guard+13*dodge+55*hurt-win*46;
    const breath=(fk.rootY+818.66)*.12;
    const step=drive?pulse(q,.17,.5,.73,1):recover?1-ease(t,.17,.87):0;
    const tension=Math.max(attack,over*.8,coil*.5,guard,dodge,hurt,win);
    const forced=k.expr!=='auto'?k.expr:null;
    const expr=forced||(hurt>.1?'hurt':guard>.1?'guard':dodge>.1?'evade':win>.26?'victory':attack>.3||coil>.33||over>.32?'attack':'normal');
    const blink=!forced&&['idle','ready','stand'].includes(mode)?pulse(t,.715,.75,.768,.805):0;
    const state={q,go,run,walk,attack,coil,over,guard,check,dodge,hurt,win,step,low,backStep,slash,idle,shielded,
      lean:lean+k.lean,twist:twist+k.twist,pelvicYaw,rootZ:rootZ+k.rootZ,drop:drop+k.rootY,blade:blade+k.blade,
      tension,expr,blink,breath,flow:clamp((flow+k.wind*.01)*a.flow,-.65,1.4)};
    if(a.weapon==='bow'&&drive){
      // Raise both hands together, turn the shoulders and pause at anchor.
      // q=.55 is exactly the editor's release marker even on a retimed clip.
      const aim=pulse(q,snipe?.088:0,snipe?.407:.38,.69,1);
      const follow=pulse(q,.55,.64,.71,.98);
      const kneel=snipe?pulse(q,.005,.29,.709,.993):0;
      const pitch=(options.highAim?10:0)+(snipe?5:0);
      // A relaxed bow grip rolls forward after the arrow clears the rest.
      // The string oscillates separately in bowAt(). Neither displaces the
      // nocked arrow or changes the two lengths of the string.
      const roll=snipe?6.8*pulse(q,.566,.647,.68,.96)-2.1*pulse(q,.55,.578,.582,.635):0;
      Object.assign(state,{aim,follow,step:0,attack:aim,coil:0,over:0,
        kneel,snipe,pitch,blade:25-(29+pitch)*aim+roll+k.blade,
        flow:clamp((.015+.26*aim+.22*follow+.11*kneel+k.wind*.01)*a.flow,-.65,1.4)});
      if(!h)Object.assign(state,{lean:fromRig*(1-kneel)+6-6*aim+2*kneel+k.lean,
        twist:-13-52*aim-3*follow+k.twist,pelvicYaw:mix(-9-8*aim,-16,kneel),
        drop:7-3*aim+k.rootY,rootZ:mix(2*aim,-27,kneel)+k.rootZ});
    }
    if(special){
      const pose=techniques.pose(mode,q,M.specials[mode],options.parry);
      const swing=mode!=='couch';
      // Bring the rim up over the ribs before raising the axe. Fold the
      // shield out of the haft's path just as the right elbow comes down.
      const cover=mode==='breaker'?pulse(pose.frame,1,9,12.6,17):0;
      Object.assign(state,{pose,cover,slash:swing,step:0,
        lean:pose.lean+k.lean,twist:pose.twist+k.twist,pelvicYaw:pose.pelvis,
        drop:pose.sink+k.rootY,rootZ:pose.travel+k.rootZ,blade:pose.arm[4]+k.blade,
        flow:clamp((pose.wind+k.wind*.01)*a.flow,-.65,1.4)});
    }
    if(options.runIn&&!h&&mode==='ready'){
      const {phase,technique}=options.runIn;
      const rush=techniques.approach(technique,phase);
      Object.assign(state,{rush:{...options.runIn,...rush},
        lean:rush.lean,twist:rush.twist,pelvicYaw:rush.pelvicYaw,
        drop:rush.drop,breath:0,blade:rush.blade,flow:rush.flow*a.flow,blink:0});
    }
    if((mode==='sheathe'||mode==='draw')&&M.blades[a.weapon]&&!h){
      const f=(mode==='draw'?1-t:t)*M.stow.last,short=a.weapon==='dagger';
      // Let the right shoulder lead. The small glance lines up the point
      // before the sword moves through the left hand, then returns level.
      const turn=pulse(f,0,12,14,24),relax=ease(f,17,30);
      state.stow=f;
      state.twist+=(short?24:48)*turn+15*relax;
      state.lean+=(short?1.8:6.2)*turn-5.8*relax;
      state.drop+=2.4*turn-3.4*relax;
      state.flow+=a.flow*(short?.19:.33)*pulse(f,3,12,14,29);
      state.glance=pulse(f,1,9,17,25);
      state.blink=pulse(f,20,21,21.5,22.5);
      if(mode==='sheathe'&&relax>.64&&!forced)state.expr='victory';
    }
    return state;
  }
  // Leave the lead sole fixed. The right heel rises, the toe steps back,
  // then the trailing knee takes the weight. Derive pelvis height from
  // the two leg lengths so the breathing loop cannot lift the knee.
  function kneelingLeg(a,b,k,body,hipLocal){
    const {thigh,shin}=skeleton,w=b.kneel;
    const pivot=[-33*a.width,-31,-83];
    const floor=M.outfitOf(a)==='archer'?-13:-16;
    const knee=[pivot[0],floor,pivot[2]+Math.sqrt(shin**2-(floor-pivot[1])**2)];
    const height=floor-Math.sqrt(thigh**2-(knee[0]-hipLocal[0])**2-(knee[2]+27-hipLocal[2])**2);
    body[1]=mix(body[1],height+k.rootY,w);
    const step=pulse(b.q,.005,.228,.766,.993);
    const ankle=between([pivot[0],-16,-(a.regiment?62:40)],pivot,step);
    ankle[1]-=17*sin(step*pi);
    return {ankle,knee,roll:step*68};
  }
  // Compute contacts in the ground plane. Subtracting the travelling
  // origin here keeps the toe still on screen until its next push-off.
  function runFoot(rush,rear,stance){
    const {phase:q,distance:d}=rush,{push,right,drive,left,heel}=M.runIn;
    const swing=(a,b)=>sin(pi*clamp((q-a)/(b-a)))**2;
    const first=swing(0,right),last=swing(drive,heel),front=swing(push,left);
    const mid=.47*d+stance+9;
    const world=rear?-stance+mid*ease(q,0,right)+(d-mid)*ease(q,drive,heel):
      stance+d*ease(q,push,left);
    const weight=ease(d,0,190);
    return {z:world-d*smooth(q),lift:weight*(rear?61*first+38*last:74*front),
      roll:weight*(rear?26*first+31*last:41*front)};
  }
  function legsFor(p,t,k,b,fk,h,body,custom) {
    const a=M.who(p), {thigh,shin,hips}=skeleton;
    const stride=b.go?FK.gait[p.action].stride*.196:0;
    const legs={};
    for(const [id,s] of [['R',-1],['L',1]]){
      const near=id==='R', forward=near?-1:1, lower=id.toLowerCase();
      const step=b.go?strideAt(t+(near?.5:0),FK.gait[p.action].stance,stride,b.run?79:28,p.action):null;
      const hipLocal=turn([s*hips*a.width,0,0],b.pelvicYaw);
      // At three quarters the projected hip width closes much of the guard.
      // Keep a planted rear boot visible under the field cloak.
      const stance=b.idle?16:a.regiment?62:40;
      let z=forward*stance+(!near?b.step*58:0)-(near?b.dodge*57:0)+forward*b.guard*10;
      let up=0;
      if(!near&&b.aim===undefined){
        // The leading foot returns through the air. While the foot is down
        // its horizontal position is constant, including the end of the cut.
        if(p.action==='recover')up=16*pulse(t,.17,.36,.53,.87);
        else if(p.action==='slash'||p.action==='thrust')up=19*pulse(b.q,.17,.31,.32,.5)+13*pulse(b.q,.73,.825,.892,1);
      }
      if(step){z=step.z;up=step.lift;}
      const rush=b.rush&&runFoot(b.rush,near,stance);
      if(rush){z=rush.z;up=rush.lift}
      if(!near&&b.pose){z+=b.pose.foot;up=b.pose.lift}
      const offset=k[lower+'Foot'];
      const lift=k[lower+'Lift'];
      let target=h?add(h.seat,[s*55,118-lift,22+offset]):[s*(b.go?18:(b.idle?24:33)*a.width),-16-up-lift,z+offset];
      const fold=b.snipe&&near?kneelingLeg(a,b,k,body,hipLocal):null;
      if(fold)target=add(fold.ankle,[0,-lift,offset]);
      if(custom)target=add(custom.foot[id],[0,-lift,offset]);
      if(!h) {
        const dx=target[0]-body[0]-hipLocal[0],dz=target[2]-body[2]-hipLocal[2];
        const reach=Math.sqrt(Math.max(0,(thigh+shin-.45)**2-dx*dx-dz*dz));
        // Give both ankle targets priority over pelvis height, except for out-of-range edits.
        if(!lift&&Math.hypot(dx,dz)<thigh+shin-.45)body[1]=Math.max(body[1],target[1]-reach);
      }
      legs[id]={target,hipLocal,s,roll:custom?custom.roll[id]:fold?.roll??rush?.roll??step?.roll??0,
        contact:!h&&!lift&&(custom||fold?Math.abs(target[1]+16)<.001:step?step.contact:up<1e-8)};
      if(fold)legs[id].fold=fold;
      if(custom?.knee?.[id])legs[id].pole=custom.knee[id];
    }
    for(const leg of Object.values(legs)){
      leg.hip=add(body,leg.hipLocal);
      let pole=leg.pole??[leg.s*(h?.55:b.go?.048:.18),0,1];
      if(leg.fold)pole=between(pole,unit(sub(leg.fold.knee,leg.hip)),ease(b.kneel,.15,1));
      const ikLeg=ik(leg.hip,leg.target,pole,thigh,shin);
      leg.knee=ikLeg.mid;leg.ankle=ikLeg.end;leg.error=ikLeg.error;
      if(leg.fold)leg.kneeContact=dist(leg.knee,leg.fold.knee)<.01;
    }
    return {legs,stride};
  }
  // The elbow moves ahead of the axe. Pitch is measured down from forward.
  // Specify the direction of each link instead of extending the wrist and
  // then rolling a fist through the handle. IK still accepts authored edits.
  function armChain(upper,fore,out,across){
    const reach=(pitch,out,n)=>mul([-sin(out*D),sin(pitch*D)*cos(out*D),cos(pitch*D)*cos(out*D)],n);
    const pole=reach(upper,out,skeleton.upper);
    return {pole,rel:add(pole,reach(fore,across,skeleton.lower))};
  }
  function axeArm(mode,b,w,parry){
    const {q,guard:g,hurt:e,dodge:d,win:v}=b;
    let upper=75+55*g+27*e+16*d-86*v,fore=8+34*g+25*e-7*d-34*v;
    let out=16+9*g+8*e,across=3+6*g;
    if(b.idle){upper=91;fore=27}
    if(b.go){upper=91+9*cos(w);fore=9+5*sin(w);out=19;across=1}
    if(mode==='slash'||mode==='thrust'||mode==='recover'){
      const t=mode==='recover'?.69+.31*q:q,quick=mode==='thrust';
      upper=curve(t,[[0,75],[.24,quick?103:110],[.32,quick?69:80],[.47,17],
        [.55,parry?35:51],[.72,parry?47:83],[.87,73],[1,75]]);
      fore=curve(t,[[0,8],[.25,quick?-18:-35],[.34,quick?-14:-24],[.47,3],
        [.55,parry?16:29],[.69,parry?16:64],[.78,parry?11:59],[.93,17],[1,8]]);
      out=curve(t,[[0,16],[.32,31],[.5,16],[.72,11],[1,16]]);
      across=curve(t,[[0,3],[.27,3],[.54,-7],[.74,-13],[1,3]]);
    }
    return armChain(upper,fore,out,across);
  }
  function armsFor(p,t,k,b,fk,h,shoulders,custom,options) {
    const a=M.who(p), w=t*tau, arms={};
    const {attack:u,coil:c,over:o,twist,guard:g,dodge:d,hurt:e,win:v,go,run,slash}=b;
    for(const [id,s] of [['R',-1],['L',1]]) {
      const main=id==='R', low=id.toLowerCase();
      const shoulder=add(shoulders,turn([s*skeleton.half*a.width,custom?custom.shoulderY[id]:(go?fk['humerus.'+id][1]-fk['humerus.'+(main?'L':'R')][1]:0)*.075,0],twist));
      let rel=main?[-12,72,72]:[4,68,57],swing;
      if(b.idle)rel=[s*10,106,main?31:13];
      if(go){
        const v=mul(sub(fk['wrist.'+id],fk['humerus.'+id]),.21);
        // Swing from the measured hand track, amplified in the travel plane for battle.
        rel=[s*(main?14:5),run?53+v[1]*.25+17*cos(w+(main?0:pi)):v[1]+7,
          v[2]*(run?1.65:1.26)+(run?17:4)];
      }
      if(h)rel=main?[-13,62,65]:[3,68,78];
      if(main) {
        rel=add(rel,[slash?-21*c+50*o+12*u:-5*c, -38*c-41*u+6*o-7*g-4*d+18*e-136*v,
          -80*c+43*u-(slash?31:4)*o+6*g-33*d-46*e-20*v]);
        if(a.weapon==='axe'&&!h&&!custom){
          swing=axeArm(p.action,b,w,options.parry);
          rel=swing.rel;
        }
      } else {
        rel=add(rel,[-11*c+19*u,-19*c-8*u-15*g-22*d-12*e,26*c-93*u-21*o+3*g+22*d-62*e]);
        if(h)rel=[0,66,80];
        // Let the shield hang beside the left thigh. The elbow leads on
        // guard, rotating the grip across the breastplate. Flex on contact.
        if(b.shielded){
          const carry=[24+5*u,94+5*e-6*c-9*u+(run?4*cos(w):0),
            19+7*c-28*u-14*o-16*e+(go?8*sin(w)-11:0)];
          if(b.cover)rel=between(carry,[11,53,45],b.cover);
          else rel=between(carry,[-33,38+4*b.check,78-11*b.check],g);
          rel[2]+=18*sin(pi*g);
        }
      }
      if(b.pose){
        if(main){swing=armChain(...b.pose.arm);rel=swing.rel}
        else if(b.pose.offhand&&!b.shielded)rel=b.pose.offhand;
      }
      if(b.rush){
        if(main){swing=armChain(...b.rush.arm);rel=swing.rel}
        else if(!b.shielded)rel=b.rush.offhand;
        else rel=add(rel,[0,3*sin(b.rush.phase*tau),10*sin(b.rush.phase*tau)]);
      }
      if(a.weapon==='bow'&&!custom&&!h&&!go&&!b.idle&&b.aim===undefined){
        rel=add(rel,mul(main?[35,-20,-2]:[-39,4,31],1-Math.max(g,d,e,v)));
      }
      if(b.aim!==undefined){
        const {aim,follow}=b;
        if(main){
          // The string hand slides back past the cheek at release. Let the
          // arm fall clear of the undrawn bow on the way back to rest.
          const anchor=add(sub(shoulders,shoulder),[-21-4*follow,-12+3*follow,1-12*follow]);
          const start=h?[-13,62,65]:[23,52,70];
          const pull=pulse(b.q,b.snipe?.15:.055,b.snipe?.455:.435,.704,1);
          rel=between(start,anchor,pull);
          rel[1]-=80*(aim-pull)*(b.q<.55?1:.41);
        }else rel=between(h?[0,66,80]:[-35,72,88],[-16,-12-2.4*b.pitch+2*follow,108-2*follow],aim);
      }
      // Ease into the reach limit ahead of IK. This leaves the elbow slightly
      // flexed at full extension and avoids a snap when the hand comes back.
      const reach=length(rel), end=skeleton.upper+skeleton.lower-.8, bend=run?19:6;
      if(!swing&&reach>end-bend)rel=mul(rel,(end-bend*Math.exp(-(reach-end+bend)/bend))/reach);
      if(custom)rel=custom.hand[id];
      rel=add(rel,[k[low+'x'],k[low+'y'],k[low+'z']]);
      const settle=b.fall!==undefined?ease(b.fall,8.85,11.7):0;
      const pole=[s*(.42+settle*.37),.78-settle*1.6,-1.18+settle*.78];
      if(b.shielded&&!main)pole[0]+=.36*g;
      const archeryPole=b.aim===undefined?null:between(pole,main?[-1,.27,-1.1]:[.5,1,-.82],b.aim);
      const chain=ik(shoulder,add(shoulder,rel),swing?.pole??custom?.elbow?.[id]??archeryPole??pole,skeleton.upper,skeleton.lower);
      arms[id]={shoulder,elbow:chain.mid,wrist:chain.end,s,error:chain.error,goal:add(shoulder,rel)};
    }
    return arms;
  }
  function mixPoses(p,f,k,b,angle) {
    const pair=M.bracket(p,f);
    if(!pair)return null;
    const {from,to,u}=pair;
    const get=item=>solve(M.previewPose(p,item),item.frame,angle);
    const a=get(from),z=u===0||from===to?a:get(to);
    const blend=(x,y)=>mix(x,y,u), point=(x,y)=>between(x,y,u);
    for(const field of ['lean','twist','pelvicYaw','flow','attack','coil','over','guard','check','dodge','hurt','win','tension','blink','q']){
      b[field]=blend(a.b[field],z.b[field]);
    }
    b.lean+=k.lean;b.twist+=k.twist;
    b.flow=clamp(b.flow+k.wind*.01*M.who(p).flow,-.65,1.4);
    b.expr=k.expr==='auto'?(u<.5?a:z).b.expr:k.expr;
    if(k.expr!=='auto')b.blink=0;
    const turn=z.weapon.blade-a.weapon.blade;
    b.blade=a.weapon.blade+Math.atan2(sin(turn*D),cos(turn*D))/D*u+k.blade;
    const foot={},roll={},hand={},elbow={},knee={},shoulderY={};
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
      if(a.b.snipe||z.b.snipe)knee[id]=point(sub(a.legs[id].knee,a.legs[id].hip),sub(z.legs[id].knee,z.legs[id].hip));
      hand[id]=point(sub(a.arms[id].wrist,a.arms[id].shoulder),sub(z.arms[id].wrist,z.arms[id].shoulder));
      if((id==='R'&&(a.a.weapon==='axe'||a.b.pose||z.b.pose))||a.a.weapon==='bow'){
        elbow[id]=point(sub(a.arms[id].elbow,a.arms[id].shoulder),sub(z.arms[id].elbow,z.arms[id].shoulder));
      }
      shoulderY[id]=blend(a.arms[id].shoulder[1]-a.shoulders[1],z.arms[id].shoulder[1]-z.shoulders[1]);
    }
    if(a.a.weapon==='bow'&&(a.b.aim!==undefined||z.b.aim!==undefined)){
      for(const field of ['aim','follow'])b[field]=blend(a.b[field]??0,z.b[field]??0);
    }
    return {foot,roll,hand,elbow,knee,shoulderY,headTurn:blend(a.headTurn,z.headTurn)+k.head,
      nod:blend(a.nod,z.nod)+k.nod,body:add(point(a.body,z.body),[0,k.rootY,k.rootZ])};
  }
  // A controlled fall over a planted knee. The rear knee becomes the pivot,
  // then the trailing shin stays put while the pelvis arcs forward over it.
  // Use the same contact frames when drawing, seeking and triggering sound.
  function collapse(p,t,k,b,h){
    const {thigh,shin,hips}=skeleton,a=M.who(p),f=t*M.fall.last;
    const value=(...keys)=>curve(f,keys);
    const angle=value([0,-18],[1.5,-26],[3,-22],[5,-15],[6,-18],[7.5,-12],
      [9,1],[10,22],[11,47],[12,76],[12.85,72],[14.4,77.5]);
    const radius=Math.sqrt(thigh*thigh-49);
    const grounded=f>=M.fall.knee;
    const pivot=14+radius*sin(angle*D),height=-17-radius*cos(angle*D);
    const body=[0,grounded?height:value([0,-174],[1.5,-169],[2.5,-162],[3.8,-141],[5,height]),
      grounded?pivot:value([0,0],[1.5,-24],[2.5,-24],[5,pivot])];
    if(h){
      // Start at saddle height. Slip down the near flank, with the leading
      // boot clear of its stirrup before the opposite knee takes the weight.
      body[1]=mix(h.seat[1],body[1],ease(f,.72,5));
      body[2]=mix(h.seat[2],body[2],ease(f,0,3.8));
    }
    // The armour and head trail the hit. After a brief attempt to brace, the
    // chest pitches forward and the last few degrees settle against the floor.
    b.lean=value([0,7],[1.4,-22],[2.4,-16],[4,9],[5.4,30],[6.7,22],[8,28],[9.5,43],[11,68],
      [12,91],[12.8,87],[14.6,91])+k.lean;
    b.twist=value([0,-13],[1.5,-36],[5,-8],[7,-15],[10,-2],[12,14],[15,8])+k.twist;
    b.pelvicYaw=value([0,-9],[4.8,0]);
    b.hurt=pulse(f,0,1.5,2.1,5);
    b.expr=k.expr!=='auto'?k.expr:f<2.9?'hurt':'defeat';
    b.blink=ease(f,6.7,9.3);
    b.tension=pulse(f,0,.9,3.7,10);
    b.flow=value([0,.03],[2,.83],[5,.35],[7,.07],[10.5,.7],[13,.15],[15,0])+k.wind*.01;
    b.fall=f;
    b.blade=value([0,-36],[1.6,-32],[3,-9],[5.3,13],[6.6,15],[8,12],[9.25,-2],[10.5,2],[11.6,1.7])+k.blade;
    if(a.weapon==='axe')b.blade=value([0,-82],[1.7,-57],[3,-43],[5,-22],[6.7,-24],
      [8,-10],[9.25,-19],[10.2,-16],[11.6,-17])+k.blade;
    if(h)b.blade-=15*(1-ease(f,.7,3));
    const hand={
      R:[-14,value([0,72],[1.6,85],[5,109],[7,109],[8,102],[9.5,74],[11,32],[12,18],[15,20]),
        value([0,72],[1.6,57],[3,39],[5,19],[7,25],[9,51],[11,67],[12,74],[15,62])],
      L:[6,value([0,68],[1.8,99],[4,77],[5.2,68],[7,74],[9,88],[10.6,73],[12,14],[14,16]),
        value([0,57],[1.8,12],[4,54],[5.2,55],[7,49],[9,58],[10.6,71],[12,98],[14,85])]
    };
    if(b.shielded)hand.L=between([24,94,19],hand.L,ease(f,0,3.8));
    const elbow={};
    if(a.weapon==='axe'&&!h&&f<1.6){
      const start=axeArm('ready',{guard:0,dodge:0,hurt:0,win:0},0);
      const u=ease(f,0,1.6);
      hand.R=between(start.rel,hand.R,u);
      elbow.R=between(unit(start.pole),[-.42,.78,-1.18],u);
    }
    return {f,hand,elbow,body:add(body,[0,k.rootY,k.rootZ]),shoulderY:{R:0,L:0},
      headTurn:k.head+value([0,0],[3,-5],[5,2],[10,-2],[12,-24],[15,-23]),
      nod:k.nod+value([0,3],[1.5,-19],[3,-5],[5.55,48],[6.85,28],[9.4,54],[11,65],[12,73],[15,66]),
      hips,shin,saddle:h?.seat};
  }
  function collapseLegs(p,b,k,c){
    const {f,body}=c,legs={},a=M.who(p);
    for(const [id,s] of [['R',-1],['L',1]]){
      const near=id==='R',name=id.toLowerCase();
      const lock=near?M.fall.knee:9,fold=ease(f,near?1.75:6.8,lock);
      const hipLocal=turn([s*c.hips*a.width,0,0],b.pelvicYaw);
      const hip=add(body,hipLocal),footZ=mix(s*40,14-Math.sqrt(c.shin**2-15**2),fold);
      const extra=k[name+'Foot'],lift=k[name+'Lift'];
      let target=[mix(s*33*a.width,hipLocal[0]+7*s,fold),-16-16*fold-lift,footZ+extra];
      const seated=c.saddle?1-ease(f,near?.9:.35,near?4.5:3.9):0;
      if(seated)target=between(target,add(c.saddle,[s*55,118-lift,22+extra]),seated);
      if(!near)target[1]-=pulse(f,6.8,7.8,8,9)*31;
      const knee=[hipLocal[0]+7*s,-17,14];
      const pole=between([s*(.1+.45*seated),fold*.76,1-fold*.67],unit(sub(knee,hip)),ease(f,lock-.72,lock));
      const joint=ik(hip,target,pole,skeleton.thigh,c.shin);
      const pin=f>=lock&&!(extra||lift||k.rootZ||k.rootY);
      legs[id]={hip,hipLocal,s,target,knee:pin?knee:joint.mid,ankle:pin?target:joint.end,
        error:pin?0:joint.error,roll:fold*99,contact:!seated&&fold===0&&!lift,kneeContact:pin};
    }
    return {legs,stride:0};
  }
  // Camera-space coordinates match the draw transform, including mirrored
  // poses. Face and poll always share a normal to the *projected* handle.
  function axeAt(grip,v,dir){
    const {socket,edge,poll,butt,half}=M.axe;
    const axis=[v[0],v[1],0],n=Math.hypot(...axis);
    const normal=n>1e-8?[dir*-v[1]/n,dir*v[0]/n,0]:[0,1,0];
    const at=(x,y)=>add(add(grip,mul(axis,x)),mul(normal,y));
    const centre=at(socket,0),contact=at(socket,edge);
    return {socket:centre,contact,poll:at(socket,-poll),butt:at(-butt,0),normal,
      corners:[at(socket-half,edge),at(socket+half,edge)]};
  }
  // All points share camera space with the grip. Keep the nock on the
  // drawing fingers up to the authored release. Thereafter only the string
  // returns to brace. The projectile takes over the same arrow.
  function bowAt(grip,fingers,b,dir,blade,ready){
    const B=M.bow,aim=b.aim!==undefined,dt=b.q-.55;
    const angle=blade*D;
    // Construct a vertical shooting plane through both hands. The apparent
    // draw shortens in an end-on view without changing the length of the
    // arrow or its string. Let the bow settle after the fingers let go.
    const axis=sub(grip,fingers);
    const side=aim||ready?[axis[0],0,axis[2]]:[dir,0,0];
    const forward=length(side)<1e-6?[dir,0,0]:unit(side);
    const bit=add(mul(forward,cos(angle)),[0,sin(angle),0]);
    const limb=add(mul(forward,-sin(angle)),[0,cos(angle),0]);
    const point=(x,y)=>add(grip,add(mul(bit,x),mul(limb,y)));
    const rest=point(0,-B.rest),brace=point(-B.brace,-B.rest);
    const nock=aim?fingers:brace;
    // Use the same 3D arrow even when viewed end-on. Normalizing only
    // the screen coordinates here would make it flip across the face.
    const shaft=mul(unit(sub(rest,nock)),B.arrow);
    const tip=add(nock,shaft);
    const theta=Math.atan2(shaft[1],dir*shaft[0]);
    const shake=aim&&dt>0?sin(dt*117)*Math.exp(-dt*22)*5:0;
    const string=aim?between(nock,point(-B.brace+shake,-B.rest),ease(dt,0,.046)):brace;
    const local=sub(string,grip),x=dot(local,bit),y=dot(local,limb);
    const bend=clamp((-x-B.brace)/108);
    // Intersect the two fixed-length segments with the flexed limb tips.
    // The upper section is shorter by the arrow rest's offset.
    const limit=B.half-B.rest-1;
    const tipX=clamp(-B.brace-40*bend+shake*.43,x-limit,x+limit);
    const ends=[-1,1].map(s=>{
      const distance=B.half+s*B.rest;
      const h=Math.sqrt(Math.max(0,distance**2-(x-tipX)**2));
      return point(tipX,y+s*h);
    });
    return {ends,rest,nock,tip,theta,bend,string,brace,show:aim&&dt<0};
  }
  function shieldAt(P,arms,b,yaw,dir){
    const grip=P(arms.L.wrist),drop=b.fall===undefined?0:ease(b.fall,5.5,11.3);
    // Local yaw, not a screen-space flip. Front view sees the edge when
    // carried. In guard the face and hand turn towards the opponent.
    const turn=yaw+mix(69+9*b.attack-6*b.coil-23*(b.cover||0),-16+4*b.check,b.guard)*D;
    const side=cos(turn),width=Math.max(.116,Math.abs(side))*(1-drop*.59);
    const tilt=dir*mix((-5+3*b.guard-8*b.attack+7*b.hurt+5*b.flow-4*b.check+13*(b.cover||0))*D,-pi/2,drop);
    const size=width*dir;
    const floor=Math.max(...[[-42,-70],[42,-70],[40,10],[-40,10],[31,55],[-31,55],[17,82],[-17,82],[0,105]]
      .map(([x,y])=>x*size*sin(tilt)+y*cos(tilt)));
    const center=[grip[0]+mix(9*sin(turn),dir*18,drop),Math.min(grip[1]+6,-floor-2),grip[2]+9*side];
    const front=side>=0;
    const block=[center[0]+dir*width*41*cos(tilt)+9*sin(tilt),center[1]-9,center[2]];
    const edge=[block[0],block[1],center[1]-66,center[1]+50];
    return {center,grip,width,tilt,front,block,edge,drop,turn,brace:b.guard};
  }
  // Lowest point of the projected weapon, measured from the grip. The cross
  // guard, axe head and bow tips all touch down at different angles.
  function groundDepth(type,reach,v) {
    const s=v[1],c=Math.abs(v[0])/Math.max(.001,Math.hypot(v[0],v[1]));
    if(type==='bow')return -M.bow.brace*s+M.bow.half*c+4;
    if(type==='spear')return Math.max(-M.lance.butt*s+5*c,reach*s,(reach-52)*s+13*c);
    if(type==='axe'){
      const {socket,edge,half,eye,poll,butt}=M.axe;
      return Math.max(-butt*s+6*c,socket*s+Math.abs(s)*half+edge*c,socket*s+Math.abs(s)*eye+poll*c);
    }
    return Math.max(-23*s+5.75,9*s+22*c,reach*s);
  }
  // The belt is a pivot. For a sheathed weapon the body, tip, both palms and
  // chape are solved in world space; the camera only projects the result.
  function returnSword(a,b,arms,mouth,rest){
    const f=b.stow, pair=M.blades[a.weapon], short=a.weapon==='dagger';
    const key=M.stow,extension=1-ease(f,key.mouth,key.seat);
    const travel=pair.blade*extension, distance=travel+pair.guard;
    const align=ease(f,0,key.mouth),guide=ease(f,0,key.brace),relax=ease(f,key.release,key.last);
    const swing=pulse(f,1,key.mouth,15,28);
    // Swing the chape back as the left palm steadies the locket.
    const pitch=mix(rest,short?.89:.83,swing);
    // Keep the point behind the wearer as the guard comes down. Swing
    // in the plane of the hip, without aiming the chape at the camera.
    const az=(short?.32:.34+Math.max(0,.94-a.width)*.39)*swing;
    const axis=[sin(pitch)*sin(az),cos(pitch),-sin(pitch)*cos(az)];
    const right=arms.R,left=arms.L;
    const hilt=sub(mouth,mul(axis,distance));
    const ready=add(right.wrist,[-8,-24,14]);
    const released=add(right.shoulder,[-13,105,4]);
    const support=add(mouth,mul(axis,11));
    function set(arm,target,pole){
      const chain=ik(arm.shoulder,target,pole,skeleton.upper,skeleton.lower);
      Object.assign(arm,{wrist:chain.end,elbow:chain.mid,error:chain.error,goal:target});
    }
    const lift=pulse(f,0,6,7,key.mouth);
    const toHilt=between(between(right.wrist,ready,lift),hilt,align);
    const toSide=between(toHilt,released,relax);
    toSide[2]+=34*sin(pi*relax);
    set(right,toSide,[-.42,.78,-1.18+1.38*align+.48*pulse(f,16,22,24,29)]);
    set(left,between(left.wrist,support,guide),[.42,.78,-1.18+.73*guide]);
    return {f,axis,travel,inserted:pair.blade-travel,align,guide,relax,
      seated:f>=key.seat,engaged:f>=key.mouth,grip:f>=key.mouth?hilt:right.wrist};
  }
  function solve(p,frame,angle=p.angle,options={}) {
    const a=M.who(p), c=M.clip(p), f=clamp(frame,0,M.period(p)), t=M.phase(p,f);
    const k=M.read(p,f);
    const fk=fkAt(p.action==='walk'||p.action==='run'?p.action:'ready',t);
    const gait=options.gaitPhase??(p.action==='couch'?2*f/c.frames:t);
    const brake=p.action==='couch'&&!options.stationary?
      ease(f,Math.min(c.impact??(c.frames-1)*.55,c.frames-2),c.frames-1):0;
    const h=p.role==='foot'?null:horseAt(options.stationary?'stand':p.action,gait,a,k,options.brace,options.ending,brake);
    const b=actionAt(p,t,k,fk,h,options);
    const falling=p.action==='collapse';
    const custom=falling?collapse(p,t,k,b,h):p.action==='compose'?mixPoses(p,f,k,b,angle):null;
    const body=custom?custom.body:h?add(h.seat,[0,k.rootY*.36-h.speed*(3+2*cos(2*tau*gait)),k.rootZ*.46])
      :[b.go?fk['pelvis'][0]+3.2*sin(t*tau):b.rush?.sway??0,
        b.go?-175+(fk.rootY+830)*.135+b.drop-7:-180+b.drop+b.breath*.47,b.rootZ];
    const {legs,stride}=falling?collapseLegs(p,b,k,custom):legsFor(p,t,k,b,fk,h,body,custom);
    const spine=rotate([0,-skeleton.spine,0],b.lean*D);
    const shoulders=add(body,spine);
    const neck=add(shoulders,rotate([0,-12,1],b.lean*(falling?.98:.55)*D));
    const head=add(neck,rotate([0,-24,3],b.lean*(falling?.98:.31)*D));
    const headTurn=custom?custom.headTurn:k.head+clamp(b.twist*.125,-6,6)+9*(b.glance??0);
    const nod=custom?custom.nod:k.nod+(b.pose?.gaze??(b.lean*.22-8*b.win+3*b.coil-b.hurt*12+14*(b.glance??0)));
    const arms=armsFor(p,t,k,b,fk,h,shoulders,custom,options);
    const pair=M.blades[a.weapon];
    let belt=[a.width*32,-1,-2];
    if(b.stow!==undefined){
      const hold=ease(b.stow,0,M.stow.brace);
      const liftBelt=hold*(10+(8+Math.max(0,a.width-1.12)*35)*pulse(b.stow,15,21,25,31));
      belt=mul(unit([belt[0],-1-liftBelt,-2+hold*21]),length(belt));
    }
    const sheath=add(body,turn(belt,b.pelvicYaw));
    const lengthOfCase=pair?.length??0;
    // A slung scabbard clears the rear calf, including after release.
    const restAngle=a.id==='mira'?.69:a.id==='felix'?.81:.72;
    const lift=b.run||h?1.22:restAngle+(1.15-restAngle)*Math.max(b.attack,.55*b.coil,.83*b.over,.4*b.dodge,
      b.rush?pulse(b.rush.phase,0,.47,.61,1):0);
    const groundAngle=Math.acos(clamp((-8-sheath[1])/Math.max(1,lengthOfCase),0,1));
    const pitch=falling?groundAngle:Math.max(lift,groundAngle);
    const stow=b.stow!==undefined?returnSword(a,b,arms,sheath,pitch):null;
    const sheathEnd=add(sheath,stow?mul(stow.axis,lengthOfCase):rotate([0,lengthOfCase,0],pitch));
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
    const cut=capeCut(a,h);
    const segment=cut.length/10;
    // A stride pumps the hem twice. The outer edge of the cloth trails
    // changes of direction while the clasp stays at the shoulder.
    const ripple=t*tau*(b.go||h?.fast?2:1);
    const relax=falling?1-ease(b.fall,8,14):1;
    for(let i=0;i<=10;i++) {
      const u=i/10, lag=u*.9;
      // The cape settles into the same phase as the return to guard.
      const drag=b.pose?lag*.16*(1-ease(b.q,.79,1)):lag*.16;
      const lagWind=(b.slash||p.action==='thrust')?(b.pose?1.31:.85)*pulse(b.q-drag,.14,.55,.63,1):0;
      const wind=mix(b.flow,lagWind*a.flow,b.slash||p.action==='thrust'?u*.66:0);
      const flutter=a.flow*relax*(.032+.11*Math.abs(wind))*sin(ripple-5*lag);
      const breeze=(a.regiment?.115:.085)*a.flow*(.8+sin(t*tau-u*2.4))*(1-clamp(wind))*u*relax;
      const angle=clamp((h?.fast?.58-.26*h.speed:h?.gait.speed?.48:h?.58:.17)+breeze+wind*(h?.86:1.04)
        +flutter+.25*(1-u),-.05,1.77);
      let center;
      if(!i)center=add(shoulders,rotate([0,-4,-17],falling?b.lean*D:0));
      else{
        const previous=cape[i-1].center,drift=falling?ease(b.fall-u*1.4,6,11.9):0;
        const dx=relax*(1.3*a.flow*sin(t*tau-4*u)-2.8*sin((b.twist+13)*D)*u);
        const reach=Math.sqrt(segment*segment-dx*dx);
        const hang=mix(reach*cos(angle),-2+12*u,drift);
        const dy=Math.min(hang,Math.max(0,-9-previous[1]));
        const dz=-Math.sqrt(Math.max(0,reach*reach-dy*dy));
        center=add(previous,[dx,dy,dz]);
      }
      const half=.5*mix(cut.neck,cut.hem,u);
      const points=[-1,1].map(s=>add(center,turn([s*half,4*u*sin(u*6+s),s*u*8],b.twist*(1-u))));
      cape.push({center,points});
    }
    const yaw=angle*D, P=v=>project(v,yaw);
    const forearm=unit(sub(arms.R.wrist,arms.R.elbow));
    const hand=a.weapon==='bow'?arms.L.wrist:a.weapon==='axe'?
      add(arms.R.wrist,mul(forearm,M.axe.palm)):arms.R.wrist;
    let blade=b.blade+(options.bladeOffset??0);
    if(falling&&a.weapon==='bow'){
      blade=curve(b.fall,[[0,25],[4,11],[6.7,-25],[8,-72],[9.35,-92],[10.2,-88],[11,-90]])+k.blade;
    }else if(falling&&a.weapon!=='axe'){
      const rest=({sword:6.9,dagger:13.4,spear:.4})[a.weapon]??1.7;
      blade+=(rest-1.7)*ease(b.fall,9.25,11.6);
    }
    if(a.weapon==='bow'&&!custom&&b.aim===undefined)blade=25+k.blade;
    const dir=sin(yaw)<-1e-6?-1:1;
    if(a.weapon==='axe'&&!h&&(!custom||falling)){
      // Leave a clear eye line in the three-quarter stance. Bring the
      // weapon in before the shield covers the chest.
      const rest=falling?1-ease(b.fall,0,1.6):1-Math.max(b.attack,b.coil,b.over,b.hurt,b.dodge,b.win);
      const az=wrap(angle/360)*360;
      const front=1-ease(Math.min(az,360-az),0,42),quarter=pulse(az,8,43,48,67);
      blade+=rest*(-front*(16+26*b.guard)+quarter*(20-27*b.guard));
    }
    // Screen-locked mode preserves the measured 2D weapon. A second mode
    // projects the unit axis of a world-space weapon into the camera.
    const projectWeapon=c.depth&&a.weapon!=='bow'&&a.weapon!=='none';
    const azimuth=(-12-b.coil*42+b.attack*7+b.over*29)*D;
    let vector=projectWeapon?project([sin(azimuth)*cos(blade*D),sin(blade*D),cos(azimuth)*cos(blade*D)],yaw)
      :[dir*cos(blade*D),sin(blade*D),0];
    if(stow){
      // Rotate the point under the right hand and back into the locket.
      // Preserve a unit vector in 3D even as it foreshortens on screen.
      const end=P(stow.axis),up=[0,1,0],middle=8;
      const arc=(from,to,k)=>{
        const angle=Math.acos(clamp(dot(from,to),-1,1));
        if(angle<1e-5)return from;
        const step=k*k*(2-k);
        return unit(add(mul(from,sin(angle*(1-step))),mul(to,sin(angle*step))));
      };
      vector=stow.engaged?end:stow.f<middle?arc(vector,up,stow.f/middle)
        :arc(end,up,(M.stow.mouth-stow.f)/(M.stow.mouth-middle));
      blade=Math.atan2(vector[1],dir*vector[0])/D;
    }
    const projected=Math.hypot(vector[0],vector[1]);
    const reach=pair?.reach??{bow:21,axe:M.axe.socket+M.axe.eye,spear:M.lance.reach,none:0}[a.weapon];
    const grip=P(stow?.grip??hand),released=falling&&reach>0&&b.fall>6.7;
    if(falling&&reach){
      const fallProgress=ease(b.fall,6.7,8);
      const slide=curve(b.fall,[[6.7,0],[9.25,23],[10.2,25],[11.4,26]]);
      grip[0]=mix(grip[0],project([-44,-19,82+slide],yaw)[0],fallProgress);
      const bounce=curve(b.fall,[[8,0],[8.36,3],[9.25,0],[9.63,1.4],[10,0]]);
      const floor=-1-groundDepth(a.weapon,reach,vector);
      grip[1]=mix(Math.min(grip[1],floor),floor-bounce,fallProgress**1.6);
    }
    const tip=add(grip,mul(vector,reach));
    const axe=a.weapon==='axe'?axeAt(grip,vector,dir):null;
    const bow=a.weapon==='bow'?bowAt(grip,P(arms.R.wrist),b,dir,blade,p.action==='ready'):null;
    const shield=b.shielded?shieldAt(P,arms,b,yaw,dir):null;
    // A single camera for the entire action, including recovery and airborne phases.
    const safeScale=p.action==='win'?.807:a.weapon==='spear'?.91:1;
    const worldScale=h?(p.role==='horse'?.95:M.lance.riderScale*a.scale):a.scale*safeScale;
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
      horse:h,weapon:{grip,tip,blade,vector,reach,projected,hand,axe,bow,released,stow},shield,sheath,sheathEnd,stride:h?h.gait.speed:stride,handles};
    return result;
  }
  // Rear foot and toe have separate pitch. Keep the heel pinned to the
  // authored ankle. In a kneel the ball of the foot unfolds to the floor.
  function shoePose(pose,leg){
    const {a,yaw,b,horse}=pose,plate=M.outfitOf(a)==='plate';
    const turn=sin(yaw)+leg.s*.235*cos(yaw);
    const side=turn>=0?1:-1,profile=clamp(Math.abs(turn));
    const toeOut=plate?32.9:32;
    const ball=toeOut*.45,tip=toeOut-ball;
    const riding=!!horse&&(b.fall===undefined||b.fall<1.5);
    const ground=-leg.ankle[1]-.85;
    const stride=clamp((ground-15)/26);
    // An extended shin brings the heel down first. Keep the original
    // lift and flex for authored kneels, a dismount and edited key poses.
    const forward=clamp((leg.ankle[2]-leg.knee[2])/44,-1,1);
    let pitch=leg.roll;
    if(!pitch&&!leg.contact&&!riding&&!leg.fold&&b.fall===undefined)
      pitch-=stride*(17*forward-1.5);
    if(pitch>0&&pitch<55&&forward>0&&b.go)pitch-=stride*forward*15;
    if(riding)pitch=-7-3*horse.speed*cos(pose.t*tau*2);
    pitch=clamp(pitch,-21,b.fall===undefined?71:98)*D;
    const down=ball*sin(pitch)+15*cos(pitch);
    const flex=ease(pitch,5*D,37*D)*(plate?.24:.40);
    const limit=Math.asin(clamp((ground-down)/tip,-1,1));
    // Foreshortening changes the projected horizontal extent, not foot height.
    // Project both sole joints from full length before narrowing the toe.
    const stance=leg.contact||riding;
    const anchor=leg.kneeContact&&ground<33&&limit>0;
    const tilt=stance?pitch:anchor?limit:Math.min(limit,pitch*(1-flex));
    const fore=tilt-pitch;
    const width=.47+.53*profile;
    const ankle=pose.P(leg.ankle);
    const x=ball*cos(pitch)-15*sin(pitch),depth=down+tip*sin(tilt);
    const point=(u,v)=>[ankle[0]+width*side*u,ankle[1]+v,ankle[2]];
    const joints=[ankle,point(x,down),point(x+tip*cos(tilt),depth)];
    return {side,profile,pitch,fore,ball,tip,width,riding,joints};
  }

  // Apply once to a fresh solved frame. Keep both grips, the saddle,
  // feet, belt and weapon axis fixed. Limit lift at full arm extension.
  function speak(z,voice){
    if(!voice||z.reduced||z.p.action==='collapse')return;
    const {lift,accent,jaw}=voice;
    if(!lift&&!accent&&!jaw)return;
    const weight=({mira:.86,gareth:1.12,gina:1.04,felix:.72,lucas:1.08})[z.a.id]??1;
    const amplitude=weight*(z.weapon.stow||z.b.pose||z.weapon.bow?.show ? .42 : 1);
    const rise=amplitude*(3.8*lift+1.25*accent);
    const delta=[0,-rise,amplitude*accent*1.65];
    for(const arm of Object.values(z.arms)){
      const pole=sub(arm.elbow,arm.shoulder);
      const proposed=add(arm.shoulder,add(delta,[0,-arm.s*accent*amplitude,0]));
      const axis=sub(proposed,arm.wrist);
      const len=Math.min(length(axis),skeleton.upper+skeleton.lower-.0001);
      arm.shoulder=add(arm.wrist,mul(unit(axis),len));
      arm.elbow=ik(arm.shoulder,arm.wrist,pole,skeleton.upper,skeleton.lower).mid;
    }
    for(const pt of [z.shoulders,z.neck,z.head]){
      pt[1]+=delta[1];pt[2]+=delta[2];
    }
    // Move the collar and hair root with the chest and neck. The rigid
    // translation preserves cloth segment lengths and the hem's clearance.
    for(const row of z.cape){
      for(const pt of [row.center,...row.points]){
        pt[1]+=delta[1];pt[2]+=delta[2];
      }
    }
    const nod=amplitude*(2.65*accent-1.45*lift)+jaw*1.25;
    z.nod+=nod;
    const knot=add(z.head,turn(rotate([0,-20,-20],z.nod*D),z.headTurn));
    const drift=sub(knot,z.tail[0]);
    z.tail=z.tail.map(pt=>add(pt,drift));
    z.jawDrop=jaw*weight;
  }
  // An illustrated hand supplies the projected grip. Keep the authored blade
  // angle, the cutting edge and the arrow identical in the drawing and hit pass.
  function regrip(z,grip,fingers){
    const w=z.weapon;
    return {...w,grip,tip:add(grip,mul(w.vector,w.reach)),
      axe:w.axe&&axeAt(grip,w.vector,z.dir),
      bow:w.bow&&bowAt(grip,fingers,z.b,z.dir,w.blade,z.p.action==='ready')};
  }
  const api={speak,regrip,capeCut,solve,shoePose,strideAt,ik,fkAt,horseAt,gaitTiming,project,rotate,turn,skeleton,math:{pi,tau,D,sin,cos,sub,add,dot,mul,unit,dist,mix,between,length,smooth,ease,pulse}};
  root.ValdiaRig=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
