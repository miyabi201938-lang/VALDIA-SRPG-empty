/* node --test tools/battle-editor-v04/panorama.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const D=require('./director-data'),P=require('./panorama');
const E=require('../battle-presentation-editor/motion-integration').create();
const make=(take='snipe',ally='gina',opts={})=>{
  const params=new URLSearchParams({ally,...opts}),scene=D.example(E,take,params);
  P.fromQuery(scene,params);
  return D.extend(E.compile(scene));
};
const at=(compiled,s,mt,extra={})=>P.track({compiled,scene:compiled.scene,s,mt,
  pos:{ally:{x:414},enemy:{x:903}},...extra});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);

test('seven landscapes cover all valid terrain names, preserve authored backgrounds and hit times',()=>{
  const ref=make();
  assert.deepEqual(Object.keys(P.floors).sort(),Object.keys(E.terrainNames).sort());
  for(const k of Object.keys(E.terrainNames)){
    const url=P.art(k).split('?')[0],buf=fs.readFileSync(path.join(__dirname,url));
    assert.equal(buf.toString('utf8',8,12),'WEBP');
    const c=make('snipe','gina',{ground:k}),s=c.scene;
    assert.deepEqual(P.terrains(s),[k,k]);
    assert.deepEqual(c.final,ref.final);
    assert.deepEqual(c.segments.map(s=>[s.release,s.impact,s.end]),ref.segments.map(s=>[s.release,s.impact,s.end]));
    assert.ok(P.accepts(s));
    for(const id of ['ally','enemy','common'])assert.ok(!P.accepts(s,{[id]:'custom.png'}));
    P.fromQuery(s,new URLSearchParams('camera=split&ground=invalid&left=prototype&right=constructor'));
    assert.equal(s.layout.mode,'split');assert.ok(P.accepts(s));assert.deepEqual(P.terrains(s),[k,k]);
  }
});

test('winter art covers both banks without changing terrain, camera, strike times or results',()=>{
  assert.deepEqual(Object.keys(P.snowFloors).sort(),Object.keys(P.floors).sort());
  const base=make('snipe','gina',{camera:'split'});
  const timing=c=>c.segments.map(s=>[s.release,s.impact,s.end]);
  for(const key of Object.keys(P.snowFloors)){
    const url=P.art(key,true).split('?')[0],buf=fs.readFileSync(path.join(__dirname,url));
    assert.equal(buf.toString('utf8',0,4),'RIFF');
    assert.equal(buf.toString('utf8',8,12),'WEBP');
    assert.notEqual(url,P.art(key).split('?')[0]);
    for(const weather of ['snow','blizzard','rain']){
      const c=make('snipe','gina',{left:key,right:'forest',weather,camera:'split'});
      assert.equal(c.scene.environment.weather,weather);
      assert.equal(P.winter(c.scene),weather!=='rain');
      assert.deepEqual(P.terrains(c.scene),[key,'forest']);
      assert.deepEqual(c.final,base.final);assert.deepEqual(timing(c),timing(base));
      const s=c.segments[0],t=(s.release+s.impact)*.5;
      assert.deepEqual(panels(c,s,t),panels(base,base.segments[0],t));
      P.fromQuery(c.scene,new URLSearchParams('weather=__proto__'));
      assert.equal(c.scene.environment.weather,weather);
    }
  }
});
test('a failed winter image falls back to the ordinary pair, never mixing seasons',()=>{
  const compiled=make('snipe','gina',{left:'forest',right:'water',weather:'snow'});
  const scene=compiled.scene,s=compiled.segments[0],t=s.release;
  const v={scene,compiled,s,t,mt:E.motionTime(s,t),layout:E.layoutAt(compiled,t),pos:{ally:{x:307},enemy:{x:973}}};
  const left={},right={},layers={left,right,scenery:{},time:'day'};
  const items=new Map([[P.art('forest'),left],[P.art('water'),right],[P.art('forest',true),{}]]);
  const pool={get:id=>items.get(id),failed:id=>id===P.art('water',true)};
  const r=P.prepare(pool,layers,v);
  assert.equal(r.snow,false);assert.deepEqual(r.grounds,['forest','water']);
  assert.equal(r.plate,layers.scenery);
  assert.equal(P.prepare(pool,layers,{...v,backgrounds:{enemy:'custom.jpg'}}),null);
  pool.failed=()=>false;
  assert.equal(P.prepare(pool,layers,v),null);
});

test('the target becomes the next shooter without a camera reset, and rewind is repeatable',()=>{
  const c=make('snipe','gina',{left:'forest',right:'water'});
  assert.deepEqual(P.terrains(c.scene),['forest','water']);
  let last=0;
  for(const s of c.segments){
    const d=s.actor==='ally'?1:-1;
    const shot=t=>at(c,s,s.release+t*(s.impact-s.release));
    near(shot(0).x,last);near(shot(0).shift[s.actor],0);
    for(let i=0;i<=60;i++){
      const p=shot(i/60);
      assert.equal(p.kind,'arrow');assert.ok(d*(p.x-last)>=-1e-6);
      near(p.shift.enemy-p.shift.ally,P.span);last=p.x;
    }
    near(shot(1).shift[s.target],0);
    near(shot(.5).x,P.span/2);near(shot(.03).x+shot(.97).x,P.span);
    assert.deepEqual(shot(.16),shot(.16));
  }
  const cut={...c.segments[1],actor:'ally',target:'enemy'};
  near(at(c,cut,cut.start).x,P.span);near(at(c,cut,cut.release).x,0);
});

test('camera keeps a high arrow out of the HUD and along its true tangent in either direction',()=>{
  for(const d of [-1,1]){
    const a={x:d===1?430:850,y:190,theta:-.326,length:131},b={x:a.x+d*1570,y:152};
    const tip=u=>D.arrowFlight(a,b,d,u,{tracking:true},1280,720).path;
    near(tip(0).theta,a.theta);near(tip(0).x,a.x);near(tip(0).y,a.y);
    near(tip(1).x,b.x);near(tip(1).y,b.y);
    for(let i=1;i<100;i++){
      const u=i/100,p=tip(u);
      assert.ok(p.y>112);near(Math.tan(p.theta),(tip(u+1e-6).y-tip(u-1e-6).y)/(2e-6*1570));
    }
    assert.ok(tip(1.25).y>b.y);
  }
});

test('charge settles on the target, holds through melee, respects reduced motion, scroll and fixed settings',()=>{
  for(const take of ['cavalry','showcase']){
    const c=make(take,'lucas',{left:'water',right:'city'}),s=c.segments[0];
    near(at(c,s,s.start).x,0);near(at(c,s,s.impact).x,P.span);
    near(at(c,s,s.impact).shift[s.actor],0);near(at(c,s,s.impact).shift[s.target],0);
    if(c.segments[1])near(at(c,c.segments[1],c.segments[1].start).x,P.span);
    const mid=(s.start+s.impact)/2;
    for(const m of ['reduced','single','preview'])assert.equal(at(c,s,mid,{[m]:true}).kind,'still');
    const cfg=c.scene.layout.charge;
    const normal=at(c,s,mid);assert.ok(normal.blur>.3);
    cfg.speed=200;assert.ok(at(c,s,mid).x>normal.x);
    cfg.speed=0;assert.equal(at(c,s,mid).kind,'still');
    cfg.speed=100;cfg.scroll=false;assert.equal(at(c,s,mid).blur,0);
    cfg.scroll=true;c.scene.layout.mode='shared';assert.equal(at(c,s,mid).kind,'still');
    const reverse={...s,actor:'enemy',target:'ally'};
    c.scene.layout.mode='auto';near(at(c,reverse,mid).x+normal.x,P.span);
  }
});

test('water line is in world space and ripples stay on the wet side',()=>{
  const view={x:0,grounds:['water','city']};
  near(P.waterAt(view,380),1);
  near(P.waterAt({...view,x:P.span},380),0);
  near(P.waterAt(view,1100),P.waterAt({...view,x:660},440));
  assert.equal(P.waterAt(null,111),0);
});

test('the two banks meet between the horse’s front and hind hooves even in split view',()=>{
  const pan={x:0,lens:{ally:790,enemy:1010},shift:{ally:-18,enemy:0},grounds:['water','road']};
  const v={pos:{ally:{x:400,y:534,onHorse:true}},pan};
  const stand={bundled:true,sheet:'lance',ratio:1,index:0};
  const {surface,feet}=P.footing(v,'ally',null,1,stand);
  assert.deepEqual(feet.map(surface),[1,1,0,0]);
  assert.deepEqual(P.footing(v,'ally',null,1,{...stand,sheet:'ride',index:2}).feet,[]);
  const z={P:p=>p,worldScale:.5,horse:{legs:[{toe:[41,0],step:{contact:true}},{toe:[-75,-24],step:{contact:false}}]}};
  assert.deepEqual(P.footing(v,'ally',z,2,{...stand,bundled:false}).feet,[41]);
  assert.deepEqual(P.footing(v,'ally',z,2,null).feet,[41]);
});

test('a galloping hoof leaves its wake fixed on the ground even while all legs are airborne',()=>{
  const cell={sheet:'ride',index:1,ratio:1,bundled:true};
  for(const camera of ['split','auto']){
    const compiled=make('cavalry','lucas',{left:'water',right:'city',camera});
    const s=compiled.segments[0],scene=compiled.scene;
    const touch=(s.launch-s.start)*.29+s.start;
    function plume(dt){
      const t=touch+dt;
      const v={pos:{ally:{x:380,y:534}},scene,compiled,t,mt:t,s,layout:E.layoutAt(compiled,t)};
      v.pan=P.panels(v,P.track(v));
      const z={f:2+dt*(s.weaponMotion?.moveRate||1)/.046,c:{ms:46}};
      assert.equal(P.hoofbeats({...v,reduced:true},'ally',z,1,cell),null);
      assert.equal(P.hoofbeats(v,'ally',z,1,{...cell,bundled:false}),null);
      const beat=P.hoofbeats(v,'ally',z,1,cell).find(b=>b.id===2);
      return beat&&beat.x+v.pan.shift.ally+(v.pan.lens?.ally??v.pan.x);
    }
    const at=plume(0);assert.ok(Number.isFinite(at));
    for(const age of [.18,.126,.061,.01,.18,0])near(plume(age),at);
  }
});

function panels(c,s,t,extra={}){
  const v={compiled:c,scene:c.scene,s,t,mt:E.motionTime(s,t),layout:E.layoutAt(c,t),
    pos:{ally:{x:307},enemy:{x:973}},...extra};
  return P.panels(v,P.track(v));
}

test('split shots pan both windows on the same painting and keep feet planted on each bank',()=>{
  for(const [left,right] of [['forest','water'],['water','city'],['fort','fort']]){
    const c=make('snipe','gina',{left,right,camera:'split'});
    let prior;
    for(const s of c.segments){
      const first=panels(c,s,s.release),last=panels(c,s,s.impact);
      near(first.shift[s.actor],0);near(last.shift[s.target],0);
      if(prior)assert.deepEqual(first.lens,prior.lens);
      for(const side of ['ally','enemy']){
        const d=s.actor==='ally'?1:-1;
        assert.ok(d*(last.lens[side]-first.lens[side])>50);
      }
      for(let i=0;i<=32;i++){
        const u=i/32,v=panels(c,s,s.release+u*(s.impact-s.release));
        const {lens,shift}=v;
        near(lens.ally+shift.ally,0);near(lens.enemy+shift.enemy,P.span);
        near(v.gap,lens.enemy-lens.ally);near(v.opacity,1);
        assert.ok(lens.ally>=0&&lens.enemy<=P.span);
        const view={...v,grounds:[left,right]};
        near(P.waterAt(view,307+shift.ally,'ally'),+(left==='water'));
        near(P.waterAt(view,973+shift.enemy,'enemy'),+(right==='water'));
        // The concealed distance accounts for the rest of the physical span.
        near(shift.enemy-shift.ally+v.gap,P.span);
      }
      prior=last;
      const fixed=t=>panels(c,s,t,{reduced:true});
      assert.deepEqual(fixed(s.release).lens,fixed(s.impact).lens);
      near(fixed(s.impact).blur,0);
    }
  }
});

test('the rider passes the bank while the defender holds position, then the two views reunite',()=>{
  for(const key of ['cavalry','showcase','clutch']){
    const c=make(key,'lucas',{left:'water',right:'forest',camera:'split'});
    const s=c.segments.find(s=>s.approach==='charge');
    const frame=u=>panels(c,s,s.start+u*(s.launch-s.start));
    const begin=frame(0),middle=frame(.58);
    near(begin.reveal,1);near(begin.opacity,1);
    near(begin.lens.enemy+begin.shift.enemy,P.span);
    assert.ok(begin.center>=50&&begin.center<66);
    for(let i=0;i<=60;i++){
      const p=frame(i/100);
      near(p.opacity,1);near(p.reveal,1);
      near(p.lens.enemy+p.shift.enemy,P.span);
    }
    if(key==='clutch'){
      const prev=c.segments[s.index-1],last=panels(c,prev,prev.impact);
      for(const side of ['ally','enemy']){
        near(begin.shift[side],last.shift[side]);
        near(begin.lens[side],last.lens[side]);
      }
    }
    near(middle.reveal,1);
    assert.ok(middle.lens.ally>begin.lens.ally);
    near(middle.lens.enemy+middle.shift.enemy,P.span);
    assert.ok(middle.center>50&&middle.center<66);
    const hit=panels(c,s,s.impact);
    assert.ok(!hit.lens);near(hit.x,P.span);
    near(hit.shift.ally,0);near(hit.shift.enemy,0);
    const end=s.technique==='couch'?s.impact:s.launch;
    const merging=panels(c,s,end-.015);
    assert.ok(merging.opacity<.01&&merging.blur<.01);
  }
});

test('bow → close counter → bow → charge keeps both riders and terrain continuous across cuts',()=>{
  for(const key of ['clutch','riposte']){
    const c=make(key,'lucas',{left:'road',right:'water'});
    const [arrow,check,second,ride]=c.segments;
    const sample=(s,t)=>at(c,s,E.motionTime(s,t),{t});
    const xyz=view=>[view.x,view.shift.ally,view.shift.enemy];
    for(const [i,s] of c.segments.entries()){
      const prior=c.segments[i-1];
      if(prior){
        const from=xyz(sample(prior,prior.end)),to=xyz(sample(s,prior.end));
        from.forEach((x,j)=>near(x,to[j]));
      }
      // Seeking to any strike must leave both actors on their authored marks.
      const v=sample(s,s.impact);
      near(v.shift[s.target],0);
      if(s.style==='melee')near(v.shift[s.actor],0);
      assert.deepEqual(xyz(sample(s,s.impact+s.hitStopSeconds)),xyz(v));
    }
    near(sample(check,check.start).x,sample(arrow,arrow.impact).x);
    near(sample(check,check.impact).x,P.span/2);
    near(sample(second,second.release).x,P.span);
    near(sample(ride,ride.start).shift.ally,0);
    near(sample(ride,ride.start).x,sample(second,second.impact).x);
    let previous;
    const readings=[];
    for(let t=arrow.impact;t<ride.impact;t+=1/60){
      const s=c.segments.find(q=>q.end>t),view=xyz(sample(s,t));
      if(previous)for(const [i,x] of view.entries())
        assert.ok(Math.abs(x-previous[i])<66,key+' '+t+' component '+i);
      previous=view;readings.push({t,s,view});
    }
    for(const {s,t,view} of readings.reverse())assert.deepEqual(xyz(sample(s,t)),view);
  }
});
