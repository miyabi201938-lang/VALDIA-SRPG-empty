const {create}=require("./runtime.js"),assert=require("node:assert/strict");
const layer=()=>({style:{},removeAttribute(k){delete this[k]}});
const layers=[layer(),layer()],scene={name:"test",clips:[{src:"opening-mv/test.png",ms:50,fade:0,zoom:2,x:5,y:-3}]},d={version:1,scenes:[scene]};
async function run(){
 let loaded=[],status=[];const p=create({baseUrl:"https://example.invalid/valdia/",layers,loadImage:async s=>loaded.push(s),frame:async()=>{},onStatus:s=>status.push(s)});
 assert.equal(p.validate(d,{requireClips:true}),d);assert.throws(()=>p.validate({version:1,scenes:[{name:"empty",clips:[]}]},{requireClips:true}));assert.throws(()=>p.url("https://other.invalid/x.png"));
 assert.equal(await p.play(d.scenes),"completed");assert.equal(loaded.length,1);assert.equal(status.length,1);assert.equal(layers[1].style.transform,"translate(5%,-3%) scale(2)");
 const long={...scene,clips:[{...scene.clips[0],ms:600000}]};const playing=p.play([long]);setTimeout(()=>p.skip(),10);assert.equal(await playing,"skipped");assert.equal(layers.every(x=>!x.src),true);
 let release;const slow=create({baseUrl:"https://example.invalid/valdia/",layers,loadImage:()=>new Promise(r=>release=r),frame:async()=>{}});const pending=slow.play([scene]);await Promise.resolve();slow.skip();assert.equal(await pending,"skipped");release?.();await Promise.resolve();assert.equal(layers.every(x=>!x.src),true);
 const fail=create({baseUrl:"https://example.invalid/valdia/",layers,loadImage:async()=>{throw Error("missing")},frame:async()=>{}});await assert.rejects(()=>fail.play([scene]),/missing/);
 const soundtrack={src:"music/鉄と灰.mp3",volume:.7,loop:false},events=[];
 const withMusic=create({baseUrl:"https://example.invalid/valdia/",layers,loadImage:async()=>{},frame:async()=>{},onMusic:m=>events.push(m)});
 assert.equal(withMusic.validate({...d,bgm:soundtrack}).bgm,soundtrack);
 for(const src of ["https://example.invalid/valdia/music/a.mp3","../a.mp3","music/a.png","data:audio/mp3;base64,AA","music/a.mp3?x=1"])assert.throws(()=>withMusic.bgm({...soundtrack,src}));
 assert.throws(()=>withMusic.bgm({...soundtrack,volume:2}));assert.throws(()=>withMusic.bgm({...soundtrack,loop:1}));
 assert.equal(await withMusic.play([scene],{bgm:soundtrack}),"completed");assert.equal(events.length,2);assert.equal(events[0].volume,.7);assert.equal(events[1],null);
 events.length=0;const musicLong=withMusic.play([long],{bgm:soundtrack});await new Promise(r=>setTimeout(r,15));withMusic.skip();assert.equal(await musicLong,"skipped");assert.equal(events.length,2);assert.equal(events[1],null);
 events.length=0;await withMusic.play([scene]);assert.equal(events.length,0);
 const badMusic=create({baseUrl:"https://example.invalid/valdia/",layers,loadImage:async()=>{throw Error("missing")},onMusic:m=>events.push(m)});await assert.rejects(()=>badMusic.play([scene],{bgm:soundtrack}),/missing/);assert.equal(events.length,0);
 assert.equal(await p.play([scene]),"completed");console.log("movie runtime PASS: validation, rendering, skip, pending load, error, replay");
}
run().catch(e=>{console.error(e);process.exitCode=1});
