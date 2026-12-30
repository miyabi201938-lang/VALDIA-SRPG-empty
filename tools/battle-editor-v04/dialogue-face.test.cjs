const test=require('node:test'),assert=require('node:assert/strict');
const Face=require('./dialogue-face');
test('one portrait reacts to the line, not to the attacker on screen',()=>{
  for(const action of ['attack','critical','counter','followup','guard','evade'])assert.equal(Face.pick({action}),0);
  assert.equal(Face.pick({action:'victory'}),1);
  for(const portraitExpression of ['hurt','lowhp','fatiguelight','fatiguemedium','fatigueheavy']){
    assert.equal(Face.pick({action:'attack',portraitExpression}),2);
  }
  assert.equal(Face.pick({action:'brace'}),-1);
  assert.equal(Face.pick({action:'attack',portraitExpression:'normal'}),-1);
  assert.equal(Face.pick(null),-1);
});
test('hit recovers the eyelids, defeat lets the mouth settle, reduced motion holds the drawing',()=>{
  for(const portraitExpression of [undefined,'hurt']){
    const hit={action:'hit',portraitExpression};
    assert.equal(Face.pick(hit,.31),3);
    assert.equal(Face.pick(hit,.32),2);
    assert.equal(Face.pick(hit,.6,true),3);
  }
  assert.deepEqual(Face.cells({action:'defeat'},.6,null),{eyes:3,lips:-1});
  assert.deepEqual(Face.cells({action:'defeat'},.6,0,true),{eyes:3,lips:3});
});
test('a speech rest differs from a subtitle with no keys and never changes eyebrows',()=>{
  const line={action:'attack',portraitExpression:'lowhp'};
  assert.deepEqual([null,0,1,2,3,0].map(s=>Face.cells(line,.1,s).lips),[2,-1,0,2,3,-1]);
  assert.deepEqual([0,1,2,3].map(s=>Face.cells(line,.1,s).eyes),[2,2,2,2]);
  assert.deepEqual(Face.cells({action:'victory'},.95,0),{eyes:1,lips:1});
});
