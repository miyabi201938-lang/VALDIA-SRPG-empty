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
const game=Trial.create(plan.input,{spawn:plan.spawn,combatFactory:combat,skillFactory:require(root+'skill-rules.js'),skillCatalog:skills,passiveFactory:passive,areaFactory:require(root+'area-battle.js'),areaGeometry:require(root+'area-rules.js'),supportFactory:require(root+'support-rules.js'),dialogue,zocEnabled:true,chooseResponse:async context=>context.defaultResponse});
await game.start(dep.list());let s=game.snapshot();console.log('phase',s.phase,'units',s.units.length,'heard',heard.length);assert.equal(s.phase,'ally');assert.equal(s.units.length,16);assert.equal(heard.length,3);
const before=s.units.filter(u=>u.side==='enemy').map(u=>u.cell);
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
s=game.snapshot();assert.equal(s.alerted,true);assert.equal(heard.length,4);assert.match(heard[3],/batch-stage/);console.log('PASS genuine first attack by',heard[3].split('-').at(-1),'round',s.round,'enemy alerted');
const beforeAlerted=s.units.filter(u=>u.side==='enemy').map(u=>u.cell);await game.enemyTurn();s=game.snapshot();assert.ok(!s.fault);assert.notDeepEqual(s.units.filter(u=>u.side==='enemy').map(u=>u.cell),beforeAlerted);assert.equal(heard.length,4);console.log('PASS enemy action after alert; first attack scene not repeated');
const runtime=require(root+'runtime.js');assert.equal(runtime.outcome(stage,{units:s.units.map(u=>u.side==='enemy'?{...u,hp:0}:u),completedRounds:0,pendingEnemyReinforcement:false,defeatedCharacterIds:[]}), 'victory');assert.equal(runtime.outcome(stage,{units:s.units.map(u=>u.characterId==='mira'?{...u,hp:0}:u),completedRounds:0,pendingEnemyReinforcement:false,defeatedCharacterIds:['mira']}),'defeat');
await scenes.run('victory');await scenes.run('defeat');assert.equal(heard.length,6);console.log('PASS scene dispatch for before/start/victory/defeat (victory/defeat invoked directly, not completed battle)');
console.log('deployment',dep.list(),'remaining',s.round);
})().catch(e=>{console.error(e.stack);process.exitCode=1});
