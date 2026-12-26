(function(root){
  'use strict';
  const paths={
    book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21M5 9l4 1m6 0 4-1M5 13l4 1m6 0 4-1',
    undo:'M9 5 3 11l6 6M3 11h11c4 0 6 2 6 6v1',redo:'M15 5l6 6-6 6m6-6H10c-4 0-6 2-6 6v1',
    open:'M3 18V6a1 1 0 0 1 1-1h6l2 3h8v3M3 19l3-8h16l-3 8z',
    save:'M4 3h13l4 4v14H3V3zm4 0v6h8V3M7 21v-8h10v8',
    export:'M4 15v4q0 1 1 1h14q1 0 1-1v-4M12 3v12m-5-5 5 5 5-5',
    help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2c-1.3 1-2 1.2-2 3M12 17v.2',
    down:'m6 9 6 6 6-6',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',
    bones:'M9 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM19 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM9 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM9 6l6 3m1 3-7 6',
    onion:'M13 12a5.5 6 0 1 1-11 0 5.5 6 0 1 1 11 0ZM12 8a6 6 0 1 1 0 8',
    path:'M4 18C4 7 13 14 13 6s10-1 6 9M6 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm14-6-2 4-3-3',
    grid:'M3 3h18v18H3zM3 12h18M12 3v18M3 3h9v9H3zM12 12h9v9h-9z',
    expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',fit:'M3 7V4h4m10 0h4v3M3 17v3h4m10 0h4v-3M7 8h10v8H7z',
    minus:'M5 12h14',plus:'M5 12h14m-7-7v14',x:'M6 6l12 12M6 18 18 6',
    play:'M7 4v16l12-8Z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',
    first:'M5 5v14M19 5 9 12l10 7Z',last:'M19 5v14M5 5l10 7-10 7Z',prev:'M16 5 6 12l10 7Z',next:'M8 5l10 7-10 7Z',
    loop:'M20 10V9a4 4 0 0 0-4-4H5l3-3M5 5l3 3m-4 6v1a4 4 0 0 0 4 4h11l-3 3m3-3-3-3',
    key:'M12 3 21 12 12 21 3 12Z M12 9v6m-3-3h6',keyOn:'M12 3 21 12 12 21 3 12Z',
    sliders:'M3 6h4m5 0h9M3 12h11m5 0h2M3 18h6m5 0h7M7 4h5v4H7zM14 10h5v4h-5zM9 16h5v4H9z',
    view:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    paint:'m10 13 9-10q3-2 2 2l-8 11m-2-3q-5-1-6 4 0 2-3 3 8 3 11-4z',
    file:'M5 2h9l5 5v15H5zM14 2v6h5M8 13h8m-8 4h6',
    person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2c0-7 16-7 16 0v2',
    layers:'M2 8 12 3l10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
    movie:'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4',
    copy:'M8 8h12v13H8zM4 16V3h12',reset:'M3 10a9 9 0 1 1 1 7m-1-7V4m0 6h6',
    upload:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
    check:'m4 12 5 5L20 6',box:'m12 3 9 5v9l-9 5-9-5V8ZM3 8l9 5 9-5M12 13v9',
    sword:'M21 3 17 4 6 15l3 3L20 7ZM4 13l7 7M7 17l-4 4',
    pic:'M3 3h18v18H3zM3 18l6-6 4 4 4-5 4 4M10 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    direction:'M12 20V4m-6 6 6-6 6 6',focus:'M4 7V4h3m10 0h3v3M4 17v3h3m10 0h3v-3M7 12h10M12 7v10',
    list:'M4 5h3v3H4zm7 1h9M4 11h3v3H4zm7 1h9M4 17h3v3H4zm7 1h9',
    edit:'m5 15 12-12 4 4-12 12-6 2ZM14 6l4 4',
    delete:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    angles:'M2 12c0-7 20-7 20 0s-20 7-20 0Zm14 0a4 9 0 1 1-8 0 4 9 0 1 1 8 0Z',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2',
    spark:'M11 3Q10 11 2 12Q10 13 11 21Q12 13 20 12Q12 11 11 3ZM19 2v5m-2.5-2.5h5',
    link:'M8 9 5 12a5 5 0 0 0 7 7l3-3m1-1 3-3a5 5 0 0 0-7-7L9 8m-1 8 8-8'
  };
  const icon=(name,size=17)=>'<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause','keyOn'].includes(name)?'currentColor':'none')+'"><path d="'+(paths[name]||'')+'"/></svg>';
  const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const btn=(cmd,name,title,extra='',text='')=>'<button data-cmd="'+cmd+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" '+extra+'>'+(name?icon(name):'')+text+'</button>';
  const opts=(dict,chosen)=>Object.entries(dict).map(([id,label])=>'<option value="'+esc(id)+'" '+(String(chosen)===id?'selected':'')+'>'+esc(label)+'</option>').join('');
  const select=(field,dict,value,label='')=>'<select data-field="'+field+'" aria-label="'+esc(label||field)+'">'+opts(dict,value)+'</select>';
  const num=(field,value,min,max,step,label)=>'<input type="number" inputmode="decimal" data-field="'+field+'" aria-label="'+esc(label)+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'">';
  const range=(field,label,value,min,max,unit='',step=1,attr='')=>{
    const v=+(Math.round(value/step)*step).toFixed(3);
    return '<div class="slider" '+attr+'><span>'+esc(label)+'</span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" data-field="'+field+'" aria-label="'+esc(label)+'" value="'+v+'" style="--fill:'+100*(v-min)/(max-min)+'%"><span class="measure">'+num(field,v,min,max,step,label+' 数値')+(unit?'<small>'+esc(unit)+'</small>':'')+'</span></div>';
  };
  const row=(label,control)=>'<div class="field"><span>'+label+'</span>'+control+'</div>';
  const heading=(text,extra='')=>'<div class="section-title"><h3>'+text+'</h3>'+extra+'</div>';
  const section=(title,body,extra='',cls='')=>'<section class="block '+cls+'">'+heading(title,extra)+body+'</section>';
  const hint=t=>'<p class="hint">'+t+'</p>';
  const sw=(cmd,name,on,extra='')=>'<button class="switchline" data-cmd="'+cmd+'" role="switch" aria-checked="'+on+'" '+extra+'><span>'+name+'</span><i></i></button>';
  const pill=(cmd,label,active,attrs='')=>'<button data-cmd="'+cmd+'" aria-pressed="'+!!active+'" '+attrs+'>'+label+'</button>';
  const $=id=>document.getElementById(id);
  const $$=(selector,node=document)=>Array.from(node.querySelectorAll(selector));
  root.VUI={icon,esc,btn,opts,select,num,range,row,heading,section,hint,sw,pill,$,$$};
})(globalThis);
