// 作業中／未採用／公開機能から未接続
// Pure terrain resolution and weighted movement; no DOM or image dependencies.
(function(root){
"use strict";
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const keys=["moveCost","canEnter","blocksMovement","defenseBonus","avoidBonus","elevation","blocksVision"];
const defaults={moveCost:1,canEnter:true,blocksMovement:false,defenseBonus:0,avoidBonus:0,elevation:0,blocksVision:false};
function validate(p){
 if(!p||typeof p!=="object"||Array.isArray(p))throw Error("Invalid terrain effect");
 for(const k of keys)if(own(p,k)){
  const v=p[k];
  if(typeof defaults[k]==="boolean"?typeof v!=="boolean":!Number.isSafeInteger(v)||(k==="moveCost"&&v<1))throw Error("Invalid "+k);
 }
 for(const k of ["movementCosts","canEnterByClass"])if(own(p,k)){
  if(!p[k]||typeof p[k]!=="object"||Array.isArray(p[k]))throw Error("Invalid "+k);
  for(const v of Object.values(p[k]))if(k==="movementCosts"?(!Number.isSafeInteger(v)||v<1):typeof v!=="boolean")throw Error("Invalid "+k);
 }
 return p;
}
function resolve({ground=null,middle=[],objects=[],override=null}={},definitions={},movementClassId="infantry"){
 const result={...defaults}, source={}, conflicts=[], warnings=[];
 let costs=Object.create(null), entries=Object.create(null);
 const apply=(p,label)=>{
  validate(p);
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
// Callers supply existing hex neighbors and occupancy; no geometry assumptions.
function reachable({start,budget,neighbors,getEffect,isOccupied=()=>false}){
 if(!Number.isSafeInteger(budget)||budget<0)throw Error("Invalid budget");
 const distance=new Map([[start,0]]),previous=new Map(),queue=[[start,0]];
 while(queue.length){
  queue.sort((a,b)=>b[1]-a[1]);
  const [key,cost]=queue.pop();
  if(distance.get(key)!==cost)continue;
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
const api={validate,resolve,resolveAssets,reachable};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaTerrainEffects=api;
})(typeof globalThis!=="undefined"?globalThis:this);
