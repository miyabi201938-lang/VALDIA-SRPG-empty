const assert=require("node:assert/strict"),S=require("./manager.js");
const x=S.initial(),c=x.chapters[0];c.stage={schema:"valdia-stage-draft",version:1,id:c.id,designVersion:x.designVersion,events:[],map:{}};
const add=(id,phase="before",round=1,type="dialogue")=>x.scenes.push({id,chapter:c.id,title:id,type,phase,round,source:"stages/"+c.id+"/"+id+".json",adopted:false});
const req=()=>S.buildRequest(x,{},v=>v,v=>v);
assert.equal(req().files["stages/story-manifest.json"].stageScenes[c.id].before.length,0);
add("a");add("b");S.adopt(x,"a");assert.equal(req().files["stages/story-manifest.json"].stageScenes[c.id].before.length,1);
S.adopt(x,"b");assert.equal(x.scenes.find(v=>v.id==="a").adopted,false);assert.equal(x.scenes.length,5);assert.match(req().files["stages/story-manifest.json"].stageScenes[c.id].before[0].path,/b\.json$/);
S.adopt(x,"a",false);assert.equal(req().files["stages/story-manifest.json"].stageScenes[c.id].before.length,2);
add("r1","round",1);add("r2","round",2);S.adopt(x,"r1");S.adopt(x,"r2");assert.equal(req().files["stages/"+c.id+"/stage.json"].events.length,2);
add("m","before",1,"movie");S.adopt(x,"m");S.adopt(x,"b");assert.equal(req().files["stages/story-manifest.json"].stageScenes[c.id].before.length,2);
const legacy=S.initial();delete legacy.scenes[0].adopted;legacy.scenes[0].phase="unused";const migrated=S.validate(legacy);assert.equal(migrated.scenes[0].phase,"before");assert.equal(migrated.scenes[0].adopted,false);
const old={...legacy.scenes[0],id:"legacy-custom",phase:"before",source:"stages/"+c.id+"/custom.json"};legacy.scenes.push(old);assert.equal(S.validate(legacy).scenes.at(-1).adopted,true);
console.log("scenario adoption PASS");

const beforeDelete=JSON.stringify(x),removed=S.removeScene(x,"b");assert.equal(JSON.stringify(x),beforeDelete);assert.equal(removed.scenes.some(v=>v.id==="b"),false);assert.equal(removed.scenes.length,x.scenes.length-1);assert.equal(removed.scenes.some(v=>v.id==="a"),true);assert.equal(removed.scenes.some(v=>v.id==="m"),true);assert.equal(S.buildRequest(removed,{},v=>v,v=>v).files["stages/story-manifest.json"].stageScenes[c.id].before.length,1);
const noCandidate=S.removeScene(x,"ch1-pre");assert.equal(noCandidate.scenes.some(v=>v.id==="ch1-pre"),false);
assert.throws(()=>S.removeScene(x,"missing"),/対象/);assert.throws(()=>S.removeScene(x,"m"),/会話案/);
console.log("scenario delete PASS");

add("r10","round",10);add("r3","round",3);add("r3b","round",3);add("r2b","round",2);
assert.equal(JSON.stringify(S.roundGroups(x.scenes).map(([n,g])=>[n,g.map(v=>v.id)])),JSON.stringify([[1,["r1"]],[2,["r2","r2b"]],[3,["r3","r3b"]],[10,["r10"]]]));
S.adopt(x,"r3");S.adopt(x,"r3b");assert.equal(x.scenes.find(v=>v.id==="r3").adopted,false);assert.equal(x.scenes.find(v=>v.id==="r2").adopted,true);assert.equal(x.scenes.find(v=>v.id==="r3b").adopted,true);
assert.equal(S.samePlace(x.scenes.find(v=>v.id==="r3"),x.scenes.find(v=>v.id==="r3b")),true);assert.equal(S.samePlace(x.scenes.find(v=>v.id==="r3"),x.scenes.find(v=>v.id==="r2")),false);
const rr=S.removeScene(x,"r10");assert.equal(S.roundGroups(rr.scenes).some(([n])=>n===10),false);
console.log("scenario round grouping PASS");
{
 const base=S.initial(),chapter=base.selected;
 const draft={id:"existing",chapter,title:"案1",type:"dialogue",round:1,phase:"afterFirstBattle",source:"",adopted:false};
 base.scenes.push(draft);
 const migrated=S.withAlarm(base),alarm=migrated.scenes.at(-1);
 assert.deepEqual(S.withAlarm(migrated),migrated);
 assert.deepEqual(migrated.scenes.at(-2),draft);
 assert.equal(alarm.adopted,true);
 assert.equal(alarm.source,"stages/"+chapter+"/scenes/ch1-alarm.json");
 assert.equal(require("../../"+alarm.source).lines.length,2);
 draft.adopted=true;assert.equal(S.withAlarm(base).scenes.at(-1).adopted,false);
 const deleted=S.removeScene(migrated,alarm.id);
 assert.deepEqual(S.withAlarm(deleted),deleted);
 console.log("PASS alarm migration and candidate preservation")
}
{
 const story=require('../../stages/story-manifest.json'),stage=require('../../'+story.stageFiles[story.stageIds[0]]);
 const rows=S.registeredRows(story,stage);
 const baseUrl="https://example.org/game/";
 const adv=require('../dialogue-editor/runtime.js').create({baseUrl}),movie=require('../movie-editor/runtime.js').create({baseUrl});
 assert.equal(rows.length,11);assert.equal(new Set(rows.map(r=>r.key)).size,11);
 for(const r of rows){
  assert.equal(r.uses,1);
  const d=require('../../'+r.source);
  (r.type==='movie'?movie:adv).validate(d);
  console.log(r.label,d.title||d.scenes[0].name)
 }
 assert.equal(rows.find(r=>r.label==='初回攻撃後').scene,"ch1-enemy-alarm");
 const copy=structuredClone(stage);copy.events.push({...copy.events[0],id:'repeat'});
 assert.equal(S.registeredRows(story,copy).filter(r=>r.uses===2).length,2);
}

// Music-only registration does not rebuild or replace a chapter's events.
const audioStage={id:"music",factionBgmIds:{ally:"iron-chant",enemy:"silent"},events:[{id:"keep"}]};
const audioReq=S.musicRegistration({id:"music",stage:audioStage});
assert.deepEqual(audioReq.factionBgmIds,{ally:"iron-chant",enemy:"silent"});
assert.equal(audioReq.stageId,"music");assert.equal(audioReq.events,undefined);
assert.deepEqual(S.mergeFactionMusic({id:"music",events:[{id:"keep"}]},audioStage).factionBgmIds,audioStage.factionBgmIds);
assert.throws(()=>S.musicRegistration({id:"music",stage:{...audioStage,factionBgmIds:{third:"storm"}}}));
