/* node tools/battle-presentation-editor/motion-integration.test.js */
"use strict";
const M=require("../character-graphics-editor/motion-model.js"),B=require("./engine.js"),I=require("./motion-integration.js"),A=require("./motion-assets.js");
const E=I.create();let count=0,seq=0;const uid=()=>("test-"+(++seq)),ok=(v,l)=>{if(!v)throw Error("FAIL "+l);count++},eq=(a,b,l)=>ok(JSON.stringify(a)===JSON.stringify(b),l);
async function test(){
 const legacy=B.example(),old=B.compile(legacy),oldNew=E.compile(legacy);
 eq(oldNew.final,old.final,"legacy final");eq(oldNew.duration,old.duration,"legacy duration");eq(E.evaluate(oldNew,1.2),B.evaluate(old,1.2),"legacy frame identical");
 const scene=E.normalize(legacy);scene.motion.enabled=true;scene.motion.range=3;scene.motion.sides.ally.weapon="bow";scene.motion.sides.ally.character="gina";
 const m=M.blank("gina","bow","attack",uid);m.frames=[{...M.frame(uid),ms:150},{...M.frame(uid),ms:250,source:"local",assetId:"arrow-frame"}];m.impactFrameId=m.frames[1].id;
 const critical=M.blank("gina","bow","critical",uid);critical.frames=[{...M.frame(uid),ms:200}];critical.impactFrameId=critical.frames[0].id;
 const common=M.blank("gina","common","attack",uid);common.frames=[{...M.frame(uid),ms:150}];common.impactFrameId=common.frames[0].id;
 E.setLibraries({...M.empty(),motions:[m,critical,common]},M.empty());
 const c=E.compile(scene),s=c.segments[0];
 eq(c.final,old.final,"combat outcomes unchanged");eq(c.segments.length,3,"all attacks kept");eq(s.style,"ranged","bow attack");ok(s.release<s.impact,"flight interval");ok(s.weaponMotion.attack===400,"variable durations");ok(Math.abs(s.release-s.launch-.15)<1e-9,"release marker");
 eq(E.evaluate(c,s.release).units.ally.motionFrame.assetId,"arrow-frame","frame ID release");eq(E.evaluate(c,s.release).effect.kind,"projectile","flight starts");eq(E.evaluate(c,s.release-.01).effect,null,"no early projectile");
 eq(E.evaluate(c,s.impact-.001).units.enemy.hp,30,"HP not early");eq(E.evaluate(c,s.impact).units.enemy.hp,18,"impact HP");eq(c.cues[0].time,s.impact,"sound synced");ok(E.evaluate(c,s.release).layout.split,"bow split");
 const counter=c.segments[1];ok(!E.evaluate(c,counter.start).layout.split,"melee counter shared");eq(E.evaluate(c,counter.impact).units.ally.hp,26,"counter HP");
 const last=c.segments[2];eq(last.weaponMotion.attackPose,"critical","lethal critical keeps critical animation");eq(last.weaponMotion.reactionPose,"defeat","lethal defeat reaction");eq(E.evaluate(c,c.duration).units.enemy.pose,"defeat","final defeat");eq(E.evaluate(c,c.duration).units.ally.sp,8,"skip SP");
 scene.motion.sides.ally.preferred.attack=common.id;eq(E.compile(scene).segments[0].weaponMotion.actorSet.attack.motion.id,common.id,"explicit common preference");eq(E.choices(scene.motion.sides.ally,"attack").length,2,"choice list");
 scene.motion.sides.ally.source="shared";eq(E.compile(scene).segments[0].weaponMotion.actorSet.attack.level,"placeholder","source isolation");
 scene.motion.sides.ally.source="local";scene.layout.mode="shared";ok(!E.evaluate(E.compile(scene),1).layout.split,"manual shared override");
 const save=JSON.parse(JSON.stringify(E.compile(scene).scene));eq(save.motion,scene.motion,"settings roundtrip");ok(!JSON.stringify(save).includes("arrow-frame"),"no image or definition embedded");eq(E.compile(save).final,old.final,"reload final");
 let n=0,notified=0,revoked=0;const assets=A.create({read:async id=>{n++;return {character:"gina",category:"battle",mime:"image/png",width:1024,height:1024,hasAlpha:true,blob:{id}}},makeURL:b=>"blob:"+b.id,revokeURL:()=>revoked++,notify:()=>notified++,max:1});
 const f={source:"local",assetId:"arrow-frame",character:"gina",width:1024,height:1024};eq(n,0,"no eager load");eq(assets.resolve(f),"","first async lookup");assets.resolve(f);await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();eq(n,1,"dedup local request");eq(assets.resolve(f),"blob:arrow-frame","resolved blob");eq(notified,1,"notify loaded");
 eq(assets.resolve({...f,assetId:"another"}),"","new lazy lookup");eq(revoked,1,"bounded cache revokes");assets.clear();eq(assets.size(),0,"cache clear");
 assets.setIndex(new Map([["shared",{character:"gina",width:1024,height:1024,hasAlpha:true,path:"characters/gina/battle/a.png"}]]));
 ok(assets.resolve({...f,source:"github",assetId:"shared"}).endsWith("/characters/gina/battle/a.png"),"shared URL");eq(assets.resolve({...f,source:"github",assetId:"shared",character:"mira"}),"","wrong person blocked");
 const charge=E.normalize(B.example());charge.motion.enabled=true;charge.motion.sides.ally.weapon="spear";charge.motion.sides.enemy.weapon="spear";charge.strikes[0].approach="charge";
 const cc=E.compile(charge),first=cc.segments[0],frame0=E.evaluate(cc,0);
 eq(first.start,0,"charge starts at screen entry");eq(frame0.units.ally.pose,"move","charge starts running");ok(first.positions.start.ally<.24,"charge starts behind default position");
 eq(frame0.layout.chargeStage,"solo","solo camera starts on rider");
 const pair=E.compile({...charge,layout:{...charge.layout,mode:'split'}});
 const opening=E.evaluate(pair,0);
 eq(opening.layout.chargeStage,"split","split charge starts on both units");
 eq(opening.units.enemy.opacity,1,"defender is visible immediately");
 eq(opening.units.ally.x,.25,"rider starts on own bank");
 eq(E.evaluate(pair,first.launch).layout.split,false,"charge merges before impact");
 eq(pair.final,cc.final,"framing keeps the same results");
 eq(frame0.units.ally.x,.46,"rider framed for solo");eq(frame0.units.enemy.opacity,0,"target not visible until reveal");
 ok(E.evaluate(cc,first.launch-.01).units.ally.x>frame0.units.ally.x,"charge approaches");eq(E.evaluate(cc,first.launch).units.ally.pose,"attack","charge joins attack");
 eq(cc.final,B.compile(B.example()).final,"charge final unchanged");eq(cc.segments[1].weaponMotion.charge,false,"normal counter unchanged");eq(E.compile(JSON.parse(JSON.stringify(cc.scene))).segments[0].approach,"charge","charge round trip");
 charge.strikes[0].actor="enemy";charge.strikes=charge.strikes.slice(0,1);const reverse=E.compile(charge);ok(reverse.segments[0].positions.start.enemy>.76,"enemy charge mirrored");eq(E.evaluate(reverse,0).units.enemy.x,.54,"enemy solo framing mirrored");eq(E.evaluate(reverse,0).units.enemy.pose,"move","enemy starts running");
 charge.motion.sides.enemy.weapon="bow";eq(E.compile(charge).segments[0].weaponMotion.charge,false,"no ranged charge");
 const attacker={id:"a",characterId:"lucas",side:"ally",name:"Lucas",hp:20,maxHp:20,weaponType:"lance"},defender={id:"b",characterId:"enemy",side:"enemy",name:"Enemy",hp:20,maxHp:20,weaponType:"sword"},strike={hit:true,hpAfter:15};
 eq(I.fromStrike({attacker,defender,strike,approach:"charge",kind:""}).strikes[0].approach,"charge","confirmed attack approach");eq(I.fromStrike({attacker,defender,strike,approach:"charge",kind:"反撃："}).strikes[0].approach,undefined,"counter no charge");
 console.log("Battle motion integration: "+count+" assertions passed")
}
test().catch(e=>{console.error(e);process.exitCode=1});
