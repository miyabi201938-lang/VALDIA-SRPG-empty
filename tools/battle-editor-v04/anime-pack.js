/* 端末の作画・試聴パック。リモートの素材庫から独立し、絵と音以外は実行しない。 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaAnime=api;
})(globalThis,function(root){
  'use strict';
  const M=root.ValdiaModel??(typeof module==='object'?require('./motion-studio/model'):null);
  const schema='valdia-battle-screening-v1',limit=76*1024*1024;
  const O=root.ValdiaOpponents??(typeof module==='object'?require('./opponents'):null);
  const Acting=root.ValdiaPerformanceCels??(typeof module==='object'?require('./performance-cels'):null);
  const sheets={knightArt:6,knightTravel:6,knightFall:6,miraFall:6,ride:6,lance:6,dismount:6,horseStep:6,
    footArt:6,footTravel:6,footFall:6,footWait:6,footRelease:6,serena:6};
  const need=(v,msg)=>{if(!v)throw Error(msg||'作画パックの形式が違います。')};
  const map=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const coord=x=>Number.isFinite(x)&&Math.abs(x)<=1700;
  function bytes(base64,max){
    need(typeof base64==='string'&&base64.length>0&&base64.length<=max*4/3+4,'素材サイズが上限を超えています。');
    const raw=atob(base64);
    need(raw.length<=max);
    const b=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
    return b;
  }
  async function hash(data){
    need(root.crypto?.subtle,'音声の照合には HTTPS または localhost が必要です。');
    const sum=await root.crypto.subtle.digest('SHA-256',data);
    return Array.from(new Uint8Array(sum),n=>n.toString(16).padStart(2,'0')).join('');
  }
  function inspectPNG(data){
    const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
    need(data.length>=33&&view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a&&
      view.getUint32(8)===13&&view.getUint32(12)===0x49484452&&data[24]===8&&data[25]===6,'8bit RGBA PNGを指定してください。');
    const w=view.getUint32(16),h=view.getUint32(20);
    need(w>0&&h>0&&w<=1536&&h<=1536,'PNGの大きさが対象外です。');
    for(let i=8;i+12<=data.length;){
      const n=view.getUint32(i),type=view.getUint32(i+4);
      need(type!==0x6163544c&&i+n+12<=data.length,'静止画PNGを指定してください。');
      i+=n+12;
      if(type===0x49454e44){need(i===data.length);return w*h}
    }
    throw Error('PNGが途中で切れています。');
  }
  function voiceInfo(v){
    need(map(v)&&v.status==='unapproved-preview'&&/^[a-f0-9]{64}$/.test(v.sha256)&&
      typeof v.text==='string'&&v.text.trim()&&v.text.length<=300,'試聴ファイルを確認してください。');
    if(v.provider==='sound')need(Object.hasOwn(M.heights,v.person),'話者を確認してください。');
    else need(v.person==='mira'&&v.provider==='fish-audio'&&v.model==='s3-pro-free'&&
      /^[a-f0-9]{32}$/i.test(v.reference_id),'ミラの無料試聴ファイルを確認してください。');
  }
  async function audio(v,horse){
    if(!horse)voiceInfo(v);
    else need(map(v)&&/^[a-f0-9]{64}$/.test(v.sha256),'セレナの音声を確認してください。');
    const data=bytes(v.mp3,1024*1024);
    need((data[0]===73&&data[1]===68&&data[2]===51||data[0]===255&&(data[1]&224)===224)&&
      await hash(data)===v.sha256,'試聴ファイルのハッシュが一致しません。');
    return horse?{horse,hash:v.sha256,data}:{person:v.person,text:v.text,provider:v.provider,hash:v.sha256,data};
  }
  function shape(raw){
    need(raw?.schema===schema&&raw.status==='unapproved-preview'&&['faces','figures','heads','voices'].every(k=>map(raw[k])));
    for(const id of [...Object.keys(raw.heads),...Object.keys(raw.faces)])need(O.portraitIds.has(id),'未対応の人物です。');
    for(const [k,rows] of Object.entries(raw.figures)){
      need(Object.hasOwn(sheets,k)&&Array.isArray(rows)&&rows.length===sheets[k],'連番の動作名と枚数を確認してください。');
      for(const {lance} of rows)if(lance!=null)need(
        ['ride','lance','dismount','horseStep','serena'].includes(k)&&Array.isArray(lance)&&lance.length===4&&
        lance.every(coord)&&Math.abs(lance[2])<=90&&[0,1].includes(lance[3]),'槍の支点を確認してください。');
    }
    for(const entry of [...Object.values(raw.heads),...Object.values(raw.figures).flat()]){
      need(map(entry)&&coord(entry.x)&&coord(entry.y)&&Number.isFinite(entry.ratio)&&entry.ratio>=.05&&entry.ratio<=2.5&&
        (entry.axis==null||Array.isArray(entry.axis)&&entry.axis.length===4&&entry.axis.every(coord)),'接地位置か縮尺が不正です。');
    }
    need(Object.keys(raw.voices).length<=100&&Object.values(raw.voices).every(v=>{voiceInfo(v);return true}));
    if(raw.serena!=null)need(map(raw.serena)&&Object.keys(raw.serena).every(k=>['joy','grief'].includes(k)),'馬の音声名を確認してください。');
    need(Object.keys(raw.voices).length+Object.keys(raw.faces).length+Object.keys(raw.figures).length+Object.keys(raw.heads).length>0);
  }
  function media(){
    const urls=[],shots=new Map(),faces=new Map(),heads=new Map(),voices=new Map(),images=new Map(),calls=new Map(),efforts=new Map();
    let pixels=0;
    const dispose=()=>{for(const url of urls)URL.revokeObjectURL(url);urls.length=0;images.clear()};
    let bundled=null;
    async function png(s){
      const data=bundled?await bundled.readPNG(s):bytes(s,2500000);
      need(data instanceof Uint8Array&&data.byteLength<=2500000,'作画ファイルのサイズを確認してください。');
      pixels+=inspectPNG(data);
      need(pixels<=30000000,'展開時の画像容量が大きすぎます。');
      const url=URL.createObjectURL(new Blob([data],{type:'image/png'}));urls.push(url);
      const image=new Image();image.src=url;await image.decode();
      images.set(url,image);return {url,image,data};
    }
    async function item({png:source,x,y,axis,ratio,lance},sheet,index){
      const {image,url,data}=await png(source);
      // Never add a second scabbard to a personal drawing. A previous
      // unadorned trial PNG must match the art AND its registration.
      const bare=sheet&&await root.ValdiaTrialArt?.original(sheet,index,data,x,y,ratio);
      return {image,url,x,y,axis,ratio,lance,bare};
    }
    async function open(file){
      need(file.size<=limit,'76MB以内の作画パックを指定してください。');
      // Only code bundled with a private preview can supply binary assets.
      // An uploaded JSON file never controls a URL or initiates a request.
      bundled=typeof file.readPNG==='function'&&!(file instanceof Blob)?file:null;
      const raw=bundled?file.manifest:JSON.parse(await file.text());shape(raw);
      try{
        for(const [k,call] of Object.entries(raw.serena??{}))calls.set(k,await audio(call,k));
        for(const row of Object.values(raw.voices)){
          const id=Track.key(row.person,row.text);
          need(!voices.has(id),'同じ人物のセリフが重複しています。');
          voices.set(id,await audio(row));
        }
        const tasks=[];
        for(const [id,source] of Object.entries(raw.faces))tasks.push(async()=>faces.set(id,(await png(source)).url));
        for(const [id,part] of Object.entries(raw.heads))tasks.push(async()=>heads.set(id,await item(part)));
        for(const [name,rows] of Object.entries(raw.figures)){
          const list=[];
          rows.forEach((row,index)=>tasks.push(async()=>{list[index]={...await item(row,name,index),sheet:name,index}}));
          shots.set(name,list);
        }
        // Finish in-flight decodes before disposing URLs on failure.
        let cursor=0,problem;
        async function worker(){
          while(cursor<tasks.length&&!problem){
            try{await tasks[cursor++]()}catch(e){problem=e}
          }
        }
        await Promise.all(Array.from({length:bundled?6:3},worker));
        if(problem)throw problem;
      }catch(e){dispose();throw e}finally{bundled=null}
    }
    return {open,dispose,shots,voices,heads,faces,images,calls,efforts};
  }
  // A private file is never serialized into the scene JSON, regular draft, store or index.
  async function keep(file){
    return new Promise((resolve,reject)=>{
      const req=root.indexedDB.open('valdia-screening',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('local');
      req.onerror=()=>reject(req.error);
      req.onblocked=()=>reject(Error('別のタブで作画パックを使用中です。'));
      req.onsuccess=()=>{
        const db=req.result;
        try{
          const tx=db.transaction('local',file===undefined?'readonly':'readwrite');
          const target=tx.objectStore('local');
          const row=file===undefined?target.get('trial'):file===null?target.delete('trial'):target.put(file,'trial');
          tx.oncomplete=()=>{db.close();resolve(row.result)};
          tx.onabort=()=>{db.close();reject(tx.error)};
        }catch(e){db.close();reject(e)}
      };
    });
  }
  const portraits=new Map();
  function drawn(role,expr='normal',person='enemy'){
    const key=(role?.portraitId||role?.id||person)+'/'+expr;
    if(!portraits.has(key)){
      const M=root.ValdiaModel,p=M.project();
      if(role)p.cast.enemy=O.dress(M.guardModel('enemy',role.title,role.weapon),role);
      else if(!Object.hasOwn(p.cast,person))return '';
      M.select(p,role?'enemy':person,'foot','ready');
      // The right-hand dialogue plate flips the whole panel to face inwards.
      const z=root.ValdiaRig.solve(p,0,16);
      const cv=root.ValdiaRender.expression(z,expr,384);
      portraits.set(key,cv.toDataURL('image/png'));
      if(portraits.size>64)portraits.delete(portraits.keys().next().value);
    }
    return portraits.get(key);
  }
  let current=media(),enabled=true;
  const get=()=>current;
  const portrait=(role,expr)=>enabled&&current.faces.get(role.portraitId||role.id)||drawn(role,expr);
  function head(role,ally=null){
    const id=ally??role?.portraitId??role?.id;
    const part=enabled&&current.heads.get(id);
    if(!part)return;
    const facing=ally?1:-1;
    return (c,z,slot,pos,angle)=>{
      if(z.dir!==facing)return false;
      if(slot==='knot')return true;
      if(slot!=='head')return false;
      const k=part.ratio*M.headScale(z.a);
      c.save();c.translate(...pos.slice(0,2));c.rotate(angle);c.scale(k,k);
      paint(c,part,1);c.restore();return true;
    };
  }
  async function use(file,prepare){
    const next=media();
    try{
      if(file)await next.open(file);
      // Shipped media never enters the user file or IndexedDB. A missing
      // sound must not prevent the character art from being installed.
      const results=await Promise.allSettled([
        root.ValdiaTrialArt?.load(next),root.ValdiaTrialAudio?.load(next)
      ]);
      if(results[0].status==='rejected')next.artIssue=results[0].reason?.message;
      if(results[1].status==='rejected')next.audioIssue='同梱の音声を一部読み込めませんでした。';
      if(prepare){
        const issue=await prepare(next.voices,next.calls,next.efforts);
        if(issue)next.audioIssue=issue;
      }
    }catch(e){next.dispose();throw e}
    const prev=current;current=next;prev.dispose();enabled=true;
    return next;
  }
  // A painted hand tracks the hilt. The weapon length never scales with
  // individual cel crop ratios and the scoring point is the rendered tip.
  function lancePose(row,k){
    const [x,y,degrees,released]=row.lance;
    const angle=degrees*Math.PI/180;
    const hand={x:(x-row.x)*row.ratio*k,y:released?-15*k:(y-row.y)*row.ratio*k};
    return {hand,angle,released,tip:{x:hand.x+M.lance.reach*k*Math.cos(angle),y:hand.y+M.lance.reach*k*Math.sin(angle)}};
  }
  function paint(c,row,r){
    const {image,x,y,box=[0,0,image.width,image.height]}=row;
    if(row.breath){
      c.save();c.scale(r,r);c.translate(-x,-y);
      Acting.paint(c,row.breath,()=>c.drawImage(image,...box,0,0,box[2],box[3]));
      c.restore();return;
    }
    c.drawImage(image,...box,-r*x,-r*y,r*box[2],r*box[3]);
  }
  function draw(c,row,k){
    const r=k*row.ratio;
    const gear=root.ValdiaGear,mark=row.bare&&gear.placement(row.sheet,row.index);
    if(mark&&!mark.window)gear.paint(c,mark,k);
    paint(c,row,r);
    if(mark?.window)gear.paint(c,mark,k,true);
    if(row.lance){
      const {hand,angle,released}=lancePose(row,k);
      c.save();c.translate(hand.x,hand.y);c.rotate(angle);c.scale(k,k);
      root.ValdiaHuman.lance(root.ValdiaDraw.make(c,{}),!released);
      c.restore();
    }
  }
  function axis(row,p,k){
    if(row?.lance){
      const {hand,tip,angle}=lancePose(row,k);
      p.hand={x:p.x+hand.x,y:p.y+hand.y};
      p.tip={x:p.x+tip.x,y:p.y+tip.y,angle};return;
    }
    if(!row?.axis)return;
    const [gx,gy,tx,ty]=row.axis,r=row.ratio*k;
    p.hand={x:p.x+(gx-row.x)*r,y:p.y+(gy-row.y)*r};
    p.tip={x:p.x+(tx-row.x)*r,y:p.y+(ty-row.y)*r,angle:Math.atan2(ty-gy,Math.abs(tx-gx))};
  }
  function cell(z,a,role,side,scene){
    if(!enabled||!scene.motion?.enabled||!z||a.local||a.gesture||a.url&&!a.collapse)return;
    const config=scene.motion.sides[side],action=z.p.action,f=z.f;
    if(config.source==='local')return;
    const ordinary=role?.regular;
    const squad=role?.id==='mobile-infantry'&&(!ordinary||role.country.id===O.standard);
    const at=(key,n)=>current.shots.get(ordinary?key.replace(/^knight/,'foot'):key)?.[n];
    if(action==='collapse'&&a.collapse&&!z.horse){
      // Contact frames 5, 8, 12 are shared with the studio and foley.
      const idx=f<1.49?-1:f<3.4?0:f<5?1:f<8?2:f<10?3:f<12?4:5;
      if(side==='ally'&&config.character==='mira'&&config.weapon==='sword'&&
          (!config.classId||config.classId==='mobile-infantry')&&idx>=0)return at('miraFall',idx);
      if(side==='enemy'&&squad&&config.weapon==='sword')
        return idx<0?at('knightArt',5):at('knightFall',idx);
      return;
    }
    if(side==='ally'&&config.character==='lucas'&&config.weapon==='spear'&&z.horse){
      const ending=z.ending;
      if(ending?.elapsed>=0&&current.shots.has('serena')){
        const t=ending.elapsed;
        if(ending.kind==='grief'&&action==='collapse')return at('serena',t<.31?0:t<.65?1:2);
        if(ending.kind==='joy')return at('serena',t<.24?3:t<.95?4:t<1.37?5:3);
      }
      if(action==='gallop')return at('ride',Math.floor(f/2)%6);
      if(action==='collapse'&&a.collapse)return at('dismount',f<1.5?0:f<3?1:f<5?2:f<8?3:f<12?4:5);
      if(action==='stand'){
        const t=z.b.brace;
        if(t>0&&t<1)return at('horseStep',t<.16?0:t<.52?1:t<.68?2:t<.8?3:t<.96?4:5)||at('lance',0);
        return Acting.rider(at('lance',0),z.delivery);
      }
      if(action==='charge')return at('lance',f<1?0:f<3?1:f<5.5?2:f<7?3:f<8.7?4:f<10?5:0);
    }
    if(z.horse||side!=='enemy'||!role)return;
    if(!squad||config.weapon!=='sword'||!at('knightArt',0))return;
    const rest=at('knightArt',0);
    if(action==='run')return at('knightTravel',ordinary?Math.floor(f/2)%6:Math.floor(f/3)%4)||rest;
    if(action==='slash'||action==='thrust'){
      const u=f/(z.c.impact||6);
      const block=z.b.parry&&side==='enemy'&&scene.motion.sides.ally.character==='gareth';
      if(u<.16)return rest;
      if(u<.42)return ordinary?at('knightRelease',0)||rest:at('knightTravel',4)||rest;
      if(u<.78)return at('knightArt',1);
      if(block&&u>=.985&&u<1.24)return at('knightArt',2);
      if(ordinary&&z.b.parry&&u<1.24)return at('knightRelease',1)||at('knightArt',2);
      if(u<.985)return ordinary?at('knightRelease',1)||at('knightArt',1):at('knightTravel',5)||at('knightArt',1);
      if(u<1.14)return at('knightArt',2);
      if(z.b.parry&&u<1.48)return at('knightRelease',3)||at('knightArt',4);
      if(u<1.48)return at('knightArt',3);
      return u<1.72?at('knightRelease',u<1.63?2:3)||rest:rest;
    }
    if(action==='guard'&&f<7.5)return at('knightArt',4);
    if(action==='hurt'&&f<5.2)return at('knightArt',5);
    if(action==='dodge'&&f>1&&f<7)return at('knightRelease',f<2||f>=5?4:5)||at('knightArt',5);
    return at('knightWait',Math.floor(f/2)%6)||rest;
  }
  const Track=typeof module==='object'?require('./dialogue-track'):root.ValdiaDialogueTrack;
  return {schema,limit,bytes,hash,inspectPNG,voiceInfo,audio,shape,keep,media,use,get,drawn,portrait,
    cell,head,draw,axis,lancePose,active:()=>enabled,show:v=>{enabled=!!v}};
});
