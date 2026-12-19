const assert=require("node:assert/strict"),O=require("./opening-text.js");
function fixture(){
 let time=0,id=0;const timers=new Map(),pencil=[];
 class El{constructor(){this.children=[];this.textContent="";this.className="";this.hidden=false;this.style={setProperty(k,v){this[k]=v}};this.classList={add:c=>this.className+=" "+c}}replaceChildren(){this.children=[];this.textContent=""}append(el){this.children.push(el)}querySelectorAll(){return this.children}getAnimations(){const thisEl=this;return [{cancel(){assert(!line.className.includes("openingSand")||thisEl===line)}}]}focus(){}}
 const line=new El(),button=new El(),p=O.create({line,button,makeElement:()=>new El(),schedule:(fn,ms)=>{timers.set(++id,{fn,at:time+ms});return id},unschedule:n=>timers.delete(n),onPencil:on=>pencil.push(on)});
 function advance(){let n=0;while(timers.size){if(++n>10000)throw Error("timer loop");const [k,t]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];timers.delete(k);time=t.at;t.fn()}}
 return {p,line,button,pencil,timers,advance};
}
(async()=>{
 const a=fixture(),done=a.p.play("prologue");assert.equal(a.p.next(),false);assert.equal(a.button.hidden,true);a.advance();assert.equal(a.line.children.map(x=>x.textContent).join(""),O.lines.prologue);assert.equal(a.button.hidden,true);assert.equal(a.pencil[0],true);assert.equal(a.pencil.at(-1),false);assert.equal(a.p.next(),true);assert.equal(a.line.children[0].children.length,4);assert.equal(a.line.children[0].style["--sand-delay"],"0ms");
 assert.equal(a.line.children.at(-1).style["--sand-delay"],"1050ms");
 assert.equal(a.line.children.at(-1).style["--sand-duration"],"850ms");
 assert.match(a.line.className,/openingSand/);assert.equal(a.p.next(),false);a.advance();assert.equal(await done,"next");assert.equal(a.line.children.length,0);assert.equal(a.timers.size,0);
 const b=fixture(),skip=b.p.play("prologue");b.p.skip();assert.equal(await skip,"skipped");assert.equal(b.timers.size,0);assert.equal(b.pencil.at(-1),false);b.advance();assert.equal(b.line.children.length,0);
 const c=fixture(),abort=c.p.play("prologue");c.advance();c.p.next();c.p.abort();assert.equal(await abort,"aborted");assert.equal(c.timers.size,0);const world=c.p.play("world");c.advance();assert.equal(c.line.textContent,O.lines.world);assert.equal(c.p.next(),true);c.advance();assert.equal(await world,"next");assert.equal(c.timers.size,0);console.log("opening text PASS: typing, dust, skip, abort, replay, post-MV");
})().catch(e=>{console.error(e);process.exitCode=1});
