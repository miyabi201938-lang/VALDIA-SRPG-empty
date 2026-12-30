/* Local-first editor controller. No game state or production storage is accessed. */
(function(root){
  'use strict';
  const M=root.ValdiaModel,R=root.ValdiaRig,V=root.ValdiaRender,I=root.ValdiaIO;
  const {icon,esc,btn,opts,select,num,range,row,heading,section,hint,sw,pill,$,$$}=root.VUI;
  const {D,tau,pi,sin,cos}=R.math;
  const app={
    p:M.project(),frame:0,playing:false,clock:0,speed:1,repeat:true,
    bones:false,onion:false,path:false,ground:true,grid:true,back:'stage',reference:false,
    active:'',panel:'motion',group:'body',zoom:1,pan:[0,0],prev:[],next:[],
    slot:'reference',partExpr:'auto',cols:2,cut:0,guideCols:2,bladePick:null,step:0,
    modal:'',drag:null,history:null,ready:false,uploadBusy:false
  };
  const S=app,Link=root.ValdiaStudioLink;
  const stage=$('stage'),ctx=stage.getContext('2d'),modal=$('modal');
  const media=matchMedia('(max-width: 900px)');
  const active=()=>M.who(S.p), clip=()=>M.clip(S.p), spec=()=>M.spec(S.p);
  // Distribution sheets are transient references. Only an explicitly
  // imported replacement belongs in the project and its undo history.
  const references=new Map();
  const viewsFor=a=>a.views??references.get(a.id);
  const canView=a=>!!a.views||(Link.hosted&&Object.hasOwn(M.people,a.id));
  async function openViews(){
    const actor=active();
    if(!canView(actor))return;
    stop();
    if(!viewsFor(actor)){
      note('8方向の設定画を読み込んでいます…');
      const r=await fetch('../trial-art/views/'+actor.id+'.png?v=20261228-7');
      if(!r.ok)throw Error('設定画を取得できません。もう一度開いてください。');
      const rows=await I.viewSheet(await I.imageFile(await r.blob()));
      references.set(actor.id,rows);
      note('第17小隊の設定画を開きました。');
    }
    const items=viewsFor(actor);
    await Promise.all(items.map(row=>V.load(row.png)));
    if(active()===actor&&items===viewsFor(actor)&&S.p.role!=='horse')viewDialog();
  }
  const index=()=>Math.min(M.last(S.p),Math.floor(S.frame+.000001));
  const pose=(at=S.frame)=>R.solve(S.p,at);
  const sheet=()=>V.activeSheet(pose()),painted=()=>!!sheet()&&clip().showArt;
  const currentArt=()=>V.sheetFrame(pose());
  const nameOf=(key=S.p.action)=>M.label(key,active().weapon,S.p.role);
  const partId=()=>V.partKey(S.slot,S.slot==='head'?S.p.angle+pose().headTurn:S.p.angle,S.slot==='head'?S.partExpr:'auto');
  const part=()=>active().parts[partId()];
  const pad=n=>String(n).padStart(2,'0');
  const classOf=selected=>selected?'aria-pressed="true"':'aria-pressed="false"';
  const tabNames={motion:'調整',look:'外見',art:'作画'};
  const tabIcons={library:'movie',motion:'sliders',look:'person',art:'layers'};
  const groups={body:['体幹','rootZ','rootY','lean','twist','head','nod'],right:['右腕','rz','ry','rx','blade'],
    left:['左腕','lz','ly','lx'],legs:['両脚','rFoot','rLift','lFoot','lLift'],cloth:['揺れ','wind'],mount:['馬','neck','poll','tail']};
  let thumbTimer=0,saveTimer=0,noteTimer=0,db=null,lastPainted=-1,saveVersion=0,raf=0,backKey='',lastPoseForHit=null;
  const cache=V.canvas(),spriteLayer=V.canvas(1536,1024);
  function note(msg,error=false){
    const el=$('notice');el.hidden=false;el.textContent=msg;el.className=error?'error':'';
    clearTimeout(noteTimer);noteTimer=setTimeout(()=>el.hidden=true,error?5500:2600);
  }
  function failed(error) {
    if(modal.open&&$('dialog-error')){$('dialog-error').hidden=false;$('dialog-error').textContent=error.message||String(error);}
    else note(error.message||String(error),true);
  }
  function copy(v) {
    if(Array.isArray(v))return v.map(copy);
    if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,copy(x)]));
    return v;
  }
  const snapshot=()=>({p:copy(S.p),frame:index()});
  function historyUI(){
    document.querySelector('[data-cmd=undo]').disabled=!S.prev.length;
    document.querySelector('[data-cmd=redo]').disabled=!S.next.length;
  }
  function remember(snap=S.history||snapshot()){
    S.prev.push(snap);S.history=null;
    if(S.prev.length>35)S.prev.shift();
    S.next=[];historyUI();
    V.prune([S.p,...S.prev.map(x=>x.p)],references);
  }
  function change(fn,redraw=true){
    stop();finishEdit();const old=snapshot();
    try{fn();M.validate(S.p);remember(old);queueSave();if(redraw)refresh();}
    catch(error){S.p=old.p;S.frame=old.frame;refresh();throw error;}
  }
  function undo(redo=false){
    stop();finishEdit();
    const stack=redo?S.next:S.prev,target=stack.pop();
    if(!target)return;
    (redo?S.prev:S.next).push(snapshot());
    S.p=target.p;S.frame=target.frame;S.bladePick=null;S.active='';
    refresh();queueSave();
  }
  function dbOpen(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('valdia-motion-studio-local-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('editor');
      req.onblocked=req.onerror=()=>reject(Error('端末保存を利用できません。'));
      req.onsuccess=()=>resolve(req.result);
    });
  }
  function restoreLocal(){
    return new Promise((resolve,reject)=>{
      const req=db.transaction('editor').objectStore('editor').get('session');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  function saveStatus(text,css=''){
    const el=$('save-status');el.className=css;el.textContent=text;
  }
  function persist(){
    clearTimeout(saveTimer);saveTimer=0;
    if(!db){saveStatus('ファイル保存のみ','failed');return;}
    const id=saveVersion;
    const fail=()=>{saveStatus('端末に保存できません','failed');note('端末の保存に失敗しました。上の「保存」で制作データを保管してください。',true);};
    try{
      const tx=db.transaction('editor','readwrite');
      tx.objectStore('editor').put({p:S.p,frame:index()},'session');
      tx.oncomplete=()=>{if(id===saveVersion)saveStatus('端末に保存済み')};
      tx.onabort=fail;
    }catch{fail()}
  }
  function queueSave(){
    if(!S.ready)return;
    saveVersion++;saveStatus('保存中','pending');
    clearTimeout(saveTimer);saveTimer=setTimeout(persist,520);
  }
  function chooseFile(accept,multiple,handler) {
    const el=$('file');el.accept=accept;el.multiple=multiple;el.value='';
    el.onchange=async ()=>{
      if(!el.files.length)return;
      stop();S.uploadBusy=true;
      try{await handler(Array.from(el.files));}
      catch(error){V.prune([S.p,...S.prev.map(x=>x.p),...S.next.map(x=>x.p)],references);failed(error)}
      finally{S.uploadBusy=false}
    };
    el.click();
  }
  function dialog(name,title,body,footer='',wide=false){
    stop();S.modal=name;modal.className=wide?'wide':'';
    $('modal-content').innerHTML='<div class="modal-header"><h2 id="modal-title">'+esc(title)+'</h2>'+btn('close','x','閉じる')+'</div><div class="modal-body">'+body+'<div class="error-message" id="dialog-error" hidden></div></div>'+(footer?'<div class="modal-footer">'+footer+'</div>':'');
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  function closeDialog(){modal.close();S.modal='';}
  function actorImage(a){
    const src=root.VALDIA_EXAMPLES?.face||root.VALDIA_FRONT;
    if(a.id==='mira')return '<span class="actor-pic"><img class="front" alt="ミラ正面原画" src="'+(src?'data:image/png;base64,'+src:'../../../characters/mira/personality_reference/mira_front_bust_short_ponytail.png')+'"></span>';
    if(Link.hosted&&Object.hasOwn(M.people,a.id))return '<span class="actor-pic"><img class="front" alt="" src="../trial-art/faces/'+a.id+'.webp?v=20261228-5"></span>';
    return '<span class="actor-pic"><canvas width="115" height="115" data-face-id="'+esc(a.id)+'"></canvas></span>';
  }
  function actorText(a) {
    return actorImage(a)+'<span class="person-text"><b>'+esc(a.name)+'</b><small>'+esc(a.job)+'　/　'+M.weapons[a.weapon]+'</small></span>';
  }
  function actorThumbs(node){
    $$('[data-face-id]',node).forEach(cv=>{
      const q={...S.p,current:cv.dataset.faceId};
      V.portrait(cv.getContext('2d'),R.solve(q,0),{angle:24});
    });
  }
  function renderLeft(){
    const y=$('left').querySelector('.motion-list')?.scrollTop||0;
    const a=active(),p=S.p,actions=M.actions(p.role),keys=Object.keys(actions).filter(k=>M.accepts(k,a.weapon));
    $('left').innerHTML='<div class="character">'+heading('キャラクター',btn('add','plus','現在の人物を複製して別人物を作る','class="subtle"'))+
      '<button id="actor" data-cmd="actor" title="人物を選択">'+actorText(a)+icon('down',15)+'</button>'+
      '<div class="segment">'+Object.entries(M.roles).map(([id,label])=>pill('role',label,id===p.role,'data-id="'+id+'"')).join('')+'</div></div>'+
      '<div class="motion-head">'+heading('モーション','<span class="count">'+keys.length+'</span>')+'</div>'+
      '<div class="motion-list">'+keys.map(id=>{
        const act=a.clips[p.role+'-'+id],n=act?.frames||actions[id].frames;
        const has=!!(act&&Object.keys(act.sheets).length);
        return '<button class="motion" data-cmd="motion" data-id="'+id+'" '+classOf(id===p.action)+'><canvas class="mini" width="120" height="92"></canvas><span>'+esc(nameOf(id))+'</span><span class="num '+(has?'dot':'')+'">'+pad(n)+'f</span></button>';
      }).join('')+'</div><div class="inventory-foot push"><span class="dot">作画あり</span>'+btn('help','help','操作ガイド','class="subtle"','使い方')+'</div>';
    actorThumbs($('left'));
    renderMotionThumbs();
    $('left').querySelector('.motion-list').scrollTop=y;
  }
  function thumb(canvas,z,mini=false){
    const c=canvas.getContext('2d'),x=canvas.width,y=canvas.height;
    c.clearRect(0,0,x,y);c.save();
    const k=mini?y/445:Math.min(x/625,y/440);
    c.translate(x/2,y/2);
    c.scale(k,k);c.translate(-(mini?z.origin[0]+8:384),-277);
    V.scene(c,z);c.restore();
  }
  function renderMotionThumbs(){
    for(const el of $$('.motion')){
      const key=el.dataset.id;
      const q={...S.p,action:key,angle:60};
      const act=M.clip(q),stored=Object.values(act.sheets)[0];
      if(stored&&act.showArt)q.angle=stored.angle;
      const at=act.impact??Math.round(({walk:.22,run:.26,win:1,gallop:.39,pace:.3,trot:.2,recover:0}[key]??.35)*(act.frames-1));
      thumb(el.querySelector('canvas'),R.solve(q,active().weapon==='bow'&&act.impact!=null?Math.max(0,at-1):at),true);
    }
  }
  function renderMode(){
    const s=sheet(),exist=Object.values(clip().sheets).length;
    const art=painted();
    if(!art){S.place=false;S.mark=null;}
    const overlay=document.querySelector('[data-cmd=bones]');
    overlay.title=art?'参考骨格を重ねる（B）':'関節を表示・編集（B）';
    overlay.querySelector('span').textContent=art?'下絵':'関節';
    overlay.setAttribute('aria-label',overlay.title);
    document.querySelector('.timeline-settings [data-cmd=key]').hidden=art;
    document.querySelector('.timeline-settings [data-cmd=book]').classList.toggle('art-book',art);
    const book=document.querySelector('.timeline-book');book.hidden=S.p.role!=='foot'&&!art;
    book.title=art?'原画帳（P）':'ポーズ帳（P）';book.setAttribute('aria-label',book.title);
    book.querySelector('span').textContent=art?'原画帳':'ポーズ帳';
    const toggles=(exist?pill('artMode',icon('paint',14)+'作画',art,'title="保存した連番をそのまま表示"'):'')+
      pill('rig',icon('bones',14)+'骨格',!art,'title="関節を動かせる骨格描画"');
    $('mode').innerHTML=toggles+(canView(active())&&S.p.role!=='horse'?btn('views','angles','設定画の8方向を見る','class="views-button"','8方向'):'');
    for(const [cmd,on] of Object.entries({bones:S.bones,onion:S.onion,path:S.path,loop:S.repeat,expand:document.body.classList.contains('cinema')})){
      const el=document.querySelector('[data-cmd="'+cmd+'"]');
      if(el)el.setAttribute('aria-pressed',on);
    }
    $('stage').classList.toggle('picking',!!S.bladePick);
    $('cue').hidden=!S.bladePick;
    if(S.bladePick)$('cue').textContent=(S.bladePick.length?'切っ先を指定':'鍔の刀身側を指定')+'　Esc で解除';
    $('percent').textContent=Math.round(S.zoom*100)+'%';
  }
  function tabBar(){
    const render=(tabs,mobile)=>Object.entries(tabs).map(([id,label])=>pill('tab',icon(tabIcons[id],16)+label,
      id===S.panel||(!mobile&&S.panel==='library'&&id==='motion'),'data-id="'+id+'"')).join('');
    $('tabs').innerHTML=render(tabNames,false);
    document.querySelector('.mobile-nav').innerHTML=render({library:'動作',...tabNames},true);
    document.body.classList.toggle('library',S.panel==='library');
  }
  function anglePanel(){
    return section('視点',range('angle',M.dirs[M.sector(S.p.angle)],S.p.angle,0,360,'°')+
      '<div class="angle-pad">'+M.dirs.map((dir,i)=>pill('angle','<span style="display:flex;transform:rotate('+(180-45*i)+'deg)">'+icon('direction',15)+'</span>',
        i===M.sector(S.p.angle),'data-id="'+(i*45)+'" aria-label="'+dir+'" title="'+dir+' '+i*45+'°"')).join('')+'</div>',
      btn('angles','angles','8方向を比較','class="subtle"','8方向一覧'),'angle');
  }
  function facePanel(){
    if(S.p.role==='horse')return '';
    const z=pose(),value=clip().keys[index()]?.expr||'inherit';
    return section('表情','<div class="face-control"><canvas id="face-view" width="168" height="168"></canvas><div class="grow">'+
      select('expr',M.expressions,clip().expr,'動作全体の表情')+
      '<p class="hint" id="expression-current"></p></div></div>'+
      (painted()?hint('変更すると骨格表示に切り替わります。'):row('このコマから',select('faceKey',{inherit:'個別指定なし',...M.expressions},value,'表情キー'))),
      btn('faces','view','表情の比較','class="subtle"','15表情'));
  }
  function actorControls(){
    const a=active(),custom=!Object.hasOwn(M.people,a.id);
    return section('人物の設定',row('名前','<input type="text" data-field="who.name" value="'+esc(a.name)+'" maxlength="36" aria-label="名前">')+
      row('兵科','<input type="text" data-field="who.job" value="'+esc(a.job)+'" maxlength="28" aria-label="兵科">')+
      row('武器',custom?select('who.weapon',M.weapons,a.weapon,'武器'):'<span>'+M.weapons[a.weapon]+'　固定</span>')+
      row('髪型',select('who.style',M.hairstyles,a.style,'髪型'))+
      row('軍装',select('who.outfit',M.outfits,M.outfitOf(a),'軍装'))+
      row('左腕の盾',select('who.shield',M.shields,M.shieldOf(a),'左腕の盾'))+
      (M.shieldOf(a)!=='none'&&(['spear','bow'].includes(a.weapon)||S.p.role!=='foot')?hint('弓・槍・騎乗中は大盾を外します。'):'')+
      row('部隊のマント',select('who.mantle',Object.fromEntries(Object.entries(M.mantles).map(([k,m])=>[k,m.name])),M.mantleOf(a),'部隊のマント'))+
      (custom?sw('visor','兜をかぶる',!!a.visor):'')+
      sw('cape','マントを表示',a.cape)+hint('外見はこの人物の全動作で共通です。生成済みの絵は変わりません。'),
      btn('add','copy','人物を複製','class="subtle"','複製'))+
      section('配色','<div class="palette">'+Object.entries({hair:'髪',skin:'肌',metal:'鎧',gold:'金具',cloth:'軍装'}).map(([key,name])=>'<label><input type="color" data-field="who.'+key+'" value="'+esc(a[key])+'">'+name+'</label>').join('')+'</div>')+
      section('体格と揺れ',range('who.height','身長',Math.round(a.scale*M.heights.mira),143,213,'cm')+
       (!custom?hint('設定身長 '+M.heights[a.id]+' cm · バトルではシーンの身長を使用します。'):'')+
       range('who.headSize','顔の大きさ',Math.round((a.headSize??1)*100),85,115,'%')+
       hint('100% が人物ごとの基準です。骨格表示の頭部を調整します。設定画と読込済みのPNGは元の大きさを保ちます。')+
       range('who.width','肩幅・体格',a.width*100,75,135,'%')+range('who.flow','髪と布の揺れ',a.flow*100,0,180,'%'))+
      mountPanel()+
      section('原画と部品',btn('tab','layers','作画タブを開く','data-id="art" class="outline full"','PNGを取り込む')+
       hint(custom?'現在の人物だけに登録します。':'体格・配色は作画用の試案です。初期5人の武器は設定に従い固定しています。'));
  }
  function mountPanel(){
    const a=active();
    return section(a.id==='lucas'?'愛馬 セレナ':'馬の設定',row('毛色',select('who.horse',M.mountColors,a.horse,'馬の毛色'))+
      row('襲歩の手前',select('who.lead',{R:'右手前',L:'左手前'},a.lead,'先行する脚'))+
      (S.p.role==='foot'?btn('role','right','騎乗へ','data-id="rider" class="full outline"','騎乗を試す'):''));
  }
  function currentKeys(){
    const values=M.read(S.p,index()),keys=clip().keys[index()];
    const allowed=S.p.role==='foot'?['body','right','left','legs','cloth']:S.p.role==='horse'?['mount']:Object.keys(groups);
    if(!allowed.includes(S.group))S.group=allowed[0];
    const choices='<div class="segment">'+allowed.map(k=>pill('group',groups[k][0],S.group===k,'data-id="'+k+'"')).join('')+'</div>';
    const composing=S.p.action==='compose';
    const base=clip().keys[index()]?.base;
    const addition=composing?section('自由演技',
       row('用途',select('outputPose',M.purpose,spec().pose,'自由演技の用途'))+
       (base?'<div class="pose-tag" id="pose-source">'+esc(base.name)+'</div>':'')+
       btn('book','book','ポーズを配置','class="full outline gold"','このコマにポーズを置く')+
       hint('複数のコマに置くとその間を補間します。「待機」「構え」「移動」は最後から先頭にもつながります。')):'';
    return addition+section('ポーズ編集',choices+'<div class="col-list">'+groups[S.group].slice(1).map(k=>{
      const [title,min,max,unit]=M.channels[k];
      return range('key.'+k,title,values[k],min,max,unit,1,'data-channel="'+k+'"');
    }).join('')+'</div>'+
      '<div class="actions">'+btn('key',keys?'keyOn':'key',keys?'このキーを削除':'キーを追加','class="outline small" id="key-toggle"',keys?'キーを削除':'キーを追加')+
      btn('zero','reset','このグループの調整を元に戻す','class="outline small"','リセット')+'</div>'+
      '<div class="actions">'+btn('copyPose','copy','調整値と表情をコピー','class="subtle"','コピー')+
      btn('pastePose','layers','調整値と表情を貼り付け','class="subtle" '+(S.clipboard?'':'disabled'),'貼り付け')+'</div>'+
      hint('スライダーや関節を動かすと、現在のコマにキーが入ります。')+
      (S.p.role==='foot'&&!composing?btn('book','book','保存と自由演技への配置','class="outline full pose-link"','ポーズ帳を開く'):'')+
      ((S.group==='right'||S.group==='body')&&!['none','bow'].includes(active().weapon)?
        sw('depth','武器に奥行きを反映',!!clip().depth)+hint(clip().depth?'空間内の長さを固定。視線方向で短く見えます。':'画面上の長さを固定しています。'):''),

      '<span class="count" id="current-key-number">'+pad(index()+1)+' f</span>');
  }
  function frameControls(){
    const img=currentArt(),b=img?.blade,n=I.nativeSheet(S.p)?.native;
    const c=clip(),j=index(),x=n?.x||0,y=n?.y||0;
    if(!img)return '';
    return section('タイムシート',
      '<div class="art-row"><span id="art-source" title="'+esc(img.name||'作画連番')+'">'+esc(img.name||'作画連番')+'</span></div>'+
      row('この絵を表示','<div class="flex">'+num('hold',M.atMs(c,j),40,3000,1,'選択した絵の表示時間')+'<small>ms</small></div>')+
      '<div class="segment holds">'+[42,84,126,168].map((v,i)=>pill('hold',(i+1)+'コマ',M.atMs(c,j)===v,'data-id="'+v+'" title="'+v+' ms"')).join('')+'</div>'+
      hint('1コマを約1/24秒として、止める長さを指定します。')+
      btn('time','clock','全コマの時間を調整','class="outline full"','タイミングを一覧で編集'),
      '<span class="count" id="current-key-number">'+pad(index()+1)+' f</span>')+
      section('原画の編集',
      '<div class="cel-actions">'+[['before','left','前へ'],['after','right','次へ'],['repeat','copy','複製'],['remove','delete','削除']].map(([id,ic,t])=>btn('cel',ic,t,'class="outline small" data-id="'+id+'"',t)).join('')+'</div>'+
      '<div class="actions">'+btn('replaceCel','upload','選択中の原画のみを差し替え','class="outline small"','差し替え')+
      btn('book','book','現在の人物の原画帳','class="outline small"','原画帳')+'</div>'+
      hint('順序・枚数の変更は、この動作の全方向と調整キーに反映します。差し替えは現在の方向だけです。'))+
      section('作画位置',sw('place','画面でドラッグして移動',S.place||false)+
      range('frame.x','左右',img.x-x,Math.ceil(-300-x),Math.floor(300-x),'px')+range('frame.y','上下',img.y-y,Math.ceil(-300-y),Math.floor(300-y),'px')+
      range('frame.scale','倍率',img.scale*100,25,300,'%')+
      '<div class="actions">'+btn('alignFoot','focus','現在のコマの下端を足元にそろえる','class="outline small"','足元を合わせる')+
      btn('frameReset','reset','作画位置をリセット','class="outline small"','リセット')+'</div>'+
      hint('選択中の絵だけを動かします。浮いている足は自動で接地させません。'),
      n?'<span class="count">'+n.width+' × '+n.height+'</span>':'')+
      (active().weapon==='sword'&&S.p.role!=='horse'?section('刀身の固定',
        (b?range('blade.length','共通の長さ',b.length,40,280,'px',.1)+range('blade.radius','消去幅の半分',b.radius,2,32,'px'):'')+
        '<div class="actions">'+btn('pickBlade','sword','鍔と切っ先を指定','class="outline small"','2点を指定')+(b?btn('clearBlade','reset','剣を原画に戻す','class="outline small"','解除'):'')+'</div>'+
        hint('長さはこの連番の固定済みの全コマに反映します。体と重なる部分は境界を確認してください。'),b?'<span class="badge">固定中</span>':''):'')+
      section('作画の参考',btn('rig','bones','骨格に切り替え','class="full outline"','ポーズを骨格で試す')+
      '<div class="actions">'+btn('angles','angles','骨格の8方向を比較','class="outline small"','8方向')+
      (S.p.role==='horse'?'':btn('faces','person','骨格の表情を比較','class="outline small"','15表情'))+'</div>'+
      hint('下絵は別に計算した参考姿勢です。作画そのものには影響しません。'));
  }
  function artistPanel(){
    const n=clip().frames,a=active(),partData=part();
    const saved=Object.entries(clip().sheets);
    const sequence=section('画像生成用ガイド',
      row('シートの列数',select('guideCols',Object.fromEntries(Array.from({length:Math.min(5,n)},(_,i)=>[i+1,(i+1)+' 列 × '+Math.ceil(n/(i+1))+' 行'])),Math.min(n,S.guideCols),'ガイドの列数'))+
      '<div class="col-list">'+btn('guide','export','作画用ガイドを保存','class="outline full gold"','ガイド一式を保存')+
      btn('prompt','file','作画指示を表示','class="outline full"','作画指示を見る')+'</div>'+
      hint('姿勢・骨格・接地と作画指示をまとめます。画像生成にはガイドと原画を添付してください。外部への自動送信はありません。'))+
      section('作画連番',
        '<div class="col-list">'+saved.map(([id,s])=>'<div class="push">'+btn('angle',null,'登録角度で作画を表示','data-id="'+s.angle+'" data-art="yes" class="outline small grow"',s.angle+'°　'+s.frames.length+' コマ')+btn('removeSheet','delete','この角度の連番を外す','data-id="'+id+'"')+'</div>').join('')+'</div>'+
        row('分割する列数',num('cols',Math.min(S.cols,n),1,n,1,'読込の列数'))+
        row('微小な透過を除去',select('cut',{0:'そのまま',7:'α 7 未満',16:'α 16 未満',32:'α 32 未満'},S.cut,'シートの透過しきい値'))+
        '<div class="col-list">'+btn('sequence','upload','PNG連番を読み込む','class="outline full"','シート・連番PNGを開く')+
        btn('faceCheck','view','通常顔と別表情を比較','class="outline full"','顔グラの差分検査')+
        btn('transport','open','バトル用JSONを読み込む','class="outline full"','バトル用JSONを開く')+
        (Link.hosted?btn('shared','open','保管庫のミラの作画を開く','class="outline full"','ミラの共通原画を読込'):'')+
        btn('inputZip','box','複数のバトル用JSONの入ったZIPを開く','class="outline full"','戦闘作画ZIPを開く')+'</div>'+
        hint('現在の角度と動作へ登録します。透過シート1枚または同じ寸法のPNG '+n+'枚を選択。1方向につき1組です。'),
        '<span class="count">'+S.p.angle+'°</span>');
    const slots=section('原画と差し替え部品',
        row('取り付け先',select('slot',M.slots,S.slot,'取り付け先'))+
        (S.slot==='head'?row('表情',select('partExpr',{...M.expressions,auto:'共通'},S.partExpr,'頭部の表情')):'')+
        (partData?'<div class="part-image"><img alt="選択中のPNG" src="data:image/png;base64,'+partData.png+'"><div><span class="badge">'+M.dirs[+partId().split('/')[1]]+'</span><p class="hint" id="part-meta"></p></div></div>'+
          range('part.x','左右',partData.x,-300,300,'px')+range('part.y','上下',partData.y,-300,300,'px')+
          range('part.size','大きさ',partData.size,1,300,'%')+range('part.rotation','回転',partData.rotation,-180,180,'°')+
          range('part.opacity','不透明度',partData.opacity*100,0,100,'%')+
          (S.slot==='reference'?sw('reference','原画を重ねて表示',S.reference):''):'')+
        '<div class="actions">'+btn('part','upload','PNGを読み込む','class="outline small"',partData?'PNGを変更':'PNGを開く')+(partData?btn('removePart','delete','部品を外す','class="outline small"','外す'):'')+'</div>'+
        hint(S.slot==='reference'?'原画は比較専用です。出力には含めません。ミラの基準原画はファイルの照合値を確認します。':S.slot==='weapon'?'握りを中央、切っ先を右にした部品を読み込みます。':'透明背景の部品を選んでください。中心が取付点です。')+
        (a.id==='mira'&&S.slot==='reference'&&(root.VALDIA_EXAMPLES?.face||root.VALDIA_FRONT)?btn('master','view','正面の基準原画を表示','class="full subtle"','正面原画と比較'):''),
        '<span class="count">'+Object.keys(a.parts).length+'点</span>');
    const views=section('向き見本',
      (canView(a)&&S.p.role!=='horse'?btn('views','angles','設定画の8方向を見る','class="full outline gold"','8方向を見る'):'')+
      btn('importViews','upload','4列×2行の8方向の透過PNGを開く','class="full outline pose-link"','8方向のシートを開く')+
      hint('正面から右回りに45度刻みで、4列×2行。選択中の人物だけに登録します。'));
    return sequence+views+slots;
  }
  function renderPanel(reset=false){
    const el=$('panel'),before=el.scrollTop;
    if(S.panel==='look')el.innerHTML=actorControls();
    else if(S.panel==='art')el.innerHTML=artistPanel();
    else if(painted())el.innerHTML=frameControls();
    else el.innerHTML=anglePanel()+cueControls()+facePanel()+currentKeys()+
      (S.p.role!=='foot'&&!painted()?mountPanel():'')+
      section('再生設定',row('コマ数',num('frames',clip().frames,2,M.maxFrames,1,'コマ数'))+row('全体を均等に','<div class="flex">'+num('ms',clip().ms,40,3000,1,'1コマの時間')+'<small>ms</small></div>')+row('キーの補間',select('ease',{smooth:'滑らか',linear:'直線',step:'保持'},clip().ease,'補間'))+btn('time','clock','再生設定','class="subtle full"','時間と命中を編集'));
    el.scrollTop=reset?0:before;
    if($('part-meta')&&part()){
      const png=part().png,slot=S.slot,target=$('part-meta'),img=V.images.get(png);
      const info=I.referenceInfo(img);
      target.textContent=img.width+' × '+img.height+(info.clear?'　透過あり':'　透過なし');
      if(S.p.current==='mira'&&slot==='reference')I.checkMaster(png).then(s=>{target.textContent+='　'+s;}).catch(()=>{});
    }
    renderFace();
  }
  function renderFace(){
    const el=$('face-view');if(!el)return;
    const z=pose();const c=el.getContext('2d');c.clearRect(0,0,el.width,el.height);
    V.portrait(c,z,{angle:18});
    $('expression-current').textContent=(painted()?'骨格の表情　':'表示中　')+M.expressions[z.b.expr];
  }
  function renderTimeline(){
    const c=clip();
    $('frames').innerHTML=I.range(S.p).map(i=>'<button class="frame" data-cmd="seek" data-id="'+i+'" title="'+(i+1)+'コマ目" aria-label="'+(i+1)+'コマ目">'+
        '<span>'+pad(i+1)+'</span><canvas width="288" height="192"></canvas><b>'+(c.keys[i]?.base?'<i class="keydot base-dot"></i>':c.keys[i]?'<i class="keydot"></i>':'')+(c.impact===i?'<i class="impact"></i>':'')+'</b>'+(c.times?'<small>'+c.times[i]+' ms</small>':'')+'</button>').join('');
    $('track').style.minWidth=Math.max(1,c.frames*(media.matches?49:54))+'px';
    $('total').textContent=pad(c.frames);
    $('legend').innerHTML=(painted()?'':'<span><i></i>キー</span>')+(S.p.action==='compose'?'<span><i class="base-dot"></i>ポーズ</span>':'')+(c.impact!=null?'<span><i class="hit"></i>命中</span>':'');
    $('duration').textContent=c.times?'個別タイミング':c.ms+' ms / コマ';
    renderThumbs();
    lastPainted=-1;syncFrame(false);
  }
  function renderThumbs(){
    $$('.frame canvas',$('frames')).forEach((cv,i)=>thumb(cv,pose(i)));
  }
  function laterThumbs(){clearTimeout(thumbTimer);thumbTimer=setTimeout(renderThumbs,145)}
  function syncFrame(scroll=false) {
    const i=index(),el=$('frames').children[i];
    if(!el)return;
    if(lastPainted!==i) {
      lastPainted=i;
      $('counter').textContent=pad(i+1);
      $$('.frame',$('frames')).forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
      const key=document.querySelector('[data-cmd=key].timeline-key')||document.querySelector('.timeline [data-cmd=key]');
      key.setAttribute('aria-pressed',!!clip().keys[i]);
      key.innerHTML=icon(clip().keys[i]?'keyOn':'key')+'<span>キー</span>';
      if($('current-key-number'))$('current-key-number').textContent=pad(i+1)+' f';
      if(scroll){
        const box=$('track-box');
        if(el.offsetLeft<box.scrollLeft||el.offsetLeft+el.offsetWidth>box.scrollLeft+box.clientWidth)
          box.scrollLeft=el.offsetLeft-el.clientWidth/3;
      }
      if(S.playing)updateInputs(pose(i));
      renderFace();
    }
    $('playhead').style.left=(el.offsetLeft+el.offsetWidth*(S.playing?S.frame%1:.5))+'px';
    $('time-label').textContent=(M.elapsed(clip(),S.frame)/1000).toFixed(2)+' / '+(M.elapsed(clip(),clip().frames)/1000).toFixed(2)+' s';
  }
  function refresh(reset=false){
    S.frame=M.clamp(S.frame,0,M.last(S.p));M.clip(S.p);
    const list=$('left').querySelector('.motion-list'),y=list?.scrollTop||0;
    renderLeft();tabBar();renderMode();renderPanel(reset);renderTimeline();historyUI();
    if(Link.connected){
      const btn=$('to-battle'),pose=Link.targetPose(S.p);
      const label=pose==='sheathe'?'納刀':M.purpose[pose];
      btn.disabled=S.p.current!==Link.actor||S.p.role==='horse';
      btn.querySelector('span').textContent=pose===spec().pose?'バトルに反映':label+'に反映';
      btn.title=btn.disabled?'元タブの人物を選び、徒歩か騎乗にしてください。':active().name+'の'+label+'に反映';
      btn.setAttribute('aria-label',btn.title);
    }
    $('left').querySelector('.motion-list').scrollTop=reset?0:y;
    resizeStage();draw();
  }
  function resizeStage(){
    const dpr=Math.min(window.devicePixelRatio||1,2.4);
    const width=stage.clientWidth,height=stage.clientHeight;
    if(width<1||height<1)return;
    if(stage.width!==Math.round(width*dpr)||stage.height!==Math.round(height*dpr)){
      stage.width=Math.round(width*dpr);stage.height=Math.round(height*dpr);
    }
    const factor=Math.min((width-6)/768,(height-8)/512)*S.zoom;
    S.camera={width,height,dpr,factor,x:width/2+S.pan[0]-384*factor,y:height/2+S.pan[1]-256*factor};
    syncFrame(false);
  }
  function background() {
    const {width:w,height:h,dpr,factor:k,x,y}=S.camera;
    const horizon=y+460*k;
    const key=[w,h,dpr,S.grid,S.back,horizon,x,k].join('/');
    if(key===backKey)return;
    backKey=key;cache.width=stage.width;cache.height=stage.height;
    const c=cache.getContext('2d');c.scale(dpr,dpr);
    const light=S.back==='light',check=S.back==='check';
    if(check)V.checker(c,w,h);
    else {
      const g=c.createRadialGradient(w*.5,h*.46,4,w*.51,h*.46,Math.max(w*.66,h*.78));
      const colors=light?['#ebedf3','#dfe3e9','#a0aabb']:S.back==='black'?['#181b21','#14171d','#0d0f15']:['#484e58','#323843','#1e232d'];
      colors.forEach((v,i)=>g.addColorStop(i*.5,v));c.fillStyle=g;c.fillRect(0,0,w,h);
      const floor=c.createLinearGradient(0,horizon-26,0,h);
      floor.addColorStop(0,'#18182200');floor.addColorStop(1,'#0808112e');
      c.fillStyle=floor;c.fillRect(0,horizon-26,w,Math.max(0,h-horizon+26));
    }
    if(S.grid&&!check) {
      for(let i=-24;i<=24;i++){
        c.lineWidth=.7;
        c.strokeStyle=(light?'#3b4c65':'#dde9ff')+(i%4===0?'16':'0b');
        const vx=x+k*(384+i*48),vy=y+k*(460-i*48);
        c.beginPath();c.moveTo(vx,0);c.lineTo(vx,h);c.moveTo(0,vy);c.lineTo(w,vy);c.stroke();
      }
      const line=c.createLinearGradient(0,0,w,0);line.addColorStop(0,'#b4bed621');line.addColorStop(.5,light?'#31374868':'#dce4ff5c');line.addColorStop(1,'#b4bed621');
      c.strokeStyle=line;c.lineWidth=1;c.beginPath();c.moveTo(0,horizon);c.lineTo(w,horizon);c.stroke();
      c.strokeStyle=light?'#21304850':'#bdc6db4a';
      c.setLineDash([3,6]);c.beginPath();c.moveTo(x+384*k,horizon-3);c.lineTo(x+384*k,0);c.stroke();c.setLineDash([]);
      for(let i=-15;i<=15;i++){
        const px=x+(384+i*48)*k;
        c.beginPath();c.moveTo(px,horizon-3);c.lineTo(px,horizon+3);c.stroke();
      }
    }
  }
  function poseLayer(z,alpha=1){
    const c=spriteLayer.getContext('2d');
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,spriteLayer.width,spriteLayer.height);
    c.scale(2,2); c.imageSmoothingQuality='high';
    V.scene(c,z);ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(spriteLayer,0,0,768,512);ctx.restore();
  }
  function drawPaths(z){
    const all=I.range(S.p).map(i=>pose(i));
    const tracks=[];
    if(S.p.role!=='horse'&&z.a.weapon!=='none'){
      tracks.push([all.map(v=>v.screen(R.project(v.weapon.axe?.contact??v.weapon.tip,-v.yaw))),'#eab767']);
    }
    if(z.horse){
      for(let i=0;i<4;i++)tracks.push([all.map(v=>v.screen(v.horse.legs[i].toe)),i%2?'#ff9074':'#92cbf6']);
    } else if(!tracks.length){
      tracks.push([all.map(v=>v.screen(v.arms.R.wrist)),'#eab767']);
    }
    for(const [pts,col] of tracks){
      ctx.save();ctx.beginPath();ctx.lineWidth=1.5/S.camera.factor;ctx.strokeStyle=col;
      pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.setLineDash([4,4]);ctx.stroke();
      for(const [x,y] of pts){ctx.beginPath();ctx.arc(x,y,2.5/S.camera.factor,0,tau);ctx.fillStyle=col;ctx.fill();}
      ctx.restore();
    }
  }
  function draw(){
    if(!S.camera)return;
    const {x,y,dpr,factor:k}=S.camera,z=pose();lastPoseForHit=z;
    background();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(cache,0,0);
    ctx.setTransform(dpr*k,0,0,dpr*k,x*dpr,y*dpr);
    const artNow=painted(),feet=artNow&&!S.bones?[]:V.contacts(z),shadow=artNow||feet.some(q=>q.on);
    if(S.back!=='check'){
      const cx=z.origin[0]+(artNow?0:z.P(z.body)[0]*z.worldScale*.53);
      ctx.save();ctx.translate(cx,461);ctx.scale(z.horse?1.43:1,.116);
      const g=ctx.createRadialGradient(0,0,5,0,0,132);
      g.addColorStop(0,shadow?'#07081186':'#07081154');g.addColorStop(.63,'#07090f36');g.addColorStop(1,'#08090e00');
      ctx.fillStyle=g;ctx.fillRect(-133,-133,266,266);ctx.restore();
    }
    if(S.onion){
      const n=clip().frames;
      for(const delta of [-1,1]){
        const i=index()+delta;
        if(!spec().loop&&(i<0||i>=n))continue;
        poseLayer(pose((i+n)%n),.225);
      }
    }
    if(artNow&&currentArt()?.blade)poseLayer(z);
    else V.scene(ctx,z);
    if(S.reference)V.reference(ctx,z);
    if(S.viewOverlay!=null&&viewsFor(active())?.[S.viewOverlay]){
      let row=viewsFor(active())[S.viewOverlay];
      // Keep the reference upright on the ground. Measure once in neutral
      // stance so that crouching never shortens the overlay.
      if(!active().views&&S.p.role==='foot'){
        const marks=M.viewMarks[active().id];
        const scale=341*z.worldScale/(marks[1]-marks[0]);
        row={...row,scale,y:z.origin[1]-256-(marks[S.viewOverlay+1]+1-256)*scale};
      }
      ctx.save();ctx.globalAlpha=.38;ctx.translate(z.origin[0]-384,0);V.art(ctx,row);ctx.restore();
    }
    if(S.path)drawPaths(z);
    if(S.ground&&S.bones)V.guides(ctx,z,k);
    if(S.bones){ctx.save();if(artNow)ctx.globalAlpha=.54;V.skeleton(ctx,z,{zoom:k,active:S.active});ctx.restore();}
    if(S.bladePick?.length){
      const [x,y]=V.originalToScreen(currentArt(),...S.bladePick[0]);
      ctx.beginPath();ctx.arc(x,y,5/k,0,tau);ctx.fillStyle='#ffd383';ctx.fill();
    }
    const n=artNow?V.activeSheet(z)?.native:null;
    const info=S.ground?'<strong>'+(n?n.width+' × '+n.height:'768 × 512')+'</strong>'+(artNow?'<span class="foot-chip on"><i></i>'+M.atMs(z.c,index())+' ms'+(S.bones?'　参考':'')+'</span>':'')+feet.map(q=>'<span class="foot-chip '+(q.on?'on':'')+'"><i></i>'+q.name+'</span>').join(''):'';
    if(info!==S.footHTML){$('foot-status').innerHTML=info;S.footHTML=info}
    syncFrame(S.playing);
  }
  function stop(snap=true,rebuild=true) {
    if(!S.playing)return;
    S.playing=false;cancelAnimationFrame(raf);
    if(snap)S.frame=index();
    document.querySelector('[data-cmd=play]').innerHTML=icon('play');
    if(rebuild)renderPanel();draw();
  }
  function play(){
    if(S.playing){stop();return;}
    finishEdit();S.bladePick=null;renderMode();
    if(index()===M.last(S.p))S.frame=0;
    S.playing=true;S.clock=performance.now();
    document.querySelector('[data-cmd=play]').innerHTML=icon('pause');
    const tick=now=>{
      if(!S.playing)return;
      const c=clip();
      const dt=Math.max(0,now-S.clock); S.clock=now;
      const elapsed=M.elapsed(c,S.frame)+dt*S.speed,duration=M.elapsed(c,c.frames);
      if(elapsed>=duration&&!S.repeat){S.frame=c.frames-1;stop();return;}
      S.frame=M.positionAt(c,elapsed%duration);
      draw();raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
  }
  function seek(i,full=true){
    stop();S.bladePick=null;S.frame=M.clamp(i,0,M.last(S.p));
    if(full){renderMode();renderPanel();}
    syncFrame(true);draw();
  }
  function switchTo(id,role,action,keepAngle=false){
    stop();S.bladePick=null;S.active='';S.bones=false;S.reference=false;
    S.zoom=1;S.pan=[0,0];S.group='body';S.slot='reference';S.partExpr='auto';S.viewOverlay=null;
    const old=S.p.role;
    M.select(S.p,id,role,action);
    const first=Object.values(clip().sheets)[0];
    if(first&&clip().showArt)S.p.angle=first.angle;
    else if(!keepAngle)S.p.angle=role==='foot'?54:90;
    S.frame=clip().impact??(S.p.action==='gallop'?Math.round(clip().frames/3):0);
    S.cols=S.guideCols=clip().frames===6?2:clip().frames%4===0?4:3;
    if(media.matches)S.panel='library';
    queueSave();refresh(old!==role);
  }
  function setTab(id){
    S.panel=id;S.bladePick=null;
    tabBar();renderPanel(true);renderMode();draw();
  }
  function chooseActor(){
    dialog('actor','キャラクターを選択','<div class="options-grid">'+Object.values(S.p.cast).map(a=>pill('setActor',actorText(a),a.id===S.p.current,'data-id="'+esc(a.id)+'" class="choice"')).join('')+'</div>'+
      hint('初期の5人は設定に沿った武器で動きます。ミラとルーカス以外の外見も調整できる試案です。'),
      btn('add','plus','人物を複製','class="outline"','人物を複製'));
    actorThumbs(modal);
  }
  function newActor(){
    dialog('add','人物を複製',hint('体格・外見と動作の調整値を引き継ぎます。原画、部品、作画連番は引き継ぎません。')+
      row('人物ID','<input type="text" id="new-id" value="actor-'+(Object.keys(S.p.cast).length+1)+'" maxlength="47">')+
      row('名前','<input type="text" id="new-name" value="'+esc((active().name+' 複製').slice(0,36))+'" maxlength="36">')+
      row('兵科','<input type="text" id="new-job" value="'+esc(active().job)+'" maxlength="28">')+
      row('武器','<select id="new-weapon">'+opts(M.weapons,active().weapon)+'</select>')+hint('IDは半角英小文字から始まる英小文字・数字・ハイフン・下線です。'),
      btn('close',null,'キャンセル','','キャンセル')+btn('insert','plus','新規作成','class="primary"','作成'));
  }
  function saveActor(){
    const id=$('new-id').value.trim();
    if(!/^[a-z][a-z0-9_-]{0,46}$/.test(id)||id in S.p.cast)throw Error('別の人物IDを指定してください。');
    const a={...copy(active()),id,name:$('new-name').value.trim(),job:$('new-job').value.trim(),weapon:$('new-weapon').value,parts:{}};
    delete a.views;delete a.stills;
    a.outfit=M.outfitOf(active());a.shield=M.shieldOf(active());
    for(const c of Object.values(a.clips)){c.sheets={};c.showArt=false;}
    change(()=>{S.p.cast[id]=a;M.validate(S.p);S.p.current=id;},false);
    closeDialog();switchTo(id,S.p.role,S.p.action,true);setTab('look');
  }
  function viewDialog(){
    const views=viewsFor(active());if(!views)return;
    const i=S.viewOverlay??M.sector(S.p.angle);
    dialog('views','向き見本',
      '<div class="view-room"><div class="view-large"><canvas id="large-view" width="480" height="640"></canvas><strong id="view-label"></strong></div>'+
      '<div><div class="view-grid">'+M.dirs.map((label,i)=>pill('setView','<img alt="'+label+'" src="data:image/png;base64,'+
        views[i].png+'"><small>'+i*45+'°</small>',false,'data-id="'+i+'"')).join('')+'</div>'+
      hint('人物の外見を確認するための独立した作画見本です。選んだ方向を下絵に重ねても出力画像には入りません。')+'</div></div>',
      btn('overView','onion','重ね表示を切替','id="toggle-view" class="outline"','重ねる')+'<div class="grow"></div>'+
      btn('viewSave','pic','選んだ方向のPNG','class="outline"','1枚保存')+btn('quickExport','export','向き見本の透過と確認画像','class="primary" data-id="views"','8方向 ZIP'),true);
    showView(i);
  }
  function showView(i) {
    S.viewId=i;
    const cv=$('large-view'),c=cv.getContext('2d'),img=V.images.get(viewsFor(active())[i].png);
    const k=Math.min(cv.width/img.width,cv.height/img.height);
    c.clearRect(0,0,cv.width,cv.height);c.drawImage(img,(cv.width-k*img.width)/2,(cv.height-k*img.height)/2,k*img.width,k*img.height);
    $('view-label').textContent=M.dirs[i]+'　'+45*i+'°';
    $('toggle-view').textContent=S.viewOverlay===i?'重ねを解除':'重ねる';
    $$('[data-cmd=setView]').forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
  }
  function celBook(defaultShelf){
    stop();
    const a=active(),collections={};
    if(a.stills?.length)collections.stills={title:'保存した原画',items:a.stills};
    for(const [key,c] of Object.entries(a.clips)){
      const [role,action]=key.split('-');
      if(role!==S.p.role)continue;
      for(const [dir,s] of Object.entries(c.sheets)){
        const title=nameOf(action)+(Object.keys(c.sheets).length>1?' '+s.angle+'°':'');
        collections[key+'/'+dir]={title,items:s.frames.map((row,i)=>({row,title:title+' '+pad(i+1)}))};
      }
    }
    if(a.views&&S.p.role==='foot')collections.views={title:'向き見本',items:a.views.map((row,i)=>({row,title:M.dirs[i]}))};
    const key=defaultShelf&&collections[defaultShelf]?defaultShelf:collections.stills?'stills':M.clipId(S.p)+'/'+M.sector(S.p.angle);
    const labels=Object.fromEntries(Object.entries(collections).map(([k,v])=>[k,v.title+'　'+v.items.length+' 枚']));
    dialog('cels','原画帳',
      '<div class="pose-new"><input id="cel-name" maxlength="40" aria-label="原画名" value="'+esc(nameOf()+' '+pad(index()+1))+'">'+
      btn('rememberCel','plus','この原画を保存','class="outline"','この絵を保存')+'</div>'+
      hint('同じ人物のほかの動作からも絵を選べます。元の絵は残ります。異なる寸法を混ぜると、この連番は共通の768 × 512基準で書き出します。')+
      '<div class="push"><h3>選ぶ原画</h3><select id="cel-list" aria-label="原画帳の動作">'+opts(labels,key)+'</select></div><div class="sheetline pose-grid" id="cel-items"></div>',
      '<span>'+pad(index()+1)+' 枚目</span><select id="cel-target" aria-label="置き方"><option value="current">差し替え</option><option value="add">次に挿入</option></select><div class="grow"></div>'+btn('close',null,'閉じる','','閉じる'),true);
    function chooseCels(){
      const key=$('cel-list').value,items=collections[key].items;
      S.celItems=items;
      $('cel-items').innerHTML=items.map(({title},i)=>'<div class="pose-tile"><button data-cmd="putCel" data-id="'+i+'"><canvas width="360" height="240"></canvas><b>'+esc(title)+'</b></button>'+
        (key==='stills'?btn('dropCel','delete','原画帳から外す','class="pose-delete" data-id="'+i+'"'):'')+'</div>').join('');
      $$('#cel-items canvas').forEach((cv,i)=>{
        const c=cv.getContext('2d');c.scale(360/768,240/512);V.art(c,items[i].row);
      });
    }
    $('cel-list').onchange=chooseCels;chooseCels();
  }
  function applyCel(id){
    const row=copy(S.celItems[id].row),s=sheet(),img=V.images.get(row.png),n=s.native;
    const add=$('cel-target').value==='add';
    change(()=>{
      if(add)S.frame=M.editCel(S.p,index(),'repeat');
      if(n&&(n.width!==img.width||n.height!==img.height))delete s.native;
      s.frames[index()]=row;
    });
    closeDialog();syncFrame(true);
    note('原画を'+(add?'挿入':'変更')+'しました。');
  }
  function poseBook(){
    const q={...S.p,role:'foot',cast:{...S.p.cast,[S.p.current]:{...active(),clips:{}}}};
    const source=[['ready',0,'構え'],['slash',3,'予備動作'],['slash',6,'攻撃'],['slash',8,'振り抜き'],
      ['guard',5,'防御'],['dodge',4,'回避'],['hurt',2,'被弾'],['win',10,'勝鬨']];
    return [...(S.p.library||[]),...source.map(([action,frame,name])=>M.capturePose({...q,action},frame,name))];
  }
  function bookDialog(){
    stop();
    const composing=S.p.action==='compose',shelf=S.p.library||[],items=poseBook();
    const target={...S.p,action:'compose'},dest=M.clip(target),place=composing?index():0;
    const options=I.range(target).map(i=>'<option value="'+i+'" '+(place===i?'selected':'')+'>'+pad(i+1)+' コマ目'+(dest.keys[i]?'　上書き':'')+'</option>').join('');
    const tile=(item,i)=>'<div class="pose-tile"><button data-cmd="putPose" data-id="'+i+'" title="選択したコマに配置">'+
       '<canvas width="384" height="256"></canvas><b>'+esc(item.name)+'</b></button>'+
       (i<shelf.length?btn('deletePose','delete','ポーズ帳から外す','class="pose-delete" data-id="'+i+'"'):'')+'</div>';
    const add=composing?'':'<div class="pose-new"><input id="new-pose" maxlength="32" aria-label="ポーズ名" value="'+esc((active().name.split('・')[0]+' '+nameOf()+' '+pad(index()+1)).slice(0,32))+'">'+
      btn('keepPose','plus','骨格のポーズを保存','class="outline"','現在の姿勢を保存')+'</div>';
    dialog('book','ポーズ帳',add+
      hint('画像は保存せず、徒歩の骨格と表情を記録します。下で選ぶと、現在の人物の「自由演技」に配置します。')+
      (shelf.length?heading('保存した姿勢','<span class="count">'+shelf.length+' / 96</span>')+'<div class="sheetline pose-grid">'+items.slice(0,shelf.length).map(tile).join('')+'</div>':'')+
      heading('基本の姿勢')+'<div class="sheetline pose-grid">'+items.slice(shelf.length).map((v,i)=>tile(v,i+shelf.length)).join('')+'</div>',
      '<b>自由演技</b><select id="pose-dest" aria-label="配置するコマ">'+options+'</select><div class="grow"></div>'+btn('close',null,'閉じる','','閉じる'),true);
    $$('.pose-tile canvas',modal).forEach((cv,i)=>{
      const item=items[i],q=M.previewPose(S.p,item),z=R.solve(q,item.frame);
      const c=cv.getContext('2d');c.scale(.5,.5);V.scene(c,z,{art:false});
    });
  }
  function putPose(id){
    const base=poseBook()[id],dest=+$('pose-dest').value;
    closeDialog();
    change(()=>{
      M.select(S.p,S.p.current,'foot','compose');
      const c=clip();
      c.keys[dest]={base:copy(base)};
      S.frame=dest;c.showArt=false;
      S.panel='motion';S.group='body';S.reference=false;S.active='';
    });
    const row=$('left').querySelector('[data-id=compose]');
    if(row)row.scrollIntoView({block:'nearest'});
    renderPanel(true);syncFrame(true);
    note('自由演技の '+pad(dest+1)+' コマ目に「'+base.name+'」を置きました。');
  }
  function compareAngles(){
    dialog('angles','8方向の比較',hint('同じ時点の骨格を回して表示します。装備の持ち手は全方向で共通です。')+
      '<div class="sheetline">'+M.dirs.map((title,i)=>pill('angle','<canvas width="384" height="256"></canvas>'+title+'　'+i*45+'°',M.sector(S.p.angle)===i,'data-id="'+i*45+'" data-rig="yes"')).join('')+'</div>',
      btn('quickExport','export','8方向のPNG','data-id="angles" class="outline"','8方向PNGを保存'),true);
    $$('.sheetline canvas',modal).forEach((cv,i)=>{
      const c=cv.getContext('2d'),z=R.solve(S.p,index(),i*45);
      c.scale(.5,.5);V.scene(c,z,{art:false});
    });
  }
  function compareFaces(){
    const ids=Object.keys(M.expressions).slice(1);
    dialog('faces','表情の比較',hint('骨格描画の表情を選びます。「このコマから」を選ぶと、次の表情キーまで維持します。')+
      '<div class="sheetline faces">'+ids.map(id=>pill('emotion','<canvas width="200" height="200"></canvas>'+M.expressions[id],pose().b.expr===id,'data-id="'+id+'"')).join('')+'</div>',
      '<select id="face-target" aria-label="対象範囲"><option value="clip">動作全体</option><option value="frame">このコマから</option></select><div class="grow"></div>'+
      btn('faceCheck','view','表情の変化を照合','class="outline"','差分検査')+btn('quickExport','export','表情一覧','data-id="faces" class="outline"','一覧PNG'),true);
    $$('.sheetline canvas',modal).forEach((cv,i)=>{
      const z=pose();z.b.expr=ids[i];z.b.blink=0;
      V.portrait(cv.getContext('2d'),z,{angle:15*z.dir});
    });
  }
  function cueFrame(key){
    const f=S.p.action==='collapse'?M.fall:M.stow;
    const pos=S.p.action==='draw'?f.last-f[key]:f[key];
    return Math.round((clip().frames-1)*pos/f.last);
  }
  function cueControls(){
    const fall=S.p.action==='collapse',draw=S.p.action==='draw';
    if(!fall&&!draw&&S.p.action!=='sheathe')return '';
    const marks=fall?[['knee','膝をつく'],['weapon','武器落下'],['body','着地']]:
      draw?[['release','握る'],['seat','鍔を切る'],['mouth','抜き切る']]:
      [['mouth','剣先'],['seat','鍔'],['release','手を放す']];
    return section((fall?'倒れ込み':draw?'抜刀':'納刀')+'のタイミング',
      '<div class="segment">'+marks.map(([key,title])=>
        pill(fall?'fallMark':'bladeMark',title,index()===cueFrame(key),'data-id="'+key+'"')).join('')+'</div>'+
      row('選択中のコマ','<div class="flex">'+num('hold',M.atMs(clip(),index()),40,3000,1,'コマの表示時間')+'<small>ms</small></div>')+
      '<div class="segment holds">'+[42,84,126,168].map((v,i)=>pill('hold',(i+1)+'コマ',M.atMs(clip(),index())===v,'data-id="'+v+'"')).join('')+'</div>'+
      btn('time','clock','全コマの時間を調整','class="outline full"','タイミングを一覧で編集'));
  }
  function setHold(ms){
    change(()=>{
      const c=clip(),times=I.range(S.p).map(i=>M.atMs(c,i));
      times[index()]=ms;M.exposures(c,times);
    });
  }
  function timeDialog(){
    stop();
    const c=clip(),locked=Object.keys(c.sheets).length>0;
    S.time={...c,times:I.range(S.p).map(i=>M.atMs(c,i))};
    dialog('time','タイムシート',
      '<div class="exposure-total"><span id="exposure-total"></span><span id="exposure-pack"></span></div><div id="time-cels"></div>'+
      '<div class="actions exposure-presets">'+[['flat','一律に設定'],['hold','タメと決め'],['flow','流れる動き'],['restore','元に戻す']].map(([id,t])=>btn('timing',null,t,'class="outline small" data-id="'+id+'"',t)).join('')+'</div>'+
      hint('単位はms。1コマ打ちを約42msとして、長く見せる絵に時間を配分します。原画は補間しません。')+
      '<div class="timing-fields">'+row('枚数','<input type="number" id="time-count" value="'+c.frames+'" min="2" max="'+M.maxFrames+'" '+(locked?'disabled':'')+'>')+
      row('一律の時間','<div class="flex"><input type="number" id="time-ms" value="'+c.ms+'" min="40" max="3000">ms</div>')+
      row('命中・決め','<select id="time-hit"></select>')+
      row('骨格の補間','<select id="time-ease">'+opts({smooth:'滑らか',linear:'直線',step:'保持'},c.ease)+'</select>')+'</div>'+
      hint((locked?'枚数は調整パネルの複製・削除で変更します。':'2〜'+M.maxFrames+'枚。')+'表示時間は各40〜3000ms。バトル用JSONの命中処理はバトルエディタに従います。'),
      btn('close',null,'閉じる','','キャンセル')+btn('setTime','check','適用','class="primary"','適用'),true);
    $('time-count').oninput=()=>{
      const n=Number($('time-count').value);if(!Number.isInteger(n)||n<2||n>M.maxFrames)return;
      const old=S.time,scale=(old.frames-1)/(n-1);
      S.time={...old,frames:n,times:Array.from({length:n},(_,i)=>old.times[Math.round(i*scale)]),
        impact:old.impact==null?null:Math.round(old.impact/scale)};
      timeCels();
    };
    $('time-hit').onchange=()=>{S.time.impact=+$('time-hit').value<0?null:+$('time-hit').value;timeCels();};
    $('time-ms').onchange=()=>timingPreset('flat');
    $('time-cels').oninput=e=>{
      if(e.target.matches('input')){S.time.times[+e.target.dataset.cel]=+e.target.value;timeSummary();}
    };
    timeCels();
  }
  function timeCels(){
    const c=S.time;
    $('time-hit').innerHTML='<option value="-1">指定なし</option>'+c.times.map((_,i)=>'<option value="'+i+'" '+(c.impact===i?'selected':'')+'>'+(i+1)+' 枚目</option>').join('');
    $('time-cels').innerHTML=c.times.map((t,i)=>'<label class="cel-time '+(c.impact===i?'hit':'')+'"><b>'+pad(i+1)+(c.impact===i?'　決め':'')+'</b><canvas width="228" height="152"></canvas><input aria-label="'+(i+1)+'枚目の表示時間" data-cel="'+i+'" type="number" value="'+t+'" min="40" max="3000"><i></i></label>').join('');
    $$('#time-cels canvas').forEach((cv,i)=>thumb(cv,pose(i*(clip().frames-1)/(c.frames-1))));
    timeSummary();
  }
  function timeSummary(){
    const c=S.time;
    const valid=c.times.every(v=>Number.isInteger(v)&&v>=40&&v<=3000);
    $('exposure-total').textContent=c.frames+' 枚　'+(M.elapsed(c,c.frames)/1000).toFixed(3)+' 秒';
    const pack=valid&&M.bake(c);
    $('exposure-pack').textContent=!valid?'40〜3000 の整数で指定':pack.exact?'バトル用　'+pack.order.length+' 枚 × '+pack.ms+' ms':'バトル用　各コマの時間を保持';
    $$('#time-cels i').forEach((bar,i)=>{bar.style.width=M.clamp(c.times[i]*100/Math.max(...c.times,1),0,100)+'%';});
  }
  function timingPreset(id) {
    const c=S.time,hit=c.impact??Math.floor(c.frames/2);
    const ms=+$('time-ms').value;
    if(id==='flat'&&(!Number.isInteger(ms)||ms<40||ms>3000)){failed(Error('40〜3000msを指定してください。'));return;}
    c.times=c.times.map((old,i)=>{
      if(id==='flat')return ms;
      if(id==='restore')return M.atMs(clip(),Math.round(i*(clip().frames-1)/(c.frames-1)));
      if(id==='hold')return 42*(i===hit?4:i===hit-1||i===hit+1?1:i===0||i===c.frames-1?3:2);
      return 42*(i===0||i===c.frames-1?2:1);
    });
    $('dialog-error').hidden=true;timeCels();
  }
  function timeApply(){
    const n=+$('time-count').value,ease=$('time-ease').value;
    if(!Number.isInteger(n)||n<2||n>M.maxFrames)throw Error('枚数の範囲を確認してください。');
    change(()=>{
      if(clip().frames!==n)M.resize(S.p,n);
      M.exposures(clip(),S.time.times);
      Object.assign(clip(),{impact:S.time.impact,ease});
    });
    closeDialog();
  }
  async function replaceCel(file) {
    const s=sheet(),row=currentArt(),id=index(),png=await I.imageFile(file),img=V.images.get(png);
    const info=I.referenceInfo(img);
    if(!info.clear||!info.visible)throw Error('背景に透過があり、絵が見えるPNGを指定してください。');
    const n=s.native;
    if(n&&(img.width!==n.width||img.height!==n.height))throw Error('この動作には '+n.width+' × '+n.height+' のPNGを選んでください。');
    if(sheet()!==s||id!==index())throw Error('コマを選び直してください。');
    change(()=>{
      row.png=png;row.name=file.name.slice(0,240);
      delete row.blade;delete row.pins;
    });
    note(pad(id+1)+' 枚目を差し替えました。');
  }
  function help(){
    dialog('help','モーション工房の使い方','<div class="help">'+
      '<h3>1　動きを見る</h3><p>人物名でキャラクターを、左の一覧でモーションを選択します。小さい画面では「動作」を開きます。ルーカスを選ぶとセレナの襲歩を表示します。下の▶で再生。コマを選び、ピンチまたはホイールで拡大し、空白のドラッグで移動できます。</p>'+
      '<h3>2　ポーズをつくる</h3><p>「骨格」に切り替え、「関節」を押して点をドラッグします。赤は右、青は左です。頭や剣先、馬の首・尾も調整できます。正面から見た奥行きは「前後」の数値で変更します。コマごとに調整値が記録され、隣のキーへ補間されます。「キー」で現在の姿勢の調整値を固定できます。</p>'+
      '<h3>3　ポーズをつなぐ</h3><p>徒歩の動作中に「ポーズ帳」で好きな瞬間を保存します。配置先のコマを選び、姿勢を押すと「自由演技」に移ります。別のコマで次の姿勢を置いて再生してください。緑の印が姿勢、金の印が調整キーです。自由演技の用途によって出力先が変わります。</p>'+
      '<h3>4　作画を重ねる</h3><p>「作画」で部品PNGを角度ごとに設定するか、ガイド一式を保存して画像生成で描き起こし、透明なシートを読み込みます。作画連番は登録角度だけで表示します。原画と作画の差は関節・残像を重ねて確認できます。足の表示と軌跡は骨格の推定値です。</p>'+
      '<h3>5　保存と受け渡し</h3><p>「保存」は全人物と読み込んだ画像を含む編集用JSONです。ブラウザの自動保存は同じ端末・同じ場所に依存します。「書き出し」からバトル用JSONを保存し、既存のバトルエディタで人物・武器・動作を選んで読み込みます。工房用モーションでは画像IDを登録後に指定してください。</p>'+
      '<h3>ショートカット</h3><p><kbd>Space</kbd> 再生　<kbd>← →</kbd> コマ送り　<kbd>B</kbd> 関節　<kbd>O</kbd> 残像　<kbd>K</kbd> キー　<kbd>P</kbd> ポーズ帳　<kbd>F</kbd> 拡大　<kbd>0</kbd> 全体　<kbd>Ctrl / ⌘ S</kbd> 保存　<kbd>Ctrl / ⌘ Z</kbd> 戻す</p>'+
      '<p class="hint">興亡のヴァルディア　研究用 v1.0。作画は未採用の候補です。本編、正式画像、素材索引には書き込みません。</p></div>',
      (root.VALDIA_EXAMPLES?btn('reloadExamples','reset','初期の試作を開く','class="outline"','初期サンプル'):'')+btn('close',null,'閉じる','class="primary"','閉じる'));
  }
  const exportsMap={
    archive:['box','動作一式 ZIP','個別PNG・市松確認・JSON'],
    pack:['movie','バトル用 JSON','画像入り・端末の仮登録用'],
    current:['pic','現在のコマ PNG','透過・余白と足元を固定'],
    proof:['grid','市松確認 PNG','現在のコマ・非透過'],
    sheet:['layers','連番シート PNG','透過・左上から右へ'],
    apng:['play','アニメ PNG','透過・個別タイミングで再生'],
    motion:['file','工房モーション JSON','素材IDを後で割り当て'],
    angles:['angles','8方向 PNG','同じ骨格姿勢・透過'],
    faces:['person','表情一覧 PNG','骨格の頭部15種・透過'],
    guide:['paint','画像生成ガイド ZIP','骨格・姿勢・指示文・座標'],
    project:['save','制作データ JSON','全人物の編集データ']
  };
  function exportDialog(){
    const n=I.nativeSheet(S.p)?.native;
    dialog('export','書き出し',
      '<div class="push"><strong>'+esc(active().name)+'　'+esc(nameOf())+'</strong><span class="badge">'+(painted()?'作画連番':'骨格描画')+'</span></div>'+
      hint((painted()?'作画　':S.p.angle+'°　')+clip().frames+' 枚　'+M.elapsed(clip(),clip().frames)+' ms')+
      '<div class="options-grid">'+Object.entries(exportsMap).filter(([key])=>key!=='faces'||S.p.role!=='horse').map(([key,[ic,label,desc]])=>
        pill('format',icon(ic,20)+'<span><b>'+label+'</b><small>'+desc+'</small></span>',key==='archive','class="choice" data-id="'+key+'"')).join('')+'</div>'+
      '<div id="out-fields">'+row('大きさ','<select id="out-scale">'+(n?'<option value="native">原寸維持　'+n.width+' × '+n.height+'</option>':'')+'<option value="1">768 × 512</option><option value=".5">384 × 256</option><option value="1.5">1152 × 768</option></select>')+
      row('シートの列数','<input type="number" id="out-cols" value="'+Math.min(S.guideCols,clip().frames)+'" min="1" max="'+Math.min(clip().frames,5)+'">')+'</div>'+
      '<p class="hint" id="out-hint"></p>',
      btn('close',null,'キャンセル','','キャンセル')+btn('doExport','export','選択形式で書き出す','class="primary" id="do-export"','書き出す'));
    $('out-scale').onchange=()=>format(S.format);
    format('archive');
  }
  function format(id) {
    S.format=id;
    $$('[data-cmd=format]',modal).forEach(el=>el.setAttribute('aria-pressed',el.dataset.id===id));
    $('out-cols').closest('.field').hidden=!['sheet','archive','guide'].includes(id);
    $('out-scale').closest('.field').hidden=['project','guide','angles','faces'].includes(id);
    $('out-hint').textContent=({
      apng:'背景透過のAPNGです。ブラウザで開くとタイムシートどおりに繰り返し再生します。',
      guide:'原画は含めません。必要な画像は制作時に別途添付します。',
      motion:'現行の工房形式で出力します。画像本体は含まれません。',
      pack:'バトルエディタの「簡単モーション設定」で読み込みます。試作の搬送用です。',
      project:'登録した全画像と調整値を含みます。あとから「開く」で再編集できます。',
      angles:'現在のコマの骨格を8方向から表示します。作画連番の絵は使用しません。',
      faces:'順番は表情一覧と同じです。承認原画とは別の、作画用ガイドです。'
    })[id]||($('out-scale').value==='native'?'元の画像寸法と足元を維持します。位置や刀身を変更していない原画はPNGのデータも維持します。':'接地・骨格ガイドと背景は除外します。見切れる場合は動作全体を同じ倍率で縮小します。');
    if(clip().times&&['archive','pack'].includes(id)){
      $('out-hint').textContent+=' 各コマの長さはバトルエディタで再現されます。旧版では均等な長さになる場合があります。';
    }
  }
  async function exportTo(kind,settings={}) {
    stop();
    const go=$('do-export');
    if(go){go.disabled=true;go.textContent='作成中…'}
    try{
      const source=kind==='views'?{...S.p,cast:{...S.p.cast,[S.p.current]:{...active(),views:viewsFor(active())}}}:S.p;
      const file=await I.produce(source,kind,{frame:index(),cols:Math.min(S.guideCols,clip().frames),...settings,
        report:f=>{if(go)go.textContent='作成中 '+Math.round(100*f)+'%'}});
      I.download(file.blob,file.name);
      if(modal.open&&S.modal==='export')closeDialog();
      const scale=file.checks?.camera?.scale||1;
      note(file.name+(scale<1?'　全コマを '+Math.round(scale*100)+'% に調整':''));
    }finally{if(go){go.disabled=false;go.textContent='書き出す'}}
  }
  function showBackdrop(){
    const menu=$('floating-menu');
    menu.innerHTML=Object.entries({stage:['ステージ','#343a43'],light:['ライト','#c6cdd6'],black:['ダーク','#10141b'],check:['市松','repeating-conic-gradient(#888 0 25%,#ddd 0 50%) 50% / 10px 10px']}).map(([key,[label,col]])=>
      pill('background','<span class="swatch" style="background:'+col+'"></span>'+label,S.back===key,'data-id="'+key+'"')).join('')+
      sw('grid','グリッド',S.grid)+sw('ground','骨格の接地表示',S.ground);
    menu.hidden=false;
  }
  function promptText(){
    dialog('prompt','画像生成の指示案',hint('原画を添え、ガイドの姿勢と足元に合わせて作画します。人物に合わせて指示を編集できます。')+
      '<textarea id="prompt-txt" rows="14" style="width:100%">'+esc(I.directionText(S.p,Math.min(S.guideCols,clip().frames)))+'</textarea>',
      btn('copyText','copy','文をコピー','class="outline"','コピー')+btn('saveText','export','テキスト保存','class="primary"','指示を保存'));
  }
  function updateControl(name,v) {
    $$('[data-field="'+name+'"]',$('panel')).forEach(el=>{
      if(el!==document.activeElement)el.value=v;
      if(el.type==='range')el.style.setProperty('--fill',(v-Number(el.min))*100/(Number(el.max)-Number(el.min))+'%');
    });
  }
  function updateInputs(z) {
    if(S.panel==='art'||S.panel==='look')return;
    for(const item of $$('[data-channel]',$('panel'))){
      const k=item.dataset.channel;
      updateControl('key.'+k,Math.round(z.k[k]));
    }
    if(['collapse','sheathe','draw'].includes(S.p.action)){
      updateControl('hold',M.atMs(z.c,index()));
      $$('.holds [data-cmd=hold]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.id===M.atMs(z.c,index())));
      $$('[data-cmd=fallMark], [data-cmd=bladeMark]').forEach(el=>el.setAttribute('aria-pressed',index()===cueFrame(el.dataset.id)));
    }
    const row=V.sheetFrame(z);
    if(row&&z.c.showArt){
      const native=V.activeSheet(z)?.native;
      updateControl('frame.x',Math.round(row.x-(native?.x||0)));updateControl('frame.y',Math.round(row.y-(native?.y||0)));
      updateControl('hold',M.atMs(z.c,index()));
      if($('art-source'))$('art-source').textContent=row.name||'作画連番';
      $$('.holds [data-cmd=hold]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.id===M.atMs(z.c,index())));
      updateControl('frame.scale',Math.round(row.scale*100));
      if(row.blade){
        updateControl('blade.length',+row.blade.length.toFixed(1));
        updateControl('blade.radius',row.blade.radius);
      }
    }
    updateControl('faceKey',z.c.keys[index()]?.expr||'inherit');
    const button=$('key-toggle');
    if(button){const on=!!z.c.keys[index()];button.innerHTML=icon(on?'keyOn':'key')+(on?'キーを削除':'キーを追加');}
  }
  function startEdit(){
    if(!S.history){stop(true,false);S.history=snapshot();}
  }
  function finishEdit(){
    if(!S.history)return;
    try{
      M.validate(S.p);remember();queueSave();
      renderPanel();renderMode();renderTimeline();renderLeft();draw();
    }catch(error){
      S.p=S.history.p;S.history=null;refresh();failed(error);
    }
  }
  function field(target,complete=false){
    const name=target.dataset.field;if(!name)return;
    const [type,param]=name.split('.');
    const numeric=target.type==='number'||target.type==='range';
    if(numeric&&!target.value.length){if(complete)renderPanel();return;}
    let value=numeric?Number(target.value):target.value;
    if(numeric){
      if(!Number.isFinite(value))return;
      const step=+target.step||1;
      value=+M.clamp(Math.round(value/step)*step,+target.min,+target.max).toFixed(4);
    }
    if(type==='cols'||type==='guideCols'||type==='cut'){S[type]=+value;if(complete)renderPanel();return;}
    if(type==='slot'||type==='partExpr'){S[type]=value;renderPanel();return;}
    if(type==='hold'){if(complete)setHold(value);return;}
    if(type==='frames'||type==='ms'){
      if(!complete)return;
      if(value===clip()[type]&&!(type==='ms'&&clip().times)){renderPanel();return;}
      change(()=>{if(type==='frames')M.resize(S.p,value);else {clip().ms=value;delete clip().times;}});return;
    }
    if(type==='who'&&['name','job'].includes(param)&&!complete)return;
    startEdit();
    switch(type){
      case 'key':clip().showArt=false;M.stamp(S.p,index(),{[param]:value});break;
      case 'expr':clip().expr=value;clip().showArt=false;break;
      case 'faceKey':{
        clip().showArt=false;
        if(value==='inherit'){
          const key=clip().keys[index()];if(key){delete key.expr;if(!Object.keys(key).length)delete clip().keys[index()];}
        }else M.stamp(S.p,index(),{expr:value});
        break;
      }
      case 'ease':clip().ease=value;break;
      case 'outputPose':clip().outputPose=value;break;
      case 'who':{
        const a=active();
        if(param==='height')a.scale=value/M.heights.mira;
        else a[param]=['scale','width','flow','headSize'].includes(param)?value/100:typeof value==='string'?value.trim():value;
        if(param==='weapon'&&!M.accepts(S.p.action,value))M.select(S.p,S.p.current,S.p.role,S.p.action);
        clip().showArt=false;break;
      }
      case 'angle':{
        S.bladePick=null;S.p.angle=value;
        const text=target.closest('.slider')?.firstElementChild;
        if(text)text.textContent=M.dirs[M.sector(value)];
        $$('.angle-pad button').forEach((b,i)=>b.setAttribute('aria-pressed',M.sector(value)===i));
        break;
      }
      case 'part':if(part())part()[param]=param==='opacity'?value/100:value;break;
      case 'frame':if(currentArt())currentArt()[param]=param==='scale'?value/100:value+(sheet().native?.[param]||0);break;
      case 'blade':
        if(param==='length'){
          for(const row of sheet()?.frames||[])if(row.blade)row.blade.length=value;
        }else if(currentArt()?.blade)currentArt().blade[param]=value;
        break;
    }
    updateControl(name,value);
    draw();renderFace();
    if(complete)finishEdit();
    else laterThumbs();
  }
  function keyToggle(){
    change(()=>{
      const f=index();
      if(clip().keys[f])delete clip().keys[f];
      else {const {expr,...params}=M.read(S.p,f);M.stamp(S.p,f,params);}
    });
  }
  async function inputZip(file){
    const now=S.p,a=active(),packs={};
    let full;
    note('戦闘作画の連番を確認しています。');
    await root.ValdiaMedia.zipDrawings(file,async (data,img)=>{
      if(img&&a.id==='mira'){
        const png=await I.decodeFile(img);
        if(await I.checkMaster(png)==='全身 v041 一致')full=png;
      }
      if(!data)return;
      if(!Object.hasOwn(I.sourceActions,data.pose)||data.role&&data.role!=='foot')return;
      if(data.character&&data.character!==now.current)throw Error('別の人物の画像が含まれています。');
      if(packs[data.pose])throw Error('同じ動作が複数あります。JSONを個別に開いてください。');
      if(data.frames?.length<2)throw Error('画像は2枚以上必要です。');
      await I.checkPack(data);
      packs[data.pose]=data;
    });
    if(!Object.keys(packs).length)throw Error('対応する徒歩の戦闘作画JSONがありません。');
    if(S.p!==now||a!==active())throw Error('選択が変わりました。');
    const candidate=copy(S.p);
    I.sourceArt(candidate,{packs,full});
    await V.prepare(candidate);
    for(const data of Object.values(packs))for(const {pngBase64} of data.frames){
      const info=I.referenceInfo(V.images.get(pngBase64));
      if(!info.clear||!info.visible)throw Error('絵が空か透過がありません。');
    }
    change(()=>{
      S.p=candidate;S.frame=clip().impact??0;
      S.bones=false;S.reference=false;S.viewOverlay=null;S.zoom=1;S.pan=[0,0];
    });
    setTab('motion');
    note(Object.keys(packs).length+' 動作を読み込みました。元に戻す操作で取り消せます。');
  }
  async function openProject(file) {
    if(file.size>72*1024*1024)throw Error('制作データのサイズが大きすぎます。');
    let p;
    try{p=JSON.parse(await file.text())}catch{throw Error('JSONを開けません。')}
    if(p.schema==='valdia-battle-preview-frames')throw Error('バトル用JSONは「作画」タブから読み込んでください。');
    await V.prepare(p);
    change(()=>{S.p=p;S.frame=clip().impact??0;S.zoom=1;S.pan=[0,0];S.reference=false;S.bladePick=null;S.slot='reference';});
    note('制作データを開きました。');
  }
  async function sequence(files,transport=false) {
    if(transport&&files[0].size>23*1024*1024)throw Error('フレームJSONの上限を超えています。');
    const p=S.p,c=clip(),angle=p.angle,dir=M.sector(angle);
    const data=transport?JSON.parse(await files[0].text()):null;
    const incoming=transport?await I.readTransport(data,p):null;
    const frames=transport?incoming.frames:await I.importSequence(files,c.frames,Math.min(S.cols,c.frames),S.cut);
    if(p!==S.p||clip()!==c||angle!==p.angle)throw Error('選択が変わりました。もう一度読み込んでください。');
    for(const r of frames){
      const img=await V.load(r.png);
      if(!I.referenceInfo(img).clear)throw Error('透過のあるPNGを指定してください。');
    }
    change(()=>{
      if(transport){
        if(c.frames!==frames.length&&Object.keys(c.sheets).some(key=>+key!==dir))throw Error('他方向と枚数が異なります。先にコマ数をそろえてください。');
        I.addTransport(p,data);
      }else {c.sheets[dir]={angle,frames};c.showArt=true;}
      M.validate(p);S.frame=0;S.bones=false;S.reference=false;
    });
    setTab('motion');note('作画を '+frames.length+' コマ読み込みました。');
  }
  async function installPart(b64) {
    const slot=S.slot, original=slot==='reference',target=partId();
    const img=await V.load(b64);
    if(!original&&!I.referenceInfo(img).clear)throw Error('部品には透過PNGを指定してください。');
    change(()=>{
      active().parts[target]={png:b64,x:0,y:0,rotation:0,size:slot==='weapon'?200:100,opacity:original?.46:1};
      if(original) S.reference=true;
      else {
        clip().showArt=false;
        if(S.partExpr!=='auto'&&slot==='head')clip().expr=S.partExpr;
      }
      M.validate(S.p);
    });
    note('この人物の '+M.slots[slot]+' に設定しました。');
  }
  function zoomAt(amount,x,y){
    const cam=S.camera,old=S.zoom;
    S.zoom=M.clamp(amount,.5,4);
    S.pan=[(x??cam.width/2)-cam.width/2,(y??cam.height/2)-cam.height/2].map((v,i)=>v-(v-S.pan[i])*S.zoom/old);
    resizeStage();renderMode();draw();
  }
  function point(event) {
    const r=stage.getBoundingClientRect();
    return [event.clientX-r.left,event.clientY-r.top];
  }
  const toArt=v=>[(v[0]-S.camera.x)/S.camera.factor,(v[1]-S.camera.y)/S.camera.factor];
  function grab(pt) {
    if(!S.bones||!lastPoseForHit||painted())return null;
    const z=lastPoseForHit,raw=toArt(pt);
    const picks=Object.entries(z.handles).map(([key,v])=>{
      const u=z.screen(v);return [key,Math.hypot(u[0]-raw[0],u[1]-raw[1])*S.camera.factor];
    }).sort((a,b)=>a[1]-b[1]);
    return picks[0]?.[1]<17?picks[0][0]:null;
  }
  function dragHandle(event) {
    const pos=point(event),drag=S.drag;
    if(!drag)return;
    const x=pos[0]-drag.point[0],y=pos[1]-drag.point[1];
    if(drag.key==='place'){
      startEdit();
      const row=currentArt();
      row.x=M.clamp(drag.old[0]+Math.round(x/S.camera.factor),-300,300);
      row.y=M.clamp(drag.old[1]+Math.round(y/S.camera.factor),-300,300);
      updateInputs(pose());laterThumbs();draw();return;
    }
    if(!drag.key) {
      S.pan=[drag.pan[0]+x,drag.pan[1]+y];resizeStage();draw();return;
    }
    if(Math.hypot(x,y)<1&&!S.history)return;
    startEdit();
    const z=drag.pose, key=drag.key, k=z.k;
    const sx=x/(S.camera.factor*z.worldScale),sy=y/(S.camera.factor*z.worldScale);
    const side=sin(z.yaw),across=cos(z.yaw),dst=toArt(pos);
    const delta={};
    function rotation(origin) {
      const q=z.screen(origin),start=toArt(drag.point);
      const r=Math.atan2(dst[1]-q[1],dst[0]-q[0])-Math.atan2(start[1]-q[1],start[0]-q[0]);
      return Math.atan2(sin(r),cos(r))/D;
    }
    if(key==='r'||key==='l'){
      // Decompose a screen-space edit on the camera plane. Depth stays unchanged.
      delta[key+'y']=k[key+'y']+sy;delta[key+'x']=k[key+'x']+sx*across;delta[key+'z']=k[key+'z']+sx*side;
    }else if(key==='root'){delta.rootY=k.rootY+sy;delta.rootZ=k.rootZ+sx*z.dir;}
    else if(key==='lean'){delta.lean=k.lean+sx*.49*z.dir;delta.twist=k.twist+sy*.55;}
    else if(key==='head'){delta.head=k.head+sx*1.55;delta.nod=k.nod+sy*.85;}
    else if(key==='blade'){delta.blade=k.blade+rotation(z.weapon.hand)*z.dir;}
    else if(key==='neck')delta.neck=k.neck+rotation(z.horse.neck)*z.dir;
    else if(key==='poll')delta.poll=k.poll-rotation(z.horse.poll)*z.dir;
    else if(key==='tail')delta.tail=k.tail+rotation(z.horse.rump)*z.dir;
    else{
      const sideKey=key[0];delta[sideKey+'Lift']=k[sideKey+'Lift']-sy;
      delta[sideKey+'Foot']=k[sideKey+'Foot']+sx*z.dir;
    }
    for(const [id,n] of Object.entries(delta))delta[id]=Math.round(M.clamp(n,M.channels[id][1],M.channels[id][2]));
    clip().showArt=false;M.stamp(S.p,index(),delta);updateInputs(pose());laterThumbs();draw();
  }
  const fingers=new Map();
  let pinch=null;
  function pointerDown(event) {
    if(!S.ready||S.uploadBusy||event.button>0)return;
    stop();const pos=point(event);
    if(S.bladePick){
      const pt=V.originalToScreen(currentArt(),...toArt(pos),true);
      const image=V.images.get(currentArt().png);
      if(pt[0]<0||pt[1]<0||pt[0]>=image.width||pt[1]>=image.height){note('画像の範囲内を指定してください。',true);return;}
      S.bladePick.push(pt);
      if(S.bladePick.length===2){
        const [[x1,y1],[x2,y2]]=S.bladePick;S.bladePick=null;
        if(Math.hypot(x1-x2,y1-y2)<5){note('鍔と切っ先の間隔が短すぎます。',true);renderMode();draw();return;}
        const length=sheet().frames.find(row=>row.blade)?.blade.length??172.875465;
        change(()=>{currentArt().blade={x1,y1,x2,y2,radius:currentArt()?.blade?.radius??11,length};});
      }else{renderMode();draw();}
      return;
    }
    stage.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId,pos);
    if(fingers.size===2) {
      finishEdit();S.drag=null;
      const [a,b]=[...fingers.values()];
      pinch={start:Math.max(5,Math.hypot(a[0]-b[0],a[1]-b[1])),zoom:S.zoom};return;
    }
    if(S.place&&painted()){const row=currentArt();S.drag={key:'place',point:pos,old:[row.x,row.y]};return;}
    const key=grab(pos);
    S.drag={key,point:pos,pan:S.pan.slice(),pose:pose()};
    if(key) {
      S.active=key;S.group=({r:'right',blade:'right',l:'left',rLeg:'legs',lLeg:'legs',neck:'mount',poll:'mount',tail:'mount'})[key]||'body';
      if(painted()){clip().showArt=false;renderMode();renderTimeline();}
      setTab('motion');
    }
  }
  function pointerMove(event) {
    if(fingers.has(event.pointerId))fingers.set(event.pointerId,point(event));
    if(pinch&&fingers.size>=2){
      const [a,b]=[...fingers.values()];
      zoomAt(pinch.zoom*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.start,(a[0]+b[0])/2,(a[1]+b[1])/2);return;
    }
    if(S.drag&&fingers.has(event.pointerId))dragHandle(event);
    else stage.style.cursor=S.bladePick?'crosshair':grab(point(event))?'move':'grab';
  }
  function pointerUp(event) {
    fingers.delete(event.pointerId);if(fingers.size<2)pinch=null;
    if(!S.drag)return;
    S.drag=null;finishEdit();
  }
  async function command(cmd,id,el) {
    if(!S.ready||S.uploadBusy)return;
    if(S.bladePick&&!['minus','plus','fit','pickBlade'].includes(cmd)){S.bladePick=null;renderMode();}
    switch(cmd) {
      case 'toBattle': {
        stop();S.uploadBusy=true;
        try{note('表示している動作を検査中…');note(await Link.send(S.p,index()));}
        finally{S.uploadBusy=false;}
        break;
      }
      case 'shared':{
        stop();S.uploadBusy=true;
        try{
          const ready=await Link.shared(M.project());
          if(!confirm('ミラの同じ動作を保管庫の原画に戻しますか？　ほかの人物は残ります。'))break;
          change(()=>{
            S.p.cast.mira??=ready.cast.mira;
            Object.assign(S.p.cast.mira.clips,ready.cast.mira.clips);
            M.select(S.p,'mira','foot','slash');S.p.angle=ready.angle;S.frame=clip().impact??0;
          });
        }finally{S.uploadBusy=false;}
        break;
      }
      case 'faceCheck':await root.ValdiaFaceCheck.open(pose(),dialog,compareFaces);break;
      case 'help':help();break;
      case 'close':closeDialog();break;
      case 'actor':chooseActor();break;
      case 'setActor':{
        closeDialog();
        const role=id==='lucas'?'rider':'foot';
        switchTo(id,role,id==='lucas'?'gallop':'slash');break;
      }
      case 'motion':switchTo(S.p.current,S.p.role,id,true);break;
      case 'role':switchTo(S.p.current,id,id==='foot'?'slash':'gallop');break;
      case 'add':newActor();break;
      case 'insert':saveActor();break;
      case 'tab':setTab(id);break;
      case 'group':S.group=id;renderPanel();break;
      case 'rig':stop();clip().showArt=false;S.reference=false;refresh();queueSave();break;
      case 'artMode':{
        stop();
        const saved=sheet()||Object.values(clip().sheets)[0];
        if(saved){S.p.angle=saved.angle;clip().showArt=true;S.bones=false;S.reference=false;refresh();queueSave();}
        break;
      }
      case 'angle':{
        if(modal.open)closeDialog();
        change(()=>{S.p.angle=+id;if(el.dataset.rig)clip().showArt=false;if(el.dataset.art)clip().showArt=true;});
        break;
      }
      case 'angles':compareAngles();break;
      case 'faces':compareFaces();break;
      case 'depth':change(()=>{clip().depth=!clip().depth;clip().showArt=false;});break;
      case 'book':if(painted())celBook();else if(S.p.role==='foot')bookDialog();break;
      case 'views':await openViews();break;
      case 'setView':showView(+id);break;
      case 'overView':S.viewOverlay=S.viewOverlay===S.viewId?null:S.viewId;closeDialog();draw();note(S.viewOverlay==null?'向き見本を隠しました。':'見本を重ねました。「8方向」で解除できます。');break;
      case 'viewSave':I.download(new Blob([I.bytes(viewsFor(active())[S.viewId].png)],{type:'image/png'}),active().id+'-'+S.viewId*45+'deg.png');break;
      case 'importViews':chooseFile('image/png',false,async([f])=>{
        const list=await I.viewSheet(await I.imageFile(f),S.cut);
        change(()=>{active().views=list;});viewDialog();
      });break;
      case 'rememberCel':{
        const title=$('cel-name').value.trim();
        if(!title)throw Error('原画名を入力してください。');
        change(()=>{(active().stills||=[]).unshift({title,row:copy(currentArt())});});
        celBook('stills');break;
      }
      case 'dropCel':change(()=>{active().stills.splice(+id,1);});celBook('stills');break;
      case 'putCel':applyCel(+id);break;
      case 'keepPose':{
        const name=$('new-pose').value.trim();
        if(!name)throw Error('名前を入力してください。');
        const item=M.capturePose(S.p,index(),name);
        change(()=>{(S.p.library||=[]).unshift(item);});
        bookDialog();break;
      }
      case 'deletePose':{
        change(()=>{S.p.library.splice(+id,1);});
        bookDialog();break;
      }
      case 'putPose':putPose(+id);break;
      case 'emotion':{
        const target=$('face-target').value;closeDialog();
        change(()=>{clip().showArt=false;if(target==='frame')M.stamp(S.p,index(),{expr:id});else clip().expr=id;});
        break;
      }
      case 'bones':case 'path':case 'onion':case 'ground':case 'grid':case 'reference':case 'loop':{
        const key=cmd==='loop'?'repeat':cmd;
        S[key]=!S[key];renderMode();draw();
        if(['grid','ground'].includes(key))showBackdrop();
        if(key==='reference')renderPanel();
        break;
      }
      case 'visor':change(()=>{active().visor=!active().visor;clip().showArt=false;});break;
      case 'cape':change(()=>{active().cape=!active().cape;clip().showArt=false;});break;
      case 'background':S.back=id;$('floating-menu').hidden=true;draw();break;
      case 'backdrop':if($('floating-menu').hidden)showBackdrop();else $('floating-menu').hidden=true;break;
      case 'plus':zoomAt(S.zoom*1.2);break;
      case 'minus':zoomAt(S.zoom/1.2);break;
      case 'fit':S.pan=[0,0];S.zoom=1;resizeStage();renderMode();draw();break;
      case 'expand':document.body.classList.toggle('cinema');renderMode();resizeStage();draw();break;
      case 'play':play();break;
      case 'seek':seek(+id);break;
      case 'home':seek(0);break;
      case 'end':seek(M.last(S.p));break;
      case 'prev':seek((index()+clip().frames-1)%clip().frames);break;
      case 'next':seek((index()+1)%clip().frames);break;
      case 'time':timeDialog();break;
      case 'timing':timingPreset(id);break;
      case 'bladeMark':case 'fallMark':seek(cueFrame(id));break;
      case 'hold':setHold(+id);break;
      case 'cel':change(()=>{S.frame=M.editCel(S.p,index(),id);});syncFrame(true);break;
      case 'replaceCel':chooseFile('image/png',false,([file])=>replaceCel(file));break;
      case 'setTime':timeApply();break;
      case 'key':keyToggle();break;
      case 'copyPose':S.clipboard=M.read(S.p,index());renderPanel();note('現在の調整値と表情をコピーしました。');break;
      case 'pastePose':if(S.clipboard)change(()=>{clip().showArt=false;M.stamp(S.p,index(),S.clipboard)});break;
      case 'zero':change(()=>{
        const keys=clip().keys[index()];
        if(keys){for(const k of groups[S.group].slice(1))delete keys[k];if(!Object.keys(keys).length)delete clip().keys[index()];}
      });break;
      case 'undo':undo();break;
      case 'redo':undo(true);break;
      case 'save':await exportTo('project');break;
      case 'open':chooseFile('.json,application/json',false,([f])=>openProject(f));break;
      case 'sequence':chooseFile('image/png',true,files=>sequence(files));break;
      case 'inputZip':chooseFile('.zip,application/zip',false,([file])=>inputZip(file));break;
      case 'transport':chooseFile('.json,application/json',false,files=>sequence(files,true));break;
      case 'part':chooseFile('image/png',false,async ([f])=>installPart(await I.imageFile(f)));break;
      case 'master':await installPart(root.VALDIA_EXAMPLES?.face||root.VALDIA_FRONT);break;
      case 'removePart':change(()=>{delete active().parts[partId()];});break;
      case 'removeSheet':change(()=>{delete clip().sheets[id]});break;
      case 'alignFoot':{
        const row=currentArt(),img=V.images.get(row.png);
        const cv=V.canvas(img.width,img.height),c=cv.getContext('2d',{willReadFrequently:true});
        c.drawImage(img,0,0);
        const b=V.bounds(c,100);
        if(!b.count)throw Error('足元を検出できません。');
        const bottom=V.originalToScreen(row,0,b.bottom+1)[1];
        const newY=row.y+460-bottom;
        if(Math.abs(newY)>300)throw Error('倍率を下げてから合わせてください。');
        change(()=>{row.y=+newY.toFixed(3);});
        break;
      }
      case 'place':S.place=!S.place;renderPanel();break;
      case 'frameReset':change(()=>{const n=sheet().native;Object.assign(currentArt(),{x:n?.x||0,y:n?.y||0,scale:1})});break;
      case 'pickBlade':stop();S.bladePick=S.bladePick?null:[];renderMode();draw();break;
      case 'clearBlade':change(()=>{delete currentArt().blade;});break;
      case 'prompt':promptText();break;
      case 'copyText':{
        const el=$('prompt-txt');
        try{await navigator.clipboard.writeText(el.value);document.querySelector('[data-cmd=copyText]').textContent='コピー済み';}
        catch{el.focus();el.select();if(!document.execCommand('copy'))throw Error('文を選択しました。端末のコピー操作が使えます。');}
        break;
      }
      case 'saveText':I.download(new Blob([$('prompt-txt').value],{type:'text/plain;charset=utf-8'}),'作画指示.txt');break;
      case 'quickExport':await exportTo(id);break;
      case 'guide':await exportTo('guide');break;
      case 'export':exportDialog();break;
      case 'format':format(id);break;
      case 'doExport':{
        const cols=+$('out-cols').value;
        if(!Number.isInteger(cols)||cols<1||cols>Math.min(clip().frames,5))throw Error('シートの列数を確認してください。');
        await exportTo(S.format,{native:$('out-scale').value==='native',factor:+$('out-scale').value||1,cols});break;
      }
      case 'reloadExamples':{
        const p=await I.examples(M.project());
        closeDialog();change(()=>{S.p=p;S.frame=clip().impact??0;S.panel='motion';S.reference=false;S.viewOverlay=null;});
        break;
      }
    }
  }
  function dispatch(...args){command(...args).catch(failed)}
  function keyboard(e){
    if(!S.ready||modal.open||e.isComposing)return;
    if(e.key==='Escape'){
      if(S.bladePick){S.bladePick=null;renderMode();draw();}
      else if(!$('floating-menu').hidden)$('floating-menu').hidden=true;
      else if(document.body.classList.contains('cinema'))dispatch('expand');return;
    }
    if(e.target.matches('textarea,input,select,[contenteditable]'))return;
    let cmd;
    if(e.metaKey||e.ctrlKey)cmd=({s:'save',o:'open',z:e.shiftKey?'redo':'undo',y:'redo'})[e.key.toLowerCase()];
    else cmd=({' ':'play',arrowleft:'prev',arrowright:'next',home:'home',end:'end',b:'bones',o:'onion',k:'key',p:'book',f:'expand','0':'fit'})[e.key.toLowerCase()];
    if(cmd){e.preventDefault();if(!e.repeat||['prev','next'].includes(cmd))dispatch(cmd);}
  }
  function setup(){
    $$('[data-icon]').forEach(el=>{
      el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
      if(!el.textContent.trim())el.setAttribute('aria-label',el.title);
    });
    document.addEventListener('click',e=>{
      const el=e.target.closest('[data-cmd]');
      if(!e.target.closest('#floating-menu')&&el?.dataset.cmd!=='backdrop')$('floating-menu').hidden=true;
      if(!el||el.disabled)return;
      dispatch(el.dataset.cmd,el.dataset.id,el);
    });
    document.addEventListener('keydown',keyboard);
    modal.addEventListener('close',()=>{if(!modal.open){S.modal='';S.celItems=null;S.time=null;}});
    modal.addEventListener('click',event=>{if(event.target===modal&&event.clientX<modal.getBoundingClientRect().left)closeDialog()});
    $('panel').addEventListener('pointerdown',e=>{if(e.target.matches('input,select'))stop(true,false)});
    $('panel').addEventListener('input',e=>{
      if(e.target.tagName==='SELECT'||e.target.type==='number'||e.target.type==='text')return;
      try{field(e.target,false)}catch(error){failed(error)}
    });
    $('panel').addEventListener('change',e=>{try{field(e.target,true)}catch(error){failed(error)}});
    $('panel').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input[type=text],input[type=number]'))e.target.blur()});
    $('speed').onchange=()=>{S.speed=+$('speed').value};
    stage.addEventListener('pointerdown',pointerDown);
    stage.addEventListener('pointermove',pointerMove);
    stage.addEventListener('pointerup',pointerUp);stage.addEventListener('pointercancel',pointerUp);
    stage.addEventListener('wheel',e=>{
      if(!S.ready||e.ctrlKey&&Math.abs(e.deltaY)>60)return;
      e.preventDefault();zoomAt(S.zoom*Math.exp(-e.deltaY*.0017),...point(e));
    },{passive:false});
    let scrubbing=false;
    const track=$('track');
    function scrub(e){
      const r=track.getBoundingClientRect();
      seek(M.clamp(Math.floor((e.clientX-r.left)*clip().frames/r.width),0,clip().frames-1),false);
    }
    track.addEventListener('pointerdown',e=>{
      if(e.button||e.target.closest('.frame'))return;
      scrubbing=true;track.setPointerCapture(e.pointerId);scrub(e);
    });
    track.addEventListener('pointermove',e=>{if(scrubbing)scrub(e);});
    for(const key of ['pointerup','pointercancel'])track.addEventListener(key,()=>{if(scrubbing){scrubbing=false;renderPanel();renderMode();}});
    new ResizeObserver(()=>{if(S.ready){resizeStage();draw()}}).observe($('surface'));
    media.addEventListener('change',e=>{
      if(!e.matches&&S.panel==='library')S.panel='motion';
      tabBar();renderTimeline();renderPanel();
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();if(saveTimer)persist();}});
    window.addEventListener('pagehide',()=>{if(saveTimer)persist();});
  }
  async function init(){
    setup();
    const profiles=Link.hosted?V.loadProfiles().catch(()=>false):null;
    $('to-battle').hidden=!Link.connected;
    let saved;
    try{
      db=await dbOpen();saved=await restoreLocal();
      if(saved){await V.prepare(saved.p);S.p=saved.p;S.frame=Number.isInteger(saved.frame)?saved.frame:0;saveStatus('端末に保存済み');}
    }catch(error){
      if(saved){note('自動保存の復元に失敗しました。初期データで開きます。',true);saved=null;}
      db=null;saveStatus('ファイル保存のみ','failed');
    }
    if(!saved) {
      try{S.p=Link.hosted&&Link.actor!=='mira'?M.project():await Link.shared(M.project());}
      catch(error){S.p=M.project();note('作画の初期化に失敗したため骨格で開きます。'+error.message,true);}
      S.frame=clip().impact??0;
      if(db)saveStatus('端末に自動保存');
    }
    if(Link.connected){
      try{
        Link.locate(S.p);
        const pose=Link.targetPose(S.p);
        S.frame=pose==='sheathe'?Math.round(Link.stowPosition*(clip().frames-1)):
          pose==='defeat'?Math.round(Link.fallPosition*(clip().frames-1)):
          active().weapon==='bow'&&clip().impact!=null?Math.max(0,clip().impact-1):
          clip().impact??(['hit','evade','guard'].includes(pose)?Math.floor(clip().frames/2):0);
      }catch(e){note(e.message,true)}
    }
    if(media.matches)S.panel=Link.connected&&S.p.action==='sheathe'?'motion':'library';
    if(profiles&&await profiles===false)note('頭部の設定画を取得できなかったため、工房の顔で表示します。');
    S.ready=true;refresh();$('loading').hidden=true;
    document.body.dataset.ready='true';
  }
  init().catch(e=>{$('loading').textContent='読み込みエラー　'+e.message;console.error(e)});
})(globalThis);
