const P=require("./passive-rules.js"),C=require("./combat-rules.js"),I=require("./integration-trial.js"),K=require("./skill-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 function build(cls,lv,ids){let s=P.initial(cls,lv);for(const id of ids){const t=P.change(s,{type:"learn",id});ck(t.ok,"learn "+id);s=t.state}return s}
 let s=P.initial("mobile-infantry",30);ck(P.definitions.length===62&&P.definitions.filter(d=>d.implemented).length===62,"all candidates and supported subset");
 ck(!P.change(s,{type:"learn",id:"precision_3"}).ok,"prerequisite");ck(!P.change(s,{type:"learn",id:"ironwall"}).ok,"class gate");ck(!P.change(s,{type:"learn",id:"unknown-passive"}).ok,"unknown blocked");ck(P.change(P.initial("mobile-infantry",4),{type:"learn",id:"precision"}).ok,"no level gate");
 s=build("mobile-infantry",30,["precision","precision_2","precision_3","vital","vital_2","vital_3","critical_power_1","critical_power_2","critical_power_3","focus","discipline"]);
 ck(P.active(s).includes("precision_3")&&!P.active(s).includes("precision")&&!P.active(s).includes("precision_2"),"highest replaces lower");
 ck(P.inspect(s).spent===54,"incremental total");ck(!P.change(s,{type:"learn",id:"precision"}).ok,"duplicate rejected");
 const snapshot=JSON.stringify(s);ck(!P.change(s,{type:"level",level:24}).ok&&JSON.stringify(s)===snapshot,"level change atomic");
 const legacy=P.initial("mobile-infantry",30);legacy.owned={precision:4,vital:4};ck(P.inspect(legacy).ok&&P.inspect(legacy).spent===8,"legacy paid costs");
 ck(P.change(legacy,{type:"reset"}).summary.spent===0&&P.change(legacy,{type:"reset"}).summary.remaining===P.budget(30),"free reset");
 const low=P.initial("mobile-infantry",5);let t=low;for(let i=0;i<4;i++)t=P.change(t,{type:"raise",key:"ATK"}).state;ck(!P.change(t,{type:"learn",id:"precision"}).ok,"stats and skills share budget");
 let a={id:"a",side:"ally",cell:"a",hp:100,maxHp:100,atk:20,def:5,dex:5,agi:5,range:1,sp:3,maxSp:10},b={...a,id:"b",side:"enemy",cell:"b"};
 P.attach(a,s);const defensive=build("heavy-armor",30,["evade_1","evade_2","evade_3","ironwall","self_heal","natural_heal"]);P.attach(b,defensive);
 const c=C.create({distance:()=>1,terrain:()=>({}),rng:()=>.5,passiveRules:P,readUnits:()=>[a,b]});
 const f=c.forecast(a,b,"evade");ck(f.rawHit===105&&f.hit===100,"precision 30 not cumulative");ck(f.evade===60,"evade 30 not cumulative");ck(f.criticalRate===30&&f.criticalDamage===30,"critical bonuses and multiplier");ck(c.forecast(a,{...b,agi:50},"evade",{guaranteedHit:true}).hitChance===1,"sure hit priority");
 ck(c.forecast(a,b,"defend").damage===5,"ironwall");ck(c.forecast(a,b,"defend",{defendReduction:75}).damage===3,"fortify stronger");
 ck(f.passiveEffects.some(e=>e.id==="precision_3")&&!f.passiveEffects.some(e=>e.id==="precision"),"effect names");ck(c.forecast(b,a,"counter").counter.rawHit===105,"counter receives passive");
 ck(P.start(a)===2&&a.sp===5,"start SP");ck(P.recoverSp(a)===1&&a.sp===6,"regen SP");b.hp=70;ck(P.recoverHp(b)===10&&b.hp===80,"upper heal only");b.hp=0;ck(P.recoverHp(b)===0,"no resurrection");
 const lone={...a,passiveIds:["skirmish","solidarity"]},adjacent={...a,id:"friend",cell:"friend"};
 ck(P.modifiers(lone,b,"normal",{units:[lone,b],distance:()=>1}).hitAdd===10,"solo skirmish");
 ck(P.modifiers(lone,b,"normal",{units:[lone,b,adjacent],distance:()=>1}).hitAdd===5,"adjacent solidarity");
 ck(P.modifiers(lone,b,"normal",{units:[lone,b,{...adjacent,hp:0}],distance:()=>1}).hitAdd===10,"dead ally excluded");
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(p=>p.id==="leader-fixed").level=30;input.levels.partner=30;
 const g=I.create(input,{combatFactory:C,skillFactory:K,skillCatalog:catalog,passiveFactory:P,passiveLoadouts:{leader:s,partner:defensive},rng:()=>.5});
 await g.start([{characterId:"partner",cell:"5,1"}]);const u=()=>g.snapshot().units.find(x=>x.id==="leader-fixed");ck(u().sp===5&&u().passiveIds.includes("precision_3"),"battle loadout start");
 const prior=JSON.stringify(g.snapshot()),pred=g.prediction("leader-fixed","a1");ck(pred.passiveEffects.some(e=>e.id==="precision_3")&&pred.criticalRate===30,"battle preview passives");ck(JSON.stringify(g.snapshot())===prior,"preview pure");
 await g.allyAttack("leader-fixed","a1",true);ck(u().sta===9&&u().acted,"battle existing stamina and action");await g.enemyTurn();ck(u().sp===8,"turn recovery plus passive");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});
