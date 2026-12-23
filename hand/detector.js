const asset = path => new URL(path,import.meta.url).href;
export async function loadDetector({binary,model,simd}) {
  const kit = simd ? import('./mediapipe/vision.js') : import('./legacy/vision.js');
  const prefix = simd ? 'mediapipe/vision_wasm_internal' : 'legacy/vision_wasm_nosimd_internal';
  const [{ HandLandmarker },bytes] = await Promise.all([kit,model.arrayBuffer()]);
  const wasm = { wasmLoaderPath: asset(prefix + '.js'), wasmBinaryPath: URL.createObjectURL(binary) };
  try{
    return await HandLandmarker.createFromOptions(wasm, {
      baseOptions: { modelAssetBuffer: new Uint8Array(bytes), delegate: 'CPU' },
      runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .52,
      minHandPresenceConfidence: .50, minTrackingConfidence: .50
    });
  }finally{URL.revokeObjectURL(wasm.wasmBinaryPath)}
}
