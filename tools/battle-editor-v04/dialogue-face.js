/* 台詞用の眉・目と口。試写原画の顔にのみ重ね、髪・鼻・輪郭と個人の画像には触れない。 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaDialogueFace=api;
})(globalThis,function(root){
  'use strict';
  const cast=['gareth','gina','felix','lucas'];
  const neutral=-1,fierce=0,relief=1,tired=2,pain=3;
  let image,request;
  function load(){
    if(!request)request=(async()=>{
      const art=new Image();
      art.src=new URL('trial-art/expressions.webp?v=20261231-3',document.baseURI).href;
      await art.decode();
      if(art.naturalWidth!==632||art.naturalHeight!==560)throw Error('台詞表情の寸法が異なります。');
      image=art;
    })().catch(e=>{request=null;throw e});
    return request;
  }
  function pick(line,age=0,reduced=false){
    if(!line)return neutral;
    const mood=line.portraitExpression||line.action;
    if(mood==='victory')return relief;
    if(mood==='defeat')return pain;
    if(mood==='hit'||mood==='hurt'&&line.action==='hit')return !reduced&&age>=.32?tired:pain;
    if(['hurt','anxiety','lowhp','fatiguelight','fatiguemedium','fatigueheavy'].includes(mood))return tired;
    if(['critical','attack','counter','followup','cover','preemptive','area','guard','anger','roar','evade'].includes(mood))return fierce;
    return neutral;
  }
  // A missing phoneme track leaves a held key drawing for the first beat.
  // For voiced lines 0 is an actual rest (closed lips), never a missing key.
  function cells(line,age,shape,reduced=false){
    const eyes=pick(line,age,reduced);
    const rest=eyes===relief?relief:neutral;
    const lips=shape!=null&&!reduced?[rest,fierce,tired,pain][shape]??rest:
      reduced||age<.42||eyes===tired?eyes:rest;
    return {eyes,lips};
  }
  function frame(id,line,time,cue,reduced=false){
    if(!image||line?.side!=='ally'||!cast.includes(id)||line.portrait!==root.ValdiaTrialArt?.face(id))return null;
    const shape=cue?.clip?.person===id?root.ValdiaPerformance?.cell(cue.clip,cue.offset):null;
    return {row:cast.indexOf(id),...cells(line,Math.max(0,time-(line.since??0)),shape,reduced)};
  }
  function draw(c,pose,x=0,y=0,size=272){
    if(!pose)return false;
    const {row,eyes,lips}=pose,r=size/272;
    // 288 × 256 at (160,160) on the 512px master. Split in a transparent strip
    // below the eyes so the jaw never stamps over the eyelids.
    function band(col,top,height){
      if(col<0)return;
      c.drawImage(image,col*158+2,row*140+2+top,153,height,x+85*r,y+(85+top)*r,153*r,height*r);
    }
    band(eyes,0,76);
    band(lips,76,60);
    return true;
  }
  function layer(canvas,portrait,pose){
    const show=!!pose&&!portrait.hidden&&portrait.complete&&portrait.naturalWidth>0&&
      (pose.eyes>=0||pose.lips>=0);
    canvas.hidden=!show;
    if(!show)return;
    const key=[pose.row,pose.eyes,pose.lips].join('/');
    if(canvas.dataset.cel===key)return;
    const c=canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height);
    draw(c,pose,0,0,canvas.width);
    canvas.dataset.cel=key;
  }
  return {load,ready:()=>!!image,pick,cells,frame,draw,layer};
});
