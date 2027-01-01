/* Canvas2D adapter. All input images are local PNGs. Each sheet is keyed by actor,
 * action, mount and camera. Never fall back to another person's painted part. */
(function(root) {
  'use strict';
  const M=root.ValdiaModel, R=root.ValdiaRig, D=root.ValdiaDraw;
  const {pi,tau,D:rad,cos,sin,ease,between,sub,add,mul}=R.math;
  const images=new Map(), w=768, h=512;
  const recoilImages=new WeakSet();
  const fittings=new WeakMap();
  function canvas(width=w,height=h) {
    const c=document.createElement('canvas');c.width=width;c.height=height;return c;
  }
  async function load(png) {
    if(images.has(png))return images.get(png);
    const src='data:image/png;base64,'+png;
    const img=new Image();
    img.src=src;
    try{ await img.decode(); }catch{ throw Error('PNGを開けません。ファイル形式を確認してください。'); }
    if(!img.width||!img.height||img.width>4096||img.height>4096)throw Error('PNGの幅と高さは4096px以内です。');
    // Only exact published cels have measured landmarks.
    const bytes=png.length/4*3-(png.endsWith('==')?2:png.endsWith('=')?1:0);
    if(img.height===512&&root.ValdiaGear.possible(bytes)){
      const mark=await root.ValdiaGear.identify(Uint8Array.from(atob(png),ch=>ch.charCodeAt(0)));
      if(mark){
        fittings.set(img,mark);
        if(bytes===210713)recoilImages.add(img);
      }
    }
    images.set(png,img);return img;
  }
  function used(p) {
    const set=new Set();
    for(const a of Object.values(p.cast)){
      for(const part of Object.values(a.parts))set.add(part.png);
      for(const row of a.views||[])set.add(row.png);
      for(const it of a.stills||[])set.add(it.row.png);
      for(const c of Object.values(a.clips))for(const sheet of Object.values(c.sheets))
        for(const row of sheet.frames)set.add(row.png);
    }
    return set;
  }
  async function prepare(p) {
    M.validate(p);
    const next=used(p);
    for(const png of next)await load(png);
    return p;
  }
  function prune(projects,references=new Map()) {
    const keep=new Set(projects.flatMap(p=>Array.from(used(p))));
    for(const sheet of references.values())for(const row of sheet)keep.add(row.png);
    for(const png of images.keys())if(!keep.has(png))images.delete(png);
  }
  const partKey=(slot,angle,expr='auto')=>[slot,M.sector(angle),expr].join('/');
  const activeSheet=pose=> {
    const s=pose.c.sheets[M.sector(pose.angle)];
    return s&&Math.abs(((s.angle-pose.angle+540)%360)-180)<.05?s:null;
  };
  const sheetFrame=pose=>activeSheet(pose)?.frames[Math.min(pose.c.frames-1,Math.floor(pose.f+1e-6))];
  const sheetScale=(img,frame)=>Math.min(w/img.width,h/img.height)*frame.scale;
  function transformImage(c,img,part,position,rotation,size,dir=1){
    const k=size*part.size/100/Math.max(img.width,img.height);
    c.save();c.translate(...position.slice(0,2));c.rotate(rotation);
    c.translate(part.x,part.y);c.rotate(part.rotation*rad);
    c.globalAlpha*=part.opacity;c.scale(k*dir,k);c.drawImage(img,-img.width*.5,-img.height*.5);c.restore();
  }
  function sprite(c,pose,slot,pos,ang,size,opt) {
    const parts=pose.a.parts,yaw=opt.yaw==null?pose.angle:opt.yaw/rad;
    const part=parts[partKey(slot,yaw,opt.expression)]||parts[partKey(slot,yaw,'auto')];
    const img=part&&images.get(part.png);
    if(!img)return false;
    // The weapon sprite is centered on its grip, not the center of its blade.
    transformImage(c,img,part,pos,ang,size,opt.dir??1);
    return true;
  }
  function reference(c,pose) {
    const r=pose.a.parts[partKey('reference',pose.angle)];
    if(r)transformImage(c,images.get(r.png),r,[pose.origin[0],256],0,380);
  }
  // Only the original right-facing recoil cel has these landmarks. Its two
  // rigid cutouts follow the skull and the tie with separate rotations.
  function recoilParts(img){
    return (c,z,slot,pos,rotation)=>{
      if(slot!=='head'&&slot!=='knot')return false;
      c.save();
      c.translate(pos[0],pos[1]);c.rotate(rotation);c.scale(z.dir,1);
      c.rotate(.29);c.scale(.827,.827);c.translate(-314,-85);
      if(slot==='knot'){
        c.translate(289,67);
        const settle=ease(z.b.fall,7.5,12);
        c.rotate(-.66*rotation*z.dir-.38*(1-z.b.flow)+.62*settle);
        c.translate(-289,-67);
        c.clip(new Path2D('M220 36H299L299 72L277 100L278 135H220Z'));
      }else{
        c.clip(new Path2D('M288 38H368V105L344 106L333 108L313 112L301 116L282 107L276 84L279 67Z'));
      }
      c.drawImage(img,220,36,148,99,220,36,148,99);c.restore();return true;
    };
  }
  function recoilImage(a){
    if(a.id!=='mira')return;
    const frames=a.clips['foot-hurt']?.sheets[1]?.frames;
    return frames?.map(row=>images.get(row.png)).find(img=>recoilImages.has(img));
  }
  const figureScale=hasRecoil=>hasRecoil?1.226:1.17;
  // The studio shares the three profile drawings used by the battle view.
  // A colour, hair, expression or PNG edit always takes precedence.
  const profiles=new Map();
  async function loadProfiles(base='../trial-art/'){
    if(profiles.size===3)return;
    const rev='?v=20261228-5',image=new Image();
    image.src=base+'heads.webp'+rev;
    const [manifest]=await Promise.all([fetch(base+'index.json'+rev).then(r=>r.json()),image.decode(),root.ValdiaTurns?.load(),
      root.ValdiaActing?.load().catch(()=>{}),root.ValdiaKit?.load().catch(()=>{})]);
    for(const id of ['gareth','gina','felix']){
      const row=manifest.heads[id];
      const [x,y,w,h]=row.box;
      if(x>=0&&y>=0&&w>0&&h>0&&x+w<=image.width&&y+h<=image.height)
        profiles.set(id,{...row,image});
    }
  }
  function profileFor(z,angle){
    const a=z.a,part=profiles.get(a.id);
    if(!part||a.visor||a.views||angle<60||angle>110||z.k.expr!=='auto')return;
    const source=M.people[a.id];
    if(a.style!==source[3]||a.hair!==source[4]||a.skin!==source[8]||
       Object.keys(a.parts).some(key=>key.startsWith('head/')))return;
    return (c,z,slot,pos,rotation,size,opt)=>{
      if(slot!=='head')return sprite(c,z,slot,pos,rotation,size,opt);
      const {image,box,x,y}=part,k=part.ratio*M.headScale(a);
      c.save();c.translate(pos[0],pos[1]);c.rotate(rotation);c.scale(k*z.dir,k);
      c.drawImage(image,...box,-x,-y,box[2],box[3]);c.restore();
      return true;
    };
  }
  function partsFor(z){
    const angle=Math.abs((z.angle+540)%360-180);
    const acting=root.ValdiaActing?.head(z);
    if(acting)return (...args)=>sprite(...args)||acting(...args);
    const profile=profileFor(z,Math.abs((z.angle+z.k.head+540)%360-180));
    if(profile)return profile;
    const img=z.p.action==='collapse'&&angle>=46&&angle<=94&&z.k.expr==='auto'&&
      !z.a.visor&&!Object.keys(z.a.parts).some(key=>key.startsWith('head/'))&&recoilImage(z.a);
    const parts=img?recoilParts(img):root.ValdiaTurns?.head(z);
    return parts?(...args)=>sprite(...args)||parts(...args):sprite;
  }
  function drawRig(c,z,opt={}) {
    c.save();c.translate(...z.origin);c.scale(z.worldScale,z.worldScale);
    c.lineCap='round';c.lineJoin='round';
    const d=D.make(c,z,{sprite:opt.noParts?null:(opt.sprite??partsFor(z))});
    if(!opt.noParts&&!opt.noKit)d.kit=root.ValdiaKit?.forActor(z.a);
    root.ValdiaHuman.render(d,root.ValdiaHorse.render);
    c.restore();
  }
  function paintBlade(c,b,s) {
    // Mask only the user-picked free span. A single rigid blade in canvas units
    // is redrawn over the chosen anchor at identical length on all guide frames.
    const len=Math.hypot(b.x2-b.x1,b.y2-b.y1);
    c.save();c.translate(b.x1,b.y1);c.rotate(Math.atan2(b.y2-b.y1,b.x2-b.x1));
    c.clearRect(.5,-b.radius,len+6,b.radius*2);
    c.scale(1/s,1/s);
    const L=b.length;
    const steel=c.createLinearGradient(0,-5,0,5);
    ['#e6f3fc','#8799b2','#f1f9ff','#7b8199','#d1ddeb'].forEach((v,i)=>steel.addColorStop(i/4,v));
    const path=new Path2D('M-1 -5.1 L'+(L-32)+' -4.5 '+L+' 0 '+(L-30)+' 4.5 -1 5.1Z');
    c.fillStyle=steel;c.fill(path);c.strokeStyle='#2b2431';c.lineWidth=1.45;c.stroke(path);
    c.strokeStyle='#fcffff';c.lineWidth=1;c.beginPath();c.moveTo(1,-.32);c.lineTo(L-6,0);c.stroke();c.restore();
  }
  function art(c,row) {
    const img=images.get(row.png);
    if(!img)throw Error('作画連番を読み込めませんでした。');
    const s=sheetScale(img,row);
    c.save();c.translate(w/2+row.x,h/2+row.y);c.scale(s,s);
    c.translate(-img.width/2,-img.height/2);
    const mark=fittings.get(img);
    const sheath=front=>{
      c.save();c.translate(img.width*.512,img.height*.9);
      root.ValdiaGear.paint(c,mark,1,front);c.restore();
    };
    if(mark&&!mark.window)sheath(false);
    c.drawImage(img,0,0);
    if(mark?.window)sheath(true);
    if(row.blade)paintBlade(c,row.blade,s);
    c.restore();
  }
  function originalToScreen(row,x,y,inverse=false) {
    const img=images.get(row.png),s=sheetScale(img,row);
    return inverse?[(x-w/2-row.x)/s+img.width/2,(y-h/2-row.y)/s+img.height/2]
      :[(x-img.width/2)*s+w/2+row.x,(y-img.height/2)*s+h/2+row.y];
  }
  function scene(c,z,opts={}){
    c.save();
    const row=sheetFrame(z);
    let painted=!!(row&&(opts.art??z.c.showArt));
    if(painted)art(c,row);
    else drawRig(c,z,opts);
    c.restore();return painted;
  }
  const handleNames={root:'腰',lean:'上体',head:'頭',r:'右手',l:'左手',blade:'武器',rLeg:'右足',lLeg:'左足',neck:'馬の首',poll:'鼻先',tail:'馬の尾'};
  function skeleton(c,z,opt={}) {
    const {screen:S,horse,arms,legs,head,shoulders,body}=z;
    const zoom=opt.zoom||1,guide=opt.guide===true;
    c.save();c.lineCap='round';c.lineJoin='round';
    const colors=guide?['#ef6756','#4695ea','#0e817d','#e5aa19']:['#ff9074','#75cbff','#99ede4','#ffca69'];
    function line(points,col,weight=1.8) {
      c.beginPath();points.map(p=>S(p)).forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
      c.strokeStyle='#15203399';c.lineWidth=(weight+2.35)/zoom;c.stroke();
      c.strokeStyle=col;c.lineWidth=weight/zoom;c.stroke();
    }
    function dot(point,col,r=3,solid=false) {
      const p=S(point);
      c.beginPath();c.arc(p[0],p[1],r/zoom,0,tau);
      c.fillStyle=solid?col:'#19202b';c.fill();
      c.strokeStyle=solid?'#fff':col;c.lineWidth=(solid?1.35:1.65)/zoom;c.stroke();
    }
    if(horse){
      line([horse.rump,horse.saddle,horse.neck,horse.poll,horse.jaw],colors[2]);
      line(horse.tail,colors[2],1.5);
      for(const l of horse.legs){
        const col=colors[l.side>0?1:0];
        line([horse.center,l.upper,l.elbow,l.knee,l.fetlock,l.toe],col);
        for(const p of [l.upper,l.elbow,l.knee,l.fetlock,l.toe])dot(p,col);
      }
    }
    if(z.p.role!=='horse'){
      line([body,shoulders,z.neck,head],colors[2],2.6);
      if(['tail','long'].includes(z.a.style))line(z.tail,colors[2],1.15);
      if(['sword','dagger'].includes(z.a.weapon))line([z.sheath,z.sheathEnd],colors[3],1.32);
      const local=point=>R.project(point,-z.yaw);
      if(guide&&z.a.cape){
        const track=z.cape.map(row=>row.center);
        const rows=root.ValdiaHuman.capeRows(z);
        const cloth="#81ded9";
        for(const j of [0,1])line(rows.map(row=>local([...row[j],0])),cloth,.9);
        for(let i=0;i<rows.length;i+=2)line(rows[i].map(q=>local([...q,0])),cloth,.72);
        line(track,cloth,1.52);
        for(let i=2;i<track.length;i+=2)dot(track[i],cloth,2.25);
      }
      for(const id of ['L','R']){
        const col=colors[id==='R'?0:1],a=arms[id],l=legs[id];
        line([shoulders,a.shoulder,a.elbow,a.wrist],col,2.4);
        const joints=R.shoePose(z,l).joints.map(local);
        line([body,l.hip,l.knee,l.ankle],col,2.4);
        line(joints,col,1.95);
        dot(joints[1],col,2.4);
        dot(joints[2],col,2,l.contact||l.kneeContact);
        for(const p of [a.shoulder,a.elbow,l.hip,l.knee])dot(p,col,3.1);
      }
      if(z.weapon.axe){
        const {butt,poll,contact,corners}=z.weapon.axe;
        if(!z.weapon.released)line([arms.R.wrist,z.weapon.hand],colors[0],2.4);
        for(const points of [[butt,z.weapon.tip],[poll,contact],corners])line(points.map(local),colors[3],2.3);
        dot(local(contact),colors[3]);
      }else if(z.weapon.bow){
        const {ends,string,tip,nock,show}=z.weapon.bow;
        line([ends[0],z.weapon.grip,ends[1]].map(local),colors[3],2.4);
        line([ends[0],string,ends[1]].map(local),colors[3],1.25);
        if(show){
          line([nock,tip].map(local),colors[0],2.4);
          dot(local(tip),colors[0]);
        }
      }else line([z.weapon.hand,local(z.weapon.tip)],colors[3],2.3);
      if(z.shield)line([arms.L.wrist,local(z.shield.center),local(z.shield.block)],colors[2],1.45);
      const [x,y]=S(head);
      const headK=z.worldScale*M.headScale(z.a);
      c.beginPath();c.ellipse(x,y,19*headK,24*headK,0,0,tau);c.lineWidth=1.35/zoom;c.strokeStyle=colors[2];c.stroke();
      line([head,add(head,R.turn([0,0,23],z.headTurn))],colors[2]);
    }
    for(const [id,point] of Object.entries(z.handles)){
      const col=id==='r'||id==='rLeg'?colors[0]:id==='l'||id==='lLeg'?colors[1]:id==='blade'?colors[3]:colors[2];
      const chosen=opt.active===id;
      if(chosen)dot(point,'#fff',10);
      dot(point,col,guide?3:5.5,true);
    }
    c.restore();
  }
  function contacts(z){
    const hooves=z.horse?z.horse.legs.map(l=>({key:l.id,name:({FL:'左前',FR:'右前',HL:'左後',HR:'右後'})[l.id],on:l.step.contact,p:z.screen(l.toe)})):[];
    if(z.horse&&z.b.fall==null)return hooves;
    return hooves.concat(Object.entries(z.legs).map(([id,l])=>({key:id,
      name:(id==='R'?'右':'左')+(l.kneeContact?'膝':'足'),
      on:!!l.kneeContact||l.contact&&l.error<.2,p:z.screen(l.kneeContact?l.knee:l.ankle)})));
  }
  function guides(c,z,zoom) {
    const feet=contacts(z);
    c.save();c.lineCap='round';
    for(const foot of feet){
      const [x]=foot.p;
      c.globalAlpha=foot.on?1:.5;
      c.lineWidth=(foot.on?3:1)/zoom;
      c.strokeStyle=foot.on?'#6bedcd':'#b9e4ee';
      c.beginPath();c.moveTo(x-12,461);c.lineTo(x+12,461);c.stroke();
    }
    c.restore();
  }
  function bounds(c,threshold=5) {
    const {width:w,height:h}=c.canvas, img=c.getImageData(0,0,w,h);
    let left=w,right=-1,top=h,bottom=-1,count=0;
    for(let i=3,n=0;i<img.data.length;i+=4,n++) {
      if(img.data[i]<threshold)continue;
      const x=n%w, y=Math.floor(n/w);
      left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);count++;
    }
    return {left,right,top,bottom,count};
  }
  function checker(c,width,height,n=16){
    c.fillStyle='#e6e6ec';c.fillRect(0,0,width,height);c.fillStyle='#c1c5d0';
    for(let i=0;i<height;i+=n)for(let j=(i/n%2)*n;j<width;j+=n*2)c.fillRect(j,i,n,n);
  }
  function portrait(c,z,opts={}){
    const d=D.make(c,z);
    c.save();c.lineCap='round';c.lineJoin='round';
    const yaw=(opts.angle??z.angle)*rad;
    const size=Math.min(c.canvas.width,c.canvas.height)/72;
    c.translate(c.canvas.width/2,c.canvas.height*.51);c.scale(size,size);
    const light=M.outfitOf(z.a)!=='plate',coat=light?z.a.cloth:z.a.metal;
    const fabric=w=>light?d.grad(-w,0,w,0,D.tone(coat,-.5),D.tone(coat,.17),D.tone(coat,-.32)):d.metal(coat,w);
    d.shape('M-46 52 Q-44 29 -14 23 L-10 17 H10 L14 23 Q42 27 48 52Z',fabric(38));
    d.shape('M-16 21 Q0 18 16 21 L15 35 H-16Z',fabric(15));
    d.line('M-15 22 Q0 19 16 22',d.gold(16),1.65);
    if(z.a.uniform){
      const col=z.a.cloth;
      d.shape('M-41 38 Q-28 18 -8 26 Q14 33 31 28 L47 44 H-46Z',d.grad(0,24,0,42,D.tone(col,.18),col,D.tone(col,-.66)));
      d.line('M-32 32 Q-23 29 -2 34 Q18 38 29 31',d.gold(32),1.2);
      d.button(13,32,3.84);
    }
    if(z.a.visor&&z.a.nation){
      root.ValdiaAttire.soldier(d,[0,0],0,true);
      c.restore();return;
    }
    if(z.a.visor&&!opts.unmasked){
      c.scale(.79,.79);root.ValdiaHuman.helmet(d,[0,0],0);c.restore();return;
    }
    if(['long','tail'].includes(z.a.style)&&cos(yaw)>-.02) {
      d.transform([-12*sin(yaw),-19],0,sin(yaw)<0?-1:1,1);
      d.shape('M3 0 C-13 -20 -35 5 -14 34 Q-17 8 1 4Z',d.grad(-21,0,0,10,D.tone(z.a.hair,.34),z.a.hair,D.ink));
      d.restore();
    }
    root.ValdiaFace.face(d,[0,-2],yaw);
    c.restore();
  }
  // Battle dialogue framing is independent of the full-body camera.
  function expression(z,expr,size=256) {
    const cv=canvas(size,size);
    const fixed={...z,b:{...z.b,expr,blink:0}};
    portrait(cv.getContext('2d'),fixed,{angle:15*z.dir,unmasked:true});
    return cv;
  }
  root.ValdiaRender={w,h,expression,canvas,load,images,loadProfiles,prepare,prune,partKey,activeSheet,sheetFrame,
    originalToScreen,art,scene,recoilParts,recoilImage,figureScale,skeleton,guides,contacts,reference,bounds,checker,portrait,handleNames};
})(globalThis);
