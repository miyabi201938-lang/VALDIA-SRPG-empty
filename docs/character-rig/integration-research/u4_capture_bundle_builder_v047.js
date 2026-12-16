'use strict';
// Research-only: attach renderer-origin evidence to captured frames; never infer authenticity from a source label.
function buildCaptureBundle(meta, samples) {
  if (!meta || typeof meta.commit !== 'string' || !/^[0-9a-f]{40}$/.test(meta.commit)) throw Error('renderer commit required');
  if (typeof meta.entrypoint !== 'string' || !meta.entrypoint.trim()) throw Error('renderer entrypoint required');
  if (!Array.isArray(samples) || samples.length < 2) throw Error('at least two captured frames required');
  let prev=-Infinity;
  for (const s of samples) {
    if (!Number.isFinite(s.time) || s.time<=prev) throw Error('non-monotonic time');
    prev=s.time;
    if (!Array.isArray(s.skullFK) || s.skullFK.length!==16 || !s.skullFK.every(Number.isFinite)) throw Error('skull FK matrix missing');
    for (const key of ['face','hair']) {
      const m=s[key];
      if (!m || !m.meshId || !Array.isArray(m.vertices) || !m.vertices.length || !Array.isArray(m.triangles) || !m.triangles.length) throw Error(key+' geometry missing');
      if (m.vertices.some(v=>!v || typeof v.id!=='string' || !Array.isArray(v.local) || v.local.length!==3 || !v.local.every(Number.isFinite))) throw Error(key+' vertices invalid');
    }
  }
  return {schema:'VALDIA_U4_CAPTURE_V047',provenance:{commit:meta.commit,entrypoint:meta.entrypoint},frames:samples,actualRendererVerified:false,practicalPass:false};
}
if(typeof module!=='undefined') module.exports={buildCaptureBundle};
