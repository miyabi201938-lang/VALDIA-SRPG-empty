/* 「動作比較」の顔アップ。試聴・コマ送り・戦闘で同じ音声の同じ口形を使う。 */
(function(root){
  'use strict';
  const $=key=>document.getElementById(key);
  const A=root.ValdiaActing,voice=root.ValdiaPerformance,D=root.ValdiaDirectorData;
  function mount(api,motion){
    const book=$('castBookDialog'),box=$('moveAct'),lines=$('moveLine'),eyes=$('moveBlink');
    const lips=$('moveLips'),play=$('moveVoice'),clock=$('moveClock'),notice=$('moveNotice');
    const wave=$('moveWave').getContext('2d'),time=$('moveTime'),state=$('moveExpression');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const actorLines=id=>api.rows(id).map(row=>({
      row,clip:root.ValdiaAnime.get().voices.get(root.ValdiaDialogueTrack.key(id,row.text))
    }));
    let actor,rows=[],entry,offset,active=false,player=0,serial=0;
    function stop(){
      if(!active)return;
      serial++;active=false;
      cancelAnimationFrame(player);player=0;
      api.stop();
      play.textContent='声に合わせる';play.setAttribute('aria-pressed','false');
    }
    function sample(seconds){
      offset=seconds;
      if(!entry?.clip)return;
      const at=seconds??0;
      clock.value=String(at);
      time.value=at.toFixed(2)+'秒';
      clock.setAttribute('aria-valuetext',time.value);
      voice.meter(wave,entry.clip,at);
    }
    function reset(){
      lips.value='';eyes.setAttribute('aria-pressed','false');
      notice.textContent='';
      entry=rows[Number(lines.value)];
      const clip=entry?.clip;
      $('moveWords').textContent=entry?.row.text||'';
      $('moveAudio').hidden=!clip;
      if(clip)clock.max=String(clip.duration);
      else notice.textContent='字幕のみです。「戦闘へ」から自分の声を追加できます。';
      sample();
    }
    function select(id,on){
      stop();
      book.toggleAttribute('data-face',on);
      if(actor!==id||!on){
        actor=on?id:null;
        rows=[];entry=undefined;
      }
      if(!on){box.hidden=true;return}
      if(!rows.length){
        rows=actorLines(actor);
        const r=api.scene().direction?.reading;
        const requested=rows.findIndex(({row})=>r?.actor===id&&r.text===row.text&&r.action===row.action);
        const recommended=rows.findIndex(({row,clip})=>clip&&D.newReading(id,row.text));
        const voiced=rows.findIndex(q=>q.clip);
        lines.replaceChildren(...rows.map(({row,clip},i)=>{
          const condition={wounded:'軽傷',heavy:'重傷',critical:'瀕死'}[row.health]||
            {light:'疲労',medium:'息切れ',heavy:'疲労限界'}[row.staBand];
          return new Option((clip?'♪ ':'字幕 ')+(condition||api.actions[row.action]||'')+'　'+row.text,String(i));
        }));
        lines.selectedIndex=[requested,recommended,voiced,0].find(i=>i>=0);
      }
      reset();
    }
    function pose(z){
      const usable=!!entry&&A.ready()&&A.supports(z);
      box.hidden=!usable;
      if(!usable){stop();return}
      const row=entry.row;
      const manual=lips.value!=='';
      if(z.p.action==='ready'){
        z.tired=['heavy','critical'].includes(row.health)||['medium','heavy'].includes(row.staBand)||row.action==='defeat';
        z.relief=row.action==='victory';
      }
      if(reduced.matches&&active){
        z.reduced=true;
      }else if(offset!==undefined){
        z.vowel=voice.cell(entry.clip,offset);
      }
      if(manual)z.vowel=Number(lips.value);
      if(eyes.getAttribute('aria-pressed')==='true')z.b.blink=1;
      const n=A.beat(z);
      const locked=n===2||n===3;
      eyes.disabled=lips.disabled=locked;
      const {lid,jaw}=A.expression(z,n);
      const name=locked?'原画固定':jaw!=null?['閉口','小さく','会話','大きく'][jaw]:
        lid?lid===2?'閉眼':'半目':'原画';
      const desc=A.names[n]+'・'+name;
      if(state.textContent!==desc)state.textContent=desc;
      state.dataset.lid=String(lid);state.dataset.jaw=jaw==null?'':String(jaw);
      const waveTip=entry.clip?'波形をなぞると、声と口の動きをコマごとに確認できます。':'「口の開き」と「目を閉じる」で表情を試せます。';
      const tip=locked?'気合と痛みの原画では、描き込んだ目と口を保ちます。「構え」で声に合わせられます。':waveTip;
      if($('bookGuide').textContent!==tip)$('bookGuide').textContent=tip;
    }
    function showAt(seconds){
      sample(seconds);
      if(reduced.matches&&active)motion.redraw();
      else motion.sync(seconds);
    }
    lines.onchange=()=>{motion.stop();reset();motion.redraw()};
    clock.oninput=()=>{
      motion.stop();lips.value='';notice.textContent='';
      showAt(Number(clock.value));
    };
    eyes.onclick=()=>{
      motion.stop();
      eyes.setAttribute('aria-pressed',String(eyes.getAttribute('aria-pressed')!=='true'));
      motion.redraw();
    };
    lips.onchange=()=>{motion.stop();motion.redraw()};
    $('moveTry').onclick=()=>{
      if(!entry)return;
      motion.stop();
      if(!api.rehearse(actor,entry.row)){
        notice.textContent='台詞を開けません。入力内容を確認してください。';return;
      }
      book.close();
      $('filmView').scrollIntoView({block:'center'});
      $('readingPlay').focus({preventScroll:true});
    };
    play.onclick=async()=>{
      if(active){stop();return}
      if(!entry?.clip)return;
      motion.stop();reset();
      const ticket=++serial;
      active=true;
      play.textContent='停止';play.setAttribute('aria-pressed','true');
      const run=await api.audition([entry.clip]).catch(()=>null);
      if(ticket!==serial)return;
      if(!run||run.error){
        notice.textContent=run?.error||'音声を再生できませんでした。';stop();return;
      }
      if(reduced.matches)notice.textContent='動きの抑制中です。停止後、波形をなぞって確認できます。';
      function tick(){
        if(ticket!==serial)return;
        const seconds=run.clock();
        if(seconds==null||!book.open||document.hidden){stop();return}
        showAt(Math.min(run.duration,Math.max(0,seconds)));
        if(seconds>=run.duration){stop();return}
        if(active)player=requestAnimationFrame(tick);
      }
      tick();
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    window.addEventListener('pagehide',stop);
    return {select,pose,stop};
  }
  root.ValdiaFaceRehearsal={mount};
})(globalThis);
