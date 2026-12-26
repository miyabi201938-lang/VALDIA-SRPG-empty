/* Valdia | Vector primitives in orthographic drawing space. All paths are original. */
(function(root) {
  'use strict';
  const M=root.ValdiaModel, R=root.ValdiaRig;
  const {mix,add,sub,mul,between,dist,pi,tau,cos,sin,D}=R.math;
  const ink='#181523';
  const colorCache=new Map();
  function tone(hex,n=0) {
    const key=hex+':'+Math.round(n*100);
    if(colorCache.has(key)) return colorCache.get(key);
    const rgb=parseInt(hex.slice(1),16),parts=[rgb>>16,(rgb>>8)&255,rgb&255];
    const c='#'+parts.map(v=>Math.round(mix(v,n>0?255:0,Math.min(Math.abs(n),1))).toString(16).padStart(2,'0')).join('');
    if(colorCache.size>1900)colorCache.clear();
    colorCache.set(key,c);return c;
  }
  const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
  const span=(a,b)=>Math.hypot(a[1]-b[1],a[0]-b[0]);
  const xy=a=>a[0]+' '+a[1];
  const pathCache=new Map();
  function path2D(d){
    if(typeof d!=='string')return d;
    if(pathCache.has(d))return pathCache.get(d);
    const path=new Path2D(d);
    if(!/\.\d{4}/.test(d)&&pathCache.size<800)pathCache.set(d,path);
    return path;
  }
  const make=(c,pose,options={})=>{
    const {P,a,dir,yaw}=pose;
    const transform=(p,ang=0,sx=1,sy=sx)=>{
      c.save();c.translate(p[0],p[1]);c.rotate(ang);c.scale(sx,sy);
    };
    const restore=()=>c.restore();
    const line=(d,col=ink,w=1)=>{
      if(!col||!w)return;
      c.strokeStyle=col;c.lineWidth=w;c.stroke(path2D(d));
    };
    const shape=(d,fill,stroke=ink,w=1.2)=>{
      const path=path2D(d);
      if(fill){c.fillStyle=fill;c.fill(path)}
      if(stroke)line(path,stroke,w);
    };
    const ellipse=(x,y,rx,ry,fill,stroke=null,w=1.1,rot=0)=>{
      const p=new Path2D();p.ellipse(x,y,Math.max(rx,.01),Math.max(ry,.01),rot,0,tau);shape(p,fill,stroke,w);
    };
    const poly=(points,fill,stroke=ink,w=1.2,close=true)=>{
      const p=new Path2D();p.moveTo(...points[0].slice(0,2));
      for(const v of points.slice(1))p.lineTo(v[0],v[1]);
      if(close)p.closePath();
      shape(p,fill,stroke,w);
    };
    const chain=(points,col=ink,w=1)=>poly(points,null,col,w,false);
    function grad(x,y,x2,y2,...stops){
      const g=c.createLinearGradient(x,y,x2,y2);
      stops.forEach((s,i)=>Array.isArray(s)?g.addColorStop(s[0],s[1]):g.addColorStop(i/(stops.length-1),s));
      return g;
    }
    function metal(base,width,shadow=0){
      const k=tone(base,-shadow);
      return grad(-width,0,width,0,tone(k,-.49),[.18,tone(k,.04)],[.33,tone(k,.48)],[.395,tone(k,shadow?.54:.87)],[.455,tone(k,.33)],[.71,tone(k,-.15)],[.89,tone(k,-.46)],tone(k,.22));
    }
    function gold(width){
      return grad(-width,0,width,0,tone(a.gold,-.52),a.gold,'#fff0ac',a.gold,tone(a.gold,-.41),'#ffe5ac');
    }
    function bone(u,v){
      transform(u,angle(u,v)-pi/2);return span(u,v);
    }
    function sprite(slot,pos,ang,size,options2={}) {
      return options.sprite?.(c,pose,slot,pos,ang,size,options2)===true;
    }
    function button(x,y,r=1){
      ellipse(x,y,r,r,gold(r),tone(a.gold,-.51),.55);
      ellipse(x-.2*r,y-.35*r,r*.43,r*.26,'#ffedac');
    }
    return {c,a,P,dir,yaw,pose,options,shape,ellipse,line,poly,chain,grad,metal,gold,button,transform,restore,bone,sprite};
  };
  root.ValdiaDraw={make,ink,tone,xy,angle,span,path2D};
})(globalThis);
