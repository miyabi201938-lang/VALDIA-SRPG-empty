(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.ValdiaReadonlyEditorAdapter=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";

/**
 * Read-only bridge between the official editor's v3 JSON and the workbench
 * connection engine. It never mutates inputs and never writes to editor data.
 */
const DIRECTIONS = Object.freeze(["NE","E","SE","SW","W","NW"]);
const OPPOSITE = Object.freeze({NE:"SW",E:"W",SE:"NW",SW:"NE",W:"E",NW:"SE"});
const GEOMETRY = Object.freeze({
  type:"regular-hex-flat-side",
  width:513.4,
  height:592.777,
  pitchX:513.4,
  pitchY:444.583,
  oddRowOffsetX:256.7,
  vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function fail(errors,code,path,message){errors.push({code,path,message});}
function isRecord(v){return !!v&&typeof v==="object"&&!Array.isArray(v);}
function finite(v){return typeof v==="number"&&Number.isFinite(v);}
function validConnectionMetadata(tile){
  const m=tile&&tile.connection;
  if(!isRecord(m)||m.schemaVersion!=="valdia-connection-overlay-v1")return false;
  if(!["road","river"].includes(m.assetType)||tile.type!==m.assetType)return false;
  if(m.logicalCanvas?.width!==GEOMETRY.width||m.logicalCanvas?.height!==GEOMETRY.height)return false;
  if(m.origin!=="top-left"||m.alphaPolicy!=="transparent-outside-stroke")return false;
  if(!Number.isInteger(m.rasterScale)||m.rasterScale<1||m.rasterScale>4)return false;
  if(!Array.isArray(m.ports)||m.ports.length<1||m.ports.length>6)return false;
  const seen=new Set();
  for(const p of m.ports){
    if(!isRecord(p)||!DIRECTIONS.includes(p.direction)||seen.has(p.direction))return false;
    seen.add(p.direction);
    if(!finite(p.x)||!finite(p.y)||!finite(p.tangentDegrees)||!finite(p.bodyWidth)||p.bodyWidth<=0)return false;
  }
  if(!Array.isArray(m.centerline)||m.centerline.length<2||!m.centerline.every(p=>isRecord(p)&&finite(p.x)&&finite(p.y)))return false;
  return true;
}

// Resolve only the new external texture contract, using the same library
// location as the preview image (Pages or a commit-pinned raw GitHub URL).
// The caller's canonical record is never modified.
function resolveSharedConnection(tile,preview,documentBase,URLType=URL){
 const c=tile?.connection;
 if(c?.textureStorage!=="master-relative-v1")return tile;
 if(!validConnectionMetadata(tile))throw Error("共有接続定義が不正");
 const image=new URLType(preview,documentBase);
 if(!/^https?:$/.test(image.protocol)||image.search||image.hash||!/\/maps\/terrain\/masters\/decoration\/[a-z0-9-]+\.png$/.test(image.pathname))throw Error("共有接続のプレビュー参照が不正");
 const base=new URLType("../",image.href).href,out=JSON.parse(JSON.stringify(tile));
 const m=out.connection.material,bands=c.assetType==="road"?[m]:["leftBankMaterial","waterMaterial","rightBankMaterial"].map(k=>m?.[k]);
 const prefix="decoration/"+tile.id.replace(/-(straight|curve|junction)$/,"")+"-texture";
 for(const b of bands){
  if(!b||typeof b.textureImage!=="string")throw Error("テクスチャ参照が不足");
  for(const k of ["textureImage","frame2TextureImage"]){
   if(b[k]===undefined)continue;
   const v=b[k];
   if(typeof v!=="string"||!v.startsWith(prefix+"-")||!/^decoration\/decal-(road|river)-custom-[a-z0-9-]+-texture(?:-f2)?-[a-z0-9-]+\.png$/.test(v))throw Error("共有テクスチャパスが不正");
   b[k]=new URLType(v,base).href;
  }
 }
 delete out.connection.textureStorage;
 return out;
}
function inspectLibrary(input){
  const errors=[],warnings=[],tiles=[];
  if(!isRecord(input))fail(errors,"LIBRARY_NOT_OBJECT","$","Library JSON must be an object.");
  else {
    if(input.format!=="valdia-hex-tile-library")fail(errors,"LIBRARY_FORMAT","format","Unsupported master library format.");
    if(input.version!==3)warnings.push({code:"LIBRARY_VERSION",path:"version",message:"Expected library version 3; source data is preserved."});
    if(!Array.isArray(input.tiles))fail(errors,"TILES_NOT_ARRAY","tiles","tiles must be an array.");
    else {
      const ids=new Set();
      input.tiles.forEach((tile,i)=>{
        const p="tiles["+i+"]";
        if(!isRecord(tile)){fail(errors,"TILE_NOT_OBJECT",p,"Tile entry must be an object.");return;}
        if(typeof tile.id!=="string"||!tile.id.trim())fail(errors,"TILE_ID",p+".id","Tile id is required.");
        else if(ids.has(tile.id))fail(errors,"DUPLICATE_TILE_ID",p+".id","Duplicate tile id.");
        else ids.add(tile.id);
        if(!["ground","decal","object"].includes(tile.kind))fail(errors,"TILE_KIND",p+".kind","Unknown editor tile kind.");
        if(!finite(tile.width)||!finite(tile.height)||tile.width<=0||tile.height<=0)fail(errors,"TILE_DIMENSIONS",p,"Positive width and height are required.");
        if(typeof tile.image!=="string"||!tile.image.trim())fail(errors,"TILE_IMAGE",p+".image","External image path is required.");
        const inferred = tile.kind==="decal" ? "middle" : tile.kind==="object" ? "object" : "ground";
        const roadLike = tile.type==="road" || /road|道/i.test(String(tile.id)+" "+String(tile.name));
        const riverLike = tile.type==="river" || /river|川|河/i.test(String(tile.id)+" "+String(tile.name));
        const hasValidConnection = inferred==="middle" && validConnectionMetadata(tile);
        tiles.push({
          id:tile.id,kind:tile.kind,type:tile.type||"other",image:tile.image,
          editorLayer:inferred,
          connectionCandidate:inferred==="middle"&&(roadLike||riverLike),
          connectionEligible:hasValidConnection,
          connectionGroup:hasValidConnection?tile.connection.assetType:null,
          connectionMetadataStatus:hasValidConnection?"valid":tile.connection?"invalid":"missing",
          source:tile
        });
      });
    }
  }
  return {ok:errors.length===0,errors,warnings,tiles,sourceVersion:input&&input.version};
}

function inspectMap(input, libraryReport){
  const errors=[],warnings=[],cells=[],objects=[];
  if(!isRecord(input))fail(errors,"MAP_NOT_OBJECT","$","Map JSON must be an object.");
  else {
    if(input.format!=="valdia-hex-map")fail(errors,"MAP_FORMAT","format","Unsupported map format.");
    if(input.version!==3)warnings.push({code:"MAP_VERSION",path:"version",message:"Map is not version 3; no migration is performed by this adapter."});
    if(!Number.isInteger(input.cols)||input.cols<1||!Number.isInteger(input.rows)||input.rows<1)fail(errors,"MAP_SIZE","cols/rows","Positive integer cols and rows are required.");
    if(!isRecord(input.cells))fail(errors,"MAP_CELLS","cells","cells must be an object keyed by col,row.");
    else Object.entries(input.cells).forEach(([key,id])=>{
      const m=/^(\d+),(\d+)$/.exec(key);
      if(!m){fail(errors,"CELL_KEY", "cells."+key,"Cell key must be col,row.");return;}
      const col=Number(m[1]),row=Number(m[2]);
      if(Number.isInteger(input.cols)&&Number.isInteger(input.rows)&&(col>=input.cols||row>=input.rows))fail(errors,"CELL_BOUNDS","cells."+key,"Cell is outside map bounds.");
      if(typeof id!=="string"||!id)fail(errors,"CELL_MASTER_ID","cells."+key,"Cell master id must be a non-empty string.");
      cells.push({col,row,masterId:id,editorLayer:"ground"});
    });
    if(Array.isArray(input.objects)){
      input.objects.forEach((o,i)=>{
        const p="objects["+i+"]";
        if(!isRecord(o)){fail(errors,"OBJECT_NOT_OBJECT",p,"Object entry must be an object.");return;}
        if(typeof o.id!=="string"||!o.id)fail(errors,"OBJECT_MASTER_ID",p+".id","Object master id is required.");
        if(!Number.isInteger(o.c)||!Number.isInteger(o.r))fail(errors,"OBJECT_COORDINATES",p,"Object c and r must be integers.");
        if(Number.isInteger(input.cols)&&Number.isInteger(input.rows)&&Number.isInteger(o.c)&&Number.isInteger(o.r)&&(o.c<0||o.r<0||o.c>=input.cols||o.r>=input.rows))fail(errors,"OBJECT_BOUNDS",p,"Object is outside map bounds.");
        const editorLayer=o.layer==="decoration"?"middle":"object";
        const master=libraryReport&&libraryReport.tiles.find(t=>t.id===o.id);
        if(libraryReport&&!master)warnings.push({code:"MISSING_MASTER",path:p+".id",message:"Object master id is absent from the supplied library."});
        const connectionGroup=master&&master.connectionEligible?master.connectionGroup:null;
        objects.push({
          masterId:o.id,col:o.c,row:o.r,editorLayer,
          connectionEligible:editorLayer==="middle"&&!!connectionGroup,
          connectionGroup,
          placement:{...o}
        });
      });
    } else if(input.objects!==undefined)fail(errors,"OBJECTS_NOT_ARRAY","objects","objects must be an array when present.");
    if(input.geometry&&input.geometry.type!=="regular-hex-flat-side")warnings.push({code:"GEOMETRY_MISMATCH",path:"geometry.type",message:"Map geometry differs from the current official editor geometry."});
  }
  return {
    ok:errors.length===0,errors,warnings,
    format:"valdia-workbench-readonly-adapter-v1",
    source:{format:input&&input.format,version:input&&input.version,name:input&&input.name||""},
    dimensions:{cols:input&&input.cols,rows:input&&input.rows},
    geometry:{...GEOMETRY,source:input&&input.geometry||null},
    cells,objects,
    connectionCandidates:objects.filter(o=>o.connectionEligible),
    unverifiedConnectionCandidates:objects.filter(o=>!o.connectionEligible&&libraryReport&&libraryReport.tiles.some(t=>t.id===o.masterId&&t.connectionCandidate)),
    preservation:{sourceObjectsRetainedAsPlacementCopies:true,unknownFieldsPreservedInPlacement:true,sourceMutation:false,writeBack:false}
  };
}

function roundTripSnapshot(input){
  if(!isRecord(input))throw new TypeError("Map must be an object.");
  return JSON.stringify(input);
}

return Object.freeze({DIRECTIONS,OPPOSITE,GEOMETRY,inspectLibrary,inspectMap,roundTripSnapshot,resolveSharedConnection});
});
