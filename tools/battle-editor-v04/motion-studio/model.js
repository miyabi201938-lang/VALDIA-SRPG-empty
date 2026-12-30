/* 興亡のヴァルディア｜戦闘演出エディタ内の作画・動作研究。 */
(function (root) {
  'use strict';
  const bridge = typeof module !== 'undefined' ? require('../../../tools/battle-editor-v04/speech-portraits.js') : root.ValdiaSpeechPortraits;
  const expressions = { auto:'動きに合わせる', ...bridge.labels };
  const maxFrames=(typeof module!=='undefined'?require('../frame-pack'):root.ValdiaPreviewFramePack)?.MAX??32;
  const purpose = {idle:'待機',ready:'構え',move:'移動',attack:'攻撃',followup:'追撃',critical:'必殺',hit:'被弾',evade:'回避',guard:'防御',defeat:'撃破',recover:'復帰'};
  const roles = { foot:'徒歩', rider:'騎乗', horse:'馬のみ' };
  const {heights,techniques}=typeof module!=='undefined'?require('../../character-graphics-editor/motion-model'):root.ValdiaMotionModel;
  const lance=Object.freeze({reach:364,butt:152,riderScale:.759});
  const bow=Object.freeze({arrow:158,brace:30,half:107,rest:10});
  // Weapon coordinates are relative to the centre of the clenched hand.
  // The cutting edge extends along the normal to the straight haft.
  const axe=Object.freeze({socket:101,edge:42,poll:13,butt:29,half:22,eye:10,palm:12.5});
  // Distances from guard to point, in the same units as the rig. The cavity
  // follows both bevels. Only the grip and crossguard remain outside the mouth.
  function edgedWeapon(reach,base,shoulder,point){
    const guard=14,blade=reach-guard,wall=2.1,clearance=.9,cap=6;
    const profile=(x,w)=>Object.freeze([x,w]);
    const edge=Object.freeze([profile(0,base),profile(blade-point,shoulder),profile(blade,0)]);
    const cavity=Object.freeze(edge.map(([x,w])=>profile(x,w+clearance)));
    const shell=Object.freeze([...cavity.map(([x,w])=>profile(x,w+wall)),profile(blade+cap,0)]);
    return Object.freeze({reach,guard,blade,point,edge,cavity,shell,length:blade+cap,cap});
  }
  // The painted Almerian longsword shows its full length in the extended
  // attack frame. Keep the same fit when other views foreshorten the blade.
  const blades=Object.freeze({
    sword:edgedWeapon(191,5.6,4.25,31),dagger:edgedWeapon(101,5.1,3.8,21),
    service:edgedWeapon(228,6,4.5,37)
  });
  const weapons = {sword:'片手剣', axe:'戦斧', spear:'槍', bow:'弓', dagger:'短剣', none:'素手'};
  const people = {
    mira:   ['ミラ・ローゼン','指揮官','sword','tail','#39252b','#584051','#ae142d','#efac3d','#ffc098',1,1],
    lucas:  ['ルーカス・リッター','騎兵','spear','short','#a16436','#75859f','#285182','#ecc782','#f9bb90',heights.lucas/heights.mira,1.03],
    gareth: ['ガレス・グランツ','重装兵','axe','beard','#48312d','#566174','#652931','#c89759','#c08b6d',heights.gareth/heights.mira,1.24],
    gina:   ['ジーナ・ヴォルフ','弓兵','bow','bob','#96482d','#818695','#495732','#d0ad67','#efb084',heights.gina/heights.mira,.92],
    felix:  ['フェリックス・アーレン','戦術兵','dagger','fringe','#273345','#505d74','#303956','#b9c9da','#f5c19b',heights.felix/heights.mira,.98]
  };
  const mantles={
    seventeenth:{name:'第17小隊 · 黒と深紅',outer:'#251e2a',lining:'#b71130',edge:'#eebb60'},
    personal:{name:'個別 · 鎧と軍装の色'}
  };
  // Old studio projects did not store a unit. Restrict the default to
  // the five original members; nobody inherits Mira's cape via guardModel.
  const mantleOf=a=>a.mantle??(Object.hasOwn(people,a.id)?'seventeenth':'personal');
  const hairstyles = {tail:'短い結び髪',short:'短髪',beard:'短髪と髭',long:'長い結び髪',bob:'肩までのショート',fringe:'流した前髪'};
  const outfits={plate:'全身鎧',archer:'弓兵の軽装',advisor:'軍師の長上着'};
  const outfitOf=a=>a.outfit??(a.id==='gina'?'archer':a.id==='felix'?'advisor':'plate');
  const shields={iron:'鉄の大盾',none:'なし'};
  const shieldOf=a=>a.shield??(a.id==='gareth'?'iron':'none');
  const headScale=a=>(a.headSize??1)*(a.id==='gareth'?1.02:a.id==='gina'?.95:a.id==='felix'?.98:1);
  // Native 384 × 512 cells. One crown-to-sole scale for all eight angles.
  const viewMarks={
    gareth:[14,486,486,485,485,490,488,488,491],
    lucas:[40,480,480,480,477,481,481,482,483],
    mira:[39,475,475,474,473,477,475,477,478],
    felix:[30,489,490,488,488,490,489,490,490],
    gina:[36,490,490,489,489,490,489,489,490]
  };
  const mountColors = {grey:'芦毛',bay:'鹿毛',black:'青毛',chestnut:'栗毛'};
  const make = (label,pose,frames,ms,loop=false,impact=null)=>({label,pose,frames,ms,loop,impact});
  // Key contacts of the one-shot collapse. Frame 0 is the frozen impact.
  const fall=Object.freeze({ms:90,last:15,knee:5,weapon:8,body:12});
  // Diagonal pairs landing as a riderless horse backs away, in fall frames.
  const retreatSteps=Object.freeze([3,6,10,14]);
  // First support on the right, braking step on the left. A short
  // trailing heel set-down completes the stance without a third stomp.
  const runIn=Object.freeze({push:.256,right:.39,drive:.57,left:.813,heel:.962});
  // Contact keys are in the authored 32-cel strip. Retiming a strip
  // preserves these marks in the same order (reversed when drawing).
  const stow=Object.freeze({last:31,ms:56,shortMs:49,brace:7,mouth:13,seat:23,release:25});
  // Animation timing belongs to the drawing. The battle score consumes
  // these same exposures and contact marks, even at a different speed.
  const specials=Object.fromEntries(Object.entries(techniques).map(([key,s])=>
    [key,{...s,pose:'attack',loop:false}]));
  const signature=(weapon,role)=>role==='rider'&&weapon==='spear'?'couch':role==='foot'?
    ({sword:'cleave',axe:'breaker',dagger:'lunge',bow:'snipe'})[weapon]:undefined;
  const accepts=(action,weapon)=>action==='snipe'?weapon==='bow':
    action==='sheathe'||action==='draw'?weapon==='sword'||weapon==='dagger':
    !Object.hasOwn(specials,action)||specials[action].weapon===weapon;
  const foot = {
    idle:make('待機','idle',12,145,true), ready:make('構え','ready',12,120,true),
    walk:make('歩行','move',12,90,true), run:make('疾走','move',12,50,true),
    slash:make('水平斬り','attack',12,64,false,6), snipe:make('狙撃・しゃがみ撃ち','attack',24,66,false,14),
    cleave:specials.cleave,breaker:specials.breaker,lunge:specials.lunge,
    thrust:make('追撃・刺突','followup',10,60,false,5),
    guard:make('防御','guard',10,75,false,3), dodge:make('回避','evade',10,63,false,3), hurt:make('被弾','hit',8,72),
    collapse:make('膝をつき倒れる','defeat',fall.last+1,fall.ms),
    recover:make('復帰','recover',10,84), win:make('勝鬨','ready',12,85),
    sheathe:make('納刀','recover',stow.last+1,stow.ms),
    draw:make('抜刀','ready',stow.last+1,stow.ms),
    compose:make('自由演技','attack',12,70)
  };
  const riding = {
    stand:make('駐立','idle',12,150,true), pace:make('常歩','move',16,74,true),
    trot:make('速歩','move',12,62,true), gallop:make('襲歩','move',12,46,true),
    charge:make('騎乗攻撃','attack',12,57,false,6),
    couch:specials.couch,
    collapse:make('落馬して倒れる','defeat',fall.last+1,fall.ms)
  };
  const actions = role=>role==='foot'?foot:role==='rider'?riding:horse;
  const horse = Object.fromEntries(Object.entries(riding).filter(([k])=>!['charge','couch','collapse'].includes(k)));
  const label = (action,weapon,role)=> role==='rider'&&action==='collapse'?riding.collapse.label:action==='slash' ? ({spear:'突き',axe:'振り下ろし',bow:'射撃',dagger:'斬り払い',none:'打撃'}[weapon]||'水平斬り')
    : action==='thrust' && ['bow','axe','none'].includes(weapon) ? '追撃' : (foot[action]||riding[action]).label;
  const channels = {
    rootZ:['重心の前後',-85,85,''], rootY:['腰の上下',-50,75,''], lean:['上体の傾き',-38,38,'°'], twist:['肩の回旋',-52,52,'°'],
    head:['顔の向き',-70,70,'°'], nod:['顎の角度',-32,32,'°'],
    rz:['右手の前後',-155,155,''], ry:['右手の上下',-150,150,''], rx:['右手の左右',-85,85,''], blade:['武器の角度',-180,180,'°'],
    lz:['左手の前後',-155,155,''], ly:['左手の上下',-150,150,''], lx:['左手の左右',-85,85,''],
    rFoot:['右足の前後',-110,110,''], rLift:['右足の高さ',0,132,''], lFoot:['左足の前後',-110,110,''], lLift:['左足の高さ',0,132,''],
    wind:['なびき',-75,95,'%'], neck:['馬の首',-24,24,'°'], poll:['馬の鼻先',-22,22,'°'], tail:['尾の角度',-40,40,'°']
  };
  const dirs = ['正面','右斜め','右側面','右後方','背面','左後方','左側面','左斜め'];
  const slots = {reference:'基準原画',head:'頭部',chest:'胸当て',shoulderR:'右肩板',shoulderL:'左肩板',weapon:'武器と握り手',horseHead:'馬の頭部'};
  const clamp = (x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const wrap = x=>(x%1+1)%1;
  const sector = angle=>Math.round(wrap(angle/360)*8)%8;
  function character(id) {
    const [name, job, weapon, style,hair,metal,cloth,gold,skin,scale,width]=people[id];
    return {id,name,job,weapon,style,hair,metal,cloth,gold,skin,scale,width,flow:1,cape:true,
      mantle:'seventeenth',horse:'grey',lead:'R',clips:{},parts:{}};
  }
  // Keep the anonymous opponent separate from named characters and their artwork.
  function guardModel(id,name,weapon) {
    const type=weapon==='cavalry'?'spear':weapon==='unarmed'?'none':weapon;
    return {...character('gareth'),id,name:name?.trim().slice(0,36)||'衛兵',job:'試写用',
      weapon:Object.hasOwn(weapons,type)?type:'sword',visor:true,mantle:'personal',
      scale:1.04,width:1.11,metal:'#566077',cloth:'#792334',gold:'#c89151'};
  }
  function project() {
    const cast=Object.fromEntries(Object.keys(people).map(k=>[k,character(k)]));
    return {schema:'valdia-motion-studio',version:1,cast,current:'mira',role:'foot',action:'slash',angle:63};
  }
  const who = p=>p.cast[p.current];
  function spec(p){
    const s=actions(p.role)[p.action];
    // Authored clips keep their own exposure. New dagger clips follow the
    // same shorter slide as the sound cues and the end of a battle.
    if((p.action==='draw'||p.action==='sheathe')&&who(p).weapon==='dagger')return {...s,ms:stow.shortMs};
    if(p.action!=='compose')return s;
    const pose=who(p).clips['foot-compose']?.outputPose||s.pose;
    return {...s,pose,loop:['idle','move','ready'].includes(pose)};
  }
  const clipId = p=>p.role+'-'+p.action;
  function newClip(s){
    return {frames:s.frames, ms:s.ms, ease:'smooth', expr:'auto', impact:s.impact,
      keys:{}, sheets:{}, showArt:true};
  }
  function clip(p) { return who(p).clips[clipId(p)] ||= newClip(spec(p)); }
  const last = p=>clip(p).frames-1;
  const period = p=>last(p)+(spec(p).loop?1:0);
  const phase = (p,f)=>clamp(f/period(p));
  const withKeys = c=>Object.keys(c.keys).map(Number).sort((a,b)=>a-b);
  function read(p,f) {
    const c=clip(p), loop=spec(p).loop, end=period(p);
    f=clamp(f,0,end);
    const ids=withKeys(c);
    const values=Object.fromEntries(Object.keys(channels).map(k=>[k,0]));
    values.expr=c.expr;
    let prev=ids.filter(i=>i<=f&&c.keys[i].expr).pop();
    if(prev==null&&loop) prev=ids.filter(i=>c.keys[i].expr).pop();
    if(prev!=null)values.expr=c.keys[prev].expr;
    const active=new Set(ids.flatMap(i=>Object.keys(c.keys[i])));
    active.delete('expr');active.delete('base');
    for(const param of active){
      const keys=ids.filter(i=>Object.hasOwn(c.keys[i],param));
      // Missing end points are neutral. Keep the first edited frame continuous across a loop.
      if(keys[0]!==0)keys.unshift(0);
      if(keys.at(-1)!==end)keys.push(end);
      const val=i=>c.keys[loop&&i===end?0:i]?.[param]??0;
      const j=Math.max(1,keys.findIndex(i=>i>=f));
      const a=keys[j-1],b=keys[j],t=clamp((f-a)/(b-a));
      const k=c.ease==='step'?+(t>=1):c.ease==='linear'?t:t*t*(3-2*t);
      values[param]=val(a)+(val(b)-val(a))*k;
    }
    return values;
  }
  // Bookmarks store a source action and a resolved set of local offsets.
  // They have no dependency on a future version of the source clip or its PNGs.
  function capturePose(p,f,name){
    if(p.role!=='foot'||p.action==='compose')throw Error('徒歩の基本動作からポーズを選んでください。');
    const {frames,impact}=clip(p);
    return {name,actor:p.current,action:p.action,frame:f,frames,impact,values:read(p,f)};
  }
  function previewPose(p,item){
    const clip={...newClip(foot[item.action]),frames:item.frames,impact:item.impact,
      keys:{[item.frame]:item.values},showArt:false};
    const actor={...who(p),clips:{['foot-'+item.action]:clip}};
    return {...p,role:'foot',action:item.action,cast:{...p.cast,[p.current]:actor}};
  }
  function bracket(p,f){
    const c=clip(p),ids=withKeys(c).filter(i=>c.keys[i].base),loop=spec(p).loop;
    if(!ids.length)return null;
    const first=ids[0],last=ids.at(-1);
    let from=ids.filter(i=>i<=f).pop(),to=ids.find(i=>i>f);
    if(from==null)from=loop?last-c.frames:first;
    if(to==null)to=loop?first+c.frames:last;
    const t=from===to?0:clamp((f-from)/(to-from));
    const u=c.ease==='step'?0:c.ease==='linear'?t:t*t*(3-2*t);
    const get=i=>c.keys[(i+c.frames)%c.frames].base;
    return {from:get(from),to:get(to),u};
  }
  function stamp(p,f,props) {const c=clip(p); c.keys[f]={...c.keys[f],...props};}
  function resize(p,n) {
    if(!Number.isInteger(n)||n<2||n>maxFrames)throw Error('コマ数は2〜'+maxFrames+'です。');
    const c=clip(p), scale=(n-1)/(c.frames-1);
    const map=i=>Math.round(i*scale);
    const keys={};
    for(const i of withKeys(c)) {
      if(keys[map(i)]) throw Error('キーが同じコマに重なります。先に不要なキーを削除してください。');
      keys[map(i)]={...c.keys[i]};
    }
    if(Object.keys(c.sheets).length>0)throw Error('作画連番があるため、コマ数は固定です。先に連番を外してください。');
    if(c.impact!==null)c.impact=map(c.impact);
    if(c.times)c.times=Array.from({length:n},(_,j)=>c.times[Math.round(j/scale)]);
    c.frames=n; c.keys=keys;
  }
  // The editor and the studio use the same display copy. Leave the original
  // drawings, authored contact marks and other characters' timing alone.
  function presentationMotion(m) {
    if(m.impactFrameId||m.frames.length!==6)return m;
    const index={attack:2,followup:3,guard:2,evade:3}[m.pose];
    if(index==null||m.id!=='mira-mobile-infantry-sword-'+m.pose+'-20261226')return m;
    // The attack is scored at 45% of 540 ms. Hold the wind-up to that
    // instant and pay it back during the follow-through, keeping 540 ms.
    const frames=m.pose==='attack'&&m.frames.every(f=>f.ms===90)?
      m.frames.map((f,i)=>({...f,ms:[105,138,72,85,79,61][i]})):m.frames;
    return {...m,frames,impactFrameId:frames[index].id};
  }
  function atMs(c,i){return c.times?.[i]??c.ms;}
  function elapsed(c,f){
    const stop=clamp(f,0,c.frames),n=Math.floor(stop);
    if(!c.times)return stop*c.ms;
    let ms=0;
    for(let i=0;i<n;i++)ms+=c.times[i];
    return ms+(stop-n)*atMs(c,n);
  }
  function positionAt(c,ms){
    if(ms<=0)return 0;
    if(!c.times)return clamp(ms/c.ms,0,c.frames);
    for(let i=0;i<c.frames;i++){
      if(ms<c.times[i])return i+ms/c.times[i];
      ms-=c.times[i];
    }
    return c.frames;
  }
  function exposures(c,times){
    if(times.length!==c.frames||times.some(x=>!Number.isInteger(x)||x<40||x>3000))
      throw Error('1枚の表示時間は40〜3000msです。');
    if(times.every(x=>x===times[0])){c.ms=times[0];delete c.times;}
    else c.times=times.slice();
  }
  // Retime a cel without resampling drawings. Exact repeats for frame-pack v1
  // are selected only where both the frame limit and minimum hold permit.
  function bake(c,limit=maxFrames){
    const original=Array.from({length:c.frames},(_,i)=>i),times=original.map(i=>atMs(c,i));
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    const step=times.reduce(gcd),count=elapsed(c,c.frames)/step;
    const exact=step>=40&&count<=limit;
    const order=exact?original.flatMap(i=>Array(times[i]/step).fill(i)):original;
    return {order,ms:exact?step:Math.round(elapsed(c,c.frames)/c.frames),exact};
  }
  // Keep exposures, author marks, optional rig keys and every direction together.
  function editCel(p,i,cmd) {
    const c=clip(p),n=c.frames;
    if(!Number.isInteger(i)||i<0||i>=n)throw Error('コマを選んでください。');
    const order=Array.from({length:n},(_,j)=>j);
    let dest=i;
    if(cmd==='repeat'){
      if(n>=maxFrames)throw Error('1動作につき'+maxFrames+'枚までです。');
      order.splice(i+1,0,i);dest++;
    }else if(cmd==='remove'){
      if(n<=2)throw Error('2枚以上残してください。');
      order.splice(i,1);dest=Math.min(i,n-2);
    }else if(cmd==='before'||cmd==='after'){
      dest=i+(cmd==='before'?-1:1);
      if(dest<0||dest>=n)return i;
      [order[i],order[dest]]=[order[dest],order[i]];
    }else throw Error('コマ編集の指定が不正です。');
    const keys={};
    order.forEach((old,j)=>{if(c.keys[old])keys[j]=structuredClone(c.keys[old]);});
    for(const s of Object.values(c.sheets)){
      const frames=s.frames;
      s.frames=order.map(j=>{const row=frames[j];return {...row,...(row.blade?{blade:{...row.blade}}:{}),
        ...(row.pins?{pins:structuredClone(row.pins)}:{})};});
    }
    if(c.impact!==null){const hit=order.indexOf(c.impact);c.impact=hit===-1?null:hit;}
    if(c.times)c.times=order.map(j=>c.times[j]);
    c.frames=order.length;c.keys=keys;
    return dest;
  }
  function select(p,id,role,action) {
    if(!Object.hasOwn(p.cast,id)||!Object.hasOwn(roles,role))throw Error('対象が不正です');
    p.current=id;p.role=role;
    p.action=!accepts(action,who(p).weapon)?(role==='foot'?'slash':role==='rider'?'charge':'gallop'):
      Object.hasOwn(actions(role),action)?action:role==='foot'?'ready':'gallop';
    clip(p);
  }
  const need=(ok,label)=>{if(!ok) throw Error('制作データを確認してください（'+label+'）')};
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const num=(x,a,b,i=false)=>Number.isFinite(x)&&x>=a&&x<=b&&(!i||Number.isInteger(x));
  const one=(o,v)=>typeof v==='string'&&Object.hasOwn(o,v);
  const checkText=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
  function validate(p) {
    need(object(p)&&p.schema==='valdia-motion-studio'&&p.version===1,'形式');
    need(object(p.cast)&&Object.keys(p.cast).length<=40&&one(p.cast,p.current)&&one(roles,p.role)&&
      one(actions(p.role),p.action)&&num(p.angle,0,360),'選択');
    need(Object.keys(people).every(k=>Object.hasOwn(p.cast,k)),'初期メンバー');
    function checkPose(item){
      need(object(item)&&checkText(item.name,32)&&one(p.cast,item.actor)&&one(foot,item.action)&&
        item.action!=='compose'&&num(item.frames,2,maxFrames,true)&&num(item.frame,0,item.frames-1,true)&&
        (item.impact===null||num(item.impact,0,item.frames-1,true))&&object(item.values)&&one(expressions,item.values.expr),'ポーズ帳');
      for(const [k,v] of Object.entries(item.values)){
        if(k!=='expr')need(one(channels,k)&&num(v,channels[k][1],channels[k][2]),'ポーズ帳の関節');
      }
    }
    if(p.library!==undefined){
      need(Array.isArray(p.library)&&p.library.length<=96,'ポーズ帳の件数');
      p.library.forEach(checkPose);
    }
    let bytes=0, pixels=0;
    function checkPng(s) {
      need(typeof s==='string'&&s.length<=12*1024*1024&&s.length%4===0&&/^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(s),'PNG');
      const h=Uint8Array.from(atob(s.slice(0,32)),c=>c.charCodeAt(0));
      need(h.length>=24&&String.fromCharCode(...h.slice(12,16))==='IHDR','PNGヘッダ');
      const view=new DataView(h.buffer),w=view.getUint32(16),ht=view.getUint32(20);
      need(w>0&&ht>0&&w<=4096&&ht<=4096,'PNG寸法');
      bytes+=s.length; pixels+=w*ht;
      need(bytes<66*1024*1024&&pixels<=72*1024*1024,'画像合計容量');
      return [w,ht];
    }
    function checkRow(r,sheet={}){
            need(object(r)&&num(r.x,-300,300)&&num(r.y,-300,300)&&num(r.scale,.25,3),'作画位置');
            const [w,h]=checkPng(r.png);
            if(sheet.native)need(w===sheet.native.width&&h===sheet.native.height,'原画寸法');
            if(r.name!==undefined)need(checkText(r.name,240),'原画名');
            if(r.pins!==undefined){
              need(object(r.pins),'作画点');
              for(const [key,v] of Object.entries(r.pins))need(['eye','hand','tip','footR','footL','seat'].includes(key)&&
                Array.isArray(v)&&v.length===2&&num(v[0],0,w)&&num(v[1],0,h),'作画点の座標');
            }
            if(Object.hasOwn(r,'blade')){
              const b=r.blade;
              need(object(b)&&num(b.radius,2,32)&&num(b.length,40,280)&&
                num(b.x1,0,w)&&num(b.y1,0,h)&&num(b.x2,0,w)&&num(b.y2,0,h)&&
                Math.hypot(b.x1-b.x2,b.y1-b.y2)>=5,'刀身の固定');
            }
    }
    for(const [id,a] of Object.entries(p.cast)) {
      need(/^[a-z][a-z0-9_-]{0,46}$/.test(id)&&!Object.hasOwn(Object.prototype,id)&&
        object(a)&&a.id===id&&checkText(a.name,36)&&checkText(a.job,28),'人物');
      need(one(weapons,a.weapon)&&one(hairstyles,a.style)&&one(mountColors,a.horse)&&['R','L'].includes(a.lead),'装備');
      need(['hair','metal','cloth','gold','skin'].every(k=>typeof a[k]==='string'&&/^#[\da-f]{6}$/i.test(a[k])),'色');
      need(num(a.scale,.8,1.2)&&num(a.width,.75,1.35)&&num(a.flow,0,1.8)&&typeof a.cape==='boolean','体格');
      need(a.visor===undefined||typeof a.visor==='boolean','兜');
      need(a.mantle===undefined||one(mantles,a.mantle),'部隊のマント');
      need(a.outfit===undefined||one(outfits,a.outfit),'軍装');
      need(a.shield===undefined||one(shields,a.shield),'盾');
      need(a.headSize===undefined||num(a.headSize,.85,1.15),'顔の大きさ');
      need(object(a.parts)&&object(a.clips),'素材');
      if(a.views!==undefined){
        need(Array.isArray(a.views)&&a.views.length===8,'向き見本');
        for(const r of a.views)checkRow(r);
      }
      if(a.stills!==undefined){
        need(Array.isArray(a.stills)&&a.stills.length<=64,'原画帳');
        for(const it of a.stills){need(object(it)&&checkText(it.title,40),'原画名');checkRow(it.row);}
      }
      for(const [key,b] of Object.entries(a.parts)){
        const [slot,dir,exp]=key.split('/');
        need(one(slots,slot)&&/^[0-7]$/.test(dir)&&one(expressions,exp)&&key===slot+'/'+dir+'/'+exp&&object(b),'部品キー');
        need(num(b.x,-300,300)&&num(b.y,-300,300)&&num(b.size,1,300)&&num(b.rotation,-180,180)&&num(b.opacity,0,1),'部品位置');
        checkPng(b.png);
      }
      for(const [name,c] of Object.entries(a.clips)){
        const [role,action]=name.split('-');
        need(one(roles,role)&&one(actions(role),action)&&name===role+'-'+action&&object(c),'動作');
        need(num(c.frames,2,maxFrames,true)&&num(c.ms,40,3000,true)&&['smooth','linear','step'].includes(c.ease)&&
          one(expressions,c.expr)&&(c.impact===null||num(c.impact,0,c.frames-1,true))&&typeof c.showArt==='boolean','時間');
        need(object(c.keys)&&object(c.sheets),'コマ');
        if(c.times!==undefined)need(Array.isArray(c.times)&&c.times.length===c.frames&&c.times.every(t=>num(t,40,3000,true)),'表示時間');
        if(c.outputPose!==undefined)need(action==='compose'&&one(purpose,c.outputPose),'出力動作');
        if(c.depth!==undefined)need(typeof c.depth==='boolean','武器の奥行き');
        for(const [i,row] of Object.entries(c.keys)){
          need(num(+i,0,c.frames-1,true)&&String(+i)===i&&object(row),'キー');
          for(const [k,v] of Object.entries(row)){
            if(k==='base'){
              need(action==='compose','基準ポーズ');
              checkPose(v);continue;
            }
            need(k==='expr'?one(expressions,v):(one(channels,k)&&num(v,channels[k][1],channels[k][2])),'関節');
          }
        }
        for(const [dir,sheet] of Object.entries(c.sheets)){
          need(/^[0-7]$/.test(dir)&&object(sheet)&&Array.isArray(sheet.frames)&&sheet.frames.length===c.frames&&
            num(sheet.angle,0,360)&&sector(sheet.angle)===Number(dir),'作画連番');
          if(sheet.native!==undefined){
            const n=sheet.native;
            need(object(n)&&num(n.width,1,4096,true)&&num(n.height,1,4096,true)&&num(n.anchorX,0,1)&&num(n.anchorY,0,1)
              &&num(n.x,-300,300)&&num(n.y,-300,300)&&['left','right'].includes(n.facing),'原寸情報');
          }
          for(const r of sheet.frames)checkRow(r,sheet);
        }
      }
    }
    return p;
  }
  const api={presentationMotion,fall,retreatSteps,guardModel,atMs,elapsed,positionAt,exposures,bake,editCel,purpose,capturePose,previewPose,bracket,people,roles,channels,expressions,weapons,hairstyles,mountColors,actions,dirs,slots,project,who,spec,label,clip,clipId,last,phase,period,select,read,stamp,withKeys,resize,validate,wrap,clamp,sector};
  Object.assign(api,{maxFrames,specials,signature,accepts,mantles,mantleOf,heights,lance,axe,bow,blades,runIn,stow,outfits,outfitOf,shields,shieldOf,headScale,viewMarks});
  if(typeof module!=='undefined')module.exports=api;
  root.ValdiaModel=api;
})(globalThis);
