(() => {
 'use strict';
 const $=id=>document.getElementById(id),KEY='wordcourt-v1';
 let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
 const game=new WordCourt(window.WORDCOURT_LEVELS,saved);
 const sound=window.CourtAudio;let stagePage=0;const PAGE_SIZE=50;
 let bodyWidth=0,bodyHeight=0,balls=[],lastFrame=0,locked=false,toastTimer,actionTimer,stageEpoch=0,activeDialog=null,restoreFocus=null;
 let reduceMotion=saved.reduceMotion??matchMedia('(prefers-reduced-motion: reduce)').matches;
 let hasStarted=!!saved.started,shootIntroSeen=Boolean(saved.shootIntroSeen);
 const ballImage='assets/ball.png';
 const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
 function persist(){try{localStorage.setItem(KEY,JSON.stringify({...game.serialize(),started:hasStarted,shootIntroSeen,reduceMotion}));}catch{}}
 function setMotion(value){reduceMotion=value;$('reduce-motion').checked=value;document.body.classList.toggle('reduce-motion',value);persist();}
 function showDialog(id){
  if(activeDialog)$(activeDialog).close();
  restoreFocus=document.activeElement;activeDialog=id;$(id).showModal();
 }
 function closeDialog(){if(activeDialog){$(activeDialog).close();activeDialog=null;restoreFocus?.focus?.();lastFrame=0;}}
 document.querySelectorAll('dialog').forEach(d=>{
  d.addEventListener('cancel',e=>{if(d.id==='win-dialog'){e.preventDefault();return;}if(d.id==='intro-dialog'){hasStarted=true;shootIntroSeen=true;persist();}activeDialog=null;lastFrame=0;});
  d.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{if(d.id==='intro-dialog'){hasStarted=true;shootIntroSeen=true;persist();}closeDialog();});
 });
 function stageLabel(){return game.level.difficulty+' / 全'+game.levels.length+'問';}
 function renderAnswers(){
  const container=$('answers');container.replaceChildren();
  game.level.words.forEach((word,index)=>{
   const row=document.createElement('div');row.dataset.answer=index;row.style.setProperty('--letters',word.answer.length);row.className='answer'+(word.answer.length>6?' wide':'')+(game.found.has(index)?' found':'');
   row.setAttribute('aria-label',game.found.has(index)?'正解：'+word.answer:(index+1)+'問目、'+word.answer.length+'文字');
   const number=document.createElement('span');number.className='answer-number';number.textContent=String(index+1).padStart(2,'0');row.append(number);
   const slots=document.createElement('div');slots.className='answer-slots';
   Array.from(word.answer).forEach(char=>{const cell=document.createElement('span');cell.className='slot';cell.textContent=game.found.has(index)?char:'';slots.append(cell);});
   row.append(slots);
   if(game.found.has(index)){const check=document.createElementNS('http://www.w3.org/2000/svg','svg');check.classList.add('answer-check');check.innerHTML='<use href="#i-check"/>';row.append(check);}
   container.append(row);
  });
  $('word-progress').innerHTML=game.found.size+'<span>/ '+game.level.words.length+' 正解</span>';
 }
 function renderSelection(){
  const target=$('selection');target.replaceChildren();target.classList.toggle('active',game.selected.length>0);
  if(!game.selected.length)target.textContent='ボールを順にタップ';
  else game.selected.forEach(id=>{const piece=document.createElement('span');piece.className='syllable';piece.textContent=game.tokens.find(t=>t.id===id).text;target.append(piece);});
  $('undo').disabled=!game.selected.length||locked;$('submit').disabled=!game.selected.length||locked;
  for(const ball of balls){const at=game.selected.indexOf(ball.id);ball.el.classList.toggle('selected',at>=0);ball.el.setAttribute('aria-pressed',String(at>=0));let order=ball.el.querySelector('.ball-order');if(at>=0){if(!order){order=document.createElement('b');order.className='ball-order';ball.el.append(order);}order.textContent=at+1;}else order?.remove();}
 }
 function toast(message,sub='',error=false){
  clearTimeout(toastTimer);const t=$('toast');t.replaceChildren();const strong=document.createElement('strong');strong.textContent=message;t.append(strong);
  if(sub){const small=document.createElement('small');small.textContent=sub;t.append(small);}t.classList.toggle('error',error);t.classList.add('show');toastTimer=setTimeout(()=>t.classList.remove('show'),error?1900:1350);
 }
 function burst(x,y,large=false){
  if(reduceMotion)return;
  const area=$('particles');const count=large?36:18;
  for(let i=0;i<count;i++){
   const p=document.createElement('i');p.className='particle';const a=Math.random()*Math.PI*2,dist=large?90+Math.random()*160:30+Math.random()*85;
   p.style.cssText='--x:'+x+'px;--y:'+y+'px;--dx:'+Math.cos(a)*dist+'px;--dy:'+(Math.sin(a)*dist+60)+'px;--r:'+(Math.random()*480-240)+'deg;--c:'+['#e9672c','#fff8da','#9a734b','#6d8c6a'][i%4];
   area.append(p);setTimeout(()=>p.remove(),1200);
  }
 }
 function handleBall(ball){
  if(locked||activeDialog||game.won||balls.some(b=>b.dropping))return;
  game.select(ball.id);sound.play('select');renderSelection();
 }
 function shoot(){
  if(locked||activeDialog||game.won)return;
  const result=game.submit();
  if(result.type==='invalid'){
   sound.play('wrong');$('selection').classList.remove('shake');void $('selection').offsetWidth;$('selection').classList.add('shake');
   toast(result.reason==='fragments'?'別の組み合わせを探そう':'もう一度、考えよう','取り消しボタンで文字を戻せます',true);return;
  }
  if(result.type==='correct'){
   locked=true;
   const first=balls.find(b=>b.id===result.used[0]);
   const source=first?.el.getBoundingClientRect();
   const shotDuration=window.CourtShot.play(source?{x:source.left+source.width/2,y:source.top+source.height/2,size:source.width}:null,reduceMotion,()=>{
    if(!result.won)sound.play('correct');
    toast(game.found.size>1?'連続ナイスシュート！':'ナイスシュート！',game.level.words[result.wordIndex].answer+(result.reward?'　＋100':''));
   });
   for(const id of result.used){const b=balls.find(b=>b.id===id);if(b){b.exiting=true;b.el.disabled=true;b.el.classList.add('exiting');}}
   const epoch=stageEpoch;
   setTimeout(()=>{if(epoch!==stageEpoch)return;for(const b of balls.filter(b=>b.exiting))b.el.remove();balls=balls.filter(b=>!b.exiting);},370);
   $('score').textContent=game.score.toLocaleString('ja-JP');renderAnswers();
   persist();
   clearTimeout(actionTimer);actionTimer=setTimeout(()=>{if(epoch!==stageEpoch)return;locked=false;renderSelection();if(result.won)win();},shotDuration);
  }
  renderSelection();
 }
 function createBalls(drop=false){
  $('balls').replaceChildren();balls=[];
  const tokens=[...game.remaining];
  // Shuffle visual positions only; token identities and answer order remain unchanged.
  for(let i=tokens.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tokens[i],tokens[j]]=[tokens[j],tokens[i]];}
  const rect=$('court').getBoundingClientRect();bodyWidth=rect.width;bodyHeight=rect.height;
  const cols=tokens.length>9?4:tokens.length>4?3:2,rows=Math.ceil(tokens.length/cols);
  $('app').classList.toggle('dense-court',game.tokens.length>9);
  const diameter=Math.max(44,Math.min(112,bodyWidth/(cols+.55),(bodyHeight*(tokens.length>9?.94:.76)-20)/(rows+.25)));
  tokens.forEach((token,i)=>{
   const el=document.createElement('button');el.type='button';el.className='ball';el.setAttribute('aria-label',token.text+'のボール');el.setAttribute('aria-pressed','false');
   el.dataset.ball=token.id;el.style.width=el.style.height=diameter+'px';
   const image=document.createElement('img');image.src=ballImage;image.alt='';image.draggable=false;image.style.transform='rotate('+(Math.random()*10-5)+'deg)';el.append(image);
   const label=document.createElement('span');label.textContent=token.text;label.style.fontSize=Math.min(40,diameter*(token.text.length>2?.24:token.text.length>1?.34:.41))+'px';el.append(label);
   const row=Math.floor(i/cols),col=i%cols,rowCount=Math.min(cols,tokens.length-row*cols),spacing=diameter*1.09;
   const x=(bodyWidth-(rowCount-1)*spacing)/2+col*spacing;
   const y=bodyHeight-22-(rows-row-.5)*spacing;
   const dropping=drop===true&&!reduceMotion;
   const ball={...token,el,x,y:dropping?-diameter:y,homeX:x,homeY:y,r:diameter/2,vx:0,vy:0,delay:i*.045,dropping,bounces:0,exiting:false};
   el.onclick=()=>handleBall(ball);balls.push(ball);$('balls').append(el);
  });
  renderSelection();renderBalls();
 }
 function renderBalls(){for(const b of balls){b.el.style.transform='translate('+(b.x-b.r).toFixed(2)+'px,'+(b.y-b.r).toFixed(2)+'px) scale('+(b.exiting?.65:game.selected.includes(b.id)?1.045:1)+')';}}
 function physics(dt){
  for(const b of balls){
   if(b.exiting)continue;
   if(reduceMotion){b.x=b.homeX;b.y=b.homeY;b.vx=b.vy=0;b.dropping=false;continue;}
   if(b.dropping){
    if(b.delay>0){b.delay-=dt;continue;}
    b.vy+=1500*dt;b.y+=b.vy*dt;
    if(b.y>=b.homeY){b.y=b.homeY;sound.play('bounce');b.bounces++;b.vy=-b.vy*.27;if(b.bounces>=3||Math.abs(b.vy)<35){b.dropping=false;b.vy=0;}}
    continue;
   }
   b.vx+=(b.homeX-b.x)*100*dt;b.vy+=(b.homeY-b.y)*100*dt;
   b.vx*=Math.exp(-13*dt);b.vy*=Math.exp(-13*dt);b.x+=b.vx*dt;b.y+=b.vy*dt;
   if(Math.abs(b.homeX-b.x)+Math.abs(b.homeY-b.y)<.1){b.x=b.homeX;b.y=b.homeY;b.vx=b.vy=0;}
  }
 }
 function frame(t){const dt=Math.min(.025,Math.max(0,(t-lastFrame)/1000));lastFrame=t;if(!document.hidden&&!activeDialog){physics(dt);renderBalls();}requestAnimationFrame(frame);}
 function loadStage(index){
  if(!game.load(index))return;
  stageEpoch++;window.CourtShot.cancel();clearTimeout(actionTimer);clearTimeout(toastTimer);locked=false;$('toast').classList.remove('show');$('particles').replaceChildren();
  $('stage-number').textContent=String(index+1).padStart(2,'0');$('theme').textContent=game.level.theme;$('chapter').textContent=stageLabel();$('score').textContent=game.score.toLocaleString('ja-JP');
  document.querySelector('.court-mark').textContent=String(index+1).padStart(2,'0');$('app').classList.toggle('dense-court',game.tokens.length>9);renderAnswers();requestAnimationFrame(()=>createBalls(true));persist();
 }
 let confettiTimer;
 function celebrateClear(){
  const area=$('win-confetti');clearTimeout(confettiTimer);area.replaceChildren();
  if(reduceMotion)return;
  const colors=['#e51c3c','#e5bd61','#fff5d9'];
  for(let i=0;i<140;i++){
   const piece=document.createElement('i');piece.className='clear-confetti';
   const drift=(Math.random()-.5)*460;
   piece.style.cssText='--left:'+(45+Math.random()*10)+'%;--drift:'+drift+'px;--launch:'+drift*.82+'px;--rise:'+(-90-Math.random()*170)+'px;--spin:'+(Math.random()*1000-500)+'deg;--delay:'+(Math.random()*.14)+'s;--duration:'+(1.8+Math.random()*.7)+'s;--color:'+colors[i%3];
   area.append(piece);
  }
  confettiTimer=setTimeout(()=>area.replaceChildren(),2800);
 }
 function win(){
  sound.play('win');
  $('earned-score').textContent=game.earned?'+'+game.earned:'クリア済み';$('earned-score').style.fontSize=game.earned?'':'22px';
  $('win-words').replaceChildren();game.level.words.forEach(word=>{const tag=document.createElement('span');tag.textContent=word.answer;$('win-words').append(tag);});
  const all=game.completed.size===game.levels.length,last=game.stage===game.levels.length-1;
  $('win-title').textContent=all?'全ステージクリア！':'ステージクリア';$('win-eyebrow').textContent=all?'あなたはワードチャンピオン。':'ナイスプレー！';
  $('win-next').textContent=last?'すべてのコートに挑戦してみよう。':'次のコート：'+game.levels[game.stage+1].theme;
  $('next').innerHTML=(last?'ステージ一覧へ':'次のステージへ')+icon('arrow');
  showDialog('win-dialog');celebrateClear();persist();
 }
 function renderStagePage(){
  const list=$('stage-list');list.replaceChildren();const start=stagePage*PAGE_SIZE;
  game.levels.slice(start,start+PAGE_SIZE).forEach((level,offset)=>{const i=start+offset,b=document.createElement('button');b.className='stage-tile'+(game.completed.has(i)?' done':'')+(i===game.stage?' current':'');b.textContent=String(i+1);b.setAttribute('aria-label','第'+(i+1)+'ステージ '+level.theme);b.onclick=()=>{closeDialog();loadStage(i);};list.append(b);});
  $('stage-page').value=String(stagePage);$('page-prev').disabled=stagePage===0;$('page-next').disabled=(stagePage+1)*PAGE_SIZE>=game.levels.length;
 }
 function showStages(){stagePage=Math.floor(game.stage/PAGE_SIZE);renderStagePage();showDialog('stages-dialog');}
 for(let start=0;start<game.levels.length;start+=PAGE_SIZE){const o=document.createElement('option');o.value=String(start/PAGE_SIZE);o.textContent=(start+1)+'〜'+Math.min(start+PAGE_SIZE,game.levels.length)+'問';$('stage-page').append(o);}
 $('stage-page').onchange=e=>{stagePage=Number(e.target.value);renderStagePage();};
 $('page-prev').onclick=()=>{if(stagePage>0){stagePage--;renderStagePage();}};$('page-next').onclick=()=>{if((stagePage+1)*PAGE_SIZE<game.levels.length){stagePage++;renderStagePage();}};
 $('submit').onclick=shoot;
 $('cheer-test').onclick=async()=>{await sound.setEffects(true);await sound.previewCheer();};
 $('music-toggle').onchange=e=>sound.setMusic(e.target.checked);$('effects-toggle').onchange=e=>sound.setEffects(e.target.checked);
 $('sound-toggle').onclick=()=>{const s=sound.state(),on=!s.music&&!s.effects;sound.setMusic(on);sound.setEffects(on);};
 sound.subscribe(s=>{$('music-toggle').checked=s.music;$('effects-toggle').checked=s.effects;$('sound-toggle').textContent=s.music||s.effects?'サウンドON':'サウンドOFF';$('sound-toggle').setAttribute('aria-pressed',String(s.music||s.effects));$('sound-status').textContent=s.error?s.error:!s.music&&!s.effects?'サウンドOFF':s.started?'サウンド再生中':'タップでサウンド開始';});
 $('menu').onclick=()=>{$('completed-total').textContent=game.completed.size;$('words-total').textContent=game.awarded.size;showDialog('menu-dialog');};
 $('stage-button').onclick=showStages;$('choose-stage').onclick=showStages;$('win-stages').onclick=showStages;
 $('howto').onclick=()=>showDialog('intro-dialog');$('start').onclick=()=>{hasStarted=true;shootIntroSeen=true;closeDialog();persist();};
 $('next').onclick=()=>{if(game.stage===game.levels.length-1){showStages();return;}closeDialog();loadStage(game.stage+1);};
 $('undo').onclick=()=>{if(locked)return;game.undo();sound.play('undo');renderSelection();};
 $('shuffle').onclick=()=>{if(locked||game.won)return;sound.play('shuffle');game.clear();createBalls();if(!reduceMotion)balls.forEach(b=>{b.y=Math.max(b.r+50,b.y-70);b.vy=80;b.vx=(Math.random()-.5)*130;});toast('コートをリフレッシュ','ボールの並びを変えました');};
 $('reduce-motion').onchange=e=>setMotion(e.target.checked);
 document.addEventListener('visibilitychange',()=>{lastFrame=0;if(document.hidden)persist();});window.addEventListener('pagehide',persist);
 let resizeTimer;
 new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{const r=$('court').getBoundingClientRect();if(Math.abs(r.width-bodyWidth)>2||Math.abs(r.height-bodyHeight)>2){if(locked)return;createBalls();}},80);}).observe($('court'));

/* ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 * GameBull hooks. vite.gamebull.config.ts inserts this file inside their game.js function, right before their start-up
 * statements (setMotion(reduceMotion); render the saved stage; drop the balls; their how-to on a first visit), because
 * their state (game, balls, locked, activeDialog) is not reachable from outside it. Their function declarations are
 * mutable bindings, so wrapping one here is seen by every caller that looks the name up when it runs (playbook
 * section 22). Their game.js file itself is never edited.
 *
 * Stage Mode (gb/wc-host.js = the API):
 *  - which stage is on their court is GameBull's: the server's next stage (highestCleared + 1), or the stage of an
 *    attempt still running (a reload); their stage list offers the stages GameBull allows (cleared ones only when the
 *    admin allows free replays) and shows the others with their own disabled tile;
 *  - a stage starts with GameBull's start panel on their court (their 「プレーをはじめる」, what it costs, their
 *    「ステージを選ぶ」): POST /play/plays (1 Life for the next stage); their balls drop when GameBull accepts;
 *  - their stage clear (all words found, their win()) is reported with POST /play/stage-clears, one line on their
 *    clear dialog; their 「次のステージへ」 waits for the report;
 *  - their game has no time limit and no failure; GameBull's time per attempt is shown only in its last 10 minutes.
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const wcApi = window.WCGB;
const wcEnv = window.WC_GB || {};
const wcLog = (...a) => console.log('[WC-GB]', ...a);
const WC_TOTAL = game.levels.length; // 1000 (checked at build time)
const wcAppEl = $('app');

/* ── GameBull's styles, after theirs (their own classes do the look: .sheet, .eyebrow, .big-primary, .text-button) ── */
{
  const css = document.createElement('style');
  css.id = 'wcgb-style';
  css.textContent = `
html,body{overflow:hidden;touch-action:pan-x pan-y}
#app.wcgb-gated #balls{visibility:hidden}
#wcgb-gate{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:5;margin:0;width:min(calc(100% - 40px),330px);max-height:none;
  overflow:visible;padding:20px 22px 14px;text-align:center}
#wcgb-gate[hidden]{display:none}
#wcgb-gate .eyebrow{font-size:12px;margin:0 0 12px}
#wcgb-gate .wcgb-cost{margin:10px 0 0;font-size:12px;font-weight:700;color:#ffcf8a;line-height:1.5}
#wcgb-gate .text-button{margin:8px 0 0;font-size:13px;min-height:32px}
.wcgb-line{margin:-6px 0 14px;font-size:12px;font-weight:700;line-height:1.6;color:#ffcf8a;text-align:center;white-space:pre-line}
.wcgb-line.wcgb-warn{color:#ff9a8f}
.stages-sheet .wcgb-line{margin:-6px 0 12px;text-align:left}
.answer-panel{position:relative}
#wcgb-time{position:absolute;right:10px;top:8px;z-index:3;padding:1px 7px;border:1px solid #edac56;border-radius:9px;background:linear-gradient(#25221ef5,#080808f5);
  color:#ffc568;font:700 10px/1.5 Arial,sans-serif;white-space:nowrap;pointer-events:none}
#wcgb-time.wcgb-warn{color:#ff9a8f;border-color:#ff9a8f}
#wcgb-time[hidden]{display:none}
.wcgb-sheet{text-align:center}
.wcgb-sheet h2{font-size:22px;margin:0 0 8px}
.wcgb-sheet .dialog-copy{font-size:14px;line-height:1.75;margin:10px 0 18px;white-space:pre-line}
.wcgb-sheet img{display:block;max-width:100%;max-height:200px;margin:6px auto 14px;border-radius:12px}
.wcgb-sheet .text-button{display:block;margin:14px auto 0;font-size:14px;min-height:32px}
#wcgb-busy{margin:auto;padding:0;border:0;background:transparent;box-shadow:none;outline:none}
#wcgb-busy::backdrop{background:transparent}
#wcgb-busy.wcgb-dim::backdrop{background:#0008}
#wcgb-busy .wcgb-busy-text{display:none;padding:14px 24px;border-radius:12px;background:linear-gradient(#25221ef5,#080808f5);border:1px solid #edac56;color:#fff8e4;
  font-size:14px;font-weight:700}
#wcgb-busy.wcgb-dim .wcgb-busy-text{display:block}
`;
  document.head.appendChild(css);
}

