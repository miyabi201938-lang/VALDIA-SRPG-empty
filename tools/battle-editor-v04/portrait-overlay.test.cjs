const A=require('node:assert/strict'),P=require('./speech-portraits'),F=require('./portrait-fx');
const png=name=>Object.assign(new Blob([new Uint8Array([137,80,78,71,13,10,26,10])],{type:'image/png'}),{name});
(async()=>{
 const files=['wound','sweat','dirt'].map(k=>png('mira-overlay-'+k+'.png'));
 const rows=P.overlayAssignments(files,'mira','');
 A.deepEqual(rows.map(r=>r.key),['mira/wound','mira/sweat','mira/dirt']);
 await P.validate(rows,async()=>({width:1254,height:1254}));
 A.throws(()=>P.overlayAssignments(files,'lucas-ritter',''),/別人物/);
 A.throws(()=>P.overlayAssignments([files[0],files[0]],'mira',''),/同じ/);
 A.throws(()=>P.overlayAssignments([files[0]],'mira','dirt'),/異なります/);
 A.equal(P.overlayAssignments([png('custom.png')],'mira','dirt')[0].key,'mira/dirt');
 const ops=[];let alpha=1;const stack=[];const ctx=new Proxy({globalCompositeOperation:'source-over',save(){stack.push(alpha)},restore(){alpha=stack.pop()},drawImage(img,...args){ops.push(['draw',img.src,alpha,...args])},get globalAlpha(){return alpha},set globalAlpha(n){alpha=n}},{get(o,k){if(k in o)return o[k];if(k==='createRadialGradient'||k==='createLinearGradient')return()=>({addColorStop(){}});return(...a)=>ops.push([k,...a])}});
 const img=src=>({src,complete:true,naturalWidth:1254,naturalHeight:1254,hidden:false});
 const base=img('base'),layers={wound:img('w'),sweat:img('s'),dirt:img('d')},canvas={width:256,height:256,getContext:()=>ctx};
 const config={wound:35,sweat:65,dirt:100,light:'normal',lightStrength:0,offsetX:0,offsetY:0,scale:1,mirror:false};
 F.paint(canvas,base,config,layers);A.deepEqual(ops.filter(o=>o[0]==='draw').map(o=>o.slice(1,3)),[['d',1],['w',.35],['s',.65],['base',1]]);A.ok(!ops.some(o=>o[0]==='stroke'||o[0]==='fillRect'));const count=ops.length;F.paint(canvas,base,config,layers);A.equal(ops.length,count);
 ops.length=0;F.paint(canvas,base,config,{wound:layers.wound});A.ok(ops.some(o=>o[0]==='fillRect'));A.ok(ops.some(o=>o[0]==='draw'&&o[1]==='w'));A.ok(!ops.some(o=>o[0]==='draw'&&o[1]==='s'));
 ops.length=0;F.paint(canvas,base,{...config,wound:0,sweat:0,dirt:0},layers);A.deepEqual(ops.filter(o=>o[0]==='draw').map(o=>o[1]),['base']);
 const all=P.overlaySlots.map(k=>png('mira-overlay-'+k+'.png'));
 A.equal(P.overlayAssignments(all,'mira','').length,9);
 A.equal(P.overlayAssignments([png('mira-overlay-wound-light.png')],'mira','')[0].key,'mira/wound');
 A.throws(()=>P.overlayAssignments([files[0],png('mira-overlay-wound-light.png')],'mira',''),/同じ/);
 A.throws(()=>P.overlayAssignments([png('mira-overlay-wound-heavy.png')],'mira','wound-medium'),/異なります/);
 const graded={wound:img('light'),'wound-medium':img('medium'),'wound-heavy':img('heavy')};
 for(const [strength,expected,expectedAlpha] of [[0,null,null],[1,'light',1/35],[35,'light',1],[36,'medium',1],[65,'medium',1],[66,'heavy',1],[100,'heavy',1]]){
  ops.length=0;F.paint(canvas,base,{...config,wound:strength,dirt:0,sweat:0},graded);
  const drawn=ops.filter(o=>o[0]==='draw'&&o[1]!=='base');A.equal(drawn.length,expected?1:0);if(expected){A.equal(drawn[0][1],expected);A.ok(Math.abs(drawn[0][2]-expectedAlpha)<1e-9)}
 }
 ops.length=0;F.paint(canvas,base,{...config,wound:100,dirt:0,sweat:0},{wound:graded.wound,'wound-medium':graded['wound-medium']});A.ok(ops.some(o=>o[0]==='draw'&&o[1]==='medium'));
 ops.length=0;F.paint(canvas,base,{...config,wound:35,dirt:0,sweat:0},{'wound-heavy':graded['wound-heavy']});A.ok(!ops.some(o=>o[0]==='draw'&&o[1]==='heavy'));A.ok(ops.some(o=>o[0]==='stroke'));
 console.log('portrait overlay tiers: 9 slots, legacy light alias, threshold edges, missing tier fallback PASS');
 console.log('portrait overlay: 3 PNG assignments, wrong person/duplicate, alpha strength, order, missing-layer fallback, cache and zero PASS');
})().catch(e=>{console.error(e);process.exit(1)});
