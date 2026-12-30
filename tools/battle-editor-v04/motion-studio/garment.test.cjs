const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./model'),R=require('./rig'),{dist}=R.math;
require('./draw');
require('./human');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
const actors=['mira','gina','felix','gareth','lucas'];
test('each clasp and hem stay connected by ten fixed lengths, in every camera direction',()=>{
  const p=M.project();
  for(const id of actors)for(const move of ['ready','collapse','run',M.signature(p.cast[id].weapon,id==='lucas'?'rider':'foot')]){
    const rider=id==='lucas'&&['collapse','couch'].includes(move);
    M.select(p,id,rider?'rider':'foot',move);
    for(let i=0;i<=M.period(p);i+=.5){
      const z=R.solve(p,i,(67+i*45)%360);
      for(let j=1;j<=10;j++){
        near(dist(z.cape[j].center,z.cape[j-1].center),rider?16.3:22.6);
        assert.ok(z.cape[j].center[1]<=-8.99);
      }
      for(const row of ValdiaHuman.capeRows(z))for(const [x,y] of row)assert(Number.isFinite(x)&&y<=-2);
    }
  }
});
test('walk, run, idle and gallop loops close on both garment borders and on the sole joints',()=>{
  const p=M.project();
  for(const id of actors)for(const move of ['idle','walk','run','gallop']){
    M.select(p,id,move==='gallop'?'rider':'foot',move);
    const start=R.solve(p,0,67),end=R.solve(p,M.period(p),67);
    const a=ValdiaHuman.capeRows(start),b=ValdiaHuman.capeRows(end);
    for(let i=0;i<a.length;i++)for(const j of [0,1])near(dist(a[i][j],b[i][j]),0);
    for(const id of ['R','L']){
      const get=z=>R.shoePose(z,z.legs[id]).joints;
      for(let i=0;i<3;i++)near(dist(get(start)[i],get(end)[i]),0);
    }
  }
});
test('grounded and kneeling soles stay level with the floor while running feet separate',()=>{
  const p=M.project();
  for(const id of actors)for(const move of ['walk','run','collapse',M.signature(p.cast[id].weapon,id==='lucas'?'rider':'foot')]){
    const rider=id==='lucas'&&['collapse','couch'].includes(move);
    M.select(p,id,rider?'rider':'foot',move);
    let air=0,contacts=0;
    for(let f=0;f<=M.period(p);f+=.125){
      const z=R.solve(p,f,67);
      for(const leg of Object.values(z.legs)){
        const pose=R.shoePose(z,leg),[,ball,toe]=pose.joints;
        assert.ok(ball[1]<=0&&toe[1]<=0,JSON.stringify({id,move,f,ball,toe}));
        if(leg.contact&&leg.error<.001){
          contacts++;
          near(ball[1],-1);near(toe[1],-1);
        }
        if(leg.kneeContact&&move==='snipe'){near(toe[1],-.85);assert(pose.fore<0)}
        if(toe[1]<-9&&Math.abs(pose.fore)>.02)air++;
      }
    }
    if(move==='run'||move==='walk')assert(air&&contacts);
  }
});
