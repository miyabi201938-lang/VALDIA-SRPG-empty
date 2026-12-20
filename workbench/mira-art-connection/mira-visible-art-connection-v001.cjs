/* Workbench only / unapproved. Pixel cutouts from confirmed v041, fixed 45-degree illustration.
 * Run locally after decoding the original PNG to RGBA and capturing existing FK frames.
 * No replacement of source images or shared engine.
 */
'use strict';
const fs=require('node:fs'), crypto=require('node:crypto'), assert=require('node:assert/strict');
const path=require('node:path');
const rigDir=process.env.VALDIA_RIG_DIR||path.resolve(__dirname,'../../docs/character-rig');
const {attach}=require(path.join(rigDir,'mira-field-artwork-local-anchor-v037.cjs'));
const W=1025,H=1535;
const defs=[
 {name:'head',bone:'skull',anchor:[536,164],poly:[[355,0],[635,0],[635,235],[606,269],[580,288],[568,288],[561,294],[553,297],[550,303],[535,305],[523,301],[513,289],[502,276],[480,270],[458,267],[447,271],[434,280],[414,284],[355,279]]},
 {name:'chest',bone:'thoracic.T6',anchor:[527,477],poly:[[441,409],[462,395],[483,387],[515,378],[550,386],[582,379],[618,394],[644,419],[631,437],[610,465],[585,499],[557,536],[532,570],[506,605],[487,625],[469,617],[460,590],[455,557],[444,529],[433,500],[424,473],[424,442]]}
];
function inside(x,y,poly){
 let b=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [xi,yi]=poly[i],[xj,yj]=poly[j];
 if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)b=!b;
 }return b;
}
function separate(src){
 const layers=Object.fromEntries(['base',...defs.map(d=>d.name)].map(n=>[n,Buffer.alloc(src.length)]));
 const counts={base:0,head:0,chest:0};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 const i=(y*W+x)*4; let d=defs.find(d=>inside(x+.5,y+.5,d.poly));
 // The original gold collar stays on the armor side of the neck cut.
 const [r,g,b]=src.subarray(i,i+3);
 if(d?.name==='head'&&y>=265&&r>100&&r-g>20&&g-b>55)d=null;
 const name=d?.name||'base';
 src.copy(layers[name],i,i,i+4); if(src[i+3])counts[name]++;
 }
 return {layers,counts};
}
function sockets(frames,mode,t){
 const rest=frames.find(f=>f.mode==='stand'&&f.t===0),now=frames.find(f=>f.mode===mode&&f.t===t);
 if(!rest||!now)throw Error('required captured original FK pose missing');
 // Convert the field projection from its compressed y scale to original-art display units.
 // Art height chosen from source skull/ankle landmarks, not an asserted exact physical fit.
 const sY=(1460-164)/((rest.nodes['foot.talus.R'].anchor[1]+rest.nodes['foot.talus.L'].anchor[1])/2-rest.nodes.skull.anchor[1]);
 const sX=sY*.4539985638739945/.911615274409227;
 const rp=rest.nodes.pelvis.anchor,np=now.nodes.pelvis.anchor;
 const angle=q=>Math.atan2(-q.vertical[0]*sX,q.vertical[1]*sY);
 return Object.fromEntries(defs.map(d=>{
 const a=rest.nodes[d.bone],b=now.nodes[d.bone],delta=[(b.anchor[0]-np[0]-(a.anchor[0]-rp[0]))*sX,(b.anchor[1]-np[1]-(a.anchor[1]-rp[1]))*sY];
 return [d.name,{pivot:d.anchor,delta,angle:angle(b)-angle(a),bone:d.bone,scale:[sX,sY]}];
 }));
}
function over(dst,i,r,g,b,a){
 if(a===0)return;const sa=a/255,da=dst[i+3]/255,out=sa+da*(1-sa);
 if(out===0)return;
 dst[i]=Math.round((r*sa+dst[i]*da*(1-sa))/out);
 dst[i+1]=Math.round((g*sa+dst[i+1]*da*(1-sa))/out);
 dst[i+2]=Math.round((b*sa+dst[i+2]*da*(1-sa))/out);
 dst[i+3]=Math.round(out*255);
}
function moved(dst,layer,sock,d){
 // Existing v037 (via v032) supplies the actual rigid transform. Map three points then invert.
 const [A,B,C]=attach([d.anchor,[d.anchor[0]+1,d.anchor[1]],[d.anchor[0],d.anchor[1]+1]],d.anchor,sock);
 const U=[B[0]-A[0],B[1]-A[1]],V=[C[0]-A[0],C[1]-A[1]];
 assert.ok(Math.abs(Math.hypot(...U)-1)<1e-9&&Math.abs(Math.hypot(...V)-1)<1e-9);
 const mapped=attach(d.poly,d.anchor,sock);
 const loX=Math.max(0,Math.floor(Math.min(...mapped.map(p=>p[0])))-1),hiX=Math.min(W,Math.ceil(Math.max(...mapped.map(p=>p[0])))+2);
 const loY=Math.max(0,Math.floor(Math.min(...mapped.map(p=>p[1])))-1),hiY=Math.min(H,Math.ceil(Math.max(...mapped.map(p=>p[1])))+2);
 for(let y=loY;y<hiY;y++)for(let x=loX;x<hiX;x++){
 const u=x+.5-A[0],v=y+.5-A[1];
 const sx=Math.floor(d.anchor[0]+u*U[0]+v*U[1]),sy=Math.floor(d.anchor[1]+u*V[0]+v*V[1]);
 if(sx>=0&&sx<W&&sy>=0&&sy<H){let i=(sy*W+sx)*4;over(dst,(y*W+x)*4,...layer.subarray(i,i+4));}
 }
 return {from:d.anchor,to:A,delta:sock.delta,angleDegrees:sock.angle*180/Math.PI};
}
function composite(layers,sockets){
 const dst=Buffer.from(layers.base),info={};
 for(const d of [defs[1],defs[0]])info[d.name]=moved(dst,layers[d.name],sockets[d.name],d);
 return {dst,info};
}
function main(){
 const [pngPath,rgbaPath,framesPath,out]=process.argv.slice(2);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(pngPath)).digest('hex'),'790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36');
 const src=fs.readFileSync(rgbaPath);assert.equal(src.length,W*H*4);assert.equal(crypto.createHash('sha256').update(src).digest('hex'),'d9558dd581ecb37b17580890de634ff9cca4b09a17c665bf9a54a65cfaf35160','decoded RGBA mismatch');
 const frames=JSON.parse(fs.readFileSync(framesPath));const {layers,counts}=separate(src);
 fs.mkdirSync(out,{recursive:true});
 for(const [name,rgba] of Object.entries(layers))fs.writeFileSync(out+'/'+name+'.rgba',rgba);
 // Preserve even fully-transparent pixel RGB in rest reconstruction separately; for displayed pixels,
 // compare all RGBA at nonzero alpha. All visible pixels must exactly match the approved original.
 const stand=composite(layers,sockets(frames,'stand',0));let visibleDiff=0;
 for(let i=0;i<src.length;i+=4)if(src[i+3]!==stand.dst[i+3]||src[i+3]&&src.subarray(i,i+4).compare(stand.dst.subarray(i,i+4)))visibleDiff++;
 assert.equal(visibleDiff,0);
 const ready=composite(layers,sockets(frames,'ready',.5));
 // Count newly exposed pixels within original opaque silhouette: not silently inpainted.
 let gaps=0;for(let i=3;i<src.length;i+=4)if(src[i]>240&&ready.dst[i]===0)gaps++;
 fs.writeFileSync(out+'/stand.rgba',stand.dst);fs.writeFileSync(out+'/ready.rgba',ready.dst);
 // A separate provisional backing fills only previously opaque pixels exposed at the
 // neck join and the chest's cut boundary; do not fill the moved head silhouette.
 // Neck samples are existing visible skin/collar pixels; chest uses original dark cloth.
 const patched=Buffer.from(ready.dst), backing=Buffer.alloc(src.length);
 const filled={neck:0,chest:0};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=(y*W+x)*4;
  if(src[i+3]<241||patched[i+3]!==0)continue;
  if(layers.head[i+3]&&y>=266&&y<=305&&x>=468&&x<=578){
   src.copy(backing,i,i,i+4);filled.neck++;
  }else if(layers.chest[i+3]){
   const sx=425+((x-425)%26+26)%26,sy=909+((y-909)%25+25)%25,si=(sy*W+sx)*4;
   backing.set([src[si],src[si+1],src[si+2],255],i);filled.chest++;
  }
  if(backing[i+3])backing.copy(patched,i,i,i+4);
 }
 fs.writeFileSync(out+'/ready-backed.rgba',patched);fs.writeFileSync(out+'/backing.rgba',backing);
 const checker=Buffer.alloc(patched.length);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let i=(y*W+x)*4,c=((x>>5)+(y>>5))%2?225:170;
  checker.set([c,c,c,255],i);over(checker,i,...patched.subarray(i,i+4));
 }
 fs.writeFileSync(out+'/ready-checker.rgba',checker);
 const result={sourceSha256:'790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36',counts,visibleDiff,stand:stand.info,ready:ready.info,newlyExposedOpaquePixels:gaps,provisionalUnderlayPixels:filled,testOnly:true,scope:'two real visible artwork parts; other anatomy, weapon and cape remain base; localized provisional gap fill only; full hidden surfaces not reconstructed'};
 fs.writeFileSync(out+'/result.json',JSON.stringify(result,null,2));console.log(result);
}
if(require.main===module)main();
module.exports={separate,sockets,composite};
