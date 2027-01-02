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
   const before=await value('castAlly');
   await click('castMotion');
   const book=mode=>p.waitForFunction(m=>castBookDialog.open&&castBookDialog.dataset.view===m&&
     castBookDialog.getAttribute('aria-busy')==='false',mode,{timeout:30000});
   await book('moves');
   await p.click('#bookCast [data-id="gareth"]');await book('moves');
   assert.equal(await value('moveSeek'),'3');
   await click('moveStage');await book('moves');assert.equal(await value('bookDir'),'stage');
   const [still,block]=await p.evaluate(()=>[moveStill,moveFrame].map(cv=>cv.toDataURL().length));
   assert.ok(still>50000&&block>50000&&still!==block);
   await p.click('#bookViews [data-view="faces"]');await book('faces');
   await click('bookTwo');await book('faces');
   assert.deepEqual(await p.locator('#bookLine button').evaluateAll(els=>els.map(el=>el.dataset.id)),['gareth','gina']);
   await p.selectOption('#bookRight','gareth');await book('faces');
   assert.equal(await value('bookLeft'),'gina');
   await click('bookClose');assert.equal(await value('castAlly'),before);
   console.log('Studio pose inspection, two-person scale, selection safety OK');
   assert.match(await label('filmLibrary'),/顔 15/);
   assert.equal(await label('filmWords'),'退け。私の剣が届くぞ。');
   await out(p,'duel-initial');
   // Spoken lead-ins are variable. First check the voiced take, then
   // inspect fixed animation markers with voice timing deliberately off.
   assert.ok(await p.isChecked('#castVoice'));
   assert.ok(await p.evaluate(()=>!!ValdiaAnime.get().voices.get('mira\n'+filmWords.innerText)?.buffer));
   const voiced=Number(await p.getAttribute('#filmSeek','max'));
   const off=async()=>{await p.uncheck('#castVoice');await ready()};
   await off();
   const dur=await p.locator('#filmSeek').getAttribute('max');
   assert.ok(voiced>Number(dur));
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
   assert.match(await label('castCount'),/表情 30.+装備 39.+音声 286本/);
   // Exercise both faces of the shield, both uniforms, and all 5 accessories.
   assert.equal(await p.evaluate(()=>{
     const ctx=document.createElement('canvas').getContext('2d');
     const seen=new Set(),draw=ctx.drawImage;
     ctx.drawImage=function(img,...args){
       if(img.src?.includes('armory.webp'))seen.add(args.slice(0,4).join(','));
       return draw.call(ctx,img,...args);
     };
     const project=ValdiaModel.project();
     for(const [id,action,angle] of [['gareth','breaker',67],['gareth','guard',27],['gina','snipe',67],['felix','sheathe',67]]){
       ValdiaModel.select(project,id,'foot',action);
       for(const f of [0,3,13,18,23])ValdiaRender.scene(ctx,ValdiaRig.solve(project,f,angle),{art:false});
     }
     return seen.size;
   }),9);
   assert.equal(await p.locator('#voicePick option').count(),288);
   assert.equal(await p.isDisabled('#castJoy'),false);
   assert.equal(await p.isDisabled('#castGrief'),false);
   const hasRider=async()=>String(await p.getAttribute('#filmCanvas','data-illustrated')).split(' ').includes('ally');
   await click('filmFirst');await ready();
   assert.equal(await p.getAttribute('#filmCanvas','data-camera'),'split');
   assert.ok(Number(await p.getAttribute('#filmCanvas','data-right-pan'))>880);
   await click('filmContact');await ready();
   assert.equal(await p.getAttribute('#filmCanvas','data-camera'),'charge');
   await click('filmFirst');await ready();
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
   assert.equal(await p.locator('#filmLines option').count(),require('../battle-presentation-editor/speech-library.json').profiles.mira.length+30+1);
   await p.selectOption('#filmLines','0');assert.equal(await value('speechText'),'退け。私の剣が届くぞ。');
   await p.fill('#speechText','試写の合図だ。');await click('speechSave');await click('cinemaMode');
   assert.equal(await label('filmWords'),'試写の合図だ。');
   await seek(3.99);assert.match(await label('filmSpeaker'),/防御/);
   await click('filmFirst');
   await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('保存済み'));
   await p.reload();await ready();await off();
   assert.equal(await value('filmHp'),'6');assert.equal(await label('filmWords'),'試写の合図だ。');
   await p.click('[data-mood="full"]');await ready();
   assert.equal(await p.locator('#filmTake option').count(),11);
   console.log('Eleven scenes, temporary take restore, local rule, shared fallback, saved draft OK');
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
   await p.reload();await ready();await off();await click('filmContact');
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
   await p.goto(address+'?take=cavalry&origin=check');await ready();await off();
   assert.match(await label('filmTitle'),/セレナ/);await click('filmReturn');
   assert.equal(new URL(p.url()).search,'?origin=check');
   await click('filmContact');assert.match(await label('filmAssets'),/端末/);
   assert.equal(Number(await value('filmSeek')),handoffAt);
   await p.goto(address+'?take=defense');await ready();await off();
   await p.click('#filmPacing summary');assert.equal(await value('filmIntro'),'1100');
   await p.fill('#filmIntro','850');await p.press('#filmIntro','Tab');await ready();
   await click('filmContact');assert.ok(Math.abs(Number(await value('filmSeek'))-1.91)<.001);
   await click('filmAdopt');
   await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('保存済み'));
   assert.equal(new URL(p.url()).search,'');
   await p.reload();await ready();await off();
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
   await p.goto(address+'?take=snipe&left=forest&right=water');await ready();
   const lens=()=>p.locator('#filmCanvas').evaluate(el=>[el.dataset.camera,el.dataset.ground,Math.round(el.dataset.pan)]);
   const windows=()=>p.locator('#filmCanvas').evaluate(el=>[Number(el.dataset.leftPan),Number(el.dataset.rightPan)]);
   assert.deepEqual(await lens(),['split','forest-water',0]);
   assert.equal(await value('filmCamera'),'split');
   const startWindows=await windows();
   await click('filmContact');await ready();
   const stopWindows=await windows();
   assert.ok(stopWindows.every((x,i)=>x>startWindows[i]+50));
   await click('filmFirst');await ready();
   assert.deepEqual(await windows(),startWindows);
   await p.selectOption('#filmCamera','auto');await ready();
   assert.deepEqual(await lens(),['arrow','forest-water',0]);
   const beforeLandscape=await label('result');
   const sky=()=>p.getAttribute('#filmCanvas','data-snow');
   const originalWeather=await value('envWeather');
   await p.selectOption('#filmWeather','snow');await ready();
   assert.equal(await value('envWeather'),'snow');assert.equal(await sky(),'true');
   assert.match(await label('filmLocation'),/雪景色/);
   assert.deepEqual(await lens(),['arrow','forest-water',0]);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
   await p.locator('#envWeather').evaluate((el,k)=>{el.value=k;el.dispatchEvent(new Event('change'))},originalWeather);
   await ready();
   assert.equal(await value('filmWeather'),originalWeather);assert.equal(await sky(),'false');
   assert.equal(await label('result'),beforeLandscape);
   await click('filmRelease');const fired=Number(await value('filmSeek'));
   await click('filmContact');const scored=Number(await value('filmSeek'));
   assert.deepEqual(await lens(),['arrow','forest-water',1024]);
   await seek((fired+scored)/2);await ready();
   assert.deepEqual(await lens(),['arrow','forest-water',512]);
   await click('classicMode');await seek((fired+scored)/2);
   assert.ok(await p.isVisible('#rangeFlight')&&!await p.isVisible('#splitDivider'));
   await click('cinemaMode');await ready();
   await p.selectOption('#filmRight','camp');await ready();
   assert.deepEqual(await lens(),['arrow','forest-camp',512]);
   await click('filmMatch');await ready();
   assert.deepEqual(await lens(),['arrow','forest-forest',512]);
   assert.equal(await value('terrain'),'forest');
   await p.selectOption('#filmCamera','shared');await ready();
   assert.deepEqual(await lens(),['still','forest-forest',512]);
   assert.equal(await label('result'),beforeLandscape);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
   await p.goto(address+'?take=showcase&ally=lucas&left=road&right=city&camera=auto&time=evening&mapWeather=03132');await ready();
   assert.equal(await value('filmPeriod'),'evening');assert.equal(await value('envWindSpeed'),'150');
   assert.equal(await sky(),'true');assert.equal(await value('filmWeather'),'blizzard');
   assert.deepEqual(await lens(),['charge','road-city',0]);
   await click('filmContact');await ready();assert.deepEqual(await lens(),['charge','road-city',1024]);
   await p.click('#filmSquad [data-id="gina"]');await ready();
   assert.deepEqual(await lens(),['arrow','road-city',0]);
   assert.equal(await sky(),'true');assert.equal(await value('envWeather'),'blizzard');
   assert.equal(await value('filmPeriod'),'evening');assert.equal(await value('night'),'evening');
   assert.equal(await value('envWindSpeed'),'150');assert.equal(await value('envFogOverlay'),'35');
   await p.selectOption('#filmPeriod','morning');await ready();
   assert.equal(await value('night'),'morning');
   await p.setInputFiles('#filmMapFile',{name:'legacy.json',mimeType:'application/json',
     buffer:Buffer.from(JSON.stringify({format:'valdia-hex-map',view:{night:true}}))});
   await p.waitForFunction(()=>filmPeriod.value==='night');await ready();
   assert.equal(await value('night'),'true');assert.equal(await value('filmWeather'),'clear');
   assert.deepEqual(await lens(),['arrow','road-city',0]);
   console.log('Terrain selection, charge, shared camera, arrow tracking and editor sync OK');
   await p.goto(address+'?take=snipe&camera=split');await ready();
   assert.equal(await value('filmStance'),'snipe');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
   await click('filmAim');await ready();const aim=Number(await value('filmSeek'));
   await click('filmRelease');await ready();const release=Number(await value('filmSeek'));
   await click('filmContact');await ready();
   assert.ok(aim<release&&release<Number(await value('filmSeek')));
   const contact=Number(await value('filmSeek'));
   await click('classicMode');
   const arrowPixels=async u=>{
     await seek(release+(contact-release)*u);
     return p.evaluate(()=>{
       const cv=document.getElementById('rangeFlight');
       if(!cv||cv.hidden)return [0,0];
       const pixels=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
       const count=[0,0];
       for(let j=3;j<pixels.length;j+=4)if(pixels[j]>10)count[(j>>2)%cv.width<cv.width/2?0:1]++;
       return count;
     });
   };
   const outArrow=await arrowPixels(.06),blind=await arrowPixels(.5),incoming=await arrowPixels(.91);
   assert.ok(outArrow[0]>0&&outArrow[1]===0);
   assert.deepEqual(blind,[0,0]);assert.ok(incoming[1]>0&&incoming[0]===0);
   assert.deepEqual(await arrowPixels(.06),outArrow);
   assert.ok(await p.isVisible('#rangePlate'));
   assert.ok(await p.isVisible('#splitDivider'));
   assert.ok(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('scenery/day-fort.webp'))));
   await click('cinemaMode');await ready();
   await p.selectOption('#filmStance','standing');await ready();
   await click('filmRelease');assert.ok(Number(await value('filmSeek'))<release);
   await p.selectOption('#filmStance','snipe');await ready();
   await p.setViewportSize({width:1360,height:870});
   const bowTab=ctx.waitForEvent('page');await click('toStudio');const bow=await bowTab;
   await bow.waitForSelector('body[data-ready="true"]',{timeout:60000});
   assert.equal(new URL(bow.url()).searchParams.get('shooting'),'snipe');
   const count=bow.locator('[data-field="frames"]');
   assert.equal(await count.inputValue(),'24');
   await count.fill('32');await count.press('Tab');
   await bow.click('#to-battle');
   await bow.waitForFunction(()=>document.querySelector('#notice').textContent.includes('元のタブ'),null,{timeout:35000})
     .catch(async e=>{console.warn(await bow.locator('#notice').textContent());throw e});
   await p.bringToFront();await ready();
   assert.match(await label('filmHint'),/32枚/);
   await click('filmAim');await ready();
   assert.match(await label('filmAssets'),/端末/);
   await p.locator('#filmClips button').last().click();await ready();
   assert.equal(await value('filmStance'),'standing');
   assert.ok(await p.isDisabled('#filmStance'));
   console.log('Kneeling shot, standing shot, hold, studio link, 32-frame direct handoff and followup OK');
   await bow.close();
   await p.setViewportSize({width:320,height:760});
   await p.goto(address+'?take=showcase&ally=gareth');await ready();
   for(const [actor,move,frames] of [['gareth','breaker',32],['lucas','couch',24],['mira','cleave',28],['gina','snipe',24],['felix','lunge',24]]){
     await p.click('#filmSquad [data-id='+actor+']');await ready();
     assert.equal(await value('castAlly'),actor);
     const drawing=()=>p.getAttribute('#filmCanvas','data-drawing');
     const fullBody=['gareth','gina','felix'].includes(actor);
     if(fullBody)assert.equal(await drawing(),actor+'-0');
     const bowShot=move==='snipe';
     assert.equal(await value(bowShot?'filmStance':'filmTechnique'),move);
     await click(bowShot?'filmAim':'filmPrepare');await ready();
     const wind=Number(await value('filmSeek'));
     await click('filmContact');await ready();const hit=Number(await value('filmSeek'));
     if(fullBody)assert.equal(await drawing(),actor+(bowShot?'-8':'-7'));
     assert.ok(hit>wind);
     const running=!bowShot&&actor!=='lucas';
     assert.equal(await p.isVisible('#filmFootwork'),running);
     if(running){
       let at=0;
       for(const key of ['right','left','plant']){
         const b=p.locator('#filmFootwork [data-step='+key+']');
         await b.click();await ready();
         assert.equal(await b.getAttribute('aria-current'),'true');
         if(fullBody){
           const frame={right:14,left:17,plant:actor==='gareth'?5:6}[key];
           assert.equal(await drawing(),actor+'-'+frame);
         }
         const now=Number(await value('filmSeek'));
         assert.ok(now>at&&now<hit);
         assert.equal(now>wind,key==='plant');
         at=now;
       }
       await click('filmContact');await ready();
     }
     if(!bowShot){
       assert.ok((await label('filmTrace')).includes(' / '+frames));
       await click('filmFollow');await ready();
       assert.ok(Number(await value('filmSeek'))>hit);
     }
     await click('castMotion');await book('moves');
     assert.equal(await value('moveType'),move);
     assert.equal(await p.locator('#moveSeek').getAttribute('max'),String(frames-1));
     await click('moveKit');
     assert.equal(await label('moveLeft'),'骨格');
     const kitStill=()=>p.evaluate(()=>[moveStill,moveFrame].map(c=>c.toDataURL().length));
     const pair=await kitStill();
     assert.notEqual(pair[0],pair[1]);
     await click('moveNext');assert.ok((await kitStill()).every((n,i)=>n!==pair[i]));
     await click('moveBack');assert.deepEqual(await kitStill(),pair);
     for(const [key,title] of [['moveSole','足元'],['moveMantle','マント']]){
       await click(key);
       assert.equal(await p.locator('#'+key).getAttribute('aria-pressed'),'true');
       assert.ok((await p.locator('#moveFrame').getAttribute('aria-label')).endsWith(title));
       const detail=await kitStill();
       assert.notDeepEqual(detail,pair);assert.notEqual(detail[0],detail[1]);
       await click('moveNext');await click('moveBack');assert.deepEqual(await kitStill(),detail);
       assert.equal(await p.evaluate(()=>moveLens.scrollWidth-moveLens.clientWidth),0);
     }
     await click('moveTorso');assert.deepEqual(await kitStill(),pair);
     await click('moveFull');assert.equal(await label('moveFull'),'上半身を拡大');
     assert.equal(await p.evaluate(()=>moveControls.scrollWidth-moveControls.clientWidth),0);
     await click('moveKit');assert.equal(await label('moveLeft'),'待機');
     await click('bookClose');
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
   }
   await p.selectOption('#filmTechnique','normal');await ready();
   assert.equal(await value('filmTechnique'),'normal');assert.ok(await p.isHidden('#filmFollow'));
   await p.selectOption('#filmTechnique','lunge');await ready();
   assert.equal(await value('filmTechnique'),'lunge');
   console.log('Five 17th squad cuts, markers, pose books and 320px quick switching OK');
   await p.selectOption('#filmTake','riposte');await click('filmLoad');await ready();
   assert.equal(await value('castAlly'),'felix');
   for(const actor of ['mira','gareth','gina','lucas','felix']){
     await p.click('#filmSquad [data-id='+actor+']');await ready();
     assert.equal(await value('filmTake'),'riposte');
     assert.equal(await value('castAlly'),actor);
     const clips=p.locator('#filmClips button');
     assert.equal(await clips.count(),4);
     await clips.last().click();await ready();
     assert.equal(await value(actor==='gina'?'filmStance':'filmTechnique'),
       {mira:'cleave',gareth:'breaker',gina:'snipe',lucas:'couch',felix:'lunge'}[actor]);
     await click('filmContact');await ready();
     const paired=actor==='mira'||actor==='felix';
     assert.equal(await p.locator('#filmStow').isVisible(),paired);
     assert.equal(await p.locator('#filmStowStudio').isVisible(),paired);
     assert.equal(await p.locator('#filmStowReset').isVisible(),false);
     if(paired)assert.match(await label('filmStowSource'),/標準.*32枚/);
     if(paired){
       for(const [k,n] of [['mouth',14],['seat',24],['end',32],['mouth',14]]){
         await p.click('#filmStow [data-stow='+k+']');await ready();
         assert.ok((await label('filmTrace')).includes('納刀 '+n+' / 32'));
       }
     }
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
   }
   console.log('Ripostes switch as four complete exchanges, all five finishers OK');
   await click('castMotion');await p.waitForFunction(()=>castBookDialog.getAttribute('aria-busy')==='false');
   await p.selectOption('#moveType','sheathe');
   await click('matchBlades');
   assert.match(await label('moveLeft'),/ミラ.*長剣/);
   assert.match(await label('moveLabel'),/フェリックス.*短剣/);
   await p.click('#moveStow [data-stow=mouth]');
   const hands=()=>p.evaluate(()=>[moveStill,moveFrame].map(c=>c.toDataURL().length));
   const aligned=await hands();
   await click('moveNext');assert.equal(await value('moveSeek'),'14');
   assert.ok((await hands()).every((n,i)=>n!==aligned[i]));
   await click('moveBack');assert.deepEqual(await hands(),aligned);
   assert.equal(await p.evaluate(()=>moveMatch.scrollWidth-moveMatch.clientWidth),0);
   await p.click('#moveStow [data-stow=seat]');
   assert.equal(await value('moveSeek'),'23');assert.equal(await value('pairDraw'),'0');
   await p.selectOption('#moveType','draw');
   await p.click('#moveStow [data-stow=mouth]');
   assert.equal(await value('moveSeek'),'18');assert.equal(await value('pairDraw'),'100');
   await p.click('#moveStow [data-stow=last]');
   assert.equal(await value('moveSeek'),'31');assert.equal(await value('pairDraw'),'100');
   await click('matchBlades');assert.equal(await label('moveLeft'),'待機');
   console.log('One-frame steps and paired sword/knife motion comparison OK');
   await click('bookClose');console.log('Both sword endings, sheath / draw and release markers OK');
   await click('lineIndex');
   await p.click('#castTroupe [data-person=gina]');
   await p.selectOption('#castSet','acted');
   await p.selectOption('#castLines',{index:15});await click('castScene');await ready();
   assert.equal(await label('filmWords'),'指が……震えてる。');
   assert.match(await label('filmVitals'),/STA 1\/10/);
   await click('readingFace');await book('moves');
   assert.equal(await value('moveType'),'ready');
   assert.equal(await label('moveWords'),'指が……震えてる。');
   assert.match(await label('moveExpression'),/息切れ/);
   assert.equal(await p.isVisible('#moveAudio'),true);
   await p.selectOption('#moveLips','3');await click('moveBlink');
   assert.deepEqual(await p.evaluate(()=>[moveExpression.dataset.lid,moveExpression.dataset.jaw]),['2','3']);
   assert.equal(await p.evaluate(()=>moveAct.scrollWidth<=moveAct.clientWidth),true);
   await click('bookClose');
   await click('readingNext');await ready();assert.match(await label('filmSpeaker'),/迎撃前/);
   await click('readingBack');await ready();assert.equal(await label('filmWords'),'指が……震えてる。');
   await p.selectOption('#readingActor','lucas');await ready();
   assert.match(await label('filmSpeaker'),/ルーカス/);
   await click('readingFace');await book('moves');
   assert.equal(await p.isVisible('#moveAudio'),true);
   assert.equal(await label('moveWords'),await label('filmWords'));
   await click('bookClose');
   assert.notEqual(await value('voicePick'),'');
   assert.equal(await p.isDisabled('#voicePlay'),false);
   await click('readingVoice');await p.waitForSelector('#takeDialog[open]');
   assert.equal(await label('takeWords'),await label('filmWords'));
   assert.equal(await label('takeKind'),'元の声');
   assert.equal(await p.isDisabled('#takeSave'),true);
   assert.equal(await p.evaluate(()=>takeDialog.scrollWidth<=takeDialog.clientWidth),true);
   await click('takeQuit');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
   await click('filmReturn');await ready();
   assert.equal(await p.isHidden('#readingBar'),true);
   console.log('Rehearsal, fatigue, stepping, cast, voiced Lucas and draft restore OK');
   assert.deepEqual(failures,[]);
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1});
