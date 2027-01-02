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
    assert.ok(!P.accepts(s));assert.deepEqual(P.terrains(s),[k,k]);
  }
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
