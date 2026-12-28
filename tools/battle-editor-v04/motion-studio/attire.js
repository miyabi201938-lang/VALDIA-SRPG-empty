/* 兵科別の装具。首・肩・腰の投影点を使い、同じ造形を工房と戦闘画面で共有する。 */
(function(root){
  'use strict';
  const {tone,ink}=root.ValdiaDraw;
  const {sin,cos,pi,between,D}=root.ValdiaRig.math;
  // An anonymous helmet, anchored to the same head joint as the portrait.
  // Keep the eye band opaque, even for the expression preview in the studio.
  function soldier(d,pos,t,portrait=false){
    const {a,pose,transform,restore,dir,shape,line,grad,metal,button,gold,ellipse}=d;
    const m=a.metal,f=a.cloth,g=a.gold,c=a.nation;
    const archer=a.group==='archer',rider=a.group==='rider',staff=a.group==='staff',heavy=a.group==='heavy';
    const north=c==='nordland',east=c==='eastern_coalition',south=c==='southern_lords',west=c==='almeria';
    const rim=metal(tone(m,.1),26),steel=metal(m,29),shadow=tone(m,-.54);
    const cloth=grad(-19,13,15,31,tone(f,-.6),tone(f,.3),f,tone(f,-.57));
    const brass=gold(26),nose=portrait?8:19;
    const expr=pose.b.expr,shout=['attack','hurt','roar','anger','fatigueheavy'].includes(expr);
    const jaw=shout?1.9:['evade','guard','lowhp','fatiguemedium'].includes(expr)?.8:0;
    const k=portrait?(rider?.78:.96):.97;
    transform(pos,t,dir*k,k);
    if(portrait){
      if(rider)d.c.translate(0,6);
      shape('M-46 46 Q-40 20 -23 20 L26 19 Q45 24 50 46Z',archer?cloth:steel);
      line('M-43 37 Q-31 15 -15 25 M27 24 Q36 23 43 35',brass,1.6);
    }
    if(east&&(rider||staff)){
      shape('M-13 11 L-29 15 -26 17 -38 25 -32 25 -36 30 -25 28 -29 33 -18 31 -21 36 -3 32 13 42 30 29 26 29 38 20 32 20 34 17 27 15 30 12 8 10Z',
        grad(-21,10,-23,36,'#3d3843','#c0aea2','#68606b','#393341'));
      line('M-28 25 L-19 22 -22 28 -7 25 M20 20 L31 17 26 24','#f3e7d982',1.2);
    }
    shape('M-18 4 L20 8 16 24 -15 27Z',shadow);
    shape('M-24 17 Q4 28 23 18 L24 29 Q3 41 -22 29Z',heavy?steel:cloth);
    line('M-23 18 Q2 29 22 19',brass,1.5);
    if(staff||archer)shape('M-32 16 Q-4 24 24 16 L21 24 Q2 34 -33 24Z',cloth);
    if(rider){
      const b=east?'#972c23':north?'#cad5df':f;
      transform([-4,-25],.044*sin(2*pi*pose.t)+pose.b.flow*.05);
      shape('M9 3 C9 -27 -31 -20 -43 6 L-34 1 -35 5 C-22 0 -14 -6 -9 6Z',
        grad(0,-16,4,5,tone(b,.39),b,tone(b,-.59)),ink,1.45);
      line('M4 -8 Q-16 -24 -36 -2 M-6 -5 Q-18 -11 -30 -1',tone(b,.45),.93);
      restore();
    }
    if(archer){
      for(let i=0;i<3;i++){
        transform([-24,25],-.29+i*.12);
        line('M0 0 V-27','#4e3021',2.4);
        shape('M-2 -30 L0 -32 2 -27 2 -19 0 -21 -2 -19Z','#e9d1ae',ink,.77);
        restore();
      }
      shape('M-26 25 Q-38 -7 -21 -25 Q-12 -40 7 -30 Q29 -19 28 -4 Q19 30 26 30 L14 26 -10 20Z',cloth);
    }
    if(heavy){
      const helm=east?'M-24 14 L-24 -14 Q-16 -27 3 -35 Q22 -26 24 -15 L25 15 11 25 -13 21Z':
        c==='valdia'?'M-24 14 L-23 -25 Q-2 -33 24 -24 L26 14 8 25 -14 21Z':
        'M-25 16 Q-30 -28 3 -32 Q26 -25 26 16 L11 25 -13 22Z';
      shape(helm,steel,ink,1.55);
      line('M-23 -16 Q-3 -23 24 -16',brass,3);
      shape('M-21 -6 Q4 -13 25 -6 L25 0 Q2 -4 -19 2Z','#11111c');
      shape('M-20 4 L9 -1 26 1 23 17 10 25 -17 19Z',rim);
      line('M-18 3 L9 -1 25 1 M10 0 L10 23',brass,1.4);
      for(let i=0;i<4;i++)for(let j=0;j<2;j++)ellipse(-13+i*5,7+j*5,1.2,1.51,shadow,ink,.58);
      button(-19,-15,1.5);button(17,-17,1.5);
    }else{
      const shell=east?'M-25 17 L-24 -13 Q-19 -24 1 -35 Q20 -26 25 -13 L21 16Z':
        north?'M-26 18 L-23 -10 Q-23 -30 2 -31 Q23 -29 25 -8 L20 14Z':
        west?'M-32 18 C-21 4 -33 -23 -5 -32 Q19 -34 26 -6 L24 5 -3 11Z':
        'M-27 17 C-24 8 -31 -24 -3 -31 Q19 -33 24 -12 L25 12Z';
      shape(shell,steel,ink,1.48);
      if(north||east||west||c==='valdia')line('M-2 -30 Q8 -26 10 -8',west?rim:brass,2.12);
      if(west)line('M-15 -25 Q-3 -25 3 -9 M-21 -17 Q-13 -20 -5 -6','#fdffedbe',1.37);
      if(c==='mirdia')line('M-23 -12 Q0 -20 23 -12',brass,3.5);
      const side=portrait?20:22;
      shape(portrait?'M-18 -11 Q1 -24 21 -8 L19 10 Q15 20 6 21 L-10 14Z':
        'M-10 -9 L19 -11 21 1 25 5 21 7 20 16 13 20 -9 10Z',
        grad(0,-2,0,17,'#5e3632','#d78c68','#f2b388','#fed0a7'));
      shape('M-20 -11 Q3 -21 22 -11 L'+side+' 4 Q9 2 5 6 L-15 4Z',grad(0,-8,0,6,'#080911','#15121b','#523436'),null);
      line('M'+nose+' 4 l2 3 -3 1','#784037',.8);
      const x=nose-(portrait?2:4);
      if(jaw)ellipse(x,12,4,jaw,'#6c3431','#572f34',.68);
      line('M'+(x-4)+' 11.6 q4 -1 8 .2',jaw?'#ffe4cd':'#673c38',.97);
      if(archer){
        shape('M-31 23 C-37 2 -31 -28 -9 -33 Q9 -40 28 -5 Q13 -16 -3 -5 Q-17 1 -17 15 L-6 24Z',cloth);
        line('M-12 20 C-32 7 4 -22 27 -5',brass,1.8);
        line('M-29 -2 Q-24 -27 -5 -31',tone(f,.4),1.32);
      }else{
        shape('M-24 -7 L-11 -10 -9 9 0 13 -2 21 -25 16Z',steel);
        line('M-10 -7 L-9 9 0 13 -2 20 -24 16',brass,1.2);
        if(west||rider||staff){
          shape('M-20 -9 Q1 -18 23 -12 L28 -3 Q6 -5 -13 2Z',rim);
          line('M-14 1 Q2 -6 28 -3',brass,1.12);
        }else line('M-24 -4 Q1 -14 25 -6',rim,3);
        button(-17,-4,2.65);
        if(north){
          if(!rider)shape('M-31 -3 Q-2 -21 30 -5 L32 -1 Q6 -7 -31 2Z',rim);
          line('M-19 6 l6 3 -6 3 6 3 -6 3',brass,1.5);
        }
        if(c==='valdia')line('M-14 -25 Q-1 -25 1 -12 M-20 -18 Q-14 -20 -8 -13',rim,2);
        if(east){
          line('M1 -32 Q12 -21 11 -9',brass,2.8);
          if(rider)shape('M'+(nose-3)+' -10 l4 -1 3 16 -3 2 -3 -1Z',rim,ink,1);
          shape('M7 -8 l4 -5 5 4 -4 4Z','#913427',brass,1.6);
          for(let i=0;i<3;i++)line('M-23 '+(i*4+6)+' l3 2 3 -3 3 2 3 -3',rim,.9);
        }
        if(south){
          shape('M-28 -9 Q-2 -22 26 -14 L24 -7 Q2 -12 -26 0Z',cloth);
          line('M-23 -6 Q0 -14 24 -10',tone(f,.38),1.37);
          line('M-19 -6 l5 -4 5 2 4 -4 5 2 5 -4 5 2 5 -3',brass,1.4);
          shape('M-15 4 Q8 14 22 6 L24 19 Q10 35 -20 19Z',cloth);
          line('M-9 13 Q6 23 19 13',tone(f,-.42),1.3);
        }
      }
      if(staff){
        shape('M-25 -5 L-20 -20 Q6 -24 20 -18 L26 -10 Q1 -17 -25 -5Z',cloth);
        line('M-21 -12 Q-4 -19 20 -15',brass,1.74);
        button(4,-15,2.8);
      }
    }
    if(['hurt','lowhp','defeat'].includes(expr))line('M-15 -19 l7 5 -4 0 6 4',shadow,.93);
    if(['fatigueheavy','fatiguemedium','lowhp'].includes(expr))shape('M-6 4 q4 8 0 7 q-3 0 0 -7','#f6eed1ae',shadow,.45);
    restore();
  }
  function headpiece(d) {
    const {pose,a,shape,line,grad,ellipse,gold,metal,button}=d;
    const code=a.uniform;
    if(!code)return;
    const col=a.cloth;
    const wave=sin(pose.t*2*pi+(pose.b.run?1.7:0))*(pose.b.flow+1);
    if(code==='helm'){
      const plum=a.regiment==='shock-cavalry'?'#304995':'#9f2741';
      d.transform([-10,-23],-.07*wave,1,1);
      shape('M6 -1 C-18 -33 -29 -5 -40 5 Q-28 1 -25 -2 Q-28 4 -37 10 Q-17 7 -13 -1 Q-6 -8 5 2Z',
        grad(-16,-15,-11,10,tone(plum,.56),plum,tone(plum,-.68)),ink,1.17);
      line('M0 -6 Q-14 -22 -28 -5',tone(plum,.56),1);
      line('M-7 -6 Q-15 -13 -23 -3',tone(plum,-.52),1.32);
      d.restore();
      shape('M-22 13 Q-31 -21 -12 -28 Q13 -39 23 -11 L16 -13 Q1 -17 -10 -7 L-9 2 -15 8 -11 16Z',metal(a.metal,26),ink,1.5);
      shape('M-21 -11 Q-3 -24 20 -18 L25 -9 Q4 -15 -14 -4Z',metal(tone(a.metal,.15),21),ink,1.17);
      for(let i=0;i<5;i++)line('M'+(-7+i*6)+' '+(-10-3*sin(i*.68))+' l1 -3.8',ink,1.54);
      line('M-20 -11 Q-2 -24 19 -18 M-10 -4 L-16 8 -12 15',gold(23),1.74);
      line('M1 -31 Q8 -29 11 -20',gold(14),3);
      button(-14,-9,3.65);
      if(a.regiment==='shock-cavalry'){
        shape('M-13 -8 Q-30 -13 -33 -23 Q-34 -12 -26 -6 L-32 -8 Q-29 -2 -17 -1Z',metal('#b4bac8',24));
      }
    }else if(code==='cap'){
      shape('M-24 -9 L-28 -24 Q-7 -36 22 -26 L20 -13 Q4 -17 -24 -9Z',grad(-12,-32,0,-15,'#555584','#23213d','#171532'));
      line('M-23 -12 Q-1 -20 21 -16',gold(23),2.6);
      shape('M-3 -14 Q20 -20 28 -11 L20 -9 Q13 -13 -3 -14Z','#242435',ink,1);
      button(10,-17,3.2);
      for(const x of [0,12])ellipse(x,1,5.5,5.78,'#ffe3ad16','#926431',.77);
      line('M-15 0 L-6 1 M5 0 L7 0','#98652f',.98);
    }else if(code==='hood'){
      shape('M-13 19 C-40 23 -35 -7 -25 -19 Q-5 -46 18 -25 L26 -10 C12 -20 -6 -21 -15 -4 Q-26 10 -13 19Z',
        grad(-33,-12,16,-19,tone(col,-.5),col,tone(col,.36)),ink,1.24);
      line('M-16 17 Q-27 6 -14 -7 Q3 -24 25 -10',gold(19),1.12);
      line('M-26 -9 Q-17 -30 4 -30',tone(col,.52),1.52);
    }else if(code==='band'||code==='scarf'){
      const color=code==='scarf'?'#775444':col;
      if(code==='band'){
        d.transform([-17,-10],-.22+.08*wave);
        shape('M2 0 Q-12 -9 -32 2 Q-16 0 -11 4 L2 5Z M-1 3 Q-9 8 -23 9 Q-13 13 -3 9Z',grad(0,-4,0,12,tone(color,.34),color,tone(color,-.44)));
        d.restore();
      }
      shape('M-22 -12 Q-2 -18 19 -12 L18 -7 Q2 -13 -21 -6Z',grad(-19,-10,17,-10,tone(color,-.42),color,tone(color,.4)),ink,.78);
      if(code==='scarf'||a.regiment==='scout-cavalry')button(7,-11,2.5);
    }else if(code==='wings'||code==='pin'){
      if(code==='wings')shape('M-21 -14 Q-12 -15 -10 -5 L-10 12 Q-22 10 -21 -14Z',metal('#b4b8cb',20));
      line('M-19 -10 Q-15 -3 -13 -3 L-14 2',gold(9),2.25);
      button(-13,5,1.8);
    }else if(code==='crest'){
      for(let j=0;j<3;j++){
        const y=-18+8*j;
        shape('M-7 '+y+' q-21 -2 -28 11 q7 -4 12 -3 l-4 4 q17 -3 20 -12Z',
          grad(-28,y+9,-8,y,tone(a.hair,-.43),a.hair,tone(a.hair,.25)),ink,.92);
      }
      if(a.regiment==='field-commander')shape('M4 11 Q11 8 17 11 Q21 14 24 10 Q23 17 15 14 Q6 11 -1 15Z',tone(a.hair,.22),ink,.59);
    }
  }
  function clothing(d){
    const {pose,P,dir,transform,restore,a,shape,line,button,grad,metal,gold}=d;
    const code=a.uniform;
    if(!code)return;
    transform(P(pose.shoulders),dir*pose.b.lean*D*.55,dir*a.width,1);
    const color=a.cloth;
    const heavy=['iron','gorget','wings'].includes(code);
    const col=heavy?a.metal:color;
    const fabric=grad(-22,11,21,-3,tone(col,-.72),col,tone(col,.41),tone(col,-.32));
    if(heavy){
      shape('M-32 -16 Q-17 -3 0 -5 L27 -20 29 7 Q3 23 -26 9Z',metal(col,34),ink,1.36);
      line('M-31 -15 Q-18 -3 1 -4 L27 -19 M-25 7 Q2 19 26 6',gold(29),2.5);
      for(let j=0;j<4;j++)line('M'+(j*5+5)+' -1v8',tone(col,-.61),2.35);
      button(-14,1,2.65);
    }else{
      shape('M-34 -8 Q-14 -11 -4 -2 Q11 1 23 -9 L27 1 Q4 22 -35 7Z',fabric,ink,1.2);
      line('M-30 -6 Q-1 11 22 -5',tone(col,.45),1.04);
      line('M-31 4 Q-1 17 26 0',tone(col,-.56),1.32);
      if(code==='cap'||code==='crest'||code==='pin'){
        shape('M13 3 L19 35 25 29 24 2Z',fabric,ink,.9);
        line('M16 5 L20 32 24 28',gold(29),1.2);
        button(19,3,5.5);
      }
    }
    restore();
  }
  function trim(d){
    const {a,shape,line,gold,button}=d;
    if(!a.uniform&&a.id!=='lucas'&&a.id!=='mira')return;
    const heavy=['iron','gorget','wings'].includes(a.uniform);
    if(heavy){
      shape('M-24 10 Q-23 -13 0 -17 Q21 -12 24 9 L20 13 Q2 4 -22 15Z',d.metal(a.metal,26),ink,1.5);
      line('M-21 10 Q0 -28 22 8',gold(20),2.48);
      button(0,-9,2.1);
    }
    const base=a.cloth;
    shape('M-9 -5 Q0 -9 9 -5 L7 3 0 7 -7 3Z',gold(9),ink,.63);
    shape('M-7 -4 Q0 -7 7 -4 L5 2 0 5 -5 2Z',tone(base,-.19),null);
    if(a.nation){
      button(0,-1,2.55);
    }else if(['helm','wings','cap'].includes(a.uniform)){
      shape('M0 4 L-6 -4 -1 -1 0 -5 1 -1 6 -4Z',gold(5),null);
    }else shape('M-4 0 L-1 -1 0 -5 1 -2 5 -1 1 0 0 4 -1 0Z',gold(6),null);
  }
  root.ValdiaAttire={headpiece,clothing,trim,soldier};
})(globalThis);
