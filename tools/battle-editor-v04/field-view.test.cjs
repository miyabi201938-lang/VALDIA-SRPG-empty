/* node --test tools/battle-editor-v04/field-view.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Field=require('../field-view'),I=require('../battle-presentation-editor/motion-integration');
const E=I.create(),P=require('./panorama');
const unit=(side,name,weaponType)=>({id:side,characterId:name,name,side,hp:25,maxHp:25,weaponType});
const combat={attacker:unit('ally','lucas','lance'),defender:unit('enemy','soldier','sword'),
  terrains:{ally:'road',enemy:'fort'},strike:{hit:true,hpAfter:18},approach:'charge'};
test('old maps keep their night filter and zero weather, stage wrappers are read without opening assets',()=>{
  const night={format:'valdia-hex-map',view:{night:true}};
  for(const data of [night,{map:night},{stage:{map:night}}]){
    const v=Field.read(data);
    assert.equal(v.timeOfDay,'night');assert.equal(Field.preview(v,'snipe').get('mapWeather'),'00000');
  }
  assert.equal(Field.period({night:false}),'day');
  assert.throws(()=>Field.read({}),/マップ/);
  assert.throws(()=>Field.read({format:night.format,view:{timeOfDay:'__proto__'}}),/時間帯/);
  assert.throws(()=>Field.read({format:night.format,view:{night:'false'}}),/時間帯/);
  assert.throws(()=>E.compile({...E.example(),timeOfDay:'tomorrow'}),/時間帯/);
});
test('map editor sends five numeric levels and a period, never a map name, cell or sprite path',()=>{
  const view={name:'draft',timeOfDay:'evening',weather:{rain:-5,snow:2,fog:1,wind:4,thunder:1},uri:'data:text/plain,private'};
  const params=Field.preview(view,'cavalry');
  assert.equal(params.get('time'),'evening');assert.equal(params.get('mapWeather'),'02131');
  assert.doesNotMatch(params.toString(),/private|draft/);
  assert.deepEqual(Field.fromQuery(params),{rain:0,snow:2,fog:1,wind:3,thunder:1});
  assert.equal(I.environmentFromMap(Field.fromQuery(params)).weather,'blizzard');
  assert.equal(I.environmentFromMap({rain:1,wind:3,thunder:1}).weather,'heavyRain');
  assert.equal(I.environmentFromMap({rain:1,wind:3}).weather,'rain');
  for(const code of ['abcde','11114','0123','123401',''])assert.equal(Field.fromQuery(new URLSearchParams({mapWeather:code})),null);
  assert.equal(Field.preview({...view,timeOfDay:'constructor'},'xxx').get('time'),'day');
});
test('stage and preview use the same period and terrain per side without changing hit time or damage',()=>{
  const base=E.compile(I.fromStrike(combat));
  for(const t of Object.keys(Field.times)){
    const view={};Field.setTime(view,t);
    const mapWeather=Field.fromQuery(Field.preview({...view,weather:{rain:3,fog:1,wind:3,thunder:2}},'cavalry'));
    const scene=I.fromExchange([{...combat,...view,mapWeather}]);
    const c=E.compile(JSON.parse(JSON.stringify(scene)));
    assert.equal(c.scene.timeOfDay,t);assert.equal(c.scene.night,t==='night');
    assert.deepEqual(P.terrains(c.scene),['road','fort']);
    assert.equal(c.scene.environment.weather,'heavyRain');assert.equal(c.scene.environment.fogOverlay,35);
    assert.equal(c.scene.environment.lightning,true);assert.equal(c.scene.environment.windSpeed,150);
    assert.deepEqual(c.final,base.final);assert.equal(c.segments[0].impact,base.segments[0].impact);
    for(const k of Object.keys(P.floors))for(const snow of [false,true]){
      const bytes=fs.readFileSync(path.join(__dirname,P.art(k,snow,t).split('?')[0]));
      assert.equal(bytes.toString('utf8',8,12),'WEBP');
    }
  }
  for(const k of ['fort','camp'])assert.notEqual(P.art(k,false,'evening'),P.art(k,false,'day'));
});
