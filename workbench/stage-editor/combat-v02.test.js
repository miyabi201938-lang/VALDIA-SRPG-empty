const C=require('./combat-rules.js');
function revisionTests(C){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 let draws=0,values=[];const c=C.create({distance:()=>1,terrain:()=>({avoidBonus:10,defenseBonus:2}),rng:()=>{draws++;return values.shift()??.99}});
 const a={side:"ally",cell:"a",hp:100,atk:25,def:4,dex:5,agi:5,range:1},b={side:"enemy",cell:"b",hp:100,atk:12,def:4,dex:5,agi:5,range:1};
 const snapshot=JSON.stringify([a,b]),p=c.forecast(a,b,"counter");
 ck(p.hit===65&&p.damage===19,"legacy terrain damage");ck(p.criticalDamage===28&&p.criticalRate===10,"base critical 1.5 floor");ck(p.counter.criticalDamage===9,"enemy critical same");
 ck(c.forecast({...a,dex:100},b,"normal").hit===100,"hit 100");ck(c.forecast({...a,dex:-100},b,"normal").hit===0,"hit 0");
 ck(c.forecast({...a,dex:100},b,"normal").rawHit>100,"raw hit retained");ck(c.forecast(a,{...b,agi:100},"evade").evade===100,"evade 100");ck(c.forecast(a,{...b,agi:-100},"evade").evade===0,"evade 0");ck(c.forecast(a,{...b,agi:100},"evade").rawEvade>100,"raw evade retained");
 const strong={...b,agi:100},sure=c.forecast(a,strong,"evade",{guaranteedHit:true});
 ck(sure.hit===100&&sure.evade===0&&sure.hitChance===1,"sure hit bypass evade and terrain");ck(c.forecast(a,b,"defend",{guaranteedHit:true}).damage===9,"sure hit respects guard");
 ck(c.forecast(a,strong,"evade").hitChance===0,"ordinary attack cannot hit full evade");ck(c.forecast(a,b,"normal",{criticalAdd:20}).criticalRate===30,"critical bonus input");ck(c.forecast({...a,criticalPt:20},b,"normal",{criticalAdd:20}).criticalRate===50,"weapon and passive critical hooks");ck(c.forecast(a,b,"normal",{criticalMultiplier:2}).criticalDamage===38,"critical multiplier hook");ck(c.forecast(a,b,"normal",{criticalAdd:500}).criticalRate===100,"critical cap");ck(c.forecast(a,b,"normal",{criticalAdd:-500}).criticalRate===0,"critical floor");
 ck(c.forecast(a,b,"normal",{guaranteedCritical:true}).criticalRate===100,"fighting spirit");ck(draws===0&&JSON.stringify([a,b])===snapshot,"forecast pure");
 values=[.99,.99];ck(c.resolvePrimary(a,strong,"evade",{modifiers:{guaranteedHit:true}}).first.hit,"sure hit actual");
 values=[.99,.99];ck(c.resolvePrimary(a,strong,"evade",{forceMiss:true,modifiers:{guaranteedHit:true,guaranteedCritical:true}}).first.damage===28,"sure hit plus fighting spirit");
 values=[0,0];ck(c.resolvePrimary(a,strong,"evade").first.reason==="evade","ordinary full evade actual");
 values=[.99];ck(!c.resolvePrimary({...a,dex:-100},b,"normal").first.hit,"zero hit actual");
 values=[.99,.99];ck(c.resolvePrimary({...a,dex:100},b,"normal").first.hit,"100 hit actual");
 values=[0,0];ck(c.resolve(a,{...b,hp:28},"counter").counter===null,"critical lethal cancels counter");
 values=[0,.99,0,.99];ck(c.resolve(a,b,"counter").counter.damage===6,"normal counter remains");
 ck(JSON.stringify([a,b])===snapshot,"resolve pure");return checks
}
const checks=revisionTests(C);console.log(checks.length+' PASS',checks);
