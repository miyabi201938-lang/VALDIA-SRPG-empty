"use strict";
const W=513.4,H=592.777;
const V=[[W/2,0],[W,H/4],[W,3*H/4],[W/2,H],[0,3*H/4],[0,H/4]];
const dirs=[["east",W,0],["south-east",W/2,3*H/4],["south-west",-W/2,3*H/4],["west",-W,0],["north-west",-W/2,-3*H/4],["north-east",W/2,-3*H/4]];
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6,fail=[],rows=[];
for(const [name,dx,dy] of dirs){const shifted=V.map(([x,y])=>[x+dx,y+dy]);const shared=[];for(let i=0;i<6;i++)for(let j=0;j<6;j++)if(near(V[i],shifted[j]))shared.push([i,j]);const ok=shared.length===2;rows.push({name,count:shared.length,ok});if(!ok)fail.push(name+" shared "+shared.length+" vertices");}
const polys=[V,V.map(([x,y])=>[x+W,y]),V.map(([x,y])=>[x+W/2,y-3*H/4])],junction=[W,H/2];
const incidences=polys.reduce((n,p)=>n+p.filter(v=>near(v,junction)).length,0);
if(incidences!==3)fail.push("triple junction incidence="+incidences);
const report=["# Six-direction shared-edge and triple-vertex geometry QA","", "- Pointy-top hex fixture: "+W+" × "+H+" logical units.","- Each of six neighbor translations must share exactly two vertices.","","| Direction | Shared vertices | Result |","|---|---:|---|",...rows.map(r=>"| "+r.name+" | "+r.count+" | "+(r.ok?"PASS":"FAIL")+" |"),"","- Triple-cell fixture: A=(0,0), B=(W,0), C=(W/2,-0.75H).","- Common vertex ("+junction.join(", ")+") has "+incidences+" cell incidences.","- Scope: exact vector geometry only; no raster antialiasing, texture, real master PNG, or physical-device validation.","- Official editor, runtime, master PNGs, shared library, and user maps were not modified."].join("\n")+"\n";
require("node:fs").writeFileSync(__dirname+"/ground-six-directions-vertex-qa.txt",report);process.stdout.write(report);if(fail.length)throw Error(fail.join("; "));
