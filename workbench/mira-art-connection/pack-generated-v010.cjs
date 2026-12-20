const fs=require('fs'),path=require('path'),assert=require('assert/strict'),sharp=require('sharp'),crypto=require('crypto');
const [input,out,framesDir]=process.argv.slice(2);
(async()=>{const meta=await sharp(input).metadata();assert.equal(meta.width%3,0);assert.equal(meta.height%2,0);assert.ok(meta.hasAlpha);const width=meta.width/3,height=meta.height/2;let items=[],metrics=[];fs.mkdirSync(out,{recursive:true});fs.mkdirSync(framesDir,{recursive:true});for(let i=0;i<6;i++){
 const rect={left:(i%3)*width,top:Math.floor(i/3)*height,width,height};
 const b=await sharp(input).extract(rect).png().toBuffer(),{data,info}=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let xmin=width,ymin=height,xmax=-1,ymax=-1,zero=0,opaque=0,edge=0;for(let y=0;y<height;y++)for(let x=0;x<width;x++){let a=data[(y*width+x)*4+3];if(!a)zero++;if(a>=250)opaque++;if(a>=128){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);if(!x||!y||x===width-1||y===height-1)edge++}}
 assert.ok(zero>0&&opaque>0&&edge===0);const name='ミラ_v010_画像生成疾走_透過_'+String(i+1).padStart(2,'0')+'.png';fs.writeFileSync(path.join(framesDir,name),b);items.push({name,pngBase64:b.toString('base64')});metrics.push({i,width,height,zero,opaque,edge,bodyBounds:[xmin,ymin,xmax,ymax],sha:crypto.createHash('sha256').update(b).digest('hex')});}
 assert.equal(new Set(metrics.map(x=>x.sha)).size,6);
 const pack={schema:'valdia-battle-preview-frames',version:1,pose:'move',facing:'right',frameMs:90,anchorX:.52,anchorY:.90,frames:items};fs.writeFileSync(path.join(out,'ミラ_v010_画像生成疾走6フレーム_試作読込.json'),JSON.stringify(pack));console.log(JSON.stringify({grid:[3,2],width,height,anchor:[.52,.90],metrics},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
