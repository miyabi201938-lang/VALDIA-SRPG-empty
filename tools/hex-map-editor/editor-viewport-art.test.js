const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('./map-exterior.js'),C=require('./viewport-cull.js');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const cell=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const area=p=>Math.abs(p.reduce((s,v,i)=>s+v[0]*p[(i+1)%p.length][1]-v[1]*p[(i+1)%p.length][0],0))/2;
for(const [cols,rows] of [[1,1],[1,7],[7,1],[2,2],[3,4],[22,16],[80,80]]){
 const d=E.closedOutline(cols,rows);assert.ok(d&&d.endsWith(' Z'));
 const p=d.slice(1,-2).split(' L').map(s=>s.split(',').map(Number));
 const original=E.outline(cols,rows).split(' ').filter(x=>x.startsWith('M')).length;
 assert.equal(p.length,original);
 assert.ok(Math.abs(area(p)-area(cell)*cols*rows)<.01,cols+'x'+rows+' clip area differs');
 // Every original border segment is part of the closed path, never an internal edge.
 const key=(a,b)=>[a.map(x=>x.toFixed(3)).join(','),b.map(x=>x.toFixed(3)).join(',')].sort().join('|');
 const expected=new Set([...E.outline(cols,rows).matchAll(/M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)/g)].map(m=>key([+m[1],+m[2]],[+m[3],+m[4]])));
 assert.deepEqual(new Set(p.map((v,i)=>key(v,p[(i+1)%p.length]))),expected);
 if(cols===22)console.log('22x16 board clip: '+(cols*rows)+' polygons -> one path, '+p.length+' boundary edges');
}
function node(a={}){return {localName:'image',getAttribute:k=>a[k]??null,hasAttribute:k=>k in a,setAttribute:(k,v)=>a[k]=v,removeAttribute:k=>delete a[k],querySelectorAll:()=>[]}}
const grid=[],art=[],hits=[];
for(let r=0;r<16;r++)for(let c=0;c<22;c++){
 const p=E.pos(c,r),base=node({'data-night-tone':'true'}),im=node({'data-night-tone':'true','data-ground-image':'true'}),hit=node({fill:'transparent'}),g=node({transform:'translate('+p.x+' '+p.y+')'});
 g.querySelectorAll=()=>[base,im];grid.push(g);art.push(base,im);hits.push(hit);
}
const middle=node({'data-edit-image':'0',x:9000,y:6000,width:100,height:100}),tree=node({'data-edit-image':'1',x:9000,y:6000,width:100,height:100}),special=node({'data-edit-image':'2',x:9000,y:6000,width:100,height:100}),connection=node({'data-edit-image':'3',x:9000,y:6000,width:100,height:100});
const board={querySelectorAll:s=>s.startsWith(':scope')?grid:[middle,tree,special,connection]};
const tiles=new Map([['m',{}],['t',{}],['light',{lightSource:true}],['river',{connection:{assetType:'river'}}]]);
const objects=[{id:'m'},{id:'t'},{id:'light',c:17,r:12},{id:'river'}],reentry=[];
const index=C.create({bucketSize:513.4*3,setHidden:(e,on)=>on?e.node.setAttribute('data-object-viewport-hidden','true'):e.node.removeAttribute('data-object-viewport-hidden'),onShow:e=>reentry.push(e.node)});
const start=html.indexOf('function indexEditorViewportArt('),end=html.indexOf('function rebuildObjectViewport()',start);
const ctx={BASE:{w:513.4,h:592.777},pos:E.pos,objectSize:()=>({w:100,h:100}),ValdiaAnimationPhase:require('./animation-phase')};vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);ctx.indexEditorViewportArt(index,C,board,tiles,objects);
assert.equal(index.entries.length,707);let stats=index.update({x:0,y:0,w:1600,h:1200});
assert.ok(stats.visibleGround<50&&stats.checked<150);assert.ok(middle.hasAttribute('data-object-viewport-hidden')&&tree.hasAttribute('data-object-viewport-hidden'));
assert.ok(special.hasAttribute('data-object-viewport-hidden')&&!connection.hasAttribute('data-object-viewport-hidden')&&hits.every(n=>!n.hasAttribute('data-object-viewport-hidden')));
index.update({x:8800,y:5800,w:500,h:500});assert.ok(!middle.hasAttribute('data-object-viewport-hidden')&&reentry.includes(tree)&&reentry.includes(special));index.showAll();assert.ok(art.every(n=>!n.hasAttribute('data-object-viewport-hidden')));
assert.ok(html.includes('[data-canvas-ground-hidden],[data-pixi-ground-hidden],[data-pixi-middle-hidden],[data-object-viewport-hidden]'));assert.ok(html.includes('url(#editorGroundClip)'));assert.ok(!html.includes('url(#clip-'+String.fromCharCode(34)));
console.log('PASS 352 cells, ordinary middle/object culling, ground hit retained, glow reentry, river unchanged, export marker removal');
console.log('Initial bounded view: '+stats.visibleGround+' of 704 ground paint nodes visible, '+stats.checked+' candidates (not a timing benchmark)');
