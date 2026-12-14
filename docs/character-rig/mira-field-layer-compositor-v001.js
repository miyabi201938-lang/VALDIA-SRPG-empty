/* Mira field-art layered compositor v001.
 * Production-side helper, not a new approved character master.
 * All image buffers are straight-alpha RGBA Uint8ClampedArray.
 * Does not invent pixels for hidden cloth; missing coverage remains transparent.
 */
(function(root){
"use strict";
function assertImage(im){if(!im||!Number.isInteger(im.width)||!Number.isInteger(im.height)||im.width<=0||im.height<=0||!im.data||im.data.length!==im.width*im.height*4)throw Error("Invalid RGBA image");return im;}
function empty(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};}
function sameSize(a,b){assertImage(a);assertImage(b);if(a.width!==b.width||a.height!==b.height)throw Error("Dimension mismatch");}
function sourceOver(dst,src,dx=0,dy=0){assertImage(dst);assertImage(src);if(!Number.isInteger(dx)||!Number.isInteger(dy))throw Error("Integer displacement required");for(let y=0;y<src.height;y++){let yy=y+dy;if(yy<0||yy>=dst.height)continue;for(let x=0;x<src.width;x++){let xx=x+dx;if(xx<0||xx>=dst.width)continue;let i=(y*src.width+x)*4,j=(yy*dst.width+xx)*4,sa=src.data[i+3]/255,da=dst.data[j+3]/255,oa=sa+da*(1-sa);if(!sa)continue;if(!oa)continue;for(let c=0;c<3;c++)dst.data[j+c]=Math.round((src.data[i+c]*sa+dst.data[j+c]*da*(1-sa))/oa);dst.data[j+3]=Math.round(oa*255);}}return dst;}
function maskVisible(source,mask){sameSize(source,mask);let out=empty(source.width,source.height);for(let i=0;i<source.data.length;i+=4){let a=Math.round(source.data[i+3]*mask.data[i+3]/255);for(let c=0;c<3;c++)out.data[i+c]=source.data[i+c];out.data[i+3]=a;}return out;}
function maskComplement(source,mask){sameSize(source,mask);let out=empty(source.width,source.height);for(let i=0;i<source.data.length;i+=4){let a=Math.round(source.data[i+3]*(255-mask.data[i+3])/255);for(let c=0;c<3;c++)out.data[i+c]=source.data[i+c];out.data[i+3]=a;}return out;}
function composeLayers(layers,width,height){let out=empty(width,height);for(const layer of layers){if(!layer||!layer.image)throw Error("Layer image required");sourceOver(out,layer.image,layer.dx||0,layer.dy||0);}return out;}
function missingUnderlayCoverage(underlay,armorMask){sameSize(underlay,armorMask);let missing=0,covered=0;for(let i=3;i<underlay.data.length;i+=4){if(armorMask.data[i]===0)continue;covered++;if(underlay.data[i]===0)missing++;}return {coveredPixels:covered,missingPixels:missing,requiresArtistUnderlay:missing>0};}
function identical(a,b){sameSize(a,b);for(let i=0;i<a.data.length;i++)if(a.data[i]!==b.data[i])return false;return true;}
root.MiraFieldLayersV001={empty,sourceOver,maskVisible,maskComplement,composeLayers,missingUnderlayCoverage,identical};
})(typeof globalThis!=="undefined"?globalThis:this);
