// 作業中・未採用・公開機能から未接続
export function designTrial(CD,G,passiveRules=null,combatRules=null){
 const clone=x=>JSON.parse(JSON.stringify(x)),need=(v,m)=>{if(!v)throw Error(m)},int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
 function create(design){const snapshot=CD.load(design),{E,growth}=CD.compile(snapshot,{passiveRules});
  function initial(id,seed=1){need(int(seed,0,4294967295),"シード不正");return {state:E.initial(id),ledger:G.initial(),seed}}
  function valid(t){return !!t&&E.validate(t.state)&&G.check(t.ledger)&&t.ledger.steps===t.state.lv-1&&t.state.auto.every((v,i)=>v===t.ledger.gained[i]*100)&&int(t.seed,0,4294967295)}
  function apply(t,o){need(valid(t),"試算状態不正");let n=clone(t);if(o.type==="restart_growth")return {ok:true,trial:initial(t.state.id,o.seed??t.seed)};
   if(o.type==="level"){if(t.state.lv===50)return {ok:false,error:"最大Lv"};const {state}=G.advance(t.ledger,growth[t.state.id][t.state.classId],G.seeded((t.seed+Math.imul(t.state.lv,2654435761))>>>0));const r=E.apply(t.state,o);if(!r.ok)return r;n.state=r.state;n.ledger=state;n.state.auto=state.gained.map(v=>v*100)}
   else{const r=E.apply(t.state,o);if(!r.ok)return r;n.state=r.state}
   need(valid(n),"試算結果不正");return {ok:true,trial:n}
  }
  function compare(t,lv){need(valid(t)&&int(lv,1,50),"比較条件不正");const v=E.combat(t.state),enemy=[20,13,5,5,5].map((b,i)=>b+Math.floor((lv-1)*[35,32,16,10,10][i]/100)),sum=type=>Object.keys(t.state.owned).flatMap(id=>E.S[id].conditions&&Object.keys(E.S[id].conditions).length?[]:E.S[id].effects).filter(e=>e.type===type).reduce((a,e)=>a+e.value,0),dmg=t.state.activeWeapon?Math.max(1,v.ATK-enemy[2]):null,hit=dmg===null?null:Math.max(20,Math.min(95,75+(v.DEX-enemy[3])*3+v.hitPt+sum("hit_pt")));
   if(passiveRules&&combatRules){
    const state=t.state,build=passiveRules.fromCharacter(state),active=passiveRules.active(build),w=E.W[state.activeWeapon],range=w?E.weaponRange(state,w):[1,1];
    const a=passiveRules.attach({id:"ally",side:"ally",cell:"a",hp:v.HP,maxHp:v.HP,atk:v.ATK,def:v.DEF,agi:v.AGI,dex:v.DEX,range:range[1],minRange:range[0],hitPt:v.hitPt,criticalPt:v.criticalPt??0,weaponTrait:w?.traitId??"standard",sp:Math.min(3,v.SP),maxSp:v.SP},build);
    a.sta=a.maxSta=10+a.staminaTraits.maxBonus;
    const b={id:"enemy",side:"enemy",cell:"b",hp:enemy[0],maxHp:enemy[0],atk:enemy[1],def:enemy[2],agi:enemy[3],dex:enemy[4],range:Math.max(1,range[0]),minRange:1,sta:10,maxSta:10};
    const combat=combatRules.create({distance:(x,y)=>x===y?0:Math.max(1,range[0]),terrain:()=>({}),passiveRules,readUnits:()=>[a,b]});
    const p=w?combat.forecast(a,b,"normal"):null,incoming=combat.forecast(b,a,"normal");
    return {damage:p?.damage??null,hit:p?.hit??null,kill:p?Math.ceil(enemy[0]/p.damage):null,incoming:incoming.damage,startSP:Math.min(v.SP,3+(active.includes("focus")?2:0)),regen:2+(active.includes("discipline")?1:0),crit:p?.criticalRate??Math.min(100,10+(v.criticalPt??0))};
   }
   return {damage:dmg,hit,kill:dmg===null?null:Math.ceil(enemy[0]/dmg),incoming:Math.max(1,enemy[1]-v.DEF),startSP:Math.max(0,Math.min(v.SP,3+sum("start_sp_add"))),regen:Math.max(0,2+sum("regen_sp_add")),crit:Math.max(0,Math.min(100,10+sum("crit_pt")))};
  }
  return {E,snapshot,initial,valid,apply,compare};
 }
 return {create};
}
