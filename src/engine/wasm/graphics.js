import binaryUrl from './graphics.wasm?url&no-inline';

let module;
export const graphicsReady = (async () => {
  try {
    const response = await fetch(binaryUrl);
    if (!response.ok) return false;
    module = await WebAssembly.compile(await response.arrayBuffer());
    return true;
  } catch {
    // CSP, older browsers and failed downloads keep the JS graphics path.
    return false;
  }
})();

function createWorkspace() {
  if (!module) return null;
  const kernel = new WebAssembly.Instance(module).exports;
  const base = Math.ceil(kernel.scratchStart() / 8) * 8;
  return { kernel, base };
}

function reserve({ kernel, base }, bytes) {
  const missing = base + bytes - kernel.memory.buffer.byteLength;
  if (missing > 0) kernel.memory.grow(Math.ceil(missing / 65536));
  return kernel.memory.buffer;
}

let surfaceWorkspace;
export function bakeSurfaceBytes(height, roughness, size, strength) {
  if (!module) return null;
  try {
    surfaceWorkspace ??= createWorkspace();
    const { kernel, base } = surfaceWorkspace;
    const plane = size * size * 4;
    const buffer = reserve(surfaceWorkspace, plane * 4);
    new Float32Array(buffer, base, size * size).set(height);
    new Float32Array(buffer, base + plane, size * size).set(roughness);
    kernel.surfaces(base, size, strength);
    // Cached GPU textures must survive the next bake or memory growth.
    const output = new Uint8Array(buffer, base + 2 * plane, 2 * plane);
    return { normBytes: output.slice(0, plane), roughBytes: output.slice(plane) };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return null;
  }
}

export function createWeatherUpdater(motes, matrixAttribute) {
  const workspace = createWorkspace();
  if (!workspace) return null;
  const { kernel, base } = workspace;
  const stateBytes = motes.length * 7 * 8;
  const output = base + stateBytes;
  const buffer = reserve(workspace, stateBytes + matrixAttribute.array.byteLength);
  const state = new Float64Array(buffer, base, motes.length * 7);
  motes.forEach((m, i) => state.set([m.ox, m.oy, m.oz, m.spdY, m.drift, m.size, m.seed], i * 7));
  const matrices = new Float32Array(buffer, output, matrixAttribute.array.length);
  matrices.set(matrixAttribute.array);
  matrixAttribute.array = matrices;
  return (count, dt, time, camera) => {
    kernel.weather(base, output, count, dt, time, camera.x, camera.y, camera.z);
    matrixAttribute.needsUpdate = true;
  };
}
