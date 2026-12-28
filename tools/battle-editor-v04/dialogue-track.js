/* Trial dubbing. Timings stay on the same clock as poses, reaction cues and the exporter. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaDialogueTrack=api;
})(globalThis,function(){
  'use strict';
  function match(c,line,voices) {
    if(!line||c.scene.motion.sides[line.side]?.character!=='mira')return;
    return voices.get(line.text);
  }
  // The first order can already be visible before the first segment starts.
  // Reserve that same interval for an explicit line. Otherwise the automatic
  // opener can still be speaking when the director's line replaces it.
  function scripted(E,c,time){
    const first=c.segments[0];
    if(!first)return;
    const before=time<first.start;
    const line=E.dialogueAt(c,before?first.start:time);
    if(!line)return;
    const s=before?first:c.segments.find(v=>time>=v.start&&time<v.end);
    const since=line.phase==='attack'?(s===first?0:s.start):s.impact;
    return {...line,since};
  }
  // Call exactly once on a fresh compile, before fall and closing marks are calculated.
  // Add only the missing pre-roll. Never stretch the swing, collision, or recovery.
  function fit(c,lineAt,voices,orders=false){
    if(!(voices.size||orders)||!c.scene.motion.enabled)return;
    let delta=0;
    for(const s of c.segments){
      for(const k of ['start','launch','release','impact','settle','end'])s[k]+=delta;
      const w=s.weaponMotion,line=lineAt(s.start+.000001),clip=match(c,line,voices);
      const order=orders&&s.actor==='enemy'&&line?.ai;
      if(!(clip||order)||!w||w.charge||s.actor!==line.side||line.phase!=='attack')continue;
      const onset=line.since??s.start;
      const duration=order?Math.min(1.82,.72+.053*line.text.length):clip.duration+.04;
      const hold=Math.min(3500,Math.ceil(1000*(duration-(s.impact-onset))));
      if(hold<=0)continue;
      for(const k of ['ready','attackStart','release','impact','recoverStart','end'])w[k]+=hold;
      for(const k of ['launch','release','impact','settle','end'])s[k]+=hold/1000;
      s.timing.windup+=hold/1000;
      delta+=hold/1000;
    }
    if(!delta)return;
    for(const cue of c.cues)if(cue.kind==='impact')cue.time=c.segments[cue.index].impact;
    c.duration+=delta;
  }
  function plan(c,lineAt,voices){
    if(!c||!voices.size)return [];
    const marks=new Set([0,c.duration]);
    for(const s of c.segments){
      for(const v of [s.start,s.impact,s.end,s.fall?.victory])if(Number.isFinite(v))marks.add(v);
    }
    const times=Array.from(marks).sort((a,b)=>a-b),list=[];
    let prev=null,until=0;
    for(let i=0;i<times.length-1;i++){
      const time=times[i],line=lineAt(time+1e-6),clip=match(c,line,voices);
      const key=line&&[line.side,line.text,line.since??''].join('|');
      if(!clip||key===prev||time<until-.005){prev=key;continue}
      prev=key;
      list.push({time,sound:'dialogue',clip,side:line.side,text:line.text});
      until=time+clip.duration;
    }
    return list;
  }
  function mix(score,spoken,level=1,speed=1){
    if(!spoken.length||level<=0||speed>1)return score;
    const speech=spoken.map(row=>({...row,gain:level}));
    // Leave enough room for transient peaks where voice and foley overlap.
    const sounds=score.map(c=>{
      if(c.sound==='url')return c;
      const during=speech.some(x=>x.time<=c.time+1.3*speed&&x.time+x.clip.duration*speed>c.time-.06);
      return during?{...c,gain:(c.gain??1)*.43}:c;
    });
    return [...sounds,...speech].sort((a,b)=>a.time-b.time);
  }
  function horse(score,c,calls,speed=1){
    const mark=c?.segments.at(-1)?.serena,clip=calls.get(mark?.kind);
    if(!clip)return score;
    const cue={time:mark.time,sound:'horseCall',clip,side:'ally',gain:mark.kind==='joy'?.75:.67};
    return [...score,cue].sort((a,b)=>a.time-b.time);
  }
  return {match,scripted,fit,plan,mix,horse};
});
