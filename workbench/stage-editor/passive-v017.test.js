const P=require("./passive-rules.js"),C=require("./combat-rules.js"),I=require("./integration-trial.js"),K=require("./skill-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 const a={id:"a",side:"ally",cell:"a",hp:100,maxHp:100,atk:25,def:5,dex:5,agi:5,range:1,move:4,sp:3,maxSp:10},b={...a,id:"b",side:"enemy",cell:"b"};
 let units=[a,b],values=[];const c=C.create({distance:(a,b)=>a===b?0:1,terrain:()=>({}),passiveRules:P,readUnits:()=>units,rng:()=>values.shift()??.5});
 const f=(ids,extra={},target=b,mods={},response="normal")=>c.forecast({...a,passiveIds:ids,...extra},target,response,mods);
 ck(f(["duel"]).damage===23,"duel solo");
 const friend={...a,id:"friend",cell:"friend"};units=[a,b,friend];ck(f(["duel"]).damage===20,"third unit blocks duel");ck(f(["encirclement"]).damage===23,"two melee ZOC sources");units=[a,b,{...friend,minRange:2}];ck(f(["encirclement"]).damage===20,"ranged not melee ZOC");units=[a,b,{...friend,hp:0}];ck(f(["encirclement"]).damage===20,"dead not source");
 units=[a,b];ck(f(["desperation"],{hp:30}).damage===24&&f(["desperation"],{hp:31}).damage===20,"desperation threshold");
 ck(f(["opening_attack"]).damage===23&&f(["opening_attack"],{}, {...b,hp:99}).damage===20,"full HP target");
 ck(f(["finishing_attack"],{}, {...b,hp:30}).damage===23&&f(["finishing_attack"],{}, {...b,hp:31}).damage===20,"finishing threshold");
 ck(f(["counter_mastery"],{},b,{attackKind:"counter"}).damage===23&&f(["counter_mastery"]).damage===20,"counter only");
 ck(f(["charge"],{movedSteps:3,moved:true}).damage===24&&f(["charge"],{movedSteps:2}).damage===20,"charge distance");
 ck(f(["charge"],{movedSteps:3},b,{firstTarget:false}).damage===20&&f(["charge"],{movedSteps:3},b,{attackKind:"cover"}).damage===20,"charge first primary only");
 ck(f(["snipe"]).hit===90&&f(["snipe"],{moved:true,movedSteps:1}).hit===75&&f(["snipe"],{},b,{attackKind:"counter"}).hit===75,"snipe static primary");
 ck(f(["duel","desperation","opening_attack"],{hp:30}).damage===28,"additive bonus cap");
 units=[a,b,{...friend,passiveIds:["command"]},{...friend,id:"friend2",cell:"friend2",passiveIds:["command"]}];ck(f([]).hit===85,"command non stacking");ck(f(["command"]).hit===85,"command no self plus ally");units=[a,b];ck(f(["command"]).hit===75,"command no self");
 const guarded={...b,passiveIds:["defensive_formation"]};units=[a,guarded,{...b,id:"guardfriend",cell:"guardfriend"}];ck(f([],{},guarded).damage===18,"formation reduction");ck(f([],{},guarded,{},"defend").damage===10,"strongest reduction not stack");
 units=[a,b];const lethal={...a,atk:200},grit={...b,hp:30,passiveIds:["grit"]};let before=JSON.stringify(grit),p=c.forecast(lethal,grit,"normal",{guaranteedHit:true});ck(p.damage===29&&p.criticalDamage===29&&p.killChance===0&&p.gritNormal,"grit forecast normal and critical");ck(JSON.stringify(grit)===before,"grit preview pure");
 values=[0,.5];let result=c.resolvePrimary(lethal,grit,"normal",{modifiers:{guaranteedHit:true}}).first;ck(result.gritUsed&&result.hpAfter===1&&JSON.stringify(grit)===before,"grit resolve pure");
 ck(c.forecast(lethal,{...grit,gritUsed:true}).killChance>0,"used grit unavailable");ck(c.forecast(lethal,{...grit,hp:29}).damage>29,"below threshold");
 const critOnly={...b,hp:25,maxHp:50,passiveIds:["grit"]};p=c.forecast(a,critOnly);ck(!p.gritNormal&&p.gritCritical&&p.damage===20&&p.criticalDamage===24,"only lethal critical triggers");
 const movable={...a,passiveIds:["fleet","long_range"],weaponType:"bow",range:2};P.applyMobility(movable);ck(movable.move===5&&movable.range===3,"move range bonus");
 const sword={...a,passiveIds:["long_range"],weaponType:"sword"};P.applyMobility(sword);ck(sword.range===1,"no melee range extension");const unarmed={...a,passiveIds:["long_range"],weaponType:"bow",range:0};P.applyMobility(unarmed);ck(unarmed.range===0,"unarmed not enabled");
 function build(cls,ids){let s=P.initial(cls,30);for(const id of ids){let v=P.change(s,{type:"learn",id});ck(v.ok,"learn "+id);s=v.state}return s}
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(p=>p.id==="leader-fixed").level=30;input.stage.placements.filter(p=>p.characterId==="soldier").forEach(p=>p.level=30);input.characters.leader.atk=99;
 const g=I.create(input,{combatFactory:C,passiveFactory:P,passiveLoadouts:{leader:build("mobile-infantry",["fleet"]),soldier:build("mobile-infantry",["grit"])},rng:()=>.5});
 await g.start([{characterId:"partner",cell:"5,1"}]);let get=id=>g.snapshot().units.find(u=>u.id===id);ck(get("leader-fixed").move===5,"deployment fleet");before=JSON.stringify(g.snapshot());p=g.prediction("leader-fixed","a1");ck(p.gritNormal&&p.killChance===0&&JSON.stringify(g.snapshot())===before,"live grit prediction pure");
 await g.allyAttack("leader-fixed","a1",false);ck(get("a1").hp===1&&get("a1").gritUsed&&get("a1").sta===9,"live grit committed once");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});
