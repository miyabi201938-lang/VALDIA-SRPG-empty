/* Side-by-side inspection of the studio's foot rig. The library project is
 * disposable. No scene, image, expression or custom key is written back. */
(function(root){
  'use strict';
  const M=root.ValdiaModel,R=root.ValdiaRig,V=root.ValdiaRender;
  const $=key=>document.getElementById(key);
  const actions=['guard','slash','run','thrust','hurt','dodge','collapse'];
  function mount(){
    const p=M.project(),stand=M.project(),still=$('moveStill'),moving=$('moveFrame');
    const select=$('moveType'),bar=$('moveSeek'),count=$('moveCount'),button=$('movePlay');
    let raf=0,angle=67,scale=1,shift=0,beat=0,action='guard',actor='gareth';
    for(const key of actions)select.add(new Option(key,key));
    function frame(target,z){
      const c=target.getContext('2d');
      c.clearRect(0,0,target.width,target.height);
      c.save();c.translate(target.width/2+shift,978);c.scale(scale,scale);c.translate(-z.origin[0],-z.origin[1]);
      c.lineJoin='round';c.imageSmoothingQuality='high';
      V.scene(c,z,{art:false});
      c.restore();
    }
    function display(at){
      const n=M.last(p),f=M.clamp(at,0,n);
      bar.value=String(f);
      count.textContent=(Math.floor(f)+1)+' / '+(n+1);
      frame(moving,R.solve(p,f,angle));
    }
    function stop(){
      cancelAnimationFrame(raf);raf=0;
      button.textContent='再生';button.setAttribute('aria-label','動作を再生');
    }
    // The two views share one fixed camera throughout the motion. Include
    // the full shaft of the lance and the trailing cloak in the frame.
    function layout(){
      let lo=-100,hi=100,top=-355;
      function fit(z){
        const include=(pt,r)=>{
          const x=pt[0]*z.worldScale,y=pt[1]*z.worldScale;
          lo=Math.min(lo,x-r);hi=Math.max(hi,x+r);top=Math.min(top,y-r);
        };
        const w=z.weapon;
        include(z.P(z.head),49);
        include(w.tip,w.axe?53:z.a.weapon==='bow'?124:16);
        if(z.a.weapon==='spear')include(R.math.sub(w.grip,R.math.mul(w.vector,M.lance.butt)),15);
        if(z.a.weapon==='bow')include(w.grip,155);
        if(z.shield)include(z.shield.center,72);
        for(const row of z.cape)for(const pt of row.points)include(z.P(pt),13);
        for(const leg of Object.values(z.legs))include(z.P(leg.ankle),44);
      }
      const base=R.solve(stand,0,angle);
      fit(base);
      for(let f=0;f<=M.last(p);f+=.5)fit(R.solve(p,f,angle));
      scale=Math.min(2.32,938/-top,973/(hi-lo));
      shift=M.clamp(-.2*(hi+lo)*scale,-492-lo*scale,492-hi*scale);
      frame(still,base);
    }
    function show(id,yaw,move=action,f){
      stop();actor=id;angle=yaw;action=actions.includes(move)?move:'guard';
      M.select(p,id,'foot',action);M.select(stand,id,'foot','ready');
      select.value=action;
      for(const option of select.options)option.text=M.label(option.value,M.who(p).weapon,'foot');
      const name=select.selectedOptions[0].text;
      moving.setAttribute('aria-label',M.people[id][0]+' '+name+' '+angle+'度');
      $('moveLabel').textContent=name;
      $('moveStage').setAttribute('aria-pressed',String(angle===67));
      const c=M.clip(p);
      beat=c.impact??({collapse:M.fall.knee,hurt:2,run:3}[action]??Math.floor(c.frames/2));
      bar.max=String(M.last(p));layout();display(f??beat);
    }
    select.onchange=()=>show(actor,angle,select.value);
    bar.oninput=()=>{stop();display(Number(bar.value))};
    $('moveHit').onclick=()=>{stop();display(beat)};
    button.onclick=()=>{
      if(raf){stop();return}
      const clip=M.clip(p),start=Number(bar.value);
      const from=start===beat||start>=M.last(p)?0:start;
      const begin=performance.now()-M.elapsed(clip,from)*1.6;
      button.textContent='停止';button.setAttribute('aria-label','動作を停止');
      const tick=now=>{
        const t=(now-begin)/1.6;
        const f=M.positionAt(clip,t);
        display(f);
        if(f>=clip.frames){stop();return}
        raf=requestAnimationFrame(tick);
      };
      raf=requestAnimationFrame(tick);
    };
    $('movePNG').onclick=()=>{
      const cv=V.canvas(2048,1280),c=cv.getContext('2d');
      const who=M.people[actor][0].split('・')[0],what=$('moveLabel').textContent;
      c.fillStyle='#ede7dd';c.fillRect(0,0,2048,1280);
      c.fillStyle='#1c212c';c.fillRect(0,0,2048,120);c.fillRect(0,1160,2048,120);
      c.fillStyle='#edce97';c.font='bold 51px sans-serif';
      c.fillText('第17小隊　／　'+who+'　'+M.heights[actor]+' cm　　'+angle+'°',60,78);
      c.drawImage(still,0,120);c.drawImage(moving,1024,120);
      c.textAlign='center';c.fillStyle='#fff8ea';
      c.fillText('待機',512,1237);c.fillText(what+'　'+count.textContent,1536,1237);
      const a=document.createElement('a');
      a.download=who+'_待機と'+what+'_'+angle+'度_'+(1+Math.floor(Number(bar.value)))+'.png';
      a.href=cv.toDataURL();a.click();
    };
    return {show,stop,get frame(){return Number(bar.value)}};
  }
  root.ValdiaMotionBook={mount};
})(globalThis);
