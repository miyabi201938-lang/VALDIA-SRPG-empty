// 作業中・未採用・公開機能から未接続
export function registrationPanel(R,getDraft,host,passiveRules=null){
 let pack=null,report=null,source="制作設定",person="",lv=1,seed=1,result=null,message="";
 const node=(tag,t="")=>{const n=document.createElement(tag);n.textContent=t;return n},button=(t,fn,disabled=false)=>{const n=node("button",t);n.onclick=fn;n.disabled=disabled;return n},label=(t,n)=>{const l=node("label",t+" ");l.append(n);return l},number=(v,min,max,fn)=>{const n=node("input");n.type="number";n.min=min;n.max=max;n.step=1;n.value=v;n.onchange=()=>{const x=Number(n.value);if(n.value!==""&&Number.isInteger(x)&&x>=min&&x<=max)fn(x);else n.value=v};return n};
 function accept(x,from){pack=x;source=from;report=R.check(x);result=null;person=report.ok?x.characters[0].id:"";lv=report.ok?x.characters[0].joinLevel??1:1;message="";render()}
 function render(){host.replaceChildren();const add=(...v)=>host.append(...v);add(node("h2","ゲーム登録用データの検証"),node("p","制作データをゲーム用の形式に変換し、独立した読込候補で確認する。正式ゲームや保存データには書き込まない。"),button("現在の制作設定を検証",()=>{try{accept(getDraft(),"現在の制作設定")}catch(e){message=e.message;render()}}));
 const f=node("input");f.type="file";f.accept=".json,application/json";f.hidden=true;f.onchange=async()=>{try{const file=f.files[0];if(file){if(file.size>10000000)throw Error("ファイルが大きすぎる");accept(JSON.parse(await file.text()),file.name)}}catch(e){pack=null;report=null;result=null;message="読込失敗："+e.message;render()}};
 add(button("登録用JSONを読み込んで検証",()=>f.click()),f,node("p",message));if(!report)return;add(node("h2",report.ok?"構造検証合格":"構造検証不合格"),node("p","対象："+source));
 for(const s of report.errors)add(node("p","エラー："+s));for(const s of report.warnings)add(node("p","確認事項："+s));if(!report.ok)return;
 add(node("p",`人物 ${pack.characters.length} ／ 武器 ${pack.weapons.length} ／ 防具 ${pack.armor.length} ／ スキル ${pack.skills.length}`));
 const select=node("select");for(const p of pack.characters){const o=node("option",p.name+"（"+p.id+"）");o.value=p.id;select.append(o)}select.value=person;select.onchange=()=>{person=select.value;lv=pack.characters.find(p=>p.id===person).joinLevel??1;result=null;render()};
 add(node("h2","ゲーム用ユニット生成試験"),label("人物",select),label("試験配置Lv（加入Lv未設定でも指定可）",number(lv,1,50,x=>{lv=x;result=null;render()})),label("乱数シード",number(seed,0,4294967295,x=>{seed=x;result=null;render()})),button("試験ユニットを生成",()=>{try{result=R.open(pack,{passiveRules}).spawn(person,seed,lv);message="生成成功（正式ゲームへの登録ではない）"}catch(e){result=null;message=e.message}render()}));
 if(result){const r=result;add(node("h2",r.name+"　Lv"+r.level),node("p","陣営："+({ally:"味方",enemy:"敵",neutral:"中立"})[r.faction]),node("p",["HP","ATK","DEF","AGI","DEX","MOV","SP","RNG"].map(k=>k+" "+r.stats[k]).join(" ／ ")),node("p","現在HP "+r.HP+"・開始SP "+r.SP+"・自由ポイント "+r.freePoints),node("p","習得："+r.skills.map(k=>pack.skills.find(s=>s.id===k)?.name??k).join("、")),node("p","累積成長履歴："+r.growthLedger.gained.join(" / ")+"（HP・ATK・DEF・AGI・DEX）"))}
 add(node("p","注意：構造検証合格は正式採用を意味しない。パッシブはゲームと共通の定義で生成し、旧制作側の個別設定は適用しない。未設定の加入Lvや実戦効果は別途調整。"));
 }
 return {render,getReport:()=>report,getResult:()=>result};
}
