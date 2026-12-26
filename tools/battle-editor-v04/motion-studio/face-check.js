/* 透明画素を含めた原画と表情差分の読み取り専用検査。 */
(function(root){
  'use strict';
  const {read,regions,compare}=root.ValdiaPixels;
  const {download,json,bytes,png}=root.ValdiaIO;
  const {opts,$}=root.VUI;
  const labels=root.ValdiaSpeechPortraits.labels;
  const options=Object.fromEntries(Object.entries(labels).filter(([id])=>id!=='normal'));
  async function fetchOne(r){
    if(!r)throw Error('この表情は保管庫にありません。');
    const url=new URL('../../../'+r.path.split('/').map(encodeURIComponent).join('/'),document.baseURI);
    const response=await fetch(url);
    if(!response.ok)throw Error('顔グラを取得できません。');
    return read(await response.arrayBuffer());
  }
  async function open(z,dialog,back) {
    const hosted=root.ValdiaStudioLink.hosted&&z.p.current==='mira';
    const source={...(hosted?{official:'保管庫のミラ'}:{}),rig:'この人物の作画ガイド',local:'手元のPNGを比較'};
    const initial=hosted?'official':'rig';
    const tile=(id,name)=>'<div><canvas id="fc-'+id+'"></canvas><p>'+name+'</p></div>';
    const file=(id,name)=>'<label>'+name+'<input type="file" id="fc-'+id+'" accept="image/png,.png"></label>';
    dialog('compare','顔グラの差分検査',
      '<div class="fc-row"><select id="fc-source" aria-label="比較元">'+opts(source,initial)+'</select>'+
      '<select id="fc-expression" aria-label="比較表情">'+opts(options,'attack')+'</select></div>'+
      '<div class="fc-row" id="fc-files" hidden>'+file('original','通常顔')+file('variant','別表情')+file('mask','変更許可マスク（任意）')+'</div>'+
      '<div class="fc-grid">'+tile('a','通常顔')+tile('b','別表情')+tile('diff','変化した画素')+'</div>'+
      '<label class="fc-box">変更を許す矩形　左・上・右・下（右と下は含まない）<input id="fc-boxes" aria-label="比較対象の矩形" placeholder="例　515,555,965,765 / 515,824,965,968"></label>'+
      '<div class="hint">複数の矩形は / で区切ります。マスクPNGの不透明部分も対象です。緑は範囲内、赤は範囲外、橙は透明度の変化です。全透明部の色も照合します。</div>'+
      '<p id="fc-message" role="status"></p>',
      '<button id="fc-back" type="button">表情一覧</button><div class="grow"></div><button id="fc-report" disabled>検査JSON</button><button class="primary" id="fc-run">再検査</button>',true);
    const msg=$('fc-message'),report=$('fc-report'),select=$('fc-source'),expr=$('fc-expression'),fields=$('fc-boxes');
    let token=0,images,normal,result;
    function applySource(){
      const mode=select.value;
      expr.hidden=mode==='local';$('fc-files').hidden=mode!=='local';
      fields.value=mode==='official'?'515,555,965,765 / 515,824,965,968':mode==='rig'?
        (z.dir===1?'91,96,189,144 / 91,154,189,201':'67,96,165,144 / 67,154,165,201'):'';
    }
    function paint(id,pixels) {
      const cv=$('fc-'+id);cv.width=pixels.w;cv.height=pixels.h;
      cv.getContext('2d').putImageData(new ImageData(pixels.rgba,pixels.w,pixels.h),0,0);
    }
    async function readFile(id,required=true) {
      const f=$('fc-'+id).files[0];
      if(!f&&required)throw Error('通常顔と別表情を指定してください。');
      if(f?.size>16*1024*1024)throw Error('1枚16MB以内の静止PNGを使ってください。');
      return f?read(await f.arrayBuffer()):null;
    }
    async function inspect(){
      const serial=++token,mode=select.value,id=expr.value;
      report.disabled=true;msg.textContent='検査中…';
      for(const k of ['a','b','diff'])$('fc-'+k).width=1;
      try{
        let a,b,matte;
        if(mode==='local'){
          [a,b,matte]=await Promise.all([readFile('original'),readFile('variant'),readFile('mask',false)]);
        }else if(mode==='rig'){
          const get=emotion=>read(bytes(png(root.ValdiaRender.expression(z,emotion))));
          [a,b]=await Promise.all([get('normal'),get(id)]);
        }else{
          if(!images) {
            const res=await fetch(new URL('../../../'+root.ValdiaMotionStorage.imagePath,document.baseURI));
            if(!res.ok)throw Error('保管庫の人物索引を開けません。');
            images=root.ValdiaSpeechPortraits.sharedIndex(await res.json()).filter(x=>x.character==='mira');
          }
          const get=name=>fetchOne(images.find(x=>x.expression===name));
          [a,b]=await Promise.all([normal??get('normal'),get(id)]);normal=a;
        }
        if(serial!==token||!msg.isConnected)return;
        const boxes=fields.value.trim()?fields.value.trim().split('/').map(v=>{
          const row=v.trim().split(/[,\s]+/).map(Number);
          if(row.length!==4)throw Error('各矩形は4つの整数で入力してください。');
          return row;
        }):[];
        const mask=regions(a.w,a.h,boxes,matte);
        const diff=compare(a,b,mask,true),v=diff.result;
        paint('a',a);paint('b',b);paint('diff',{w:a.w,h:a.h,rgba:diff.map});
        const title=v.localized?'範囲内だけに変化あり':v.changed===0?'完全一致':!v.covered?'比較範囲を指定してください':'変化した位置を要確認';
        msg.textContent=[title,a.w+' × '+a.h+' px','範囲内 '+v.inside.toLocaleString()+' px','範囲外 '+v.outside.toLocaleString()+' px','透明度 '+v.alpha.toLocaleString()+' px'].join('　');
        msg.dataset.match=String(v.localized);
        result={source:mode,expression:mode==='local'?null:id,boxes,mask:!!matte,...v};report.disabled=false;
      }catch(e){if(token===serial)msg.textContent=e.message;}
    }
    report.onclick=()=>download(json(result,true),'顔グラ差分_検査結果.json');
    $('fc-back').onclick=back;
    $('fc-run').onclick=fields.onchange=expr.onchange=inspect;
    select.onchange=()=>{applySource();inspect()};
    for(const node of $('fc-files').querySelectorAll('input'))node.onchange=inspect;
    applySource();await inspect();
  }
  root.ValdiaFaceCheck={open};
})(globalThis);
