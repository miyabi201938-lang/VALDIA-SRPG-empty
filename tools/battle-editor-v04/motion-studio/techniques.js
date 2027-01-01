/* Extra key poses for the 17th. The editor, PNG exporter and battle stage
 * all sample this same clock. Skeletal lengths and weapon geometry stay in rig.js. */
(function(root){
  'use strict';
  // Monotone cubic Hermite interpolation. A changing pitch passes through
  // neighbouring keys at speed but never overshoots a held pose.
  function sample(rows,f){
    const n=rows.length-1;
    if(f<=0)return rows[0].slice(1);
    if(f>=rows[n][0])return rows[n].slice(1);
    const i=rows.findIndex(row=>row[0]>f)-1;
    const a=rows[i],b=rows[i+1],span=b[0]-a[0],u=(f-a[0])/span;
    const d=(j,k)=>(rows[j+1][k]-rows[j][k])/(rows[j+1][0]-rows[j][0]);
    function slope(j,k){
      if(j===0||j===n)return 0;
      const l=d(j-1,k),r=d(j,k);
      return l*r>0?2*l*r/(l+r):0;
    }
    return a.slice(1).map((x,j)=>{
      const k=j+1;
      return x+(b[k]-x)*u*u*(3-2*u)+span*u*(1-u)*((1-u)*slope(i,k)-u*slope(i+1,k));
    });
  }
  // Body: frame / travel, sink, lean, shoulder turn, hip turn, gaze, cape.
  // Arm: frame / upper and forearm pitch, abduction of each, blade pitch.
  // Pitch runs down from the horizon. +abduction takes the elbow out.
  const keys={
    cleave:{
      body:[
        [0,0,7,5.3,-13,-9,1,.015],[4,-14,21,12,-36,-20,2,.19],
        [8,-16,30,15,-61,-27,1,.43],[10,-5,20,9,-55,-18,-2,.38],
        [12,30,21,13,-20,7,-1,.78],[14,59,38,28,24,21,5,1.24],
        [16,63,45,35,51,24,9,1.32],[18,61,42,32,56,23,6,1.04],
        [21,38,31,20,34,12,-1,.48],[24,8,15,8,-4,-6,-1,.17],
        [27,0,7,5.3,-13,-9,1,.015]
      ],
      arm:[
        [0,69,19,14,-2,-36],[4,112,4,26,11,-69],
        [8,135,2,29,28,-145],[10,120,-17,35,22,-173],
        [12,66,-31,36,7,-131],[13,25,-21,28,4,-71],
        [14,22,-3,12,-7,-6],[15,38,12,2,-15,23],
        [17,58,30,-14,-33,39],[19,67,32,-19,-44,34],
        [22,82,21,-3,-36,9],[25,79,15,12,-12,-44],[27,69,19,14,-2,-36]
      ],
      step:[7,12,20,26,82,34],
      offhand:[[0,4,68,57],[8,-8,30,84],[11,-14,17,77],[15,9,49,-72],
        [18,18,66,-48],[23,14,50,24],[27,4,68,57]]
    },
    breaker:{
      body:[
        [0,0,7,5.3,-13,-9,1,.015],[4,-12,28,14,-27,-16,5,.12],
        [8,-25,25,6,-47,-22,0,.31],[11,-18,12,-5,-50,-16,-3,.18],
        [13,-6,8,-7,-37,-7,-4,.22],[14,8,9,-3,-23,2,-3,.35],
        [16,37,23,14,3,13,1,.92],[17,48,34,26,16,16,5,1.16],
        [19,56,48,37,31,20,12,1.27],[21,54,50,36,33,18,9,.88],
        [24,42,43,26,17,7,3,.45],[27,18,24,13,-6,-3,-1,.11],
        [30,1,9,5,-13,-9,0,.05],[31,0,7,5.3,-13,-9,1,.015]
      ],
      arm:[
        [0,75,8,16,3,-82],[4,119,18,21,1,-52],[7,106,-31,24,7,-116],
        [10,-33,-94,42,25,-175],[13,-59,-99,39,20,-178],
        // The edge meets a foot soldier's helm on frame 17. Let the
        // shoulder carry the swing down only after the contact hold.
        [14,-51,-89,40,19,-171],[15,-32,-65,32,10,-145],
        [16,-11,-41,22,4,-109],[17,12,-10,16,-2,-65],
        [18,49,5,20,10,-50],[19,70,27,20,11,-27],[20,87,62,10,-8,9],
        [22,99,60,12,-14,9],[25,104,42,23,-7,-19],
        [28,89,12,19,0,-68],[30,74,5,16,3,-86],[31,75,8,16,3,-82]
      ],
      // A shield stops the swing at its top edge. As the hips continue
      // forward, fold the elbow, let the haft kick up and recover the axe.
      blocked:[
        [14,-51,-89,40,19,-171],[15,-32,-65,32,10,-145],
        [16,-2,-26,19,4,-95],[17,47,1,16,3,-55],
        [18,77,-18,20,10,-75],[19,95,-29,22,15,-90],
        [21,99,-12,23,10,-70],[24,110,24,16,-2,-35],
        [25,104,42,23,-7,-19],[28,89,12,19,0,-68]
      ],
      step:[8,14,24,30,69,36]
    },
    lunge:{
      body:[
        [0,0,7,5.3,-13,-9,1,.015],[3,-9,17,4,-30,-15,-2,.06],
        [6,-23,59,32,-52,-24,-4,.36],[8,-10,64,43,-45,-13,-6,.57],
        [10,47,57,42,4,12,-7,1.14],[11,75,55,37,32,20,-6,1.37],
        [12,80,53,36,36,22,-5,1.24],[14,69,52,31,21,16,-6,.88],
        [16,28,56,24,-21,-2,-4,.27],[19,-9,23,5,-34,-19,1,-.17],
        [21,-5,8,2,-21,-15,0,-.01],[23,0,7,5.3,-13,-9,1,.015]
      ],
      arm:[
        [0,69,19,14,-2,-36],[3,82,-4,9,-12,-71],[6,148,10,19,2,-17],
        [8,162,17,28,-8,-2],[9,137,21,26,-10,0],[10,61,6,20,-6,-9],
        [11,9,-15,8,-7,-19],[12,5,-17,6,-5,-20],[13,21,-26,13,1,-32],
        [15,111,-18,23,8,-35],[17,135,5,32,9,-20],
        [20,82,-5,23,-5,-65],[23,69,19,14,-2,-36]
      ],
      step:[6,10,15,21,99,27],
      offhand:[[0,4,68,57],[4,-24,17,68],[8,-16,16,96],[11,24,28,-91],
        [13,31,42,-71],[16,10,23,68],[19,-16,15,82],[23,4,68,57]]
    },
    couch:{
      body:[
        [0,0,0,26,-10,0,6,1],[4,0,0,19,-26,-5,1,1.1],
        [7,0,0,24,-35,-6,1,1.14],[10,0,0,37,-24,-5,6,1.24],
        [12,0,0,44,-3,2,10,1.28],[13,0,0,48,10,4,11,1.32],
        [15,0,0,43,14,4,10,1.24],[17,0,0,31,-9,0,6,1.12],
        [20,0,0,16,-16,0,2,.83],[23,0,0,5,-10,0,1,.015]
      ],
      arm:[
        [0,79,6,17,-5,-20],[4,118,2,23,1,-21],[7,139,-13,25,5,-15],
        [10,126,-6,18,5,5],[12,72,12,13,4,12],[13,38,18,12,0,14.3],
        [14,41,19,12,-2,14.6],[16,96,9,22,1,9],[18,121,-8,27,5,-4],
        [21,89,-9,19,-3,-16],[23,79,6,17,-5,-20]
      ],
      offhand:[[0,0,66,80],[7,4,53,91],[13,-6,64,66],[17,2,54,88],[23,0,66,80]]
    }
  };
  function pose(name,q,clip,parry){
    const table=keys[name],hit=clip.impact,last=clip.frames-1;
    const frame=q<.55?q*hit/.55:hit+(q-.55)*(last-hit)/.45;
    const [travel,sink,lean,twist,pelvis,gaze,wind]=sample(table.body,frame);
    const redirect=parry&&table.blocked&&frame>=table.blocked[1][0]&&frame<table.blocked.at(-2)[0];
    const arm=sample(redirect?table.blocked:table.arm,frame);
    const offhand=table.offhand&&sample(table.offhand,frame);
    const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
    let foot=0,lift=0;
    if(table.step){
      const [a,b,c,d,reach,h]=table.step;
      const f=smooth((frame-a)/(b-a)),r=smooth((frame-c)/(d-c));
      foot=(f-r)*reach;
      lift=h*Math.sin(Math.PI*f)+.68*h*Math.sin(Math.PI*r);
    }
    // Check the cut on a successful defence. Freeze one frame before it
    // would travel through the guard and recoil towards the carrying side.
    if(parry&&!table.blocked){
      const check=smooth((frame-hit+2)/2)*(1-smooth((frame-hit-1)/(last-hit-1)));
      const rebound=sample(table.arm,hit-(name==='couch'?.42:.57));
      for(let i=0;i<arm.length;i++)arm[i]+=(rebound[i]-arm[i])*check;
    }
    return {frame,travel,sink,lean,twist,pelvis,gaze,wind,arm,offhand,foot,lift};
  }
  // Short run from a fighting stance. Match each last pose at the hip,
  // shoulder and wrist. A heavy weapon travels in a tighter arc.
  const approachKeys={
    cleave:[
      [0,69,19,14,-2,-36],[.18,95,24,20,6,-19],[.36,121,25,25,6,-24],
      [.56,96,12,22,6,-38],[.78,54,3,10,-5,-43],[1,69,19,14,-2,-36]],
    lunge:[
      [0,69,19,14,-2,-36],[.2,108,26,21,5,-19],[.37,132,22,23,4,-13],
      [.56,96,18,21,5,-16],[.79,64,8,13,-1,-28],[1,69,19,14,-2,-36]],
    breaker:[
      [0,75,8,16,3,-82],[.23,91,13,19,1,-68],[.4,97,11,22,4,-72],
      [.62,84,8,17,2,-78],[.8,68,-2,14,1,-89],[1,75,8,16,3,-82]]
  };
  const torso=[
    // phase, lean, twist, pelvic yaw, sink, lateral sway, cape drag
    [0,5.3,-13,-9,7,0,.015],[.135,19,-15,1,21,2,.22],
    [.31,28,-27,11,6,-1,.69],[.44,24,-24,15,25,-6,.86],
    [.64,20,6,-3,3,0,1.04],[.82,14,4,-16,27,4,.53],
    [.92,8,-8,-13,17,2,.14],[1,5.3,-13,-9,7,0,.015]
  ];
  const offhand=[[0,4,68,57],[.36,-9,29,81],[.58,6,65,8],[.76,12,68,-54],[1,4,68,57]];
  function approach(name,t){
    const [lean,twist,pelvicYaw,drop,sway,flow]=sample(torso,t);
    const arm=sample(approachKeys[name],t);
    return {lean,twist,pelvicYaw,drop,sway,flow,arm,blade:arm[4],offhand:sample(offhand,t)};
  }
  const api={pose,approach};
  if(typeof module!=='undefined')module.exports=api;
  else root.ValdiaTechniques=api;
})(globalThis);
