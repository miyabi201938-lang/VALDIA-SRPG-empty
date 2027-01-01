/* Side-by-side inspection of the studio's foot rig. The library project is
 * disposable. No scene, image, expression or custom key is written back. */
(function(root){
  'use strict';
  const M=root.ValdiaModel,R=root.ValdiaRig,V=root.ValdiaRender;
  const $=key=>document.getElementById(key);
  const actions=['guard','slash','snipe',...Object.keys(M.specials),'sheathe','draw','run','thrust','hurt','dodge','collapse','win','ready'];
  function mount(api){
    const p=M.project(),stand=M.project(),still=$('moveStill'),moving=$('moveFrame');
    const select=$('moveType'),bar=$('moveSeek'),count=$('moveCount'),button=$('movePlay');
    const hand=$('moveHand'),face=$('moveFace'),kit=$('moveKit'),full=$('moveFull');
    const lenses=new Map([['kit',$('moveTorso')],['feet',$('moveSole')],['cape',$('moveMantle')]]);
    const equipment=()=>lenses.has(detail);
    let focusRect;
    let seeFeet=false;
    const compare=$('matchBlades'),left=$('moveLeft'),right=$('moveLabel');
    const short=id=>M.people[id][0].split('・')[0];
    const bladeName=id=>id==='mira'?'長剣':'短剣';
    const bladeLabel=id=>short(id)+'　'+bladeName(id);
    let matching=false,handSpan=0;
    const pairPanel=$('movePair'),draw=$('pairDraw'),cut=$('pairCut');
    let fitting=0;
    let raf=0,angle=67,scale=1,shift=0,beat=0,action='guard',actor='gareth',detail=false;
    const rehearsal=root.ValdiaFaceRehearsal.mount(api,{
      stop,redraw:()=>display(Number(bar.value)),
      sync(seconds){
        const c=M.clip(p),ms=seconds*1000;
        const time=M.spec(p).loop?ms%M.elapsed(c,c.frames):ms;
        display(M.positionAt(c,time));
      }
    });
    for(const key of actions)select.add(new Option(key,key));
    function frame(target,z){
      const c=target.getContext('2d');
      c.clearRect(0,0,target.width,target.height);
      c.save();
      const guide=equipment()&&target===still;
      if(equipment()&&focusRect){
        const {cx,cy,zoom}=focusRect;
        c.translate(target.width/2,target.height/2);c.scale(zoom,zoom);c.translate(-cx,-cy);
      }else if(equipment()&&!seeFeet){
        const pt=z.screen(R.math.between(z.shoulders,z.body,.34));
        const zoom=target.width/(214*z.worldScale);
        c.translate(target.width/2,target.height/2);c.scale(zoom,zoom);c.translate(-pt[0],-pt[1]);
      }else if(detail==='face'){
        const pt=z.screen(z.head),zoom=target.width/(92*z.worldScale);
        c.translate(target.width/2,target.height*.455);c.scale(zoom,zoom);c.translate(-pt[0],-pt[1]);
      }else if(detail===true){
        // Track the wrist, including after the weapon has left the hand.
        // A fixed magnification keeps individual fingers comparable.
        const arm=z.arms.R;
        const stow=z.weapon.stow;
        const at=z.a.weapon==='bow'?arm.wrist:z.weapon.hand;
        const pt=z.screen(stow?R.math.between(z.sheath,at,.5):R.math.between(at,arm.elbow,.18));
        const zoom=target.width/(stow?handSpan:95*z.worldScale);
        c.translate(target.width/2,target.height/2);c.scale(zoom,zoom);c.translate(-pt[0],-pt[1]);
      }else{
        c.translate(target.width/2+shift,978);c.scale(scale,scale);c.translate(-z.origin[0],-z.origin[1]);
      }
      if(detail==='feet'&&!z.horse){
        const ground=z.origin[1];
        c.beginPath();c.moveTo(-400,ground);c.lineTo(1200,ground);
        c.strokeStyle='#8e7758';c.lineWidth=2.8/c.getTransform().a;c.stroke();
        for(const v of Object.values(z.legs)){
          const foot=R.shoePose(z,v);
          const active=v.contact||v.kneeContact;
          if(!active)continue;
          const x=v.kneeContact?z.screen(v.knee)[0]:z.origin[0]+R.math.mix(foot.joints[0][0],foot.joints[2][0],.45)*z.worldScale;
          const r=(v.kneeContact?11:18)*z.worldScale;
          c.beginPath();c.moveTo(x-r,ground);c.lineTo(x+r,ground);
          c.strokeStyle=v.s<0?'#bb482e':'#377bbb';c.lineWidth=7/c.getTransform().a;c.stroke();
        }
      }
      c.lineJoin='round';c.imageSmoothingQuality='high';
      if(guide)c.globalAlpha=.43;
      const finished=!guide&&detail!=='face'&&detail!==true&&root.ValdiaAnime.active()?
        root.ValdiaSquadCels.pose(z):z;
      if(finished.drawing)root.ValdiaSquadCels.draw(c,finished);
      else V.scene(c,z,{art:false,noParts:guide});
      if(guide){
        c.globalAlpha=1;
        V.skeleton(c,z,{zoom:c.getTransform().a/2,guide:true});
      }
      c.restore();
    }
    const paired=()=>action==='sheathe'||action==='draw';
    function marker(btn){
      const key=btn.dataset.stow;
      if(key==='last')return M.stow.last;
      return action==='sheathe'?M.stow[key]:M.stow.last-M.stow[key];
    }
    function display(at,fromPair=false){
      const n=M.last(p),f=M.clamp(at,0,n);
      bar.value=String(f);
      count.textContent=(Math.floor(f)+1)+' / '+(n+1);
      // Hold the last labelled cel, but sample the remaining fraction of
      // a breathing / running loop through to the next downbeat.
      const current=R.solve(p,detail==='face'&&M.spec(p).loop?M.clamp(at,0,n+1):f,angle);
      if(detail==='face')rehearsal.pose(current);
      if(equipment())frame(still,current);
      else if(matching)frame(still,R.solve(stand,f,angle));
      frame(moving,current);
      const stow=current.weapon.stow;
      if(stow){
        if(!fromPair)draw.value=String(Math.round(100*stow.travel/M.blades[current.a.weapon].blade));
        for(const b of $('moveStow').querySelectorAll('button')){
          b.setAttribute('aria-current',String(Math.abs(f-marker(b))<.01));
        }
        drawPair();
      }
    }
    // Both sliders address the same pose. Invert the grip's smoothstep
    // in the range from first contact to the guard seating.
    function linkPair(){
      if(!paired())return drawPair();
      const value=Number(draw.value)/100;
      const t=.5-Math.sin(Math.asin(2*value-1)/3);
      const at=M.stow.mouth+t*(M.stow.seat-M.stow.mouth);
      display(action==='sheathe'?at:M.stow.last-at,true);
    }
    function stop(){
      rehearsal.stop();
      cancelAnimationFrame(raf);raf=0;
      cancelAnimationFrame(fitting);fitting=0;
      button.textContent='再生';button.setAttribute('aria-label','動作を再生');
    }
    // Same art, guard position, length and bevels as the battle renderer.
    // Slide a rigid blade along its scabbard's centre line without scaling it.
    function fitView(cv,amount,inside,compare=false){
      const a=p.cast[actor],pair=M.blades[a.weapon];
      if(!pair)return;
      const c=cv.getContext('2d'),w=cv.width,h=cv.height;
      c.save();
      c.fillStyle='#212a39';c.fillRect(0,0,w,h);
      c.lineJoin='round';c.lineCap='round';
      const span=compare?pair.length+65:pair.reach+pair.length+54;
      const k=Math.min((w-54)/span,(h-14)/(compare?95:49));
      const travel=compare?0:(pair.blade+(paired()?0:10))*amount;
      // Hold the midpoint between the pommel and the chape as the hands
      // separate. The scale does not change while the blade slides.
      const origin=w/2+(43+travel-pair.length)/2*k;
      const blade=distance=>{
        c.save();c.translate(-pair.guard-distance,0);
        root.ValdiaHuman.sword(d);c.restore();
      };
      const d=root.ValdiaDraw.make(c,{a});
      c.translate(origin,h/2);c.scale(k,k);
      c.save();c.setLineDash([2,2]);
      d.line('M0 -48V48 M'+pair.blade+' -48V48','#929da4',.43);
      const from=-43-travel;
      d.line('M'+from+' 0H'+(pair.length+7),'#8392a4',.3);
      c.restore();
      if(compare){
        c.translate(0,24);c.save();c.translate(0,-40);
        blade(0);c.restore();
      }else blade(travel);
      c.save();c.rotate(-Math.PI/2);
      root.ValdiaGear.casework(d,pair,actor==='mira');
      c.restore();
      if(!compare){
        if(inside){
          // Looking through the shell shows both a small lateral clearance
          // and an intact cap beyond the actual point.
          const half=pair.cavity;
          c.save();c.beginPath();c.moveTo(0,-half[0][1]);
          for(const [x,y] of half)c.lineTo(x,-y);
          for(const [x,y] of half.slice().reverse())c.lineTo(x,y);
          c.closePath();c.clip();
          c.fillStyle='#163240';c.fillRect(-1,-10,pair.blade+2,20);
          c.globalAlpha=.86;blade(travel);c.restore();
        }
        c.save();c.translate(-pair.guard-travel,0);
        root.ValdiaHuman.sword(d,true);c.restore();
      }
      c.restore();
    }
    function drawPair(){
      const value=Number(draw.value);
      draw.setAttribute('aria-valuetext',value===0?'納刀':value===100?'抜刀':value+'%');
      $('pairFit').setAttribute('aria-label',$('pairTitle').textContent+'、'+draw.getAttribute('aria-valuetext')+'、'+(cut.checked?'鞘の内側':'外観'));
      fitView($('pairFit'),value/100,cut.checked);
    }
    function slidePair(target){
      stop();
      const start=Number(draw.value),from=performance.now();
      const span=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.max(200,Math.abs(target-start)*11);
      const tick=now=>{
        const k=M.clamp((now-from)/span,0,1);
        draw.value=String(Math.round(start+(target-start)*k*k*(3-2*k)));
        linkPair();
        fitting=k<1?requestAnimationFrame(tick):0;
      };
      fitting=requestAnimationFrame(tick);
    }
    $('pairIn').onclick=()=>slidePair(0);
    $('pairOut').onclick=()=>slidePair(100);
    draw.oninput=()=>{stop();linkPair()};
    cut.onchange=drawPair;
    pairPanel.ontoggle=()=>{if(!pairPanel.open)cancelAnimationFrame(fitting)};
    $('pairPNG').onclick=()=>{
      const cv=V.canvas(1696,960),c=cv.getContext('2d'),line=V.canvas(1536,375);
      const title=M.people[actor][0].split('・')[0]+'　'+$('pairTitle').textContent;
      c.fillStyle='#151b25';c.fillRect(0,0,cv.width,cv.height);
      c.fillStyle='#ebc785';c.font='bold 49px serif';c.fillText('第17小隊　／　'+title,80,87);
      c.fillStyle='#eee6db';c.font='bold 36px sans-serif';
      fitView(line,0,false,true);c.drawImage(line,80,132);
      const row=V.canvas(1536,223);
      fitView(row,Number(draw.value)/100,cut.checked);c.drawImage(row,80,616);
      c.fillText('剣身と鞘　／　同一縮尺',80,582);
      c.fillText((cut.checked?'鞘の内側':'外観')+'　／　'+draw.getAttribute('aria-valuetext'),80,913);
      const link=document.createElement('a');link.href=cv.toDataURL('image/png');
      link.download=title+'_'+draw.value+'.png';link.click();
    };
    // The two views share one fixed camera throughout the motion. Include
    // the full shaft of the lance and the trailing cloak in the frame.
    function layout(){
      let lo=-100,hi=100,top=-355;
      handSpan=185;
      focusRect=null;
      const bounds=[Infinity,Infinity,-Infinity,-Infinity];
      function bound(z,v,pad){
        const x=z.origin[0]+v[0]*z.worldScale,y=z.origin[1]+v[1]*z.worldScale,r=pad*z.worldScale;
        bounds[0]=Math.min(bounds[0],x-r);bounds[1]=Math.min(bounds[1],y-r);
        bounds[2]=Math.max(bounds[2],x+r);bounds[3]=Math.max(bounds[3],y+r);
      }
      function fit(z,active=true){
        if(active&&!seeFeet){
          if(detail==='feet'){
            for(const leg of Object.values(z.legs)){
              for(const pt of R.shoePose(z,leg).joints)bound(z,pt,22);
              bound(z,z.P(leg.knee),26);
            }
          }
          if(detail==='cape'){
            for(const edge of root.ValdiaHuman.capeRows(z))for(const pt of edge)bound(z,pt,19);
          }
        }
        const include=(pt,r)=>{
          const x=pt[0]*z.worldScale,y=pt[1]*z.worldScale;
          lo=Math.min(lo,x-r);hi=Math.max(hi,x+r);top=Math.min(top,y-r);
        };
        const w=z.weapon;
        if(w.stow){
          const [x,y]=R.math.sub(z.P(z.sheath),z.P(w.hand));
          handSpan=Math.max(handSpan,(Math.max(Math.abs(x),Math.abs(y))+92)*z.worldScale);
          include(w.grip,40);
        }
        if(M.blades[z.a.weapon])include(z.P(z.sheathEnd),11);
        include(z.P(z.head),49);
        include(w.tip,w.axe?53:z.a.weapon==='bow'?124:16);
        if(z.a.weapon==='spear')include(R.math.sub(w.grip,R.math.mul(w.vector,M.lance.butt)),15);
        if(w.bow){
          for(const end of w.bow.ends)include(end,14);
          if(w.bow.show)include(w.bow.tip,10);
        }
        if(z.shield)include(z.shield.center,72);
        if(z.horse){
          for(const pt of [z.horse.jaw,z.horse.poll,...z.horse.tail])include(z.P(pt),58);
          for(const leg of z.horse.legs)include(z.P(leg.toe),24);
        }
        for(const row of z.cape)for(const pt of row.points)include(z.P(pt),13);
        if(z.a.cape)for(const row of root.ValdiaHuman.capeRows(z))for(const edge of row)include(edge,12);
        for(const leg of Object.values(z.legs))include(z.P(leg.ankle),44);
      }
      for(let f=0;f<=M.last(p);f+=.5){
        fit(R.solve(p,f,angle));
        if(matching||f===0)fit(R.solve(stand,f,angle),false);
      }
      scale=Math.min(2.32,938/-top,973/(hi-lo));
      shift=M.clamp(-.2*(hi+lo)*scale,-492-lo*scale,492-hi*scale);
      if(Number.isFinite(bounds[0])){
        const [x1,y1,x2,y2]=bounds;
        focusRect={cx:(x1+x2)*.5,cy:(y1+y2)*.5,zoom:Math.min(998/(x2-x1),1016/(y2-y1))};
      }
      if(!matching&&!equipment())frame(still,R.solve(stand,0,angle));
    }
    function show(id,yaw,move=action,f,closeUp=detail,match=matching){
      stop();actor=id;angle=yaw;action=actions.includes(move)?move:'guard';
      const weapon=p.cast[id].weapon,bow=weapon==='bow';
      pairPanel.hidden=!M.blades[weapon];
      if(!pairPanel.hidden){
        $('pairTitle').textContent=weapon==='sword'?'長剣と鞘':'短剣と鞘';
        drawPair();
      }else pairPanel.open=false;
      if(!M.accepts(action,weapon))action=M.signature(weapon,id==='lucas'?'rider':'foot')||'slash';
      detail=closeUp;
      rehearsal.select(actor,detail==='face');
      if(detail!=='kit')seeFeet=false;
      $('moveLens').hidden=!equipment();
      for(const [key,btn] of lenses)btn.setAttribute('aria-pressed',String(!seeFeet&&detail===key));
      $('moveStow').hidden=!paired();
      $('moveMatch').hidden=!paired()&&!equipment()&&detail!=='face';
      compare.hidden=!paired()||equipment();full.hidden=!equipment();
      full.setAttribute('aria-pressed',String(seeFeet));
      full.textContent=seeFeet?'上半身を拡大':detail==='kit'?'足元まで表示':'全身を表示';
      matching=paired()&&match&&!equipment();
      $('bookMoves').toggleAttribute('data-match',matching);
      compare.setAttribute('aria-pressed',String(matching));
      compare.textContent=matching?'待機と並べる':'長剣と短剣を並べる';
      $('moveStow').querySelector('[data-stow=last]').textContent=action==='draw'?'構え':'手を離す';
      $('moveStow').querySelector('[data-stow=brace]').textContent=action==='draw'?'支え手':'鞘を支える';
      const riding=action==='couch',role=riding?'rider':'foot';
      kit.setAttribute('aria-pressed',String(equipment()));
      kit.setAttribute('aria-label',equipment()?'待機と並べる':'骨格と装備を並べる');
      hand.setAttribute('aria-pressed',String(detail===true));
      face.setAttribute('aria-pressed',String(detail==='face'));
      face.setAttribute('aria-label',detail==='face'?'全身に戻す':'表情を拡大');
      hand.setAttribute('aria-label',detail===true?'全身に戻す':'手元を拡大');
      M.select(p,id,role,action);
      if(matching)M.select(stand,id==='mira'?'felix':'mira','foot',action);
      else M.select(stand,id,role,riding?'stand':'ready');
      select.value=action;
      for(const option of select.options){
        option.text=bow&&option.value==='slash'?'通常射撃・立ち撃ち':M.label(option.value,weapon,role);
        option.hidden=option.disabled=!M.accepts(option.value,weapon);
      }
      const name=select.selectedOptions[0].text;
      const focus=equipment()?'骨格と装備 ・ '+(seeFeet?'全身':lenses.get(detail).textContent):detail==='face'?'表情':detail?(paired()?'両手と鞘口':M.who(p).weapon==='bow'?'弦を引く右手':'右手'):'全身';
      for(const [canvas,label,who] of [[still,equipment()?'骨格':matching?name:'待機',stand.current],[moving,name,id]]){
        canvas.setAttribute('aria-label',[M.people[who][0],label,angle+'度',focus].join(' '));
      }
      $('bookGuide').textContent=detail==='feet'?
        (riding?'鐙にかけた両足を追います。':'朱は右脚、青は左脚。地面の色線が体を支える足と膝の位置です。'):
        detail==='cape'?'金色の線は肩から裾までの骨格です。「＋1」で裏地と縁取りの動きを追えます。':equipment()?
        (root.ValdiaKit?.ready()?'同じコマの骨格と作画です。朱が右、青が左。':'装備原画を読み込めないため、線画で表示しています。')+'「装備」で待機との比較に戻ります。':detail==='face'?
        '首を追って表情を拡大しています。「戦闘角度」で原画を確認できます。':matching?'2人の同じコマを並べています。右の人物の速さで再生します。鞘の図も右の人物用です。':
        paired()?'「剣先」で鞘口、「鍔」で納刀の位置を確認できます。「手元」で両手を拡大します。':
        detail?focus+'を拡大中。「手元」で全身に戻ります。':
        (riding?'ルーカスとセレナの騎乗モデル。':'作画工房の徒歩モデル。')+'「手元」で握りを拡大できます。';
      left.textContent=equipment()?'骨格':matching?bladeLabel(stand.current):'待機';
      right.textContent=matching?bladeLabel(id):name;
      $('moveStage').setAttribute('aria-pressed',String(angle===67));
      const c=M.clip(p);
      beat=c.impact??({ready:0,collapse:M.fall.knee,hurt:2,run:3,sheathe:M.stow.mouth,
        draw:M.stow.last-M.stow.mouth}[action]??Math.floor(c.frames/2));
      if(bow&&['slash','thrust','snipe'].includes(action))beat=Math.max(0,beat-1);
      bar.max=String(M.last(p));layout();display(f??beat);
    }
    select.onchange=()=>show(actor,angle,select.value);
    compare.onclick=()=>show(actor,angle,action,Number(bar.value),detail,!matching);
    function step(dir){
      stop();
      const at=Number(bar.value);
      display(dir>0?Math.floor(at)+1:Math.ceil(at)-1);
    }
    $('moveBack').onclick=()=>step(-1);
    $('moveNext').onclick=()=>step(1);
    for(const [key,btn] of lenses)btn.onclick=()=>{
      seeFeet=false;
      show(actor,angle,action,Number(bar.value),key);
    };
    kit.onclick=()=>show(actor,angle,action,Number(bar.value),equipment()?false:'kit');
    full.onclick=()=>{seeFeet=!seeFeet;show(actor,angle,action,Number(bar.value),'kit')};
    hand.onclick=()=>show(actor,angle,action,Number(bar.value),detail!==true);
    face.onclick=()=>show(actor,angle,action,Number(bar.value),detail==='face'?false:'face');
    bar.oninput=()=>{stop();display(Number(bar.value))};
    $('moveHit').onclick=()=>{stop();display(beat)};
    for(const b of $('moveStow').querySelectorAll('button'))b.onclick=()=>{
      stop();display(marker(b));
    };
    button.onclick=()=>{
      if(raf){stop();return}
      const clip=M.clip(p),start=Number(bar.value);
      const from=start===beat||start>=M.last(p)?0:start;
      const begin=performance.now()-M.elapsed(clip,from)*1.6;
      button.textContent='停止';button.setAttribute('aria-label','動作を停止');
      const tick=now=>{
        const t=(now-begin)/1.6;
        const f=M.positionAt(clip,t);
        display(f);
        if(f>=clip.frames){stop();return}
        raf=requestAnimationFrame(tick);
      };
      raf=requestAnimationFrame(tick);
    };
    $('movePNG').onclick=()=>{
      const cv=V.canvas(2048,1280),c=cv.getContext('2d');
      const who=matching?short(stand.current)+'・'+short(actor):short(actor),what=select.selectedOptions[0].text;
      c.fillStyle='#ede7dd';c.fillRect(0,0,2048,1280);
      c.fillStyle='#1c212c';c.fillRect(0,0,2048,120);c.fillRect(0,1160,2048,120);
      c.fillStyle='#edce97';c.font='bold 51px sans-serif';
      const label=equipment()?'　骨格と装備'+(seeFeet?'・全身':'・'+lenses.get(detail).textContent):detail==='face'?'　表情':detail?'　手元':'';
      const title=matching?who+'　'+what:who+'　'+M.heights[actor]+' cm';
      c.fillText('第17小隊　／　'+title+'　　'+angle+'°'+label,60,78);
      c.drawImage(still,0,120);c.drawImage(moving,1024,120);
      c.textAlign='center';c.fillStyle='#fff8ea';
      c.fillText(left.textContent,512,1237);c.fillText(right.textContent+'　'+count.textContent,1536,1237);
      const a=document.createElement('a');
      a.download=who+(matching||equipment()?'_':'_待機と')+what+'_'+angle+'度_'+(1+Math.floor(Number(bar.value)))+label+'.png';
      a.href=cv.toDataURL();a.click();
    };
    return {show,stop,leave:()=>rehearsal.select(null,false),fit(){if(!pairPanel.hidden)pairPanel.open=true},
      get frame(){return Number(bar.value)},get comparing(){return matching}};
  }
  root.ValdiaMotionBook={mount};
})(globalThis);
