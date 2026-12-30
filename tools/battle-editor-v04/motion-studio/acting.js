/* 第17小隊の戦闘原画。頭の回転や装備の前後関係は骨格側のまま、
 * 演技の節目でだけ原画を送る。逆送りやスローでも同じ絵に止まる。 */
(function(root){
  'use strict';
  const M=typeof module==='object'?require('./model'):root.ValdiaModel;
  const names=['構え','集中','気合','痛み','息切れ','安堵'];
  const ids=['mira','gareth','gina','felix','lucas'];
  const eye=[
    [[234,185],[258,184],[272,176]],[[230,176],[256,176],[268,164]],
    [[235,178],[252,177],[255,178]],[[230,177],[256,181],[264,182]],
    [[230,180],[255,179],[262,171]]
  ];
  const W=384,H=320;
  const url=typeof document==='object'&&document.currentScript?
    new URL('../trial-art/acting.webp?v=20261230-3',document.currentScript.src):null;
  let sheet,request;
  function load(){
    return request??=(async()=>{
      const img=new Image();img.src=url;
      await img.decode();
      if(img.naturalWidth!==W*names.length||img.naturalHeight!==H*ids.length)
        throw Error('戦闘用の表情原画のサイズが違います。');
      sheet=img;
    })().catch(e=>{request=null;throw e});
  }
  // Per-character start and recovery of the vocal effort relative to
  // contact. Gina holds her breath right through the sniper release.
  const effort={mira:[.45,.65],gina:[.54,.655],felix:[.50,.61],gareth:[.413,.695],lucas:[.454,.69]};
  function beat(z){
    const {b,a,p}=z,action=p.action;
    if(action==='collapse'||b.hurt>.18||b.expr==='defeat')return 3;
    if(b.win>.28||b.expr==='victory'||z.relief)return 5;
    if(action==='sheathe'||action==='draw')return b.stow>4?4:0;
    if(['slash','thrust','charge','snipe'].includes(action)||b.pose){
      const [begin,end]=effort[a.id]??[.45,.65];
      if(b.q>=begin&&b.q<end&&action!=='snipe')return 2;
      if(action==='snipe'&&b.q>=.77&&b.q<.915)return 4;
      if(b.q>.13&&b.q<.84)return 1;
    }
    if(z.tired&&['ready','stand','idle','recover'].includes(action)&&!b.rush)return 4;
    if(b.rush||b.go||b.dodge>.13||b.guard>.13||b.check>.15||b.expr==='attack'||action==='gallop')return 1;
    if(z.tired||b.expr==='lowhp'||b.expr==='fatigueheavy')return 4;
    return 0;
  }
  function supports(z){
    const a=z.a,def=M.people[a.id];
    const yaw=Math.abs(((z.angle+z.k.head+540)%360)-180);
    // Respect edited faces, explicit keys, rear views and private part sheets.
    return ids.includes(a.id)&&!a.views&&!a.visor&&z.k.expr==='auto'&&
      yaw>=40&&yaw<=105&&a.hair===def[4]&&a.style===def[3]&&a.skin===def[8]&&
      !Object.keys(a.parts).some(k=>k.startsWith('head/')||k.startsWith('knot/'));
  }
  function head(z){
    if(!sheet||!supports(z))return;
    const i=ids.indexOf(z.a.id),n=beat(z),size=M.headScale(z.a)/4;
    return (c,pose,slot,pos,angle)=>{
      if(slot==='knot')return true;
      if(slot!=='head')return false;
      c.save();
      c.translate(pos[0],pos[1]);c.rotate(angle);c.scale(z.dir*size,size);
      c.drawImage(sheet,W*n,H*i,W,H,-208,-166,W,H);
      c.restore();
      return true;
    };
  }
  // The eye stays on the same screen point as the camera cuts closer.
  function cut(c,id,slide,x){
    const i=ids.indexOf(id);
    if(!sheet||i<0)return false;
    const n=slide<.37?0:slide<.84||id==='gina'?1:2;
    const [ex,ey]=eye[i][n],k=(id==='mira'?4.19:4.04)*(1+.056*slide);
    c.save();c.translate(x+558,221);c.scale(k,k);
    c.drawImage(sheet,n*W,i*H,W,H,-ex,-ey,W,H);c.restore();
    return true;
  }
  const api={names,load,beat,supports,head,cut,ready:()=>!!sheet};
  root.ValdiaActing=api;
  if(typeof module==='object')module.exports=api;
})(globalThis);
