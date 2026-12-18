// 既存正式育成エディタのモジュールを読み取り専用で使用。
import {engine} from "../../tools/character-build-v2/model.js?v=20261218-starter-passives";
import {growthRules} from "../../tools/character-build-v2/growth-rules.js";
import {designer} from "../../tools/character-build-v2/designer.js?v=20261215-growth180";
import {registrationRuntime} from "../../tools/character-build-v2/registration-runtime.js?v=20261215-growth180";
export async function loadShared(designVersion="initial-five-v2"){
 const get=async path=>{const r=await fetch(path,{cache:"no-store"});if(!r.ok)throw Error("取得失敗: "+path);return r.json()};
 const [catalog,skillData,library]=await Promise.all([get("../../tools/class-equipment/catalog.json"),get("../../tools/character-skills/catalog.json"),get("../../tools/character-build-v2/design-library.json")]);
 const G=growthRules(),D=designer(catalog,skillData.skills,engine,G),R=registrationRuntime(catalog,skillData.skills,engine,G);
 const entry=library.entries.find(e=>e.id===designVersion);if(!entry)throw Error("指定の人物制作版がありません: "+designVersion);
 return {D,R,entry};
}
export function sampleFromShared(shared,rules,mode,miraLevel=5,partnerId="gareth"){
 const {D,R,entry}=shared,I=window.ValdiaStageTrial,B=window.ValdiaStageCharacters;
 // In-memory trial enemy; never persist to the shared design library.
 const design=D.addCharacter(entry.design,"trial-enemy","試験敵","mobile-infantry","enemy");
 const bridge=B.create({designer:D,registrationRuntime:R,entry:{...entry,design},seed:42,passiveRules:window.ValdiaPassives,weaponTraits:window.ValdiaCombat.weaponTraits});
 const stage=I.sample(rules,mode).stage,ids={leader:"mira",partner:partnerId,soldier:"trial-enemy",reserve:"trial-enemy"};
 stage.designVersion=entry.id;
 for(const u of stage.placements){u.characterId=ids[u.characterId];u.movementClass=bridge.characters[u.characterId].movementClass}
 if(!["gareth","lucas","gina","felix"].includes(partnerId))throw Error("試験同行者不正");stage.deployment.required=["mira",partnerId];stage.defeat.characterId="mira";
 stage.events[0].trigger.first="mira";stage.events[0].trigger.second="trial-enemy";
 const input=bridge.prepare(stage,rules,["mira",partnerId],{mira:miraLevel,[partnerId]:partnerId==="felix"?5:3});
 return {input,spawn:bridge.spawn,partner:partnerId,bridge};
}

// 実制作データ用：仮敵を追加せず、指定制作版そのものを使用。
export function authoredBridge(shared){return window.ValdiaStageCharacters.create({designer:shared.D,registrationRuntime:shared.R,entry:shared.entry,seed:42,passiveRules:window.ValdiaPassives,weaponTraits:window.ValdiaCombat.weaponTraits})}
