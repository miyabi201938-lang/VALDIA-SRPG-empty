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
