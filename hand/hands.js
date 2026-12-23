import { createGestures } from './gestures.js';

const asset = path => new URL(path, import.meta.url).href;
const noop = () => {};
const cancelMessage = '已取消手势识别';

import {loadDetector} from './detector.js';

function cameraError(error) {
  const messages = {
    NotAllowedError: '请在浏览器设置中允许摄像头，或使用触控',
    NotFoundError: '未找到摄像头，请用触控体验',
    NotReadableError: '相机可能被其他应用占用，请关闭后重试',
    SecurityError: '当前页面无法使用摄像头，请在系统浏览器打开'
  };
  return new Error(messages[error.name] || '相机启动失败，请在手机系统浏览器中重试');
}

export async function startHands({
  onGesture = noop, onStatus = noop, onTracking = noop,
  onError = noop, onStream = noop, onSwipeLock = noop, signal
} = {}) {
  if (signal?.aborted) throw new Error(cancelMessage);
  if (!window.isSecureContext) throw new Error('手势识别需要 HTTPS 链接，请用触控体验');
  if (!navigator.mediaDevices?.getUserMedia || !window.WebAssembly)
    throw new Error('请在手机系统浏览器打开链接，或直接触控体验');

  let camera, detector, worker, busy=false, stopped = false, raf = 0, timer, rejectStart;
  let lastTick = -Infinity, lastFrame = -1, lastSeen = -Infinity, tracking = false;
  const observe = createGestures(onGesture,onSwipeLock);
  const video = document.createElement('video');
  video.autoplay = video.muted = video.playsInline = true;
  video.setAttribute('webkit-playsinline', 'true');
  video.setAttribute('aria-hidden', 'true');
  video.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.001;pointer-events:none;';
  const interrupt = new Promise((_, reject) => { rejectStart = reject; });
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
    window.removeEventListener('pagehide', stop);
    if(video.requestVideoFrameCallback) video.cancelVideoFrameCallback(raf);
    else cancelAnimationFrame(raf);
    worker?.terminate();
    worker=null;
    camera?.getTracks().forEach(track => {
      track.removeEventListener('ended', lost);
      track.stop();
    });
    video.pause();
    video.srcObject = null;
    video.remove();
    detector?.close();
    detector = null;
    if (tracking) onTracking(false);
    if (camera) onStream(null);
    rejectStart(new Error(cancelMessage));
  }
  function lost() {
    if (stopped) return;
    stop();
    onError(new Error('手势识别已中断，请重新开启或使用触控'));
  }
  function accept(hand,time,ratio){
    if(stopped)return;
    if (hand) lastSeen = time;
    if (tracking !== (time - lastSeen < 300)) {
      tracking = !tracking;
      onTracking(tracking);
    }
    observe(hand,time,ratio);
  }
  // If workers or video bitmap transfers are unavailable, use the same
  // detector on the UI thread and cap the rate to leave room for rendering.
  async function useInline(){
    busy=true;
    worker?.terminate();worker=null;
    const instance=await loadDetector();
    if(stopped)instance.close();
    else detector=instance;
    busy=false;
  }
  async function initialise(){
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||
       typeof createImageBitmap==='undefined') return useInline();
    try{
      await new Promise((resolve,reject)=>{
        worker=new Worker(asset('worker.js'));
        let ready=false;
        const failed=()=>{
          if(stopped||!worker)return;
          if(ready)useInline().catch(lost);
          else reject(Error('Worker unavailable'));
        };
        worker.onerror=failed;
        worker.onmessage=({data})=>{
          if(stopped||!worker)return;
          if(data.error)return failed();
          if(data.status){onStatus(data.status);return}
          if(data.ready){ready=true;resolve();return}
          busy=false;
          accept(data.points,data.time,data.ratio);
        };
        worker.postMessage({init:true});
      });
    }catch{if(!stopped)await useInline()}
  }
  function schedule(){
    raf=video.requestVideoFrameCallback?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
  }
  function tick(time) {
    if (stopped) return;
    schedule();
    if (document.hidden || busy || time-lastTick<(worker?28:38) || video.readyState<2 ||
        video.currentTime===lastFrame || !video.videoWidth) return;
    lastFrame=video.currentTime;lastTick=time;
    if(worker){
      // One frame in flight. Never enqueue stale frames behind a slow inference.
      busy=true;
      createImageBitmap(video).then(bitmap=>{
        if(stopped||!worker){bitmap.close();return}
        worker.postMessage({bitmap,time},[bitmap]);
      }).catch(()=>{if(!stopped&&worker)useInline().catch(lost)});
    }else{
      try{accept(detector.detectForVideo(video,time).landmarks[0],time,video.videoHeight/video.videoWidth)}
      catch{lost()}
    }
  }
  signal?.addEventListener('abort', stop, { once: true });
  window.addEventListener('pagehide', stop, { once: true });
  try {
    onStatus('请允许前置摄像头');
    const request = navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: {ideal: 384}, height: {ideal: 288},
        frameRate: {ideal: 30, max: 30} }, audio: false
    }).then(stream => {
      if (stopped) stream.getTracks().forEach(track => track.stop());
      return stream;
    }).catch(error => { throw cameraError(error); });
    camera = await Promise.race([request, interrupt]);
    if (stopped) throw new Error(cancelMessage);
    document.body.appendChild(video);
    video.srcObject = camera;
    camera.getVideoTracks()[0].addEventListener('ended', lost, {once:true});
    onStream(camera);
    onStatus('正在加载手势模型，首次开启稍慢');
    timer = setTimeout(() => rejectStart(new Error('模型加载超时，请检查网络或使用触控')), 90000);
    const loading = initialise().catch(() => { throw new Error('模型加载失败，请在系统浏览器重试或使用触控'); });
    await Promise.race([interrupt, Promise.all([
      video.play().catch(error => { throw cameraError(error); }), loading
    ])]);
    clearTimeout(timer);
    if (stopped) throw new Error(cancelMessage);
    schedule();
    return {stop};
  } catch (error) {
    stop();
    throw error;
  }
}

