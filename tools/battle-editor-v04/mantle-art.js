/* 第17小隊・試写用マントの配色。ミラと同じ暗紫の表、深紅の裏。
 * 同梱原画の指定箇所だけを布として描く。鎧、髪、留め具、持込画像には適用しない。 */
(function(root){
  'use strict';
  // Per cel, measured at half resolution relative to the top left of its
  // own crop. [right, top, bottom, left=0] separates cloth from the metal
  // and leather that overlap it. Small islands behind a leg are independent.
  const fields={
    ginaA:[
      [62,139,219,0,94,197,216,82],
      [64,82,197,0,41,195,204],
      [59,91,185],
      [56,91,196],
      [60,113,192],
      [59,102,199]
    ],
    ginaB:[
      [79,89,177],[74,84,188],[68,79,187],[91,96,188,0,51,184,202],[87,94,186,0,64,185,194],[97,93,222]
    ],
    ginaC:[
      [62,107,165,0,71,163,218,0,112,204,214,90],[74,106,182],
      [52,116,162],
      [77,100,121,0,99,116,216,0,131,173,183,100],[57,113,202,0,137,181,206,82],
      [30,96,154]
    ],
    ginaD:[
      [63,103,207,0,106,181,202,80],[66,89,203,0,108,181,203,85],
      [81,88,201,0,124,176,203,98],[77,77,193,0,75,191,198,47,123,170,204,102],
      [83,88,204,0,124,179,203,101],[71,91,206,0,116,181,208,95]
    ],
    garethA:[
      [72,109,205,0,112,181,203,92],[77,117,202],[87,76,189],
      [70,93,201,0,95,171,197,70],[82,104,212],[77,102,198,0,100,59,119,0]
    ],
    garethB:[
      [99,44,168],[113,12,97,0,87,92,127],[109,0,90,0,81,90,119],[101,0,92,0,84,91,127],[100,4,86,0,83,85,115],[106,19,148]
    ],
    garethC:[
      [82,55,134,0,76,133,206],[86,49,183],[99,31,158],[89,10,124],
      [105,22,137],[102,48,156,0,86,153,177]
    ],
    garethD:[
      [70,68,187,0,58,177,195,0,136,174,186,102],
      [90,69,166,0,63,164,184,0,37,177,197,0,116,179,190,91],
      [44,82,143,0,98,133,213,0,107,150,189,97],
      [48,69,158,0,105,138,209,0,95,207,218,43,157,195,214,116],
      [75,73,203,0,133,183,204,94],
      [88,47,101,0,127,100,170]
    ],
    garethE:[
      [64,84,133,0,79,129,211,0,126,194,208,96],
      [85,79,204],[113,69,128,0,102,122,181],[82,42,156,0,68,154,166,24],
      [122,45,86,0,91,83,148,0,62,146,154],[96,63,191,0,80,180,202,0,135,175,199,104]
    ],
    felixA:[
      [50,108,217],[67,101,218],[91,92,222],[66,71,178],
      [102,49,164],[108,45,157]
    ],
    felixB:[
      [93,6,90],[83,0,96],[104,0,87],[96,0,110],[97,62,171],[88,106,221]
    ],
    felixC:[
      [71,101,199],[91,43,167],[95,50,145],[104,18,125],[112,34,134],[96,74,188]
    ],
    felixD:[
      [69,69,209],[88,47,186],[101,75,201],
      [74,62,143,0,122,145,199],[73,48,196],[92,38,118,0,52,92,160]
    ],
    felixE:[
      [63,111,226,0,110,199,226,81],[83,81,220],
      [91,66,181],[95,40,146],[76,57,156],[89,75,189]
    ],
  };
  // The mounted coat rolls over the saddle. Follow the actual fold instead
  // of sampling a rectangle across Serena, the stirrup and the rider's arm.
  const folds={
    ride:[
      [20,64,32,52,46,50,71,54,82,50,100,35],
      [35,64,47,52,65,49,93,53,106,47,118,35],
      [38,64,50,52,66,48,90,53,106,48,136,34],
      [30,63,40,52,55,49,80,58,97,56,123,35],
      [36,66,46,56,60,51,86,56,100,52,120,36],
      [39,64,52,52,68,49,91,53,106,49,124,34]
    ],
    lance:[
      [16,68,24,57,38,52,63,54,75,48,89,32],
      [48,58,57,49,69,46,98,52,112,51,127,36],
      [48,43,58,33,72,31,97,38,121,31],
      [43,39,54,29,68,26,98,38,112,39,130,32],
      [40,53,49,44,65,39,89,45,103,46,120,34],
      [35,55,45,48,58,46,82,52,99,50,114,34]
    ],
    horseStep:[
      [26,84,29,69,41,59,53,56,72,55,94,35],
      [26,69,34,54,46,49,74,51,88,45,99,34],
      [30,68,37,55,50,49,76,52,89,48,109,34],
      [30,66,40,50,51,45,82,51,94,46,111,33],
      [32,72,39,57,55,49,82,53,96,49,113,34],
      [29,80,38,67,53,60,78,64,93,58,104,40]
    ],
    dismount:[
      [8,86,10,72,25,63,48,59,59,52,72,35],
      [15,29,22,17,33,17,61,30,74,32,99,26],
      [24,110,23,101,25,94,30,89,37,85,46,82,60,79,73,75,94,60],
      [35,173,34,163,39,154,60,140,77,122,97,99],
      [23,184,25,175,35,170,51,170,64,161,76,143,91,128,113,118,129,120],
      [60,163,78,156,96,165,110,175,122,178,142,168,163,151,183,144]
    ],
    serena:[
      [60,149,81,141,96,146,113,158,123,160,135,155,161,135,183,126],
      [57,138,75,129,90,133,112,147,125,149,142,137,164,122,182,116],
      [57,138,74,129,89,132,108,146,124,149,140,141,162,124,182,117],
      [20,83,26,69,38,60,51,57,73,61,86,56,103,38],
      [11,77,18,63,33,54,51,53,66,57,78,55,92,37],
      [9,96,11,80,36,65,59,61,75,65,88,59,98,41]
    ]
  };
  // These two turns curl tightly around the high boot.
  const curls={
    ginaC2:[[4,187,8,182,17,181,23,185],[9,192,25,197,33,207,45,206,58,196,69,193,62,200,68,207,79,209,92,201],
      [89,187,97,183,104,172,114,166,118,166]],
    ginaC5:[[20,190,23,184,33,182,43,185,42,196,49,202,55,191,58,182,64,178,70,184,76,188,91,185,112,167],
      [21,194,28,200,37,203,47,202]]
  };
  function band(w,h,points,radius=6,marks=new Uint8Array(w*h)){
    for(let i=2;i<points.length;i+=2){
      const x0=points[i-2]*2,y0=points[i-1]*2;
      const dx=points[i]*2-x0,dy=points[i+1]*2-y0;
      const steps=Math.max(Math.abs(dx),Math.abs(dy));
      for(let n=0;n<=steps;n++){
        const x=Math.round(x0+dx*n/steps),y=Math.round(y0+dy*n/steps);
        for(let py=Math.max(y-radius,0);py<=Math.min(h-1,y+radius);py++){
          const r=Math.round(Math.sqrt(radius**2-(py-y)**2));
          marks.fill(1,w*py+Math.max(x-r,0),w*py+Math.min(w,x+r+1));
        }
      }
    }
    return marks;
  }
  // Sample the adjacent face of the cloth so that a turning fold keeps
  // its local crimson or violet colour and value. Alpha and ink lines stay.
  function dye(tile,fold){
    const {width:w,height:h,data:ink}=tile,original=new Uint8ClampedArray(ink);
    const area=new Uint8Array(w*h);
    for(let i=0;i<original.length;i+=4){
      const r=original[i],g=original[i+1],b=original[i+2];
      if(original[i+3]<80||r-b<38||g-b<.34*(r-b)||g<r*.48||r<g-2)continue;
      const x=(i/4)%w,y=Math.floor(i/4/w);
      // Include specular glints and the reflected warmth of the thread.
      for(let j=Math.max(0,y-5);j<Math.min(h,y+6);j++){
        area.fill(1,j*w+Math.max(0,x-5),j*w+Math.min(x+6,w));
      }
    }
    for(let i=0;i<ink.length;i+=4){
      if(!area[i/4]||fold&&!fold[i/4])continue;
      const r=original[i],g=original[i+1],b=original[i+2];
      if(original[i+3]<12)continue;
      const warmth=Math.min(1,Math.max(0,(g-b+4)/10))*Math.min(1,Math.max(0,(r-b-3)/13));
      const level=Math.max(warmth,fold&&r-b<15?0:Math.min(1,Math.max(0,(Math.min(r,g)-210)/26)));
      if(!level)continue;
      const x=(i/4)%w,y=Math.floor(i/4/w);
      let red=0,green=0,blue=0,mass=0;
      for(const radius of [4,7,11,14]){
        for(let j=0;j<8;j++){
          const px=x+(j<3?1:j>4?-1:0)*radius;
          const py=y+(j===0||j===3||j===5?1:j===2||j===4||j===7?-1:0)*radius;
          if(px<0||py<0||px>=w||py>=h)continue;
          const k=(py*w+px)*4,R=original[k],G=original[k+1],B=original[k+2];
          if(original[k+3]<215||G+6>B||G>85||B>110||R<23||R<G)continue;
          const power=1/radius;
          red+=power*R;green+=power*G;blue+=power*B;mass+=power;
        }
        if(mass>.52)break;
      }
      const light=.74+g/1400;
      ink[i]=r+(light*(mass?red/mass:46)-r)*level;
      ink[i+1]=g+(light*(mass?green/mass:27)-g)*level;
      ink[i+2]=b+(light*(mass?blue/mass:43)-b)*level;
    }
  }
  function dress(sheet,source,boxes){
    const rider=Object.hasOwn(folds,sheet);
    if(!rider&&!Object.hasOwn(fields,sheet))return source;
    const cv=document.createElement('canvas');cv.width=source.width;cv.height=source.height;
    const c=cv.getContext('2d',{willReadFrequently:true});
    c.drawImage(source,0,0);
    for(const [i,[l,t,w,h]] of boxes.entries()){
      if(rider){
        const line=folds[sheet][i],ww=Math.min(w,400);
        const hh=Math.min(h,Math.max(...line.filter((_,i)=>i%2))*2+15);
        const patch=c.getImageData(l,t,ww,hh);
        dye(patch,band(ww,hh,line,sheet==='dismount'&&i===2?5:7));
        c.putImageData(patch,l,t);
        continue;
      }
      const paths=curls[sheet+i];
      if(paths){
        const patch=c.getImageData(l,t,w,h),marks=new Uint8Array(w*h);
        for(const path of paths)band(w,h,path,10,marks);
        dye(patch,marks);
        c.putImageData(patch,l,t);
      }
      const rects=fields[sheet][i];
      for(let j=0;j<rects.length;j+=4){
        const [right,top,bottom,left=0]=rects.slice(j,j+4);
        const x=l+2*left,y=t+2*top;
        const patch=c.getImageData(x,y,Math.min(w,right*2)-left*2,Math.min(h,bottom*2)-top*2);
        dye(patch);
        c.putImageData(patch,x,y);
      }
    }
    return cv;
  }
  const api={dress};
  if(typeof module==='object')module.exports={...api,fields,folds,band,dye};
  root.ValdiaMantle=api;
})(globalThis);
