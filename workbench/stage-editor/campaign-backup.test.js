const S=require("./campaign-save.js");
const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)},bad=(f,n)=>{let fail=false;try{f()}catch{fail=true}ck(fail,n)};
const bridge={designVersion:"test",characters:{mira:{name:"ミラ",faction:"ally",movementClass:"infantry"}},spawn:()=>({characterState:{id:"mira",lv:5},growthLedger:{steps:4},seed:42,experience:0}),inspectSaved:(id,v)=>{if(id!=="mira"||v.state.id!==id||v.growthLedger.steps!==v.state.lv-1||v.experience<0||v.experience>99)throw Error("bad roster")},settle:(u,r)=>({state:u.characterState,growthLedger:u.growthLedger,seed:u.seed,experience:r.exp,freePoints:4,steps:[]}),raise:()=>{},prepare:stage=>({stage})};
function fixture(){const m=new Map();let fail=false;const storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(fail)throw Error("quota");m.set(k,v)}};return {game:S.create({bridge,storage}),fail:v=>fail=v}}
const a=fixture(),b=fixture();a.game.initialize({campaignId:"portable",levels:{mira:5}});const start=a.game.prepare({id:"one"},{});
const snap={stageId:"one",designVersion:"test",phase:"ended",result:"victory",busy:false,fault:null,units:[{id:"a",characterId:"mira",side:"ally",hp:10,characterState:{id:"mira",lv:5},growthLedger:{steps:4},seed:42}],experience:{units:[{id:"a",startExp:0,startLevel:5,level:5,exp:6,earned:6}]}};
a.game.finish(start.ticket,snap);const json=a.game.exportJson(),p=b.game.previewImport(json);
ck(p.completed===1&&p.roster[0].experience===6&&p.roster[0].level===5,"preview");ck(b.game.read()===null,"preview pure");
ck(b.game.restoreJson(json).revision===1&&b.game.exportJson()===json,"empty destination exact round trip");
bad(()=>b.game.restoreJson(json),"replacement requires confirmation");const before=b.game.exportJson();bad(()=>b.game.restoreJson(json,{replace:true,expectedCurrent:"wrong"}),"stale comparison");
for(const [name,mutate] of [["wrong design",s=>s.designVersion="other"],["bad history",s=>s.completed[0].token="bad"],["invalid growth",s=>s.roster.mira.growthLedger.steps=99],["invalid EXP",s=>s.roster.mira.experience=100]]){const s=JSON.parse(json);mutate(s);bad(()=>b.game.restoreJson(JSON.stringify(s),{replace:true,expectedCurrent:before}),name)}
bad(()=>b.game.restoreJson("not json"),"malformed JSON");bad(()=>b.game.previewImport(" ".repeat(2000001)),"size guard");ck(b.game.exportJson()===before,"rejected restores unchanged");
const oldTicket=b.game.prepare({id:"two"},{}).ticket;
b.fail(true);bad(()=>b.game.restoreJson(json,{replace:true,expectedCurrent:before}),"storage failure");b.fail(false);ck(b.game.exportJson()===before,"write failure unchanged");
const restored=b.game.restoreJson(json,{replace:true,expectedCurrent:before});ck(restored.revision===2&&restored.roster.mira.experience===6,"confirmed overwrite increments revision");
bad(()=>b.game.finish(oldTicket,{...snap,stageId:"two"}),"old sortie invalid");ck(b.game.finish(start.ticket,snap).status==="already-settled","completed stage ticket preserved");
ck(b.game.prepare({id:"three"},{}).ticket.revision===2,"new deployment revision");console.log(checks.length+" PASS",checks);