/* 共通保管庫から原画を読み、同じサイトのバトルエディタへ試作だけ返す。 */
(function(root){
  'use strict';
  const M=root.ValdiaModel,I=root.ValdiaIO,V=root.ValdiaRender;
  const S=root.ValdiaMotionStorage,Pack=root.ValdiaPreviewFramePack;
  const params=new URLSearchParams(location.search);
  const connected=location.origin!=='null'&&params.get('from')==='battle'&&!!window.opener;
  const actor=connected?params.get('actor'):'mira';
  const side=params.get('side')==='enemy'?'enemy':'ally';
  const hosted=typeof root.VALDIA_EXAMPLES==='undefined'&&/^https?:$/.test(location.protocol);
  const base=hosted?new URL('../../../',document.baseURI):null;
  const channel='valdia-studio-preview-v1';
  async function shared(p) {
    if(!hosted)return I.examples(p);
    const fetcher=(url,opt)=>fetch(new URL(url.slice(S.base.length),base),opt);
    const catalog=await S.fetchCatalog(fetcher);
    const selected=S.asLibrary(catalog.shared,catalog.images,false).motions.filter(m=>
      m.character==='mira'&&m.classId==='mobile-infantry'&&m.weapon==='sword'&&
      Object.hasOwn(I.sourceActions,m.pose)&&m.frames.length>=2&&m.frames.length<=M.maxFrames).map(M.presentationMotion);
    if(!selected.length)throw Error('共通庫に使用可能な機動歩兵の原画がありません。');
    const packs={},cache=new Map();
    async function png(asset) {
      const url=new URL(asset.path.split('/').map(encodeURIComponent).join('/'),base);
      if(url.origin!==location.origin)throw Error('画像の参照先を確認してください。');
      const response=await fetch(url);if(!response.ok)throw Error('共通画像を開けません。');
      const raw=await response.blob(),data=await I.imageFile(raw);
      const img=await V.load(data);
      if(img.width!==asset.width||img.height!==asset.height)throw Error('共通画像の寸法が一致しません。');
      return data;
    }
    for(const m of selected){
      if(packs[m.pose])continue;
      const frames=await Promise.all(m.frames.map(async(f,i)=>{
        const asset=catalog.images.get(f.assetId);
        if(!asset||asset.character!==m.character||!asset.hasAlpha)throw Error('人物または透過画像の照合に失敗しました。');
        if(!cache.has(asset.path))cache.set(asset.path,png(asset));
        return {name:m.name+'_'+String(i+1).padStart(2,'0')+'.png',pngBase64:await cache.get(asset.path)};
      }));
      packs[m.pose]={schema:Pack.SCHEMA,version:1,pose:m.pose,facing:m.facing,frameMs:m.frames[0].ms,
        anchorX:m.anchorX,anchorY:m.anchorY,frames};
    }
    M.select(p,'mira','foot','slash');
    I.sourceArt(p,{packs});
    for(const m of selected){
      const c=p.cast.mira.clips['foot-'+I.sourceActions[m.pose]];
      if(!c||m.frames.length!==c.frames)continue;
      M.exposures(c,m.frames.map(f=>f.ms));
      if(m.impactFrameId)c.impact=m.frames.findIndex(f=>f.id===m.impactFrameId);
    }
    return V.prepare(M.validate(p));
  }
  const riding=params.get('role')==='rider';
  const request=params.get('action');
  const fallPosition=M.clamp((Number(params.get('fall'))||0)/M.fall.last);
  const stowPosition=M.clamp((Number(params.get('stow'))||0)/M.stow.last);
  function linkedAction(){
    if(!riding&&request==='sheathe'&&['mira','felix'].includes(actor))return 'sheathe';
    if(request==='defeat')return 'collapse';
    const key=params.get('technique');
    if(Object.hasOwn(M.specials,key)&&Object.hasOwn(M.actions(riding?'rider':'foot'),key))return key;
    if(riding)return request==='move'?'gallop':request==='idle'?'stand':'charge';
    if(params.get('shooting')==='snipe'&&params.get('weapon')==='bow')return 'snipe';
    return Object.hasOwn(I.sourceActions,request)?I.sourceActions[request]:'slash';
  }
  function targetPose(p){
    if(p.action==='sheathe'&&p.role==='foot'&&['mira','felix'].includes(p.current))return 'sheathe';
    const own=M.spec(p).pose;
    if(p.role!==(riding?'rider':'foot')||p.action!==linkedAction())return own;
    return ['critical','followup','defeat'].includes(request)?request:own;
  }
  function locate(p) {
    if(!connected)return;
    if(!Object.hasOwn(p.cast,actor)){
      if(!/^[a-z][a-z0-9_-]{0,46}$/.test(actor)||Object.hasOwn(Object.prototype,actor)||Object.keys(p.cast).length>=40)
        throw Error('人物IDまたは人数の上限を確認してください。');
      const name=new URLSearchParams(location.hash.slice(1)).get('name');
      p.cast[actor]=M.guardModel(actor,name,params.get('weapon'));
      const role=root.ValdiaOpponents?.roleFor(params.get('class'),params.get('nation'),params.get('rank'));
      if(role&&side==='enemy'&&root.ValdiaOpponents.generic(actor)){
        root.ValdiaOpponents.dress(p.cast[actor],role);
        p.cast[actor].scale=1;
        if(name)p.cast[actor].name=name.slice(0,36);
      }
    }
    M.select(p,actor,riding?'rider':'foot',linkedAction());
    const first=Object.values(M.clip(p).sheets)[0];
    p.angle=first?.angle??(side==='enemy'?302:riding||request==='sheathe'||request==='defeat'||p.action==='snipe'||Object.hasOwn(M.specials,p.action)?67:64);
  }
  async function send(p,frame){
    if(!connected||!window.opener||window.opener.closed)throw Error('元の画面を開き直すか、書き出しから「バトル用JSON」をお使いください。');
    if(p.current!==actor)throw Error('バトル画面で選んだ人物と異なります。同じ人物の作画を選んでください。');
    if(p.role==='horse')throw Error('馬のみの研究用です。騎兵を反映するには「騎乗」を選択してください。');
    const {blob}=await I.produce(p,'pack',{direct:true,targetPose:targetPose(p)});
    const ticket=crypto.randomUUID();
    return new Promise((resolve,reject)=>{
      const finish=()=>{clearTimeout(timer);window.removeEventListener('message',result)};
      function result(e){
        if(e.origin!==location.origin||e.source!==window.opener||e.data?.type!==channel+'-result'||e.data.ticket!==ticket)return;
        finish();if(e.data.ok)resolve(e.data.message);else reject(Error(e.data.message));
      }
      window.addEventListener('message',result);
      const timer=setTimeout(()=>{finish();reject(Error('応答がありません。元のタブの確認画面をご覧ください。'))},90000);
      const fall=p.action==='collapse'?Math.round(frame*M.fall.last/Math.max(1,M.last(p))):null;
      const stow=p.action==='sheathe'?M.clamp(Math.round(frame),0,M.last(p)):null;
      window.opener.postMessage({type:channel,ticket,actor,side,blob,fall,stow},location.origin);
    });
  }
  root.ValdiaStudioLink={shared,connected,locate,send,hosted,actor,targetPose,side,fallPosition,stowPosition};
})(globalThis);
