const I=require('./integration-trial.js'),rules=require('../terrain-effects/terrain-draft.json');
const tests=async function tests(I,rules){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},bad=async(fn,n)=>{let failed=false;try{await fn()}catch{failed=true}ck(failed,n)};
 const input=I.sample(rules);let release,called=0;
 const game=I.create(input,{dialogue:()=>{called++;return new Promise(r=>{release=r})}});
 ck(game.snapshot().phase==="deploy","deployment phase");
 await bad(()=>game.start([]),"required ally missing");
 await bad(()=>game.start([{characterId:"partner",cell:"0,0"}]),"outside deployment rejected");
 await game.start([{characterId:"partner",cell:"5,1"}]);
 ck(game.snapshot().units.length===5&&game.snapshot().phase==="ally","confirmed deployment");
 ck(!game.reachable("a1").length,"enemy not player controllable");
 await game.enemyTurn();ck(game.snapshot().round===2&&!game.snapshot().alerted&&game.snapshot().units.find(u=>u.id==="a1").cell==="4,2","unalerted enemy waits");
 await bad(()=>game.move("deploy-partner","3,1"),"river cannot enter");
 ck(game.reachable("deploy-partner").length>1,"terrain reachable");
 const before=game.snapshot();const p=game.allyAttack("leader-fixed","a1",true);
 ck(called===1&&game.snapshot().busy&&!game.snapshot().alerted,"dialogue before attack and alarm");
 ck(game.snapshot().units.find(u=>u.id==="a1").hp===18,"HP unchanged during dialogue");
 await bad(()=>game.enemyTurn(),"turn locked while dialogue");
 release(true);await p;ck(game.snapshot().alerted&&game.snapshot().squads.A.active&&!game.snapshot().squads.B.active,"miss wakes A only");
 ck(game.snapshot().units.find(u=>u.id==="a1").hp===18,"miss no damage");
 await bad(()=>game.allyAttack("leader-fixed","a1"),"ally cannot attack twice");
 await game.enemyTurn();ck(game.snapshot().squads.B.active&&game.snapshot().units.find(u=>u.id==="b1").cell==="1,3","B delay");
 ck(called===1,"same conversation not repeated on enemy attack");
 await game.enemyTurn();ck(game.snapshot().units.find(u=>u.id==="b1").cell!=="1,3"||game.snapshot().units.find(u=>u.id==="b1").acted,"B acts");
 ck(new Set(game.snapshot().units.filter(u=>u.hp>0).map(u=>u.cell)).size===game.snapshot().units.filter(u=>u.hp>0).length,"no overlap");
 // Chapter 1 contract fixture (not the actual chapter map or roster):
 // all five allies required; every enemy group wakes on first confirmed attack, even a miss.
 const chapter=I.sample(rules);chapter.stage.events=[];
 for(const [i,key] of ["qa3","qa4","qa5"].entries()){chapter.characters[key]={...chapter.characters.partner,name:key};chapter.availableIds.push(key);chapter.levels[key]=1}
 chapter.stage.deployment={cells:["5,1","6,1","5,3","6,3"],min:5,max:5,required:["leader","partner","qa3","qa4","qa5"]};
 for(const group of chapter.stage.groups)group.start={mode:"all",conditions:[{type:"immediate"}],delayRounds:0};
 const c1=I.create(chapter),choice=chapter.stage.deployment.cells.map((cell,i)=>({cell,characterId:["partner","qa3","qa4","qa5"][i]}));
 await bad(()=>c1.start(choice.slice(0,3)),"chapter contract requires all five");
 await c1.start(choice);ck(c1.snapshot().units.filter(u=>u.side==="ally").length===5,"chapter contract five allies");
 const enemyCells=()=>c1.snapshot().units.filter(u=>u.side==="enemy").map(u=>[u.id,u.cell,u.hp]);
 const sleeping=JSON.stringify(enemyCells());await c1.enemyTurn();await c1.enemyTurn();
 ck(!c1.snapshot().alerted&&Object.values(c1.snapshot().squads).every(g=>!g.active)&&JSON.stringify(enemyCells())===sleeping,"chapter contract enemies wait before first strike");
 await c1.allyAttack("leader-fixed","a1",true);
 ck(c1.snapshot().alerted&&Object.values(c1.snapshot().squads).every(g=>g.active),"chapter contract first miss wakes all enemy groups");
 ck(c1.snapshot().result===null,"chapter contract not prematurely cleared");
 const all=I.create(I.sample(rules,"allA"));await all.start([{characterId:"partner",cell:"5,3"}]);await all.allyAttack("leader-fixed","a1");ck(all.snapshot().squads.A.active&&Object.keys(all.snapshot().squads).length===1,"all A");
 const v=I.sample(rules);v.stage.placements=v.stage.placements.filter(u=>u.id==="leader-fixed"||u.id==="a1");v.stage.groups=v.stage.groups.filter(g=>g.id==="A");v.characters.leader.atk=99;let endCount=0;v.stage.events.push({id:"end",name:"勝利",once:true,trigger:{type:"victory"},actions:[{type:"dialogue",path:"workbench/stage-editor/trial-dialogue.json"}]});const win=I.create(v,{dialogue:async()=>{endCount++;return true}});await win.start([{characterId:"partner",cell:"5,1"}]);await win.allyAttack("leader-fixed","a1");ck(win.snapshot().result==="victory"&&win.snapshot().phase==="ended"&&endCount===2,"victory event before end");
 const lose=I.sample(rules,"allA");lose.characters.leader.hp=1;lose.stage.events=[];const l=I.create(lose);await l.start([{characterId:"partner",cell:"5,3"}]);await l.allyAttack("leader-fixed","a1",true);await l.enemyTurn();ck(l.snapshot().result==="defeat","leader defeat");
 const enemyInput=I.sample(rules,"allA");enemyInput.stage.events[0].trigger.directional=true;enemyInput.stage.events[0].trigger.first="soldier";enemyInput.stage.events[0].trigger.second="leader";let enemyRelease;const en=I.create(enemyInput,{dialogue:()=>new Promise(r=>{enemyRelease=r})});await en.start([{characterId:"partner",cell:"5,1"}]);await en.allyAttack("leader-fixed","a1",true);const turn=en.enemyTurn();for(let i=0;i<30&&!enemyRelease;i++)await Promise.resolve();ck(typeof enemyRelease==="function"&&en.snapshot().units.find(u=>u.id==="leader-fixed").hp===40,"enemy dialogue pauses damage");enemyRelease(true);await turn;ck(en.snapshot().units.find(u=>u.id==="leader-fixed").hp<40,"enemy attack follows dialogue");
 // A lethal exchange must replay first; post-strike and victory notices remain ordered.
 const visual=JSON.parse(JSON.stringify(v)),order=[];visual.stage.map.view={night:true};
 visual.rules.bindings["test-forest"]="forest";
 visual.stage.map.objects.push({id:"test-forest",c:4,r:2,layer:"object"});
 visual.stage.events.push({id:"hp-test",name:"HP低下",once:true,trigger:{type:"hpBelow",characterId:"soldier",percent:50},actions:[{type:"dialogue",path:"workbench/stage-editor/trial-dialogue.json"}]},{id:"loss-test",name:"撃破",once:true,trigger:{type:"defeated",characterId:"soldier"},actions:[{type:"dialogue",path:"workbench/stage-editor/trial-dialogue.json"}]});
 let captured=null,releaseMotion;
 const vg=I.create(visual,{dialogue:async(a,ctx)=>{order.push(ctx.notice.type);return true},onConfirmedExchange:ev=>{captured=ev;order.push("motion");return new Promise(resolve=>{releaseMotion=resolve})}});
 await vg.start([{characterId:"partner",cell:"5,1"}]);
 const vp=vg.allyAttack("leader-fixed","a1");for(let i=0;i<100&&!releaseMotion;i++)await Promise.resolve();
 ck(typeof releaseMotion==="function","confirmed motion invoked");
 ck(order.join(",")==="beforeBattle,motion","post-strike dialogue waits for playback");
 ck(vg.snapshot().busy&&vg.snapshot().result===null,"busy until presentation ends");
 ck(captured.length===1&&captured[0].strike.hpAfter===0,"lethal result preserved");
 ck(captured[0].night===true&&captured[0].terrain==="forest"&&captured[0].terrains.ally==="plain"&&captured[0].terrains.enemy==="forest","map night and each side terrain");
 ck(captured[0].timeOfDay==="night","legacy map night becomes a night battle");
 releaseMotion();await vp;
 ck(order.join(",")==="beforeBattle,motion,hpBelow,defeated,victory","post-strike and outcome notice order");
 ck(vg.snapshot().result==="victory"&&!vg.snapshot().busy,"victory after playback");
 const failedOrder=[],fg=I.create(visual,{dialogue:async(a,ctx)=>{failedOrder.push(ctx.notice.type);return true},onConfirmedExchange:async()=>{failedOrder.push("motion");throw Error("test render failure")}});
 await fg.start([{characterId:"partner",cell:"5,1"}]);await fg.allyAttack("leader-fixed","a1");
 ck(failedOrder.join(",")==="beforeBattle,motion,hpBelow,defeated,victory"&&fg.snapshot().result==="victory","presentation failure still dispatches events");

 // Read-only player range queries must agree with command eligibility and preserve state.
 const rg=I.create(I.sample(rules));
 ck(rg.displayRanges("leader-fixed").move.length===0,"no battle ranges during deployment");
 await rg.start([{characterId:"partner",cell:"5,1"}]);
 const rs=JSON.stringify(rg.snapshot()),rr=rg.displayRanges("leader-fixed"),er=rg.displayRanges("a1");
 ck(rr.move.length>0&&rr.move.every(k=>rg.reachable("leader-fixed").includes(k))&&!rr.move.includes("5,2"),"move overlay follows common movement eligibility");
 ck(rr.attack.includes("4,2")&&!rr.attack.includes("5,1"),"attack overlay excludes friendly occupied cells");
 ck(rg.targets("leader-fixed").every(id=>rr.attack.includes(rg.snapshot().units.find(u=>u.id===id).cell)),"attack targets match overlay");
 ck(er.attack.includes("5,2"),"enemy inspection shows threat cells");
 ck(JSON.stringify(rg.snapshot())===rs,"range inspection does not mutate battle");
 rg.wait("leader-fixed");ck(rg.displayRanges("leader-fixed").attack.length===0&&rg.displayRanges("leader-fixed").move.length===0,"acted ally cannot display actionable range");


 // Projected move queries must not commit movement, SP, events or battle RNG.
 const pg=I.create(I.sample(rules));await pg.start([{characterId:"partner",cell:"5,1"}]);
 const baseline=JSON.stringify(pg.snapshot()),pid="leader-fixed",dest=pg.reachable(pid).find(k=>k!=="5,2");
 const projection=pg.previewMove(pid,dest);
 ck(projection.ranges.move.length===0,"tentative move uses post-move attack range");
 ck(JSON.stringify(pg.snapshot())===baseline,"tentative forecast is read only");
 await bad(()=>pg.previewMove(pid,"4,2"),"occupied tentative move rejected");
 ck(JSON.stringify(pg.snapshot())===baseline,"invalid projection preserves state");
 await pg.move(pid,dest);
 ck(JSON.stringify(pg.targets(pid))===JSON.stringify(projection.targets),"projected targets agree with committed move");
 pg.wait(pid);ck(pg.snapshot().units.find(u=>u.id===pid).acted,"move then wait ends action");


 // Real common engine: projected skill eligibility, area preview and single resource commit.
 const C=require("./combat-rules.js"),K=require("./skill-rules.js"),Q=require("./area-rules.js"),B=require("./area-battle.js"),U=require("./support-rules.js"),P=require("./passive-rules.js"),catalog=require("../../tools/character-skills/catalog.json").skills;
 const si=I.sample(rules,"allA");si.stage.events=[];si.stage.placements.find(p=>p.id==="a2").cell="4,1";si.stage.placements.find(p=>p.id==="b1").cell="4,3";
 let rolls=0;const sg=I.create(si,{combatFactory:C,skillFactory:K,skillCatalog:catalog,areaFactory:B,areaGeometry:Q,areaDefinitions:{leader:[B.candidates()[0]]},supportFactory:U,passiveFactory:P,rng:()=>{rolls++;return .5}});
 await sg.start([{characterId:"partner",cell:"5,1"}]);const initial=JSON.stringify(sg.snapshot()),actor="leader-fixed";
 let areaChoice=null;
 for(const cell of sg.reachable(actor).filter(k=>k!=="5,2")){
  const opts=sg.moveActionOptions(actor,cell);ck(opts.area.length===1,"projected area skill available");
  for(const anchor of opts.area[0].anchors){try{const cmd={kind:"area",id:opts.area[0].id,target:anchor},plan=sg.previewMoveAction(actor,cell,[],cmd);areaChoice={cell,cmd,plan};break}catch{}}
  if(areaChoice)break
 }
 ck(!!areaChoice,"projected area target found");ck(JSON.stringify(sg.snapshot())===initial&&rolls===0,"skill choices and area forecast are read only");
 await bad(()=>sg.previewMoveAction(actor,areaChoice.cell,[],{kind:"area",id:"invalid",target:"0,0"}),"invalid projected skill rejected");
 ck(JSON.stringify(sg.snapshot())===initial,"invalid projected skill preserves state");
 const projectedOptions=sg.moveActionOptions(actor,areaChoice.cell);await sg.move(actor,areaChoice.cell);ck(JSON.stringify(sg.actionOptions(actor))===JSON.stringify(projectedOptions),"unified skill menu matches actual position");ck(sg.actionOptions(actor).move.length===0,"move-only skills unavailable after movement");const actualArea=sg.actionPreview(actor,areaChoice.cmd);
 ck(JSON.stringify(actualArea)===JSON.stringify(areaChoice.plan),"projected and committed area forecast match");
 await sg.executeAction(actor,areaChoice.cmd,true,{});const sa=sg.snapshot().units.find(u=>u.id===actor);
 ck(sa.acted&&sa.sp===3-areaChoice.plan.cost,"area pays SP once after movement");
 await bad(()=>sg.executeAction(actor,areaChoice.cmd),"repeat action rejected");
 const ri=I.sample(rules,"allA");ri.stage.events=[];ri.characters.soldier.atk=18;ri.characters.leader.atk=5;
 const aid=catalog.find(s=>s.id==="first_aid"),heal=I.create(ri,{combatFactory:C,passiveFactory:P,spawn:p=>{const v=ri.characters[p.characterId];return {...v,name:v.name,maxHp:v.hp,sp:3,maxSp:10,skillDefinitions:p.characterId==="partner"?[aid]:[]}},rng:()=>.5});
 await heal.start([{characterId:"partner",cell:"5,1"}]);await heal.allyAttack(actor,"a1",true);
 const beforeHeal=JSON.stringify(heal.snapshot()),hid="deploy-partner";ck(heal.actionOptions(hid).recovery.some(x=>x.kind==="skill"&&x.targetId===actor),"normal skill menu includes recovery");ck(JSON.stringify(heal.snapshot())===beforeHeal,"normal skill options are read only");let healChoice=null;
 for(const cell of heal.reachable(hid).filter(k=>k!=="5,1")){const opt=heal.moveActionOptions(hid,cell).recovery.find(x=>x.kind==="skill"&&x.targetId===actor);if(opt){const cmd={kind:"recovery",source:opt.kind,id:opt.id,target:opt.targetId};healChoice={cell,cmd,plan:heal.previewMoveAction(hid,cell,[],cmd)};break}}
 ck(!!healChoice,"projected aid target found");ck(JSON.stringify(heal.snapshot())===beforeHeal,"projected healing does not consume SP or heal");
 await heal.move(hid,healChoice.cell);ck(JSON.stringify(heal.actionPreview(hid,healChoice.cmd))===JSON.stringify(healChoice.plan),"projected aid equals actual");
 await heal.executeAction(hid,healChoice.cmd);ck(heal.snapshot().units.find(u=>u.id===hid).sp===0&&heal.snapshot().units.find(u=>u.id===hid).acted,"confirmed heal paid once");


 await heal.enemyTurn();const injured=heal.snapshot().units.find(u=>u.id===actor);ck(injured.hp>0&&injured.hp<injured.maxHp,"item opportunity on next turn");
 const beforeItem=JSON.stringify(heal.snapshot());let itemChoice=null;
 for(const cell of heal.reachable(actor).filter(k=>k!==injured.cell)){const opt=heal.moveActionOptions(actor,cell).recovery.find(x=>x.kind==="item"&&x.targetId===actor&&x.id==="medicine");if(opt){const cmd={kind:"recovery",source:opt.kind,id:opt.id,target:opt.targetId};itemChoice={cell,cmd,plan:heal.previewMoveAction(actor,cell,[],cmd)};break}}
 ck(!!itemChoice,"projected medicine available");ck(JSON.stringify(heal.snapshot())===beforeItem,"item preview leaves stock and HP untouched");
 await heal.move(actor,itemChoice.cell);ck(JSON.stringify(heal.actionPreview(actor,itemChoice.cmd))===JSON.stringify(itemChoice.plan),"projected medicine equals actual");
 await heal.executeAction(actor,itemChoice.cmd);const used=heal.snapshot().units.find(u=>u.id===actor);ck(used.items.medicine===injured.items.medicine-1&&used.acted&&used.hp===itemChoice.plan.after,"medicine consumed once after movement");

 // Real host: simultaneous zone arrival, no premature victory on preview, and full-round defense.
 const retreat=I.sample(rules,"allA");retreat.stage.events=[];retreat.stage.zones=[{id:"exit",name:"撤退区域",cells:["5,2","6,2"]}];retreat.stage.victory={type:"reachZone",side:"ally",zoneId:"exit",characterIds:["leader","partner"]};
 const retreatGame=I.create(retreat);await retreatGame.start([{characterId:"partner",cell:"6,1"}]);
 ck(retreatGame.snapshot().result===null,"zone goal waits for both");const retreatBefore=JSON.stringify(retreatGame.snapshot());retreatGame.previewMove("deploy-partner","6,2");ck(JSON.stringify(retreatGame.snapshot())===retreatBefore,"objective preview read-only");await retreatGame.move("deploy-partner","6,2");ck(retreatGame.snapshot().result==="victory","zone goal wins on confirmed second arrival");
 const defense=I.sample(rules,"allA");defense.stage.events=[];defense.stage.zones=[{id:"fort",name:"防衛区域",cells:["6,2"]}];defense.stage.victory={type:"surviveRounds",round:2};defense.stage.defeat={type:"anyOf",goals:[{type:"defeatCharacter",characterId:"leader"},{type:"reachZone",side:"enemy",zoneId:"fort"}]};
 const defenseGame=I.create(defense);await defenseGame.start([{characterId:"partner",cell:"6,1"}]);await defenseGame.enemyTurn();ck(defenseGame.snapshot().completedRounds===1&&defenseGame.snapshot().result===null,"defense after first full round");await defenseGame.enemyTurn();ck(defenseGame.snapshot().completedRounds===2&&defenseGame.snapshot().result==="victory","defense after second full round");
 return checks
};
tests(I,rules).then(c=>console.log(c.length+' PASS',c)).catch(e=>{console.error(e);process.exitCode=1});
