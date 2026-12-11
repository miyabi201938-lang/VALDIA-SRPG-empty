const I=require("./integration-trial.js"),C=require("./combat-rules.js"),B=require("./area-battle.js"),G=require("./area-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)},sweep=catalog.find(s=>s.id==="area_sweep"),volley=catalog.find(s=>s.id==="area_volley");
 const geo=G.create({cols:8,rows:5}),battle=B.create({area:geo,combat:C.create({distance:geo.distance,terrain:()=>({}),rng:()=>.5})});
 const u={id:"u",characterId:"gareth",classId:"heavy-armor",level:5,side:"ally",cell:"5,2",hp:100,maxHp:100,range:1,atk:40,dex:20,agi:5,def:5,sp:3,skillDefinitions:[sweep]};
 ck(battle.list(u)[0]?.id===sweep.id&&battle.list(u)[0].multiplier===.7,"registered sweep without fixture");
 ck(battle.list({...u,classId:"archer",skillDefinitions:[volley]})[0]?.id===volley.id,"registered volley");
 const archer={...u,classId:"archer",skillDefinitions:[volley]};
 ck(!battle.list({...archer,moved:true}).length&&!battle.list({...archer,movedSteps:1}).length,"volley stationary only");
 ck(battle.list({...u,moved:true}).length===1,"sweep after movement");
 ck(battle.list({...archer,moved:true,skillDefinitions:[{...volley,allowAfterMove:true}]}).length===1,"editor override");
 ck(battle.list({...archer,skillDefinitions:[{...volley,allowAfterMove:undefined}]}).length===1&&!battle.list({...archer,moved:true,skillDefinitions:[{...volley,allowAfterMove:undefined}]}).length,"legacy volley default");

 ck(!battle.list({...u,level:4}).length&&!battle.list({...u,classId:"archer"}).length&&!battle.list({...u,skillDefinitions:[]}).length&&!battle.list({...u,sp:2}).length,"level class learned SP gates");
 ck(battle.list({...u,skillDefinitions:[{...sweep,spCost:2,effects:[{type:"damage_multiplier",value:.9}]}]})[0].multiplier===.9,"edited registration values");
 function fixture(enemy=false){
  const i=I.sample(rules,"allA");i.stage.events=[];i.stage.map.objects=[];i.stage.map.terrainOverrides={};
  i.stage.placements.find(p=>p.id==="a2").cell=enemy?"0,0":"4,1";
  i.stage.placements.find(p=>p.id==="b1").cell=enemy?"4,1":"4,3";
  i.stage.placements.find(p=>p.id===(enemy?"b1":"leader-fixed")).level=5;
  let draws=0;const g=I.create(i,{combatFactory:C,areaFactory:B,areaGeometry:G,rng:()=>{draws++;return .5},chooseResponse:async()=>"defend",spawn:p=>({...i.characters[p.characterId],hp:200,maxHp:200,move:0,range:p.characterId==="soldier"?0:1,atk:p.id===(enemy?"b1":"leader-fixed")?80:1,def:0,dex:30,agi:0,sp:3,maxSp:10,classId:p.id===(enemy?"b1":"leader-fixed")?"heavy-armor":"mobile-infantry",skillDefinitions:p.id===(enemy?"b1":"leader-fixed")?[sweep]:[]})});return {g,draws:()=>draws}
 }
 const {g,draws}=fixture();await g.start([{characterId:"partner",cell:"5,1"}]);const old=JSON.stringify(g.snapshot()),id="leader-fixed",p=g.areaPrediction(id,sweep.id,"4,2");
 ck(g.areaSkills(id).some(s=>s.id===sweep.id)&&p.targets.length>=2,"registered player menu and geometry");
 ck(JSON.stringify(g.snapshot())===old&&draws()===0,"pure preview");
 const out=await g.areaAttack(id,sweep.id,"4,2",false,{});ck(out.accepted&&out.targets.length>=2&&g.snapshot().units.find(u=>u.id===id).sp===0,"registered player execution");
 const h=fixture(true).g;await h.start([{characterId:"partner",cell:"5,1"}]);await h.allyAttack(id,"a1",true);await h.enemyTurn();const state=h.snapshot();
 ck(!state.fault&&state.phase==="ally"&&state.logs.some(l=>l.includes("薙ぎ払い（SP -3）"))&&state.units.find(u=>u.id==="b1").sp===0,"registered enemy AI execution");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});