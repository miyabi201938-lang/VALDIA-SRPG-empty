'use strict';
// Read-only source contract; run: node renderer_source_contract_v002.js path/to/sprite-engine-bridge-v020.html
const fs=require('node:fs');
const src=fs.readFileSync(process.argv[2],'utf8');
const ids=['skull','cervical.C7','humerus.L','humerus.R','thoracic.T6'];
const checks=ids.map(id=>({name:'node:'+id,pass:src.includes('"id":"'+id+'"')}));
for(const [name,needle] of [['transform','function transform(nodes,pose,translation)'],['cape parent','const T=r.F["thoracic.T6"]'],['cape world transform','row.push(T.apply(add(base,[x,y,z])))'],['cape polygon','polys.push({id:"cape",v:[rows[j][i]']])checks.push({name,pass:src.includes(needle)});
const report={scope:'static renderer source contract only',checks,passed:checks.filter(x=>x.pass).length,total:checks.length};
console.log(JSON.stringify(report,null,2));if(report.passed!==report.total)process.exitCode=1;
