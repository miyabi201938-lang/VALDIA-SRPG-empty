/* Portable animation and private frame-pack archive I/O. No extraction to disk. */
(function(root){
  'use strict';
  const enc=new TextEncoder(),dec=new TextDecoder('utf-8');
  const reject=message=>{throw Error(message)};
  function concat(arr){
    const u=new Uint8Array(arr.reduce((s,b)=>s+b.length,0));
    let pos=0;
    for(const bytes of arr){u.set(bytes,pos);pos+=bytes.length;}
    return u;
  }
  const crc=data=>root.ValdiaPixels.checksum(data);
  const numbers=(...values)=>{
    const u=new Uint8Array(values.length*4),v=new DataView(u.buffer);
    values.forEach((n,i)=>v.setUint32(i*4,n));
    return u;
  };
  function chunk(type,...data){
    const payload=concat([enc.encode(type),...data]);
    return concat([numbers(payload.length-4),payload,numbers(crc(payload))]);
  }
  // Each frame is independently rendered by Canvas2D to the same RGBA surface.
  // Use SOURCE blending and no disposal so that alpha clears the previous pose.
  function animation(images,ms,loop=true){
    if(!images.length||images.length!==ms.length||images.length>256)reject('アニメーションの枚数を確認してください。');
    const chunks=[];
    let seq=0,header=null;
    for(let i=0;i<images.length;i++){
      const png=images[i],dv=new DataView(png.buffer,png.byteOffset,png.byteLength);
      const ihdr=png.subarray(16,29);
      if(ihdr.length!==13||ihdr[8]!==8||ihdr[9]!==6||!Number.isInteger(ms[i])||ms[i]<1||ms[i]>60000)
        reject('アニメーションには8ビットRGBA PNGと表示時間が必要です。');
      if(i===0){
        header=ihdr;
        chunks.push(png.subarray(0,33),chunk('acTL',numbers(images.length,loop?0:1)));
      }else if(!ihdr.every((v,j)=>v===header[j]))reject('アニメーションの画像寸法が一致しません。');
      const control=new Uint8Array(6),ctl=new DataView(control.buffer);
      ctl.setUint16(0,ms[i]);ctl.setUint16(2,1000);
      chunks.push(chunk('fcTL',numbers(seq++),header.subarray(0,8),numbers(0,0),control));
      let pos=33,seen=false;
      while(pos+12<=png.length){
        const length=dv.getUint32(pos);
        if(pos+12+length>png.length)reject('PNGのデータが不正です。');
        if(dv.getUint32(pos+4)===0x49444154){
          chunks.push(i===0?png.subarray(pos,pos+length+12):chunk('fdAT',numbers(seq++),png.subarray(pos+8,pos+8+length)));
          seen=true;
        }
        pos+=length+12;
      }
      if(!seen)reject('アニメーション用PNGの展開に失敗しました。');
    }
    chunks.push(chunk('IEND'));
    return new Blob(chunks,{type:'image/apng'});
  }
  async function inflate(raw,size){
    if(!root.DecompressionStream)reject('このブラウザではZIPが読めません。JSONを個別に読み込んでください。');
    const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const bytes=new Uint8Array(size);
    let used=0;
    while(true){
      const {value,done}=await stream.read();
      if(done)break;
      if(used+value.length>size){await stream.cancel();reject('ZIPの展開量が一致しません。');}
      bytes.set(value,used);used+=value.length;
    }
    if(used!==size)reject('ZIPのデータが不足しています。');
    return bytes;
  }
  // Read central-directory offsets. Use only matches from the exact application
  // schema. Never interpret archive paths as local file names or execute content.
  async function zipDrawings(file,accept){
    const limit=1024*1024;
    if(file.size>72*limit)reject('ZIPは72MB以内です。');
    const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);
    const u32=i=>view.getUint32(i,true),u16=i=>view.getUint16(i,true);
    let e=bytes.length-22;
    for(;e>=Math.max(0,bytes.length-65557);e--)if(u32(e)===0x06054b50&&e+22+u16(e+20)===bytes.length)break;
    if(e<0||u32(e)!==0x06054b50||u16(e+4)||u16(e+6))reject('分割されていないZIPを選んでください。');
    const count=u16(e+10);
    if(count>1000)reject('ZIP内のファイル数が多すぎます。');
    let pos=u32(e+16),total=0;
    for(let i=0;i<count;i++){
      if(pos+46>e||u32(pos)!==0x02014b50)reject('ZIPの索引が不正です。');
      const method=u16(pos+10),length=u32(pos+20),size=u32(pos+24),nameLen=u16(pos+28),crc32=u32(pos+16),flags=u16(pos+8),off=u32(pos+42);
      const path=dec.decode(bytes.subarray(pos+46,pos+46+nameLen)).normalize('NFC');
      pos+=46+nameLen+u16(pos+30)+u16(pos+32);
      const name=path.split('/').pop();
      if(!name||path.includes('__MACOSX')||name.startsWith('.')||!/(\.json$|^mira_static_v041(?:\(6\))?\.png$)/i.test(name))continue;
      if(off+30>bytes.length||u32(off)!==0x04034b50||flags&1||![0,8].includes(method))
        reject('暗号化のない通常のZIPにしてください。');
      const start=off+30+u16(off+26)+u16(off+28);
      total+=size;
      if(start+length>e||size>24*limit||total>66*limit)reject('ZIPの展開上限を超えています。');
      const raw=bytes.subarray(start,start+length);
      const input=method===0?raw:await inflate(raw,size);
      if(input.length!==size||crc(input)!==crc32)reject('ZIP内のデータに破損があります。');
      if(/\.json$/i.test(name)){
        const p=JSON.parse(dec.decode(input));
        if(p?.schema==='valdia-battle-preview-frames')await accept(p,null);
      }else await accept(null,new Blob([input],{type:'image/png'}));
    }
  }
  root.ValdiaMedia={animation,zipDrawings};
  if(typeof module!=='undefined')module.exports=root.ValdiaMedia;
})(globalThis);
