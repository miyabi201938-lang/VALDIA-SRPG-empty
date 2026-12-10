/* node workbench/weapon-motion/engine.test.js */
"use strict";
const M=require("../../tools/character-graphics-editor/motion-model.js"),E=require("./engine.js");
let count=0,seq=0;const uid=()=>("test-"+(++seq)),ok=(v,l)=>{if(!v)throw Error("FAIL "+l);count++},eq=(a,b,l)=>ok(JSON.stringify(a)===JSON.stringify(b),l);
function motion(character,weapon,pose,ms,marker=-1){const m=M.blank(character,weapon,pose,uid);m.frames=ms.map(v=>({...M.frame(uid),ms:v}));if(marker>=0)m.impactFrameId=m.frames[marker].id;return m}
const common=motion("mira","common","attack",[100,250,150],1),sword=motion("mira","sword","attack",[180,90,220],1),other=motion("gina","sword","attack",[80,90],1),bow=motion("gina","bow","attack",[150,100,250],2),ready=motion("mira","common","ready",[150,150]),guard=motion("enemy","common","guard",[250,100]),defeat=motion("enemy","common","defeat",[120,180]);
sword.frames[1].source="github";sword.frames[1].assetId="mira-attack-frame-2";sword.anchorX=.42;
const data={...M.empty(),motions:[common,sword,other,bow,ready,guard,defeat]};
const req={character:"mira",targetCharacter:"enemy",weapon:"sword"};
eq(E.pick(data,"mira","sword","attack").motion.id,sword.id,"weapon-specific first");
eq(E.pick(data,"mira","axe","attack").motion.id,common.id,"character common fallback");
eq(E.pick(data,"unknown","sword","attack").level,"placeholder","no other character reuse");
eq(E.pick(data,"mira","sword","critical").motion.id,sword.id,"critical falls back to attack");
const c=E.compile(data,req);eq(c.ready,300,"individual ready duration");eq(c.attack,490,"individual attack duration");eq(c.impact,c.attackStart+180,"marker impact");eq(c.release,c.impact,"melee impact immediate");
eq(E.evaluate(c,c.impact).units.ally.frameIndex,1,"impact synced to designated frame");
eq(E.evaluate(c,c.impact).units.ally.assetId,"mira-attack-frame-2","image ID kept");
eq(E.evaluate(c,c.impact-.001).impact,false,"no early impact");eq(E.evaluate(c,c.impact).impact,true,"impact at marker");
eq(E.evaluate(c,0).units.ally.x,.24,"ally starts left");eq(E.evaluate(c,c.end).units.ally.x,.24,"returns to start");eq(E.evaluate(c,c.end).done,true,"end");
eq(E.evaluate(c,c.impact).units.enemy.pose,"hit","hit reaction");
const g=E.compile(data,{...req,outcome:"guard"});eq(E.evaluate(g,g.impact).units.enemy.pose,"guard","guard reaction");eq(E.evaluate(g,g.impact).units.enemy.motionId,guard.id,"guard motion");
const d=E.compile(data,{...req,outcome:"defeat"});eq(E.evaluate(d,d.end).units.enemy.pose,"defeat","defeat retained");eq(E.evaluate(d,d.end).units.enemy.frameIndex,1,"defeat final held");
const miss=E.compile(data,{...req,outcome:"miss"});eq(E.evaluate(miss,miss.impact).units.enemy.pose,"evade","miss reaction");
const enemy=E.compile(data,{...req,actor:"enemy"});eq(E.evaluate(enemy,enemy.impact).units.enemy.mirror,true,"opposite facing");ok(Math.abs(E.evaluate(enemy,enemy.impact).units.enemy.anchorX-.58)<1e-9,"mirrored anchor");
const arch=E.compile(data,{character:"gina",targetCharacter:"enemy",weapon:"bow",range:3});
eq(arch.release,arch.attackStart+250,"bow marker is release");ok(arch.impact>arch.release,"flight before hit");eq(arch.split,true,"range split");eq(arch.move,0,"bow stationary");eq(E.evaluate(arch,arch.release).units.ally.x,.24,"bow stays home");eq(E.evaluate(arch,arch.release).projectile.type,"arrow","arrow effect");eq(E.evaluate(arch,arch.impact-.01).impact,false,"arrow not yet landed");eq(E.evaluate(arch,arch.impact).projectile,null,"projectile ends");eq(E.evaluate(arch,arch.impact).impact,true,"arrow lands");
const short=E.compile(data,{character:"gina",targetCharacter:"enemy",weapon:"bow",range:1});eq(short.split,false,"adjacent shared");ok(arch.flight>short.flight,"range flight duration");
const mage=E.compile(null,{...req,weapon:"magic",range:3});eq(E.evaluate(mage,mage.release+1).projectile.type,"magic","magic projectile");
const p=E.compile(null,{...req,weapon:"spear"}),s=E.compile(null,req);ok(E.evaluate(p,p.impact).units.ally.x<E.evaluate(s,s.impact).units.ally.x,"spear longer reach");
const cavalry=E.compile(null,{...req,weapon:"cavalry"});ok(cavalry.move>s.move,"cavalry longer approach");
for(const weapon of Object.keys(E.templates)){const x=E.compile(null,{...req,weapon});ok(x.end>x.impact,"valid timeline "+weapon);eq(E.evaluate(x,x.end).done,true,"all end "+weapon)}
eq(E.evaluate(c,c.impact),E.evaluate(c,c.impact),"deterministic seek");
const before=JSON.stringify(data);E.compile(data,req);eq(JSON.stringify(data),before,"library unchanged");
let rejected=false;try{E.compile(data,{...req,weapon:"unknown"})}catch{rejected=true}ok(rejected,"unknown weapon rejected");
console.log("Weapon motion: "+count+" assertions passed");
