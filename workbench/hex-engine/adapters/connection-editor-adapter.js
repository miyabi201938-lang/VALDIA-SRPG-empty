(function(root,factory){
 const common=typeof module==="object"&&module.exports;
 const api=factory(
  common?require("./readonly-editor-adapter.js"):root.ValdiaReadonlyEditorAdapter,
  common?require("../hex-terrain-connection-engine.js"):root.ValdiaHexTerrain
 );
 if(common)module.exports=api;
 if(root)root.ValdiaConnectionEditorAdapter=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Base,Engine){
"use strict";
if(!Base||!Engine)throw new Error("Connection engine dependencies are missing");

/**
 * Isolated, read-only connection preview bridge.
 * Consumes official v3 master/map JSON without changing either source.
 * It only creates transient connection topology and renderer-ready per-cell
 * centerlines/meshes. No IndexedDB, download, or official-editor write access.
 */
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
const CENTER={x:Base.GEOMETRY.width/2,y:Base.GEOMETRY.height/2};
function transformLocalPoint(p,placement){
 const fx=placement.flipX?-1:1,fy=placement.flipY?-1:1;
 const angle=(Number(placement.rotation)||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const x=(p.x-CENTER.x)*fx,y=(p.y-CENTER.y)*fy;
 return {x:CENTER.x+x*c-y*s,y:CENTER.y+x*s+y*c};
}
function transformedDirection(direction,placement){
 const index=DIRECTIONS.indexOf(direction);
 if(index<0)return direction;
 const base=GEOMETRY.ports[index],moved=transformLocalPoint(base,placement);
 const vx=moved.x-CENTER.x,vy=moved.y-CENTER.y;
 let best=Infinity,bestIndex=index;
 GEOMETRY.ports.forEach((p,i)=>{const dx=p.x-CENTER.x,dy=p.y-CENTER.y;const err=Math.hypot(vx-dx,vy-dy);if(err<best){best=err;bestIndex=i}});
 return DIRECTIONS[bestIndex];
}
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
  const materialsByMaster=new Map(),byCell=new Map(),placements=[],warnings=[...library.warnings,...map.warnings];
  for(const object of map.objects){
    if(object.editorLayer!=="middle")continue;
    const master=masters.get(object.masterId);
    if(!master||!master.connectionEligible)continue;
    const metadata=master.source.connection;
    const origin=GEOMETRY.origin(object.col,object.row);
    const centerline=metadata.centerline.map(p=>add(origin,transformLocalPoint(p,object.placement)));
    const ports=metadata.ports.map(p=>{
      const direction=transformedDirection(p.direction,object.placement),local=transformLocalPoint(p,object.placement);
      const neighbor=GEOMETRY.neighbor(object.col,object.row,ENGINE_DIRECTION[direction]);
      return {...p,direction,world:add(origin,local),neighbor,neighborKey:key(neighbor.col,neighbor.row)};
    });
    let material=materialsByMaster.get(master.id);
    if(!material){material=cloneJSON(metadata.material||{});if(material.textureImage==="@source-image")material.textureImage=master.source.image;materialsByMaster.set(master.id,material)}
    const placement={
      masterId:object.masterId,col:object.col,row:object.row,
      editorLayer:"middle",connectionGroup:master.connectionGroup,
      assetType:metadata.assetType,isJunction:metadata.junction===true,isRiverMouth:metadata.riverMouth===true,centerline,ports,material,
      sourceImage:master.source.image,logicalCanvas:cloneJSON(metadata.logicalCanvas),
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
  const placementKey=p=>p.connectionGroup+"|"+key(p.col,p.row);
  const placementByKey=new Map(placements.map(p=>[placementKey(p),p]));
  const links=new Map();
  for(const c of connections){
    const fromKey=c.connectionGroup+"|"+key(c.from.col,c.from.row);
    const toKey=c.connectionGroup+"|"+key(c.to.col,c.to.row);
    if(!links.has(fromKey))links.set(fromKey,new Map());
    if(!links.has(toKey))links.set(toKey,new Map());
    links.get(fromKey).set(c.from.direction,{key:toKey,direction:c.to.direction});
    links.get(toKey).set(c.to.direction,{key:fromKey,direction:c.from.direction});
  }
  const junctions=placements.filter(p=>p.isJunction).map(p=>{
    const connected=[...(links.get(placementKey(p))||new Map()).keys()].sort((a,b)=>DIRECTIONS.indexOf(a)-DIRECTIONS.indexOf(b));
    return {masterId:p.masterId,col:p.col,row:p.row,connectionGroup:p.connectionGroup,
      directions:connected,branchCount:connected.length};
  });
  const junctionNetworks=[];
  for(const junction of junctions){
    const junctionPlacement=placementByKey.get(junction.connectionGroup+"|"+key(junction.col,junction.row));
    const junctionLinks=links.get(junction.connectionGroup+"|"+key(junction.col,junction.row))||new Map();
    const branches=[];
    for(const direction of junction.directions){
      const firstLink=junctionLinks.get(direction);
      let current=firstLink?placementByKey.get(firstLink.key):null;
      let entryDirection=firstLink&&firstLink.direction;
      const cells=[],branchVisited=new Set();
      while(current&&!current.isJunction&&current.ports.length===2){
        const currentKey=placementKey(current);
        if(branchVisited.has(currentKey))break;
        branchVisited.add(currentKey);
        const exitPort=current.ports.find(port=>port.direction!==entryDirection);
        if(!exitPort)break;
        cells.push({col:current.col,row:current.row,exitDirection:ENGINE_DIRECTION[exitPort.direction]});
        const nextLink=(links.get(currentKey)||new Map()).get(exitPort.direction);
        if(!nextLink)break;
        const next=placementByKey.get(nextLink.key);
        if(!next||next.isJunction||next.ports.length!==2)break;
        current=next;entryDirection=nextLink.direction;
      }
      // Bound the expensive union in interactive mode; the remaining cells
      // retain their normal per-cell meshes instead of being owned by the hub.
      if(cells.length){
        const limit=junction.connectionGroup==="river"?Number(opts.riverJunctionCellLimit):0;
        branches.push({direction:ENGINE_DIRECTION[direction],cells:Number.isInteger(limit)&&limit>0?cells.slice(0,limit):cells});
      }
    }
    let network=null;
    try{
      if(branches.length>=3&&junctionPlacement){
        if(junction.connectionGroup==="road"){
          const width=Number(junctionPlacement.material.bodyWidth||junctionPlacement.ports[0]?.bodyWidth);
          network=Engine.buildJunctionNetwork(GEOMETRY,{col:junction.col,row:junction.row},branches,width,opts.meshOptions||{});
        }else if(junction.connectionGroup==="river"){
          const m=junctionPlacement.material;
          const profile=Engine.createRiverProfile({
            waterWidth:Number(m.waterWidth||m.bodyWidth||junctionPlacement.ports[0]?.bodyWidth),
            leftBankWidth:Number(m.leftBankWidth||0),rightBankWidth:Number(m.rightBankWidth||0),
            waterMaterial:m.waterMaterial||"river-water",
            leftBankMaterial:m.leftBankMaterial||"river-left-bank",
            rightBankMaterial:m.rightBankMaterial||"river-right-bank"
          });
          network=Engine.buildRiverJunctionTexturedMeshes(GEOMETRY,{col:junction.col,row:junction.row},branches,profile,{...(opts.meshOptions||{}),...(opts.riverJunctionSamples?{samples:opts.riverJunctionSamples}:{})});
        }
      }
    }catch(error){
      errors.push({code:"JUNCTION_NETWORK_BUILD_FAILED",masterId:junction.masterId,col:junction.col,row:junction.row,message:error.message});
    }
    junctionNetworks.push({...junction,branches,network,material:junctionPlacement?cloneJSON(junctionPlacement.material):null});
  }
  const riverMouths=[];
  for(const placement of placements.filter(p=>p.isRiverMouth)){
    try{
      const m=placement.material;
      const profile=Engine.createRiverProfile({
        waterWidth:Number(m.waterWidth||m.bodyWidth||placement.ports[0]?.bodyWidth),
        leftBankWidth:Number(m.leftBankWidth||0),rightBankWidth:Number(m.rightBankWidth||0),
        waterMaterial:m.waterMaterial||"river-water",
        leftBankMaterial:m.leftBankMaterial||"river-left-bank",
        rightBankMaterial:m.rightBankMaterial||"river-right-bank"
      });
      const mouthOptions=cloneJSON(m.mouthOptions||{waterBody:m.waterBody||"sea"});
      if(Array.isArray(mouthOptions.waterbodyPolygon)){
        const origin=GEOMETRY.origin(placement.col,placement.row);
        mouthOptions.waterbodyPolygon=mouthOptions.waterbodyPolygon.map(point=>
          add(origin,transformLocalPoint(point,placement.sourcePlacement))
        );
      }
      const transition=Engine.buildRiverMouthTransition(placement.centerline,profile,mouthOptions);
      riverMouths.push({masterId:placement.masterId,col:placement.col,row:placement.row,
        connectionGroup:placement.connectionGroup,waterBody:transition.waterBody,transition});
    }catch(error){
      errors.push({code:"RIVER_MOUTH_BUILD_FAILED",masterId:placement.masterId,col:placement.col,row:placement.row,message:error.message});
    }
  }
  const signatures=new Map();
  const signature=p=>{
    if(!signatures.has(p.masterId))signatures.set(p.masterId,p.connectionGroup==="road"
      ?JSON.stringify({bodyWidth:p.material.bodyWidth||p.ports[0]?.bodyWidth})
      :JSON.stringify({waterWidth:p.material.waterWidth,leftBankWidth:p.material.leftBankWidth,rightBankWidth:p.material.rightBankWidth,
        waterMaterial:p.material.waterMaterial,leftBankMaterial:p.material.leftBankMaterial,rightBankMaterial:p.material.rightBankMaterial}));
    return signatures.get(p.masterId);
  };
  const routes=[],visited=new Set();
  for(const start of placements){
    const startKey=placementKey(start),startLinks=links.get(startKey)||new Map();
    if(start.ports.length!==2||startLinks.size!==1||visited.has(startKey))continue;
    const openPort=start.ports.find(p=>!startLinks.has(p.direction));
    const firstExit=start.ports.find(p=>startLinks.has(p.direction));
    if(!openPort||!firstExit)continue;
    let current=start,entry=openPort,exit=firstExit,samples=[],routePlacements=[],routeCells=[],valid=true;
    while(current&&!visited.has(placementKey(current))){
      const currentKey=placementKey(current),line=current.ports[0].direction===entry.direction
        ?current.centerline:current.centerline.slice().reverse();
      const startError=distance(line[0],entry.world),endError=distance(line[line.length-1],exit.world);
      if(startError>tolerance||endError>tolerance){
        warnings.push({code:"CENTERLINE_PORT_MISMATCH",message:"Centerline endpoints do not match declared ports.",masterId:current.masterId,col:current.col,row:current.row,startError,endError});
        valid=false;break;
      }
      if(samples.length){
        const joinError=distance(samples[samples.length-1],line[0]);
        if(joinError>tolerance){warnings.push({code:"ROUTE_JOIN_MISMATCH",message:"Adjacent centerlines do not meet.",masterId:current.masterId,joinError});valid=false;break;}
        samples.push(...line.slice(1));
      }else samples.push(...line);
      routePlacements.push({masterId:current.masterId,col:current.col,row:current.row,connectionGroup:current.connectionGroup});
      routeCells.push({col:current.col,row:current.row,entryDirection:entry.direction,exitDirection:exit.direction});
      visited.add(currentKey);
      const link=(links.get(currentKey)||new Map()).get(exit.direction);
      if(!link)break;
      const next=placementByKey.get(link.key);
      if(!next||next.ports.length!==2){valid=false;break;}
      const nextEntry=next.ports.find(p=>p.direction===link.direction);
      const nextExit=next.ports.find(p=>p.direction!==link.direction);
      if(!nextEntry||!nextExit){valid=false;break;}
      current=next;entry=nextEntry;exit=nextExit;
    }
    if(!valid||routePlacements.length<2)continue;
    const first=placementByKey.get(placementKey(start));

    if(routePlacements.some(ref=>signature(placementByKey.get(ref.connectionGroup+"|"+key(ref.col,ref.row)))!==signature(first))){
      warnings.push({code:"ROUTE_PROFILE_MISMATCH",message:"A connected route changes material widths or materials; route mesh was not merged.",connectionGroup:start.connectionGroup,placements:routePlacements});
      continue;
    }
    try{
      if(start.connectionGroup==="road"){
        const width=Number(first.material.bodyWidth||first.ports[0]?.bodyWidth);
        const textureWidthPx=Number(first.material.textureWidthPx)||0,textureHeightPx=Number(first.material.textureHeightPx)||0;
        const meshOptions={...(opts.meshOptions||{}),textureWidthPx,textureHeightPx};
        if(textureWidthPx>0&&textureHeightPx>0){
          const explicitRepeat=Number(first.material.textureRepeatLength);
          meshOptions.repeatLength=Number.isFinite(explicitRepeat)&&explicitRepeat>0?explicitRepeat:
            (first.material.textureRepeatMode==="mirror-x"?2:1)*width*textureWidthPx/textureHeightPx;
        }
        routes.push({connectionGroup:"road",placements:routePlacements,cells:routeCells,centerline:samples,
          material:cloneJSON(first.material),mesh:Engine.buildTexturedRibbonMesh(samples,width,meshOptions)});
      }else if(start.connectionGroup==="river"){
        const m=first.material;
        const profile=Engine.createRiverProfile({
          waterWidth:Number(m.waterWidth||m.bodyWidth||first.ports[0]?.bodyWidth),
          leftBankWidth:Number(m.leftBankWidth||0),rightBankWidth:Number(m.rightBankWidth||0),
          waterMaterial:m.waterMaterial||"river-water",
          leftBankMaterial:m.leftBankMaterial||"river-left-bank",
          rightBankMaterial:m.rightBankMaterial||"river-right-bank"
        });
        routes.push({connectionGroup:"river",placements:routePlacements,cells:routeCells,centerline:samples,profile,
          meshes:Engine.buildRiverTexturedMeshes(samples,profile,opts.meshOptions||{})});
      }
    }catch(error){errors.push({code:"ROUTE_MESH_BUILD_FAILED",connectionGroup:start.connectionGroup,message:error.message});}
  }
  const meshes=[];
  for(const placement of placements){
    if(placement.isJunction||placement.isRiverMouth)continue;
    try{
      if(placement.connectionGroup==="road"){
        const width=Number(placement.material.bodyWidth||placement.ports[0]?.bodyWidth);
        const textureWidthPx=Number(placement.material.textureWidthPx)||0,textureHeightPx=Number(placement.material.textureHeightPx)||0;
        const meshOptions={...(opts.meshOptions||{}),textureWidthPx,textureHeightPx};
        if(textureWidthPx>0&&textureHeightPx>0){
          const explicitRepeat=Number(placement.material.textureRepeatLength);
          meshOptions.repeatLength=Number.isFinite(explicitRepeat)&&explicitRepeat>0?explicitRepeat:
            (placement.material.textureRepeatMode==="mirror-x"?2:1)*width*textureWidthPx/textureHeightPx;
        }
        meshes.push({masterId:placement.masterId,col:placement.col,row:placement.row,
          connectionGroup:"road",material:cloneJSON(placement.material),mesh:Engine.buildTexturedRibbonMesh(placement.centerline,width,meshOptions)});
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
    placements,connections,unconnectedPorts,routes,junctions,junctionNetworks,riverMouths,meshes,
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
return Object.freeze({DIRECTIONS,OPPOSITE,ENGINE_DIRECTION,buildConnectionPreview,serializeMapSnapshot,restoreMapSnapshot});
});
