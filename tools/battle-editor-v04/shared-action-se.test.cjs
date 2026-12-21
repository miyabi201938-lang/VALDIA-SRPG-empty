const A=require('node:assert/strict'),C=require('../battle-media/catalog'),Composer=require('../battle-media/composer'),R=require('./reaction-fx'),B=require('../battle-presentation-editor/engine'),I=require('../battle-presentation-editor/motion-integration');
const entry=(id,weapon,cue)=>({id,name:id,type:'se',weapon,cue,path:'assets/battle-library/se/'+id+'.wav',durationMs:120});
let index=C.empty();
for(const e of [entry('step-common','common','move'),entry('hoof','cavalry','move'),entry('swing','sword','attack'),entry('thrust','sword','followup'),entry('arrow','bow','release'),entry('guard','common','guard')])index=C.apply(index,C.request(e,index));
const media=Composer.create(index);
for(const k of ['move','attack','followup']){A.ok(C.cuesFor('se').includes(k));A.ok(!C.cuesFor('effect').includes(k));}
A.equal(media.actionSound('move',{weapon:'sword'}).seId,'step-common');A.equal(media.actionSound('move',{weapon:'cavalry'}).seId,'hoof');
A.equal(media.actionSound('attack',{weapon:'sword'}).seId,'swing');A.equal(media.actionSound('followup',{weapon:'sword'}).seId,'thrust');
A.equal(media.actionSound('attack',{weapon:'bow'}).seId,'arrow');A.equal(media.actionSound('followup',{weapon:'bow'}).seId,'arrow');
const fallback=Composer.create({...index,entries:index.entries.filter(e=>e.id!=='thrust')});
A.equal(fallback.actionSound('followup',{weapon:'sword'}).seId,'swing');
const E=I.create(),scene=B.example();scene.motion={enabled:true};const c=E.compile(scene);
const footsteps=R.actionCues(c).filter(x=>x.action==='move');A.ok(footsteps.length>0);
for(const step of footsteps){const se=media.actionSound(step.action,step.context);A.equal(R.resolveAction(step.action,{sound:'auto'},step.context,se).sound,'url');A.equal(R.resolveAction(step.action,{sound:'none'},step.context,se).sound,'none');A.equal(R.resolveAction(step.action,{sound:'stepDirt'},step.context,se).sound,'stepDirt')}
A.equal(Composer.create().actionSound('move',{weapon:'sword'}),null);A.equal(R.resolveAction('move',{sound:'auto'},{weapon:'sword'},null).sound,'stepDirt');
A.ok(media.compile(c).events.some(x=>x.kind==='guard'&&x.seId==='guard'));
A.deepEqual(C.normalize(JSON.parse(JSON.stringify(index))),index);
console.log('Shared action SE: registration, weapon/common priority, repeated footsteps, attack/followup/release fallback, mute and legacy PASS');
