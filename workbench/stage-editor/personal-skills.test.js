const K=require('./skill-rules.js'),C=require('./combat-rules.js'),catalog=require('../../tools/character-skills/catalog.json').skills;
const tests=function tests(K,C,catalog){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},bad=(f,n)=>{let ok=false;try{f()}catch{ok=true}ck(ok,n)};
 const u={hp:50,sp:15,maxSp:20,acted:false,skillDefinitions:catalog};
 const c=C.create({distance:()=>1,terrain:()=>({}),rng:()=>.5});
 const a={side:"ally",cell:"0",hp:100,atk:40,dex:5,agi:5,def:0,range:1},b={side:"enemy",cell:"1",hp:100,atk:10,dex:5,agi:5,def:0,range:1};
 const plan=(ids)=>K.plan(u,ids,"before_attack").modifiers,power=plan(["power_strike"]),awaken=plan(["awakening"]),soul=plan(["soul_strike"]);
 for(const [atk,damage] of [[1,5],[8,12],[12,16],[20,26],[30,39],[40,52]])ck(c.forecast({...a,atk},b,"counter",power).damage===damage,"power strike "+atk+"→"+damage);
 ck(c.forecast(a,b,"counter",awaken).damage===60,"awakening");ck(c.forecast(a,b,"counter",soul).damage===80,"soul strike");
 ck(c.forecast(a,b,"counter",plan(["power_strike","awakening"])).damage===78,"distinct skill stacking");ck(K.plan(u,["power_strike","awakening"],"before_attack").cost===8,"combined SP");bad(()=>K.plan({...u,sp:7},["power_strike","awakening"],"before_attack"),"combined SP insufficient");
 ck(c.forecast(a,b,"counter",plan(["sure_hit"])).hit===100,"guaranteed normal hit");ck(c.forecast(a,b,"evade",plan(["sure_hit"])).hitChance===1,"guaranteed hit bypasses independent evade");
 ck(c.forecast(a,b,"counter",plan(["fighting_spirit"])).criticalRate===100,"guaranteed critical");ck(c.resolve(a,b,"counter",{modifiers:plan(["sure_hit","fighting_spirit"])}).first.damage===60,"actual guaranteed critical");
 ck(c.forecast(a,b,"counter",plan(["level_focus"])).hit===95,"focus attack");
 const focus=K.plan(u,["level_focus"],"self_attacked","evade").modifiers;ck(c.forecast(a,b,"evade",focus).evade===50,"focus evade");
 const ind=K.plan(u,["indomitable"],"self_attacked","defend").modifiers;ck(c.forecast(a,b,"defend",ind).damage===4,"indomitable strongest reduction");
 ck(!K.available(u,"before_attack").some(s=>s.id==="long_shot"||s.id==="cavalry_charge"),"unimplemented move conditions not enabled");
 ck(u.sp===15,"forecast and plans pure");return checks
};
const checks=tests(K,C,catalog);console.log(checks.length+' PASS',checks);
