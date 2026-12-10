const P=require("./passive-rules.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js");
function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 const a={id:"a",side:"ally",cell:"a",hp:100,maxHp:100,atk:30,def:5,dex:10,agi:5,range:1,sp:10,maxSp:10,skillDefinitions:K.armorCandidates()},b={...a,id:"b",side:"enemy",cell:"b",def:20,movementClass:"heavy"};
 let units=[a,b],draws=0;const c=C.create({distance:(x,y)=>x===y?0:1,terrain:()=>({}),passiveRules:P,readUnits:()=>units,rng:()=>{draws++;return .5}});
 ck(P.definitions.length===61&&P.definitions.every(d=>d.implemented&&d.minLevel===null),"all passives level free");
 const f=(ids=[],target=b,mods={},response="normal")=>c.forecast({...a,passiveIds:ids},target,response,mods);
 ck(f().damage===10,"baseline");ck(f(["penetration_1"]).damage===12,"penetration I");ck(f(["penetration_1","penetration_2","penetration_3"]).damage===16,"highest rank only");
 ck(f(["armor_slayer"]).damage===12&&f(["armor_slayer"],{...b,movementClass:"infantry"}).damage===10,"heavy only");
 ck(f(["defense_insight"],b,{},"defend").damage===6&&f(["defense_insight"]).damage===10,"guard only");
 units=[a,b,{...a,id:"friend",cell:"friend"}];ck(f(["encirclement_mastery"]).ignoreDefPercent===20,"encirclement penetration");ck(f(["encirclement_mastery","penetration_3"]).ignoreDefPercent===30,"penetration max");units=[a,b];
 ck(f(["encirclement_mastery"]).ignoreDefPercent===0,"no encirclement");
 const plan=id=>K.plan(a,[id],"before_attack").modifiers;
 ck(K.armorCandidates().length===4&&K.available(a,"before_attack").length===4,"four active choices");
 ck(f(["penetration_3"],b,plan("armor_piercing")).damage===20,"active penetration max 50");
 ck(f([],b,{},"defend").guardReduction===50&&f([],{...b,sta:4,maxSta:10},{},"defend").guardReduction===50,"guard at 40");
 ck(f([],{...b,sta:3,maxSta:10},{},"defend").guardReduction===40&&f([],{...b,sta:1,maxSta:10},{},"defend").guardReduction===30,"guard fatigue thresholds");
 const iron={...b,passiveIds:["ironwall"],sta:1,maxSta:10};
 ck(f([],iron,plan("guard_break"),"defend").guardReduction===20,"ironwall minus fatigue and break");
 ck(f([],iron,{...plan("guard_break"),defendReduction:75},"defend").guardReduction===75,"fortify protected");
 ck(f([],iron,{...plan("guard_break"),incomingReduction:90},"defend").guardReduction===90,"indomitable protected");
 ck(f([],{...b,armorBreakPercent:25}).damage===15,"armor break applied");ck(f(["penetration_3"],{...b,armorBreakPercent:25}).effectiveDef===10.5,"def reduction then max penetration");
 const snap=JSON.stringify([a,b]);ck(f([],b,plan("armor_break")).armorBreakOnHit===25&&draws===0&&JSON.stringify([a,b])===snap,"preview pure");
 ck(c.resolvePrimary(a,b,"normal",{modifiers:plan("armor_break")}).first.armorBreakPercent===25,"hit commits armor break flag");
 ck(!c.resolvePrimary(a,b,"normal",{forceMiss:true,modifiers:plan("armor_break")}).first.armorBreakPercent,"miss no armor break");
 ck(c.resolvePrimary(a,b,"normal",{modifiers:plan("heavy_blow")}).first.extraFatigue===2,"heavy blow hit");
 ck(c.resolvePrimary(a,{...b,passiveIds:["veteran"]},"normal",{modifiers:plan("heavy_blow")}).first.extraFatigue===1,"veteran resistance");
 ck(!c.resolvePrimary(a,b,"normal",{forceMiss:true,modifiers:plan("heavy_blow")}).first.extraFatigue,"heavy blow miss");
 const cost=K.plan(a,["armor_piercing"],"before_attack");K.spend(a,cost);ck(a.sp===6,"SP cost");
 return checks
}
const checks=tests();console.log(checks.length+" PASS",checks);
