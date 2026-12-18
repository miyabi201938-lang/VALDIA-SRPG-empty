const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8'));
const reg=read;
const stagePath='stages/stage-01-night-forest-ambush/stage.json';
const stage=reg(stagePath),story=reg('stages/story-manifest.json'),rules=reg('workbench/terrain-effects/terrain-draft.json');
const root='./', Host=require(root+'chapter-host.js'), Campaign=require(root+'campaign-save.js'), Trial=require(root+'integration-trial.js'), Model=require(root+'model.js'), Bridge=require(root+'character-adapter.js'), combat=require(root+'combat-rules.js'), passive=require(root+'passive-rules.js');
(async()=>{
const [{engine},{designer},{growthRules},{registrationRuntime}]=await Promise.all(['model','designer','growth-rules','registration-runtime'].map(p=>import('../../tools/character-build-v2/'+p+'.js')));
const catalog=read('tools/class-equipment/catalog.json'),skills=read('tools/character-skills/catalog.json').skills,entry=read('tools/character-build-v2/design-library.json').entries.find(e=>e.id===story.designVersion),G=growthRules(),D=designer(catalog,skills,engine,G),R=registrationRuntime(catalog,skills,engine,G),bridge=Bridge.create({designer:D,registrationRuntime:R,entry,seed:42,passiveRules:passive,weaponTraits:combat.weaponTraits});
const levels=Object.fromEntries(Object.entries(entry.design.characters).filter(([,c])=>c.faction==='ally').map(([k,c])=>[k,c.joinLevel]));
assert.deepEqual(Object.values(levels),[1,1,1,1,1]); Campaign.validateStory(story);
const prepared=await Host.prepare({stage,rules,bridge,levels,chapterScenes:story.stageScenes[stage.id],readJson:async p=>reg(p)});
console.log('PASS actual registered characters, stage validation, 9 dialogues',Object.keys(prepared.dialogues).length);
assert.equal(Object.keys(prepared.dialogues).length,9);
const storage={items:new Map(),getItem(k){return this.items.get(k)??null},setItem(k,v){this.items.set(k,v)},removeItem(k){this.items.delete(k)}};
const campaign=Campaign.create({bridge,storage,slot:'1',story});campaign.initialize({campaignId:'chapter1-test',levels});
const plan=campaign.prepare(prepared.input.stage,rules,Object.keys(levels));const dep=Host.deployment(plan.input); assert.equal(dep.ready(),false);
for(const [i,k] of Object.keys(levels).entries())dep.select(k,stage.deployment.cells[i]);
assert.equal(dep.ready(),true);
const heard=[];const dialogue=async a=>{assert.ok(prepared.dialogues[a.path]);heard.push(a.path);return true};
const moviePath='stages/stage-01-night-forest-ambush/movie-opening.json';
assert.equal(Object.keys(prepared.movies).length,1);assert.equal(prepared.movies[moviePath].scenes[0].clips.length,7);
assert.deepEqual(Host.openingPlan(story,stage.id,'new'),{direct:true,before:true});
assert.deepEqual(Host.openingPlan(story,stage.id,'load',campaign.read()),{direct:true,before:true});
assert.deepEqual(Host.openingPlan({...story,id:'qa-only'},stage.id,'new'),{direct:false,before:false});
assert.deepEqual(Host.openingPlan(story,stage.id,'resume',{suspend:{}}),{direct:false,before:false});
assert.deepEqual(Host.openingPlan(story,stage.id,'load',{lastDefeat:{}}),{direct:false,before:false});
const scenes=Host.createChapterScenes(prepared,{dialogue,movie:async a=>{assert.equal(a.path,moviePath);heard.push(a.path);return true}});
await scenes.run('before');assert.deepEqual(heard,[moviePath,story.stageScenes[stage.id].before[1].path]);
await scenes.run('before');assert.equal(heard.length,2);
const marked=campaign.saveDeployment(plan.ticket,[]);assert.deepEqual(marked.deployment,{stageId:stage.id,choices:[]});assert.deepEqual(Host.openingPlan(story,stage.id,'load',marked),{direct:true,before:false});
console.log('PASS approved 7-cut map before dialogue, once per opening, saved deployment skips replay, resume/retry routes preserved');
let alarms=0;const game=Trial.create(plan.input,{onFirstBattleAlarm:()=>{alarms++},spawn:plan.spawn,combatFactory:combat,skillFactory:require(root+'skill-rules.js'),skillCatalog:skills,passiveFactory:passive,areaFactory:require(root+'area-battle.js'),areaGeometry:require(root+'area-rules.js'),supportFactory:require(root+'support-rules.js'),dialogue,zocEnabled:true,chooseResponse:async context=>context.defaultResponse});
await game.start(dep.list());let s=game.snapshot();console.log('phase',s.phase,'units',s.units.length,'heard',heard.length);assert.equal(s.phase,'ally');assert.equal(s.units.length,16);assert.equal(heard.length,3);
assert.equal(alarms,0);const before=s.units.filter(u=>u.side==='enemy').map(u=>u.cell);
await game.enemyTurn();s=game.snapshot();assert.deepEqual(s.units.filter(u=>u.side==='enemy').map(u=>u.cell),before);console.log('PASS no enemy motion until first attack');
let reachable=new Set([stage.deployment.cells[0]]),todo=[...reachable];while(todo.length){let k=todo.shift();for(const n of game.map.neighbors(k))if(!reachable.has(n)&&game.map.effect(n,'mobile').canEnter){reachable.add(n);todo.push(n)}}console.log('mobile passable component',reachable.size,'enemy cells reachable',before.filter(k=>reachable.has(k)).length);
assert.equal(before.filter(k=>reachable.has(k)).length,11);
// Play genuine moves and attacks until first attack triggers; no alteration to units.
for(let round=0;round<12&&!game.snapshot().alerted&&game.snapshot().phase==='ally';round++){
 for(const u of game.snapshot().units.filter(u=>u.side==='ally'&&u.hp>0&&!u.acted)){
  const state=game.snapshot(),enemies=state.units.filter(v=>v.side==='enemy'&&v.hp>0);
  const distance=new Map(),queue=[];for(const v of enemies){distance.set(v.cell,0);queue.push(v.cell)}
  for(let i=0;i<queue.length;i++){let cell=queue[i];for(const n of game.map.neighbors(cell))if(!distance.has(n)&&game.map.effect(n,u.terrainClassId??u.movementClass).canEnter){distance.set(n,distance.get(cell)+1);queue.push(n)}}
  let target=game.targets(u.id)[0];if(!target){let reachable=game.reachable(u.id).filter(k=>k!==u.cell);reachable.sort((a,b)=>(distance.get(a)??999)-(distance.get(b)??999));if(reachable.length&&(distance.get(reachable[0])??999)<(distance.get(u.cell)??999))await game.move(u.id,reachable[0]);target=game.targets(u.id)[0]}
  if(target){await game.allyAttack(u.id,target);break}game.wait(u.id)
 }
 if(!game.snapshot().alerted)await game.enemyTurn()
}
s=game.snapshot();assert.equal(alarms,1);assert.equal(s.alerted,true);assert.equal(heard.length,4);assert.match(heard[3],/batch-stage/);console.log('PASS genuine first attack by',heard[3].split('-').at(-1),'round',s.round,'enemy alerted');
const beforeAlerted=s.units.filter(u=>u.side==='enemy').map(u=>u.cell);await game.enemyTurn();s=game.snapshot();assert.ok(!s.fault);assert.notDeepEqual(s.units.filter(u=>u.side==='enemy').map(u=>u.cell),beforeAlerted);assert.equal(heard.length,4);console.log('PASS enemy action after alert; first attack scene not repeated');
const runtime=require(root+'runtime.js');assert.equal(runtime.outcome(stage,{units:s.units.map(u=>u.side==='enemy'?{...u,hp:0}:u),completedRounds:0,pendingEnemyReinforcement:false,defeatedCharacterIds:[]}), 'victory');assert.equal(runtime.outcome(stage,{units:s.units.map(u=>u.characterId==='mira'?{...u,hp:0}:u),completedRounds:0,pendingEnemyReinforcement:false,defeatedCharacterIds:['mira']}),'defeat');
await scenes.run('victory');await scenes.run('defeat');assert.equal(heard.length,6);console.log('PASS scene dispatch for before/start/victory/defeat (victory/defeat invoked directly, not completed battle)');
// Complete the actual 11-enemy chapter in an isolated accelerated QA fixture.
// Only transient combat stats are boosted; stage objectives, events, routes,
// roster records, campaign ticket, and settlement use the real implementations.
{
 const qaStorage={items:new Map(),getItem(k){return this.items.get(k)??null},setItem(k,v){this.items.set(k,v)},removeItem(k){this.items.delete(k)}};
 const c=Campaign.create({bridge,storage:qaStorage,slot:"1",story});c.initialize({campaignId:"chapter1-victory-qa",levels});
 const p=c.prepare(prepared.input.stage,rules,Object.keys(levels)),d=Host.deployment(p.input);
 for(const [i,id] of Object.keys(levels).entries())d.select(id,stage.deployment.cells[i]);
 const played=[],dialogue=async a=>{played.push(a.path);return true};
 const g=Trial.create(p.input,{spawn:placement=>{const u=p.spawn(placement);if(placement.side==="enemy")return {...u,hp:1,maxHp:1};return {...u,hp:1000,maxHp:1000,atk:1000,def:1000,dex:100,move:8,hitPt:100,weaponProfiles:u.weaponProfiles.map(w=>({...w,atk:1000,hitPt:100}))}},combatFactory:combat,skillFactory:require(root+'skill-rules.js'),skillCatalog:skills,passiveFactory:passive,areaFactory:require(root+'area-battle.js'),areaGeometry:require(root+'area-rules.js'),supportFactory:require(root+'support-rules.js'),dialogue,zocEnabled:true,chooseResponse:async context=>context.defaultResponse,rng:()=>.01});
 await g.start(d.list());
 for(let round=0;round<25&&g.snapshot().phase==="ally";round++){
  for(const u of g.snapshot().units.filter(u=>u.side==="ally"&&u.hp>0&&!u.acted)){
   if(g.snapshot().phase!=="ally")break;
   const enemies=g.snapshot().units.filter(v=>v.side==="enemy"&&v.hp>0);
   const dist=new Map(enemies.map(v=>[v.cell,0])),q=[...dist.keys()];
   for(let i=0;i<q.length;i++)for(const n of g.map.neighbors(q[i]))if(!dist.has(n)&&g.map.effect(n,u.terrainClassId??u.movementClass).canEnter){dist.set(n,dist.get(q[i])+1);q.push(n)}
   let target=g.targets(u.id)[0];
   if(!target){const cells=g.reachable(u.id).filter(k=>k!==u.cell).sort((a,b)=>(dist.get(a)??999)-(dist.get(b)??999));if(cells.length&&(dist.get(cells[0])??999)<(dist.get(u.cell)??999))await g.move(u.id,cells[0]);if(g.snapshot().phase!=="ally")break;target=g.targets(u.id)[0]}
   if(target)await g.allyAttack(u.id,target);else g.wait(u.id);
  }
  if(g.snapshot().phase==="ally")await g.enemyTurn();
 }
 const victory=g.snapshot();assert.equal(victory.units.filter(u=>u.side==="enemy"&&u.hp>0).length,0);assert.equal(victory.phase,"ended");assert.equal(victory.result,"victory");assert.equal(victory.busy,false);assert.equal(victory.fault,null);
 const scene=Host.createChapterScenes(prepared,{dialogue,movie:async()=>true});await scene.run("victory");await scene.run("victory");
 const victoryPath=story.stageScenes[stage.id].victory[0].path;assert.equal(played.filter(x=>x===victoryPath).length,1);
 const result=c.finish(p.ticket,victory);assert.equal(result.status,"settled");assert.equal(c.progress().cleared,true);assert.equal(c.read().completed.length,1);assert.equal(c.finish(p.ticket,victory).status,"already-settled");
 console.log("PASS accelerated actual chapter: all 11 enemies defeated by normal combat, real ended/victory, victory dialogue once, real campaign saved and cleared");
 // Same actual chapter, this time with the production development-only
 // shortcut and memory storage. Neither live stats nor disk saves are mocked.
 const Dev=require(root+"development-test.js"),ordinary=Dev.memoryStorage();
 ordinary.setItem("ordinary-save","unchanged");
 const qa=Dev.storageFor("?devTest=1",ordinary),test=Campaign.create({bridge,storage:qa,slot:"1",story});test.initialize({campaignId:"chapter1-dev",levels});
 const t=test.prepare(prepared.input.stage,rules,Object.keys(levels)),td=Host.deployment(t.input);
 for(const [i,id] of Object.keys(levels).entries())td.select(id,stage.deployment.cells[i]);
 const dev=Trial.create(t.input,{developmentTest:true,spawn:t.spawn,combatFactory:combat,skillFactory:require(root+'skill-rules.js'),skillCatalog:skills,passiveFactory:passive,areaFactory:require(root+'area-battle.js'),areaGeometry:require(root+'area-rules.js'),supportFactory:require(root+'support-rules.js'),dialogue,zocEnabled:true});
 await dev.start(td.list());dev.development.invulnerable(true);dev.development.enemyHpOne();
 assert.ok(dev.snapshot().units.filter(u=>u.side==="enemy").every(u=>u.hp===1));assert.throws(()=>dev.checkpoint());
 const won=await dev.development.defeatEnemies();assert.equal(won.result,"victory");assert.equal(won.phase,"ended");assert.ok(won.units.filter(u=>u.side==="enemy").every(u=>u.hp===0));
 assert.equal(test.finish(t.ticket,won).status,"settled");assert.equal(test.progress().cleared,true);
 assert.equal(ordinary.length,1);assert.equal(ordinary.getItem("ordinary-save"),"unchanged");assert.equal(Dev.storageFor("?devTest=1",ordinary).length,0);
 console.log("PASS actual chapter development shortcut, all 11 enemies, ordinary save isolated, real settlement in memory only");

}

console.log('deployment',dep.list(),'remaining',s.round);
{
// Title deletion integration on fresh isolated storage with the real campaign store.
const vm=require('node:vm'),src=fs.readFileSync(path.join(__dirname,'integration-preview.js'),'utf8');
const getFunction=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const isolated={items:new Map(),getItem(k){return this.items.get(k)??null},setItem(k,v){this.items.set(k,v)},removeItem(k){this.items.delete(k)}};
const cfg={story,bridge},store=(_c,slot)=>Campaign.create({bridge,storage:isolated,slot,story});
for(const slot of ['1','2'])store(cfg,slot).initialize({campaignId:'slot-delete-test-'+slot,levels});
const node=tag=>({tag,textContent:'',children:[],replaceChildren(){this.children=[]},append(...items){this.children.push(...items)}});
const dom={storySlots:node('div'),storyInfo:node('p')};let allow=false,confirmCount=0,managementAllowed=true,saveNotice='';
const sandbox=vm.createContext({document:{createElement:node},$:id=>dom[id],storyMenuMode:'load',storyConfig:cfg,storyStore:store,guard:fn=>fn,openStoryChapter:()=>{},canManageStorySlots:()=>managementAllowed,window:{confirm:()=>{confirmCount++;return allow}},saveMessage:m=>{saveNotice=m},managerRecordSlot:'1'});
vm.runInContext(getFunction('function deleteStorySlot(', 'function downloadSave(')+getFunction('function renderStorySlots(){','function canDeploySystem'),sandbox);
const render=()=>vm.runInContext('renderStorySlots()',sandbox),row=slot=>dom.storySlots.children.find(x=>x.textContent.startsWith('スロット'+slot+'：')),del=slot=>row(slot).children.find(x=>x.textContent==='削除');
const one=store(cfg,'1'),two=store(cfg,'2'),raw1=one.managementSnapshot().raw,raw2=two.managementSnapshot().raw;
render();assert.ok(del('1'));assert.ok(del('2'));assert.equal(row('3'),undefined);
del('1').onclick();assert.equal(confirmCount,1);assert.equal(one.managementSnapshot().raw,raw1);assert.equal(two.managementSnapshot().raw,raw2);
{allow=true;managementAllowed=false;assert.throws(()=>del('1').onclick(),/タイトル/);managementAllowed=true;assert.equal(one.managementSnapshot().raw,raw1)}
const stale=del('1');const k=Array.from(isolated.items.keys()).find(k=>isolated.items.get(k)===raw1);isolated.setItem(k,raw1+' ');assert.throws(()=>stale.onclick(),/保存が変更/);assert.equal(isolated.getItem(k),raw1+' ');
render();del('1').onclick();assert.equal(one.managementSnapshot().raw,null);assert.equal(two.managementSnapshot().raw,raw2);assert.equal(row('1'),undefined);assert.match(saveNotice,/スロット1を削除/);
sandbox.storyMenuMode='new';render();assert.match(row('1').textContent,/空き/);assert.equal(del('1'),undefined);assert.equal(row('2'),undefined);
console.log('PASS title delete: cancel, title-only, stale save refusal, exact slot removal, other slot retained, empty slot available');
}
{
// Exact same six-point geometry is used for drawing and picking.
const MapView=require('./integration-map-view.js'),vm=require('node:vm');
const xy=MapView.center('20,6');assert.equal(MapView.vertices('20,6').length,6);assert.equal(MapView.pick(stage.map.cols,stage.map.rows,...xy),'20,6');
assert.match(MapView.cellTint({selected:true,possible:true}),/^#ffd45e/);assert.match(MapView.cellTint({possible:true}),/^#318eff/);assert.equal(MapView.cellTint({}),null);
const trialDep=Host.deployment(plan.input),input=plan.input,ids=trialDep.allowed,free=stage.deployment.cells;
const statusLines=[],dom={deployCharacter:{value:ids[0]},deployMode:{value:'place'}};
const src=fs.readFileSync(path.join(__dirname,'integration-preview.js'),'utf8');
const sandbox=vm.createContext({$:id=>dom[id],deployment:trialDep,game:{stage,characters:input.characters},deployInspectCell:null,deployInspectId:null,deployInspection:{placements:choices=>[...stage.placements.map(p=>({...p,fixed:true})),...choices.map(p=>({...p,side:'ally',fixed:false}))]},status:s=>statusLines.push(s)});
vm.runInContext(src.slice(src.indexOf('function choosePlacementPerson('),src.indexOf('function drawPlacementToolbar('))+src.slice(src.indexOf('function placeOnHex('),src.indexOf('function drawDeploymentInspection(')),sandbox);
for(let i=0;i<ids.length;i++){assert.equal(dom.deployCharacter.value,ids[i]);vm.runInContext('placeOnHex('+JSON.stringify(free[i])+')',sandbox);assert.equal(trialDep.list().length,i+1)}
assert.ok(trialDep.ready());vm.runInContext('placeOnHex('+JSON.stringify(free[0])+')',sandbox);assert.equal(dom.deployCharacter.value,ids[0]);assert.equal(trialDep.list().length,ids.length);
vm.runInContext('placeOnHex('+JSON.stringify(free[ids.length])+')',sandbox);assert.equal(trialDep.list().find(x=>x.characterId===ids[0]).cell,free[ids.length]);
const before=trialDep.list();vm.runInContext('placeOnHex('+JSON.stringify(stage.placements[0].cell)+')',sandbox);assert.deepEqual(trialDep.list(),before);
console.log('PASS exact hex tint and pick, sequential 5-person placement, reselect and move, fixed enemy unchanged');
}


})().catch(e=>{console.error(e.stack);process.exitCode=1});
