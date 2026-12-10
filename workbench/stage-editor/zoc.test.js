const I=require("./integration-trial.js"),C=require("./combat-rules.js"),P=require("./passive-rules.js"),T=require("../terrain-effects/map-adapter.js"),E=require("../terrain-effects/engine.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)};
 const line=k=>[k-1,k+1].filter(n=>n>=0&&n<=4),effect=()=>({canEnter:true,moveCost:1});
 const route=E.reachable({start:0,budget:4,neighbors:line,getEffect:effect,stopsAt:k=>k===1});
 ck(route.distance.has(1)&&!route.distance.has(2),"entry legal, no transit");
 ck(E.reachable({start:1,budget:3,neighbors:line,getEffect:effect,stopsAt:k=>k===1}).distance.has(4),"new movement can leave starting zone");
 ck(!E.reachable({start:0,budget:4,neighbors:line,getEffect:effect,isOccupied:k=>k===1,stopsAt:k=>k===1}).distance.has(1),"occupancy preserved");
 ck(!E.reachable({start:0,budget:1,neighbors:line,getEffect:()=>({canEnter:true,moveCost:2}),stopsAt:k=>k===1}).distance.has(1),"terrain budget preserved");
 const input=I.sample(rules,"allA"),map=T.createMapAdapter(input.stage.map,rules),target={id:"e",side:"enemy",cell:"4,2",hp:50,maxHp:50,range:1,atk:10,def:2,dex:6,agi:6},adj=map.neighbors(target.cell),a={id:"a",side:"ally",cell:adj[0],hp:50,maxHp:50,range:1,atk:12,def:2,dex:6,agi:6};
 const allies=[a,...adj.slice(1,4).map((cell,n)=>({...a,id:"a"+n,cell}))],bow={...a,id:"bow",cell:adj[4],minRange:2,range:3};
 ck(map.zocSources("enemy",target.cell,[target,a,bow,{...a,id:"dead",hp:0},{...a,id:"neutral",side:"neutral"}]).join()==="a","living melee only");
 ck(map.zocSources("ally",a.cell,[target,a]).includes("e"),"both sides");
 let units=[target,a],count=(x,y)=>map.zocSources(y.side,y.cell,[...units.filter(u=>u.id!==x.id&&u.id!==y.id),x,y]).length;
 const combat=C.create({distance:(x,y)=>x===y?0:map.neighbors(x).includes(y)?1:2,terrain:()=>({}),passiveRules:P,readUnits:()=>units,zocCount:count,rng:()=>.5});
 const baseline=combat.forecast(a,target,"normal");ck(baseline.encirclement.count===1&&baseline.encirclement.damagePercent===0,"one source no bonus");
 for(const n of [2,3,4]){units=[target,...allies.slice(0,n)];const f=combat.forecast(a,target,"normal");const percent=(n-1)*5;ck(f.encirclement.damagePercent===percent&&f.damage===Math.floor(baseline.damage*(1+percent/100)+1e-9)&&f.rawHit-baseline.rawHit===(n===2?10:n===3?15:20),"base percentage "+n)}
 const f=combat.forecast({...bow,cell:"6,2"},target,"normal");ck(f.encirclement.count===4&&f.encirclement.damagePercent===15,"ranged attack benefits without creating ZOC"); // replaces no other ally, fourth source remains
 const weak=combat.forecast({...a,atk:3},target,"normal"),strong=combat.forecast({...a,atk:102},target,"normal");ck(weak.damage===1&&strong.damage===115,"percentage scales and minimum damage preserved");
 const fifth={...a,id:"fifth",cell:adj[5]};units=[...units,fifth];ck(combat.forecast(a,target,"normal").encirclement.damagePercent===15,"four or more cap");
 const withPassive=combat.forecast({...a,passiveIds:["encirclement","encirclement_mastery"]},target,"normal");ck(withPassive.passiveEffects.some(x=>x.id==="encirclement")&&withPassive.ignoreDefPercent===20&&withPassive.damage===Math.floor((a.atk-target.def*.8)*1.15*1.15+1e-9),"shared passive condition and independent multiplier");
 units=[target,a,{...a,id:"other",cell:adj[1],hp:0}];ck(combat.forecast(a,target,"normal").encirclement.count===1,"dead source removed");
 units=[target,...allies.slice(1,3),a];ck(combat.forecast({...a,cell:"6,2",range:3},target,"normal").encirclement.count===2,"hypothetical position replaces old actor");
 const sample=I.sample(rules,"allA");sample.stage.events=[];sample.characters.leader.move=5;sample.stage.placements[0].level=30;
 const build=P.change(P.initial("mobile-infantry",30),{type:"learn",id:"canto"}).state;
 const game=I.create(sample,{combatFactory:C,passiveFactory:P,passiveLoadouts:{leader:build},zocEnabled:true,rng:()=>.5});
 await game.start([{characterId:"partner",cell:"5,1"}]);const before=game.snapshot(),leader=before.units.find(u=>u.id==="leader-fixed"),reachable=game.reachable(leader.id);
 const stop=reachable.find(k=>k!==leader.cell&&game.zocSources("ally",k).length&&game.map.neighbors(k).includes("4,2"));
 ck(!!stop,"live ZOC destination");await game.move(leader.id,stop);ck(game.snapshot().units.find(u=>u.id===leader.id).zocStopped,"live movement flagged");await game.allyAttack(leader.id,"a1",true);ck(game.cantoRemaining(leader.id)===0,"canto cannot bypass stop");
 await game.enemyTurn();const after=game.snapshot();ck(!after.fault,"live enemy turn with ZOC");ck(after.units.filter(u=>u.side==="enemy"&&u.hp>0).every(u=>u.moveCostUsed<=u.move),"enemy movement budget");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});