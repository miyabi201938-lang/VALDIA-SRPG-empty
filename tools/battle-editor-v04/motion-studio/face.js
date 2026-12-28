/* Procedural face at any yaw. Hair and armor use different parents.
 * Rig artwork only. Approved portraits are never rewritten. */
(function(root){
  'use strict';
  const {tone,ink,angle,span}=root.ValdiaDraw;
  const {D,pi,tau,sin,cos,between,mix,add,sub,mul,smooth}=root.ValdiaRig.math;
  const clamp=root.ValdiaModel.clamp;
  // brow slant, openness, mouth opening, corner lift, worried, pupil scale
  const emotion={
    normal:[.42,1,0,0,0,1], attack:[.85,.87,.17,-.2,0,.85],
    guard:[.6,.76,0,-.27,0,.92], evade:[.42,1.08,.14,-.2,.08,.9],
    hurt:[.87,.12,.42,-.64,.45,.95], lowhp:[.54,.7,.42,-.42,.23,.86],
    defeat:[.22,0,.22,-.49,.48,1], victory:[.27,.83,0,.81,0,1],
    surprise:[-.1,1.34,.63,-.06,.54,.62], anxiety:[.23,1.11,.29,-.32,.63,.85],
    anger:[1.1,.97,.27,-.51,0,.84],roar:[1.21,1.08,1,-.55,0,.78],
    fatiguelight:[.56,.96,.21,-.11,.12,.96],fatiguemedium:[.68,.93,.38,-.16,.22,.9],
    fatigueheavy:[.86,.86,.54,-.22,.35,.88]
  };
  function tail(d) {
    const {a,P,pose,shape,ellipse,line,grad,transform,restore}=d;
    if(!['tail','long'].includes(a.style))return;
    const hair=a.hair,T=pose.tail.map(P),k=T[0];
    const thickness=a.style==='long'?10:9;
    // Three independently tapered ribbons around the length-preserving chain.
    for(let layer=0;layer<3;layer++){
      let left=[],right=[],shine=[];
      const n=T.length-1;
      for(let i=0;i<=n;i++) {
        const u=i/n;
        const delta=sub(T[Math.min(n,i+1)],T[Math.max(0,i-1)]);
        const ang=Math.atan2(delta[1],delta[0]);
        const offset=(layer-1)*u*(7+2.8*cos(2*pi*u+pose.t*tau));
        const width=(i===n?.03:thickness*(.51+sin(pi*u)*.59)*(1-u**2)*[1,.91,.57][layer]);
        const normal=[-sin(ang),cos(ang)];
        const pt=v=>[T[i][0]+normal[0]*(offset+v*width),T[i][1]+normal[1]*(offset+v*width)];
        left.push(pt(-1));right.push(pt(1));shine.push(pt(-.57));
      }
      const side=(p,points,start)=>{
        if(start)p.moveTo(...points[0]);else p.lineTo(...points[0]);
        for(let j=1;j<points.length-1;j++)p.quadraticCurveTo(...points[j],...between(points[j],points[j+1],.5));
        p.lineTo(...points.at(-1));
      };
      const path=new Path2D();
      side(path,left,true);side(path,right.reverse(),false);path.closePath();
      shape(path,grad(k[0],k[1],T.at(-1)[0],T.at(-1)[1],tone(hair,-.4),tone(hair,.16-layer*.05),tone(hair,-.3)),ink,1);
      const edge=new Path2D();side(edge,shine.slice(1,-1),true);
      line(edge,tone(hair,.31),.68);
    }
    ellipse(k[0],k[1],6,6,tone(hair,-.2),ink,1);
    ellipse(k[0],k[1]-1,5,2,a.gold,ink,.8,angle(T[0],T[1])+pi/2);
  }
  function eye(d,x,y,w,h,side,profile,e) {
    const {a,shape,line,ellipse,grad,transform,restore,pose,c}=d;
    const [brow,open,,,worry,pupil]=e;
    transform([x,y],0,side*w,1);
    const k=open*(1-pose.b.blink);
    const hh=h*k;
    if(k>.14) {
      const outline='M-4.4 .6 Q-2.6 '+(-hh*1.92)+' 4.45 '+(-hh*.94)+' Q3.3 '+(hh*1.2)+' -.2 '+(hh*.88)+' Q-2.8 '+hh+' -4.4 .6Z';
      shape(outline,'#fff6eb',null);
      c.save();c.clip(new Path2D(outline));
      const irisX=(profile*1.95+.26)*side, radius=2.09*pupil;
      const iris=a.id==='mira'?'#783c23':a.id==='lucas'?'#35668a':tone(a.hair,.18);
      ellipse(irisX,-.05,radius,radius*1.15,grad(0,-hh,0,hh,'#22141d',iris,tone(iris,.18)),ink,.44);
      ellipse(irisX,-.28,radius*.59,radius*.83,ink);
      ellipse(irisX-side*.76,-hh*.47,.6,.49,'white');
      shape('M-6 -4 H7 V-1.4 Q-1 -2 -6 .4Z','#47244550',null);
      c.restore();
      line('M-4.55 .62 Q-2.4 '+(-hh*1.92)+' 4.7 '+(-hh*.94),ink,1);
      shape('M.8 '+(-hh*1.19)+' L5.6 '+(-hh*1.44)+' 3.3 '+(-hh*.18)+'Z',ink,null);
      line('M4 '+(-hh*.1)+' Q2.3 '+(hh*1.2)+' -.3 '+(hh*.84),'#652f30',.46);
    } else {
      line('M-4.15 .2 Q-.5 1.55 4.7 -.8',ink,1.04);
      line('M2 .26 L5.4 .68',ink,.57);
    }
    const top=-3.08-brow*2.4-(open-1)*2.9;
    line('M-3.6 '+(-hh-.7)+' Q.15 '+(-hh-2.35)+' 3.9 '+(-hh-1.25),'#ab6357',.43);
    shape('M-4.8 '+(-2.55-4.9*worry)+' Q2 '+(top-1.53)+' 5.55 '+top+' Q3 '+(top+.13)+' -3.75 '+(-1.92-4.5*worry)+'Z',tone(a.hair,-.41),tone(a.hair,-.48),.39);
    restore();
  }
  function face(d,pos,yaw,tilt=0,size=1,portrait=false) {
    const {a,shape,ellipse,line,grad,transform,restore,c,pose}=d;
    let dir=sin(yaw)<0?-1:1, f=Math.abs(sin(yaw)), z=cos(yaw);
    const profile=smooth((f-.7)/.3);
    const hair=a.hair, skin=a.skin, dark=tone(hair,-.36), glint=tone(hair,.24);
    const style=a.style,bob=style==='bob', tied=style==='tail'||style==='long',female=tied||bob;
    const e=emotion[pose.b.expr]||emotion.normal;
    transform(pos,tilt,dir*size,size);
    const fore=f*13.8;
    const hairBase=grad(-19,-19,10,17,glint,hair,dark);
    const chinX=f*10.4, jawX=17.25+f*.45;
    // Back hair, then the exposed face and one or both ears.
    if(bob){
      const lift=clamp(pose.b.flow,0,1),sway=-f*(4+lift*7)+1.2*sin(pose.t*tau-.6);
      const edge=31-5*lift;
      const back='M-21 -8 Q-25 15 '+(sway-23)+' '+(edge-2)+' Q'+(sway-14)+' '+(edge+3)+' '+(sway-8)+' '+edge+
        ' L'+(sway-11)+' '+(edge-4)+' Q'+sway+' '+(edge+2)+' '+(sway+9)+' '+edge+' L'+(sway+7)+' '+(edge-3)+
        ' Q'+(sway+17)+' '+(edge+2)+' '+(sway+22-8*f)+' '+(edge-2)+' Q20 5 20 -8 C19 -34 -14 -35 -21 -8Z';
      shape(back,grad(-20,0,18,0,tone(hair,-.21),glint,hair,tone(hair,-.46)),ink,1.19);
      for(let i=-2;i<=2;i++){
        const x=8*i;
        line('M'+x+' -5 Q'+(x-1)+' 14 '+(x+sway)+' '+(edge-1),i===-1?glint:dark,.72);
      }
    }
    shape('M-19 11 Q-27 -2 -19 -17 C-14 -30 8 -34 18 -19 Q25 -9 19 4 L17 15 14 11 12 20 7 16 1 20 -9 20 -11 15 -16 19Z',hairBase,ink,1.45);
    if(z>-.465){
      const chinY=female?23.75:24;
      const noseX=jawX+profile*3.15;
      const contour='M-16 -7 C-12 -26 8 -26 '+jawX+' -10 L'+jawX+' 1 L'+noseX+' '+(6+profile)+' L'+(jawX-.25)+' 8 L'+(jawX-1.3)+' 14 Q'+(jawX-1.9)+' 18 '+(chinX+2.9)+' '+(chinY-1.36)+' Q'+chinX+' '+(chinY+.32)+' '+(chinX-2.62)+' '+(chinY-1.11)+' L'+(-13.5+f*10.72)+' 14 Q-17 10 -16 -7Z';
      shape(contour,grad(-10,4,10,-4,tone(skin,-.12),skin,tone(skin,.15)),ink,1.08);
      c.save();c.clip(new Path2D(contour));
      shape('M-22 -22 H26 V-4 L12 -8 16 -1 Q12 -5 9 -3 L13 -8 6 -14 Q1 -10 -8 5 L-7 -4 -15 11 -11 17 9 28 H-19Z',tone(skin,-.2)+'ba',null);
      const farW=Math.max(.18,1-.88*profile-f*.2);
      const eyeY=.3;
      if(f<.915&&z>0)eye(d,fore+6.8*(1-f*.36),eyeY-.28,farW,2.15,1,f,e);
      if(z>-.344) {
        const turnAway=smooth((-z-.095)/.26);
        eye(d,fore-6.91*(1-.17*f)+turnAway*6.3,eyeY,(.99-.14*f)*(1-.72*turnAway),2.12,-1,f,e);
      }
      const nx=fore+2.7*f;
      shape('M'+nx+' 3.2 l1.23 3.8 -1.25 1.2 -1.46 -1.1Z','#9143377a',null);
      line('M'+(nx-.56)+' 6 l-.41 -1.4','#ffe6c7',.83);
      line('M'+(nx-.62)+' 7.2 l.7 .65','#823733',.59);
      const mx=fore+.8*f, my=13.13, open=e[2]*6, smile=e[3]*2.15;
      transform([mx,my],0,1-f*.22,1);
      const mouth='M-3.64 '+(-smile)+' Q-.15 '+(-1.7*e[2]-.39)+' 3.58 '+(-smile*.8)+' Q.5 '+(open*1.67)+' -2.15 '+(open*.59)+'Z';
      if(open>.66) {
        shape(mouth,'#6f2a30','#592028',.71);
        if(open>1.36){
          c.save();c.clip(new Path2D(mouth));
          shape('M-5 -4 H5 L4 .45 Q0 1.36 -5 .52Z','#fff6e5',null);
          ellipse(-.15,open*.76,2.1,open*.29,'#d86a67');
          c.restore();
        }
      } else line('M-3.42 '+(-smile)+' Q-.5 .02 3.4 '+(-smile),'#692c2a',.9);
      line('M-.92 '+(open+.99)+' L.79 '+(open+1.11),'#fff0cf',.64);
      restore();
      if(style==='beard'){
        shape('M-18 1 Q-9 12 -6 13 Q3 19 '+(chinX+3)+' 16 L19 6 16 22 8 27 -7 26 -16 21Z',dark,null);
        line('M-9 16 l8 6 M-4 18 l6 4',glint,.61);
      }
      c.restore();
      const ex=-17+10*f;
      ellipse(ex,4,3.26,5.18,skin,ink,.79,-.27);
      line('M'+(ex+1)+' 4.8 q-1.8 -6 -3 -2.6 l2.4 4','#8b433a',.78);
      if(a.id==='gina')ellipse(ex,8.7,1.05,2.03,a.gold,ink,.5);
    }
    // Hair mass rotates around the skull. The face disappears at the far silhouette.
    const part=2+f*10;
    if(z<-.188) {
      const rim=(1-smooth((-z-.188)/.30))*13.45;
      shape('M-19 -11 Q-12 -31 8 -26 Q21 -23 '+(21-rim)+' 2 L'+(17-rim)+' 13 Q'+(6-rim*.44)+' 22 -8 18 Q-23 14 -19 -11Z',hairBase,ink,1);
      for(let j=-2;j<=2;j++){
        const X=5.58*j-6*f-rim*.14;
        line('M'+(X*.62)+' -23 Q'+X+' -12 '+(X*.49-f*8)+' -9 Q'+X+' 3 '+(X*.85)+' 15',glint,.62);
      }
      if(tied)ellipse(-13*f,-12,6.2,5.6,hairBase,ink,1);
      if(tied)line('M'+(-13*f-4)+' -9 q4 2 8 -1',a.gold,1.14);
    } else {
      const fringe='M-19 4 Q-26 -10 -16 -20 Q-7 -30 5 -26 C17 -27 21 -17 22 -7 L26 -5 Q22 -3 17 -7 L20 3 Q15 0 '+part+' -13 Q'+(part-8)+' -9 '+(part-11)+' -3 L'+(part-9)+' -9 Q'+(-13+f*8)+' 1 '+(-14+f*7)+' 8 L'+(-14+f*4)+' -2 Q-17 -1 -19 4Z';
      shape(fringe,hairBase,ink,1);
      shape('M'+part+' -14 C'+(part-7)+' -21 -8 -11 '+(-13+f*7)+' 2 Q'+(-15+f*5)+' 7 '+(-9+f*7)+' 15 Q'+(-16+f*7)+' 12 '+(-17+f*7)+' 3 C-18 -9 -8 -21 '+part+' -14Z',hairBase,ink,.86);
      if(female||style==='fringe') {
        shape('M'+part+' -14 C'+(part+5)+' -17 20 -4 16 11 Q23 2 20 -9 Q19 -17 '+part+' -14Z',hairBase,ink,.77);
      }
      const start=part-1;
      line('M'+start+' -14 Q-4 -24 -15 -6 M'+(part-.7)+' -17 Q2 -24 -12 -14',glint,.69);
      line('M'+(part+.3)+' -14 Q'+(part+2)+' -23 -5 -24 M-17 -15 Q-20 -8 -16 -5',dark,.84);
      shape('M-16 -14 Q-9 -22 2 -21 L-4 -19 -2 -19 Q-10 -18 -14 -12 L-14 -15Z',tone(hair,.38)+'cf',null);
      shape('M4 -24 Q12 -23 16 -17 L10 -20 10 -18Z',glint,null);
      if(style==='short'||style==='beard') {
        shape('M-20 -3 L-23 -11 -18 -9 -20 -20 -14 -18 -8 -28 -4 -25 3 -31 6 -26 16 -27 14 -22 23 -20 18 -17 22 -11 Q9 -19 1 -14 L5 -18 Q0 -16 -7 -8 L-5 -14 -14 -9 L-14 -14Z',hairBase,ink,.97);
        line('M-13 -15 l7 -5 -1 3 8 -6 -1 4 11 -4',glint,1.27);
      } else {
        shape('M'+part+' -14 Q'+(part-8)+' -16 '+(part-10)+' 1 L'+(part-8)+' -4 Q'+(part-1)+' -11 '+part+' -14Z',hairBase,ink,.6);
        line('M'+(part-1)+' -14 Q'+(part-6)+' -12 '+(part-7)+' -7',glint,.78);
      }
      line('M-18 -18 Q-11 -27 3 -26',tone(hair,.47),.74);
      if(bob){
        const x=-12+f*9,tip=x-1-6*f*pose.b.flow;
        shape('M'+part+' -19 Q-19 -18 '+(x-4)+' 1 Q'+(x-6)+' 17 '+tip+' 25 Q'+(x-3)+' 11 '+x+' 3 Q'+(x-1)+' -5 '+part+' -19Z',hairBase,ink,.73);
        line('M'+(part-3)+' -18 Q'+(x-6)+' -14 '+(x-2)+' 7',glint,.89);
      }
    }
    if(a.uniform&&z>-.25)root.ValdiaAttire?.headpiece(d);
    restore();
  }
  root.ValdiaFace={face,tail,emotion};
})(globalThis);
