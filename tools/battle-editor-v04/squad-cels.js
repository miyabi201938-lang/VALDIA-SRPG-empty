/* 第17小隊の全身原画。骨格と同じ時刻で送り、武器は手元から毎回解く。
 * エディタの試写専用。端末の差し替えや個人の制作データには含めない。 */
(function(root){
  'use strict';
  const R=typeof module==='object'?require('./motion-studio/rig'):root.ValdiaRig;
  const M=root.ValdiaModel;
  const {D}=R.math;
  const {clamp}=M;
  // Each row: inclusive crop bounds, floor origin, units per pixel,
  // grip centre and (for the bow) fingertips. Coordinates are on the
  // unscaled page. A different crop never changes the length of a blade.
  const pages={
    gina:[
      [6,17,353,518,225,514,.7,304,196,277,182],
      [504,43,852,515,714,511,.684,824,223,793,214],
      [1002,100,1423,514,1260,510,.69,1404,244,1304,242],
      [9,594,440,999,275,995,.687,420,712,250,703],
      [498,593,955,1000,772,996,.684,935,684,753,682],
      [994,586,1491,1002,1279,998,.67,1469,657,1258,676],

      [16,41,465,457,280,453,.67,449,115],
      [513,39,987,457,793,453,.67,967,132],
      [1027,41,1498,456,1306,452,.67,1479,132],
      [17,550,474,988,282,984,.65,455,645],
      [516,537,985,996,787,992,.66,966,633],
      [1020,484,1491,1006,1287,1002,.67,1470,569],

      [20,13,443,504,273,500,.66,405,118],
      [517,37,992,499,782,495,.677,973,111],
      [1056,14,1455,499,1311,495,.652,1393,106],
      [10,514,463,1013,301,1009,.656,410,598],
      [523,544,958,1013,773,1009,.665,937,637],
      [996,533,1532,1013,1386,1009,.662,1413,630],

      [42,6,375,503,244,499,.68,335,189,273,165],
      [552,6,953,503,756,499,.68,934,116,746,144],
      [1031,6,1479,503,1268,499,.68,1460,103,1265,96],
      [8,519,456,1015,244,1011,.68,437,616,239,608],
      [516,520,970,1015,756,1011,.68,950,616,752,608],
      [1050,519,1400,1015,1268,1011,.68,1369,680]
    ],
    gareth:[
      [45,16,373,488,256,484,.735,276,185],
      [538,21,904,488,753,484,.704,720,215],
      [1037,43,1432,487,1270,483,.742,1244,158],
      [18,558,427,1016,258,1012,.733,218,577],
      [527,522,962,1017,776,1013,.79,691,544],
      [1010,519,1520,1016,1256,1012,.746,1258,543],

      [10,10,427,509,195,505,.71,342,34],
      [508,68,1000,508,690,504,.691,976,160],
      [1029,91,1507,507,1187,503,.679,1482,238],
      [9,588,434,1002,186,998,.676,391,812],
      [508,601,947,1002,680,998,.698,862,887],
      [1009,560,1483,1002,1223,998,.694,1336,776],

      [16,18,404,505,242,501,.69,293,217],
      [499,24,933,506,750,502,.702,779,220],
      [1025,49,1498,504,1324,500,.718,1363,236],
      [8,553,452,996,286,992,.721,335,722],
      [479,565,1035,1003,791,999,.735,849,746],
      [1011,542,1491,1009,1337,1005,.705,1386,725],

      [19,33,409,465,250,461,.755,253,202],
      [489,36,956,463,767,459,.739,743,215],
      [1030,7,1518,463,1335,459,.716,1229,188],
      [9,506,458,998,308,994,.685,133,721],
      [495,529,935,999,786,995,.691,774,703],
      [955,545,1520,998,1366,994,.717,1218,699],

      [35,14,397,503,260,499,.712,276,188],
      [511,19,908,502,752,498,.702,709,112],
      [1010,39,1490,503,1262,499,.702,1467,129],
      [4,577,468,1005,207,1001,.686,444,750],
      [507,600,951,1004,696,1000,.685,900,861],
      [1028,533,1475,1006,1239,1002,.702,1348,779]
    ],
    felix:[
      [46,11,338,511,217,507,.697,260,212],
      [532,12,864,511,724,507,.673,757,190],
      [1019,16,1461,509,1256,505,.626,1257,215],
      [10,591,479,1003,207,999,.661,222,758],
      [480,622,981,1001,703,997,.7,729,790],
      [991,609,1528,1003,1182,999,.685,1298,796],

      [8,103,423,482,137,478,.716,344,261],
      [477,103,972,481,616,477,.72,954,184],
      [1004,105,1523,482,1143,478,.728,1504,188],
      [14,588,420,993,129,989,.694,371,691],
      [490,545,1005,998,664,994,.646,776,734],
      [1065,510,1500,1001,1269,997,.68,1301,695],

      [53,21,367,508,228,504,.685,280,216],
      [510,16,936,508,750,504,.673,796,204],
      [1042,28,1496,506,1333,502,.679,1337,222],
      [16,552,473,978,284,974,.715,319,731],
      [513,563,1051,1011,799,1007,.698,818,746],
      [1054,547,1480,1011,1315,1007,.687,1320,747],

      [30,30,397,508,241,504,.671,285,225],
      [522,35,950,506,727,502,.668,813,188],
      [1052,18,1464,508,1317,504,.66,1301,154],
      [9,532,441,1014,290,1010,.7,192,764],
      [512,554,906,1014,779,1010,.686,682,797],
      [1005,554,1535,1009,1414,1005,.644,1241,774],

      [36,7,360,518,230,514,.674,267,212],
      [515,11,939,517,740,513,.67,696,108],
      [1024,27,1522,518,1276,514,.661,1496,136],
      [8,587,501,1015,212,1011,.679,478,692],
      [514,622,1003,1011,723,1007,.661,980,763],
      [1045,547,1503,1014,1260,1010,.68,1416,742]
    ]
  };
  // Exposures are on the technique clock. Hold the most extended pose
  // through contact. Keep the knee down through the archer's follow-through.
  const timing={
    gina:[[0,0],[1.85,1],[4,2],[6,3],[8,4],[10.75,5],[14.32,6],[15.1,7],
      [16.45,8],[18,9],[19.76,10],[21.25,11],[22.62,0]],
    gareth:[[0,0],[2.15,1],[5.85,2],[8.3,3],[10.6,4],[13.95,5],[15.62,6],
      [16.76,7],[17.66,8],[18.65,9],[20.18,10],[23.64,11],[26.8,1],[29.15,0]],
    felix:[[0,0],[1.85,1],[4.35,2],[6.22,3],[7.55,4],[8.75,5],[9.57,6],
      [10.68,7],[11.8,8],[13.84,9],[15.45,10],[18.16,11],[20.1,1],[21.93,0]]
  };
  const action={gina:'snipe',gareth:'breaker',felix:'lunge'};
  const recoil={gina:12,felix:18,gareth:18};
  // The same exchange can be a normal attack or a quicker follow-up.
  // In rig time the blade touches (or the bow releases) at exactly .55
  // in either case. Hold the drawn fingers through the release marker.
  const swing=[.058,.166,.382,.514,.627,.776,.937];
  const shot=[0,.138,.28,.396,.567,.804,.948];
  const reaction={
    guard:[[0,-1],[.82,0],[2.15,1],[3.83,2],[5.3,0],[7.76,-1]],
    hurt:[[0,-1],[.22,3],[2.79,4],[5.73,0],[6.64,-1]],
    dodge:[[0,-1],[.96,0],[2.12,5],[5.54,2],[6.98,0],[8.1,-1]]
  };
  const images=new Map(),names=Object.keys(pages);
  const source=typeof document==='object'&&document.currentScript?.src;
  let job;
  async function load(){
    if(!source)return;
    return job??=Promise.all(names.flatMap(id=>
      Array.from({length:pages[id].length/6},async(_,sheet)=>{
        const suffix=String.fromCharCode(65+sheet);
        if(images.has(id+sheet))return;
        const img=new Image();
        img.src=new URL('trial-art/'+id+suffix+'.webp?v=1',source);
        await img.decode();
        if(img.naturalWidth!==1536||img.naturalHeight!==1024)throw Error('全身原画の寸法が違います。');
        const boxes=pages[id].slice(sheet*6,sheet*6+6).map(([x,y,r,b])=>[x,y,r-x+1,b-y+1]);
        images.set(id+sheet,root.ValdiaMantle.dress(id+suffix,img,boxes));
      })
    )).catch(e=>{job=null;throw e});
  }
  function index(z){
    const id=z.a.id;
    if(!Object.hasOwn(action,id)||z.horse||z.angle!==67||z.a.weapon!==M.people[id][2])return -1;
    if(id!=='gina'&&(z.b.rush||z.p.action==='run')){
      const q=z.b.rush?.phase??z.f/z.c.frames;
      if(z.b.rush&&(q<.055||q>=.964))return 0;
      return q<.21?12:q<.337?13:q<.48?14:q<.635?15:q<.789?16:17;
    }
    if(z.b.rush)return -1;
    if(z.p.action==='ready')return 0;
    if(z.p.action==='slash'||z.p.action==='thrust'){
      const at=id==='gina'?shot:swing;
      const key=at.findLastIndex(q=>z.b.q>=q);
      return key<0||key===6?0:recoil[id]+6+key;
    }
    if(Object.hasOwn(reaction,z.p.action)){
      const key=reaction[z.p.action].findLast(([at])=>z.f>=at)[1];
      return key<0?0:recoil[id]+key;
    }
    if(z.p.action!==action[id])return -1;
    return timing[id].findLast(([t])=>z.f>=t)?.[1]??0;
  }
  // At rest a joint at the belt carries the cuirass and hands. The neck
  // has its own pivot. Soles, skirt and the lower cape stay planted.
  const joints={
    gina:{waist:[216,240],neck:[209,99],lip:[233,82],eye:[226,64],cut:166},
    gareth:{waist:[256,236],neck:[259,98],lip:[278,77],eye:[273,61],cut:210},
    felix:{waist:[217,242],neck:[223,93],lip:[246,78],eye:[241,60],cut:178}
  };
  // The leading boot stays in place on departure and landing. The right
  // boot takes over between them. Follow the solved ankle even when the
  // approach length changes for a different target or a shorter weapon.
  const steps={
    gareth:[[244,'L'],[720,'L'],[1359,'R'],null,null,[1418,'L']],
    // Felix plants his foot further out in front on the long step. Retain
    // this offset during stance instead of snapping his torso backwards.
    felix:[[271,'L'],[701,'L'],[1428,'R',68],null,null,[1414,'L']]
  };
  function wrist(z,n,running){
    const {id}=z.a,blade=z.weapon.blade;
    if(id==='gina')return;
    if(running){
      if(id==='gareth')return -53+(blade+74)*.5;
      // Carry the knife below the free arm, lifting on braking.
      return z.b.rush?blade*.55+16:blade-16;
    }
    if(id==='gareth'){
      if(!n||n===24)return Math.max(-65,blade);
      // As the left arm takes the impact, lower the axe out of the way.
      // On a sidestep the haft trails the shoulder instead.
      if(n===18||n===19)return -23+(blade+52)*.32;
      if(n===20)return -41;
      if(n===22)return -11+(blade+70)*.55;
      if(n===23)return -117;
    }
    if(id==='felix'&&n===19)return -31;
    // The shorter second thrust chambers at cheek height. Keep the
    // point outside the cheek until the fist passes the shoulder.
    if(id==='felix'&&n===25&&z.p.action==='thrust')return -97;
  }
  function fit(z,n){
    const id=z.a.id,row=pages[id][n];
    const [left,top,right,bottom,origin,floor,scale,x,y,u,v]=row;
    let ox=origin,oy=floor;
    const running=id!=='gina'&&n>=12&&n<18;
    if(running){
      const step=steps[id][n-12],q=z.b.rush?.phase??z.f/z.c.frames;
      if(step&&z.b.rush)ox=step[0]-(z.P(z.legs[step[1]].ankle)[0]+(step[2]??0))/scale;
      if(q>.48&&q<.789)oy+=Math.sin(Math.PI*(q-.48)/.309)*18;
    }
    const point=(x,y)=>[(x-ox)*scale,(y-oy)*scale,0];
    let grip=point(x,y),fingers;
    const art={id,n,left,top,width:right-left+1,height:bottom-top+1,ox,oy,scale};
    if(!n&&z.p.action==='ready'&&!z.b.rush&&!z.reduced){
      const {waist}=joints[id];
      const [sx,sy]=z.P(z.shoulders);
      const yaw=clamp((sx-8.92)/123,-.025,.035),dy=clamp(sy+277.43,-6,3);
      const co=Math.cos(yaw),si=Math.sin(yaw);
      const dx=x-waist[0],dh=y-waist[1];
      art.rise={yaw,dy:dy/scale,nod:(z.nod-1.17)*D};
      grip=point(waist[0]+dx*co-dh*si,waist[1]+dh*co+dx*si+art.rise.dy);
    }
    if(id==='gina'){
      // Once the fingers fly back, the string moves by itself from the
      // release anchor. Never tie it to the hand reaching for another arrow.
      fingers=u!=null?point(u,v):[grip[0]-141.37,grip[1]+12.73,0];
    }
    // The painted gauntlet is closer to the centre of his chest. Open the
    // helve away from the eyes at rest, then join the original swing.
    const blade=wrist(z,n,running);
    if(blade!=null){
      const vector=[Math.cos(blade*D),Math.sin(blade*D),0];
      z={...z,weapon:{...z.weapon,blade,vector,projected:1}};
    }
    if(id==='gareth'&&z.p.action==='guard'&&n>=18){
      // Leading rim, point of pressure and the exposed vertical span in
      // the bracing, impact and recoil cels. The hit pass uses this too.
      const [rim,at,high,low]=[[393,179,101,251],[942,157,68,245],[1392,134,60,184]][n-18];
      const [ex,ey]=point(rim,at);
      z={...z,shield:{...z.shield,edge:[ex,ey,(high-oy)*scale,(low-oy)*scale]}};
    }
    return {...z,drawing:art,weapon:R.regrip(z,grip,fingers)};
  }
  function pose(z){
    const n=index(z);
    return n>=0&&images.has(z.a.id+Math.floor(n/6))?fit(z,n):z;
  }
  function idle(c,z,stamp){
    const a=z.drawing,{waist:[wx,wy],neck:[nx,ny],lip,eye,cut}=joints[a.id];
    const {dy,yaw,nod}=a.rise;
    const rectangle=(x,y,w,h)=>{c.beginPath();c.rect(x,y,w,h);c.clip()};
    // Both cuts run inside opaque clothing. Overlap stays inside the belt
    // and collar as the chest lifts, so no seam opens onto the scenery.
    c.save();rectangle(0,wy-5,512,520-wy);stamp();c.restore();
    c.translate(wx,wy+dy);c.rotate(yaw);c.translate(-wx,-wy);
    c.save();rectangle(0,0,512,wy+7);
    c.beginPath();c.rect(0,0,512,520);c.rect(cut,0,384-cut,ny);c.clip('evenodd');
    stamp();c.restore();
    c.translate(nx,ny);c.rotate(nod);c.translate(-nx,-ny);
    c.save();rectangle(cut,0,384-cut,ny+4);stamp();c.restore();
    if(z.jawDrop>.08){
      const [x,y]=lip;
      c.beginPath();c.ellipse(x,y+1,3.6,.65+z.jawDrop*2.6,-.13,0,2*Math.PI);
      c.fillStyle='#532634';c.fill();
    }
    if(z.b.blink>.5){
      c.fillStyle=a.id==='gareth'?'#c88a61':'#efb28c';
      c.beginPath();c.ellipse(...eye,4.3,2.7,.1,0,2*Math.PI);c.fill();
      c.beginPath();c.moveTo(eye[0]-4,eye[1]);c.quadraticCurveTo(eye[0],eye[1]+3,eye[0]+4,eye[1]);
      c.lineWidth=1.25;c.strokeStyle='#2a1724';c.stroke();
    }
  }
  function draw(c,z){
    const a=z.drawing,img=images.get(a.id+Math.floor(a.n/6));
    c.save();c.translate(...z.origin);c.scale(z.worldScale,z.worldScale);
    c.lineCap=c.lineJoin='round';c.imageSmoothingEnabled=true;
    c.save();c.scale(a.scale,a.scale);c.translate(-a.ox,-a.oy);
    // The airborne boot and the next cape share a narrow column of page C.
    if(a.id==='gareth'&&(a.n===16||a.n===17)){
      c.beginPath();c.rect(0,0,1536,1024);
      if(a.n===16)c.rect(1006,512,64,388);
      else c.rect(1006,900,64,124);
      c.clip('evenodd');
    }
    const stamp=()=>c.drawImage(img,a.left,a.top,a.width,a.height,a.left,a.top,a.width,a.height);
    if(a.rise)idle(c,z,stamp);else stamp();
    c.restore();
    const d=root.ValdiaDraw.make(c,z);
    d.kit=root.ValdiaKit?.forActor(z.a);
    root.ValdiaHuman.handProp(d,a.id==='gareth'?11.5:a.id==='felix'?8.5:7);
    c.restore();
  }
  const api={load,pose,draw,count:()=>images.size*6};
  if(typeof module==='object')module.exports={...api,pages,timing,index,fit};
  root.ValdiaSquadCels=api;
})(globalThis);
