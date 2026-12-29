/* Serena. Four independent hoof tracks, pasterns, forward carpi and rear hocks. */
(function(root){
  'use strict';
  const {tone,angle,span,ink,xy}=root.ValdiaDraw;
  const {D,pi,tau,sin,cos,between,mix,add,sub,mul}=root.ValdiaRig.math;
  const coats={
    grey:['#d5dce5','#f7f3e9','#7d8599','#474964'],
    black:['#4c4958','#302837','#252332','#191728'],
    bay:['#995139','#382533','#422438','#281a2d'],
    chestnut:['#b86340','#e69c60','#793c2c','#392531']
  };
  function tuft(d,track,mane,width,swing){
    const {pose,shape,grad,line}=d;
    const n=track.length-1;
    for(let j=-1;j<=2;j++){
      const left=[],right=[],shine=[];
      for(let i=0;i<=n;i++){
        const u=i/n,v=track[i],t=angle(track[Math.max(i-1,0)],track[Math.min(i+1,n)]);
        const norm=[-sin(t),cos(t)];
        const off=swing*4*sin(pose.t*tau*2-4*u+j)*u+(j-.58)*width*u*.81+u*10*sin(u*5+j*.5);
        const half=i===n?.04:width*(.34+.69*sin(u*pi))*(1-Math.pow(u,4));
        for(const [r,target] of [[1,right],[-1,left],[.41,shine]])
          target.push(add(add(v,mul(norm,off+r*half)),mul([cos(t),sin(t)],(j%2)*u*13)));
      }
      const trace=(pts,path,start)=>{
        if(start)path.moveTo(...pts[0]);else path.lineTo(...pts[0]);
        for(let i=1;i<pts.length-1;i++)path.quadraticCurveTo(...pts[i],...between(pts[i],pts[i+1],.5));
        path.lineTo(...pts.at(-1));
      };
      const p=new Path2D();trace(left,p,true);trace(right.reverse(),p,false);p.closePath();
      shape(p,grad(...track[0],...track.at(-1),tone(mane,-.37),tone(mane,-.09+j*.03),tone(mane,-.19)),tone(mane,-.59),.9);
      const edge=new Path2D();trace(shine,edge,true);line(edge,tone(mane,.23),1.45);
    }
  }
  function leg(d,L,far,coat) {
    const {c,P,transform,restore,shape,line,ellipse,grad,bone,dir,button,metal}=d;
    const [base,,shadow,hoof]=coat;
    const m=far?-.26:0, hair=tone(base,m);
    const A=P(L.upper),B=P(L.elbow),C=P(L.knee),F=P(L.fetlock),H=P(L.toe);
    const front=L.front;
    // Proximal mass narrows into the radius/tibia. Stifle and hock bend oppositely.
    let l=bone(A,B);
    c.scale(dir*(front?1:-1),1);
    const wide=front?29:39;
    const high=grad(-wide,0,wide*.82,12,tone(shadow,m),hair,tone(hair,.21),tone(shadow,-.09+m));
    shape('M-'+wide+' -2 C-'+(wide+2)+' 24 -16 '+l+' -12 '+(l+9)+' Q6 '+(l+21)+' 17 '+l+' Q'+(wide+1)+' 24 '+wide+' -4 Q4 -38 -'+wide+' -2Z',high,null);
    shape('M-'+(wide-5)+' -7 Q-'+(wide-2)+' 19 -8 '+l+' L-17 '+(l*.37)+'Z',tone(shadow,m)+'ad',null);
    line('M18 -12 Q29 9 10 '+(l*.65),tone(hair,.23),2);
    line('M-'+wide+' 2 Q-'+(wide-1)+' 30 -14 '+(l+5),tone(shadow,-.54),1.43);
    line('M'+(wide-.5)+' 0 Q'+(wide-.7)+' 36 16 '+(l-2),tone(shadow,-.42),1.16);
    restore();
    l=bone(B,C);
    c.scale(dir*(front?1:-1),1);
    shape('M-15 -7 Q-22 5 -12 '+l*.43+' L-8 '+l+' L9 '+l+' Q10 '+l*.52+' 18 18 L19 -4 Q2 -21 -15 -7Z',grad(-16,0,12,-3,tone(shadow,m),hair,tone(shadow,m)),tone(shadow,-.58),1.52);
    shape('M-12 2 Q-16 10 -4 '+l*.9+' L-4 26 1 9Z',tone(shadow,m)+'88',null);
    line('M9 15 Q11 28 4 '+(l*.65),tone(hair,.19),1.53);
    restore();
    l=bone(C,F);
    c.scale(dir*(front?1:-1),1);
    shape('M-10 -1 Q-5 '+(.49*l)+' -8 '+l+' H6 Q5 '+(.5*l)+' 10 2Z',grad(-9,0,8,0,tone(shadow,-.22+m),hair,tone(shadow,m)),tone(shadow,-.64),1.4);
    shape('M-7 '+(.56*l)+' Q1 '+(.64*l)+' 7 '+(.53*l)+' L7 '+l+' L-7 '+l+'Z',grad(-6,0,8,0,tone(shadow,-.4+m),tone(shadow,.14+m),tone(shadow,-.24+m)),tone(shadow,-.4+m),.65);
    ellipse(0,0,10.2,12.2,grad(-9,0,11,0,tone(shadow,m),hair,tone(shadow,-.07+m)),null);
    line('M-7 -5 Q-10 -2 -7 6',tone(shadow,-.31),1.04);restore();
    l=bone(F,H);
    shape('M-9 -4 Q-1 -10 7 -4 L7 '+(l-3)+' H-10Z',grad(-8,0,6,0,tone(shadow,-.29+m),tone(base,m),tone(shadow,m)),tone(shadow,-.62),1.29);
    ellipse(0,0,8.2,9.3,tone(shadow,m),null);
    line('M-5 4 L-6 13 M1 7 L0 15',hair,1.2);restore();
    transform(H,dir*L.step.roll*D*.68,dir,1);
    shape('M-11 -12 Q-4 -16 7 -12 L14 -2 12 .5 -11 .5Z',metal(tone(hoof,m),13),ink,1.4);
    line('M-10 -2.3 L12 -2.3',tone(hoof,.33),1.1);
    line('M-10 -12 Q-1 -9 7 -12',tone(hair,-.11),1.42);restore();
  }
  function trunk(d,coat) {
    const {pose,P,dir,yaw,transform,restore,shape,grad,line,ellipse}=d;
    const h=pose.horse,[body,mane,shadow,dark]=coat;
    const view=Math.abs(sin(yaw)),side=.367+.633*view;
    transform(P(h.center),dir*h.pitch*view,dir*side,1);
    const c='M-153 -16 C-142 -71 -98 -78 -60 -65 Q-26 -56 19 -61 Q56 -72 84 -61 C129 -57 155 -24 145 15 Q139 43 107 55 C69 67 56 76 9 74 Q-44 72 -80 52 Q-104 45 -125 50 C-148 54 -163 8 -153 -16Z';
    shape(c,grad(-42,-62,1,75,tone(body,.37),body,tone(body,-.09),shadow),tone(dark,-.44),1.9);
    shape('M-137 0 Q-125 -48 -83 -37 Q-69 -35 -63 -15 C-81 -24 -112 -22 -137 0Z',tone(body,.26),null);
    shape('M-86 -10 Q-92 21 -108 24 Q-80 19 -67 -34Z',tone(shadow,.1)+'82',null);
    shape('M-88 28 C-35 54 2 63 73 36 C98 27 98 43 137 24 Q68 74 14 72 C-31 71 -63 48 -88 28Z',shadow+'9f',null);
    line('M-147 -32 Q-116 -72 -62 -58',tone(body,.61),2.15);
    for(let i=0;i<23;i++){
      const x=-95+sin(i*7.15)*31,y=-9+cos(i*2.53)*23;
      ellipse(x,y,1.8+i%3,1+i%4,tone(body,i%3?-.12:.26)+'5e');
    }
    line('M37 49 Q84 41 90 -13',tone(shadow,-.16),1.39);
    line('M72 -17 Q86 0 82 20',tone(body,.21),2.27);restore();
  }
  function neck(d,coat) {
    const {pose,P,dir,yaw,transform,restore,shape,grad,line,ellipse,chain,metal,gold,button,sprite,a}=d;
    const [base,mane,shadow,dark]=coat,h=pose.horse;
    const A=P(h.neck),B=P(h.poll),C=P(h.jaw);
    const rot=angle(A,B)+pi/2, len=span(A,B);
    transform(A,rot,dir,len/125);
    for(let i=0;i<10;i++){
      const u=i/9, ripple=sin(pose.t*tau*(h.fast?2:1)-u*5);
      transform([-13-18*u,-123+u*100],-rot*dir+(-.53+.66*h.speed)+.15*ripple,Math.max(.46,Math.abs(sin(yaw))),1);
      const tip=-36-21*(1-u)+(8-35*h.speed)+ripple*11;
      shape('M12 -8 C-24 -12 -32 31 '+tip+' 23 Q-47 35 -28 25 L-32 32 Q-15 31 6 19Z',grad(1,-6,-55,23,tone(mane,-.26),mane,tone(mane,-.11)),tone(dark,-.05),1);
      line('M-8 1 Q-38 28 '+(tip+10)+' 25',tone(mane,.3),1.4);
      restore();
    }
    shape('M-50 8 C-47 -34 -59 -83 -23 -126 Q7 -141 24 -117 C12 -77 36 -49 51 2 Q64 40 22 69 Q47 29 13 18 Q-7 1 -50 8Z',grad(-42,-20,42,-55,shadow,base,tone(base,.32),tone(shadow,.2)),tone(dark,-.35),1.91);
    shape('M-22 -110 C-32 -61 -7 -6 31 13 Q29 31 25 43 Q-2 -5 -44 -7 Q-48 -57 -22 -110Z',shadow+'7f',null);
    line('M-5 -91 Q7 -51 28 -29',tone(base,.38),3.1);
    line('M17 -101 Q16 -75 29 -52',tone(base,.5),1.24);
    // A crinet follows the neck; the chanfron below rotates with the head.
    const steel=metal(a.metal,37),edge=gold(31);
    for(let j=0;j<5;j++){
      const w=22+j*4;
      transform([0,-113+j*20],-.12);
      shape('M-'+w+' -6 Q0 -13 '+(w-3)+' -3 L'+w+' 17 Q0 8 -'+(w+5)+' 19Z',steel);
      line('M-'+(w+3)+' 16 Q0 5 '+w+' 14',edge,2.4);
      button(12,-1,1.9);restore();
    }
    shape('M-35 -11 Q6 0 40 -17 L59 44 25 93 -12 67Z',steel);
    line('M-31 -9 L-9 64 25 88 55 42 38 -12',edge,3.4);
    shape('M-6 16 Q17 22 43 12 L47 42 24 74 3 54Z',grad(0,21,32,68,tone(a.cloth,.04),tone(a.cloth,-.68)),ink,1.4);
    shape('M22 24 L26 36 38 40 26 44 22 59 18 44 7 40 18 36Z',edge,ink,1);
    line('M-39 -44 Q-33 -14 20 2 Q36 7 53 -4','#362238',12);
    line('M-39 -44 Q-33 -14 20 2 Q36 7 53 -4','#7d5040',7);
    line('M-39 -44 Q-33 -14 20 2 Q36 7 53 -4','#e3ac62',1.38);
    ellipse(29,2,11,11,gold(10),ink,1.6);
    ellipse(29,2,6,6,dark,ink,1);button(29,2,3);
    restore();
    if(sprite('horseHead',between(B,C,.41),angle(B,C)-pi/2,126))return;
    const profile=Math.abs(sin(yaw)), z=cos(yaw);
    transform(B,angle(B,C)-pi/2,dir,span(B,C)/95);
    for(const s of [-1,1]){
      transform([s*14,-8],s*.26-.12+h.grief*.89);
      shape('M-6 3 Q-11 -14 0 -33 Q11 -23 6 3Z',grad(-8,0,7,0,tone(shadow,-.14),base,shadow),ink,1.51);
      shape('M-3 -4 L0 -24 Q5 -17 3 -3Z',tone(dark,.13),null);
      restore();
    }
    shape('M-21 -6 C-34 12 -41 32 -28 47 L-17 62 Q-13 81 -18 88 L-15 99 Q0 110 17 98 L21 86 Q12 64 22 31 Q26 -12 8 -13 Q-9 -21 -21 -6Z',grad(-29,4,23,1,shadow,base,tone(base,.22),tone(shadow,.26)),tone(dark,-.39),2.1);
    shape('M-18 52 Q-32 36 -20 21 Q-11 10 3 24 Q-14 24 -18 52Z',shadow+'b6',null);
    shape('M-14 69 Q-7 78 17 71 L21 86 15 98 Q-2 108 -16 96Z',grad(-15,84,15,85,shadow,tone(shadow,.27),tone(shadow,-.14)),null);
    if(z>-.55){
      shape('M1 0 Q17 35 4 55 L11 78 6 80 -2 47Z',tone(mane,.43)+'cf',null);
      for(const s of [-1,1]){
        if(s>0&&profile>.65)continue;
        transform([profile*11+s*16,24],0,s,1);
        shape('M-6 2 Q1 -6 8 -4 Q8 1 2 4 Q-3 4 -6 2Z','#211523',ink,1);
        ellipse(1,1,4,2.74,'#683f32');ellipse(1,.28,3.27,1.96,ink);ellipse(-.26,-.32,1.44,.95,'white');
        line('M-6 -1 Q0 -7 7 -7',tone(shadow,-.4),1.73);
        restore();
      }
      ellipse(-6+profile*11,87,5.2,3.2,tone(dark,-.41),null,0,-.44);
      if(profile<.66)ellipse(9,87,4,3.27,dark);
      if(h.joy>.24)shape('M-14 91 Q3 87 18 94 Q1 '+(95+h.joy*14)+' -14 94Z','#662b34',ink,1.3);
      else line('M-15 94 Q-4 98 16 93',ink,1.8);
    }
    if(z>-.55){
      shape('M-25 10 Q-20 -8 -5 -9 L19 -4 23 8 Q9 18 11 32 L16 68 4 75 -7 71 -14 43 C-21 33 -10 9 -25 10Z',metal(a.metal,24));
      line('M-18 10 Q9 9 10 31 L14 67 4 72 M-11 43 L-6 68',edge,2.05);
      line('M18 6 L4 32 5 62',tone(a.metal,.6),2.2);
    }
    line('M-27 11 Q-2 4 23 7 M-20 74 Q3 78 19 71 M-21 8 L-21 40 -13 74',ink,8);
    line('M-27 11 Q-2 4 23 7 M-20 74 Q3 78 19 71 M-21 8 L-21 40 -13 74','#89543e',5.1);
    line('M-27 10 Q-2 3 23 6 M-20 73 Q3 77 19 70',gold(25),1.52);
    ellipse(-20,37,6.5,6,gold(9),ink,1);ellipse(-20,37,3.5,3.5,dark);
    button(-13,74,4.42);
    shape('M-19 -7 Q-9 -24 13 -10 Q21 -6 10 20 L9 12 Q6 18 2 21 Q6 11 -6 2 L-10 8Z',grad(-18,0,13,10,tone(mane,-.19),mane,tone(mane,-.22)),tone(dark,-.06),1.01);
    line('M-9 -9 Q8 -11 8 11',tone(mane,.59),1.37);restore();
  }
  function tack(d,coat) {
    const {pose,P,a,dir,yaw,shape,line,grad,transform,restore,gold,button,ellipse}=d;
    const h=pose.horse,cloth=a.cloth,side=.46+.54*Math.abs(sin(yaw));
    transform(P(h.saddle),dir*h.pitch,dir*side,1);
    shape('M-62 -4 C-69 26 -72 52 -84 74 L-31 118 42 89 Q36 42 56 -6Z',grad(-58,15,39,79,tone(cloth,-.51),cloth,tone(cloth,-.37)),ink,1.96);
    line('M-60 12 L-77 73 -30 111 36 86 44 14',gold(75),3.57);
    line('M-60 24 L-72 70 -29 103 28 81',tone(cloth,.45),1.2);
    shape('M-58 34 L-48 48 -36 44 -47 59 -47 77 -56 62 -66 57 -60 51Z',gold(70),ink,.8);
    shape('M-7 4 L9 5 L18 138 5 137Z','#654034',ink,1.41);
    line('M-2 5 L10 133','#c2955d',1.77);
    shape('M-67 -17 Q-17 4 40 -14 L56 -19 64 6 Q8 28 -58 7Z',grad(0,-18,0,20,'#9b6946','#482c31','#75432c'),ink,2);
    line('M-56 3 Q0 16 53 3',gold(63),2.5);
    button(-43,2,4);button(38,2,4);restore();
  }
  function render(d) {
    const {pose,P,yaw}=d,h=pose.horse;
    if(!h)return;
    const coat=coats[pose.a.horse];
    const legs=h.legs.slice().sort((a,b)=>P(a.upper)[2]-P(b.upper)[2]);
    const rear=cos(yaw)<-.36;
    if(!rear)tuft(d,h.tail.map(p=>P(p).slice(0,2)),coat[1],16,.6+1.7*h.speed);
    for(const l of legs.slice(0,2))leg(d,l,true,coat);
    if(rear)neck(d,coat);
    trunk(d,coat);
    for(const l of legs.slice(2))leg(d,l,false,coat);
    if(rear||Math.abs(sin(yaw))>.44)tack(d,coat);
    if(!rear)neck(d,coat);
    if(rear)tuft(d,h.tail.map(p=>P(p).slice(0,2)),coat[1],16,.6+1.7*h.speed);
  }
  root.ValdiaHorse={render,coats,front:d=>neck(d,coats[d.a.horse])};
})(globalThis);
