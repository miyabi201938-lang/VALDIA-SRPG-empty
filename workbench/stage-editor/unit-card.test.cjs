const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=ext=>fs.readFileSync(path.join(__dirname,"integration-preview."+ext),"utf8"),js=read("js"),html=read("html");
function el(){return {children:[],classList:{toggle(k,v){this[k]=v}},append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v},height:400,getBoundingClientRect:()=>({top:0,height:400})}}
const elements={},$=id=>elements[id]??=el(),ctx={$,infoOpen:"enemy",committing:false,pendingMove:null,systemOpen:false,document:{createElement:el},MapView:{center:k=>[0,k]},window:{ValdiaDialoguePlaceholders:{previewUrl:(id,n,c,s,kind)=>s+kind}}};
vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf("function renderUnitCard"),js.indexOf("function updateActionMenu")),ctx);
const s={phase:"ally",units:["enemy","ally"].map((side,i)=>({side,id:side,name:side,hp:7,maxHp:12,cell:80+i*240,level:2,dex:9})),experience:{units:[{id:"ally",exp:55}]}};
ctx.renderUnitCard(s);assert.equal($("unitCardFace").src,"enemyface");assert.equal($("mapUnitInfo").classList.below,true);assert.equal($("unitCardStats").children.length,9);assert.equal($("unitCardStats").children[0].children[2].value,7);
ctx.infoOpen="ally";ctx.renderUnitCard(s);assert.equal($("unitCardFace").src,"allyface");assert.match($("unitCardLevel").textContent,/55\/100/);assert.equal($("mapUnitInfo").classList.below,false);
s.busy=true;ctx.renderUnitCard(s);assert.equal($("mapUnitInfo").hidden,true);
assert.equal(html.match(/id="mapUnitInfo"/g).length,1);assert.ok(html.indexOf('id="mapUnitInfo"')>html.indexOf('id="mapFrame"'));assert.match(js,/else if\(u.side==="enemy"\)infoOpen=u.id/);
console.log("PASS enemy/ally face, position, stats, EXP, busy dismissal");
