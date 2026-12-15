import * as T from 'three';
import { pbr } from '../engine/pbr.js';

let worker;
const pending=new Map();
export function makeLevels(geo) {
  const levels=[geo];
  const vertices=geo.attributes.position;
  if(typeof Worker==='undefined' || vertices.count<900 || geo.groups.length>1) return levels;
  if(!worker) {
    worker=new Worker(new URL('./detail.worker.js',import.meta.url),{type:'module'});
    worker.onerror=()=>{
      worker.terminate();
      pending.clear();
      worker=null;
    };
    worker.onmessage=({data})=>{
      const group=pending.get(data.id);
      pending.delete(data.id);
      if(data.levels && group) for(const index of data.levels) {
        const src=group[0];
        if(!index.length) continue;
        const lod=new T.BufferGeometry();
        for(const [key,value] of Object.entries(src.attributes)) lod.setAttribute(key,value);
        lod.setIndex(new T.BufferAttribute(index,1));
        lod.boundingSphere=src.boundingSphere;
        pbr.geoCache.set('npc_lod_'+lod.uuid,lod);
        group.push(lod);
      }
      if(!pending.size) {worker.terminate();worker=null;}
    };
  }
  const position=new Float32Array(vertices.count*3);
  for(let i=0;i<vertices.count;i++) {
    position[i*3]=vertices.getX(i);
    position[i*3+1]=vertices.getY(i);
    position[i*3+2]=vertices.getZ(i);
  }
  const index=geo.index?new Uint32Array(geo.index.array):Uint32Array.from({length:vertices.count},(_,i)=>i);
  pending.set(geo.uuid,levels);
  worker.postMessage({id:geo.uuid,index,position},[index.buffer,position.buffer]);
  return levels;
}

export function updateDetail(ud,distance) {
  ud.detailDistance=distance;
  const rig=ud.glbRig;
  if(!rig) return;
  const index=distance>150?3:distance>80?2:distance>40?1:0;
  rig.skinned.geometry=rig.levels[index]||rig.levels[0];
  rig.skinned.castShadow=distance<80;
}
