// Read-only forecast display. No RNG, game mutations, timers, or animation loops.
(function(root){
"use strict";
const percent=(v,max)=>Math.max(0,Math.min(100,100*v/max));
function card(unit,incoming,outgoing,role){
 const hp=Math.max(0,Math.min(unit.maxHp,unit.hp)),max=unit.maxHp;
 const loss=incoming&&incoming.hitChance>0?Math.min(hp,Math.max(0,incoming.damage)):0,after=hp-loss;
 return {name:unit.name??unit.id,role,side:unit.side,hp,max,after,fill:percent(after,max),loss:percent(loss,max),damage:outgoing?.damage??null,hit:outgoing?Math.round(outgoing.hitChance*100):null,critical:outgoing?.criticalRate??null,criticalDamage:outgoing?.criticalDamage??null};
}
function model(attacker,defender,p,{miss=false,note=""}={}){
 if(!attacker||!defender||!p||![attacker,defender].every(u=>Number.isFinite(u.hp)&&Number.isFinite(u.maxHp)&&u.maxHp>0))return null;
 const first=miss&&!p.guaranteedHit?{...p,hitChance:0}:p;
 const a=card(attacker,p.counter,first,"攻撃"),b=card(defender,first,p.counter,"防御");
 a.sta=p.attackerSta;b.sta=p.defenderSta;
 // Player side remains on the left even on the enemy turn.
 return {cards:attacker.side==="enemy"&&defender.side==="ally"?[b,a]:[a,b],notes:[
  "黄色：通常1発が命中した場合の減少量",
  p.counter?"反撃は発生・命中した場合":null,
  p.response?("対応："+({counter:"反撃",defend:"防御",evade:"回避"}[p.response]??p.response)):null,
  p.followUp?"追撃："+(p.followUpSide==="attacker"?"攻撃側":"防御側")+" "+p.followUp.damage+"（両者生存時）":null,
  p.preemptiveChance?"先制反撃 "+Math.round(p.preemptiveChance*100)+"%":null,
  miss?"初撃ミス試験中":null,
  note||null
 ].filter(Boolean)};
}
function render(host,attacker,defender,p,options){
 const data=model(attacker,defender,p,options);host.replaceChildren();host.hidden=!data;if(!data)return;
 const doc=host.ownerDocument,el=(tag,cls,t)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
 const grid=el("div","forecast-grid");
 for(const c of data.cards){
  const panel=el("div","forecast-card "+(c.side==="ally"?"forecast-ally":"forecast-enemy"));
  panel.append(el("span","forecast-role",c.role),el("b","forecast-name",c.name),el("span","forecast-hp","HP "+c.hp+"/"+c.max+" → "+c.after));
  const track=el("div","forecast-track");track.setAttribute("aria-hidden","true");
  const fill=el("i","forecast-fill"),loss=el("i","forecast-loss");fill.style.width=c.fill+"%";loss.style.left=c.fill+"%";loss.style.width=c.loss+"%";track.append(fill,loss);panel.append(track);
  panel.append(el("span","forecast-stat",c.damage===null?"反撃なし":(c.role==="攻撃"?"攻撃 ":"反撃 ")+c.damage+" ／ 命中 "+c.hit+"%"));
  if(c.critical!==null)panel.append(el("span","forecast-stat","必殺 "+c.critical+"%（"+c.criticalDamage+"）"));
  if(c.sta)panel.append(el("span","forecast-stat","STA "+c.sta.current+"/"+c.sta.max));
  grid.append(panel);
 }
 host.append(grid,el("p","forecast-notes",data.notes.join("　")));
}
const api={model,render};if(typeof module!=="undefined")module.exports=api;else root.ValdiaForecastView=api;
})(typeof globalThis!=="undefined"?globalThis:this);
