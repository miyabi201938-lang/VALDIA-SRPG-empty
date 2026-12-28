/* バトルエディタ専用。既存兵科に結び付ける試写用の配役。戦闘パラメータは持たない。 */
(function(root,factory){
  const api=factory(typeof module==='object'?require('./squad-lines'):root.ValdiaSquadLines);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaOpponents=api;
})(globalThis,function(AI){
  'use strict';
  // classId, baseClassId and name follow class-equipment/catalog.json.
  const units=[
    ['mobile-infantry',0,'機動歩兵','城塞の衛兵','sword','loyal','short','#4d2c25','#636276','#86213a','helm','城門は渡さない！','門を……抜かれた……'],
    ['heavy-armor',1,'重装兵','鉄壁の重装兵','axe','veteran','beard','#72605a','#565b68','#762534','iron','わしの間合いに入ったな。','この鎧ごと、か……'],
    ['cavalry',2,'騎兵','蒼旗の騎士','spear','proud','fringe','#ae4632','#8293b3','#243f98','crest','我が騎槍、受けてみよ！','我が槍を……見切ったか。'],
    ['archer',3,'弓兵','森番の射手','bow','wily','fringe','#372225','#506444','#284735','hood','風がやんだ。逃がさないよ。','ああ……木の陰まで、あと……'],
    ['tactician',4,'戦術兵','銀髪の戦術士','sword','cool','fringe','#c1b6d4','#45406c','#332663','pin','誘いに乗りましたね。','この手は……読めなかった。'],
    ['assault-infantry',0,'強襲歩兵','赤鉢巻の傭兵','sword','fierce','short','#2f2024','#645053','#aa2d2e','band','その首、俺がもらう！','ちぇっ……稼ぎ損ねた……'],
    ['scout-infantry',0,'遊撃歩兵','峠の斥候','sword','wily','fringe','#193344','#48625a','#566943','scarf','あたしの足音、聞こえた？','この先は……行かせないって……'],
    ['shield-guard',1,'護衛重装兵','白銀の護衛長','sword','loyal','tail','#d2bf9d','#9497ac','#913337','wings','あなたは私が止めます！','強い、ですね……。'],
    ['assault-armor',1,'攻城重装兵','破城の斧兵','axe','fierce','beard','#453029','#664942','#904027','gorget','城壁だって叩き割る斧だ！','俺の方が……砕ける、か……'],
    ['shock-cavalry',2,'突撃騎兵','翼兜の突撃隊長','spear','proud','short','#251e27','#6a788d','#27418b','helm','一息に貫いてくれる！','届かなかった……か……。'],
    ['scout-cavalry',2,'軽騎兵','風追いの軽騎兵','sword','wily','tail','#d58045','#678193','#4295b6','band','こっちだよ。追いつける？','悔しいな……もうひと駆け……'],
    ['longbow-archer',3,'長弓兵','見張り塔の射手','bow','veteran','fringe','#c9b18c','#495d56','#324333','scarf','そこからでは逃げ切れんぞ。','最後の一本が……惜しいな……'],
    ['mobile-archer',3,'遊撃弓兵','緑衣の狩人','bow','wily','tail','#3d2621','#82713c','#45713a','band','走ってたって当てるよ！','ははっ……捕まった……'],
    ['field-commander',4,'戦術指揮官','城塞の司令官','sword','veteran','beard','#d6d0c8','#514568','#942934','crest','貴殿の策、底が見えたぞ。','よい……腕だ……。'],
    ['signal-officer',4,'通信士官','伝令士官','sword','cool','fringe','#7f4532','#363759','#e6a351','cap','足止めはさせません。','ここまで……なのか……。']
  ].map(([id,base,name,title,weapon,temper,style,hair,metal,cloth,detail,call,last])=>
    ({id,base,name,title,weapon,temper,style,hair,metal,cloth,detail,call,last}));
  const byId=new Map(units.map(v=>[v.id,{...v,root:units[v.base].id}]));
  // National colours and flag originals follow world.md §4. No new coats of arms.
  const nations=[
    ['valdia','ヴァルディア帝国','帝国','#952036','#645865','#d6a151','帝国の剣を受けろ！','この俺が……押し負けるとは……'],
    ['mirdia','ミルディア評議国','評議国','#254d9c','#485b7e','#dfac54','この街に何の用だ。','街には……手を出すな……'],
    ['nordland','ノルトラント王国','ノルトラント','#203556','#818596','#b6c7d9','この守り、崩せるか？','峠の向こうに……帰りたかった……'],
    ['almeria','アルメリア王国','アルメリア','#316631','#88939b','#c9a358','この門を通れると思うか？','あんた、強すぎるよ……'],
    ['eastern_coalition','東方連合国','東方','#b36a22','#555569','#dba65f','ここから先は連合の地だ。','一歩も……退かないって、決めたのに……'],
    ['southern_lords','南部諸侯連合','南部','#752d68','#87725c','#e4b354','俺と勝負だ。逃げるなよ。','やるじゃないか……']
  ].map(([id,name,army,cloth,metal,gold,call,last])=>({id,name,army,cloth,metal,gold,call,last,
    flag:'../../maps/reference_assets/flags/transparent/'+id+'_flag.png'}));
  const countries=new Map(nations.map(v=>[v.id,v]));
  const standard='almeria';
  const ranks={regular:'一般兵',elite:'精鋭'};
  const category=['foot','heavy','rider','archer','staff'];
  const duties={
    'mobile-infantry':'その懐、空いてるぞ！','assault-infantry':'受けてみろ！','scout-infantry':'こっちが見えるかい？',
    'heavy-armor':'俺の一撃、耐えられるか？','shield-guard':'ここは通さん！','assault-armor':'鎧ごと叩き割る！',
    'cavalry':'馬の脚に勝てるか？','shock-cavalry':'この穂先から逃れられるか！','scout-cavalry':'右と左、どっちだと思う？',
    'archer':'逃げても当てるよ！','longbow-archer':'そこなら射程の内だ。','mobile-archer':'走っても無駄だよ！',
    'tactician':'その手は読みました。','field-commander':'私が相手になろう。','signal-officer':'道を空けてください。'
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
  const portraitIds=new Set(['lucas','gareth','gina','felix',...byId.keys(),...nations.flatMap(n=>category.map(k=>'regular-'+n.id+'-'+k))]);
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
      attack:'この先は通せません！',counter:'次はこちらの番です！',followup:'まだ離しません！',critical:'あなたを止めてみせる！',
      hit:'今のは効きましたよ……！',guard:'私が受け止める！',evade:'動きは見えています！',brace:'いつでも来てください。',victory:'もう、戦う理由はありません。',defeat:'あなたには……かなわない……',
      hp:['','今のは、かすっただけです。','その一撃、効きましたよ……','まだ……膝はつきません！'],
      sta:['','少し息が……','はっ……下がりません！','息が……まだ、ここに！'],
      both:['','かすり傷だ……少し、息が……。','血が……息を、吸わせてくれ。','もう……声も、出ない……'],
      rally:'私の勝ちです。',stop:'ここで止める！'
    },
    veteran:{
      attack:'焦った方が負けだ。',counter:'脇が空いたな。',followup:'もう一つ、受けてみろ。',critical:'年季の違いを見せてやる！',
      hit:'ほう。いい腕だ。',guard:'こいつは重いな。',evade:'目で追うから遅れる。',brace:'その構え、悪くないな。',victory:'やれやれ、骨が折れた。',defeat:'俺も……鈍ったか……',
      hp:['','古傷よりはましだ。','骨に響くな……。','ここが、引き際か……'],
      sta:['','ひと息、入れるか。','はぁ……歳は取りたくないな。','肩で息をするとは……'],
      both:['','息が乱れたか。傷は浅い。','血が足りん……息を継がせろ。','息も血も……残りわずかだ。'],
      rally:'手強かったぞ。',stop:'負けんぞ。'
    },
    proud:{
      attack:'我が名を覚えておけ。',counter:'礼は返そう。',followup:'背を見せる気か！',critical:'この一撃に、我が誇りを！',
      hit:'やるな……認めよう。',guard:'正面からとは、潔い。',evade:'届かぬよ。',brace:'受けて立とう。',victory:'見事だった。名を聞こう。',defeat:'我が名に……恥じぬ最期を……',
      hp:['','勲章が一つ増えた。','膝など、つくものか。','命に代えても……！'],
      sta:['','呼吸まで読まれたか。','はぁ……顔を上げろ。','息も絶え絶えとは……無様だ。'],
      both:['','この程度で息を乱すとは。','くっ、胸が……息苦しい。','血に、息が……溺れる……'],
      rally:'誇り高い相手だった。',stop:'退かぬ！'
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
      attack:'動きは把握しました。',counter:'その隙を待っていました。',followup:'次の手です。',critical:'退路はすでに断ちました！',
      hit:'想定より深い……。',guard:'損害は軽微。',evade:'軌道は把握済みです。',brace:'その距離で届きますか？',victory:'これ以上は無意味です。',defeat:'一手……足りなかった……',
      hp:['','傷は問題ありません。','出血が止まりません。','視界が……狭い。'],
      sta:['','呼吸を一定に。','はっ……動きを最小限に。','息が続かない……計画変更。'],
      both:['','呼吸が浅い……','くっ……呼吸が乱れる。','もう……息が続かない……'],
      rally:'勝負ありです。',stop:'続行。'
    },
    fierce:{
      attack:'かかって来い！',counter:'やりやがったな！',followup:'逃がすかよ！',critical:'吹き飛べえっ！',
      hit:'効いたぜ、今のは！',guard:'へっ、甘い！',evade:'どこ狙ってやがる！',brace:'来いよ！',victory:'どうだ、参ったか！',defeat:'畜生……まだ、やれるのに……',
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
      attack:'私の一撃を受けてみろ！',critical:'一騎で十分だ！',
      victory:'腕を磨いて出直せ。',defeat:'この私を……倒すとは……'}:voices[role.temper];
    const alternate=Math.abs(Math.trunc(seed))%2===1;
    const own=role.temper===byId.get(role.id)?.temper;
    const opening=own&&['attack','critical','counter'].includes(a)&&!alternate;
    let text=opening?role.call:v[a]||v.attack;
    if(role.regular&&own){
      if(a==='attack')text=alternate||role.id!=='mobile-infantry'?duties[role.id]:role.country.call;
      else if(a==='critical')text=duties[role.id];
      else if(a==='counter')text=alternate?v.counter:duties[role.id];
      else if(a==='brace')text=alternate?v.brace:role.country.call;
      else if(a==='victory'&&!alternate)text='これで懲りたか。';
    }
    if(a==='defeat'||ctx.health==='defeated'){
      text=own&&!alternate?(role.regular?role.country.last:role.last):v.defeat;
    }else if(a==='victory'){
      if(h>1||s>1)text=(s>=2?'はぁ……':'')+v.rally;
    }else if(ctx.riposte||a==='counter'){
      text=a==='critical'?v.critical:v.counter;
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
