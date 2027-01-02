/* 第17小隊の試聴用音源。少数のリクエストで取得し、話者と台詞ごとに
 * 独立した MP3 として照合する。取込ファイルから URL は作らない。 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaTrialAudio=api;
})(globalThis,function(root){
  'use strict';
  // Complete preview libraries, including the existing shared readings.
  const counts={mira:107,lucas:53,gareth:42,gina:42,felix:42,serena:2};
  const speakers=Object.keys(counts);
  const revision='20270101-19';
  const url=name=>new URL('trial-audio/'+name+'?v='+revision,document.baseURI);
  function check(ok){
    if(!ok)throw Error('同梱の試聴ファイルを確認できません。');
  }
  async function get(name,json=false){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
    try{
      const r=await fetch(url(name),{signal:controller.signal});
      check(r.ok);
      return json?await r.json():new Uint8Array(await r.arrayBuffer());
    }finally{clearTimeout(timer)}
  }
  // The source files store complete MP3 streams consecutively. Using slices
  // keeps the decoder independent of adjacent ID3 headers and encoder delays.
  async function group(pack,id,rows,read,A,track,first=false){
    const horse=id==='serena',target=horse?pack.calls:pack.voices;
    check(speakers.includes(id)&&Array.isArray(rows)&&rows.length===(first?12:counts[id]));
    const known=new Set();
    let offset=0;
    const missing=[];
    for(const row of rows){
      const {call,text,bytes,sha256}=row;
      if(horse)check(['joy','grief'].includes(call));
      else check(typeof text==='string'&&text.trim()&&text.length<300);
      const key=horse?call:track.key(id,text);
      check(!known.has(key)&&Number.isInteger(bytes)&&bytes>0&&bytes<=1024*1024&&/^[a-f0-9]{64}$/.test(sha256));
      known.add(key);
      if(!target.has(key))missing.push({key,text,call,offset,bytes,sha256});
      offset+=bytes;
    }
    if(!missing.length)return;
    const file=await read(id+(first?'-first':'')+'.bin');
    check(file.length===offset);
    const decoded=await Promise.all(missing.map(async({key,text,call,offset,bytes,sha256})=>{
      const data=file.subarray(offset,offset+bytes);
      check(await A.hash(data)===sha256);
      const record=horse?{horse:call}:{person:id,text,provider:'sound'};
      return [key,{...record,data,hash:sha256,builtin:true}];
    }));
    for(const [key,record] of decoded)target.set(key,record);
  }
  async function populate(pack,read,A,track){
    const {version,actors,first}=await read('index.json',true);check(version===1&&actors);
    const jobs=await Promise.allSettled(speakers.map(id=>group(pack,id,actors[id],read,A,track)));
    for(const [key,clip] of pack.voices){
      if(!clip.builtin)continue;
      const was=first?.[clip.person]?.find(r=>r.text===clip.text);
      if(was&&was.sha256!==clip.hash)clip.alternate=true;
    }
    const failures=jobs.filter(v=>v.status==='rejected');
    if(failures.length)throw Error('同梱音声のうち'+failures.length+'組を取得できませんでした。');
  }
  async function efforts(pack,read,A,track){
    const [{version,clips},file]=await Promise.all([read('efforts.json',true),read('efforts.bin')]);
    const categories=Object.keys(track.effortNames);
    check(version===1&&Array.isArray(clips)&&clips.length===(speakers.length-1)*categories.length);
    let cursor=0;
    const rows=new Map();
    for(const {person,effort,text,accent,bytes,sha256} of clips){
      const key=track.effortKey(person,effort);
      check(person!=='serena'&&speakers.includes(person)&&categories.includes(effort)&&!rows.has(key));
      check(typeof text==='string'&&text.length>0&&text.length<=16&&Number.isFinite(accent)&&accent>=0&&accent<1);
      check(Number.isInteger(bytes)&&bytes>0&&bytes<=65536&&cursor+bytes<=file.length);
      const data=file.subarray(cursor,cursor+bytes);
      cursor+=bytes;
      rows.set(key,{person,effort,text,accent,data,hash:sha256,builtin:true,provider:'sound'});
    }
    check(cursor===file.length);
    await Promise.all(Array.from(rows.values(),async v=>check(await A.hash(v.data)===v.hash)));
    pack.efforts=rows;
  }
  async function load(pack){
    if(location.protocol==='file:')return;
    const jobs=await Promise.allSettled([populate,efforts].map(task=>task(pack,get,root.ValdiaAnime,root.ValdiaDialogueTrack)));
    for(const r of jobs)if(r.status==='rejected')throw r.reason;
  }
  // Only fetch a speaker's earlier takes when the user requests a comparison.
  // These never enter the battle's voice index or a user's stored pack.
  async function earlier(id,read=get,A=root.ValdiaAnime,track=root.ValdiaDialogueTrack){
    check(speakers.includes(id)&&id!=='serena');
    const {version,actors,first}=await read('index.json',true);
    check(version===1&&first?.[id]?.every((row,i)=>row.text===actors[id][i]?.text));
    const voices=new Map();
    await group({voices},id,first[id],read,A,track,true);
    return voices;
  }
  return {load,populate,efforts,earlier};
});
