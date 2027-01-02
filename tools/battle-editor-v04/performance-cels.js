/* 第17小隊の構え原画。胸当てと顔を別の関節で動かし、足・鞘・鞍を固定する。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object')module.exports=api;
  else root.ValdiaPerformanceCels=api;
})(globalThis,function(){
  'use strict';
  const offsets=[0,-4,-7,-2,1,1];
  const active=v=>v&&Math.abs(v.lift)+Math.abs(v.accent)+v.jaw>.004;

  // Points are in the original, unmirrored cel. The two cuts stay inside
  // opaque collar and breastplate pixels. Both hands and the sword stay put.
  function mira(a,img,voice){
    const f=a.unit?.motionFrame;
    if(!active(voice)||!a.registered||a.local||!a.sheath?.embedded||
       !['ready','idle'].includes(f?.sourcePose)||f.source!=='github'||
       img.naturalWidth!==512||img.naturalHeight!==512)return;
    const n=f.frameIndex,y=offsets[n];
    if(y===undefined||f.motionId!=='mira-mobile-infantry-sword-'+f.sourcePose+'-20261226'||
      f.assetId!=='mira-mobile-infantry-sword-ready-20261226-0'+(n+1))return;
    return {
      root:[259,163+y],neck:[265,104+y],lip:[287.4,99.55+y],
      chest:[[130,0],[310,0],[310,132+y],[274,161+y],[130,161+y]],
      head:[[199,0],[306,0],[306,111+y],[272,109+y],[245,103+y],[225,107+y],[199,108+y]],
      dy:-2.65*voice.lift-.45*voice.accent,lean:.019*voice.accent,
      nod:.052*voice.accent-.023*voice.lift+.014*voice.jaw,jaw:voice.jaw
    };
  }

  // Horse, saddle and rein hand stay planted. The lance is a separate
  // rigid prop. Rotate both its grip and its axis with the arm holding it.
  function rider(row,voice){
    if(!active(voice)||!row?.bundled||row.sheet!=='lance'||row.index!==0||!row.lance||row.lance[3])return row;
    const breath={
      root:[196,125],neck:[209,50],lip:[230.6,51.3],
      chest:[[0,0],[269,0],[269,104],[231,114],[214,128],[164,133],[135,163],[0,179]],
      head:[[173,0],[250,0],[250,60],[222,60],[203,49],[173,45]],
      dy:-1.95*voice.lift-.38*voice.accent,lean:.022*voice.accent,
      nod:.066*voice.accent-.027*voice.lift+.018*voice.jaw,jaw:voice.jaw
    };
    const [x,y,angle]=row.lance,[bx,by]=breath.root;
    const dx=x-bx,dy=y-by,co=Math.cos(breath.lean),si=Math.sin(breath.lean);
    const lance=[bx+dx*co-dy*si,by+dy*co+dx*si+breath.dy,angle+breath.lean*180/Math.PI,0];
    return {...row,breath,lance};
  }
  function clip(c,points,reverse=false,overlap=0){
    c.beginPath();
    if(reverse)c.rect(-24,-24,600,600);
    c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i];c.lineTo(x,y+(y?overlap:0));
    }
    c.closePath();c.clip('evenodd');
  }
  function pivot(c,[x,y],turn,dy=0){
    c.translate(x,y+dy);c.rotate(turn);c.translate(-x,-y);
  }
  function jaw(c,rig){
    if(rig.jaw<.09)return;
    const [x,y]=rig.lip;
    c.save();c.translate(x,y);c.rotate(-.065);
    // A hinged lower lip; the top edge remains at the painted mouth.
    const h=.42+rig.jaw*3.28,w=2.25+rig.jaw*.95;
    c.beginPath();c.moveTo(-w,0);
    c.quadraticCurveTo(.6,-1.12,w,0);
    c.quadraticCurveTo(w*.6,h*1.35,-.4,h);
    c.quadraticCurveTo(-w,h*.82,-w,0);
    c.fillStyle='#542634';c.fill();c.clip();
    c.fillStyle='#b76165';c.fillRect(-w,h*.67,w*2,h);
    if(rig.jaw>.48){c.fillStyle='#ffe8d6';c.fillRect(-w,-.52,w*2,1.05)}
    c.restore();
  }
  function paint(c,rig,stamp){
    // Never stretch the source. Moving parts overlap their parent by a
    // few pixels, even at maximum inhalation. The same cuts work on export.
    c.save();clip(c,rig.chest,true);stamp();c.restore();
    c.save();
    pivot(c,rig.root,rig.lean,rig.dy);
    c.save();clip(c,rig.chest,false,5);clip(c,rig.head,true);stamp();c.restore();
    pivot(c,rig.neck,rig.nod);
    clip(c,rig.head,false,3);stamp();jaw(c,rig);
    c.restore();
  }
  return {mira,rider,paint};
});