/* ── no zoom (trap W7): their sheets still scroll by touch when their content is taller than the sheet ── */
{
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) stop(e); }, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) stop(e); }, { passive: false });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) stop(e); });
  document.addEventListener('dblclick', stop, { passive: false });
}

/* ── GameBull messages: a <dialog> in their sheet look, above their own dialogs (the top layer keeps the newest on top) ── */
const wcText = (t, cls = 'dialog-copy') => { const p = document.createElement('p'); p.className = cls; p.textContent = t; return p; };
const wcDialogsOpen = () => document.querySelectorAll('dialog.wcgb-sheet[open]').length; // `open` drops at once; the close event comes later
function wcDialog(nodes, buttons) {
  const d = document.createElement('dialog');
  d.className = 'sheet wcgb-sheet';
  d.append(...nodes);
  for (const b of buttons) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = b.primary ? 'big-primary' : 'text-button';
    el.textContent = b.label;
    el.addEventListener('click', () => { d.close(); if (b.run) b.run(); });
    d.appendChild(el);
  }
  d.addEventListener('cancel', (e) => e.preventDefault()); // Esc: the player answers with a button
  d.addEventListener('close', () => { d.remove(); lastFrame = 0; });
  document.body.appendChild(d);
  d.showModal();
  return d;
}
// While a GameBull call runs: taps are held at once (an invisible modal), a line shows after 400 ms.
const wcBusyEl = document.createElement('dialog');
wcBusyEl.id = 'wcgb-busy';
wcBusyEl.innerHTML = '<div class="wcgb-busy-text">GameBullに接続しています…</div>';
wcBusyEl.addEventListener('cancel', (e) => e.preventDefault());
document.body.appendChild(wcBusyEl);
let wcBusy = false, wcBusyTimer = 0;
function wcBusyOn() {
  wcBusy = true;
  wcBusyEl.classList.remove('wcgb-dim');
  if (!wcBusyEl.open) wcBusyEl.showModal();
  clearTimeout(wcBusyTimer);
  wcBusyTimer = setTimeout(() => wcBusyEl.classList.add('wcgb-dim'), 400);
}
function wcBusyOff() {
  wcBusy = false;
  clearTimeout(wcBusyTimer);
  if (wcBusyEl.open) wcBusyEl.close();
  lastFrame = 0;
}
function wcCloseToApp(to) {
  if (window.parent === window) return false;
  const m = { type: 'gamebull:close' };
  if (to) m.to = to;
  window.parent.postMessage(m, location.origin); // the loading page relays it to the app (trap W18)
  wcLog('gamebull:close sent to the loading page' + (to ? ' (to ' + to + ')' : '') + '.');
  return true;
}
const wcFmt = (ms) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ── progress: the server's. Their completed stages (the ✓ in their list, their menu's クリアしたステージ, their +200
 * once per stage) = stages 1..highestCleared; their score and found words stay as this browser saved them. ── */
