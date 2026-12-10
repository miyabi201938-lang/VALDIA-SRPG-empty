const H=require("./chapter-host.js"),I=require("./integration-trial.js"),C=require("./combat-rules.js"),P=require("./passive-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),talk=require("./trial-dialogue.json");
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},bad=async(f,n)=>{let failed=false;try{await f()}catch{failed=true}ck(failed,n)};
 const input=I.sample(rules,"allA"),d=input.stage;d.title="制作データ接続の自動試験（仮）";d.id="authored-fixture";d.map.cols=22;d.map.rows=16;
 for(let r=0;r<16;r++)for(let c=0;c<22;c++)d.map.cells[c+","+r]="plain-grass-day-master-no-tufts-560x440";
 for(const k of ["third","fourth","fifth"])input.characters[k]={...input.characters.leader,name:k};
 d.deployment={cells:["5,1","6,1","5,3","6,3","21,15"],min:5,max:5,required:["leader","partner","third","fourth","fifth"]};d.victory={type:"reachCell",side:"ally",cell:"6,2"};
 const levels={leader:1,partner:1,third:1,fourth:1,fifth:1},clone=x=>JSON.parse(JSON.stringify(x)),bridge={designVersion:d.designVersion,characters:input.characters,prepare:(stage,rules,availableIds,levels)=>({stage:clone(stage),rules,characters:input.characters,availableIds,levels}),spawn:p=>({...input.characters[p.characterId],maxHp:input.characters[p.characterId].hp,sp:3,maxSp:10})};
 const requests=[],readJson=async path=>{requests.push(path);return talk},args={stage:d,rules,bridge,levels,readJson},p=await H.prepare(args);
 ck(p.input.stage.map.cols===22&&p.input.stage.map.rows===16,"authored dimensions preserved");ck(requests.length===1&&p.dialogues[d.events[0].actions[0].path].lines.length===2,"actual dialogue loaded by path");ck(p.input.stage.placements.every((u,i)=>u.characterId===d.placements[i].characterId),"no substituted roster");
 await bad(()=>H.prepare({...args,stage:{...d,designVersion:"wrong"}}),"wrong design rejected");
 await bad(()=>H.prepare({...args,levels:{leader:1}}),"missing required level rejected");
 await bad(()=>H.prepare({...args,stage:{...d,placements:d.placements.map(u=>u.id==="a1"?{...u,characterId:"missing"}:u)}}),"unregistered enemy rejected");
 await bad(()=>H.prepare({...args,readJson:async()=>{throw Error("missing")}}),"missing dialogue rejected");
 await bad(()=>H.prepare({...args,readJson:async()=>({lines:[]})}),"invalid dialogue rejected");
 await bad(()=>H.prepare({...args,stage:{...d,events:[{...d.events[0],actions:[{type:"movie",path:"movies/scene.json"}]}]}}),"unsupported movie not silently skipped");
 const dep=H.deployment(p.input);ck(dep.allowed.length===4&&!dep.ready(),"four free characters and not ready");await bad(()=>dep.select("leader","5,1"),"fixed not moved");
 dep.select("partner","5,1");await bad(()=>dep.select("third","5,1"),"duplicate cell rejected");await bad(()=>dep.select("third","0,0"),"out of deployment rejected");
 dep.select("third","6,1");dep.select("fourth","5,3");dep.select("fifth","21,15");ck(dep.ready()&&dep.list().length===4,"five total deployment valid");dep.remove("fifth");ck(!dep.ready(),"removal checks required");dep.select("fifth","21,15");
 const events=[],g=I.create(p.input,{spawn:p.spawn,combatFactory:C,passiveFactory:P,dialogue:async a=>{events.push(a.path);return true},rng:()=>.5,zocEnabled:true});
 await g.start(dep.list());ck(g.snapshot().units.filter(u=>u.side==="ally").length===5,"live all five start");ck(g.snapshot().units.some(u=>u.characterId==="fifth"&&u.cell==="21,15"),"large map placement preserved");ck(!g.snapshot().alerted,"initial surprise");await g.allyAttack("leader-fixed","a1",true);ck(events.length===1&&events[0]===d.events[0].actions[0].path,"authored event dispatched");ck(g.snapshot().alerted,"first attack alerts");await g.move("deploy-third","6,2");ck(g.snapshot().result==="victory","authored objective completes");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});