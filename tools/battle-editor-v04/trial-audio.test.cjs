const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('./anime-pack'),T=require('./dialogue-track'),bundle=require('./trial-audio'),D=require('./director-data');
const read=async(name,json)=>{
  const data=fs.readFileSync(path.join(__dirname,'trial-audio',name));
  if(json)return JSON.parse(data.toString('utf8'));
  return new Uint8Array(data);
};
test('the shipped readings match full lines, both horse endings and all MP3 boundaries',async()=>{
  const pack=A.media();
  await bundle.populate(pack,read,A,T);
  assert.equal(pack.voices.size,114);
  for(const id of ['gareth','gina','felix']){
    const rows=D.library(id,{});
    assert.equal(rows.length,38);
    for(const row of rows){
      const clip=pack.voices.get(T.key(id,row.text));
      assert.equal(clip.person,id);assert.equal(clip.provider,'sound');
      assert.equal(clip.text,row.text);
    }
  }
  assert.deepEqual([...pack.calls.keys()],['joy','grief']);
  const files=[...pack.voices.values(),...pack.calls.values()];
  assert.equal(new Set(files.map(v=>v.hash)).size,116);
  for(const clip of files){
    assert.equal(clip.builtin,true);
    assert.ok(Buffer.from(clip.data.subarray(0,3)).toString()==='ID3'||clip.data[0]===255);
  }
});
test('one failed download keeps other speakers and a personal voice intact',async()=>{
  const pack=A.media(),key=T.key('gina',D.readings17.gina[0].text),mine={custom:true};
  pack.voices.set(key,mine);
  await assert.rejects(bundle.populate(pack,async(name,json)=>{
    const bytes=await read(name,json);
    if(name==='felix.bin')bytes[bytes.length-1]^=1;
    return bytes;
  },A,T),/1組/);
  assert.equal(pack.voices.size,76);assert.equal(pack.calls.size,2);
  assert.equal(pack.voices.get(key),mine);
  assert.equal([...pack.voices.values()].some(v=>v.person==='felix'),false);
  await bundle.populate(pack,read,A,T);
  assert.equal(pack.voices.size,114);assert.equal(pack.voices.get(key),mine);
});
