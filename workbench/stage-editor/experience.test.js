const I=require("./integration-trial.js"),C=require("./combat-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)};
 const a={id:"a",characterId:"mira",side:"ally",level:1,maxHp:20},b={id:"b",side:"enemy",level:1,maxHp:20};
 const x=I.createExperience([a,b],{a:90}),strike=(id,extra={})=>x.strike({eventId:id,actor:a,target:b,before:20,after:10,hit:true,kind:"attack",...extra});
 ck(strike("1")===12,"actual damage");let r=x.snapshot().units[0];ck(r.level===2&&r.exp===2&&r.earned===12,"level carry");ck(strike("1")===0,"duplicate event");ck(strike("2",{before:1,after:0})===23,"remaining HP plus kill");ck(strike("3",{before:20,after:20,hit:false})===1,"miss");ck(strike("4",{before:0,after:0})===0,"dead target");ck(strike("5",{actor:b,target:a})===0,"enemy excluded");
 const area=I.createExperience([a,b]);for(let n=0;n<4;n++)area.strike({eventId:"a"+n,groupId:"same",actor:a,target:{...b,id:"b"+n},before:20,after:0,hit:true,kind:"area"});
 ck(area.snapshot().units[0].earned===60,"area cap");ck(area.snapshot().events.length===4,"per target record");ck(area.credit({eventId:"support",actorId:"a",kind:"defense_order",amount:5})===5,"support event");
 const high=I.createExperience([{...a,level:49}],{a:95});ck(high.credit({eventId:"x",actorId:"a",kind:"attack",amount:60})===5,"cap clamps");ck(high.snapshot().units[0].level===50&&high.snapshot().units[0].exp===0,"max level");ck(high.credit({eventId:"y",actorId:"a",kind:"attack",amount:10})===0,"max no award");
 const multi=I.createExperience([a,{...a,id:"ally2",characterId:"gareth"}]);multi.credit({eventId:"a",actorId:"ally2",kind:"cover",amount:12});ck(multi.snapshot().units[0].earned===0&&multi.snapshot().units[1].earned===12,"actual actor");const snap=multi.snapshot();snap.units[1].earned=900;ck(multi.snapshot().units[1].earned===12,"isolated snapshot");
 const input=I.sample(rules,"allA");input.stage.events=[];input.characters.leader.atk=100;
 const notifications=[];const g=I.create(input,{combatFactory:C,rng:()=>.5,initialExperience:{"leader-fixed":90},onExperienceGain:e=>notifications.push(e)});
 await g.start([{characterId:"partner",cell:"5,1"}]);const before=g.snapshot().experience;g.prediction("leader-fixed","a1");ck(JSON.stringify(before)===JSON.stringify(g.snapshot().experience),"preview no XP");
 await g.allyAttack("leader-fixed","a1");const after=g.snapshot(),row=after.experience.units.find(u=>u.id==="leader-fixed");
 ck(row.level===2&&row.exp===32&&row.earned===42,"live kill XP");ck(after.units.find(u=>u.id==="leader-fixed").level===1,"growth deferred");ck(after.experience.events.length===1,"one event");ck(!after.fault,"battle continues");ck(notifications.length===1&&notifications[0].beforeLevel===1&&notifications[0].beforeExp===90&&notifications[0].level===2&&notifications[0].exp===32&&notifications[0].gained===42,"confirmed XP notification exactly once with rollover");
 const g2=I.create(I.sample(rules,"allA"),{combatFactory:C,rng:()=>.5});await g2.start([{characterId:"partner",cell:"5,1"}]);await g2.allyAttack("leader-fixed","a1",true);ck(g2.snapshot().experience.events.some(v=>v.kind==="attack"&&v.amount===1),"live miss");await g2.enemyTurn();ck(g2.snapshot().experience.events.some(v=>v.kind==="counter"&&v.actorId==="leader-fixed"),"live counter");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});