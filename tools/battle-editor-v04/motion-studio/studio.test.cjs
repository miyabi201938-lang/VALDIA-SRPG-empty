/* node --test tools/battle-editor-v04/motion-studio/studio.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('./model'),R=require('./rig'),P=require('./pixel'),{dist}=R.math;
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,JSON.stringify({a,b}));
test('authored gestures remain articulated in eight directions across characters and mounts',()=>{
 const p=M.project(),s=R.skeleton;
 let count=0;
 for(const id of Object.keys(p.cast))for(const role of Object.keys(M.roles))for(const action of Object.keys(M.actions(role))){
   M.select(p,id,role,action);
   const c=M.clip(p);
   for(const time of [0,.13,.35,.55,.72,.99]){
     for(let angle=0;angle<360;angle+=45){
       const z=R.solve(p,time*M.period(p),angle);
       for(const {shoulder,elbow,wrist} of Object.values(z.arms)){
         near(dist(shoulder,elbow),s.upper);near(dist(elbow,wrist),s.lower);
       }
       for(const {hip,knee,ankle} of Object.values(z.legs)){
         near(dist(hip,knee),s.thigh);near(dist(knee,ankle),s.shin);
       }
       near(dist(z.weapon.grip,z.weapon.tip),z.weapon.reach);
       near(dist(z.body,z.shoulders),s.spine);
       for(let i=1;i<z.tail.length;i++)near(dist(z.tail[i-1],z.tail[i]),9.7,.05);
       for(const point of Object.values(z.handles))assert.ok(z.screen(point).every(Number.isFinite));
       assert.equal(z.c,c);count++;
     }
   }
 }
 assert.ok(count>=5000);M.validate(JSON.parse(JSON.stringify(p)));
});
test('each lead has four different contacts, a suspension phase and no grounded hoof drift',()=>{
 for(const lead of ['R','L']){
  const p=M.project();M.select(p,'lucas','rider','gallop');M.who(p).lead=lead;
  const g=R.gaitTiming('gallop',lead);assert.equal(new Set(Object.values(g.starts)).size,4);
  const started=new Set();let suspended=0,previous;
  for(let i=0;i<=200;i++){
    const z=R.solve(p,(i/200)*M.period(p)),legs=z.horse.legs;
    if(legs.every(l=>!l.step.contact))suspended++;
    for(const l of legs){
      const prior=previous?.find(x=>x.id===l.id);
      if(l.step.contact){
        started.add(l.id);near(l.toe[1],-1);
        if(prior?.step.contact)near(l.toe[2]-prior.toe[2],-g.speed/200);
      }
      near(dist(l.knee,l.fetlock),l.l2);near(dist(l.elbow,l.knee),l.l1);
    }
    previous=legs;
  }
  assert.equal(started.size,4);assert.ok(suspended>0);
 }
});
test('holds, cel insert/delete, and invalid project guards',()=>{
 const p=M.project(),c=M.clip(p);
 const a=Array(c.frames).fill(90);a[2]=165;M.exposures(c,a);
 assert.equal(M.positionAt(c,180),2);assert.equal(M.elapsed(c,3),345);
 const prev=c.impact;
 M.editCel(p,1,'repeat');assert.equal(c.impact,prev+1);
 M.editCel(p,1,'remove');assert.equal(c.impact,prev);
 M.validate(p);const bad=structuredClone(p);M.clip(bad).times[0]=-100;
 assert.throws(()=>M.validate(bad));
});
test('all 14 Mira alternatives preserve alpha and all pixels outside the eye and mouth rectangles',async()=>{
 const source=path.resolve(__dirname,'../../../characters/mira/battle/portraits/face');
 const raw=id=>P.read(fs.readFileSync(path.join(source,id+'.png')));
 const a=await raw('normal');
 const mask=P.regions(a.w,a.h,[[515,555,965,765],[515,824,965,968]]);
 let count=0;
 for(const id of Object.keys(M.expressions).slice(1)){
   if(id==='normal')continue;
   const b=await raw(id),{result}=P.compare(a,b,mask);
   assert.equal(result.localized,true,id);assert.equal(result.alpha,0);count++;
 }
 assert.equal(count,14);
 const wrong=structuredClone(a);wrong.rgba[0]^=1;
 assert.equal(P.compare(a,wrong,mask).result.outside,1);
});

test('the sparring partner has separate armor, artwork and identity from the cast',()=>{
 const p=M.project(),before=structuredClone(p.cast.gareth);
 p.cast.enemy=M.guardModel('enemy','城塞の衛兵','sword');
 M.select(p,'enemy','foot','guard');const a=M.who(p);
 assert.equal(a.visor,true);assert.equal(a.id,'enemy');assert.equal(a.weapon,'sword');
 assert.equal(a.name,'城塞の衛兵');assert.notEqual(a.metal,before.metal);
 a.visor=false;M.clip(p).keys[2]={lean:5};M.validate(p);
 assert.deepEqual(p.cast.gareth,before);
 assert.equal(M.guardModel('horseman','騎兵','cavalry').weapon,'spear');
 a.visor='yes';assert.throws(()=>M.validate(p));
});

test('mounted lance drops from shoulder height and holds reach on the chosen impact cel',()=>{
 const p=M.project();M.select(p,'lucas','rider','charge');
 for(const angle of [67,293])for(const contact of [4,6,8]){
   const c=M.clip(p);c.impact=contact;
   const at=R.solve(p,contact,angle),w=at.weapon;
   assert.ok(w.tip[1]>w.grip[1]+40);
   assert.equal(Math.sign(w.tip[0]-w.grip[0]),angle<180?1:-1);
   near(dist(w.grip,w.tip),364);
   assert.ok(w.reach+M.lance.butt>2.5*191);
   const before=R.solve(p,0,angle).weapon;
   assert.ok(before.tip[1]<before.grip[1]-70);
 }
});
