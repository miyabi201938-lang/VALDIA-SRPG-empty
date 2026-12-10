// 作業中／未採用／公開機能から未接続
// Pure terrain resolution and weighted movement; no DOM or image dependencies.
(function(root){
"use strict";
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const keys=["moveCost","canEnter","blocksMovement","defenseBonus","defensePercent","avoidBonus","hitBonus","elevation","blocksVision"];
const defaults={moveCost:1,canEnter:true,blocksMovement:false,defenseBonus:0,defensePercent:0,avoidBonus:0,hitBonus:0,elevation:0,blocksVision:false};
function validate(p){
 if(!p||typeof p!=="object"||Array.isArray(p))throw Error("Invalid terrain effect");
 for(const k of keys)if(own(p,k)){
  const v=p[k];
  if(typeof defaults[k]==="boolean"?typeof v!=="boolean":!Number.isSafeInteger(v)||(k==="moveCost"&&v<1)||(k==="defensePercent"&&(v< -100||v>100)))throw Error("Invalid "+k);
 }
 for(const k of ["movementCosts","canEnterByClass"])if(own(p,k)){
  if(!p[k]||typeof p[k]!=="object"||Array.isArray(p[k]))throw Error("Invalid "+k);
  for(const v of Object.values(p[k]))if(k==="movementCosts"?(!Number.isSafeInteger(v)||v<1):typeof v!=="boolean")throw Error("Invalid "+k);
 }
 if(own(p,"classEffects")){
  const fields=["defensePercent","avoidBonus","hitBonus"];
  if(!p.classEffects||typeof p.classEffects!=="object"||Array.isArray(p.classEffects))throw Error("Invalid classEffects");
  for(const value of Object.values(p.classEffects)){
   if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(k=>!fields.includes(k)))throw Error("Invalid class effect");
   validate(value);
  }
 }
 return p;
}
function resolve({ground=null,middle=[],objects=[],override=null}={},definitions={},movementClassId="infantry"){
 const result={...defaults}, source={}, conflicts=[], warnings=[];
 let costs=Object.create(null), entries=Object.create(null);
 const apply=(p,label)=>{
  validate(p);
  // Resolve the selected class within each layer, not after cell overrides.
  const cls=p.classEffects&&own(p.classEffects,movementClassId)?p.classEffects[movementClassId]:{};
  p={...p,...cls};
  // An old fixed DEF override replaces percentage rather than stacking it.
  if(own(p,"defenseBonus")&&!own(p,"defensePercent"))p.defensePercent=0;
  if(own(p,"defensePercent")&&!own(p,"defenseBonus"))p.defenseBonus=0;
  for(const k of keys)if(own(p,k)){
   if(own(source,k)&&result[k]!==p[k])conflicts.push({field:k,previous:source[k],next:label});
   result[k]=p[k];source[k]=label;
  }
  if(own(p,"moveCost"))costs=Object.create(null);
  if(own(p,"canEnter"))entries=Object.create(null);
  if(own(p,"movementCosts"))Object.assign(costs,p.movementCosts);
  if(own(p,"canEnterByClass"))Object.assign(entries,p.canEnterByClass);
 };
 const applyId=(id,label)=>{
  if(id===null||id===undefined)return;
  if(typeof id!=="string"||!own(definitions,id)) {warnings.push("Unknown effect: "+id);return;}
  apply(definitions[id],label+":"+id);
 };
 applyId(ground,"ground");
 middle.forEach((id,i)=>applyId(id,"middle["+i+"]"));
 objects.forEach((id,i)=>applyId(id,"object["+i+"]"));
 if(override!==null)apply(override,"cell");
 if(own(costs,movementClassId))result.moveCost=costs[movementClassId];
 if(own(entries,movementClassId))result.canEnter=entries[movementClassId];
 result.canEnter=result.canEnter&&!result.blocksMovement&&warnings.length===0;
 return {...result,source,conflicts,warnings};
}
function resolveAssets(cell,bindings,definitions,movementClassId){
 const warnings=[];
 const lookup=id=>{
  if(id==null)return null;
  if(!own(bindings,id)){warnings.push("Unmapped asset: "+id);return null;}
  return bindings[id];
 };
 const r=resolve({ground:lookup(cell.ground),middle:(cell.middle||[]).map(lookup),objects:(cell.objects||[]).map(lookup),override:cell.override??null},definitions,movementClassId);
 r.warnings.push(...warnings);
 if(warnings.length)r.canEnter=false;
 return r;
}
// Stage-scoped cache: callers explicitly invalidate on map edits; rule changes reset all.
function createCache({getCell,bindings,definitions}){
 if(typeof getCell!=="function")throw Error("Missing getCell");
 const cache=new Map();
 let hits=0,misses=0;
 const snapshot=o=>JSON.parse(JSON.stringify(o));
 let b=snapshot(bindings),d=snapshot(definitions);
 function get(cellId,movementClassId="infantry"){
  let row=cache.get(cellId);
  if(row?.has(movementClassId)){hits++;return row.get(movementClassId);}
  misses++;
  const cell=getCell(cellId);
  if(!cell)return null;
  const result=resolveAssets(cell,b,d,movementClassId);
  // Immutable results prevent accidental corruption by AI or UI.
  Object.freeze(result.source);
  result.conflicts.forEach(Object.freeze);
  Object.freeze(result.conflicts);Object.freeze(result.warnings);Object.freeze(result);
  if(!row){row=new Map();cache.set(cellId,row);}
  row.set(movementClassId,result);return result;
 }
 function replaceRules(nextBindings,nextDefinitions){
  const nb=snapshot(nextBindings),nd=snapshot(nextDefinitions);
  b=nb;d=nd;cache.clear();
 }
 return {get,invalidate:id=>cache.delete(id),clear:()=>cache.clear(),replaceRules,
  stats:()=>({hits,misses,cells:cache.size,entries:[...cache.values()].reduce((n,row)=>n+row.size,0)})};
}
// Stable minimum heap preserves discovery order on equal costs.
function createQueue(){
 const a=[];let seq=0;
 const before=(x,y)=>x[1]<y[1]||(x[1]===y[1]&&x[2]<y[2]);
 return {get length(){return a.length;},push(pair){
  const x=[pair[0],pair[1],seq++];let i=a.length;a.push(x);
  while(i>0){const p=(i-1)>>1;if(!before(x,a[p]))break;a[i]=a[p];i=p;}a[i]=x;
 },pop(){
  const top=a[0],x=a.pop();if(a.length){let i=0;while(i*2+1<a.length){
   let j=i*2+1;if(j+1<a.length&&before(a[j+1],a[j]))j++;
   if(!before(a[j],x))break;a[i]=a[j];i=j;
  }a[i]=x;}return top;
 }};
}
// Callers supply existing hex neighbors and occupancy; no geometry assumptions.
function reachable({start,budget,neighbors,getEffect,isOccupied=()=>false,stopsAt=()=>false}){
 if(!Number.isSafeInteger(budget)||budget<0)throw Error("Invalid budget");
 const distance=new Map([[start,0]]),previous=new Map(),queue=createQueue();
 queue.push([start,0]);
 while(queue.length){
  const [key,cost]=queue.pop();
  if(distance.get(key)!==cost)continue;
  if(key!==start&&stopsAt(key))continue;
  for(const next of neighbors(key)){
   if(isOccupied(next))continue;
   const effect=getEffect(next);
   if(!effect||!effect.canEnter)continue;
   if(!Number.isSafeInteger(effect.moveCost)||effect.moveCost<1)throw Error("Invalid moveCost");
   const total=cost+effect.moveCost;
   if(total>budget||total>=(distance.get(next)??Infinity))continue;
   distance.set(next,total);previous.set(next,key);queue.push([next,total]);
  }
 }
 return {distance,previous};
}
const api={validate,resolve,resolveAssets,reachable,createCache};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaTerrainEffects=api;
})(typeof globalThis!=="undefined"?globalThis:this);
