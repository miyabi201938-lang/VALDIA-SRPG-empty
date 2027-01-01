const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('./model'),R=require('./rig');
const {dist,dot,sub,between}=R.math;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('blade, point and mouth stay paired throughout sheathing',()=>{
  const width=(profile,x)=>{
    const i=profile.findIndex(([u])=>u>=x);
    if(!i)return profile[0][1];
    const [l,w]=profile[i-1],[r,v]=profile[i];
    return w+(v-w)*(x-l)/(r-l);
  };
  for(const key of ['sword','dagger','service']){
    const p=M.blades[key];
    near(p.blade+p.guard,p.reach);
    near(p.length,p.blade+p.cap);
    near(p.edge.at(-1)[1],0);
    near(p.shell.at(-1)[0],p.length);
    for(let x=0;x<=p.blade;x++){
      near(width(p.cavity,x)-width(p.edge,x),.9);
      near(width(p.shell,x)-width(p.cavity,x),2.1);
      // A blade withdrawn by d exposes section x+d at scabbard depth x.
      for(let d=0;d<=p.blade-x;d++){
        assert.ok(width(p.edge,x+d)<width(p.cavity,x));
      }
    }
  }
});

test('the belt stays on the pelvis with a rigid case when the sword is dropped',()=>{
  const p=M.project();
  for(const id of ['mira','felix']){
    const actor=p.cast[id],pair=M.blades[actor.weapon];
    for(const action of Object.keys(M.actions('foot'))){
      if(!M.accepts(action,actor.weapon))continue;
      M.select(p,id,'foot',action);
      for(let yaw=0;yaw<360;yaw+=45)for(let f=0;f<=M.last(p);f+=.5){
        const {body,weapon,sheath,sheathEnd}=R.solve(p,f,yaw);
        near(dist(sheath,sheathEnd),pair.length);
        near(dist(body,sheath),Math.hypot(actor.width*32,1,2));
        near(weapon.reach,pair.reach);
        // The third component is camera depth. During insertion the
        // scabbard fixes it, even with the ordinary 2D weapon setting.
        near(dist(weapon.grip.slice(0,2),weapon.tip.slice(0,2)),weapon.projected*pair.reach);
        near(dist(weapon.grip,weapon.tip),pair.reach);
        assert.ok(sheathEnd[1]<=-8+1e-6);
      }
    }
  }
});

test('the iron shield rests at the left hip, braces in front and returns after one impact',()=>{
  const p=M.project();
  for(const action of ['idle','ready','walk','run','slash','thrust','hurt','dodge','win']){
    M.select(p,'gareth','foot',action);
    for(let f=0;f<=M.last(p);f+=.25){
      const z=R.solve(p,f,0),a=z.arms.L,h=z.shield;
      near(h.brace,0);
      assert.ok(a.wrist[0]>a.shoulder[0]+18);
      assert.ok(a.wrist[1]>a.shoulder[1]+75);
      assert.ok(a.wrist[2]-a.shoulder[2]<28);
      assert.ok(h.width<.49);
    }
  }
  M.select(p,'gareth','foot','guard');
  const z=f=>R.solve(p,f,0),held=z(3);
  near(held.shield.brace,1);
  assert.ok(held.shield.width>.92&&Math.abs(held.shield.center[0])<14);
  assert.ok(held.shield.center[1]-70>held.head[1]);
  assert.ok(held.arms.L.wrist[2]>held.arms.L.shoulder[2]+70);
  assert.ok(z(4).arms.L.wrist[2]<held.arms.L.wrist[2]-7);
  near(dist(z(0).shield.grip,z(9).shield.grip),0);
  for(let f=.1;f<=9;f+=.1)assert.ok(dist(z(f).shield.grip,z(f-.1).shield.grip)<10);
});