const wcMode = () => (wcApi.context && wcApi.context.stageMode) || null;
function wcSync() {
  const m = wcMode();
  if (!m) return;
  const h = Math.max(0, Math.min(m.highestCleared, WC_TOTAL));
  game.completed.clear();
  for (let i = 0; i < h; i++) game.completed.add(i);
  game.unlocked = Math.min(WC_TOTAL - 1, h);
}
window.addEventListener('wc-gb:context', wcSync);
// A stage GameBull lets this player start now (n counts from 1).
function wcPlayable(n) {
  const m = wcMode();
  if (!m || n < 1 || n > WC_TOTAL) return false;
  if (wcApi.attemptFor(n)) return true;
  if (m.nextStage !== null && n === m.nextStage) return true;
  return n <= m.highestCleared && !!m.freeReplays;
}

/* ── Stage Mode ── */
let wcAttempt = null;   // the attempt running on their court
let wcClear = null;     // { attempt, state: sending | ok | replay | late | failed, line, promise }
let wcInternal = false; // our own calls of their loadStage
let wcContextOk = false;

// Their loadStage(index) through GameBull's rules (their next button, their stage tiles).
const wcTheirLoad = loadStage;
function wcLoadTheirs(index) { wcInternal = true; try { wcTheirLoad(index); } finally { wcInternal = false; } }
loadStage = function (index) {
  if (wcInternal) return wcTheirLoad(index);
  wcGoTo(index + 1);
  return undefined;
};
async function wcGoTo(n) {
  if (wcBusy) return;
  if (wcClear && wcClear.promise) {
    // their 「次のステージへ」 (or a tile after a clear) waits for the clear report of the stage just played
    wcBusyOn();
    try { await wcClear.promise; } finally { wcBusyOff(); }
  }
  if (wcClear && wcClear.state === 'failed') { wcClearFailed(wcClear.attempt); return; }
  const running = wcApi.attemptFor(n);
  if (!running && !wcPlayable(n)) {
    const m = wcMode();
    wcLog(`Stage ${n}: not a stage GameBull offers now.`);
    let msg = !m ? 'GameBullのゲーム画面から開いてください。'
      : n <= m.highestCleared ? 'ステージ' + n + 'はクリア済みです。GameBullのステージモードでは、クリア済みのステージは遊べません。'
      : 'ステージ' + n + 'はまだ遊べません。前のステージをクリアすると遊べるようになります。';
    if (m && m.nextStage !== null) msg += '\n続きはステージ' + m.nextStage + 'です。';
    wcDialog([wcText(msg)], [{ label: 'OK', primary: true, run: wcIdleBoard }]);
    return;
  }
  if (wcAttempt && wcAttempt.stage !== n) {
    // Their stage list throws the found words of the stage on the court away: that attempt is over.
    if (!game.won) wcApi.left(wcAttempt.attemptId, 'stage ' + n + ' chosen');
    wcAttempt = null;
  }
  wcLoadTheirs(n - 1);
  if (running) { wcAttempt = running; wcGateOff(); wcLog(`Stage ${n}: attempt ${running.attemptId} still running, their stage reloaded (no Life).`); }
  else wcGateOn();
}
// No dead board (trap W20): their finished board (all words found) with none of their dialogs open has nothing to tap.
// When the player leaves it so (their stage list closed with ×, a refused 「次のステージへ」), the court moves to the
// stage GameBull offers next, with the start panel (the same stage when it was not recorded, e.g. a late clear).
function wcIdleBoard() {
  if (!game.won || wcAttempt || wcBusy || activeDialog || wcDialogsOpen()) return;
  const m = wcMode();
  if (!m) return;
  const n = m.nextStage !== null ? m.nextStage : game.stage + 1;
  wcLog(`Their finished board left idle: stage ${n}, start panel.`);
  if (n === game.stage + 1) { wcLoadTheirs(n - 1); wcGateOn(); } else wcGoTo(n);
}
$('stages-dialog').addEventListener('close', () => setTimeout(wcIdleBoard, 0));

