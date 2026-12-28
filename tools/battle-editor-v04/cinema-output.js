/* 端末への試写書き出し。プレビューと同じ戦闘音・台詞を記録する。 */
(function(root){
  'use strict';
  const $=id=>document.getElementById(id);
  function save(file,name){
    const a=document.createElement('a'),url=URL.createObjectURL(file);
    a.download=name;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function mount(api) {
    const canvas=$('filmCanvas'),msg=$('filmOutputMessage'),recButton=$('filmRecord');
    let session=null;
    const supported=!!root.MediaRecorder&&!!canvas.captureStream;
    const frames=root.ValdiaFilmFrames;
    const exact=$('filmExact');
    frames.supported().then(ok=>{
      $('filmExactLabel').hidden=!ok;
      if(ok&&!supported){recButton.disabled=false;exact.checked=true;exact.disabled=true;exact.onchange()}
    });
    const status=t=>msg.textContent=t;
    const name=()=>$('filmTitle').textContent.slice(0,72).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');
    if(!supported){recButton.disabled=true;status('このブラウザではPNGを保存できます。')}
    exact.onchange=()=>status(exact.checked?'1コマずつ処理します。スピーカーをオンにすると戦闘音と有効な台詞音声も収録します。':
      '動画は先頭から記録します。スピーカーをオンにすると戦闘音と有効な台詞音声が入ります。');
    function check(){
      if($('filmPlay').disabled)throw Error('シーン内のエラーを確認してください。');
      if(Number(canvas.dataset.pending)>0)throw Error('原画の読込中です。数秒後にもう一度お試しください。');
      // Detect cross-origin pictures before allocating a recording stream.
      try{canvas.getContext('2d').getImageData(0,0,1,1)}
      catch{throw Error('外部画像の書き出し権限がありません。端末から画像を読み込んでください。')}
    }
    $('filmStill').onclick=()=>{
      try{
        api.pause();check();
        const file=name()+'_試写_'+Number(canvas.dataset.time).toFixed(3)+'秒_非透過.png';
        canvas.toBlob(blob=>{
          if(!blob)return status('PNGを作成できませんでした。');
          save(blob,file);status('表示中のコマをPNGで保存しました。');
        },'image/png');
      }catch(e){status(e.message)}
    };
    function lock(on){
      for(const id of ['filmNav','filmTrial','film'])$(id).inert=on;
      $('filmRecording').hidden=!on;
    }
    function release(s){
      if(session!==s)return;
      session=null;
      cancelAnimationFrame(s.raf);api.pause();
      for(const track of s.stream?.getTracks()||[])track.stop();
      api.detach();
      api.frameExport(false);
      if(s.loop)$('filmLoop').setAttribute('aria-pressed','true');
      lock(false);
      api.seek(s.resume);
    }
    function end(s,reason){
      if(s.ending)return;
      s.ending=true;s.reason=reason;cancelAnimationFrame(s.raf);
      if(s.recorder?.state==='recording')s.recorder.stop();
      else{release(s);status(reason||'録画を終了しました。')}
    }
    function cancel(){
      if(session)end(session,'録画を取り消しました。');
    }
    $('filmCancel').onclick=cancel;
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
    document.addEventListener('keydown',e=>{
      if(!session)return;
      if(e.key==='Escape')cancel();
      if(e.key!=='Tab'&&e.key!=='Enter')e.preventDefault();
      e.stopImmediatePropagation();
    },true);
    recButton.onclick=async()=>{
      if(session||(!supported&&!exact.checked))return;
      const s={resume:Number(canvas.dataset.time),loop:$('filmLoop').getAttribute('aria-pressed')==='true',parts:[],raf:0};
      try{
        check();api.seek(0);api.warm();
        lock(true);session=s;$('filmLoop').setAttribute('aria-pressed','false');
        $('filmRecState').textContent='原画を準備中…';
        const full=exact.checked,include=$('soundOn').checked;
        api.frameExport(full);
        const audio=!full&&include?await api.attach():null;
        if(session!==s){if(!session)api.detach();return}
        const limit=performance.now()+30000;
        while(Number(canvas.dataset.pending)>0&&performance.now()<limit){
          await new Promise(r=>requestAnimationFrame(r));
          if(session!==s)return;
        }
        check();
        if(full){
          const checkSession=()=>{if(session!==s||s.ending||document.hidden)throw Error('書き出しを中止しました。')};
          const file=await frames.encode({canvas,seconds:Number($('filmSeek').max),speed:Number($('speed').value),
            track:include?api.track:null,check:checkSession,
            async draw(at){
              checkSession();api.renderAt(at);
              const until=performance.now()+15000;
              while(+canvas.dataset.pending>0&&performance.now()<until){
                await new Promise(r=>requestAnimationFrame(r));checkSession();api.renderAt(at);
              }
              if(+canvas.dataset.pending)throw Error('画像を読み込めません。保管庫の接続を確認してください。');
            },
            progress:(i,n)=>{$('filmRecState').textContent='描画中　'+i+' / '+n}
          });
          checkSession();
          save(file,name()+'_試写_30fps.webm');
          status('30fpsの動画を保存しました。'+(include?'戦闘音付き':'無音'));
          release(s);return;
        }
        s.stream=canvas.captureStream(30);
        if(audio)for(const t of audio.getAudioTracks())s.stream.addTrack(t);
        const codec=['video/mp4;codecs=avc1.42E032,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(k=>root.MediaRecorder.isTypeSupported(k));
        const recorder=s.recorder=new MediaRecorder(s.stream,{...(codec?{mimeType:codec}:{}),videoBitsPerSecond:8500000});
        recorder.ondataavailable=e=>{if(e.data?.size)s.parts.push(e.data)};
        recorder.onerror=()=>end(s,'録画に失敗しました。');
        recorder.onstop=()=>{
          try{
            if(s.reason){status(s.reason);return}
            const data=new Blob(s.parts,{type:recorder.mimeType});
            if(!data.size){status('録画データを取得できませんでした。');return}
            const suffix=recorder.mimeType.includes('mp4')?'mp4':'webm';
            save(data,name()+'_試写.'+suffix);
            status('動画を保存しました。'+(audio?'戦闘音付き':'無音'));
          }finally{release(s)}
        };
        recorder.start(500);api.play();
        function monitor(){
          if(!api.playing()){end(s,Number(canvas.dataset.time)+.005<Number($('filmSeek').max)?'試写が中断されました。':null);return}
          $('filmRecState').textContent='録画中　'+$('filmClock').textContent;
          s.raf=requestAnimationFrame(monitor);
        }
        monitor();
      }catch(e){if(session===s)end(s,e.message);else if(!s.ending&&!session)status(e.message)}
    };
  }
  root.ValdiaCinemaOutput={mount};
})(globalThis);
