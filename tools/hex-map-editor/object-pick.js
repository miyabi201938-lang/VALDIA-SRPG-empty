/* Pure overlap hit geometry shared by touch/mouse selection. */
(function(root){"use strict";
function contains(box,x,y){const {left,top,width,height}=box;if(![left,top,width,height,x,y].every(Number.isFinite)||width<=0||height<=0)return false;const angle=(Number(box.rotation)||0)*Math.PI/180,cx=left+width/2,cy=top+height/2,dx=x-cx,dy=y-cy;const lx=dx*Math.cos(angle)+dy*Math.sin(angle),ly=-dx*Math.sin(angle)+dy*Math.cos(angle);return Math.abs(lx)<=width/2&&Math.abs(ly)<=height/2}
function next(candidates,selected,repeat){if(!candidates.length)return null;const i=repeat?candidates.indexOf(selected):-1;return candidates[(i+1)%candidates.length]}
const api={contains,next};if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaObjectPick=api;
})(globalThis);
