const P=require("./passive-rules.js"),C=require("./combat-rules.js"),I=require("./integration-trial.js"),K=require("./skill-rules.js"),U=require("./support-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 function learn(s,id){const r=P.change(s,{type:"learn",id});ck(r.ok,"learn "+id);return r.state}
 ck(P.definitions.every(d=>d.minLevel===null),"all 61 level gates absent");
 let s=P.initial("mobile-infantry",9);s=learn(s,"critical_power_1");s=learn(s,"critical_power_2");ck(P.active(s).join()==="critical_power_2","rank II at Lv9");
 ck(!P.change(s,{type:"learn",id:"critical_power_3"}).ok,"points remain required");ck(!P.change(P.initial("mobile-infantry",30),{type:"learn",id:"critical_power_3"}).ok,"prerequisite retained");ck(!P.change(P.initial("mobile-infantry",30),{type:"learn",id:"ironwall"}).ok,"class retained");
 const high=learn(P.initial("mobile-infantry",30),"fleet");ck(P.change(high,{type:"level",level:10}).ok===false,"budget prevents invalid level down");ck(P.change(high,{type:"level",level:11}).ok,"level down allowed when budget sufficient");
 const h={hp:50,maxHp:100,passiveIds:["healing_mastery","natural_heal"]};ck(P.heal(h,20)===25&&h.hp===75,"heal 1.25");ck(P.recoverHp(h)===12&&h.hp===87,"regen mastery");ck(P.heal(h,20)===13,"heal capped");h.hp=0;ck(P.heal(h,20)===0,"no resurrection");
 const a={id:"a",side:"ally",hp:20,cell:"0,0",range:1,sp:3},b={id:"b",side:"enemy",hp:20,cell:"1,0",range:1,sp:3},w={id:"w",name:"bow",side:"ally",hp:20,cell:"2,0",range:2,sp:2,passiveIds:["support_mastery","support_shot_mastery"],skillDefinitions:catalog.filter(s=>s.id==="cover_shot")},ctx={actor:a,target:b,units:[a,b,w]},u=U.create({distance:(x,y)=>x===y?0:1,canAttack:(x,y)=>x.side!==y.side&&x.range>0&&y.hp>0,passiveRules:P});
 let o=u.options("cover_shot",ctx)[0];ck(o.cost===2&&o.effects.additional_strike_percent===65&&w.sp===2,"discount eligible at SP2, preview pure");u.commit("cover_shot",ctx,o.id);ck(w.sp===0&&!u.options("cover_shot",ctx).length,"actual discounted payment once");ck(P.supportCost(w,1)===1&&P.supportCost(w,0)===0&&P.coverPercent(w,80)===80,"floors and stronger value");
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(p=>p.id==="leader-fixed").level=7;input.characters.leader.move=1;input.stage.placements.find(p=>p.id==="a1").cell="4,1";
 const build=learn(P.initial("mobile-infantry",7),"terrain_mastery");
 const g=I.create(input,{combatFactory:C,passiveFactory:P,passiveLoadouts:{leader:build},rng:()=>.5});
 await g.start([{characterId:"partner",cell:"5,1"}]);ck(g.map.effect("4,2","infantry").moveCost===2,"original terrain cost");ck(!g.map.reachable("5,2",1,"infantry").distance.has("4,2"),"normal blocked by budget");ck(g.map.reachable("5,2",1,"infantry",()=>false,1).distance.get("4,2")===1,"discount reach");ck(!g.map.reachable("5,2",1,"infantry",k=>k==="4,2",1).distance.has("4,2"),"occupancy unchanged");ck(g.reachable("leader-fixed").includes("4,2"),"actual ally reach");await g.move("leader-fixed","4,2");ck(g.snapshot().units.find(x=>x.id==="leader-fixed").cell==="4,2","actual move");ck(g.map.effect("4,2","infantry").moveCost===2,"terrain cache unchanged");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});
