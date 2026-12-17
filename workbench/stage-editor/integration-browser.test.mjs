// Browser end-to-end QA: fixture routes only in an isolated browser context.
// No production manifest, character library, or actual user saves are changed.
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {readFileSync} from "node:fs";
import {resolve,extname,sep} from "node:path";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {engine} from "../../tools/character-build-v2/model.js";
import {growthRules} from "../../tools/character-build-v2/growth-rules.js";
import {designer} from "../../tools/character-build-v2/designer.js";
import {registrationRuntime} from "../../tools/character-build-v2/registration-runtime.js";
const require=createRequire(import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8")),I=require("./integration-trial.js"),B=require("./character-adapter.js"),C=require("./combat-rules.js"),rules=json("../terrain-effects/terrain-draft.json"),library=json("../../tools/character-build-v2/design-library.json"),catalog=json("../../tools/class-equipment/catalog.json"),skills=json("../../tools/character-skills/catalog.json").skills,G=growthRules(),D=designer(catalog,skills,engine,G),R=registrationRuntime(catalog,skills,engine,G),entry=library.entries.find(e=>e.id==="initial-five-v2");
const design=D.addCharacter(entry.design,"qa-only-enemy","通し試験専用敵","mobile-infantry","enemy"),fixtureEntry={...entry,design:{...design,characters:{...design.characters,gareth:{...design.characters.gareth,joinLevel:3}}}},bridge=B.create({designer:D,registrationRuntime:R,entry:fixtureEntry,seed:42,weaponTraits:C.weaponTraits});
const stage=I.sample(rules,"allA").stage;stage.id="qa-only-one";stage.title="通し試験・第1面（本編ではない）";stage.designVersion=entry.id;
const ids={leader:"mira",partner:"gareth",soldier:"qa-only-enemy",reserve:"qa-only-enemy"};for(const p of stage.placements){p.characterId=ids[p.characterId];p.movementClass=bridge.characters[p.characterId].movementClass}
stage.deployment.required=["mira","gareth"];stage.victory={type:"reachCell",side:"ally",cell:"7,2"};stage.defeat={type:"reachCell",side:"ally",cell:"6,2"};stage.events=[];
const stage2={...structuredClone(stage),id:"qa-only-two",title:"通し試験・第2面（本編ではない）",victory:{type:"reachCell",side:"ally",cell:"6,2"},defeat:{type:"defeatCharacter",characterId:"mira"}};
// Isolated, six-faction second chapter: both sides' allies, third force, neutral.
const factionIds=["player","friend","enemy","enemy-aid","third","neutral"],factionNames=["主人公小隊","味方友軍","敵軍","敵友軍","第三勢力","中立勢力"];
stage2.factionConfig={version:1,factions:factionIds.map((id,i)=>({id,name:factionNames[i],control:i===0?"player":"ai"})),turnOrder:factionIds,relations:[]};
for(let i=0;i<factionIds.length;i++)for(let k=i+1;k<factionIds.length;k++)stage2.factionConfig.relations.push({a:factionIds[i],b:factionIds[k],relation:k===5?"neutral":i===0&&k===1||i===2&&k===3?"friendly":"hostile"});
const enemyTemplate=stage2.placements.find(u=>u.side==="enemy");
stage2.placements=[{...stage2.placements.find(u=>u.side==="ally"),factionId:"player",persistent:true}];
stage2.groups=[];
for(const [id,group,factionId,cell] of [["a1","A","enemy","1,1"],["friend-npc","B","friend","0,1"],["third-npc","C","third","2,1"],["enemy-aid-npc","D","enemy-aid","1,2"],["neutral-npc","E","neutral","0,2"]]){
 stage2.groups.push({id:group,name:group+"部隊",factionId,start:{mode:"all",conditions:[{type:"immediate"}]},mission:{profile:"wait"}});
 stage2.placements.push({...enemyTemplate,id,group,factionId,cell,persistent:false,enemySkillsEnabled:false});
}
stage2.alertMode="immediate";
const {cell:unusedCell,...reinforcement}=stage2.placements.find(u=>u.id==="third-npc");
stage2.events=[{id:"qa-diplomacy",name:"戦況変化",once:true,trigger:{type:"round",round:2},actions:[{type:"changeRelation",a:"player",b:"friend",relation:"hostile"},{type:"changeRelation",a:"player",b:"third",relation:"friendly"},{type:"reinforcement",required:false,retryRounds:0,units:[{...reinforcement,id:"third-wave",cells:["0,0"]}]}]}];
const prefix="stages/qa-only/",talk=json("./trial-dialogue.json"),movie={version:1,scenes:[{name:"試験MV",clips:[{src:"assets/title-screen/Valdia_Title_Background_Master.png",ms:50,fade:0,zoom:1,x:0,y:0}]}]};
const route={id:"qa-only",designVersion:entry.id,stageIds:[stage.id,stage2.id],stageFiles:{[stage.id]:prefix+"one.json",[stage2.id]:prefix+"two.json"},stageScenes:{[stage.id]:{before:[{type:"dialogue",path:prefix+"talk.json"},{type:"movie",path:prefix+"movie.json"}],victory:[{type:"dialogue",path:prefix+"talk.json"}],defeat:[{type:"dialogue",path:prefix+"talk.json"}]}}};
const root=process.cwd(),mime={".js":"text/javascript",".mjs":"text/javascript",".json":"application/json",".html":"text/html",".css":"text/css",".png":"image/png",".gif":"image/gif",".webp":"image/webp",".svg":"image/svg+xml",".mp3":"audio/mpeg"};
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));if(!p.startsWith(root+sep))throw Error("path");const f=(await stat(p)).isDirectory()?resolve(p,"index.html"):p;res.setHeader("Content-Type",mime[extname(f)]??"application/octet-stream");res.end(await readFile(f))}catch(e){res.statusCode=404;res.end("not found")}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 await context.addInitScript(()=>{localStorage.setItem("valdia_audio_master_mute_v1","1");localStorage.setItem("valdia_option_map_animation_v1","0")});
 const fixtures={"stages/story-manifest.json":route,[prefix+"one.json"]:stage,[prefix+"two.json"]:stage2,[prefix+"talk.json"]:talk,[prefix+"movie.json"]:movie,"tools/character-build-v2/design-library.json":{...library,entries:library.entries.map(e=>e.id===entry.id?fixtureEntry:e)}};
 await context.route("**/*",async r=>{const u=new URL(r.request().url()),key=decodeURIComponent(u.pathname).slice(1);if(Object.hasOwn(fixtures,key))return r.fulfill({json:fixtures[key]});if(u.hostname!=="127.0.0.1")return r.abort();return r.continue()});
 // Isolated authoring UI: form-built linked event, action order, metadata, export/reload.
 const author=await context.newPage(),authorErrors=[];author.on("pageerror",e=>authorErrors.push(e.message));author.on("dialog",d=>d.accept());
 await author.goto("http://127.0.0.1:"+server.address().port+"/workbench/stage-editor/index.html");
 const aq=id=>author.locator("#"+id),ac=id=>aq(id).click(),af=(id,v)=>aq(id).fill(v),as=(id,v)=>aq(id).selectOption(v);
 await author.waitForFunction(()=>document.getElementById("status").textContent==="反映しました");
 await as("groupId","A");await af("groupName","QA増援部隊");await ac("groupApply");
 await af("eventId","qa-linked");await af("eventName","QA連動");await as("trigger","round");await af("eventValue","2");await as("action","dialogue");await af("actionRef",prefix+"talk.json");await ac("eventApply");
 await as("action","reinforcement");await as("wavePerson","qa-only-enemy");await af("waveId","qa-wave1");await as("waveGroup","A");await af("waveCells","0,0 0,1");await af("waveLevel","3");await af("waveMedicine","1");await ac("waveAddUnit");await ac("eventAppend");
 await as("action","changeGoals");await as("goalSide","victory");await as("goalType","surviveRounds");await af("goalRounds","2");await aq("relativeGoal").check();await ac("eventAppend");
 await af("eventName","QA連動更新");await ac("eventMetaApply");
 const authorEvents=async()=>JSON.parse(await aq("eventJson").inputValue()),linkedActions=async()=>(await authorEvents())[0].actions;
 assert.deepEqual((await linkedActions()).map(a=>a.type),["dialogue","reinforcement","changeGoals"]);assert.equal((await linkedActions())[1].units[0].medicineCount,1);assert.equal((await authorEvents())[0].name,"QA連動更新");
 await aq("eventActions").getByRole("button",{name:"↑",exact:true}).nth(2).click();assert.deepEqual((await linkedActions()).map(a=>a.type),["dialogue","changeGoals","reinforcement"]);
 await aq("eventActions").getByRole("button",{name:"↓",exact:true}).nth(1).click();assert.deepEqual((await linkedActions()).map(a=>a.type),["dialogue","reinforcement","changeGoals"]);
 await aq("eventActions").getByRole("button",{name:"増援を編集",exact:true}).click();assert.match(await aq("waveUnits").innerText(),/qa-wave1/);
 const beforeDuplicate=await authorEvents();await ac("eventApply");assert.deepEqual(await authorEvents(),beforeDuplicate);assert.match(await aq("status").innerText(),/既存ID/);
 await ac("localSave");await author.reload();await author.waitForFunction(()=>document.getElementById("status").textContent==="反映しました");await ac("localLoad");assert.deepEqual(await authorEvents(),beforeDuplicate);assert.deepEqual(authorErrors,[]);
 await ac("factionEnable");await af("factionId","third");await af("factionName","第三勢力");await ac("factionAdd");await as("relationA","player");await as("relationB","third");await as("relationValue","hostile");await ac("relationApply");
 await af("factionId","friend");await af("factionName","味方友軍");await ac("factionAdd");await as("relationA","player");await as("relationB","friend");await as("relationValue","friendly");await ac("relationApply");
 await af("eventId","qa-diplomacy");await af("eventName","停戦");await as("trigger","round");await af("eventValue","4");await as("once","once");await as("action","changeRelation");await as("eventRelationA","player");await as("eventRelationB","third");await as("eventRelationValue","neutral");await ac("eventApply");
 await aq("goalType").locator("xpath=ancestor::details").locator("summary").click();await as("goalType","defeatFaction");await as("goalFaction","third");await as("goalSide","victory");await as("goalJoin","replace");await ac("goalFormApply");assert.deepEqual(JSON.parse(await aq("goals").inputValue()).victory,{type:"defeatFaction",factionId:"third"});
 await ac("localSave");await author.reload();await author.waitForFunction(()=>document.getElementById("status").textContent==="反映しました");await ac("localLoad");assert.ok((await aq("factionList").textContent()).includes("味方友軍"));assert.equal((await authorEvents()).find(e=>e.id==="qa-diplomacy").actions[0].relation,"neutral");assert.deepEqual(authorErrors,[]);await author.close();
 console.log("Linked event authoring UI PASS");
 // Mobile-size touch UI, isolated storage and fixture roster; Chromium emulation, not a physical iPhone.
 const touch=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await touch.route("**/*",async r=>{const u=new URL(r.request().url()),key=decodeURIComponent(u.pathname).slice(1);if(Object.hasOwn(fixtures,key))return r.fulfill({json:fixtures[key]});if(u.hostname!=="127.0.0.1")return r.abort();return r.continue()});
 const ta=await touch.newPage(),te=[];ta.on("pageerror",e=>te.push(e.message));const tq=id=>ta.locator("#"+id);
 await ta.goto("http://127.0.0.1:"+server.address().port+"/workbench/stage-editor/index.html");await ta.waitForFunction(()=>document.getElementById("status").textContent==="反映しました");
 await tq("groupId").selectOption("A");await tq("groupName").fill("タッチ試験部隊");await tq("groupApply").tap();
 await tq("eventId").fill("qa-touch");await tq("eventName").fill("タッチ増援");await tq("trigger").selectOption("round");await tq("eventValue").fill("2");await tq("action").selectOption("reinforcement");await tq("wavePerson").selectOption("qa-only-enemy");await tq("waveId").fill("qa-touch-wave");await tq("waveGroup").selectOption("A");
 await tq("waveCells").fill("0,0");await tq("waveAddUnit").tap();await tq("eventApply").tap();
 const touchEvents=JSON.parse(await tq("eventJson").inputValue());assert.equal(touchEvents[0].actions[0].units[0].id,"qa-touch-wave");
 await tq("localSave").tap();await ta.reload();await ta.waitForFunction(()=>document.getElementById("status").textContent==="反映しました");await tq("localLoad").tap();assert.deepEqual(JSON.parse(await tq("eventJson").inputValue()),touchEvents);assert.deepEqual(te,[]);await touch.close();
 console.log("Mobile viewport linked event authoring PASS");
 const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));let dismissNext=false;page.on("dialog",d=>{if(dismissNext){dismissNext=false;return d.dismiss()}return d.accept()});const url="http://127.0.0.1:"+server.address().port+"/workbench/stage-editor/integration-preview.html",q=id=>page.locator("#"+id),click=id=>q(id).click({timeout:15000});
 const text=async(id,re)=>{try{await page.waitForFunction(({id,source})=>new RegExp(source).test(document.getElementById(id)?.textContent??""),{id,source:re.source},{timeout:15000})}catch(e){console.error("QA wait failed",id,String(re),await page.evaluate(()=>Object.fromEntries(["status","storyInfo","campaignHeading","state","instruction","playTimeNotice"].map(k=>[k,document.getElementById(k)?.textContent]))),errors);throw e}};
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("valdia-story-save-v1:1")));
 async function cell(k){await q("canvas").evaluate((el,k)=>{const [x,y]=window.ValdiaStageMapView.center(k),b=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:b.left+x*b.width/el.width,clientY:b.top+y*b.height/el.height}))},k)}
 async function dialogue(){await q("dialogue").waitFor({state:"visible",timeout:15000});for(let n=0;n<talk.lines.length;n++)await click("next");await q("dialogue").waitFor({state:"hidden"})}
 let buildChecked=false;
 async function depart(withScenes,inspectCell="4,2"){await click("campaignNext");if(withScenes){await dialogue();await q("movieOverlay").waitFor({state:"hidden",timeout:15000})}await q("start").waitFor({state:"visible",timeout:15000});
 assert.equal(await q("playerGuide").evaluate(el=>el.open),false);const guideBefore=await saved();
 await click("deploySystemOpen");await click("deployGuide");assert.equal(await q("playerGuide").evaluate(el=>el.open),true);assert.match(await q("guideContext").innerText(),/勝敗条件/);await click("guideClose");assert.equal(await q("playerGuide").evaluate(el=>el.open),false);assert.deepEqual((await saved()).roster,guideBefore.roster);assert.equal((await saved()).revision,guideBefore.revision);
 const beforeInspect=await saved();assert.equal(await q("deployMode").inputValue(),"place");assert.ok(await q("deployRoster").getByRole("button").count());await q("deployMode").selectOption("inspect");
 await cell(inspectCell);await text("deployUnitText",/通し試験専用敵/);assert.match(await q("deployUnitText").innerText(),/ATK/);
 await cell("5,1");await text("deployTerrainText",/騎兵/);assert.equal(await q("start").isDisabled(),true);
 await q("deployInspectPerson").selectOption("gareth");await click("deployInspectAlly");await text("deployUnitText",/ガレス.*Lv3/);assert.match(await q("deployUnitText").innerText(),/標準斧/);assert.deepEqual((await saved()).roster,beforeInspect.roster);assert.equal((await saved()).revision,beforeInspect.revision);
 await q("deployMode").selectOption("place");await q("deployRoster").locator('button[data-character-id="gareth"]').click();await cell("5,1");
 if(!buildChecked){
  buildChecked=true;const beforeBuild=await saved();
  await click("deployBuildOpen");await text("campaignHeading",/出撃準備：育成・装備変更/);assert.equal(await q("campaignCharacter").inputValue(),"gareth");
  await q("campaignStat").selectOption("DEF");await click("campaignRaise");await text("campaignStatus",/出撃配置 1人を保持/);
  const afterBuild=await saved();assert.equal(afterBuild.revision,beforeBuild.revision+1);assert.equal(afterBuild.roster.gareth.state.alloc[2],beforeBuild.roster.gareth.state.alloc[2]+1);
  assert.deepEqual(afterBuild.roster.mira,beforeBuild.roster.mira);assert.equal(await q("start").isDisabled(),false);
  await click("deployBuildClose");assert.equal(await q("campaignPanel").isHidden(),true);
  await q("deployMode").selectOption("inspect");await cell("5,1");await text("deployUnitText",/ガレス.*Lv3/);assert.match(await q("deployUnitText").innerText(),/初期位置 5,1/);
  await click("deploySystemOpen");await click("deploySave");await q("deploySlotRows").getByRole("button",{name:"保存",exact:true}).nth(0).click();
  await text("deploySystemStatus",/枠 1 に保存/);assert.deepEqual((await saved()).deployment,{stageId:stage.id,choices:[{characterId:"gareth",cell:"5,1"}]});
  await click("deploySave");await q("deploySlotRows").getByRole("button",{name:"保存",exact:true}).nth(1).click();await text("deploySystemStatus",/枠 2 に保存/);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("valdia-story-save-v1:2")).deployment),(await saved()).deployment);
  await click("deploySystemClose");await q("deployMode").selectOption("place");await q("deployRoster").locator('button[data-character-id="gareth"]').click();await click("deployRemove");assert.equal(await q("start").isDisabled(),true);
  await click("deploySystemOpen");await click("deployLoad");await q("deploySlotRows").getByRole("button",{name:"読込",exact:true}).nth(0).click();
  await text("campaignHeading",/インターミッション/);await click("campaignNext");await q("start").waitFor({state:"visible"});assert.equal(await q("start").isDisabled(),false);
  await cell("5,1");await text("deployUnitText",/ガレス.*Lv3/);await click("deploySystemOpen");await click("deployOptions");assert.equal(await q("playerOptions").evaluate(el=>el.open),true);await q("playerOptions").evaluate(el=>el.open=false);
 }
 await click("start");await text("state",/ally/);await q("mapCameraStatus").waitFor({state:"hidden",timeout:15000})}
 let popupChecked=false;
 async function move(to){
  await cell("5,1");await cell(to);
  if(!popupChecked){
   popupChecked=true;assert.equal(await q("mapActionMenu").isVisible(),true);
   await click("mapZoomFit");
   assert.equal(await q("mapSurface").evaluate(el=>el.offsetWidth<=document.querySelector("#board").clientWidth+1&&el.offsetHeight<=document.querySelector("#board").clientHeight+1),true);
   await click("mapZoomIn");await click("mapZoomReset");
   assert.equal(await q("mapZoomValue").innerText(),"100%");
   const inside=await q("mapActionMenu").evaluate(el=>{const a=document.querySelector("#board").getBoundingClientRect(),b=el.getBoundingClientRect();return a.left<=b.left&&b.right<=a.right+1&&a.top<=b.top&&b.bottom<=a.bottom+1});
   assert.equal(inside,true);
   await click("mapActionCancel");assert.equal(await q("mapActionMenu").isHidden(),true);await text("status",/取り消し/);
   await cell(to);assert.equal(await q("mapActionMenu").isVisible(),true);await cell("0,0");assert.equal(await q("mapActionMenu").isHidden(),true);
   await cell(to);assert.equal(await q("mapActionMenu").isVisible(),true);
   console.log("Map zoom, bounded action popup, button and empty-cell cancellation PASS");
  }
  await click("mapConfirmMove");await text("state",/ended/)
 }
 await page.goto(url);await text("storyInfo",/qa-only/);await q("storyTitleArt").waitFor({state:"visible"});
 assert.equal(await q("optionBattleAnimation").inputValue(),"1");await click("storyOptionsArt");await q("optionBattleAnimation").selectOption("4");assert.equal(await q("qaSpeed").inputValue(),"4");assert.equal(await q("qaEnabled").isChecked(),true);
 await page.reload();await text("storyInfo",/qa-only/);await q("storyTitleArt").waitFor({state:"visible"});assert.equal(await q("optionBattleAnimation").inputValue(),"4");assert.equal(await q("qaSpeed").inputValue(),"4");
 await click("storyOptionsArt");await q("optionBattleAnimation").selectOption("0");assert.equal(await q("qaEnabled").isChecked(),false);assert.equal(await page.evaluate(()=>window.ValdiaGamePresentation.playConfirmed({})),"disabled");await q("optionBattleAnimation").selectOption("2");assert.equal(await q("qaSpeed").inputValue(),"2");assert.equal(await q("qaEnabled").isChecked(),true);await q("optionBattleAnimation").selectOption("1");await q("playerOptions").evaluate(el=>el.open=false);
 assert.equal(await q("storySlots").isHidden(),true);await click("storyNewArt");assert.match(await q("storySlots").innerText(),/新規ゲーム：保存先を選択/);await q("storySlots").getByRole("button",{name:"新しく始める"}).first().click();await q("openingPanel").waitFor({state:"visible"});await click("openingBack");await q("openingPanel").waitFor({state:"hidden"});assert.equal(await saved(),null);
 await q("storySlots").getByRole("button",{name:"新しく始める"}).first().click();await q("openingPanel").waitFor({state:"visible"});await click("openingSkip");await text("campaignHeading",/インターミッション/);assert.equal((await saved()).storyId,"qa-only");
 // Use the fixture's Lv3 free points; this must not modify the real shared library.
 await q("campaignCharacter").selectOption("gareth");
 const tree=q("campaignPassives"),tabs=tree.locator(".pt-tabs"),detail=tree.locator(".pt-detail");
 await tabs.getByRole("button",{name:/会心/}).click();
 await tree.locator(".pt-skill").filter({has:page.getByText("急所狙いⅡ",{exact:true})}).click();
 assert.match(await detail.innerText(),/前提不足/);
 assert.equal(await detail.getByRole("button").isDisabled(),true);
 await tree.locator(".pt-skill").filter({has:page.getByText("急所狙いⅠ",{exact:true})}).click();
 await detail.getByRole("button",{name:/習得する/}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem("valdia-story-save-v1:1"))?.roster?.gareth?.state?.owned?.vital===2);
 assert.equal((await saved()).roster.gareth.state.owned.vital,2);

 await depart(true);
 // Confirm a real action before suspension; reload the entire browser page, not just the host.
 await cell("5,2");await click("wait");await text("log",/待機/);
 for(let i=0;i<4&&await q("mapSystemMenu").isHidden();i++)await click("mapCancel");
 await q("mapSystemSuspend").waitFor({state:"visible"});assert.equal(await q("mapSystemSuspend").isDisabled(),false);
 const beforeSuspend=await saved();
 dismissNext=true;await click("mapSystemSuspend");assert.equal(await q("mapSystemMenu").isVisible(),true);assert.equal((await saved()).revision,beforeSuspend.revision);assert.equal((await saved()).suspend,undefined);
 // Simulate quota failure only for the new checkpoint write, not play-time metadata.
 await page.evaluate(revision=>{const original=Storage.prototype.setItem;window.qaRestoreStorage=()=>{Storage.prototype.setItem=original};Storage.prototype.setItem=function(key,value){if(key==="valdia-story-save-v1:1"){const v=JSON.parse(value);if(v.suspend&&v.revision>revision)throw Error("QA storage quota")}return original.call(this,key,value)}},beforeSuspend.revision);
 await click("mapSystemSuspend");await text("status",/QA storage quota/);assert.equal(await q("mapSystemMenu").isVisible(),true);assert.equal((await saved()).revision,beforeSuspend.revision);assert.equal((await saved()).suspend,undefined);assert.deepEqual((await saved()).roster,beforeSuspend.roster);
 await page.evaluate(()=>window.qaRestoreStorage());await click("mapSystemSuspend");await text("storyInfo",/中断セーブしました/);
 const firstSuspend=await saved();assert.equal(firstSuspend.revision,beforeSuspend.revision+1);assert.equal(firstSuspend.suspend.checkpoint.units.find(u=>u.id==="leader-fixed").acted,true);
 assert.deepEqual(firstSuspend.roster,beforeSuspend.roster);
 // Copy a fixture checkpoint to slot 2 to test discard without changing the main playthrough.
 await page.evaluate(()=>localStorage.setItem("valdia-story-save-v1:2",localStorage.getItem("valdia-story-save-v1:1")));
 await page.reload();await text("storyInfo",/qa-only/);assert.equal(await q("source").inputValue(),"sample");await click("storyLoadArt");assert.match(await q("storySlots").innerText(),/戦闘中断・第1ターン/);
 const secondRow=q("storySlots").locator("p").filter({hasText:"スロット2："}),discard=secondRow.getByRole("button",{name:"中断を破棄",exact:true});
 dismissNext=true;await discard.click();assert.equal(await discard.isVisible(),true);
 await discard.click();await text("storyInfo",/中断データを破棄しました/);
 const discarded=await page.evaluate(()=>JSON.parse(localStorage.getItem("valdia-story-save-v1:2")));
 assert.equal(discarded.suspend,undefined);assert.equal(discarded.revision,firstSuspend.revision+1);assert.deepEqual(discarded.roster,firstSuspend.roster);assert.deepEqual(discarded.completed,firstSuspend.completed);assert.deepEqual((await saved()).suspend,firstSuspend.suspend);
 await q("storySlots").getByRole("button",{name:"中断から再開",exact:true}).click();await text("status",/中断セーブから第1ターン/);assert.equal(await q("start").isHidden(),true);assert.equal(await q("dialogue").isHidden(),true);assert.equal(await q("movieOverlay").isHidden(),true);
 assert.deepEqual((await saved()).suspend.checkpoint,firstSuspend.suspend.checkpoint);
 await cell("5,2");assert.equal(await q("wait").isDisabled(),true);
 for(let i=0;i<4&&await q("mapSystemMenu").isHidden();i++)await click("mapCancel");
 await click("mapSystemSuspend");await text("storyInfo",/中断セーブしました/);
 assert.equal((await saved()).revision,firstSuspend.revision+1);
 await q("storySlots").getByRole("button",{name:"中断から再開",exact:true}).click();await text("status",/中断セーブから第1ターン/);
 await move("6,2");await text("instruction",/敗北/);await click("mapBattleResultNext");await dialogue();await text("campaignHeading",/インターミッション/);assert.equal((await saved()).defeatCount,1);assert.equal((await saved()).suspend,undefined);assert.equal((await saved()).deployment,undefined);assert.equal((await saved()).completed.length,0);
 await depart(true);await click("mapCancel");await click("mapSystemSuspend");await text("storyInfo",/中断セーブしました/);await q("storySlots").getByRole("button",{name:"中断から再開",exact:true}).click();await text("status",/中断セーブから第1ターン/);await move("7,2");await text("instruction",/勝利/);await click("mapBattleResultNext");await dialogue();await text("campaignHeading",/インターミッション/);assert.equal((await saved()).completed.length,1);assert.equal((await saved()).suspend,undefined);
 await click("storyExit");await text("storyInfo",/保存スロット/);await click("storyLoadArt");await q("storySlots").getByRole("button",{name:"LOAD"}).first().click();await text("storyInfo",/第2面/);assert.equal((await saved()).roster.gareth.state.owned.vital,2);
 await q("campaignCharacter").selectOption("gareth");const beforeReset=(await saved()).roster.gareth;
 await q("campaignPassives").getByRole("button",{name:"育成ポイント再配分",exact:true}).click();
 await page.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem("valdia-story-save-v1:1")).roster.gareth.state.owned).length===0);
 const afterReset=(await saved()).roster.gareth;assert.deepEqual(afterReset.growthLedger,beforeReset.growthLedger);assert.equal(afterReset.experience,beforeReset.experience);assert.deepEqual(afterReset.state.weapons,beforeReset.state.weapons);
 // Keep the full battle host and UI active; disable only optional animation playback.
 await q("optionBattleAnimation").evaluate(el=>{el.value="0";el.dispatchEvent(new Event("change",{bubbles:true}))});
 await depart(false,"1,1");
 let names=await q("battleFactionList").innerText();assert.match(names,/味方友軍（友好・AI操作）/);assert.match(names,/敵友軍（敵対・AI操作）/);assert.match(names,/第三勢力（敵対・AI操作）/);assert.match(names,/中立勢力（中立・AI操作）/);
 await cell("0,1");await text("enemyWeaponInfo",/味方友軍（AI・操作不可）/);assert.equal(await q("wait").isDisabled(),true);
 const rosterBefore=(await saved()).roster;
 if(await q("mapTurnConfirm").isHidden())await click("turn");await click("mapTurnYes");await text("state",/ターン 2 \/ ally/);await text("battleFactionList",/第三勢力（友好・AI操作）/);await text("battleFactionList",/味方友軍（敵対・AI操作）/);
 await text("log",/第三勢力増援出現/);assert.match(await q("log").innerText(),/味方友軍ターン/);assert.match(await q("log").innerText(),/敵軍ターン/);assert.match(await q("log").innerText(),/中立勢力ターン/);
 for(let i=0;i<4&&await q("mapSystemMenu").isHidden();i++)await click("mapCancel");
 await click("mapSystemSuspend");await text("storyInfo",/中断セーブしました/);
 const multiSave=await saved(),multi=multiSave.suspend.checkpoint;
 assert.equal(multi.completedRounds,1);assert.equal(multi.relationHistory.length,2);assert.equal(multi.reinforcements.spawned.length,1);
 assert.equal(multi.units.find(u=>u.id==="third-wave").acted,true);assert.equal(multi.units.find(u=>u.id==="neutral-npc").hp,multi.units.find(u=>u.id==="neutral-npc").maxHp);
 assert.ok(multi.xpSerial>0,"実際のNPC戦闘が必要");assert.equal(multi.experience.snapshot.events.length,0);assert.deepEqual(multiSave.roster,rosterBefore);
 await page.reload();await text("storyInfo",/qa-only/);await click("storyLoadArt");await q("storySlots").getByRole("button",{name:"中断から再開",exact:true}).click();await text("status",/中断セーブから第2ターン/);await text("battleFactionList",/味方友軍（敵対・AI操作）/);await text("battleFactionList",/第三勢力（友好・AI操作）/);
 assert.deepEqual((await saved()).suspend.checkpoint,multi);
 if(await q("mapTurnConfirm").isHidden())await click("turn");await click("mapTurnYes");await text("state",/ターン 3 \/ ally/);assert.equal((await q("log").innerText()).split("陣営関係変更：").length-1,2);
 for(let i=0;i<4&&await q("mapSystemMenu").isHidden();i++)await click("mapCancel");
 await click("mapSystemSuspend");await text("storyInfo",/中断セーブしました/);const nextMulti=(await saved()).suspend.checkpoint;assert.equal(nextMulti.completedRounds,2);assert.equal(nextMulti.relationHistory.length,2);assert.equal(nextMulti.reinforcements.spawned.length,1);assert.equal(nextMulti.experience.snapshot.events.length,0);
 await q("storySlots").getByRole("button",{name:"中断から再開",exact:true}).click();await text("status",/中断セーブから第3ターン/);
 await move("6,2");await click("mapBattleResultNext");await text("campaignNext",/全章クリア/);assert.equal((await saved()).completed.length,2);assert.deepEqual((await saved()).roster,rosterBefore);console.log("Multi-faction browser PASS: six factions, NPC exchanges, betrayal, friendly reinforcement, real suspend/reload/continue, isolated XP");
 await click("storyExit");await click("storyOptionsArt");await q("storySaveRows").waitFor({state:"visible"});assert.match(await q("storySaveRows").innerText(),/全章クリア/);const download=page.waitForEvent("download");await q("storySaveRows").getByRole("button",{name:"バックアップ"}).first().click();assert.match((await download).suggestedFilename(),/slot-1/);

 // Delete only the disposable QA save, never a real user's slot. Cancel and acceptance must differ.
 await click("storyLoadArt");const deleteRow=q("storySlots").locator("p").filter({hasText:"スロット1："}),deleteButton=deleteRow.getByRole("button",{name:"削除",exact:true});
 const deleteBefore=await page.evaluate(()=>[localStorage.getItem("valdia-story-save-v1:1"),localStorage.getItem("valdia-story-save-v1:2")]);assert.ok(deleteBefore[0]);
 dismissNext=true;await deleteButton.click();assert.deepEqual(await page.evaluate(()=>[localStorage.getItem("valdia-story-save-v1:1"),localStorage.getItem("valdia-story-save-v1:2")]),deleteBefore);
 await deleteButton.click();await text("storyInfo",/スロット1を削除しました/);assert.deepEqual(await page.evaluate(()=>[localStorage.getItem("valdia-story-save-v1:1"),localStorage.getItem("valdia-story-save-v1:2")]),[null,deleteBefore[1]]);
 await click("storyNewArt");assert.match(await q("storySlots").locator("p").filter({hasText:"スロット1："}).innerText(),/空き.*新しく始める/);
 assert.deepEqual(errors,[]);console.log("browser desktop PASS: new abort/skip, chapter dialogue/MV, suspend cancel/quota/reload/discard/re-save, resumed defeat/victory, load next, final clear, backup");
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});await mobile.route("**/stages/story-manifest.json",r=>r.fulfill({status:404,body:"not registered"}));const mp=await mobile.newPage();await mp.goto(url);await mp.waitForFunction(()=>document.getElementById("storyInfo").textContent.includes("未登録"));assert.equal(await mp.locator("#openingPanel").isVisible(),false);console.log("browser mobile viewport PASS: missing manifest preserves trial entry");
}finally{await browser?.close();server.close()}
