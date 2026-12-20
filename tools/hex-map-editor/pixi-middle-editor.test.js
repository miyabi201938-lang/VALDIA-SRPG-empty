const assert=require('node:assert/strict'),P=require('../../workbench/stage-editor/pixi-ground-renderer.js'),E=require('./pixi-editor-adapter.js');
const node=()=>({attrs:new Set(),setAttribute(k){this.attrs.add(k)},removeAttribute(k){this.attrs.delete(k)}});
const raw={minX:-10,minY:-20,width:1000,height:800,cellH:100,points:[[50,0],[90,25],[90,75],[50,100],[0,75],[0,25]],night:false,rows:[{x:-10,y:-20,src:'grass.png',color:'#123456',node:node()}]};
const layer={},ground={style:{}},art=(src='leaves.png',x=0)=>({src,node:node(),x,y:10,w:100,h:80,rotation:60,flipX:true,flipY:false});
const middle=(sprite=art())=>E.makeScene(raw,ground,{layer,sprites:[sprite],cells:[[0,0]],editing:false});
const scene=middle(),plan=P.makeMiddlePlan(scene);assert.equal(plan.sprites.length,1);
assert.equal(plan.sprites[0].rotation,60);assert.equal(plan.sprites[0].flipX,true);assert.equal(plan.clip.length,1);assert.equal(plan.clip[0].length,6);
assert.ok(E.sameMiddle(scene,middle()));assert.ok(!E.sameMiddle(scene,middle(art('leaves.png',10))));
assert.equal(P.makeMiddlePlan({...scene,middleLayout:{...scene.middleLayout,sprites:[{...plan.sprites[0],w:-1}]}}),null);
const editing=E.makeScene(raw,ground,{editing:true}),next=middle(art('earth.png',20));
const pendingNext=middle(art('grass-decal.png',30));
const mount={hidden:true,replaceChildren(...children){this.children=children}},wait=()=>new Promise(r=>setImmediate(r));
let builds=0,updates=0,visible=false,release,lose;
const ctrl=P.create({mount,notify:()=>{},sameScene:E.sameScene,sameMiddle:E.sameMiddle,setGroundVisible:E.setGroundVisible,setMiddleVisible:E.setMiddleVisible,buildRenderer:async({scene:sc,lost})=>{
 builds++;lose=lost;visible=!sc.middleEditing&&!!sc.middleLayout;
 return {canvas:{},dispose(){visible=false},count:1,textures:1,middleCount:visible?1:0,showMiddle(on){visible=on},replaceMiddle(next,valid){updates++;return new Promise(resolve=>{release=()=>{if(valid()){visible=true;resolve(1)}else resolve(0)}})}};
}});
(async()=>{
 ctrl.setScene(scene);ctrl.setEnabled(true);await wait();assert.equal(builds,1);assert.equal(visible,true);assert.ok(scene.middleNodes[0].attrs.has('data-pixi-middle-hidden'));
 ctrl.setScene(editing);assert.equal(visible,false);assert.ok(!scene.middleNodes[0].attrs.has('data-pixi-middle-hidden'));assert.ok(raw.rows[0].node.attrs.has('data-pixi-ground-hidden'));
 ctrl.setScene(scene);assert.equal(visible,true);assert.equal(updates,0);assert.equal(builds,1);
 ctrl.setScene(editing);ctrl.setScene(next);await wait();assert.equal(updates,1);assert.equal(visible,false);assert.ok(!next.middleNodes[0].attrs.has('data-pixi-middle-hidden'));
 release();await wait();assert.equal(visible,true);assert.ok(next.middleNodes[0].attrs.has('data-pixi-middle-hidden'));assert.equal(builds,1);
 ctrl.setScene(pendingNext);await wait();const stale=release;ctrl.setScene(editing);stale();await wait();assert.equal(visible,false);assert.ok(!pendingNext.middleNodes[0].attrs.has('data-pixi-middle-hidden'));
 ctrl.setScene(pendingNext);await wait();release();await wait();assert.ok(pendingNext.middleNodes[0].attrs.has('data-pixi-middle-hidden'));lose();assert.equal(visible,false);assert.ok(!pendingNext.middleNodes[0].attrs.has('data-pixi-middle-hidden'));assert.ok(!raw.rows[0].node.attrs.has('data-pixi-ground-hidden'));
 // Starting directly in edit mode must build the middle when leaving that layer.
 ctrl.setScene(editing);ctrl.setEnabled(true);await wait();ctrl.setScene(scene);await wait();assert.equal(updates,4);release();await wait();assert.ok(scene.middleNodes[0].attrs.has('data-pixi-middle-hidden'));ctrl.clear();
 // Exercise actual shared rasterMiddle, including clip, source fit and rotation.
 const ops=[];const ctx={scale:(...a)=>ops.push(['scale',...a]),beginPath(){},moveTo(){},lineTo(){},closePath(){},clip:()=>ops.push(['clip']),save(){},restore(){},translate:(...a)=>ops.push(['translate',...a]),rotate:a=>ops.push(['rotate',a]),drawImage:(...a)=>ops.push(['draw',...a])};
 global.document={baseURI:'https://example.test/',createElement(){return {getContext:()=>ctx}}};global.location={origin:'https://example.test'};
 global.Image=class{constructor(){this.naturalWidth=100;this.naturalHeight=50}set src(s){queueMicrotask(()=>this.onload())}};
 const canvas=await P.rasterMiddle(scene,null,plan,1,()=>true);assert.ok(canvas);assert.ok(ops.some(x=>x[0]==='clip'));assert.ok(ops.some(x=>x[0]==='rotate'&&Math.abs(x[1]-Math.PI/3)<1e-10));assert.ok(ops.some(x=>x[0]==='scale'&&x[1]===-1&&x[2]===1));assert.equal(ops.filter(x=>x[0]==='draw').length,1);
 console.log('PASS: shared middle plan and raster, editing SVG restore, same-texture reuse, middle-only replacement, cancel and GPU loss');
})().catch(e=>{console.error(e);process.exitCode=1});
