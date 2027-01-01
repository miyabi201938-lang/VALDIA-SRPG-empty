const test=require('node:test'),assert=require('node:assert/strict');
const {panels,supports}=require('./tack');
const {figures}=require('./trial-art/index.json');
test('neutral horse tack stays inside the 30 built-in rider frames',()=>{
  let count=0;
  for(const [sheet,rows] of Object.entries(panels)){
    assert.ok(supports(sheet));
    assert.equal(rows.length,figures[sheet].length);
    for(const [i,row] of rows.entries()){
      const [left,top,w,h]=figures[sheet][i].box;
      for(let j=0;j<row.length;j+=4){
        const [x,y,hw,hh]=row.slice(j,j+4);
        if(!hw)continue;
        assert.ok(x-hw-3>left&&y-hh-5>top);
        assert.ok(x+hw+3<left+w&&y+hh+5<top+h);
      }
      count++;
    }
  }
  assert.equal(count,30);
  assert.ok(!supports('miraFall')&&!supports('knightArt')&&!supports('constructor'));
});
