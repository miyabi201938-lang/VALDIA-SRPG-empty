/* Raw PNG comparison for expression variants. The browser's normal premultiplied
 * canvas readback would lose RGB information where A is small or zero. */
(function(root){
  'use strict';
  const fail=message=>{throw Error(message)};
  const chunkCRC=Array.from({length:256},(_,i)=>{
    let v=i;
    for(let j=0;j<8;j++)v=(v&1)?0xedb88320^(v>>>1):v>>>1;
    return v;
  });
  function checksum(buf) {
    let v=0xffffffff;
    for(const b of buf)v=chunkCRC[(v^b)&255]^(v>>>8);
    return (v^0xffffffff)>>>0;
  }
  const info='非インターレースの8ビットRGBA PNGを選んでください。';
  async function read(input) {
    const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
    if(bytes.length<45||bytes.length>16*1024*1024||![137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b))fail(info);
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const compressed=[];
    let offset=8,w=0,h=0,end=false;
    while(offset+12<=bytes.length){
      const n=view.getUint32(offset);
      const type=String.fromCharCode(...bytes.slice(offset+4,offset+8));
      if(offset+12+n>bytes.length||checksum(bytes.subarray(offset+4,offset+8+n))!==view.getUint32(offset+8+n))fail('PNGの一部が壊れています。');
      if(offset===8&&type!=='IHDR')fail(info);
      if(type==='IHDR'){
        if(offset!==8||n!==13||bytes[24]!==8||bytes[25]!==6||bytes[26]||bytes[27]||bytes[28])fail(info);
        w=view.getUint32(16);h=view.getUint32(20);
        if(!w||!h||w>4096||h>4096||w*h>8*1024*1024)fail('1枚あたり幅・高さ4096px、合計8メガピクセル以内で確認してください。');
      }else if(type==='IDAT')compressed.push(bytes.subarray(offset+8,offset+8+n));
      else if(type==='acTL')fail('アニメーションPNGは個別の静止PNGにしてください。');
      else if(type==='IEND'){end=n===0;break;}
      offset+=n+12;
    }
    if(!end||compressed.length===0)fail(info);
    if(!root.DecompressionStream)fail('このブラウザではPNGの生データ検査が使えません。');
    const reader=new Blob(compressed).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const stride=w*4,raw=new Uint8Array(h*(stride+1));
    let used=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      if(used+value.length>raw.length){await reader.cancel();fail('PNGの展開サイズに誤りがあります。')}
      raw.set(value,used);used+=value.length;
    }
    if(used!==raw.length)fail('PNGのデータが足りません。');
    const rgba=new Uint8ClampedArray(h*stride);
    for(let y=0;y<h;y++){
      const i=y*(stride+1),filter=raw[i];
      if(filter>4)fail(info);
      for(let x=0;x<stride;x++){
        const j=y*stride+x, a=x>=4?rgba[j-4]:0,b=y?rgba[j-stride]:0,c=y&&x>=4?rgba[j-stride-4]:0;
        let v=0;
        if(filter===1)v=a;
        if(filter===2)v=b;
        if(filter===3)v=(a+b)>>1;
        if(filter===4){
          const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
          v=pa<=pb&&pa<=pc?a:pb<=pc?b:c;
        }
        rgba[j]=(raw[i+1+x]+v)&255;
      }
    }
    return {w,h,rgba};
  }
  function regions(w,h,boxes,matte) {
    if(matte&&(matte.w!==w||matte.h!==h))fail('マスクと原画の寸法が一致しません。');
    const mask=new Uint8Array(w*h);
    if(matte)for(let i=0;i<mask.length;i++)mask[i]=+(matte.rgba[i*4+3]>0);
    for(const [x,y,right,bottom] of boxes){
      if(x<0||y<0||right>w||bottom>h||x>=right||y>=bottom||![x,y,right,bottom].every(Number.isInteger))fail('領域の範囲が不正です。');
      for(let j=y;j<bottom;j++)mask.fill(1,j*w+x,j*w+right);
    }
    return mask;
  }
  function compare(a,b,mask,paint=false){
    if(a.w!==b.w||a.h!==b.h||mask.length!==a.w*a.h)fail('原画と差分は同じ幅と高さにしてください。');
    const src=a.rgba,dst=b.rgba;
    let covered=0,outside=0,alpha=0,inside=0;
    const map=paint?new Uint8ClampedArray(src.length):null;
    for(let i=0,j=0;i<src.length;i+=4,j++){
      const changedAlpha=src[i+3]!==dst[i+3],ok=mask[j]>0;
      if(ok)covered++;
      if(changedAlpha)alpha++;
      if(changedAlpha||src[i]!==dst[i]||src[i+1]!==dst[i+1]||src[i+2]!==dst[i+2]){
        if(ok)inside++;else outside++;
        if(map){
          map[i]=changedAlpha?244:ok?51:255;map[i+1]=changedAlpha?134:ok?234:44;
          map[i+2]=changedAlpha?26:ok?201:82;map[i+3]=255;
        }
      }
    }
    const result={width:a.w,height:a.h,covered,inside,outside,alpha,changed:inside+outside,
      kept:outside===0&&alpha===0,localized:outside===0&&alpha===0&&inside>0&&covered<mask.length};
    return {result,map};
  }
  const api={read,regions,compare,checksum};
  if(typeof module!=='undefined')module.exports=api;
  root.ValdiaPixels=api;
})(globalThis);
