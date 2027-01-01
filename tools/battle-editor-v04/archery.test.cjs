/* node --test tools/battle-editor-v04/archery.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('./director-data'),Pack=require('./frame-pack');
const W=require('../battle-presentation-editor/weapon-motion');
const S=require('../battle-presentation-editor/motion-integration'),E=S.create();
const M=require('./motion-studio/model'),R=require('./motion-studio/rig'),{dist}=R.math;
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' / '+b);
const shot=(action='snipe')=>{const p=M.project();M.select(p,'gina','foot',action);return p};

test('each shot pins the string to the fingers, then releases one arrow on the scored frame',()=>{
 for(const action of ['slash','snipe','thrust']){
  const p=shot(action),clip=M.clip(p);
  for(const angle of [0,45,67,90,135,180,225,270,302,315]){
   for(const highAim of [false,true]){
    const base=R.solve(p,0,angle);
    for(let j=0;j<=4*M.last(p);j++){
     const f=j/4,z=R.solve(p,f,angle,{highAim}),{bow}=z.weapon;
     assert.equal(bow.show,f<clip.impact);
     near(dist(bow.tip,bow.nock),M.bow.arrow);
     near(dist(bow.ends[0],bow.string),M.bow.half-M.bow.rest);
     near(dist(bow.ends[1],bow.string),M.bow.half+M.bow.rest);
     if(f<=clip.impact){
      near(dist(bow.nock,z.P(z.arms.R.wrist)),0);
      near(dist(bow.string,bow.nock),0);
      near(dist(bow.rest,bow.nock)+dist(bow.rest,bow.tip),M.bow.arrow);
     }
     if(f===clip.impact){
      assert.ok(bow.bend>.77);
      if(angle===67||angle===302)assert.ok(bow.theta<0&&bow.theta>-.55);
     }
     if(f===clip.impact+1)assert.ok(bow.bend<.06);
     for(const arm of Object.values(z.arms)){
      near(dist(arm.shoulder,arm.elbow),R.skeleton.upper);
      near(dist(arm.elbow,arm.wrist),R.skeleton.lower);
     }
     near(dist(z.legs.L.ankle,base.legs.L.ankle),0);
     if(action!=='snipe')near(dist(z.legs.R.ankle,base.legs.R.ankle),0);
    }
   }
  }
  for(const i of [0,2,M.last(p)]){
   clip.impact=i;
   assert.equal(R.solve(p,i,67).weapon.bow.show,false);
   if(i)assert.equal(R.solve(p,i-.01,67).weapon.bow.show,true);
  }
 }
});
test('snipe: planted left boot, right knee and hips settle before release and recover together',()=>{
 const p=shot(),c=M.clip(p),at=f=>R.solve(p,f,67);
 assert.equal(c.frames,24);
 const a=at(0),b=at(c.impact),z=at(c.frames-1);
 assert.ok(b.body[1]-a.body[1]>60);
 assert.equal(a.legs.R.kneeContact,false);
 assert.equal(z.legs.R.kneeContact,false);
 near(dist(a.body,z.body),0);
 const knee=b.legs.R.knee;
 near(knee[1],-13);
 for(let f=8;f<=17;f+=.25){
  const m=at(f);
  assert.ok(m.legs.R.kneeContact&&m.legs.L.contact);
  near(dist(knee,m.legs.R.knee),0);
  near(dist(b.body,m.body),0);
  assert.ok(m.cape.every(row=>row.points.every(p=>p[1]<0)));
 }
 const item=M.capturePose(p,c.impact-1,'狙い'),src=at(item.frame);
 p.library=[item];M.select(p,'gina','foot','compose');M.stamp(p,0,{base:item});
 const copy=at(0);M.validate(p);
 for(const id of ['R','L']){
  for(const k of ['ankle','knee','hip'])near(dist(copy.legs[id][k],src.legs[id][k]),0);
  for(const k of ['shoulder','elbow','wrist'])near(dist(copy.arms[id][k],src.arms[id][k]),0);
 }
 near(dist(copy.weapon.bow.tip,src.weapon.bow.tip),0);
});
test('the scored release extrapolates through a miss, hits the shield or weapon and mirrors a custom cel',()=>{
 const pos={x:985,y:534,onHorse:false},s={actor:'ally',outcome:'hit'};
 const regular=D.arrowTarget(s,pos),miss=D.arrowTarget({...s,outcome:'miss'},pos);
 assert.ok(miss.y<regular.y-100);
 const guard={...s,outcome:'guard'},shield={x:902,y:324};
 assert.deepEqual(D.arrowTarget(guard,{...pos,shield}),{...shield,block:'shield'});
 const bind=D.arrowTarget(guard,{...pos,tip:{x:808,y:160},hand:{x:910,y:325}});
 assert.equal(bind.block,'weapon');assert.ok(bind.x>808&&bind.x<910);
 const axis=[.44,.41,.65,.38];
 const cast=mirror=>D.placeArrow({x:mirror?980:300,y:534},768,512,
  {arrowRelease:axis,mirror,anchorX:mirror?.55:.45,anchorY:.9});
 const left=cast(false),right=cast(true);
 near(left.x+right.x,1280);near(left.y,right.y);near(left.theta,right.theta);near(left.length,right.length);
 for(const bad of [[.4,.2,.4,.2],[],false,[-1,.5,1,.5],[0,0,0,null],[.2,.2,.4,1.01]]){
  assert.throws(()=>Pack.timing({arrowRelease:bad},24));
 }
 for(const [p,d] of [[left,1],[right,-1]]){
  const end={x:p.x+d*476,y:regular.y};
  const first=D.arrowPath(p,end,d,0),last=D.arrowPath(p,end,d,1);
  near(first.x,p.x);near(first.y,p.y);near(first.theta,p.theta);
  near(last.x,end.x);near(last.y,end.y);
  assert.ok((D.arrowPath(p,end,d,1.24).x-end.x)*d>0);
  assert.ok(Number.isFinite(D.arrowPath({...p,theta:undefined},end,d,.6).theta));
 }
});
test('separated bow cameras hide an interval of flight in both directions at every divider angle',()=>{
 for(const d of [-1,1])for(const angle of [-30,0,15,30]){
  const layout={split:true,...E.splitGeometry({angle,width:1.2})};
  const start={x:640-d*195,y:289,length:132,theta:-.13},end={x:640+d*308,y:317};
  const flight=(f,view=layout)=>D.arrowFlight(start,end,d,f,view,1280,720);
  const first=flight(0),last=flight(1);
  assert.equal(first.side,d===1?'ally':'enemy');
  assert.notEqual(first.side,last.side);
  near(first.path.x,start.x);near(first.path.y,start.y);near(first.path.theta,start.theta);
  near(last.path.x,end.x);near(last.path.y,end.y);
  assert.ok(d*(flight(1.1).path.x-end.x)>0);
  let gap=0,view=0;
  for(let f=0;f<=100;f++){
   const u=f/100,{path,side,sample,trail}=flight(u);
   const border=y=>12.8*(layout.top+(layout.bottom-layout.top)*y/720);
   const inside=(x,y)=>(side==='ally'?1:-1)*(border(y)-x)>0;
   const tail=sample(Math.max(0,u-trail));
   const seen=inside(path.x,path.y)||inside(tail.x,tail.y)||
    inside(path.x-d*start.length*Math.cos(path.theta),path.y-start.length*Math.sin(path.theta));
   if(seen){
    assert.ok(view<2||side===last.side);
    if(side===last.side)view=2;
    else{assert.equal(gap,0);view=1}
   }else gap++;
   const plain=flight(u,{split:false});
   assert.equal(plain.side,null);
   assert.deepEqual(plain.path,D.arrowPath(start,end,d,u));
  }
  assert.ok(gap>=23&&gap<40);
 }
});
test('snipe skill is read only for stationary primary bow attacks, independent of hit or miss',()=>{
 const archer={id:'gina',side:'ally',name:'ジーナ',characterId:'gina',classId:'archer',weaponType:'bow',passiveIds:['snipe'],hp:30,maxHp:30};
 const guard={id:'enemy',side:'enemy',name:'弓兵',characterId:'enemy',classId:'archer',weaponType:'longbow',hp:30,maxHp:30};
 const def={attacker:archer,defender:guard,strike:{hit:true,hpAfter:20},range:3};
 const weapon=(a={},evt={})=>{
  const input={...def,attacker:{...archer,...a},...evt},snapshot=structuredClone(input);
  const c=E.compile(S.fromStrike(input));assert.deepEqual(input,snapshot);
  assert.equal(c.scene.motion.sides.enemy.weapon,'bow');
  assert.equal(c.final.hp.enemy,input.strike.hpAfter);
  return c.segments[0].shooting;
 };
 assert.equal(weapon(),'snipe');
 assert.equal(weapon({passiveIds:[]},{skillId:'snipe'}),'snipe');
 assert.equal(weapon({},{strike:{hit:false,hpAfter:30}}),'snipe');
 assert.equal(weapon({},{strike:{...def.strike,passiveEffects:[{id:'snipe',side:'defender'}]}}),undefined);
 for(const a of [{passiveIds:[]},{classId:'cavalry'},{moved:true},{movedSteps:1},{weaponType:'sword'}])assert.equal(weapon(a),undefined);
 for(const kind of ['先制反撃：','反撃：','追撃：','援護：','範囲：'])assert.equal(weapon({},{kind}),undefined);
 const before=S.fromExchange([{...def,attacker:{...guard,passiveIds:['snipe']},defender:archer,kind:'先制反撃：'},
  {...def,attacker:{...archer,hp:20}}]);
 assert.deepEqual(E.compile(before).segments.map(v=>v.shooting),[undefined,'snipe']);
});
test('the saved snipe cut, variable attack speed and long imported exposures retain their release marks',()=>{
 const scene=D.example(E,'snipe');
 const copy=structuredClone(scene);delete copy.strikes[0].shooting;
 for(const rate of [.5,1,2]){
  scene.motionSpeed.attack=rate;
  const c=E.compile(scene),[first,second,last]=c.segments,t=D.shotWindow(first,rate);
  assert.equal(first.shooting,'snipe');assert.equal(second.shooting,undefined);assert.equal(last.shooting,undefined);
  near(first.release,t.release);assert.ok(t.start<t.aim&&t.aim<t.release&&t.release<t.end);
  assert.deepEqual(c.final,E.compile(copy).final);
  assert.deepEqual(D.studioShot(E,c,'ally',t.aim),{role:'foot',action:'attack',shooting:'snipe'});
  assert.deepEqual(E.normalize(JSON.parse(JSON.stringify(c.scene))),scene);
 }
 assert.throws(()=>E.normalize({...scene,strikes:[{...scene.strikes[0],shooting:'bad'}]}));
 assert.equal(M.maxFrames,32);assert.equal(Pack.MAX,32);
 const p=shot();M.resize(p,32);M.validate(p);assert.throws(()=>M.resize(p,33));assert.throws(()=>M.editCel(p,31,'repeat'));
 const frames=Array.from({length:32},(_,i)=>String(i)),times=frames.map(()=>3000);
 M.exposures(M.clip(p),times);const meta=Pack.timing({durations:times,impact:24},32);
 const track=Pack.track(frames,60,meta);assert.equal(track.duration,96000);
 assert.equal(Pack.at(frames,'attack',71.999,60,meta),'23');
 assert.equal(Pack.at(frames,'attack',72,60,meta),'24');
 assert.equal(Pack.at(frames,'attack',96,60,meta),'31');
 const timing=W.compile(null,{actor:'ally',character:'gina',targetCharacter:'enemy',weapon:'bow',outcome:'hit',previewTracks:{attack:track}});
 assert.ok(timing.customAttack);near(timing.release-timing.ready,72000);near(timing.attack,96000);
 const pack={schema:Pack.SCHEMA,version:1,pose:'attack',facing:'right',frameMs:60,anchorX:.5,anchorY:.93,frames};
 Pack.metadata(pack);assert.throws(()=>Pack.metadata({...pack,frames:frames.concat('32')}));
});

test('kneeling shot holds through flight at every draw speed, then releases the knee',()=>{
 const p=shot(),clip=M.clip(p);
 const pose=(w,t)=>R.solve(p,clip.impact+D.shotRecovery(w,t)*(M.last(p)-clip.impact),67);
 for(const take of ['snipe','showcase','riposte','clutch']){
  const scene=D.example(E,take,new URLSearchParams({ally:'gina'}));
  for(const rate of [.5,1,2]){
   scene.motionSpeed.attack=rate;
   const c=D.extend(E.compile(scene)),s=c.segments.find(s=>s.shooting==='snipe');
   const w=D.shotWindow(s,rate);
   near(w.release,s.release);near(w.impact,s.impact);
   assert.ok(w.end<=s.end-(s.hitStopSeconds||0));
   const start=pose(w,w.release),finish=pose(w,w.end);
   assert.ok(start.legs.R.kneeContact&&!finish.legs.R.kneeContact);
   near(D.shotRecovery(w,w.end),1);
   let prev=-1;
   for(let i=0;i<=48;i++){
    const t=w.release+(w.end-w.release)*i/48;
    const z=pose(w,t),f=D.shotRecovery(w,t);
    assert.ok(f>=prev&&f<=1);prev=f;
    assert.equal(z.weapon.bow.show,false);
    if(t<=s.impact){
     assert.ok(z.b.aim>.99&&z.legs.R.kneeContact);
     near(dist(z.legs.R.knee,start.legs.R.knee),0);
    }
   }
   const landing=pose(w,s.impact);
   assert.ok(landing.legs.R.kneeContact&&landing.b.follow>.99);
   assert.ok(landing.weapon.bow.bend<.03);
   assert.ok(landing.weapon.blade>start.weapon.blade+4);
   const standing=D.shotWindow({...s,shooting:'standing'},rate);
   near(standing.impact,s.impact);
   assert.ok(standing.end<=w.end);
   near(D.shotRecovery(standing,s.impact),.296);
   const custom=D.shotWindow({...s,weaponMotion:{...s.weaponMotion,customAttack:true}},rate);
   near(D.shotRecovery(custom,(custom.end+custom.release)*.5),.5);
  }
 }
});
