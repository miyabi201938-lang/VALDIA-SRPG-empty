'use strict';
const assert=require('node:assert/strict'),P=require('./mira-rigid-grip-attack-v015.cjs');
const a=P.audit();assert.equal(a.rows.length,6);assert.ok(a.maxError<1e-9);assert.ok(a.bladeRange<1e-9);assert.ok(a.rows.every(x=>x.ordering>0));assert.throws(()=>P.project([[1,2]],{grip:[0,0],degrees:NaN}));console.log('six rigid transforms, grip orientation & invalid input PASS');
