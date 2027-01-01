const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const M=require('./motion-studio/model'),R=require('./motion-studio/rig'),C=require('./squad-cels');
const actions={gareth:'breaker',gina:'snipe',felix:'lunge'};
const near=(a,b,t=1e-5)=>assert.ok(Math.abs(a-b)<t,a+' / '+b);
function actor(id,action=actions[id]){
  const p=M.project();M.select(p,id,'foot',action);
  p.cast[id].scale=1;return p;
}
function painting(z){return C.fit(z,C.index(z))}
test('all full-body keys are in the shipped transparent sheets, with reachable grip points',()=>{
  for(const [id,rows] of Object.entries(C.pages)){
    const p=actor(id),used=new Set();
    for(let i=0;i<M.clip(p).frames;i++)used.add(C.index(R.solve(p,i,67)));
    assert.deepEqual([...used],Array.from({length:12},(_,i)=>i));
    for(let i=0;i<rows.length;i++){
      const [l,t,r,b,x,y,ratio,u,v]=rows[i];
      assert.ok(l>=0&&t>=0&&r<1536&&b<1024&&r>l&&b>t);
      assert.ok(l<x&&x<r&&t<y&&y<=b&&ratio>0);
      assert.ok(l<u&&u<r&&t<v&&v<b);
      if(i%6===0){
        const bytes=fs.readFileSync(path.join(__dirname,'trial-art',id+String.fromCharCode(65+i/6)+'.webp'));
        assert.equal(bytes.toString('ascii',8,16),'WEBPVP8X');
        assert.ok(bytes[20]&16); // alpha
        assert.equal(bytes.readUIntLE(24,3)+1,1536);
        assert.equal(bytes.readUIntLE(27,3)+1,1024);
      }
    }
  }
});
test('sole registration and rigid weapon geometry survive reverse scrubbing and the hit stop',()=>{
  for(const id of Object.keys(actions)){
    const p=actor(id);
    for(let i=(M.clip(p).frames-1)*5;i>=0;i--){
      const z=R.solve(p,i/5,67),drawn=painting(z),w=drawn.weapon;
      near(R.math.dist(w.grip,w.tip),w.reach);
      if(w.axe){
        near(R.math.dist(w.axe.contact,w.axe.socket),M.axe.edge);
        near(R.math.dist(w.grip,w.axe.socket),M.axe.socket);
      }
      if(w.bow){
        const b=w.bow;
        near(R.math.dist(b.nock,b.tip),M.bow.arrow);
        assert.equal(b.show,i/5<14);
        for(const [k,pt] of b.ends.entries())
          near(R.math.dist(b.string,pt),M.bow.half+(k?1:-1)*M.bow.rest);
      }
      assert.deepEqual(painting(z).weapon,w);
    }
    const impact=M.clip(p).impact,hit=painting(R.solve(p,impact,67));
    if(id==='gareth'){
      near(hit.weapon.axe.contact[1],-312,3);
      const rest=painting(R.solve(p,0,67));
      assert.ok(rest.weapon.axe.poll[0]>39,'the axe clears the eyes');
    }else if(id==='felix'){
      assert.ok(hit.weapon.tip[0]>320&&hit.weapon.tip[1]<-225);
    }else{
      const before=painting(R.solve(p,impact-.00001,67));
      near(R.math.dist(before.weapon.bow.tip,hit.weapon.bow.tip),0,.001);
      assert.equal(hit.drawing.n,5);
    }
  }
});
test('standing shots and both cuts follow the impact marker, with no weapon reset on a follow-up',()=>{
  for(const id of Object.keys(actions))for(const action of ['slash','thrust']){
    const p=actor(id,action),clip=M.clip(p);
    const seen=new Set();
    for(let i=0;i<=80;i++){
      const f=(clip.frames-1)*i/80;
      const z=painting(R.solve(p,f,67)),w=z.weapon;
      seen.add(z.drawing.n);
      near(R.math.dist(w.grip,w.tip),w.reach);
      if(w.bow){
        assert.equal(w.bow.show,f<clip.impact);
        near(R.math.dist(w.bow.nock,w.bow.tip),M.bow.arrow);
        for(const [k,pt] of w.bow.ends.entries())
          near(R.math.dist(w.bow.string,pt),M.bow.half+(k?1:-1)*M.bow.rest);
      }
      if(id==='gareth'&&z.drawing.n===24)assert.ok(w.axe.poll[0]>32);
      if(id==='felix'&&z.drawing.n===25)assert.ok(w.tip[0]<0);
    }
    assert.equal(seen.size,7);
    for(const marker of [clip.impact,clip.impact-1,clip.impact+1]){
      clip.impact=marker;
      const hit=painting(R.solve(p,marker,67));
      if(id==='gina'){
        const before=painting(R.solve(p,marker-.00001,67));
        near(R.math.dist(before.weapon.bow.tip,hit.weapon.bow.tip),0,.001);
        assert.equal(hit.drawing.n,21);
      }else{
        const [x,y]=hit.weapon.axe?.contact??hit.weapon.tip;
        assert.ok(x>265&&x<283&&y< -160&&y> -248);
        assert.equal(hit.drawing.n,27);
      }
    }
  }
});
test('the original rig still owns other views and weapons, the painted ready pose follows speech',()=>{
  for(const id of Object.keys(actions)){
    const p=actor(id,'ready'),z=R.solve(p,1,67),rest=painting(z);
    assert.equal(C.index(R.solve(p,0,90)),-1);
    R.speak(z,{lift:.9,accent:.7,jaw:.75});
    const talking=painting(z);
    assert.equal(talking.drawing.oy,rest.drawing.oy);
    assert.ok(talking.drawing.rise.dy<rest.drawing.rise.dy);
    assert.ok(talking.weapon.grip[1]<rest.weapon.grip[1]);
    z.reduced=true;
    assert.equal(painting(z).drawing.rise,undefined);
    z.a.weapon='none';assert.equal(C.index(z),-1);
  }
  assert.equal(C.index(R.solve(actor('felix','sheathe'),13,67)),-1);
  assert.equal(C.index(R.solve(actor('mira','ready'),0,67)),-1);
});

