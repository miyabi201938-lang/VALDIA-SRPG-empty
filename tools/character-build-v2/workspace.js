// 作業中・未採用・公開機能から未接続
export function workspace(E){
 const clone=x=>JSON.parse(JSON.stringify(x)),ids=Object.keys(E.people),kind="valdia-character-build-draft",version=2;
 const fresh=()=>({kind,version,states:Object.fromEntries(ids.map(id=>[id,E.initial(id)])),notes:Object.fromEntries(ids.map(id=>[id,""])),legacy:null});
 const legacyOK=x=>!!x&&x.version===1&&["characters","classes","skills","equipment"].every(k=>Array.isArray(x[k]));
 function check(x){return !!x&&x.kind===kind&&x.version===version&&x.states&&Object.keys(x.states).length===ids.length&&ids.every(id=>x.states[id]?.id===id&&E.validate(x.states[id]))&&x.notes&&ids.every(id=>typeof x.notes[id]==="string")&&(x.legacy===null||legacyOK(x.legacy))}
 function load(x){if(!check(x))throw Error("対応するv2育成JSONではないか、条件が不正");return clone(x)}
 function attachLegacy(x,old){if(!check(x)||!legacyOK(old))throw Error("旧v1形式を確認できない");return {...clone(x),legacy:clone(old)}}
 function compare(t,lv){if(!Number.isInteger(lv)||lv<1||lv>50)throw Error("敵Lv不正");const enemy=[20,13,5,5,5].map((n,i)=>n+Math.floor((lv-1)*[35,32,16,10,10][i]/100)),v=E.combat(t),has=!!t.activeWeapon,hasP=id=>Object.hasOwn(t.owned,id),hit=Math.max(20,Math.min(95,75+(v.DEX-enemy[3])*3+v.hitPt+(hasP("precision")?10:0))),dmg=has?Math.max(1,v.ATK-enemy[2]):null,inc=Math.max(1,enemy[1]-v.DEF);return {enemyHP:enemy[0],damage:dmg,hit:has?hit:null,kill:has?Math.ceil(enemy[0]/dmg):null,incoming:inc,survive:Math.ceil(v.HP/inc),startSP:Math.min(v.SP,3+(hasP("focus")?2:0)),maxSP:v.SP,regen:2+(hasP("discipline")?1:0),crit:10+(hasP("vital")?5:0)}}
 function forecast(t,lv){if(!Number.isInteger(lv)||lv<t.lv||lv>50)throw Error("目標Lv不正");let n=clone(t);while(n.lv<lv){const r=E.apply(n,{type:"level"});if(!r.ok)throw Error(r.error);n=r.state}return n}
 return {fresh,check,load,legacyOK,attachLegacy,compare,forecast};
}
