/* 弓兵と軍師の軽装。体幹・上腕・前腕・左右の裾を別々に追従させる。 */
(function(root){
  'use strict';
  const {tone,ink,angle,span}=root.ValdiaDraw;
  const {D,pi,sin,cos,between,mix}=root.ValdiaRig.math;
  const {clamp}=root.ValdiaModel;
  function textile(d,color,w){
    return d.grad(-w,0,w,0,tone(color,-.51),tone(color,.14),color,tone(color,-.18),tone(color,-.52));
  }
  function leather(d,w,far=false){
    const b=d.light==='archer'?'#79452e':'#50373b';
    return textile(d,far?tone(b,-.23):b,w);
  }
  function leg(d,id,far){
    const {P,pose,a,c,shape,ellipse,transform,restore,bone,line,yaw}=d;
    const v=pose.legs[id],hip=P(v.hip),knee=P(v.knee),ankle=P(v.ankle),s=v.s;
    const base=d.light==='archer'?'#43333a':'#343240',pants=tone(base,far?-.25:0);
    const width=a.width;
    let l=bone(hip,knee);
    c.scale(width,1);
    const cloth=textile(d,pants,17);
    shape('M-18 -4 Q-21 9 -16 '+(.61*l)+' L-12 '+l+' H12 Q20 '+(.3*l)+' 18 -4Z',cloth,ink,1.48);
    line('M-13 4 Q-14 '+l*.42+' -9 '+l*.86,tone(pants,.2),1);
    shape('M-15 '+l*.64+' L9 '+l*.71+' -6 '+l*.71+' -11 '+l*.87+'Z',tone(pants,-.38),null);
    restore();
    l=bone(knee,ankle);c.scale(width,1);
    ellipse(0,0,12.6,12,textile(d,pants,12),ink,1.03);
    shape('M-13 -4 Q-11 -9 11 -7 L12 '+l*.45+' H-12Z',textile(d,pants,13),ink,1.15);
    line('M-12 3 Q-4 9 9 7 M-6 2 L8 5',tone(pants,.19),1.1);
    restore();
    if(!d.kit?.limb(d,5,knee,ankle,far))bootShaft(d,knee,ankle,width,far);
    foot(d,ankle,v,s,yaw,far);
  }
  function bootShaft(d,knee,ankle,width,far){
    const {bone,c,shape,line,transform,restore}=d;
    const l=bone(knee,ankle);c.scale(width,1);
    const bootStart=Math.max(1,l*(d.light==='archer'?.17:.21));
    const boot=leather(d,14,far);
    shape('M-14 '+bootStart+' H14 Q14 '+(.42*l)+' 10 '+(.67*l)+' L9 '+l+' H-10 Q-9 '+(.74*l)+' -14 '+bootStart+'Z',boot,ink,1.38);
    line('M-7 '+bootStart+' L-5 '+l*.86+' M-3 '+l*.93+' L7 '+l*.88,'#e6b98b77',.99);
    for(const y of [bootStart,l*.81]){
      const w=y===bootStart?14.8:11.3;
      transform([0,y]);
      shape('M-'+w+' -2 H'+w+' L'+w+' 5 Q0 9 -'+w+' 5Z',leather(d,w,far),ink,.97);
      line('M-'+(w-1)+' 0 H'+(w-1),'#e6bb827c',1.1);
      if(!far)d.button(6,2,1.31);restore();
    }
    restore();
  }
  function foot(d,ankle,v,s,yaw,far){
    const {pose,transform,restore,shape,line}=d;
    const view=sin(yaw)+s*.25*cos(yaw),face=view>=0?1:-1;
    const length=12+16*Math.abs(view);
    transform(ankle,face*clamp(v.roll,0,pose.b.fall==null?68:100)*D,face,1);
    shape('M-10 -5 L8 -6 Q10 2 '+(length-4)+' 5 Q'+(length+2)+' 6 '+length+' 13 H-11Z',leather(d,17,far),ink,1.35);
    shape('M-11 10 Q2 13 '+length+' 10 V15 H-11Z','#241b29',ink,1.24);
    line('M-6 -2 Q0 1 10 -1 M10 4 Q16 5 '+(length-3)+' 8','#dc9d6c8e',.88);
    restore();
  }
  function torso(d){
    const {P,a,pose,shape,line,transform,restore,sprite,grad,button}=d;
    const A=P(pose.body),B=P(pose.shoulders),h=span(A,B);
    const theta=angle(A,B)+pi/2;
    if(sprite('chest',between(B,A,.36),theta,97)||d.kit?.torso(d,B,h,theta))return;
    const dir=pose.yaw+pose.b.twist*D,z=cos(dir),x=sin(dir),wide=a.width*(.74+.26*Math.abs(z));
    const base=a.cloth,fastener=x*27;
    transform(B,theta,wide,1);
    const path='M-35 -3 Q-46 14 -36 '+h*.48+' L-30 '+(h-14)+' L-33 '+(h+6)+' H33 L30 '+(h-14)+
      ' Q39 '+(.54*h)+' 40 31 Q44 12 34 -4 Q0 -15 -35 -3Z';
    shape(path,textile(d,base,43),ink,1.64);
    d.c.save();d.c.clip(new Path2D(path));
    shape('M-50 -4 Q-12 33 47 18 V-10 H-50Z',tone(base,-.39),null);
    shape('M-41 28 Q-16 43 31 29 Q-3 55 -41 36Z',tone(base,-.27),null);
    for(const sign of [-1,1]){
      transform([0,0],0,sign,1);
      line('M33 14 Q15 45 29 '+(h-8),tone(base,-.47),1.34);
      line('M31 21 Q15 45 26 '+(h-13),tone(base,.22),.87);
      shape('M34 '+(h-39)+' L5 '+(h-21)+' L31 '+(h-29)+'Z',tone(base,-.35),null);
      line('M11 '+(h-22)+' L26 '+(h-25),tone(base,.24),.79);
      restore();
    }
    if(z>-.25){
      transform([fastener,0],0,Math.max(.38,Math.abs(z)),1);
      line('M0 13 V'+h,tone(a.gold,-.18),1.85);
      if(d.light==='advisor'){
        for(let j=0;j<4;j++){
          const y=22+j*(h-44)/4;
          line('M-18 '+y+' Q0 '+(y+4)+' 18 '+y,ink,3.06);
          line('M-18 '+y+' Q0 '+(y+4)+' 18 '+y,a.gold,1.54);
          button(-17,y,2);button(17,y,2);
        }
      }else for(let y=24;y<h-14;y+=14)button(3,y,1.16);
      restore();
    }
    if(d.light==='archer'){
      const strap='M'+(-33+6*x)+' -3 Q-4 35 35 '+(h-9);
      line(strap,ink,10);line(strap,grad(-33,0,35,75,'#45252b','#9a5e36','#40282d'),7.86);
      line('M'+(-33+6*x)+' -2 Q-1 35 36 '+(h-11),'#d49968',.7);
      transform([1+3*x,h*.49],-.66);
      shape('M-6 -5 H6 V6 H-6Z',d.gold(6),ink,.88);shape('M-4 -3 H4 V4 H-4Z','#643e33',ink,.6);
      restore();
    }
    d.c.restore();restore();
  }
  function hips(d){
    const {P,a,pose,shape,line,transform,restore,button,ellipse}=d;
    const u=pose.yaw+pose.b.pelvicYaw*D,x=sin(u),z=cos(u),w=a.width*(.8+.2*Math.abs(z));
    const hip=P(pose.body),base=a.cloth,advisor=d.light==='advisor';
    const panels=Object.values(pose.legs).sort((l,r)=>P(l.hip)[2]-P(r.hip)[2]);
    for(const leg of panels){
      const top=between(hip,P(leg.hip),.8),knee=P(leg.knee);
      const t=clamp(angle(top,knee)-pi/2,-1.52,1.52);
      const reach=Math.min((advisor?85:55)*(pose.horse?.6:1),span(top,knee)*(advisor?1.07:.81)+4);
      const rotation=t*.87-.08*x*pose.b.flow;
      const spread=Math.abs(sin(rotation));
      const r=Math.max(5,Math.min(reach,(-top[1]-spread*24*w-2)/Math.max(.06,cos(rotation))));
      transform(top,rotation,w,1);
      const fabric=textile(d,base,23);
      shape('M-20 -13 H21 L23 '+(r-4)+' Q0 '+(r+2)+' -24 '+(r-2)+'Z',fabric,ink,1.27);
      line('M-23 '+(r-5)+' Q0 '+(r-2)+' 22 '+(r-7),tone(a.gold,-.19),advisor?1.82:1.12);
      line('M-14 3 L-18 '+(r-7)+' M12 5 L16 '+(r-8),tone(base,.17),1.26);
      line('M-8 2 Q-9 '+r*.4+' -15 '+(r-5),tone(base,-.35),1);
      if(advisor)line('M'+(-21*leg.s)+' 1 L'+(-22*leg.s)+' '+(r-6),a.gold,1.23);
      restore();
    }
    transform(hip,pose.b.lean*D*x*.42,w,1);
    shape('M-34 -16 Q0 -12 34 -16 V-5 Q0 1 -34 -4Z',leather(d,38),ink,1.38);
    line('M-33 -14 Q0 -10 33 -14','#c5936b',.88);
    if(z>-.14){
      transform([x*28,-9]);
      shape('M-9 -7 H9 V6 H-9Z',d.gold(9),ink,1.19);
      shape('M-6 -5 H6 V4 H-6Z','#59392d',ink,.74);
      line('M-7 0 H2',a.gold,1.4);restore();
    }
    if(advisor){
      transform([-25*z+7*x,-6],-.13);
      shape('M-13 1 Q-13 -4 12 -2 L15 23 H-13Z',leather(d,14),ink,1.19);
      shape('M-14 1 Q1 -4 13 -1 L14 8 Q2 14 -14 9Z',leather(d,13),ink,1.06);
      button(1,8,1.86);
      shape('M-12 1 L-14 -14 L-7 -15 L-4 0Z','#cebb94',ink,.81);
      ellipse(-10.5,-14.4,3.63,1.35,'#faedcd',ink,.67);
      restore();
    }
    restore();
  }
  function arm(d,id,far){
    const {P,pose,a,shape,ellipse,bone,transform,restore,line,button,sprite}=d;
    const arm=pose.arms[id],A=P(arm.shoulder),B=P(arm.elbow),C=P(arm.wrist);
    const base=tone(a.cloth,far?-.25:0),archer=d.light==='archer';
    const width=a.width,theta=angle(A,B)-pi/2;
    let len=bone(A,B);d.c.scale(width,1);
    const sleeve=textile(d,base,14);
    shape('M-14 1 Q-13 -12 -1 -11 Q13 -12 14 -1 Q15 13 11 '+len+' H-11Z',sleeve,ink,1.27);
    line('M-9 8 L-6 '+len*.72,tone(base,.26),1.02);
    line('M-9 '+len*.78+' Q-3 '+len*.89+' 8 '+len*.81,tone(base,-.46),1.38);
    restore();
    if(!sprite('shoulder'+id,A,theta*.52,42)&&!d.kit?.shoulder(d,A,B,far)&&archer){
      transform(A,theta*.52,width,1);
      const steel=tone(a.metal,far?-.2:0);
      shape('M-19 13 Q-22 -13 -4 -15 Q18 -18 20 11 Q2 6 -19 13Z',d.metal(steel,20),ink,1.55);
      line('M-18 11 Q0 5 19 9',d.gold(20),2.36);
      line('M-16 4 Q-11 -15 4 -13',tone(steel,.65),1.24);
      button(-12,6,1.48);button(13,5,1.45);restore();
    }
    if(d.kit?.limb(d,4,B,C,far))return;
    len=bone(B,C);d.c.scale(width,1);
    ellipse(0,0,11.38,10.4,textile(d,base,11),ink,1.2);
    shape('M-11 0 H11 L8 '+len+' H-9Z',archer?leather(d,11,far):textile(d,base,12),ink,1.26);
    line('M-7 7 L-4 '+(len-3),archer?'#ffa87877':tone(base,.23),1);
    for(const f of archer?[.16,.73]:[.77,.9]){
      const w=11.7-f*2.22;
      transform([0,len*f]);
      shape('M-'+w+' -2 H'+w+' V3 H-'+w+'Z',archer?leather(d,12,far):d.gold(12),ink,.82);
      if(archer)button(4,0,1.47);
      restore();
    }
    restore();
  }
  function quiver(d){
    const {pose,P,dir,shape,line,grad,transform,restore}=d;
    const anchor=P(pose.shoulders),shift=sin(pose.yaw)*-32-22*cos(pose.yaw);
    const k=pose.b.fall==null?0:clamp((pose.b.fall-7)/4);
    const tilt=dir*mix(-.32+.09*pose.b.flow,1.49,k);
    const floor=-87*cos(tilt)-14*Math.abs(sin(tilt))-1;
    transform([anchor[0]+mix(shift,dir*6,k),Math.min(anchor[1]-9-12*k,floor)],tilt,dir,1);
    for(let i=-2;i<=2;i++){
      const x=4.5*i;
      transform([x,0],i*.054);
      const y=-32+(i%2)*3;
      line('M0 9 V'+y,ink,2.6);line('M0 9 V'+y,'#ccac7e',1.28);
      shape('M0 '+y+' l-2.28 3.5 V'+(y+14)+' L0 '+(y+11)+' 2.28 '+(y+14)+' V'+(y+2)+'Z',i===0?'#c96851':'#f6eade',ink,.58);
      restore();
    }
    shape('M-14 0 H14 L11 82 Q0 90 -10 82Z',grad(-14,0,14,0,'#38202a','#a26d47','#57362b','#362331'),ink,1.53);
    line('M-14 2 H14 M-12 11 H12 M-10 78 H10','#be9565',2.35);
    line('M-8 14 L-6 74','#ba875b',.92);
    restore();
  }
  root.ValdiaLight={leg,hips,arm,torso,quiver};
})(globalThis);
