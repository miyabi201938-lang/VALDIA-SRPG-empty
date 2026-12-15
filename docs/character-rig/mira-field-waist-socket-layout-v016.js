/* Mira production v016: corrected socket layout preview (technical only).
 * node docs/character-rig/mira-field-waist-socket-layout-v016.js [output.html]
 * Three offsets are synthetic; NO source art or approved hinges.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const source=path.join(__dirname,'mira-field-waist-real-pivot-integration-v013.js');
const report=JSON.parse(execFileSync(process.execPath,[source],{encoding:'utf8',timeout:30000,maxBuffer:1048576}));
assert.equal(report.version,'v013');
assert.equal(report.artApproved,false);
assert.equal(report.hingesMeasured,false);
assert.deepEqual(report.rows.map(r=>r.mode),['stand','ready','walk','run']);
const offsets=[[0,0],[20,5],[-20,5]]; // MUST match v013 test offsets; never source measurements
const fmt=x=>{assert(Number.isFinite(x));return x.toFixed(3)};
const panels=report.rows.map(row=>{
 assert.equal(row.sockets.length,3);
 const plates=row.sockets.map((s,i)=>{
  assert.equal(s.id,i);assert.equal(s.hingeStatus,'unmeasured; shared pelvis approximation');
  assert.equal(s.delta.length,2);
  // v013 deltas are displacement FROM each original offset, not absolute socket positions.
  const x=130+offsets[i][0]+s.delta[0],y=125+offsets[i][1]+s.delta[1];
  const deg=row.rotationRad*180/Math.PI;
  const colors=['#d6b675','#a4b4c8','#9f8ba9'];
  return '<g transform="translate('+fmt(x)+' '+fmt(y)+') rotate('+fmt(deg)+')"><rect x="-9" y="-27" width="18" height="54" rx="3" fill="'+colors[i]+'" stroke="#111" stroke-width="2"/><circle r="3" fill="#222"/></g>';
 }).join('');
 return '<section><h2>'+row.mode+' / t='+fmt(row.t)+'</h2><svg viewBox="0 0 260 250" role="img" aria-label="3 separate synthetic waist sockets with shared pelvis rotation"><path d="M130 15V235M15 125H245" stroke="#777" stroke-dasharray="4 5"/>'+plates+'<circle cx="130" cy="125" r="3" fill="white"/></svg><p>骨盤支点残差 '+fmt(row.residual)+'px / 共通回転 '+fmt(row.rotationRad)+'rad</p></section>';
}).join('');
const html='<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mira waist sockets v016</title><style>body{margin:0;padding:14px;background:#161922;color:#f5f3ec;font-family:system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;max-width:1050px;margin:auto}header{max-width:1050px;margin:0 auto 14px}section{padding:12px;border-radius:12px;background:#2a2e3b}svg{width:100%;background:#e1e2e5;border-radius:8px}h1{font-size:1.3rem}h2{font-size:1rem}p{line-height:1.5}strong{color:#ffcc76}</style><header><h1>ミラ腰装甲：3ソケット配置 v016</h1><p><strong>技術模式図・外観未承認。</strong> v015では変位だけを同一中心に描いたため3板が重なった。v016は仮の初期オフセットと変位を加算し、骨盤の共通回転も表示。原画の形状・位置・独立ヒンジ・下地は未反映。実素材ではない。</p></header><main>'+panels+'</main></html>';
const output=process.argv[2]||path.join(__dirname,'mira-field-waist-socket-layout-v016.html');
fs.writeFileSync(output,html,'utf8');
console.log(JSON.stringify({version:'v016',output,poses:report.rows.length,originalPngVerified:false,artApproved:false,hingesMeasured:false}));
