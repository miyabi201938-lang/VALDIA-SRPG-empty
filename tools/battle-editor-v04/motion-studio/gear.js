/* 剣を抜いた後も左腰の装具を残す。原画自体には描き込まない。 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaGear=api;
})(globalThis,function(root){
  'use strict';
  const M=typeof module==='object'?require('./model'):root.ValdiaModel;
  // Belt marks relative to the planted foot in the 512-high drawing space.
  // Positive inclination points towards the rear. Grounded cases lie flat.
  const mounts={
    ready:[[-3,-236,6],[-3,-237,6],[-3,-238,6],[-3,-237,6],[-3,-236,6],[-3,-235,6]],
    move:[[-15,-200,64],[-7,-210,68],[-13,-223,70],[-17,-197,64],[-6,-215,68],[-14,-223,70]],
    attack:[[-9,-240,6],[10,-194,60],[9,-186,66],[1,-182,67],[-4,-196,62],[-4,-240,3]],
    followup:[[-4,-240,5],[-45,-205,57],[-48,-185,61],[1,-189,67],[-17,-184,63],[-7,-238,6]],
    guard:[[8,-239,8],[9,-237,8],[15,-235,8],[22,-230,9],[14,-235,8],[8,-239,8]],
    evade:[[22,-236,6],[14,-232,8],[-38,-198,51],[-12,-183,65],[-30,-199,57],[-10,-234,7]],
    hit:[[7,-238,8],[-37,-196,55],[11,-230,12],[7,-236,8]],
    miraFall:[[-2,-175,58],[-15,-150,67],[-21,-121,72],[-2,-102,76],[-14,-78,80],[-13,-35,89]],
    footWait:[[17,-217,48],[17,-218,48],[17,-217,49],[17,-216,50],[17,-215,49],[17,-216,48]],
    footArt:[[16,-217,49],[-23,-185,58],[-13,-165,63],[-17,-163,65],[-17,-167,61],[-8,-209,55]],
    footRelease:[[23,-185,55],[-19,-174,60],[-9,-177,61],[17,-190,57],[36,-193,55],[41,-178,54]],
    footTravel:[[8,-180,66],[18,-199,69],[12,-213,71],[8,-179,65],[16,-201,69],[10,-212,71]],
    footFall:[[-4,-199,55],[5,-157,61],[4,-128,67],[32,-97,74],[28,-73,80],[28,-32,87]],
    knightArt:[[25,-211,50],[-32,-175,61],[-24,-168,65],[-30,-165,66],[-15,-171,61],[-14,-211,55]],
    knightTravel:[[18,-169,68],[-7,-192,65],[14,-181,68],[9,-201,70],[-15,-185,57],[-43,-170,62]],
    knightFall:[[-3,-202,52],[14,-145,63],[4,-104,73],[8,-90,77],[8,-59,82],[-18,-31,88]]
  };
  const right=new Set(['ready','move','attack','followup','guard','evade','hit','miraFall']);
  function placement(sheet,index){
    const data=Object.hasOwn(mounts,sheet)&&mounts[sheet][index];
    if(!data)return;
    const [x,y,degrees]=data,dir=right.has(sheet)?1:-1;
    const angle=dir*degrees*Math.PI/180;
    const type=right.has(sheet)?'sword':'service',length=M.blades[type].length;
    // The six idle and ready frames share the same files. Both swings return
    // to an already painted scabbard at their first and last frame.
    const embedded=sheet==='ready'||(['attack','followup'].includes(sheet)&&(index===0||index===5));
    return {x,y,angle,type,endX:x-length*Math.sin(angle),endY:y+length*Math.cos(angle),
      embedded,silver:right.has(sheet),window:windows[sheet]?.[index]};
  }
  function registered(mf){
    if(mf?.source!=='github'||mf.height!==512)return;
    const pose=mf.sourcePose,key=pose==='idle'?'ready':pose,index=mf.frameIndex;
    if(!right.has(key)||key==='miraFall'||!Number.isInteger(index))return;
    const id=k=>'mira-mobile-infantry-sword-'+k+'-20261226';
    if(mf.motionId!==id(pose)||mf.assetId!==id(key)+'-'+String(index+1).padStart(2,'0'))return;
    return placement(key,index);
  }
  // For these poses the near leg and the red cape were painted on one
  // layer. Only the gap under the fauld can show the scabbard in front.
  const opening=(x,y,left,right)=>[x,y,x+3,y,right,-36,left,-36];
  const windows={
    // The mantle is above the rear leg in some running and swinging cels.
    // Clip to its visible side so the tip can pass behind the boot and belt.
    move:[null,null,null,null,null,[-224,-231,-39,-224,-41,-212,-45,-206,-42,-202,-49,-109,-224,-100]],
    attack:[null,null,null,[-215,-212,-54,-182,-51,-176,-59,-160,-64,-145,-70,-130,-146,-90,-215,-71],
      [-216,-199,-81,-180,-69,-170,-62,-161,-60,-151,-62,-142,-85,-110,-136,-55,-216,-52],null],
    followup:[null,[-252,-201,-94,-198,-88,-190,-82,-181,-74,-167,-72,-156,-87,-140,-99,-115,-143,-62,-252,-62],
      [-254,-199,-86,-192,-81,-184,-79,-175,-77,-166,-75,-159,-80,-148,-87,-135,-142,-97,-254,-63],null,null,null],
    guard:[opening(5,-190,-47,38),opening(6,-190,-44,42),
      opening(10,-190,-38,56),opening(16,-189,-36,58),
      opening(8,-189,-40,53),opening(5,-190,-47,38)],
    evade:[opening(19,-190,-37,51),opening(5,-172,-28,42),
      [-243,-200,-89,-182,-79,-173,-76,-160,-74,-152,-78,-143,-98,-128,-172,-81,-242,-61],
      [-256,-195,-35,-199,-30,-192,-29,-181,-27,-173,-23,-162,-47,-141,-87,-124,-176,-71,-256,-38],
      [-225,-198,-67,-191,-59,-189,-51,-170,-47,-161,-53,-155,-118,-114,-162,-88,-226,-67],opening(-17,-185,-65,34)],
    hit:[opening(3,-190,-47,38),[-239,-198,-75,-190,-64,-177,-59,-167,-55,-156,-56,-149,-87,-131,-158,-73,-241,-43],opening(5,-191,-62,52),opening(3,-190,-47,38)]
  };
  function casework(d,pair,silver=false){
    const {c,grad,shape,line,poly}=d;
    const L=pair.length,w=pair.shell[0][1],end=pair.shell[1][0];
    const metal=silver?grad(-10,0,10,0,'#362433','#c5b9c1','#fff7ef','#72636e','#ded7de','#44333d'):
      grad(-10,0,10,0,'#362233','#906038','#ffdf9a','#ca8950','#58352f');
    const leather=grad(-w,0,w,0,'#17131c','#382b36','#201a26','#110f18');
    c.lineJoin='round';
    const half=pair.shell.map(([l,r])=>[r,l]);
    poly(half.concat(half.slice(0,-1).reverse().map(([r,l])=>[-r,l])),leather,'#110f19',1.4);
    line('M-5 8 L-4 '+end,silver?'#675662':'#986551',1);
    shape('M-9 0 H9 V7 L0 10 L-9 7Z',metal,'#211427',1.3);
    if(!silver)for(const y of [L*.21,L*.66]){
      c.save();c.translate(0,y);
      shape('M-8 0 H8 V4 L0 6 L-8 4Z',metal,'#211427',1.15);c.restore();
    }
    c.save();c.translate(0,L);
    shape('M-8 -28 L0 -19 8 -28 8 -18 10 -13 0 0 -10 -13 -8 -18Z',metal,'#201222',1.25);
    shape('M-8 -20 L0 -13 8 -20 0 -8Z',silver?'#806c79':'#925a37',null);
    line('M-8 -18 L0 -11 8 -18 M0 -11 V-2',silver?'#fff5fc':'#ffebbc',1.15);
    c.restore();
  }
  function paint(c,mark,k=1,front=false){
    if(!mark||mark.embedded||!!mark.window!==front)return;
    const {x,y,angle,window:gap}=mark;
    c.save();c.scale(k,k);
    if(gap){
      c.beginPath();c.moveTo(gap[0],gap[1]);
      for(let i=2;i<gap.length;i+=2)c.lineTo(gap[i],gap[i+1]);
      c.closePath();c.clip();
    }
    c.translate(x,y);c.rotate(angle);
    casework(root.ValdiaDraw.make(c,{}),M.blades[mark.type],mark.silver);
    c.restore();
  }
  // Recognise exact originals returning from the studio, including repeated
  // frames. Neither a filename nor a user-selected character is adequate.
  const known={
    191464:["745bd99385e9ce88b96da11d3d8a0e774df2d2cd529eeb95b9eeebcd06a63474","hit",0],
    191657:["80d558a9c3ad52dae97505784483ea3b6037d28a30c25caca9023df370a875b1","attack",5],
    193575:["732fe6608609b04f638188b7219f9ee3dfecc79aab45a9b5c4abc89e08dda23c","followup",0],
    194538:["183a9ce5b56f820cbc453c0eff00727237baf6d746166b43929ac9631394d241","hit",3],
    195279:["f344859bbd65a31ed6f8c017a3294651d1788ef6dab70caaaa78a04a79fd15a6","guard",1],
    195889:["18acd11f00f063e342cb4880ce7d86f9ebaf4eab445bfeb74a09b5152c98d7cb","guard",5],
    196217:["be5ed2062d46dee65603d7ba18650779b1ea258b11e09a480291804acf8d7fd6","guard",0],
    197259:["62c9e282de33d890f20d0d9c8ebeb3f9dd794eb101e83317661bfaea7639368c","guard",2],
    200631:["a56484a3c03799a8435f1845bb16f380a94795465adff306e8afe86853a21db6","hit",2],
    200751:["d5f5fe82e38f3621aa51eb1229e4bfebaa683ba94d55f754bb91f813fd213c19","guard",4],
    200982:["64b1fc1c01eb6f2333cedadfdda5a66b2e211ec3ca340b626558ad16cde53849","evade",0],
    202613:["91085828f1fb602553af79fb0e52205f9fda33464377e5ededa2e54293739a9c","followup",2],
    204824:["653067c3b6e41ab3ac42d36bd0e5eb080427adbdd6058e681643dfbf3cc0858c","evade",1],
    206398:["da8c8c2506f93a8e52a9cf3cb9cdf33a040fed834146fe10e19173e814408748","evade",5],
    209731:["bd27064f404d62862c9782b4014e73273e186870ead3704b4494feed03511cfc","attack",0],
    209853:["47a5ff1a5a89a03c364a7bd1b82ce211fc802a803f6c62a54c29b564287b1541","followup",5],
    210713:["e035bf618d47e93832dd9cdb077ef74dcec5801cf1076adb15ff54893d7113e5","hit",1],
    210834:["5890371f3341d94f46126d4aceef02063a98c229bf79c35c85d3a176dcb69aba","followup",1],
    210915:["2cd377d44e19c1272828d4b523c8e191e9f885ed5fdcd6ceac9a1c574e13b1fd","attack",3],
    210980:["6fab798741277ad7a2e6abdc2574176f693ff0ca07ab0e9e7f0c2af9b8bb9695","guard",3],
    211908:["0de1b169fe5ba007134e282ca5deb2a13bd773c8a4dc964e4896836d452f90ea","evade",4],
    216424:["c05f7cfb34970bfcf766ebe577bb295c2b58dd33b896e3045f57b082b9797939","followup",4],
    217018:["9df6ac80ccc189346c4a9488ba91e46318b180860eed81225c3cd8a8fe029806","attack",4],
    221339:["0504393926956b9900b81cde9fd35ef3ef5cd7419d8fbe24d1457be141ed545e","evade",2],
    227111:["cb6e12445c87353bb58938ec78d3952046eceb7dca42e447413e0d86e515bc5c","followup",3],
    228534:["cc1c2d700a46514cee19098b3d2c684deac3616d2457bbb42eeb16750eb05246","ready",5],
    228563:["c69d5d07d4f160661335a7ba28f8527c6fbed4ac8d9fea5b92462c156f6c5d49","ready",0],
    228983:["185651de3148a6dadafc2cad2517d55e415ce9a6b635f3071a39b116656c7218","ready",2],
    229165:["7e4750ef0f759adcc2c28621e9f67f954eed0e49e6a63db00f189392675d6500","ready",3],
    229449:["29aa768fe69e5707ccb30224a5cb68ee1b5659e3c8294e16ed87533266230ec7","ready",1],
    232329:["a9324149450c512d1cf453436f2e43b589d9915353507bb4e6cd3e3ffd913d5a","ready",4],
    232978:["7dad9c6cb05890c21a8045365329b153a6329151449431140a9bd756d8fdec5e","evade",3],
    233233:["844a688aaeaf0d96576f980265d1024d37e3f8818d2f0ce484694e3ecef83f4f","attack",2],
    235449:["da4053bef10c0c8afea128536857676f7c152990c20146dbde715df5ec96a9ae","attack",1],
    472215:["da56191d669edf9395db46cd064c3160e92d5be0f8d3dc65a76d0a123b476acb","move",5],
    473259:["ff173ee2f7208485ffba5fb048a14776dfa35073b71818de10c8a5798bebce73","move",2],
    485779:["c4b0d9155bb8b834278a7731ee74fbedb44fb3fb78ae35d450bfe0b1e80a10e8","move",4],
    491259:["7e05042978f5f8f8962c87cf7a1332b68208925ffde9c922928b6c0ed7b9a372","move",1],
    502717:["241548566be4993ae3367ef28558256f692a016667f5ed8eb0b1f2862d5b8d33","move",0],
    513862:["7315521166095d36876eb376fd703a79ca5307fa3b2f9bb61c29a1a1609e71d9","move",3]
  };
  const possible=bytes=>Object.hasOwn(known,bytes);
  async function identify(buffer){
    if(!possible(buffer.byteLength)||!root.crypto?.subtle)return;
    const [digest,sheet,index]=known[buffer.byteLength];
    const hash=await root.crypto.subtle.digest('SHA-256',buffer);
    if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')===digest)
      return placement(sheet,index);
  }
  return {mounts,placement,registered,casework,paint,possible,identify};
});
