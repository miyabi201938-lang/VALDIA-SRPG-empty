/* High-head-count battle cutout renderer. Each hard surface has one parent. */
(function(root) {
  'use strict';
  const {tone,ink,angle,span,xy}=root.ValdiaDraw;
  const {D,pi,tau,sin,cos,between,mix,add,sub,mul,smooth}=root.ValdiaRig.math;
  const clamp=root.ValdiaModel.clamp;
  // Interpolate each cloth edge through the projected bones. Separate seams
  // preserve the corners at the hem and where the mantle meets the collar.
  function seam(points,path=new Path2D(),start=true){
    const [x,y]=points[0];
    if(start)path.moveTo(x,y);else path.lineTo(x,y);
    for(let i=1;i<points.length;i++){
      const a=points[Math.max(0,i-2)],b=points[i-1],c=points[i],d=points[i+1]||c;
      path.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,
        c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1]);
    }
    return path;
  }
  function cape(d) {
    const {P,a,pose,yaw,c,shape,grad,line}=d;
    if(!a.cape)return;
    const {b}=pose, swing=pose.t*tau*(b.go?2:1);
    const center=pose.cape.map(row=>P(row.center));
    const rows=center.map((q,i)=>{
      const u=i/10, yawAbs=Math.abs(sin(yaw));
      const delta=sub(center[Math.min(10,i+1)], center[Math.max(0,i-1)]);
      // Construct the projected rim orthogonal to the centerline so side views
      // retain the rolled underside of the cloth, even at the fast wind limit.
      const theta=Math.atan2(-delta[0],Math.max(4,delta[1]));
      const sideWidth=20+32*u+u*9*b.flow;
      const radius=(mix((41+35*u),sideWidth,yawAbs)*a.width)*(1+u*.05*cos(5*u+swing));
      const height=b.fall===undefined?radius:Math.min(radius,Math.max(2,-q[1]-5));
      const offset=[radius*cos(theta),height*sin(theta)];
      const far=sub(q,offset),near=add(q,offset);
      far[1]+=3*sin(swing+5*u)*u;
      near[1]+=3*cos(swing*.7+5*u)*u;
      return [far,near];
    });
    const point=(i,x)=>between(rows[i][0],rows[i][1],x);
    const mid=P(pose.shoulders),back=cos(yaw)<0;
    const uniform=root.ValdiaModel.mantles[root.ValdiaModel.mantleOf(a)];
    const outer=uniform.outer||tone(a.metal,-.68),lining=uniform.lining||tone(a.cloth,.06);
    const gold=uniform.edge||a.gold;
    const top=point(0,.5),bottom=point(10,.5);
    const fabric=grad(top[0],top[1],bottom[0],bottom[1],tone(outer,-.1),back?outer:tone(lining,-.39),back?tone(outer,.1):lining);
    const stem=rows.map(r=>r[0]), edge=rows.map(r=>r[1]).reverse();
    const hem=[];
    for(let i=1;i<=5;i++){
      const p=point(10,i/6),wave=(5+2*Math.abs(b.flow))*sin(i*2.7+swing*.4);
      p[1]+=wave*(1-.65*Math.abs(b.flow));
      p[0]-=wave*pose.dir*b.flow;
      if(b.fall!==undefined)p[1]=Math.min(-2,p[1]);
      hem.push(p);
    }
    const rim=[point(10,0),...hem,point(10,1)];
    const mask=seam(stem);
    seam(rim,mask,false);seam(edge,mask,false);mask.closePath();
    shape(mask,fabric,ink,1.8);
    c.save();c.clip(mask);
    const fold=(u,v,w)=>rows.map((r,i)=>point(i,u+(v-u)*i/10+w*sin(swing*.64-i*.49)*(i/10)));
    const strip=(a1,a2,x1,x2,w,col)=>{
      const path=seam(fold(a1,x1,w));
      seam(fold(a2,x2,w).reverse(),path,false);path.closePath();shape(path,col,null);
    };
    const near=sin(yaw)>0;
    strip(0,.34,0,back?1:near?.36:.13,.035,outer);
    strip(.87,1,back?.69:near?.91:.65,1,-.03,outer);
    strip(.22,.42,.06,.19,.035,'#100d21ab');
    strip(.18,.21,.07,.10,.035,tone(outer,.24));
    strip(.62,.89,.51,.73,.052,back?'#1412259f':'#380d28a2');
    strip(.27,.49,.33,.39,.04,back?'#a298b01f':'#f973701f');
    strip(.85,.95,.69,.81,-.042,'#0f0c223d');
    strip(.85,.88,.68,.72,-.042,back?'#96849c38':'#ffe8b520');
    line(seam(fold(.04,.024,.008)),tone(gold,-.22),1.45);
    line(seam(fold(.964,.978,.008)),tone(gold,-.18),1.35);
    line(seam(rim.map(v=>[v[0],v[1]-3])),gold,1.8);
    c.restore();
    return {rows,mid};
  }
  function shoe(d,ankle,s,roll,far) {
    const {a,yaw,shape,transform,restore,grad,line,metal,gold}=d;
    const view=sin(yaw)+s*.25*cos(yaw), face=view>=0?1:-1;
    const length=13+17*Math.abs(view);
    const base=tone(a.metal,far?-.24:0);
    transform(ankle,face*(roll>0?Math.min(d.pose.b.fall===undefined?64:101,roll)*D:0),face,1);
    shape('M-10 -6 L7 -5 Q12 3 '+(length-3)+' 6 L'+length+' 10  '+(length-1)+' 14 H-11Z',metal(base,13),ink,1.4);
    shape('M-11 10 H1 Q10 13 '+length+' 10 V15 H-11Z','#251e2b',ink,1);
    shape('M3 -2 Q11 4 '+(length-3)+' 5 L'+length+' 10 Q11 13 4 9Z',grad(6,1,6,12,tone(base,.62),base,tone(base,-.31)),ink,.85);
    line('M-8 -5 L1 1 9 -5',a.gold,1.65);
    line('M10 5 L11 9 M15 6 L16 10',ink,.7);
    line('M-8 11 H-2',tone(base,.45),.63);
    restore();
  }
  function leg(d,id,far) {
    const {P,pose,a,c,shape,ellipse,transform,restore,bone,metal,line,grad,gold,button}=d;
    const v=pose.legs[id],hip=P(v.hip),knee=P(v.knee),ankle=P(v.ankle),s=v.s;
    const base=tone(a.metal,far?-.31:.04), cloth=tone(a.metal,far?-.74:-.62);
    let l=bone(hip,knee);
    c.scale(a.width,1);
    ellipse(0,0,19,17,cloth,ink);
    shape('M-18 -3 Q-24 17 -17 '+l*.59+' L-12 '+l+' L13 '+l+' Q20 '+l*.52+' 19 5 Q13 -11 -18 -3Z',grad(-18,0,19,0,tone(cloth,-.22),tone(cloth,.12),cloth,tone(cloth,-.25)),ink,1.5);
    line('M-13 11 Q-16 25 -10 '+(.84*l),tone(cloth,.17),1.4);
    shape('M-16 '+(.46*l)+' L17 '+(.4*l)+' L16 '+(.51*l)+' L-15 '+(.57*l)+'Z','#553535',ink,.75);
    line('M-12 '+(.48*l)+' l7 -1',tone(a.gold,-.24),1);
    shape('M-13 '+(.63*l)+' Q-3 '+(.65*l)+' 13 '+(.55*l)+' L7 '+(.75*l)+' -12 '+(.85*l)+'Z',tone(cloth,-.26),null);
    restore();
    l=bone(knee,ankle);
    c.scale(.97*a.width,1);
    const dark=tone(base,-.37);
    shape('M-12 0 Q-18 '+(.36*l)+' -10 '+(.69*l)+' L-9 '+l+' H10 L15 '+(.36*l)+' L12 0Z',metal(base,15),ink,1.46);
    shape('M-14 1 L13 3 14 '+(.37*l)+' L0 '+(.47*l)+' L-14 '+(.39*l)+'Z',metal(tone(base,.1),15),ink,.9);
    line('M-13 '+(.34*l)+' L0 '+(.42*l)+' L13 '+(.32*l),tone(base,.62),.96);
    line('M1 16 L2 '+(.85*l),tone(base,.73),.89);
    shape('M10 20 L14 15 10 '+(.9*l)+' L3 '+(.96*l)+'Z',tone(dark,-.1)+'cb',null);
    line('M-10 '+(.8*l)+' L1 '+(.9*l)+' L10 '+(.8*l),gold(10),2.38);
    line('M-8 '+(.85*l)+' L1 '+(.95*l)+' L9 '+(.86*l),ink,.85);
    restore();
    transform(knee,(angle(knee,ankle)-pi/2)*.72,a.width,1);
    shape('M-15 -5 Q-12 -16 1 -16 L14 -10 16 3 8 11 0 15 -13 8Z',metal(base,16),ink,1.38);
    line('M-12 -5 L1 -12 L12 -7',gold(13),1.45);
    shape('M0 -9 L11 -6 9 5 1 11Z',tone(base,-.29),null);
    line('M1 -9 L1 11',tone(base,.58),1);
    button(-11,2,1.35);button(11,1,1.22);
    restore();
    shoe(d,ankle,s,v.roll,far);
  }
  function scabbard(d) {
    const {a,P,pose,shape,line,bone,restore,gold}=d;
    if(!['sword','dagger'].includes(a.weapon))return;
    const l=bone(P(pose.sheath),P(pose.sheathEnd))*(a.weapon==='dagger'?.49:1);
    shape('M-6 0 L-4 '+(l-4)+' L0 '+l+' L4 '+(l-4)+' L6 0Z','#442d30',ink,1.6);
    line('M-2 6 L-1 '+(l-8),'#986551',1.2);
    shape('M-4 '+(l-18)+' L-5 '+(l-4)+' 0 '+l+' 5 '+(l-4)+' 4 '+(l-18)+'Z',gold(5),ink,1);
    shape('M-7 -2 H7 V6 H-7Z',gold(7),ink,1);
    restore();
  }
  function hips(d) {
    const {a,P,pose,c,shape,line,transform,restore,metal,gold,grad,button}=d;
    const u=pose.yaw+pose.b.pelvicYaw*D, x=sin(u), z=cos(u);
    const front=z>-.14;
    transform(P(pose.body),.05*x,a.width*(.78+.22*Math.abs(z)),1);
    shape('M-33 -16 Q0 -22 35 -15 L36 13 Q27 25 0 27 Q-27 25 -35 14Z',metal(tone(a.metal,-.42),36),ink,1.34);
    if(front&&!pose.horse) {
      const length=pose.b.fall!==undefined?Math.min(72,-pose.body[1]-1):pose.b.run?53:72;
      transform([20*x,-5],-.12*x+.29*x*pose.b.flow,1,1);
      shape('M-16 1 L16 1 14 '+(length-9)+' 1 '+length+' -14 '+(length-7)+'Z',metal(tone(a.metal,-.26),15),ink,1.5);
      line('M-14 3 L-12 '+(length-9)+' L0 '+(length-3)+' 12 '+(length-10)+' 14 3',gold(16),1.9);
      line('M0 10 L0 '+(length-9),tone(a.metal,.49),1.15);
      restore();
    }
    for(const s of [-1,1].sort((a,b)=>(a-b)*-x)){
      const anchor=P(pose.legs[s>0?'L':'R'].knee);
      const hip=P(pose.body);
      transform([s*24*z+6*x,-4],clamp((angle(hip,anchor)-pi/2),-.7,.7)*.78,s*(.83+.23*Math.abs(z)),1);
      for(let j=2;j>=0;j--){
        transform([0,j*10],-.08*j);
        shape('M-9 1 L9 -5 Q20 -3 23 12 L17 18 -9 22Z',metal(a.metal,22),ink,1.2);
        line('M-8 18 L15 15 21 11',j===2?gold(18):tone(a.metal,.6),j===2?2.15:1.16);
        button(15,9,1.1);
        restore();
      }
      restore();
    }
    shape('M-35 -15 Q0 -7 35 -17 L36 -6 Q0 4 -36 -4Z',grad(-34,0,35,0,'#442934','#89513c','#472837'),ink,1.47);
    line('M-30 -12 Q0 -5 30 -13','#bb7953',.85);
    for(let i=-2;i<=2;i++)button(i*13,-6.7-i*i*.8,.71);
    if(front) {
      transform([x*26,-7]);shape('M-9 -6 H9 V6 H-9Z',gold(9),ink,1);shape('M-6 -3 H6 V3 H-6Z','#553439',null);line('M-6 0 H2','#f0bd67',1.35);restore();
    }
    restore();
  }
  function torso(d) {
    const {pose,a,P,c,shape,line,ellipse,grad,metal,gold,transform,restore,button,sprite}=d;
    const A=P(pose.body),B=P(pose.shoulders);
    const facing=pose.yaw+pose.b.twist*D,z=cos(facing),xx=sin(facing);
    const theta=angle(A,B)+pi/2, h=span(A,B);
    const front=z>-.27;
    const base=a.metal;
    const w=a.width*(.78+.22*Math.abs(z));
    const buckle=xx*30;
    transform(A,theta,w,1);
    // Woven underlayer closes the gap between the rigid breastplate and waist.
    shape('M-29 2 Q-32 -49 -42 -84 L-31 '+(-h)+' H32 L42 -82 29 3Z',metal(tone(base,-.45),33),ink,1.48);
    for(let i=0;i<3;i++){
      const y=-37+i*10;
      shape('M-30 '+y+' Q0 '+(y-9)+' 30 '+y+' L31 '+(y+11)+' Q0 '+(y+4)+' -31 '+(y+11)+'Z',metal(base,34),ink,1);
      line('M-30 '+(y+9)+' Q0 '+(y+2)+' 30 '+(y+9),tone(base,.56),.85);
    }
    restore();
    if(sprite('chest',between(B,A,.36),theta,97))return;
    transform(B,theta,w,1);
    const left=45-xx*5,right=45+xx*5;
    const chest='M-35 -1 Q0 -10 36 -3 Q'+(right+3)+' 16 '+right+' 32 Q'+(right-1)+' 51 32 69 Q4 56 -31 69 Q-'+(left+2)+' 47 -'+left+' 29 Q-'+left+' 8 -35 -1Z';
    shape(chest,metal(base,48),ink,1.8);
    c.save();c.clip(new Path2D(chest));
    shape('M-50 32 Q-38 60 2 45 Q35 49 49 27 L43 77 -37 76Z',tone(base,-.38)+'b3',null);
    const mid=xx*33;
    if(front){
      for(const s of [-1,1]){
        const x=mid+s*17;
        line('M'+(mid+s*6)+' 0 Q'+(x+s*20)+' 17 '+x+' 64',tone(base,-.46),2.18);
        line('M'+(mid+s*7)+' 0 Q'+(x+s*20+1)+' 17 '+(x+1)+' 64',tone(base,.74),.85);
        line('M'+(mid+s*26)+' 36 Q'+(mid+s*16)+' 53 '+(mid+s*18)+' 66',gold(38),3.85);
      }
      line('M'+mid+' 6 Q'+(mid+xx*8)+' 26 '+mid+' 64',tone(base,.83),1.7);
      line('M'+(mid+1.6)+' 7 Q'+(mid+1.6+xx*8)+' 26 '+(mid+1.6)+' 64',tone(base,-.38),.76);
      shape('M-51 41 Q0 29 51 41 L49 50 Q0 38 -50 50Z',grad(-46,0,46,0,'#38222c','#955b40','#482838'),ink,1.16);
      line('M-45 43 Q0 33 45 43','#bf8661',.69);
      for(let j=-4;j<=4;j++)ellipse(9*j,39.6+j*j*.252,.96,.8,ink);
      transform([buckle,39.6+3*xx*xx],xx*.1);
      shape('M-8 -6 H8 V6 H-8Z',gold(9),ink,.94);shape('M-5 -3 H5 V3 H-5Z','#5c342a',null);line('M-5 0 H2','#ffdf92',1.1);
      restore();
    }
    line('M-32 66 Q0 53 32 66',gold(32),2.75);
    line('M-31 63 Q0 50 31 63',ink,.8);
    line('M-43 10 Q-39 39 -32 45','#f7ebff94',1.62);
    c.restore();
    restore();
  }
  function collar(d) {
    const {pose,a,P,shape,grad,metal,gold,button,line,ellipse,transform,restore,chain}=d;
    const X=P(pose.shoulders),H=P(pose.head);
    const facing=pose.yaw+pose.b.twist*D;
    const front=cos(facing)>0, x=sin(facing), shift=x*21;
    const base=a.metal, veil=tone(base,-.61);
    const back=between(X,H,.55);
    chain([X,back],ink,26);chain([X,back],tone(a.skin,-.21),23);
    transform(X,pose.dir*pose.b.lean*.54*D,a.width*(.65+.35*Math.abs(cos(facing))),1);
    shape('M-17 -14 Q0 -20 18 -14 L21 6 H-20Z',metal(tone(base,-.44),22),ink,1.25);
    line('M-17 -14 Q0 -20 18 -14',gold(18),1.83);
    if(front){
      transform([shift*.64,0],0,.88,1);
      shape('M-6 -13 L0 -8 6 -13 4 5 -4 5Z','#faf0dc',ink,.75);
      line('M-6 -13 L-5 3 M6 -13 L5 3',a.gold,1.43);restore();
    }
    for(const s of [-1,1]){
      transform([shift,6],0,s*(1-s*.41*x),1);
      shape('M-4 -3 Q26 -14 37 -11 Q46 -11 54 4 Q42 -1 25 9 Q12 16 -4 8Z',grad(0,-13,0,12,tone(veil,.27),veil,tone(veil,-.36)),ink,1.34);
      shape('M2 6 Q16 -1 24 -3 Q42 -9 48 -3 Q36 -6 23 2 Q13 9 2 6Z',tone(veil,.18),null);
      line('M2 1 Q33 -18 44 -7',tone(veil,.39),.9);
      line('M4 9 Q14 12 31 2',ink,1.09);restore();
    }
    if(front){
      transform([shift,10],0,1-.3*Math.abs(x),1);
      ellipse(0,0,8.2,8.2,gold(9),ink,1.42);ellipse(0,0,6.2,6.2,tone(a.gold,-.55));
      for(let j=0;j<8;j++){
        const rad=tau*j/8;ellipse(4.12*sin(rad),4.12*cos(rad),1.17,2.05,a.gold,null,0,-rad);
      }
      button(0,0,2.6);restore();
    }
    restore();
  }
  function arm(d,id,far) {
    const {P,a,pose,c,shape,grad,line,ellipse,bone,transform,restore,metal,gold,button,sprite}=d;
    const arm=pose.arms[id],s=arm.s,A=P(arm.shoulder),B=P(arm.elbow),C=P(arm.wrist);
    const base=tone(a.metal,far?-.26:.025), wide=a.width*(a.id==='gareth'||a.visor?1.12:1);
    const white=far?'#a99ba1':'#f6ecdf';
    let l=bone(A,B);
    c.scale(wide,1);
    shape('M-14 0 L14 0 Q15 '+(.59*l)+' 10 '+(l+4)+' L-11 '+l+' Q-15 '+(.62*l)+' -14 0Z',grad(-14,0,14,0,'#7e717f',white,'#998b9b'),ink,1.27);
    for(let j=1;j<4;j++)line('M-10 '+(l-j*4)+' Q0 '+(l-j*4-4)+' 10 '+(l-j*4+1),'#665065',.78);
    for(let j=2;j>=1;j--){
      const y=j*Math.min(12,l*.233);
      transform([0,y]);
      shape('M-16 -6 Q1 -12 16 -5 L15 9 Q0 6 -15 11Z',metal(base,17),ink,1.23);
      line('M-14 8 Q2 4 15 7',tone(base,.74),1.05);
      button(11,4,1.22);restore();
    }
    restore();
    if(!sprite('shoulder'+id,A,(angle(A,B)-pi/2)*.63,45)){
      transform(A,(angle(A,B)-pi/2)*.63,wide,1);
      shape('M-22 15 Q-24 -2 -15 -12 Q2 -24 17 -11 Q24 -3 21 14 L10 11 Q-6 6 -22 15Z',metal(base,22),ink,1.66);
      shape('M-21 6 Q-18 -11 1 -15 Q-15 -9 -15 8Z',tone(base,.28),null);
      line('M-20 12 Q-1 4 20 11',gold(22),2.76);
      line('M-18 9 Q0 2 19 8',tone(base,-.45),.68);
      line('M-16 -9 Q-7 -16 4 -15',tone(base,.79),1);
      button(-15,6,1.4);button(14,5,1.4);
      root.ValdiaAttire?.trim(d);
      restore();
    }
    l=bone(B,C);
    c.scale(wide,1);
    shape('M-11 0 H12 L8 '+(l-2)+' L-9 '+l+'Z','#543238',ink,1.42);
    shape('M-12 4 Q3 -1 13 5 L8 '+(l-3)+' L-2 '+(l+1)+' L-9 '+(l-3)+'Z',metal(base,14),ink,1.06);
    line('M-2 5 V'+Math.max(l-4,6),tone(base,.65),1);
    for(const [u,w] of [[.28,12],[.84,9.2]]){
      transform([0,l*u]);
      shape('M-'+w+' -2.7 H'+w+' V2.7 H-'+w+'Z','#613b35',ink,.82);
      line('M-'+(w-1)+' -1.7 H'+(w-1),'#ba8461',.68);
      shape('M-7 -3 H-2 V3 H-7Z',gold(6),ink,.46);
      line('M-5 -1.2 V1.2','#693d2c',1.34);restore();
    }
    restore();
    // The independent couter covers both ends, without stretching the bracer.
    transform(B,angle(A,C)-pi/2,wide,1);
    shape('M-12 -7 Q0 -13 12 -6 L15 4 0 12 -13 6Z',metal(base,15),ink,1.29);
    line('M-10 -5 Q0 -10 10 -4',tone(base,.7),1.18);
    line('M-12 3 L0 9 13 2',tone(a.gold,-.11),1.25);button(0,0,1.4);
    restore();
  }
  function fist(d,pt,theta,dir,grips) {
    const {transform,restore,shape,line,grad,ellipse}=d;
    transform(pt,theta,dir,1);
    shape('M-10 -5 Q-7 -11 0 -10 L7 -8 Q11 -5 9 3 L6 9 Q3 12 -7 8 L-10 4Z',
      grad(0,-10,1,10,'#986149','#593935','#39212b'),ink,1.32);
    for(let i=-2;i<=1;i++) {
      const x=3.64*i;
      shape('M'+x+' -3 q-.8 3 .15 9 q1.8 3 3.58 .68 l.2 -7 q-1 -3 -3.93 -2Z',
        grad(0,-2,0,8,'#633e37','#956047','#4e2c30'),ink,.71);
    }
    shape('M-1 -8 Q5 -12 9 -6 L11 -.5 Q10 3 6 1 L3 -3 -2 -3Z',grips?'#9c6547':'#84563f',ink,.91);
    line('M1 -7 L7 -6 8 -4','#d89b68',.71);restore();
  }
  // One rigid weapon, in grip-local coordinates. Leave the painted glove
  // visible when a cel provides the hand. Both renderers use the same tip.
  function lance(d,paintedGrip=false){
    const {c,shape,line,grad}=d,{butt,reach}=root.ValdiaModel.lance;
    const wood=grad(0,-5,0,5,'#27182a','#bd784b','#8d4d31','#46232a','#241726');
    const gold=grad(0,-8,0,8,'#975420','#fff2ad','#ecb34a','#b57928','#482828');
    const steel=grad(0,-10,0,10,'#74768e','#edefef','#bbc6d7','#8a859a','#f8f7ef');
    const shaft=(x,y)=>{
      shape('M'+x+' -5 H'+y+' V5 H'+x+'Z',wood,ink,1.5);
      line('M'+x+' -2 H'+y,'#ffdb9b',.94);
    };
    if(paintedGrip){shaft(-butt,-9);shaft(9,reach-60)}
    else shaft(-butt,reach-60);
    c.save();c.translate(-butt,0);
    shape('M-1 -3 L5 -6 H18 V6 H5 L-1 3Z',gold,ink,1.36);
    line('M12 -6 V6 M24 -5 V5',ink,1);
    c.restore();c.save();c.translate(reach,0);
    shape('M-72 -6 L-58 -7 -49 -14 0 0 -49 14 -58 7 -72 6Z',steel,ink,1.7);
    shape('M-59 1 L-3 0 -49 13Z','#50526e',null);
    line('M-50 -12 L-6 -1 M-57 0 H-5','#fff',1.5);
    shape('M-85 -6 L-81 -9 H-76 L-74 -7 H-66 V7 H-74 L-76 9 H-81 L-85 6Z',gold,ink,1.2);
    for(let i=0;i<3;i++)line('M'+(-90-i*6)+' -5 V5',gold,3);
    c.restore();
  }
  function weapon(d) {
    const {P,pose,a,c,grad,shape,transform,restore,metal,gold,line,button,ellipse,dir,sprite}=d;
    const {weapon:w}=pose,weapon=a.weapon;
    if(weapon==='none')return;
    const ang=Math.atan2(w.vector[1]*dir,w.vector[0]*dir);
    const horizontal=dir*Math.max(.001,w.projected);
    // Grip, knuckles, crossguard and blade share a single rigid transform.
    if(sprite('weapon',w.grip,ang,w.reach,{dir:horizontal}))return;
    transform(w.grip,ang,horizontal,1);
    const steel=grad(0,-6,0,6,'#f6fbff','#a3b7d3','#fff','#c0d2e8','#7c8da9','#ecf8ff');
    if(weapon==='sword'||weapon==='dagger') {
      const L=w.reach;
      shape('M14 -5.6 L'+(L-31)+' -4.25 '+L+' 0 '+(L-31)+' 4.25 14 5.6Z',steel,'#262439',1.39);
      shape('M18 0 L'+(L-.85)+' 0 '+(L-30)+' 3.26 18 4.7Z','#7383a3',null);
      line('M23 -.35 L'+(L-7)+' -.05','#f9fcff',1.19);
      shape('M19 0 L29 -2 '+(L-60)+' -.15 29 2Z','#485274',null);
      line('M27 -4.68 L'+(L-33)+' -3.7','#ffffff',1.1);
      shape('M-23 -3.25 H14 V3.25 H-23Z','#623932',ink,1.25);
      for(let i=-19;i<14;i+=3.8)line('M'+i+' -2.6 l-2 5.2','#ae7657',.72);
      ellipse(-23,0,5.73,5.3,gold(5),ink,1.13);
      shape('M11 -5 Q11 -11 7 -18 L9 -22 Q17 -17 19 -7 L24 0 19 7 Q17 17 9 22 L7 18 Q11 11 11 5Z',
        grad(9,-19,18,22,'#a25829','#ffe488',a.gold,'#9c592a','#ffda75'),ink,1.32);
      line('M11 -17 L16 -5 20 0 16 5 11 17','#fff0ad',1.06);
      ellipse(15,0,3.24,3.54,tone(a.cloth,-.19),ink,.85);
    } else if(weapon==='spear')lance(d);
    else if(weapon==='axe'){
      const L=w.reach,end=-49;
      shape('M'+end+' -3.8 H'+(L-15)+' V3.8 H'+end+'Z',grad(0,-4,0,4,'#48303b','#a16039','#563132'),ink,1.2);
      line('M'+end+' -1.5 H'+(L-14),'#e6b185',.65);
      shape('M'+end+' -5 h8 v10 h-8Z',gold(8),ink,.9);
        shape('M118 -4 Q103 -25 124 -47 Q93 -52 70 -36 Q89 -16 87 -2 V6 L83 28 111 19 121 3Z',metal('#787588',35),ink,1.6);
        shape('M70 -36 Q89 -54 124 -47 L117 -39 Q94 -43 76 -30Z',steel,ink,1);
        shape('M92 -8 L111 -14 119 6 100 12Z',a.gold,ink,1.19);
        ellipse(104,-1,6,6,'#382936',ink,1);
    } else if(weapon==='bow') {
      const T=P(pose.arms.R.wrist),rel=sub(T,w.grip);
      const bx=(rel[0]*cos(ang)+rel[1]*sin(ang))*dir,by=rel[1]*cos(ang)-rel[0]*sin(ang);
      const draw=pose.b.q<.55&&['slash','thrust','charge'].includes(pose.p.action);
      line('M-28 -102 L'+(draw?bx:-28)+' '+(draw?by:0)+' L-28 102','#efd8a7',1.1);
      const bow='M-28 -102 C-34 -81 12 -73 0 -8 V8 C12 73 -34 81 -28 102';
      line(bow,ink,7.5);line(bow,'#864634',5.14);line(bow,'#ecad60',1.92);
      for(const s of [-1,1]) {
        line('M-6 '+(12*s)+' h12',a.gold,4);
        line('M-14 '+(70*s)+' l9 '+(5*s),a.gold,3.63);
      }
      if(draw){
        const end=bx+133;
        line('M'+bx+' '+by+' L'+end+' -1',ink,3.2);line('M'+bx+' '+by+' L'+end+' -1','#c79355',1.75);
        shape('M'+end+' -1 l-13 -4 2 4 -2 4Z','#cfdbe7',ink,.86);
      }
    }
    restore();
    if(!(pose.b.fall>6.7))fist(d,w.grip,ang,dir,true);
  }
  // An unassigned sparring partner wears a closed field helmet.
  function helmet(d, pos, t) {
    const {transform,restore,dir,line,shape,ellipse,grad,metal}=d;
    transform(pos,t,dir,1);
    shape('M-2 -25 Q-13 -50 -36 -42 Q-58 -35 -52 -9 Q-49 5 -67 11 Q-44 13 -39 -6 L-40 3 Q-29 -5 -32 -21 Q-28 -32 -12 -19Z',grad(-38,-44,-38,4,'#fa9964','#953241','#491d32'));
    shape('M-7 -25 Q-26 -56 -50 -28 Q-41 -51 -15 -42Z','#d7634b');
    shape('M-31 18 L-25 -5 Q-28 -37 -1 -36 Q22 -34 24 -8 L29 -5 L18 8 L19 23 L2 35 L-14 20Z',metal('#5c6376',35),ink,1.8);
    shape('M-4 -37 L3 -40 Q17 -24 15 -12 L9 -12Z',grad(1,-37,16,-7,'#f7d188','#b4763b','#593434'));
    shape('M-20 -7 L16 -14 L30 -9 L18 -4 L-1 -1 L-20 4Z','#151520');
    line('M3 -6 L21 -9 L12 -5Z','#eebb79',1.3);
    shape('M-13 1 L8 -2 L28 -6 L23 18 L6 31 L-8 21Z',grad(-12,8,27,7,'#252a39','#696b7b',[.65,'#b2a6a3'],[.68,'#484957'],'#313442'));
    line('M-13 1 L8 -2 L28 -6 L23 18','#e2bf82',1.75);
    for(let i=0;i<4;i++)line('M'+(i*4-5)+' 6l3 10','#242432',1.7);
    ellipse(-14,-4,5,5,'#ba8749',ink);ellipse(-13,-5,2,2,'#f4deb3');
    line('M-22 -17 Q-17 -34 -4 -34','#ffe2b0',1.35);
    restore();
  }
  function head(d) {
    const {P,pose,sprite,yaw}=d;
    const t=pose.nod*D*pose.dir;
    const position=P(pose.head);
    if(d.a.visor&&d.a.nation){
      if(!sprite('head',position,t,55))root.ValdiaAttire.soldier(d,position,t);
      return;
    }
    if(d.a.visor){helmet(d,position,t);return;}
    if(!sprite('head',position,t,55,{yaw:yaw+pose.headTurn*D,expression:pose.b.expr})){
      root.ValdiaFace.face(d,position,yaw+pose.headTurn*D,t,1);
    }
  }
  function render(d,drawHorse) {
    const {pose,P,a,dir}=d;
    if(pose.p.role==='horse'){drawHorse(d);return;}
    const hasHorse=!!pose.horse;
    const offSaddle=hasHorse&&pose.b.fall>1.5;
    const order=(fn)=>['R','L'].sort((x,y)=>fn(x)-fn(y));
    const [far,near]=order(i=>P(pose.legs[i].hip)[2]);
    const [farArm,nearArm]=order(i=>P(pose.arms[i].shoulder)[2]);
    const back=cos(pose.yaw)<-.35;
    const released=pose.b.fall>6.7&&a.weapon!=='none';
    const grips=a.weapon==='none'||released?null:a.weapon==='bow'?'L':'R';
    function upper(id,isFar){
      arm(d,id,isFar);
      if(id!==grips) {
        const arm=pose.arms[id],pt=P(arm.wrist);
        fist(d,pt,angle(P(arm.elbow),pt)-pi/2,dir,false);
      } else weapon(d);
    }
    if(offSaddle)drawHorse(d);
    if(released)weapon(d);
    if(!back)cape(d);
    if(!hasHorse||offSaddle)scabbard(d);
    leg(d,far,true);
    if(hasHorse&&!offSaddle)drawHorse(d);
    if(hasHorse&&!offSaddle)scabbard(d);
    const rightInFront=Math.abs(sin(pose.yaw))<.35&&!back;
    if(!rightInFront)upper(farArm,true);
    leg(d,near,false);
    torso(d);
    hips(d);
    const tail=()=>{if(!a.visor&&!d.sprite('knot',P(pose.head),pose.nod*D*pose.dir,55))root.ValdiaFace.tail(d)};
    if(!back)tail();
    if(rightInFront)upper(farArm,true);
    if(back)cape(d);
    collar(d);
    root.ValdiaAttire?.clothing(d);
    head(d);
    if(back)tail();
    upper(nearArm,false);
    if(hasHorse&&!offSaddle){
      if(cos(pose.yaw)>.8)root.ValdiaHorse.front(d);
      const {chain}=d;
      const hand=P(pose.arms.L.wrist), jaw=P(pose.horse.jaw);
      const mid=between(hand,jaw,.55);
      mid[1]+=14+4*sin(tau*pose.t);
      const path='M'+xy(hand)+' Q'+xy(mid)+' '+xy(jaw);
      d.line(path,ink,3.8);d.line(path,'#87583c',1.96);
    }
  }
  root.ValdiaHuman={render,helmet,lance};
})(globalThis);
