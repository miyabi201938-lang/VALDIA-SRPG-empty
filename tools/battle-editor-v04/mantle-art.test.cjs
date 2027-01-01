const test=require('node:test'),assert=require('node:assert/strict');
const {fields,folds,dress,band,dye}=require('./mantle-art');
const {pages}=require('./squad-cels');
const {panels}=require('./tack'),{figures}=require('./trial-art/index.json');

test('mantle coordinates refer only to the 84 supplied squad paintings and 30 mounted cuts',()=>{
  let count=0;
  for(const [id,rows] of Object.entries(pages)){
    for(const [n,[l,t,r,b]] of rows.entries()){
      const boxes=fields[id+String.fromCharCode(65+Math.floor(n/6))][n%6];
      assert.ok(boxes.length>=3);
      for(let j=0;j<boxes.length;j+=4){
        const [right,top,bottom,left=0]=boxes.slice(j,j+4);
        assert.ok(0<=left&&left<right&&top>=0&&bottom>top);
        assert.ok(left*2<=r-l&&top*2<=b-t);
      }
      count++;
    }
  }
  assert.equal(count,84);
  assert.deepEqual(Object.keys(folds).sort(),Object.keys(panels).sort());
  for(const [k,rows] of Object.entries(folds)){
    assert.equal(rows.length,6);
    for(const [i,line] of rows.entries()){
      assert.equal(line.length%2,0);
      const [,,w,h]=figures[k][i].box;
      assert.ok(line.every((n,i)=>n>=0&&2*n<(i%2?h:w)));
      assert.ok(band(w,h,line).some(Boolean));
      count++;
    }
  }
  assert.equal(count,114);
  const other={};
  for(const id of ['miraFall','custom','knightArt','constructor','__proto__'])assert.equal(dress(id,other),other);
});

test('the cloth material preserves transparency, overlap colours, ink and the neighbouring clasp',()=>{
  const w=90,h=24,data=new Uint8ClampedArray(4*w*h);
  const colour=(x,y)=>Array.from(data.slice((y*w+x)*4,(y*w+x+1)*4));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    data.set(x===30||x===70?[252,185,44,211]:x<3?[0,0,0,0]:y<10?[47,30,55,254]:[139,15,49,250],4*(y*w+x));
  }
  const original=data.slice();
  dye({data,width:w,height:h},band(w,h,[15,0,15,11]));
  assert.deepEqual(colour(70,18),[252,185,44,211]);
  assert.deepEqual(colour(25,6),[47,30,55,254]);
  assert.deepEqual(colour(35,19),[139,15,49,250]);
  assert.ok(colour(30,5)[0]<72&&colour(30,18)[0]>80&&colour(30,18)[1]<44);
  for(let i=3;i<data.length;i+=4)assert.equal(data[i],original[i]);
});

