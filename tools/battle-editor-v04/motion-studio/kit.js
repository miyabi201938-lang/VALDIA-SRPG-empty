/* 第17小隊の上衣・肩・前腕・すね。左右の手足の位置、武器、革帯は従来の骨格で決まる。
 * 関節の間だけを投影し、手や胴体を含む全身画を変形しない。 */
(function(root){
  'use strict';
  const M=typeof module==='object'?require('./model'):root.ValdiaModel;
  const ids=['mira','gareth','gina','felix','lucas'];
  const cells=[[1,254,318],[257,254,318],[513,254,318],[769,228,254],[999,136,310],[1137,134,310]];
  const source=typeof document==='object'&&document.currentScript?
    new URL('../trial-art/kit.webp?v=20261230-5',document.currentScript.src):null;
  const rad=Math.PI/180;
  // Centres of rotation in each sprite, relative to its transparent gutter.
  // Upper / lower pins lie inside the joint, not on the pointed silhouette.
  const pins={
    mira:  [[.51,.32,.30,.86],[.55,.21,.60,.94],[.52,.19,.39,.94]],
    gareth:[[.52,.32,.30,.86],[.54,.22,.55,.94],[.57,.19,.38,.94]],
    gina:  [[.51,.51,.32,.86],[.50,.11,.53,.94],[.50,.06,.50,.96]],
    felix: [[.48,.23,.60,.94],[.49,.10,.55,.94],[.50,.06,.47,.96]],
    lucas: [[.53,.34,.33,.86],[.54,.22,.43,.95],[.55,.19,.41,.94]]
  };
  // Crops in the 1086 × 1448 transparent original. Each item is drawn in
  // its parent bone's local frame. The rig still owns every contact point.
  const pieces={
    axe:['gareth',6,76,351,346],front:['gareth',408,12,271,453],back:['gareth',772,14,268,451],
    quiver:['gina',80,484,218,467],green:['gina',378,487,284,464],glove:['gina',720,570,358,259],
    dagger:['felix',94,962,174,477],blue:['felix',378,965,292,477],case:['felix',845,969,119,473]
  };
  let sheet,shadow,request,armory;
  async function loadProps(){
    const img=new Image();
    img.src=new URL('armory.webp?v=20270101-1',source);
    await img.decode();
    if(img.naturalWidth===1086&&img.naturalHeight===1448)armory=img;
  }
  function prop(d,key,x,y,w,h){
    if(!armory||!Object.hasOwn(pieces,key))return false;
    const [id,sx,sy,sw,sh]=pieces[key];
    if(d.a.id!==id||d.a.weapon!==M.people[id][2])return false;
    d.c.drawImage(armory,sx,sy,sw,sh,x,y,w,h);
    return true;
  }
  function load(){
    if(!source)return Promise.resolve();
    return request??=(async()=>{
      const img=new Image();img.src=source;await img.decode();
      if(img.naturalWidth!==1272||img.naturalHeight!==1600)throw Error('装備原画の寸法が不正です。');
      // Paint the shaded side once. No CSS filter or readback in the playback loop.
      const far=document.createElement('canvas');far.width=img.naturalWidth;far.height=img.naturalHeight;
      const c=far.getContext('2d');c.drawImage(img,0,0);
      c.globalCompositeOperation='source-atop';c.fillStyle='#110e284a';c.fillRect(0,0,far.width,far.height);
      shadow=far;sheet=img;
      await loadProps().catch(()=>{});
    })().catch(e=>{request=null;throw e});
  }
  function supports(a){
    if(!ids.includes(a.id)||a.visor||a.uniform||a.views)return false;
    const ref=M.people[a.id];
    return a.metal===ref[5]&&a.cloth===ref[6]&&a.gold===ref[7]&&M.outfitOf(a)===M.outfitOf({id:a.id});
  }
  function view(z){
    const yaw=z.yaw+z.b.twist*rad;
    const turn=Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)))/rad;
    // Front is drawn from the character's own left shoulder to their right hip.
    // Keep the archer's strap on that side when her twist crosses zero.
    const side=turn<23?1:Math.sin(yaw)<0?-1:1;
    // An oblique turn shows the side opening. A rear view uses the fitted
    // back under the moving cloak, never the front fasteners.
    return {side,index:turn<23?0:turn<65?1:turn<=127?2:-1,front:Math.abs(Math.cos(yaw))};
  }
  function draw(d,n,x,y,ang,w,h,u,v,far=false){
    const {c,a}=d,[left,width,height]=cells[n];
    c.save();c.translate(x,y);c.rotate(ang);
    if(w<0)c.scale(-1,1);
    c.drawImage(far?shadow:sheet,left,ids.indexOf(a.id)*320+1,width,height,
      -Math.abs(w)*u,-h*v,Math.abs(w),h);
    c.restore();
  }
  function torso(d,B,h,angle){
    const {a,pose}=d,{side,index,front}=view(pose);
    if(index<0||h<24)return false;
    const w=(d.light?82:90)*a.width*(.78+.22*front);
    const mid=index===0?.50:index===1?.456:.459;
    draw(d,index,B[0],B[1],angle,w*side,h*(d.light?1.19:1.21),mid,d.light?.176:.155);
    return true;
  }
  // Locate both pins after projection. A bracer can foreshorten as the fist
  // comes toward the lens. The cuff always ends at the wrist, even at 0°.
  function fit(pin,A,B,width,side){
    const [u,v,x,y]=pin,dx=B[0]-A[0],dy=B[1]-A[1],length=Math.hypot(dx,dy);
    const w=width*side,offset=w*(x-u);
    if(length<Math.max(9,Math.abs(offset)+1))return;
    const rise=Math.sqrt(length*length-offset*offset);
    return {x:A[0],y:A[1],angle:Math.atan2(dy,dx)-Math.atan2(rise,offset),w,h:rise/(y-v),u,v};
  }
  const at=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
  function limb(d,slot,A,B,far,side=d.dir){
    const {a,light}=d,archer=light==='archer';
    const shin=slot===5,upper=slot===3;
    const start=shin&&light?at(A,B,archer?.17:.2):!shin&&archer?at(A,B,.15):A;
    const end=upper?at(A,B,1.01):B;
    const wide=shin?(light?31:36):upper?32:light?(archer?27:24):31;
    const f=fit(pins[a.id][slot-3],start,end,a.width*wide,side);
    if(!f)return false;
    if(!shin&&light){
      const {transform,ellipse,restore}=d;
      transform(A);ellipse(0,0,11*a.width,11,far?'#1c1b25':a.cloth,'#181523',1.1);restore();
    }
    draw(d,slot,f.x,f.y,f.angle,f.w,f.h,f.u,f.v,far);
    return true;
  }
  function shoulder(d,A,B,far){
    const {a,pose}=d,side=pose.dir;
    if(d.light==='advisor')return limb(d,3,A,B,far);
    const rated=a.id==='gareth'?1.05:1;
    const w=(d.light?42:48)*a.width*rated,h=d.light?31:51*rated;
    const [u,v,tip]=pins[a.id][0];
    // Keep the top of a steel cap over the shoulder. Rotate only part of the
    // elevation. The small lames slide over the upper arm as it rises.
    const dx=B[0]-A[0],dy=B[1]-A[1];
    const turn=-Math.atan2(dx,Math.max(dy,8));
    const rotation=turn*.74+Math.atan2((tip-u)*w*side,h*.60);
    draw(d,3,A[0],A[1],rotation,w*side,h,u,v,far);
    if(a.id==='mira'){
      d.transform(A,rotation,side,1);root.ValdiaAttire?.trim(d);d.restore();
    }
    return true;
  }
  const parts={torso,shoulder,limb,prop};
  const api={load,propCount:()=>armory?Object.keys(pieces).length:0,ready:()=>!!sheet,supports,view,fit,pins,forActor:a=>sheet&&supports(a)?parts:null};
  root.ValdiaKit=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
