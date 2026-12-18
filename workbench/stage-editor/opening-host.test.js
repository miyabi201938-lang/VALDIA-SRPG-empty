const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"opening-host.js"),"utf8"),integration=fs.readFileSync(path.join(__dirname,"integration-preview.js"),"utf8");
function fixture({fail=false,slow=false,logo=false}={}){
 const calls=[],music=[],created=[];
 class Node{constructor(tag){this.tag=tag;this.style={setProperty(){}};this.classList={add(){},remove(){}};this.children=[];this.complete=!slow;this.naturalWidth=fail?0:100;this.nodes={};this.removed=false;this.listeners={}}
 set src(v){this._src=v;calls.push(v);if(fail)queueMicrotask(()=>{this.onerror?.();this.listeners.error?.()})}get src(){return this._src}
 querySelector(id){return this.nodes[id]??(this.nodes[id]=new Node("img"))}append(...x){this.children.push(...x)}appendChild(x){this.append(x)}replaceChildren(...x){this.children=x}remove(){this.removed=true}cloneNode(){return new Node(this.tag)}addEventListener(k,f){this.listeners[k]=f}removeEventListener(k){delete this.listeners[k]}}
 const mount=new Node("mount"),document={createElement:t=>{const n=new Node(t);created.push(n);return n}},scenes={marching:{footHold:"foot.gif",animation:"march.gif",footHoldMs:0,animationToNextMs:0,fadeMs:0},swordClash:{faceDuelImage:"face.png",frames:["sword.png"],order:[1],faceZoom:{peelMs:0,betweenPeelMs:0,displayMs:0}}};
 const gif=Uint8Array.from([71,73,70,56,57,97,1,0,1,0,0,0,0,59]);
 const fetch=async()=>({ok:true,arrayBuffer:async()=>gif.buffer});
 const context={document,URL,AbortController,Blob,fetch,setTimeout,clearTimeout,Promise,ValdiaOpeningScenes:scenes,ValdiaMvPlayer:{playFrameSequence:async()=>calls.push("sword-player")},ValdiaArcherVolley:{play:async()=>calls.push("archer-player")}};vm.runInNewContext(src,context);return {p:context.ValdiaOpeningHost.create({mount,baseUrl:"https://example.invalid/game/",onMusic:s=>music.push(s),logoPath:logo?"logo.png":null,logoHoldMs:0}),calls,music,created};
}
(async()=>{const a=fixture();assert.equal(await a.p.play(),"completed");assert.ok(a.calls.includes("sword-player")&&a.calls.includes("archer-player"));assert.deepEqual(a.music,["opening",null]);assert.equal(a.created[0].removed,true);
 const logo=fixture({logo:true});assert.equal(await logo.p.play(),"completed");assert.ok(logo.calls.at(-1).endsWith("logo.png"));assert.ok(logo.calls.indexOf("archer-player")<logo.calls.length-1);
 const b=fixture({slow:true});const job=b.p.play();b.p.skip();assert.equal(await job,"skipped");assert.deepEqual(b.music,[null]);assert.equal(b.created[0].removed,true);
 const c=fixture({slow:true});const abort=c.p.play();c.p.abort();assert.equal(await abort,"aborted");assert.equal(c.created[0].removed,true);
 const d=fixture({fail:true});await assert.rejects(()=>d.p.play(),/読込失敗/);assert.equal(d.created[0].removed,true);
 const start=integration.indexOf("async function openStoryChapter("),end=integration.indexOf("async function storyNext",start),flow=integration.slice(start,end);const opening=flow.indexOf('mode==="new"&&!quick&&!await playOpening()'),open=flow.indexOf("await openAuthored(");assert.ok(opening>=0&&open>opening);assert.ok(flow.includes('resume:mode==="resume"'));assert.ok(flow.includes('演出中に保存が変更されました'));assert.ok(!integration.includes('openingText("world")'));assert.ok(flow.indexOf('await runChapterScene("before")')<flow.indexOf('storyScreen="battle";'));console.log("opening host PASS: natural completion, skip, abort, failure, pre-save ordering");
})().catch(e=>{console.error(e);process.exitCode=1});
