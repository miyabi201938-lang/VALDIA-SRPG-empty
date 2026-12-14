require("./mira-field-underlay-plan-v001.js");
const P=globalThis.MiraUnderlayPlanV001,poly={plate:[[1,1],[4,1],[4,4],[1,4]]};
const a=P.plan(8,8,poly,1,0);if(a.exposedPixels!==3||a.unknownPixels!==3||String(a.unknownBBox)!=="1,1,1,3")throw Error("exposure");
if(P.plan(8,8,poly,1,0,a.exposed).unknownPixels!==0)throw Error("known underlay");
if(P.plan(8,8,poly,0,0).exposedPixels!==0)throw Error("rest");
if(P.plan(8,8,{a:poly.plate,b:poly.plate},1,0).exposedPixels!==3)throw Error("union");
let rejected=false;try{P.plan(8,8,poly,.5,0)}catch(e){rejected=true}if(!rejected)throw Error("fractional");
console.log(JSON.stringify({passed:5,exposed:a.exposedPixels,bbox:a.unknownBBox}));
