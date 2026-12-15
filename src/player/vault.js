// Preserve moveBody collision resolution throughout the jump.
export function vaultImpulse(p,yaw,boxes) {
  const x=p.x-Math.sin(yaw)*0.86,z=p.z-Math.cos(yaw)*0.86;
  let rise=0;
  for(const b of boxes) {
    if(b.broken || b.noSolid || x+0.32<b.minx || x-0.32>b.maxx || z+0.32<b.minz || z-0.32>b.maxz) continue;
    if(b.miny<p.y+1.6) rise=Math.max(rise,b.maxy-p.y);
  }
  if(rise<0.55 || rise>1.48) return 0;
  for(const b of boxes) {
    if(b.broken || b.noSolid || b.maxy<=p.y+rise || b.miny>p.y+rise+2.1) continue;
    if(Math.max(x,p.x)+0.38>b.minx && Math.min(x,p.x)-0.38<b.maxx &&
       Math.max(z,p.z)+0.38>b.minz && Math.min(z,p.z)-0.38<b.maxz) return 0;
  }
  return Math.max(7.4, Math.sqrt(48*(rise+0.23))+0.22);
}
