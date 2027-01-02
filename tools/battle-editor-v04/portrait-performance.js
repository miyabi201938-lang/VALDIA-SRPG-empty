/* 喋りのコマ割り。実音の強弱と息継ぎを一度だけ採り、試聴・演出・連番で同じ口形を使う。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaPerformance=api;
})(globalThis,function(){
  'use strict';
  // The three shipped drawings have different jaw lines and three-quarter angles.
  // Each palette and anchor is in its own original 272px portrait coordinates.
  const faces={
    gareth:{x:172.7,y:173.9,w:34.7,h:11.5,tilt:-.025,skin:'#db986c',ink:'#4d1e12',shadow:'#9f5e44',light:'#ffbc91'},
    gina:  {x:174.5,y:174.5,w:26.6,h:12,tilt:-.018,skin:'#f0b38d',ink:'#652415',shadow:'#b96d55',light:'#ffddb6'},
    felix: {x:164.0,y:185.1,w:27,h:10.6,tilt:-.035,skin:'#fac4a6',ink:'#562316',shadow:'#bd8163',light:'#ffe2bb'}
  };
  const fps=16,steps=100;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function analyse(buffer){
    const {length,sampleRate,numberOfChannels}=buffer;
    const n=Math.ceil(length*steps/sampleRate),rms=new Float32Array(n),body=new Float32Array(n);
    // Remove most sibilant energy for the jaw motion. Breath and short consonants
    // still register on the unfiltered audition meter. Combine stereo as energy.
    const roll=1-Math.exp(-2*Math.PI*1120/sampleRate);
    for(let ch=0;ch<numberOfChannels;ch++){
      const signal=buffer.getChannelData(ch);
      let lo=0,start=0;
      for(let i=0;i<n;i++){
        let square=0,band=0;
        const end=Math.min(length,Math.round((i+1)*sampleRate/steps));
        for(let j=start;j<end;j++){
          const v=signal[j];lo+=roll*(v-lo);
          square+=v*v;band+=lo*lo;
        }
        const count=Math.max(1,(end-start)*numberOfChannels);
        rms[i]+=square/count;body[i]+=band/count;
        start=end;
      }
    }
    const sorted=body.slice().sort(),loud=Math.max(.00016,sorted[Math.floor(n*.92)]||0);
    const wave=Float32Array.from(rms,p=>clamp(Math.sqrt(p/loud)*.8));
    const keys=new Uint8Array(Math.ceil(n*fps/steps));
    for(let k=0;k<keys.length;k++){
      // Lead the audible vowel by a fraction of a cel.
      const center=Math.round((k+.64)*steps/fps);
      let sum=0,full=0,weight=0;
      for(let j=-4;j<=4;j++){
        const w=5-Math.abs(j),i=center+j;
        sum+=(body[i]||0)*w;full+=(rms[i]||0)*w;weight+=w;
      }
      const v=Math.sqrt(sum/(weight*loud));
      keys[k]=v<.055?0:v<.235||sum<.24*full?1:v<.64?2:3;
    }
    // Discard isolated one-frame noise and soften the jump into a shout.
    const raw=keys.slice();
    for(let i=0;i<keys.length;i++){
      if(!raw[i-1]&&!raw[i+1]&&raw[i]<2)keys[i]=0;
      else if(raw[i]===3&&(!raw[i-1]||!raw[i+1]))keys[i]=2;
    }
    return {wave,keys};
  }
  function cell(clip,offset){
    if(!clip?.performance||offset<0||offset>=clip.duration)return 0;
    return clip.performance.keys[Math.floor(offset*fps)]||0;
  }
  // These are small independent mouth cels. Never scale, move or paint over
  // a personal portrait, a replacement file, or a portrait of another person.
  function paint(c,id,shape,x=0,y=0,size=272){
    const a=faces[id];
    if(!shape||!a)return;
    const w=a.w*[0,.83,.71,.92][shape],h=a.h*[0,.225,.565,1][shape];
    c.save();
    c.translate(x,y);c.scale(size/272,size/272);
    c.translate(a.x,a.y);c.rotate(a.tilt);
    const path=(fill,draw,stroke,width=1)=>{
      c.beginPath();draw();c.closePath();c.fillStyle=fill;c.fill();
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
    };
    const oval=(u,v,rx,ry,color)=>path(color,()=>c.ellipse(u,v,rx,ry,0,0,2*Math.PI));
    // Only clear the resting lip line. Preserve the original beard and nose.
    oval(0,.45,a.w*.59,3.85,a.skin);
    if(id!=='gareth')oval(3,4,a.w*.35,4.8,a.skin);
    else oval(3,4,10.8,2.8,a.skin);
    const u=-w*.5,r=w*.5,top=-1.55-.115*h,bottom=top+h;
    c.lineJoin='round';
    const mouth=()=>{
      c.moveTo(u,.35);
      c.bezierCurveTo(-.3*w,top+.5,.23*w,top-1,r,-.25);
      c.bezierCurveTo(.42*w,bottom+.75,.13*w,bottom+.1,.03*w,bottom);
      c.bezierCurveTo(-.25*w,bottom,-.36*w,bottom*.32,u,.35);
    };
    path('#4e1820',mouth,a.ink,1.2);
    c.save();c.clip();
    if(shape>1){
      oval(.02*w,bottom+1,w*.36,h*.46,'#b55352');
      oval(.09*w,bottom-.92,w*.18,h*.115,'#d87868');
    }
    const edge=top+(shape===1?2.1:shape===2?2.5:3.65);
    path('#ffe5cf',()=>{
      c.moveTo(u-1,top-3);c.lineTo(r+1,top-3);c.lineTo(r+1,-.05);
      c.quadraticCurveTo(.04*w,edge*2-.15,u-1,.4);
    });
    c.restore();
    if(id!=='gareth'||shape<3){
      oval(.07*w,bottom+2.65,3.3,.69,a.light);
      oval(.12*w,bottom+4.15,3.7,.6,a.shadow);
    }
    c.restore();
  }
  function meter(c,clip,offset){
    const {width:w,height:h}=c.canvas;
    c.clearRect(0,0,w,h);
    const wave=clip?.performance?.wave;
    if(!wave)return;
    const n=Math.min(112,wave.length),p=clamp(offset/clip.duration);
    for(let i=0;i<n;i++){
      let v=0;
      for(let j=Math.floor(i*wave.length/n);j<(i+1)*wave.length/n;j++)v=Math.max(v,wave[j]);
      const a=Math.max(2,Math.round(h*v*.97));
      c.fillStyle=i/n<p?'#f0c17c':'#5c717d';
      c.fillRect(Math.floor(w*i/n),Math.round((h-a)*.5),Math.max(2,Math.floor(w/n)-2),a);
    }
  }
  // Sample the vowel envelope at three different time scales. No state
  // carries over between frames, so a scrub and a live take agree.
  function delivery(clip,offset){
    if(!clip?.performance||offset<0||offset>=clip.duration)return null;
    const keys=clip.performance.keys,t=offset*fps;
    function level(center,radius){
      let sum=0;
      for(let i=Math.floor(center)-radius;i<=Math.ceil(center)+radius;i++){
        const weight=Math.max(0,radius-Math.abs(i+.5-center));
        sum+=weight*(keys[i]||0);
      }
      return sum/(3*radius*radius);
    }
    const fade=clamp(offset/.065)*clamp((clip.duration-offset)/.12);
    const breath=level(t+1.1,4),stress=level(t-.65,3);
    return {jaw:fade*level(t,1),lift:fade*breath,accent:fade*(stress-level(t-3,4))};
  }
  // Draw breath during the free lead-in. The jaw stays closed until the
  // voice starts, and no anticipation is added to a hit or a block.
  function gesture(cue){
    if(!cue)return;
    const {clip,offset,breath}=cue;
    const voice=delivery(clip,offset);
    if(!breath||offset< -breath||offset>.115)return voice;
    const u=clamp((offset+breath)/(breath+.115));
    const inhale=Math.min(1,breath/.12)*.44*Math.sin(Math.PI*u)**2;
    const {lift=0,accent=0,jaw=0}=voice||{};
    return {lift:lift+inhale*(1-lift),accent:accent-inhale*.38,jaw};
  }
  return {analyse,cell,delivery,gesture,paint,meter,fps};
});