test('a planted boot holds the floor through both approach beats over different distances',()=>{
  for(const id of ['gareth','felix']){
    const p=actor(id,'ready'),technique=actions[id];
    const run=(phase,distance)=>painting(R.solve(p,phase*12,67,{runIn:{phase,distance,technique}}));
    for(const distance of [130,250,332]){
      const seen=new Set(Array.from({length:51},(_,i)=>run(i/50,distance).drawing.n));
      assert.deepEqual([...seen],[0,12,13,14,15,16,17]);
      for(const [start,end,n] of [[.095,.18,12],[.395,.466,14],[.827,.935,17]]){
        const boot=t=>{
          const {drawing:a,yaw}=run(t,distance);
          assert.equal(a.n,n);
          return distance*R.math.smooth(t)*Math.sin(yaw)-a.ox*a.scale;
        };
        near(boot(start),boot(end),.025);
      }
    }
  }
});

test('all 18 reaction poses play, including a measured point on the bare shield rim',()=>{
  for(const id of Object.keys(actions)){
    const seen=new Set();
    for(const action of ['guard','hurt','dodge']){
      const p=actor(id,action);
      for(let f=0;f<M.clip(p).frames;f++){
        const z=painting(R.solve(p,f,67));
        seen.add(z.drawing.n);
        if(id==='gina')assert.equal(z.weapon.bow.show,false);
        if(id==='gareth'&&action==='guard'&&f===3){
          const [x,y,top,bottom]=z.shield.edge;
          assert.ok(x>120&&x<136&&y< -200&&top<y&&y<bottom);
          assert.ok(z.weapon.axe.contact[0]<x);
        }
      }
    }
    assert.equal(seen.size,7);
  }
});
