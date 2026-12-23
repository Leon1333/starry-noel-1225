import {score} from './score.js';

// Start inside a tap. Use the player's clock, including buffering and seeking,
// instead of asking the animation loop to estimate how much music has played.
export function makeMusic(src,onStart,note){
  const button=document.querySelector('#music'),listen=document.querySelector('#listen');
  const audio=new Audio();
  audio.preload='none';audio.loop=true;audio.src=src;
  let started=false,resume=false,opening=false;
  function label(){
    const active=!audio.paused;
    const text=active?'暂停音乐':started?'继续播放':'播放音乐并重看开场';
    button.setAttribute('aria-label',text);button.title=text;
    button.setAttribute('aria-pressed',String(active));
    button.querySelector('use').setAttribute('href',active?'#pause':'#song');
    listen.hidden=started;
  }
  function failed(){
    opening=false;
    listen.textContent='重新加载音乐';label();
    note('音乐暂时未能播放，可轻点音符重试。');
  }
  function play(){
    const first=!started||!!audio.error;
    opening=first;
    listen.textContent='正在准备音乐…';
    if(audio.error){started=false;audio.load()}
    audio.play().then(()=>{
      if(audio.paused)return;
      started=true;opening=false;label();
      if(first)onStart();
    }).catch(e=>{if(e.name!=='AbortError')failed()});
  }
  listen.onclick=play;
  button.onclick=()=>audio.paused?play():audio.pause();
  audio.onpause=()=>{if(opening){listen.textContent='开启音乐';opening=false}label()};
  audio.onplay=label;
  audio.onerror=()=>{if(started){started=false;failed()}};
  label();
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){resume=!audio.paused;audio.pause()}
    else if(resume){resume=false;play()}
  });
  return {
    rewind(){if(started&&audio.readyState){audio.currentTime=0;if(audio.paused)play()}},
    pulse(){return audio.paused?0:score(audio.currentTime)},
    get time(){return started&&!audio.error?audio.currentTime:null}
  };
}
