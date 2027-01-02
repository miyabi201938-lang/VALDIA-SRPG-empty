// Chromium smoke test for the actual decoded Web Audio buffers and combat playback.
// Start the editor on localhost and run node voice-browser-check.cjs [editor URL].
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:4173/tools/battle-editor-v04/';
const short=process.env.VOICE==='short';
async function run(){
  const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await b.newPage({locale:'ja-JP',viewport:{width:1280,height:800}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400&&r.url().includes('/trial-'))errors.push(r.url())});
    await page.addInitScript(()=>{
      window.spoken=[];
      const proto=AudioBufferSourceNode.prototype,start=proto.start;
      proto.start=function(...args){
        const pack=window.ValdiaAnime?.get();
        if(pack){
          const found=[...pack.voices.values(),...pack.efforts.values(),...pack.calls.values()].find(q=>q.buffer===this.buffer);
          if(found)window.spoken.push([found.person||'serena',found.effort||found.text||found.horse,args[0]]);
        }
        return start.apply(this,args);
      };
    });
    const ready=()=>page.waitForFunction(()=>film.dataset.ready==='true'&&filmCanvas.dataset.pending==='0',null,{timeout:90000});
    await page.goto(url+'?take=clutch&ally=mira&voice='+(short?'short':'lines')+'&v='+Date.now(),{timeout:90000});await ready();
    const summary=await page.evaluate(()=>{
      const data=ValdiaAnime.get(),byPerson={};
      // Observe the cels actually used on the live battle portrait.
      const draw=ValdiaDialogueFace.draw;
      ValdiaDialogueFace.draw=function(ctx,pose,...args){
        const rendered=draw(ctx,pose,...args);
        if(rendered&&window.cels)window.cels.add(pose.row+'/'+pose.lips);
        return rendered;
      };
      for(const entry of data.voices.values()){
        if(!entry.buffer||entry.duration<.16||!entry.performance.keys.some(x=>x))throw Error('Empty audio '+entry.text);
        byPerson[entry.person]=(byPerson[entry.person]||0)+1;
      }
      for(const entry of data.efforts.values()){
        if(!entry.buffer||entry.duration<.16||entry.duration<=entry.accent||!entry.performance.keys.some(x=>x))
          throw Error('Empty effort '+entry.person+'/'+entry.effort);
      }
      return {...byPerson,serena:data.calls.size,efforts:data.efforts.size};
    });
    console.log(summary);
    assert.deepEqual(summary,{mira:107,lucas:53,gareth:42,gina:42,felix:42,serena:2,efforts:40});
    assert.equal(await page.inputValue('#filmVoiceStyle'),short?'short':'lines');
    assert.equal(await page.locator('#voicePick option').count(),short?42:288);
    if(await page.getAttribute('#filmSound','aria-pressed')!=='true')await page.click('#filmSound');
    for(const person of ['mira','lucas','gareth','gina','felix']){
      await page.click('#filmSquad [data-id='+person+']');await ready();
      await page.click('#filmFirst');
      await page.evaluate(()=>{window.spoken=[];window.cels=new Set()});
      await page.click('#filmPlay');
      await page.waitForFunction(()=>Number(filmSeek.value)>=Number(filmSeek.max)-.001,null,{timeout:60000});
      const events=await page.evaluate(()=>window.spoken);
      const cels=await page.evaluate(()=>Array.from(window.cels));
      console.log(person,events.map(q=>q[1]),cels);
      const row={gareth:0,gina:1,felix:2,lucas:3,mira:4}[person];
      assert.ok(cels.filter(cell=>cell.startsWith(row+'/')).length>=2,person+' should move the mouth');
      assert.equal(events.filter(e=>e[0]===person).length,6);
      assert.equal(events.length,person==='lucas'?7:6);
      assert.equal(new Set(events.map(e=>e[1])).size,events.length);
      if(short)assert.deepEqual(events.slice(0,6).map(e=>e[1]),['evade','guard','quick','hit','critical','breath']);
      if(person==='lucas')assert.equal(events.at(-1)[1],'joy');
    }
    await page.click('#filmFirst');await page.click('#filmContact');await ready();
    const before=await page.locator('#result').textContent();
    await page.selectOption('#filmVoiceStyle',short?'lines':'short');await ready();
    assert.equal(await page.locator('#voicePick option').count(),short?288:42);
    assert.equal(await page.locator('#result').textContent(),before);
    if(!short){
      // Check the two painted ready poses separately from the portrait.
      // A/B at the same time: the head and upper body must change, while
      // the lower body and ground must remain bit-identical.
      await page.selectOption('#filmVoiceStyle','lines');
      await page.selectOption('#filmTake','duel');await page.click('#filmLoad');await ready();
      for(const id of ['mira','lucas']){
        await page.selectOption('#castAlly',id);await ready();
        const check=await page.evaluate(person=>{
          const fn=person==='mira'?'mira':'rider',api=ValdiaPerformanceCels,real=api[fn];
          let active=0;
          const frame=()=>{
            filmSeek.value=person==='mira'?'.89':'1.27';
            filmSeek.dispatchEvent(new Event('input'));
            const {width:w,height:h}=filmCanvas;
            return filmCanvas.getContext('2d').getImageData(0,Math.round(h*.15),Math.round(w*.45),Math.round(h*.51));
          };
          try{
            api[fn]=(...args)=>fn==='mira'?null:args[0];
            const still=frame();
            api[fn]=(...args)=>{
              const result=real(...args);
              if(fn==='mira'?result:result?.breath)active++;
              return result;
            };
            const live=frame(),replay=frame(),counts=[0,0,0];
            for(let i=0;i<still.data.length;i+=4){
              const lower=i/(4*still.width*still.height)>.72;
              if(live.data[i]!==still.data[i])counts[+lower]++;
              if(live.data[i]!==replay.data[i])counts[2]++;
            }
            return [active,...counts];
          }finally{api[fn]=real}
        },id);
        console.log('upper-body performance',id,check);
        assert.ok(check[0]>=2&&check[1]>150,id+' should speak in the painted stance');
        assert.deepEqual(check.slice(2),[0,0]);
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
