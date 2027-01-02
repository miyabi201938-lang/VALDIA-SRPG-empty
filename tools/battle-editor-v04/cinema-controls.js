/* バトルエディタの表示切替と試写操作。データと再生位置は editor.js が管理する。 */
(function(root){
  'use strict';
  const $=id=>document.getElementById(id);
  const D=root.ValdiaDirectorData;
  const paths={
    first:'M6 5v14M19 5 9 12l10 7Z',prev:'M6 5v14M18 6l-6 6 6 6',next:'M18 5v14M6 6l6 6-6 6',
    play:'M6 4l13 8-13 8Z',pause:'M7 5v14m9-14v14',
    loop:'M2 12V9a3 3 0 0 1 3-3h15l-4-4m4 4-4 4M22 12v3a3 3 0 0 1-3 3H4l4 4m-4-4 4-4',
    sound:'M10 5 5 9H2v6h3l5 4ZM14 9q3 3 0 6M17 5q7 7 0 14',
    mute:'M10 5 5 9H2v6h3l5 4ZM15 9l6 6m0-6-6 6',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    save:'M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6',open:'M6 18 18 6M7 6h11v11',
    person:'M8 7a4 4 0 1 1 8 0 4 4 0 0 1-8 0ZM4 21c0-9 16-9 16 0',
    pen:'M4 16 17 3l4 4L8 20l-5 1Zm10-10 4 4M4 16l4 4',chat:'M3 4h18v13H10l-5 4v-4H3ZM7 9h10M7 13h6',
    target:'M4 12a8 8 0 1 1 16 0 8 8 0 0 1-16 0Zm5 0a3 3 0 1 1 6 0 3 3 0 0 1-6 0Z',
    sliders:'M3 6h6m6 0h6M3 18h11m6 0h1M9 3h6v6H9ZM14 15h6v6h-6Z',redo:'M21 11a9 9 0 1 0-2 7M21 4v7h-7'
  };
  function icon(n,key){
    if(n.dataset.drawn===key)return;
    n.dataset.drawn=key;
    n.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(key==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(key==='pause'?3.5:1.65)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[key]+'"/></svg>';
  }
  const text=(n,x)=>{if(n.textContent!==x)n.textContent=x};
  const put=(id,x)=>text($(id),String(x));
  const flag=(id,x)=>$(id).setAttribute('aria-pressed',String(!!x));
  const change=n=>n.dispatchEvent(new Event('change',{bubbles:true}));
  function mount(api){
    if(api.environmentFocus)return null;
    let active=false,lastFrame=null,lastCompiled=null,request=0;
    const stage=root.ValdiaCinemaStage.create($('filmCanvas'),()=>{
      if(api.playing()||request)return;
      request=requestAnimationFrame(()=>{request=0;if(!api.playing())api.redraw()});
    });
    document.querySelectorAll('#filmNav i,#film i').forEach(n=>icon(n,n.dataset.icon));
    $('filmNav').hidden=false;
    for(const [key,title] of Object.entries(D.takes))$('filmTake').add(new Option(title,key));
    const M=root.ValdiaModel;
    function showcase(id,series='showcase'){
      hint('');$('filmSide').value='ally';
      const params=new URLSearchParams({ally:id});
      const d=lastCompiled?.scene.direction;
      if(series==='clutch'&&lastCompiled?.scene.title!==D.takes.clutch)params.set('lines','acted');
      else if(d?.lineSet)params.set('lines',d.lineSet);
      if(d?.enemyAI)params.set('ai',d.enemyAI);
      if(d?.enemyNation)params.set('nation',d.enemyNation);
      if(lastCompiled?.scene.title===D.takes[series]){
        const {layout,terrain,environment}=lastCompiled.scene;
        params.set('camera',layout.mode);params.set('ground',terrain);
        params.set('weather',environment.weather);
        params.set('left',layout.sides.ally.terrain);params.set('right',layout.sides.enemy.terrain);
      }
      api.take(series,params,null,lastCompiled?.scene.title===D.takes[series]?lastCompiled.scene:null);
    }
    for(const id of ['mira','gareth','lucas','gina','felix']){
      const [name,,weapon]=M.people[id],key=M.signature(weapon,id==='lucas'?'rider':'foot');
      const label=M.label(key,weapon,id==='lucas'?'rider':'foot');
      const btn=document.createElement('button'),pic=new Image(),title=document.createElement('span'),desc=document.createElement('small');
      btn.type='button';btn.dataset.id=id;btn.title=name+'　'+label;
      btn.setAttribute('aria-label',name+'の'+label+'を開く');
      pic.alt='';pic.loading='lazy';pic.src=id==='mira'?'../../characters/mira/personality_reference/mira_front_bust_short_ponytail.png':'trial-art/faces/'+id+'.webp';
      title.textContent=name.split('・')[0];desc.textContent=id==='gina'?'狙撃':label;
      const face=document.createElement('span');face.className='squad-face';face.append(pic);
      title.append(desc);btn.append(face,title);
      btn.onclick=()=>showcase(id,['riposte','clutch'].find(k=>lastCompiled?.scene.title===D.takes[k])||'showcase');
      $('filmSquad').append(btn);
    }
    $('castShowcase').onclick=()=>showcase(lastCompiled?.scene.motion.sides.ally.character??'mira');
    function mode(value,id){
      if(active!==value)api.stop();
      active=value;
      $('film').hidden=!value;$('classicEditor').hidden=value;
      flag('cinemaMode',value);flag('classicMode',!value);
      if(value&&location.hash)history.replaceState(null,'',location.pathname+location.search);
      if(!value&&id&&$(id)){
        if($(id).tagName==='DETAILS')$(id).open=true;
        requestAnimationFrame(()=>$(id).scrollIntoView({block:'start'}));
      }else window.scrollTo(0,0);
      api.redraw();
    }
    const side=()=>$('filmSide').value;
    const hint=msg=>{put('filmHint',msg);$('filmHint').hidden=!msg};
    function playing(running){
      if($('filmPlay').dataset.playing===String(running))return;
      $('filmPlay').dataset.playing=String(running);
      // Restore full detail at natural end, even with no further playback ticks.
      if(!running&&$('filmCanvas').width!==1536)
        requestAnimationFrame(()=>{if(active&&!api.playing()&&$('filmCanvas').width!==1536)api.redraw()});
      icon($('filmPlay').querySelector('i'),running?'pause':'play');
      $('filmPlay').lastChild.textContent=running?'停止':'再生';
    }
    function sound(){
      const on=$('soundOn').checked;
      $('filmEnableSound').checked=on;
      flag('filmSound',on);icon($('filmSound').querySelector('i'),on?'sound':'mute');
      $('filmSound').title=on?'効果音と声をオフにする':'効果音と声をオンにする';
    }
    function timeline(compiled){
      const {scene,segments,duration}=compiled;
      $('filmSeek').max=String(duration);
      put('filmTitle',scene.title||'戦闘シーン');
      $('filmClips').replaceChildren();$('filmEvents').replaceChildren();
      segments.forEach(s=>{
        const name=scene.units[s.actor].name.split('・')[0];
        const btn=document.createElement('button'),mark=document.createElement('i');
        btn.className=s.actor;btn.type='button';
        for(const [tag,label] of [['b',String(s.index+1).padStart(2,'0')],['span',D.phaseName(s)],['small',name+' · '+s.start.toFixed(2)+'s']]){
          const el=document.createElement(tag);el.textContent=label;btn.append(el);
        }
        btn.onclick=()=>api.jump(s.index,s.start);$('filmClips').append(btn);
        mark.style.left=(s.impact/duration*100)+'%';$('filmEvents').append(mark);
      });
      const last=segments.at(-1);
      $('filmStowEdit').hidden=$('filmStow').hidden=!last?.stow;
      if(last?.stow){
        const who=scene.units[last.actor].name.split('・')[0];
        put('filmStowName',who+'の納刀');
        const stow=last.stow;
        put('filmStowSource',(stow.local?'端末の作画':'標準')+' ・ '+stow.frames.length+'枚');
        $('filmStowReset').hidden=!stow.local;
        $('filmStowReset').onclick=api.resetStow;
        $('filmStowStudio').onclick=()=>{
          $('filmSide').value=last.actor;hint('');
          api.jump(last.index,lastFrame?.time>=stow.start?lastFrame.time:stow.mouth);
          api.studio(last.actor);
        };
        for(const btn of $('filmStow').querySelectorAll('button')){
          const key=btn.dataset.stow,time=last.stow[key];
          btn.title=who+' ・ '+time.toFixed(3)+'秒';
          btn.onclick=()=>{$('filmSide').value=last.actor;hint('');api.jump(last.index,time)};
          if(key==='mouth'||key==='seat'){
            const mark=document.createElement('i');
            mark.className='stow';mark.style.left=(time/duration*100)+'%';$('filmEvents').append(mark);
          }
        }
      }
      $('filmFall').hidden=!last?.fall;
      if(last?.fall){
        const who=scene.units[last.target].name.split('・')[0];
        put('filmFallName',who+'の決着');
        for(const btn of $('filmFall').querySelectorAll('button')){
          const time=last.fall[btn.dataset.fall],mark=document.createElement('i');
          const weapon=scene.motion?.sides[last.target].weapon;
          btn.hidden=btn.dataset.fall==='weapon'&&['unarmed','magic','bow'].includes(weapon);
          if(btn.hidden)continue;
          btn.title=who+' ・ '+time.toFixed(3)+'秒';
          btn.onclick=()=>{$('filmSide').value=last.target;hint('');api.jump(last.index,time)};
          mark.className='fall';mark.style.left=(time/duration*100)+'%';$('filmEvents').append(mark);
        }
      }
      const cfg=scene.direction??D.empty();
      $('filmAtkCost').value=cfg.attackSta;$('filmDefCost').value=cfg.defenseSta;
      $('filmIntro').value=cfg.openingMs;$('filmOutro').value=cfg.closingMs;
      $('filmContact').disabled=!segments.length;
      $('filmSpeed').value=$('speed').value;
      const key=Object.keys(D.takes).find(k=>D.takes[k]===scene.title);
      if(key)$('filmTake').value=key;
      const series=['showcase','riposte','clutch'].includes(key)&&!$('filmTrial').hidden;
      $('filmSquad').setAttribute('aria-label',scene.title+'を試写');
      $('filmSquad').hidden=!series;$('castShowcase').hidden=series;
      for(const b of $('filmSquad').children)b.setAttribute('aria-pressed',String(b.dataset.id===scene.motion.sides.ally.character));
      lastCompiled=compiled;
    }
    const fields=[['filmHp','hp','maxHp'],['filmSta','sta','maxSta']];
    function render(v) {
      if(!active)return;
      const {frame,actors,compiled,scene,stats,line,configs}=v;
      if(lastCompiled!==compiled)timeline(compiled);
      lastFrame=frame;
      const actor=side(),u=scene.units[actor],cfg=configs[actor],sta=stats[actor];
      const cont=compiled.segments.find(x=>frame.time<x.end)??compiled.segments.at(-1);
      const i=cont?.index??-1;
      $('filmSeek').value=frame.time;
      put('filmClock',frame.time.toFixed(2)+' / '+compiled.duration.toFixed(2));
      playing(api.playing());sound();
      $('filmSpeed').value=$('speed').value;
      for(const b of $('filmClips').children)b.setAttribute('aria-current',String(b=== $('filmClips').children[i]));
      const a=actors[actor],mf=a.unit.motionFrame;
      put('filmName',u.name);
      put('filmState',D.condition(a.unit.hp,u.maxHp,sta.sta,sta.maxSta));
      put('filmVitals','HP '+a.unit.hp+'/'+u.maxHp+'　STA '+sta.sta+'/'+sta.maxSta+'　SP '+a.unit.sp+'/'+u.maxSp);
      put('filmAssets',v.sourceLabel+'　'+(scene.motion.enabled?v.E.templates[scene.motion.sides[actor].weapon].label:u.weapon));
      const drawing=a.falling&&cont?.fall?'　倒れ込み '+String(1+D.fallIndex(cont.fall,frame.time)).padStart(2,'0'):
        a.trialIndex>=0?'　作画 '+String(a.trialIndex+1).padStart(2,'0'):
        a.registered&&mf?'　原画 '+String(mf.frameIndex+1).padStart(2,'0'):'';
      const closing=cont?.stow&&frame.time>=cont.stow.start;
      const mark=closing?'納刀 '+(1+D.fallIndex(cont.stow,frame.time))+' / '+cont.stow.frames.length:
        cont?.shooting==='snipe'&&frame.time>=cont.start&&frame.time<cont.release?'狙撃':frame.phase;
      put('filmTrace',(frame.hitStopping?'停止中 ・ ':'')+mark+'　'+v.actionLabel+drawing);
      const action=cont&&scene.motion.enabled&&root.ValdiaBattleMotion.techniqueFor(scene.motion.sides[cont.actor],scene.strikes[i]);
      $('filmGesture').hidden=!action;
      $('filmFootwork').hidden=!cont?.runIn;
      if(cont?.runIn){
        const stamps=cont.footfalls;
        for(const b of $('filmFootwork').querySelectorAll('button')){
          const time=stamps[b.dataset.step];
          b.title=time.toFixed(3)+'秒';
          b.setAttribute('aria-current',String(Math.abs(frame.time-time)<.001));
        }
      }
      if(action){
        const el=$('filmTechnique'),option=el.options[1],spec=M.specials[action];
        if(option.value!==action){option.value=action;option.text=spec.label+'・'+spec.frames+'枚'}
        el.value=cont.technique??'normal';
        const source=scene.motion.sides[cont.actor],pose=cont.weaponMotion.attackPose,art=scene.assets[cont.actor].poses;
        el.disabled=!!(cont.weaponMotion.customAttack||source.preferred[pose]||art[pose]||
          (pose!=='attack'&&(source.preferred.attack||art.attack)));
        el.title=el.disabled?'指定の作画を優先しています':'この一撃に使う動作';
        const window=cont.technique&&D.techniqueWindow(cont);
        if(window&&frame.time>=cont.launch&&frame.time<window.end+cont.hitStopSeconds){
          const f=D.techniqueFrame(cont,v.E.motionTime(cont,frame.time));
          const count=cont.weaponMotion.exposures?.length??spec.frames;
          put('filmTrace',(frame.hitStopping?'停止中 ・ ':'')+spec.label+'　'+(1+Math.floor(f+1e-7))+' / '+count);
        }
        for(const [id,key] of [['filmPrepare','wind'],['filmFollow','follow']]){
          const b=$(id);b.hidden=!window;
          if(window)b.setAttribute('aria-current',String(Math.abs(frame.time-window[key])<.001));
        }
        put('filmFollow',action==='couch'||action==='lunge'?'引き戻し':'振り抜き');
      }
      $('filmBow').hidden=!cont||!scene.motion.enabled||cont.style!=='ranged'||
        scene.motion.sides[cont.actor].weapon!=='bow'||D.mounted(scene,cont.actor,cont);
      if(!$('filmBow').hidden){
        const shot=D.shotWindow(cont,scene.motionSpeed.attack);
        $('filmStance').value=cont.shooting??'standing';
        $('filmStance').disabled=cont.attackKind==='followup'||cont.weaponMotion.customAttack;
        $('filmStance').title=cont.weaponMotion.customAttack?'作画の仮登録を優先しています':
          cont.attackKind==='followup'?'追撃は立ち撃ちです':'この攻撃の構え';
        for(const [id,t] of [['filmAim',shot.aim],['filmRelease',shot.release]]){
          $(id).title=scene.units[cont.actor].name+' ・ '+t.toFixed(3)+'秒';
          $(id).setAttribute('aria-current',String(Math.abs(frame.time-t)<.001));
        }
      }
      for(const btn of $('filmFall').querySelectorAll('button')){
        const at=cont?.fall?.[btn.dataset.fall];
        btn.setAttribute('aria-current',String(Math.abs(frame.time-at)<.001));
      }
      for(const btn of $('filmStow').querySelectorAll('button')){
        const at=cont?.stow?.[btn.dataset.stow];
        btn.setAttribute('aria-current',String(Math.abs(frame.time-at)<.001));
      }
      const words=line?.text??($('speechAuto').checked?'この場面に該当するセリフはありません。':'自動セリフはオフです。');
      put('filmSpeaker',line?line.name+' ・ '+v.speechLabel:'セリフなし');
      put('filmWords',words);
      $('filmCanvas').setAttribute('aria-label',[scene.title,frame.phase,line?.name,line?.text].filter(Boolean).join('　'));
      for(const [id,k,maxKey] of fields) {
        const target=k==='hp'?u:cfg;
        $(id).max=String(target[maxKey]);$(id).value=String(target[k]);
        put(id+'N',target[k]+' / '+target[maxKey]);
      }
      $('filmAutoFx').checked=cfg.mode==='auto';$('filmAuto').checked=$('speechAuto').checked;
      $('filmVariant').disabled=!$('filmAuto').checked;
      $('lineSet').disabled=!$('filmAuto').checked||!Object.hasOwn(D.squad,scene.motion.sides.ally.character);
      const quality=api.playing()&&$('filmRecording').hidden?$('filmQuality').value:'full';
      stage.render({...v,quality,dramatic:$('filmDrama').checked,showFx:$('filmVfx').checked,showHud:$('filmHud').checked,subtitles:$('filmSubs').checked});
      const camera=$('filmCanvas').dataset.camera;
      const motion={arrow:'矢を追って移動',charge:'騎馬に並走',still:'固定撮影',split:'左右に分割'};
      const supplied=Object.values(v.backgrounds).some(Boolean);
      const [left,right]=root.ValdiaPanorama.terrains(scene);
      const snow=$('filmCanvas').dataset.snow==='true';
      put('filmLocation',supplied?'登録した背景を優先しています':(snow?'雪景色 ・ ':'')+
        (motion[camera]||'固定撮影')+(camera==='split'?'':left===right?' ・ 一枚の風景':' ・ 二つの地形を接続'));
      if($('filmCanvas').dataset.illustrated.split(' ').includes(actor))put('filmAssets','戦闘原画　'+v.E.templates[scene.motion.sides[actor].weapon].label);
    }
    function issue(message){
      $('filmError').hidden=!message;put('filmError',message);
      if(message)$('filmStowEdit').hidden=$('filmStow').hidden=$('filmFall').hidden=$('filmBow').hidden=$('filmGesture').hidden=true;
      for(const id of ['filmPrev','filmNext','filmPlay','filmFirst','filmContact','filmHitbox','filmSeek','sceneOut','filmStill'])$(id).disabled=!!message;
    }
    function transport(){if(api.playing())api.pause();else api.play()}
    function first(){api.seek(0)}
    const shift=delta=>api.seek((lastFrame?.time||0)+delta/24);
    for(const n of document.querySelectorAll('#film [data-edit]'))n.onclick=()=>mode(false,n.dataset.edit);
    $('cinemaMode').onclick=()=>mode(true);
    $('classicMode').onclick=()=>mode(false);
    $('sceneOut').onclick=api.save;
    $('toStudio').onclick=()=>api.studio(side());
    $('filmSpeech').onclick=()=>{api.speech(side());mode(false,'speechPanel')};
    $('filmLoad').onclick=()=>{
      const key=$('filmTake').value,id=lastCompiled?.scene.motion.sides.ally.character;
      if(['showcase','riposte','clutch','reading'].includes(key)&&Object.hasOwn(D.squad,id))showcase(id,key);
      else{hint('');api.take(key)}
    };
    $('filmPlay').onclick=transport;$('filmHitbox').onclick=transport;
    $('filmFirst').onclick=first;$('filmPrev').onclick=()=>shift(-1);$('filmNext').onclick=()=>shift(1);
    $('filmSeek').oninput=()=>api.seek(Number($('filmSeek').value));
    $('filmSpeed').onchange=()=>{$('speed').value=$('filmSpeed').value;change($('speed'))};
    $('filmSound').onclick=()=>{$('soundOn').click();sound()};
    $('filmEnableSound').onchange=()=>{$('soundOn').click();sound()};
    for(const button of document.querySelectorAll('#filmAuditions button')){
      button.onclick=()=>api.audition(button.dataset.sound);
    }
    $('filmLoop').onclick=()=>flag('filmLoop',$('filmLoop').getAttribute('aria-pressed')!=='true');
    $('filmFull').onclick=async()=>{
      const box=$('filmView');
      if(document.fullscreenElement)return document.exitFullscreen();
      if(box.classList.contains('is-expanded'))return box.classList.remove('is-expanded');
      try{await box.requestFullscreen()}catch{box.classList.add('is-expanded')}
    };
    $('filmRefresh').onclick=api.refresh;
    const current=()=>lastCompiled?.segments.find(x=>lastFrame.time<x.end)??lastCompiled?.segments.at(-1);
    $('filmContact').onclick=()=>{const s=current();if(s)api.jump(s.index,s.impact)};
    $('filmStance').onchange=()=>{const s=current();if(s)api.shooting(s.index,$('filmStance').value)};
    $('filmTechnique').onchange=()=>{const s=current();if(s)api.technique(s.index,$('filmTechnique').value)};
    for(const b of $('filmFootwork').querySelectorAll('button'))b.onclick=()=>{
      const s=current();if(s?.runIn)api.jump(s.index,s.footfalls[b.dataset.step]);
    };
    for(const [id,key] of [['filmPrepare','wind'],['filmFollow','follow']])$(id).onclick=()=>{
      const s=current();if(s?.technique)api.jump(s.index,D.techniqueWindow(s)[key]);
    };
    for(const [id,key] of [['filmAim','aim'],['filmRelease','release']])$(id).onclick=()=>{
      const s=current();
      if(s)api.jump(s.index,D.shotWindow(s,lastCompiled.scene.motionSpeed.attack)[key]);
    };
    $('filmSide').onchange=()=>{hint('');api.redraw()};
    for(const id of ['filmDrama','filmHud','filmSubs','filmVfx'])$(id).onchange=api.redraw;
    $('filmAuto').onchange=()=>{$('speechAuto').checked=$('filmAuto').checked;change($('speechAuto'))};
    $('filmVariant').onclick=()=>$('speechVariation').click();
    $('filmAutoFx').onchange=()=>api.set(side(),{mode:$('filmAutoFx').checked?'auto':'manual'});
    for(const [id,key] of fields){
      $(id).oninput=()=>put(id+'N',$(id).value+' / '+$(id).max);
      $(id).onchange=()=>hint(api.set(side(),{[key]:Number($(id).value)}));
    }
    for(const [id,k] of [['filmAtkCost','attackSta'],['filmDefCost','defenseSta'],['filmIntro','openingMs'],['filmOutro','closingMs']]){
      const n=$(id);
      n.onchange=()=>api.set(side(),{[k]:Math.min(Number(n.max),Math.max(0,Math.round(Number(n.value)||0)))});
    }
    for(const b of document.querySelectorAll('#film [data-mood]'))b.onclick=()=>hint(api.set(side(),{mood:b.dataset.mood}));
    window.addEventListener('keydown',e=>{
      if(!active||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('dialog,input,select,textarea,summary,[contenteditable=true]'))return;
      if(e.key==='Escape')$('filmView').classList.remove('is-expanded');
      if(e.key===' '&&!e.target.closest('button')){e.preventDefault();transport()}
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();shift(e.key==='ArrowRight'?1:-1)}
    });
    window.addEventListener('hashchange',()=>{if(location.hash&&$(location.hash.slice(1)))mode(false,location.hash.slice(1))});
    if(typeof ResizeObserver==="function"){
      const observer=new ResizeObserver(()=>{if(active&&!api.playing())api.redraw()});
      observer.observe($('filmCanvas'));
    }
    mode(!location.hash&&new URLSearchParams(location.search).get('view')!=='edit');
    return {render,mode,playing,issue,side,hint,stage,active:()=>active,
      loop:()=>active&&$('filmLoop').getAttribute('aria-pressed')==='true'};
  }
  root.ValdiaCinemaControls={mount};
})(globalThis);
