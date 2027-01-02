/* マップ・ステージ・戦闘試写で共有する時間帯と天候。盤面や部隊の情報は送らない。 */
(function(root){
  'use strict';
  const times=Object.freeze({morning:'朝',day:'昼',evening:'夕方',night:'夜'});
  const keys=['rain','snow','fog','wind','thunder'];
  const valid=t=>typeof t==='string'&&Object.hasOwn(times,t);
  function period(view){
    if(valid(view?.timeOfDay))return view.timeOfDay;
    return view?.night===true?'night':'day';
  }
  function setTime(view,t){
    if(!valid(t))return;
    view.timeOfDay=t;view.night=t==='night';
  }
  function levels(raw){
    return Object.fromEntries(keys.map(k=>[k,Math.max(0,Math.min(3,Math.round(Number(raw?.[k])||0)))]));
  }
  function read(data){
    const map=data?.stage?.map??data?.map??data;
    if(map?.format!=='valdia-hex-map'||!map.view||typeof map.view!=='object'||Array.isArray(map.view))
      throw Error('マップの時間帯と天候が見つかりません。');
    const view=map.view;
    if(view.timeOfDay!==undefined&&!valid(view.timeOfDay)||
       view.night!==undefined&&typeof view.night!=='boolean'||
       view.weather!=null&&(typeof view.weather!=='object'||Array.isArray(view.weather)))
      throw Error('マップの時間帯または天候が不正です。');
    return {timeOfDay:period(view),weather:levels(view.weather)};
  }
  function preview(view,take){
    const horse=take==='cavalry',w=levels(view.weather);
    return new URLSearchParams({take:horse?'cavalry':'snipe',left:horse?'road':'forest',right:horse?'fort':'water',
      camera:'split',time:period(view),mapWeather:keys.map(k=>w[k]).join('')});
  }
  function fromQuery(params){
    const code=params?.get('mapWeather');
    if(!code||!/^[0-3]{5}$/.test(code))return null;
    return Object.fromEntries(keys.map((k,i)=>[k,Number(code[i])]));
  }
  const api={times,valid,period,setTime,levels,preview,fromQuery,read};
  if(typeof module==='object')module.exports=api;
  root.ValdiaFieldView=api;
})(globalThis);
