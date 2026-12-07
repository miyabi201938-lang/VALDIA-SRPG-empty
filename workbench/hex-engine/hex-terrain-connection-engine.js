<!-- 作業中・未採用。正式機能／公開画面から未接続。元ファイル: tools/hex-map-editor/hex-terrain-connection-engine.js -->

/* Valdia Hex Terrain Connection Engine
 * Geometry-first shared engine for road/river connections.
 * No DOM dependency. UMD: window.ValdiaHexTerrain / CommonJS.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  if(root) root.ValdiaHexTerrain=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const DIRECTIONS=["upperRight","right","lowerRight","lowerLeft","left","upperLeft"];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const point=(x,y)=>({x,y});
  const add=(a,b)=>point(a.x+b.x,a.y+b.y);
  const sub=(a,b)=>point(a.x-b.x,a.y-b.y);
  const mul=(a,s)=>point(a.x*s,a.y*s);
  const length=a=>Math.hypot(a.x,a.y);
  const normalize=a=>{const n=length(a)||1;return point(a.x/n,a.y/n)};
  const midpoint=(a,b)=>point((a.x+b.x)/2,(a.y+b.y)/2);

  function createGeometry(config){
    if(!config||!Array.isArray(config.vertices)||config.vertices.length!==6) throw new Error("6頂点のヘックス形状が必要です");
    const vertices=config.vertices.map(v=>Array.isArray(v)?point(Number(v[0]),Number(v[1])):point(Number(v.x),Number(v.y)));
    const width=Number(config.width),height=Number(config.height),pitchX=Number(config.pitchX),pitchY=Number(config.pitchY),oddRowOffsetX=Number(config.oddRowOffsetX)||0;
    if(![width,height,pitchX,pitchY].every(Number.isFinite)||width<=0||height<=0||pitchX<=0||pitchY<=0)throw new Error("ヘックス寸法・ピッチが不正です");
    const orientation=config.orientation||"odd-r";
    if(orientation!=="odd-r")throw new Error("現在対応する配置方式は odd-r です");
    const ports=vertices.map((v,i)=>midpoint(v,vertices[(i+1)%6]));
    function origin(col,row){return point(col*pitchX+(Math.abs(row%2)===1?oddRowOffsetX:0),row*pitchY)}
    function center(col,row){return add(origin(col,row),point(width/2,height/2))}
    function polygon(col,row){const o=origin(col,row);return vertices.map(v=>add(v,o))}
    function neighbor(col,row,direction){
      const i=typeof direction==="number"?direction:DIRECTIONS.indexOf(direction);
      if(i<0||i>5)throw new Error("隣接方向が不正です");
      const even=Math.abs(row%2)===0;
      const offsets=even
        ? [[0,-1],[1,0],[0,1],[-1,1],[-1,0],[-1,-1]]
        : [[1,-1],[1,0],[1,1],[0,1],[-1,0],[0,-1]];
      return {col:col+offsets[i][0],row:row+offsets[i][1]};
    }
    function neighbors(col,row){
      return DIRECTIONS.map(direction=>neighbor(col,row,direction));
    }
    function port(col,row,direction){const i=typeof direction==="number"?direction:DIRECTIONS.indexOf(direction);if(i<0||i>5)throw new Error("接続方向が不正です");return add(origin(col,row),ports[i])}
    return Object.freeze({width,height,pitchX,pitchY,oddRowOffsetX,orientation,vertices,ports,origin,center,polygon,neighbors,neighbor,port});
  }

  function cubic(p0,p1,p2,p3,t){
    const u=1-t;
    return point(u*u*u*p0.x+3*u*u*t*p1.x+3*u*t*t*p2.x+t*t*t*p3.x,u*u*u*p0.y+3*u*u*t*p1.y+3*u*t*t*p2.y+t*t*t*p3.y);
  }
  function buildCenterline(geometry,col,row,startDirection,endDirection,options){
    const opts=options||{},start=geometry.port(col,row,startDirection),end=geometry.port(col,row,endDirection),center=geometry.center(col,row);
    const pull=clamp(Number(opts.controlPull)||0.52,0.15,0.9);
    const c1=add(start,mul(sub(center,start),pull)),c2=add(end,mul(sub(center,end),pull));
    const count=clamp(Math.floor(Number(opts.samples)||48),8,256),samples=[];
    for(let i=0;i<=count;i++)samples.push(cubic(start,c1,c2,end,i/count));
    return {start,end,control1:c1,control2:c2,samples};
  }
  function buildRibbon(centerline,width){
    const half=Number(width)/2;
    if(!Number.isFinite(half)||half<=0)throw new Error("素材幅は正の数値が必要です");
    const pts=centerline.samples;if(!Array.isArray(pts)||pts.length<2)throw new Error("中心線サンプルが不足しています");
    const left=[],right=[];
    for(let i=0;i<pts.length;i++){
      const before=pts[Math.max(0,i-1)],after=pts[Math.min(pts.length-1,i+1)];
      const tangent=normalize(sub(after,before)),normal=point(-tangent.y,tangent.x);
      left.push(add(pts[i],mul(normal,half)));right.push(add(pts[i],mul(normal,-half)));
    }
    return {left,right,outline:left.concat(right.slice().reverse()),width:half*2};
  }
  function toSvgPath(points,close){
    if(!points||!points.length)return "";
    const path="M"+points.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" L");
    return close?path+" Z":path;
  }
  function validateConnection(a,b,tolerance){
    const tol=Number(tolerance)||0.01,delta=length(sub(a,b));
    return {ok:delta<=tol,error:delta};
  }
  return Object.freeze({DIRECTIONS,createGeometry,buildCenterline,buildRibbon,toSvgPath,validateConnection});
});
