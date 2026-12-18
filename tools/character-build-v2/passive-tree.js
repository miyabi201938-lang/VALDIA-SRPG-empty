// Presentation only: existing model remains responsible for purchases and validation.
export function skillChains(entries){
 const by=new Map(entries.map(s=>[s.id,s])), children=new Map(entries.map(s=>[s.id,[]]));
 for(const s of entries)for(const p of s.unlock?.requires??[])if(by.has(p))children.get(p).push(s.id);
 const seen=new Set(),chains=[];
 function walk(s){const chain=[];while(s&&!seen.has(s.id)){seen.add(s.id);chain.push(s);
  const next=children.get(s.id);if(next.length!==1)break;
  const n=by.get(next[0]);if((n.unlock?.requires??[]).length!==1)break;s=n;
 }chains.push(chain)}
 for(const s of entries){const p=s.unlock?.requires??[];if(p.length!==1||!by.has(p[0])||children.get(p[0]).length!==1)walk(s)}
 for(const s of entries)if(!seen.has(s.id))walk(s);
 return chains;
}
const css=`
.passive-tree{margin:12px 0}.passive-tree h3{font-size:1rem;color:#e0bf79;margin:12px 0 6px}.pt-summary{font-weight:700;color:#e0bf79}
.pt-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:8px 0}.pt-tabs button,.pt-skill{margin:0;min-width:0;white-space:normal;overflow-wrap:anywhere;line-height:1.35}
.pt-tabs button{padding:8px 3px;font-size:13px}.pt-tabs button[aria-pressed=true]{border-color:#e0bf79;background:#554b35}.pt-tabs small{display:block;font-size:11px;color:#c4cbd3}
.pt-chains{display:grid;gap:8px}.pt-chain{display:flex;align-items:stretch;gap:4px;min-width:0}.pt-chain .pt-skill{flex:1 1 0}.pt-arrow{align-self:center;color:#b9c2ce;font-size:17px;flex:none}
.pt-singles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.pt-skill{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:8px 4px;min-height:78px;text-align:center;background:#303b48;border:1px solid #677585;font-size:14px}
.pt-skill small{font-size:11px;display:block}.pt-skill[data-status=owned]{background:#294d3b;border-color:#8cc4a0}.pt-skill[data-status=ready]{border-color:#dfbf74;color:#f4d99a}.pt-skill[data-status=locked],.pt-skill[data-status=poor]{color:#b5c0cd;background:#29313b}.pt-skill[aria-pressed=true]{outline:2px solid #e6e9ed;outline-offset:-3px}
.pt-detail{border:1px solid #687888;border-radius:8px;padding:10px;margin-top:10px;background:#1b232e;overflow-wrap:anywhere}.pt-detail h3{margin:0 0 5px}.pt-detail p{margin:4px 0}.pt-detail button{margin:8px 0 0;width:100%}
@media(min-width:700px){.pt-tabs{grid-template-columns:repeat(5,minmax(0,1fr))}.pt-singles{grid-template-columns:repeat(3,minmax(0,1fr))}.pt-skill{min-height:72px}.pt-detail button{width:auto;min-width:160px}}
@media(max-width:360px){.pt-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}.pt-skill{font-size:12px}.pt-arrow{font-size:13px}}
`;
export function createPassiveTree(){
 let category="",selected="";
 return function render({skills,state,remaining,definitions=[],categories=[],check,learn,describe,enabled=true}){
  if(!document.getElementById("passive-tree-style")){const style=document.createElement("style");style.id="passive-tree-style";style.textContent=css;document.head.append(style)}
  const node=(tag,text="",cls="")=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
  const defs=new Map(definitions.map(d=>[d.id,d])),by=new Map(skills.map(s=>[s.id,s])),owned=k=>Object.hasOwn(state.owned,k);
  const visible=skills.filter(s=>s.kind==="passive"&&(!s.classIds||s.classIds.includes(state.classId)||owned(s.id)&&state.owned[s.id]===0)&&(!s.characterIds||s.characterIds.includes(state.id)));
  const categoryFor=s=>s.uiCategory||defs.get(s.id)?.uiCategory||"other";
  const groups=[...categories.map(c=>({...c,entries:visible.filter(s=>categoryFor(s)===c.id)})),{id:"other",name:"その他",entries:visible.filter(s=>!categories.some(c=>c.id===categoryFor(s)))}].filter(g=>g.entries.length);
  if(!groups.some(g=>g.id===category))category=groups[0]?.id??"";
  const root=node("div","","passive-tree"),tabs=node("div","","pt-tabs"),body=node("div"),detail=node("div","","pt-detail");
  tabs.setAttribute("role","group");tabs.setAttribute("aria-label","パッシブのジャンル");
  root.append(node("p","残り自由Pt："+remaining+" ／ 習得済み "+visible.filter(s=>owned(s.id)).length+" / "+visible.length,"pt-summary"),node("p","緑：習得済み　金：習得可能　灰：条件未達　→：実際の前提関係","hint"),tabs,body,detail);
  const name=k=>by.get(k)?.name||k;
  const status=s=>{if(owned(s.id))return ["owned",state.owned[s.id]===0?"初期習得":"習得済み"];if((s.unlock?.requires??[]).some(k=>!owned(k)))return ["locked","前提不足"];if(remaining<s.pointCost)return ["poor","Pt不足"];if(!enabled)return ["locked","編集中は習得不可"];if(!check(s.id))return ["locked","条件未達"];return ["ready","習得可能"]};
  function draw(){
   tabs.replaceChildren(...groups.map(g=>{const b=node("button",g.name);b.type="button";b.setAttribute("aria-pressed",String(g.id===category));b.append(node("small",g.entries.filter(s=>owned(s.id)).length+"/"+g.entries.length+" 習得"));b.onclick=()=>{category=g.id;selected="";draw()};return b}));
   const entries=groups.find(g=>g.id===category)?.entries??[];
   if(!entries.some(s=>s.id===selected))selected=entries.find(s=>status(s)[0]==="ready")?.id??entries[0]?.id??"";
   body.replaceChildren();detail.replaceChildren();
   const card=s=>{const [key,label]=status(s),b=node("button","","pt-skill");b.type="button";b.dataset.status=key;b.setAttribute("aria-pressed",String(s.id===selected));b.append(node("strong",s.name),node("small",(owned(s.id)?state.owned[s.id]:s.pointCost)+" Pt"),node("small",label));b.onclick=()=>{selected=s.id;draw();body.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})};return b};
   const chains=skillChains(entries),multi=chains.filter(c=>c.length>1),single=chains.filter(c=>c.length===1);
   if(multi.length){body.append(node("h3","段階・派生スキル"));const wrap=node("div","","pt-chains");for(const chain of multi){const row=node("div","","pt-chain");chain.forEach((s,i)=>{if(i)row.append(node("span","→","pt-arrow"));row.append(card(s))});wrap.append(row)}body.append(wrap)}
   if(single.length){body.append(node("h3","個別スキル"));const grid=node("div","","pt-singles");for(const [s] of single)grid.append(card(s));body.append(grid)}
   const s=by.get(selected);if(!s){detail.hidden=true;body.append(node("p","この兵科で選択できるパッシブはありません。"));return}detail.hidden=false;
   const [key,label]=status(s),req=s.unlock?.requires??[];
   detail.append(node("h3",s.name),node("p",describe?.(s)||s.description||defs.get(s.id)?.effect||"効果は制作設定を参照"),node("p",(owned(s.id)&&state.owned[s.id]===0?"初期習得・消費なし":"必要 "+s.pointCost+" Pt ／ "+label)),node("p","前提："+(req.length?req.map(k=>name(k)+(owned(k)?"（済）":"（未）")).join("、"):"なし"),"hint"));
   if(s.classIds?.length)detail.append(node("p","兵科固有スキル","hint"));
   const b=node("button",key==="ready"?"習得する（"+s.pointCost+" Pt）":label);b.type="button";b.disabled=key!=="ready";b.onclick=()=>learn(s.id);detail.append(b);
  }
  draw();return root;
 };
}
