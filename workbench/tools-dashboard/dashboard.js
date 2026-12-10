/* 作業中／未採用／公開機能から未接続。ナビゲーション専用。 */
(function(root){
"use strict";
const normalize=s=>String(s??"").normalize("NFKC").toLocaleLowerCase().trim();
function matches(text,query){const hay=normalize(text);return normalize(query).split(/\s+/).filter(Boolean).every(w=>hay.includes(w))}
function mount(doc){
 const $=id=>doc.getElementById(id),cards=[...doc.querySelectorAll("[data-tool]")],groups=[...doc.querySelectorAll("[data-group]")],search=$("search");
 function update(){let n=0;for(const c of cards){c.hidden=!matches(c.dataset.search,search.value);if(!c.hidden)n++}for(const g of groups)g.hidden=[...g.querySelectorAll("[data-tool]")].every(c=>c.hidden);$("count").textContent=n+"件";$("empty").hidden=n!==0;return n}
 search.addEventListener("input",update);$("clear").addEventListener("click",()=>{search.value="";update();search.focus()});for(const a of doc.querySelectorAll("nav a"))a.addEventListener("click",()=>{if(search.value){search.value="";update()}});update();return {update}
}
if(typeof module==="object"&&module.exports)module.exports={matches,mount};else mount(root.document);
})(typeof globalThis!=="undefined"?globalThis:this);
