/* Read-only character/class catalog selectors. Unknown existing IDs must survive unchanged. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaMotionIdPicker=api})(globalThis,function(){
"use strict";
const valid=s=>typeof s==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(s);
const initialPeople=[["mira","ミラ・ローゼン"],["gareth","ガレス・グランツ"],["lucas","ルーカス・リッター"],["gina","ジーナ・ヴォルフ"],["felix","フェリックス・アーレン"],["enemy","敵（汎用）"],["enemy-infantry","敵歩兵（仮）"]];
const initialClasses=[["mobile-infantry","機動歩兵"],["heavy-armor","重装兵"],["cavalry","騎兵"],["archer","弓兵"],["tactician","戦術兵"]];
function mapEntries(seed,rows){const m=new Map(seed);for(const [id,name] of rows)if(valid(id)&&typeof name==="string"&&name.trim())m.set(id,name.trim());return m}
function build(profiles,catalog,local=[],shared=[],current={}){
 const people=mapEntries(initialPeople,Object.entries(profiles?.people||{}).map(([id,v])=>[id,v?.name])),classes=mapEntries(initialClasses,(Array.isArray(catalog?.classes)?catalog.classes:[]).map(v=>[v?.id,v?.name]));
 const motions=[...(Array.isArray(local)?local:[]),...(Array.isArray(shared)?shared:[])];
 for(const m of motions){if(valid(m?.character)&&!people.has(m.character))people.set(m.character,m.character);if(valid(m?.classId)&&!classes.has(m.classId))classes.set(m.classId,m.classId)}
 for(const [map,id] of [[people,current.character],[classes,current.classId],[classes,current.baseClassId]])if(valid(id)&&!map.has(id))map.set(id,id==="lucas-ritter"?"ルーカス・リッター（既存ID）":"現在の未取得ID");
 const list=m=>Array.from(m,([id,name])=>[id,name===id?id:name+"（"+id+"）"]);
 return {people:list(people),classes:[["","未指定（基本外見）"],...list(classes)]};
}
return {build};
});
