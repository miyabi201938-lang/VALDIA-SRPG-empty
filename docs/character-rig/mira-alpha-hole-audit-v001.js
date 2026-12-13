// Independent alpha-hole audit for RGBA sprites; no source-coordinate modification.
// Input: {width,height,data: Uint8Array|number[]} with 4 channels per pixel.
export function auditAlphaHoles(image, threshold=127, minArea=25) {
  const {width:w,height:h,data}=image;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||!data||data.length!==w*h*4) throw Error("invalid RGBA image");
  const n=w*h, visited=new Uint8Array(n), queue=new Int32Array(n), holes=[];
  for(let start=0;start<n;start++){
    if(visited[start]||data[4*start+3]>threshold) continue;
    let head=0,tail=1;queue[0]=start;visited[start]=1;
    let boundary=false,minX=w,minY=h,maxX=-1,maxY=-1;
    while(head<tail){
      const p=queue[head++],x=p%w,y=(p/w)|0;
      if(x===0||x===w-1||y===0||y===h-1)boundary=true;
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      const ns=[x>0?p-1:-1,x+1<w?p+1:-1,y>0?p-w:-1,y+1<h?p+w:-1];
      for(const q of ns){if(q>=0&&!visited[q]&&data[4*q+3]<=threshold){visited[q]=1;queue[tail++]=q;}}
    }
    if(!boundary) holes.push({area:tail,bbox:[minX,minY,maxX,maxY]});
  }
  holes.sort((a,b)=>b.area-a.area);
  return {width:w,height:h,alphaThreshold:threshold,closedHolePixels:holes.reduce((s,v)=>s+v.area,0),closedHoleCount:holes.length,largeHoleCount:holes.filter(v=>v.area>=minArea).length,holes};
}

// Tested in isolation on 2026-12-13: center cavity, edge-connected transparency,
// two cavities, and fully opaque image (4/4 synthetic cases passed).
// Four-neighbor topology; diagonal touching remains separate. No image files were processed.
