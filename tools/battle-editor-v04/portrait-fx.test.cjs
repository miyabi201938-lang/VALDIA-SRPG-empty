const A=require("node:assert/strict"),B=require("../battle-presentation-editor/engine"),M=require("../battle-presentation-editor/motion-integration"),F=require("./portrait-fx"),Bundle=require("./production-bundle"),Pack=require("./frame-pack");
(async()=>{
 const E=M.create(),old=E.example(),baseline=E.compile(old);
 A.equal(Object.hasOwn(E.normalize(old),"portraitFx"),false);
 const scene=E.normalize(old),set=B.normalizePortraitFx();set.ally={...set.ally,mode:"auto",sta:2,maxSta:10,light:"auto"};set.enemy={...set.enemy,mode:"manual",wound:60,sweat:25,dirt:15,light:"cool",offsetX:-5,offsetY:4,scale:.9,mirror:true};scene.portraitFx=set;
 const c=E.compile(scene);A.deepEqual(c.final,baseline.final);A.equal(c.duration,baseline.duration);A.deepEqual(c.segments,baseline.segments);
 const first=F.evaluate(set.ally,c.scene,c.segments,0,"ally");
 A.equal(first.wound,0);A.ok(first.sweat>50&&first.dirt>20);A.equal(first.light,"normal");
 const healthy=F.evaluate({...set.ally,sta:10},c.scene,c.segments,0,"ally");A.equal(healthy.sweat,0);A.equal(healthy.dirt,0);
 const after=F.evaluate(set.ally,c.scene,c.segments,c.duration,"ally");A.ok(after.wound>0);A.ok(after.dirt>=first.dirt);
 A.equal(F.evaluate(set.ally,c.scene,c.segments,0,"ally").wound,0); // rewind deterministically
 const miss={target:"ally",impact:1,before:{hp:{ally:30}},after:{hp:{ally:30}}};A.equal(F.evaluate(set.ally,c.scene,[miss],1,"ally").wound,0);
 A.equal(F.evaluate({...set.ally,wound:100},c.scene,[],0,"ally").wound,100);
 const manual=F.evaluate(set.enemy,c.scene,c.segments,c.duration,"enemy");A.deepEqual([manual.wound,manual.sweat,manual.dirt,manual.light,manual.offsetX,manual.mirror],[60,25,15,"cool",-5,true]);
 A.equal(F.evaluate(set.ally,{...c.scene,night:true},[],0,"ally").light,"night");
 A.equal(F.evaluate(set.ally,{...c.scene,night:true,environment:{fire:{intensity:50}}},[],0,"ally").light,"fire");
 A.throws(()=>B.normalizePortraitFx({ally:{sta:11,maxSta:10}}),/STA/);A.throws(()=>B.normalizePortraitFx({ally:{wound:101}}),/傷/);A.throws(()=>B.normalizePortraitFx({ally:{light:"bad"}}),/種類/);
 A.deepEqual(E.normalize(JSON.parse(JSON.stringify(c.scene))).portraitFx,set);
 const bundle=await Bundle.write(c.scene,{poses:{}},M.emptySpeech(),E.normalize,M.normalizeSpeech,Pack);
 const rr=await Bundle.read(bundle,E.normalize,M.normalizeSpeech,Pack,()=>{});A.deepEqual(rr.scene.portraitFx,set);
 // The renderer draws each independent pass over an image, clips it to image alpha and avoids a redundant redraw.
 const ops=[],grad={addColorStop(){}},ctx=new Proxy({globalCompositeOperation:"source-over"},{get(o,k){if(k==="createRadialGradient"||k==="createLinearGradient")return()=>grad;if(k in o)return o[k];return(...args)=>ops.push([k,...args])},set(o,k,v){o[k]=v;ops.push([k,v]);return true}});
 const canvas={width:256,height:256,hidden:true,getContext:()=>ctx},img={hidden:false,complete:true,naturalWidth:1254,naturalHeight:1254,currentSrc:"blob:face"};
 F.paint(canvas,img,manual);A.equal(canvas.hidden,false);A.ok(ops.some(o=>o[0]==="globalCompositeOperation"&&o[1]==="destination-in"));A.ok(ops.some(o=>o[0]==="drawImage"));A.equal(ctx.globalCompositeOperation,"source-over");const count=ops.length;F.paint(canvas,img,manual);A.equal(ops.length,count);img.hidden=true;F.paint(canvas,img,manual);A.equal(canvas.hidden,true);
 console.log("portrait FX: independent marks/light, auto STA/positive damage/rewind, side isolation, JSON/bundle, no combat change, canvas clipping/cache PASS");
})().catch(e=>{console.error(e);process.exit(1)});
