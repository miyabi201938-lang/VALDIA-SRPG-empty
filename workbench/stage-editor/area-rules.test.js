const Q=require('./area-rules.js'),K=require('./skill-rules.js'),C=require('./combat-rules.js'),I=require('./integration-trial.js'),rules=require('../terrain-effects/terrain-draft.json'),catalog=require('../../tools/character-skills/catalog.json').skills;
const tests=function tests(Q,K,C,I,rules,catalog){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},bad=(f,n)=>{let fail=false;try{f()}catch{fail=true}ck(fail,n)};
 const map=I.create(I.sample(rules)).map,engine=Q.create(map),base={shape:"single",minRange:1,maxRange:3,size:0,targetSide:"enemy",includeSelf:false};
 let neighbors=0;for(let r=0;r<map.rows;r++)for(let c=0;c<map.cols;c++){const k=c+","+r;for(const b of map.neighbors(k))if(engine.distance(k,b)===1)neighbors++;else throw Error("neighbor mismatch "+k+" "+b)}ck(neighbors>0,"actual map neighbor parity");
 const origin="4,2";ck(engine.distance(origin,origin)===0,"zero distance");
 ck(engine.affected(origin,"5,2",base).join()==="5,2","single");
 const line={...base,shape:"line",minRange:1,maxRange:1,size:3};ck(engine.affected(origin,"5,2",line).join()==="5,2,6,2,7,2","east line");
 ck(engine.affected("6,2","7,2",line).length===1,"edge clip");
 const fan={...line,shape:"fan",size:1};ck(new Set(engine.affected(origin,"5,2",fan)).size===3,"three adjacent sweep");
 const self={...base,shape:"selfRadius",minRange:0,maxRange:0,size:1,targetSide:"ally"};ck(engine.anchors(origin,self).join()===origin,"self anchor");
 ck(engine.affected(origin,origin,self).length===7,"self radius seven");
 const area={...base,shape:"targetRadius",size:1};ck(engine.affected(origin,"5,2",area).length===7,"target radius seven");
 bad(()=>engine.affected(origin,"0,0",base),"out of range rejected");bad(()=>engine.affected(origin,"8,2",base),"out of board rejected");
 bad(()=>engine.validate({...self,maxRange:1}),"self range validation");bad(()=>engine.validate({...base,size:1}),"single size validation");
 const a={id:"a",side:"ally",hp:10,cell:origin},b={id:"b",side:"enemy",hp:5,cell:"5,2"},c={id:"c",side:"ally",hp:5,cell:"4,1"},dead={id:"d",side:"enemy",hp:0,cell:"5,1"},neutral={id:"n",side:"neutral",hp:5,cell:"4,3"};
 const us=[a,b,b,c,dead,neutral];ck(engine.select(a,origin,self,us).targetIds.join()==="c","allied no self");ck(engine.select(a,origin,{...self,includeSelf:true},us).targetIds.join()==="a,c","self inclusion");
 ck(engine.select(a,"5,2",area,us).targetIds.join()==="b","enemy distinct living only");
 ck(engine.select(a,origin,{...self,targetSide:"both",includeSelf:true},us).targetIds.join()==="a,b,c","both excludes neutral and dead");
 const rider={hp:20,sp:10,maxSp:10,acted:false,moved:true,movedSteps:3,skillDefinitions:catalog},combat=C.create({distance:()=>1,terrain:()=>({}),rng:()=>.5}),att={side:"ally",hp:100,cell:"0",atk:30,def:0,dex:5,agi:5,range:1},def={...att,side:"enemy",cell:"1"};
 for(const [steps,mult,damage] of [[3,1.4,42],[4,1.5,45],[5,1.6,48],[6,1.7,51],[7,1.8,54],[9,1.8,54]]){const p=K.plan({...rider,movedSteps:steps},["cavalry_charge"],"before_attack");ck(p.modifiers.powerMultiplier===mult&&combat.forecast(att,def,"counter",p.modifiers).damage===damage,"charge "+steps)}
 const p=K.plan(rider,["cavalry_charge"],"before_attack");ck(p.cost===4&&combat.forecast({...att,atk:1},def,"counter",p.modifiers).damage===7,"charge minimum and cost");
 return checks
};
const checks=tests(Q,K,C,I,rules,catalog);console.log(checks.length+' PASS',checks);
