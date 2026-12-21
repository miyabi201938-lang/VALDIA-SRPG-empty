const A=require("node:assert/strict"),B=require("../battle-presentation-editor/engine"),E=require("../battle-presentation-editor/motion-integration").create(),Q=require("./quick-motion"),R=require("./reaction-fx"),C=require("../battle-media/composer"),Catalog=require("../battle-media/catalog");
for(const engine of [B,E])for(const side of ["ally","enemy"])for(const outcome of ["guard","hit","miss","critical"]){
 let scene=engine.normalize(engine.example());if(scene.motion){scene.motion.enabled=true;scene.motion.range=1}
 scene.strikes=[{actor:side==="ally"?"enemy":"ally",outcome,style:"melee",damage:outcome==="miss"?0:1,spCost:0}];
 const c=engine.compile(scene),s=c.segments[0],at=engine.evaluate(c,s.impact+0.001),middle=engine.evaluate(c,s.impact+(s.weaponMotion?s.weaponMotion.reaction/1000:s.timing.impact)*.5);
 if(outcome==="guard"){A.equal(at.units[side].x,s.positions.start[side]);A.equal(middle.units[side].x,s.positions.start[side]);A.equal(middle.camera.shake,0);A.equal(middle.camera.zoom,1);A.equal(middle.units[side].pose,"guard")}
 else A.ok(Math.abs(middle.units[side].x-s.positions.start[side])>.01);
 const settings={effect:"ring",sound:"none"};scene.reactionMedia.guard=settings;const restored=engine.normalize(JSON.parse(JSON.stringify(scene)));A.deepEqual(restored.reactionMedia.guard,settings);A.deepEqual(engine.compile(restored).final,c.final);
}
const scene=E.normalize(E.example());scene.strikes=Q.reactionTrial(scene.units,"ally","guard");scene.motion.enabled=true;scene.motion.range=1;
const index=Catalog.empty();index.entries=[{id:"metal",name:"Metal",type:"se",weapon:"common",cue:"guard",path:"assets/battle-library/se/metal.ogg",durationMs:140},{id:"spark",name:"Spark",type:"effect",weapon:"common",cue:"guard",frames:[{path:"assets/battle-library/effects/spark.png",width:64,height:64,hasAlpha:true,ms:100}]}];
const composer=C.create(index);let c=E.compile(scene);let event=composer.compile(c).events.find(e=>e.kind==="guard");A.equal(R.resolve("guard",scene.reactionMedia.guard,event).effect,"shared");A.equal(R.resolve("guard",scene.reactionMedia.guard,event).sound,"url");
A.deepEqual(R.resolve("guard"),{effect:"spark",sound:"metal",url:""});
scene.reactionMedia.guard={effect:"none",sound:"none"};c=E.compile(scene);A.equal(composer.compile(c).events.find(e=>e.kind==="guard"),undefined);
A.deepEqual(R.resolve("guard",scene.reactionMedia.guard,event,"custom.ogg"),{effect:"none",sound:"none",url:""});
for(const kind of ["metal","heavy","swing","sharp"]){const w=R.waveform(kind);A.ok(w.length>1000&&w.some(v=>Math.abs(v)>.02)&&w.every(Number.isFinite)&&w.every(v=>Math.abs(v)<1))}
console.log("guard planted both sides/manual+motion; damage unchanged; scene settings roundtrip; shared/none/synthetic fallback; sound samples PASS");
