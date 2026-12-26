/* Build an offline, single-file edition. Reference PNGs are opt-in, outside Git. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const [target,paintedMira,paintedLucas,artFolder,turnaround]=process.argv.slice(2);
const sheets=[paintedMira,paintedLucas].filter(Boolean);
if(!target||![0,2].includes(sheets.length))throw Error('node build.cjs output.html [mira-sheet.png lucas-sheet.png [mira-art-folder [turn.png]]]');
const read=name=>fs.readFileSync(path.resolve(__dirname,name),'utf8');
const image=name=>fs.readFileSync(name).toString('base64');
const face=path.resolve(__dirname,'../../../characters/mira/personality_reference/mira_front_bust_short_ponytail.png');
// Optional art remains outside the repository. Accept only the known transport
// schema. Never include arbitrary file contents in an inline script.
function drawings(folder){
  if(!folder)return '';
  const packs=Object.create(null);
  const Pack=require('../../../tools/battle-editor-v04/frame-pack.js');
  const master=fs.readFileSync(path.join(folder,'mira_static_v041.png'));
  const hash=require('node:crypto').createHash('sha256').update(master).digest('hex');
  if(hash!=='790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36')throw Error('Expected Mira v041.');
  for(const name of fs.readdirSync(folder).filter(s=>s.toLowerCase().endsWith('.json'))){
    const data=JSON.parse(fs.readFileSync(path.join(folder,name),'utf8'));
    const meta=Pack.metadata(data);
    if(packs[meta.pose])throw Error('Duplicate action in private drawings');
    packs[meta.pose]={...meta,frames:data.frames.map(({name,pngBase64})=>({name,pngBase64}))};
  }
  const share=packs.ready&&JSON.stringify(packs.ready.frames)===JSON.stringify(packs.idle?.frames);
  if(share)delete packs.ready.frames;
  return 'window.VALDIA_INPUT='+JSON.stringify({packs,full:master.toString('base64')}).replaceAll('<','\\u003C')+';'+
    (share?'VALDIA_INPUT.packs.ready.frames=VALDIA_INPUT.packs.idle.frames;':'');
}
let page=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>\n'+read(src.split("?")[0]).replace(/<\/script/gi,'<\\/script')+'\n</script>')
  .replace('<!-- PRIVATE_SAMPLES -->',()=>{
    const data=sheets.length?{mira:image(sheets[0]),lucas:image(sheets[1]),face:image(face),...(turnaround?{turn:image(turnaround)}:{})}:null;
    return '<script>'+drawings(artFolder)+'window.VALDIA_EXAMPLES='+JSON.stringify(data)+';'+(!data?'window.VALDIA_FRONT="'+image(face)+'";':'')+'</script>';
  });
fs.writeFileSync(path.resolve(target),page);
console.log('Built',target,Buffer.byteLength(page),'bytes.');
