// AssemblyScript 0.28.9: asc graphics.ts -O3 --runtime stub --noAssert -o graphics.wasm
// Callers reserve scratch space after the compiler's static data.
export function scratchStart(): usize { return __heap_base; }

@inline
function channel(n: f64): u32 {
  return u32(Math.floor((n * 0.5 + 0.5) * 255.0 + 0.5));
}

// Four contiguous planes: heights, roughness, RGBA normals, RGBA roughness.
export function surfaces(base: usize, size: i32, strength: f64): void {
  const plane = usize(size * size * 4);
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const top = base + usize(((y - 1) & mask) * size * 4);
    const row = base + usize(y * size * 4);
    const bottom = base + usize(((y + 1) & mask) * size * 4);
    for (let x = 0; x < size; x++) {
      const l = usize(((x - 1) & mask) * 4);
      const c = usize(x * 4);
      const r = usize(((x + 1) & mask) * 4);
      const tl = f64(load<f32>(top + l)), tr = f64(load<f32>(top + r));
      const bl = f64(load<f32>(bottom + l)), br = f64(load<f32>(bottom + r));
      const nx = -strength * ((tr + 2.0 * load<f32>(row + r) + br) - (tl + 2.0 * load<f32>(row + l) + bl));
      const ny = -strength * ((bl + 2.0 * load<f32>(bottom + c) + br) - (tl + 2.0 * load<f32>(top + c) + tr));
      const inv = 1.0 / Math.sqrt(1.0 + nx * nx + ny * ny);
      const p = row + c;
      store<u32>(p + 2 * plane, 0xff000000 | channel(nx * inv) | (channel(ny * inv) << 8) | (channel(inv) << 16));
      const rough = u32(Math.max(20, Math.min(252, Math.floor(f64(load<f32>(p + plane)) * 255.0 + 0.5))));
      store<u32>(p + 3 * plane, 0xff000000 | rough * 0x010101);
    }
  }
}

// Particle state: offsets xyz, vertical speed, drift frequency, size, phase.
// Write column-major transforms directly in Three.js instanceMatrix layout.
export function weather(state: usize, output: usize, count: i32, dt: f64, time: f64, x: f64, y: f64, z: f64): void {
  const sy = Math.sin(time * 0.7), cy = Math.cos(time * 0.7);
  for (let i = 0; i < count; i++, state += 56, output += 64) {
    let height = load<f64>(state + 8) + load<f64>(state + 24) * dt;
    if (height < -2) height += 14;
    else if (height > 12) height -= 14;
    store<f64>(state + 8, height);
    const scale = load<f64>(state + 40), seed = load<f64>(state + 48);
    const sx = Math.sin(time + seed), cx = Math.cos(time + seed);
    const drift = time * load<f64>(state + 32) + seed;
    store<f32>(output, f32(cy * scale));
    store<f32>(output + 4, f32(sx * sy * scale));
    store<f32>(output + 8, f32(-cx * sy * scale));
    store<f32>(output + 20, f32(cx * scale));
    store<f32>(output + 24, f32(sx * scale));
    store<f32>(output + 32, f32(sy * scale));
    store<f32>(output + 36, f32(-sx * cy * scale));
    store<f32>(output + 40, f32(cx * cy * scale));
    store<f32>(output + 48, f32(x + load<f64>(state) + Math.sin(drift) * 1.4));
    store<f32>(output + 52, f32(y - 2 + height));
    store<f32>(output + 56, f32(z + load<f64>(state + 16) + Math.cos(drift) * 1.4));
    store<f32>(output + 60, 1);
  }
}