test('the single axe edge stays centred and perpendicular to the projected shaft, even on release',()=>{
  const p=M.project(),g=M.axe;
  let samples=0;
  for(const action of Object.keys(M.actions('foot'))){
    M.select(p,'gareth','foot',action);
    for(const depth of [false,true]){
      M.clip(p).depth=depth;
      for(let yaw=0;yaw<360;yaw+=45){
        for(let frame=0;frame<=M.period(p);frame+=.5){
          const z=R.solve(p,frame,yaw);
          const {grip,projected,axe}=z.weapon;
          const {butt,contact,socket,poll,corners:[lo,hi]}=axe;
          const shaft=sub(socket,butt),normal=sub(contact,socket);
          near(dot(shaft,normal),0);near(dot(sub(hi,lo),normal),0);
          near(dist(grip,socket),g.socket*projected);near(dist(grip,butt),g.butt*projected);
          near(dist(contact,poll),g.edge+g.poll);near(dist(contact,socket),g.edge);
          near(dist(lo,hi),2*g.half*projected);near(dist(between(lo,hi,.5),contact),0);
          if(action==='collapse')assert.ok([grip,lo,hi,poll,butt].every(v=>v[1]<=0));
          else{
            near(dist(grip,z.P(z.weapon.hand)),0);
            near(dist(z.weapon.hand,z.arms.R.wrist),g.palm);
            near(dist(z.weapon.hand,z.arms.R.elbow),g.palm+R.skeleton.lower);
          }
          const {grip:left,width,tilt,center}=z.shield;
          near(dist(left,z.P(z.arms.L.wrist)),0);
          for(const [x,y] of [[42,-70],[40,10],[31,55],[17,82],[0,105]]){
            assert.ok(center[1]+y*Math.cos(tilt)+x*width*Math.abs(Math.sin(tilt))<0);
          }
          samples++;
        }
      }
    }
  }
  assert.ok(samples>=4200);assert.ok(g.socket>3*g.butt);
});
test('the right forearm leads the grip without elbow reversal, including parries and release',()=>{
  const p=M.project();
  for(const action of Object.keys(M.actions('foot'))){
    M.select(p,'gareth','foot',action);
    for(const parry of ['slash','thrust','breaker'].includes(action)?[false,true]:[false]){
      for(const yaw of [67,90,302]){
        let previous;
        for(let j=0;j<=20*M.period(p);j++){
          const z=R.solve(p,j/20,yaw,{parry}),{weapon:w,P,dir}=z;
          const {shoulder,elbow,wrist}=z.arms.R;
          near(dist(shoulder,elbow),R.skeleton.upper);
          near(dist(elbow,wrist),R.skeleton.lower);
          near(dist(wrist,w.hand),M.axe.palm);
          assert.equal(w.released,action==='collapse'&&j>134);
          if(w.released){
            if(j>=160)assert.ok(dist(w.grip,P(w.hand))>20);
            continue;
          }
          near(dist(w.grip,P(w.hand)),0);
          const pitch=([x,y])=>Math.atan2(y,x*dir)/R.math.D;
          const arm=pitch(sub(P(wrist),P(elbow))),shaft=pitch(w.vector);
          const bend=pitch(sub(P(elbow),P(shoulder)))-arm;
          assert.ok(arm-shaft>44&&arm-shaft<110,action+' wrist '+(arm-shaft));
          assert.ok(bend>0&&bend<160,action+' elbow '+bend);
          if(previous)assert.ok(dist(previous,w.hand)<8,action+' step');
          previous=w.hand;
        }
      }
    }
  }
});

test('an authored Gareth pose keeps the same wrist, elbow and cutting edge when recalled',()=>{
  const p=M.project();
  for(const [action,f] of [['ready',0],['guard',3],['slash',3],['slash',6],['slash',8],['thrust',5]]){
    for(const angle of [0,45,67,90,135,180,225,270,302,315]){
      M.select(p,'gareth','foot',action);
      const z=R.solve(p,f,angle),base=M.capturePose(p,f,'斧');
      M.select(p,'gareth','foot','compose');
      M.stamp(p,0,{base});
      const key=R.solve(p,0,angle);
      for(const joint of ['shoulder','elbow','wrist'])near(dist(z.arms.R[joint],key.arms.R[joint]),0);
      near(dist(z.weapon.grip,key.weapon.grip),0);
      near(dist(z.weapon.axe.contact,key.weapon.axe.contact),0);
    }
  }
});

test('all reference sheets retain their PNG alpha, matching scale and mobile profile defaults',()=>{
  const p=M.project(),{gareth,gina,felix}=p.cast;
  const chin={gareth:81,lucas:102,mira:100,felix:95,gina:100};
  for(const [id,cm] of Object.entries(M.heights)){
    const b=fs.readFileSync(path.resolve(__dirname,'../trial-art/views',id+'.png'));
    assert.equal(b.toString('ascii',1,4),'PNG');assert.equal(b[25],6);
    assert.equal(b.readUInt32BE(16),1536);assert.equal(b.readUInt32BE(20),1024);
    const [crown,sole,...other]=M.viewMarks[id];
    assert.equal(other.length,7);assert.ok(other.every(v=>Math.abs(v-sole)<8));
    const ratio=(sole-crown)/(chin[id]-crown);
    assert.ok(ratio>=7&&ratio<=8);near(p.cast[id].scale*178,cm);
  }
  assert.ok(M.headScale(gareth)*gareth.scale>M.headScale(gina)*gina.scale);
  assert.equal(gina.style,'bob');assert.equal(M.outfitOf(gina),'archer');
  assert.equal(M.outfitOf(felix),'advisor');
  assert.equal(M.shieldOf(gareth),'iron');
  assert.equal(M.shieldOf(M.guardModel('guard','歩哨','sword')),'none');
  M.select(p,'gareth','rider','charge');assert.equal(R.solve(p,0).shield,null);
  M.select(p,'gina','foot','ready');gina.shield='iron';assert.equal(R.solve(p,0).shield,null);
  const k=M.headScale(gina);gina.headSize=1.08;near(M.headScale(gina),k*1.08);
  M.validate(structuredClone(p));
  for(const [field,value] of [['headSize',0],['headSize',1.16],['outfit','unknown'],['shield','__proto__']]){
    const bad=structuredClone(p);bad.cast.gina[field]=value;
    assert.throws(()=>M.validate(bad));
  }
});
