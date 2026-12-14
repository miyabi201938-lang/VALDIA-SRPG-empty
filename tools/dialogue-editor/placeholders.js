// Built-in drafting graphics; not approved character artwork or shared-library assets.
(function(root){"use strict";
const people=Object.freeze([
 {id:"mira",name:"ミラ",color:"#748da6",role:"mobile"},
 {id:"gareth",name:"ガレス",color:"#52765b",role:"heavy"},
 {id:"lucas",name:"ルーカス",color:"#a74d50",role:"cavalry"},
 {id:"gina",name:"ジーナ",color:"#b67a3d",role:"archer"},
 {id:"felix",name:"フェリックス",color:"#8064a1",role:"tactics"}
].map(Object.freeze));
const entries=Object.freeze(Object.fromEntries(people.map(p=>["builtin-placeholder-"+p.id,Object.freeze({name:p.name+"（仮）",kind:"portrait",person:p.id})])));
function draw(id,canvasFactory=()=>document.createElement("canvas")){
 const a=Object.hasOwn(entries,id)?entries[id]:null;if(!a)throw Error("内蔵仮素材が不明");
 const p=people.find(x=>x.id===a.person),c=canvasFactory();c.width=360;c.height=480;
 const g=c.getContext("2d");if(!g)throw Error("仮素材を描画できません");
 const poly=(points,color)=>{g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=color;g.fill()};
 const ellipse=(x,y,rx,ry,color)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill()};
 const dark="#202a34",light=p.color;
 // Broad shoulders and a head silhouette, with small role-specific distinctions.
 const shoulder=p.role==="heavy"?35:62;
 poly([[180,230],[120,249],[shoulder,285],[18,396],[18,468],[342,468],[342,396],[360-shoulder,285],[240,249]],dark);
 poly([[180,250],[117,265],[shoulder+8,300],[35,398],[35,455],[325,455],[325,398],[352-shoulder,300],[243,265]],light);
 poly([[152,218],[208,218],[208,264],[180,292],[152,264]],dark);
 if(p.role==="archer"||p.role==="mobile"){ellipse(226,190,24,49,dark)}
 ellipse(180,146,p.role==="heavy"?65:57,81,dark);
 ellipse(180,147,p.role==="heavy"?56:48,70,light);
 poly([[126,136],[133,91],[161,65],[201,65],[233,95],[237,131],[204,111],[177,126],[151,114]],dark);
 poly([[122,270],[180,304],[238,270],[217,322],[180,342],[143,322]],dark);
 if(p.role==="heavy"){poly([[35,301],[95,270],[131,305],[117,350],[40,350]],dark);poly([[325,301],[265,270],[229,305],[243,350],[320,350]],dark)}
 if(p.role==="cavalry"){poly([[202,316],[228,299],[284,435],[260,445]],dark)}
 if(p.role==="archer"){poly([[47,275],[60,268],[100,404],[87,411]],dark)}
 if(p.role==="tactics"){poly([[216,334],[284,334],[284,411],[216,411]],dark)}
 g.fillStyle=dark;g.fillRect(58,390,244,62);
 g.fillStyle="#ffffff";g.font="bold 24px sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(p.name+"（仮）",180,421,226);
 return c.toDataURL("image/png");
}
const api={entries,draw,people};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaDialoguePlaceholders=api;
})(typeof globalThis!=="undefined"?globalThis:this);
