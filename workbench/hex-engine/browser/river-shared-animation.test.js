const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../../..'),base='https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/';
const index=JSON.parse(fs.readFileSync(path.join(root,'maps/terrain/masters/library-index.json'),'utf8'));
const files=['workbench/hex-engine/hex-terrain-connection-engine.js','workbench/hex-engine/adapters/readonly-editor-adapter.js','workbench/hex-engine/adapters/connection-editor-adapter.js','workbench/hex-engine/browser/connection-editor-runtime.js'];
class Node{
 constructor(tag){this.tag=tag;this.attrs={};this.children=[]}
 setAttribute(k,v){this.attrs[k]=String(v)}
 getAttribute(k){return this.attrs[k]??null}
 append(...children){for(const child of children){if(child.parent)child.parent.children=child.parent.children.filter(n=>n!==child);child.parent=this;this.children.push(child)}}
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
const ctx={document:{baseURI:base+'tools/hex-map-editor/index.html',createElementNS:(_,tag)=>new Node(tag)},URL,console};vm.createContext(ctx);
for(const file of files)vm.runInContext(fs.readFileSync(path.join(root,file),'utf8').replace(/^<!--[^]*?-->/,''),ctx,{filename:file});
const shared=index.tiles.filter(t=>t.id.startsWith('decal-river-custom-7f42f921e0f1e9d2-')&&t.connection?.assetType==='river'&&t.connection.textureStorage==='master-relative-v1');assert.equal(shared.length,3);
function tiles(assetBase,game=false){return shared.map(t=>({...t,[game?'image':'src']:assetBase+t.image,animation:{...t.animation,frame2Src:assetBase+t.animation.frame2Image}}))}
const make=(t,c,r)=>({id:t.id,c,r,layer:'decoration',scale:100,rotation:0});
for(const [assetBase,isGame] of [[base+'maps/terrain/masters/',false],[base+'maps/terrain/masters/',true],['https://raw.githubusercontent.com/miyabi201938-lang/VALDIA-SRPG-empty/abc/maps/terrain/masters/',false]]){
 ctx.document.baseURI=isGame?base+'workbench/stage-editor/integration-preview.html':base+'tools/hex-map-editor/index.html';
 const ts=tiles(assetBase,isGame);
 for(const name of ['straight','curve','junction']){
  const tile=ts.find(t=>t.id.endsWith(name)),state={tiles:ts,cols:5,rows:5,cells:{},objects:[make(tile,2,2)],night:false};
  const target=new Node('g'),result=ctx.ValdiaHexConnectionRuntime.render(target,state,{boundedRiverJunctions:true});
  assert.ok(result.ok,JSON.stringify(result.report?.errors));const frames=flatten(target).filter(n=>n.attrs['data-river-animation']);
  assert.ok(frames.length>0,name+' missing animation frame for '+assetBase);
  for(const n of frames){const a=n.valdiaRiverAnimation;assert.equal(a.ms,500);assert.ok(a.second.startsWith(assetBase));assert.match(a.second,/-f2[-.]/);assert.notEqual(a.first,a.second)}
  console.log('PASS shared '+name+' '+(isGame?'player':assetBase.includes('raw.')?'pinned':'editor')+' '+frames.length+' animated nodes');
 }
}
// The original static, unanimated river stays static; no synthetic frames.
const basic=index.tiles.find(t=>t.id==='decal-river-straight-composite'),staticTarget=new Node('g');
ctx.document.baseURI=base+'tools/hex-map-editor/index.html';
const staticResult=ctx.ValdiaHexConnectionRuntime.render(staticTarget,{tiles:[{...basic,src:base+'maps/terrain/masters/'+basic.image}],cols:4,rows:4,cells:{},objects:[make(basic,1,1)],night:false},{boundedRiverJunctions:true});
assert.ok(staticResult.ok);assert.equal(flatten(staticTarget).filter(n=>n.attrs['data-river-animation']).length,0);
console.log('PASS original static river remains static');
// Guard URL forms, including exact registered PNG pairing and inline legacy.
const source=fs.readFileSync(path.join(root,files[3]),'utf8'),start=source.indexOf('function riverSecondFrame('),end=source.indexOf('function markRiverNight(');
vm.runInContext(source.slice(start,end),ctx);const pair=ts=>ts.connection.material.waterMaterial;
const first=base+'maps/terrain/masters/'+pair(shared[0]).textureImage,second=base+'maps/terrain/masters/'+pair(shared[0]).frame2TextureImage;
assert.equal(ctx.riverSecondFrame(first,second),second);
for(const bad of [second+'?x=1',second.replace('https://miyabi201938-lang.github.io','https://example.com'),first,second.replace('-f2-','-other-'),'javascript:alert(1)','data:image/svg+xml,abc'])assert.equal(ctx.riverSecondFrame(first,bad),null);
assert.equal(ctx.riverSecondFrame(first,'data:image/png;base64,iVBORw0KGgoAAA='),'data:image/png;base64,iVBORw0KGgoAAA=');
console.log('PASS paired-URL validation / legacy inline PNG');
