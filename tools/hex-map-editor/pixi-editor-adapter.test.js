const assert=require('node:assert/strict'),P=require('../../workbench/stage-editor/pixi-ground-renderer.js'),E=require('./pixi-editor-adapter.js');
const point=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const node=()=>({attrs:new Set(),setAttribute(k){this.attrs.add(k)},removeAttribute(k){this.attrs.delete(k)}});
const raw={width:513.4*22+256.7,height:444.583*15+592.777,minX:-256.7,minY:-444.583,cellH:592.777,points:point,night:false,rows:[{x:-256.7,y:-444.583,src:'grass.png',color:'#123456',node:node()},{x:0,y:0,src:'grass.png',color:'#123456',node:node()}]};
const ground={style:{}},scene=E.makeScene(raw,ground),plan=P.makePlan(scene);
assert.equal(plan.assets.size,1);assert.equal(plan.cells.length,2);assert.deepEqual(plan.cells[0].position,[0,0]);assert.ok(Math.abs(plan.cells[1].position[0]/scene.w-256.7/raw.width)<1e-12);
const stageView={origin:k=>[0,0],vertices:()=>point.map(([x,y])=>[x*.12,y*.12])};
const stage=P.makePlan({map:{cols:1,rows:1,cells:{'0,0':'grass'},view:{night:true}},tiles:new Map([['grass',{kind:'ground',image:'grass.png',color:'#123456'}]]),w:80,h:72},stageView);
assert.equal(stage.assets.size,1);assert.equal([...stage.assets.values()][0].night,true);
const mount={hidden:true,replaceChildren(...children){this.children=children}};
const delay=()=>new Promise(r=>setImmediate(r));let builds=0,disposals=0,lose;
const ctrl=P.create({mount,notify:()=>{},sameScene:E.sameScene,setGroundVisible:E.setGroundVisible,buildRenderer:async({lost})=>{builds++;lose=lost;return {canvas:{},dispose:()=>disposals++,count:2,textures:1}}});
(async()=>{
 ctrl.setScene(scene);ctrl.setEnabled(true);assert.ok(raw.rows.every(r=>!r.node.attrs.has('data-pixi-ground-hidden')));await delay();
 assert.equal(builds,1);assert.ok(raw.rows.every(r=>r.node.attrs.has('data-pixi-ground-hidden')));assert.equal(mount.hidden,false);
 const replacement=E.makeScene({...raw,rows:raw.rows.map(r=>({...r,node:node()}))},ground);assert.ok(E.sameScene(scene,replacement));
 ctrl.setScene(replacement);await delay();assert.equal(builds,1);assert.ok(raw.rows.every(r=>!r.node.attrs.has('data-pixi-ground-hidden')));assert.ok(replacement.groundNodes.every(n=>n.attrs.has('data-pixi-ground-hidden')));
 // Context loss after re-binding nodes must restore the latest editing scene.
 lose();assert.equal(disposals,1);assert.equal(mount.hidden,true);assert.ok(replacement.groundNodes.every(n=>!n.attrs.has('data-pixi-ground-hidden')));
 const night=E.makeScene({...raw,night:true},ground);assert.equal(E.sameScene(scene,night),false);
 ctrl.setScene(night);ctrl.setEnabled(true);await delay();assert.equal(builds,2);ctrl.setEnabled(false);assert.ok(raw.rows.every(r=>!r.node.attrs.has('data-pixi-ground-hidden')));
 // A late build after OFF cannot hide any original nodes.
 let release,lateDisposed=0;const late=P.create({mount,notify:()=>{},setGroundVisible:E.setGroundVisible,buildRenderer:()=>new Promise(r=>release=r)});
 late.setScene(scene);late.setEnabled(true);await delay();late.setEnabled(false);release({canvas:{},dispose:()=>lateDisposed++,count:2,textures:1});await delay();
 assert.equal(lateDisposed,1);assert.ok(raw.rows.every(r=>!r.node.attrs.has('data-pixi-ground-hidden')));
 // Identical edits while preparation is running retain the same GPU job.
 let finish,pendingBuilds=0;const loading=P.create({mount,notify:()=>{},sameScene:E.sameScene,setGroundVisible:E.setGroundVisible,buildRenderer:()=>{pendingBuilds++;return new Promise(r=>finish=r)}});
 loading.setScene(scene);loading.setEnabled(true);await delay();loading.setScene(replacement);await delay();assert.equal(pendingBuilds,1);
 finish({canvas:{},dispose(){},count:2,textures:1});await delay();assert.ok(replacement.groundNodes.every(n=>n.attrs.has('data-pixi-ground-hidden')));assert.ok(raw.rows.every(r=>!r.node.attrs.has('data-pixi-ground-hidden')));loading.clear();
 console.log('PASS: shared stage/editor plan, exterior coordinates, texture reuse, node-only rebind, night change, context loss, OFF and stale cancellation')
})().catch(e=>{console.error(e);process.exitCode=1});
