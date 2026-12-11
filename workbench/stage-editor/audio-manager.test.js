const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const code=fs.readFileSync(require("node:path").join(__dirname,"../../audio-manager.js"),"utf8");
class Audio{constructor(){this.volume=1;this.paused=true;this.muted=false;this.readyState=1;this.currentTime=0;this.count=0}play(){this.count++;this.paused=false;return Promise.resolve()}pause(){this.paused=true}}
function host(mem=new Map(),useGain=true){const listeners={},gains=[];class Context{constructor(){this.destination={};this.state="running";this.currentTime=0}createGain(){const g={gain:{value:1,cancelScheduledValues(){},setTargetAtTime(v){this.value=v}},connect(){},disconnect(){}};gains.push(g);return g}createMediaElementSource(){return {connect(){},disconnect(){}}}}
 const window={AudioContext:useGain?Context:undefined,addEventListener(k,f){listeners[k]=f},dispatchEvent(){}},localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};vm.runInNewContext(code,{window,localStorage,CustomEvent:class{constructor(k,v){this.detail=v.detail}},console});return {a:window.ValdiaAudio,gains,listeners,mem}}
async function run(){
 const {a,gains,mem,listeners}=host(),title=new Audio(),battle=new Audio(),se=new Audio();
 a.registerBgm("title",title,{managedVolume:true,volume:.5});a.registerBgm("battle",battle,{managedVolume:true,volume:.6});a.registerAudio(se,"se",{managedVolume:true,volume:.5});
 a.setBgmVolume(.4);a.setSeVolume(.2);assert.equal(gains[0].gain.value,.2);assert.equal(gains[1].gain.value,.24);assert.equal(gains[2].gain.value,.1);
 await a.setBgmScene("title");assert.equal(title.count,1);a.setBgmEnabled(false);await a.setBgmScene("battle");assert.equal(title.paused,true);assert.equal(battle.count,0);assert.equal(battle.muted,true);await battle.play();assert.equal(battle.count,0);
 a.setBgmEnabled(true);await a.playBgm("battle");assert.equal(battle.count,1);assert.equal(battle.muted,false);assert.equal(gains[1].gain.value,.24);a.setBgmVolume(0);assert.equal(gains[1].gain.value,0);assert.equal(battle.paused,false);
 a.setSeEnabled(false);assert.equal(se.muted,true);const bus=a.getSeDestination();assert.equal(bus.gain.value,0);a.setSeEnabled(true);assert.equal(bus.gain.value,.2);a.unregisterAudio(se);a.setSeVolume(.8);assert.equal(gains[2].gain.value,.1);
 assert.equal(host(mem).a.getBgmVolume(),0);assert.equal(host(mem).a.getSeVolume(),.8);listeners.storage({key:"valdia_audio_bgm_volume_v1",newValue:".7"});assert.equal(a.getBgmVolume(),.7);assert.equal(gains[0].gain.value,.35);
 a.pauseBgm();assert.equal(battle.paused,true);await a.resumeBgm();assert.equal(battle.count,2);
 const fallback=host(new Map(),false).a,b=new Audio();fallback.registerBgm("test",b,{managedVolume:true,volume:.5});fallback.setBgmVolume(.6);assert.equal(b.volume,.3);await fallback.playBgm("test",{volume:.8});assert.equal(b.volume,.48);
 const old=new Audio();fallback.registerBgm("legacy",old,{volume:.55});assert.equal(old.volume,.55);old.volume=.25;fallback.setBgmVolume(.1);assert.equal(old.volume,.25);console.log("audio manager PASS: managed gain, mute gate, persistence, fallback, legacy preservation, release, lifecycle");
}
run().catch(e=>{console.error(e);process.exitCode=1});
