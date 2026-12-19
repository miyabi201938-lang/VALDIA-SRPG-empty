/* Deterministic placement phase. Pure, shared by authoring and game preview. */
(function(root){"use strict";
 const valid=v=>v==="sync"||v==="random";
 function normalize(input){const out={};if(input&&typeof input==="object"&&!Array.isArray(input))for(const [k,v] of Object.entries(input))if(/^[a-zA-Z0-9-]{1,160}$/.test(k)&&valid(v))out[k]=v;return out}
 function mode(tile,overrides){if(tile?.connection)return "sync";const v=overrides&&Object.hasOwn(overrides,tile?.id)?overrides[tile.id]:tile?.animationMode;return valid(v)?v:tile?.type==="water"||tile?.type==="river"?"sync":"random"}
 function fraction(id,c,r){let n=2166136261;for(const ch of String(id??"")+"|"+c+"|"+r){n=Math.imul(n^ch.charCodeAt(0),16777619)}n^=n>>>16;n=Math.imul(n,0x85ebca6b);n^=n>>>13;n=Math.imul(n,0xc2b2ae35);n^=n>>>16;return (n>>>0)/4294967296}
 function phase(tile,c,r,period,extraPct=0,overrides=null){const n=mode(tile,overrides)==="sync"?0:fraction(tile?.id,c,r)*period;const x=n+(Number.isFinite(extraPct)?extraPct:0)*period/100;return ((x%period)+period)%period}
 const api={valid,normalize,mode,fraction,phase};if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaAnimationPhase=api;
})(globalThis);
