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
   assert.match(await label('filmWords'),/私が前/);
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
   await load('cavalry');assert.match(await label('filmWords'),/セレナ/);
   await seek(2.78);await out(p,'spear','#filmCanvas');
   await load('retreat');await seek(4.8);assert.match(await label('filmSpeaker'),/撤退/);
   await load('evade');assert.match(await label('filmSpeaker'),/迎撃前/);await click('filmContact');assert.match(await label('filmSpeaker'),/回避/);
   await load('defense');assert.match(await label('filmSpeaker'),/迎撃前/);await click('filmContact');assert.match(await label('filmState'),/瀕死/);
   await click('filmReturn');
   assert.equal(await value('filmHp'),'6');assert.equal(await value('filmSta'),'1');
   await click('filmSpeech');
   assert.equal(await p.locator('#filmLines option').count(),require('../battle-presentation-editor/speech-library.json').profiles.mira.length+1);
   await p.selectOption('#filmLines','0');assert.match(await value('speechText'),/私が前/);
   await p.fill('#speechText','試写の合図だ。');await click('speechSave');await click('cinemaMode');
   assert.equal(await label('filmWords'),'試写の合図だ。');
   await seek(3.99);assert.match(await label('filmSpeaker'),/防御/);
   await click('filmFirst');
   await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('保存済み'));
   await p.reload();await ready();
   assert.equal(await value('filmHp'),'6');assert.equal(await label('filmWords'),'試写の合図だ。');
   await p.click('[data-mood="full"]');await ready();
   console.log('Five scenes, temporary take restore, local rule, shared fallback, saved draft OK');
   const opened=ctx.waitForEvent('page');await click('toStudio');const studio=await opened;
   await studio.waitForSelector('body[data-ready="true"]',{timeout:60000});
   await out(studio,'studio-live');
   assert.equal(await studio.locator('[data-field="hold"]').inputValue(),'90');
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
   assert.deepEqual(timing.durations,[90,90,168,90,90,90]);assert.equal(timing.impact,2);
   const handoffAt=Number(await value('filmSeek'));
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
   assert.deepEqual(failures,[]);
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1});
