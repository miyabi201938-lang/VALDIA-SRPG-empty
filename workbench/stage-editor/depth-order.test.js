// 作業中／未採用／公開機能から未接続。
"use strict";
const D=require("./depth-order.js"),assert=require("node:assert/strict");
const p=D.cellFoot(2,2),tile={kind:"object",type:"tree"},placement={c:2,r:2},box={x:p.x-400,y:p.y-1050,w:800,h:1050};
const tree=D.objectEntry({id:"tree",placement,tile,box});
function unit(id,c,r){const f=D.cellFoot(c,r);return D.unitEntry({id,cell:c+","+r,box:{x:f.x-75,y:f.y-180,w:150,h:180}})}
const behind=unit("behind",2,1),front=unit("front",2,3),side=unit("side",1,2);
const ids=rows=>rows.map(r=>r.entry.id),opacity=(rows,id)=>rows.find(r=>r.entry.id===id).opacity;
let n=0;function check(v){assert.ok(v);n++}
check(JSON.stringify(ids(D.plan([tree,behind])))==='["behind","tree"]');
check(JSON.stringify(ids(D.plan([front,tree])))==='["tree","front"]');
check(opacity(D.plan([tree,behind],"behind"),"tree")===.42);
check(opacity(D.plan([tree,behind]),"tree")===1);
check(opacity(D.plan([tree,front],"front"),"tree")===1);
check(opacity(D.plan([tree,side],"side"),"tree")===1);
check(JSON.stringify(ids(D.plan([side,tree])))==='["tree","side"]');
check(JSON.stringify(ids(D.plan([front,behind,tree])))===JSON.stringify(ids(D.plan([tree,front,behind]))));
check(D.objectEntry({id:"b",placement,tile:{kind:"object",type:"bridge"},box}).occludes===false);
check(D.objectEntry({id:"l",placement,tile:{kind:"object",type:"torch",lightSource:true},box}).occludes===false);
const tall=D.objectEntry({id:"tall",placement,tile,box:{...box,h:2100}});
check(tall.foot.y===tree.foot.y);
check(D.objectEntry({id:"shift",placement,tile,box,foot:{x:p.x,y:p.y+20}}).foot.y===p.y+20);
check(Math.abs(D.transformedBounds({x:0,y:0,w:30,h:70},90).w-70)<1e-8);
check(D.interpolateFoot({x:0,y:0},{x:10,y:20},.5).y===10);
check(D.plan([tree,D.unitEntry({id:"moving",foot:D.interpolateFoot(behind.foot,front.foot,.8),box:front.bounds})])[0].entry.id==="tree");
assert.throws(()=>D.plan([tree,tree]));n++;
assert.throws(()=>D.objectEntry({id:"d",placement:{...placement,layer:"decoration"},tile,box}));n++;
assert.throws(()=>D.unitEntry({id:"invalid",cell:"bad",box}));n++;
const before=JSON.stringify([tree,behind,front]);D.plan([tree,behind,front],"behind");check(before===JSON.stringify([tree,behind,front]));
function node(){const a={};return {getAttribute:k=>a[k],setAttribute:(k,v)=>{a[k]=v}}}
const parent={children:[],writes:0,removeChild(n){this.children.splice(this.children.indexOf(n),1);this.writes++},insertBefore(n,ref){const i=this.children.indexOf(n);if(i>=0)this.children.splice(i,1);this.children.splice(ref===null?this.children.length:this.children.indexOf(ref),0,n);this.writes++}};
const tn=node(),un=node(),obj={...tree,node:tn},actor={...behind,node:un};
D.apply(parent,D.plan([obj,actor],"behind"));check(parent.children[0]===un&&parent.children[1]===tn&&tn.getAttribute("opacity")===".42".replace(/^\./,"0."));
const writes=parent.writes;D.apply(parent,D.plan([obj,actor],"behind"));check(parent.writes===writes);
D.apply(parent,D.plan([obj,{...front,id:"behind",node:un}],"behind"));check(parent.children[0]===tn&&parent.children[1]===un&&tn.getAttribute("opacity")==="1");
D.apply(parent,D.plan([obj]));check(parent.children.length===1&&parent.children[0]===tn);
console.log(n+" depth assertions PASS");
