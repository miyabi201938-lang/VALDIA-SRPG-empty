// 作業中／未採用／公開機能から未接続。
(function(root){const T=typeof module!=="undefined"&&module.exports?require('../terrain-effects/map-adapter.js'):root.ValdiaTerrainMap,S=typeof module!=="undefined"&&module.exports?require('../enemy-ai/squad.js'):root.ValdiaSquadAI;const api=(function createStageModel(T,S){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(x,m)=>{if(!x)throw Error(m)},id=x=>typeof x==="string"&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(x)&&!["constructor","prototype","__proto__"].includes(x),int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,own=(o,k)=>Object.hasOwn(o,k),unique=a=>new Set(a).size===a.length,arr=x=>Array.isArray(x),str=(x,n=100)=>typeof x==="string"&&x.trim().length>0&&x.length<=n;
const safePath=x=>typeof x==="string"&&/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/[A-Za-z0-9_.-]+\.json$/.test(x)&&!x.includes("..");
// Optional per-placement trait; accepted IDs mirror the shared combat catalog (regression tested).
const enemyWeaponTraitIds=Object.freeze(["standard","fatigue","light","pierce","critical","precision","guard","counter","heavy","break"]);
const triggerTypes=["stageStart","round","factionStart","factionEnd","reinforcementArrival","zoneArrival","enterZone","beforeBattle","firstAllyAttack","afterFirstAllyBattle","defeated","hpBelow","adjacent","victory","defeat"];
function matchSpawnCells(rows){const assigned=new Map(),owners=new Map();function find(row,seen){for(const k of row.cells){if(seen.has(k)||owners.has(k))continue;seen.add(k);owners.set(k,row);assigned.set(row.id,k);return true}for(const k of row.cells){if(seen.has(k))continue;seen.add(k);const old=owners.get(k);if(old&&find(old,seen)){owners.set(k,row);assigned.set(row.id,k);return true}}return false}for(const row of rows)find(row,new Set());return assigned}
function spawnCandidates(action,unit){return action.spawnCells??unit.cells}
function arrivalKey(t){return [t.zoneId,t.mode,t.mode==="count"?t.count:t.mode==="specific"?t.requiredActorId:""].join("/")}
function arrivalMet(t,actorId,inside,total){return t.mode==="specific"?actorId===t.requiredActorId:t.mode==="all"?total>0&&inside>=total:t.mode==="count"?inside>=t.count:inside>=1}
// Battle music is a fixed catalog of files already in this project. Stage JSON
// stores only an optional ID (not a URL); absent ID retains the legacy battle theme.
const BATTLE_BGM=Object.freeze([
 {id:"default",name:"標準：Iron & Dust",scene:"battle",path:"Iron & Dust - Instrumental Take 2.mp3",volume:.5},
 {id:"storm",name:"Storm Before the Battle",scene:"battle-storm",path:"music/Storm Before the Battle.mp3",volume:.5},
 {id:"imperial",name:"帝国の黄昏",scene:"battle-imperial",path:"music/帝国の黄昏.mp3",volume:.5},
 {id:"requiem",name:"興亡のレクイエム",scene:"battle-requiem",path:"music/興亡のレクイエム.mp3",volume:.5},
 {id:"intermission",name:"インターミッション",scene:"battle-intermission",path:"music/インターミッション.mp3",volume:.5},
 {id:"iron-chant",name:"鉄と灰（Chant）",scene:"battle-iron-chant",path:"music/鉄と灰 - Chant Take 2.mp3",volume:.5},
 {id:"silent",name:"BGMなし",scene:"silent",path:null,volume:0}
].map(Object.freeze));
const battleBgmOptions=()=>BATTLE_BGM.map(v=>({...v}));
function battleBgm(id){const found=BATTLE_BGM.find(t=>t.id===(id===undefined?"default":id));need(found,"戦場BGMの選択が不正");return {...found}}
// One optional track ID per actual faction, not per alliance relationship.
function turnFactions(stage){const cfg=stage?.factionConfig;if(!cfg)return [{id:"ally",name:"味方軍",control:"player"},{id:"enemy",name:"敵軍",control:"ai"}];return cfg.turnOrder.map(id=>cfg.factions.find(f=>f.id===id))}
function validateFactionBgm(stage){
 const ids=stage.factionBgmIds;if(ids===undefined)return;
 need(ids&&typeof ids==="object"&&!Array.isArray(ids),"陣営BGM設定不正");
 const valid=new Set(turnFactions(stage).map(f=>f.id));
 for(const [key,track] of Object.entries(ids)){need(valid.has(key),"BGMの陣営が未登録: "+key);need(typeof track==="string","陣営BGMの曲ID不正");if(track!=="stage")battleBgm(track)}
}
function turnBattleBgm(stage,factionId){
 const factions=turnFactions(stage),f=factions.find(f=>f.id===factionId)??factions[0];
 const ids=stage?.factionBgmIds,track=ids&&own(ids,f.id)?ids[f.id]:undefined;
 return battleBgm(track==="stage"||track===undefined&&f.control==="player"?stage?.battleBgmId:track??"storm");
}
function setFactionBgm(stage,factionId,track){
 need(turnFactions(stage).some(f=>f.id===factionId),"BGMの陣営が未登録");
 const next=clone(stage),ids={...(next.factionBgmIds??{})};
 if(track==="auto")delete ids[factionId];else ids[factionId]=track;
 if(Object.keys(ids).length)next.factionBgmIds=ids;else delete next.factionBgmIds;
 validateFactionBgm(next);return next;
}
function fresh(map,designVersion){return {schema:"valdia-stage-draft",version:1,status:"draft",id:"stage-draft",title:"新規ステージ",map:clone(map),designVersion,placements:[],deployment:{cells:[],min:0,max:5,required:[]},alertMode:"immediate",groups:[],zones:[],events:[],victory:{type:"allEnemies"},defeat:{type:"allAllies"}}}
function open(raw,rules,characters,{repairTerrain=false}={}){
 need(raw?.schema==="valdia-stage-draft"&&raw.version===1&&raw.status==="draft"&&id(raw.id)&&str(raw.title)&&id(raw.designVersion),"ステージ形式が不正");
 need(JSON.stringify(raw).length<=4000000,"ステージデータが大きすぎます");
 const d=clone(raw),map=T.createMapAdapter(d.map,rules),warnings=[],terrainIssues=[];
 const terrainNeed=(ok,msg,strictMsg=msg)=>{if(ok)return;if(!repairTerrain)need(false,strictMsg);warnings.push(msg);terrainIssues.push(msg)};
 battleBgm(d.battleBgmId);
 const factionConfig=d.factionConfig;
 const F=factionConfig===undefined?null:typeof module!=="undefined"&&module.exports?require("./faction-rules.js"):root.ValdiaFactionRules;
 need(factionConfig===undefined||F,"多陣営検証エンジン未読込");
 const factions=F?F.create(factionConfig):null;
 const factionIds=new Set(factionConfig?.factions?.map(f=>f.id)??[]);
 validateFactionBgm(d);
 if(factions&&factionConfig.sightRadius!==undefined)need(int(factionConfig.sightRadius,1,20),"視認距離不正");
 const factionGroups=new Map();
 function validateFactionUnit(u,reinforcement=false){
  if(!factions){need(u.factionId===undefined&&u.persistent===undefined,"陣営設定のない個体に多陣営属性があります");return}
  need(factionIds.has(u.factionId),"個体の陣営未登録: "+u.id);
  const player=factions.playerControlled(u);
  need(u.persistent===player&&u.side===(player?"ally":"enemy"),"操作・育成区分と互換sideの不一致: "+u.id);
  need(!reinforcement||!player,"主人公側の恒久育成人物は増援に登録できません");
  need(player?u.group==null:typeof u.group==="string","NPCには陣営別部隊を指定してください");
  if(!player)need(factionGroups.get(u.group)===u.factionId,"所属部隊と陣営の不一致: "+u.id);
 }
 if(factions){need(Array.isArray(d.groups),"部隊一覧不正");for(const g of d.groups){need(g&&factionIds.has(g.factionId)&&g.factionId!==factions.player,"NPC部隊の陣営未登録");factionGroups.set(g.id,g.factionId)}
  for(const g of d.groups)if(g.mission?.reliefGroupId)need(factionGroups.has(g.mission.reliefGroupId)&&factionGroups.get(g.mission.reliefGroupId)===g.factionId,"多陣営部隊の救援先は同一陣営のみ（暫定）");
 }else if(Array.isArray(d.groups))need(d.groups.every(g=>g?.factionId===undefined),"陣営設定のない部隊に陣営IDがあります");
 const coord=k=>{map.getCell(k);return k},pass=(k,cls)=>map.effect(coord(k),cls).canEnter;
 if(d.bridgeSkills!==undefined){
  const b=d.bridgeSkills;need(b&&typeof b==="object"&&!Array.isArray(b)&&Object.keys(b).every(k=>["allyEnabled","allowedCells"].includes(k))&&typeof b.allyEnabled==="boolean","橋スキル設定不正");
  if(b.allowedCells!==undefined){need(arr(b.allowedCells)&&b.allowedCells.length<=map.cols*map.rows&&unique(b.allowedCells),"橋スキル対象セル不正");b.allowedCells.forEach(coord)}
 }
 const chars=characters??{},known=k=>own(chars,k),character=k=>{need(id(k),"人物IDが不正");if(!known(k))warnings.push("人物未登録: "+k)};
 const ids=new Set(),occupied=new Set(),fixedNames=new Set();
 need(arr(d.placements)&&d.placements.length<=500,"配置件数が不正");
 for(const p of d.placements){
  need(p&&id(p.id)&&!ids.has(p.id)&&["ally","enemy","neutral"].includes(p.side)&&int(p.level,1,50)&&own(rules.movementClasses,p.movementClass),"配置設定が不正");ids.add(p.id);character(p.characterId);validateFactionUnit(p);
  if(p.medicineCount!==undefined)need(p.side==="enemy"&&int(p.medicineCount,0,9),"敵傷薬数は0〜9");
  if(p.enemySkillsEnabled!==undefined)need(p.side==="enemy"&&typeof p.enemySkillsEnabled==="boolean","敵スキル使用設定が不正");
  if(p.enemyWeaponTrait!==undefined)need(p.side==="enemy"&&enemyWeaponTraitIds.includes(p.enemyWeaponTrait),"敵武器特性が不正です");
  if(factions&&known(p.characterId))need(chars[p.characterId].faction===p.side,"多陣営の人物テンプレート区分不一致: "+p.id);
  if(known(p.characterId)&&chars[p.characterId].faction&&chars[p.characterId].faction!==p.side)warnings.push("人物マスターと陣営が異なる: "+p.id);
  need(!occupied.has(p.cell),"重複配置または進入不可: "+p.cell);terrainNeed(pass(p.cell,p.movementClass),"要修正：進入不可 "+p.id+" / "+p.cell,"重複配置または進入不可: "+p.cell);occupied.add(p.cell);
  if(p.side==="ally"){need(!fixedNames.has(p.characterId),"味方固定人物の重複");fixedNames.add(p.characterId)}
  need(p.group==null||(p.side==="enemy"&&S.authoringGroupIds.includes(p.group)),"部隊IDが不正");
 }
 const p=d.deployment;need(p&&arr(p.cells)&&unique(p.cells)&&int(p.min,0,500)&&int(p.max,p.min,500)&&arr(p.required)&&unique(p.required),"出撃設定不正");
 for(const k of p.cells){coord(k);terrainNeed(!occupied.has(k),"要修正：固定配置と自由出撃セルが重複 "+k,"固定配置と自由出撃セルが重複");terrainNeed(Object.keys(rules.movementClasses).some(cls=>pass(k,cls)),"要修正：自由出撃セルは進入不可 "+k)}
 for(const k of p.required){character(k);if(factions&&known(k))need(chars[k].faction==="ally","必須出撃は主人公側のみ")}
 const fixed=d.placements.filter(x=>x.side==="ally");
 if(fixed.length>p.max)warnings.push("固定人数が最大出撃人数を超えています");
 if(p.max>fixed.length+p.cells.length)warnings.push("自由出撃セルが最大出撃人数に対して不足");
 if(p.required.length>p.max)warnings.push("必須人物数が上限を超えています");
 need(arr(d.groups)&&d.groups.length<=26&&d.groups.every(g=>S.authoringGroupIds.includes(g.id))&&unique(d.groups.map(g=>g.id)),"部隊はA〜Zの26種");
 const groupIds=new Set(d.groups.map(g=>g.id));for(const u of d.placements)need(u.group==null||groupIds.has(u.group),"存在しない部隊: "+u.group);
 const reinforcementWaves=[];
 need(arr(d.events)&&d.events.length<=200,"イベント件数不正");
 for(const e of d.events)for(const [i,a] of (e.actions??[]).entries())if(a?.type==="reinforcement"&&a.units!==undefined){
  need(e.once===true&&!["victory","defeat"].includes(e.trigger?.type),"増援は勝敗確定前の一度限りのイベント");
  need(Object.keys(a).every(k=>["type","units","required","retryRounds","spawnCells"].includes(k))&&typeof a.required==="boolean"&&int(a.retryRounds,0,5)&&arr(a.units)&&a.units.length>=1&&a.units.length<=50,"増援設定不正");
  need(!a.required||["stageStart","round","factionStart","factionEnd"].includes(e.trigger?.type),"必須増援は開始時または指定ターンのみ");
  if(a.spawnCells!==undefined){need(arr(a.spawnCells)&&a.spawnCells.length>=Math.max(2,a.units.length)&&a.spawnCells.length<=Math.min(200,map.cols*map.rows)&&unique(a.spawnCells),"共通増援候補は人数以上・2〜200マス");a.spawnCells.forEach(coord)}
  for(const u of a.units){
   need(u&&Object.keys(u).every(k=>["id","characterId","side","level","movementClass","group","cells","medicineCount","enemySkillsEnabled","enemyWeaponTrait","factionId","persistent"].includes(k))&&id(u.id)&&!ids.has(u.id)&&u.side==="enemy"&&groupIds.has(u.group)&&int(u.level,1,50)&&own(rules.movementClasses,u.movementClass),"増援個体設定不正");ids.add(u.id);character(u.characterId);validateFactionUnit(u,true);
   need(!known(u.characterId)||chars[u.characterId].faction==="enemy","増援は敵人物のみ");
   if(a.spawnCells===undefined){need(arr(u.cells)&&u.cells.length>=1&&u.cells.length<=20&&unique(u.cells),"増援候補セル不正");terrainNeed(u.cells.every(k=>pass(k,u.movementClass)),"要修正：増援候補セル進入不可 "+u.id,"増援候補セル不正")}else{need(u.cells===undefined||arr(u.cells)&&u.cells.length===0,"共通候補と個別候補は併用できません");terrainNeed(a.spawnCells.some(k=>pass(k,u.movementClass)),"要修正：進入できる共通増援候補なし "+u.id,"この兵種が進入できる共通候補がありません")}
   if(u.medicineCount!==undefined)need(int(u.medicineCount,0,9),"増援傷薬数不正");
   if(u.enemySkillsEnabled!==undefined)need(typeof u.enemySkillsEnabled==="boolean","増援技能設定不正");
   if(u.enemyWeaponTrait!==undefined)need(enemyWeaponTraitIds.includes(u.enemyWeaponTrait),"増援武器特性不正");
  }
  if(a.spawnCells!==undefined){terrainNeed(matchSpawnCells(a.units.map(u=>({id:u.id,cells:a.spawnCells.filter(k=>pass(k,u.movementClass))}))).size===a.units.length,"要修正：全増援を配置できる共通候補が不足 "+e.id,"全増援を重ならずに配置できる共通候補が不足しています");if(a.spawnCells.length===a.units.length)warnings.push("増援候補に予備マスがありません: "+e.id)}
  if(factions){need(a.units.every(u=>u.factionId===a.units[0].factionId),"増援1波は同一陣営");if(a.required)need(factions.relation(factions.player,a.units[0].factionId)==="hostile","必須増援は初期敵対陣営のみ（暫定）")}
  reinforcementWaves.push({key:e.id+"/"+i,eventId:e.id,action:a});
 }
 const future=reinforcementWaves.flatMap(w=>w.action.units);need(d.placements.length+future.length<=500,"初期配置と増援の合計上限500");
 const squadGroups=d.groups.map(g=>({...g,members:[...d.placements,...future].filter(u=>u.group===g.id).map(u=>u.id)}));
 // Empty authoring groups are allowed but not runnable; validate through a temporary unique member.
 const nonempty=squadGroups.map(g=>g.members.length?g:{...g,members:["draft-empty-"+g.id]});
 for(const g of squadGroups){if(!g.members.length)warnings.push(g.id+"部隊に配置なし");for(const k of ["anchor","fallback","objective"])if(g.mission?.[k]!=null)coord(g.mission[k])}
 const normalized=S.normalize({schemaVersion:1,alertMode:d.alertMode,groups:nonempty});
 const squad=normalized.groups.some(g=>!squadGroups.find(x=>x.id===g.id).members.length)?null:normalized;
 need(arr(d.zones)&&d.zones.length<=100&&unique(d.zones.map(z=>z.id)),"区域が不正");
 for(const z of d.zones){need(id(z.id)&&str(z.name)&&arr(z.cells)&&z.cells.length>0&&unique(z.cells),"区域が不正");z.cells.forEach(coord)}
 const zoneIds=new Set(d.zones.map(z=>z.id));
 for(const g of normalized.groups)for(const c of g.start.conditions)if(c.type==="proximity"&&!zoneIds.has(c.zoneId))warnings.push("部隊の警戒区域未登録: "+c.zoneId);
 function condition(c){
  need(c&&triggerTypes.includes(c.type),"イベント条件が不正");
  if(c.type==="firstAllyAttack"&&c.actorId!==undefined){character(c.actorId);need(!known(c.actorId)||chars[c.actorId].faction==="ally","初回攻撃者は味方人物")}
  if(c.type==="zoneArrival"){need(zoneIds.has(c.zoneId)&&["any","specific","count","all"].includes(c.mode),"到達区域・条件不正");if(c.mode==="count")need(int(c.count,1,50),"到達人数不正");for(const k of ["actorId","requiredActorId"])if(c[k]!==undefined){character(c[k]);need(!known(c[k])||chars[c[k]].faction==="ally","到達人物は味方人物")}need(c.mode!=="specific"||id(c.requiredActorId),"特定到達人物を指定してください");need(c.mode==="specific"||c.requiredActorId===undefined,"不要な到達人物指定");need(c.mode==="count"||c.count===undefined,"不要な到達人数指定")}
  if(c.type==="round")need(int(c.round,1,9999),"ターンが不正");
  if(["factionStart","factionEnd"].includes(c.type))need(int(c.round,1,9999)&&(factions?factionIds.has(c.factionId):["ally","enemy"].includes(c.factionId)),"ターン・陣営指定不正");
  if(c.type==="reinforcementArrival")need(reinforcementWaves.some(w=>w.key===c.waveKey),"連動する増援が未登録");
  if(c.type==="enterZone"){need(zoneIds.has(c.zoneId)&&["ally","enemy","any"].includes(c.side),"区域条件が不正")}
  if(["beforeBattle","adjacent"].includes(c.type)){character(c.first);character(c.second);need(c.first!==c.second&&typeof c.directional==="boolean","人物組合せ不正")}
  if(["defeated","hpBelow"].includes(c.type))character(c.characterId);
  if(c.type==="hpBelow")need(int(c.percent,1,100),"HP率不正")
 }
 need(arr(d.events)&&d.events.length<=200&&unique(d.events.map(e=>e.id)),"イベント件数・ID不正");
 for(const e of d.events){
  need(id(e.id)&&str(e.name)&&typeof e.once==="boolean"&&arr(e.actions)&&e.actions.length>=1&&e.actions.length<=20,"イベント形式不正");condition(e.trigger);if(e.trigger.type==="zoneArrival")need(e.once&&e.actions.every(a=>["dialogue","movie"].includes(a.type)),"区域到達は一度限りの会話・映像");if(["firstAllyAttack","afterFirstAllyBattle"].includes(e.trigger.type))need(e.once&&e.actions.every(a=>["dialogue","movie"].includes(a.type)),"初回攻撃は一度限りの会話・映像");if(e.trigger.type==="reinforcementArrival")need(e.once&&e.actions.every(a=>["dialogue","movie","signal"].includes(a.type)),"増援出現時は一度限りの会話・映像・合図");
  for(const a of e.actions){need(a&&["dialogue","movie","signal","reinforcement","recruit","changeGoals","changeRelation"].includes(a.type),"実行内容不正");
   if(["dialogue","movie"].includes(a.type)||a.type==="reinforcement"&&a.units===undefined){need(safePath(a.path),"リポジトリ相対JSONパスが不正");if(a.type==="reinforcement")warnings.push("旧参照型増援は未接続: "+e.id)}
   if(a.type==="changeRelation"){
    need(factions&&e.once&&!["victory","defeat","beforeBattle"].includes(e.trigger.type),"陣営変更は多陣営・勝敗確定前・戦闘直前以外の一度限りのイベント");
    need(Object.keys(a).every(k=>["type","a","b","relation"].includes(k))&&factionIds.has(a.a)&&factionIds.has(a.b)&&a.a!==a.b&&["hostile","friendly","neutral"].includes(a.relation),"陣営変更定義不正");
   }
   if(a.type==="changeGoals"){
    need(e.once&&!["victory","defeat"].includes(e.trigger.type),"目標変更は勝敗確定前の一度限りのイベントにしてください");
    need(Object.keys(a).every(k=>["type","victory","defeat"].includes(k))&&(own(a,"victory")||own(a,"defeat")),"変更する勝敗条件が必要");
    for(const k of ["victory","defeat"])if(own(a,k))goal(a[k],0,true);
   }
   if(a.type==="signal")need(id(a.signalId),"合図ID不正");
   if(a.type==="recruit"){character(a.characterId);warnings.push("加入実行は未接続: "+e.id)}
  }
 }
 function goal(g,depth=0,relative=false){need(g&&depth<=4&&["allEnemies","allAllies","defeatCharacter","reachCell","reachZone","surviveRounds","allOf","anyOf","defeatFaction","defeatUnit"].includes(g.type),"勝敗条件不正");
  if(g.type==="defeatCharacter")character(g.characterId);
  if(g.type==="defeatFaction")need(factions&&factionIds.has(g.factionId),"壊滅対象陣営不正");
  if(g.type==="defeatUnit")need(factions&&ids.has(g.unitId),"撃破対象個体不正");
  if(["reachCell","reachZone"].includes(g.type)){
   need(g.factionId===undefined?["ally","enemy"].includes(g.side):factions&&factionIds.has(g.factionId)&&g.side===undefined,"到達陣営不正");
   const cells=g.type==="reachCell"?[coord(g.cell)]:d.zones.find(z=>z.id===g.zoneId)?.cells;need(cells?.length,"到達区域未登録");
   const names=g.type==="reachCell"?(g.characterId===undefined?[]:[g.characterId]):(g.characterIds??[]);
   need(arr(names)&&unique(names)&&names.length<=cells.length&&names.every(id),"到達人物・区域人数不正");
   if(g.type==="reachZone"&&g.characterIds!==undefined)need(names.length>0,"到達人物を指定してください");
   for(const k of names){character(k);need(!known(k)||!chars[k].faction||chars[k].faction===(g.factionId!==undefined?(g.factionId===factions.player?"ally":"enemy"):g.side),"到達人物の陣営不一致")}
   if(g.unitId!==undefined)need(factions&&g.type==="reachCell"&&g.factionId!==undefined&&names.length===0&&[...d.placements,...future].some(u=>u.id===g.unitId&&u.factionId===g.factionId),"到達個体不正");
  }
  if(g.type==="surviveRounds")need(int(g.round,1,9999)&&(g.from===undefined||relative&&g.from==="event"),"生存ターン・起算点不正");
  if(["allOf","anyOf"].includes(g.type)){need(arr(g.goals)&&g.goals.length>=2&&g.goals.length<=8,"複合条件は2〜8件");g.goals.forEach(x=>goal(x,depth+1,relative))}
 }
 goal(d.victory);goal(d.defeat);
 return {data:d,map,terrainIssues,warnings:[...new Set(warnings)],squad,reinforcementWaves,...(factions?{factionRoster:{playerFactionId:factions.player,turnOrder:[...factionConfig.turnOrder],groups:d.groups.map(g=>({id:g.id,factionId:g.factionId})),placements:d.placements.map(u=>({id:u.id,factionId:u.factionId,persistent:u.persistent})),waves:reinforcementWaves.map(w=>({key:w.key,factionId:w.action.units[0].factionId,unitIds:w.action.units.map(u=>u.id)}))}}:{})}
}
function validateDeployment(stage,choices,rules,characters,availableIds){
 const {data:d,map}=open(stage,rules,characters);need(arr(choices)&&arr(availableIds),"出撃選択不正");
 const fixed=d.placements.filter(u=>u.side==="ally"),names=new Set(fixed.map(u=>u.characterId)),cells=new Set(d.placements.map(u=>u.cell)),avail=new Set(availableIds);
 for(const u of choices){need(u&&id(u.characterId)&&avail.has(u.characterId)&&own(characters,u.characterId)&&characters[u.characterId].faction==="ally"&&!names.has(u.characterId),"出撃人物不正・重複");need(d.deployment.cells.includes(u.cell)&&!cells.has(u.cell),"出撃範囲外・重複");const cls=characters[u.characterId].movementClass;need(own(rules.movementClasses,cls)&&map.effect(u.cell,cls).canEnter,"兵種が進入不可");names.add(u.characterId);cells.add(u.cell)}
 need(names.size>=d.deployment.min&&names.size<=d.deployment.max,"出撃人数が範囲外");need(d.deployment.required.every(k=>names.has(k)),"必須人物が未出撃");return true
}
function matchingEvents(events,notice,history=[]){
 need(arr(events)&&arr(history)&&notice&&typeof notice.type==="string","イベント通知不正");if(notice.confirmed!==true)return [];
 const seen=new Set(history);const zoneActorBranch=notice.type==="zoneArrival"&&events.some(e=>e.trigger.type==="zoneArrival"&&arrivalKey(e.trigger)===notice.conditionKey&&e.trigger.actorId===notice.actorId);const hasActorBranch=notice.type==="firstAllyAttack"&&events.some(e=>e.trigger.type==="firstAllyAttack"&&e.trigger.actorId===notice.actorId);
 return events.filter(e=>{
  if(e.once&&seen.has(e.id))return false;const t=e.trigger;if(t.type!==notice.type)return false;
  if(t.type==="zoneArrival")return arrivalKey(t)===notice.conditionKey&&(zoneActorBranch?t.actorId===notice.actorId:t.actorId===undefined);
  if(t.type==="firstAllyAttack")return hasActorBranch?t.actorId===notice.actorId:t.actorId===undefined;
  if(t.type==="round")return t.round===notice.round;
  if(["factionStart","factionEnd"].includes(t.type))return t.round===notice.round&&t.factionId===notice.factionId;
  if(t.type==="reinforcementArrival")return t.waveKey===notice.waveKey;
  if(t.type==="enterZone")return notice.zoneId===t.zoneId&&(t.side==="any"||t.side===notice.side);
  if(["beforeBattle","adjacent"].includes(t.type))return (notice.first===t.first&&notice.second===t.second)||(!t.directional&&notice.first===t.second&&notice.second===t.first);
  if(t.type==="defeated")return t.characterId===notice.characterId;
  if(t.type==="hpBelow")return t.characterId===notice.characterId&&Number.isFinite(notice.previousPercent)&&Number.isFinite(notice.percent)&&notice.previousPercent>t.percent&&notice.percent<=t.percent;
  return true
 }).map(clone)
}
function describeGoal(g,stage,characters={}){
 const name=id=>characters[id]?.name??id,side={ally:"味方",enemy:"敵"},factionName=id=>stage.factionConfig?.factions?.find(f=>f.id===id)?.name??id,unitName=id=>{const u=[...(stage.placements??[]),...(stage.events??[]).flatMap(e=>e.actions.flatMap(a=>a.units??[]))].find(u=>u.id===id);return u?name(u.characterId)+"（"+id+"）":id},goalSide=g=>g.factionId!==undefined?factionName(g.factionId):side[g.side];
 switch(g.type){
 case "allEnemies":return "敵の全滅";
 case "allAllies":return "味方の全滅";
 case "defeatCharacter":return name(g.characterId)+"の戦闘不能";
 case "defeatFaction":return factionName(g.factionId)+"の壊滅";
 case "defeatUnit":return unitName(g.unitId)+"の戦闘不能";
 case "reachCell":return (g.unitId?unitName(g.unitId):g.characterId?name(g.characterId):goalSide(g))+"が指定地点（"+g.cell+"）に到達";
 case "reachZone":return (g.characterIds?g.characterIds.map(name).join("・")+"全員":goalSide(g))+"が「"+(stage.zones?.find(z=>z.id===g.zoneId)?.name??g.zoneId)+"」に到達";
 case "surviveRounds":return (g.from==="event"?"イベント発生から":"戦闘開始から")+g.round+"ターン経過";
 case "allOf":case "anyOf":return "（"+g.goals.map(x=>describeGoal(x,stage,characters)).join(g.type==="allOf"?" かつ ":" または ")+"）";
 default:return "未対応の条件";
 }
}
return {fresh,open,battleBgm,battleBgmOptions,turnFactions,validateFactionBgm,turnBattleBgm,setFactionBgm,validateDeployment,matchingEvents,triggerTypes,enemyWeaponTraitIds,describeGoal,matchSpawnCells,spawnCandidates,arrivalKey,arrivalMet};
})(T,S);if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaStage=api;})(typeof globalThis!=="undefined"?globalThis:this);
