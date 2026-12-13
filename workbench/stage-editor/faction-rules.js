// Independent multi-faction rules. No automatic activation in legacy battle hosts.
(function(root){
"use strict";
const need=(v,m)=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x)),id=x=>typeof x==="string"&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(x)&&!["constructor","prototype","__proto__"].includes(x);
const relations=["hostile","friendly","neutral"],pair=(a,b)=>[a,b].sort().join("/");
function create(raw){
 need(raw?.version===1&&Array.isArray(raw.factions)&&raw.factions.length>=2&&raw.factions.length<=12&&Array.isArray(raw.relations)&&Array.isArray(raw.turnOrder),"陣営設定不正");
 const cfg=clone(raw),byId=new Map();
 for(const f of cfg.factions){need(f&&id(f.id)&&!byId.has(f.id)&&typeof f.name==="string"&&f.name.trim()&&f.name.length<=80&&["player","ai"].includes(f.control),"陣営定義不正");byId.set(f.id,f)}
 const players=cfg.factions.filter(f=>f.control==="player");need(players.length===1,"操作陣営は1つ");const player=players[0].id;
 need(cfg.turnOrder.length===byId.size&&new Set(cfg.turnOrder).size===byId.size&&cfg.turnOrder.every(x=>byId.has(x))&&cfg.turnOrder[0]===player,"陣営ターン順不正");
 const table=new Map();
 for(const r of cfg.relations){need(r&&byId.has(r.a)&&byId.has(r.b)&&r.a!==r.b&&relations.includes(r.relation),"陣営関係不正");const k=pair(r.a,r.b);need(!table.has(k),"陣営関係重複");table.set(k,r.relation)}
 need(table.size===byId.size*(byId.size-1)/2,"全陣営の組合せを設定してください");
 const checkFaction=x=>{need(byId.has(x),"未登録陣営: "+x);return x};
 const faction=u=>checkFaction(u?.factionId);
 const relation=(a,b)=>{checkFaction(a);checkFaction(b);return a===b?"friendly":table.get(pair(a,b))};
 const areHostile=(a,b)=>relation(faction(a),faction(b))==="hostile";
 const areFriendly=(a,b)=>relation(faction(a),faction(b))==="friendly";
 const playerControlled=u=>faction(u)===player;
 const persistent=u=>playerControlled(u)&&u.persistent===true;
 const alive=u=>Number.isFinite(u.hp)&&u.hp>0;
 function setRelation(a,b,value){checkFaction(a);checkFaction(b);need(a!==b&&relations.includes(value),"陣営関係変更不正");table.set(pair(a,b),value)}
 function targets(actor,units){return units.filter(u=>alive(u)&&u.id!==actor.id&&areHostile(actor,u))}
 function supporters(actor,units){return units.filter(u=>alive(u)&&u.id!==actor.id&&areFriendly(actor,u))}
 function phases(units){return cfg.turnOrder.filter(f=>units.some(u=>alive(u)&&faction(u)===f))}
 function defeatedPlayer(units){return !units.some(u=>alive(u)&&playerControlled(u))}
 function defeatedFaction(f,units,pending=[]){checkFaction(f);return !pending.includes(f)&&!units.some(u=>alive(u)&&faction(u)===f)}
 function defeatedHostiles(units,pending=[]){return cfg.factions.filter(f=>relation(player,f.id)==="hostile").every(f=>defeatedFaction(f.id,units,pending))}
 function snapshot(){return {version:1,relations:cfg.relations.map(r=>({a:r.a,b:r.b,relation:relation(r.a,r.b)}))}}
 function restore(s){need(s?.version===1&&Array.isArray(s.relations)&&s.relations.length===table.size,"陣営履歴不正");const next=new Map();for(const r of s.relations){checkFaction(r.a);checkFaction(r.b);const k=pair(r.a,r.b);need(r.a!==r.b&&table.has(k)&&!next.has(k)&&relations.includes(r.relation),"陣営履歴不正");next.set(k,r.relation)}for(const [k,v] of next)table.set(k,v)}
 return {player,relation,areHostile,areFriendly,playerControlled,persistent,setRelation,targets,supporters,phases,defeatedPlayer,defeatedFaction,defeatedHostiles,snapshot,restore};
}
const api={create};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaFactionRules=api;
})(typeof globalThis!=="undefined"?globalThis:this);
