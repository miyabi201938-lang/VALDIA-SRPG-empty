/* 第17小隊 • 8方向の設定画。表示するだけでは編集中の配役を変えない。 */
(function(root){
  'use strict';
  const M=root.ValdiaModel,$=id=>document.getElementById(id);
  const squad=Object.keys(M.heights).sort((a,b)=>M.heights[b]-M.heights[a]);
  // Crown excludes ponytail, helmet, and lance. Each drawing stays at one
  // uniform scale across angles. Align boot soles, never the image border.
  const marks=M.viewMarks;
  // Horizontal centre of the skull and eye level (ear line on rear views).
  // Keeping the original scale here exposes differences between faces.
  const eyes={
    gareth:[[187,52],[175,49],[180,52],[185,53],[189,48],[174,48],[166,46],[177,46]],
    lucas:[[197,73],[196,74],[197,73],[193,75],[189,72],[193,72],[190,70],[188,69]],
    mira:[[199,73],[191,72],[188,71],[187,72],[195,73],[191,70],[190,70],[188,69]],
    felix:[[195,63],[193,63],[194,62],[194,64],[191,63],[191,63],[191,63],[190,63]],
    gina:[[194,70],[193,71],[192,70],[193,70],[200,69],[200,69],[191,68],[184,69]]
  };
  const kit={mira:'指揮官　長剣',gareth:'重装兵　戦斧・大盾',lucas:'騎兵　槍・下馬時',gina:'弓兵　弓・矢筒・肩当て',felix:'軍師　長上着・短剣'};
  const short=id=>M.people[id][0].split('・')[0];
  const source=id=>'trial-art/views/'+id+'.png?v=20261228-7';
  const files=new Map();
  function image(id){
    if(files.has(id))return files.get(id);
    const img=new Image();img.src=source(id);
    const pending=img.decode().then(()=>{
      if(img.naturalWidth!==1536||img.naturalHeight!==1024)throw Error('設定画のサイズが違います。');
      return img;
    }).catch(e=>{files.delete(id);throw e});
    files.set(id,pending);return pending;
  }
  const make=(tag,attrs={})=>Object.assign(document.createElement(tag),attrs);
  function draw(cv,img,i,id,view='one'){
    const c=cv.getContext('2d'),w=cv.width,h=cv.height;
    c.clearRect(0,0,w,h);
    const marksFor=marks[id];
    const [mid,eye]=eyes[id][i],cm=M.heights[id]/(marksFor[1]-marksFor[0]);
    const k=view==='faces'?7.9*cm:view==='line'?2.35*cm:w/384;
    const x=w/2-k*(view==='faces'?mid:192);
    const y=view==='faces'?214-k*eye:view==='line'?523-k*(marksFor[i+1]+1):0;
    c.imageSmoothingQuality='high';
    c.drawImage(img,384*(i%4),512*Math.floor(i/4),384,512,x,y,384*k,512*k);
  }
  function mount(api){
    const book=$('castBookDialog'),one=$('bookOne'),line=$('bookLine'),sheet=$('bookSheet'),person=$('bookCast');
    const nav=$('bookDir'),status=$('bookStatus'),save=$('bookSave');
    const selectors=[$('bookLeft'),$('bookRight')],cards=new Map();
    const moves=root.ValdiaMotionBook.mount(api);
    let battleAngle=false;
    let pair=null;
    let actor='mira',view='line',i=0,rev=0;
    const mark=(el,on)=>el.setAttribute('aria-pressed',String(on));
    for(const id of squad){
      const btn=make('button',{type:'button',textContent:short(id)});btn.dataset.id=id;
      btn.onclick=()=>choose(id,view==='moves'?'moves':'sheet');person.append(btn);
      const b=make('button',{type:'button'});b.dataset.id=id;
      b.append(make('canvas',{width:344,height:542}),make('strong',{textContent:short(id)}),
        make('span',{textContent:M.heights[id]+' cm'}));
      b.onclick=()=>choose(id,'one');cards.set(id,b);
      for(const el of selectors)el.add(new Option(short(id),id));
    }
    M.dirs.forEach((label,j)=>{
      const btn=make('button',{type:'button'});
      btn.title=label+'を拡大';
      btn.append(make('canvas',{width:384,height:512}),make('span',{textContent:label}));
      btn.onclick=()=>{i=j;choose(actor,'one')};sheet.append(btn);
      nav.add(new Option(label+'　'+j*45+'°',String(j)));
    });
    nav.add(new Option('戦闘角度　67°','stage'));
    async function choose(id,mode,move,detail,match){
      const rig=mode==='moves',samePair=moves.comparing&&['mira','felix'].includes(id);
      const at=rig&&view===mode&&(id===actor||samePair)&&book.dataset.view==='moves'&&!move?moves.frame:undefined;
      moves.stop();
      if(!rig)moves.leave();
      const stamp=++rev;actor=id;view=mode;
      const compare=mode==='line'||mode==='faces',heads=mode==='faces';
      if(pair&&!pair.includes(id))pair[0]=id;
      const ids=pair||squad;
      $('bookScope').hidden=!compare;$('bookPair').hidden=!pair;
      mark($('bookAll'),!pair);mark($('bookTwo'),!!pair);
      if(pair)selectors.forEach((el,j)=>{el.value=pair[j]});
      if(compare){
        line.dataset.count=String(ids.length);
        line.replaceChildren(...ids.map(key=>cards.get(key)));
      }
      one.hidden=mode!=='one';line.hidden=!compare;sheet.hidden=mode!=='sheet';
      $('bookMoves').hidden=$('moveControls').hidden=$('movePNG').hidden=!rig;
      $('movePNG').disabled=rig;
      nav.lastChild.hidden=nav.lastChild.disabled=!rig;
      $('bookCompare').hidden=!compare;$('bookCompare').disabled=true;
      $('bookGuide').hidden=!heads&&!rig;
      $('bookGuide').textContent=rig?'':
        i===4?'全身と同じ比率で、耳の高さを揃えています。':'全身と同じ比率で、目の高さを揃えています。';
      line.setAttribute('aria-label',(heads?'目の高さを揃えた':'設定身長で並べた')+ids.length+'人');
      one.setAttribute('aria-label',short(id)+' '+M.dirs[i]);one.dataset.id=id;
      $('bookNav').hidden=mode==='sheet';nav.value=rig&&battleAngle?'stage':String(i);
      $('bookMeta').textContent=M.people[id][0]+'　'+M.heights[id]+' cm　'+(rig&&id==='lucas'?'騎兵　騎槍':kit[id]);
      $('bookPlay').textContent=short(id)+'で試写';
      $('bookFrame').hidden=mode!=='one';$('bookFrame').disabled=true;
      save.href=source(id);save.download=M.people[id][0]+'_8方向_透過.png';
      for(const el of person.children)mark(el,el.dataset.id===id);
      for(const el of $('bookViews').children)mark(el,el.dataset.view===mode);
      for(const el of line.children)mark(el,el.dataset.id===id);
      status.textContent='';book.setAttribute('aria-busy','true');
      const timer=setTimeout(()=>{if(stamp===rev)status.textContent='設定画を読み込んでいます…'},300);
      try{
        if(rig){
          await root.ValdiaRender.loadProfiles('trial-art/');
          if(stamp!==rev)return;
          moves.show(id,battleAngle?67:i*45,move,at,detail,match);
          if(new URLSearchParams(location.search).get('detail')==='sheath')moves.fit();
          $('movePNG').disabled=false;
        }else if(compare){
          for(const b of line.children)b.firstChild.height=heads?408:542;
          const images=await Promise.all(ids.map(image));
          if(stamp!==rev)return;
          Array.from(line.children).forEach((btn,index)=>{
            const key=btn.dataset.id,cv=btn.firstChild;
            draw(cv,images[index],i,key,mode);
          });
          $('bookCompare').disabled=false;
        }else{
          const target=mode==='one'?[one]:Array.from(sheet.children,btn=>btn.firstChild);
          for(const cv of target)cv.getContext('2d').clearRect(0,0,cv.width,cv.height);
          const img=await image(id);
          if(stamp!==rev)return;
          target.forEach((cv,j)=>draw(cv,img,mode==='one'?i:j,id));
        }
        if(stamp===rev){
          $('bookFrame').disabled=false;status.textContent='';
          book.dataset.view=mode;book.dataset.person=id;book.dataset.direction=String(i);
        }
      }catch{
        if(stamp===rev)status.textContent='設定画を取得できませんでした。もう一度表示方法を選んでください。';
      }finally{
        clearTimeout(timer);if(stamp===rev)book.setAttribute('aria-busy','false');
      }
    }
    function open(mode='line'){
      const id=api.scene().motion.sides.ally.character;
      const params=new URLSearchParams(location.search);
      const move=api.compiled()?.segments.find(s=>s.actor==='ally'&&(s.technique||s.shooting));
      api.stop();i=0;pair=null;battleAngle=mode==='moves'&&!!move;
      if(params.has('book')){
        const keys=params.get('pair')?.split(','),index=Number(params.get('angle'))/45;
        if(keys?.length===2&&keys[0]!==keys[1]&&keys.every(k=>squad.includes(k)))pair=keys;
        if(Number.isInteger(index)&&index>=0&&index<8)i=index;
        battleAngle=mode==='moves'&&params.get('angle')==='67';
      }
      if(!book.open)book.showModal();
      choose(pair?.[0]||(squad.includes(id)?id:'mira'),mode,mode==='moves'?params.get('move')||move?.technique||move?.shooting||'guard':undefined,
        ['kit','face','feet','cape'].includes(params.get('detail'))?params.get('detail'):params.get('detail')==='grip',!!pair&&pair.includes('mira')&&pair.includes('felix'));
    }
    $('bookAll').onclick=()=>{pair=null;choose(actor,view)};
    $('bookTwo').onclick=()=>{
      pair??=[actor,actor==='gina'?'gareth':'gina'];
      choose(actor,view);
    };
    selectors.forEach((el,j)=>{el.onchange=()=>{
      if(!pair)return;
      if(el.value===pair[1-j])pair.reverse();
      else pair[j]=el.value;
      choose(el.value,view);
    }});
    $('castBook').onclick=()=>open();
    $('castMotion').onclick=()=>open('moves');
    $('readingFace').onclick=()=>{
      const r=api.scene().direction?.reading;
      if(!r||!squad.includes(r.actor))return;
      api.stop();i=0;pair=null;battleAngle=true;
      if(!book.open)book.showModal();
      choose(r.actor,'moves','ready','face');
    };
    $('moveStage').onclick=()=>{battleAngle=true;choose(actor,'moves')};
    $('bookClose').onclick=()=>book.close();
    book.onclose=()=>{
      rev++;moves.stop();moves.leave();
      const url=new URL(location.href);
      if(url.searchParams.has('book')){
        for(const k of ['book','pair','angle','move'])url.searchParams.delete(k);
        if(['grip','face','sheath','kit','feet','cape'].includes(url.searchParams.get('detail')))url.searchParams.delete('detail');
        try{history.replaceState(history.state,'',url)}catch{}
      }
    };
    $('bookPlay').onclick=()=>{
      book.close();
      if(view==='moves'&&(['snipe','sheathe','draw'].includes($('moveType').value)||Object.hasOwn(M.specials,$('moveType').value))){
        api.showcase(actor);$('filmView').scrollIntoView({block:'center'});return;
      }
      const el=$('castAlly');
      if(el.value!==actor){el.value=actor;el.dispatchEvent(new Event('change'))}
      $('filmView').scrollIntoView({block:'center'});
    };
    $('bookFrame').onclick=()=>{
      const link=make('a',{download:short(actor)+'_'+M.dirs[i]+'_透過.png',href:one.toDataURL()});
      link.click();
    };
    $('bookCompare').onclick=()=>{
      const label=view==='faces'?'顔比較':'身長比較';
      const h=line.firstChild.firstChild.height,cv=make('canvas',{width:344*line.childElementCount,height:h+156});
      const c=cv.getContext('2d');
      c.fillStyle='#e8e2d9';c.fillRect(0,0,cv.width,cv.height);
      c.fillStyle='#1c212c';c.fillRect(0,0,cv.width,68);c.fillRect(0,68+h,cv.width,88);
      c.fillStyle='#edce97';c.font='bold 28px sans-serif';
      c.fillText('第17小隊　'+label+'　／　'+M.dirs[i]+'　'+i*45+'°',26,45);
      c.textAlign='center';
      for(const [j,el] of Array.from(line.children).entries()){
        const id=el.dataset.id,x=344*j;
        c.drawImage(el.firstChild,x,68);
        c.fillStyle='#fff9ee';c.font='bold 26px sans-serif';c.fillText(short(id),x+172,h+106);
        c.fillStyle='#edce97';c.font='22px sans-serif';c.fillText(M.heights[id]+' cm',x+172,h+137);
      }
      const names=pair?pair.map(short).join('・'):'第17小隊';
      make('a',{download:names+'_'+label+'_'+M.dirs[i]+'.png',href:cv.toDataURL()}).click();
    };
    const turn=step=>{
      i=view==='moves'&&battleAngle?(step===1?2:1):(i+step+8)%8;
      battleAngle=false;choose(actor,view==='sheet'?'one':view);
    };
    nav.onchange=()=>{
      battleAngle=nav.value==='stage';if(!battleAngle)i=Number(nav.value);
      choose(actor,view);
    };
    for(const el of $('bookViews').children)el.onclick=()=>choose(actor,el.dataset.view);
    $('bookPrev').onclick=()=>turn(-1);$('bookNext').onclick=()=>turn(1);
    book.addEventListener('keydown',e=>{
      if(e.target.matches('select,input')||e.ctrlKey||e.altKey||e.metaKey)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}
    });
    let start,suppressClick=0;
    $('bookPaper').addEventListener('click',e=>{
      if(e.detail&&performance.now()<suppressClick){e.preventDefault();e.stopPropagation()}
    },true);
    $('bookPaper').onpointerdown=e=>{start=e.isPrimary?[e.clientX,e.clientY]:null};
    $('bookPaper').onpointercancel=()=>{start=null};
    $('bookPaper').onpointerup=e=>{
      if(!start)return;
      const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
      if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.6&&view!=='sheet'){
        turn(dx<0?1:-1);
        suppressClick=performance.now()+320;
      }
    };
    return {open,label(id,height){
      const el=$('castArtLabel');
      const text=squad.includes(id)?short(id)+'　'+height+' cm':'';
      if(el.textContent!==text)el.textContent=text;
    }};
  }
  root.ValdiaCastBook={mount};
})(globalThis);
