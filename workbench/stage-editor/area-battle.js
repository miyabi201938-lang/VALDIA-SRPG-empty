// 作業中／未採用。範囲攻撃の共通予測、正式本体未接続。
(function(root){const api=(function areaBattle(){
"use strict";
const need=(x,m)=>{if(!x)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x));
const candidates=[
{id:"trial-sweep",name:"薙ぎ払い（仮）",spCost:3,multiplier:.7,area:{shape:"fan",minRange:1,maxRange:1,size:1,targetSide:"enemy",includeSelf:false}},
{id:"trial-volley",name:"一斉射撃（仮）",spCost:3,multiplier:.6,area:{shape:"targetRadius",minRange:2,maxRange:5,size:1,targetSide:"enemy",includeSelf:false}}];
function create({area,combat,definitions={}}){
 // Registered, learned skills are authoritative. Explicit trial fixtures remain separate.
 function learned(a){
  return (a.skillDefinitions??[]).filter(s=>s.area&&s.kind==="active"&&s.timing==="own_action"&&s.target==="enemy"&&s.duration==="instant"&&s.normalActionCost===1&&s.noChain===true&&s.effects?.length===1&&s.effects[0].type==="damage_multiplier"&&(!s.classIds||s.classIds.includes(a.classId))&&(!s.characterIds||s.characterIds.includes(a.characterId))&&(s.unlock?.minLevel==null||a.level>=s.unlock.minLevel)).map(s=>({id:s.id,name:s.name,spCost:s.spCost,multiplier:s.effects[0].value,area:s.area,allowAfterMove:s.allowAfterMove??(s.area.shape!=="targetRadius"),registered:true}))
 }
 function list(a){
  if(!a||a.hp<=0||a.acted||a.range<=0||!Number.isInteger(a.sp))return [];
  const byId=new Map((definitions[a.characterId]??[]).map(d=>[d.id,d]));for(const d of learned(a))byId.set(d.id,d);
  return [...byId.values()].filter(d=>Number.isInteger(d.spCost)&&d.spCost>=0&&a.sp>=d.spCost&&(d.allowAfterMove!==false||(!a.moved&&!(a.movedSteps>0)))).map(clone)
 }
 function definition(a,id){const d=list(a).find(d=>d.id===id);need(d,"範囲スキル使用不可");need(Number.isFinite(d.multiplier)&&d.multiplier>0&&d.multiplier<=10,"倍率不正");const v=area.validate(d.area);need(v.targetSide==="enemy"&&!v.includeSelf,"敵範囲攻撃のみ対応");return {...d,area:v}}
 function anchors(a,id){return area.anchors(a.cell,definition(a,id).area)}
 function validAnchors(a,id,units){const d=definition(a,id);return area.anchors(a.cell,d.area).filter(k=>area.select(a,k,d.area,units).targetIds.length>0)}
 function prepare(a,id,anchor,units){
  const d=definition(a,id),selected=area.select(a,anchor,d.area,units);
  const view={...a,minRange:1,range:Math.max(1,...selected.targetIds.map(id=>area.distance(a.cell,units.find(u=>u.id===id).cell)))};
  const modifiers={damageMultiplier:d.multiplier},targets=selected.targetIds.slice().sort().map((id,i)=>{const b=units.find(u=>u.id===id),response=combat.chooseReaction(view,b);return {id,name:b.name,response,prediction:combat.forecast(view,b,response,{...modifiers,firstTarget:i===0})}});
  return {id:d.id,name:d.name,cost:d.spCost,anchor,cells:selected.cells,targets,view,modifiers}
 }
 return {list,anchors,validAnchors,prepare};
}
return {create,candidates:()=>clone(candidates)};
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaAreaBattle=api;})(typeof globalThis!=="undefined"?globalThis:this);