/* ── the start panel on their court ── */
const wcGate = document.createElement('div');
wcGate.id = 'wcgb-gate';
wcGate.className = 'sheet';
wcGate.hidden = true;
$('court').appendChild(wcGate);
function wcGateOn() {
  wcAttempt = null;
  game.clear();
  renderSelection();
  wcAppEl.classList.add('wcgb-gated');
  wcGateRender();
}
function wcGateOff() {
  wcAppEl.classList.remove('wcgb-gated');
  wcGate.hidden = true;
  lastFrame = 0;
}
function wcGateRender() {
  if (!wcAppEl.classList.contains('wcgb-gated')) return;
  const n = game.stage + 1, m = wcMode();
  const eyebrow = wcText('第 ' + n + ' 問', 'eyebrow'); // their header and title above already show the stage and theme
  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'big-primary';
  start.textContent = 'プレーをはじめる'; // their own start button's words (their how-to)
  start.addEventListener('click', () => wcStart());
  let cost = '';
  if (m) {
    if (wcApi.attemptFor(n)) cost = '挑戦中・ライフは使いません';
    else if (m.nextStage === null || n < m.nextStage) cost = m.freeReplays ? 'クリア済み・ライフは使いません' : 'クリア済み';
    else cost = 'ライフを1つ使います（残り ' + wcApi.lives + '）';
  }
  const list = document.createElement('button');
  list.type = 'button';
  list.className = 'text-button';
  list.textContent = 'ステージを選ぶ'; // their menu's words
  list.addEventListener('click', () => showStages());
  wcGate.replaceChildren(eyebrow, start, wcText(cost, 'wcgb-cost'), list);
  wcGate.hidden = false;
}
window.addEventListener('wc-gb:context', wcGateRender);

