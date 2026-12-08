"use strict";

/**
 * Isolated, read-only connection preview bridge.
 * Consumes official v3 master/map JSON without changing either source.
 * It only creates transient connection topology and renderer-ready per-cell
 * centerlines/meshes. No IndexedDB, download, or official-editor write access.
 */
const Base=require("./readonly-editor-adapter.js");
const Engine=require("../hex-terrain-connection-engine.js");
const DIRECTIONS=Object.freeze(["NE","E","SE","SW","W","NW"]);
const OPPOSITE=Base.OPPOSITE;
const ENGINE_DIRECTION=Object.freeze({
  NE:"upperRight",E:"right",SE:"lowerRight",SW:"lowerLeft",W:"left",NW:"upperLeft"
});
const GEOMETRY=Engine.createGeometry({
  width:Base.GEOMETRY.width,height:Base.GEOMETRY.height,
  pitchX:Base.GEOMETRY.pitchX,pitchY:Base.GEOMETRY.pitchY,
  oddRowOffsetX:Base.GEOMETRY.oddRowOffsetX,orientation:"odd-r",
  vertices:Base.GEOMETRY.vertices
});
const finite=n=>typeof n==="number"&&Number.isFinite(n);
const key=(c,r)=>c+","+r;
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function cloneJSON(value){
  return JSON.parse(JSON.stringify(value));
}
function buildConnectionPreview(libraryJSON,mapJSON,options){
  const opts=options||{},tolerance=finite(opts.portTolerance)?Math.max(0,opts.portTolerance):0.1;
  const library=Base.inspectLibrary(libraryJSON);
  const map=Base.inspectMap(mapJSON,library);
  const errors=[...library.errors.map(e=>({...e,source:"library"})),...map.errors.map(e=>({...e,source:"map"}))];
  if(errors.length)return {ok:false,errors,warnings:[...library.warnings,...map.warnings],placements:[],connections:[],unconnectedPorts:[],meshes:[]};
  const masters=new Map(library.tiles.map(t=>[t.id,t]));
  const byCell=new Map(),placements=[],warnings=[...library.warnings,...map.warnings];
  for(const object of map.objects){
    if(object.editorLayer!=="middle")continue;
    const master=masters.get(object.masterId);
    if(!master||!master.connectionEligible)continue;
    const metadata=master.source.connection;
    const origin=GEOMETRY.origin(object.col,object.row);
    const centerline=metadata.centerline.map(p=>add(origin,p));
    const ports=metadata.ports.map(p=>{
      const neighbor=GEOMETRY.neighbor(object.col,object.row,ENGINE_DIRECTION[p.direction]);
      return {...p,world:add(origin,p),neighbor,neighborKey:key(neighbor.col,neighbor.row)};
    });
    const placement={
      masterId:object.masterId,col:object.col,row:object.row,
      editorLayer:"middle",connectionGroup:master.connectionGroup,
      assetType:metadata.assetType,centerline,ports,material:cloneJSON(metadata.material||{}),
      sourcePlacement:cloneJSON(object.placement)
    };
    placements.push(placement);
    const cellKey=key(object.col,object.row);
    if(!byCell.has(cellKey))byCell.set(cellKey,[]);
    byCell.get(cellKey).push(placement);
  }
  const connections=[],unconnectedPorts=[],used=new Set();
  for(const placement of placements){
    for(const port of placement.ports){
      const portKey=placement.masterId+"@"+placement.col+","+placement.row+":"+port.direction;
      if(used.has(portKey))continue;
      const candidates=byCell.get(port.neighborKey)||[];
      let match=null,matchPort=null,best=Infinity;
      for(const candidate of candidates){
        if(candidate.connectionGroup!==placement.connectionGroup)continue;
        for(const other of candidate.ports){
          if(other.direction!==OPPOSITE[port.direction])continue;
          const error=distance(port.world,other.world);
          if(error<best){best=error;match=candidate;matchPort=other;}
        }
      }
      if(match&&best<=tolerance){
        const reciprocalKey=match.masterId+"@"+match.col+","+match.row+":"+matchPort.direction;
        used.add(portKey);used.add(reciprocalKey);
        if(placement.connectionGroup==="road"||placement.connectionGroup==="river"){
          const widthDelta=Math.abs(Number(port.bodyWidth)-Number(matchPort.bodyWidth));
          connections.push({
            from:{masterId:placement.masterId,col:placement.col,row:placement.row,direction:port.direction},
            to:{masterId:match.masterId,col:match.col,row:match.row,direction:matchPort.direction},
            connectionGroup:placement.connectionGroup,endpointError:best,
            widthDelta,compatibleWidth:widthDelta<=tolerance
          });
          if(widthDelta>tolerance)warnings.push({code:"PORT_WIDTH_MISMATCH",message:"Adjacent "+placement.connectionGroup+" ports have different widths.",from:portKey,to:reciprocalKey,widthDelta});
        }
      }else{
        unconnectedPorts.push({
          masterId:placement.masterId,col:placement.col,row:placement.row,
          direction:port.direction,connectionGroup:placement.connectionGroup,
          reason:candidates.length?"MISSING_RECIPROCAL_OR_POSITION_MISMATCH":"NO_ADJACENT_CONNECTION_TILE",
          endpointError:Number.isFinite(best)?best:null
        });
      }
    }
  }
  const meshes=[];
  for(const placement of placements){
    try{
      if(placement.connectionGroup==="road"){
        const width=Number(placement.material.bodyWidth||placement.ports[0]?.bodyWidth);
        meshes.push({masterId:placement.masterId,col:placement.col,row:placement.row,
          connectionGroup:"road",mesh:Engine.buildTexturedRibbonMesh(placement.centerline,width,opts.meshOptions||{})});
      }else if(placement.connectionGroup==="river"){
        const material=placement.material;
        const profile=Engine.createRiverProfile({
          waterWidth:Number(material.waterWidth||material.bodyWidth||placement.ports[0]?.bodyWidth),
          leftBankWidth:Number(material.leftBankWidth||0),rightBankWidth:Number(material.rightBankWidth||0),
          waterMaterial:material.waterMaterial||"river-water",
          leftBankMaterial:material.leftBankMaterial||"river-left-bank",
          rightBankMaterial:material.rightBankMaterial||"river-right-bank"
        });
        meshes.push({masterId:placement.masterId,col:placement.col,row:placement.row,
          connectionGroup:"river",meshes:Engine.buildRiverTexturedMeshes(placement.centerline,profile,opts.meshOptions||{})});
      }
    }catch(error){
      errors.push({code:"MESH_BUILD_FAILED",masterId:placement.masterId,col:placement.col,row:placement.row,message:error.message});
    }
  }
  return {
    ok:errors.length===0,errors,warnings,
    format:"valdia-connection-editor-preview-v1",
    source:{libraryFormat:libraryJSON.format,libraryVersion:libraryJSON.version,mapFormat:mapJSON.format,mapVersion:mapJSON.version},
    geometry:{type:Base.GEOMETRY.type,layout:"odd-r",width:Base.GEOMETRY.width,height:Base.GEOMETRY.height},
    placements,connections,unconnectedPorts,meshes,
    preservation:{sourceMutation:false,officialEditorWrite:false,masterLibraryWrite:false,mapWrite:false,indexedDBAccess:false}
  };
}
function serializeMapSnapshot(mapJSON){
  if(!mapJSON||typeof mapJSON!=="object"||Array.isArray(mapJSON))throw new TypeError("Map JSON object is required.");
  return JSON.stringify(mapJSON);
}
function restoreMapSnapshot(serialized){
  const parsed=JSON.parse(serialized);
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new TypeError("Restored map must be an object.");
  return parsed;
}
module.exports=Object.freeze({DIRECTIONS,OPPOSITE,ENGINE_DIRECTION,buildConnectionPreview,serializeMapSnapshot,restoreMapSnapshot});
