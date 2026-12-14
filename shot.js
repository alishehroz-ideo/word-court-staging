/* Coordinates follow the original 948 × 1659 arena artwork. */
(() => {
 const app=document.getElementById('app'),layer=document.getElementById('shot-layer');
 const displacement=document.getElementById('net-pull');
 let frame=0,animations=[],generation=0;
 function cancel(){
  generation++;cancelAnimationFrame(frame);animations.forEach(a=>a.cancel());animations=[];
  layer.replaceChildren();app.classList.remove('shooting','net-contact');displacement.setAttribute('scale','0');
 }
 function play(origin,reduced,onBasket){
  cancel();
  if(reduced||!origin){onBasket();return 180;}
  const epoch=generation,rect=app.getBoundingClientRect();
  const x=origin.x-rect.left,y=origin.y-rect.top,r=origin.size/2;
  const targetX=rect.width*.5,targetY=rect.height*(696/1659);
  const targetScale=rect.width*.057/origin.size;
  const apex=Math.min(y,targetY)-Math.min(110,rect.height*.13);
  const ball=document.createElement('img');ball.src='assets/ball.png';ball.alt='';
  ball.className='shot-ball';ball.style.width=ball.style.height=origin.size+'px';layer.append(ball);
  const transform=(px,py,s,angle)=>`translate3d(${px-r}px,${py-r}px,0) scale(${s}) rotate(${angle}deg)`;
  const keys=[];
  // Quadratic arc: fast takeoff, a high apex, then a clean downward entry.
  for(let i=0;i<=32;i++){
   const t=i/32,u=1-t;
   keys.push({offset:t*.78,transform:transform(u*u*x+2*u*t*targetX+t*t*targetX,u*u*y+2*u*t*apex+t*t*targetY,1+(targetScale-1)*t,-240*t),opacity:1});
  }
  keys.push({offset:.95,transform:transform(targetX,targetY+rect.height*.039,targetScale*.9,-270),opacity:1});
  keys.push({offset:1,transform:transform(targetX,targetY+rect.height*.052,targetScale*.85,-280),opacity:0});
  animations.push(ball.animate(keys,{duration:1000,fill:'both',easing:'linear'}));
  app.classList.add('shooting');
  const start=performance.now();let scored=false;
  function tick(now){
   if(epoch!==generation)return;
   const elapsed=now-start;
   if(elapsed>=780&&!scored){scored=true;app.classList.add('net-contact');onBasket();}
   const t=Math.max(0,elapsed-780)/650;
   // The photographic net stretches down, recoils and settles; the rim stays fixed.
   const pull=t<1?Math.sin(t*Math.PI*3)*Math.exp(-t*3.2)*rect.width*.14:0;
   displacement.setAttribute('scale',String(pull));
   if(elapsed<1430)frame=requestAnimationFrame(tick);
   else {layer.replaceChildren();app.classList.remove('shooting','net-contact');animations=[];}
  }
  frame=requestAnimationFrame(tick);return 1450;
 }
 window.CourtShot={play,cancel};
})();