async function wcStart() {
  if (wcBusy) return;
  const n = game.stage + 1;
  const reuse = wcApi.attemptFor(n);
  wcBusyOn();
  let a;
  try {
    if (wcClear && wcClear.promise) await wcClear.promise;
    a = await wcApi.begin(n);
  } catch (e) {
    wcBusyOff();
    wcLog(`Stage ${n} not started: ${e.code || e.message}.`);
    wcDialog([wcText(e.message)], [{ label: 'OK', primary: true }]);
    wcGateRender();
    return;
  }
  wcBusyOff();
  wcClear = null;
  // A new attempt starts their stage afresh (their loadStage: no words found, balls dropped); a running one goes on.
  if (!reuse) wcLoadTheirs(n - 1);
  wcAttempt = a;
  wcGateOff();
  wcLog(`Stage ${n}: their court is open (attempt ${a.attemptId}, ${a.kind}${reuse ? ', still running' : ''}).`);
}

// Nothing to tap on their court without an attempt (the start panel covers it; these are the safety net).
const wcTheirBall = handleBall;
handleBall = function (ball) { if (!wcAttempt) return undefined; return wcTheirBall(ball); };
document.addEventListener('click', (e) => {
  const t = e.target instanceof Element ? e.target.closest('#shuffle, #submit, #undo') : null;
  if (t && !wcAttempt && !game.won) { e.stopPropagation(); e.preventDefault(); }
}, true);

// Their 「シュート」: when it completes the stage (their model says won), the clear is reported at once; their own
// shot, cheer and clear dialog follow as delivered.
const wcTheirShoot = shoot;
shoot = function () {
  const a = wcAttempt, was = game.won;
  const r = wcTheirShoot();
  if (a && !was && game.won) {
    wcAttempt = null;
    wcLog(`Stage ${a.stage}: all ${game.level.words.length} words found (${game.level.words.map((w) => w.answer).join(', ')}).`);
    wcSendClear(a);
  }
  return r;
};
$('submit').onclick = shoot; // their button kept the original function

// Their clear dialog: one GameBull line above their 「次のステージへ」.
// GameBull messages about a clear (late, reward, report lost) open only once their clear dialog is up: their win() comes
// after their shot (up to 1.45 s), and a dialog opened later sits on top of an earlier one (the top layer).
let wcWinWaiters = [];
function wcAfterWin(fn) {
  if (!game.won || $('win-dialog').open) { fn(); return; }
  wcWinWaiters.push(fn);
  setTimeout(() => { const i = wcWinWaiters.indexOf(fn); if (i >= 0) { wcWinWaiters.splice(i, 1); fn(); } }, 4000); // their dialog never came
}
const wcTheirWin = win;
win = function () {
  wcTheirWin();
  wcWinLine();
  const w = wcWinWaiters; wcWinWaiters = [];
  for (const fn of w) fn();
};
function wcWinLine() {
  const d = $('win-dialog');
  if (!d || !d.open || !wcClear) return;
  let el = $('wcgb-win-line');
  if (!el) { el = wcText('', 'wcgb-line'); el.id = 'wcgb-win-line'; d.insertBefore(el, $('next')); }
  el.textContent = wcClear.line;
  el.classList.toggle('wcgb-warn', wcClear.state === 'failed' || wcClear.state === 'late');
}
function wcSendClear(a) {
  const r = { attempt: a, state: 'sending', line: 'GameBullに記録しています…', promise: null };
  wcClear = r;
  r.promise = (async () => {
    const res = await wcApi.completeStage(a.attemptId);
    r.promise = null;
    if (res.ok) {
      const d = res.result;
      if (d.status === 'CLEARED' || d.status === 'ALREADY_CLEARED') { r.state = 'ok'; r.line = 'GameBullに記録しました（' + d.highestCleared + ' / ' + WC_TOTAL + '）'; }
      else if (d.status === 'REPLAY') { r.state = 'replay'; r.line = '再挑戦のクリア（GameBullの記録は変わりません）'; }
      else {
        r.state = 'late';
        r.line = '制限時間切れのため記録されませんでした';
        wcAfterWin(() => wcDialog([wcText('制限時間切れのため、このクリアは記録されませんでした。\nもう一度挑戦すると、ライフを1つ使います。')], [
          { label: 'もう一度挑戦する', primary: true, run: () => { closeDialog(); wcLoadTheirs(a.stage - 1); wcGateOn(); wcStart(); } },
          { label: '閉じる' }]));
      }
      wcSync();
      if (d.reward) wcAfterWin(() => wcShowReward(d.reward));
    } else if (res.final) {
      r.state = 'late';
      r.line = res.message;
    } else {
      r.state = 'failed';
      r.line = 'クリア記録を送信できませんでした';
      wcAfterWin(() => { if (r.state === 'failed') wcClearFailed(a, res.message); });
    }
    if (wcClear === r) wcWinLine();
  })();
  wcWinLine();
}
function wcClearFailed(a, message) {
  wcDialog([wcText('クリア記録をGameBullに送信できませんでした。\n' + (message || '通信を確認して、もう一度お試しください。'))], [
    { label: 'クリア記録を再送信', primary: true, run: () => wcSendClear(a) },
    { label: '閉じる' }]);
}

