const test=require('node:test'),assert=require('node:assert/strict');
const K=require('./kit'),R=require('./rig'),M=require('./model');
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≉ '+y);
test('Unit costumes never replace edited colours, uniforms or custom turnarounds',()=>{
  const p=M.project();
  for(const a of Object.values(p.cast)){
    assert.ok(K.supports(a));
    for(const change of [{metal:'#abc123'},{cloth:'#012345'},{gold:'#776655'},{visor:true},{uniform:'helm'},{views:[]},
      {outfit:M.outfitOf(a)==='plate'?'advisor':'plate'}])assert.ok(!K.supports({...a,...change}));
    assert(!K.forActor(a)); // Before decoding or without a browser the vector drawing is used.
  }
  assert(!K.supports(M.guardModel('guard','守備兵','sword')));
  assert(!K.supports({id:'constructor'}));
});
test('The front of the archer’s tunic does not flip on the zero crossing',()=>{
  const view=n=>K.view({yaw:n*Math.PI/180,b:{twist:0}});
  assert.equal(view(180).index,-1);
  for(const t of [-1,0,1,360])assert.deepEqual([view(t).side,view(t).index],[1,0]);
  for(const t of [45,90]){
    assert.equal(view(t).index,view(360-t).index);
    assert.equal(view(t).side,-view(360-t).side);
  }
});
test('Forearm and tibia registration at every pose, both sides, every camera direction',()=>{
  const p=M.project();
  let count=0;
  for(const [id,action] of Object.entries({mira:'cleave',gina:'snipe',gareth:'breaker',felix:'lunge',lucas:'couch'})){
    M.select(p,id,action==='couch'?'rider':'foot',action);
    const views=new Set();
    for(const angle of [0,45,67,90,135,180,225,270,315])for(let t=0;t<=M.last(p);t++){
      const z=R.solve(p,t,angle);
      if(angle===67)views.add(K.view(z).index);
      for(const side of ['L','R']){
        const a=z.arms[side],l=z.legs[side];
        for(const [n,head,tip] of [[1,a.elbow,a.wrist],[2,l.knee,l.ankle]]){
          const pin=K.pins[id][n],A=z.P(head),B=z.P(tip);
          const f=K.fit(pin,A,B,32*z.a.width,z.dir);
          if(!f)continue;
          count++;
          const x=(pin[2]-pin[0])*f.w,y=(pin[3]-pin[1])*f.h;
          close(A[0]+x*Math.cos(f.angle)-y*Math.sin(f.angle),B[0]);
          close(A[1]+x*Math.sin(f.angle)+y*Math.cos(f.angle),B[1]);
        }
      }
    }
    assert(!views.has(-1));assert(views.size>1);
  }
  assert.ok(count>4200);
  assert.equal(K.fit(K.pins.mira[1],[1,2],[1,2],31,1),undefined);
});
