const asset = path => new URL(path,import.meta.url).href;
export async function loadDetector(prepare = () => {}) {
  // Validate a tiny module containing i8x16.splat and i8x16.popcnt.
  const simd = WebAssembly.validate(new Uint8Array([
    0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11
  ]));
  const kit = simd ? import('./mediapipe/vision.js') : import('./legacy/vision.js');
  const prefix = simd ? 'mediapipe/vision_wasm_internal' : 'legacy/vision_wasm_nosimd_internal';
  const wasm = { wasmLoaderPath: asset(prefix + '.js'), wasmBinaryPath: asset(prefix + '.wasm') };

  prepare(wasm.wasmBinaryPath);
  const [{ HandLandmarker },model] = await Promise.all([kit,fetch(asset('hand_landmarker.task')).then(r=>{
    if (!r.ok) throw Error('无法下载手势模型');
    return r.arrayBuffer();
  })]);
  return HandLandmarker.createFromOptions(wasm, {
    baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: 'CPU' },
    runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .52,
    minHandPresenceConfidence: .50, minTrackingConfidence: .50
  });
}
