// Optional stage music ID, existing stage/checkpoint input and safe catalog paths.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),M=require("./model.js"),I=require("./integration-trial.js"),rules=require("../terrain-effects/terrain-draft.json");
(async()=>{
 const base=I.sample(rules);assert.equal(base.stage.battleBgmId,undefined);assert.equal(M.battleBgm().scene,"battle");assert.equal(M.battleBgm().path,"Iron & Dust - Instrumental Take 2.mp3");
 const options=M.battleBgmOptions();assert.equal(new Set(options.map(v=>v.id)).size,options.length);assert.equal(new Set(options.map(v=>v.scene)).size,options.length);
 for(const item of options){
  if(item.path)assert.match(item.path,/^(?:music\/)?[^/]+\.mp3$/);
  const x=structuredClone(base);x.stage.battleBgmId=item.id;
  const opened=M.open(x.stage,x.rules,x.characters);assert.equal(opened.data.battleBgmId,item.id);
  const game=I.create(x);assert.equal(game.stage.battleBgmId,item.id);await game.start([{characterId:"partner",cell:"6,1"}]);assert.equal(game.snapshot().phase,"ally");
 }
 for(const bad of ["https://example.com/song.mp3","../../x.mp3","__proto__","unknown",null,{}]){const x=structuredClone(base);x.stage.battleBgmId=bad;assert.throws(()=>M.open(x.stage,x.rules,x.characters),/戦場BGM/)}
 options[0].path="bad";assert.equal(M.battleBgm().path,"Iron & Dust - Instrumental Take 2.mp3");
 assert.equal(M.battleBgm("silent").path,null);assert.equal(M.battleBgm("silent").scene,"silent");
 assert.deepEqual(M.open(base.stage,base.rules,base.characters).data,base.stage);
 // Test the actual scene resolver (formal battle, trial opt-in, and earlier story/MV priority).
 const resolver=fs.readFileSync(path.join(__dirname,"integration-preview.js"),"utf8").match(/^function desiredAudio\(\)\{.*\}$/m)?.[0];assert.ok(resolver);
 const resolve=new Function("storyScreen","audioOverride","game","$","currentBattleBgm",resolver+";return desiredAudio()");
 const run=(screen,over,id,preview=false)=>resolve(screen,over,{},()=>({checked:preview}),()=>M.battleBgm(id));
 assert.equal(run("battle",null,"storm"),"battle-storm");assert.equal(run("battle",null,"silent"),"silent");assert.equal(run("battle",null,undefined),"battle");
 assert.equal(run("battle","story","storm"),"story");assert.equal(run("battle","movie","storm"),"movie");assert.equal(run("intro",null,"storm"),"silent");assert.equal(run("title",null,"storm"),"title");assert.equal(run("intermission",null,"storm"),"intermission");assert.equal(run("trial",null,"storm"),"silent");assert.equal(run("trial",null,"storm",true),"battle-storm");
 console.log("PASS legacy default, every catalog ID, stage JSON retention, battle start, silent, untrusted URL/ID rejection");
})().catch(e=>{console.error(e);process.exitCode=1});