// Their stage list: the stages GameBull does not offer now get their own disabled tile, and one line says why.
const wcTheirStagePage = renderStagePage;
renderStagePage = function () {
  wcTheirStagePage();
  const m = wcMode();
  if (!m) return;
  for (const b of $('stage-list').querySelectorAll('.stage-tile')) {
    const n = Number(b.textContent);
    if (Number.isInteger(n) && !wcPlayable(n)) b.disabled = true;
  }
  let el = $('wcgb-stages-line');
  if (!el) { el = wcText('', 'wcgb-line'); el.id = 'wcgb-stages-line'; $('stage-list').before(el); }
  const running = wcAttempt && !game.won;
  el.classList.toggle('wcgb-warn', !!running);
  el.textContent = running
    ? '別のステージを選ぶと、この挑戦は終わります。次の開始でライフを1つ使います（残りライフ ' + wcApi.lives + '）。'
    : 'GameBullのステージモード：クリア ' + m.highestCleared + ' / ' + WC_TOTAL + '・ライフ ' + wcApi.lives +
      (m.nextStage === null ? '' : '\n次のステージ（' + m.nextStage + '）まで選べます' + (m.freeReplays ? '' : '（クリア済みは選べません）'));
};

/* ── GameBull's time per attempt: their game has none. Shown only in its last 10 minutes, on their answer panel. ── */
const wcTime = document.createElement('span');
wcTime.id = 'wcgb-time';
wcTime.hidden = true;
document.querySelector('.answer-panel').appendChild(wcTime);
function wcTimeUp(a) {
  wcApi.timeUp(a.attemptId);
  wcLog(`Stage ${a.stage}: attempt time limit reached.`);
  wcGateOn();
  wcDialog([wcText('制限時間になりました。\nもう一度挑戦すると、ライフを1つ使います。')], [
    { label: 'もう一度挑戦する', primary: true, run: () => wcStart() },
    { label: '閉じる' }]);
}
setInterval(() => {
  const a = wcAttempt;
  if (!a || game.won) { wcTime.hidden = true; return; }
  const left = wcApi.remainingMs(a.attemptId);
  if (left <= 0) { wcTime.hidden = true; if (!locked) wcTimeUp(a); return; }
  wcTime.hidden = left > 600000;
  wcTime.classList.toggle('wcgb-warn', left <= 60000);
  wcTime.textContent = '残り ' + wcFmt(left);
}, 250);

/* ── stage 1000: the all-clear reward from the server ── */
const wcSafeUrl = (v) => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u : null; } catch { return null; } };
function wcShowReward(reward) {
  wcLog('All-clear reward: ' + reward.status + '.');
  if (reward.status === 'NONE_CONFIGURED') return;
  const text = { ISSUED: 'ギフト券が発行され、GameBullのクーポン一覧に入りました。', ALREADY_CLAIMED: 'この店舗の特典はすでに受け取り済みです。',
    OUT_OF_STOCK: '特典は一時的に在庫切れです。後でGameBullアプリのゲーム画面から受け取れます。' }[reward.status] || '特典の状態はGameBullでご確認ください。';
  const h = document.createElement('h2');
  h.textContent = reward.title || '全ステージ達成特典';
  const nodes = [wcText('全' + WC_TOTAL + 'ステージ達成、おめでとうございます！', 'eyebrow'), h, wcText(text)];
  if (reward.benefit) nodes.push(wcText(reward.benefit));
  const img = wcSafeUrl(reward.imageUrl);
  if (img) { const im = new Image(); im.alt = reward.title || '全ステージ達成特典'; im.referrerPolicy = 'no-referrer'; im.src = img.href; nodes.push(im); }
  const buttons = [];
  const redeem = reward.status === 'ISSUED' && wcSafeUrl(reward.redeemUrl);
  if (redeem) buttons.push({ label: 'GameBullでギフト券を開く', primary: true, run: () => {
    // Inside the app the frame has no allow-popups: close the game and let the app open the coupon. Outside it, the link.
    const m = /^\/coupons\/[^/?#]+$/.exec(redeem.pathname);
    if (wcApi.embedded && wcCloseToApp(m ? m[0] : undefined)) return;
    const l = document.createElement('a'); l.href = redeem.href; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.click();
  } });
  buttons.push({ label: '閉じる', primary: !redeem });
  wcDialog(nodes, buttons);
}

/* ── sound: their サウンド button (and their menu's BGM / 効果音) is the only switch. GameBull starts it ON until the
 * player turns it off (gb/wc-host.js writes their own setting before their audio.js reads it; trap W6, Yakitori build 3).
 * Their audio starts on every tap (their own pointerdown listener), so a stage that opens after a server call still gets
 * its sound on the next tap (trap W1); iPhone also needs the audio session set to playback (trap W2). ── */
document.addEventListener('pointerdown', () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* n/a */ } }, { capture: true, once: true });

