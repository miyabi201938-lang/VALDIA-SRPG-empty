/* Mira production v056: subtract pelvis projected displacement from wrist proxy.
   This removes shared 2D translation ONLY; it does not prove camera vs root cause.
   Input is v054 audited numbers, not fresh rig execution or art pixels. */
'use strict';
const samples=[["stand",0,0,0,0],["ready",-15.859,25.1047,-7.7353,21.7919],["walk",144.068,7.198,195.3497,-0.0903],["run",1117.1269,-66.5539,970.1827,14.5613]];
function split(rows){return rows.map(([pose,hx,hy,px,py])=>({pose,sharedPelvis:[px,py],wristRelative:[+(hx-px).toFixed(4),+(hy-py).toFixed(4)]}));}
const result=split(samples);
if(typeof module!=='undefined')module.exports={samples,split,result};
if(typeof require!=='undefined'&&require.main===module){
 const assert=require('node:assert/strict');
 assert.deepEqual(result[0].wristRelative,[0,0]);
 assert.deepEqual(result[3].wristRelative,[146.9442,-81.1152]);
 console.log(JSON.stringify(result,null,2));
}
