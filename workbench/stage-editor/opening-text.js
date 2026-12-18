/* Original title typography and dust timing, with one cancellable owner. */
(function(root){"use strict";
const lines={prologue:"誇りと信念に生きた者達への、鎮魂のために。",world:"戦乱続くエルノヴァ大陸に、いまだかつてない戦乱が起ころうとしていた。"};
function create({line,button,makeElement=tag=>document.createElement(tag),schedule=setTimeout,unschedule=clearTimeout,onPencil=()=>{}}){
 let job=null;
 function wait(j,ms,fn){const t=schedule(()=>{j.timers.delete(t);if(job===j)fn()},ms);j.timers.add(t)}
 function clear(j){for(const t of j.timers)unschedule(t);j.timers.clear();for(const a of line.getAnimations?.({subtree:true})??[])a.cancel();line.replaceChildren();line.className="";button.hidden=true;onPencil(false)}
 function finish(result){if(!job)return;const j=job;job=null;clear(j);j.resolve(result)}
 function ready(j){j.ready=true;if(j.kind==="prologue")return;button.hidden=false;button.focus?.()}
 function play(kind){if(job)throw Error("序文再生中");if(!Object.hasOwn(lines,kind))throw Error("序文区分不正");
  line.replaceChildren();line.className=kind==="prologue"?"openingPrologue":"openingWorld";button.hidden=true;button.textContent=kind==="prologue"?"":"インターミッションへ";
  return new Promise(resolve=>{const j={kind,resolve,timers:new Set(),ready:false};job=j;const chars=Array.from(lines[kind]);let i=0;
   if(kind==="prologue")onPencil(true);
   function type(){if(i===chars.length){if(kind==="prologue")wait(j,Math.max(0,2000+(chars.length-1)*330-1040),()=>{onPencil(false);ready(j)});else wait(j,750,()=>ready(j));return}
    const ch=chars[i++];if(kind==="prologue"){const span=makeElement("span");span.textContent=ch;span.style.setProperty("--char-index",String(i-1));line.append(span);wait(j,ch==="、"?1200:/[。！？]/.test(ch)?1040:440,type)}else{line.textContent+=ch;wait(j,75,type)}}
   if(kind==="prologue")wait(j,300,type);else type()
  })
 }
 function next(){const j=job;if(!j?.ready)return false;j.ready=false;button.hidden=true;if(j.kind==="world"){line.classList.add("openingWorldFade");wait(j,2400,()=>finish("next"));return true}
  onPencil(false);line.classList.add("openingSand");
  const chars=Array.from(line.querySelectorAll("span"));chars.forEach((span,index)=>{for(const a of span.getAnimations?.()??[])a.cancel();span.style.opacity="1";span.style.position="relative";for(let p=0;p<4;p++){const dust=makeElement("i");dust.className="openingDust";dust.style.left=(25+((index*7+p*13)%65))+"%";dust.style.top=(15+((index*11+p*17)%70))+"%";dust.style.setProperty("--dust-x",(-12-((index+p*5)%24))+"px");dust.style.setProperty("--dust-y",(-8-((index+p*3)%20))+"px");dust.style.setProperty("--char-index",String(index));span.append(dust)}});wait(j,Math.max(1800,chars.length*110+1800),()=>{line.replaceChildren();wait(j,1000,()=>finish("next"))});return true
 }
 return {play,next,skip:()=>finish("skipped"),abort:()=>finish("aborted"),active:()=>!!job}
}
const api={create,lines};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaOpeningText=api
})(typeof globalThis!=="undefined"?globalThis:this);
