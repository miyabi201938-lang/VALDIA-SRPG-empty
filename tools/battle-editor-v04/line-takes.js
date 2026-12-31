/* 台詞の収録。保存先はこのオリジンの IndexedDB のみ。シーンや配布用の索引には含めない。 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaLineTakes=api;
})(globalThis,function(root){
  'use strict';
  const rate=24000,maxSeconds=12,maxTotal=480;
  const ids=['mira','gareth','felix','lucas','gina'];
  const key=(id,text)=>id+'\n'+text;
  const check=(ok,why='台詞の音声データを確認してください。')=>{if(!ok)throw Error(why)};
  function validate(v){
    check(ids.includes(v?.person)&&typeof v.text==='string'&&v.text.trim()&&v.text.length<=300&&
      v.pcm instanceof Int16Array&&v.pcm.length>=.08*rate&&v.pcm.length<=maxSeconds*rate);
    return key(v.person,v.text);
  }
  // Detect bounding silence in 10 ms windows. Internal pauses and breaths are
  // acting cues. Keep them at their original timing, including soft releases.
  function prepare(input){
    const n=input.length,block=rate/100;
    check(n>=rate*.08&&n<=rate*maxSeconds,'0.08秒から12秒までの台詞を選んでください。');
    const power=[];
    let peak=0;
    for(let i=0;i<n;i+=block){
      let sum=0;
      for(let j=i;j<Math.min(n,i+block);j++){
        const a=input[j];peak=Math.max(peak,Math.abs(a));sum+=a*a;
      }
      power.push(sum/Math.min(n-i,block));
    }
    check(Number.isFinite(peak)&&peak>.001,'音声がほとんど聞こえません。入力の音量を確認してください。');
    const threshold=Math.max(1e-8,(peak*.009)**2);
    const active=power.filter(p=>p>threshold);
    check(active.length>=3,'発声を確認できません。録音を確認してください。');
    const from=Math.max(0,(power.findIndex(p=>p>threshold)-9)*block);
    const to=Math.min(n,(power.findLastIndex(p=>p>threshold)+1+18)*block);
    const rms=Math.sqrt(active.reduce((a,b)=>a+b,0)/active.length);
    const gain=Math.min(.79/peak,.106/rms,5);
    const pcm=new Int16Array(to-from),fade=rate*.005;
    for(let i=0;i<pcm.length;i++){
      const envelope=Math.min(1,i/fade,(pcm.length-i-1)/fade);
      pcm[i]=Math.round(32767*input[from+i]*gain*envelope);
    }
    return pcm;
  }
  function context(){
    const Offline=root.OfflineAudioContext||root.webkitOfflineAudioContext;
    return new Offline(1,1000,rate);
  }
  function clip(record,ctx){
    validate(record);
    const {person,text,pcm}=record;
    const buffer=ctx.createBuffer(1,pcm.length,rate),y=buffer.getChannelData(0);
    for(let i=0;i<y.length;i++)y[i]=pcm[i]/32768;
    return {person,text,provider:'local',buffer,duration:buffer.duration,performance:root.ValdiaPerformance.analyse(buffer)};
  }
  async function fromFile(file,person,text){
    check(file&&file.size>0&&file.size<=4*1024*1024,'4 MB以内の音声を選んでください。');
    const ctx=context();
    let audio;
    try{audio=await ctx.decodeAudioData(await file.arrayBuffer())}
    catch{throw Error('再生できない音声です。MP3かWAVをお試しください。')}
    check(audio.numberOfChannels<=2&&audio.sampleRate===rate,'モノラルかステレオの音声を選んでください。');
    const mono=audio.getChannelData(0);
    if(audio.numberOfChannels===2){
      const other=audio.getChannelData(1);
      for(let i=0;i<mono.length;i++)mono[i]=(mono[i]+other[i])*.5;
    }
    const record={person,text,pcm:prepare(mono)};
    return {record,clip:clip(record,ctx)};
  }
  function wave(record){
    validate(record);
    const bytes=new ArrayBuffer(44+2*record.pcm.length),d=new DataView(bytes);
    function stamp(at,s){for(let i=0;i<s.length;i++)d.setUint8(at+i,s.charCodeAt(i))}
    stamp(0,'RIFF');d.setUint32(4,bytes.byteLength-8,true);stamp(8,'WAVEfmt ');
    d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);
    d.setUint32(24,rate,true);d.setUint32(28,rate*2,true);d.setUint16(32,2,true);
    d.setUint16(34,16,true);stamp(36,'data');d.setUint32(40,bytes.byteLength-44,true);
    for(let i=0;i<record.pcm.length;i++)d.setInt16(44+2*i,record.pcm[i],true);
    return new Blob([bytes],{type:'audio/wav'});
  }
  // Use an independent store. A transaction either installs the new recording
  // and its exact key, or the old recording remains usable.
  function access(op,write=false){
    return new Promise((resolve,reject)=>{
      const req=root.indexedDB.open('valdia-battle-line-takes',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('audio');
      let blocked=false;
      req.onblocked=()=>{blocked=true;reject(Error('別のタブで台詞の音声を使用中です。'))};
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        if(blocked){db.close();return}
        try{
          const tx=db.transaction('audio',write?'readwrite':'readonly');
          const result=op(tx.objectStore('audio'),tx);
          tx.oncomplete=()=>{db.close();resolve(result?.result)};
          tx.onabort=()=>{db.close();reject(tx.error||Error('保存を中止しました。'))};
        }catch(err){db.close();reject(err)}
      };
    });
  }
  function library(){
    const saved=new Map(),base=new Map();
    let target,restored=false;
    function apply(id){
      if(saved.has(id))target.set(id,saved.get(id).clip);
      else if(base.has(id))target.set(id,base.get(id));
      else target.delete(id);
    }
    async function attach(voices,valid){
      let issue='';
      if(!restored){
        try{
          const rows=await access(store=>store.getAll()),ctx=rows.length?context():null;
          let count=0;
          for(const record of rows){
            try{
              const id=validate(record);
              if(!valid(record.person,record.text))continue;
              check(count+record.pcm.length<=rate*maxTotal);
              saved.set(id,{clip:clip(record,ctx),record});
              count+=record.pcm.length;
            }catch{issue='一部の端末音声を読み込めませんでした。'}
          }
          restored=true;
        }catch{issue='このブラウザでは端末音声を復元できませんでした。'}
      }
      target=voices;base.clear();
      for(const [k,v] of voices)base.set(k,v);
      for(const k of saved.keys())apply(k);
      return issue;
    }
    async function replace(id,take){
      if(take){
        check(validate(take.record)===id&&key(take.clip.person,take.clip.text)===id);
        let total=take.record.pcm.length;
        for(const [k,v] of saved)if(k!==id)total+=v.record.pcm.length;
        check(total<=rate*maxTotal,'端末の台詞が合計8分を超えます。不要な録音を外してください。');
        await access(store=>store.put(take.record,id),true);
        saved.set(id,take);
      }else{
        await access(store=>store.delete(id),true);
        saved.delete(id);
      }
      apply(id);
    }
    return {attach,replace,get:id=>saved.get(id),base:id=>base.get(id)};
  }
  function mount(api){
    const $=id=>document.getElementById(id);
    const dialog=$('takeDialog'),choose=$('takeFile'),record=$('takeRecord'),status=$('takeStatus');
    const libraryStore=library(),canvas=$('takeWave'),meter=canvas.getContext('2d');
    const open=$('castRecord'),play=$('takeHear'),pair=$('takePair'),save=$('takeSave'),remove=$('takeRemove');
    const download=$('takeDownload'),supported=!!(root.isSecureContext&&root.navigator?.mediaDevices?.getUserMedia&&root.MediaRecorder);
    let current,draft,session,sessionTimer,revision=0,raf=0,playing=false,waiting=false,writing=false;
    const active=()=>libraryStore.get(current.id);
    const live=()=>draft?.clip||active()?.clip;
    const original=()=>draft?api.voices().get(current.id):libraryStore.base(current.id);
    function stop(){
      cancelAnimationFrame(raf);
      raf=0;playing=false;
      api.stop();
    }
    function closeMic(){
      if(!session)return;
      const {recorder,stream}=session;session=null;
      clearTimeout(sessionTimer);
      if(recorder?.state==='recording')recorder.stop();
      stream?.getTracks().forEach(track=>track.stop());
      cancelAnimationFrame(raf);
    }
    function refresh(message){
      const now=live(),old=original();
      if(!playing)root.ValdiaPerformance.meter(meter,now||old,0);
      const locked=waiting||!!session||writing;
      $('takePick').disabled=locked;
      record.hidden=!supported;
      record.disabled=waiting||writing||!!session&&!session.recorder;
      record.textContent=session?'録音を止める':'録音する';
      record.setAttribute('aria-pressed',String(!!session));
      $('takeQuit').disabled=writing;
      play.disabled=locked||(!now&&!old);
      play.textContent=playing?'停止':draft?'候補を試聴':now?'端末の声を試聴':'元の声を試聴';
      pair.hidden=!old||!now;
      pair.textContent=draft?'現在の声 → 候補':'元の声 → 端末の声';
      pair.disabled=locked||playing;
      save.disabled=!draft||locked;
      save.textContent=active()?'録音を入れ替える':'この台詞に使う';
      $('takeClear').hidden=!draft;
      $('takeClear').disabled=locked;
      remove.hidden=!active()||!!draft;
      remove.disabled=locked;
      remove.textContent=libraryStore.base(current.id)?'元の声に戻す':'字幕に戻す';
      download.disabled=!now||locked;
      $('takeTime').textContent=(now||old)?(now||old).duration.toFixed(2)+' 秒':'未収録';
      $('takeKind').textContent=draft?'試聴候補':now?'端末の声':old?'元の声':'字幕のみ';
      if(message!==undefined)status.textContent=message;
    }
    async function preview(both){
      if(playing){stop();refresh('試聴を止めました。');return}
      const clips=both?[original(),live()]:[live()||original()];
      const version=++revision;
      playing=true;refresh('再生を準備中です。');
      const run=await api.audition(clips).catch(()=>null);
      if(version!==revision||!playing)return;
      if(!run||run.error){stop();refresh(run?.error||'再生できませんでした。');return}
      const tick=()=>{
        const t=run.clock();
        if(t==null||t>=run.duration){stop();refresh('試聴が終わりました。');return}
        const i=both&&t>=run.starts[1]?1:0;
        const message=both?(i?'② '+(draft?'候補':'端末の声'):'① '+(draft?'現在の声':'元の声')):'試聴中';
        if(status.textContent!==message)status.textContent=message;
        root.ValdiaPerformance.meter(meter,clips[i],t-run.starts[i]);
        raf=requestAnimationFrame(tick);
      };
      tick();
    }
    async function candidate(file){
      stop();waiting=true;
      const version=++revision;
      refresh('音量と前後の無音を調整しています。');
      let message;
      try{
        const next=await fromFile(file,current.person,current.text);
        if(version!==revision)return;
        draft=next;
        message='候補を確認してから、この台詞に保存できます。';
      }catch(e){message=e.message}
      finally{
        if(version===revision){waiting=false;refresh(message)}
      }
    }
    function idle(){
      ++revision;stop();closeMic();waiting=false;
    }
    async function capture(){
      if(waiting||writing||!dialog.open||!supported)return;
      if(session){
        if(session.recorder?.state==='recording'){
          clearTimeout(sessionTimer);
          session.recorder.stop();
          session.stream.getTracks().forEach(t=>t.stop());
          record.disabled=true;cancelAnimationFrame(raf);
        }
        return;
      }
      idle();
      const run=session={};
      refresh('マイクの使用を許可すると録音を始めます。');
      try{
        const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
        if(session!==run){stream.getTracks().forEach(t=>t.stop());return}
        run.stream=stream;
        const chunks=[],rec=run.recorder=new MediaRecorder(stream);
        rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
        rec.onerror=()=>{if(run===session){closeMic();refresh('録音できませんでした。音声ファイルを選べます。')}};
        rec.onstop=()=>{
          stream.getTracks().forEach(t=>t.stop());
          if(session!==run)return;
          clearTimeout(sessionTimer);
          session=null;
          candidate(new Blob(chunks,{type:rec.mimeType}));
        };
        rec.start();
        sessionTimer=setTimeout(()=>{if(session===run)capture()},11700);
        refresh('録音中です。話し終えたら止めてください。');
        const start=performance.now();
        const tick=()=>{
          if(session!==run)return;
          const s=(performance.now()-start)/1000;
          $('takeTime').textContent=s.toFixed(1)+' / 12 秒';
          raf=requestAnimationFrame(tick);
        };
        tick();
      }catch{
        if(run===session){closeMic();refresh('マイクを使用できません。録音済みのファイルも選べます。')}
      }
    }
    async function commit(take){
      if(writing||session||waiting)return;
      if(!take&&!confirm('このブラウザに保存した、この台詞の録音を削除しますか？'))return;
      stop();writing=true;refresh('端末の保存内容を更新しています。');
      try{
        await libraryStore.replace(current.id,take);
        draft=null;
        api.changed(current);
        refresh(take?'この端末に保存しました。閉じて戦闘で確認できます。':'この台詞の録音を外しました。');
      }catch(e){
        refresh(e.name==='Error'?e.message:'保存できませんでした。ブラウザの設定と空き容量を確認してください。');
      }finally{writing=false;refresh()}
    }
    open.onclick=()=>{
      if(dialog.open||writing)return;
      current=api.selection();
      if(!current)return;
      idle();draft=null;
      current.id=key(current.person,current.text);
      $('takePerson').textContent=current.name+'　・　'+current.label;
      $('takeWords').textContent=current.text;
      refresh(active()?'この台詞には端末の声を使用中です。':'この台詞の声を選んでください。');
      dialog.showModal();
    };
    $('takeQuit').onclick=()=>dialog.close();
    dialog.oncancel=e=>{if(writing)e.preventDefault()};
    dialog.onclose=()=>{if(dialog.open)return;idle();draft=null;choose.value=''};
    $('takePick').onclick=()=>{stop();refresh();choose.click()};
    choose.onchange=()=>{
      const file=choose.files?.[0];choose.value='';
      if(file&&dialog.open&&!session&&!writing)candidate(file);
    };
    $('takeClear').onclick=()=>{idle();draft=null;refresh('候補を外しました。')};
    play.onclick=()=>preview(false);
    pair.onclick=()=>preview(true);
    save.onclick=()=>{if(draft)commit(draft)};
    remove.onclick=()=>commit(null);
    record.onclick=capture;
    download.onclick=()=>{
      const take=draft||active();if(!take)return;
      const a=document.createElement('a');
      a.download=current.name+'_'+current.label+'_'+String(current.number).padStart(2,'0')+'.wav';
      a.href=URL.createObjectURL(wave(take.record));a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    function leave(){
      if(!dialog.open||writing)return;
      const recording=!!session;
      idle();refresh(recording?'画面を離れたため録音を止めました。':'');
    }
    document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
    root.addEventListener('pagehide',leave);
    return libraryStore;
  }
  return {mount,prepare,validate,fromFile,library,wave,rate};
});
