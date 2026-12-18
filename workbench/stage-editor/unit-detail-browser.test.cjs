const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const html=fs.readFileSync(require('node:path').join(__dirname,'integration-preview.html'),'utf8'),js=fs.readFileSync(require('node:path').join(__dirname,'integration-preview.js'),'utf8'),cat=require('../../tools/character-skills/catalog.json').skills;
 const css=html.match(/<style>[\s\S]*?<\/style>/)[0],dialog=html.match(/<dialog id="unitDetail"[\s\S]*?<\/dialog>/)[0];
 const browser=await chromium.launch({args:['--no-sandbox']});
 try{for(const width of [320,390,430]){
 const page=await browser.newPage({viewport:{width,height:680},isMobile:true,hasTouch:true});
 await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">'+css+dialog);
 await page.evaluate(({source,skills})=>{
 const u={id:'gareth',characterId:'gareth',name:'ガレス',side:'ally',hp:26,maxHp:26,sp:3,maxSp:10,sta:10,maxSta:10,atk:15,def:7,dex:9,agi:3,move:2,range:1,className:'重装兵',level:1,weaponId:'axe',weaponProfiles:[{id:'axe',name:'標準斧'}],armorNames:['重装型'],skillDefinitions:skills.filter(s=>['bodyguard','fortify','gareth_stand'].includes(s.id))};
 const $=id=>document.getElementById(id),game={snapshot:()=>({phase:'ally',units:[u],experience:{units:[{id:'gareth',level:1,exp:0}]}})},pendingMove=null;
 window.ValdiaDialoguePlaceholders={previewUrl:()=>''};
 new Function('$','game','pendingMove',source+';openUnitDetail("gareth");')($,game,pendingMove);
 },{source:js.slice(js.indexOf('function skillDetailLines'),js.indexOf('function renderUnitCard')),skills:cat});
 const vals=await page.evaluate(()=>{const el=id=>document.getElementById(id),stat=el('unitDetailStats'),rows=[...stat.children],skill=el('unitDetailActive').querySelector('details');return {cols:getComputedStyle(stat).gridTemplateColumns,statHeight:stat.getBoundingClientRect().height,detailWidth:el('unitDetail').clientWidth,scrollWidth:el('unitDetail').scrollWidth,skillsTop:skill.getBoundingClientRect().top,rows:rows.map(r=>({width:r.clientWidth,scroll:r.scrollWidth})),skillClosed:!skill.open}});
 assert.equal(vals.cols.split(' ').length,2);assert.ok(vals.statHeight<150);assert.ok(vals.scrollWidth<=vals.detailWidth+1);assert.ok(vals.rows.every(r=>r.scroll<=r.width+1));assert.equal(vals.skillClosed,true);
 await page.locator('#unitDetailActive summary').first().click();assert.equal(await page.locator('#unitDetailActive details').first().getAttribute('open'),'');assert.match(await page.locator('#unitDetailActive details').first().innerText(),/肩代わり|75%/);
 console.log(width,JSON.stringify(vals));await page.close()
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
