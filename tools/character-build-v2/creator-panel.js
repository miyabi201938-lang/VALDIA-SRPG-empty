// 作業中・未採用・公開機能から未接続
export function creatorPanel(D,P,host,onSelect=null,passiveRules=null){
 const opened=P.start();let data=D.load(opened.data),error=opened.error,level=10,growthClass="",skillId=D.skills[0].id,currentId=null,seed=1,newId="",newName="",newRoot=D.roots[0].id,newFaction="ally",masterKind="weapons",masterId="",masterNewId="",masterNewName="";
 const node=(tag,text="")=>{const n=document.createElement(tag);n.textContent=text;return n},button=(text,fn)=>{const n=node("button",text);n.onclick=fn;return n},input=(value,type,fn,min,max,step)=>{const n=node("input");n.type=type;n.value=value??"";if(min!==undefined)n.min=min;if(max!==undefined)n.max=max;if(step!==undefined)n.step=step;n.onchange=()=>fn(type==="number"?(n.value===""?null:Number(n.value)):n.value);return n},label=(text,el)=>{const n=node("label",text+" ");n.append(el);return n},select=(items,value,fn)=>{const n=node("select");for(const [k,v] of items){const o=node("option",v);o.value=k;n.append(o)}n.value=value;n.onchange=()=>fn(n.value);return n};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const status=node("p");status.setAttribute?.("role","status");
 function feedback(s){status.textContent=s}
 function write(next,selected=currentId){try{P.save(next);data=D.load(next);error="";const chosen=Object.hasOwn(data.characters,selected)?selected:D.ids[0];if(onSelect)onSelect(chosen);else render(chosen);feedback("制作データを保存したよ。");return true}catch(e){feedback("保存できなかった："+e.message);return false}}
 function edit(section,id,fn){try{const item=clone(section==="character"?data.characters[id]:data.skills[id]);fn(item);write(D.change(data,id,section,item))}catch(e){feedback(e.message)}}
 function download(x,name){const u=URL.createObjectURL(new Blob([JSON.stringify(x,null,2)],{type:"application/json"}));const a=node("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 function render(id){
  if(!Object.hasOwn(data.characters,id))id=D.ids[0];if(currentId!==id||!Object.hasOwn(data.characters[id].growth,growthClass)){currentId=id;growthClass=data.characters[id].rootClassId;level=10}
  host.replaceChildren();const add=(...x)=>host.append(...x),p=data.characters[id];
  add(node("h2","キャラクター制作（設定原本の下書き）"),node("p","この画面で作るのはゲーム制作用の定義。育成試算の現在Lv・能力・装備とは別保存。変更はこの制作画面内の成長予測と登録用JSONに反映する。"),status);
  feedback(error||"制作データ専用の自動保存");
  const factionNames={ally:"味方",enemy:"敵",neutral:"中立"};
  const newText=(value,fn)=>{const n=node("input");n.value=value;n.oninput=()=>fn(n.value);return n};
  add(node("h2","新規キャラクター追加"),label("新規ID（半角英小文字・数字・_-）",newText(newId,v=>{newId=v})),label("新規の名前",newText(newName,v=>{newName=v})),label("基礎兵科",select(D.roots.map(c=>[c.id,c.name]),newRoot,v=>{newRoot=v})),label("初期陣営",select(D.factions.map(k=>[k,factionNames[k]]),newFaction,v=>{newFaction=v})),button("キャラクターを追加",()=>{try{const next=D.addCharacter(data,newId.trim(),newName.trim(),newRoot,newFaction),chosen=newId.trim();if(write(next,chosen)){newId="";newName="";if(onSelect)onSelect(chosen);else render(chosen);feedback("キャラクターを追加したよ。")}}catch(e){feedback(e.message)}}),node("h2","選択中のキャラクター設定"),node("p","ID："+id+" ／ 基礎兵科："+D.base.C[p.rootClassId].name),label("陣営",select(D.factions.map(k=>[k,factionNames[k]]),p.faction,v=>edit("character",id,x=>{x.faction=v}))));
  add(label("表示名",input(p.name,"text",v=>edit("character",id,x=>{x.name=v}))),label("加入Lv（空欄＝未定）",input(p.joinLevel,"number",v=>edit("character",id,x=>{x.joinLevel=v}),1,50,1)),node("h2","Lv1基礎能力（装備なし）"));
  for(let i=0;i<D.keys.length;i++)add(label(D.keys[i],input(p.base[i],"number",v=>edit("character",id,x=>{x.base[i]=v}),i===0?1:0,999,1)));
  const M=data.masters,allDefs=D.definitions(data),defs=passiveRules?allDefs.filter(s=>s.kind==="active"):allDefs,root=D.base.C[p.rootClassId],ws=[["","なし"],...Object.values(M.weapons).filter(w=>root.weaponTypes.includes(w.type)).map(w=>[w.id,w.name])];
  add(node("h2","初期装備"));
  const fixed=p.faction==="ally"&&D.base.initials[id]?.weapons[0],standard=fixed&&M.weapons[fixed];
  if(standard){add(node("p","固定標準武器："+standard.name+" ／ 副武器はゲームのインターミッションで選択"));
   if(p.equipment.weapons.length!==1||p.equipment.weapons[0]!==fixed||p.equipment.activeWeapon!==fixed)add(node("p","旧制作設定の武器を保全中："+p.equipment.weapons.map(k=>M.weapons[k]?.name??k).join("・")),button("固定標準武器へ変更",()=>{if(confirm("この制作下書きの初期武器を "+standard.name+" に変更する？"))edit("character",id,x=>{x.equipment.weapons=[fixed];x.equipment.activeWeapon=fixed})}));
  }else{
  for(let i=0;i<2;i++)add(label("初期武器"+(i+1),select(ws,p.equipment.weapons[i]||"",v=>edit("character",id,x=>{const list=[x.equipment.weapons[0]||"",x.equipment.weapons[1]||""];list[i]=v;x.equipment.weapons=list.filter(Boolean);if(!x.equipment.weapons.includes(x.equipment.activeWeapon))x.equipment.activeWeapon=x.equipment.weapons[0]??null}))));
  if(p.equipment.weapons.length)add(label("開始時の武器",select(p.equipment.weapons.map(k=>[k,M.weapons[k].name]),p.equipment.activeWeapon,v=>edit("character",id,x=>{x.equipment.activeWeapon=v}))));
  }
  for(const slot of D.base.slots)add(label(({head:"頭",body:"胴",hands:"手",feet:"足",accessory:"装飾"})[slot],select([["","なし"],...Object.values(M.armor).filter(a=>a.slot===slot&&(a.type==="accessory"||root.armorTypes.includes(a.type))).map(a=>[a.id,a.name])],p.equipment.armor[slot]||"",v=>edit("character",id,x=>{if(v)x.equipment.armor[slot]=v;else delete x.equipment.armor[slot]}))));
  add(node("h2","成長率（兵科ごと）"),select(Object.keys(p.growth).map(k=>[k,D.base.C[k].name]),growthClass,v=>{growthClass=v;render(id)}));
  for(let i=0;i<D.keys.length;i++)add(label(D.keys[i]+" %",input(p.growth[growthClass][i],"number",v=>edit("character",id,x=>{x.growth[growthClass][i]=v}),0,100,1)));
  add(node("h2","個人レベル習得アクティブ"),node("p","空欄は習得なし。既存の個人スキル候補から各人物の習得Lvを設定する。名称・効果は下の共通スキル設定で編集。"));
  for(const s of defs.filter(s=>s.unlock.type==="character_level"))add(label(data.skills[s.id].name,input(p.personal[s.id]??null,"number",v=>edit("character",id,x=>{if(v===null)delete x.personal[s.id];else x.personal[s.id]=v}),1,50,1)));
  add(node("h2","制作設定の成長予測"),label("比較Lv",input(level,"number",v=>{if(Number.isInteger(v)&&v>=1&&v<=50){level=v;render(id)}else feedback("Lvは1～50")},1,50,1)));
  const forecast=D.preview(data,id,level),t=node("table");for(const row of [["能力","素の能力","装備込み"],...D.keys.map(k=>[k,forecast.base[k],forecast.combat[k]])]){const tr=node("tr");for(const v of row)tr.append(node("td",String(v)));t.append(tr)}add(t,node("p","基本兵科の平均成長・自由強化なし・初期装備で比較。自由ポイント "+forecast.points+"点。"),node("p","習得済み："+forecast.schedule.filter(s=>forecast.history.includes(s.id)).map(s=>s.name).join("、")),node("p","今後の習得："+(forecast.schedule.filter(s=>!forecast.history.includes(s.id)).map(s=>s.name+" Lv"+s.unlock.minLevel).join("、")||"なし")));
  const random=D.randomPreview(data,id,level,seed),rt=node("table");for(const row of [["能力","期待増加","最低保証","実際の増加","救済分"],...D.keys.map((k,i)=>[k,(random.growth.expected[i]/100).toFixed(2),random.minimum[i],"+"+random.growth.gained[i],"+"+random.growth.rescued[i]])]){const tr=node("tr");for(const v of row)tr.append(node("td",String(v)));rt.append(tr)}
  add(node("h2","ランダム成長比較（最低保証あり）"),node("p","基本兵科でLv1から試算。期待成長の75%を切り捨て保証。全能力が伸びない時は1能力を追加。上振れ制限なし。自由強化・装備は保証の対象外。"),label("乱数シード",input(seed,"number",v=>{if(Number.isInteger(v)&&v>=0&&v<=4294967295){seed=v;render(id)}else feedback("シード不正")},0,4294967295,1)),button("別の成長結果を試す",()=>{seed=(seed+1)>>>0;render(id)}),rt,node("p","救済後の素能力："+D.keys.map(k=>k+" "+random.base[k]).join("　")),node("p","試算のみ。シードを変えても制作設定・育成保存は変わらない。"));
  add(node("h2","装備・スキルマスター作成"),node("p","既存の定義をひな形に新しいIDで追加。スキルはひな形の発動条件・習得方式を維持して効果量を変更する。"),label("マスター種別",select([["weapons","武器"],["armor","防具"],["skills",passiveRules?"アクティブスキル":"スキル"]],masterKind,v=>{masterKind=v;masterId="";render(id)})));
  const options=masterKind==="skills"?defs.map(s=>[s.id,data.skills[s.id].name]):Object.values(M[masterKind]).map(x=>[x.id,x.name]);if(!options.some(x=>x[0]===masterId))masterId=options[0][0];
  add(label("編集対象・複製元",select(options,masterId,v=>{masterId=v;render(id)})),label("追加するID",newText(masterNewId,v=>{masterNewId=v})),label("追加する名称",newText(masterNewName,v=>{masterNewName=v})),button("マスターを追加",()=>{try{const k=masterNewId.trim(),next=D.addMaster(data,masterKind,k,masterId,masterNewName.trim());masterId=k;if(masterKind==="skills")skillId=k;masterNewId="";masterNewName="";write(next)}catch(e){feedback(e.message)}}));
  function gearEdit(fn){try{const a=clone(M[masterKind][masterId]);fn(a);write(D.changeMaster(data,masterKind,masterId,a))}catch(e){feedback(e.message+"（装備中の人物の適性・部位も確認してね）")}}
  if(masterKind==="weapons"){const a=M.weapons[masterId];add(label("武器名称",input(a.name,"text",v=>gearEdit(x=>{x.name=v}))),label("武器種",select(D.weaponTypes.map(k=>[k,({sword:"剣",axe:"斧",greatsword:"大剣",lance:"槍",bow:"弓",longbow:"長弓"})[k]||k]),a.type,v=>gearEdit(x=>{x.type=v}))),label("武器ATK",input(a.atk,"number",v=>gearEdit(x=>{x.atk=v}),0,999,1)),label("武器命中補正",input(a.hitPt,"number",v=>gearEdit(x=>{x.hitPt=v}),-100,100,1)),label("武器会心補正pt",input(a.criticalPt??0,"number",v=>gearEdit(x=>{x.criticalPt=v}),-100,100,1)),label("最小射程",input(a.range[0],"number",v=>gearEdit(x=>{x.range[0]=v;if(x.range[1]<v)x.range[1]=v}),1,20,1)),label("最大射程",input(a.range[1],"number",v=>gearEdit(x=>{x.range[1]=v;if(x.range[0]>v)x.range[0]=v}),1,20,1)))}
  if(masterKind==="armor"){const a=M.armor[masterId],slots={head:"頭",body:"胴",hands:"手",feet:"足",accessory:"装飾"};add(label("防具名称",input(a.name,"text",v=>gearEdit(x=>{x.name=v}))),label("防具種",select(D.armorTypes.map(k=>[k,({light:"軽装",medium:"中装",heavy:"重装",accessory:"装飾"})[k]||k]),a.type,v=>gearEdit(x=>{x.type=v;if(v==="accessory")x.slot="accessory";else if(x.slot==="accessory")x.slot="body"}))),label("防具部位",select(D.base.slots.filter(k=>a.type==="accessory"?k==="accessory":k!=="accessory").map(k=>[k,slots[k]]),a.slot,v=>gearEdit(x=>{x.slot=v}))));
   for(const k of [...D.keys,"SP"])add(label("防具補正 "+k,input(a.stats[k]??0,"number",v=>gearEdit(x=>{if(v===0)delete x.stats[k];else x.stats[k]=v}),0,999,1)))}
  if(masterKind==="skills")add(button("このスキルを編集",()=>{skillId=masterId;render(id)}));
  if(D.skills.some(s=>s.compatibilityOptional===true&&!Object.hasOwn(data.skills,s.id)))add(button("未登録の共通スキルを追加（計略など）",()=>{try{write(D.enableOptionalSkills(data))}catch(e){feedback(e.message)}}));
  if(!defs.some(s=>s.id===skillId))skillId=defs[0].id;
  add(node("h2",passiveRules?"アクティブスキル設定":"共通スキル設定"),node("p","ここでの変更はそのスキルを使う全人物に適用。効果の種類・発動条件・前提・兵科条件は既存定義を維持する。"),select(defs.map(s=>[s.id,data.skills[s.id].name+"（"+(s.kind==="active"?"アクティブ":"パッシブ")+"）"]),skillId,v=>{skillId=v;render(id)}));
  const source=defs.find(s=>s.id===skillId),draft=data.skills[skillId];
  add(label("名称",input(draft.name,"text",v=>edit("skill",skillId,x=>{x.name=v}))),label(source.kind==="active"?"消費SP":"必要ポイント",input(draft.cost,"number",v=>edit("skill",skillId,x=>{x.cost=v}),source.kind==="active"?0:1,149,1)));
  if(source.area)add(label("移動後の使用",select([["true","可能"],["false","不可"]],String(draft.allowAfterMove??source.allowAfterMove??true),v=>edit("skill",skillId,x=>{x.allowAfterMove=v==="true"}))));
  const labels={damage_add:"ダメージ加算",hit_pt:"命中補正pt",evade_check_pt:"回避補正pt",redirect_to_self:"肩代わり",defend_reduction_set_percent:"防御軽減%",mov_add:"移動力加算",max_range_add:"最大射程加算",additional_strike_percent:"援護威力%",incoming_reduction_percent:"被ダメ軽減%",start_sp_add:"開始SP加算",regen_sp_add:"回復SP加算",crit_pt:"必殺補正pt",ally_hit_pt:"味方命中補正pt",heal_max_hp_percent:"最大HP回復%",taunt:"挑発基本成功率%",false_report_percent:"偽報基本成功率%",personal_morale_gain_percent:"士気回復pt",morale_loss_percent:"士気低下pt（耐性適用前）",morale_gain_percent:"士気回復pt",guaranteed_hit:"必中",guaranteed_critical:"必殺確定",damage_multiplier:"ダメージ倍率"};
  source.effects.forEach((e,i)=>{const title=labels[e.type]||e.type;if(typeof e.value==="boolean")add(label(title,select([["true","有効"],["false","無効"]],String(draft.effects[i]),v=>edit("skill",skillId,x=>{x.effects[i]=v==="true"}))));else add(label(title,input(draft.effects[i],"number",v=>edit("skill",skillId,x=>{x.effects[i]=v}),e.type==="damage_multiplier"?.1:/_pt$/.test(e.type)?-100:0,e.type==="damage_multiplier"?10:(e.type==="taunt"||/percent$|_pt$/.test(e.type))?100:999,e.type==="damage_multiplier"?.1:1)))});
  if(passiveRules){
   const canonical=passiveRules.definitions.filter(d=>d.implemented),legacy=allDefs.filter(s=>s.kind==="passive");
   add(node("h2","共通パッシブスキル（参照専用）"),node("p","実戦・育成試算で使用する "+canonical.length+" 種。価格・効果は共通戦闘定義で管理します。この画面から変更・複製はできません。"));
   for(const category of passiveRules.categories){
    const group=canonical.filter(d=>d.uiCategory===category.id),fold=node("details");fold.append(node("summary",category.name+"（"+group.length+"）"));
    for(const d of group)fold.append(node("p",d.name+" ／ "+d.pointCost+" Pt ／ "+d.effect+(d.requires.length?" ／ 前提："+d.requires.map(k=>canonical.find(x=>x.id===k)?.name??k).join("・"):"")+(d.classIds?.length?" ／ 兵科："+d.classIds.map(k=>D.base.C[k]?.name??k).join("・"):"")));
    add(fold);
   }
   const old=node("details");old.append(node("summary","旧制作パッシブ設定（"+legacy.length+"種・保全のみ）"),node("p","旧JSON互換のため残しています。ゲーム・現行育成試算には適用されません。"));
   for(const d of legacy){const v=data.skills[d.id];old.append(node("p",v.name+" ／ 旧価格 "+v.cost+" Pt ／ ID "+d.id))}
   add(old);
  }
  add(node("h2","制作データの保存・出力"),button("制作JSON保存",()=>download(data,"valdia-character-design.json")),button("ゲーム登録用下書きJSON",()=>download(D.registration(data),"valdia-character-registration-draft.json")));
  const file=node("input");file.type="file";file.accept=".json,application/json";file.hidden=true;file.onchange=async()=>{try{const f=file.files[0];if(!f)return;const next=D.load(JSON.parse(await f.text()));if(!confirm("制作データを読み込んで置き換える？ 育成試算データは変更しない。"))return;P.allowRecovery(next);write(next)}catch(e){feedback(e.message)}finally{file.value=""}};
  add(button("制作JSON読込",()=>file.click()),file,button("前回制作保存を復元",()=>{try{const next=P.previousData();if(!confirm("前回保存した制作データに戻す？"))return;P.allowRecovery(next);write(next)}catch(e){feedback(e.message)}}),node("p","ゲーム登録用JSONは未採用の下書き。実加入Lv・正式スキル・ゲーム側の読込は別工程。制作設定はキャラクター設定共同保管庫で共有できる。"));
 }
 return {render,getData:()=>clone(data),replaceDesign:next=>{try{const validated=D.load(next);P.allowRecovery(validated);return write(validated)}catch(e){feedback(e.message);return false}}};
}
