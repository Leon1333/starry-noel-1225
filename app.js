import {paintSky} from './sky.js';
import {makeAlbum,loadPhotos,cycle,ease} from './album.js';
import {settings} from './settings.js';
import {paintAir} from './light.js';
import {makeMusic} from './music.js';

const $=s=>document.querySelector(s);
const app=$('#app'),scene=$('#scene'),world=$('#world'),still=$('#still'),sky=$('#sky'),snow=$('#snow');
const viewer=$('#viewer'),large=$('.large'),full=$('#full'),info=$('#info'),share=$('#sharePanel');
const toggle=$('#toggle'),camera=$('#camera'),tracker=$('#tracker'),prompt=$('#prompt');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const {min,max,abs,sin,cos,round}=Math;
const dialogOpen=()=>viewer.open||info.open||share.open;
let W,H,base,unit,topEdge,bottomEdge,dpr,tree,album,N,music;
let time=0,prev=0,spread=0,goal=0,selected=1,angle=0,velocity=0,drag=null,entrance=0;
let effectAt=-100,wishTimer,toastTimer,resizeTimer,slow=0;
let hand,request,tracking=false,focusIndex=0,returning=false,settledAt=-Infinity;
let handModule,handImport,progressText='';
const cameraCode=()=>handImport??=import('./hand/engine-v3.js').then(mod=>handModule=mod).catch(error=>{
  handImport=null;throw error;
});
const sceneReady=import('./scene-finale.js').then(({createTree})=>createTree(world)).catch(e=>{
  console.warn('已启用轻量画面',e.message);return null;
});
function note(text,ms=3500){
  clearTimeout(toastTimer);$('#notice').textContent=text;$('#notice').hidden=false;
  toastTimer=setTimeout(()=>$('#notice').hidden=true,ms);
}
function labels(){
  app.dataset.mode=goal?'spread':'tree';
  $('#toggle use').setAttribute('href',goal?'#pine':'#stars');
  $('#toggle span').textContent=goal?'收回成树':'散开照片';
  let text=goal?'左右滑动换图 · 轻触照片放大':'滑动旋转 · 轻触照片放大';
  if(hand)text=tracking?(goal?(returning?'手掌回到原位，再次挥动':'移掌换图 · 捏合放大 · 握拳成树'):'张开手掌，散开照片'):'举起一只手，让手掌完整入镜';
  else if(entrance<1&&!goal)text='轻触跳过开场';
  app.classList.toggle('intro',entrance<1&&!goal&&!request&&!hand);
  if(goal)text=''+(selected+1)+' / '+N+'　'+text;
  prompt.textContent=request&&!hand?progressText:text;
}
function wish(on){
  clearTimeout(wishTimer);app.classList.toggle('wish',on);
  if(on)wishTimer=setTimeout(()=>app.classList.remove('wish'),4700);
}
function setSpread(state){
  if(!album||goal===state)return;
  entrance=1;goal=state;velocity=0;wish(false);labels();
  album.focus(selected,!!state);
  effectAt=state?-100:time+(reduce?0:.36);
}
function next(step){
  if(viewer.open){focusIndex=cycle(focusIndex+step,N);showCard()}
  else {selected=cycle(selected+step,N);album.focus(selected)}
  labels();
}
function gesture(type){
  if(!hand||info.open||share.open||closing)return;
  // A close-up is latched until an intentional new pinch. A relaxed or
  // curled hand must never both close the photo and collapse the gallery.
  if(viewer.open){
    if(type==='pinch')hideCard();
    return;
  }
  if(type==='pinch'){
    if(goal)openCard(selected);
  }else if(type==='fist'){
    if(goal&&performance.now()-settledAt>350)setSpread(0);
  }else{
    if(type==='open')setSpread(1);
    if(type==='left'||type==='right'){
      const delta=type==='left'?1:-1;
      if(goal)next(delta);else velocity=-delta*1.8;
    }
  }
}
function stopCamera(){
  request?.abort();request=null;hand?.stop();hand=null;tracking=returning=false;
  tracker.hidden=true;$('#tracker video').srcObject=null;
  camera.setAttribute('aria-pressed','false');$('#camera span').textContent='开启手势';
  camera.removeAttribute('aria-busy');camera.style.removeProperty('--ready');progressText='';
  clearTimeout(toastTimer);$('#notice').hidden=true;labels();
}
async function enableCamera(){
  if(request||hand){stopCamera();return}
  const task=new AbortController();request=task;wish(false);
  $('#camera span').textContent='取消加载';
  camera.setAttribute('aria-busy','true');
  const status=s=>{if(request===task){progressText=s;labels()}};
  status('正在准备手势 · 可先触屏看图');
  try{
    const {startHands}=await cameraCode();
    if(request!==task)return;
    const result=await startHands({
      signal:task.signal,onGesture:gesture,onStatus:status,
      onProgress:n=>{
        if(request!==task)return;
        camera.style.setProperty('--ready',n+'%');
        status('准备手势 '+n+'% · 可先触屏看图');
      },
      onTracking:ok=>{tracking=ok;$('#tracker span').textContent=ok?(returning?'请回位':'已识别'):'请举手';labels()},
      onSwipeLock:locked=>{
        returning=locked;
        $('#tracker span').textContent=tracking?(locked?'请回位':'已识别'):'请举手';
        labels();
      },
      onError:e=>{stopCamera();note(e.message,6000)},
      onStream:stream=>{const v=$('#tracker video');v.srcObject=stream;tracker.hidden=!stream;if(stream)v.play().catch(()=>{})}
    });
    if(request!==task){result.stop();return}
    hand=result;camera.setAttribute('aria-pressed','true');$('#camera span').textContent='关闭手势';
    camera.removeAttribute('aria-busy');labels();
  }catch(e){
    if(request!==task)return;
    stopCamera();note(handModule?e.message:'手势组件未加载，请刷新后重试',6200);
  }
}
function sizeCard(c){
  const controls=H<600?163:Math.max(222,2*(parseFloat(getComputedStyle($('.browsing')).bottom)+90));
  const width=min(W*.906,max(52,H-controls)*c.aspect,1100);
  const room=(H-width/c.aspect-6)/2;
  const crest=$('.crest');
  crest.hidden=room<108||W<340;
  crest.style.top=round(room*.55)+'px';
  large.style.width=round(width+6)+'px';large.style.height=round(width/c.aspect+6)+'px';
}
let viewRequest=0;
function showCard(){
  const c=album.cards[focusIndex],token=++viewRequest;
  sizeCard(c);
  full.hidden=true;full.removeAttribute('src');$('#retry').hidden=true;large.classList.remove('failed');
  large.classList.add('pending');
  // Both views use the same decoded file. Never scale the reel preview into
  // the viewer, even for one frame or when switching faster than the network.
  const display=pic=>{
    if(token!==viewRequest||!viewer.open)return;
    large.classList.remove('pending');
    if(!pic){large.classList.add('failed');$('#retry').hidden=false;return}
    full.alt='圣诞照片 '+c.id;
    full.src=pic.src;full.hidden=false;
  };
  const ready=album.focus(focusIndex);
  if(c.hd)display(c.hd);
  else ready.then(display);
  $('#number').textContent=c.id+' / '+N;
  if(hand)$('#number').textContent+='　捏合放回';
}
function flight(reverse){
  if(reduce||!large.animate)return null;
  const p=album.cards[focusIndex].elem.getBoundingClientRect();
  const dx=p.width?p.left+p.width*.5-W*.5:0,dy=p.height?p.top+p.height*.5-H*.5:0;
  const start='translate('+dx+'px,'+dy+'px) scale('+max(.09,p.width/large.offsetWidth)+') rotate(-5deg)';
  return large.animate([{transform:start,opacity:.64},{transform:'none',opacity:1}],
    {duration:reverse?220:330,direction:reverse?'reverse':'normal',easing:reverse?'ease-out':'cubic-bezier(.18,.78,.24,1)'});
}
let closing=false;
function openCard(i){
  if(viewer.open||closing)return;
  focusIndex=i;entrance=1;wish(false);velocity=0;labels();
  viewer.showModal();showCard();flight(false);
}
async function hideCard(){
  if(closing||!viewer.open)return;
  closing=true;
  const anim=flight(true);if(anim)await anim.finished.catch(()=>{});
  viewRequest++;viewer.close();closing=false;settledAt=performance.now();
  if(goal)album.focus(selected);
}
function replay(){
  music.rewind();
  info.close();wish(false);entrance=reduce?1:0;angle=velocity=goal=spread=0;effectAt=-100;labels();
}
function events(){
  toggle.onclick=()=>setSpread(1-goal);
  camera.onclick=enableCamera;
  $('#retry').onclick=showCard;
  $('#replay').onclick=replay;
  $('#how').onclick=()=>info.showModal();
  $('#shareBtn').onclick=()=>{share.showModal();$('#copy').textContent='复制链接'};
  $('#link').value=settings.publicURL;
  $('#link').onclick=()=>$('#link').select();
  $('#copy').onclick=async()=>{
    let ok=false;
    try{await navigator.clipboard.writeText(settings.publicURL);ok=true}
    catch{const field=$('#link');field.focus();field.select();field.setSelectionRange(0,field.value.length);try{ok=document.execCommand('copy')}catch{}}
    $('#copy').textContent=ok?'链接已复制':'长按上方链接复制';
  };
  $('#previous').onclick=()=>next(-1);$('#next').onclick=()=>next(1);
  document.querySelectorAll('dialog').forEach(d=>{
    const close=()=>d===viewer?hideCard():d.close();
    d.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);
    d.addEventListener('click',e=>{
      if(e.target.classList.contains('focuswrap'))close();
      if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}
    });
  });
  viewer.addEventListener('cancel',e=>{e.preventDefault();hideCard()});
  let swipe=null;
  large.onpointerdown=e=>{swipe=e.clientX;large.setPointerCapture(e.pointerId)};
  large.onpointerup=e=>{if(swipe!==null&&abs(e.clientX-swipe)>35)next(e.clientX<swipe?1:-1);swipe=null};
  large.onpointercancel=()=>swipe=null;
  document.addEventListener('keydown',e=>{
    if(info.open||share.open||closing)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();const delta=e.key==='ArrowLeft'?-1:1;
      if(viewer.open||goal)next(delta);else velocity=delta*2;
    }
    if(e.key==='Escape'&&!viewer.open)setSpread(0);
    if(e.key==='Enter'&&goal&&!dialogOpen()&&document.activeElement===document.body)openCard(selected);
  });
  let ignoreClick=false;
  scene.onpointerdown=e=>{
    if(!e.isPrimary)return;
    ignoreClick=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,previous:e.clientX,last:e.timeStamp,moved:false};
    e.target.setPointerCapture(e.pointerId);velocity=0;
  };
  scene.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8)drag.moved=true;
    if(!drag.moved)return;
    if(entrance<1){entrance=1;labels()}
    wish(false);ignoreClick=true;
    const delta=e.clientX-drag.previous;
    if(goal){
      if(abs(e.clientX-drag.x)>max(38,min(75,W*.14))){
        next(e.clientX<drag.x?1:-1);drag.x=e.clientX;
      }
    }else{
      angle+=delta*4/unit;
      velocity=max(-3,min(3,delta*2600/(unit*max(8,e.timeStamp-drag.last))));
    }
    drag.previous=e.clientX;drag.last=e.timeStamp;
  };
  scene.onpointercancel=scene.onpointerup=e=>{if(drag?.id===e.pointerId)drag=null};
  scene.onclick=e=>{
    if(ignoreClick&&e.detail){ignoreClick=false;return}
    if(entrance<1){entrance=1;labels();return}
    const b=e.target.closest('.photo');
    if(b&&!b.disabled)openCard(Number(b.dataset.index));
    else if(!goal)setSpread(1);
  };
  window.addEventListener('pagehide',()=>{stopCamera();handModule?.cancelDownload()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(request||hand)stopCamera();handModule?.cancelDownload()}});
  window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,88)});
}
function resize(){
  W=app.clientWidth;H=app.clientHeight;
  const factor=min(2,1450/max(W,H),window.devicePixelRatio||1);
  if(sky.width!==round(W*factor)||sky.height!==round(H*factor)){
    sky.width=round(W*factor);sky.height=round(H*factor);paintSky(sky);
  }
  snow.width=round(W*factor);snow.height=round(H*factor);snow.getContext('2d').scale(factor,factor);
  topEdge=$('.headline').getBoundingClientRect().bottom+max(8,H*.02);
  bottomEdge=$('#prompt').getBoundingClientRect().top-max(14,H*.026);
  base=min(H*.798,bottomEdge-3);
  unit=min((base-topEdge)/1.16,W/.866);
  if(base-topEdge>unit*1.2)base-=.38*(base-topEdge-unit*1.14);
  Object.assign($('#ground').style,{width:unit*.98+'px',height:unit*.132+'px',left:'50%',top:base+'px'});
  Object.assign(still.style,{width:unit+'px',height:unit*1.2+'px',left:'50%',top:base-unit*.54+'px'});
  dpr=min(window.devicePixelRatio||1,1.75,Math.sqrt(2100000/W/H));
  tree?.resize(W,H,base,unit,dpr,(topEdge+bottomEdge)/2,bottomEdge-topEdge);
  album.setLayout(W,H,unit,base,topEdge,bottomEdge);
  if(viewer.open)sizeCard(album.cards[focusIndex]);
}
function fallback(){
  tree=null;world.hidden=true;still.hidden=false;
}
function showScene(result){
  if(!result||world.getContext('webgl2')?.isContextLost()){fallback();return}
  tree=result;world.hidden=false;still.hidden=true;
  tree.resize(W,H,base,unit,dpr,(topEdge+bottomEdge)/2,bottomEdge-topEdge);
}
// Map attacks in the chorus/orchestra recording to the stages shared by the
// photo choreography, pine growth and particle shader. Values are seconds.
const cues=[[0,0],[.49,.055],[.92,.104],[3.31,.389],[3.71,.449],[4.17,.525],[5.72,.69],[6.54,.791],[6.97,.857],[7.40,.918],[8.16,1]];
function openingAt(t){
  for(let j=1;j<cues.length;j++){
    const [end,b]=cues[j];if(t>end)continue;
    const [start,a]=cues[j-1];
    return a+(b-a)*(t-start)/(end-start);
  }
  return 1;
}
function frame(now){
  requestAnimationFrame(frame);
  const elapsed=now-prev;
  if(document.hidden||dialogOpen()||elapsed<(reduce?33:16))return;
  if(entrance<1&&music.time!==null&&$('#music').getAttribute('aria-pressed')==='false'){prev=now;return}
  const dt=min(.2,elapsed/1000);prev=now;
  if(!dialogOpen()){
    time+=dt;
    if(!drag&&!goal){
      angle+=dt*(velocity+(reduce?0:.085));velocity*=Math.exp(-dt*3.1);
    }
    if(entrance<1){
      const track=music.time;
      entrance=track===null?min(1,entrance+dt/6.1):max(entrance,openingAt(track));
      if(entrance===1)labels();
    }
    if(spread!==goal){
      spread+=Math.sign(goal-spread)*min(abs(goal-spread),reduce?1:dt/.78);
      if(abs(spread-goal)<.001){spread=goal;if(!goal)wish(true)}
    }
  }
  const d=ease(spread),arrival=ease((entrance-.525)/.425),t=reduce?0:time;
  const pulse=reduce?0:music.pulse();
  const flash=reduce?0:max(.38*pulse,Math.exp(-((time-effectAt)**2)/.12),Math.exp(-(((entrance-.918)/.032)**2)));
  if(tree){
    tree.draw(t,angle,d,arrival,flash,entrance,reduce?10:time-effectAt,pulse);
    if(!dialogOpen()&&dpr>1.1){
      slow=elapsed>40?slow+1:max(0,slow-1);
      if(slow>10){dpr=1;tree.resize(W,H,base,unit,dpr,(topEdge+bottomEdge)/2,bottomEdge-topEdge)}
    }
  }else{still.style.opacity=(1-d)*arrival;still.style.transform='translate(-50%,-50%) scale('+(1-.7*d)+')'}
  album.render(t,angle,d,entrance,selected,dt,reduce);
  paintAir(snow,W,H,base,unit,t,d,arrival,entrance,pulse,!tree,reduce,time-effectAt);
  $('#ground').style.opacity=String((1-d)*arrival);
}
async function init(){
  album=makeAlbum(await loadPhotos(),$('#photos'));N=album.realCount;
  music=makeMusic(settings.music,()=>{if(!goal&&!viewer.open)replay()},note);
  const greeting=$('#greeting');
  const name=document.createElement('b');name.textContent=settings.recipient;
  const signature=document.createElement('em');signature.textContent=settings.signature;
  greeting.append(name,settings.wish,signature);
  world.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
  world.addEventListener('webglcontextrestored',()=>sceneReady.then(showScene));
  entrance=reduce?1:0;events();labels();resize();
  sceneReady.then(showScene);
  setTimeout(()=>{if(!tree)still.hidden=false},reduce?0:3100);
  document.fonts.ready.then(resize);
  await Promise.race([Promise.allSettled(album.cards.map(c=>c.elem.querySelector('img').decode())),new Promise(r=>setTimeout(r,1400))]);
  prev=performance.now();
  requestAnimationFrame(frame);
  album.focus(selected,false);
  setTimeout(()=>{
    if(!document.hidden&&!request&&!hand)cameraCode().then(mod=>{
      if(!document.hidden&&!request&&!hand)mod.warmHands();
    }).catch(()=>{handImport=null});
  },240);
}
init().catch(err=>{console.error(err);prompt.textContent='加载未完成，请刷新页面重试'});
