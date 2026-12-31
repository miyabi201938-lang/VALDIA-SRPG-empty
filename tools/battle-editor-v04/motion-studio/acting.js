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
  let sheet,request,critical;
  async function loadCritical(){
    const img=new Image();
    img.src=new URL('critical.webp?v=1',url);
    await img.decode();
    if(img.naturalWidth===img.naturalHeight)critical=img;
  }
  function load(){
    return request??=(async()=>{
      const img=new Image();img.src=url;
      await img.decode();
      if(img.naturalWidth!==W*names.length||img.naturalHeight!==H*ids.length)
        throw Error('戦闘用の表情原画のサイズが違います。');
      sheet=img;
      await loadCritical().catch(()=>{});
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
  // Each cel has its own eye corners and mouth line in the 384×320 drawing.
  // Keep the nose, brow, hair, jaw and the perspective of the far eye intact.
  const features={
    // [outer eyelid x,y, inner x,y, lid height, far eye, lip centre, span, slope]
    mira:[
      [211,180,245,184,12,[271,184,291,176,10],[256,232,22,-.12]],
      [238,177,267,182,12,null,[271,230,15,-.16]],null,null,
      [234,190,260,193,10,[282,198,295,192,7],[261,242,20,-.22]],
      [223,179,256,182,11,[278,180,293,173,9],[264,225,25,-.11]]],
    gareth:[
      [211,173,239,176,8,[262,176,278,171,7],[251,222,31,-.05]],
      [240,172,265,175,8,null,[267,222,22,-.09]],null,null,
      [228,181,255,184,7,[276,187,289,181,6],[256,231,28,-.10]],
      [218,174,246,175,8,[270,174,284,169,7],[258,220,32,-.08]]],
    gina:[
      [211,171,246,177,13,[271,179,292,169,13],[258,225,22,-.08]],
      [231,170,263,176,13,null,[271,225,17,-.14]],null,null,
      [224,189,256,191,11,[280,193,298,186,8],[258,240,21,-.22]],
      [205,177,243,181,12,[269,180,289,168,12],[257,226,26,-.15]]],
    felix:[
      [210,173,239,175,10,[261,176,281,171,10],[252,224,23,-.09]],
      [238,175,262,180,10,null,[266,228,18,-.16]],null,null,
      [222,183,250,187,8,[272,188,288,183,7],[254,233,20,-.17]],
      [209,177,240,180,9,[263,180,282,175,9],[250,227,29,-.02]]],
    lucas:[
      [206,173,239,179,14,[263,182,282,176,12],[249,224,27,.02]],
      [234,171,264,180,13,null,[271,224,17,-.09]],null,null,
      [218,192,250,199,11,[274,202,290,196,8],[248,244,23,-.08]],
      [205,173,239,178,13,[263,182,282,174,12],[251,222,30,.03]]]
  };
  const palettes={
    mira:['#f6bd9e','#ce8a70','#542728'],gina:['#ecb28e','#c78366','#5f3026'],
    felix:['#f4c2a0','#df9c79','#422639'],lucas:['#ffb68f','#dd895f','#612e20'],
    gareth:['#d79567','#ae6b44','#422020']
  };
  function eyelid(c,eye,closed,colors){
    if(!eye)return;
    const [x,y,bx,by,h]=eye,w=Math.hypot(bx-x,by-y);
    c.save();c.translate(x,y);c.rotate(Math.atan2(by-y,bx-x));
    const grad=c.createLinearGradient(0,-h*.62,0,h);
    grad.addColorStop(0,colors[1]);grad.addColorStop(1,colors[0]);
    c.fillStyle=grad;
    c.beginPath();c.moveTo(-1,-.3);
    c.bezierCurveTo(w*.24,-h*.52,w*.75,-h*.69,w+1,0);
    const d=closed?h*1.9:h*.86;
    c.quadraticCurveTo(w*.5,d,-1,-.3);c.fill();
    c.strokeStyle=colors[2];c.lineWidth=1.15;
    c.beginPath();c.moveTo(3,-1);c.quadraticCurveTo(.61*w,-h*.29,w,-1);c.stroke();
    c.fillStyle='#301c20';c.beginPath();c.moveTo(-1.3,.2);
    const down=closed?h*1.58:h*.63;
    c.quadraticCurveTo(w*.43,down-4,w,.5);
    c.quadraticCurveTo(w*.5,down+1.6,-1.3,.2);c.fill();
    c.restore();
  }
  function lips(c,at,shape,n,colors,drop=0){
    const [x,y,w,a]=at;
    c.save();c.translate(x,y);c.rotate(a);
    if(n===4){
      // A resting breath on the exhausted cel must still close between words.
      c.fillStyle=colors[0];
      c.beginPath();c.ellipse(-.3,0,w*.55,4.8,0,0,Math.PI*2);c.fill();
    }
    const h=[0,3.5,8.5,14.8][shape]+(shape?drop*2.8:0);
    c.lineWidth=1.55;c.strokeStyle=colors[2];c.fillStyle='#572127';
    c.beginPath();c.moveTo(-w*.48,.45);
    c.quadraticCurveTo(.08*w,-h*.43,.49*w,-.9);
    if(h){
      c.bezierCurveTo(.36*w,h*.50,.08*w,h*.95,-.23*w,h*.44);
      c.lineTo(-.48*w,.45);c.closePath();c.fill();
      c.save();c.clip();
      c.fillStyle='#c45c61';c.beginPath();c.ellipse(-.1*w,h*.69,w*.38,h*.37,0,0,Math.PI*2);c.fill();
      if(shape>=2){
        c.fillStyle='#fff3d9';c.beginPath();c.moveTo(-w*.47,-h*.37);
        c.lineTo(w*.49,-h*.44);c.lineTo(.41*w,-.3);
        c.quadraticCurveTo(0,1.5,-.47*w,-.1);c.fill();
      }
      c.restore();c.beginPath();c.moveTo(-.48*w,.45);
      c.quadraticCurveTo(.08*w,-h*.43,.49*w,-.9);
      c.bezierCurveTo(.36*w,h*.50,.08*w,h*.95,-.23*w,h*.44);
      c.lineTo(-.48*w,.45);
    }
    c.stroke();c.restore();
  }
  function expression(z,n=beat(z)){
    const marks=features[z.a.id]?.[n];
    if(!marks||z.reduced)return {lid:0,jaw:null};
    // A blink takes priority over the eyes only. Never swap a shouting
    // or pain cel for a different skull just to show a syllable.
    const lid=z.b.blink>.69?2:z.b.blink>.22?1:0;
    const jaw=Number.isInteger(z.vowel)&&z.vowel>=0&&z.vowel<=3?z.vowel:null;
    return {lid,jaw};
  }
  function details(c,z,n){
    const {lid,jaw}=expression(z,n);
    if(!lid&&jaw===null)return;
    const id=z.a.id,marks=features[id][n],palette=palettes[id];
    if(lid){
      eyelid(c,marks,lid===2,palette);
      eyelid(c,marks[5],lid===2,palette);
    }
    if(jaw!==null&&(jaw||n===4))lips(c,marks[6],jaw,n,palette,z.jawDrop);
  }
  // Rear locks pivot independently at the knot or behind the ear. The
  // back edge of the skull matches the sweep of each hand-registered cel.
  const knots=[
    [173,84,'C151 104 137 179 159 208 L170 227 L166 276','L166 276 L170 227 C139 200 129 120 164 81 Q135 44 93 45'],
    [157,86,'C126 123 127 178 148 214 L151 250 L148 278','L148 278 L151 222 C128 200 117 124 149 84 Q115 44 72 44'],
    null,null,
    [174,76,'C148 106 134 148 156 200 L160 217 L161 266','L161 267 L158 203 C135 175 132 116 165 78 Q132 38 80 38'],
    [166,79,'C141 110 130 166 149 203 L162 225 L160 268','L160 270 L161 223 C136 199 116 132 156 79 Q127 39 78 39']
  ];
  function sweep(z,n=beat(z)){
    const {a,b,tail,P,horse}=z;
    if(!tail?.length||z.reduced||!a.flow||!supports(z))return 0;
    // Sample the *relative* deflection of the same articulated chain used
    // by the line art. Head rotation and the camera translation cancel out.
    const root=P(tail[0]),end=P(tail.at(-1));
    const bend=Math.atan2((root[0]-end[0])*z.dir,Math.max(10,end[1]-root[1]))-.12;
    const phase=z.t*2*Math.PI*(b.go||horse?.fast?2:1);
    const gain=Math.min(1,Math.abs(b.flow));
    const flutter=Math.sin(phase-1.3)*(.05+gain*.13)+Math.sin(2*phase+.35)*.023;
    const relax=b.fall===undefined?1:1-M.clamp((b.fall-8)/5);
    const flow=relax*(Math.min(1.1,Math.max(-.55,bend))+.63*flutter*a.flow-.18*b.hurt);
    const scale=n===2?.15:n===3?.34:1;
    return scale*flow*(a.id==='mira'?.69:a.id==='gina'?.51:.31);
  }
  // The windblown drawing is a second, hinged rear layer. Its root sits
  // under the main hair. No stretching is applied to the face or strands.
  // [hinge x/y, rest rotation, raised rotation, inset at rest and in flight]
  const locks={
    gina:[166,160,-.63,.035,45,-2],
    gareth:[156,137,-.44,-.01,47,12],
    lucas:[157,140,-.49,.03,59,12],
    felix:[155,139,-.62,-.03,61,13]
  };
  function paintedHead(c,z,n,i){
    const draw=()=>c.drawImage(sheet,W*n,H*i,W,H,0,0,W,H);
    const id=z.a.id,rad=sweep(z,n);
    if(z.reduced||!z.a.flow||n===2||n===3){draw();return}
    if(id!=='mira'){
      const [cx,cy,rest,raised,inner,outer]=locks[id];
      const v=M.clamp(rad*(id==='gina'?1.7:2.76));
      const x=inner+(outer-inner)*v;
      if(v<.025){draw();return}
      const tilt=(1-v)*rest+v*raised;
      c.save();
      c.globalAlpha*=M.clamp((v-.025)*4);
      c.beginPath();c.ellipse(129,151,114,id==='gina'?155:101,0,0,2*Math.PI);c.clip();
      c.translate(cx+x,cy+(n===4?8:0));c.rotate(tilt);c.translate(-cx,-cy);
      c.drawImage(sheet,W*2,i*H,170,288,0,0,170,288);c.restore();
      draw();return;
    }
    if(Math.abs(rad)<.002){draw();return}
    const [x,y,edge,back]=knots[n];
    // Keep the entire crown over the moving tail. At the neck the shape
    // follows the edge of the tied strands and leaves the loose hairs alone.
    const cut=new Path2D('M0 23 H'+(x+1)+' Q'+x+' 68 '+x+' '+y+edge+' L0 320Z');
    const main=new Path2D('M0 0 H384 V320 H177 '+back+' H0Z');
    c.save();c.translate(x,y);c.rotate(rad);c.translate(-x,-y);
    c.clip(cut);draw();c.restore();
    c.save();c.clip(main);draw();c.restore();
  }

  function head(z){
    if(!sheet||!supports(z))return;
    const i=ids.indexOf(z.a.id),n=beat(z),size=M.headScale(z.a)/4;
    return (c,pose,slot,pos,angle)=>{
      if(slot==='knot')return true;
      if(slot!=='head')return false;
      c.save();
      c.translate(pos[0],pos[1]);c.rotate(angle);c.scale(z.dir*size,size);
      c.translate(-208,-166);
      paintedHead(c,z,n,i);
      details(c,z,n);
      c.restore();
      return true;
    };
  }
  // The eye stays on the same screen point as the camera cuts closer.
  function cut(c,id,slide,x){
    const i=ids.indexOf(id);
    if(!sheet||i<0)return false;
    // Lead with the rig's focused eyes. Cut on the anticipation beat,
    // then clear the panel before the weapon starts its contact arc.
    const row=['gareth','gina','felix'].indexOf(id);
    if(critical&&row>=0&&slide>=.28){
      const w=critical.naturalWidth,h=w/3;
      c.drawImage(critical,0,row*h+3,w,h-6,-40,3,1344,442);
      return true;
    }
    const n=slide<.37?0:slide<.84||id==='gina'?1:2;
    const [ex,ey]=eye[i][n],k=(id==='mira'?4.19:4.04)*(1+.056*slide);
    c.save();c.translate(x+558,221);c.scale(k,k);
    c.drawImage(sheet,n*W,i*H,W,H,-ex,-ey,W,H);c.restore();
    return true;
  }
  const api={names,load,beat,supports,head,cut,sweep,expression,ready:()=>!!sheet};
  root.ValdiaActing=api;
  if(typeof module==='object')module.exports=api;
})(globalThis);
