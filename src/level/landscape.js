import * as THREE from 'three';

function surface(points, colors, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Continuous flanks around the entire playable corridor. Every ridge closes
// on the same sample so its silhouette stays continuous as the camera turns.
export function mountainBelt(width, length, snow) {
  const points = [], colors = [], indices = [];
  const slices = 240;
  const shade = new THREE.Color();
  const earth = new THREE.Color(snow ? 0x69757b : 0x86745f);
  const pale = new THREE.Color(snow ? 0xe2e8ea : 0xaca493);
  const foot = new THREE.Color(snow ? 0x444f47 : 0x4f5749);
  for (let layer = 0; layer < 2; layer++) {
    const offset = points.length / 3;
    for (let row = 0; row <= 12; row++) {
      const u = row / 12;
      for (let i = 0; i < slices; i++) {
        const a = i * Math.PI * 2 / slices;
        const folded = Math.sin(11*a + 1.4*Math.sin(5*a) + 3*layer);
        const crest = 53 + 19*Math.sin(3*a+layer) + 14*folded + 7*Math.cos(23*a+layer);
        const gully = Math.abs(Math.sin(19*a + 2*Math.cos(7*a) + u*1.8 + layer));
        const run = u*64 + 8*folded + 6*gully + layer*90;
        const y = -12 + u*(crest + 34*layer) + Math.sin(Math.PI*u)*(7*gully - 4);
        points.push(Math.cos(a)*(width/2+58+run), y, Math.sin(a)*(length/2+56+run));
        shade.copy(foot).lerp(earth, Math.min(1, u*2.4))
          .lerp(pale, THREE.MathUtils.smoothstep(y + 11*gully, snow ? 24 : 55, snow ? 46 : 96))
          .multiplyScalar(0.68 + 0.30*gully + 0.09*Math.cos(4*y/7+folded));
        colors.push(shade.r,shade.g,shade.b);
        if (row < 12) {
          const k = offset + row*slices + i, next = offset + row*slices + (i+1)%slices;
          indices.push(k,next,k+slices,next,next+slices,k+slices);
        }
      }
    }
  }
  return surface(points, colors, indices);
}

export function pineCrown(snow) {
  const points = [], colors = [], indices = [];
  const col = new THREE.Color();
  const base = new THREE.Color(0x293f34);
  const tip = new THREE.Color(snow ? 0xbecbd1 : 0x627350);
  for (let tier = 0; tier < 12; tier++) {
    for (let branch = 0; branch < 9; branch++) {
      const a = branch*2*Math.PI/9 + tier*2.39;
      const r = (1-tier/13)*(1.63+0.34*Math.sin(a*11+tier));
      const y = 1.65+tier*0.41;
      const start = points.length/3;
      for (const [radius,angle,elevation,light] of [[0,a,y+0.69,0],[r*0.64,a-0.36,y+0.06,0.32],[r*0.58,a,y+0.39,0.76],[r*0.70,a+0.34,y+0.02,0.44],[r,a,y-0.25,0.58]]) {
        points.push(Math.cos(angle)*radius,elevation,Math.sin(angle)*radius);
        col.copy(base).lerp(tip,light);colors.push(col.r,col.g,col.b);
      }
      for (const j of [0,2,1,0,3,2,1,2,4,2,3,4]) indices.push(start+j);
    }
  }
  return surface(points, colors, indices);
}
