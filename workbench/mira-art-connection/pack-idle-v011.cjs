const fs=require('fs'),path=require('path'),assert=require('assert/strict'),sharp=require('sharp'),crypto=require('crypto');
const [input,out,framesDir]=process.argv.slice(2);
(async()=>{const meta=await sharp(input).metadata();assert.deepEqual([meta.width,meta.height,meta.hasAlpha],[1536,1024,true]);const width=512,height=512;let items=[],metrics=[];fs.mkdirSync(out,{recursive:true});fs.mkdirSync(framesDir,{recursive:true});
for(let i=0;i<6;i++){
 const rect={left:(i%3)*512,top:Math.floor(i/3)*512,width:512,height:512};
 // All six use the same uniform scale and padding, preserving the common run ground baseline.
 const tile=await sharp(input).extract(rect).resize(460,460,{fit:'fill'}).png().toBuffer();
 const b=await sharp({create:{width,height,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:tile,left:26,top:15}]).png().toBuffer();
 const {data}=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let xmin=width,ymin=height,xmax=-1,ymax=-1,zero=0,opaque=0,edge=0;for(let y=0;y<height;y++)for(let x=0;x<width;x++){let a=data[(y*width+x)*4+3];if(!a)zero++;if(a>=250)opaque++;if(a>=128){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);if(!x||!y||x===width-1||y===height-1)edge++}}
 assert.ok(zero>0&&opaque>0&&edge===0);const name='ミラ_v011_待機構え_透過_'+String(i+1).padStart(2,'0')+'.png';fs.writeFileSync(path.join(framesDir,name),b);items.push({name,pngBase64:b.toString('base64')});metrics.push({i,width,height,zero,opaque,edge,bodyBounds:[xmin,ymin,xmax,ymax],sha:crypto.createHash('sha256').update(b).digest('hex')});}
 assert.equal(new Set(metrics.map(x=>x.sha)).size,6);
 for(const [pose,label] of [['idle','待機'],['ready','構え']]){const pack={schema:'valdia-battle-preview-frames',version:1,pose,facing:'right',frameMs:240,anchorX:.52,anchorY:.90,frames:items};fs.writeFileSync(path.join(out,'ミラ_v011_'+label+'6フレーム_試作読込.json'),JSON.stringify(pack));}
 console.log(JSON.stringify({grid:[3,2],width,height,scale:460/512,padding:[26,15],anchor:[.52,.90],frameMs:240,metrics},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
