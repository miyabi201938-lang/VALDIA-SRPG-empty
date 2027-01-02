/* Local trial assets, stage orders and the read-only character catalogue. */
(function(root){
  'use strict';
  const $=id=>document.getElementById(id);
  const Anime=root.ValdiaAnime,O=root.ValdiaOpponents,D=root.ValdiaDirectorData;
  const Track=root.ValdiaDialogueTrack,Speech=root.ValdiaBattleMotion,Act=root.ValdiaPerformance;
  const AI=root.ValdiaSquadLines;
  const say=(id,s)=>{const n=$(id);if(n.textContent!==s)n.textContent=s};
  const options=(select,items)=>{
    const current=select.value;
    select.replaceChildren(...items.map(([k,v])=>new Option(v,k)));
    if(items.some(([k])=>k===current))select.value=current;
  };
  async function decode(entries,calls,efforts=new Map()){
    if(!entries.size&&!calls.size&&!efforts.size)return;
    const Offline=root.OfflineAudioContext||root.webkitOfflineAudioContext;
    // Keep the import budget independent of the shipped performances.
    let context,imported=0,bundled=0,failed=0;
    try{context=new Offline(1,1000,48000)}catch{
      entries.clear();calls.clear();efforts.clear();
      return 'このブラウザでは音声を展開できません。';
    }
    for(const collection of [entries,calls,efforts])for(const [key,clip] of collection){
      try{
        const data=await context.decodeAudioData(clip.data.slice().buffer);
        if(data.duration>(clip.horse?2.6:clip.effort?1.5:18)||clip.accent>=data.duration||
          (clip.builtin?bundled+data.duration>900:imported+data.duration>480)||data.numberOfChannels>2)
          throw Error('音声の長さが上限を超えています。');
        if(clip.builtin)bundled+=data.duration;else imported+=data.duration;
        clip.buffer=data;clip.duration=data.duration;
        clip.performance=Act.analyse(data);
      }catch(e){
        if(!clip.builtin)throw e;
        collection.delete(key);failed++;
      }
    }
    if(failed)return '音声を'+failed+'本展開できませんでした。';
  }
  function mount(api){
    let busy=false,latest=null,rendered='',ready=false,shown='',ticker=0,personal=false;
    const own=$('castVoice'),art=$('castArt');
    const M=root.ValdiaModel,ally=$('castAlly');
    const book=root.ValdiaCastBook.mount(api);
    options(ally,[['','個別設定'],...Object.keys(D.squad).sort((a,b)=>M.heights[b]-M.heights[a]).map(id=>
      [id,M.people[id][0].split('・')[0]+'　'+M.heights[id]+' cm'])]);
    ally.firstElementChild.disabled=true;
    $('castScroll').onchange=()=>{
      const cfg=api.scene().layout.charge;
      api.stop();cfg.scroll=$('castScroll').checked;
      if(cfg.scroll&&!cfg.speed)cfg.speed=100;
      api.change();
    };
    ally.onchange=()=>{
      api.stop();
      if(D.castAlly(api.scene(),ally.value)){
        speaker=ally.value;updateLines();
        $('filmSide').value='ally';api.change();
        api.hint(api.local('ally')?'端末の試作を優先中です。仮登録を外すと配役の作画が見られます。':'');
      }
    };
    $('castStature').onclick=()=>{
      const scene=api.scene(),id=scene.motion.sides.ally.character;
      if(!Object.hasOwn(D.squad,id))return;
      api.stop();scene.units.ally.heightCm=M.heights[id];api.change();
    };
    $('castEnd').onclick=()=>{
      const mark=api.compiled()?.segments.at(-1)?.serena;
      if(mark)api.jump(Math.max(0,mark.start-.42));
    };
    for(const [button,k] of [['castJoy','joy'],['castGrief','grief']]){
      $(button).onclick=()=>{
        const v=Anime.get().calls.get(k);
        if(v)listen([v]);
      };
    }
    const announce=s=>say('castPackStatus',s);
    const style=$('filmVoiceStyle');
    const short=()=>style.value==='short';
    const bank=()=>short()?Anime.get().efforts:Anime.get().voices;
    const voices=()=>own.checked&&!own.disabled&&ready?bank():new Map();
    const requested=new URLSearchParams(location.search).get('voice');
    if(requested==='short')style.value='short';
    const form=()=>[...document.querySelectorAll('#castEditor select,#castEditor button')];
    const stripKey=role=>role.country.id+'/'+(role.regular?'regular':'elite');
    function faces(role=O.cast(api.scene())){
      if(!role)return;
      shown=stripKey(role);
      const rank=role.regular?'regular':'elite';
      for(const el of $('castFlags').children)el.setAttribute('aria-pressed',String(role.country.id===el.dataset.nation));
      for(const el of document.querySelectorAll('#castEditor [data-rank]'))el.setAttribute('aria-pressed',String(rank===el.dataset.rank));
      const strip=$('castFaces');
      strip.classList.toggle('regular',role.regular);
      strip.replaceChildren();
      for(const item of role.regular?O.units.slice(0,O.category.length):O.units){
        const unit=O.roleFor(item.id,role.country.id,rank);
        const el=document.createElement('button'),img=new Image();
        el.type='button';el.title=unit.title;
        el.setAttribute('aria-label',unit.name);el.dataset.unit=unit.id;
        img.alt='';img.src=Anime.portrait(unit,'normal');
        el.append(img);
        if(role.regular)el.append(document.createTextNode(unit.name));
        el.onclick=()=>select(unit.id);
        strip.append(el);
      }
      rendered='';
    }
    function uniform(nation,rank){
      const scene=api.scene(),role=O.cast(scene);
      if(!role)return;
      api.stop();
      if(!O.uniform(scene,nation||role.country.id,rank||(role.regular?'regular':'elite')))return;
      $('filmSide').value='enemy';
      shown=rendered='';
      api.change();
    }
    for(const nation of O.nations){
      const btn=document.createElement('button'),img=new Image();
      btn.dataset.nation=nation.id;
      btn.type='button';btn.title=nation.name;btn.setAttribute('aria-label',nation.name);
      img.alt='';img.src=nation.flag;
      btn.append(img,document.createTextNode(nation.army));
      btn.onclick=()=>uniform(nation.id);
      $('castFlags').append(btn);
    }
    for(const btn of document.querySelectorAll('#castEditor [data-rank]'))btn.onclick=()=>uniform(null,btn.dataset.rank);
    const tempos=[['auto','兵種に合わせる'],...Object.entries(O.temperaments)];
    options($('castClass'),O.units.map(v=>[v.id,v.name]));
    options($('castAI'),[['','個人/ステージ既定'],...Object.entries(AI.profiles)]);
    $('castAI').onchange=()=>{
      const scene=api.scene();
      if(!O.cast(scene))return;
      api.stop();AI.set(scene,$('castAI').value);api.change();
    };
    let candidates=[];
    const member=$('castMember'),ordersFile=$('castOrdersFile');
    $('castOrdersLoad').onclick=()=>ordersFile.click();
    ordersFile.onchange=async()=>{
      const f=ordersFile.files?.[0];ordersFile.value='';
      if(!f)return;
      const clear=()=>{candidates=[];member.replaceChildren();member.hidden=$('castApply').hidden=true};
      clear();
      $('castOrdersLoad').disabled=true;
      try{
        if(f.size>12*1024*1024)throw Error('ステージJSONは12MBまでです。');
        const data=JSON.parse(await f.text());
        let roster={};
        if(typeof data?.designVersion==='string'){
          // Only the bundled index is fetched. No path or content from this
          // local file is ever sent to the server.
          const lib=await fetch('../character-build-v2/design-library.json').then(r=>r.ok?r.json():null).catch(()=>null);
          const entry=lib?.entries?.find(r=>r.id===data.designVersion);
          roster=entry?.design?.characters??{};
          if(!entry)throw Error('対応する人物制作版を取得できません。部隊AIを直接選んでください。');
        }
        candidates=AI.read(data,roster);
        options(member,candidates.map(v=>[v.id,v.label]));
        member.hidden=$('castApply').hidden=false;
        say('castOrdersStatus',candidates.length+'名の敵兵を読み込みました。対象を選んで「命令を反映」を押してください。');
      }catch(e){say('castOrdersStatus',e instanceof SyntaxError?'JSONの内容を確認してください。':e.message)}
      finally{$('castOrdersLoad').disabled=false}
    };
    $('castApply').onclick=()=>{
      const scene=api.scene(),item=candidates.find(x=>x.id===member.value);
      if(!item||!O.cast(scene))return;
      api.stop();AI.set(scene,'');scene.direction.enemyDefaultAI=item.profile;
      say('castOrdersStatus',item.label+' の命令を反映しました。');
      api.change();
    };
    $('castForget').onclick=()=>{
      const scene=api.scene();if(!O.cast(scene))return;
      api.stop();AI.set(scene,'');delete scene.direction.enemyDefaultAI;
      say('castOrdersStatus','読込済みの命令を外しました。');
      api.change();
    };
    options($('castTemper'),tempos);
    options($('castAction'),['attack','counter','followup','critical','guard','hit','evade','brace','defeat','victory'].map(k=>[k,api.actions[k]]));
    function select(id){
      const scene=api.scene();
      if(!scene||!O.generic(scene.motion.sides.enemy.character))return;
      api.stop();
      if(id){
        O.assign(scene,id,$('castTemper').value);
      }else O.setTemper(scene,$('castTemper').value);
      $('filmSide').value='enemy';
      api.change();
      rendered='';
      api.redraw();
      api.hint(api.local()?'敵の端末作画を優先しています。配役に合わせた画像は仮登録を外すと表示されます。':'');
    }
    $('castClass').onchange=()=>select($('castClass').value);
    $('castTemper').onchange=()=>select(null);
    $('castAction').onchange=()=>{rendered='';api.redraw()};
    $('castJump').onclick=()=>{
      const entry=Track.entries(api.compiled(),api.lineAt).find(v=>v.line.side==='enemy');
      if(entry){jumpToLine(entry);return}
      api.hint('自動セリフを有効にするか、敵のセリフを指定してください。');
    };
    const transcript=$('castExchange');
    let lastTake,entries=[],current=-1;
    function jumpToLine({line,time}){
      $('filmSide').value=line.side;
      api.jump(time+.000001);
    }
    function transcriptRow(entry){
      const {line,time}=entry;
      const button=document.createElement('button');
      button.type='button';button.dataset.side=line.side;
      button.onclick=()=>jumpToLine(entry);
      const label=(tag,name,text)=>{
        const el=document.createElement(tag);
        el.className=name;el.textContent=text;
        return el;
      };
      const person=label('strong','speaker',line.name);
      if(Track.match(lastTake,line,bank()))person.append(label('span','voice',short()?'掛け声':'音声あり'));
      button.append(label('span','at',time.toFixed(2)+'秒'),person,label('span','words',line.text));
      return button;
    }
    function exchange(c,time,line){
      if(c!==lastTake){
        lastTake=c;current=-1;
        entries=Track.entries(c,api.lineAt);
        say('castDuelCount',entries.length+'件');
        say('castDuelHelp',entries.length?'台詞を選ぶとその場面に移動します。':'自動セリフを有効にするか、攻撃ごとに台詞を設定してください。');
        transcript.replaceChildren(...entries.map(transcriptRow));
      }
      const index=line?entries.findLastIndex(v=>v.time<=time&&v.line.side===line.side&&
        v.line.since===line.since&&v.line.text===line.text):-1;
      if(index===current)return;
      transcript.children[current]?.removeAttribute('aria-current');
      transcript.children[index]?.setAttribute('aria-current','time');
      current=index;
    }
    let speaker='mira';
    const castName=id=>M.people[id][0].split('・')[0];
    const pick=$('voicePick'),test=$('voicePlay'),here=$('voiceHere');
    const compare=$('voiceCompare'),originals=new Map(),portraits=new Map();
    const faceCtx=$('voicePortrait').getContext('2d'),meter=$('voiceWave').getContext('2d');
    const updateCompare=()=>{
      compare.hidden=!library[pick.value]?.alternate;
      test.disabled=!library[pick.value];
    };
    let recent,library=[],selectedFile,trial,previewReady=false;
    const horseTitle={joy:'セレナ　勝利のいななき',grief:'セレナ　敗北のいななき'};
    function buildMenu(data){
      const speaking=short()?data.efforts:data.voices;
      here.textContent=short()?'この掛け声':'この台詞';
      library=[];
      pick.replaceChildren();
      for(const [name,list] of [['セレナ',Array.from(data.calls.values())],...Object.keys(D.squad).map(id=>
        [castName(id),Array.from(speaking.values()).filter(v=>v.person===id)])]){
        if(!list.length)continue;
        const group=document.createElement('optgroup');group.label=name;
        for(const v of list){
          const suffix=v.effort?'・'+Track.effortNames[v.effort]+'　':D.newReading(v.person,v.text)?'・対決　':'　';
          group.append(new Option(v.horse?horseTitle[v.horse]:(v.provider==='local'?'端末　':'')+name+suffix+v.text,String(library.length)));
          library.push(v);
        }
        pick.append(group);
      }
      if(!library.length)pick.add(new Option('試聴できる音声がありません',''));
      pick.disabled=test.disabled=!library.length;
      updateCompare();
      $('voiceAgain').hidden=!data.audioIssue;
      recent=null;previewReady=false;
    }
    function previewLine(c,id,line){
      const mark=c.segments.at(-1)?.serena;
      // Follow changes of cast, never chase the moving playhead with the
      // audition selector while the user is choosing an alternate reading.
      const selected=c.scene.direction?.reading;
      const focus=id+'/'+(mark?.kind??'')+'/'+(c.scene.direction?.lineSet??'standard')+'/'+(selected?.text??'');
      if(recent!==focus||(!previewReady&&latest)){
        recent=focus;
        previewReady=!!latest;
        pick.querySelector('[data-silent]')?.remove();
        const call=Anime.get().calls.get(mark?.kind);
        const v=selected&&!short()?clipFor(selected,id)||call:latest||call||
          library.find(v=>v.person===id&&D.newReading(id,v.text)===(c.scene.direction?.lineSet==='acted'))||
          library.find(v=>v.person===id)||library.find(v=>v.person);
        if(v)pick.value=String(library.indexOf(v));
        else if(selected&&library.length){
          const info=new Option('字幕のみ　'+castName(id)+' ・ '+selected.text,'');
          info.disabled=true;info.dataset.silent='';pick.prepend(info);pick.value='';
        }
        updateCompare();
      }
      here.hidden=!latest;
      if(ticker||busy)return;
      const status=!$('voiceAgain').hidden?'一部の音声を読み込めませんでした。':
        !Number($('filmVolume').value)?'戦闘音の音量がゼロです。':
        !$('soundOn').checked?'戦闘は消音中です。試聴はできます。':
        !own.checked&&ready?'戦闘中の台詞音声はオフです。':
        Number($('speed').value)>1?'倍速時の台詞は字幕のみです。':
        short()?'字幕は台詞のまま、動きに合わせて掛け声が流れます。':
        latest?'♪ '+castName(latest.person)+'　この台詞は戦闘中にも流れます。':
        mark&&Anime.get().calls.has(mark.kind)?'決着後に'+horseTitle[mark.kind]+'が流れます。':
        line?'今の台詞は字幕のみです。収録済みの声を選んで試聴できます。':'収録済みの声を選んで試聴できます。';
      say('voiceNote',status);
    }
    test.onclick=()=>{if(ticker)api.stop();else if(library[pick.value])listen([library[pick.value]])};
    pick.onchange=()=>{previewReady=true;if(ticker||compare.disabled)api.stop();updateCompare()};
    here.onclick=()=>{if(latest)listen([latest],true)};
    compare.onclick=()=>{
      if(ticker){api.stop();return}
      const clip=library[pick.value];
      if(clip?.alternate)listen([clip],false,true);
    };
    $('voiceAgain').onclick=()=>install(selectedFile);
    const clipFor=(row,id=speaker)=>row&&Anime.get().voices.get(Track.key(id,row.text));
    const tabs=Object.keys(D.squad).map(id=>{
      const el=document.createElement('button');
      el.type='button';el.dataset.person=id;
      el.append(document.createTextNode(castName(id)),document.createElement('span'));
      el.onclick=()=>{api.stop();speaker=id;updateLines()};
      $('castTroupe').append(el);
      return el;
    });
    const set=$('lineSet'),filter=$('castSet'),sampler=$('castSampler');
    let lastGroup,sampling=false;
    const suits=(row,id=speaker)=>{
      if(filter.value==='pressure')return !!row.cue;
      if(filter.value==='condition')return !!(row.health||row.staBand);
      if(filter.value==='all')return true;
      return D.newReading(id,row.text)===(filter.value==='acted');
    };
    const stateName=row=>D.lineLabel(row,api.actions);
    const panel=$('readingBar'),people=$('readingActor'),read=$('readingRow'),lines=$('castLines');
    options(people,Object.keys(D.squad).map(id=>[id,castName(id)]));
    const takeTitle=v=>v?.provider==='local'?'端末の声を編集':v?'声を差し替え':'声を追加';
    const label=(id,r)=>(clipFor(r,id)?'♪ ':'字幕 ')+stateName(r)+'　'+r.text;
    const rowsFor=(actor,set)=>api.rows(actor).filter(r=>D.newReading(actor,r.text)===(set==='acted'));
    const currentReading=()=>api.scene().direction?.reading;
    const readingEntry=r=>entries.find(e=>e.line.side==='ally'&&e.line.action===r.action&&e.line.text===r.text);
    function syncReading(c){
      const r=c.scene.direction?.reading;
      panel.hidden=!r||r.actor!==c.scene.motion.sides.ally.character;
      if(panel.hidden)return;
      const id=r.actor,rows=rowsFor(id,c.scene.direction.lineSet);
      const n=rows.findIndex(x=>x.text===r.text&&x.action===r.action);
      people.value=id;options(read,rows.map((row,i)=>[String(i),label(id,row)]));
      read.value=String(n);
      const here=readingEntry(r);
      $('readingVoice').disabled=n<0||busy;
      $('readingVoice').textContent=takeTitle(clipFor(r,id));
      $('readingPlay').disabled=!here;
      $('readingBack').disabled=$('readingNext').disabled=rows.length<2;
      read.disabled=!rows.length;
      const note=!$('speechAuto').checked?'自動セリフがオフです。詳細編集でオンにすると確認できます。':
        !here?'条件が変わったか、個別の台詞が優先されています。':
        ['preemptive','cover','area'].includes(r.action)?'一対一の動きで台詞と表情を確認します。':
        clipFor(r,id)?'音声あり':'字幕のみ';
      say('readingNote',[(n>=0?(n+1)+' / '+rows.length:''),stateName(r),note].filter(Boolean).join('　'));
    }
    function focusReading(replay=false){
      const r=currentReading();
      if(!r)return;
      const entry=readingEntry(r);
      if(!entry)return;
      $('filmSide').value='ally';
      const clip=clipFor(r,r.actor),i=library.indexOf(clip);
      if(i>=0){pick.value=String(i);updateCompare()}
      // On replay include a short lead-in for the incoming blow. At rest
      // stay on the first video frame of the selected subtitle.
      const reaction=entry.line.phase==='reaction';
      api.at(replay&&reaction?Math.max(0,entry.time-.12):entry.time+1e-6);
      if(replay)api.play();
    }
    function tryRow(id,row,scroll=false){
      if(!row||!api.rehearse(id,row)){
        say('castScriptStatus','台詞を開けません。下書きや入力内容を確認してください。');return;
      }
      say('castScriptStatus','');
      if(scroll){
        $('filmView').scrollIntoView({block:'center'});
        $('readingPlay').focus({preventScroll:true});
      }
    }
    $('castScene').onclick=()=>tryRow(speaker,api.rows(speaker)[lines.value],true);
    $('readingPlay').onclick=()=>focusReading(true);
    const stepReading=delta=>{
      const rows=rowsFor(people.value,set.value);
      if(rows.length)tryRow(people.value,rows[(read.selectedIndex+delta+rows.length)%rows.length]);
    };
    $('readingBack').onclick=()=>stepReading(-1);
    $('readingNext').onclick=()=>stepReading(1);
    read.onchange=()=>stepReading(0);
    people.onchange=()=>{
      const r=currentReading(),id=people.value;
      if(!r)return;
      const same=q=>q.action===r.action;
      const find=rows=>rows.find(q=>same(q)&&
        (q.health||'')===(r.health||'')&&(q.staBand||'')===(r.staBand||''));
      const rows=rowsFor(id,set.value);
      tryRow(id,find(rows)||find(api.rows(id))||rows.find(same)||api.rows(id).find(same)||rows[0]||exchanges(id)[0]);
    };
    const exchanges=id=>Object.hasOwn(D.duel17,id)?D.duel17[id]:[];
    const inClutch=()=>api.scene().title===D.takes.clutch&&set.value==='acted';
    const sampleList=id=>short()?[...bank().values()].filter(v=>v.person===id):exchanges(id).filter(r=>inClutch()?!!r.cue:!r.cue&&(
      ['brace','critical','victory'].includes(r.action)||r.staBand==='heavy'||r.health==='critical'
    )).map(r=>clipFor(r,id)).filter(Boolean);
    filter.onchange=()=>{api.stop();updateLines()};
    set.onchange=()=>api.setLines(set.value);
    style.onchange=()=>{
      api.stop();buildMenu(Anime.get());api.setLines();
    };
    function selectForReading(){
      api.stop();
      const id=api.scene().motion.sides.ally.character;
      if(Object.hasOwn(D.squad,id))speaker=id;
      const r=currentReading();
      filter.value=inClutch()||r&&exchanges(id).some(q=>q.cue&&q.text===r.text)?'pressure':set.value;
      updateLines();
      if(r?.actor===speaker){
        const i=api.rows(speaker).findIndex(q=>q.text===r.text&&q.action===r.action);
        if(i>=0){lines.value=String(i);lines.onchange()}
      }
    }
    $('readingVoice').onclick=()=>{
      selectForReading();
      if(api.rows(speaker)[lines.value]?.text===currentReading()?.text)$('castRecord').click();
    };
    $('lineIndex').onclick=()=>{
      selectForReading();
      $('castPackHeading').closest('section').scrollIntoView({block:'center'});
      $('castLines').focus({preventScroll:true});
    };
    sampler.onclick=()=>{
      if(sampling){api.stop();return}
      const list=sampleList(api.scene().motion.sides.ally.character);
      if(list.length)listen(list,false,false,true);
    };
    function syncSampler(id){
      sampler.hidden=!Object.hasOwn(D.duel17,id);
      sampler.disabled=!ready||!sampleList(id).length;
      sampler.title=sampler.disabled?'同梱の声がありません':short()?'8種類の掛け声を順に聞く':inClutch()?'窮地の声を順に聞く':'構え・必殺・勝利・瀕死・疲労の声を続けて聞く';
    }
    const takes=root.ValdiaLineTakes.mount({
      stop:api.stop,audition:api.audition,voices:()=>Anime.get().voices,
      selection(){
        const i=Number(lines.value),row=api.rows(speaker)[i];
        return !busy&&lines.value!==''&&row?
          {person:speaker,text:row.text,name:castName(speaker),number:i+1,label:stateName(row)}:null;
      },
      changed(current){
        const data=Anime.get();
        if(!ready&&data.voices.size)own.checked=true;
        ready=!!data.voices.size;
        latest=null;
        refresh();
        const r=currentReading();
        if(r?.actor===current.person&&r.text===current.text)focusReading();
      }
    });
    function updateLines(){
      syncSampler(api.scene().motion.sides.ally.character);
      const rows=api.rows(speaker),pack=Anime.get();
      const covered=rows.filter(row=>clipFor(row)).length;
      for(const btn of tabs){
        const id=btn.dataset.person,lines=api.rows(id);
        const count=lines.filter(row=>clipFor(row,id)).length;
        btn.setAttribute('aria-pressed',String(id===speaker));
        btn.lastChild.textContent=count?count+' / '+lines.length:'台本 '+lines.length;
      }
      const items=rows.map((row,i)=>[String(i),[clipFor(row)?'♪':'字幕',
        D.newReading(speaker,row.text)?'対決':'標準',stateName(row),row.text].join('　')])
        .filter(([i])=>suits(rows[i]));
      options($('castLines'),items);
      $('castLines').disabled=!items.length;
      $('castAll').disabled=!items.some(([i])=>clipFor(rows[i]))||!ready;
      $('castList').disabled=!rows.length;
      $('castLines').onchange();
      const total=Array.from(pack.shots.values()).reduce((n,rows)=>n+rows.length,0);
      const count=tabs.reduce((n,btn)=>n+api.rows(btn.dataset.person).filter(row=>clipFor(row,btn.dataset.person)).length,0);
      const cels=root.ValdiaSquadCels.count();
      say('castCount','顔 '+pack.faces.size+'　横顔 '+pack.heads.size+'　原画 '+total+(cels?'　全身原画 '+cels:'')+(root.ValdiaActing?.ready()?'　表情 30':'')+(root.ValdiaDialogueFace.ready()?'　台詞表情 16':'')+(root.ValdiaKit?.ready()?'　装備 '+(30+root.ValdiaKit.propCount()):'')+'　音声 '+count+'本'+(pack.efforts.size?'　掛け声 '+pack.efforts.size+'本':''));
      const providers=rows.map(row=>clipFor(row)?.provider).filter(Boolean);
      const source=[...new Set(providers.map(p=>p==='local'?'端末':p==='sound'?'Sound':'Fish Audio'))].join('・');
      $('castExplain').textContent=castName(speaker)+'　'+covered+'/'+rows.length+'本　'+(covered?
        source+'　♪の台詞を試聴できます。戦闘と録画ではスピーカーをオンにしてください。倍速時は字幕のみです。':
        '「声を追加」で台詞を録音したり、音声ファイルを選んだりできます。');
    }
    function paint(c,frame,stats,line,seed){
      if(!c)return;
      const fresh=c!==lastTake;
      exchange(c,frame.time,line);
      const id=c.scene.motion.sides.ally.character,unit=c.scene.units.ally;
      book.label(id,unit.heightCm);
      const group=id+'/'+(c.scene.direction?.lineSet??'standard')+'/'+(c.scene.title===D.takes.clutch);
      if(lastGroup!==group){
        lastGroup=group;set.value=c.scene.direction?.lineSet??'standard';
        if(Object.hasOwn(D.squad,id)&&speaker!==id){speaker=id;updateLines()}
        else syncSampler(id);
      }
      if(fresh)syncReading(c);
      ally.value=Object.hasOwn(D.squad,id)?id:'';
      $('castStature').disabled=!ally.value||unit.heightCm===M.heights[id];
      say('castHeight','表示身長　味方 '+unit.heightCm+' cm　敵 '+c.scene.units.enemy.heightCm+' cm');
      $('castEnd').hidden=!c.segments.at(-1)?.serena;
      $('castScrollLabel').hidden=!c.segments.some(s=>s.approach==='charge'&&D.mounted(c.scene,s.actor,s));
      $('castScroll').checked=c.scene.layout.charge.scroll&&c.scene.layout.charge.speed>0;
      const role=O.cast(c.scene),v=frame.units.enemy,sta=stats.enemy;
      if(role&&shown!==stripKey(role))faces(role);
      const cfg=c.scene.direction;
      const key=[role?.id,role?.portraitId,role?.temper,cfg?.enemyTemper,cfg?.enemyAI,cfg?.enemyDefaultAI,
        v.hp,c.scene.units.enemy.maxHp,sta.sta,sta.maxSta,$('castAction').value,seed].join('/');
      if(rendered!==key){
        rendered=key;
        for(const n of form())n.disabled=!role;
        $('castJump').disabled=!role;
        $('castEditor').hidden=!role;$('castLocked').hidden=!!role;
        if(role){
          $('castClass').value=role.id;
          $('castAI').value=cfg?.enemyAI||'';
          $('castAI').options[0].textContent=cfg?.enemyDefaultAI?'既定・'+AI.profiles[cfg.enemyDefaultAI]:'個人/ステージ既定';
          $('castForget').hidden=!cfg?.enemyDefaultAI;
          const override=c.scene.direction?.enemyTemper;
          $('castTemper').value=Object.hasOwn(O.temperaments,override)?override:'auto';
          const maxHp=c.scene.units.enemy.maxHp,action=$('castAction').value;
          const order=role.ai?' ・ '+AI.profiles[role.ai]:'';
          say('castState',role.name+order+' ・ '+O.temperaments[role.temper]+'　HP '+v.hp+'/'+maxHp+'　STA '+sta.sta+'/'+sta.maxSta);
          const sample=Speech.speechContext({characterId:'enemy',maxHp,...sta},{characterId:c.scene.motion.sides.ally.character},
            action==='defeat'?0:v.hp,action);
          say('castName',role.title);say('castWords',O.say(role,sample,seed).text);
          for(const el of $('castFaces').children)el.setAttribute('aria-pressed',String((role.regular?role.root:role.id)===el.dataset.unit));
        }else say('castState','固有人物');
      }
      latest=Track.match(c,line,bank());
      trial=[c,id,line];previewLine(c,id,line);
      const msg=latest?(!own.checked?'声オフ':Number($('speed').value)>1?'倍速・字幕のみ':!$('soundOn').checked?'戦闘音オフ':'♪ '+castName(latest.person)):line?'字幕':'台本待機';
      say('castNow',msg);$('castNow').dataset.playable=String(!!latest);
      $('castQuick').hidden=!latest;
    }
    $('castLines').onchange=()=>{
      const r=api.rows(speaker)[$('castLines').value];
      $('castHear').disabled=busy||!ready||!clipFor(r);
      $('castScene').disabled=!r;
      const v=clipFor(r),local=v?.provider==='local';
      $('castRecord').disabled=busy||!r;
      $('castRecord').textContent=takeTitle(v);
      $('takeSource').dataset.local=String(local);
      const origin=local?'端末に保存':v?.builtin?'同梱音声':'試写パック';
      say('takeSource',!r?'':v?origin+'　'+v.duration.toFixed(2)+' 秒':'字幕のみ');
      say('castCue',r?stateName(r)+'\n'+r.text:'この条件の台詞はありません。');
      say('castScriptStatus','');
    };
    function stopMeter(){
      if(ticker)cancelAnimationFrame(ticker);
      ticker=0;sampling=false;sampler.setAttribute('aria-pressed','false');sampler.textContent='演じ分け';$('castPlayer').hidden=true;
      $('voiceStage').hidden=true;
      $('castQuick').textContent='声を聞く';
      test.textContent='試聴';
      compare.textContent='聞き比べ';updateCompare();
      if(trial)previewLine(...trial);
    }
    async function previous(clip){
      const id=clip.person;
      if(!originals.has(id)){
        const group=await root.ValdiaTrialAudio.earlier(id);
        if(await decode(group,new Map()))throw Error();
        originals.set(id,group);
      }
      const earlier=originals.get(id).get(Track.key(id,clip.text));
      if(!earlier||earlier.hash===clip.hash)throw Error();
      return earlier;
    }
    function paintVoice(v,t){
      Act.meter(meter,v,t);
      const url=v.person&&(Anime.get().faces.get(v.person)||
        (v.person==='mira'?root.ValdiaDialogueFace.defaultMira():''));
      $('voicePortrait').hidden=!url;
      if(!url)return;
      if(!portraits.has(url)){
        const f=new Image();f.src=url;portraits.set(url,f);
      }
      const img=portraits.get(url);
      faceCtx.clearRect(0,0,272,272);
      if(!img.naturalWidth)return;
      const r=272/Math.max(img.naturalWidth,img.naturalHeight);
      const w=img.naturalWidth*r,h=img.naturalHeight*r;
      faceCtx.drawImage(img,(272-w)/2,(272-h)/2,w,h);
      if(url!==root.ValdiaTrialArt.face(v.person)&&url!==root.ValdiaDialogueFace.defaultMira())return;
      const row=api.rows(v.person).find(r=>r.text===v.text);
      const face=root.ValdiaDialogueFace,line={...row,side:'ally',portrait:url};
      if(!face.draw(faceCtx,face.frame(v.person,line,t,{clip:v,offset:t})))Act.paint(faceCtx,v.person,Act.cell(v,t));
    }
    async function listen(list,quick=false,pair=false,examples=false){
      if(busy||!list.length||(!ready&&!list[0].horse))return;
      // AudioContext must be unlocked on the tap, before the optional download.
      const result=await api.audition(list,pair?async()=>{
        compare.disabled=true;compare.textContent='読込中…';
        try{list.unshift(await previous(list[0]))}
        finally{compare.disabled=false;compare.textContent='聞き比べ'}
      }:null);
      if(!result)return;
      if(result.error){announce(result.error);say('voiceNote',result.error);return}
      const {clock,starts,duration}=result;
      if(examples){sampling=true;sampler.setAttribute('aria-pressed','true');sampler.textContent='停止'}
      $('castPlayer').hidden=$('voiceStage').hidden=false;
      test.textContent='停止';
      if(pair)compare.textContent='比較を停止';
      if(quick)$('castQuick').textContent='停止';
      let index=-1;
      const frame=()=>{
        const t=clock();
        if(t>=duration||t===null){stopMeter();return}
        const i=Math.max(0,starts.findLastIndex(x=>x<=t));
        if(index!==i){
          index=i;
          const v=list[i];
          const title=v.horse?'セレナ':castName(v.person);
          const rowType=exchanges(v.person).find(r=>r.text===v.text);
          const version=pair?['① 初回版','② 演技版'][i]:v.effort?Track.effortNames[v.effort]:rowType?'対決 ・ '+stateName(rowType):v.alternate?'演技版':'試聴';
          const slot=library.indexOf(pair?list[1]:v);
          if(slot>=0)pick.value=String(slot);
          updateCompare();
          say('voiceNote',pair?'初回版 → 演技版　'+version+'を再生中':'試聴中　'+(v.horse?horseTitle[v.horse]:title+'　'+v.text));
          say('voiceWho',title+'　'+version);
          say('voiceWords',v.horse?horseTitle[v.horse].split('　')[1]:v.text);
          if(v.person&&speaker!==v.person){speaker=v.person;updateLines()}
          const row=api.rows(speaker).findIndex(x=>x.text===v.text);
          if(row>=0&&suits(api.rows(speaker)[row])){$('castLines').value=String(row);$('castLines').onchange()}
          say('castPlayed',(v.horse?'セレナ':(i+1)+' / '+list.length)+'　'+v.duration.toFixed(1)+'秒');
        }
        paintVoice(list[i],t-starts[i]);
        $('castProgress').value=t/duration;
        ticker=requestAnimationFrame(frame);
      };
      frame();
    }
    const selected=()=>clipFor(api.rows(speaker)[$('castLines').value]);
    $('castLines').addEventListener('change',()=>{if(ticker)api.stop()});
    $('castStop').onclick=api.stop;
    $('castQuick').onclick=()=>{if(ticker)api.stop();else if(latest)listen([latest],true)};
    $('castHear').onclick=()=>{const v=selected();if(v)listen([v])};
    $('castAll').onclick=()=>listen(api.rows(speaker).filter(r=>suits(r)).map(r=>clipFor(r)).filter(Boolean));
    $('castList').onclick=()=>{
      const data={character:speaker,lines:api.rows(speaker).map((r,i)=>({number:i+1,recorded:!!clipFor(r),...r}))};
      const a=document.createElement('a');
      a.download=castName(speaker)+'_戦闘セリフと収録状況.json';
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    $('castToPack').onclick=()=>{
      const id=latest?.person||library[pick.value]?.person||speaker;
      if(id&&id!==speaker){api.stop();speaker=id;updateLines()}
      if(latest&&!latest.effort){
        if(!suits(api.rows(speaker).find(v=>v.text===latest.text)??{})){filter.value='all';updateLines()}
        $('castLines').value=String(api.rows(speaker).findIndex(v=>v.text===latest.text));
        $('castLines').onchange();
      }
      $('castPackHeading').closest('section').scrollIntoView({block:'center'});
      ($('castHear').disabled?$('castLoad'):$('castHear')).focus({preventScroll:true});
    };
    function refresh(){
      const data=Anime.get(),hasArt=data.faces.size+data.shots.size+data.heads.size>0;
      style.options[1].disabled=!data.efforts.size;
      if(short()&&style.options[1].disabled)style.value='lines';
      portraits.clear();
      buildMenu(data);
      $('castJoy').disabled=!data.calls.has('joy');$('castGrief').disabled=!data.calls.has('grief');
      say('castNeigh',data.calls.size?'勝敗に合わせて自動再生':'音声を読み込めませんでした');
      art.disabled=!hasArt;art.checked=hasArt&&Anime.active();
      $('castRemove').hidden=!personal;
      own.disabled=!data.voices.size||!ready;
      $('castControls').hidden=!hasArt&&!data.voices.size;
      faces();updateLines();
      api.changed();
    }
    async function install(file,save=false){
      if(busy)return;
      busy=true;
      api.stop();
      $('castLoad').disabled=$('castRemove').disabled=true;
      const panel=$('film');
      const was=panel.inert;panel.inert=true;
      try{
        announce(file?'作画と音声を照合しています…':'');
        const [data]=await Promise.all([Anime.use(file,decode),root.ValdiaTurns.load().catch(()=>{}),root.ValdiaDialogueFace.load().catch(()=>{})]);
        const takeIssue=await takes.attach(data.voices,(id,text)=>api.rows(id).some(q=>q.text===text));
        personal=!!file;selectedFile=file;
        ready=!!data.voices.size;own.checked=ready;
        const id=api.scene().motion.sides.ally.character;
        speaker=Object.hasOwn(D.squad,id)&&api.rows(id).some(r=>clipFor(r,id))?id:data.voices.values().next().value?.person||'mira';
        if(save){
          try{await Anime.keep(file);announce(file?'この端末に保存しました。正式保管庫は変更しません。':'この端末の試写パックを解除しました。')}
          catch{announce(file?'この画面では有効です。再読込時にもう一度指定してください。':'端末の保存解除に失敗しました。')}
        }else announce(file?'端末専用の試写素材を使用中です。':'');
        if(data.artIssue)announce(data.artIssue+'　ページを再読み込みしてください。');
        if(takeIssue)announce(takeIssue);
        if(data.audioIssue)announce(data.audioIssue+'　「音声を再読込」で再試行できます。');
        try{
          if(!file&&save)sessionStorage.removeItem('valdia-screening-art');
          if(!save&&sessionStorage.getItem('valdia-screening-art')==='off')Anime.show(false);
        }catch{}
        return true;
      }catch(e){announce('読込を中止しました。'+(e instanceof SyntaxError?'JSONを確認してください。':e.message))}
      finally{
        busy=false;
        $('castLoad').disabled=$('castRemove').disabled=false;
        panel.inert=was;
        refresh();
      }
    }
    $('castRemove').onclick=()=>{if(confirm('この端末の試写パックを外しますか？　下書きと工房の画像は残ります。'))install(null,true)};
    art.onchange=()=>{
      Anime.show(art.checked);
      try{sessionStorage.setItem('valdia-screening-art',art.checked?'on':'off')}catch{}
      faces();api.changed();
    };
    own.onchange=api.changed;
    $('castLoad').onclick=()=>$('castInput').click();
    $('castInput').onchange=()=>{
      const file=$('castInput').files?.[0];$('castInput').value='';
      if(file)install(file,true);
    };
    async function restore(){
      let file;
      try{file=await Anime.keep()}catch{}
      if(!file&&typeof root.valdiaPrivatePack==='function'){
        try{file=await root.valdiaPrivatePack()}catch{announce('同梱素材を開けません。試写パックを直接選択してください。')}
      }
      if(await install(file))return;
      if(file){
        const error=$('castPackStatus').textContent;
        await install(null);personal=true;$('castRemove').hidden=false;
        announce(error+'　同梱の作画で表示します。');
      }
    }
    return {paint,restore,updateLines,voices,stopMeter,focusReading,openBook:book.open};
  }
  root.ValdiaScreening={mount};
})(globalThis);
