// This classic worker also supports the vendor WASM loader's importScripts().
const localFetch=self.fetch.bind(self);
let binaryURL, binaryResponse;
function prepare(url){
  // Start the runtime and the hand model together. Pass the original response
  // to instantiateStreaming, without a second download or a large JS copy.
  binaryURL=url;
  binaryResponse=localFetch(url).catch(()=>null);
}
self.fetch=(input,options)=>{
  const url=new URL(input instanceof Request?input.url:input,self.location.href);
  if(url.origin!==self.location.origin) return Promise.reject(new Error("Only same-origin assets allowed"));
  if(binaryResponse&&url.href===binaryURL){
    const response=binaryResponse;
    binaryResponse=null;
    self.postMessage({status:'正在启动手势识别…'});
    return response.then(r=>r?.ok?r:localFetch(input,options));
  }
  return localFetch(input,options);
};
let model;
self.onmessage=async ({data})=>{
  const {bitmap,time}=data;
  try{
    if(!bitmap){
      const {loadDetector}=await import('./detector.js');
      model=await loadDetector(prepare);
      self.postMessage({ready:true});return;
    }
    const points=model.detectForVideo(bitmap,time).landmarks[0];
    self.postMessage({points,time,ratio:bitmap.height/bitmap.width});
  }catch(error){
    self.postMessage({error:error.message||'Worker unavailable'});
  }finally{bitmap?.close()}
};
