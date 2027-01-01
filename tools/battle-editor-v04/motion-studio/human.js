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
  // Advect low-frequency folds from the shoulder seam to the hem. Everything
  // is sampled at the requested frame, including backward scrubbing and export.
  function drape(z){
    const {a,t,b,horse:h}=z;
    const strength=clamp(Math.abs(b.flow));
    const cycles=b.go||h?.fast?2:1;
    const wind=t*tau*cycles;
    const rest=b.fall==null?0:smooth((b.fall-9)/6);
    const gust=(.24+.76*strength)*a.flow*(1-rest);
    const sway=(b.twist+13)*D;
    const phase=u=>wind-5.6*u+.44*sin(t*tau-2*u);
    return {gust,phase,sway};
  }
  function capeArea(rows){
    // Signed area of the ten strips before the body covers part of them.
    let area=0;
    for(let i=1;i<rows.length;i++){
      const [a,b]=rows[i-1],[d,c]=rows[i];
      area+=(c[0]-a[0])*(d[1]-b[1])-(d[0]-b[0])*(c[1]-a[1]);
    }
    return Math.abs(area)*.5;
  }
  // Both borders follow projected cloth bones. At a constant angle the
  // cut sets the width, while wind travels down the folds, not the pattern.
  function capeRows(pose,f=drape(pose)) {
    const {P,a,yaw}=pose;
    const center=pose.cape.map(row=>P(row.center));
    const yawAbs=Math.abs(sin(yaw));
    const cut=root.ValdiaRig.capeCut(a,pose.horse);
    const neck=cut.neck*mix(1,.54,yawAbs),hem=cut.hem*mix(1,.748,yawAbs);
    const rows=center.map((q,i)=>{
      const u=i/10,w=f.phase(u);
      const delta=sub(center[Math.min(10,i+1)],center[Math.max(0,i-1)]);
      const theta=Math.atan2(-delta[0],Math.max(4,delta[1]));
      const radius=.5*mix(neck,hem,u);
      const cross=[cos(theta),sin(theta)],along=[-sin(theta),cos(theta)];
      const drop=clamp((-q[1]-5)/(radius+.1));
      const drift=u*((.192*sin(w+1.45)+.047*sin(2*w))*f.gust+.10*f.sway*cos(2*u));
      const rim=(side)=>{
        const edge=radius*(side+drift+.021*u*sin(w-1.7*side)*f.gust);
        const billow=u*(2.2*side+f.gust*(4.1*cos(w+side*.72)+1.15*sin(2*w)));
        const y=q[1]+(edge*cross[1]+billow*along[1])*drop;
        return [q[0]+edge*cross[0]+billow*along[0],Math.min(-2.6,y)];
      };
      return [rim(-1),rim(1)];
    });
    // A raised mantle at three-quarter yaw exposes slightly deeper pleats.
    // Limit this to the area lost to perspective. Allow genuine foreshortening
    // in end-on views and when the cloth piles up on the floor.
    const target=.5*(neck+hem)*cut.length;
    const exposure=smooth((yawAbs-.54)/.36)*smooth((-center.at(-1)[1]-9)/37);
    const open=mix(1,clamp(target/Math.max(1,capeArea(rows)),.94,1.09),exposure);
    for(const [left,right] of rows){
      const dx=.5*(right[0]-left[0])*(open-1),dy=.5*(right[1]-left[1])*(open-1);
      left[0]-=dx;left[1]=Math.min(-2.6,left[1]-dy);
      right[0]+=dx;right[1]=Math.min(-2.6,right[1]+dy);
    }
    return rows;
  }
  function cape(d) {
    const {P,a,pose,yaw,c,shape,grad,line}=d;
    if(!a.cape)return;
    const f=drape(pose),rows=capeRows(pose,f);
    const mid=P(pose.shoulders),back=cos(yaw)<0;
    const uniform=root.ValdiaModel.mantles[root.ValdiaModel.mantleOf(a)];
    const outer=uniform.outer||tone(a.metal,-.68),lining=uniform.lining||tone(a.cloth,.06);
    const point=(i,s)=>between(rows[i][0],rows[i][1],s);
    const top=point(0,.5),bottom=point(10,.5);
    const dye=(...colors)=>grad(top[0],top[1],bottom[0],bottom[1],...colors);
    const tint=back?outer:lining;
    const fabric=dye(tone(outer,-.26),tone(tint,-.40),tone(tint,.035),tone(tint,-.17));
    const axis=sub(bottom,point(9,.5)),len=Math.hypot(...axis)||1;
    // Plain folded cloth, as in Mira's ready and swing paintings.
    const loose=clamp((-bottom[1]-6)/46);
    const roll=.032*sin(f.phase(1)-.75)*f.gust;
    const hem=(s,inset=0)=>{
      const p=point(10,s);
      const billow=sin(pi*s),rib=2*pi*(s-roll*billow);
      const wave=loose*billow*((6.4+5.2*f.gust)*sin(2.52*rib-.67)+
        2.7*sin(5.04*rib-.3)+4.4*f.gust*cos(rib+f.phase(1)));
      const v=mul(axis,(wave-inset)/len);
      return [p[0]+v[0],Math.min(-2.2,p[1]+v[1])];
    };
    const rim=inset=>Array.from({length:37},(_,i)=>hem(i/36,inset));
    const mask=seam(rows.map(r=>r[0]));
    seam(rim(0),mask,false);seam(rows.map(r=>r[1]).reverse(),mask,false);mask.closePath();
    shape(mask,fabric,ink,1.75);
    c.save();c.clip(mask);
    // All ridges use the same moving coordinate field. That keeps the thin
    // highlights nested on their shadows through changing wind and turns.
    const pleat=(l,r,curve=0)=>rows.map((row,i)=>{
      const u=i/10,w=f.phase(u);
      const x=mix(l,r,smooth(.76*u+.24*u*u))+curve*sin(pi*u);
      const s=x+sin(pi*x)*(.082*u*sin(w+2*x)*f.gust+.043*f.sway*sin(u*pi));
      return i===10?hem(s,-1.1):point(i,s);
    });
    function fold(a1,a2,x1,x2,curve,col){
      const path=seam(pleat(a1,x1,curve));
      seam(pleat(a2,x2,curve).reverse(),path,false);path.closePath();shape(path,col,null);
    }
    const near=sin(yaw)>0;
    const turnOver=.053*(1+.78*f.gust*sin(f.phase(.75)));
    const left=back?.155:near?.283+turnOver:.10,right=back?.829:near?.91:.717-turnOver;
    const welt=dye(tone(outer,-.31),tone(outer,.055),outer,tone(outer,-.32));
    fold(-.1,.29,-.1,left,.027,welt);
    fold(.78,1.1,right,1.1,-.03,welt);
    const interior=(x)=>mix(left,right,x);
    const shadow=dye('#09091f80','#14091ab0','#1c0b1d9c','#0a071c84');
    const shine=dye('#fff9e400','#ffcdc72a','#ffada92f','#ffeabc05');
    const dark=back?'#0c0a1b98':'#20091f8f';
    // Wider creases open downward from a few close pleats under the collar.
    fold(.097,.22,.05,left-.021,.004,dye('#090b2089','#13111f46','#07091999'));
    fold(.125,.159,.043,left*.54,-.012,shine);
    fold(.29,.41,interior(.01),interior(.13),-.014,shadow);
    fold(.37,.414,interior(.14),interior(.165),-.018,shine);
    fold(.43,.47,interior(.16),interior(.39),.025,dye('#ffeee202','#ffa79212','#ffc39e25','#fee0bc02'));
    fold(.49,.55,interior(.545),interior(.72),-.023,shadow);
    fold(.535,.55,interior(.63),interior(.71),-.023,dark);
    fold(.545,.565,interior(.72),interior(.77),-.013,shine);
    fold(.65,.76,interior(.92),right,.032,dye('#08041c7b','#0d092041','#08052075'));
    fold(.82,.90,right+.023,.963,-.04,'#0b071875');
    fold(.864,.872,right+.013,right+.041,-.04,shine);
    // The dark outer cloth turns over the red lining. A broad reflection
    // rolls off each ridge, with a fine cold edge just above its shadow.
    const lit=dye('#5d475400','#bda5a72d','#d1acac58','#b89c9826');
    const gleam=dye('#f4ded700','#ffebd968','#ffc4ac72','#fff4db09');
    const rib=dye('#08081845','#10071ebe','#14081ddb','#1b091d87');
    fold(.04,.18,.035,left*.49,.03,lit);
    fold(.041,.064,.08,left*.28,.032,gleam);
    fold(.09,.16,.13,left*.71,.053,dye('#0b0b1000','#0a071444','#0b071b97','#170a2174'));
    fold(.20,.30,left*.70,left+.038,-.042,rib);
    fold(.2,.225,left*.66,left*.77,-.042,lit);
    fold(.211,.216,left*.705,left*.74,-.041,gleam);
    fold(.31,.51,interior(.15),interior(.48),.021,dye('#49051412','#f91a3829','#ff4b514f','#650b201c'));
    fold(.35,.38,interior(.12),interior(.31),.031,dye('#ffe4d200','#ffe3d000','#ff786652','#ffe4d200'));
    fold(.41,.47,interior(.29),interior(.545),.018,dye('#22051617','#4900121b','#3a041597','#110819cb'));
    fold(.48,.497,interior(.49),interior(.549),.013,rib);
    fold(.51,.58,interior(.53),interior(.81),-.012,dye('#28001200','#ff143824','#fa49546d','#fb635024'));
    fold(.52,.538,interior(.54),interior(.60),-.012,gleam);
    fold(.61,.734,interior(.82),right+.04,-.012,rib);
    fold(.79,.86,right-.019,right+.013,-.019,lit);
    // The hem curls back under the outer two ridges.
    for(const [at,width] of [[.295,.131],[.681,.122]]){
      const s=at+roll*sin(pi*at);
      const tab=Array.from({length:13},(_,i)=>hem(s+width*(i/6-1),-1));
      const foldEnd=hem(s,(14+f.gust*9)*loose);
      const lip=seam(tab);lip.quadraticCurveTo(...foldEnd,...tab[0]);
      shape(lip,dye('#321422','#130916','#260c1ad9'),null);
    }
    line(seam(rim(.75)),'#2712209e',1.35);
    c.restore();
    return {rows,mid};
  }
  function shoe(d,v,far) {
    const {a,pose,P,c,shape,ellipse,line,grad,metal,button,transform,restore}=d;
    const {side,pitch,fore,ball,tip,width,riding}=root.ValdiaRig.shoePose(pose,v);
    const ankle=P(v.ankle),plate=!d.light;
    const base=tone(plate?a.metal:d.light==='archer'?'#794433':'#553b39',far?-.27:0);
    const welt=tone(base,plate?.12:.02),sole='#241a23';
    const glint=tone(base,far?.21:plate?.68:.34),edge=tone(a.gold,far?-.4:-.04);
    // The width of the cuff stays constant at a frontal angle. The front
    // section is foreshortened after the two rotations so it still meets the floor.
    transform(ankle,0,side,1);
    c.scale(width,1);
    c.rotate(pitch);
    const heel=(10.3+(a.width-1)*6)/width,neck=9.75/width;
    const seam=ball+.4;
    const leather=grad(-heel,0,neck,0,tone(base,-.5),tone(base,.06),base,tone(base,-.33));
    const flank=plate?metal(base,heel,far?.18:.06):leather;
    // Heel and flexible waist leave a little daylight below the arch.
    shape('M-'+heel+' 8 Q-3 10 '+seam+' 9 L'+seam+' 15 H11 Q7 11 -1 12 L-2 15 H-'+(heel-.7)+' Q-'+(heel+1)+' 13 -'+heel+' 8Z',sole,ink,1.05);
    shape('M-'+(heel-.3)+' -7 Q-3 -4 '+neck+' -7 Q'+(neck+.4)+' -1 '+(seam+.1)+' 3 L'+seam+' 11 Q9 10 5 9 Q-3 11 -'+heel+' 10 Q-'+(heel+1)+' 4 -'+(heel-.3)+' -7Z',flank,ink,1.26);
    line('M-'+(heel-1)+' 11.9 L-2 11.8 M10 12 L'+seam+' 12',welt,.85);
    line('M-'+(heel-1)+' 7 Q-6 6 -5 3 L-5 -2',tone(base,-.6),1.06);
    line('M-'+(heel-1)+' 8 Q-6 7 -4 5',glint,.62);
    // Front sole turns about the ball. The overlapping tongue covers the joint.
    transform([ball,15],fore);
    const toe=tip+.15;
    shape('M-3 -3 Q6 -2 '+(toe-.1)+' -5 Q'+(toe+1.3)+' -2 '+(toe-1)+' -1 Q9 .35 -1 0Z',sole,ink,.96);
    shape('M-6 -15 Q1 -13 '+(toe-5)+' -11 Q'+(toe+.7)+' -10 '+toe+' -5 Q7 -2 -4 -4 Q-7 -9 -6 -15Z',
      grad(0,-15,0,-3,glint,tone(base,.11),base,tone(base,-.54)),ink,1.12);
    line('M-1 -3 Q9 -2.5 '+(toe-.7)+' -4.6',welt,.95);
    line('M3 -12 Q9 -11.7 '+(toe-2.3)+' -9.5',glint,.92);
    line('M6 -11 Q10 -9 8 -5',tone(base,-.61),.97);
    if(plate){
      line('M3 -12 Q7 -9 5 -5 M-1 -13 Q2 -10 1 -5',ink,1);
      line('M4 -12 Q8 -9 6 -5 M0 -13 Q3 -10 2 -5',glint,.81);
    }else line('M7 -11 Q11 -8 9 -6',tone(base,.18),.73);
    restore();
    if(plate){
      shape('M-'+heel+' -7 Q0 -2 '+neck+' -7 L'+(neck+.3)+' -2 Q2 4 -2 6 Q-6 0 -'+heel+' -2Z',metal(base,neck),ink,1.03);
      line('M-'+heel+' -3 Q-6 -1 -2 5 Q0 3 '+neck+' -3',edge,1.65);
      ellipse(-1,-.1,1.5,1.4,edge,ink,.66);
      line('M8 -2 Q12 1 11 9 M11 1 Q16 4 14 10',ink,.9);
      line('M9 -1 Q13 2 12 8 M12 2 Q17 5 15 9',glint,.82);
    }else{
      shape('M-'+heel+' -6 Q-2 -4 '+neck+' -7 L'+(neck+.2)+' -3 Q-1 1 -'+heel+' -2Z',tone(base,-.4),ink,1);
      line('M-'+(heel-1)+' -5 Q-2 -3 '+neck+' -6',glint,.78);
      shape('M-3 -6 L2 -6 L2 -2 H-3Z',tone(base,-.5),edge,1);
      line('M-2 -4 H1',edge,.65);
      line('M2 .5 Q6 3 9 2 M6 6 L13 4 M9 8 L14 7',tone(base,-.45),1.04);
      line('M4 2 L9 3 M7 7 L13 5',tone(base,.22),.76);
    }
    if(riding){
      // Boot in the iron, visible from either side of the saddle.
      line('M6 15 L9 17 H23 L26 14 M9 16 Q5 9 13 -7 Q17 -9 21 -3 L25 15',ink,3);
      line('M7 15 L10 17 H23 L26 14 M9 16 Q5 9 13 -7 Q17 -9 21 -3 L25 15',edge,1.55);
      button(14,-6,1.65);
    }
    restore();
  }

  function leg(d,id,far) {
    if(d.light)return root.ValdiaLight.leg(d,id,far);
    const {P,pose,a,c,shape,ellipse,transform,restore,bone,metal,line,grad,gold,button}=d;
    const v=pose.legs[id],hip=P(v.hip),knee=P(v.knee),ankle=P(v.ankle);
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
    if(d.kit?.limb(d,5,knee,ankle,far)){
      shoe(d,v,far);
      return;
    }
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
    shoe(d,v,far);
  }
  function scabbard(d,opening=0) {
    const {a,P,pose,c,bone,restore}=d,pair=root.ValdiaModel.blades[a.weapon];
    if(!pair)return;
    const visible=bone(P(pose.sheath),P(pose.sheathEnd));
    c.scale(1,visible/pair.length);
    // Keep the long body behind the legs. Only the locket clears the
    // belt as the guiding hand rotates it out towards the blade.
    if(opening){
      c.beginPath();c.rect(-13,-2,26,2+opening*24);c.clip();
    }
    if(!d.kit?.prop(d,'case',-10,-2,20,pair.length+3))
      root.ValdiaGear.casework(d,pair,a.id==='mira');
    restore();
  }
  function hips(d) {
    if(d.light)return root.ValdiaLight.hips(d);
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
    if(d.light)return root.ValdiaLight.torso(d);
    const {pose,a,P,c,shape,line,ellipse,grad,metal,gold,transform,restore,button,sprite}=d;
    const A=P(pose.body),B=P(pose.shoulders);
    const facing=pose.yaw+pose.b.twist*D,z=cos(facing),xx=sin(facing);
    const theta=angle(A,B)+pi/2, h=span(A,B);
    const front=z>-.27;
    const base=a.metal;
    const w=a.width*(.78+.22*Math.abs(z));
    if(d.kit){
      if(sprite('chest',between(B,A,.36),theta,97))return;
      if(d.kit.torso(d,B,h,theta))return;
    }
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
    if(!d.kit&&sprite('chest',between(B,A,.36),theta,97))return;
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
    const base=d.light?a.cloth:a.metal, veil=root.ValdiaModel.mantles[root.ValdiaModel.mantleOf(a)].outer??tone(base,-.61);
    const back=between(X,H,.55);
    chain([X,back],ink,26);chain([X,back],tone(a.skin,-.21),23);
    transform(X,pose.dir*pose.b.lean*.54*D,a.width*(.65+.35*Math.abs(cos(facing))),1);
    const neck=d.light?grad(-17,0,17,0,tone(base,-.5),base,tone(base,-.24)):metal(tone(base,-.44),22);
    shape('M-17 -14 Q0 -20 18 -14 L21 6 H-20Z',neck,ink,1.25);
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
    if(d.light)return root.ValdiaLight.arm(d,id,far);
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
    if(!sprite('shoulder'+id,A,(angle(A,B)-pi/2)*.63,45)&&!d.kit?.shoulder(d,A,B,far)){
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
    if(d.kit?.limb(d,4,B,C,far))return;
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
    if(grips&&d.kit&&d.a.id==='gina'&&d.a.weapon==='bow'){
      const base=d.P(d.pose.arms.L.elbow);
      transform(pt,angle(base,pt)+(dir<0?pi:0),dir,1);
      const glove=d.kit.prop(d,'glove',-19,-10,29,21);
      restore();
      if(glove)return;
    }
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
  // The shield has a separate left grip. Its leather lining and thumb
  // face the carrier. Draw them behind the plate when seen from outside.
  function shieldHand(d){
    const {pose,P,shape,line,grad,transform,restore,button}=d;
    const {grip,tilt,width,turn}=pose.shield;
    const elbow=P(pose.arms.L.elbow);
    const steel=grad(-11,0,11,0,'#4a4355','#ac9c9d','#f1e4d9','#877e86','#39354a');
    transform(grip,angle(elbow,grip));
    shape('M-17 -12 Q-13 -2 -17 11 L-4 10 5 5 6 -6 -4 -11Z',
      grad(0,-12,0,11,'#3b354b','#776f80','#eee6df','#857a83','#292536'),ink,1.23);
    line('M-14 -11 Q-11 0 -14 10','#ce995a',1.53);
    button(-9,6,1.1);restore();
    transform(grip,tilt,sin(turn)>=0?1:-1,1);
    shape('M-11 -5 Q-6 -12 6 -10 L11 -6 10 6 Q6 12 -5 10 L-10 5Z','#543539',ink);
    const x=9*Math.abs(sin(turn));
    transform([x,0],0,Math.max(.54,width),1);
    shape('M-5 -15 H5 V15 H-5Z',grad(-5,0,5,0,'#37222d','#a45c38','#482830'),ink,1);
    restore();
    for(let j=0;j<4;j++){
      transform([1,-7.2+j*4.9],.06*(j-1),j===3?.86:1,1);
      shape('M-4 -2 Q1 -3 9 -2 Q12 .7 8 2 L-4 2 Q-7 0 -4 -2Z',steel,ink,.96);
      line('M4 -2 Q5 0 4 2','#40354a',.8);
      restore();
    }
    shape('M-8 -3 Q-5 -13 1 -11 L5 -5 Q4 -2 1 -3 L-2 -6 -5 -2Z',steel,ink,.97);
    line('M-2 -6 L2 -8','#604e58',.94);
    restore();
  }
  // The cuff terminates at the wrist, not at the centre of the helve.
  // A leather palm behind the wood and four overlapping finger lames in
  // front give the grip depth. Local +X always points to the axe head.
  function axeCuff(d){
    const {P,pose,shape,line,ellipse,transform,restore,grad,button,a}=d;
    const arm=pose.arms.R,wrist=P(arm.wrist),elbow=P(arm.elbow);
    const reach=span(wrist,P(pose.weapon.hand));
    transform(wrist,angle(elbow,wrist));
    shape('M-9 -10 L3 -9 12 -7 15 6 1 10 -8 10Z',
      grad(0,-10,0,10,'#211827','#775044','#39262d','#1e1420'),ink,1.1);
    const plate=grad(0,-13,0,13,'#35323d','#948998','#fef3e6','#ada7aa',a.metal,'#302e40','#777583');
    shape('M-13 -12 Q-7 -11 -3 -12 L5 -10 Q9 0 4 10 L-12 12 Q-9 1 -13 -12Z',plate,ink,1.26);
    line('M-10 -11 Q-6 1 -10 11',ink,3.3);
    line('M-10 -11 Q-6 1 -10 11',grad(0,-11,0,11,'#906334','#ffeeb1',a.gold,'#805530'),2.1);
    line('M-8 -6 L3 -5 M3 -9 Q6 -3 5 2','#fff8ec',.79);
    button(-3,6,1.32);
    if(!pose.weapon.released)ellipse(reach,0,10.8,10.3,'#37262c',ink,1.25);
    restore();
  }
  // The gauntlet belongs to the anatomical right hand. Work in a local
  // frame with the bit above us and the leading edge to the right. A
  // reverse view exposes the palm; mirroring a set of knuckles would put
  // the thumb on the wrong side of the haft.
  function axeGrip(d,w,ang){
    const {pose,dir,shape,line,grad,transform,restore,button}=d;
    const facing=sin(pose.yaw),back=facing>.32,palm=facing<-.32;
    const front=!back&&!palm&&cos(pose.yaw)>=0;
    transform(w.grip,ang+dir*pi/2,dir,1);
    const leather=grad(-10,0,11,0,'#261b25','#996144','#734232','#34202b');
    const shell=grad(-5,-11,-2,11,'#43394b','#a59899','#fff5e4','#b4a5a2','#786975','#41374a');
    const trim=grad(-7,-9,-7,10,'#ad7b43','#f7da97','#a66c3b','#513039');
    shape('M-12 -6 Q-10 -11 -5 -11 L5 -11 Q12 -11 11 -4 L10 6 Q10 11 4 11 L-5 10 Q-13 9 -12 -6Z',leather,ink,1.18);
    if(back){
      // A single metacarpal plate runs from the cuff to the roots of
      // the fingers. Only the web of the thumb peeks over the index.
      shape('M-5 -8 Q-5 -14 0 -13 L4 -12 5 -8Z',shell,ink,1);
      line('M-3 -11 L0 -12 3 -11','#eee5dd',.84);
      shape('M-13 -8 L-5 -11 3 -10 7 -7 6 8 1 10 -9 9 -13 6 Q-10 2 -13 -8Z',shell,ink,1.12);
      line('M-11 -7 L-4 -9 2 -8 M-9 -4 L0 -5 M-9 0 L1 0 M-8 4 L0 5','#fff9eb',.77);
      line('M-11 -7 Q-9 0 -11 6',trim,1.18);
      button(-7,6,1.03);
    }else if(palm){
      shape('M-12 -7 Q-5 -14 4 -9 L1 10 Q-5 12 -10 8 Q-14 5 -12 -7Z',leather,ink,1);
      line('M-9 5 Q-5 3 -5 -3 M-6 6 L-3 7','#bc7956',.84);
    }
    // Index to little finger. Foreshorten the tips on the far side of
    // the pole, taper the little finger and stagger the four knuckles.
    for(const [y,x,tilt,len] of [[-8,9.6,-.08,1],[-2.55,11,-.03,1.07],[2.94,10.5,.04,1],[7.94,8.4,.09,.82]]){
      transform([x,y],tilt,1,len);
      const left=back?-8.4:palm?-11:-18.6;
      const steel=grad(left,-1,1,0,'#665e70','#c6bdbe','#fff2df','#b5a5a3','#675c6b','#392f40');
      shape('M'+left+' -1.5 Q'+(left+.8)+' -3.4 '+(left+4)+' -2.9 L-2.6 -2.8 Q1.7 -1.4 0 1.5 Q-1 3 -3.9 2.76 L'+(left+1.2)+' 2.35 Q'+(left-.65)+' 1.2 '+left+' -1.5Z',steel,ink,.86);
      const hinge=front?-7.4:-3.1;
      line('M'+hinge+' -2.48 q2 2.44 -.02 4.91','#4a3f4d',.82);
      line('M'+(left+1.57)+' -.9 q.86 -1.06 3.82 -1.09 M'+(hinge+.92)+' -1.6 l.34 1.2','#fff5e6',.76);
      restore();
    }
    if(!back){
      if(palm){
        // The thumb opposes the fingers across the palm. Its tip lies
        // over the bent index, never over the little finger.
        shape('M-11 -5 Q-10 -12 -5 -12 Q1 -13 4 -8 L7 -4 Q7 -.4 3 -.7 L0 -3 -4 -5 -8 -2Z',shell,ink,1.15);
        line('M-3 -5 Q-3 -9 1 -10 M0 -3 Q.4 -7 4 -7','#554652',.95);
        line('M-9 -7 L-6 -10 -3 -10 M1 -6 Q3 -7 4 -6','#fff6e4',.9);
      }else if(front){
        shape('M5 -10 Q12 -11 12 -6 L9 -3 4 -.4 Q.9 -.6 1 -4 L4 -7Z',shell,ink,1.1);
        line('M4 -7 Q7 -6 8 -3 M6 -8 L9 -9','#483747',.81);
        line('M3 -5 L4 -6 M7 -9 L10 -8','#fff3e8',.96);
      }else{
        shape('M-9 -8 Q1 -13 10 -8 L9 8 Q2 12 -10 8Z',shell,ink,1.08);
        line('M-7 -6 Q0 -10 7 -6 M-7 6 L5 6','#fff7ea',.88);
      }
    }
    restore();
  }
  // Keep the same armour after the haft falls. Uncurl the fingers in
  // succession and trail the arm as the weight shifts to the ground.
  function openGauntlet(d){
    const {P,pose,shape,line,grad,transform,restore,button}=d;
    const arm=pose.arms.R,wrist=P(arm.wrist),elbow=P(arm.elbow);
    const release=pose.b.fall-6.7,face=pose.dir;
    const floor=smooth((pose.b.fall-10)/2);
    const rad=angle(elbow,wrist);
    const rot=Math.atan2(sin(rad)*face,cos(rad)*face);
    axeCuff(d);
    transform(wrist,mix(rot,-face*.12,floor),face,1);
    const steel=grad(0,-10,0,10,'#625567','#fbf2e4','#a39596','#473d52');
    shape('M3 -7 L12 -10 17 -8 20 -3 17 8 8 9 4 6Z',steel,ink,1.1);
    line('M6 -5 L14 -7 M8 -1 L15 -2 M7 3 L14 3','#fffae8',.72);
    button(8,6,1.03);
    for(let i=0;i<4;i++){
      const t=smooth((release-(3-i)*.087)/.86);
      transform([14+(i===1?1:0),-7+4.65*i],.65*(1-t)+t*(.11*i-.07)+.34*(1-floor)*t);
      transform([0,0],0,(.51+.49*t)*[1,1.08,.98,.8][i],1);
      shape('M-1 -1.9 L5 -2.4 10 -1.5 13 1 Q14 4 10 3 L6 2 0 2.4Z',
        grad(0,-2,0,3,'#cec3bf','#fff9ea','#776c77','#3d3544'),ink,.85);
      line('M5 -2 L4 2 M10 -1 L8 2','#55424d',.84);
      restore();restore();
    }
    shape('M4 -7 Q7 -12 12 -12 L19 -10 18 -7 11 -8 7 -5Z',steel,ink,.91);
    restore();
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
  // Draw one arrow definition in both the studio and the flight pass.
  // The origin is the point, positive X is the direction of travel.
  function arrow(c,len){
    const {arrow:L}=root.ValdiaModel.bow;
    c.save();c.scale(Math.max(.02,len/L),1);
    const stroke=(d,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d))};
    function part(path,fill,border=ink,width=1){
      const p=new Path2D(path);
      c.fillStyle=fill;c.fill(p);
      if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke(p)}
    }
    const shaft='M-'+L+' 0 H-10';
    stroke(shaft,'#291927',4.25);stroke(shaft,'#c78944',2.38);
    stroke('M-'+(L-9)+' -.45 H-10','#ffe2a2',.85);
    const heads=c.createLinearGradient(-4,-5,-4,4);
    heads.addColorStop(0,'#545c71');heads.addColorStop(.46,'#fff3db');
    heads.addColorStop(.51,'#7a8197');heads.addColorStop(1,'#343449');
    part('M0 0 L-17 -5 -13 -1 -13 1 -17 5Z',heads,ink,1.12);
    stroke('M-13 -.35 H-3','#fffcf5',.67);
    c.translate(-L,0);
    for(const s of [1,-1]){
      c.save();c.scale(1,s);
      part('M11 1 L6 6 Q25 8 35 1Z',s>0?'#bcac98':'#f5ebd1',ink,.81);
      stroke('M14 1 L12 5 M19 1 L17 5 M24 1 L22 4','#866958',.67);
      c.restore();
    }
    stroke('M9 -1 V1 M34 -1 V1','#942c32',2.87);
    c.restore();
  }
  function drawBow(d,w){
    const {dir,shape,line,transform,restore,chain,grad}=d;
    const b=w.bow;
    const points=[b.ends[0],b.string,b.ends[1]];
    chain(points,'#251828',2.68);chain(points,'#ffedc9',1.12);
    transform(w.grip,0,dir,1);
    // The two limb tips are also the string's end points. Bend both
    // limbs toward the archer instead of stretching the entire bow.
    for(const [i,s] of [[0,-1],[1,1]]){
      const [x,y]=sub(b.ends[i],w.grip);
      const X=x*dir,Y=y*s;
      transform([0,0],0,1,s);
      const a=w.blade*D*s;
      const local=(x,y)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)];
      const A=local(0,12),B=local(17-13*b.bend,65),C=add([X,Y],local(-13,-21));
      const path='M'+xy(A)+' C'+xy(B)+' '+xy(C)+' '+X+' '+Y;
      line(path,ink,7.9);line(path,'#8a4527',5.97);line(path,'#cb864c',3.5);
      line(path,'#ffdda6',1.12);
      const seams='M'+xy(local(-3,17))+' L'+xy(local(5,16))+' M'+xy(add([X,Y],local(-4,-4)))+' L'+xy(add([X,Y],local(3,-6)));
      line(seams,ink,4.92);line(seams,'#e0b562',2.85);
      restore();
    }
    d.c.rotate(w.blade*D);
    shape('M-4 -15 H4 V15 H-4Z',grad(-4,0,4,0,'#513135','#b9764d','#402131'),ink,1.1);
    for(let y=-12;y<14;y+=5)line('M-3 '+y+' l6 -2','#331926',1.1);
    restore();
  }
  function bowFingers(d){
    const {dir,pose,transform,restore,shape,line,grad}=d;
    const wrist=pose.P(pose.arms.R.wrist),b=pose.weapon.bow;
    const letGo=pose.b.follow;
    const base=pose.P(pose.arms.R.elbow);
    const arm=Math.atan2(wrist[1]-base[1],(wrist[0]-base[0])*dir);
    const pull=pose.b.aim??0;
    transform(wrist,dir*mix(arm,b.show?clamp(b.theta,-.45,.45):letGo*.21,pull),dir,1);
    const leather=grad(0,-8,0,7,'#e6b081','#99563d','#5d3029','#341c24');
    shape('M-10 -6 L-3 -8 5 -6 6 5 1 8 -9 5Z',leather,ink,1);
    shape('M-5 -6 Q0 -11 6 -6 L4 -3 -4 -2Z',leather,ink,.84);
    for(const [i,y] of [-4,1.8,5.8].entries()){
      const x=4+(i===2?-1:1);
      transform([x-5,y],letGo*(.11+i*.16),.51+.49*letGo,.8);
      shape('M-1 -2 Q6 -4 11 -2 L14 0 13 3 10 2 4 2 0 2Z',leather,ink,1.13);
      line('M5 -2 L4 2 M11 -2 L9 1','#42202b',.86);restore();
    }
    line('M-7 -5 L-3 -7 1 -6','#ffc38f',.84);
    restore();
  }
  function bowOverlay(d){
    const {pose,dir,c}=d,b=pose.weapon.bow;
    if(!b||pose.weapon.released)return;
    if(b.show){
      c.save();c.translate(b.tip[0],b.tip[1]);c.scale(dir,1);c.rotate(b.theta);
      arrow(c,span(b.tip,b.nock));c.restore();
    }
    if(pose.b.aim!==undefined||pose.p.action==='ready')bowFingers(d);
  }
  function sword(d,hiltOnly=false){
    const {a,grad,shape,gold,line,ellipse}=d,weapon=a.weapon;
    const steel=grad(0,-6,0,6,'#f6fbff','#a3b7d3','#fff','#c0d2e8','#7c8da9','#ecf8ff');
    const pair=root.ValdiaModel.blades[weapon],L=pair.reach,end=L-pair.point;
    if(weapon==='dagger'&&d.kit){
      const stow=d.pose.weapon.stow;
      d.c.save();
      if(stow?.engaged){
        // Slide a rigid blade into the case. Preserve the guard's tips.
        d.c.beginPath();
        d.c.rect(-34,-28,34+pair.guard+Math.max(7,stow.travel),56);
        d.c.clip();
      }
      d.c.rotate(-pi/2);
      const painted=d.kit.prop(d,'dagger',-22,-28,44,L+29);
      d.c.restore();
      if(painted)return;
    }
    if(!hiltOnly){
      const inCase=d.pose?.weapon?.stow;
      if(inCase?.engaged){
        // Only the part of the blade outside the mouth is visible. Never
        // squash the point against the guard or draw over the case wall.
        d.c.save();d.c.beginPath();
        d.c.rect(0,-10,pair.guard+inCase.travel,20);d.c.clip();
      }
      const stock=pair.edge.map(([x,y])=>[x+pair.guard,-y]);
      d.poly(stock.concat(stock.slice(0,-1).reverse().map(([x,y])=>[x,-y])),steel,'#262439',1.39);
      shape('M18 0 L'+(L-.85)+' 0 '+(end+1)+' 3.1 18 4.45Z','#7383a3',null);
      line('M23 -.35 L'+(L-7)+' -.05','#f9fcff',1.19);
      shape('M19 0 L29 -2 '+(L-60)+' -.15 29 2Z','#485274',null);
      line('M27 -4.55 L'+(end-2)+' -3.4','#ffffff',1.1);
      if(inCase?.engaged)d.c.restore();
    }
    shape('M-23 -3.25 H14 V3.25 H-23Z','#623932',ink,1.25);
    for(let i=-19;i<14;i+=3.8)line('M'+i+' -2.6 l-2 5.2','#ae7657',.72);
    const silver=a.id==='mira',mount=silver?grad(9,-19,18,22,'#3e313e','#fff7f0','#a89eaf','#65586a','#e6dce0'):
      grad(9,-19,18,22,'#a25829','#ffe488',a.gold,'#9c592a','#ffda75');
    ellipse(-23,0,5.73,5.3,silver?steel:gold(5),ink,1.13);
    shape('M11 -5 Q11 -11 7 -18 L9 -22 Q17 -17 19 -7 L24 0 19 7 Q17 17 9 22 L7 18 Q11 11 11 5Z',
      mount,ink,1.32);
    line('M11 -17 L16 -5 20 0 16 5 11 17',silver?'#fff7f0':'#fff0ad',1.06);
    ellipse(15,0,3.24,3.54,tone(a.cloth,-.19),ink,.85);
  }
  function weapon(d) {
    const {P,pose,a,c,grad,shape,transform,restore,metal,gold,line,button,ellipse,dir,sprite}=d;
    const {weapon:w}=pose,weapon=a.weapon;
    if(weapon==='none')return;
    const ang=Math.atan2(w.vector[1]*dir,w.vector[0]*dir);
    const horizontal=dir*Math.max(.001,w.projected);
    // Grip, knuckles, crossguard and blade share a single rigid transform.
    if(!w.stow&&sprite('weapon',w.grip,ang,w.reach,{dir:horizontal})){
      d.paintedWeapon=true;
      return;
    }
    const gauntlet=weapon==='axe'&&w.axe&&!w.released;
    if(gauntlet)axeCuff(d);
    transform(w.grip,ang,horizontal,1);
    if(weapon==='sword'||weapon==='dagger')sword(d,w.stow?.seated);
    else if(weapon==='spear')lance(d);
    else if(weapon==='axe')warAxe(d);
    restore();
    if(w.bow)drawBow(d,w);
    if(gauntlet)axeGrip(d,w,ang);
    else if(!w.released&&!(w.stow?.relax>0))fist(d,w.grip,ang,dir,true);
  }
  // One local transform for helve, square eye and single cutting edge.
  // The mirrored facets share the same centre line through the eye.
  function warAxe(d){
    const {shape,grad,line,transform,restore,poly,ellipse}=d;
    const {socket,edge,poll,butt,half,eye}=root.ValdiaModel.axe;
    const bronze=grad(0,-7,0,7,'#482735','#ad6839','#ffe1a0','#c88948','#543131');
    const wood=grad(0,-5,0,5,'#2a1720','#70402e','#a66b4a','#6c3a2c','#341e24');
    const iron=grad(-9,-11,8,8,'#332f39','#827979','#564e52','#393440');
    const forge=grad(-half,7,half,7,'#292733','#625d66','#787477',[.5,'#a39a91'],[.51,'#5b5359'],'#38333f','#5c575d');
    const silver=grad(-half,edge-3,half,edge-3,'#d6d5db','#f8f8ff','#aba8ae','#f4eeea','#aca6b0');
    shape('M-'+butt+' -4.7 H'+socket+' V4.7 H-'+butt+'Z',wood,ink,1.5);
    line('M-24 -2 H93 M35 2 L70 2','#dea273',.65);
    shape('M-21 -5 H25 V5 H-21Z',grad(0,-5,0,5,'#301d25','#70433a','#412329'),ink,.8);
    for(let x=-19;x<=18;x+=4.5)line('M'+x+' -4 l4.5 8','#986254',.91);
    for(const x of [-butt,23,81,87]){
      transform([x,0]);shape('M0 -5.7 H4 V5.7 H0Z',bronze,ink,.85);restore();
    }
    transform([socket,0]);
    if(d.kit?.prop(d,'axe',-half,-poll,2*half,edge+poll+1)){restore();return}
    poly([[-9,4],[-half,edge-6],[-half,edge],[half,edge],[half,edge-6],[9,4]],forge,ink,1.48);
    poly([[-half,edge-6],[-half,edge],[half,edge],[half,edge-6]],silver,ink,.89);
    line('M-'+(half-1)+' '+(edge-.85)+' h'+(2*half-2),'#fffdf0',.86);
    line('M0 6 V'+(edge-6),'#282226',2.6);
    line('M0 6 V'+(edge-6),'#efe7d5',1.11);
    for(const sign of [-1,1]){
      transform([0,0],0,sign,1);
      line('M9 10 L'+(half-1)+' '+(edge-6.5),'#fff2d787',.92);
      line('M7 15 L12 27 M13 29 L15 33','#b6a7a369',.66);restore();
    }
    shape('M-'+eye+' -'+poll+' H'+eye+' V7 H-'+eye+'Z',iron,ink,1.42);
    line('M-9 6 V-11 H9','#d3c7b3',1.16);
    line('M8 -10 V5 H-8','#312733',1.05);
    ellipse(0,0,2.35,2.35,bronze,ink,.81);
    restore();
  }
  function shield(d){
    const {pose,shape,line,ellipse,grad,transform,restore,c,dir}=d;
    const {center,width,tilt,front}=pose.shield;
    transform(center,tilt,dir*width,1);
    if(d.kit?.prop(d,front?'front':'back',-43,-72,86,178)){restore();return}
    const border='M-42 -70 H42 L40 10 31 55 17 82 0 105 -17 82 -31 55 -40 10Z';
    const panel='M-38 -66 H38 L36 9 27 54 14 80 0 98 -14 80 -27 54 -36 9Z';
    const rim=grad(-37,-60,36,94,'#dad5c8','#6c6566','#383541','#a9a297','#342f36','#837566');
    shape(border,rim,ink,2.15);
    shape(panel,front?grad(-36,-48,46,-42,'#413d42','#746965','#968779','#726461','#594c48','#362f33'):
      grad(-38,0,38,0,'#281d23','#644132','#34212a'),ink,1.1);
    c.save();c.clip(new Path2D(panel));
    if(front){
      shape('M-41 -70 H41 V104 H-41Z',grad(0,-66,0,95,'#ece8e84a','#100d1d12','#5031234f','#201b2cb5'),null);
      // Static marks in shield coordinates stay put while blocking or falling.
      for(let i=0;i<78;i++){
        const x=sin(i*127.37)*36,y=sin(i*.39+3)*73+6;
        ellipse(x,y,1.5+2*sin(i*.46)**2,.8+(i%5),i%2?'#ab6b3d23':'#2c233224',null,0,i*.79);
      }
      for(const [x,y,len] of [[-35,14,63],[-31,17,22],[-26,-16,19],[9,-22,34],
        [16,3,25],[-23,48,14],[-13,78,35],[22,41,16],[-31,-35,8]]){
        const path='M'+x+' '+y+' l'+len+' '+(-.83*len);
        line(path,'#302735ac',1.27);
        line('M'+x+' '+(y+1)+' l'+len+' '+(-.83*len),'#e1d5bdba',.79);
      }
      line('M-34 -62 L-32 -13 M8 -65 L5 -40 M-13 2 L-16 45 M22 28 L18 49','#e4d2be35',.94);
    }else{
      for(let x=-28;x<=28;x+=14)line('M'+x+' -69 v166','#261821',1.4);
      for(const y of [-44,0,46]){
        shape('M-35 '+y+' h70 v9 h-70Z','#6b4635',ink,1.2);
        for(const x of [-28,28])ellipse(x,y+4,2,2,rim,ink,.75);
      }
      shape('M-5 -21 H5 L7 18 H-7Z',rim,ink);
      shape('M-5 -15 H5 V13 H-5Z','#593a32',ink,.93);
    }
    c.restore();
    line('M-41 -69 H41 M-41 -68 L-39 8 -30 54 M30 54 L16 81','#e8d7c6',.95);
    for(const [x,y] of [[0,-65],[18,-65],[-18,-65],...[1,-1].flatMap(s=>
      [[37,-65],[36,-44],[36,-21],[35,4],[31,27],[26,50],[16,71],[6,88]].map(([x,y])=>[s*x,y]))]){
      ellipse(x,y,1.95,1.95,'#696468','#292632',.95);
      ellipse(x-.37,y-.64,1.21,.91,'#e3e0d8');
    }
    restore();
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
      root.ValdiaFace.face(d,position,yaw+pose.headTurn*D,t,root.ValdiaModel.headScale(d.a));
    }
  }
  function render(d,drawHorse) {
    const {pose,P,a,dir}=d;
    if(pose.p.role==='horse'){drawHorse(d);return;}
    const outfit=root.ValdiaModel.outfitOf(a);
    d.light=outfit==='plate'?null:outfit;
    const hasHorse=!!pose.horse;
    const offSaddle=hasHorse&&pose.b.fall>1.5;
    const order=(fn)=>['R','L'].sort((x,y)=>fn(x)-fn(y));
    const [far,near]=order(i=>P(pose.legs[i].hip)[2]);
    const [farArm,nearArm]=order(i=>{
      const arm=pose.arms[i];
      // The axe hand can pass the shoulder as the chest turns. Keep it
      // visible throughout the wind-up instead of popping behind the cape.
      return pose.weapon.axe?P(between(arm.shoulder,arm.wrist,.45))[2]:P(arm.shoulder)[2];
    });
    const back=cos(pose.yaw)<-.35;
    const released=pose.weapon.released;
    const stow=pose.weapon.stow;
    const handling=!!stow;
    const rightInFront=Math.abs(sin(pose.yaw))<.35&&!back;
    // The guiding arm starts on the same side of the cuirass as in
    // ready. Only its glove passes in front of the locket.
    const farGuide=handling&&farArm==='L'&&!rightInFront;
    // A short sidearm hangs on the outside of the long coat. Keep that
    // same depth through ready, draw, attack and return, including frame 0.
    const onCoat=a.weapon==='dagger'&&a.id==='felix'&&!hasHorse&&!back;
    const grips=a.weapon==='none'||released?null:a.weapon==='bow'?'L':'R';
    function upper(id,isFar){
      const carries=id==='L'&&pose.shield;
      if(carries&&!carries.front)shield(d);
      arm(d,id,isFar);
      if(id==='R'&&released&&pose.weapon.axe)openGauntlet(d);
      else if(carries&&pose.weapon.axe)shieldHand(d);
      else if(id==='R'&&pose.weapon.bow&&!released&&(pose.b.aim!==undefined||pose.p.action==='ready'))return;
      else if(id!==grips) {
        const arm=pose.arms[id],pt=P(arm.wrist);
        fist(d,pt,angle(P(arm.elbow),pt)-pi/2,dir,false);
      } else if(!stow)weapon(d);
      else if(stow.relax>0) {
        const wrist=P(pose.arms.R.wrist);
        fist(d,wrist,angle(P(pose.arms.R.elbow),wrist)-pi/2,dir,false);
      }
      if(carries&&carries.front)shield(d);
    }
    if(offSaddle)drawHorse(d);
    if(released&&!pose.weapon.axe)weapon(d);
    if(!back)cape(d);
    if(!back&&d.light==='archer')root.ValdiaLight.quiver(d);
    if(!onCoat&&(!hasHorse||offSaddle))scabbard(d);
    leg(d,far,true);
    if(hasHorse&&!offSaddle)drawHorse(d);
    if(hasHorse&&!offSaddle)scabbard(d);
    if(!rightInFront&&(!handling||farGuide))upper(farArm,true);
    leg(d,near,false);
    torso(d);
    hips(d);
    if(onCoat)scabbard(d);
    const tail=()=>{if(!a.visor&&!d.sprite('knot',P(pose.head),pose.nod*D*pose.dir,55))root.ValdiaFace.tail(d)};
    if(!back)tail();
    if(rightInFront&&!handling)upper(farArm,true);
    if(handling){
      if(!onCoat&&stow.guide>0)scabbard(d,stow.guide);
      if(!farGuide)upper('L',farArm==='L');
      else if(stow.guide>0){
        const {wrist,elbow}=pose.arms.L,hand=P(wrist);
        d.c.save();d.c.globalAlpha*=stow.guide;
        fist(d,hand,angle(P(elbow),hand)-pi/2,dir,false);
        d.c.restore();
      }
      if(stow.relax>0)weapon(d);
    }
    // A sword on the far side of a rear view must disappear under the
    // cloak, right sleeve and hilt included.
    if(back&&handling)upper('R',false);
    if(back&&stow&&stow.relax===0)weapon(d);
    if(back)cape(d);
    if(back&&d.light==='archer')root.ValdiaLight.quiver(d);
    collar(d);
    root.ValdiaAttire?.clothing(d);
    head(d);
    if(back)tail();
    if(!handling)upper(nearArm,false);
    else if(!back)upper('R',false);
    if(!back&&stow&&stow.relax===0)weapon(d);
    if(pose.weapon.bow&&!d.paintedWeapon)bowOverlay(d);
    else if(d.paintedWeapon&&pose.weapon.bow&&!released&&(pose.b.aim!==undefined||pose.p.action==='ready'))bowFingers(d);
    if(released&&pose.weapon.axe)weapon(d);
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
  // Painted knuckles occlude the same handle as the articulated fist. Leave
  // the rest of the weapon, including the moving string, in camera space.
  function handProp(d,r){
    const {pose:z,c}=d,w=z.weapon;
    const [x,y]=w.grip;
    c.save();
    c.beginPath();c.rect(-1024,-1024,2048,2048);
    c.moveTo(x+r,y);c.arc(x,y,r,0,2*pi);c.clip('evenodd');
    if(w.bow)drawBow(d,w);
    else{
      c.translate(x,y);c.rotate(Math.atan2(w.vector[1],w.vector[0]));
      c.scale(w.projected,1);
      if(w.axe)warAxe(d);else sword(d);
    }
    c.restore();
    if(w.bow?.show){
      const {tip,nock,theta}=w.bow;
      c.save();c.translate(tip[0],tip[1]);c.rotate(theta);
      arrow(c,span(tip,nock));c.restore();
    }
  }
  root.ValdiaHuman={render,shoe,cape,capeRows,capeArea,helmet,sword,lance,warAxe,shield,arrow,handProp};
})(globalThis);
