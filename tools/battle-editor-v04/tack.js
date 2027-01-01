/* セレナの鞍下と胸当て。試写用の騎乗原画だけに無紋の装具を着せる。
 * 画面上の大きさや騎手の姿勢に依存しない、原画上の取付点。 */
(function(root){
  'use strict';
  // Anchor x,y and half extent on the saddle cloth and breastplate.
  // A raised foreleg, stirrup or fallen rider can hide an entire panel.
  const panels={
    ride:[
      [196,215,15,15,329,228,12,15],[754,215,16,15,898,226,12,15],
      [1328,215,16,14,1476,228,12,15],[223,630,16,14,365,645,12,15],
      [755,626,16,16,903,642,12,15],[1299,627,16,15,1448,642,12,15]
    ],
    lance:[
      [177,208,15,13,318,225,11,15],[745,207,16,13,893,219,11,15],
      [1254,179,15,12,1400,203,11,15],[225,581,15,13,370,606,10,13],
      [725,591,16,13,869,618,9,13],[1230,602,15,13,1365,617,10,14]
    ],
    horseStep:[
      [225,222,18,16,363,228,15,17],[685,216,18,16],
      [1187,218,18,16,1335,225,14,17],[221,648,18,17,370,654,15,17],
      [719,654,18,16,870,663,14,17],[1189,656,18,18,1340,672,15,17]
    ],
    dismount:[
      [171,209,16,15,318,230,15,16],[662,179,16,16,831,202,14,16],
      [0,0,0,0,1320,173,14,17],[155,557,16,16],
      [652,558,16,15,794,584,14,17],[1147,557,16,15,1291,585,15,17]
    ],
    serena:[
      [161,88,16,16,283,136,13,15],[645,65,16,15,769,117,13,14],
      [1134,65,16,15,1257,117,13,14],[208,719,19,18,359,733,16,18],
      [711,722,16,16,851,665,13,15],[1188,727,19,18,1340,735,16,19]
    ]
  };
  // Each sequence uses different ambient lighting, especially the warm
  // light in the closing shots. Keep the two surfaces distinct.
  const shades={
    ride:['#4c5061','#444655'],lance:['#4a4b5d','#3e3f50'],
    horseStep:['#42455b','#3e3e4d'],dismount:['#4d4e62','#403f4e'],
    serena:['#565466','#484454']
  };
  // Render once on decode, before any camera or weapon transforms. The
  // original rider/hoof registrations and the lance pivot stay unchanged.
  function mount(sheet,source,cloth){
    const cv=document.createElement('canvas');cv.width=source.width;cv.height=source.height;
    const c=cv.getContext('2d');c.drawImage(source,0,0);
    c.globalCompositeOperation='source-atop';
    const tile=document.createElement('canvas');tile.width=tile.height=92;
    const tc=tile.getContext('2d');
    const soft=tc.createRadialGradient(46,46,0,46,46,46);
    soft.addColorStop(.82,'#fff');soft.addColorStop(1,'#ffffff00');
    function shade(color){
      tc.save();tc.fillStyle=color;tc.fillRect(0,0,92,92);
      tc.globalAlpha=.105;tc.drawImage(cloth,0,0,92,92);tc.globalAlpha=1;
      tc.globalCompositeOperation='destination-in';tc.fillStyle=soft;tc.fillRect(0,0,92,92);
      tc.restore();
    }
    const [saddle,steel]=shades[sheet];
    for(const [i,row] of panels[sheet].entries()){
      const [x,y,w,h,fx,fy,fw,fh]=row;
      if(w){
        shade(saddle);
        c.drawImage(tile,x-w-2,y-h-5,w*2+4,h*2+9);
      }
      if(!fw)continue;
      c.save();c.translate(fx,fy);
      if(sheet==='serena'&&(i===1||i===2)){
        // The bridle strap runs over the upper corner when she bows.
        c.beginPath();c.moveTo(-fw,-fh);c.lineTo(-4,-fh);c.lineTo(fw,1);
        c.lineTo(fw,fh);c.lineTo(-fw,fh);c.closePath();c.clip();
      }
      shade(steel);
      c.drawImage(tile,-fw-3,-fh-4,2*fw+6,2*fh+8);
      c.restore();
    }
    return cv;
  }
  const supports=name=>Object.hasOwn(panels,name);
  if(typeof module==='object')module.exports={panels,supports};
  else root.ValdiaTack={supports,mount};
})(globalThis);
