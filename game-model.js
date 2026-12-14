(function(root){
 'use strict';
 class WordCourt {
  constructor(levels,saved={}) {
   this.levels=levels;
   this.completed=new Set((Array.isArray(saved.completed)?saved.completed:[]).filter(x=>Number.isInteger(x)&&x>=0&&x<levels.length));
   this.awarded=new Set((Array.isArray(saved.awarded)?saved.awarded:[]).filter(x=>typeof x==='string'&&/^\d+:\d+$/.test(x)));
   this.score=Number.isFinite(saved.score)?Math.max(0,Math.min(1000000,Math.floor(saved.score))):0;
   this.unlocked=Math.min(levels.length-1,Math.max(0,...Array.from(this.completed,x=>x+1)));
   const stage=Number.isInteger(saved.stage)?Math.max(0,Math.min(saved.stage,levels.length-1)):0;
   this.load(stage);
   if(saved.partial&&saved.partial.stage===stage) {
    const found=saved.partial.found,removed=saved.partial.removed;
    if(Array.isArray(found)&&Array.isArray(removed)&&found.length<this.level.words.length&&new Set(found).size===found.length&&new Set(removed).size===removed.length&&found.every(i=>Number.isInteger(i)&&this.level.words[i])&&removed.every(id=>this.tokens.some(t=>t.id===id))) {
     const pieces=found.reduce((n,i)=>n+this.level.words[i].parts.length,0);
     if(pieces===removed.length&&this.canFinish(found,this.tokens.filter(t=>!removed.includes(t.id)))){this.found=new Set(found);this.removed=new Set(removed);this.hints=Number.isInteger(saved.partial.hints)?Math.max(0,Math.min(this.hintLimit,saved.partial.hints)):this.hintLimit;this.earned=Number.isInteger(saved.partial.earned)?Math.max(0,Math.min(found.length*100,saved.partial.earned)):0;}
    }
   }
  }
  load(stage) {
   if(!Number.isInteger(stage)||stage<0||!this.levels[stage])return false;
   this.stage=stage;this.level=this.levels[stage];this.found=new Set();this.removed=new Set();this.selected=[];this.hintLimit=this.level.hintLimit??1;this.hints=this.hintLimit;this.earned=0;
   this.tokens=this.level.words.flatMap((word,wi)=>word.parts.map((text,pi)=>({id:wi+'-'+pi,text})));
   return true;
  }
  get text(){return this.selected.map(id=>this.tokens.find(t=>t.id===id).text).join('');}
  get remaining(){return this.tokens.filter(t=>!this.removed.has(t.id));}
  get won(){return this.found.size===this.level.words.length;}
  select(id) {
   if(this.won||this.removed.has(id)||!this.tokens.some(t=>t.id===id))return {type:'ignored'};
   const at=this.selected.indexOf(id);
   if(at>=0){this.selected=this.selected.slice(0,at);return {type:'selection'};}
   this.selected.push(id);
   return {type:'selection'};
  }
  submit(){
   if(this.won||!this.selected.length)return {type:'ignored'};
   const wordIndex=this.level.words.findIndex((word,i)=>!this.found.has(i)&&word.answer===this.text);
   if(wordIndex>=0) {
    if(!this.canFinish([...this.found,wordIndex],this.remaining.filter(t=>!this.selected.includes(t.id))))return {type:'invalid',reason:'fragments'};
    const used=[...this.selected];used.forEach(id=>this.removed.add(id));this.selected=[];this.found.add(wordIndex);
    const key=this.stage+':'+wordIndex;let reward=0;
    if(!this.awarded.has(key)){this.awarded.add(key);reward=100;this.score+=reward;this.earned+=reward;}
    if(this.won&&!this.completed.has(this.stage)){this.completed.add(this.stage);this.score+=200;this.earned+=200;this.unlocked=Math.min(this.levels.length-1,Math.max(this.unlocked,this.stage+1));}
    return {type:'correct',wordIndex,used,reward,won:this.won};
   }
   return {type:'invalid'};
  }
  canFinish(found,tokens){
   const words=this.level.words.filter((_,i)=>!found.includes(i)).map(w=>w.answer),memo=new Set(),all=(1<<tokens.length)-1;
   function visit(w,offset,mask){
    if(w===words.length)return mask===all;
    if(offset===words[w].length)return visit(w+1,0,mask);
    const key=w+','+offset+','+mask;if(memo.has(key))return false;memo.add(key);
    const seen=new Set();
    for(let i=0;i<tokens.length;i++){const t=tokens[i].text;if(mask&(1<<i)||seen.has(t)||!words[w].startsWith(t,offset))continue;seen.add(t);if(visit(w,offset+t.length,mask|(1<<i)))return true;}
    return false;
   }
   return visit(0,0,0);
  }
  undo(){this.selected.pop();}
  clear(){this.selected=[];}
  hint(){
   if(this.hints<=0||this.won)return null;
   const word=this.level.words.find((word,i)=>!this.found.has(i));
   const first=this.remaining.find(t=>t.text===word.parts[0]);
   if(!first)return null;
   this.clear();this.hints--;return first.id;
  }
  serialize(){return {stage:this.stage,score:this.score,completed:[...this.completed],awarded:[...this.awarded],partial:{stage:this.stage,found:[...this.found],removed:[...this.removed],hints:this.hints,earned:this.earned}};}
 }
 if(typeof module!=='undefined'&&module.exports)module.exports=WordCourt;
 else root.WordCourt=WordCourt;
})(typeof window!=='undefined'?window:globalThis);
