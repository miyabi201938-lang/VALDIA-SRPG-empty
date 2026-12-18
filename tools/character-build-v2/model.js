// 作業中・未採用・公開機能から未接続
export function engine(catalog,skills,design=null,weaponPolicies=null){
 const by=(xs)=>Object.fromEntries(xs.map(x=>[x.id,x])),C=by(catalog.classes),W=by(catalog.weapons),A=by(catalog.armor),S=by(skills),K=catalog.statOrder,slots=catalog.equipmentSlots,initials=Object.fromEntries(catalog.initial.map(x=>[x.characterId,x]));
 const people=design?.people??{mira:["ミラ",24,12,3,8,8],gareth:["ガレス",26,11,3,3,6],lucas:["ルーカス",23,12,3,8,6],gina:["ジーナ",20,10,2,7,9],felix:["フェリックス",22,10,3,6,7]};
 const clone=x=>JSON.parse(JSON.stringify(x)),budget=l=>Array.from({length:l-1},(_,i)=>Math.ceil((i+2)/10)+1).reduce((a,b)=>a+b,0),nextCost=n=>Math.min(5,1+Math.floor(n/5)),cost=n=>Array.from({length:n},(_,i)=>nextCost(i)).reduce((a,b)=>a+b,0);
 // Only active skills inherit the root class; passives and branch-only skills keep their restrictions.
 const classEligible=(s,id)=>!s.classIds||s.classIds.includes(id)||(s.kind==="active"&&s.classIds.includes(C[id]?.rootId));
 const eligible=(s,t)=> classEligible(s,t.classId)&&(!s.characterIds||s.characterIds.includes(t.id))&&(s.unlock.minLevel===null||t.lv>=s.unlock.minLevel);
 const starterIds=Object.freeze({mira:"skirmish",gareth:"ironwall",lucas:"charge",gina:"snipe",felix:"command"});
 const starterFor=id=>Object.hasOwn(starterIds,id)&&S[starterIds[id]]?.kind==="passive"?starterIds[id]:null;
 const starterOwned=id=>starterFor(id)?{[starterFor(id)]:0}:{};
 const starterSkill=(t,id)=>starterFor(t.id)===id;
 const learnHistory=t=>{t.history=[...new Set([...t.history,...skills.filter(s=>s.kind==="active"&&eligible(s,t)).map(s=>s.id)])];return t};
 function initial(id){const i=initials[id];return learnHistory({id,lv:1,classId:i.classId,auto:[0,0,0,0,0],alloc:[0,0,0,0,0],weapons:[...i.weapons],activeWeapon:i.activeWeapon,armor:{...i.armor},owned:starterOwned(id),history:[],returned:[]})}
 const intrinsic=t=>Object.fromEntries(K.map((k,i)=>[k,people[t.id][i+1]+Math.floor(t.auto[i]/100)+t.alloc[i]]));
 const spent=t=>t.alloc.reduce((a,n)=>a+cost(n),0)+Object.values(t.owned).reduce((a,n)=>a+n,0);
 const remain=t=>budget(t.lv)-spent(t);
 // Read-only promotion guidance; points are not spent until a normal raise is confirmed.
 function classRequirements(t,id){
  const c=C[id];if(!c||c.rootId!==initials[t.id].classId)return null;
  const req=c.requirements,values=intrinsic(t),stats=Object.entries(req?.stats??{}).map(([key,target])=>{const current=values[key],deficit=Math.max(0,target-current),allocated=t.alloc[K.indexOf(key)];return {key,current,target,deficit,points:cost(allocated+deficit)-cost(allocated)}});
  return {minLevel:req?.minLevel??1,level:t.lv,stats,points:stats.reduce((n,s)=>n+s.points,0),available:remain(t)}
 }
 function missing(t,id){const c=C[id],v=intrinsic(t);if(!c||c.rootId!==initials[t.id].classId)return ["分岐対象外"];if(!c.requirements)return [];const r=c.requirements;return [...(t.lv<r.minLevel?["Lv"+r.minLevel+"が必要"]:[]),...Object.entries(r.stats).filter(([k,n])=>v[k]<n).map(([k,n])=>`${k} ${v[k]}/${n}`)]}
 const weaponOK=(id,c)=>!!W[id]&&c.weaponTypes.includes(W[id].type);
 const policyFor=id=>weaponPolicies&&Object.hasOwn(weaponPolicies,id)?weaponPolicies[id]:null;
 const policyGear=(p,ids)=>Array.isArray(ids)&&ids.length>=1&&ids.length<=2&&ids[0]===p.standardId&&(ids.length===1||p.secondaryIds.includes(ids[1]));
 const legacyGear=(p,ids)=>Array.isArray(ids)&&ids.length===2&&(p.legacyStandardIds??[]).some(id=>ids[0]===id&&W[ids[1]]?.traitId&&ids[1]===id+"--"+W[ids[1]].traitId);
 function weaponRange(t,w){if(!w)return null;const bonus=catalog.weaponRangeBonusByClass?.[t.classId];return [w.range[0],w.range[1]+(bonus?.type===w.type?bonus.max:0)]}
 const sets=Object.fromEntries((catalog.armorSets??[]).map(a=>[a.id,a]));
 const armorPolicy=id=>sets[initials[id]?.armor?.body]?.characterId===id?Object.values(sets).filter(a=>a.characterId===id&&A[a.id]):null;
 const armorSelection=t=>armorPolicy(t.id)?.find(a=>a.id===t.armor.body)??null;
 const armorStateOK=t=>armorPolicy(t.id)?Object.keys(t.armor).length===1&&!!armorSelection(t):Object.values(t.armor).every(id=>!Object.hasOwn(sets,id));
 const armorOK=(id,c,slot)=>!!A[id]&&A[id].slot===slot&&(A[id].type==="accessory"||c.armorTypes.includes(A[id].type));
 function combat(t){const v=intrinsic(t),c=C[t.classId],w=t.activeWeapon&&W[t.activeWeapon];v.MOV=c.mov;v.SP=10+Math.floor(t.lv/5);if(w)v.ATK+=w.atk;for(const id of Object.values(t.armor))for(const [k,n] of Object.entries(A[id].stats))v[k]=(v[k]||0)+n;const kit=armorSelection(t);if(kit){for(const [k,n] of Object.entries(kit.statDelta??{}))v[k]=Math.max(0,(v[k]||0)+n);v.MOV+=kit.effects?.moveAdd??0;}return {...v,...(kit?{armorSet:clone(kit)}:{}),RNG:w?weaponRange(t,w).join("～"):"攻撃不可",hitPt:w?w.hitPt:0,criticalPt:w?.criticalPt??0}}
 const fail=(t,error)=>({ok:false,state:t,error});
 function validate(t){
  if(!t||!Object.hasOwn(people,t.id)||!Object.hasOwn(C,t.classId)||C[t.classId].rootId!==initials[t.id].classId||!Number.isInteger(t.lv)||t.lv<1||t.lv>50||!Array.isArray(t.auto)||t.auto.length!==5||!t.auto.every(x=>Number.isInteger(x)&&x>=0&&x<=100*(t.lv-1))||!Array.isArray(t.alloc)||t.alloc.length!==5||!t.alloc.every(x=>Number.isInteger(x)&&x>=0&&x<=149)||!Array.isArray(t.weapons)||t.weapons.length>2||new Set(t.weapons).size!==t.weapons.length||!t.armor||!t.owned||!Array.isArray(t.history)||!Array.isArray(t.returned))return false;
  if(policyFor(t.id)&&t.weapons.some(w=>W[w]?.traitId&&W[w].traitId!=="standard")&&!policyGear(policyFor(t.id),t.weapons)&&!legacyGear(policyFor(t.id),t.weapons))return false;
  if(!armorStateOK(t)||t.weapons.some(w=>!weaponOK(w,C[t.classId]))||!(t.activeWeapon===null&&!t.weapons.length||t.weapons.includes(t.activeWeapon))||Object.entries(t.armor).some(([k,w])=>!slots.includes(k)||!armorOK(w,C[t.classId],k)))return false;
  if(Object.entries(t.owned).some(([id,p])=>!S[id]||S[id].kind!=="passive"||!(Number.isInteger(p)&&(p===0?starterSkill(t,id):p>0&&(p===S[id].pointCost||p===S[id].legacyCost)))||(!starterSkill(t,id)&&!eligible(S[id],t))||(S[id].unlock.requires||[]).some(k=>!Object.hasOwn(t.owned,k))))return false;
  return remain(t)>=0&&!missing(t,t.classId).length;
 }
 function transition(t,id){
  const errors=missing(t,id);if(errors.length)return fail(t,errors.join("／"));
  const policy=policyFor(t.id);if(policy&&id!==t.classId&&!weaponOK(policy.standardId,C[id]))return fail(t,"固定武器種に対応しない兵科です");
  if(policy&&id!==t.classId&&!policyGear(policy,t.weapons))return fail(t,"先に装備タブで固定標準武器へ変更してね（旧装備を保全するため）");
  const n=clone(t),c=C[id];n.classId=id;const removed=[],refunded=[];
  n.weapons=n.weapons.filter(w=>{if(weaponOK(w,c))return true;removed.push(w);return false});
  if(!n.weapons.includes(n.activeWeapon))n.activeWeapon=n.weapons[0]??null;
  for(const [slot,w] of Object.entries(n.armor))if(!armorOK(w,c,slot)){removed.push(w);delete n.armor[slot]}
  let changed=true;while(changed){changed=false;for(const [k,p] of Object.entries(n.owned)){if((!starterSkill(n,k)&&!eligible(S[k],n))||(S[k].unlock.requires||[]).some(x=>!Object.hasOwn(n.owned,x))){refunded.push({id:k,points:p});delete n.owned[k];changed=true}}}
  n.returned.push(...removed);learnHistory(n);
  return {ok:true,state:n,removed,refunded,before:combat(t),after:combat(n),needsWeapon:n.activeWeapon===null};
 }
 function apply(t,o){
  if(!validate(t))return fail(t,"元データ不正");
  const n=clone(t),c=C[n.classId];
  if(o.type==="restart_growth"){const fresh=initial(t.id);fresh.weapons=t.weapons.filter(w=>weaponOK(w,C[fresh.classId]));fresh.activeWeapon=fresh.weapons.includes(t.activeWeapon)?t.activeWeapon:fresh.weapons[0]??null;fresh.armor=Object.fromEntries(Object.entries(t.armor).filter(([slot,w])=>armorOK(w,C[fresh.classId],slot)));fresh.returned=[...t.returned,...t.weapons.filter(w=>!fresh.weapons.includes(w)),...Object.entries(t.armor).filter(([slot,w])=>fresh.armor[slot]!==w).map(([,w])=>w)];return validate(fresh)?{ok:true,state:fresh}:fail(t,"初期化失敗")}
  else if(o.type==="level"){if(n.lv>=50)return fail(t,"最大Lv");n.lv++;n.auto=n.auto.map((v,i)=>v+(design?.growth?.[n.id]?.[c.id]?.[i]??c.growth[i]));learnHistory(n)}
  else if(o.type==="raise"){const i=K.indexOf(o.key);if(i<0)return fail(t,"能力不正");n.alloc[i]++}
  else if(o.type==="learn"){const s=S[o.id];if(!s||s.kind!=="passive"||!eligible(s,n)||starterSkill(n,s.id)||Object.hasOwn(n.owned,s.id)||(s.unlock.requires||[]).some(k=>!Object.hasOwn(n.owned,k)))return fail(t,"習得条件未達");n.owned[s.id]=s.pointCost}
  else if(o.type==="reset"){n.alloc=K.map(()=>0);n.owned=starterOwned(n.id);if(missing(n,n.classId).length){if(!o.returnRoot)return fail(t,"現兵科条件が失効。基礎兵科へ戻るか配分を維持してね。");return transition(n,initials[n.id].classId)}}
  else if(o.type==="class")return transition(t,o.id);
  else if(o.type==="weapons"){const policy=policyFor(t.id);if(policy&&!policyGear(policy,o.ids))return fail(t,"標準武器固定・同種の副武器を選んでね");if(!Array.isArray(o.ids)||o.ids.length>2||new Set(o.ids).size!==o.ids.length||o.ids.some(id=>!weaponOK(id,c)))return fail(t,"武器適性・所持数条件");n.weapons=[...o.ids];if(policy)n.activeWeapon=policy.standardId;else if(!n.weapons.includes(n.activeWeapon))n.activeWeapon=n.weapons[0]??null}
  else if(o.type==="switch"){if(o.moved||o.acted||o.enemyTurn||!n.weapons.includes(o.id))return fail(t,"持ち替えは自軍の移動前・行動前のみ");n.activeWeapon=o.id}
  else if(o.type==="armor"){const kits=armorPolicy(t.id);if(kits){if(o.slot!=="body"||!kits.some(a=>a.id===o.id))return fail(t,"本人専用の防具一式を選択してください");n.armor={body:o.id};}else{if(Object.hasOwn(sets,o.id))return fail(t,"専用防具は対応人物版のみ");if(!slots.includes(o.slot)||o.id&&!armorOK(o.id,c,o.slot))return fail(t,"防具適性・部位条件");if(o.id)n.armor[o.slot]=o.id;else delete n.armor[o.slot]}}
  else return fail(t,"操作不正");
  return validate(n)?{ok:true,state:n}:fail(t,"ポイント不足・条件未達");
 }
 const schedule=(t,id)=>skills.filter(s=>s.kind==="active"&&classEligible(s,id)&&(!s.characterIds||s.characterIds.includes(t.id))).sort((a,b)=>(a.unlock.minLevel??0)-(b.unlock.minLevel??0));
 return {C,W,A,S,K,slots,people,initials,policyFor,armorPolicy,weaponRange,initial,intrinsic,combat,missing,classRequirements,spent,remain,nextCost,validate,transition,apply,schedule,budget};
}
