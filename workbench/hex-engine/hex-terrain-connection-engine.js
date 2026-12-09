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
  function buildRouteCenterline(geometry,cells,options){
    if(!Array.isArray(cells)||cells.length<2)throw new Error("連続ルートには2セル以上が必要です");
    const segments=[],samples=[],joins=[];
    for(let i=0;i<cells.length;i++){
      const cell=cells[i];
      if(!Number.isInteger(cell.col)||!Number.isInteger(cell.row))throw new Error("ルートセル座標が不正です");
      if(i>0){
        const prev=cells[i-1],direction=cell.entryDirection;
        if(direction===undefined||direction===null)throw new Error("各セルに進入方向が必要です");
        const entryIndex=(typeof direction==="number"?direction:DIRECTIONS.indexOf(direction));
        if(entryIndex<0||entryIndex>5)throw new Error("進入方向が不正です");
        const back=geometry.neighbor(cell.col,cell.row,entryIndex);
        if(back.col!==prev.col||back.row!==prev.row)throw new Error("ルートの隣接セルと進入方向が一致しません");
        if(i>1&&cells[i-1].exitDirection!==((entryIndex+3)%6)&&cells[i-1].exitDirection!==DIRECTIONS[(entryIndex+3)%6]){
          throw new Error("前セルの退出方向と次セルの進入方向が一致しません");
        }
      }
      if(cell.entryDirection===undefined||cell.entryDirection===null||cell.exitDirection===undefined||cell.exitDirection===null){
        throw new Error("現段階では各ルートセルに進入・退出方向が必要です");
      }
      const segment=buildCenterline(geometry,cell.col,cell.row,cell.entryDirection,cell.exitDirection,options);
      if(i>0){
        const prev=segments[i-1];
        const check=validateConnection(prev.end,segment.start,0.01);
        if(!check.ok)throw new Error("セル境界の中心線が接続していません");
        const incoming=normalize(sub(prev.samples[prev.samples.length-1],prev.samples[prev.samples.length-2]));
        const outgoing=normalize(sub(segment.samples[1],segment.samples[0]));
        const dot=clamp(incoming.x*outgoing.x+incoming.y*outgoing.y,-1,1);
        const tangentAngleDegrees=Math.acos(dot)*180/Math.PI;
        joins.push({point:segment.start,index:samples.length-1,incoming,outgoing,tangentAngleDegrees});
        samples.push(...segment.samples.slice(1));
      }else{
        samples.push(...segment.samples);
      }
      segments.push(segment);
    }
    return {samples,segments,joins};
  }


  function buildJunction(geometry,col,row,directions,width,options){
    if(!Array.isArray(directions)||directions.length<3||directions.length>6)
      throw new Error("分岐には3〜6方向が必要です");
    const indices=directions.map(d=>typeof d==="number"?d:DIRECTIONS.indexOf(d));
    if(indices.some(i=>!Number.isInteger(i)||i<0||i>5))
      throw new Error("分岐方向が不正です");
    if(new Set(indices).size!==indices.length)
      throw new Error("分岐方向が重複しています");
    const bandWidth=Number(width);
    if(!Number.isFinite(bandWidth)||bandWidth<=0)
      throw new Error("分岐幅は正の数値が必要です");
    const opts=options||{};
    const radius=Number(opts.nodeRadius===undefined?bandWidth/2:opts.nodeRadius);
    if(!Number.isFinite(radius)||radius<=0||radius>Math.min(geometry.width,geometry.height)/2)
      throw new Error("分岐ノード半径が不正です");
    const center=geometry.center(col,row);
    const samplesCount=clamp(Math.floor(Number(opts.samples)||32),8,256);
    const arms=indices.map(direction=>{
      const port=geometry.port(col,row,direction);
      const vector=sub(port,center),distance=length(vector);
      const unit=normalize(vector);
      const start=add(center,mul(unit,radius));
      const control1=add(start,mul(sub(port,start),0.42));
      const control2=add(port,mul(sub(start,port),0.42));
      const samples=[];
      for(let i=0;i<=samplesCount;i++)samples.push(cubic(start,control1,control2,port,i/samplesCount));
      return {direction:DIRECTIONS[direction],directionIndex:direction,start,end:port,samples};
    });
    return {col,row,center,width:bandWidth,nodeRadius:radius,nodeDiameter:radius*2,arms};
  }


  function buildJunctionNetwork(geometry,junction,branches,width,options){
    if(!junction||!Number.isInteger(junction.col)||!Number.isInteger(junction.row))
      throw new Error("分岐ヘックス座標が不正です");
    if(!Array.isArray(branches)||branches.length<3||branches.length>6)
      throw new Error("分岐ネットワークには3〜6本の枝が必要です");
    const bandWidth=Number(width);
    if(!Number.isFinite(bandWidth)||bandWidth<=0)throw new Error("分岐ネットワーク幅は正の数値が必要です");
    const opts=options||{};
    const center=geometry.center(junction.col,junction.row);
    const count=clamp(Math.floor(Number(opts.samples)||48),8,256);
    const used=new Set(),built=[];
    branches.forEach(branch=>{
      if(!branch||branch.direction===undefined||!Array.isArray(branch.cells)||branch.cells.length<1)
        throw new Error("各枝に方向と1セル以上の経路が必要です");
      const direction=typeof branch.direction==="number"?branch.direction:DIRECTIONS.indexOf(branch.direction);
      if(!Number.isInteger(direction)||direction<0||direction>5)throw new Error("枝方向が不正です");
      if(used.has(direction))throw new Error("枝方向が重複しています");
      used.add(direction);
      const first=geometry.neighbor(junction.col,junction.row,direction);
      const firstCell=branch.cells[0];
      if(!firstCell||firstCell.col!==first.col||firstCell.row!==first.row)
        throw new Error("枝の最初のヘックスが分岐点に隣接していません");
      const port=geometry.port(junction.col,junction.row,direction);
      const unit=normalize(sub(port,center));
      const armStart=add(center,mul(unit,bandWidth/2));
      const c1=add(armStart,mul(sub(port,armStart),0.42));
      const c2=add(port,mul(sub(armStart,port),0.42));
      const samples=[ ];
      for(let i=0;i<=count;i++)samples.push(cubic(armStart,c1,c2,port,i/count));
      const segments=[{col:junction.col,row:junction.row,entry:"node",exit:DIRECTIONS[direction],samples}];
      let previous={col:junction.col,row:junction.row,exitDirection:direction};
      branch.cells.forEach((cell,index)=>{
        if(!cell||!Number.isInteger(cell.col)||!Number.isInteger(cell.row))
          throw new Error("枝ルートのヘックス座標が不正です");
        const entry=(previous.exitDirection+3)%6;
        const expected=geometry.neighbor(previous.col,previous.row,previous.exitDirection);
        if(expected.col!==cell.col||expected.row!==cell.row)
          throw new Error("枝ルートのヘックスが隣接していません");
        const exit=typeof cell.exitDirection==="number"?cell.exitDirection:DIRECTIONS.indexOf(cell.exitDirection);
        if(!Number.isInteger(exit)||exit<0||exit>5)throw new Error("枝の退出方向が不正です");
        if(exit===entry)throw new Error("枝が同じヘックスへ折り返しています");
        const segment=buildCenterline(geometry,cell.col,cell.row,entry,exit,{samples:count,controlPull:opts.controlPull});
        const previousEnd=segments[segments.length-1].samples.at(-1);
        if(!validateConnection(previousEnd,segment.samples[0],0.01).ok)
          throw new Error("分岐枝のセル境界で中心線が接続していません");
        segments.push({col:cell.col,row:cell.row,entry:DIRECTIONS[entry],exit:DIRECTIONS[exit],samples:segment.samples});
        previous={col:cell.col,row:cell.row,exitDirection:exit};
      });
      const line=[];
      segments.forEach((segment,index)=>line.push(...(index?segment.samples.slice(1):segment.samples)));
      const ribbon=buildRibbon({samples:line},bandWidth);
      built.push({direction:DIRECTIONS[direction],directionIndex:direction,segments,samples:line,ribbon,
        joins:segments.slice(1).map((segment,index)=>({point:segment.samples[0],segmentIndex:index+1,
          error:length(sub(segments[index].samples.at(-1),segment.samples[0]))}))});
    });
    // Build the hub from the actual first cross-section of every branch.
    // This removes the old fixed 96-point circular node that created a round blob
    // regardless of the connected road directions.
    const hubCandidates=[];
    built.forEach(branch=>{
      const a=branch.samples[0],b=branch.samples[1],tangent=normalize(sub(b,a));
      const normal=point(-tangent.y,tangent.x),half=bandWidth/2;
      hubCandidates.push(add(a,mul(normal,half)),add(a,mul(normal,-half)));
    });
    hubCandidates.sort((a,b)=>a.x-b.x||a.y-b.y);
    const cross2=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);
    const lower=[],upper=[];
    for(const p of hubCandidates){while(lower.length>=2&&cross2(lower[lower.length-2],lower[lower.length-1],p)<=1e-9)lower.pop();lower.push(p);}
    for(let i=hubCandidates.length-1;i>=0;i--){const p=hubCandidates[i];while(upper.length>=2&&cross2(upper[upper.length-2],upper[upper.length-1],p)<=1e-9)upper.pop();upper.push(p);}
    lower.pop();upper.pop();
    const hub=lower.concat(upper);
    if(hub.length<3)throw new Error("分岐ハブの接続輪郭を構築できません");
    const nodeRadius=Math.max(...hub.map(p=>length(sub(p,center))));
    const unionLoops=polygonUnionBoundary(built.map(branch=>branch.ribbon).concat([hub]));
    return {junction:{col:junction.col,row:junction.row,center,nodeRadius,nodeDiameter:nodeRadius*2},
      width:bandWidth,branches:built,hub,unionLoops,unionConnected:unionLoops.length===1};
  }


  function polygonUnionBoundary(polygons,tolerance){
    if(!Array.isArray(polygons)||polygons.length<1)throw new Error("結合するポリゴンが必要です");
    const eps=Math.max(1e-9,Number(tolerance)||1e-6);
    const rings=polygons.map(poly=>{
      const pts=Array.isArray(poly)?poly:poly&&poly.outline;
      if(!Array.isArray(pts)||pts.length<3)throw new Error("各ポリゴンに3点以上必要です");
      const clean=pts.filter((p,i)=>i===0||length(sub(p,pts[i-1]))>eps);
      if(clean.length>2&&length(sub(clean[0],clean[clean.length-1]))<=eps)clean.pop();
      if(clean.length<3)throw new Error("ポリゴンの頂点が不足しています");
      let area=0;for(let i=0;i<clean.length;i++){const a=clean[i],b=clean[(i+1)%clean.length];area+=a.x*b.y-b.x*a.y;}
      if(Math.abs(area)<=eps*eps)throw new Error("ポリゴン面積が不足しています");
      return area<0?clean.slice().reverse():clean;
    });
    const cross=(a,b)=>a.x*b.y-a.y*b.x;
    const inside=(p,ring)=>{
      let hit=false;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const a=ring[i],b=ring[j];
        if(((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x))hit=!hit;
      }
      return hit;
    };
    const inUnion=p=>rings.some(r=>inside(p,r));
    const segments=[];
    for(let ri=0;ri<rings.length;ri++){
      const ring=rings[ri];
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],v=sub(b,a),vv=v.x*v.x+v.y*v.y;
        if(vv<=eps*eps)continue;
        const cuts=[0,1];
        for(let oi=0;oi<rings.length;oi++){
          const other=rings[oi];
          for(let j=0;j<other.length;j++){
            const c=other[j],d=other[(j+1)%other.length],w=sub(d,c),den=cross(v,w),delta=sub(c,a);
            if(Math.abs(den)>eps*eps){
              const t=cross(delta,w)/den,u=cross(delta,v)/den;
              if(t>=-eps&&t<=1+eps&&u>=-eps&&u<=1+eps)cuts.push(Math.max(0,Math.min(1,t)));
            }else if(Math.abs(cross(delta,v))<=eps*Math.sqrt(vv)){
              for(const p of [c,d]){
                const t=((p.x-a.x)*v.x+(p.y-a.y)*v.y)/vv;
                if(t>=-eps&&t<=1+eps)cuts.push(Math.max(0,Math.min(1,t)));
              }
            }
          }
        }
        cuts.sort((x,y)=>x-y);
        const unique=cuts.filter((t,k)=>k===0||Math.abs(t-cuts[k-1])>eps);
        for(let k=0;k<unique.length-1;k++){
          const t0=unique[k],t1=unique[k+1];if(t1-t0<eps)continue;
          const p0=add(a,mul(v,t0)),p1=add(a,mul(v,t1)),mid=midpoint(p0,p1);
          const seg=sub(p1,p0),segLen=length(seg),normal=point(-seg.y/segLen,seg.x/segLen);
          const probe=Math.max(eps*20,Math.min(1e-3,segLen*1e-5));
          const left=inUnion(add(mid,mul(normal,probe))),right=inUnion(add(mid,mul(normal,-probe)));
          if(left===right)continue;
          const from=left?p0:p1,to=left?p1:p0;
          const key=p=>Math.round(p.x/eps)+","+Math.round(p.y/eps);
          const edgeKey=key(from)+">"+key(to);
          if(!segments.some(s=>s.key===edgeKey))segments.push({a:from,b:to,key:edgeKey,used:false});
        }
      }
    }
    const loops=[];
    while(segments.some(s=>!s.used)){
      const first=segments.find(s=>!s.used);first.used=true;
      const loop=[first.a,first.b];let current=first.b,guard=0;
      while(length(sub(current,loop[0]))>eps*4&&guard++<segments.length+8){
        const candidates=segments.filter(s=>!s.used&&length(sub(s.a,current))<=eps*4);
        if(!candidates.length)break;
        let chosen=candidates[0];
        if(candidates.length>1){
          const prev=normalize(sub(loop[loop.length-1],loop[loop.length-2]));
          chosen=candidates.sort((x,y)=>{
            const vx=normalize(sub(x.b,x.a)),vy=normalize(sub(y.b,y.a));
            const ax=(Math.atan2(cross(prev,vx),prev.x*vx.x+prev.y*vx.y)+Math.PI*2)%(Math.PI*2);
            const ay=(Math.atan2(cross(prev,vy),prev.x*vy.x+prev.y*vy.y)+Math.PI*2)%(Math.PI*2);
            return ax-ay;
          })[0];
        }
        chosen.used=true;current=chosen.b;loop.push(current);
      }
      if(length(sub(current,loop[0]))<=eps*4&&loop.length>=4){loop.pop();loops.push(loop);}
    }
    return loops;
  }

  // Clip a subject polygon to a convex waterbody polygon (Sutherland-Hodgman).
  // The clip polygon may be clockwise or counter-clockwise; concave clips are rejected.
  function clipPolygonToConvexPolygon(subjectPolygon,clipPolygon){
    if(!Array.isArray(subjectPolygon)||subjectPolygon.length<3)throw new Error("切り取るポリゴンに3点以上必要です");
    if(!Array.isArray(clipPolygon)||clipPolygon.length<3)throw new Error("水域ポリゴンに3点以上必要です");
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    let orientation=0;
    for(let i=0;i<clipPolygon.length;i++){
      const z=cross(clipPolygon[i],clipPolygon[(i+1)%clipPolygon.length],clipPolygon[(i+2)%clipPolygon.length]);
      if(Math.abs(z)<1e-9)continue;
      const sign=Math.sign(z);
      if(orientation&&sign!==orientation)throw new Error("水域ポリゴンは凸形状にしてください");
      orientation=sign;
    }
    if(!orientation)throw new Error("水域ポリゴンの面積が不足しています");
    let output=subjectPolygon.map(p=>point(Number(p.x),Number(p.y)));
    if(output.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw new Error("切り取るポリゴン座標が不正です");
    const inside=(p,a,b)=>orientation*cross(a,b,p)>=-1e-8;
    const intersection=(s,e,a,b)=>{
      const dx=e.x-s.x,dy=e.y-s.y,ex=b.x-a.x,ey=b.y-a.y;
      const den=dx*ey-dy*ex;
      if(Math.abs(den)<1e-12)return point((s.x+e.x)/2,(s.y+e.y)/2);
      const t=((a.x-s.x)*ey-(a.y-s.y)*ex)/den;
      return point(s.x+t*dx,s.y+t*dy);
    };
    for(let i=0;i<clipPolygon.length&&output.length;i++){
      const a=clipPolygon[i],b=clipPolygon[(i+1)%clipPolygon.length],input=output;
      output=[];
      let s=input[input.length-1],sInside=inside(s,a,b);
      for(const e of input){
        const eInside=inside(e,a,b);
        if(eInside){if(!sInside)output.push(intersection(s,e,a,b));output.push(e);}
        else if(sInside)output.push(intersection(s,e,a,b));
        s=e;sInside=eInside;
      }
    }
    const clean=[];
    output.forEach(p=>{if(!clean.length||length(sub(p,clean[clean.length-1]))>1e-7)clean.push(p);});
    if(clean.length>2&&length(sub(clean[0],clean[clean.length-1]))<=1e-7)clean.pop();
    return clean.length>=3?clean:[];
  }

  // General simple-polygon intersection. Ear-clip the (possibly concave) waterbody
  // into convex triangles, clip the subject against each triangle, then union the
  // pieces so adjacent triangles do not leave artificial seams. Multiple loops are
  // preserved when a bay or inlet separates the intersection into components.
  function clipPolygonToPolygon(subjectPolygon,clipPolygon){
    if(!Array.isArray(subjectPolygon)||subjectPolygon.length<3)throw new Error("切り取るポリゴンに3点以上必要です");
    if(!Array.isArray(clipPolygon)||clipPolygon.length<3)throw new Error("水域ポリゴンに3点以上必要です");
    const pts=clipPolygon.map(p=>point(Number(p.x),Number(p.y)));
    if(pts.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw new Error("水域ポリゴン座標が不正です");
    if(findSelfIntersections(pts,true).length)throw new Error("水域ポリゴンは自己交差しない単純ポリゴンにしてください");
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    let area=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];area+=a.x*b.y-b.x*a.y;}
    if(Math.abs(area)<1e-9)throw new Error("水域ポリゴンの面積が不足しています");
    const orientation=Math.sign(area),indices=pts.map((_,i)=>i),triangles=[];
    const inTriangle=(p,a,b,c)=>orientation*cross(a,b,p)>=-1e-8&&orientation*cross(b,c,p)>=-1e-8&&orientation*cross(c,a,p)>=-1e-8;
    let guard=0;
    while(indices.length>3&&guard++<pts.length*pts.length){
      let ear=-1;
      for(let k=0;k<indices.length;k++){
        const ia=indices[(k+indices.length-1)%indices.length],ib=indices[k],ic=indices[(k+1)%indices.length];
        const a=pts[ia],b=pts[ib],c=pts[ic];
        if(orientation*cross(a,b,c)<=1e-9)continue;
        let contains=false;
        for(const index of indices){if(index===ia||index===ib||index===ic)continue;if(inTriangle(pts[index],a,b,c)){contains=true;break;}}
        if(!contains){ear=k;triangles.push([a,b,c]);break;}
      }
      if(ear<0)throw new Error("水域ポリゴンを三角形分割できません。重複点・退化辺を確認してください");
      indices.splice(ear,1);
    }
    if(indices.length===3)triangles.push(indices.map(i=>pts[i]));
    const pieces=[];
    for(const triangle of triangles){const clipped=clipPolygonToConvexPolygon(subjectPolygon,triangle);if(clipped.length>=3)pieces.push(clipped);}
    if(!pieces.length)return [];
    // Keep the triangulated fragments separate for now. The existing boundary
    // union helper is intentionally a workbench approximation and can bridge
    // disconnected components around narrow concave notches.
    return pieces;
  }

  function isPointInPolygon(p,polygon){
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      const crosses=(a.y>p.y)!==(b.y>p.y);
      if(crosses&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  function clipToWaterbody(subject,waterbody){
    if(!Array.isArray(waterbody)||waterbody.length<3)throw new Error("水域ポリゴンに3点以上必要です");
    let orientation=0,convex=true;
    for(let i=0;i<waterbody.length;i++){
      const a=waterbody[i],b=waterbody[(i+1)%waterbody.length],c=waterbody[(i+2)%waterbody.length];
      const z=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
      if(Math.abs(z)<1e-9)continue;
      const sign=Math.sign(z);
      if(orientation&&sign!==orientation)convex=false;
      orientation=orientation||sign;
    }
    const polygons=convex
      ? (()=>{const clipped=clipPolygonToConvexPolygon(subject,waterbody);return clipped.length>=3?[clipped]:[];})()
      : clipPolygonToPolygon(subject,waterbody);
    return {polygons,primary:polygons[0]||[]};
  }

  function createRiverProfile(config){
    const c=config||{},waterWidth=Number(c.waterWidth),leftBankWidth=Number(c.leftBankWidth),rightBankWidth=Number(c.rightBankWidth);
    if(![waterWidth,leftBankWidth,rightBankWidth].every(Number.isFinite)||waterWidth<=0||leftBankWidth<0||rightBankWidth<0)
      throw new Error("河川の水面幅・岸幅が不正です");
    if(leftBankWidth+rightBankWidth<=0)throw new Error("河川には少なくとも片側の岸幅が必要です");
    return Object.freeze({
      editorLayer:"middle",connectionGroup:"river",
      waterWidth,leftBankWidth,rightBankWidth,
      totalWidth:waterWidth+leftBankWidth+rightBankWidth,
      materials:Object.freeze({leftBank:c.leftBankMaterial||"left-bank",water:c.waterMaterial||"water",rightBank:c.rightBankMaterial||"right-bank"})
    });
  }
  function buildRiverBands(centerline,profile,options){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    if(!Array.isArray(pts)||pts.length<2)throw new Error("河川帯には2点以上の中心線が必要です");
    if(!profile||profile.editorLayer!=="middle"||profile.connectionGroup!=="river")
      throw new Error("河川専用プロファイルが必要です");
    const water=Number(profile.waterWidth),left=Number(profile.leftBankWidth),right=Number(profile.rightBankWidth);
    if(![water,left,right].every(Number.isFinite)||water<=0||left<0||right<0)
      throw new Error("河川プロファイルの幅が不正です");
    const normals=pts.map((p,i)=>{
      const tangent=normalize(sub(pts[Math.min(pts.length-1,i+1)],pts[Math.max(0,i-1)]));
      return point(-tangent.y,tangent.x);
    });
    const offsetLine=offset=>pts.map((p,i)=>add(p,mul(normals[i],offset)));
    const opts=options||{};
    const variation=opts.bankVariation||{};
    const amplitude=Number(variation.amplitude===undefined?0:variation.amplitude);
    const wavelength=Number(variation.wavelength===undefined?80:variation.wavelength);
    const seed=Number(variation.seed===undefined?1:variation.seed)>>>0;
    if(!Number.isFinite(amplitude)||amplitude<0||amplitude>Math.min(left>0?left:Infinity,right>0?right:Infinity)/2)
      throw new Error("岸の凹凸幅は0以上、各帯幅の半分以下にしてください");
    if(!Number.isFinite(wavelength)||wavelength<=0)
      throw new Error("岸の凹凸間隔は正の数値が必要です");
    const distances=[0];
    for(let i=1;i<pts.length;i++)distances.push(distances[i-1]+length(sub(pts[i],pts[i-1])));
    const hash=(n,salt)=>{let x=(n+seed+salt)>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967295*2-1;};
    const smoothNoise=(distance,salt)=>{
      const t=distance/wavelength,index=Math.floor(t),f=t-index;
      const eased=f*f*(3-2*f);
      return lerp(hash(index,salt),hash(index+1,salt),eased);
    };
    const variedOuter=(base,side,salt)=>base.map((p,i)=>{
      const amount=amplitude*smoothNoise(distances[i],salt);
      return add(p,mul(normals[i],side*amount));
    });
    const shift=(right-left)/2;
    const waterLeft=offsetLine(shift+water/2);
    const waterRight=offsetLine(shift-water/2);
    const bands=[];
    if(left>0){
      const outer=variedOuter(offsetLine(shift+water/2+left),1,0x51ed270b);
      bands.push({material:profile.materials.leftBank,kind:"bank",side:"left",width:left,
        outline:outer.concat(waterLeft.slice().reverse())});
    }
    bands.push({material:profile.materials.water,kind:"water",width:water,
      outline:waterLeft.concat(waterRight.slice().reverse())});
    if(right>0){
      const outer=variedOuter(offsetLine(shift-water/2-right),-1,0x2c9277b5);
      bands.push({material:profile.materials.rightBank,kind:"bank",side:"right",width:right,
        outline:waterRight.concat(outer.slice().reverse())});
    }
    return {editorLayer:"middle",connectionGroup:"river",waterWidth:water,leftBankWidth:left,rightBankWidth:right,
      totalWidth:water+left+right,bands};
  }

  function buildRiverDetailPlacements(centerline,profile,options){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    if(!Array.isArray(pts)||pts.length<2)throw new Error("河川ディテール配置には2点以上の中心線が必要です");
    if(!profile||profile.editorLayer!=="middle"||profile.connectionGroup!=="river")
      throw new Error("河川専用プロファイルが必要です");
    const opts=options||{},water=Number(profile.waterWidth),left=Number(profile.leftBankWidth),right=Number(profile.rightBankWidth);
    if(![water,left,right].every(Number.isFinite)||water<=0||left<0||right<0)
      throw new Error("河川プロファイルの幅が不正です");
    const seed=Number(opts.seed===undefined?17:opts.seed)>>>0;
    const rng=createSeededRandom(seed),details=[];
    const make=(kind,material,spacing,offsetRange,sizeRange,opacityRange,limit,fixedSide)=>{
      if(!Number.isFinite(spacing)||spacing<=0)throw new Error("河川ディテール間隔が不正です");
      if(!Number.isFinite(limit)||limit<0||limit>1)throw new Error("河川ディテール密度は0〜1で指定してください");
      const routeLength=pts.slice(1).reduce((sum,p,i)=>sum+length(sub(p,pts[i])),0);
      const endMargin=Math.min(spacing/2,routeLength/2);
      const base=buildTexturePlacements(pts,spacing,{startOffset:endMargin,endOffset:endMargin});
      base.placements.forEach((sample,index)=>{
        if(rng()>limit)return;
        const side=fixedSide===undefined?(rng()<0.5?-1:1):fixedSide;
        const lateral=lerp(offsetRange[0],offsetRange[1],rng())*side;
        const normal=point(-Math.sin(sample.angleRadians),Math.cos(sample.angleRadians));
        const size=lerp(sizeRange[0],sizeRange[1],rng());
        details.push({kind,material,point:add(sample.point,mul(normal,lateral)),distance:sample.distance,
          lateralOffset:lateral,size,sizeX:size*lerp(.8,1.35,rng()),sizeY:size*lerp(.35,.7,rng()),
          angleDegrees:sample.angleDegrees+(rng()*36-18),opacity:lerp(opacityRange[0],opacityRange[1],rng()),seed,index});
      });
    };
    const shallowEdge=Math.max(0,water/2-8);
    make("shallow","shallow-water",Number(opts.shallowSpacing||145),[shallowEdge*.55,shallowEdge],
      [12,24],[.18,.38],Number(opts.shallowDensity===undefined?.7:opts.shallowDensity));
    if(water>=70){
      make("sandbar","sandbar",Number(opts.sandbarSpacing||310),[0,Math.max(0,water*.12)],
        [Math.min(18,water*.22),Math.min(34,water*.38)],[.55,.85],Number(opts.sandbarDensity===undefined?.25:opts.sandbarDensity));
    }
    if(left>0){
      make("stone","river-stone-left",Number(opts.stoneSpacing||85),[water/2+left*.25,water/2+left*.8],
        [Math.max(4,left*.12),Math.max(7,left*.28)],[.55,.9],Number(opts.stoneDensity===undefined?.4:opts.stoneDensity),1);
    }
    if(right>0){
      make("stone","river-stone-right",Number(opts.stoneSpacing||85),[water/2+right*.25,water/2+right*.8],
        [Math.max(4,right*.12),Math.max(7,right*.28)],[.55,.9],Number(opts.stoneDensity===undefined?.4:opts.stoneDensity),-1);
    }
    return details;
  }


  function buildRiverMouthTransition(centerline,profile,options){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    if(!Array.isArray(pts)||pts.length<2)throw new Error("河口遷移には2点以上の中心線が必要です");
    if(!profile||profile.editorLayer!=="middle"||profile.connectionGroup!=="river")
      throw new Error("河川専用プロファイルが必要です");
    const water=Number(profile.waterWidth),left=Number(profile.leftBankWidth),right=Number(profile.rightBankWidth);
    if(![water,left,right].every(Number.isFinite)||water<=0||left<0||right<0)
      throw new Error("河川プロファイルの幅が不正です");
    const opts=options||{},body=opts.waterBody||"sea";
    if(body!=="sea"&&body!=="lake")throw new Error("接続先は sea または lake を指定してください");
    const mouthLength=Number(opts.mouthLength===undefined?Math.max(90,water*1.4):opts.mouthLength);
    const expansion=Number(opts.expansion===undefined?1.65:opts.expansion);
    if(!Number.isFinite(mouthLength)||mouthLength<=0)throw new Error("河口の延長は正の数値が必要です");
    if(!Number.isFinite(expansion)||expansion<1||expansion>3)throw new Error("河口の拡幅率は1〜3で指定してください");
    const end=pts[pts.length-1],tangent=normalize(sub(end,pts[pts.length-2]));
    const normal=point(-tangent.y,tangent.x),mouthEnd=add(end,mul(tangent,mouthLength));
    const half=water/2,farHalf=half*expansion;
    const nearLeft=add(end,mul(normal,half)),nearRight=add(end,mul(normal,-half));
    const farLeft=add(mouthEnd,mul(normal,farHalf)),farRight=add(mouthEnd,mul(normal,-farHalf));
    // Banks must stop at the actual shoreline, not continue as tan wedges
    // across the sea/lake. Find the first point where the mouth axis enters
    // the convex waterbody, then end both banks on that cross-section.
    let bankEnd=mouthEnd,shorelineReached=false;
    if(opts.waterbodyPolygon!==undefined){
      if(!Array.isArray(opts.waterbodyPolygon)||opts.waterbodyPolygon.length<3)throw new Error("水域ポリゴンに3点以上必要です");
      const insideWater=p=>isPointInPolygon(p,opts.waterbodyPolygon);
      const steps=96;
      let previous=0,found=null;
      for(let i=1;i<=steps;i++){
        const d=mouthLength*i/steps,p=add(end,mul(tangent,d));
        if(insideWater(p)){found=[previous,d];break;}
        previous=d;
      }
      if(found){
        let lo=found[0],hi=found[1];
        for(let i=0;i<32;i++){
          const mid=(lo+hi)/2;
          if(insideWater(add(end,mul(tangent,mid))))hi=mid;else lo=mid;
        }
        bankEnd=add(end,mul(tangent,lo));
        shorelineReached=true;
      }
    }
    const bankFarLeft=add(bankEnd,mul(normal,half+left));
    const bankFarRight=add(bankEnd,mul(normal,-(half+right)));
    const leftBankStart=add(end,mul(normal,half+left));
    const rightBankStart=add(end,mul(normal,-(half+right)));
    const shallowDepth=Math.min(16,water*.16);
    const shallowLeft=[nearLeft,farLeft,add(farLeft,mul(normal,-shallowDepth)),add(nearLeft,mul(normal,-shallowDepth))];
    const shallowRight=[nearRight,add(nearRight,mul(normal,shallowDepth)),add(farRight,mul(normal,shallowDepth)),farRight];
    let waterPolygon=[nearLeft,farLeft,farRight,nearRight];
    let waterBridge=[],waterBodyPolygons=[],waterPolygons=[waterPolygon],shallowZones=[shallowLeft,shallowRight];
    if(opts.waterbodyPolygon!==undefined){
      const clipped=clipToWaterbody(waterPolygon,opts.waterbodyPolygon).polygons;
      waterBodyPolygons=clipped;
      if(shorelineReached){
        const shoreLeft=add(bankEnd,mul(normal,half)),shoreRight=add(bankEnd,mul(normal,-half));
        waterBridge=[nearLeft,shoreLeft,shoreRight,nearRight];
      }
      waterPolygons=waterBridge.length?[waterBridge,...clipped]:clipped;
      waterPolygon=clipped[0]||[];
      shallowZones=shallowZones.flatMap(poly=>clipToWaterbody(poly,opts.waterbodyPolygon).polygons);
    }
    const hasArea=poly=>{
      if(!Array.isArray(poly)||poly.length<3)return false;
      let area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a.x*b.y-b.x*a.y;}
      return Math.abs(area)>1e-8;
    };
    const unionWaterPolygons=waterPolygons.filter(hasArea);
    const waterUnionLoops=unionWaterPolygons.length?polygonUnionBoundary(unionWaterPolygons):[];
    const bankPolygons=[left>0&&length(sub(bankEnd,end))>1e-6?[leftBankStart,bankFarLeft,add(bankEnd,mul(normal,half)),nearLeft]:[],
      right>0&&length(sub(bankEnd,end))>1e-6?[nearRight,add(bankEnd,mul(normal,-half)),bankFarRight,rightBankStart]:[]].filter(poly=>poly.length>=3);
    // Left and right banks are distinct material strips separated by water;
    // each strip is already a closed boundary and must not be fused across the channel.
    const bankUnionLoops=bankPolygons.slice();
    const bandProfile=profile.materials?profile:Object.assign({},profile,{materials:{leftBank:"left-bank",water:"water",rightBank:"right-bank"}});
    const riverBands=buildRiverBands(pts,bandProfile).bands;
    const baseWater=riverBands.find(b=>b.kind==="water");
    const continuousWaterLoops=baseWater
      ? polygonUnionBoundary([baseWater.outline,...waterUnionLoops])
      : waterUnionLoops.slice();
    const continuousBankLoops={left:[],right:[]};
    for(const side of ["left","right"]){
      const baseBank=riverBands.find(b=>b.kind==="bank"&&b.side===side);
      const mouthBank=bankPolygons[side==="left"?0:1];
      const pieces=[baseBank&&baseBank.outline,mouthBank].filter(poly=>poly&&poly.length>=3);
      continuousBankLoops[side]=pieces.length>1?polygonUnionBoundary(pieces):pieces.slice();
    }
    return {editorLayer:"middle",connectionGroup:"river",waterBody:body,mouthLength,expansion,
      riverEnd:end,mouthEnd,waterPolygon,waterPolygons,waterBodyPolygons,waterBridge,
      waterUnionLoops,bankPolygons,bankUnionLoops,continuousWaterLoops,continuousBankLoops,
      continuousWaterConnected:continuousWaterLoops.length===1,
      continuousBankConnected:{left:continuousBankLoops.left.length===1,right:continuousBankLoops.right.length===1},
      waterUnionConnected:waterUnionLoops.length===1,
      bankUnionComponentCount:bankUnionLoops.length,
      leftBankPolygon:left>0&&length(sub(bankEnd,end))>1e-6?[leftBankStart,bankFarLeft,add(bankEnd,mul(normal,half)),nearLeft]:[],
      rightBankPolygon:right>0&&length(sub(bankEnd,end))>1e-6?[nearRight,add(bankEnd,mul(normal,-half)),bankFarRight,rightBankStart]:[],
      bankEnd,bankLength:length(sub(bankEnd,end)),shorelineReached,
      shallowZones,clippedToWaterbody:opts.waterbodyPolygon!==undefined,drawOrder:["bank","water","shallow"],
      note:"河口水面と浅瀬は指定された凸水域ポリゴン内へクリッピング。岸と水域の完全unionは別工程"};
  }

  // Renderer-facing composition adapter for a river approach, shoreline
  // bridge, clipped waterbody fragments and separately textured banks.
  function buildRiverMouthTextureAdapter(centerline,profile,options){
    if(!profile||profile.editorLayer!=="middle"||profile.connectionGroup!=="river")
      throw new Error("河川専用プロファイルが必要です");
    const transition=buildRiverMouthTransition(centerline,profile,options);
    const approachMeshes=buildRiverTexturedMeshes(centerline,profile,options);
    return {
      editorLayer:"middle",connectionGroup:"river",waterBody:transition.waterBody,
      approachMeshes,
      water:{material:profile.materials.water,approach:approachMeshes.water,
        bridgePolygons:transition.waterBridge.length?[transition.waterBridge]:[],
        bodyPolygons:transition.waterBodyPolygons,continuousLoops:transition.continuousWaterLoops,
        connected:transition.continuousWaterConnected},
      leftBank:{material:profile.materials.leftBank,approach:approachMeshes.leftBank,
        transitionPolygon:transition.leftBankPolygon,continuousLoops:transition.continuousBankLoops.left,
        connected:transition.continuousBankConnected.left},
      rightBank:{material:profile.materials.rightBank,approach:approachMeshes.rightBank,
        transitionPolygon:transition.rightBankPolygon,continuousLoops:transition.continuousBankLoops.right,
        connected:transition.continuousBankConnected.right},
      shallowZones:transition.shallowZones,bankEnd:transition.bankEnd,
      shorelineReached:transition.shorelineReached,clippedToWaterbody:transition.clippedToWaterbody,
      drawOrder:["left-bank","right-bank","water-approach","water-bridge","waterbody","shallow"],
      transition
    };
  }

  function buildRiverDeltaTransition(centerline,profile,options){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    if(!Array.isArray(pts)||pts.length<2)throw new Error("三角州遷移には2点以上の中心線が必要です");
    if(!profile||profile.editorLayer!=="middle"||profile.connectionGroup!=="river")
      throw new Error("河川専用プロファイルが必要です");
    const water=Number(profile.waterWidth),left=Number(profile.leftBankWidth),right=Number(profile.rightBankWidth);
    if(![water,left,right].every(Number.isFinite)||water<=0||left<0||right<0)
      throw new Error("河川プロファイルの幅が不正です");
    const opts=options||{},mouthLength=Number(opts.mouthLength===undefined?water*2:opts.mouthLength);
    const spread=Number(opts.spread===undefined?water*1.8:opts.spread);
    const count=Number(opts.distributaries===undefined?3:opts.distributaries);
    const body=opts.waterBody||"sea";
    if(body!=="sea"&&body!=="lake")throw new Error("接続先は sea または lake を指定してください");
    if(!Number.isFinite(mouthLength)||mouthLength<=0)throw new Error("三角州の延長は正の数値が必要です");
    if(!Number.isFinite(spread)||spread<water*.5||spread>water*5)throw new Error("三角州の広がりは水面幅の0.5〜5倍で指定してください");
    if(!Number.isInteger(count)||count<2||count>4)throw new Error("分流数は2〜4本で指定してください");
    const end=pts[pts.length-1],tangent=normalize(sub(end,pts[pts.length-2]));
    const normal=point(-tangent.y,tangent.x);
    const rootDistance=mouthLength*.22;
    const channelWidth=water/count*.82;
    const channels=[],sandbars=[];
    const makeChannel=(offset,index)=>{
      // Start each distributary slightly apart so the fan grows continuously
      // out of one broad root instead of several channels sharing one point.
      const start=add(add(end,mul(tangent,rootDistance)),mul(normal,offset*.12));
      const finish=add(add(end,mul(tangent,mouthLength)),mul(normal,offset));
      const control=add(add(start,mul(tangent,mouthLength*.34)),mul(normal,offset*.34));
      const path=[];
      const steps=32;
      for(let i=0;i<=steps;i++){
        const t=i/steps,u=1-t;
        path.push(point(u*u*start.x+2*u*t*control.x+t*t*finish.x,u*u*start.y+2*u*t*control.y+t*t*finish.y));
      }
      const a=[],b=[];
      path.forEach((pt,i)=>{
        const before=path[Math.max(0,i-1)],after=path[Math.min(path.length-1,i+1)];
        const n=point(-normalize(sub(after,before)).y,normalize(sub(after,before)).x);
        const t=i/steps,half=channelWidth*(1-.34*t)/2;
        a.push(add(pt,mul(n,half)));b.push(add(pt,mul(n,-half)));
      });
      return {index,centerline:path,leftEdge:a,rightEdge:b,outline:a.concat(b.slice().reverse()),startWidth:channelWidth,endWidth:channelWidth*.66,offset};
    };
    for(let i=0;i<count;i++){
      const offset=(i/(count-1)-.5)*spread;
      channels.push(makeChannel(offset,i));
    }
    for(let i=0;i<count-1;i++){
      const a=channels[i],b=channels[i+1],from=Math.floor(a.centerline.length*.62),to=Math.floor(a.centerline.length*.94);
      // Keep sandbars away from the shared root and inset both shores slightly.
      // The inset prevents curved offset edges from making the sandbar spill
      // into either distributary when neighboring channel tangents diverge.
      const edgeA=a.rightEdge.slice(from,to+1),edgeB=b.leftEdge.slice(from,to+1);
      const inset=.35;
      const innerA=edgeA.map((p,k)=>point(p.x+(edgeB[k].x-p.x)*inset,p.y+(edgeB[k].y-p.y)*inset));
      const innerB=edgeB.map((p,k)=>point(p.x+(edgeA[k].x-p.x)*inset,p.y+(edgeA[k].y-p.y)*inset));
      sandbars.push(innerA.concat(innerB.reverse()));
    }
    // A single smooth water fan joins the main river to all distributary roots.
    // It is drawn beneath the individual channels, eliminating the angular gap
    // and keeping the main channel visibly continuous.
    // Overlap the fan root slightly into the incoming river. A shared
    // zero-area edge can remain as two loops after numerical clipping; a
    // small intentional area overlap gives the union a stable connection.
    const rootJoinOverlap=Math.max(12,water*.25);
    const rootStartLeft=add(add(end,mul(tangent,-rootJoinOverlap)),mul(normal,water/2));
    const rootStartRight=add(add(end,mul(tangent,-rootJoinOverlap)),mul(normal,-water/2));
    const rootEndLeft=channels.reduce((best,ch)=>ch.leftEdge[0].x*normal.x+ch.leftEdge[0].y*normal.y>best.x*normal.x+best.y*normal.y?ch.leftEdge[0]:best,channels[0].leftEdge[0]);
    const rootEndRight=channels.reduce((best,ch)=>ch.rightEdge[0].x*normal.x+ch.rightEdge[0].y*normal.y<best.x*normal.x+best.y*normal.y?ch.rightEdge[0]:best,channels[0].rightEdge[0]);
    const bezier=(a,b,c,d,t)=>{const u=1-t;return point(u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y);};
    const rootLeft=[],rootRight=[];
    for(let i=0;i<=24;i++){
      const t=i/24;
      rootLeft.push(bezier(rootStartLeft,add(rootStartLeft,mul(tangent,rootDistance*.45)),add(rootEndLeft,mul(tangent,-rootDistance*.35)),rootEndLeft,t));
      rootRight.push(bezier(rootStartRight,add(rootStartRight,mul(tangent,rootDistance*.45)),add(rootEndRight,mul(tangent,-rootDistance*.35)),rootEndRight,t));
    }
    let rootTransition=rootLeft.concat(rootRight.slice().reverse());
    const shallowZones=channels.flatMap(channel=>{
      const c=channel.centerline,idx=Math.floor(c.length*.72),pt=c[idx];
      const tangent=normalize(sub(c[idx+1],c[idx-1])),n=point(-tangent.y,tangent.x);
      const half=channelWidth*.58,shallowWidth=Math.min(18,water*.16);
      const halfLength=Math.max(18,channelWidth*.75);
      const start=add(pt,mul(tangent,-halfLength/2)),finish=add(pt,mul(tangent,halfLength/2));
      const strip=side=>[
        add(start,mul(n,side*half)),add(finish,mul(n,side*half)),
        add(finish,mul(n,side*(half+shallowWidth))),add(start,mul(n,side*(half+shallowWidth)))
      ];
      // Two finite-area shallow-water ribbons sit just outside each channel edge.
      return [strip(1),strip(-1)];
    });
    const shoreline=opts.waterbodyPolygon;
    let rootTransitions=[rootTransition],rootConnection=[];
    if(shoreline!==undefined){
      if(!Array.isArray(shoreline)||shoreline.length<3)throw new Error("水域ポリゴンに3点以上必要です");
      let previous=0,entry=null;
      for(let i=1;i<=96;i++){
        const d=rootDistance*i/96,p=add(end,mul(tangent,d));
        if(isPointInPolygon(p,shoreline)){entry=[previous,d];break;}
        previous=d;
      }
      if(entry){
        let lo=entry[0],hi=entry[1];
        for(let i=0;i<32;i++){const mid=(lo+hi)/2;if(isPointInPolygon(add(end,mul(tangent,mid)),shoreline))hi=mid;else lo=mid;}
        const shoreCenter=add(end,mul(tangent,lo));
        rootConnection=[add(end,mul(normal,water/2)),add(shoreCenter,mul(normal,water/2)),
          add(shoreCenter,mul(normal,-water/2)),add(end,mul(normal,-water/2))];
      }
      rootTransitions=clipToWaterbody(rootTransition,shoreline).polygons;
      rootTransition=rootTransitions[0]||[];
      channels.forEach(channel=>{
        channel.outlines=clipToWaterbody(channel.outline,shoreline).polygons;
        channel.outline=channel.outlines[0]||[];
      });
      for(let i=channels.length-1;i>=0;i--)if(!channels[i].outlines.length)channels.splice(i,1);
      const clippedSandbars=sandbars.flatMap(poly=>clipToWaterbody(poly,shoreline).polygons);
      sandbars.splice(0,sandbars.length,...clippedSandbars);
      const clippedShallows=shallowZones.flatMap(poly=>clipToWaterbody(poly,shoreline).polygons);
      shallowZones.splice(0,shallowZones.length,...clippedShallows);
    }else{
      channels.forEach(channel=>{channel.outlines=[channel.outline];});
    }
    // Clipping can leave duplicate vertices and zero-area slivers. Preserve
    // the original fragments for diagnostics, but pass only valid simple-area
    // candidates to the experimental boundary union.
    const unionable=polygons=>polygons.filter(poly=>{
      if(!Array.isArray(poly)||poly.length<3||poly.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return false;
      const clean=poly.filter((p,i)=>i===0||length(sub(p,poly[i-1]))>1e-6);
      if(clean.length>2&&length(sub(clean[0],clean[clean.length-1]))<=1e-6)clean.pop();
      if(clean.length<3)return false;
      const twiceArea=clean.reduce((sum,p,i)=>{const q=clean[(i+1)%clean.length];return sum+p.x*q.y-q.x*p.y;},0);
      return Math.abs(twiceArea)>1e-8;
    });
    // Build external water boundaries from the incoming river, landward root
    // bridge, clipped shared fan and all distributary fragments.
    const bandProfile=profile.materials?profile:Object.assign({},profile,{materials:{leftBank:"left-bank",water:"water",rightBank:"right-bank"}});
    const baseWater=buildRiverBands(pts,bandProfile).bands.find(band=>band.kind==="water");
    const rawWaterPieces=[baseWater&&baseWater.outline,rootConnection.length>=3?rootConnection:null,
      ...rootTransitions,...channels.flatMap(channel=>channel.outlines||[])].filter(poly=>Array.isArray(poly)&&poly.length>=3);
    const waterPieces=unionable(rawWaterPieces);
    const continuousWaterLoops=waterPieces.length?polygonUnionBoundary(waterPieces):[];
    // Sandbars and shallows are separate visual materials: union within each
    // material only, never merge either into the deep-water boundary.
    const unionableSandbars=unionable(sandbars),unionableShallows=unionable(shallowZones);
    const continuousSandbarLoops=unionableSandbars.length?polygonUnionBoundary(unionableSandbars):[];
    const continuousShallowLoops=unionableShallows.length?polygonUnionBoundary(unionableShallows):[];
    return {editorLayer:"middle",connectionGroup:"river",waterBody:body,mouthLength,spread,
      rootTransition,rootTransitions,rootConnection,distributaries:channels,sandbars,shallowZones,
      continuousWaterLoops,continuousSandbarLoops,continuousShallowLoops,
      ignoredDegenerateWaterCount:rawWaterPieces.length-waterPieces.length,
      ignoredDegenerateSandbarCount:sandbars.length-unionableSandbars.length,
      ignoredDegenerateShallowCount:shallowZones.length-unionableShallows.length,
      continuousWaterConnected:continuousWaterLoops.length===1,
      continuousSandbarComponents:continuousSandbarLoops.length,
      continuousShallowComponents:continuousShallowLoops.length,
      clippedToWaterbody:shoreline!==undefined,
      drawOrder:["bank","delta-sandbar","water","shallow"],
      note:shoreline?"本流・共有根元・分流を一体境界化し、砂州・浅瀬は素材別に外周統合した試作形状":"本流・複数分流を一体境界化した診断用三角州形状"};
  }

  function buildRiverJunctionNetwork(geometry,junction,branches,profile,options){
    if(!profile||profile.editorLayer!=="middle"||profile.connectionGroup!=="river")
      throw new Error("河川専用プロファイルが必要です");
    const total=Number(profile.totalWidth);
    if(!Number.isFinite(total)||total<=0)throw new Error("河川総幅が不正です");
    const network=buildJunctionNetwork(geometry,junction,branches,total,options);
    const center=network.junction.center,bankPolygons=[],waterPolygons=[];
    network.branches.forEach(branch=>{
      const line=[center,...branch.samples];
      const bands=buildRiverBands(line,profile,options&&options.bankVariation?{bankVariation:options.bankVariation}:{}).bands;
      bands.forEach(band=>{
        if(band.kind==="water")waterPolygons.push(band.outline);
        else bankPolygons.push(band.outline);
      });
    });
    const circle=(radius,count=96)=>Array.from({length:count},(_,i)=>
      point(center.x+Math.cos(i*Math.PI*2/count)*radius,center.y+Math.sin(i*Math.PI*2/count)*radius));
    // The bank hub is deliberately drawn underneath the water hub. This avoids
    // a hole at the shared node without mixing the water and bank materials.
    bankPolygons.push(circle(network.junction.nodeRadius));
    waterPolygons.push(circle(Math.max(1,Number(profile.waterWidth)*Math.SQRT1_2/2)));
    const bankLoops=polygonUnionBoundary(bankPolygons);
    const waterLoops=polygonUnionBoundary(waterPolygons);
    return {editorLayer:"middle",connectionGroup:"river",profile,network,
      bankLoops,waterLoops,bankConnected:bankLoops.length===1,waterConnected:waterLoops.length===1,
      drawOrder:["bank","water"]};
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
  // UV-mapped ribbon mesh for a real texture strip. Geometry only: renderers
  // consume the returned vertices/triangles and apply repeat wrapping on U.
  function buildTexturedRibbonMesh(centerline,width,options){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    const bandWidth=Number(width),opts=options||{};
    if(!Array.isArray(pts)||pts.length<2)throw new Error("テクスチャ帯には2点以上の中心線が必要です");
    if(!Number.isFinite(bandWidth)||bandWidth<=0)throw new Error("テクスチャ帯幅は正の数値が必要です");
    if(pts.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw new Error("中心線座標が不正です");
    const textureWidth=Number(opts.textureWidthPx||0),textureHeight=Number(opts.textureHeightPx||0);
    if(!Number.isFinite(textureWidth)||!Number.isFinite(textureHeight)||
      (textureWidth>0)!==(textureHeight>0)||textureWidth<0||textureHeight<0)
      throw new Error("テクスチャ画像の縦横寸法は両方正しく指定してください");
    const distances=[0];
    for(let i=1;i<pts.length;i++){
      const segmentLength=length(sub(pts[i],pts[i-1]));
      if(segmentLength<=1e-9)throw new Error("中心線に重複点があります");
      distances.push(distances[i-1]+segmentLength);
    }
    const totalLength=distances[distances.length-1];
    const naturalRepeat=textureWidth>0?bandWidth*textureWidth/textureHeight:totalLength;
    const repeatLength=Number(opts.repeatLength===undefined?naturalRepeat:opts.repeatLength);
    if(!Number.isFinite(repeatLength)||repeatLength<=0)throw new Error("テクスチャ繰り返し長は正の数値が必要です");
    const miterLimit=Number(opts.miterLimit===undefined?2.5:opts.miterLimit);
    if(!Number.isFinite(miterLimit)||miterLimit<1||miterLimit>8)throw new Error("ミター制限は1〜8で指定してください");
    const lateralOffset=Number(opts.lateralOffset===undefined?0:opts.lateralOffset);
    if(!Number.isFinite(lateralOffset))throw new Error("横方向オフセットが不正です");
    const legacyFade=Number(opts.fadeLength===undefined?0:opts.fadeLength);
    const fadeStartLength=Number(opts.fadeStartLength===undefined?legacyFade:opts.fadeStartLength);
    const fadeEndLength=Number(opts.fadeEndLength===undefined?legacyFade:opts.fadeEndLength);
    if(!Number.isFinite(fadeStartLength)||!Number.isFinite(fadeEndLength)||
      fadeStartLength<0||fadeEndLength<0||fadeStartLength+fadeEndLength>totalLength)
      throw new Error("端点フェード長（始点・終点）は0以上かつ合計がルート長以下で指定してください");
    const smooth=t=>{const x=clamp(t,0,1);return x*x*(3-2*x)};
    const half=bandWidth/2,vertices=[],sections=[];
    for(let i=0;i<pts.length;i++){
      const prev=pts[Math.max(0,i-1)],next=pts[Math.min(pts.length-1,i+1)];
      const tangent=normalize(sub(next,prev));
      let normal=point(-tangent.y,tangent.x),offset=half;
      if(i>0&&i<pts.length-1){
        const before=normalize(sub(pts[i],pts[i-1]));
        const after=normalize(sub(pts[i+1],pts[i]));
        const n1=point(-before.y,before.x),n2=point(-after.y,after.x);
        const miter=normalize(add(n1,n2));
        const denominator=Math.abs(miter.x*n2.x+miter.y*n2.y);
        const miterLength=denominator>1e-6?Math.min(half/denominator,half*miterLimit):half*miterLimit;
        normal=miter;offset=miterLength;
      }
      const center=add(pts[i],mul(normal,lateralOffset*(offset/half)));
      const left=add(center,mul(normal,offset)),right=add(center,mul(normal,-offset));
      const u=distances[i]/repeatLength;
      const fadeIn=fadeStartLength===0?1:smooth(distances[i]/fadeStartLength);
      const fadeOut=fadeEndLength===0?1:smooth((totalLength-distances[i])/fadeEndLength);
      const opacity=Math.min(fadeIn,fadeOut);
      const leftVertex={x:left.x,y:left.y,u,v:0,opacity},rightVertex={x:right.x,y:right.y,u,v:1,opacity};
      vertices.push(leftVertex,rightVertex);
      sections.push({center,left,right,distance:distances[i],u,offset,lateralOffset,opacity});
    }
    const indices=[];
    for(let i=0;i<pts.length-1;i++){
      const a=i*2,b=a+1,c=a+2,d=a+3;
      indices.push(a,b,c,b,d,c);
    }
    return {width:bandWidth,totalLength,repeatLength,fadeLength:legacyFade,fadeStartLength,fadeEndLength,textureAspectRatio:textureWidth>0?textureWidth/textureHeight:null,
      wrapS:"repeat",wrapT:"clamp",vertices,indices,sections};
  }

  // Build three independent UV ribbons for river water and its two banks.
  // The center offsets share one normal field so adjacent band edges align.
  function buildRiverTexturedMeshes(centerline,profile,options){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    if(!Array.isArray(pts)||pts.length<2)throw new Error("河川テクスチャには2点以上の中心線が必要です");
    if(!profile||profile.editorLayer!=="middle"||profile.connectionGroup!=="river")
      throw new Error("河川専用プロファイルが必要です");
    const water=Number(profile.waterWidth),left=Number(profile.leftBankWidth),right=Number(profile.rightBankWidth);
    if(![water,left,right].every(Number.isFinite)||water<=0||left<0||right<0)
      throw new Error("河川プロファイルの幅が不正です");
    const opts=options||{},shift=(right-left)/2;
    const shared={miterLimit:opts.miterLimit,fadeLength:opts.fadeLength};
    const make=(kind,width,lateralOffset,material,textureOptions)=>{
      if(width<=0)return null;
      const texture=textureOptions||{},meta=material&&typeof material==="object"?material:{};
      const textureWidthPx=Number(texture.textureWidthPx||meta.textureWidthPx)||0;
      const textureHeightPx=Number(texture.textureHeightPx||meta.textureHeightPx)||0;
      const meshOptions={...shared,...texture,lateralOffset};
      if(textureWidthPx>0&&textureHeightPx>0){
        meshOptions.textureWidthPx=textureWidthPx;meshOptions.textureHeightPx=textureHeightPx;
        const explicitRepeat=Number(texture.repeatLength||meta.textureRepeatLength);
        meshOptions.repeatLength=Number.isFinite(explicitRepeat)&&explicitRepeat>0?explicitRepeat:
          (meta.textureRepeatMode==="mirror-x"?2:1)*width*textureWidthPx/textureHeightPx;
      }
      const mesh=buildTexturedRibbonMesh(pts,width,meshOptions);
      return {...mesh,kind,material,editorLayer:"middle",connectionGroup:"river",lateralOffset};
    };
    return {
      editorLayer:"middle",connectionGroup:"river",
      water:make("water",water,shift,profile.materials.water,opts.waterTexture),
      leftBank:make("bank",left,shift+water/2+left/2,profile.materials.leftBank,opts.leftBankTexture),
      rightBank:make("bank",right,shift-water/2-right/2,profile.materials.rightBank,opts.rightBankTexture),
      widths:{water,leftBank:left,rightBank:right,total:water+left+right}
    };
  }

  // UV mesh adapter for multi-branch river junctions. Branch textures remain
  // separate by material; polygon unions provide continuous diagnostic hubs.
  function buildRiverJunctionTexturedMeshes(geometry,junction,branches,profile,options){
    if(!profile||profile.editorLayer!=="middle"||profile.connectionGroup!=="river")
      throw new Error("河川専用プロファイルが必要です");
    const opts=options||{},network=buildJunctionNetwork(geometry,junction,branches,profile.totalWidth,opts);
    const branchMeshes=network.branches.map(branch=>{
      const line=[network.junction.center,...branch.samples];
      return {direction:branch.direction,meshes:buildRiverTexturedMeshes(line,profile,opts)};
    });
    const outline=mesh=>mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right));
    const leftPolygons=branchMeshes.map(b=>outline(b.meshes.leftBank));
    const rightPolygons=branchMeshes.map(b=>outline(b.meshes.rightBank));
    const waterPolygons=branchMeshes.map(b=>outline(b.meshes.water));
    const center=network.junction.center;
    const circle=(radius,count=96)=>Array.from({length:count},(_,i)=>
      point(center.x+Math.cos(i*Math.PI*2/count)*radius,center.y+Math.sin(i*Math.PI*2/count)*radius));
    const bankHub=circle(network.junction.nodeRadius);
    const waterHub=circle(Math.max(1,Number(profile.waterWidth)*Math.SQRT1_2/2));
    const leftBankLoops=polygonUnionBoundary(leftPolygons.concat([bankHub]));
    const rightBankLoops=polygonUnionBoundary(rightPolygons.concat([bankHub]));
    const waterLoops=polygonUnionBoundary(waterPolygons.concat([waterHub]));
    return {editorLayer:"middle",connectionGroup:"river",profile,network,branchMeshes,bankHub,waterHub,
      leftBankLoops,rightBankLoops,waterLoops,
      leftBankConnected:leftBankLoops.length===1,rightBankConnected:rightBankLoops.length===1,
      waterConnected:waterLoops.length===1,drawOrder:["left-bank","right-bank","bank-hub","water","water-hub"]};
  }

  function buildEndpointFade(centerline,fadeLength){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    if(!Array.isArray(pts)||pts.length<2)throw new Error("端点フェードには2点以上の中心線が必要です");
    const requested=Number(fadeLength);
    if(!Number.isFinite(requested)||requested<0)throw new Error("フェード長は0以上の数値が必要です");
    const distances=[0];
    for(let i=1;i<pts.length;i++)distances.push(distances[i-1]+length(sub(pts[i],pts[i-1])));
    const totalLength=distances[distances.length-1];
    const smooth=t=>{const x=clamp(t,0,1);return x*x*(3-2*x)};
    const samples=distances.map((distance,index)=>{
      const fadeIn=requested===0?1:smooth(distance/requested);
      const fadeOut=requested===0?1:smooth((totalLength-distance)/requested);
      return {index,distance,opacity:Math.min(fadeIn,fadeOut)};
    });
    return {totalLength,fadeLength:requested,samples};
  }

  function buildTexturePlacements(centerline,spacing,options){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    if(!Array.isArray(pts)||pts.length<2)throw new Error("テクスチャ配置には2点以上の中心線が必要です");
    const step=Number(spacing),opts=options||{};
    if(!Number.isFinite(step)||step<=0)throw new Error("配置間隔は正の数値が必要です");
    const distances=[0];
    for(let i=1;i<pts.length;i++)distances.push(distances[i-1]+length(sub(pts[i],pts[i-1])));
    const totalLength=distances[distances.length-1];
    const startOffset=Number(opts.startOffset===undefined?0:opts.startOffset);
    const endOffset=Number(opts.endOffset===undefined?0:opts.endOffset);
    if(!Number.isFinite(startOffset)||!Number.isFinite(endOffset)||startOffset<0||endOffset<0||startOffset+endOffset>totalLength)
      throw new Error("テクスチャ配置の端点オフセットが不正です");
    const fadeLength=opts.fadeLength===undefined?0:Number(opts.fadeLength);
    if(!Number.isFinite(fadeLength)||fadeLength<0)throw new Error("フェード長は0以上の数値が必要です");
    const smooth=t=>{const x=clamp(t,0,1);return x*x*(3-2*x)};
    const sampleAt=distance=>{
      let i=1;
      while(i<distances.length-1&&distances[i]<distance)i++;
      const span=distances[i]-distances[i-1];
      const t=span<=1e-12?0:clamp((distance-distances[i-1])/span,0,1);
      const p=point(lerp(pts[i-1].x,pts[i].x,t),lerp(pts[i-1].y,pts[i].y,t));
      const tangent=normalize(sub(pts[i],pts[i-1]));
      const fadeIn=fadeLength===0?1:smooth(distance/fadeLength);
      const fadeOut=fadeLength===0?1:smooth((totalLength-distance)/fadeLength);
      return {distance,point:p,angleRadians:Math.atan2(tangent.y,tangent.x),
        angleDegrees:Math.atan2(tangent.y,tangent.x)*180/Math.PI,opacity:Math.min(fadeIn,fadeOut)};
    };
    const placements=[];
    for(let d=startOffset;d<=totalLength-endOffset+1e-9;d+=step)placements.push(sampleAt(Math.min(d,totalLength-endOffset)));
    return {totalLength,spacing:step,placements};
  }

  function createSeededRandom(seed){
    let state=(Number(seed)>>>0)||0x6d2b79f5;
    return function(){
      state=(state+0x6D2B79F5)|0;
      let t=state;
      t=Math.imul(t^(t>>>15),t|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  function buildMaterialPlacements(centerline,width,profile){
    const pts=Array.isArray(centerline)?centerline:centerline&&centerline.samples;
    const bandWidth=Number(width);
    if(!Array.isArray(pts)||pts.length<2)throw new Error("素材配置には2点以上の中心線が必要です");
    if(!Number.isFinite(bandWidth)||bandWidth<=0)throw new Error("素材幅は正の数値が必要です");
    if(!profile||!Array.isArray(profile.layers)||profile.layers.length===0)throw new Error("素材レイヤー定義が必要です");
    if(profile.editorLayer!=="middle")throw new Error("道路・河川の接続素材は中間レイヤーに登録してください");
    if(typeof profile.connectionGroup!=="string"||!profile.connectionGroup.trim())throw new Error("接続グループ名が必要です");
    const all=[];
    profile.layers.forEach((layer,index)=>{
      if(!layer||typeof layer.material!=="string"||!layer.material.trim())throw new Error("素材名が必要です");
      const spacing=Number(layer.spacing),offset=layer.lateralOffset||[0,0],size=layer.size||[1,1],opacity=layer.opacity||[1,1];
      const jitter=Number(layer.rotationJitter===undefined?0:layer.rotationJitter);
      if(!Number.isFinite(spacing)||spacing<=0)throw new Error("素材間隔は正の数値が必要です");
      if(!Array.isArray(offset)||offset.length!==2||!offset.every(Number.isFinite)||offset[0]>offset[1])throw new Error("横方向オフセット範囲が不正です");
      if(!Array.isArray(size)||size.length!==2||!size.every(Number.isFinite)||size[0]<=0||size[0]>size[1])throw new Error("素材サイズ範囲が不正です");
      if(!Array.isArray(opacity)||opacity.length!==2||!opacity.every(Number.isFinite)||opacity[0]<0||opacity[1]>1||opacity[0]>opacity[1])throw new Error("透明度範囲が不正です");
      if(!Number.isFinite(jitter)||jitter<0||jitter>180)throw new Error("回転ゆらぎは0〜180度で指定してください");
      const density=layer.density===undefined?1:Number(layer.density);
      const spacingJitter=layer.spacingJitter===undefined?0:Number(layer.spacingJitter);
      if(!Number.isFinite(density)||density<=0||density>1)throw new Error("素材密度は0より大きく1以下で指定してください");
      if(!Number.isFinite(spacingJitter)||spacingJitter<0||spacingJitter>0.8)throw new Error("間隔ゆらぎは0〜0.8で指定してください");
      const random=createSeededRandom(layer.seed===undefined?index+1:layer.seed);
      const base=buildTexturePlacements(pts,spacing,{fadeLength:Number(profile.fadeLength)||0});
      base.placements.forEach((sample,placementIndex)=>{
        if(random()>density)return;
        const stampSize=lerp(size[0],size[1],random());
        const sizeX=stampSize*lerp(0.68,1,random());
        const sizeY=stampSize*lerp(0.32,0.72,random());
        const shapeRoll=random();
        const shape=shapeRoll<0.42?"ellipse":shapeRoll<0.78?"pebble":"grain";
        const maxOffset=Math.max(0,bandWidth/2-stampSize/2);
        const lateralOffset=clamp(lerp(offset[0],offset[1],random()),-maxOffset,maxOffset);
        const normal=point(-Math.sin(sample.angleRadians),Math.cos(sample.angleRadians));
        const position=add(sample.point,mul(normal,lateralOffset));
        const opacityValue=lerp(opacity[0],opacity[1],random())*sample.opacity;
        const rotationJitter=(random()*2-1)*jitter;
        all.push({material:layer.material,editorLayer:profile.editorLayer,connectionGroup:profile.connectionGroup,layerIndex:index,placementIndex,point:position,distance:sample.distance,
          lateralOffset,size:stampSize,sizeX,sizeY,shape,angleDegrees:sample.angleDegrees+rotationJitter,opacity:clamp(opacityValue,0,1)});
      });
    });
    return all;
  }


  function canConnectMaterialGroups(a,b){
    if(!a||!b)return false;
    return a.editorLayer==="middle"&&b.editorLayer==="middle"&&
      typeof a.connectionGroup==="string"&&a.connectionGroup.length>0&&
      a.connectionGroup===b.connectionGroup;
  }


  function findSelfIntersections(points,closed){
    if(!Array.isArray(points)||points.length<4)return [];
    const edges=[];
    const count=closed?points.length:points.length-1;
    for(let i=0;i<count;i++)edges.push([points[i],points[(i+1)%points.length],i]);
    const cross=(a,b,c)=>((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x));
    const hits=[];
    for(let i=0;i<edges.length;i++){
      for(let j=i+1;j<edges.length;j++){
        if(j===i+1||(closed&&i===0&&j===edges.length-1))continue;
        const [a,b]=edges[i],[c,d]=edges[j];
        const o1=cross(a,b,c),o2=cross(a,b,d),o3=cross(c,d,a),o4=cross(c,d,b);
        if(o1*o2 < -1e-8 && o3*o4 < -1e-8)hits.push({edgeA:i,edgeB:j});
      }
    }
    return hits;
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
  return Object.freeze({DIRECTIONS,createGeometry,buildCenterline,buildRouteCenterline,buildJunction,buildJunctionNetwork,polygonUnionBoundary,createRiverProfile,buildRiverBands,buildRiverDetailPlacements,buildRiverMouthTransition,buildRiverDeltaTransition,clipPolygonToConvexPolygon,clipPolygonToPolygon,buildRiverJunctionNetwork,buildRiverJunctionTexturedMeshes,buildRiverMouthTextureAdapter,buildRibbon,buildTexturedRibbonMesh,buildRiverTexturedMeshes,buildEndpointFade,buildTexturePlacements,buildMaterialPlacements,canConnectMaterialGroups,findSelfIntersections,toSvgPath,validateConnection});
});
