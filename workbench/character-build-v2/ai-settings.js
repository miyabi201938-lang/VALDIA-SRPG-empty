// 個人AIテンプレート。部隊ID・配置はステージ側で管理。
const aiDefinition=function aiDefinition(){
 const labels=Object.freeze({wait:"待機型",assault:"突撃型",guard:"防衛型",cautious:"慎重型",cooperate:"連携型",support:"支援型",retreat:"撤退型",commander:"指揮官型"});
 const valid=x=>x===undefined||x===null||(typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===3&&Object.hasOwn(labels,x.profile)&&["training","morale"].every(k=>typeof x[k]==="number"&&Number.isFinite(x[k])&&x[k]>=0&&x[k]<=1));
 const copy=x=>{if(!valid(x))throw Error("個人AI設定が不正");return x==null?null:{profile:x.profile,training:x.training,morale:x.morale}};
 const initial=profile=>copy({profile,training:.5,morale:1});
 return {labels,valid,copy,initial};
};
export const AI=aiDefinition();
