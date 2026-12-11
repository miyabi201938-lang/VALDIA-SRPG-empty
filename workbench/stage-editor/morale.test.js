const I=require("./integration-trial.js"),C=require("./combat-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)},eq=(a,b)=>Math.abs(a-b)<.00001;
 const unit=(id,side="enemy",group="A",training=.5,cell="1,0")=>({id,side,group,cell,hp:20,maxHp:20,ai:{training,morale:.6}});
 const a=unit("a","ally",null),d=unit("d"),n=unit("n","enemy","A",0),v=unit("v","enemy","A",1),outside=unit("o","enemy","B",.5,"8,0"),near=unit("near","enemy","B",.5,"2,0");
 const all=[a,d,n,v,outside,near];all.forEach(I.initMorale);d.hp=0;const groups=[{id:"A",commander:"d"},{id:"B"}],dist=(a,b)=>Math.abs(parseInt(a)-parseInt(b));
 const rows=I.moraleLoss(a,d,all,groups,dist);
 ck(rows.length===4,"loss targets and kill reward");ck(eq(n.currentMorale,.36)&&eq(v.currentMorale,.48),"commander shock and training resistance");ck(eq(outside.currentMorale,.6)&&eq(near.currentMorale,.54),"nearby only outside squad");ck(eq(a.currentMorale,.64),"kill reward");ck(d.currentMorale===.6,"dead not modified");
 const friend=unit("f","ally",null,0),enemy=unit("e","enemy",null,0);I.initMorale(friend);I.initMorale(enemy);I.moraleChange(friend,-.2);I.moraleChange(enemy,-.2);ck(friend.currentMorale>enemy.currentMorale,"elite player resistance");I.moraleChange(friend,9);I.moraleChange(enemy,-9);ck(friend.currentMorale===1&&enemy.currentMorale===0,"bounded");
 const defaults=[{side:"ally"},{side:"enemy"}];defaults.forEach(I.initMorale);ck(defaults[0].currentMorale===.85&&defaults[1].currentMorale===1,"defaults");
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.groups[0].commander="a1";input.characters.leader.atk=100;input.characters.leader.dex=30;input.characters.soldier.move=0;input.characters.reserve.move=0;
 const g=I.create(input,{combatFactory:C,rng:()=>.5,spawn:p=>{const x=input.characters[p.characterId];return {...x,maxHp:x.hp,sp:10,maxSp:10,skillDefinitions:p.characterId==="partner"?[I.tauntCandidate()]:[]}}});
 await g.start([{characterId:"partner",cell:"5,1"}]);let s=g.snapshot();ck(s.units.every(u=>Number.isFinite(u.currentMorale)),"live init");const before=JSON.stringify(s);g.prediction("leader-fixed","a1");ck(JSON.stringify(g.snapshot())===before,"forecast does not change morale");await g.allyAttack("leader-fixed","a1",false);s=g.snapshot();
 ck(s.units.find(u=>u.id==="a1").hp===0,"confirmed kill");ck(eq(s.units.find(u=>u.id==="a2").currentMorale,.82)&&eq(s.units.find(u=>u.id==="leader-fixed").currentMorale,.89),"live commander and kill effects");
 ck(s.logs.some(l=>l.includes("士気（仲間の撃破・戦果）")),"event log");ck(I.tauntPlan({...a,sp:3,skillDefinitions:[I.tauntCandidate()]},{...n,currentMorale:.82,hp:20},dist).chance>I.tauntPlan({...a,sp:3,skillDefinitions:[I.tauntCandidate()]},{...n,currentMorale:1,hp:20},dist).chance,"current morale changes taunt");
 ck(s.units.find(u=>u.id==="deploy-partner").acted===false,"player control unchanged");await g.enemyTurn();s=g.snapshot();ck(!s.fault&&s.phase==="ally","live turn completes");ck(s.units.find(u=>u.id==="a2").currentMorale>=.82&&s.units.find(u=>u.id==="a2").currentMorale<=1,"bounded regrouping");return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});