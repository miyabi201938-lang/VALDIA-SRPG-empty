/* エディタ専用の試写原画。正式保管庫や下書きとは独立。ファイル読込用の
 * パーサーに URL を渡さず、配布した同一オリジンの連番だけを参照する。 */
(function(root){
  'use strict';
  const revision='20261229-6';
  const url=key=>new URL('trial-art/'+key+'?v='+revision,document.baseURI).href;
  const requireArt=ok=>{if(!ok)throw Error('試写原画の一覧が正しくありません。')};
  function verify(manifest){
    requireArt(manifest.version===1);
    const {faces,heads,figures}=manifest;
    const A=root.ValdiaAnime;
    A.shape({schema:A.schema,status:'unapproved-preview',faces,heads,figures,voices:{}});
    for(const [key,row] of Object.entries(faces))requireArt(row==='faces/'+key+'.webp');
    for(const row of [...Object.values(heads),...Object.values(figures).flat()]){
      const q=row.box;
      requireArt(Array.isArray(q)&&q.length===4&&q.every(x=>Number.isInteger(x)&&x>=0&&x<4096)&&q[2]&&q[3]);
    }
    return manifest;
  }
  let catalogue;
  function index(){
    if(!catalogue)catalogue=fetch(url('index.json')).then(r=>{
      if(!r.ok)throw Error('同梱の試写原画を読み込めません。');
      return r.json();
    }).then(verify).catch(e=>{catalogue=null;throw e});
    return catalogue;
  }
  async function original(sheet,i,bytes,x,y,ratio){
    if(!root.crypto?.subtle||location.protocol==='file:'||!Object.hasOwn(root.ValdiaGear.mounts,sheet))return false;
    const row=(await index().catch(()=>null))?.figures[sheet]?.[i];
    if(!row?.bareSHA256||row.x!==x||row.y!==y||row.ratio!==ratio)return false;
    const digest=await root.crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===row.bareSHA256;
  }
  async function load(pack){
    if(location.protocol==='file:')return;
    const {faces,heads,figures}=await index();
    // A personal file can override individual characters or clips without
    // making the other characters revert to their construction drawings.
    for(const [id,src] of Object.entries(faces))if(!pack.faces.has(id))pack.faces.set(id,url(src));
    const tasks=[];
    for(const [sheet,rows] of Object.entries(figures)){
      if(pack.shots.has(sheet))continue;
      tasks.push([sheet,rows,image=>pack.shots.set(sheet,rows.map((row,index)=>({...row,index,sheet,image,bundled:true,bare:!!row.bareSHA256})))]);
    }
    if(Object.keys(heads).some(id=>!pack.heads.has(id))){
      tasks.unshift(['heads',Object.values(heads),image=>{
        for(const [id,row] of Object.entries(heads))if(!pack.heads.has(id))pack.heads.set(id,{...row,image});
      }]);
    }
    let count=0,missing=0;
    const total=tasks.length;
    let cloth;
    if(tasks.some(([sheet])=>root.ValdiaTack.supports(sheet))){
      const texture=new Image();texture.src=url('saddle-cloth.webp');
      cloth=texture.decode().then(()=>texture).catch(()=>null);
    }
    async function next(){
      while(tasks.length){
        const [sheet,rows,put]=tasks.shift();
        try{
          const img=new Image();img.src=url(sheet+'.webp');await img.decode();
          for(const {box:[x,y,w,h]} of rows)requireArt(x+w<=img.naturalWidth&&y+h<=img.naturalHeight);
          if(root.ValdiaTack.supports(sheet)){
            const texture=await cloth;
            requireArt(texture);
            const dressed=root.ValdiaMantle.dress(sheet,img,rows.map(row=>row.box));
            put(root.ValdiaTack.mount(sheet,dressed,texture));
          }else put(img);
        }catch{missing++}
        const box=document.getElementById('filmLoading');
        if(box&&!box.hidden)box.textContent='試写原画　'+(++count)+' / '+total;
      }
    }
    await Promise.all([...Array.from({length:5},next),root.ValdiaTurns?.load().catch(()=>missing++),
      root.ValdiaActing?.load().catch(()=>missing++),root.ValdiaKit?.load().catch(()=>missing++),
      root.ValdiaSquadCels?.load().catch(()=>missing++)]);
    if(missing)throw Error('試写原画のうち'+missing+'組を読み込めませんでした。');
  }
  const face=id=>url('faces/'+id+'.webp');
  root.ValdiaTrialArt={load,verify,face,original};
})(globalThis);
