/* 戦闘演出試写用。入力済みの勝敗・HP・SPは変更しない。 */
(function (root, factory) {
  if (typeof module==='object' && module.exports) module.exports=factory(
    require('../battle-presentation-editor/motion-integration'), require('../battle-presentation-editor/weapon-motion'));
  else root.ValdiaDirectorData=factory(root.ValdiaBattleMotion,root.ValdiaWeaponMotion);
})(globalThis,function (Speech,Weapon) {
  'use strict';
  const takes={duel:'斬り込みと追撃',defense:'窮地からの反撃',evade:'見切りと必殺',cavalry:'セレナの突撃',retreat:'殿の撤退'};
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
  const empty=()=>({attackSta:0,defenseSta:0,openingMs:0,closingMs:0});
  function example(E,key='duel') {
    if (!Object.hasOwn(takes,key)) throw Error('試写シーンがありません');
    const s=E.normalize(E.example());
    s.title=takes[key];
    s.terrain='fort';
    s.motion.enabled=true;
    s.motion.range=1;
    s.damageDisplayMs=810;
    s.hitStop={...E.hitStopDefaults};
    s.direction={attackSta:2,defenseSta:1,openingMs:['defense','evade'].includes(key)?1100:0,closingMs:1750};
    s.portraitFx=E.normalizePortraitFx({ally:{mode:'auto',light:'auto'},enemy:{mode:'auto',light:'auto'}});
    const {ally,enemy}=s.units;
    enemy.name='城塞の衛兵';
    Object.assign(s.motion.sides.ally,{classId:'mobile-infantry',baseClassId:'mobile-infantry'});
    const attack=(actor,outcome,damage,extra={})=>({actor,outcome,damage,style:'melee',spCost:0,...extra});
    if (key==='cavalry') {
      Object.assign(s.motion.sides.ally,{character:'lucas',weapon:'spear',classId:'cavalry',baseClassId:'cavalry'});
      Object.assign(ally,{name:'ルーカス・リッター',weapon:'騎槍'});
      s.layout.charge.duration=2.6;
      s.strikes=[attack('ally','hit',19,{approach:'charge',spCost:2}),attack('enemy','miss',0),attack('ally','critical',11,{spCost:2})];
    } else if (key==='defense') {
      ally.hp=16;
      s.portraitFx.ally.sta=5;
      s.strikes=[attack('enemy','critical',10),attack('ally','hit',16,{spCost:1}),attack('enemy','guard',1),attack('ally','critical',13,{spCost:3})];
    } else if (key==='evade') {
      s.strikes=[attack('enemy','miss',0),attack('ally','critical',30,{spCost:2,camera:1.3})];
    } else if (key==='retreat') {
      ally.hp=6;
      s.portraitFx.ally.sta=2;
      s.strikes=[attack('ally','guard',4),attack('enemy','hit',6)];
    } else {
      s.strikes=[attack('ally','hit',12),attack('enemy','guard',3),attack('ally','critical',18,{spCost:2,attackKind:'followup',camera:1.2})];
    }
    return E.normalize(s);
  }
  // No mutable playback counters. Scrubbing, looping and replay yield identical values.
  function stamina(compiled,side,time,initial) {
    const cfg=compiled?.scene.direction;
    if(!cfg)return initial;
    let n=initial;
    for (const seg of compiled.segments) {
      if (time<seg.impact) break;
      n-=seg.actor===side?cfg.attackSta:cfg.defenseSta;
    }
    return Math.max(n,0);
  }
  function extend(compiled) {
    const last=compiled.segments.at(-1);
    if(last&&compiled.scene.direction?.closingMs)
      compiled.duration=Math.max(compiled.duration,last.end+compiled.scene.direction.closingMs/1000);
    return compiled;
  }
  function cue(compiled,time,options) {
    const {profiles,faces,base,seed=0,levels,configs}=options;
    const {segments,scene}=compiled;
    const s=segments.find(x=>time<x.end)??segments.at(-1);
    if (!s) return null;
    const prior=segments[s.index-1];
    const make=(side,t=s.start,hp=s.before.hp[side])=>({
      characterId:scene.motion.sides[side].character,side,level:levels[side],hp,
      maxHp:scene.units[side].maxHp,sta:stamina(compiled,side,t,configs[side].sta),maxSta:configs[side].maxSta
    });
    const describe=(line,side,phase,since,action)=>line?{...line,side,name:scene.units[side].name,phase,since,action}:null;
    const choose=(event,phase,index)=>{
      const from=lib=>Speech.selectSpeech(event,lib,seed+index,faces,base)[phase];
      // A local character definition wins; absent situations still use published lines.
      return from(profiles.local) || from(profiles.shared);
    };
    function solo(u,other,action,since) {
      const ctx=Speech.speechContext(u,other,u.hp,action);
      const pick=lib=>Speech.pickSpeech(lib[u.characterId],ctx,seed+s.index);
      const line=pick(profiles.local)||pick(profiles.shared);
      if(!line)return null;
      const portrait=line.portrait||Speech.faceURL(faces,u.characterId,action,base,line.portraitExpression,ctx);
      return describe({...line,portrait},u.side,action,since,action);
    }
    function lines(x) {
      const previous=segments[x.index-1];
      const kind=x.attackKind==='followup'?'追撃：':previous&&previous.actor!==x.actor?'反撃：':'';
      const event={attacker:make(x.actor,x.start,x.before.hp[x.actor]),defender:make(x.target,x.start,x.before.hp[x.target]),kind,
        strike:{hpAfter:x.after.hp[x.target],hit:x.outcome!=='miss',critical:x.outcome==='critical',
          reason:x.outcome==='guard'?'guard':'',extraFatigue:scene.direction?.defenseSta??0}};
      const attack=x.attackKind==='followup'?'followup':x.outcome==='critical'?'critical':kind?'counter':'attack';
      const reaction=x.after.hp[x.target]===0?'defeat':x.outcome==='miss'?'evade':x.outcome==='guard'?'guard':'hit';
      return {attack:()=>describe(choose(event,'attack',x.index),x.actor,'attack',x.index===0?0:x.start,attack),
        reaction:()=>describe(choose(event,'reaction',x.index),x.target,'reaction',x.impact,reaction)};
    }
    const current=lines(s);
    if(time>=s.end) {
      if(!scene.direction?.closingMs) return null;
      const loser=s.after.hp[s.target]===0;
      if(loser && time>=s.end+.14){
        const u=make(s.actor,time,s.after.hp[s.actor]),v=make(s.target,time,0);
        const line=solo(u,v,'victory',s.end+.14);
        if(line)return line;
      }
      return current.reaction()||(!loser&&time<s.end+.36?current.attack():null);
    }
    if (time<s.start&&prior) return lines(prior).reaction()||null;
    if (time<s.impact) {
      const attack=current.attack();
      if(attack)return attack;
      // A silent opener leaves room for the defender, using only pre-contact HP and STA.
      if(!prior)return solo(make(s.target),make(s.actor),'brace',0);
      return time-prior.impact<1.36?lines(prior).reaction():null;
    }
    return current.reaction() || (time<Math.max(s.impact+.3,s.start+1.32)?current.attack():null);
  }
  function frameOrStandby(compiled,frame,side,v) {
    const mf=v.motionFrame;
    if(mf?.assetId || !compiled?.scene.motion.enabled) return mf;
    const seg=compiled.segments.find(s=>frame.time<s.end)||compiled.segments.at(-1);
    if(!seg?.weaponMotion)return mf;
    const set=seg.actor===side?seg.weaponMotion.actorSet:seg.weaponMotion.targetSet;
    const pose=v.pose;
    const fallbacks=pose==='defeat'?['hit','guard','ready','idle']:pose==='recover'?['ready','idle']:['idle','ready'];
    const key=fallbacks.find(k=>set[k]?.motion);
    if(!key)return mf;
    const ms=pose==='defeat'?Math.max(0,v.poseTime*1000):frame.time*1000;
    return {...Weapon.sample(set[key],pose,ms,side,pose==='defeat'),character:compiled.scene.motion.sides[side].character,standby:true};
  }
  // Only the display copy gets a contact marker, only when the original has none.
  function presentationLibrary(lib) {
    return {...lib,motions:lib.motions.map(m=>{
      if(m.id!=='mira-mobile-infantry-sword-followup-20261226'||m.impactFrameId||m.frames.length!==6)return m;
      return {...m,impactFrameId:m.frames[3].id};
    })};
  }
  // Coordinates are normalized to the original cel. The editor mirrors the anchor first.
  function placeAxis([gx,gy,tx,ty],pos,w,h,anchor) {
    const xy=(x,y)=>({x:pos.x+((anchor.mirror?1-x:x)-anchor.anchorX)*w,y:pos.y+(y-anchor.anchorY)*h});
    const hand=xy(gx,gy),tip=xy(tx,ty);
    tip.angle=Math.atan2(tip.y-hand.y,Math.abs(tip.x-hand.x));
    return {hand,tip};
  }
  function studioShot(E,c,side,time) {
    if(!c)return {role:'foot',action:'attack'};
    const a=c.scene.motion.sides[side],s=c.segments.find(x=>time<x.end)??c.segments.at(-1);
    const riding=a.weapon==='cavalry'||/cavalry|knight-rider|horse/.test(a.classId||'')||
      s?.approach==='charge'&&s.actor===side;
    const pose=E.evaluate(c,time).units[side].pose;
    let action=pose;
    if(pose==='idle'||pose==='ready'){
      action=s?.actor===side?s.weaponMotion?.attackPose:s?.weaponMotion?.reactionPose;
    }
    if(riding&&!['attack','move','critical','followup'].includes(action))action='idle';
    return {role:riding?'rider':'foot',action:action||'attack'};
  }
  function phaseName(s) {
    return s.attackKind==='followup'?'追撃':s.approach==='charge'?'突撃':s.outcome==='critical'?'必殺':s.index?'反撃':'初撃';
  }
  function condition(hp,maxHp,sta,maxSta) {
    if(hp===0)return '戦闘不能';
    const ratio=clamp(hp/maxHp);
    const h=ratio<=.2?'瀕死':ratio<=.4?'重傷':ratio<.75?'軽傷':'健康';
    const b=Speech.staBand(sta,maxSta);
    return h+' ・ '+({fresh:'余力あり',light:'軽い疲労',medium:'息切れ',heavy:'疲労限界'}[b]||'—');
  }
  return {takes,empty,example,stamina,extend,cue,frameOrStandby,presentationLibrary,phaseName,condition,studioShot,placeAxis};
});
