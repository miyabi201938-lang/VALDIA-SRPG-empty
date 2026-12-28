const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('./model'),R=require('./rig');
const {dist,dot,sub,between}=R.math;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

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
          else near(dist(grip,z.P(z.arms.R.wrist)),0);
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
