/* Private draft transport. No fetch, auth tokens, remote service or registration. */
(function(root) {
  'use strict';
  const M=root.ValdiaModel, R=root.ValdiaRig, V=root.ValdiaRender;
  const Pack=root.ValdiaPreviewFramePack, Motion=root.ValdiaMotionModel;
  const enc=new TextEncoder();
  const pad=n=>String(n).padStart(2,'0');
  const safe=s=>s.replace(/[\\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,56);
  const title=p=>safe((p.role==='horse'?'馬':M.who(p).name.split('・')[0])+'_'+M.label(p.action,M.who(p).weapon,p.role)+'_'+p.angle+'度');
  const png=c=>c.toDataURL('image/png').split(',')[1];
  function bytes(b64) {
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(b64);
    const text=atob(b64),data=new Uint8Array(text.length);
    for(let i=0;i<text.length;i++)data[i]=text.charCodeAt(i);
    return data;
  }
  function json(data,pretty=false){return new Blob([JSON.stringify(data,null,pretty?2:0)],{type:'application/json'})}
  const frameBlob=canvas=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNGの作成に失敗しました。')),'image/png'));
  function download(blob,name){
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  const crcTable=Array.from({length:256},(_,n)=>{
    for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;
    return n;
  });
  function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
  // ZIP store, UTF-8 filenames. PNGs are already compressed.
  function zip(entries){
    const parts=[],dirs=[];let offset=0,dirLen=0;
    const names=new Set();
    for(const [path,data] of entries){
      if(names.has(path)||path.includes('..')||path.startsWith('/'))throw Error('ZIPのファイル名が不正です。');
      names.add(path);
      const name=enc.encode(path),input=typeof data==='string'?enc.encode(data):data;
      const size=input.length,crc=crc32(input);
      function head(dir) {
        const len=dir?46:30,b=new Uint8Array(len+name.length),dv=new DataView(b.buffer);
        const short=(i,v)=>dv.setUint16(i,v,true),long=(i,v)=>dv.setUint32(i,v,true);
        long(0,dir?0x02014b50:0x04034b50);
        const k=dir?2:0;
        if(dir){short(4,20);long(42,offset)}
        short(4+k,20);short(6+k,0x800);short(12+k,0x21);
        long(14+k,crc);long(18+k,size);long(22+k,size);short(26+k,name.length);
        b.set(name,len);return b;
      }
      const local=head(false),central=head(true);
      parts.push(local,input);dirs.push(central);dirLen+=central.length;offset+=local.length+size;
    }
    const end=new Uint8Array(22),dv=new DataView(end.buffer);
    dv.setUint32(0,0x06054b50,true);dv.setUint16(8,entries.length,true);dv.setUint16(10,entries.length,true);
    dv.setUint32(12,dirLen,true);dv.setUint32(16,offset,true);
    return new Blob([...parts,...dirs,end],{type:'application/zip'});
  }
  const decodeFile=file=>new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(Error('ファイルを開けません。'));reader.readAsDataURL(file);
  });
  async function imageFile(file) {
    if(!file||file.size>9*1024*1024)throw Error('PNGは1枚9MB以内です。');
    const head=new Uint8Array(await file.slice(0,24).arrayBuffer());
    if(head.length<24||![137,80,78,71,13,10,26,10].every((v,i)=>head[i]===v))throw Error('PNGを選んでください。');
    const view=new DataView(head.buffer);
    if(![16,20].every(i=>view.getUint32(i)>0&&view.getUint32(i)<=4096))throw Error('幅と高さは4096px以内です。');
    const b64=await decodeFile(file);await V.load(b64);return b64;
  }
  async function split(source,n,cols,cut=0) {
    if(!Number.isInteger(cols)||cols<1||cols>n)throw Error('列数を確認してください。');
    const rows=Math.ceil(n/cols);
    const img=await V.load(source);
    const w=Math.floor(img.width/cols),h=Math.floor(img.height/rows);
    if(Math.min(w,h)<16)throw Error('分割後のコマが小さすぎます。');
    const cv=V.canvas(w,h),c=cv.getContext('2d',{willReadFrequently:true}),frames=[];
    for(let i=0;i<n;i++){
      const x=Math.floor((i%cols)*img.width/cols),y=Math.floor(Math.floor(i/cols)*img.height/rows);
      c.clearRect(0,0,w,h);c.drawImage(img,x,y,w,h,0,0,w,h);
      if(cut) {
        const pic=c.getImageData(0,0,w,h);
        for(let j=3;j<pic.data.length;j+=4) if(pic.data[j]<cut)pic.data[j]=0;
        c.putImageData(pic,0,0);
      }
      const bb=V.bounds(c);
      if(!bb.count)throw Error('空のコマがあります。列数と枚数を確認してください。');
      const data=png(cv);
      frames.push({png:data,scale:1,x:0,y:0});
    }
    return frames;
  }
  async function importSequence(files,n,cols,cut) {
    if(files.length===1) return split(await imageFile(files[0]),n,cols,cut);
    if(files.length!==n)throw Error('現在のコマ数と同じ枚数を選んでください。');
    const sorted=Pack.ordered(files);
    await Pack.validate(sorted,async f=>V.load(await imageFile(f)));
    const frames=[];
    for(const file of sorted)frames.push({png:await decodeFile(file),scale:1,x:0,y:0});
    return frames;
  }
  async function readTransport(data,p) {
    const pack=await checkPack(data);
    if(data.character&&data.character!==p.current)throw Error('別人物の画像です。先に対象の人物を選んでください。');
    if(pack.pose!==M.spec(p).pose&&!(pack.pose==='sheathe'&&p.action==='sheathe'&&pack.stowActor===p.current))throw Error('動作が違います。対象の動作を選んでください。');
    if(pack.files.length<2)throw Error('連番には2コマ以上が必要です。');
    if(data.action&&data.action!==p.action)throw Error('動作の種類が異なります。'+data.action+' の連番です。');
    const facing=Math.sin(p.angle*Math.PI/180)<-1e-6?'left':'right';
    if(pack.facing!==facing)throw Error('左右の向きを合わせてください。');
    return transportSheet(data,p);
  }
  const sourceActions={idle:'idle',ready:'ready',move:'run',attack:'slash',followup:'thrust',guard:'guard',hit:'hurt',evade:'dodge',defeat:'collapse',recover:'recover'};
  function transportSheet(data,p){
    const raw=bytes(data.frames[0].pngBase64.slice(0,32)),header=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
    const width=header.getUint32(16),height=header.getUint32(20);
    const z=R.solve(p,0),k=Math.min(768/width,512/height);
    const {anchorX,anchorY,facing}=data;
    const x=z.origin[0]-384-(anchorX-.5)*k*width,y=460-256-(anchorY-.5)*k*height;
    if(Math.abs(x)>300||Math.abs(y)>300)throw Error('足元の基準点が作画範囲外です。');
    return {angle:p.angle,native:{width,height,anchorX,anchorY,facing,x,y},
      frames:data.frames.map(({name,pngBase64})=>({png:pngBase64,scale:1,x,y,name}))};
  }
  function addTransport(p,data,replace=false){
    let c=M.clip(p);
    if(replace||c.frames!==data.frames.length) {
      delete M.who(p).clips[M.clipId(p)];
      c=M.clip(p);M.resize(p,data.frames.length);
    }
    c.ms=data.frameMs;delete c.times;
    const timing=Pack.timing(data,c.frames);
    if(timing.durations)M.exposures(c,timing.durations);
    if(Number.isInteger(data.impact)&&data.impact>=0&&data.impact<c.frames)c.impact=data.impact;
    c.showArt=true;c.sheets[M.sector(p.angle)]=transportSheet(data,p);
    return c;
  }
  function sourceArt(p,input) {
    const id=p.current;
    for(const [pose,data] of Object.entries(input.packs)){
      if(!Object.hasOwn(sourceActions,pose))continue;
      M.select(p,id,'foot',sourceActions[pose]);
      // The painter's pack only specifies facing. The angle is an editorial
      // reference for the optional underdrawing. It never rotates the PNG.
      p.angle=data.facing==='left'?306:54;
      const c=addTransport(p,data,true);
      if(pose==='attack'&&c.frames===6)c.impact=2;
      if((pose==='followup'||pose==='evade')&&c.frames===6)c.impact=3;
      if(pose==='guard'&&c.frames===6)c.impact=2;
    }
    if(input.full&&id==='mira')M.who(p).parts['reference/1/auto']={png:input.full,x:0,y:-12,rotation:0,size:116,opacity:.46};
    M.select(p,id,'foot',input.packs.attack?'slash':sourceActions[Object.keys(input.packs)[0]]);
    const first=Object.values(M.clip(p).sheets)[0];if(first)p.angle=first.angle;
    return p;
  }
  function referenceInfo(img){
    const cv=V.canvas(img.width,img.height),c=cv.getContext('2d',{willReadFrequently:true});
    c.drawImage(img,0,0);
    const pixels=c.getImageData(0,0,img.width,img.height).data;
    let clear=0,opaque=0,visible=0;
    for(let i=3;i<pixels.length;i+=4){if(!pixels[i])clear++;if(pixels[i]===255)opaque++;if(pixels[i]>=32)visible++;}
    return {clear,opaque,visible,width:img.width,height:img.height};
  }
  const expected={body:'790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36',
    face:'62c243cef8ef10a7d8acd3b1011554103f9ad78a128b851f734d2fcdaa0fcc7f'};
  async function checkMaster(b64) {
    if(!root.crypto?.subtle)return '照合不可';
    const key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(b64))),n=>n.toString(16).padStart(2,'0')).join('');
    return key===expected.body?'全身 v041 一致':key===expected.face?'正面原画 一致':'参照画像（両原画と異なる）';
  }
  async function examples(p,withInput=true){
    const source=root.VALDIA_EXAMPLES;
    if(!source)return p;
    M.select(p,'mira','foot','slash');
    p.angle=54;
    const a=M.clip(p);
    M.resize(p,6);a.ms=110;a.impact=3;
    const frames=await split(source.mira,6,2,7);
    // Author-picked guard and tip in source pixels. A reversible overlay uses the
    // same v021 visual length for every frame and leaves the source intact.
    const endpoints=[[321,189,461,86],[207,146,155,12],[365,160,420,17],[437,165,599,136],[431,176,588,220],[359,170,525,122]];
    const y1=[414,414,398,398,393,395],x1=[225,228,202,211,189,201];
    for(let i=0;i<6;i++) {
      const row=frames[i],s=.93;
      row.scale=s*627/768;row.x=Math.round(283-384-(x1[i]-313.5)*s);row.y=Math.round(459-256-(y1[i]-209)*s);
      const [x,y,u,v]=endpoints[i];
      row.blade={x1:x,y1:y,x2:u,y2:v,radius:11,length:172.875465};
    }
    a.sheets[1]={angle:54,frames};
    M.select(p,'lucas','rider','gallop');
    const b=M.clip(p);M.resize(p,6);b.ms=92;
    const rider=await split(source.lucas,6,2,7);
    const x2=[293,297,279,287,293,275],y2=[402,411,394,393,402,391];
    rider.forEach((r,i)=>{
      r.scale=627/768; r.x=Math.round(380-384-(x2[i]-313.5));r.y=(i===5?447:459)-256-(y2[i]-209);
    });
    b.sheets[2]={angle:90,frames:rider};
    M.select(p,'mira','foot','slash');
    if(withInput&&root.VALDIA_INPUT)sourceArt(p,root.VALDIA_INPUT);
    if(source.turn)M.who(p).views=await viewSheet(source.turn,7);
    return V.prepare(p);
  }
  async function viewSheet(base64,cut=0) {
    const rows=await split(base64,8,4,cut);
    for(const [i,row] of rows.entries()){
      const img=await V.load(row.png);
      const c=V.canvas(img.width,img.height).getContext('2d',{willReadFrequently:true});
      c.drawImage(img,0,0);
      const bb=V.bounds(c,64);
      if(bb.count===0||!Iclear(c))throw Error('8方向の見本には各マスに余白のある透過PNGを指定してください。');
      row.name=M.dirs[i]+' '+i*45+'°';
      row.scale=.936;
      const k=Math.min(768/img.width,512/img.height)*row.scale;
      row.y=460-256-(bb.bottom+1-img.height/2)*k;
    }
    return rows;
  }
  function Iclear(c){return V.bounds(c,1).count<c.canvas.width*c.canvas.height;}
  async function viewsArchive(p){
    const a=M.who(p),items=a.views;
    if(!items)throw Error('向き見本を読み込んでください。');
    const entries=[],frames=[],directions=[];
    for(const [i,row] of items.entries()){
      const img=V.images.get(row.png),cv=V.canvas(img.width,img.height),ctx=cv.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(img,0,0);
      const name=safe(a.name.split('・')[0])+'_'+M.dirs[i]+'_'+(45*i)+'度';
      const bb=V.bounds(ctx);
      if(!bb.count||!Iclear(ctx))throw Error('向き見本の余白が不足しています。');
      directions.push({angle:i*45,label:M.dirs[i],width:img.width,height:img.height,bounds:bb});
      entries.push(['frames/'+name+'_透過_'+pad(i+1)+'.png',bytes(row.png)]);
      entries.push(['proof/'+name+'_確認用_非透過_'+pad(i+1)+'.png',bytes(png(grid([cv],1,true)))]);
      frames.push(cv);
    }
    entries.push(['向き見本_透過.png',bytes(png(grid(frames,4)))],['向き見本_一覧確認用_非透過.png',bytes(png(grid(frames,4,true)))],
      ['向き見本.json',JSON.stringify({character:a.id,directions},null,2)]);
    return {name:safe(a.name)+'_向き見本.zip',blob:zip(entries)};
  }
  // Measure all frames together. A single uniform camera compensation is used per
  // export, anchored on the floor. No frame-dependent cropping or rescaling.
  function fit(p,frames,opts={}) {
    const cv=V.canvas(640,512),c=cv.getContext('2d',{willReadFrequently:true});
    const k=.5, x=128,y=128;
    for(const i of frames){
      const z=R.solve(p,i);c.save();c.translate(x,y);c.scale(k,k);V.scene(c,z,opts);c.restore();
    }
    const b=V.bounds(c,6),z=R.solve(p,0);
    if(!b.count||!b.left||!b.top||b.right>=cv.width-1||b.bottom>=cv.height-1)throw Error('素材が作画範囲を超えています。大きさと位置を確認してください。');
    const [cx,cy]=z.origin, left=cx-(b.left-x)/k,right=(b.right+1-x)/k-cx, top=cy-(b.top-y)/k,bottom=(b.bottom+1-y)/k-cy;
    const scale=Math.min(1,(cx-6)/Math.max(1,left),(768-cx-6)/Math.max(1,right),
      (cy-6)/Math.max(1,top),(512-cy-6)/Math.max(1,bottom));
    return {cx,cy,scale};
  }
  function render(p,i,camera,opts={}) {
    const factor=opts.factor||1,cv=V.canvas(768*factor,512*factor);
    const c=cv.getContext('2d',{willReadFrequently:true}),z=R.solve(p,i);
    c.scale(factor,factor);
    if(opts.checker)V.checker(c,768,512);
    const {cx,cy,scale}=camera;
    c.translate(cx,cy);c.scale(scale,scale);c.translate(-cx,-cy);
    if(opts.guide){
      c.globalAlpha=.21;
      V.scene(c,z,{art:false,noParts:true});c.globalAlpha=1;
      V.skeleton(c,z,{guide:true});
    }else V.scene(c,z,opts);
    return cv;
  }
  function grid(frames,cols,checker=false) {
    const w=frames[0].width,h=frames[0].height;
    const cv=V.canvas(cols*w,Math.ceil(frames.length/cols)*h);
    const c=cv.getContext('2d');
    if(checker)V.checker(c,cv.width,cv.height);
    frames.forEach((frame,i)=>c.drawImage(frame,i%cols*w,Math.floor(i/cols)*h));
    return cv;
  }
  function range(p){return Array.from({length:M.clip(p).frames},(_,i)=>i)}
  function nativeSheet(p){
    const z=R.solve(p,0),s=z.c.showArt&&V.activeSheet(z);
    return s?.native?s:null;
  }
  function sourceImage(sheet,row) {
    const n=sheet.native;
    return !row.blade&&Math.abs(row.x-n.x)<.000001&&Math.abs(row.y-n.y)<.000001&&row.scale===1;
  }
  function nativeRender(p,i){
    const s=nativeSheet(p),n=s.native,row=s.frames[i];
    const cv=V.canvas(n.width,n.height),ctx=cv.getContext('2d',{willReadFrequently:true});
    if(sourceImage(s,row))ctx.drawImage(V.images.get(row.png),0,0);
    else{
      const k=Math.min(768/n.width,512/n.height);
      ctx.translate(n.width/2,n.height/2);ctx.scale(1/k,1/k);
      ctx.translate(-384-n.x,-256-n.y);V.art(ctx,row);
    }
    return cv;
  }
  function timings(p,native=null) {
    const c=M.clip(p),a=M.who(p);
    return {character:p.current,weapon:a.weapon,role:p.role,action:p.action,
      facing:Math.sin(p.angle*rad)<-1e-6?'left':'right',angle:p.angle,pose:M.spec(p).pose,frameMs:c.ms,
      anchorX:native?.anchorX??R.solve(p,0).origin[0]/768,anchorY:native?.anchorY??460/512,loop:M.spec(p).loop,impact:c.impact,
      ...(c.times?{durations:c.times}:{})};
  }
  const rad=Math.PI/180;
  function meta(p,frames,native=null,factor=1) {
    const m=timings(p,native);
    const pixels=native?native.width*native.height:768*512*factor*factor;

    const c=M.clip(p);
    let hold=M.bake(c,Math.min(Pack.MAX,Math.floor(Pack.MAX_PIXELS/pixels)));
    if(hold.order.length>c.frames&&hold.order.reduce((sum,i)=>sum+frames[i].pngBase64.length*.75,0)>Pack.MAX_BYTES)
      hold=M.bake(c,c.frames);
    const expanded=hold.order.length>frames.length;
    const impact=c.impact===null?null:hold.order.indexOf(c.impact);
    return {schema:Pack.SCHEMA,version:1,...m,frameMs:hold.ms,impact,
      source:'valdia-motion-studio',...(c.times?{exposureExact:true}:{}),...(expanded?{order:hold.order}:{}),
      frames:expanded?hold.order.map((i,j)=>({...frames[i],name:pad(j+1)+'_'+frames[i].name})):frames};
  }
  async function checkPack(data){
    return Pack.readPack(data,async file=>{
      const img=await createImageBitmap(file);const dims={width:img.width,height:img.height};img.close();return dims;
    });
  }
  function motion(p,factor=1,native=null) {
    const t=timings(p,native);
    const id='studio-'+p.current+'-'+M.clipId(p)+'-'+p.angle;
    const frames=range(p).map(i=>({id:id+'-'+pad(i+1),source:'pending',assetId:'',ms:M.atMs(M.clip(p),i)}));
    const weapon={dagger:'sword',none:'unarmed'}[t.weapon]||t.weapon;
    const raw={...Motion.blank(p.current,weapon,t.pose,()=>id),name:title(p),frames,width:native?.width??768*factor,height:native?.height??512*factor,
      facing:t.facing,anchorX:t.anchorX,anchorY:t.anchorY,loop:t.loop,impactFrameId:frames[t.impact]?.id||null};
    return Motion.normalize({...Motion.empty(),motions:[raw]});
  }
  function poseData(p,i) {
    const z=R.solve(p,i);
    const project=pt=>z.screen(pt).slice(0,2).map(x=>+x.toFixed(3));
    const joints={};
    if(p.role!=='horse'){
      for(const name of ['body','shoulders','neck','head','sheath','sheathEnd'])joints[name]=project(z[name]);
      for(const id of ['R','L']){
        for(const key of ['hip','knee','ankle'])joints[key+id]=project(z.legs[id][key]);
        for(const key of ['shoulder','elbow','wrist'])joints[key+id]=project(z.arms[id][key]);
      }
      joints.tip=project(R.project(z.weapon.axe?.contact??z.weapon.tip,-z.yaw));
      if(z.weapon.stow){
        const pair=M.blades[z.a.weapon];
        const {grip,vector}=z.weapon;
        joints.grip=project(R.project(grip,-z.yaw));
        joints.guard=project(R.project(R.math.add(grip,R.math.mul(vector,pair.guard)),-z.yaw));
      }
      if(z.weapon.bow){
        const {ends,string,tip,nock,show}=z.weapon.bow;
        const screen=pt=>project(R.project(pt,-z.yaw));
        joints.bowTop=screen(ends[0]);joints.bowBottom=screen(ends[1]);joints.string=screen(string);
        if(show||i===M.clip(p).impact&&z.b.aim!==undefined){
          joints.nock=screen(nock);joints.arrowTip=screen(tip);
        }
      }
      if(z.weapon.axe){
        joints.grip=project(R.project(z.weapon.grip,-z.yaw));
        for(const k of ['socket','poll','butt'])joints[k]=project(R.project(z.weapon.axe[k],-z.yaw));
      }
      if(z.shield){
        joints.shield=project(R.project(z.shield.center,-z.yaw));
        joints.shieldEdge=project(R.project(z.shield.block,-z.yaw));
      }
    }
    if(z.horse) {
      for(const key of ['center','saddle','poll','jaw','rump'])joints[key]=project(z.horse[key]);
      for(const leg of z.horse.legs)for(const key of ['upper','elbow','knee','fetlock','toe'])joints[leg.id+key]=project(leg[key]);
    }
    return {index:i,expression:z.b.expr,contact:V.contacts(z).filter(x=>x.on).map(x=>x.key),joints};
  }
  function directionText(p,cols){
    const a=M.who(p),c=M.clip(p),z=R.solve(p,0);
    return [
      '興亡のヴァルディア　戦闘作画用の指示案（確認用）',
      (p.role==='horse'?'馬のみ':a.name+'／'+a.job+'／'+M.weapons[a.weapon])+'　'+M.roles[p.role]+'　'+M.label(p.action,a.weapon,p.role),
      '添付の原画で人物と装備を固定し、姿勢シートの各コマを左上から右へ、行ごとに描き起こしてください。',
      '正面を0度、画面右を90度とした '+p.angle+'度。'+cols+'列 × '+Math.ceil(c.frames/cols)+'行、計'+c.frames+'コマ。各セルは横3対縦2。背景は完全透過。文字、枠、影、発光は不要。余ったセルは空白。',
      '全コマ同じ縮尺、同じカメラ。接地位置と空中の高さは各ガイドを維持。足元基準は元の768×512座標で（'+z.origin[0].toFixed(1)+'、460）。',
      p.role==='horse'?'':('配色は髪 '+a.hair+'、金属 '+a.metal+'、縁 '+a.gold+'、布 '+a.cloth+'。顔の輪郭、目の間隔、前髪、腰帯、握りを維持。武器は同じ形と長さで固定。'),
      p.role==='horse'?'':[(M.heights[a.id]||'')+(M.heights[a.id]?' cm。':''),M.hairstyles[a.style],M.outfits[M.outfitOf(a)],M.mantles[M.mantleOf(a)].name].join('　'),
      p.role!=='horse'&&M.outfitOf(a)==='archer'?'深緑の上着と革の腕当て。鎧は両肩の小さな肩当てのみ。背に矢筒。':'',
      p.role!=='horse'&&M.outfitOf(a)==='advisor'?'軍師の濃紺の長上着に銀の留め具。革の手袋と腰の文書袋。':'',
      z.shield?'左腕に上辺が水平で下端が尖った無地の鉄の大盾。鋲、擦れ、浅い傷と黒ずみの位置を維持。普段は左脇に下げ、移動中と斧を振るときも体の横に保つ。防御のときだけ左肘を曲げて胸の前に構え、衝撃を受けてから脇へ戻す。':'',
      p.role!=='horse'&&a.weapon==='axe'?'右手で柄の下方を握る。片刃の戦斧。まっすぐな柄と刃の中心軸は直角に固定。刃の反対側に短い角形の槌。':'',
      p.current==='mira'&&p.role!=='horse'?'ミラは178cmの長身。黒に近い短い結び髪、茶眼、暗紫灰の鎧、肩3枚の上段だけ金縁。肘当てと小手両端の革帯。花形留め具に黒いマントと暗赤の裏。右手の順手。剣は親指側が鍔、左腰に鞘。':'',
      p.role==='foot'?'':'騎乗時は鞍と腰を同期させ、前膝と飛節を区別し、前後左右4本の脚と手綱の接続を維持。馬は'+M.mountColors[a.horse]+'。',
      p.role==='horse'?'':'表情の順序　'+range(p).map(i=>M.expressions[R.solve(p,i).b.expr]).join(' → '),
      '基準原画は人物と角度を確認し、別途添付してください。完成シートを作画タブから同じ列数で再読込できます。'
    ].filter(Boolean).join('\n');
  }
  async function produce(p,kind,params={}) {
    const {frame=0,factor=1,cols=2,report=()=>{}}=params;
    const prefix=title(p),all=range(p);
    if(kind==='views')return viewsArchive(p);
    if(kind==='project')return {name:'ヴァルディア_制作データ.json',blob:json(M.validate(p))};
    const s=(params.native??!Object.hasOwn(params,'factor'))&&nativeSheet(p);
    const native=s?.native||null;
    if(kind==='motion')return {name:prefix+'_工房モーション.json',blob:json(motion(p,factor,native),true)};
    if(kind==='faces') {
      const faces=Object.keys(M.expressions).slice(1).map(expr=>{
        return V.expression(R.solve(p,frame),expr);
      });
      return {name:prefix+'_表情一覧_透過.png',blob:await frameBlob(grid(faces,5))};
    }
    if(kind==='angles'){
      const frames=[];
      const icons=Array.from({length:8},(_,i)=>({...p,angle:i*45}));
      const common=Math.min(...icons.map(q=>fit(q,[frame],{art:false}).scale));
      for(const q of icons){
        const cam=fit(q,[frame],{art:false});cam.scale=common;
        frames.push(render(q,frame,cam,{art:false}));
      }
      return {name:prefix+'_8方向_透過.png',blob:await frameBlob(grid(frames,4))};
    }
    const template=kind==='guide';
    if(template){
      const cam=fit(p,all,{art:false});
      const entries=[['作画指示.txt',directionText(p,cols)],
        ['骨格と接地.json',JSON.stringify({schema:'valdia-pose-guide',version:1,...timings(p),width:768,height:512,camera:cam,frames:all.map(i=>poseData(p,i))},null,2)]];
      for(const [guide,key] of [[false,'姿勢'],[true,'骨格']]){
        const frames=all.map(i=>render(p,i,cam,{guide,art:false}));
        entries.push([prefix+'_'+key+'_透過.png',bytes(png(grid(frames,cols)))]);
      }
      return {name:prefix+'_画像生成ガイド.zip',blob:zip(entries)};
    }
    const cam=native?{cx:native.anchorX*native.width,cy:native.anchorY*native.height,scale:1}:fit(p,all),selected=['current','proof'].includes(kind)?[frame]:all;
    const frames=[],packFrames=[],entries=[],anim=[];
    const art=V.activeSheet(R.solve(p,frame))&&M.clip(p).showArt;
    const checks={...timings(p,native),native:!!native,kind:art?'painted':'rig',camera:cam,frames:[]};
    for(const i of selected) {
      const cv=native?nativeRender(p,i):render(p,i,cam,{factor});
      const raw=native&&sourceImage(s,s.frames[i])?s.frames[i].png:null;
      const bb=V.bounds(cv.getContext('2d'),1);
      const edge=bb.left===0||bb.top===0||bb.right>=cv.width-1||bb.bottom>=cv.height-1;
      const solid=V.bounds(cv.getContext('2d'),7);
      if(!bb.count||!solid.count||(!raw&&edge&&(solid.left===0||solid.top===0||solid.right>=cv.width-1||solid.bottom>=cv.height-1)))
        throw Error('第'+(i+1)+'コマが空か、画像の端で切れています。位置や透過を確認してください。');
      checks.frames.push({i,unchanged:!!raw,ms:M.atMs(M.clip(p),i),bounds:bb,edge,visibleBounds:solid,clear:cv.width*cv.height-bb.count});
      const name=prefix+'_透過_'+pad(i+1)+'.png';
      if(kind==='current')return {name,blob:raw?new Blob([bytes(raw)],{type:'image/png'}):await frameBlob(cv),checks};
      if(kind==='proof')return {name:prefix+'_確認用_非透過_'+pad(i+1)+'.png',blob:await frameBlob(grid([cv],1,true)),checks};
      if(['archive','pack'].includes(kind)) {
        const data=raw||png(cv);
        packFrames.push({name,pngBase64:data});
        if(kind==='archive'){
          entries.push(['frames/'+name,bytes(data)]);
          entries.push(['proof/'+prefix+'_確認用_非透過_'+pad(i+1)+'.png',bytes(png(grid([cv],1,true)))]);
        }
      }
      if(['sheet','archive'].includes(kind))frames.push(cv);
      if(kind==='apng'||kind==='archive')anim.push(bytes(png(cv)));
      report((i+1)/selected.length);
      if(i%3===2)await new Promise(r=>setTimeout(r,0));
    }
    if(anim.length){
      const movie=root.ValdiaMedia.animation(anim,selected.map(i=>M.atMs(M.clip(p),i)));
      if(kind==='apng')return {name:prefix+'_再生用.apng',blob:movie,checks};
      entries.push([prefix+'_再生用.apng',new Uint8Array(await movie.arrayBuffer())]);
    }
    if(kind==='sheet')return {name:prefix+'_連番シート_透過.png',blob:await frameBlob(grid(frames,cols)),checks};
    const pack=params.direct?{schema:Pack.SCHEMA,version:1,...timings(p,native),
      ...(params.targetPose?{pose:params.targetPose}:{}),source:'valdia-motion-studio',frames:packFrames}:meta(p,packFrames,native,factor);
    // A victory sheathing is a separate local track, not the generic
    // recovery between two attacks. Keep the original cel durations.
    if(p.action==='sheathe'&&p.role==='foot'&&['mira','felix'].includes(p.current)){
      Object.assign(pack,timings(p,native),{pose:'sheathe',stowActor:p.current,frames:packFrames});
      delete pack.order;
    }
    if(!art&&Object.hasOwn(M.specials,p.action))pack.technique=p.action;
    // Cancel the sheet's fit margin at the very same foot anchor in battle.
    if(!art&&p.role!=='horse'){
      // The editor already applies cm/178 at the planted foot. Remove that
      // factor from the baked pose once, retaining custom studio adjustments.
      const base=Object.hasOwn(M.heights,p.current)?M.heights[p.current]/M.heights.mira:1;
      const scale=p.role==='rider'?1:V.figureScale(p.action==='collapse'&&!!V.recoilImage(M.who(p)));
      pack.figureScale=Math.min(2,scale/(cam.scale*base));
      if(p.role==='rider'&&p.action==='collapse')pack.dismount=true;
    }
    if(!art&&(Object.hasOwn(M.specials,p.action)||['charge','slash','thrust','guard'].includes(p.action))&&['spear','sword','axe','dagger'].includes(M.who(p).weapon)){
      // Keep a measured blade axis on each cel, including held copies.
      const points=all.map(i=>{
        const z=R.solve(p,i);
        const xy=pt=>[(cam.cx+pt[0]*z.worldScale*cam.scale)/768,(cam.cy+pt[1]*z.worldScale*cam.scale)/512];
        return [...xy(z.weapon.grip),...xy(z.weapon.axe?.contact??z.weapon.tip)];
      });
      pack.weaponAxes=(pack.order||all).map(i=>points[i]);
    }
    if(!art&&['slash','snipe','thrust','charge'].includes(p.action)&&M.who(p).weapon==='bow'&&pack.impact!=null){
      // The release pose has no painted arrow. Store the nock and tip in
      // the same fitted cel space for playback, including mirrored imports.
      const z=R.solve(p,M.clip(p).impact),k=z.worldScale*cam.scale;
      const xy=pt=>[(cam.cx+pt[0]*k)/768,(cam.cy+pt[1]*k)/512];
      const {nock,tip}=z.weapon.bow;
      const axis=[...xy(nock),...xy(tip)];
      if(axis.every(x=>x>=0&&x<=1))pack.arrowRelease=axis;
    }
    if(!art&&p.action==='guard'&&R.solve(p,0).shield){
      const edges=all.map(i=>{
        const z=R.solve(p,i),k=z.worldScale*cam.scale;
        const [x,...ys]=z.shield.edge;
        return [(cam.cx+x*k)/768,...ys.map(y=>(cam.cy+y*k)/512)];
      });
      pack.shieldEdges=(pack.order||all).map(i=>edges[i]);
    }
    checks.exposureExact=pack.exposureExact??true;
    await checkPack(pack);
    if(kind==='pack')return {name:prefix+'_バトル用.json',blob:json(pack),checks};
    if(kind!=='archive')throw Error('出力形式が不正です。');
    entries.push([prefix+'_バトル用.json',JSON.stringify(pack)]);
    entries.push([prefix+'_工房モーション.json',JSON.stringify(motion(p,factor,native),null,2)]);
    entries.push(['検査値.json',JSON.stringify(checks,null,2)]);
    entries.push([prefix+'_連番シート_透過.png',bytes(png(grid(frames,cols)))]);
    entries.push([prefix+'_一覧確認用_非透過.png',bytes(png(grid(frames,cols,true)))]);
    return {name:prefix+'_動作一式.zip',blob:zip(entries),checks};
  }
  root.ValdiaIO={viewSheet,nativeSheet,nativeRender,transportSheet,sourceArt,sourceActions,addTransport,examples,produce,zip,bytes,json,png,download,split,decodeFile,imageFile,importSequence,readTransport,referenceInfo,
    directionText,poseData,range,grid,render,fit,checkMaster,checkPack,timings};
})(globalThis);
