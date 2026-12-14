// Built-in drafting graphics; not approved character artwork or shared-library assets.
(function(root){"use strict";
const people=Object.freeze([
 {id:"mira",name:"ミラ",color:"#748da6",role:"mobile"},
 {id:"gareth",name:"ガレス",color:"#52765b",role:"heavy"},
 {id:"lucas",name:"ルーカス",color:"#a74d50",role:"cavalry"},
 {id:"gina",name:"ジーナ",color:"#b67a3d",role:"archer"},
 {id:"felix",name:"フェリックス",color:"#8064a1",role:"tactics"},
 {id:"enemy-infantry",name:"敵歩兵",color:"#9b5555",role:"mobile",enemy:true},
 {id:"enemy-archer",name:"敵弓兵",color:"#a77b4b",role:"archer",enemy:true},
 {id:"enemy-heavy",name:"敵重装兵",color:"#69717f",role:"heavy",enemy:true},
 {id:"enemy-cavalry",name:"敵騎兵",color:"#956076",role:"cavalry",enemy:true},
 {id:"enemy-captain",name:"敵隊長",color:"#bd9856",role:"captain",enemy:true},
 {id:"enemy-tactics",name:"敵戦術兵",color:"#7b7392",role:"tactics",enemy:true}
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
 if(!p.enemy&&(p.role==="archer"||p.role==="mobile")){ellipse(226,190,24,49,dark)}
 ellipse(180,146,p.role==="heavy"?65:57,81,dark);
 ellipse(180,147,p.role==="heavy"?56:48,70,light);
 poly([[126,136],[133,91],[161,65],[201,65],[233,95],[237,131],[204,111],[177,126],[151,114]],dark);
 if(p.enemy){poly([[116,132],[120,92],[150,60],[210,60],[240,92],[244,132],[224,145],[136,145]],dark);if(p.role==="heavy")poly([[125,140],[235,140],[226,193],[134,193]],dark);if(p.role==="captain")poly([[159,61],[180,23],[201,61]],light)}
 poly([[122,270],[180,304],[238,270],[217,322],[180,342],[143,322]],dark);
 if(p.role==="heavy"){poly([[35,301],[95,270],[131,305],[117,350],[40,350]],dark);poly([[325,301],[265,270],[229,305],[243,350],[320,350]],dark)}
 if(p.role==="cavalry"){poly([[202,316],[228,299],[284,435],[260,445]],dark)}
 if(p.role==="archer"){poly([[47,275],[60,268],[100,404],[87,411]],dark)}
 if(p.role==="tactics"){poly([[216,334],[284,334],[284,411],[216,411]],dark)}
 g.fillStyle=dark;g.fillRect(58,390,244,62);
 g.fillStyle="#ffffff";g.font="bold 24px sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(p.name+"（仮）",180,421,226);
 return c.toDataURL("image/png");
}
// Shared, cached procedural previews. No shared asset registration or persistent state.
const cache=new Map(),urls=new Map();
function identify(id="",name="",role="",side="enemy"){
 const key=String(id),n=String(name),r=String(role)+" "+key+" "+n;
 const known=people.find(p=>p.id===key||(!p.enemy&&(n===p.name||n.startsWith(p.name+"・")||n===p.name+"（仮）")));
 if(known)return known;
 const match=/captain|隊長|指揮官/i.test(r)?"captain":/heavy|armor|重装|護衛重装/i.test(r)?"heavy":/archer|bow|弓/i.test(r)?"archer":/cavalry|lance|騎兵|槍/i.test(r)?"cavalry":/tactics|signal|戦術|通信/i.test(r)?"tactics":"infantry";
 return people.find(p=>p.id==="enemy-"+match);
}
function canvasFor(person,kind="battle",canvasFactory=()=>document.createElement("canvas")){
 const c=canvasFactory(),field=kind==="field",face=kind==="face";
 c.width=face?96:field?64:180;c.height=face?96:field?80:300;
 const g=c.getContext("2d");if(!g)throw Error("仮素材を描画できません");
 g.scale(c.width/180,c.height/300);
 const dark="#202a34",color=person.color;
 const poly=(points,fill)=>{g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill()};
 const oval=(x,y,rx,ry,fill)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill()};
 if(face){oval(90,130,77,113,dark);oval(90,110,49,77,color);poly([[26,91],[39,38],[90,18],[142,38],[154,91],[90,70]],dark);poly([[15,286],[26,211],[66,182],[114,182],[154,211],[165,286]],color)}
 else{
 const heavy=person.role==="heavy";
 if(person.role==="cavalry"){oval(95,202,68,37,dark);poly([[123,205],[142,157],[164,151],[172,179],[146,224]],dark);for(const x of [48,116])poly([[x,214],[x+16,214],[x+10,286],[x-5,286]],dark)}
 const y=person.role==="cavalry"?-27:0;
 oval(90,52+y,27,32,dark);oval(90,53+y,22,26,color);
 if(person.enemy)poly([[61,47+y],[64,25+y],[90,13+y],[116,25+y],[119,47+y]],dark);
 if(person.role==="captain")poly([[81,22+y],[90,0],[100,22+y]],color);
 poly([[90,79+y],[heavy?39:56,91+y],[heavy?27:42,154+y],[62,169+y],[60,193+y],[120,193+y],[118,169+y],[heavy?153:138,154+y],[heavy?141:124,91+y]],dark);
 poly([[90,84+y],[62,103+y],[65,177+y],[115,177+y],[118,103+y]],color);
 poly([[62,184+y],[85,184+y],[80,284+y],[55,284+y]],dark);poly([[95,184+y],[118,184+y],[125,284+y],[100,284+y]],dark);
 if(heavy)poly([[22,112+y],[61,98+y],[71,158+y],[48,186+y],[25,159+y]],color);
 if(person.role==="archer")poly([[142,87+y],[151,90+y],[170,146+y],[151,207+y],[142,210+y],[160,146+y]],color);
 else if(person.role==="tactics")poly([[124,112+y],[155,112+y],[155,154+y],[124,154+y]],color);
 else poly([[130,154+y],[137,151+y],[151,61+y],[161,55+y],[164,70+y],[145,155+y],[153,158+y],[150,165+y],[127,162+y]],color);
 }
 if(!field){g.fillStyle=dark;g.fillRect(47,face?232:280,86,face?54:20);g.fillStyle="#fff";g.font=face?"bold 33px sans-serif":"bold 15px sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText("仮",90,face?259:290)}
 return c;
}
function previewCanvas(id,name,role,side,kind="field"){const p=identify(id,name,role,side),key=p.id+":"+kind;if(!cache.has(key))cache.set(key,canvasFor(p,kind));return cache.get(key)}
function previewUrl(id,name,role,side,kind="battle"){const p=identify(id,name,role,side),key=p.id+":"+kind;if(!urls.has(key))urls.set(key,previewCanvas(p.id,"","",side,kind).toDataURL("image/png"));return urls.get(key)}
const api={entries,draw,people,identify,canvasFor,previewCanvas,previewUrl};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaDialoguePlaceholders=api;
})(typeof globalThis!=="undefined"?globalThis:this);
