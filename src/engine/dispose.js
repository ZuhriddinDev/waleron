import { pbr } from './pbr.js';
import { assets } from './assets.js';

/**
 * Three.js Object3D daraxtidagi keshlanmagan Geometry va Materiallarni VRAMdan xavfsiz tozalaydi.
 * Umumiy pbr.geoCache, pbr.texCache va assets.cache dagi obyektlarni buzmaydi.
 */
export function disposeSceneGraph(root) {
  if (!root) return;

  const sharedGeos = new Set(pbr.geoCache?.values?.() || []);
  const sharedTexs = new Set(pbr.texCache?.values?.() || []);
  const sharedMats = new Set(pbr.matCache?.values?.() || []);
  for (const cachedScene of (assets.cache?.values?.() || [])) {
    cachedScene.traverse?.((n) => {
      if (n.geometry) sharedGeos.add(n.geometry);
      if (n.material) {
        const ms = Array.isArray(n.material) ? n.material : [n.material];
        for (const m of ms) {
          if (!m) continue;
          sharedMats.add(m);
          for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
            if (m[key]) sharedTexs.add(m[key]);
          }
        }
      }
    });
  }

  root.traverse((obj) => {
    if (obj.geometry && !sharedGeos.has(obj.geometry)) {
      obj.geometry.dispose?.();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || sharedMats.has(m)) continue;
        for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
          const tex = m[key];
          if (tex && !sharedTexs.has(tex)) tex.dispose?.();
        }
        m.dispose?.();
      }
    }
  });
}
