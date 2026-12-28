/* 戦闘演出の部隊命令。ステージの状態・開始条件・移動先は変更しない。 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('../battle-presentation-editor/motion-integration'));
  else root.ValdiaSquadLines=factory(root.ValdiaBattleMotion);
})(globalThis,function(S){
  'use strict';
  const profiles=S.aiProfiles;
  // Short orders must still make sense when the actor misses or the same
  // exchange is replayed. Nothing here predicts an outcome or an AI move.
  const actions=['attack','counter','followup','critical','brace','hit','guard','evade','defeat','victory'];
  const lines={
    assault:[
      '足を止めるな、前へ！','押し返せ！','そのまま抜けろ！','一点に集まれ、突き破るぞ！',
      '先頭は任せろ。','まだ、前に出られる！','勢いを殺すな！','踏み込むなら今だ！','俺を越えて……行け……','道が開いた。進め！'
    ],
    wait:[
      'ここまで引きつけた。今だ！','そこなら届く！','持ち場から仕留める！','待った甲斐があった！',
      '合図があるまで動くな。','まだだ……持ち場を離れるな。','ここで受け切る！','先に動いたな。','合図は……まだか……','追うな。次の指示を待て。'
    ],
    guard:[
      '陣の外に押し戻せ！','もう一歩も通さん！','守りの穴を塞げ！','ここが最後の砦だ！',
      'この先は通行止めだ。','守りを……崩すな！','ここは譲らん！','抜かせはしない。','俺の場所に……誰か……','守り切った。持ち場に戻れ！'
    ],
    cautious:[
      '足が止まった。いける。','踏み込みが深いな。','深追いはするな。','隙は一瞬だ。外すな！',
      '一歩引け。間合いを測る。','くっ、読みが浅かったか。','まだ誘いかもしれん。','危ないところだ。','退き際を……誤ったか……','罠を警戒しろ。追撃は待て。'
    ],
    cooperate:[
      '左は任せた。挟むぞ！','今だ、合わせろ！','反対から回れ！','せーの、今だッ！',
      '背中は頼んだぞ。','俺に構うな、横から行け！','受けた！　頼むぞ！','そっちに流すぞ！','あとは……任せた……','よし、皆そろってるな。'
    ],
    support:[
      '援護する！　今のうちに！','仲間から離れろ！','立て直す時間を稼ぐ！','後ろには手を出させん！',
      '手当てを急げ。ここは持つ。','俺はいい、仲間を先に！','こっちで引き受ける！','狙うなら、こっちだ！','皆を……頼む……','今のうちに負傷者を運べ。'
    ],
    retreat:[
      '退路を開け！','追っ手を止める！','追わせるな！','道を塞ぐなッ！',
      '負傷者から下がれ！','足を止めるな……下がれ！','退路は守る！','振り切るぞ！','置いて……行け……','今だ、全員引き上げろ！'
    ],
    commander:[
      '前列、間隔を詰めろ！','二列目、押し返せ！','予備隊を前へ！','全隊、ここで決めるぞ！',
      '敵を見ろ。命令は私が出す。','指揮は続ける！','隊列を維持せよ！','敵の正面を外せ。','指揮を……引き継げ……','損害を報告せよ。'
    ]
  };
  const orders={
    assault:['突破口を作れ！','俺に続け！','槍をそろえろ！','先頭を狙え！','突撃の合図だ！'],
    wait:['列を出るな。','盾を下ろすな。','馬を抑えろ。','弦を引いたまま待て。','合図を見落とすな。'],
    guard:['前列を支えろ！','ここが防壁だ！','両翼を守れ！','門前に射かけろ！','守備を固めろ！'],
    cautious:['出過ぎるな。','足場を確かめろ。','馬を休ませろ。','風を読め。','敵の誘いに乗るな。'],
    cooperate:['左右からだ！','後ろに続け！','歩兵と合わせるぞ！','味方の頭越しに！','挟撃の合図だ！'],
    support:['傷兵をかばえ！','盾の後ろに入れ！','救援に向かう！','援護射撃！','援軍に道を空けろ。'],
    retreat:['殿は引き受けた。','盾を向けたまま退け！','退路を確保する！','追っ手の足元を狙え！','集合地点まで退け！'],
    commander:['前列、剣を抜け！','重装隊、陣を固めろ！','騎兵、側面へ！','弓隊、斉射用意！','各隊、合図を待て！']
  };
  // Temper affects the speaker's delivery. Wounds and fatigue have priority
  // over the preamble, so a short attack never turns into a paragraph.
  const voice={
    loyal:['了解！','まだやれる。','傷は浅い。','腕が……','まだ立てる……','ふう……','はぁっ……','息が……'],
    veteran:['よし。','そう慌てるな。','かすり傷だ。','深いか。','先は短いな……','ひと息だ。','歳だな……','息を……継がせろ。'],
    proud:['旗に誓って！','胸を張れ。','この程度！','膝はつかん。','この命に代えても……','まだだ。','息を整えろ。','声が……出るうちに。'],
    wily:['ほら！','よく見てな。','痛っ。','まずいね。','立ってるのもやっとだ……','ふぅ。','ちょっと休ませてよ。','息が続かない……'],
    cool:['了解。','計算通りだ。','軽傷だ。','片腕でいく。','限界が近い……','呼吸を整える。','少し息が上がった。','これが最後だ……'],
    fierce:['おう！','任せろ！','効かねえ！','やるじゃねえか。','倒れるもんか！','ふんっ！','はぁ、くそっ！','ぜぇ、ぜぇ……']
  };
  const dying={loyal:'隊長……',veteran:'参ったな。',proud:'無念だ。',wily:'あーあ。',cool:'失策だ……',fierce:'ちくしょう……'};
  const last={
    assault:'あと一歩……',wait:'ここで待つ……',guard:'ここを頼む。',cautious:'無理はするな。',
    cooperate:'仲間を見ろ。',support:'俺より、皆を。',retreat:'先に退け！',commander:'指揮を執る。'
  };
  function resolve(cfg){
    return [cfg?.enemyAI,cfg?.enemyDefaultAI].find(k=>Object.hasOwn(profiles,k))||null;
  }
  function words(role,ctx,seed=0){
    const id=role.ai;if(!Object.hasOwn(profiles,id))return null;
    const a=ctx.health==='defeated'?'defeat':ctx.action;
    const n=actions.indexOf(a);if(n<0)return null;
    const h=Math.max(0,S.speechHp.indexOf(ctx.health)),t=Math.max(0,S.speechSta.indexOf(ctx.staBand));
    const v=voice[role.temper]||voice.loyal,alt=Math.abs(Math.trunc(seed))%2;
    const line=lines[id][n],order=orders[id][role.base];
    if(a==='defeat')return (alt?dying[role.temper]:'')+line;
    const main=alt&&(a==='attack'||a==='brace'||a==='critical')?order:line;
    if(h||t){
      const warning=(t&&h?['','ふっ、','はぁっ、','ぜぇ、ぜぇ……'][t]:'')+(h?v[h+1]:v[4+t]);
      return warning+'　'+(a==='hit'&&h===3?last[id]:main);
    }
    if(alt&&a!=='victory'&&main!==order)return v[1]+'　'+main;
    if(id!=='commander'&&(a==='attack'||a==='critical'))return v[0]+'　'+main;
    return main;
  }
  function set(scene,key){
    if(key&&!Object.hasOwn(profiles,key))return false;
    scene.direction??={};
    if(key)scene.direction.enemyAI=key;else delete scene.direction.enemyAI;
    return true;
  }
  // Accept stage editor exports and the squad preview format. Only snapshot
  // the resolved profile, never copy map fields or actor data into a battle.
  function read(raw,roster={}){
    const stage=raw?.schema==='valdia-stage-draft'&&raw.version===1;
    const groups=raw?.groups;
    const bad=()=>{throw Error('ステージまたは部隊AIのJSONを確認してください。')};
    if(!stage&&raw?.schemaVersion!==1||!Array.isArray(groups)||groups.length>100)bad();
    const ids=new Map(),members=new Map(),out=[],seen=new Set();
    const valid=k=>typeof k==='string'&&k.length>0&&k.length<=128;
    for(const g of groups){
      if(!valid(g?.id)||ids.has(g.id)||!valid(g.name))bad();
      if(g.mission?.profile!=null&&!Object.hasOwn(profiles,g.mission.profile))bad();
      if(g.mission?.guardRadius!=null&&g.mission.profile!=='guard')bad();
      ids.set(g.id,g);
      if(!stage){
        if(!Array.isArray(g.members))bad();
        for(const id of g.members){if(!valid(id)||members.has(id))bad();members.set(id,g.id)}
      }
    }
    const list=stage?raw.placements:Array.from(members,([id,group])=>({id,group,side:'enemy'}));
    if(!Array.isArray(list)||list.length>3000)bad();
    for(const x of list){
      if(x?.side!=='enemy')continue;
      const g=ids.get(x.group);
      if(!valid(x.id)||seen.has(x.id)||x.group&&!g)bad();
      seen.add(x.id);
      const person=Object.hasOwn(roster,x.characterId)?roster[x.characterId]:null;
      const own=x.ai??person?.ai;
      if(own?.profile!=null&&!Object.hasOwn(profiles,own.profile))bad();
      const profile=S.speechAI(g?.mission,own,raw.defaults?.profile??'assault');
      if(!profile)bad();
      const source=g?.mission?.guardRadius!=null?'守備範囲':own?.profile?'個人':g?.mission?.profile?'部隊':'既定';
      const label=[g?g.id+' '+g.name:'部隊外',x.id,person?.name||x.characterId,profiles[profile]+'（'+source+'）'].filter(Boolean).join('　');
      out.push({id:x.id,label,profile,source});
    }
    if(!out.length)throw Error('敵の配置が見つかりません。');
    return out;
  }
  return {profiles,resolve,words,read,set,actions};
});