/* ── start-up: nothing playable until GameBull answers; GameBull's stage and their pictures behind the loading page ── */
wcAppEl.classList.add('wcgb-gated');
{
  const toLoader = (p) => { try { if (window.parent.gbLoaderProgress) window.parent.gbLoaderProgress(p); } catch { /* not in our frame */ } };
  let signalled = false, pageReady = false, contextDone = false;
  const done = () => {
    if (signalled) return;
    signalled = true;
    toLoader(1);
    try { if (window.parent.gbLoaderDone) window.parent.gbLoaderDone(); } catch { /* not in our frame */ }
  };
  const maybeDone = () => { if (pageReady && contextDone) done(); };
  setTimeout(done, 20000); // never keep the loading page up on an answer that will not come
  toLoader(0.02);
  // Their pictures (arena, ball, logo) and, when sound is on, their two sounds (their audio.js fetches the same URLs, so
  // its first tap plays from the cache).
  const files = ['assets/arena.png', 'assets/ball.png', 'assets/rebnise-logo.png'];
  try { const s = JSON.parse(localStorage.getItem('wordcourt-audio-v1') || 'null'); if (s && s.muteVersion === 3 && (s.music || s.effects)) files.push('assets/arena-beat.mp3', 'assets/crowd-rally.mp3'); } catch { /* private mode */ }
  let loaded = 0;
  Promise.all(files.map((f) => fetch(f).then((r) => r.blob()).catch(() => wcLog('Not loaded: ' + f))
    .finally(() => { loaded++; toLoader(0.05 + 0.9 * loaded / files.length); })))
    .then(() => { if (document.readyState === 'complete') return null; return new Promise((r) => addEventListener('load', r, { once: true })); })
    .then(() => { pageReady = true; maybeDone(); });
  wcApi.check()
    .then((c) => {
      const m = c.stageMode;
      wcContextOk = true;
      wcSync();
      // Their court shows GameBull's stage: an attempt still running here (reload), else the server's next stage, else
      // (all cleared) the stage their page had.
      const running = wcApi.current();
      const n = running ? running.stage : m.nextStage !== null ? m.nextStage : game.stage + 1;
      if (n !== game.stage + 1 || (!running && game.found.size)) wcLoadTheirs(n - 1);
      if (running) { wcAttempt = running; wcGateOff(); } else wcGateOn();
      persist();
      wcLog(`Progress ${m.highestCleared} / ${WC_TOTAL}, ${wcApi.lives} Lives; their court: stage ${n}` +
        (running ? ` (attempt ${running.attemptId} still running, ${Math.round(wcApi.remainingMs(running.attemptId) / 1000)} s left).` : ', start panel.'));
      return wcApi.settlePendingClears().catch(() => { /* sent again before the next start */ });
    })
    .catch((e) => {
      wcLog('Start-up message: ' + e.message);
      wcGateOn();
      if (e.code === 'network') { wcDialog([wcText(e.message)], [{ label: 'もう一度', primary: true, run: () => location.reload() }]); return; }
      const buttons = wcApi.embedded ? [{ label: 'GameBullに戻る', primary: true, run: () => wcCloseToApp() }, { label: '閉じる' }] : [{ label: 'OK', primary: true }];
      wcDialog([wcText(e.message)], buttons);
    })
    .finally(() => { contextDone = true; maybeDone(); });
}

/* ── localhost build only: test handles. word() finds the next word with their own handleBall and shoot (what a tap on
 * each ball and on シュート does). ── */
if (wcEnv.dev) {
  window.WCDev = {
    info() {
      return {
        stage: game.stage + 1, won: game.won, found: game.found.size, words: game.level.words.length, completed: game.completed.size, score: game.score,
        gated: wcAppEl.classList.contains('wcgb-gated'), gate: wcGate.hidden ? null : wcGate.innerText.replace(/\s+/g, ' '),
        attempt: wcAttempt && { id: wcAttempt.attemptId, stage: wcAttempt.stage, kind: wcAttempt.kind, left: wcApi.remainingMs(wcAttempt.attemptId) },
        clear: wcClear && { state: wcClear.state, line: wcClear.line }, busy: wcBusy, dialogs: wcDialogsOpen(), locked, dropping: balls.filter((b) => b.dropping).length,
        dialogText: [...document.querySelectorAll('.wcgb-sheet')].map((d) => d.innerText.replace(/\s+/g, ' ')).join(' | ') || null,
        winOpen: $('win-dialog').open, winLine: $('wcgb-win-line') ? $('wcgb-win-line').textContent : null,
        time: wcTime.hidden ? null : wcTime.textContent, lives: wcApi.context ? wcApi.lives : null, sound: sound.state(), activeDialog
      };
    },
    word() {
      const i = game.level.words.findIndex((_, k) => !game.found.has(k));
      if (i < 0 || locked) return false;
      game.clear();
      for (let p = 0; p < game.level.words[i].parts.length; p++) {
        const b = balls.find((x) => x.id === i + '-' + p && !x.exiting); // their token ids: <word>-<part>
        if (!b) return false;
        handleBall(b);
      }
      shoot();
      return true;
    },
    dialogButtons: () => [...document.querySelectorAll('.wcgb-sheet button')].map((b) => b.textContent),
  };
}

 setMotion(reduceMotion);
 // Render the saved partial round without resetting it.
 $('stage-number').textContent=String(game.stage+1).padStart(2,'0');$('theme').textContent=game.level.theme;$('chapter').textContent=stageLabel();$('score').textContent=game.score.toLocaleString('ja-JP');document.querySelector('.court-mark').textContent=String(game.stage+1).padStart(2,'0');$('app').classList.toggle('dense-court',game.tokens.length>9);renderAnswers();requestAnimationFrame(()=>createBalls(true));requestAnimationFrame(frame);
 if(!hasStarted||!shootIntroSeen){showDialog('intro-dialog');}
})();
