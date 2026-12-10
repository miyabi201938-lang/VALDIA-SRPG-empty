const P=require("./passive-rules.js"),C=require("./combat-rules.js"),I=require("./integration-trial.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},S=C.stamina;
 function build(ids){let s=P.initial("mobile-infantry",50);for(const id of ids){const t=P.change(s,{type:"learn",id});ck(t.ok,"learn "+id);s=t.state}return s}
 ck(P.definitions.filter(d=>d.implemented).length===51,"implemented count");ck(P.definitions.filter(d=>d.trialPrice).length===14,"provisional costs distinct");
 const a={id:"a",side:"ally",cell:"0,0",hp:100,maxHp:100,atk:25,def:5,dex:5,agi:5,range:3,sp:3,maxSp:10},b={...a,id:"b",side:"enemy",cell:"2,0"};
 const staminaBuild=build(["endurance_1","endurance_2","endurance_3","stamina_recovery_1","stamina_recovery_2","composure_1","composure_2","composure_3","rest_mastery"]);
 P.attach(a,staminaBuild);S.init(a);ck(a.sta===16&&a.maxSta===16,"endurance upper only");S.adjust(a,-8);ck(S.read(a).penalty===16,"composure upper only");ck(S.recover(a)===3&&a.sta===11,"recovery upper only");ck(S.rest(a)===5&&a.sta===16,"rest mastery capped");
 S.exchange([a,b,a]);ck(a.sta===15&&b.sta===9,"base consumption retained");S.adjust(a,-15);ck(a.sta===0&&S.read(a).penalty===32,"zero stamina still penalized");
 const dist=(a,b)=>Math.abs(Number(a.split(",")[0])-Number(b.split(",")[0]));let units=[a,b],draws=0;
 const c=C.create({distance:dist,terrain:()=>({}),passiveRules:P,readUnits:()=>units,rng:()=>{draws++;return .5}});
 ck(c.forecast(a,b).attackerFatigue===32,"actual composure forecast");ck(c.forecast(a,b,"evade",{guaranteedHit:true}).hitChance===1,"sure hit retained");
 const plain={...a,passiveIds:[],staminaTraits:{},sta:5,maxSta:10},leader={...a,id:"l",cell:"1,0",passiveIds:["leadership"]};units=[plain,b,leader,{...leader,id:"l2"}];
 ck(c.forecast(plain,b).attackerFatigue===28,"leadership 30 percent no stack");ck(c.forecast(a,b).attackerFatigue===32,"stronger composure not stacked");units=[plain,b,{...leader,hp:0}];ck(c.forecast(plain,b).attackerFatigue===40,"dead leader no aura");
 const atk={...plain,sta:10,passiveIds:["intimidation","suppressive_shot","fatigue_exploit"]},target={...b,sta:5,maxSta:10};units=[atk,target];
 let p=c.forecast(atk,target,"normal");ck(p.damage===25&&p.extraFatigue.onHit===1&&p.extraFatigue.onMiss===1,"fatigue exploitation cap and extra nonstack");
 const shot={...atk,passiveIds:["suppressive_shot"]};ck(c.forecast(shot,target).extraFatigue.onMiss===0,"suppression hit only");ck(c.forecast(shot,{...target,cell:"1,0"}).extraFatigue.onHit===0,"suppression distance");
 ck(c.forecast(atk,target,"normal",{attackKind:"cover"}).extraFatigue.onHit===0,"cover no extra");ck(c.forecast(atk,target,"normal",{attackKind:"counter"}).extraFatigue.onMiss===0,"counter no extra");ck(draws===0,"forecast no RNG");
 let snapshot=JSON.stringify([atk,target]);ck(c.resolvePrimary(atk,target,"normal",{forceMiss:true}).first.extraFatigue===1,"intimidation on miss");ck(JSON.stringify([atk,target])===snapshot,"resolve pure");
 const killer={...a,passiveIds:["battle_morale","demoralize"],sp:3,maxSp:10,moraleUsed:false},dead={...b,hp:0},neighbor={...b,id:"n",cell:"3,0"},far={...b,id:"f",cell:"5,0"};let k=P.onKill(killer,dead,[killer,dead,neighbor,far],dist);ck(k.morale&&killer.sp===4&&k.targets.length===1&&k.targets[0].id==="n","kill triggers");ck(!P.onKill(killer,dead,[neighbor],dist).morale&&killer.sp===4,"morale once cycle");P.resetCycle(killer);ck(P.onKill(killer,dead,[],dist).morale&&killer.sp===5,"cycle reset");
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(p=>p.id==="leader-fixed").level=50;const g=I.create(input,{combatFactory:C,passiveFactory:P,passiveLoadouts:{leader:build(["endurance_1","endurance_2","endurance_3","intimidation","rest_mastery"])},rng:()=>.5});
 await g.start([{characterId:"partner",cell:"5,1"}]);const u=id=>g.snapshot().units.find(x=>x.id===id);ck(u("leader-fixed").sta===16,"deployed max bonus");snapshot=JSON.stringify(g.snapshot());ck(g.prediction("leader-fixed","a1").extraFatigue.onMiss===1&&JSON.stringify(g.snapshot())===snapshot,"live preview pure");await g.allyAttack("leader-fixed","a1",true);ck(u("leader-fixed").sta===15&&u("a1").sta===8,"live confirmed fatigue with miss");await g.enemyTurn();const prior=u("leader-fixed").sta;if(prior<16){const n=g.rest("leader-fixed");ck(n===Math.min(5,16-prior)&&u("leader-fixed").acted,"live rest mastery")}else ck(false,"expected fatigue before rest");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});
