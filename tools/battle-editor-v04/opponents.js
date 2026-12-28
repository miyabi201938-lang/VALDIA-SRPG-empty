/* バトルエディタ専用。既存兵科に結び付ける試写用の配役。戦闘パラメータは持たない。 */
(function(root,factory){
  const api=factory(typeof module==='object'?require('./squad-lines'):root.ValdiaSquadLines);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaOpponents=api;
})(globalThis,function(AI){
  'use strict';
  // classId, baseClassId and name follow class-equipment/catalog.json.
  const units=[
    ['mobile-infantry',0,'機動歩兵','城塞の衛兵','sword','loyal','short','#4d2c25','#636276','#86213a','helm','城門は渡さない！','門を閉めろ……早く……'],
    ['heavy-armor',1,'重装兵','鉄壁の重装兵','axe','veteran','beard','#72605a','#565b68','#762534','iron','わしの間合いに入ったな。','この鎧ごと、か……'],
    ['cavalry',2,'騎兵','蒼旗の騎士','spear','proud','fringe','#ae4632','#8293b3','#243f98','crest','蒼旗に続け。駆け抜けるぞ！','行け……お前だけでも、走れ。'],
    ['archer',3,'弓兵','森番の射手','bow','wily','fringe','#372225','#506444','#284735','hood','風がやんだ。今だね。','ああ……木の陰まで、あと……'],
    ['tactician',4,'戦術兵','銀髪の戦術士','sword','cool','fringe','#c1b6d4','#45406c','#332663','pin','誘いに乗りましたね。','この手は……読めなかった。'],
    ['assault-infantry',0,'強襲歩兵','赤鉢巻の傭兵','sword','fierce','short','#2f2024','#645053','#aa2d2e','band','一番槍は俺のもんだ！','ちぇっ……稼ぎ損ねた……'],
    ['scout-infantry',0,'遊撃歩兵','峠の斥候','sword','wily','fringe','#193344','#48625a','#566943','scarf','足音が、ひとつ多いでしょ。','この先は……行かせないって……'],
    ['shield-guard',1,'護衛重装兵','白銀の護衛長','sword','loyal','tail','#d2bf9d','#9497ac','#913337','wings','私の後ろへ！　ここで止める！','無事、ですね……それなら……'],
    ['assault-armor',1,'攻城重装兵','破城の斧兵','axe','fierce','beard','#453029','#664942','#904027','gorget','城壁だって叩き割る斧だ！','俺の方が……砕ける、か……'],
    ['shock-cavalry',2,'突撃騎兵','翼兜の突撃隊長','spear','proud','short','#251e27','#6a788d','#27418b','helm','槍を揃えろ！　一息で抜く！','馬を返せ……隊を、頼む……'],
    ['scout-cavalry',2,'軽騎兵','風追いの軽騎兵','sword','wily','tail','#d58045','#678193','#4295b6','band','こっちだよ。追いつける？','悔しいな……もうひと駆け……'],
    ['longbow-archer',3,'長弓兵','見張り塔の射手','bow','veteran','fringe','#c9b18c','#495d56','#324333','scarf','その距離なら、外さん。','最後の一本が……惜しいな……'],
    ['mobile-archer',3,'遊撃弓兵','緑衣の狩人','bow','wily','tail','#3d2621','#82713c','#45713a','band','走ってたって当てるよ！','ははっ……捕まった……'],
    ['field-commander',4,'戦術指揮官','城塞の司令官','sword','veteran','beard','#d6d0c8','#514568','#942934','crest','予備隊、今だ。側面を突け！','指揮は、副官に……任せる……'],
    ['signal-officer',4,'通信士官','伝令士官','sword','cool','fringe','#7f4532','#363759','#e6a351','cap','合図を確認。作戦開始！','伝令を……届けなきゃ……']
  ].map(([id,base,name,title,weapon,temper,style,hair,metal,cloth,detail,call,last])=>
    ({id,base,name,title,weapon,temper,style,hair,metal,cloth,detail,call,last}));
  const byId=new Map(units.map(v=>[v.id,{...v,root:units[v.base].id}]));
  // National colours and flag originals follow world.md §4. No new coats of arms.
  const nations=[
    ['valdia','ヴァルディア帝国','帝国','#952036','#645865','#d6a151','隊列を揃えろ！','伝令……本隊に……'],
    ['mirdia','ミルディア評議国','評議国','#254d9c','#485b7e','#dfac54','市門を固めろ！','市街へ……知らせてくれ……'],
    ['nordland','ノルトラント王国','ノルトラント','#203556','#818596','#b6c7d9','盾を並べろ！','峠の向こうに……帰りたかった……'],
    ['almeria','アルメリア王国','アルメリア','#316631','#88939b','#c9a358','城門を死守せよ！','門を……閉めてくれ……'],
    ['eastern_coalition','東方連合国','東方','#b36a22','#555569','#dba65f','合図と同時に押すぞ！','次の隊に……交代を……'],
    ['southern_lords','南部諸侯連合','南部','#752d68','#87725c','#e4b354','旗を見失うな！','皆の旗が……見えない……']
  ].map(([id,name,army,cloth,metal,gold,call,last])=>({id,name,army,cloth,metal,gold,call,last,
    flag:'../../maps/reference_assets/flags/transparent/'+id+'_flag.png'}));
  const countries=new Map(nations.map(v=>[v.id,v]));
  const standard='almeria';
  const ranks={regular:'一般兵',elite:'精鋭'};
  const category=['foot','heavy','rider','archer','staff'];
  const duties={
    'mobile-infantry':'前列、踏み込め！','assault-infantry':'一斉に押し込め！','scout-infantry':'側面に回った。今だ！',
    'heavy-armor':'盾の陰から打つぞ！','shield-guard':'ここは通さん！','assault-armor':'斧隊、前へ！',
    'cavalry':'騎兵、前へ！','shock-cavalry':'槍を下げろ！　突撃！','scout-cavalry':'右から抜けるぞ！',
    'archer':'狙いを定めろ。放て！','longbow-archer':'仰角を上げろ！　放て！','mobile-archer':'足を止めるな！　射て！',
    'tactician':'伏兵を出せ！','field-commander':'予備隊、側面へ！','signal-officer':'合図が出た。前進！'
  };
  function roleFor(id,nation=standard,rank='regular',temper){
    const unit=byId.get(id);if(!unit)return null;
    const country=countries.get(nation)||countries.get(standard);
    const regular=rank!=='elite',group=category[unit.base];
    return {...unit,regular,country,group,
      // The class roots share helmets. Advanced ranks are identified by their
      // weapons, silhouette and title, rather than a unique face for every extra.
      title:regular?country.army+'軍・'+unit.name:unit.title,
      portraitId:regular?'regular-'+country.id+'-'+group:id,
      temper:Object.hasOwn(temperaments,temper)?temper:unit.temper};
  }
  const portraitIds=new Set(['lucas',...byId.keys(),...nations.flatMap(n=>category.map(k=>'regular-'+n.id+'-'+k))]);
  const temperaments={loyal:'忠実',veteran:'老練',proud:'誇り高い',wily:'不敵',cool:'冷静',fierce:'豪胆'};
  const weapons={sword:'剣',axe:'戦斧',spear:'騎槍',bow:'弓'};
  const garrison={'almeria-garrison-infantry':0,'almeria-garrison-archer':3,'almeria-garrison-captain':0};
  const generic=id=>id==='enemy'||id==='enemy-infantry'||Object.hasOwn(garrison,id);
  function cast(scene){
    const a=scene?.motion?.sides?.enemy;
    if(!generic(a?.character))return null;
    const fallback=units.find(u=>u.weapon===a.weapon)||units[a.weapon==='cavalry'?2:a.weapon==='magic'?4:0];
    const unit=byId.get(a.classId)||byId.get(a.baseClassId)||units[garrison[a.character]]||fallback;
    const cfg=scene.direction;
    const rank=cfg?.enemyRank??(a.character==='almeria-garrison-captain'?'elite':'regular');
    return {...roleFor(unit.id,cfg?.enemyNation,rank,cfg?.enemyTemper),ai:AI?.resolve(cfg)};
  }
  function defaultName(scene){
    const name=scene.units.enemy.name;
    return !name||name==='敵'||units.some(e=>e.title===name||nations.some(n=>n.army+'軍・'+e.name===name));
  }
  function uniform(scene,nation,rank){
    const role=cast(scene);
    if(!role||!countries.has(nation)||!Object.hasOwn(ranks,rank))return false;
    scene.direction??={};
    Object.assign(scene.direction,{enemyNation:nation,enemyRank:rank});
    if(defaultName(scene))scene.units.enemy.name=cast(scene).title;
    return true;
  }
  function assign(scene,id,temper='auto'){
    const step=scene.motion.sides.enemy;
    if(!generic(step.character)||!byId.has(id))return false;
    const next=byId.get(id),u=scene.units.enemy;
    const autoName=defaultName(scene);
    step.classId=id;step.baseClassId=next.root;
    step.weapon=next.weapon;step.preferred={};
    scene.motion.enabled=true;
    u.weapon=id==='longbow-archer'?'長弓':weapons[next.weapon];
    if(next.base!==2)for(const s of scene.strikes)if(s.actor==='enemy')delete s.approach;
    setTemper(scene,temper);
    if(autoName)u.name=cast(scene).title;
    return true;
  }
  function setTemper(scene,key){
    if(!generic(scene.motion.sides.enemy.character))return;
    if(Object.hasOwn(temperaments,key)){
      scene.direction??={};
      scene.direction.enemyTemper=key;
    }else if(scene.direction)delete scene.direction.enemyTemper;
  }
  function dress(model,role){
    if(!role)return model;
    const large=role.base===1,archer=role.base===3;
    const nation=role.country;
    Object.assign(model,{
      name:role.title,style:role.style,hair:role.hair,metal:role.metal,cloth:role.cloth,
      skin:['archer','assault-infantry','shield-guard','assault-armor','mobile-archer'].includes(role.id)?'#ce8762':'#f7bf98',
      scale:large?1.065:archer?.978:1.02,width:large?1.27:archer?.89:role.base===4?.96:1.03,
      visor:false,horse:role.id==='scout-cavalry'?'chestnut':role.id==='shock-cavalry'?'black':'bay',
      mantle:'personal',uniform:role.detail,regiment:role.id
    });
    if(role.regular){
      Object.assign(model,{nation:nation.id,group:role.group,visor:true,style:'short',cloth:nation.cloth,
        metal:nation.metal,gold:nation.gold,skin:'#df9d78',uniform:large?'iron':role.base===4?'cap':'field'});
    }else{delete model.nation;delete model.group}
    return model;
  }
  // Each voice has an action vocabulary plus short warnings for the four HP and
  // four STA bands. The combination is authored, never sampled by wall time.
  const voices={
    loyal:{
      attack:'この先は通せません！',counter:'今度はこちらから！',followup:'もう一歩、前へ！',critical:'皆を守ると、誓ったんだ！',
      hit:'くっ、持ち場を離れるな！',guard:'私が受け止める！',evade:'動きは見えています！',brace:'来るぞ、構えろ！',victory:'皆、無事か？　返事を！',defeat:'守り切れなかった……',
      hp:['','この傷なら平気です。','片腕でも、守れる！','倒れても、道は塞ぐ……！'],
      sta:['','息を合わせて！','はっ……下がりません！','息が……まだ、ここに！'],
      both:['','かすり傷だ……息を整えろ。','血が……息を、吸わせてくれ。','もう……声も、出ない……'],
      rally:'持ちこたえたぞ！',stop:'ここで止める！'
    },
    veteran:{
      attack:'焦るな。一歩ずつだ。',counter:'脇が空いたな。',followup:'もう一つ、受けてみろ。',critical:'年季の違いを見せてやる！',
      hit:'ほう。いい腕だ。',guard:'こいつは重いな。',evade:'目で追うから遅れる。',brace:'腰を落とせ。来るぞ。',victory:'やれやれ、骨が折れた。',defeat:'まだ、教えることが……',
      hp:['','古傷よりはましだ。','骨に響くな……。','ここが、引き際か……'],
      sta:['','ひと息、入れるか。','はぁ……歳は取りたくないな。','肩で息をするとは……'],
      both:['','息が乱れたか。傷は浅い。','血が足りん……息を継がせろ。','息も血も……残りわずかだ。'],
      rally:'よく凌いだ。',stop:'踏ん張れ。'
    },
    proud:{
      attack:'我が名を覚えておけ。',counter:'礼は返そう。',followup:'背を見せる気か！',critical:'この一撃に、我が誇りを！',
      hit:'やるな……認めよう。',guard:'正面からとは、潔い。',evade:'届かぬよ。',brace:'受けて立とう。',victory:'見事だった。名を聞こう。',defeat:'我が名に……恥じぬ最期を……',
      hp:['','勲章が一つ増えた。','膝など、つくものか。','命に代えても……！'],
      sta:['','呼吸まで読まれたか。','はぁ……顔を上げろ。','息も絶え絶えとは……無様だ。'],
      both:['','この程度で息を乱すとは。','くっ、胸が……息苦しい。','血に、息が……溺れる……'],
      rally:'胸を張れ。',stop:'退かぬ！'
    },
    wily:{
      attack:'よそ見してていいの？',counter:'待ってたよ、その隙！',followup:'おまけだよ！',critical:'そこ、丸見えだよ！',
      hit:'あいたっ、読まれたか！',guard:'危ない、危ない。',evade:'残念。こっちだよ。',brace:'さて、どっちに来る？',victory:'うまくいった。ね？',defeat:'あれ……足が……',
      hp:['','あ、切れてる。','笑ってる場合じゃないか。','参ったな……立てないや。'],
      sta:['','ちょっと飛ばしすぎたね。','はぁ……追いかけっこは終わり！','息、切れちゃった……'],
      both:['','痛いな……ひと息つかせて。','脇腹が……息するたびに……','はぁ……帰り道、遠いな……'],
      rally:'逃げ切った！',stop:'まだだよ！'
    },
    cool:{
      attack:'予定通りに。',counter:'その隙を待っていました。',followup:'次の手です。',critical:'退路はすでに断ちました！',
      hit:'想定より深い……。',guard:'損害は軽微。',evade:'軌道は把握済みです。',brace:'距離を確認。',victory:'追撃不要。点呼を。',defeat:'後の手順は……書面に……',
      hp:['','傷は問題ありません。','出血が止まりません。','視界が……狭い。'],
      sta:['','呼吸を一定に。','はっ……動きを最小限に。','息が続かない……計画変更。'],
      both:['','呼吸が浅い。手当ては後で。','止血を……呼吸が、乱れる。','息が……指揮を、交代……'],
      rally:'確認しました。',stop:'続行。'
    },
    fierce:{
      attack:'まとめてかかって来い！',counter:'やりやがったな！',followup:'逃がすかよ！',critical:'吹き飛べえっ！',
      hit:'効いたぜ、今のは！',guard:'へっ、甘い！',evade:'どこ狙ってやがる！',brace:'来いよ！',victory:'どうだ、見てたか！',defeat:'畜生……まだ、やれるのに……',
      hp:['','こんなもん、かすり傷だ！','腕が……動けよ！','刺し違えてでも……！'],
      sta:['','まだまだ走れるぜ！','ぜえっ……しつこい奴だ！','息が……くそっ、動け！'],
      both:['','血の味が、しやがる。','息するたびに傷が開くぜ……','くそ……もう、脚が……'],
      rally:'へへっ、やったぜ！',stop:'おらあっ！'
    }
  };
  const health=['healthy','wounded','heavy','critical'];
  const tired=['fresh','light','medium','heavy'];
  function say(role,ctx,seed=0){
    const a=ctx.action,h=Math.max(0,health.indexOf(ctx.health)),s=Math.max(0,tired.indexOf(ctx.staBand));
    const v=role.regular&&role.temper==='proud'?{...voices.proud,
      attack:'我が隊の力を見せろ！',critical:'旗の下に、続け！',
      victory:'隊長、押し返しました！',defeat:'隊旗を……頼む……'}:voices[role.temper];
    const alternate=Math.abs(Math.trunc(seed))%2===1;
    const own=role.temper===byId.get(role.id)?.temper;
    const opening=own&&['attack','critical','counter'].includes(a)&&!alternate;
    let text=opening?role.call:v[a]||v.attack;
    if(role.regular&&own){
      if(a==='attack')text=alternate||role.id!=='mobile-infantry'?duties[role.id]:role.country.call;
      else if(a==='critical')text=duties[role.id];
      else if(a==='counter')text=alternate?v.counter:duties[role.id];
      else if(a==='brace')text=alternate?v.brace:role.country.call;
      else if(a==='victory'&&!alternate)text='敵が退いた！　隊列を戻せ！';
    }
    if(a==='defeat'||ctx.health==='defeated'){
      text=own&&!alternate?(role.regular?role.country.last:role.last):v.defeat;
    }else if(a==='victory'){
      if(h>1||s>1)text=v.rally+'　'+(s>h?v.sta[s]:v.hp[h]);
    }else if(h||s){
      const words=h&&s>=2?v.both[h]:s>h?v.sta[s]:v.hp[h];
      const beat=a==='evade'?v.evade:a==='guard'?v.guard:a==='critical'?v.critical:a==='followup'?v.followup:
        a==='counter'?v.counter:a==='brace'?v.brace:v.stop;
      text=a==='hit'?words:words+'　'+(alternate&&a==='attack'?v.attack:beat);
      if(h&&s===1)text='はっ……'+text;
      if(s===3&&h)text='はぁ、はぁ……'+text;
    }else if(alternate&&['hit','evade','guard','brace','followup'].includes(a))text=v.stop+'　'+text;
    text=AI?.words(role,ctx,seed)??text;
    const expression=a==='defeat'?'defeat':a==='victory'?'victory':a==='hit'?'hurt':h===3?'lowhp':
      s===3?'fatigueheavy':s===2?'fatiguemedium':s===1?'fatiguelight':
      a==='critical'?'roar':a==='guard'||a==='evade'?a:a==='brace'?'normal':'attack';
    return {text,portraitExpression:expression,roleId:role.id,temper:role.temper,ai:role.ai,health:ctx.health,staBand:ctx.staBand};
  }
  return {units,byId,temperaments,cast,generic,assign,setTemper,dress,say,nations,countries,standard,
    ranks,category,roleFor,uniform,portraitIds};
});
