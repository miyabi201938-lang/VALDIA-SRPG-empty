// 作業中・未採用・公開機能から未接続
export function registrationRuntime(catalog,templates,engine,G){
 const keys=catalog.statOrder,slots=catalog.equipmentSlots,clone=x=>JSON.parse(JSON.stringify(x)),obj=x=>x&&typeof x==="object"&&!Array.isArray(x),int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,name=x=>typeof x==="string"&&x.trim().length>0&&x.length<=80,id=x=>typeof x==="string"&&/^[a-z][a-z0-9_-]{0,99}$/.test(x)&&!["constructor","prototype","__proto__"].includes(x),own=(x,k)=>Object.hasOwn(x,k);
 const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x,eq=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b)),types=[...new Set(catalog.weapons.map(w=>w.type))],armorTypes=[...new Set(catalog.armor.map(w=>w.type))];
 function check(input){const errors=[],warnings=[],add=(ok,msg)=>{if(!ok)errors.push(msg)},result=()=>({ok:errors.length===0,errors,warnings});
 try{
 if(!obj(input)||input.kind!=="valdia-character-registration-draft"||input.version!==1||input.status!=="draft"){errors.push("登録形式・版が不正");return result()}
 add(eq(input.growthPolicy,G.policy),"成長方式が未対応");
 const legacyClasses=catalog.legacyGrowthByClass?catalog.classes.map(c=>({...c,growth:catalog.legacyGrowthByClass[c.id]?.[0]??c.growth})):null;
 add(eq(input.classes,catalog.classes)||!!legacyClasses&&eq(input.classes,legacyClasses),"兵科定義が対応版と一致しない");
 const maps={};for(const [k,max] of [["characters",500],["weapons",500],["armor",500],["skills",20000]]){const a=input[k];if(!Array.isArray(a)||a.length>max||!a.every(v=>obj(v)&&id(v.id))||new Set(a.map(v=>v.id)).size!==a.length){errors.push(k+" のID・件数が不正");return result()}maps[k]=Object.fromEntries(a.map(v=>[v.id,v]))}
 const {characters:P,weapons:W,armor:A,skills:S}=maps,C=Object.fromEntries(catalog.classes.map(c=>[c.id,c]));add(Object.keys(P).length>0,"人物がいない");
 for(const w of Object.values(W))add(name(w.name)&&types.includes(w.type)&&int(w.atk,0,999)&&int(w.hitPt,-100,100)&&(w.criticalPt===undefined||int(w.criticalPt,-100,100))&&Array.isArray(w.range)&&w.range.length===2&&int(w.range[0],1,20)&&int(w.range[1],w.range[0],20),"武器 "+w.id+" の性能が不正");
 for(const a of Object.values(A))add(!own(W,a.id)&&name(a.name)&&armorTypes.includes(a.type)&&slots.includes(a.slot)&&(a.type==="accessory")===(a.slot==="accessory")&&obj(a.stats)&&Object.entries(a.stats).every(([k,v])=>[...keys,"SP"].includes(k)&&int(v,0,999)),"防具 "+a.id+" の性能が不正");
 const effectOK=(e,t)=>obj(e)&&e.type===t.type&&(typeof t.value==="boolean"?typeof e.value==="boolean":t.type==="damage_multiplier"?typeof e.value==="number"&&e.value>=.1&&e.value<=10:(t.type==="taunt"||/percent$/.test(t.type))?int(e.value,0,100):/_pt$/.test(t.type)?int(e.value,-100,100):int(e.value,0,999));
 const shape=s=>{const n=clone(s);delete n.id;delete n.name;delete n.spCost;delete n.pointCost;delete n.sourceSkillId;if(n.area)delete n.allowAfterMove;n.effects=n.effects.map(e=>{const x={...e};delete x.value;return x});if(n.unlock.type==="character_level"){delete n.characterIds;delete n.unlock.minLevel}return n};
 for(const s of Object.values(S)){
 const valid=Array.isArray(s.effects)&&obj(s.unlock)&&["active","passive"].includes(s.kind)&&name(s.name)&&int(s.spCost,0,149)&&int(s.pointCost,0,149)&& (s.kind==="active"?s.pointCost===0:s.spCost===0&&s.pointCost>=1);
 if(!valid){errors.push("スキル "+s.id+" の基本設定が不正");continue}
 add(!Object.hasOwn(s,"allowAfterMove")||(!!s.area&&typeof s.allowAfterMove==="boolean"),"範囲技能の移動後使用条件不正");
 add(templates.some(t=>eq(shape(s),shape(t))&&s.effects.length===t.effects.length&&s.effects.every((e,i)=>effectOK(e,t.effects[i]))),"スキル "+s.id+" の効果・条件が未対応");
 if(s.effects.some(e=>e.type==="taunt"))add(s.id==="taunt","挑発は共通定義のみ");
 if(s.unlock.type==="character_level")add(id(s.sourceSkillId)&&Array.isArray(s.characterIds)&&s.characterIds.length===1&&own(P,s.characterIds[0])&&s.id===s.sourceSkillId+"--"+s.characterIds[0]&&int(s.unlock.minLevel,1,50),"個人スキル "+s.id+" の参照が不正");
 add((s.unlock.requires??[]).every(k=>own(S,k)&&S[k].kind==="passive"),"スキル "+s.id+" の前提が存在しない");
 if(s.kind==="active"&&s.spCost>20)warnings.push(s.name+"：消費SPが基本最大SP20を超える（装備等を考慮して確認）");
 }
 for(const p of Object.values(P)){const c=own(C,p.rootClassId)?C[p.rootClassId]:null,b=p.baseStats,g=p.growthByClass,e=p.initialEquipment;
 add(name(p.name)&&["ally","enemy","neutral"].includes(p.faction)&&p.baseLevel===1&&(p.joinLevel===null||int(p.joinLevel,1,50)),"人物 "+p.id+" の基本設定が不正");
 if(p.joinLevel===null)warnings.push(p.name+"：加入Lv未設定");
 add(obj(b)&&Object.keys(b).length===5&&keys.every((k,i)=>int(b[k],i===0?1:0,999)),"人物 "+p.id+" の基礎能力が不正");
 if(!c||c.rootId!==c.id){errors.push(p.id+" の基礎兵科が不正");continue}
 const branches=catalog.classes.filter(z=>z.rootId===c.id).map(z=>z.id);add(obj(g)&&Object.keys(g).length===branches.length&&branches.every(k=>Array.isArray(g[k])&&g[k].length===5&&g[k].every(v=>int(v,0,100))),p.id+" の成長率が不正");
 const gear=obj(e)&&e.characterId===p.id&&e.classId===c.id&&Array.isArray(e.weapons)&&e.weapons.length<=2&&new Set(e.weapons).size===e.weapons.length&&e.weapons.every(k=>own(W,k)&&c.weaponTypes.includes(W[k].type))&&(e.weapons.length?e.weapons.includes(e.activeWeapon):e.activeWeapon===null)&&obj(e.armor)&&Object.entries(e.armor).every(([k,v])=>slots.includes(k)&&own(A,v)&&A[v].slot===k&&(A[v].type==="accessory"||c.armorTypes.includes(A[v].type)));
 add(gear,p.id+" の初期装備が不正");if(gear){const defs=catalog.armorSets??[],selected=Object.values(e.armor).filter(k=>defs.some(a=>a.id===k));if(selected.length)add(Object.keys(e.armor).length===1&&selected.length===1&&defs.some(a=>a.id===e.armor.body&&a.characterId===p.id)&&defs.filter(a=>a.characterId===p.id).every(a=>A[a.id]?.slot==="body"&&A[a.id]?.type==="light"),p.id+" の専用防具一式が不正");}if(gear&&!e.weapons.length)warnings.push(p.name+"：初期武器なし");
 const expected=Object.values(S).filter(s=>s.unlock?.type==="character_level"&&s.characterIds?.includes(p.id)).map(s=>({skillId:s.id,level:s.unlock.minLevel}));add(Array.isArray(p.personalSkills)&&eq([...p.personalSkills].sort((a,b)=>String(a.skillId).localeCompare(String(b.skillId))),expected.sort((a,b)=>a.skillId.localeCompare(b.skillId))),p.id+" の個人スキル割当が不一致");
 }
 }catch(e){errors.push("登録データ解析失敗："+e.message)}
 return result()}
 function open(input,{passiveRules=null}={}){const d=clone(input),report=check(d);if(!report.ok)throw Error(report.errors.join("／"));const people=Object.fromEntries(d.characters.map(p=>[p.id,[p.name,...keys.map(k=>p.baseStats[k])]])),growth=Object.fromEntries(d.characters.map(p=>[p.id,p.growthByClass])),E=engine({...catalog,classes:d.classes,weapons:d.weapons,armor:d.armor,initial:d.characters.map(p=>p.initialEquipment)},passiveRules?passiveRules.catalogSkills(d.skills):d.skills,{people,growth});
 function spawn(id,seed,stageLevel){const p=d.characters.find(p=>p.id===id);if(!p)throw Error("人物ID不明");const lv=stageLevel??p.joinLevel;if(!int(lv,1,50)||!int(seed,0,4294967295))throw Error("加入/配置Lvと乱数シードを明示してね");let t=E.initial(id),ledger=G.initial();while(t.lv<lv){const r=E.apply(t,{type:"level"});if(!r.ok)throw Error(r.error);ledger=G.advance(ledger,growth[id][t.classId],G.seeded((seed+Math.imul(t.lv,2654435761))>>>0)).state;t=r.state;t.auto=ledger.gained.map(v=>v*100)}if(!E.validate(t))throw Error("初期状態不正");const v=E.combat(t);return {id,name:p.name,faction:p.faction,level:t.lv,state:t,growthLedger:ledger,seed,stats:v,HP:v.HP,SP:Math.min(v.SP,3),freePoints:E.remain(t),skills:[...t.history]}}
 // Resume existing growth without rerolling prior levels.
 function advance({state,growthLedger,seed},targetLevel){
  if(!E.validate(state)||!G.check(growthLedger)||growthLedger.steps!==state.lv-1||!state.auto.every((v,i)=>v===growthLedger.gained[i]*100)||!int(seed,0,4294967295)||!int(targetLevel,state.lv,50))throw Error("成長引継ぎデータ不正");
  let t=clone(state),ledger=clone(growthLedger);const steps=[];
  while(t.lv<targetLevel){
   const applied=E.apply(t,{type:"level"});if(!applied.ok)throw Error(applied.error);
   const g=G.advance(ledger,growth[t.id][t.classId],G.seeded((seed+Math.imul(t.lv,2654435761))>>>0));
   t=applied.state;ledger=g.state;t.auto=ledger.gained.map(v=>v*100);
   if(!E.validate(t))throw Error("成長後状態不正");
   steps.push({level:t.lv,gain:g.gain,bonus:g.bonus,empty:g.empty});
  }
  return {id:t.id,level:t.lv,state:t,growthLedger:ledger,seed,stats:E.combat(t),freePoints:E.remain(t),skills:[...t.history],steps};
 }
 function edit(saved,op){
  if(!op||!["raise","learn","weapons","switch","armor","class","reset"].includes(op.type))throw Error("育成・装備操作未対応");
  const current=advance(saved,saved.state.lv),changed=E.apply(current.state,op);
  if(!changed.ok)throw Error(changed.error);
  return advance({...saved,state:changed.state},changed.state.lv)
 }
 const raise=(saved,key)=>edit(saved,{type:"raise",key});
 return {report,characters:clone(d.characters),spawn,advance,raise,edit,armorOptions:id=>clone(E.armorPolicy(id)),classRequirements:(saved,id)=>E.classRequirements(advance(saved,saved.state.lv).state,id)};
 }
 return {check,open};
}
