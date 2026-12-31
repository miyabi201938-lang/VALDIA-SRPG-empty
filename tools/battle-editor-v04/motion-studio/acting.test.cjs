const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./model'),R=require('./rig'),A=require('./acting');
for(const [id,action] of Object.entries({mira:'cleave',gareth:'breaker',felix:'lunge',lucas:'couch',gina:'snipe'})){
  test('戦闘原画の切り替えと個人設定 '+id,()=>{
    const p=M.project();
    M.select(p,id,action==='couch'?'rider':'foot',action);
    const pose=f=>R.solve(p,f,67),hit=M.clip(p).impact;
    assert.equal(A.beat(pose(0)),0);
    assert.equal(A.beat(pose(hit*.6)),1);
    assert.equal(A.beat(pose(hit)),id==='gina'?1:2);
    assert.equal(A.beat(pose(M.last(p))),0);
    if(id==='gina')assert.equal(A.beat(pose(20)),4);
    const z=pose(hit);
    assert.equal(A.supports(z),true);
    assert.equal(A.supports({...z,angle:292}),true);
    assert.equal(A.supports({...z,angle:180}),false);
    assert.equal(A.supports({...z,k:{...z.k,expr:'victory'}}),false);
    for(const props of [{parts:{'head/1/auto':{}}},{hair:'#001122'},{views:{}},{visor:true}])
      assert.equal(A.supports({...z,a:{...z.a,...props}}),false);
    M.select(p,id,'foot','ready');
    assert.equal(A.beat({...pose(0),tired:true}),4);
    assert.equal(A.beat({...pose(0),tired:true,relief:true}),5);
    M.select(p,id,'foot','hurt');
    assert.equal(A.beat(pose(2)),3);
    M.select(p,id,'foot','collapse');
    assert.equal(A.beat(pose(10)),3);
  });
}

for(const id of Object.keys(M.heights)){
  test('髪の連続性と発声中のまばたき '+id,()=>{
    const p=M.project();
    for(const angle of [67,293]){
      for(const action of ['ready','run']){
        M.select(p,id,'foot',action);
        const period=M.period(p),z=f=>R.solve(p,f,angle);
        assert.ok(Math.abs(A.sweep(z(0))-A.sweep(z(period)))<1e-6);
        for(let f=0;f<period;f+=.25){
          const pose=z(f);
          assert.ok(Math.abs(A.sweep(pose))<1);
          assert.equal(A.sweep({...pose,reduced:true}),0);
          assert.equal(A.sweep({...pose,a:{...pose.a,flow:0}}),0);
          assert.equal(A.sweep({...pose,angle:180}),0);
        }
        if(action==='run')assert.ok(A.sweep(z(0))>.25);
        else{
          const v=z(.75*period);
          for(const vowel of [0,1,2,3]){
            for(const n of [0,1,4,5]){
              assert.deepEqual(A.expression({...v,vowel},n),{lid:2,jaw:vowel});
              assert.deepEqual(A.expression({...v,vowel,b:{...v.b,blink:.43}},n),{lid:1,jaw:vowel});
            }
            for(const n of [2,3])assert.deepEqual(A.expression({...v,vowel},n),{lid:0,jaw:null});
            assert.deepEqual(A.expression({...v,vowel,reduced:true}),{lid:0,jaw:null});
          }
          assert.deepEqual(A.expression(v),{lid:2,jaw:null});
          assert.equal(A.expression({...v,vowel:4}).jaw,null);
        }
      }
    }
  });
}
