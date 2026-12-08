"use strict";

/**
 * Read-only audit of the real shared master index.
 * Workbench diagnostic only; never edits the index or asset files.
 * Scope: current registered master entries and connection metadata eligibility.
 */
const fs=require("node:fs");
const path=require("node:path");
const A=require("../adapters/readonly-editor-adapter.js");
const root=path.resolve(__dirname,"../../../");
const indexPath=path.join(root,"maps/terrain/masters/library-index.json");
const library=JSON.parse(fs.readFileSync(indexPath,"utf8"));
const report=A.inspectLibrary(library);
if(!report.ok) throw new Error("Master library failed adapter validation: "+JSON.stringify(report.errors));
const rows=report.tiles.map(t=>({
  id:t.id,
  kind:t.kind,
  type:t.type,
  layer:t.editorLayer,
  candidate:t.connectionCandidate,
  eligible:t.connectionEligible,
  metadata:t.connectionMetadataStatus,
  group:t.connectionGroup
}));
const summary={
  status:"PASS",
  source:"maps/terrain/masters/library-index.json",
  format:library.format,
  version:library.version,
  total:rows.length,
  byKind:Object.fromEntries(["ground","decal","object"].map(k=>[k,rows.filter(x=>x.kind===k).length])),
  candidates:rows.filter(x=>x.candidate).length,
  eligible:rows.filter(x=>x.eligible).length,
  unverified:rows.filter(x=>x.candidate&&!x.eligible).length,
  invalidMetadata:rows.filter(x=>x.metadata==="invalid").length,
  rows
};
const out=path.join(__dirname,"master-connection-audit-qa.json");
fs.writeFileSync(out,JSON.stringify(summary,null,2)+"\n");
console.log(JSON.stringify(summary,null,2));
