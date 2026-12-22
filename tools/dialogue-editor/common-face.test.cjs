const assert=require('node:assert/strict'),P=require('../battle-editor-v04/speech-portraits.js'),R=require('./runtime.js');
const rows={schema:'valdia-github-character-library',version:1,assets:[
{id:'mira-normal',character:'mira',category:'face',status:'ready',path:'characters/mira/n.png'},
{id:'mira-anger',character:'mira',category:'face',expression:'anger',status:'adopted',path:'characters/mira/a.png'},
{id:'mira-bad',character:'mira',category:'face',expression:'hurt',status:'draft',path:'characters/mira/h.png'},
{id:'mira-bad2',character:'mira',category:'face',expression:'guard',status:'ready',path:'characters/../oops.png'},
{id:'mira-sweat',character:'mira',category:'face_overlay',expression:'sweat-heavy',status:'正式採用',path:'characters/mira/s.png'}]};
const shared=P.sharedIndex(rows),layers=P.sharedIndex(rows,'face_overlay');
assert.deepEqual(shared.map(f=>f.expression),['normal','anger']);assert.equal(layers.length,1);
const blob=new Blob(['test'],{type:'image/png'});
const cat=P.catalog(shared,[{character:'mira',expression:'anger',blob},{character:'other',expression:'normal',blob}]);
assert.equal(cat.length,3);assert.equal(cat.find(f=>f.expression==='anger').source,'local');assert.equal(cat.find(f=>f.character==='mira'&&f.expression==='normal').source,'shared');
assert.equal(P.catalog(layers,[{character:'mira',expression:'sweat-heavy',blob}],P.overlaySlots)[0].source,'local');
const runtime=R.create({baseUrl:'https://example.test/game/'});const element=()=>({hidden:false,style:{},classList:{toggle(){}},setAttribute(){},removeAttribute(){},getAttribute(){return this.src}});
const bg=element(),actors={left:element(),center:element(),right:element()},speaker=element(),text=element();
const empty={asset:'',zoom:1,x:0,y:0,flip:false},line={layout:'battlefield',name:'ミラ',text:'進むぞ',position:'left',bg:'',actors:{left:{...empty,asset:'face'},center:{...empty},right:{...empty}}};
for(const asset of [{kind:'portrait',name:'共有',path:shared[0].path},{kind:'portrait',name:'端末',data:'data:image/png;base64,AAAA'}]){
 const project={schema:'valdia-adv-dialogue',version:1,title:'test',assets:{face:asset},lines:[line]};
 runtime.validate(project);runtime.renderLine(line,{background:bg,actors,speaker,text},id=>runtime.assetSrc(project,id));assert.equal(actors.left.src,asset.path?'https://example.test/game/'+asset.path:asset.data);assert.equal(actors.right.hidden,true);
}
console.log('共通索引、正式/下書き区別、端末優先、別人物、レイヤー、戦場会話JSONの再生 PASS');
