// Cloudflare Worker: GitHub App OAuth broker for VALDIA editors.
// Deploy separately; never put credentials in GitHub Pages.
const EDITOR_ORIGIN = "https://miyabi201938-lang.github.io";
const OWNER = "miyabi201938-lang";
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64 = str => Uint8Array.from(atob(str.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(str.length/4)*4,"=")),c=>c.charCodeAt(0));
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const cookie = (name,value,age) => name+"="+value+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+age;
function getCookie(req,name){return (req.headers.get("Cookie")||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(name+"="))?.slice(name.length+1)||""}
async function key(env){
 if(!env.AUTH_SESSION_SECRET||env.AUTH_SESSION_SECRET.length<43)throw Error("missing session secret");
 return crypto.subtle.importKey("raw",await crypto.subtle.digest("SHA-256",encoder.encode(env.AUTH_SESSION_SECRET)),"AES-GCM",false,["encrypt","decrypt"]);
}
async function seal(value,env){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await key(env),encoder.encode(JSON.stringify(value))));
 return b64(iv)+"."+b64(bytes);
}
async function unseal(value,env){
 try{const [iv,data]=value.split(".");const obj=JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv)},await key(env),unb64(data))));return obj.exp>Date.now()?obj:null}catch{return null}
}
function headers(extra={}){
 return new Headers({"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Type":"text/html; charset=utf-8",...extra});
}
function redirect(url,cookies=[]){const h=headers({Location:url});for(const c of cookies)h.append("Set-Cookie",c);return new Response(null,{status:302,headers:h})}
function popup(message,cookies=[]){
 const nonce=random(),h=headers({"Content-Security-Policy":"default-src 'none'; script-src 'nonce-"+nonce+"'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});
 for(const c of cookies)h.append("Set-Cookie",c);
 const data=JSON.stringify({type:"valdia-auth-v1",...message}).replace(/</g,"\\u003c");
 return new Response('<!doctype html><html lang="ja"><meta charset="utf-8"><title>VALDIA 認証</title><p>認証画面。エディタに戻ってね。</p><script nonce="'+nonce+'">if(window.opener){window.opener.postMessage('+data+','+JSON.stringify(EDITOR_ORIGIN)+');window.close()}<\/script></html>',{headers:h});
}
async function validOwner(token){
 const r=await fetch("https://api.github.com/user",{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","User-Agent":"VALDIA-auth"}});
 if(!r.ok)return false;
 return (await r.json()).login?.toLowerCase()===OWNER;
}
export default {async fetch(req,env){
 const url=new URL(req.url),callback=url.origin+"/callback";
 try{
  if(req.method!=="GET")return new Response("Method not allowed",{status:405,headers:headers()});
  if(url.pathname==="/logout")return popup({logout:true},[cookie("__Host-valdia-session","",0),cookie("__Host-valdia-state","",0)]);
  if(!env.GITHUB_CLIENT_ID||!env.GITHUB_CLIENT_SECRET)throw Error("missing GitHub App config");
  if(url.pathname==="/login"){
   const existing=await unseal(getCookie(req,"__Host-valdia-session"),env);
   if(existing?.kind==="session"&&await validOwner(existing.token))return popup({token:existing.token,expiresAt:existing.exp});
   const state=random(),verifier=random(),challenge=b64(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(verifier))));
   const authorization=new URL("https://github.com/login/oauth/authorize");
   authorization.search=new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,redirect_uri:callback,scope:"offline_access",state,code_challenge:challenge,code_challenge_method:"S256"}).toString();
   return redirect(authorization.toString(),[cookie("__Host-valdia-state",await seal({kind:"state",state,verifier,exp:Date.now()+600000},env),600)]);
  }
  if(url.pathname==="/callback"){
   const pending=await unseal(getCookie(req,"__Host-valdia-state"),env);
   const clear=cookie("__Host-valdia-state","",0);
   const code=url.searchParams.get("code"),state=url.searchParams.get("state");
   if(!pending||pending.kind!=="state"||!code||state!==pending.state)return popup({error:"認証を最初からやり直してね"},[clear]);
   const result=await fetch("https://github.com/login/oauth/access_token",{method:"POST",headers:{Accept:"application/json","Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code,repository_id:"1480246666",redirect_uri:callback,code_verifier:pending.verifier})});
   const data=await result.json();
   if(!result.ok||!data.access_token||!data.expires_in||!(await validOwner(data.access_token)))return popup({error:"許可されたGitHubアカウントで接続できなかったよ"},[clear]);
   const age=Math.min(8*3600,Math.floor(Number(data.expires_in))-60);
   if(!Number.isFinite(age)||age<1)throw Error("expired token");
   const exp=Date.now()+age*1000;
   const encrypted=await seal({kind:"session",token:data.access_token,exp},env);
   return popup({token:data.access_token,expiresAt:exp},[clear,cookie("__Host-valdia-session",encrypted,age)]);
  }
  return new Response("VALDIA auth",{headers:headers()});
 }catch{return popup({error:"認証サービスの設定または通信を確認してね"})}
}};
