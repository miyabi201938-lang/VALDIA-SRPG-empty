/* 手動スモークテスト。node browser-check.cjs http://127.0.0.1:4173/tools/battle-editor-v04/ */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const address=process.argv[2]||'http://127.0.0.1:4173/tools/battle-editor-v04/';
const shots=process.env.SHOTS;
const out=(p,key,sel)=>shots?(sel?p.locator(sel):p).screenshot({path:shots+'/'+key+'.png'}):Promise.resolve();
async function main(){
 const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 const failures=[];
 try{
   const ctx=await b.newContext({locale:'ja-JP',viewport:{width:1360,height:870},acceptDownloads:true});
   ctx.setDefaultTimeout(16000);
   ctx.on('page',p=>{
     p.on('pageerror',e=>{failures.push(e.message);console.warn(e.stack.slice(0,380))});
     p.on('response',r=>{if(r.status()>=400)failures.push(r.status()+' '+r.url())});
     p.on('dialog',dlg=>dlg.accept());
   });
   const p=await ctx.newPage();
   const click=id=>p.locator('#'+id).click(),value=id=>p.locator('#'+id).inputValue(),label=id=>p.locator('#'+id).innerText();
   async function ready(){
     await p.waitForSelector('#film[data-ready="true"]',{timeout:60000});
     await p.waitForFunction(()=>document.querySelector('#filmCanvas').dataset.pending==='0',null,{timeout:60000});
     assert.equal(await label('filmError'),'');
   }
   async function seek(t){await p.evaluate(t=>{const n=document.getElementById('filmSeek');n.value=t;n.dispatchEvent(new Event('input'))},t)}
   const load=async key=>{await p.selectOption('#filmTake',key);await click('filmLoad');await ready()};
   await p.goto(address,{timeout:60000});
   await ready();
   assert.match(await label('filmLibrary'),/顔 15/);
   assert.equal(await label('filmWords'),'退け。私の剣が届くぞ。');
   await out(p,'duel-initial');
   const dur=await p.locator('#filmSeek').getAttribute('max');
   const lines=[];
   for(const key of ['full','wound','fatigue','last']){
     await p.click('[data-mood="'+key+'"]');
     await ready();lines.push(await label('filmWords'));
   }
   assert.equal(new Set(lines).size,4);
   assert.equal(await value('filmHp'),'6');assert.equal(await value('filmSta'),'1');
   await p.waitForFunction(()=>document.querySelector('#filmFace')?.currentSrc.includes('fatigueheavy'));
   await out(p,'last-stand');
   assert.equal(await p.locator('#filmSeek').getAttribute('max'),dur);
   await click('filmContact');
   assert.match(await label('filmTrace'),/03/);
   await seek(6.64);assert.match(await label('filmTrace'),/04/);
   await seek(8.37);assert.match(await label('filmSpeaker'),/勝利/);
   await click('filmAuto');assert.match(await label('filmWords'),/オフ/);await click('filmAuto');
   await click('filmFirst');
   await click('filmPlay');await p.waitForFunction(()=>Number(document.querySelector('#filmSeek').value)>.25);
   const raster=()=>p.locator('#filmCanvas').evaluate(c=>[c.width,c.height]);
   assert.ok((await raster())[0]<1536);
   await click('filmPlay');assert.equal(await label('filmPlay'),'再生');
   assert.deepEqual(await raster(),[1536,864]);
   for(const [quality,x] of [['light',768],['full',1536]]){
    await p.locator('#filmQuality').evaluate((node,q)=>node.value=q,quality);
    await click('filmPlay');assert.equal((await raster())[0],x);
    await click('filmPlay');assert.deepEqual(await raster(),[1536,864]);
   }
   await p.locator('#filmQuality').evaluate(node=>node.value='auto');
   await click('filmFirst');await click('filmNext');assert.ok(Number(await value('filmSeek'))>0);
   await click('filmPrev');await click('filmFirst');
   console.log('Playback, scrubbing, HP, STA, expressions and automatic lines OK');
   assert.equal(await p.getAttribute('#filmSound','aria-pressed'),'true');
   await click('filmSound');
   assert.equal(await p.getAttribute('#filmSound','aria-pressed'),'false');
   await click('filmSound');
   await p.waitForFunction(()=>document.querySelector('#filmSound').dataset.bank==='ready');
   await p.click('#filmAudio summary');
   assert.equal(await p.isChecked('#filmEnableSound'),true);
   await p.fill('#filmVolume','72');assert.equal(await label('filmVolumeN'),'72%');
   for(const kind of ['metal','heavy','fall'])await p.click('[data-sound="'+kind+'"]');
   await click('filmEnableSound');assert.equal(await p.isChecked('#soundOn'),false);
   await p.click('#filmAudio summary');
   await load('dismount');await p.click('[data-fall="knee"]');
   assert.match(await label('filmTrace'),/膝をつく/);
   assert.match(await label('filmWords'),/俺を置いて/);
   assert.equal((await p.textContent('#mediaDetails')).match(/後ずさり｜/g)?.length,4);
   await load('cavalry');assert.equal(await label('filmWords'),'俺たちの速さ、見切れるか！');
   assert.match(await label('castCount'),/顔 49.+横顔 18.+原画 84/);
   assert.match(await label('castCount'),/音声 36本/);
   assert.equal(await p.locator('#voicePick option').count(),38);
   assert.equal(await p.isDisabled('#castJoy'),false);
   assert.equal(await p.isDisabled('#castGrief'),false);
   const hasRider=async()=>String(await p.getAttribute('#filmCanvas','data-illustrated')).split(' ').includes('ally');
   assert.ok(await hasRider());
   assert.match(await p.locator('#filmFace').evaluate(i=>i.src),/trial-art\/faces\/lucas\.webp/);
   await click('castArt');await ready();assert.ok(!await hasRider());
   await click('castArt');await ready();assert.ok(await hasRider());
   const blur=async()=>Number(await p.getAttribute('#filmCanvas','data-gallop-blur'));
   await seek(.72);await ready();assert.ok(await blur()>.4);
   assert.match(await label('castHeight'),/187 cm/);
   await click('castScroll');await ready();assert.equal(await blur(),0);
   await click('castScroll');await seek(1.44);await ready();assert.ok(await blur()>.4);
   await p.emulateMedia({reducedMotion:'reduce'});await seek(1.45);assert.equal(await blur(),0);
   await p.emulateMedia({reducedMotion:'no-preference'});await seek(1.45);assert.ok(await blur()>.4);
   await click('classicMode');await seek(1.23);
   assert.match(await p.locator('#allyBgImg').evaluate(i=>i.style.filter),/chargeStreak/);
   assert.equal(await p.locator('#enemyBgImg').evaluate(i=>i.style.filter),'');
   await click('cinemaMode');
   await seek(2.78);await out(p,'spear','#filmCanvas');
   assert.equal(await blur(),0);await click('castEnd');
   assert.ok(Number(await value('filmSeek'))>6);
   console.log('Gallop, split masks, reduced motion, blades and return to focus OK');
   await load('retreat');await seek(4.8);assert.match(await label('filmSpeaker'),/撤退/);
   for(const [mark,stamp] of [['body',5.003],['weapon',4.643],['knee',4.373]]){
     await p.click('[data-fall="'+mark+'"]');await ready();
     assert.ok(Math.abs(Number(await value('filmSeek'))-stamp)<.001);
     assert.equal(await value('filmSide'),'ally');
   }
   await click('classicMode');
   assert.ok(await p.locator('#allyActor .rig-frame').isVisible());
   const gap=await p.evaluate(()=>parseFloat(document.querySelector('#enemyActor').style.left)-parseFloat(document.querySelector('#allyActor').style.left));
   assert.ok(gap>25);await click('cinemaMode');
   console.log('Foley bank, volume and auditions, mounted and foot defeat, seek and alternate view OK');
   await load('evade');assert.match(await label('filmSpeaker'),/迎撃前/);await click('filmContact');assert.match(await label('filmSpeaker'),/回避/);
   await load('defense');assert.match(await label('filmSpeaker'),/迎撃前/);await click('filmContact');assert.match(await label('filmState'),/瀕死/);
   await click('filmReturn');
   assert.equal(await value('filmHp'),'6');assert.equal(await value('filmSta'),'1');
   await click('filmSpeech');
   assert.equal(await p.locator('#filmLines option').count(),require('../battle-presentation-editor/speech-library.json').profiles.mira.length+1);
   await p.selectOption('#filmLines','0');assert.equal(await value('speechText'),'退け。私の剣が届くぞ。');
   await p.fill('#speechText','試写の合図だ。');await click('speechSave');await click('cinemaMode');
   assert.equal(await label('filmWords'),'試写の合図だ。');
   await seek(3.99);assert.match(await label('filmSpeaker'),/防御/);
   await click('filmFirst');
   await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('保存済み'));
   await p.reload();await ready();
   assert.equal(await value('filmHp'),'6');assert.equal(await label('filmWords'),'試写の合図だ。');
   await p.click('[data-mood="full"]');await ready();
   assert.equal(await p.locator('#filmTake option').count(),6);
   console.log('Six scenes, temporary take restore, local rule, shared fallback, saved draft OK');
   await click('filmContact');const contactBeforeStudio=Number(await value('filmSeek'));
   const opened=ctx.waitForEvent('page');await click('toStudio');const studio=await opened;
   await studio.waitForSelector('body[data-ready="true"]',{timeout:60000});
   await out(studio,'studio-live');
   assert.equal(await studio.locator('[data-field="hold"]').inputValue(),'72');
   await studio.click('[data-cmd="hold"][data-id="168"]');
   assert.equal(await studio.locator('[data-field="hold"]').inputValue(),'168');
   await studio.click('#to-battle');
   await studio.waitForFunction(()=>document.querySelector('#notice').textContent.includes('元のタブ'),null,{timeout:20000})
      .catch(async e=>{console.warn(await studio.locator('#notice').textContent());throw e});
   await p.bringToFront();await ready();
   assert.match(await label('filmAssets'),/端末/);
   await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('画像6枚'));
   const timing=await p.evaluate(async()=>{
     const db=await new Promise((res,rej)=>{const q=indexedDB.open('valdia-battle-editor-drafts');q.onsuccess=()=>res(q.result);q.onerror=rej});
     const stored=await new Promise((res,rej)=>{const q=db.transaction('drafts').objectStore('drafts').get('current');q.onsuccess=()=>res(q.result);q.onerror=rej});
     db.close();return stored.images.poseMeta.ally.attack;
   });
   assert.deepEqual(timing.durations,[105,138,168,85,79,61]);assert.equal(timing.impact,2);
   const handoffAt=Number(await value('filmSeek'));
   assert.equal(handoffAt,contactBeforeStudio);
   await p.reload();await ready();await click('filmContact');
   assert.equal(Number(await value('filmSeek')),handoffAt);assert.match(await label('filmAssets'),/端末/);
   await out(p,'handoff');
   console.log('Studio shared artwork → 168 ms hold → direct handoff → IndexedDB reload OK');
   await click('classicMode');await p.locator('#bundleSave').scrollIntoViewIfNeeded();
   const exported=p.waitForEvent('download');await click('bundleSave');const path=await (await exported).path();
   const data=JSON.parse(fs.readFileSync(path,'utf8'));assert.equal(data.images.poseMeta.ally.attack.durations[2],168);
   await click('cinemaMode');
   for(const width of [320,375,390,768,900,1024,1360]){
     await p.setViewportSize({width,height:844});await p.waitForTimeout(65);
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,'width '+width);
     if(width===390)await out(p,'mobile');
   }
   const env=await ctx.newPage();await env.goto(address+'?view=environment');
   await env.waitForSelector('#environmentFocusBar');assert.equal(await env.locator('#film').isVisible(),false);
   console.log('Production bundle, 320–1360 widths and existing environment view OK');
   await p.goto(address+'?take=cavalry&origin=check');await ready();
   assert.match(await label('filmTitle'),/セレナ/);await click('filmReturn');
   assert.equal(new URL(p.url()).search,'?origin=check');
   await click('filmContact');assert.match(await label('filmAssets'),/端末/);
   assert.equal(Number(await value('filmSeek')),handoffAt);
   await p.goto(address+'?take=defense');await ready();
   await p.click('#filmPacing summary');assert.equal(await value('filmIntro'),'1100');
   await p.fill('#filmIntro','850');await p.press('#filmIntro','Tab');await ready();
   await click('filmContact');assert.ok(Math.abs(Number(await value('filmSeek'))-1.91)<.001);
   await click('filmAdopt');
   await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('保存済み'));
   assert.equal(new URL(p.url()).search,'');
   await p.reload();await ready();
   assert.equal(await value('filmIntro'),'850');
   assert.match(await label('filmTitle'),/窮地/);assert.equal(await p.locator('#filmTrial').isVisible(),false);
   console.log('Sample links restore the adopted or previous draft on reload OK');
   await p.setViewportSize({width:1360,height:870});
   await load('dismount');await p.click('[data-fall="knee"]');
   const riderTab=ctx.waitForEvent('page');await click('toStudio');const rider=await riderTab;
   await rider.waitForSelector('body[data-ready="true"]',{timeout:60000});
   assert.equal(new URL(rider.url()).searchParams.get('fall'),'5');
   await rider.click('[data-cmd="hold"][data-id="168"]');
   await rider.click('[data-cmd="fallMark"][data-id="weapon"]');
   await rider.click('#to-battle');
   await rider.waitForFunction(()=>document.querySelector('#notice').textContent.includes('元のタブ'),null,{timeout:30000});
   await p.bringToFront();await ready();
   assert.match(await label('filmTrace'),/作画 09/);
   assert.ok(Math.abs(Number(await value('filmSeek'))-5.031)<.001);
   await p.click('[data-fall="body"]');
   assert.match(await label('filmTrace'),/着地.*作画 13/);
   assert.ok(Math.abs(Number(await value('filmSeek'))-5.391)<.001);
   console.log('Rider knee hold → weapon → landing with exact studio timings OK');
   await p.goto(address+'?take=defense&ai=guard&nation=eastern_coalition',{timeout:60000});await ready();
   assert.equal(await value('castAI'),'guard');
   assert.equal(await p.getAttribute('[data-nation="eastern_coalition"]','aria-pressed'),'true');
   assert.equal(await p.locator('#castFlags button').count(),6);
   assert.equal(await p.locator('#castFaces button').count(),5);
   await p.click('[data-rank="elite"]');assert.equal(await p.locator('#castFaces button').count(),15);
   await p.click('[data-rank="regular"]');await ready();
   await p.selectOption('#castClass','heavy-armor');await ready();
   await p.selectOption('#castTemper','fierce');
   const shouts=new Set();
   for(const key of ['assault','wait','guard','cautious','cooperate','support','retreat','commander']){
     await p.selectOption('#castAI',key);await ready();
     shouts.add(await label('castWords'));
   }
   assert.equal(shouts.size,8);
   await click('castJump');await ready();assert.match(await label('filmSpeaker'),/東方/);
   await p.locator('.cast-orders summary').click();
   const stage=require('node:path').resolve(__dirname,'../../stages/stage-01-night-forest-ambush/stage.json');
   await p.locator('#castOrdersFile').setInputFiles(stage);
   await p.waitForSelector('#castMember option',{state:'attached'});
   assert.equal(await p.locator('#castMember option').count(),JSON.parse(fs.readFileSync(stage)).placements.filter(v=>v.side==='enemy').length);
   await click('castApply');await ready();
   assert.equal(await value('castAI'),'');assert.equal(await p.isVisible('#castForget'),true);
   await click('castForget');assert.equal(await p.isVisible('#castForget'),false);
   for(const [id,cm] of Object.entries({gareth:195,lucas:187,mira:178,felix:175,gina:168})){
     await p.selectOption('#castAlly',id);await ready();
     assert.ok((await label('castHeight')).includes(cm+' cm'));
   }
   await p.setViewportSize({width:390,height:844});
   await p.locator('#castHeading').scrollIntoViewIfNeeded();
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
   assert.ok(await p.locator('#castFaces img').evaluateAll(rows=>rows.every(img=>img.complete&&img.naturalWidth>0)));
   console.log('Cast, 5 heights, general and elite portraits, stage file and eight order previews OK');
   await p.goto(address+'?take=duel&ally=gareth&ai=guard');await ready();
   await p.click('#castDuel summary');
   const speech=p.locator('#castExchange button');
   assert.equal(await speech.count(),7);
   assert.equal(await speech.nth(1).locator('.words').textContent(),'傷は浅い。');
   assert.equal(await speech.nth(2).locator('.words').textContent(),'一歩でも退くと思ったか！');
   for(const i of [6,3,2,1,0]){
     const row=speech.nth(i);
     await row.click();await ready();
     assert.equal(await label('filmWords'),await row.locator('.words').textContent());
     assert.equal(await value('filmSide'),await row.getAttribute('data-side'));
     assert.equal(await row.getAttribute('aria-current'),'time');
   }
   await p.selectOption('#castAI','wait');await ready();
   assert.equal(await speech.nth(2).locator('.words').textContent(),'それを待ってた！');
   await click('filmAuto');assert.equal(await speech.count(),0);
   await click('filmAuto');await ready();assert.equal(await speech.count(),7);
   await p.setViewportSize({width:320,height:700});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
   console.log('Transcript, speaker jumps, order changes, automatic dialogue and 320px layout OK');
   assert.deepEqual(failures,[]);
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1});
