// 作業中・未採用・公開機能から未接続
export function workspace(E,passiveRules=null,combatRules=null){
 const clone=x=>JSON.parse(JSON.stringify(x)),ids=Object.keys(E.people),kind="valdia-character-build-draft",version=2;
 const fresh=()=>({kind,version,states:Object.fromEntries(ids.map(id=>[id,E.initial(id)])),notes:Object.fromEntries(ids.map(id=>[id,""])),legacy:null});
 const legacyOK=x=>!!x&&x.version===1&&["characters","classes","skills","equipment"].every(k=>Array.isArray(x[k]));
 function check(x){return !!x&&x.kind===kind&&x.version===version&&x.states&&Object.keys(x.states).length===ids.length&&ids.every(id=>x.states[id]?.id===id&&E.validate(x.states[id]))&&x.notes&&ids.every(id=>typeof x.notes[id]==="string")&&(x.legacy===null||legacyOK(x.legacy))}
 function load(x){if(!check(x))throw Error("対応するv2育成JSONではないか、条件が不正");return clone(x)}
 function attachLegacy(x,old){if(!check(x)||!legacyOK(old))throw Error("旧v1形式を確認できない");return {...clone(x),legacy:clone(old)}}
 function compare(t,lv){if(!Number.isInteger(lv)||lv<1||lv>50)throw Error("敵Lv不正");const enemy=[20,13,5,5,5].map((n,i)=>n+Math.floor((lv-1)*[35,32,16,10,10][i]/100)),v=E.combat(t),has=!!t.activeWeapon,hasP=id=>Object.hasOwn(t.owned,id),active=passiveRules?passiveRules.active(passiveRules.fromCharacter(t)):[],defs=passiveRules?passiveRules.definitions.filter(d=>active.includes(d.id)):[],hitBonus=passiveRules?defs.filter(d=>d.series==="precision").reduce((n,d)=>n+(d.hitPt??0),0):hasP("precision")?10:0,criticalBonus=passiveRules?defs.filter(d=>d.series==="vital").reduce((n,d)=>n+(d.criticalPt??0),0):hasP("vital")?5:0,hit=Math.max(passiveRules?0:20,Math.min(passiveRules?100:95,75+(v.DEX-enemy[3])*3+v.hitPt+hitBonus)),dmg=has?Math.max(1,v.ATK-enemy[2]):null,inc=Math.max(1,enemy[1]-v.DEF);
 let result={enemyHP:enemy[0],damage:dmg,hit:has?hit:null,kill:has?Math.ceil(enemy[0]/dmg):null,incoming:inc,survive:Math.ceil(v.HP/inc),startSP:Math.min(v.SP,3+(hasP("focus")?2:0)),maxSP:v.SP,regen:2+(hasP("discipline")?1:0),crit:Math.max(0,Math.min(100,10+(v.criticalPt??0)+criticalBonus))};
 if(passiveRules&&combatRules){
  const w=E.W[t.activeWeapon],range=w?E.weaponRange(t,w):[1,1],distance=(x,y)=>x===y?0:Math.max(1,range[0]);
  const a=passiveRules.attach({id:"compare-ally",side:"ally",cell:"a",hp:v.HP,maxHp:v.HP,atk:v.ATK,def:v.DEF,agi:v.AGI,dex:v.DEX,range:w?range[1]:0,minRange:range[0],hitPt:v.hitPt,criticalPt:v.criticalPt??0,weaponTrait:w?.traitId??"standard",...(v.armorSet?{armorEffects:v.armorSet.effects}:{}),sp:Math.min(3,v.SP),maxSp:v.SP},passiveRules.fromCharacter(t));
  combatRules.stamina.init(a);
  const b=combatRules.stamina.init({id:"compare-enemy",side:"enemy",cell:"b",hp:enemy[0],maxHp:enemy[0],atk:enemy[1],def:enemy[2],agi:enemy[3],dex:enemy[4],range:Math.max(1,range[0]),minRange:1,passiveClassId:"infantry"});
  const combat=combatRules.create({distance,terrain:()=>({}),passiveRules,readUnits:()=>[a,b]}),p=w?combat.forecast(a,b,"normal"):null,incoming=combat.forecast(b,a,"normal");
  return {...result,damage:p?.damage??null,hit:p?.hit??null,kill:p?Math.ceil(enemy[0]/p.damage):null,incoming:incoming.damage,survive:Math.ceil(v.HP/incoming.damage),crit:p?.criticalRate??result.crit,attackStaCost:p?.attackStaCost,weaponTrait:w?.traitId??(w?"standard":null)};
 }
 if(combatRules&&has){
  const weaponTrait=E.W[t.activeWeapon].traitId??"standard",a={id:"compare-ally",side:"ally",cell:"a",hp:v.HP,atk:v.ATK,def:v.DEF,agi:v.AGI,dex:v.DEX,range:1,hitPt:v.hitPt+hitBonus,criticalPt:(v.criticalPt??0)+criticalBonus,weaponTrait,...(v.armorSet?{armorEffects:v.armorSet.effects}:{})},b={id:"compare-enemy",side:"enemy",cell:"b",hp:enemy[0],atk:enemy[1],def:enemy[2],agi:enemy[3],dex:enemy[4],range:1};
  const combat=combatRules.create({distance:()=>1,terrain:()=>({})}),p=combat.forecast(a,b,"normal"),incoming=combat.forecast(b,a,"normal");
  result={...result,damage:p.damage,hit:p.hit,kill:Math.ceil(enemy[0]/p.damage),incoming:incoming.damage,survive:Math.ceil(v.HP/incoming.damage),crit:p.criticalRate,attackStaCost:p.attackStaCost,weaponTrait};
 }
 return result}
 function forecast(t,lv){if(!Number.isInteger(lv)||lv<t.lv||lv>50)throw Error("目標Lv不正");let n=clone(t);while(n.lv<lv){const r=E.apply(n,{type:"level"});if(!r.ok)throw Error(r.error);n=r.state}return n}
 return {fresh,check,load,legacyOK,attachLegacy,compare,forecast};
}

// Current default trial uses the same personal kits as roster v6.
// Old catalog and saved drafts remain independently readable.
export function personalKitCatalog(catalog){
 const sets=catalog.armorSets??[],initial=catalog.initial.map(p=>{const kit=sets.find(k=>k.characterId===p.characterId);if(!kit)throw Error("専用防具未登録: "+p.characterId);return {...p,armor:{body:kit.id}}});
 const armor=[...catalog.armor,...sets.filter(k=>!catalog.armor.some(a=>a.id===k.id)).map(k=>({id:k.id,name:k.name,type:"light",slot:"body",stats:{...k.stats}}))];
 return {...catalog,initial,armor}
}
export function personalKitWorkspace(E,D,oldD){
 function migrate(raw){
  if(D.check(raw))return D.load(raw);
  const x=oldD.load(raw);
  for(const [id,t] of Object.entries(x.states)){const policy=E.policyFor(id),standard=policy.standardId,trait=t.weapons.map(w=>E.W[w]?.traitId).find(v=>v&&v!=="standard"),secondary=trait?policy.secondaryIds.find(w=>E.W[w].traitId===trait):null,activeTrait=E.W[t.activeWeapon]?.traitId;
   t.armor={...E.initial(id).armor};t.weapons=[standard,...(secondary?[secondary]:[])];t.activeWeapon=secondary&&activeTrait===trait?secondary:standard;
  }
  return D.load(x)
 }
 return {...D,load:migrate,migrate}
}
