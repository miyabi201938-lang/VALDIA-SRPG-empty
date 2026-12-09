/* Common editor auth: no browser storage, no manually entered PAT required when configured. */
(function(root){
"use strict";
let active=null;
function origin(){
 const value=root.VALDIA_AUTH_ORIGIN;
 if(!value)return "";
 try{const u=new URL(value);return u.protocol==="https:"&&u.origin===value?u.origin:""}catch{return ""}
}
function request(action){
 const base=origin();
 if(!base)return Promise.reject(Error("GitHubログインは初期設定待ちだよ"));
 return new Promise((resolve,reject)=>{
  const win=root.open(base+"/"+action,"valdia-auth","popup,width=540,height=690");
  if(!win){reject(Error("認証画面を開けなかったよ。ポップアップを許可してね"));return}
  const stop=()=>{root.removeEventListener("message",receive);clearTimeout(timer)};
  const receive=e=>{
   if(e.origin!==base||e.source!==win||e.data?.type!=="valdia-auth-v1")return;
   stop();
   if(e.data.error){reject(Error(e.data.error));return}
   if(action==="logout"&&e.data.logout===true){resolve(null);return}
   if(typeof e.data.token!=="string"||!e.data.token||!Number.isFinite(e.data.expiresAt)||e.data.expiresAt<=Date.now()){reject(Error("認証が期限切れだよ"));return}
   resolve({token:e.data.token,expiresAt:e.data.expiresAt});
  };
  const timer=setTimeout(()=>{stop();reject(Error("認証を確認できなかったよ。もう一度接続してね"))},180000);
  root.addEventListener("message",receive);
 });
}
root.ValdiaAuth=Object.freeze({
 configured:()=>!!origin(),
 async connect(){if(active&&active.expiresAt>Date.now())return active.token;active=await request("login");return active.token},
 forget(){active=null},
 async logout(){active=null;await request("logout")}
});
})(window);
