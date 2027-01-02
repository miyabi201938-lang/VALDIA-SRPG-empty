/* 戦闘演出試写用。入力済みの勝敗・HP・SPは変更しない。 */
(function (root, factory) {
  if (typeof module==='object' && module.exports) module.exports=factory(
    require('../battle-presentation-editor/motion-integration'), require('../battle-presentation-editor/weapon-motion'),require('./motion-studio/model'),require('./opponents'));
  else root.ValdiaDirectorData=factory(root.ValdiaBattleMotion,root.ValdiaWeaponMotion,root.ValdiaModel,root.ValdiaOpponents);
})(globalThis,function (Speech,Weapon,M,O) {
  'use strict';
  const takes={duel:'斬り込みと追撃',defense:'窮地からの反撃',evade:'見切りと必殺',cavalry:'セレナの突撃',retreat:'殿の撤退',dismount:'落馬と撤退',snipe:'ジーナの狙撃',showcase:'第17小隊の一撃',riposte:'第17小隊の反撃',clutch:'第17小隊の窮地',reading:'台本の試写'};
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
  const empty=()=>({attackSta:0,defenseSta:0,openingMs:0,closingMs:0});
  const squad={
    mira:['mobile-infantry','長剣'],gareth:['heavy-armor','戦斧・大盾'],lucas:['cavalry','騎槍'],
    gina:['archer','弓'],felix:['tactician','短剣']
  };
  // Only adapt known group calls from the published library. Never rewrite
  // a custom line, a scene override, or the underlying story dialogue.
  const oneOnOne={
    mira:new Map([
      ['私が前に出る。合図を待て。','退け。私の剣が届くぞ。'],
      ['右を空けろ。私が斬り込む。','右が空いたな。'],
      ['傷は浅い。隊列を崩すな。','かすっただけだ。次は私だ。'],
      ['私の血だ。……前を見ろ。','私の血だ。……それがどうした。'],
      ['先に行け。ここは私が持つ。','私を倒すなら、今しかないぞ。'],
      ['……息を合わせろ。行くぞ。','……いい間合いだ。'],
      ['はっ……次で、道を開く。','はっ……次で決める。'],
      ['……一太刀だ。それで通す。','……お前には一太刀で足りる。'],
      ['息を整えろ。……私もだ。','お互い、息が上がったな。'],
      ['肩を貸すのは、後でいい。','よく粘る。……だが、ここまでだ。'],
      ['庇うな。まだ剣は握れる。','片腕で十分だ。'],
      ['息が……いや、今だ。行け！','息が……いや、そこだ！'],
      ['ここを抜ければ、全員帰れる。','お前さえ、倒せば……！'],
      ['……退路だけは確保する。','……お前も、退く気はないか。'],
      ['刃を返す。下がれ。','今の一撃、返すぞ。'],
      ['動くぞ。先に叩く。','先に動かせはしない。'],
      ['下がれ。私が受ける。','その一撃は、私が受ける。'],
      ['全隊、左右に開け！','逃げ場はないぞ。'],
      ['全員、生きて帰るぞ！','お前には負けん！'],
      ['私の命令だ……生きろッ！','私の命、そう安くはない！'],
      ['くっ……位置を保て。','くっ……やるな。'],
      ['……っ、持ち場を離れるな。','……っ、見切ったつもりだったが。'],
      ['はっ……追撃に、備えろ。','はっ……次は、食らわん。'],
      ['受けた。今だ、回れ！','受けたぞ。次はどうする？'],
      ['私の後ろに、下がっていろ。','……まだ、抜かせん。'],
      ['剣を……押し、返せ……！','重い……だが、押し返す！'],
      ['あと少し……持ちこたえろ。','あと少し……まだ、耐えられる。'],
      ['指揮を、引き継げ……。全員、撤退だ。','見事だ……私の負けだ。'],
      ['……全員を、連れて帰れ……。','……お前の剣が、上だったか。'],
      ['刃を収めろ。負傷者の確認を。','剣を引け。もう勝負はついた。'],
      ['終わったか。……全員、いるな。','……いい腕だった。'],
      ['先に、部下の手当てを頼む。','深く入ったな。……私の傷もだ。'],
      ['全員無事か。……そうか。よかった。','先に倒れたのは、お前か。'],
      ['……すまない。少し、肩を貸せ。','……立っているのが、やっとだ。'],
      ['私が受ける。合図で回り込め。','来い。お前の腕を見せてみろ。'],
      ['まだだ。あと半歩、引きつける。','あと半歩で、私の間合いだ。'],
      ['傷は後だ。来るぞ。','この傷が、そんなに気になるか。'],
      ['私をかばうな。左右に散れ。','とどめを刺しに来たか。'],
      ['息を整えろ。私も、そうする。','ふっ……まだ続けるか？'],
      ['はぁ……踏み込む足を、見ろ。','はぁ……踏み込みが浅いぞ。']
    ]),
    lucas:new Map([
      ['行こう、セレナ！　風を追い越すぞ！','俺たちの速さ、見切れるか！'],
      ['大丈夫だ、セレナ。俺を信じろ。','落馬を狙ってるな。そうはいくか！'],
      ['息は合ってる。もう一駆けだ！','その間合い、ひと息で詰めるぞ！'],
      ['あと、ひと駆け……頼む！','あと、ひと駆けで……届く！'],
      ['もう一度だけ、頼む！','はぁ……まだ追いつける！'],
      ['ははっ、さすがだ、セレナ！','ははっ、惜しかったな！'],
      ['俺は平気だ。お前は……？','俺を狙うとは……やるな！'],
      ['セレナ、合図で左だ！','こっちだ。俺が相手になる！'],
      ['俺は動ける。合わせてくれ、セレナ！','俺が手綱を放すとでも思ったか？'],
      ['はぁ……次の一歩、頼んだぞ。','はぁ……お前も、しぶといな。'],
      ['もうひと息だ……一緒に帰ろう。','もうひと息だ……まだ、いける。']
    ])
  };
  function duelProfiles(profiles){
    const result={...profiles};
    for(const [id,lines] of Object.entries(oneOnOne)){
      if(profiles[id])result[id]=profiles[id].map(row=>lines.has(row.text)?{...row,text:lines.get(row.text)}:row);
    }
    return result;
  }
  // Trial dialogue stays in the director. Local and published scripts always win.
  function readings(attack,counter,followup,critical,brace,hit,guard,evade,defeat,victory,low,empty){
    const actions={attack,counter,followup,critical,brace,hit,guard,evade,defeat,victory};
    return [...Object.entries(actions).map(([action,text])=>({action,text})),
      {action:'attack',health:'critical',text:low,portraitExpression:'lowhp'},
      {action:'attack',staBand:'heavy',text:empty,portraitExpression:'fatigueheavy'}];
  }
  const readings17={
    gareth:readings('俺をどかしてみろ。','踏み込みが浅い。','まだ終わってないぞ。','ここで食い止める！','正面から来い。',
      'ぐっ……浅い。','効かんな。','見えてるぞ。','お前の、勝ちだ……。','悪くない腕だ。','膝は、まだ動く。','息が……まだ、やれる。'),
    gina:readings('あたしの獲物だ！','お返しだよ！','もう一本！','その隙、もらった！','あんた、やる気だね？',
      'いったいねえ！','甘いよ！','こっちだよ！','あんた、強いね……。','あたしの勝ちだね！','まだ、弓は引ける！','はあ……腕が、重いね。'),
    felix:readings('あなたの手は読めました。','読み通りです。','もう一手。','ここで、詰みです！','さて、どう来る。',
      'これは、痛い。','想定内です。','おっと、失礼。','見落としが……ありましたね。','いい勝負でしたね。',
      '帰り道は……確保しました。','お互い、息が切れましたね。')
  };
  // 「対決」の順番は収録台本と共通。HPとSTAの条件は既存のセリフ選択器で判定する。
  function exchanges(lines){
    const actions=['brace','guard','counter','evade','critical','victory','attack','hit','followup','defeat'];
    const expressions=['normal','guard','attack','evade','roar','victory','attack','hurt','attack','defeat'];
    const result=actions.map((action,i)=>({action,text:lines[i===9?15:i],portraitExpression:expressions[i]}));
    for(const [i,health] of ['wounded','heavy','critical'].entries())
      result.push({action:'attack',health,text:lines[i+9],portraitExpression:i?'lowhp':'hurt'});
    for(const [i,staBand] of ['light','medium','heavy'].entries())
      result.push({action:'attack',staBand,text:lines[i+12],portraitExpression:'fatigue'+staBand});
    return result;
  }
  const duel17={
    felix:exchanges([
      'おや、私からですか。','残念でした。','そこ、空いてますよ。','おっと、危ない。',
      'ここは、踏み込む！','いい手でしたよ。','少し、試しましょうか。','くっ、深いな。',
      '逃がしませんよ！','お返しは、しますよ。','よく、見てますね。','あと、一手だけ……。',
      '先を急ぎますか。','手短に、いきます。','息が……続かない。','ああ……そう来たか。'
    ]),
    gina:exchanges([
      'あたしと勝負かい？','甘いってば！','次は、あたしの番！','どこ見てんのさ！',
      'そこだ、逃がすか！','あんた、惜しかったね。','隠れても無駄だよ。','くっ、やるねえ。',
      'もう一本、いくよ！','かすっただけさ！','痛いとこ、突くねえ。','まだ、狙えるよ……！',
      '追いかけっこかい？','あんた、すばしっこいね。','指が……震えてる。','まいったね……あんたには。'
    ]),
    gareth:exchanges([
      'その一撃、受けよう。','通さん。','足が止まったな。','力みすぎだ。',
      'これを、受けてみろ！','あんた、強かったよ。','そこをどいてくれ。','ぐっ、効いたぞ。',
      'もう一度だ！','浅い傷だ。','腕は、まだ上がる。','俺は……ここを退かん。',
      'よく動くな。','長引いたな。','盾が……重い。','すまん……ここまでだ。'
    ]),
    mira:exchanges([
      '剣を抜いたな。','その程度か。','今度はこちらから行く。','目が先に動いたぞ。',
      'その構え、斬り崩す！','……いい剣だった。','退くなら、今だ。','……やるな。',
      'まだ間合いの内だ。','この傷で止まると思うか。','片腕でも、剣は振れる。','お前を、ここで止める……！',
      '長くはかけん。','……一太刀で済ませる。','せめて……相打ちに。','……私の、負けだ。'
    ]),
    lucas:exchanges([
      '俺に追いつけるか？','危ないところだったぜ！','戻ってくるとは思わなかったろ？','そこじゃ、もう届かないぜ！',
      '一気に、貫く！','へへっ、さっきは肝を冷やしたよ。','この距離なら、俺の勝ちだ！','くそっ、届くのかよ！',
      '振り向くのが遅いぜ！','俺の心配ならいらないぜ。','落ちるもんか……！','まだだ……勝った顔するなよ。',
      'まだ逃げる気かい？','はぁ……いい足してるな。','次のひと駆けで……決める！','セレナ……もう、行っていいよ。'
    ])
  };
  // A cue is a durable link to a rehearsal. During a duel the normal
  // action, HP and STA selector chooses the line, even after editing the scene.
  const pressure=[
    ['mark','brace','wounded','','hurt'],
    ['resist','guard','heavy','','guard'],
    ['answer','counter','heavy','','attack'],
    ['wince','hit','critical','','hurt'],
    ['last','critical','critical','','roar'],
    ['relief','victory','','heavy','victory'],
    ['slip','evade','','medium','evade'],
    ['again','followup','','medium','fatiguemedium'],
    ['risk','attack','critical','heavy','fatigueheavy'],
    ['end','defeat','','heavy','defeat'],
    ['hold','guard','critical','','guard'],
    ['turn','counter','','heavy','fatigueheavy'],
    ['read','evade','wounded','','evade'],
    ['clear','victory','wounded','','victory']
  ];
  const replies={
    gareth:[
      '俺の傷が、気になるか。','まだ割れちゃいない！','今の重さ、返すぞ！','ぐっ……膝が……。','これで、押し切る！',
      'はぁ……やっと、止まったか。','ふっ、狙いが甘いぞ。','もう一歩……踏み込む！','片手で、足りる。','あんたは……強かったよ。',
      '俺の後ろに、仲間がいる！','これで……最後だ！','大きく振りすぎだ。','みんな、無事か？'
    ],
    gina:[
      'そこから、あたしが狙える？','浅いよ、そんなの。','ほら、脇が甘い！','あっ……！','この一本で、決める！',
      'はぁ……惜しかったね。','ふぅっ、危ないねえ！','逃げても……当てるよ！','まだ……引ける！','最後の矢……外しちゃった。',
      '弓は渡さないよ！','あと一本……あった！','どこ狙ってんのさ！','ふう……手当てしなきゃ。'
    ],
    felix:[
      'おや……そう来たか。','そこ、読めました。','一手、先に。','ああっ……深いな。','ここは、詰みです！',
      'はぁ……賭けでしたよ。','おっと、そこですか。','もう一手。逃がしませんよ！','まだ……手はあります。','そこまで……読んでいましたか。',
      'まだ、策はあります。','ここで……勝負です。','おや、そちらでしたか。','どうにか、間に合いましたね。'
    ],
    mira:[
      '血を見て、気が緩んだか。','刃が鈍ったな。','脇を空けたな！','くっ……指に、力が……。','ここで、断つ！',
      '……手強かった。','息を読むのが早すぎたな。','逃がしは、しない！','一歩だけ……それで届く。','……私の隙を、よく見ていた。',
      'まだ、ここにいる。','この一手に、賭ける。','そこは、もう読んだ。','……帰ろう。皆のところへ。'
    ],
    lucas:[
      'この傷で、俺が止まるって？','残念、鞍は譲れないな。','次は、こっちの間合いだ！','くっ……手綱が……。','駆け抜けるぞ！',
      'はぁ……危うく落ちるとこだった。','はっ、すれ違いだな！','もうひと駆け……追いつく！','槍先は……まだぶれちゃいない。','ごめんな……セレナ。',
      'セレナ、踏ん張れ！','あと一度だけ……頼む！','ほら、こっちだよ！','よしよし、怖かったな。'
    ]
  };
  for(const [id,lines] of Object.entries(replies)){
    for(const [i,[cue,action,health,staBand,portraitExpression]] of pressure.entries())
      duel17[id].push({cue,action,text:lines[i],portraitExpression,...(health?{health}:{}),...(staBand?{staBand}:{})});
  }
  function lineLabel(row,actions){
    return [actions[row.action],{wounded:'軽傷',heavy:'重傷',critical:'瀕死'}[row.health],
      {light:'疲労',medium:'息切れ',heavy:'疲労限界'}[row.staBand]].filter(Boolean).join('・');
  }
  const newReading=(id,text)=>Object.hasOwn(duel17,id)&&duel17[id].some(r=>r.text===text);
  function library(id,shared){
    return [...(Object.hasOwn(shared,id)?shared[id]:[]),
      ...(Object.hasOwn(readings17,id)?readings17[id]:[]),...(Object.hasOwn(duel17,id)?duel17[id]:[])];
  }
  function castAlly(scene,id){
    if(!Object.hasOwn(squad,id))return false;
    if(scene.direction?.reading?.actor!==id&&scene.direction)delete scene.direction.reading;
    const [classId,label]=squad[id],[name,,weapon]=M.people[id];
    Object.assign(scene.units.ally,{name,weapon:label,heightCm:M.heights[id]});
    Object.assign(scene.motion.sides.ally,{character:id,classId,baseClassId:classId,
      weapon:weapon==='dagger'?'sword':weapon,preferred:{}});
    scene.motion.enabled=true;
    for(const s of scene.strikes)if(s.actor==='ally'){
      if(id!=='lucas')delete s.approach;
      if(s.technique||s.shooting==='snipe'){
        delete s.technique;delete s.shooting;
        if(id==='gina'){
          if(s.attackKind!=='followup')s.shooting='snipe';
        }else{
          if(id==='lucas'&&s.attackKind!=='followup')s.approach='charge';
          s.technique=Speech.techniqueFor(scene.motion.sides.ally,s);
        }
      }
    }
    return true;
  }
  // Stable short codes for the acted readings. Existing scripts can have
  // several alternatives for the same action, so keep their ordinal separate.
  function readingCode(row){
    if(row.cue)return row.cue;
    return row.health||row.staBand?
      row.health==='critical'?'low':row.health||({light:'tired',medium:'winded',heavy:'spent'})[row.staBand]:
      row.action;
  }
  function readingFrom(params,shared={}){
    const actor=Object.hasOwn(squad,params?.get('ally'))?params.get('ally'):'gina';
    const standard=params?.get('lines')==='standard',code=params?.get('cue');
    const rows=standard?library(actor,shared).filter(r=>!newReading(actor,r.text)):duel17[actor];
    const index=Number(params?.get('row'));
    const row=standard&&Number.isInteger(index)&&index>0?rows[index-1]:
      rows.find(r=>readingCode(r)===code)||rows.find(r=>r.action==='attack'&&!r.staBand&&!r.health);
    return row?{actor,row}:null;
  }
  function rehearsal(E,actor,row,params){
    if(!Object.hasOwn(squad,actor)||!row||!Speech.speechActions.includes(row.action))throw Error('試写する台詞がありません。');
    const action=row.action,archer=actor==='gina',mounted=actor==='lucas';
    const state=new URLSearchParams({ally:actor,lines:newReading(actor,row.text)?'acted':'standard'});
    for(const k of ['nation','ai'])if(params?.has(k))state.set(k,params.get(k));
    const finish=action==='critical'||action==='victory';
    const s=example(E,finish?'showcase':'duel',state);
    const u=s.units.ally,cfg=s.portraitFx.ally,d=s.direction;
    s.title=takes.reading;
    d.reading={actor,action,text:row.text};
    for(const k of ['health','staBand','portraitExpression'])if(row[k])d.reading[k]=row[k];
    d.openingMs=action==='brace'?1650:0;
    const duel=archer||mounted;
    if(duel){
      O.assign(s,'longbow-archer');
      s.motion.range=3;
    }
    const strike=(who,outcome,damage,extra={})=>({
      actor:who,outcome,damage,style:(who==='ally'?archer:duel)?'ranged':'melee',spCost:0,...extra
    });
    // Set the state at delivery, undoing any earlier impact costs once.
    // Reactions use post-contact HP/STA, attacks read the pre-contact state.
    const cap=u.maxHp,staminaCap=cfg.maxSta;
    u.hp=Math.round(cap*({wounded:.6,heavy:.37,critical:.2}[row.health]??1));
    cfg.sta=Math.floor(staminaCap*({light:.5,medium:.3,heavy:.1}[row.staBand]??1));
    const paid=n=>{cfg.sta=Math.min(staminaCap,cfg.sta+n)};
    if(finish){
      if(action==='victory')paid(d.attackSta);
    }else if(action==='followup'){
      paid(d.attackSta);
      s.strikes=[strike('ally','hit',11),strike('ally','hit',12,{attackKind:'followup'})];
    }else if(action==='counter'){
      paid(d.defenseSta);
      s.strikes=[strike('enemy','miss',0),strike('ally','hit',13)];
    }else if(['hit','guard','evade','defeat','brace'].includes(action)){
      const dying=action==='defeat',avoid=action==='evade',guard=action==='guard'||action==='brace';
      const damage=dying?9:avoid?0:guard?2:8;
      if(dying)u.hp=damage;
      else if(action!=='brace')u.hp=Math.min(cap,u.hp+damage);
      if(action!=='brace')paid(d.defenseSta);
      s.strikes=[strike('enemy',avoid?'miss':guard?'guard':'hit',damage)];
    }else{
      // Pre-emption, cover and area lines audition against one opponent.
      // No new combat rule or extra target is introduced by a reading.
      s.strikes=[strike('ally','hit',13,mounted?{approach:'charge'}:{})];
    }
    return E.normalize(s);
  }
  function example(E,key='duel',params=null) {
    if (!Object.hasOwn(takes,key)) throw Error('試写シーンがありません');
    if(key==='reading'){
      const r=readingFrom(params)??readingFrom(null);
      return rehearsal(E,r.actor,r.row,params);
    }
    const s=E.normalize(E.example());
    s.title=takes[key];
    s.terrain='fort';
    s.motion.enabled=true;
    s.motion.range=1;
    s.damageDisplayMs=810;
    s.hitStop={...E.hitStopDefaults};
    s.direction={attackSta:2,defenseSta:1,openingMs:['defense','evade'].includes(key)?1100:0,closingMs:1750};
    s.portraitFx=E.normalizePortraitFx({ally:{mode:'auto',light:'auto'},enemy:{mode:'auto',light:'auto'}});
    const {ally,enemy}=s.units;
    enemy.name=O.roleFor('mobile-infantry').title;
    Object.assign(s.motion.sides.ally,{classId:'mobile-infantry',baseClassId:'mobile-infantry'});
    const attack=(actor,outcome,damage,extra={})=>({actor,outcome,damage,style:'melee',spCost:0,...extra});
    if(key==='showcase'){
      s.strikes=[attack('ally','critical',enemy.hp,{technique:'cleave',camera:1.08,spCost:2})];
      const id=params?.get('ally')??'mira';
      castAlly(s,id);
      if(id==='gina')s.motion.range=3;
      if(id==='lucas')s.layout.charge.duration=2.76;
    }else if(key==='riposte'||key==='clutch'){
      const clutch=key==='clutch';
      const id=Object.hasOwn(squad,params?.get('ally'))?params.get('ally'):'gareth';
      const bow=id==='gina',horse=id==='lucas',shield=id==='gareth',parry=shield||id==='mira';
      s.direction.openingMs=clutch?1960:1050;
      if(clutch){
        // 14→11→6 HP. The last swing uses up the remaining 2 STA.
        ally.hp=14;
        s.portraitFx.ally.sta=6;
      }
      s.direction.enemyAI='assault';
      if(bow||horse){
        O.assign(s,'longbow-archer');
        s.motion.range=3;
        if(horse)s.layout.charge.duration=2.21;
      }
      const enemyStyle=bow||horse?'ranged':'melee';
      const allyStyle=bow?'ranged':'melee';
      // The first counter is a quick check. Keep the long gesture for
      // last attack, after the second exchange changes their footing.
      s.strikes=[
        attack('enemy',clutch||parry?'guard':'hit',clutch?3:shield?2:4,{style:enemyStyle}),
        attack('ally','hit',11,{style:allyStyle,spCost:1}),
        attack('enemy',clutch||shield?'hit':'miss',clutch?5:shield?4:0,{style:enemyStyle}),
        attack('ally','critical',enemy.hp-11,{style:allyStyle,technique:'cleave',camera:1.08,spCost:2})
      ];
      castAlly(s,id);
    }else if(key==='snipe'){
      castAlly(s,'gina');O.assign(s,'longbow-archer');
      s.motion.range=3;
      s.strikes=[attack('ally','hit',19,{style:'ranged',shooting:'snipe',camera:1.25}),
        attack('enemy','miss',0,{style:'ranged'}),
        attack('ally','critical',11,{style:'ranged',spCost:2,attackKind:'followup'})];
    }else if (key==='cavalry'||key==='dismount') {
      castAlly(s,'lucas');
      s.layout.charge.duration=2.6;
      s.strikes=[attack('ally','hit',19,{approach:'charge',spCost:2}),attack('enemy','miss',0),attack('ally','critical',11,{spCost:2})];
      if(key==='dismount'){
        ally.hp=11;
        s.strikes=[s.strikes[0],attack('enemy','critical',11)];
      }
    } else if (key==='defense') {
      ally.hp=16;
      s.portraitFx.ally.sta=5;
      s.strikes=[attack('enemy','critical',10),attack('ally','hit',16,{spCost:1}),attack('enemy','guard',1),attack('ally','critical',13,{spCost:3})];
    } else if (key==='evade') {
      s.strikes=[attack('enemy','miss',0),attack('ally','critical',30,{spCost:2,camera:1.3})];
    } else if (key==='retreat') {
      ally.hp=6;
      s.portraitFx.ally.sta=2;
      s.strikes=[attack('ally','guard',4),attack('enemy','hit',6)];
    } else {
      s.strikes=[attack('ally','hit',12),attack('enemy','guard',3),attack('ally','critical',18,{spCost:2,attackKind:'followup',camera:1.2})];
    }
    const asked=params?.get('lines');
    if(asked==='standard'||asked==='acted')s.direction.lineSet=asked;
    else if(['showcase','riposte','clutch','snipe'].includes(key))s.direction.lineSet='acted';
    if(key==='duel'&&asked==='acted'){
      const band=params.get('condition');
      const hp={wounded:.6,heavy:.37,critical:.2},sta={tired:.5,winded:.3,spent:.1};
      if(Object.hasOwn(hp,band))ally.hp=Math.max(4,Math.floor(ally.maxHp*hp[band]));
      if(Object.hasOwn(sta,band)){
        const cfg=s.portraitFx.ally;
        cfg.sta=Math.floor(cfg.maxSta*sta[band]);
      }
    }
    if(params){
      if(!['showcase','riposte','clutch'].includes(key)&&params.has('ally'))castAlly(s,params.get('ally'));
      if(params.has('nation'))O.uniform(s,params.get('nation'),'regular');
      if(params.has('ai')&&Object.hasOwn(Speech.aiProfiles,params.get('ai')))s.direction.enemyAI=params.get('ai');
    }
    return E.normalize(s);
  }
  // No mutable playback counters. Scrubbing, looping and replay yield identical values.
  function stamina(compiled,side,time,initial) {
    const cfg=compiled?.scene.direction;
    if(!cfg)return initial;
    let n=initial;
    for (const seg of compiled.segments) {
      if (time<seg.impact) break;
      n-=seg.actor===side?cfg.attackSta:cfg.defenseSta;
    }
    return Math.max(n,0);
  }
  function mounted(scene,side,s) {
    const a=scene.motion?.sides?.[side];
    return a?.weapon==='cavalry'||/cavalry|knight-rider|horse/.test(a?.classId||'')||
      (s?.approach==='charge'&&s.actor===side);
  }
  function extend(compiled,tracks={}) {
    for(const s of compiled.segments){
      const w=s.weaponMotion;
      if(s.technique&&s.technique!=='couch'&&w?.move>0&&!w.customMove&&!w.customAttack&&
          !compiled.scene.motion.sides[s.actor].preferred?.move&&!compiled.scene.assets[s.actor].poses.move){
        s.runIn=M.runIn;
        s.footfalls=footfalls(s);
      }
    }
    const last=compiled.segments.at(-1);
    if(last&&last.after.hp[last.target]===0){
      const f=M.fall,start=last.impact+last.hitStopSeconds;
      const manual=compiled.scene.assets[last.target].poses.defeat;
      const art=last.weaponMotion?.targetSet.defeat.motion;
      const track=tracks[last.target]?.defeat;
      const duration=track?.duration??(manual?manual.frameMs*manual.frames.length:
        art?art.frames.reduce((s,v)=>s+v.ms,0):null);
      // Keep hand-drawn timing. The generated fallback has 16 poses, held on the last.
      const at=i=>start+(track?.contacts?.[i]??(duration?duration*i/(f.last+1):i*f.ms))/1000;
      last.fall={start,frames:Array.from({length:f.last+1},(_,i)=>at(i)),
        knee:at(f.knee),weapon:at(f.weapon),body:at(f.body),rest:at(f.last),
        end:start+(duration??(f.last+1)*f.ms)/1000};
      if(mounted(compiled.scene,last.target,last)&&(track?.dismount||!duration))
        last.fall.hooves=M.retreatSteps.map(at);
      last.fall.victory=victoryAt(last);
      compiled.duration=Math.max(compiled.duration,last.fall.end+.68,last.fall.body+1.04,
        last.replyEnd&&compiled.scene.direction?.closingMs?last.fall.victory+1.15:0);
      const rider=compiled.scene.motion.sides.ally;
      // Let the victor finish the gesture before closing. Only the paired
      // sword rigs can lock both hands to the belt. Imported performances,
      // a disabled outro and a nonlethal hit keep their original timings.
      const artOnEnd=['ready','idle','recover'].some(pose=>
        tracks.ally?.[pose]||compiled.scene.assets.ally.poses[pose]||rider.preferred?.[pose]);
      const stored=tracks.ally?.sheathe;
      const override=stored?.stowActor===rider.character&&stored.exposures?.length>=2;
      if(compiled.scene.motion.enabled&&compiled.scene.direction?.closingMs&&
          last.actor==='ally'&&last.after.hp.ally>0&&rider.source==='auto'&&
          rider.weapon==='sword'&&(override||(!artOnEnd&&!last.weaponMotion?.customAttack))&&
          ((last.technique==='cleave'&&rider.character==='mira')||
           (last.technique==='lunge'&&rider.character==='felix'))){
        const start=last.fall.victory+.068,step=(rider.character==='felix'?M.stow.shortMs:M.stow.ms)/1000;
        let total=0;
        // Use cumulative exposure in milliseconds. The two sounds, the pose
        // editor and the preview seek to the start of the exact same cel.
        const frames=override?stored.exposures.map(ms=>{
          const t=start+total/1000;total+=ms;return t;
        }):Array.from({length:M.stow.last+1},(_,i)=>start+i*step);
        const at=f=>frames[Math.round((frames.length-1)*f/M.stow.last)];
        const end=frames.at(-1);
        last.stow={start,step,frames,local:!!override,mouth:at(M.stow.mouth),seat:at(M.stow.seat),end};
        compiled.duration=Math.max(compiled.duration,end+.39,start+total/1000);
      }
      if(compiled.scene.motion.enabled&&rider.character==='lucas'&&mounted(compiled.scene,'ally',last)){
        const lost=last.target==='ally';
        const start=lost?last.fall.body+.24:last.fall.victory;
        last.serena={kind:lost?'grief':'joy',start,time:start+(lost?.23:.19)};
        compiled.duration=Math.max(compiled.duration,start+(lost?2.95:2.43));
      }
    }
    if(last&&compiled.scene.direction?.closingMs)
      compiled.duration=Math.max(compiled.duration,last.end+compiled.scene.direction.closingMs/1000);
    return compiled;
  }
  // A longer hold on the knee must not advance the studio's selection.
  function fallIndex(fall,time){
    return fall.frames.reduce((index,t,i)=>t<=time+1e-7?i:index,0);
  }
  // The original segment may end while the target is still falling. Retain
  // full opacity and pose time while the rest of the battle finishes normally.
  function present(compiled,frame) {
    const s=compiled.segments.at(-1);
    if(!s?.fall||frame.time<s.impact)return frame;
    const t=frame.time,f=s.fall,u=frame.units[s.target];
    u.opacity=1;u.pose='defeat';u.poseTime=Math.max(0,t-f.start);
    if(s.stow?.local&&t>=s.stow.start){
      const winner=frame.units[s.actor];
      winner.pose='sheathe';winner.poseTime=t-s.stow.start;winner.motionFrame=null;
    }
    frame.phase=t<f.knee?'決着':t<f.weapon?'膝をつく':t<f.body?'倒れ込み':t<f.end?'着地':s.target==='ally'?'敗北':'撃破';
    return frame;
  }
  function victoryAt(s){return Math.max(s.end+.14,(s.fall?.body??0)+.26,s.replyEnd??0)}
  // Exposure across the gallop only. Keep the last location of the set for
  // the following riposte. Position and blur are pure functions of time.
  function travel(c,s,mt,reduced=false){
    const cfg=c.scene.layout.charge;
    const off={track:0,blur:0};
    if(reduced||!cfg.scroll||!cfg.speed||!s)return off;
    let track=0,blur=0;
    for(const cut of c.segments){
      if(cut.index>s.index)break;
      if(cut.approach!=='charge'||!mounted(c.scene,cut.actor,cut))continue;
      const len=Math.max(.01,(cut.technique==='couch'?cut.impact:cut.launch)-cut.start);
      const t=clamp((mt-cut.start)/len),sign=cut.actor==='ally'?1:-1;
      const ramp=n=>{const u=clamp(n);return u*u*(3-2*u)};
      const rate=cfg.speed/100*(cut.weaponMotion?.moveRate??1);
      // Integral of a constant-speed pan with a smooth braking section.
      const u=clamp((t-.73)/.27);
      track+=sign*len*rate*(Math.min(t,.73)+.27*(u-u**3+.5*u**4));
      if(cut===s)blur=clamp(rate,0,1.65)*ramp(t/.13)*(1-ramp((t-.73)/.25));
    }
    return {track,blur};
  }
  // Fixed floor marks in the 1280px stage. The first attacker travels the
  // entire distance. Ripostes start at the last pair of planted footmarks.
  const floorPlans=new WeakMap();
  // Leave room for the next blade *before* a riposte starts. Measure a
  // continuous exchange together. Ranged shots and mounted charges break it.
  function clearances(c,reachOf){
    const spacing=[];
    let gap=0;
    for(let i=c.segments.length-1;i>=0;i--){
      const s=c.segments[i],p=s.positions;
      if(s.style!=='melee'||!p||mounted(c.scene,'ally',s)||mounted(c.scene,'enemy',s)){
        gap=0;continue;
      }
      if(p.contact.ally!==p.end.ally||p.contact.enemy!==p.end.enemy)gap=0;
      const reach=reachOf(s);
      gap=Math.max(gap,c.scene.motion.sides[s.actor].weapon==='spear'?568:383,
        Number.isFinite(reach)?Math.min(665.6,reach+20):0);
      spacing[i]=gap;
    }
    // Even the final attacker starts from the last planted mark. A shorter
    // weapon closes the extra distance over the swing, never in one frame.
    for(let i=1;i<spacing.length;i++){
      const p=c.segments[i-1].positions;
      if(spacing[i]&&spacing[i-1]&&p.contact.ally===p.end.ally&&p.contact.enemy===p.end.enemy)
        spacing[i]=spacing[i-1];
    }
    // Once a charge has landed, the lance tip fixes the interval for both
    // combatants. A shorter weapon reaches across it on the counter. Never
    // rebuild that interval from the counter's class or the next idle pose.
    let contact;
    for(const s of c.segments){
      const p=s.positions;
      if(!p||s.style!=='melee'){contact=undefined;continue}
      if(contact==null&&s.approach==='charge'&&mounted(c.scene,s.actor,s)){
        const reach=reachOf(s);
        if(Number.isFinite(reach))contact=reach;
      }
      if(contact!=null)spacing[s.index]=contact;
      if(p.contact.ally!==p.end.ally||p.contact.enemy!==p.end.enemy)contact=undefined;
    }
    return spacing;
  }
  function marks(c,spacing){
    const cached=floorPlans.get(c);
    if(cached&&cached.spacing===spacing)return cached.plan;
    const home={ally:307.2,enemy:972.8};
    let last=home;
    const plan=c.segments.map(s=>{
      const {actor:a,target:b,positions:p}=s,dir=a==='ally'?1:-1;
      const start={...last};
      if(s.approach==='charge'&&p&&!p.engaged)start[a]=1280*p.start[a];
      const riders=Number(mounted(c.scene,a,s))+Number(mounted(c.scene,b,s));
      // Keep a lane for the lance so the attacker never has to back up
      // during the last few frames just to put the tip on its target.
      const spear=c.scene.motion.sides[a].weapon==='spear';
      const distance=spacing?.[s.index]??(riders===2?594:riders?(spear?561:431):spear?568:383);
      const meet={...start};
      if(s.style==='melee')meet[a]=start[b]-dir*distance;
      // A mixed melee / ranged exchange returns to the original lanes
      // during recovery, never during the new shot.
      const exit=p&&(p.contact.ally!==p.end.ally||p.contact.enemy!==p.end.enemy);
      last=exit?home:meet;
      return {start,meet,end:last};
    });
    floorPlans.set(c,{spacing,plan});
    return plan;
  }
  // The origin follows the same easing as the feet. Use the measured
  // gap at impact, which changes with both weapons and the opponent.
  function approachDistance(c,s,reach,spacing){
    const {start,meet}=marks(c,spacing)[s.index];
    const dir=s.actor==='ally'?1:-1;
    return dir*(meet[s.actor]-start[s.actor])+Math.abs(meet[s.target]-meet[s.actor])-(reach??320);
  }
  function floor(c,s,frame,mt,{reach,brace=0,staging=0,spacing}={}){
    const u=frame.units,p=s?.positions;
    if(!s||!p||s.style!=='melee')return {ally:u.ally.x*1280,enemy:u.enemy.x*1280};
    const {start,meet,end}=marks(c,spacing)[s.index];
    const w=s.weaponMotion,a=s.actor,b=s.target,dir=a==='ally'?1:-1;
    const smooth=x=>clamp(x)**2*(3-2*clamp(x));
    const mix=(x,y,f)=>x+(y-x)*f;
    const raw=u[a].motionFrame?.x??u[a].x;
    const fraction=p.advance>1e-5?clamp(dir*(raw-p.start[a])/p.advance):0;
    const recovery=w?s.start+w.recoverStart/1000:s.settle-(s.hitStopSeconds||0);
    const stay=s.technique&&s.fall&&s.index===c.segments.length-1;
    const exit=stay?0:smooth((mt-recovery)/Math.max(.001,returnAt(s)-recovery));
    const move=mt>=(w?s.launch:s.impact)?1:fraction;
    const x=mix(start[a],meet[a],move);
    const marker=s.technique&&techniqueWindow(s);
    // Complete the approach before the lead boot plants. Hold that mark
    // while the hips travel and only give ground as the foot is lifted.
    // Transfer the last part of the approach into the running steps.
    // Both soles already carry weight on the opening drawing of a swing.
    const footCut=marker&&s.technique!=='couch'&&w.move>0;
    const plant=footCut?s.launch:marker?.plant??s.impact;
    const startAt=marker&&s.technique!=='couch'?s.start+w.ready/1000:windup(s);
    const back=marker?.back??s.impact+.13;
    const hold=smooth((mt-startAt)/Math.max(.03,plant-startAt))*
      (stay?1:1-smooth((mt-back)/Math.max(.1,returnAt(s)-back-.01)));
    const settle=stay&&s.technique==='couch'&&w.charge?34*smooth((mt-s.impact)/Math.max(.01,marker.end-s.impact)):0;
    const thrust=(Math.abs(meet[b]-meet[a])-(reach??320))*hold+settle;
    const retreat=p.contact[b]===p.end[b]?0:smooth((mt-recovery)/Math.max(.001,returnAt(s)-recovery));
    const recoil=clamp(dir*(u[b].x-mix(p.start[b],p.end[b],retreat))*1280,0,105);
    // A rearing mount rocks over its hind feet. Its forequarters do the
    // dodging, not a whole body-length slide along the ground.
    const sidestep=brace?Math.min(39,Math.max(0,(dir===1?1280-meet[b]:meet[b])-279))*Math.sin(Math.PI*brace):0;
    const feet={
      [a]:mix(x+dir*thrust,end[a],exit),
      [b]:mix(start[b],end[b],exit)+dir*(brace?sidestep:recoil)
    };
    if(staging)feet[a]=mix(feet[a],u[a].x*1280,staging);
    return feet;
  }
  function cue(compiled,time,options) {
    const {profiles,faces,base,seed=0,levels,configs}=options;
    const {segments,scene}=compiled;
    const s=segments.find(x=>time<x.end)??segments.at(-1);
    if (!s) return null;
    const prior=segments[s.index-1];
    const make=(side,t=s.start,hp=s.before.hp[side])=>({
      characterId:scene.motion.sides[side].character,side,level:levels[side],hp,
      maxHp:scene.units[side].maxHp,sta:stamina(compiled,side,t,configs[side].sta),maxSta:configs[side].maxSta
    });
    const describe=(line,side,phase,since,action)=>line?{...line,side,name:scene.units[side].name,phase,since,action}:null;
    const role=options.opponents&&O.cast(scene);
    function extra(u,other,action,index){
      if(!role||u.side!=='enemy')return null;
      const ctx=Speech.speechContext(u,other,u.hp,action);
      ctx.riposte=(action==='critical'||action==='counter')&&segments[index-1]?.target===u.side;
      const line=O.say(role,ctx,seed+index);
      // A matching portrait registered for this specific class takes precedence.
      const portrait=Speech.faceURL(faces,role.id,action,base,line.portraitExpression,ctx);
      return {...line,portrait:portrait||options.portrait?.(role,line.portraitExpression)||''};
    }
    const acted=scene.direction?.lineSet==='acted'&&options.opponents;
    const r=scene.direction?.reading;
    const reading=r&&r.actor===scene.motion.sides.ally.character?{[r.actor]:[r]}:null;
    const choose=(event,phase,index)=>{
      const from=lib=>Speech.selectSpeech(event,lib,seed+index,faces,base)[phase];
      // A local character definition wins; absent situations still use published lines.
      return from(profiles.local) || (reading&&from(reading)) || (acted&&from(duel17)) || from(profiles.shared) || (options.opponents&&from(readings17));
    };
    function solo(u,other,action,since) {
      const ctx=Speech.speechContext(u,other,u.hp,action);
      const pick=lib=>Speech.pickSpeech(lib[u.characterId],ctx,seed+s.index);
      const line=pick(profiles.local)||(reading&&pick(reading))||(acted&&pick(duel17))||pick(profiles.shared)||(options.opponents&&pick(readings17));
      if(!line)return describe(extra(u,other,action,s.index),u.side,action,since,action);
      const portrait=line.portrait||Speech.faceURL(faces,u.characterId,action,base,line.portraitExpression,ctx);
      return describe({...line,portrait},u.side,action,since,action);
    }
    function lines(x) {
      const previous=segments[x.index-1];
      const special=reading&&x.actor==='ally'&&!x.index&&({cover:'援護：',area:'範囲：',preemptive:'先制反撃：'})[r.action];
      const kind=special||(x.attackKind==='followup'?'追撃：':previous&&previous.actor!==x.actor?'反撃：':'');
      const event={attacker:make(x.actor,x.start,x.before.hp[x.actor]),defender:make(x.target,x.start,x.before.hp[x.target]),kind,
        strike:{hpAfter:x.after.hp[x.target],hit:x.outcome!=='miss',critical:x.outcome==='critical',
          reason:x.outcome==='guard'?'guard':'',extraFatigue:scene.direction?.defenseSta??0}};
      const attack=special?r.action:x.attackKind==='followup'?'followup':x.outcome==='critical'?'critical':kind?'counter':'attack';
      const reaction=x.after.hp[x.target]===0?'defeat':x.outcome==='miss'?'evade':x.outcome==='guard'?'guard':'hit';
      const generic=role&&x.actor==='enemy';
      // Let the defender challenge the attacker before the first move.
      // Do not split quick ripostes into two subtitles that are too brief to read.
      const begin=x.speechStart??x.start;
      const since=x.index?begin:generic&&scene.direction?.openingMs?begin:0;
      return {attack:()=>{
          const line=choose(event,'attack',x.index);
          if(line)return describe(line,x.actor,'attack',x.index===0?0:begin,attack);
          if(!generic||time<since)return null;
          if(!role.ai&&x.index&&x.impact-since<.65&&previous.target===x.actor&&time-previous.impact<1.7)return null;
          return describe(extra(event.attacker,event.defender,attack,x.index),x.actor,'attack',since,attack);
        },
        reaction:()=>describe(choose(event,'reaction',x.index)||
          extra(make(x.target,x.impact,x.after.hp[x.target]),event.attacker,reaction,x.index),
          x.target,'reaction',x.impact,reaction)};
    }
    const current=lines(s);
    if(time>=s.end) {
      if(!scene.direction?.closingMs) return null;
      const loser=s.after.hp[s.target]===0;
      // When Lucas falls, leave the reaction to Serena. An opponent's boast
      // here would put a second portrait over the rider's last words.
      if(s.serena?.kind==='grief'&&time>=victoryAt(s)&&role)
        return time<s.serena.time+.55?current.reaction():null;
      if(loser && time>=victoryAt(s)){
        const u=make(s.actor,time,s.after.hp[s.actor]),v=make(s.target,time,0);
        const line=solo(u,v,'victory',victoryAt(s));
        if(line)return line;
      }
      return current.reaction()||(!loser&&time<s.end+.36?current.attack():null);
    }
    if (time<(s.speechStart??s.start)&&prior) return lines(prior).reaction()||null;
    if (time<s.impact) {
      const attack=current.attack();
      if(attack)return attack;
      // A silent opener leaves room for the defender, using only pre-contact HP and STA.
      if(!prior)return solo(make(s.target),make(s.actor),'brace',0);
      return time-prior.impact<1.7?lines(prior).reaction():null;
    }
    return current.reaction() || (time<Math.max(s.impact+.3,s.start+1.32)?current.attack():null);
  }
  const recoilId='mira-mobile-infantry-sword-hit-20261226';
  function isRecoil(mf) {
    return mf?.motionId===recoilId&&mf.source==='github'&&mf.assetId===recoilId+'-02'&&
      mf.width===768&&mf.height===512;
  }
  function frameOrStandby(compiled,frame,side,v) {
    const mf=v.motionFrame;
    const struck=v.pose==='hit'&&mf?.motionId===recoilId;
    if((mf?.assetId&&!struck)||!compiled?.scene.motion.enabled)return mf;
    const seg=compiled.segments.find(s=>frame.time<s.end)||compiled.segments.at(-1);
    if(!seg?.weaponMotion)return mf;
    const set=seg.actor===side?seg.weaponMotion.actorSet:seg.weaponMotion.targetSet;
    const pose=v.pose;
    // The first cel is unhurt. Hold the actual recoil through hit-stop. Keep
    // that same drawing as the source for the head when the knees buckle.
    if((struck||pose==='defeat')&&set.hit?.motion?.id===recoilId&&!set.hit.motion.impactFrameId){
      const [first,...rest]=set.hit.motion.frames;
      const ms=rest.reduce((n,row)=>n+row.ms,0);
      const elapsed=pose==='defeat'?0:v.poseTime*1000;
      const sample=Weapon.sample(set.hit,pose,first.ms+elapsed*ms/(ms+first.ms),side,true);
      return {...sample,character:compiled.scene.motion.sides[side].character,standby:pose==='defeat'};
    }
    if(mf?.assetId)return mf;
    const fallbacks=pose==='defeat'?['hit','guard','ready','idle']:pose==='recover'?['ready','idle']:['idle','ready'];
    const key=fallbacks.find(k=>set[k]?.motion);
    if(!key)return mf;
    const ms=pose==='defeat'?Math.max(0,v.poseTime*1000):frame.time*1000;
    return {...Weapon.sample(set[key],pose,ms,side,pose==='defeat'),character:compiled.scene.motion.sides[side].character,standby:true};
  }
  function presentationLibrary(lib) {
    return {...lib,motions:lib.motions.map(M.presentationMotion)};
  }
  // Test at the scored instant. The defender may be raising the shield or
  // changing cels throughout the flight, but the aim must never track them.
  function arrowTarget(s,p){
    const d=s.actor==='ally'?1:-1;
    if(s.outcome==='guard'){
      if(p.shield)return {x:p.shield.x,y:p.shield.y,block:'shield'};
      if(p.hand&&p.tip){
        const u=.28;
        return {x:p.hand.x+(p.tip.x-p.hand.x)*u,y:p.hand.y+(p.tip.y-p.hand.y)*u,block:'weapon'};
      }
    }
    const missed=s.outcome==='miss',high=p.onHorse;
    return {x:p.x-d*(s.outcome==='guard'?78:14),y:p.y-(missed?(high?440:382):high?292:228)};
  }
  function arrowPath(start,target,d,u){
    const dx=target.x-start.x,dy=target.y-start.y;
    // Leave along the shaft. The last point and the hit spark use the
    // same coordinates. Continue past that point for a clean miss.
    const slope=Number.isFinite(start.theta)?Math.tan(clamp(start.theta,-1.25,1.25))*Math.abs(dx):dy-108;
    const bend=dy-slope;
    const x=start.x+u*dx,y=start.y+u*dy-bend*u*(1-u);
    return {x,y,theta:Math.atan2(dy-bend*(1-2*u),d*dx)};
  }
  // Two camera windows separated by terrain outside the frame. Keep
  // release time, flight time and the scored target in the same world.
  // Change cameras only once the fletching has cleared the first window.
  function arrowFlight(start,target,d,u,layout,width,height){
    const gap=layout?.split?(layout.gap??Math.max(width*.42,2.45*(start.length||0))):0;
    const far={x:target.x+d*gap,y:target.y};
    const flight=t=>{
      const p=arrowPath(start,far,d,t);
      // A long, upward shot can otherwise vanish behind the status panel.
      // Ease down the crest only, keeping both endpoints and tangents.
      const high=Math.min(151,start.y,far.y);
      if(layout?.tracking&&p.y<high){
        const k=1/(1+(high-p.y)/38);
        p.y=high-38*(1-k);
        p.theta=Math.atan(Math.tan(p.theta)*k*k);
      }
      return p;
    };
    const tip=flight(u);
    const edge=gap?width*.01*(layout.top+(layout.bottom-layout.top)*tip.y/height):0;
    const incoming=gap&&d*(tip.x-edge)>gap*.61;
    const origin=incoming?d*gap:0;
    const side=gap?((incoming?-d:d)>0?'ally':'enemy'):null;
    const sample=t=>{
      const p=flight(t);
      p.x-=origin;return p;
    };
    const trail=gap?Math.min(.44,gap*.34/Math.max(1,Math.abs(far.x-start.x))):.44;
    return {path:{...tip,x:tip.x-origin},side,sample,trail};
  }
  function placeArrow(pos,w,h,anchor){
    const {tip,hand}=placeAxis(anchor.arrowRelease,pos,w,h,anchor);
    const length=Math.hypot(tip.x-hand.x,tip.y-hand.y);
    return {x:tip.x,y:tip.y,length,theta:tip.angle,scale:length/M.bow.arrow};
  }
  // Coordinates are normalized to the original cel. The editor mirrors the anchor first.
  function placeAxis(axis,pos,w,h,anchor) {
    const xy=(x,y)=>({x:pos.x+((anchor.mirror?1-x:x)-anchor.anchorX)*w,y:pos.y+(y-anchor.anchorY)*h});
    let shield;
    if(anchor.shieldEdge){
      const [x,y,top,bottom]=anchor.shieldEdge;
      shield={...xy(x,y),top:xy(x,top).y,bottom:xy(x,bottom).y};
    }
    if(!axis)return {shield};
    const [gx,gy,tx,ty]=axis;
    const hand=xy(gx,gy),tip=xy(tx,ty);
    tip.angle=Math.atan2(tip.y-hand.y,Math.abs(tip.x-hand.x));
    return shield?{hand,tip,shield}:{hand,tip};
  }
  // Grip and tip measured on the original 768×512 cels. An imported image
  // never inherits these coordinates just because it has the same name.
  function registeredAxis(mf) {
    if(!mf?.motionId||mf.standby)return;
    const {sourcePose:pose,frameIndex:i}=mf;
    if(mf.motionId!=='mira-mobile-infantry-sword-'+pose+'-20261226')return;
    const a=pose==='guard'&&i===2?[397,169,516,17]:pose==='guard'&&i===3?[392,162,518,12]:
      pose==='attack'&&i===2?[544,232,734,198]:pose==='followup'&&i===3?[540,211,731,214]:null;
    return a?.map((v,i)=>v/(i%2?512:768));
  }
  function crossing(a,b){
    if(!a.hand||!b.hand||!a.tip||!b.tip)return null;
    const ax=a.tip.x-a.hand.x,ay=a.tip.y-a.hand.y;
    const bx=b.tip.x-b.hand.x,by=b.tip.y-b.hand.y;
    const den=ax*by-ay*bx;
    if(Math.abs(den)<1e-6)return null;
    const dx=b.hand.x-a.hand.x,dy=b.hand.y-a.hand.y;
    const u=(dx*by-dy*bx)/den,v=(dx*ay-dy*ax)/den;
    if(u<0||u>1||v<0||v>1)return null;
    return {x:a.hand.x+ax*u,y:a.hand.y+ay*u};
  }
  // Axes here are relative to each actor's own planted foot. Align a parry
  // where the blades overlap in height, or aim a hit at the leading armour.
  function contactReach(a,b,side,outcome){
    const dir=side==='ally'?1:-1;
    if(!a.tip||!a.hand)return;
    const reach=dir*a.tip.x;
    if(!Number.isFinite(reach)||reach<60)return;
    if(outcome==='guard'&&b?.shield)return reach-dir*b.shield.x;
    if(outcome==='guard'&&a.axe&&b?.tip&&b.hand){
      const dy=b.tip.y-b.hand.y;
      const u=Math.abs(dy)<.01?.5:clamp((a.tip.y-b.hand.y)/dy);
      return reach-dir*(b.hand.x+u*(b.tip.x-b.hand.x));
    }
    if(outcome==='guard'&&b?.tip&&b.hand){
      const low=Math.max(...[a,b].map(p=>Math.min(p.hand.y,p.tip.y)));
      const high=Math.min(...[a,b].map(p=>Math.max(p.hand.y,p.tip.y)));
      if(high>=low){
        const y=clamp(a.tip.y*.74+a.hand.y*.26,low,high);
        const section=p=>Math.abs(p.hand.y-p.tip.y)<.001?.74:clamp((y-p.hand.y)/(p.tip.y-p.hand.y));
        const x=p=>p.hand.x+section(p)*(p.tip.x-p.hand.x);
        const bind=(x(a)-x(b))*dir;
        if(bind>=reach-55&&bind<=reach+130)return bind;
      }
    }
    const gap=outcome==='miss'?(b?.brace?158:66):outcome==='guard'?54:a.onHorse?0:16;
    return reach+gap;
  }
  // Use one continuous cut across attack, hit-stop, hold and recovery.
  // The stand-alone recovery clip starts at full extension, so starting
  // that clip again here would read as a second, unscored blow.
  function windup(s){
    if(s.technique)return s.launch;
    const ready=s.start??s.launch;
    const lead=.268/(s.weaponMotion?.attackRate??1);
    return Math.max(ready,Math.min(s.launch,(s.release??s.impact)-lead));
  }
  function returnAt(s){
    const w=s.weaponMotion;
    return w?s.start+(w.recoverStart+w.recover)/1000:s.end-(s.hitStopSeconds||0);
  }
  function footfalls(s){
    const start=s.start+s.weaponMotion.ready/1000;
    const at=k=>start+k*(s.launch-start);
    return {right:at(s.runIn.right),left:at(s.runIn.left),plant:techniqueWindow(s).plant};
  }
  function techniqueWindow(s){
    const spec=M.specials[s.technique],ms=spec.ms/(s.weaponMotion?.attackRate??1);
    const end=s.launch+s.weaponMotion.attack/1000;
    const at=f=>f<=spec.impact?s.launch+(s.impact-s.launch)*f/spec.impact:
      s.impact+(end-s.impact)*(f-spec.impact)/(spec.frames-spec.impact);
    const tell={breaker:12,cleave:9,lunge:7,couch:8}[s.technique];
    return {ms,plant:at(spec.plant??spec.impact),wind:at(tell),hit:s.impact,
      follow:at(spec.impact+(s.technique==='lunge'?1:3))+(s.hitStopSeconds||0),
      back:at({breaker:24,cleave:20,lunge:15,couch:16}[s.technique]),end};
  }
  function techniqueFrame(s,mt){
    const times=s.weaponMotion.exposures;
    if(times){
      let at=(mt-s.launch)*1000*s.weaponMotion.attackRate+1e-7;
      for(let i=0;i<times.length;i++){
        if(at<times[i])return i;
        at-=times[i];
      }
      return times.length-1;
    }
    const {ms}=techniqueWindow(s),spec=M.specials[s.technique];
    return clamp(spec.impact+(mt-s.impact)*1000/ms,0,spec.frames-1);
  }
  function swing(s,mt,hit,last) {
    const release=s.release??s.impact;
    const start=windup(s);
    if(mt<release){
      const q=clamp((mt-start)/Math.max(.001,release-start));
      // Ease into the raised guard, then accelerate the single cut.
      return hit*(q<.61?.54*(1-(1-q/.61)**2):.54+.46*((q-.61)/.39)**1.4);
    }
    const end=returnAt(s);
    const finish=Math.min(end,release+Math.min(.18,(end-release)*.39)/(s.weaponMotion?.attackRate??1));
    const mid=hit+(last-hit)*.37;
    if(mt<finish)return hit+(mid-hit)*(mt-release)/Math.max(.001,finish-release);
    const p=clamp((mt-finish)/Math.max(.001,end-finish));
    return mid+(last-mid)*p*(2-p);
  }
  // One clock for the bow rig, seek controls and instant of release.
  function shotWindow(s,rate=1){
    const release=s.release??s.launch,snipe=s.shooting==='snipe';
    const start=Math.max(s.start,release-(snipe?.96:.56)/rate);
    const imported=s.weaponMotion?.customAttack;
    const lift=imported?s.launch:start;
    const aim=release-Math.min(.09,(release-lift)*.108);
    const limit=s.end-(s.hitStopSeconds||0);
    if(!imported&&s.impact>release&&limit>s.impact){
      // Flight does not scale with draw speed. Track the arrow with the
      // leading arm and take a little longer to rise from a kneeling shot.
      const recovery=snipe?clamp(.6/rate,.4,.71):clamp(.32/rate,.19,.44);
      const end=Math.min(limit,s.impact+recovery);
      return {start,aim,release,end,impact:s.impact};
    }
    const end=Math.min(limit,release+Math.min(.94,(snipe?.7:.42)/rate));
    return {start,aim,release,end};
  }
  function shotRecovery({release,impact,end},time){
    if(!impact)return clamp((time-release)/Math.max(.01,end-release));
    // Release the fingers briskly. Follow the arrow with the extended arm
    // before easing back into guard. Both joins are at rest.
    const recoil=release+Math.min(.132,(impact-release)*.43);
    const ramp=(a,b)=>{
      const u=clamp((time-a)/(b-a));
      return u*u*(3-2*u);
    };
    if(time<=recoil)return .2*(1-(1-clamp((time-release)/(recoil-release)))**2);
    if(time<impact)return .2+.096*ramp(recoil,impact);
    return .296+.704*ramp(impact,end);
  }
  function studioShot(E,c,side,time) {
    if(!c)return {role:'foot',action:'attack'};
    const s=c.segments.find(x=>time<x.end)??c.segments.at(-1);
    const riding=mounted(c.scene,side,s);
    const pose=present(c,E.evaluate(c,time)).units[side].pose;
    if(pose==='defeat')return {role:riding?'rider':'foot',action:'defeat'};
    if(s?.actor===side&&s.stow&&time>=s.stow.start){
      const i=fallIndex(s.stow,time);
      return {role:'foot',action:'sheathe',stow:M.stow.last*i/(s.stow.frames.length-1)};
    }
    if(s?.actor===side&&s.technique)return {role:riding?'rider':'foot',
      action:s.weaponMotion.attackPose,technique:s.technique};
    let action=pose;
    if(pose==='idle'||pose==='ready'){
      action=s?.actor===side?s.weaponMotion?.attackPose:s?.weaponMotion?.reactionPose;
    }
    if(riding&&!['attack','move','critical','followup'].includes(action))action='idle';
    const sniping=s?.actor===side&&s.shooting==='snipe'&&!riding&&['attack','critical'].includes(action);
    return {role:riding?'rider':'foot',action:action||'attack',...(sniping?{shooting:'snipe'}:{})};
  }
  function phaseName(s) {
    if(s.technique)return M.specials[s.technique].label;
    if(s.shooting==='snipe')return '狙撃';
    return s.attackKind==='followup'?'追撃':s.approach==='charge'?'突撃':s.outcome==='critical'?'必殺':s.index?'反撃':'初撃';
  }
  function condition(hp,maxHp,sta,maxSta) {
    if(hp===0)return '戦闘不能';
    const ratio=clamp(hp/maxHp);
    const h=ratio<=.2?'瀕死':ratio<=.4?'重傷':ratio<.75?'軽傷':'健康';
    const b=Speech.staBand(sta,maxSta);
    return h+' ・ '+({fresh:'余力あり',light:'軽い疲労',medium:'息切れ',heavy:'疲労限界'}[b]||'—');
  }
  return {takes,squad,duelProfiles,readings17,duel17,newReading,lineLabel,readingCode,readingFrom,rehearsal,library,castAlly,mounted,empty,example,stamina,extend,fallIndex,present,victoryAt,travel,cue,frameOrStandby,presentationLibrary,phaseName,condition,studioShot,shotWindow,shotRecovery,techniqueFrame,techniqueWindow,placeAxis,registeredAxis,crossing,contactReach,swing,windup,returnAt,isRecoil,clearances,floor,approachDistance,arrowTarget,arrowPath,arrowFlight,placeArrow};
});
