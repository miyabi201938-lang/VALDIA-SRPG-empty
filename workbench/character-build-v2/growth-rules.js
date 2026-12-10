// 作業中・未採用・公開機能から未接続
export function growthRules(){
 const policy={kind:"random-with-floor",version:1,minimumExpectedPercent:75,minimumTotalGain:1,upperLimit:null};
 const need=(v,m)=>{if(!v)throw Error(m)},int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,vec=(v,a,b)=>Array.isArray(v)&&v.length===5&&v.every(x=>int(x,a,b)),zeros=()=>[0,0,0,0,0],minimum=e=>Math.floor(e*75/10000);
 function initial(){return {version:1,steps:0,expected:zeros(),gained:zeros(),rescued:zeros(),emptyRescues:0}}
 function check(s){return !!s&&s.version===1&&int(s.steps,0,49)&&vec(s.expected,0,100*s.steps)&&vec(s.gained,0,s.steps)&&vec(s.rescued,0,s.steps)&&int(s.emptyRescues,0,s.steps)&&s.gained.every((v,i)=>v>=minimum(s.expected[i])&&s.rescued[i]<=v)&&s.gained.reduce((a,b)=>a+b,0)>=s.steps}
 function advance(s,rates,rng=Math.random){
  need(check(s)&&s.steps<49,"成長履歴・レベル不正");need(vec(rates,0,100),"成長率不正");
  const roll=()=>{const v=rng();need(typeof v==="number"&&v>=0&&v<1,"乱数不正");return v};
  const expected=s.expected.map((v,i)=>v+rates[i]),raw=rates.map(v=>roll()*100<v?1:0),bonus=zeros(),gain=[...raw];
  for(let i=0;i<5;i++){if(s.gained[i]+gain[i]<minimum(expected[i])){gain[i]=1;bonus[i]=1}}
  let empty=false;
  if(!gain.some(Boolean)){const total=rates.reduce((a,b)=>a+b,0);let pick=0;if(total>0){let ticket=roll()*total;for(let i=0;i<5;i++){ticket-=rates[i];if(ticket<0){pick=i;break}}}gain[pick]=1;bonus[pick]=1;empty=true}
  const state={version:1,steps:s.steps+1,expected,gained:s.gained.map((v,i)=>v+gain[i]),rescued:s.rescued.map((v,i)=>v+bonus[i]),emptyRescues:s.emptyRescues+Number(empty)};
  need(check(state),"成長計算不正");return {state,raw,gain,bonus,empty};
 }
 function seeded(seed){need(int(seed,0,4294967295),"シード不正");let s=seed>>>0;return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}}
 return {policy,initial,check,advance,minimum,seeded};
}
