import {pack} from './pack-v3.js';
const asset = path => new URL(path, import.meta.url).href;
const simd = typeof WebAssembly!=='undefined' && WebAssembly.validate(new Uint8Array([
  0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11
]));
const runtime=simd?pack.simd:pack.legacy;
const files=[...runtime.parts,...pack.lite.parts];
const total=files.reduce((n,p)=>n+p.size,0);
const complete=new Map(),loading=new Map(),reporters=new Set();
let job,controller,cache,prepared,percent=0;
const cancelled=()=>new DOMException('Cancelled','AbortError');
const ignore=()=>{};
function progress(){
  const bytes=[...loading.values()].reduce((n,v)=>n+v,0);
  const next=prepared?100:Math.min(99,Math.floor(100*bytes/total));
  if(next!==percent){
    percent=next;
    for(const fn of reporters)fn(percent);
  }
}
async function valid(part,buffer){
  if(buffer.byteLength!==part.size)return false;
  if(!globalThis.crypto?.subtle)return true;
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
  return Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')===part.hash;
}
async function read(part,signal,retry){
  const net=new AbortController();
  let timer;
  function abort(){net.abort()}
  function watch(){clearTimeout(timer);timer=setTimeout(abort,13000)}
  signal.addEventListener('abort',abort,{once:true});
  try{
    watch();
    const res=await fetch(asset(part.file),{signal:net.signal,cache:retry?'reload':'force-cache'});
    if(!res.ok)throw Error('HTTP '+res.status);
    let buffer;
    if(res.body?.getReader){
      const reader=res.body.getReader(),out=new Uint8Array(part.size);
      let offset=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        watch();
        if(offset+value.length>part.size)throw Error('unexpected data');
        out.set(value,offset);
        offset+=value.length;
        loading.set(part.file,offset);progress();
      }
      if(offset!==part.size)throw Error('incomplete data');
      buffer=out.buffer;
    }else buffer=await res.arrayBuffer();
    if(!await valid(part,buffer))throw Error('damaged part');
    return buffer;
  }finally{
    clearTimeout(timer);
    signal.removeEventListener('abort',abort);
  }
}
async function partData(part,signal){
  const key=asset(part.file);
  let value;
  if(cache)try{
    const stored=await cache.match(key);
    if(stored){
      const data=await stored.arrayBuffer();
      if(await valid(part,data))value=data;
      else await cache.delete(key);
    }
  }catch{/* Private browsing may deny storage. Keep the in-memory copy. */}
  if(!value){
    for(let i=0;i<2;i++){
      if(signal.aborted)throw cancelled();
      try{
        value=await read(part,signal,i);
        break;
      }catch(e){
        loading.delete(part.file);progress();
        if(signal.aborted)throw cancelled();
        if(i)throw e;
      }
    }
    if(cache)cache.put(key,new Response(value)).catch(ignore);
  }
  complete.set(part.file,value);
  loading.set(part.file,part.size);
  progress();
}
async function unpack(info,type){
  const raw=new Blob(info.parts.map(p=>complete.get(p.file)));
  let blob;
  if(typeof DecompressionStream==='function' && raw.stream){
    const stream=raw.stream().pipeThrough(new DecompressionStream('gzip'));
    blob=await new Response(stream,{headers:{'Content-Type':type}}).blob();
  }else{
    const {gunzipSync}=await import('./gunzip-v3.js');
    blob=new Blob([gunzipSync(new Uint8Array(await raw.arrayBuffer()))],{type});
  }
  if(blob.size!==info.bytes)throw Error('bad length');
  return blob;
}
async function download(ctrl){
  const signal=ctrl.signal;
  // Cache the small startup scripts while the weights are still downloading.
  // These are ordinary same-origin GETs, and do not start the camera.
  const folder=simd?'mediapipe/':'legacy/';
  for(const path of ['worker.js?v=3',folder+'vision.js',
      folder+(simd?'vision_wasm_internal.js':'vision_wasm_nosimd_internal.js')]){
    fetch(asset(path),{cache:'force-cache',priority:'low',signal})
      .then(r=>r.arrayBuffer()).catch(ignore);
  }
  try {if(!cache&&globalThis.caches)cache=await caches.open('noel-hands-3')}catch{}
  if(signal.aborted)throw cancelled();
  const queued=files.filter(p=>!complete.has(p.file));
  const run=async()=>{
    while(!signal.aborted && queued.length)await partData(queued.shift(),signal);
  };
  const results=await Promise.allSettled(Array.from({length:4},run));
  if(signal.aborted)throw cancelled();
  const error=results.find(r=>r.status==='rejected');
  if(error)throw error.reason;
  const [binary,model]=await Promise.all([
    unpack(runtime,'application/wasm'),unpack(pack.lite,'application/octet-stream')
  ]);
  if(signal.aborted)throw cancelled();
  prepared={binary,model,simd};
  complete.clear();
  progress();
  return prepared;
}
export function prepareHands(report,signal){
  if(prepared){report?.(100);return Promise.resolve(prepared)}
  if(signal?.aborted)return Promise.reject(cancelled());
  if(!job){
    controller=new AbortController();
    job=download(controller).finally(()=>{job=null;controller=null});
  }
  if(!report)return job;
  const current=controller;
  const stop=()=>current.abort();
  signal?.addEventListener('abort',stop,{once:true});
  reporters.add(report);
  report(percent);
  return job.finally(()=>{
    reporters.delete(report);
    signal?.removeEventListener('abort',stop);
  });
}
export function cancelDownload(){
  controller?.abort();
}
