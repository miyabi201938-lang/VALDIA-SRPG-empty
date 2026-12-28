/* 戦闘演出の部隊命令。ステージの状態・開始条件・移動先は変更しない。 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('../battle-presentation-editor/motion-integration'));
  else root.ValdiaSquadLines=factory(root.ValdiaBattleMotion);
})(globalThis,function(S){
  'use strict';
  const profiles=S.aiProfiles;
  // A unit's mission motivates the speaker. The listener is always the opponent.
  const actions=['attack','counter','followup','critical','brace','hit','guard','evade','defeat','victory'];
  const lines={
    assault:[
      '逃げる暇はやらない！','止めたつもりか！','まだ離さないぞ！','お前の守りごと砕く！',
      '来いよ。どっちが速いか試そうぜ。','くっ、いいのを持ってるな。','その程度じゃ止まらん！','遅い！','速いのは……そっちか……','追いついたぞ。'
    ],
    wait:[
      'ようやく届く所まで来たな。','それを待ってた！','まだ間合いの中だ。','その一歩を待っていた！',
      'あと半歩、こっちへ来い。','そこから届くのか……！','焦ったな。','先に動いたな。','待ちすぎたか……','先にしびれを切らしたな。'
    ],
    guard:[
      'お前はここを通さない。','一歩でも退くと思ったか！','逃げても、ここは渡さん。','この先へは行かせん！',
      '引き返すなら今だぞ。','抜かせは……しない！','ここは譲らん！','それで抜いたつもりか？','お前を……止められなかった……','ここまでだ。'
    ],
    cautious:[
      'その誘いには乗らない。','踏み込みが深すぎたな。','引くと見せて、そこだ。','やっと隙を見せたな！',
      '妙だな。何を隠してる？','くっ、そっちが本命か。','まだ何か隠してるな。','危ないところだ。','そこまで……読んでいたのか……','最後まで油断できない相手だった。'
    ],
    cooperate:[
      'よそ見をしたな。','背中が気になるか？','今度はこっちだ！','お前の死角はここだ！',
      '俺だけ見てていいのか？','俺に狙いを絞ったか。','気を取られたな。','どこを見てる？','俺だけを……狙って……','気づくのが遅かったな。'
    ],
    support:[
      'お前の相手は俺だ！','そっちへは行かせない！','まだ俺がいるぞ！','あいつには、指一本触れさせん！',
      '狙うなら俺を狙え。','くっ……まだ俺はここだ。','その一撃、俺が受ける！','こっちだ、当ててみろ！','俺一人じゃ……足りなかったか……','もう、あいつには届かない。'
    ],
    retreat:[
      'そこをどけ。先を急いでる。','追ってくるからだ！','今度こそ道を空けろ！','お前さえ抜けば！',
      '追うなら、ただじゃ済まないぞ。','しつこい奴だ……','足止めのつもりか！','捕まるものか。','逃げ切れ……なかった……','悪いが、先に行くぞ。'
    ],
    commander:[
      'お前の手は読めた。','次の手はあるか？','もう逃げ道はない。','ここでお前を討つ！',
      '私を討ちに来たか。','私の読みを越えたか。','その手は通じん。','狙いが素直すぎる。','見事だ……私の負けだ。','降伏しろ。命までは取らん。'
    ]
  };
  const challenges={
    assault:['懐に入るぞ！','受け止められるか！','この速さに追いつけるか！','その足、止めてやる！','守りに回ったのが運の尽きだ。'],
    wait:['あと一歩で届く。','俺を動かせるか？','出てくるのを待ってたぞ。','そこなら外さない。','先に仕掛けてくれて助かった。'],
    guard:['俺を倒してから行け。','この鎧を抜けるか？','追い抜けると思うか！','この矢の先へは行かせない。','道はここで行き止まりだ。'],
    cautious:['その構え、見覚えがある。','隙を見せて誘う気か。','手の内を見せてもらおう。','次はどっちに跳ぶ？','見え透いた誘いだな。'],
    cooperate:['背後ががら空きだ。','俺の陰が見えるか？','横から来るとは思わなかったか。','頭上ががら空きだ。','どちらを警戒する？'],
    support:['背中は取らせない。','俺の後ろは狙わせん。','そいつを追うのは諦めろ！','そこから一歩も動くな。','狙いを変えたらどうだ。'],
    retreat:['邪魔だ、どけ！','振り切れないなら押し通る。','馬の前に立つな！','もう一歩追えば、射抜く。','ここで足止めされる気はない。'],
    commander:['正面から私に挑むか。','私が動けば満足か？','この間合いは私のものだ。','お前が射程に入るのを待っていた。','お前が切り札か。']
  };
  // Give a fresh attacker a complete line in their own voice. Each row is
  // addressed to the person on the other side of the screen.
  const openers={
    veteran:{
      assault:'構えるのが遅いぞ。',wait:'あと一歩、余計だったな。',guard:'この先に用なら、まず俺を倒せ。',
      cautious:'誘い方が若いな。',cooperate:'よそに気を取られたな。',support:'そいつには、もう十分だろう。',
      retreat:'追い詰めたつもりかね。',commander:'その手は昔、俺も使ったよ。'
    },
    proud:{
      assault:'正面から破ってみせよう！',wait:'よくぞ、ここまで来た！',guard:'私を越えてみせよ！',
      cautious:'小細工は通じぬぞ。',cooperate:'私から目をそらすとはな。',support:'その刃、私に向けよ！',
      retreat:'貴殿を倒して、ここを去ろう。',commander:'私が直々に相手をしよう。'
    },
    wily:{
      assault:'ほら、もう追いついたよ。',wait:'やっと来たね。',guard:'ここを通る？　無理だよ。',
      cautious:'その手には乗らないよ。',cooperate:'どっちを見てたの？',support:'あの子より、あたしと遊ぼうよ。',
      retreat:'しつこいと嫌われるよ！',commander:'あんたの癖、もう覚えたよ。'
    },
    cool:{
      assault:'逃げる時間は与えません。',wait:'そこなら届きます。',guard:'ここで引き返してください。',
      cautious:'もう片方の手も見えています。',cooperate:'足元がお留守ですよ。',support:'これ以上は近づけません。',
      retreat:'追跡はここまでです。',commander:'あなたの狙いは読めました。'
    },
    fierce:{
      assault:'どけっ、押し通るぞ！',wait:'やっと来やがったな！',guard:'俺を倒してから行きやがれ！',
      cautious:'その手に乗るかよ！',cooperate:'よそ見とは、いい度胸だ！',support:'そいつから離れろ！',
      retreat:'邪魔すんな、ぶっ飛ばすぞ！',commander:'読めてるぞ、次はそこだ！'
    }
  };
  const voice={
    loyal:['悪く思うな。','まだだ。','傷は浅い。','腕が……','まだ立てる……','ふう……','はぁっ……','息が……'],
    veteran:['ふむ。','ほう。','かすり傷だ。','深いか。','先は短いな……','ひと息だ。','歳だな……','息を……継がせろ。'],
    proud:['いざ！','見事だ。','この程度！','膝はつかん。','この命に代えても……','まだだ。','はぁ……','声が……出るうちに。'],
    wily:['ほら！','おっと。','痛っ。','まずいね。','立ってるのもやっとだ……','ふぅ。','ちょっと休ませてよ。','息が続かない……'],
    cool:['なるほど。','やはり。','軽傷だ。','片腕でいく。','限界が近い……','ふっ……','少し息が上がった。','これが最後だ……'],
    fierce:['おらっ！','へっ！','効かねえ！','やるじゃねえか。','倒れるもんか！','ふんっ！','はぁ、くそっ！','ぜぇ、ぜぇ……']
  };
  const dying={loyal:'くっ……',veteran:'参ったな。',proud:'無念だ。',wily:'あーあ。',cool:'失策だ……',fierce:'ちくしょう……'};
  const last={
    assault:'あと一歩……',wait:'早まったか……',guard:'まだ通さん。',cautious:'油断した……',
    cooperate:'よく見抜いたな。',support:'まだ俺がいる。',retreat:'逃がす気はないか。',commander:'私を見くびるな。'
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
    const line=lines[id][n],challenge=challenges[id][role.base];
    if(a==='defeat')return (alt?dying[role.temper]:'')+line;
    // The reaction already showed the wound. A riposte should answer the blow
    // in a single breath, even if both turns are in the same health band.
    if(a==='counter'||a==='victory')return line;
    if(!h&&!t&&!alt&&a==='attack')return openers[role.temper]?.[id]??line;
    const main=alt&&!ctx.riposte&&(a==='attack'||a==='brace'||a==='critical')?challenge:line;
    if(ctx.riposte)return main;
    if(a==='hit'){
      if(h===3)return (t>=2?'はぁっ……':'')+last[id];
      if(t>=2)return v[4+t];
      if(h)return v[h+1];
      return line;
    }
    if(h||t){
      const warning=(t&&h?['','ふっ、','はぁっ、','ぜぇ、ぜぇ……'][t]:'')+(h?v[h+1]:v[4+t]);
      return warning+'　'+main;
    }
    if(alt&&main!==challenge)return v[1]+'　'+main;
    if(id!=='commander'&&a==='critical'&&main!==challenge)return v[0]+'　'+main;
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
