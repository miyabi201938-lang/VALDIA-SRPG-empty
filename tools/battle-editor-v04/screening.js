/* Local trial assets, stage orders and the read-only character catalogue. */
(function(root){
  'use strict';
  const $=id=>document.getElementById(id);
  const Anime=root.ValdiaAnime,O=root.ValdiaOpponents,D=root.ValdiaDirectorData;
  const Track=root.ValdiaDialogueTrack,Speech=root.ValdiaBattleMotion;
  const AI=root.ValdiaSquadLines;
  const say=(id,s)=>{const n=$(id);if(n.textContent!==s)n.textContent=s};
  const options=(select,items)=>{
    const current=select.value;
    select.replaceChildren(...items.map(([k,v])=>new Option(v,k)));
    if(items.some(([k])=>k===current))select.value=current;
  };
  async function decode(entries,calls){
    if(!entries.size&&!calls.size)return;
    const Offline=root.OfflineAudioContext||root.webkitOfflineAudioContext;
    if(!Offline)throw Error('音声をデコードできない端末です。');
    const context=new Offline(1,1000,48000);
    let length=0;
    for(const clip of [...entries.values(),...calls.values()]){
      const data=await context.decodeAudioData(clip.data.slice().buffer);
      length+=data.duration;
      if(data.duration>(clip.horse?2.6:18)||length>480||data.numberOfChannels>2)throw Error('音声の長さが上限を超えています。');
      clip.buffer=data;clip.duration=data.duration;
    }
  }
  function mount(api){
    let busy=false,latest=null,rendered='',ready=false,shown='',ticker=0,personal=false;
    const own=$('castVoice'),art=$('castArt');
    const M=root.ValdiaModel,ally=$('castAlly');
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
    const voices=()=>own.checked&&!own.disabled&&ready?Anime.get().voices:new Map();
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
      if(Track.match(lastTake,line,Anime.get().voices))person.append(label('span','voice','音声あり'));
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
    const clipFor=(row,id=speaker)=>row&&Anime.get().voices.get(Track.key(id,row.text));
    const tabs=Object.keys(D.squad).map(id=>{
      const el=document.createElement('button');
      el.type='button';el.dataset.person=id;
      el.append(document.createTextNode(castName(id)),document.createElement('span'));
      el.onclick=()=>{api.stop();speaker=id;updateLines()};
      $('castTroupe').append(el);
      return el;
    });
    function updateLines(){
      const rows=api.rows(speaker),pack=Anime.get();
      const covered=rows.filter(row=>clipFor(row)).length;
      for(const btn of tabs){
        const id=btn.dataset.person,lines=api.rows(id);
        const count=lines.filter(row=>clipFor(row,id)).length;
        btn.setAttribute('aria-pressed',String(id===speaker));
        btn.lastChild.textContent=count?count+' / '+lines.length:'台本 '+lines.length;
      }
      const items=rows.map((row,i)=>[String(i),[clipFor(row)?'♪':'—',
        row.health==='critical'?'瀕死':row.staBand==='heavy'?'息切れ':api.actions[row.action],row.text].join('　')])
        .filter(([i])=>!covered||clipFor(rows[i]));
      options($('castLines'),items);
      $('castLines').disabled=!items.length;
      $('castAll').disabled=!covered||!ready;
      $('castList').disabled=!rows.length;
      $('castLines').onchange();
      const total=Array.from(pack.shots.values()).reduce((n,rows)=>n+rows.length,0);
      const count=tabs.reduce((n,btn)=>n+api.rows(btn.dataset.person).filter(row=>clipFor(row,btn.dataset.person)).length,0);
      say('castCount','顔 '+pack.faces.size+'　横顔 '+pack.heads.size+'　原画 '+total+'　音声 '+count+'本');
      const source=rows.map(row=>clipFor(row)).find(Boolean)?.provider;
      $('castExplain').textContent=castName(speaker)+'　'+covered+'/'+rows.length+'本　'+(covered?
        (source==='sound'?'Sound':'Fish Audio')+'　収録済みの台詞を選んで試聴できます。戦闘と録画ではスピーカーをオンにしてください。倍速時は字幕のみです。':
        'この人物は台本のみです。音声入りの試写パックを開くと、台詞を試聴できます。');
    }
    function paint(c,frame,stats,line,seed){
      if(!c)return;
      exchange(c,frame.time,line);
      const id=c.scene.motion.sides.ally.character,unit=c.scene.units.ally;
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
      latest=Track.match(c,line,Anime.get().voices);
      const msg=latest?(!own.checked?'声オフ':Number($('speed').value)>1?'倍速・字幕のみ':!$('soundOn').checked?'戦闘音オフ':'♪ '+castName(latest.person)):line?'字幕':'台本待機';
      say('castNow',msg);$('castNow').dataset.playable=String(!!latest);
      $('castQuick').hidden=!latest;
    }
    $('castLines').onchange=()=>{
      const r=api.rows(speaker)[$('castLines').value];
      $('castHear').disabled=busy||!ready||!clipFor(r);
    };
    function stopMeter(){
      if(ticker)cancelAnimationFrame(ticker);
      ticker=0;$('castPlayer').hidden=true;
      $('castQuick').textContent='声を聞く';
    }
    async function listen(list,quick=false){
      if(busy||!list.length||(!ready&&!list[0].horse))return;
      const result=await api.audition(list);
      if(!result)return;
      if(result.error){announce(result.error);return}
      const {clock,starts,duration}=result;
      $('castPlayer').hidden=false;
      if(quick)$('castQuick').textContent='停止';
      let index=-1;
      const frame=()=>{
        const t=clock();
        if(t>=duration||t===null){stopMeter();return}
        const i=Math.max(0,starts.findLastIndex(x=>x<=t));
        if(index!==i){
          index=i;
          const v=list[i];
          if(v.person&&speaker!==v.person){speaker=v.person;updateLines()}
          const row=api.rows(speaker).findIndex(x=>x.text===v.text);
          if(row>=0){$('castLines').value=String(row);$('castLines').onchange()}
          say('castPlayed',(v.horse?'セレナ':(i+1)+' / '+list.length)+'　'+v.duration.toFixed(1)+'秒');
        }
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
    $('castAll').onclick=()=>listen(api.rows(speaker).map(r=>clipFor(r)).filter(Boolean));
    $('castList').onclick=()=>{
      const data={character:speaker,lines:api.rows(speaker).map((r,i)=>({number:i+1,recorded:!!clipFor(r),...r}))};
      const a=document.createElement('a');
      a.download=castName(speaker)+'_戦闘セリフと収録状況.json';
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    $('castToPack').onclick=()=>{
      const id=latest?.person||ally.value;
      if(id&&id!==speaker){api.stop();speaker=id;updateLines()}
      if(latest){
        $('castLines').value=String(api.rows(speaker).findIndex(v=>v.text===latest.text));
        $('castLines').onchange();
      }
      $('castPackHeading').closest('section').scrollIntoView({block:'center'});
      ($('castHear').disabled?$('castLoad'):$('castHear')).focus({preventScroll:true});
    };
    function refresh(){
      const data=Anime.get(),hasArt=data.faces.size+data.shots.size+data.heads.size>0;
      $('castJoy').disabled=!data.calls.has('joy');$('castGrief').disabled=!data.calls.has('grief');
      say('castNeigh',data.calls.size?'勝敗に合わせて自動再生':'試写パックに収録');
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
        const data=await Anime.use(file,decode);
        personal=!!file;
        ready=!!data.voices.size;own.checked=ready;
        const id=api.scene().motion.sides.ally.character;
        speaker=Object.hasOwn(D.squad,id)&&api.rows(id).some(r=>clipFor(r,id))?id:data.voices.values().next().value?.person||'mira';
        if(save){
          try{await Anime.keep(file);announce(file?'この端末に保存しました。正式保管庫は変更しません。':'この端末の試写パックを解除しました。')}
          catch{announce(file?'この画面では有効です。再読込時にもう一度指定してください。':'端末の保存解除に失敗しました。')}
        }else announce(file?'端末専用の試写素材を使用中です。':'');
        if(data.artIssue)announce(data.artIssue+'　ページを再読み込みしてください。');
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
    return {paint,restore,updateLines,voices,stopMeter};
  }
  root.ValdiaScreening={mount};
})(globalThis);
