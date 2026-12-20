/* Deterministic placement phase. Pure, shared by authoring and game preview. */
(function(root){"use strict";
 const valid=v=>v==="sync"||v==="random";
 function normalize(input){const out={};if(input&&typeof input==="object"&&!Array.isArray(input))for(const [k,v] of Object.entries(input))if(/^[a-zA-Z0-9-]{1,160}$/.test(k)&&valid(v))out[k]=v;return out}
 function mode(tile,overrides){if(tile?.connection)return "sync";const v=overrides&&Object.hasOwn(overrides,tile?.id)?overrides[tile.id]:tile?.animationMode;return valid(v)?v:tile?.type==="water"||tile?.type==="river"?"sync":"random"}
 function fraction(id,c,r){let n=2166136261;for(const ch of String(id??"")+"|"+c+"|"+r){n=Math.imul(n^ch.charCodeAt(0),16777619)}n^=n>>>16;n=Math.imul(n,0x85ebca6b);n^=n>>>13;n=Math.imul(n,0xc2b2ae35);n^=n>>>16;return (n>>>0)/4294967296}
 function phase(tile,c,r,period,extraPct=0,overrides=null){const n=mode(tile,overrides)==="sync"?0:fraction(tile?.id,c,r)*period;const x=n+(Number.isFinite(extraPct)?extraPct:0)*period/100;return ((x%period)+period)%period}
 // One two-frame rule for both map views. Cache source readiness only within
 // a tick so asynchronous loads and night texture replacements stay observable.
 function frameMs(value){return Math.max(200,Math.min(5000,Number(value)||800))}
 function frameIndex(a,elapsed,ready,enabled=true){return enabled&&ready&&Math.floor((elapsed+a.phase)/a.ms)%2?1:0}
 function createFramePass(elapsed,enabled,ready){const sources=new Map();return a=>{
  if(!enabled)return 0;
  if(!sources.has(a.second))sources.set(a.second,!!ready(a.second));
  return frameIndex(a,elapsed,sources.get(a.second),true)
 }}
 function glowSpec(t,phase,firefly=false){
  const radius=Math.max(.5,Math.min(3,Number(t.glowRadius)||1.35)),intensity=Math.max(.1,Math.min(1,Number(t.glowIntensity)||.72));
  return {radius,intensity,animation:{attributeName:"opacity",values:(firefly?[intensity*.12,intensity,intensity*.12]:[intensity*.78,intensity,intensity*.86,intensity*.96,intensity*.78]).join(";"),dur:firefly?"3s":"2.6s",begin:-phase/1000+"s",repeatCount:"indefinite"}}
 }
 // Conservative extent outside the rotated artwork. Includes the editor's
 // ellipse filter region (220% x 260%); firefly dots also fit this envelope.
 function glowPadding(t,w,h,blur=false){
  if(!t?.lightSource)return 0;
  const radius=glowSpec(t,0).radius;
  return Math.max(w,h,w*radius*(blur?2.2:1),h*.68*radius*(blur?2.6:1))+(blur?2:0)
 }
 const api={valid,normalize,mode,fraction,phase,frameMs,frameIndex,createFramePass,glowSpec,glowPadding};if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaAnimationPhase=api;
})(globalThis);
