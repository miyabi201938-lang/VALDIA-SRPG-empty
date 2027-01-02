// Optional browser regression: node tools/hex-map-editor/mobile-width.test.js
// Requires Playwright and its browser binary (npx playwright install chromium).
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"");
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME});try{
 for(const width of [320,390,430]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});
  await page.setContent(html);
  const snapshot=()=>page.evaluate(()=>({page:document.documentElement.scrollWidth,layout:document.querySelector(".layout").getBoundingClientRect().width,board:document.querySelector(".board-stage").getBoundingClientRect().width,button:document.getElementById("undo").getBoundingClientRect().width,wrap:document.getElementById("boardWrap").clientWidth,scroll:document.getElementById("boardWrap").scrollWidth}));
  const before=await snapshot();
  await page.evaluate(()=>{
   const name="ground-overlay-"+ "a".repeat(180);
   document.getElementById("cellInfo").textContent="地面装飾："+name;
   document.getElementById("selectedTileLabel").textContent=name;
   const choice=document.getElementById("objectChoice");choice.add(new Option(name,"asset"));choice.value="asset";
   document.getElementById("objectEditor").style.display="block";
   const tile=document.createElement("button");tile.className="tile";const image=document.createElement("img");image.src="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1386" height="1135"><rect width="100%" height="100%" fill="brown"/></svg>');tile.append(image,document.createTextNode(name));document.getElementById("palette").append(tile);
   const surface=document.getElementById("boardZoomSurface");surface.style.width="2600px";surface.style.height="2000px";
   const svg=document.getElementById("board");svg.style.width="2600px";svg.style.height="2000px";
  });
  const after=await snapshot();
  assert(after.page<=width+1,JSON.stringify({width,before,after}));assert(Math.abs(after.board-before.board)<=1);assert(Math.abs(after.button-before.button)<=1);assert(after.scroll>after.wrap,"horizontal pan remains inside board");
  await page.close();
 }
 console.log("PASS: mobile page, board and buttons preserve width with oversized asset");
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
