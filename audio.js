(() => {
 'use strict';
 const KEY='wordcourt-audio-v1';let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
 let music=saved.muteVersion===3&&saved.music===true,effects=saved.muteVersion===3&&saved.effects===true;
 let ctx,musicGain,effectsGain,noiseBuffer,musicSource,started=false,lastBounce=0,error='',crowdSource;
 const listeners=new Set(),buffers=new Map(),loading=new Map(),effectNodes=new Set();
 const state=()=>({music,effects,started,error});
 const notify=()=>listeners.forEach(fn=>fn(state()));
 function changed(){try{localStorage.setItem(KEY,JSON.stringify({music,effects,muteVersion:3}));}catch{}notify();}
 function init(){
  if(ctx)return;const C=window.AudioContext||window.webkitAudioContext;if(!C){error='このブラウザでは音声を再生できません';notify();return;}
  ctx=new C();musicGain=ctx.createGain();effectsGain=ctx.createGain();musicGain.gain.value=.26;effectsGain.gain.value=effects?.6:0;musicGain.connect(ctx.destination);effectsGain.connect(ctx.destination);
  noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const data=noiseBuffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  ctx.addEventListener('statechange',()=>{started=ctx.state==='running';notify();});
 }
 async function load(name){
  if(buffers.has(name))return buffers.get(name);
  if(!loading.has(name))loading.set(name,(async()=>{
   const response=await fetch('assets/'+name+'.mp3');if(!response.ok)throw new Error('audio download');
   const buffer=await ctx.decodeAudioData(await response.arrayBuffer());buffers.set(name,buffer);return buffer;
  })().finally(()=>loading.delete(name)));
  return loading.get(name);
 }
 function track(source){effectNodes.add(source);source.onended=()=>{effectNodes.delete(source);source.disconnect();};}
 function tone(freq,time,duration,gain,type='sine',endFreq){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,time);if(endFreq)o.frequency.exponentialRampToValueAtTime(endFreq,time+duration);
  g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(Math.max(.001,gain),time+.006);g.gain.exponentialRampToValueAtTime(.0001,time+duration);o.connect(g);g.connect(effectsGain);track(o);o.start(time);o.stop(time+duration+.02);
 }
 function noise(time,duration,gain,freq){
  const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=noiseBuffer;f.type='highpass';f.frequency.value=freq;g.gain.setValueAtTime(gain,time);g.gain.exponentialRampToValueAtTime(.0001,time+duration);n.connect(f);f.connect(g);g.connect(effectsGain);track(n);n.start(time);n.stop(time+duration+.02);
 }
 function stopMusic(){if(musicSource){musicSource.stop();musicSource.disconnect();musicSource=null;}}
 function stopEffects(){for(const n of effectNodes){try{n.stop();}catch{}}effectNodes.clear();crowdSource=null;}
 function runMusic(){
  if(musicSource||!music||!buffers.has('arena-beat')||ctx?.state!=='running'||document.hidden)return;
  musicGain.gain.cancelScheduledValues(ctx.currentTime);musicGain.gain.setValueAtTime(.26,ctx.currentTime);
  musicSource=ctx.createBufferSource();musicSource.buffer=buffers.get('arena-beat');musicSource.loop=true;musicSource.connect(musicGain);musicSource.start(ctx.currentTime);
 }
 async function unlock(){
  if((!music&&!effects)||document.hidden)return;
  try{init();if(!ctx)return;await ctx.resume();started=ctx.state==='running';
   await Promise.all([music?load('arena-beat'):null,effects?load('crowd-rally'):null]);error='';runMusic();notify();
  }catch{error='音源を読み込めません。サウンドを入れ直してください';notify();}
 }
 function setMusic(value){music=!!value;if(!music)stopMusic();changed();if(music)return unlock();if(!effects)return ctx?.suspend().catch(()=>{});}
 function setEffects(value){effects=!!value;if(effectsGain)effectsGain.gain.value=effects?.6:0;if(!effects)stopEffects();changed();if(effects)return unlock();if(!music)return ctx?.suspend().catch(()=>{});}
 function cheer(win=false){
  if(!effects||!ctx||ctx.state!=='running'||document.hidden||!buffers.has('crowd-rally'))return;
  if(crowdSource){try{crowdSource.stop();}catch{}}
  const t=ctx.currentTime,buffer=buffers.get('crowd-rally'),duration=Math.min(2,buffer.duration),n=ctx.createBufferSource(),g=ctx.createGain();
  n.buffer=buffer;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(1.5,t+.06);g.gain.setValueAtTime(1.5,t+duration-.22);g.gain.linearRampToValueAtTime(.001,t+duration);n.connect(g);g.connect(effectsGain);track(n);crowdSource=n;n.start(t,0,duration);
  musicGain.gain.cancelScheduledValues(t);musicGain.gain.setValueAtTime(.065,t);musicGain.gain.setValueAtTime(.065,t+duration-.15);musicGain.gain.linearRampToValueAtTime(.26,t+duration+.2);
 }
 function play(kind){
  if(!effects||!ctx||ctx.state!=='running'||document.hidden)return;const t=ctx.currentTime;
  if(kind==='bounce'){if(t-lastBounce<.1)return;lastBounce=t;tone(145,t,.1,.22,'sine',48);noise(t,.025,.04,1500);}
  else if(kind==='select')tone(540,t,.055,.07,'triangle',340);
  else if(kind==='undo')tone(340,t,.055,.06,'triangle',260);
  else if(kind==='wrong'){tone(190,t,.09,.09,'triangle');tone(155,t+.1,.1,.06,'triangle');}
  else if(kind==='correct')cheer();
  else if(kind==='win')cheer(true);
  else if(kind==='shuffle')noise(t,.18,.06,1800);
  else if(kind==='hint'){tone(784,t,.15,.07);tone(1047,t+.12,.2,.07);}
 }
 async function previewCheer(){await unlock();cheer();}
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')unlock();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopMusic();stopEffects();ctx?.suspend().catch(()=>{});}else if(ctx)unlock();});
 window.addEventListener('pagehide',()=>{stopMusic();stopEffects();ctx?.suspend().catch(()=>{});});
 window.CourtAudio={play,unlock,setMusic,setEffects,previewCheer,state,subscribe(fn){listeners.add(fn);fn(state());}};
})();

