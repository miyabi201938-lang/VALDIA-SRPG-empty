(async()=>{
 const D=window.ValdiaDepthOrder,ns="http://www.w3.org/2000/svg",$=id=>document.getElementById(id),results=[];
 function check(v,label){if(!v)throw Error(label);results.push(label)}
 function el(tag,attrs={}){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e}
 function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
 function png(frame){const c=canvas(80,100),g=c.getContext("2d");g.fillStyle="#386b44";g.fillRect(frame?30:10,10,40,35);g.fillStyle="#744c34";g.fillRect(35,45,10,45);return c.toDataURL("image/png")}
 async function load(src){const im=new Image();im.src=src;await im.decode();return im}
 async function mask(src){const im=await load(src),c=canvas(im.naturalWidth,im.naturalHeight),g=c.getContext("2d",{willReadFrequently:true});g.drawImage(im,0,0);return D.alphaMask(c.width,c.height,g.getImageData(0,0,c.width,c.height).data)}
 async function pixel(x,y){const xml=new XMLSerializer().serializeToString($("board")),url=URL.createObjectURL(new Blob([xml],{type:"image/svg+xml"}));try{const im=await load(url),c=canvas(160,160),g=c.getContext("2d");g.drawImage(im,0,0,160,160);return [...g.getImageData(x,y,1,1).data]}finally{URL.revokeObjectURL(url)}}
 try{
  const a=png(0),b=png(1),m1=await mask(a),m2=await mask(b),union=D.unionMasks([m1,m2]),box={x:40,y:20,w:80,h:100},tile={kind:"object",type:"tree"},placement={c:0,r:0};
  check(a.startsWith("data:image/png"),"PNG encode/decode");check(m1.width===80&&m1.height===100,"native dimensions");
  const rect=(x,y,w=4,h=4)=>({x,y,w,h});
  check(!D.opaqueOverlap(m1,box,{},rect(42,32)),"transparent padding");check(D.opaqueOverlap(m1,box,{},rect(55,35)),"opaque leaf");check(!D.opaqueOverlap(m1,box,{},rect(100,35)),"frame one transparent");check(D.opaqueOverlap(union,box,{},rect(100,35)),"frame union stable");
  check(D.opaqueOverlap(m1,box,{flipX:true},rect(100,35)),"horizontal flip");check(D.opaqueOverlap(m1,box,{rotation:90},rect(105,45)),"rotation");
  const anchor={x:.5,y:.9},f=D.imageFoot(box,placement,anchor);check(f.x===80&&f.y===110,"image contact anchor");
  const group=el("g"),image=el("image",{href:a,x:40,y:20,width:80,height:100});group.append(image);const actor=el("rect",{x:55,y:35,width:8,height:8,fill:"#ff0000"});
  const tree=D.objectEntry({id:"tree",placement,tile,box,node:group,mask:union,anchor});
  const unit=(foot,box)=>D.unitEntry({id:"unit",foot,box,node:actor});const behind=unit({x:59,y:43},rect(55,35,8,8));
  D.apply($("depth"),D.plan([tree,behind]));check($("depth").lastElementChild===group,"behind DOM order");check((await pixel(58,38))[0]<100,"behind raster hidden");
  D.apply($("depth"),D.plan([tree,behind],"unit"));check(group.getAttribute("opacity")==="0.42","selected fade");check((await pixel(58,38))[0]>100,"selected raster visible");
  image.setAttribute("href",b);D.apply($("depth"),D.plan([tree,behind],"unit"));check(group.getAttribute("opacity")==="0.42","frame change does not flicker");image.setAttribute("href",a);
  const front=unit({x:59,y:130},rect(55,35,8,8));D.apply($("depth"),D.plan([tree,front],"unit"));check($("depth").lastElementChild===actor&&group.getAttribute("opacity")==="1","front DOM order and restore");check((await pixel(58,38))[0]===255,"front raster visible");
  actor.setAttribute("x",42);actor.setAttribute("y",32);const side=unit({x:46,y:40},rect(42,32,8,8));D.apply($("depth"),D.plan([tree,side],"unit"));check(group.getAttribute("opacity")==="1","transparent side no fade");check((await pixel(45,35))[0]===255,"transparent raster visible");
  $("result").textContent=results.length+" PASS\n"+results.join("\n");document.body.dataset.status="pass";
 }catch(e){$("result").textContent="FAIL: "+e.message+"\n"+results.join("\n");document.body.dataset.status="fail"}
})();
