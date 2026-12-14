/* Standalone Node/browser regression for mira-field-layer-compositor-v001.js.
 * Node: node mira-field-layer-compositor-test-v001.js (loads sibling module).
 */
if(typeof require==="function")require("./mira-field-layer-compositor-v001.js");
(function(){
const M=globalThis.MiraFieldLayersV001;
function check(ok,label){if(!ok)throw Error(label);}
const src=M.empty(3,2);for(let i=0;i<src.data.length;i+=4)src.data.set([60+i,30,20,255],i);
const mask=M.empty(3,2);for(const p of [0,2,5])mask.data[p*4+3]=255;
const armor=M.maskVisible(src,mask),rest=M.maskComplement(src,mask);
check(M.identical(src,M.composeLayers([{image:rest},{image:armor}],3,2)),"exact static RGBA reconstruction");
const moved=M.composeLayers([{image:armor,dx:1}],3,2);
check(moved.data[7]===255&&moved.data[3]===0,"rigid translation");
const gap=M.missingUnderlayCoverage(M.empty(3,2),mask);
check(gap.coveredPixels===3&&gap.missingPixels===3&&gap.requiresArtistUnderlay,"unknown cloth explicitly flagged");
let rejected=false;try{M.composeLayers([{image:armor,dx:0.4}],3,2);}catch(e){rejected=true;}check(rejected,"fractional displacement rejected");
console.log(JSON.stringify({passed:4,staticExact:true,missingUnderlayPixels:3}));
})();
