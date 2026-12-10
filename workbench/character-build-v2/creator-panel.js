// 作業中・未採用・公開機能から未接続
export function creatorPanel(D,P,host){
 const opened=P.start();let data=opened.data,error=opened.error,level=10,growthClass="",skillId=D.skills[0].id,currentId=null,seed=1;
 const node=(tag,text="")=>{const n=document.createElement(tag);n.textContent=text;return n},button=(text,fn)=>{const n=node("button",text);n.onclick=fn;return n},input=(value,type,fn,min,max,step)=>{const n=node("input");n.type=type;n.value=value??"";if(min!==undefined)n.min=min;if(max!==undefined)n.max=max;if(step!==undefined)n.step=step;n.onchange=()=>fn(type==="number"?(n.value===""?null:Number(n.value)):n.value);return n},label=(text,el)=>{const n=node("label",text+" ");n.append(el);return n},select=(items,value,fn)=>{const n=node("select");for(const [k,v] of items){const o=node("option",v);o.value=k;n.append(o)}n.value=value;n.onchange=()=>fn(n.value);return n};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const status=node("p");status.setAttribute?.("role","status");
 function feedback(s){status.textContent=s}
 function write(next){try{P.save(next);data=next;error="";render(currentId);feedback("制作データを保存したよ。")}catch(e){feedback("保存できなかった："+e.message)}}
 function edit(section,id,fn){try{const item=clone(section==="character"?data.characters[id]:data.skills[id]);fn(item);write(D.change(data,id,section,item))}catch(e){feedback(e.message)}}
 function download(x,name){const u=URL.createObjectURL(new Blob([JSON.stringify(x,null,2)],{type:"application/json"}));const a=node("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 function render(id){
  if(currentId!==id){currentId=id;growthClass=D.base.initials[id].classId;level=10}
  host.replaceChildren();const add=(...x)=>host.append(...x),p=data.characters[id];
  add(node("h2","キャラクター制作（設定原本の下書き）"),node("p","この画面で作るのはゲーム制作用の定義。育成試算の現在Lv・能力・装備とは別保存。変更はこの制作画面内の成長予測と登録用JSONに反映する。"),status);
  feedback(error||"制作データ専用の自動保存");
  add(label("表示名",input(p.name,"text",v=>edit("character",id,x=>{x.name=v}))),label("加入Lv（空欄＝未定）",input(p.joinLevel,"number",v=>edit("character",id,x=>{x.joinLevel=v}),1,50,1)),node("h2","Lv1基礎能力（装備なし）"));
  for(let i=0;i<D.keys.length;i++)add(label(D.keys[i],input(p.base[i],"number",v=>edit("character",id,x=>{x.base[i]=v}),i===0?1:0,999,1)));
  add(node("h2","成長率（兵科ごと）"),select(Object.keys(p.growth).map(k=>[k,D.base.C[k].name]),growthClass,v=>{growthClass=v;render(id)}));
  for(let i=0;i<D.keys.length;i++)add(label(D.keys[i]+" %",input(p.growth[growthClass][i],"number",v=>edit("character",id,x=>{x.growth[growthClass][i]=v}),0,100,1)));
  add(node("h2","個人レベル習得アクティブ"),node("p","空欄は習得なし。既存の個人スキル候補から各人物の習得Lvを設定する。名称・効果は下の共通スキル設定で編集。"));
  for(const s of D.personal)add(label(data.skills[s.id].name,input(p.personal[s.id]??null,"number",v=>edit("character",id,x=>{if(v===null)delete x.personal[s.id];else x.personal[s.id]=v}),1,50,1)));
  add(node("h2","制作設定の成長予測"),label("比較Lv",input(level,"number",v=>{if(Number.isInteger(v)&&v>=1&&v<=50){level=v;render(id)}else feedback("Lvは1～50")},1,50,1)));
  const forecast=D.preview(data,id,level),t=node("table");for(const row of [["能力","素の能力","装備込み"],...D.keys.map(k=>[k,forecast.base[k],forecast.combat[k]])]){const tr=node("tr");for(const v of row)tr.append(node("td",String(v)));t.append(tr)}add(t,node("p","基本兵科の平均成長・自由強化なし・初期装備で比較。自由ポイント "+forecast.points+"点。"),node("p","習得済み："+forecast.schedule.filter(s=>forecast.history.includes(s.id)).map(s=>s.name).join("、")),node("p","今後の習得："+(forecast.schedule.filter(s=>!forecast.history.includes(s.id)).map(s=>s.name+" Lv"+s.unlock.minLevel).join("、")||"なし")));
  const random=D.randomPreview(data,id,level,seed),rt=node("table");for(const row of [["能力","期待増加","最低保証","実際の増加","救済分"],...D.keys.map((k,i)=>[k,(random.growth.expected[i]/100).toFixed(2),random.minimum[i],"+"+random.growth.gained[i],"+"+random.growth.rescued[i]])]){const tr=node("tr");for(const v of row)tr.append(node("td",String(v)));rt.append(tr)}
  add(node("h2","ランダム成長比較（最低保証あり）"),node("p","基本兵科でLv1から試算。期待成長の75%を切り捨て保証。全能力が伸びない時は1能力を追加。上振れ制限なし。自由強化・装備は保証の対象外。"),label("乱数シード",input(seed,"number",v=>{if(Number.isInteger(v)&&v>=0&&v<=4294967295){seed=v;render(id)}else feedback("シード不正")},0,4294967295,1)),button("別の成長結果を試す",()=>{seed=(seed+1)>>>0;render(id)}),rt,node("p","救済後の素能力："+D.keys.map(k=>k+" "+random.base[k]).join("　")),node("p","試算のみ。シードを変えても制作設定・育成保存は変わらない。"));
  add(node("h2","共通スキル設定"),node("p","ここでの変更はそのスキルを使う全人物に適用。効果の種類・発動条件・前提・兵科条件は既存定義を維持する。"),select(D.skills.map(s=>[s.id,data.skills[s.id].name+"（"+(s.kind==="active"?"アクティブ":"パッシブ")+"）"]),skillId,v=>{skillId=v;render(id)}));
  const source=D.skills.find(s=>s.id===skillId),draft=data.skills[skillId];
  add(label("名称",input(draft.name,"text",v=>edit("skill",skillId,x=>{x.name=v}))),label(source.kind==="active"?"消費SP":"必要ポイント",input(draft.cost,"number",v=>edit("skill",skillId,x=>{x.cost=v}),source.kind==="active"?0:1,149,1)));
  const labels={damage_add:"ダメージ加算",hit_pt:"命中補正pt",evade_check_pt:"回避補正pt",redirect_to_self:"肩代わり",defend_reduction_set_percent:"防御軽減%",mov_add:"移動力加算",max_range_add:"最大射程加算",additional_strike_percent:"援護威力%",incoming_reduction_percent:"被ダメ軽減%",start_sp_add:"開始SP加算",regen_sp_add:"回復SP加算",crit_pt:"必殺補正pt",ally_hit_pt:"味方命中補正pt",heal_max_hp_percent:"最大HP回復%",guaranteed_hit:"必中",guaranteed_critical:"必殺確定",damage_multiplier:"ダメージ倍率"};
  source.effects.forEach((e,i)=>{const title=labels[e.type]||e.type;if(typeof e.value==="boolean")add(label(title,select([["true","有効"],["false","無効"]],String(draft.effects[i]),v=>edit("skill",skillId,x=>{x.effects[i]=v==="true"}))));else add(label(title,input(draft.effects[i],"number",v=>edit("skill",skillId,x=>{x.effects[i]=v}),e.type==="damage_multiplier"?.1:/_pt$/.test(e.type)?-100:0,e.type==="damage_multiplier"?10:/percent$|_pt$/.test(e.type)?100:999,e.type==="damage_multiplier"?.1:1)))});
  add(node("h2","制作データの保存・出力"),button("制作JSON保存",()=>download(data,"valdia-character-design.json")),button("ゲーム登録用下書きJSON",()=>download(D.registration(data),"valdia-character-registration-draft.json")));
  const file=node("input");file.type="file";file.accept=".json,application/json";file.hidden=true;file.onchange=async()=>{try{const f=file.files[0];if(!f)return;const next=D.load(JSON.parse(await f.text()));if(!confirm("制作データを読み込んで置き換える？ 育成試算データは変更しない。"))return;P.allowRecovery(next);write(next)}catch(e){feedback(e.message)}finally{file.value=""}};
  add(button("制作JSON読込",()=>file.click()),file,button("前回制作保存を復元",()=>{try{const next=P.previousData();if(!confirm("前回保存した制作データに戻す？"))return;P.allowRecovery(next);write(next)}catch(e){feedback(e.message)}}),node("p","ゲーム登録用JSONは未採用の下書き。実加入Lv・正式スキル・ゲーム側の読込は別工程。共同保管庫は現在、育成試算のみ対応。"));
 }
 return {render,getData:()=>clone(data)};
}
