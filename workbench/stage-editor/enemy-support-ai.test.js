const I=require("./integration-trial.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js"),S=require("./support-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 function fixture(mode,planned=true,active=true){
  const i=I.sample(rules,"allA");i.stage.events=[];i.stage.map.objects=[];i.stage.map.terrainOverrides={};i.stage.alertMode=active?"immediate":"firstAttack";i.stage.groups[0].start={mode:"all",conditions:[{type:active?"immediate":"groupAttacked"}],delayRounds:0};i.stage.groups[0].mission={profile:"wait"};
  i.stage.placements.find(u=>u.id==="a2").cell="4,1";i.stage.placements.find(u=>u.id==="b1").cell="3,2";
  const defs=(...ids)=>catalog.filter(s=>ids.includes(s.id)),choices=[];
  const g=I.create(i,{combatFactory:C,skillFactory:K,supportFactory:S,rng:()=>.5,chooseDefense:planned?async info=>{const p=info.preview({}, "defend",[]);choices.push(p);return {selection:p.selection,response:p.response,reactionIds:p.reactionIds}}:null,chooseResponse:async()=>"defend",spawn:p=>{
   const c=i.characters[p.characterId],base={...c,maxHp:c.hp,sp:10,maxSp:10,move:0,skillDefinitions:[],dex:30,agi:0};
   if(p.side==="ally")return {...base,hp:200,maxHp:200,atk:mode==="defense"?45:1,def:0};
   if(p.id==="a1")return {...base,hp:mode==="defense"?20:100,maxHp:mode==="defense"?20:100,atk:35,def:0};
   if(p.id==="a2")return {...base,hp:100,maxHp:100,atk:35,def:15,range:mode==="defense"?1:3,sp:mode==="defense"?3:6,skillDefinitions:mode==="defense"?defs("bodyguard"):defs("attack_order","cover_shot")};
   return {...base,hp:100,maxHp:100,range:0,sp:3,skillDefinitions:mode==="defense"?defs("defense_order"):[]}
  }});return {g,choices};
 }
 for(const planned of [true,false]){
  const {g}=fixture("defense",planned);await g.start([{characterId:"partner",cell:"5,1"}]);
  const snap=()=>JSON.stringify(g.snapshot()),before=snap(),p=g.battlePreview("leader-fixed","a1");
  ck(p.actualId==="a2"&&p.guard?.unitId==="a2"&&p.defense?.unitId==="b1","automatic guard and defense prediction "+planned);
  ck(!p.guards.length&&!p.defenses.length&&!p.selection.guard&&!p.selection.defense&&snap()===before,"enemy choice hidden, pure "+planned);
  await g.allyAttack("leader-fixed","a1",false,[],planned?{}:null);
  const s=g.snapshot(),u=id=>s.units.find(u=>u.id===id);
  ck(u("a1").hp===20&&u("a2").hp<100,"guard redirects "+planned);
  ck(u("a2").sp===0&&u("b1").sp===0&&!u("a2").acted&&!u("b1").acted,"defense and guard cost once "+planned);
 }
 for(const planned of [true,false]){
  const {g,choices}=fixture("offense",planned);await g.start([{characterId:"partner",cell:"5,1"}]);await g.enemyTurn();const s=g.snapshot(),u=s.units.find(u=>u.id==="a2");
  ck(!s.fault&&s.phase==="ally","enemy turn completes "+planned);
  ck(s.logs.filter(l=>l.includes("攻撃指揮（SP -3）")).length===1&&s.logs.filter(l=>l.includes("援護射撃（SP -3）")).length===1,"offensive support once "+planned);
  ck(u.sp===0&&s.logs.some(l=>l.includes("援護：")),"cover and order spent "+planned);
  if(planned)ck(choices.some(p=>p.order?.unitId==="a2"&&!p.selection.order&&!p.orders.length),"automatic order included in player defense forecast");
 }
 const {g}=fixture("defense",true,false);await g.start([{characterId:"partner",cell:"5,1"}]);const p=g.battlePreview("leader-fixed","a1");ck(!p.guard&&!p.defense,"dormant enemies excluded");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});