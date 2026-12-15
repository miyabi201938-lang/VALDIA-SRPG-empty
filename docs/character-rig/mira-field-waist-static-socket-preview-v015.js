/* Mira field production v015: static, phone-readable engineering preview.
 * Run: node docs/character-rig/mira-field-waist-static-socket-preview-v015.js
 * Produces an HTML file only in the caller's chosen output path; no source art or game writes.
 * This is a schematic, NOT a rendered Mira asset or appearance approval.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const source=path.join(__dirname,'mira-field-waist-real-pivot-integration-v013.js');
const raw=execFileSync(process.execPath,[source],{encoding:'utf8',timeout:30000});
const report=JSON.parse(raw);
assert.equal(report.version,'v013');
assert.equal(report.artApproved,false);
assert.equal(report.hingesMeasured,false);
assert.deepEqual(report.rows.map(r=>r.mode),['stand','ready','walk','run']);
const safe=n=>{assert(Number.isFinite(n));return Number(n).toFixed(3)};
const colors=['#e6b566','#b7c3d4','#9b8aa9'];
const panels=report.rows.map(row=>{
 assert.equal(row.sockets.length,3);
 const shapes=row.sockets.map((s,i)=>{
  assert.equal(s.delta.length,2);
  const x=110+s.delta[0],y=120+s.delta[1];
  return '<g transform="translate('+safe(x)+' '+safe(y)+')"><rect x="-12" y="-24" width="24" height="48" rx="5" fill="'+colors[i]+'" stroke="#222" stroke-width="2"/><circle r="3" fill="#222"/></g>';
 }).join('');
 return '<section><h2>'+row.mode+' / t='+safe(row.t)+'</h2><svg viewBox="0 0 220 240" role="img" aria-label="Three provisional waist plate sockets"><path d="M110 35V210M25 120H195" stroke="#888" stroke-dasharray="3 5"/><circle cx="110" cy="120" r="5" fill="#fff" stroke="#111"/>'+shapes+'</svg><p>pivot residual '+safe(row.residual)+' px · shared rotation '+safe(row.rotationRad)+' rad</p></section>';
}).join('');
const html='<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mira waist socket technical preview v015</title><style>body{font-family:system-ui;background:#171821;color:#f5f2e9;margin:0;padding:16px}header{max-width:900px;margin:auto}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;max-width:1000px;margin:auto}section{background:#292c39;border-radius:12px;padding:12px}svg{width:100%;background:#e5e5e5;border-radius:8px}h2{font-size:1rem}p{font-size:.85rem}strong{color:#ffcb70}</style><header><h1>ミラ腰装甲 ソケット技術プレビュー v015</h1><p><strong>模式図・外観未承認。</strong> 原画、下地衣服、板形状、独立ヒンジは含まない。3色の矩形は仮ソケット位置のみ。原画の代用品ではない。</p></header><main>'+panels+'</main></html>';
const output=process.argv[2]||path.join(__dirname,'mira-field-waist-static-socket-preview-v015.html');
fs.writeFileSync(output,html,'utf8');
console.log(JSON.stringify({version:'v015',output,rows:report.rows.length,artApproved:false,originalPngVerified:false,hingesMeasured:false},null,2));
