// This classic worker also supports the vendor WASM loader's importScripts().
const localFetch=self.fetch.bind(self);
self.fetch=(input,options)=>{
  const url=new URL(input instanceof Request?input.url:input,self.location.href);
  if(url.origin!==self.location.origin) return Promise.reject(new Error("Only same-origin assets allowed"));
  return localFetch(input,options);
};
let model;
self.onmessage=async ({data})=>{
  const {bitmap,time}=data;
  try{
    if(!bitmap){
      const {loadDetector}=await import('./detector.js?v=3');
      model=await loadDetector(data.resources);
      self.postMessage({ready:true});return;
    }
    const points=model.detectForVideo(bitmap,time).landmarks[0];
    self.postMessage({points,time,ratio:bitmap.height/bitmap.width});
  }catch(error){
    self.postMessage({error:error.message||'Worker unavailable'});
  }finally{bitmap?.close()}
};
