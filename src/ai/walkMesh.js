import { getActiveTerrainConfig, getTerrainHeight, rayAABB } from '../engine/physics.js';

// Square walkable polygons with shared edges, generated around a blocked NPC.
// Rebuild the local patch on demand so opening doors does not leave stale routes.
const cell=1.15, span=12;
function clear(from,x,z,boxes) {
  for(const b of boxes) {
    if(b.noSolid || b.broken || b.maxy<=from.y+0.5 || b.miny>=from.y+1.72) continue;
    if(rayAABB(from.x,Math.max(b.miny,from.y+0.52),from.z,x-from.x,0,z-from.z,b,1)>=0) return false;
  }
  return true;
}
export function findRoute(from,goal,boxes) {
  if(clear(from,goal.x,goal.z,boxes)) return [];
  const terrain=getActiveTerrainConfig(),bounds=terrain.freeBounds;
  const nearby=boxes.filter(b=>!b.noSolid && !b.broken && b.maxx>from.x-16 && b.minx<from.x+16 &&
    b.maxz>from.z-16 && b.minz<from.z+16);
  const start={x:from.x,z:from.z,y:from.y,i:0,j:0,cost:0,rank:0};
  const queue=[start],visited=new Map([[0,start]]);
  let best=start,dist=Math.hypot(goal.x-from.x,goal.z-from.z);
  while(queue.length) {
    let idx=0;
    for(let k=1;k<queue.length;k++) if(queue[k].rank<queue[idx].rank) idx=k;
    const node=queue[idx];
    queue[idx]=queue.at(-1);
    queue.pop();
    const d=Math.hypot(goal.x-node.x,goal.z-node.z);
    if(d<dist) {best=node;dist=d;}
    if(d<cell || (node!==start && clear(node,goal.x,goal.z,nearby))) {best=node;break;}
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const i=node.i+di,j=node.j+dj,key=i*32+j;
      if(Math.abs(i)>span || Math.abs(j)>span || visited.has(key)) continue;
      const x=from.x+i*cell,z=from.z+j*cell;
      if(bounds ? x<bounds.minX+0.4 || x>bounds.maxX-0.4 || z<bounds.minZ+0.4 || z>bounds.maxZ-0.4 :
          z<terrain.minZ || z>terrain.maxZ || Math.abs(x-terrain.centerX(z))>terrain.halfWidth(z)-0.4) continue;
      let y=getTerrainHeight(x,z),blocked=false;
      for(const b of nearby) {
        if(Math.max(node.x,x)+0.36<b.minx || Math.min(node.x,x)-0.36>b.maxx ||
           Math.max(node.z,z)+0.36<b.minz || Math.min(node.z,z)-0.36>b.maxz) continue;
        if(b.maxy<=node.y+0.52) y=Math.max(y,b.maxy);
        else if(b.miny<node.y+1.72) {blocked=true;break;}
      }
      if(blocked || Math.abs(y-node.y)>0.54) continue;
      const cost=node.cost+cell;
      const next={i,j,x,y,z,parent:node,cost,rank:cost+Math.hypot(goal.x-x,goal.z-z)};
      visited.set(key,next);
      queue.push(next);
    }
  }
  const path=[];
  while(best.parent) {path.push({x:best.x,y:best.y,z:best.z});best=best.parent;}
  return path.reverse();
}

export function steerAround(actor,goal,boxes,dt) {
  actor.routeDelay=(actor.routeDelay??0)-dt;
  if(actor.routeDelay<=0) {
    actor.routeDelay=0.65+Math.random()*0.2;
    actor.route=findRoute(actor.pos,goal,boxes);
  }
  const path=actor.route;
  while(path?.length && Math.hypot(path[0].x-actor.pos.x,path[0].z-actor.pos.z)<0.42) path.shift();
  return path?.[0]||goal;
}
