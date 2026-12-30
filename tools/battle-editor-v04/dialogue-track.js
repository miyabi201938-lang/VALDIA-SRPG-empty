/* Trial dubbing. Timings stay on the same clock as poses, reaction cues and the exporter. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaDialogueTrack=api;
})(globalThis,function(){
  'use strict';
  function key(person,text){return person+'\n'+text}
  function match(c,line,voices) {
    if(!line)return;
    const id=c.scene.motion.sides[line.side]?.character;
    return voices.get(key(id,line.text));
  }
  // The first order can already be visible before the first segment starts.
  // Reserve that same interval for an explicit line. Otherwise the automatic
  // opener can still be speaking when the director's line replaces it.
  function scripted(E,c,time){
    const first=c.segments[0];
    if(!first)return;
    const before=time<first.start;
    // The timeline has gaps between strikes, especially after a long voiced
    // reply. Keep the user's reply in those gaps instead of switching to an
    // unrelated automatic line as the recovery ends.
    // During fit(), the following segment still has its original start. Find
    // by the current end first so an extended windup cannot claim a later turn.
    const active=c.segments.find(v=>time<v.end);
    const s=before?first:!active?c.segments.at(-1):active.start>time?c.segments[active.index-1]:active;
    const inGap=time>=s.end;
    if(inGap&&s===c.segments.at(-1)&&time>=(s.fall?.victory??s.replyEnd??s.end))return;
    const line=E.dialogueAt(c,before?first.start:inGap?s.impact:time);
    if(!line)return;
    const since=line.phase==='attack'?(s===first?0:s.start):s.impact;
    return {...line,since};
  }
  // Leave the first transient of steel, armour or an arrow audible. A losing
  // character catches their breath as the knee starts to buckle.
  function replyPause(line,clip){
    if(!clip?.builtin)return 0;
    return ({defeat:.18,hit:.048,guard:.097,evade:.065,victory:.135})[line.action]??0;
  }
  // A standing shot snaps out during the vowel. On one knee the archer holds
  // her aim through the vowel and releases on the breath after it.
  function looseTail(s){return s.shooting==='snipe'?.18:.32}
  function onset(c,line,clip,time){
    if(!clip.builtin)return time;
    if(line.phase!=='attack')return time+replyPause(line,clip);
    const s=c.segments.find(v=>v.actor===line.side&&time<=v.impact&&time<=v.start+.001);
    if(!s)return time;
    // The string leaves the fingers on the final syllable. A melee line
    // clears the impact; longer readings have already been given windup room.
    const end=s.style==='ranged'?Math.min(s.impact-.04,s.release+looseTail(s)):s.impact-.04;
    const offset=Math.min(.82,end-clip.duration-time);
    return offset<.001?time:time+offset;
  }
  // Call exactly once on a fresh compile, before fall and closing marks are calculated.
  // Add only the missing pre-roll. Never stretch the swing, collision, or recovery.
  function fit(c,lineAt,voices,orders=false){
    if(!c.scene.motion.enabled)return;
    let delta=0;
    const first=c.segments[0],opening=lineAt(0);
    if(first&&first.start>0&&opening?.phase==='brace'){
      const clip=match(c,opening,voices);
      if(clip)delta=Math.max(0,clip.duration+.055-first.start);
    }
    for(const s of c.segments){
      for(const k of ['start','launch','release','impact','settle','end'])s[k]+=delta;
      const w=s.weaponMotion,line=lineAt(s.start+.000001),clip=match(c,line,voices);
      const order=orders&&s.actor==='enemy'&&line?.ai;
      // Short activated skills otherwise flash by in 0.35–0.43 s. Leave the
      // motion intact and put the reading time into anticipation, before launch.
      const skill=s.actor==='ally'&&line&&(line.action==='critical'&&s.index>0||
        c.scene.direction?.reading?.text===line.text);
      if((clip||order||skill)&&w&&!w.charge&&s.actor===line.side&&line.phase==='attack'){
        const onset=line.since??s.start;
        const flight=clip?.builtin&&s.style==='ranged'?Math.max(0,s.impact-s.release-looseTail(s)-.04):0;
        const duration=clip?clip.duration+.04+flight:Math.min(1.82,.72+.053*line.text.length);
        const hold=Math.min(3500,Math.ceil(1000*(duration-(s.impact-onset))));
        if(hold>0){
          for(const k of ['ready','attackStart','release','impact','recoverStart','end'])w[k]+=hold;
          if(Number.isFinite(w.plant))w.plant+=hold;
          for(const k of ['launch','release','impact','settle','end'])s[k]+=hold/1000;
          s.timing.windup+=hold/1000;
          delta+=hold/1000;
        }
      }
      // Give a voiced reaction its own beat before the next order or victory.
      const reply=lineAt(s.impact+.000001);
      const answer=reply?.side===s.target&&match(c,reply,voices);
      if(answer){
        s.replyEnd=s.impact+replyPause(reply,answer)+answer.duration+.055;
        const next=c.segments[s.index+1];
        if(next)delta+=Math.max(0,s.replyEnd-(next.start+delta));
      }
    }
    if(!delta)return;
    for(const cue of c.cues)if(cue.kind==='impact')cue.time=c.segments[cue.index].impact;
    c.duration+=delta;
  }
  // One ordered list drives the on-screen transcript and the audio schedule.
  // The same line can span several motion cues. Only a new delivery gets a row.
  function entries(c,lineAt){
    if(!c)return [];
    const marks=new Set([0]);
    for(const s of c.segments){
      for(const v of [s.start,s.impact,s.end,s.replyEnd,s.fall?.victory])
        if(Number.isFinite(v)&&v<c.duration)marks.add(v);
    }
    const list=[];
    let prior;
    for(const time of [...marks].sort((a,b)=>a-b)){
      const line=lineAt(time+1e-6);
      if(line&&(line.side!==prior?.side||line.text!==prior.text||line.since!==prior.since))
        list.push({time,line});
      prior=line;
    }
    return list;
  }
  function plan(c,lineAt,voices){
    if(!voices.size)return [];
    const list=[];
    let until=0;
    for(const {time:since,line} of entries(c,lineAt)){
      const clip=match(c,line,voices);
      if(!clip)continue;
      const time=onset(c,line,clip,since);
      if(time<until-.005)continue;
      list.push({time,sound:'dialogue',clip,side:line.side,text:line.text});
      until=time+clip.duration;
    }
    return list;
  }
  function speaking(spoken,line,time,speed=1){
    if(!line||speed>1||speed<=0)return;
    const cue=spoken.find(v=>v.side===line.side&&v.text===line.text&&time>=v.time&&time<v.time+v.clip.duration*speed);
    if(cue)return {clip:cue.clip,offset:(time-cue.time)/speed};
  }
  function mix(score,spoken,level=1,speed=1){
    if(!spoken.length||level<=0||speed>1)return score;
    const speech=spoken.map(row=>({...row,gain:level}));
    // Leave enough room for transient peaks where voice and foley overlap.
    const sounds=score.map(c=>{
      if(c.sound==='url')return c;
      const during=speech.some(x=>x.time<=c.time+.32*speed&&x.time+x.clip.duration*speed>c.time-.025);
      return during?{...c,gain:(c.gain??1)*.51}:c;
    });
    return [...sounds,...speech].sort((a,b)=>a.time-b.time);
  }
  function horse(score,c,calls,speed=1){
    const mark=c?.segments.at(-1)?.serena,clip=calls.get(mark?.kind);
    if(!clip)return score;
    const cue={time:mark.time,sound:'horseCall',clip,side:'ally',gain:mark.kind==='joy'?.75:.67};
    return [...score,cue].sort((a,b)=>a.time-b.time);
  }
  function finish(c,lineAt,voices){
    if(!voices.size)return;
    for(const row of plan(c,lineAt,voices))c.duration=Math.max(c.duration,row.time+row.clip.duration+.17);
  }
  return {key,match,scripted,entries,fit,finish,plan,speaking,mix,horse};
});
