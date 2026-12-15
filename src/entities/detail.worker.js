import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js';

self.onmessage=async ({data:{id,index,position}})=>{
  try {
    await simplify.ready;
    const levels=[0.45,0.16,0.055].map(ratio=>{
      const target=Math.max(36,Math.floor(index.length*ratio/3)*3);
      return simplify.simplifySloppy(index,position,3,null,target,0.12)[0];
    });
    self.postMessage({id,levels},levels.map(a=>a.buffer));
  } catch(error) {
    self.postMessage({id,error:String(error)});
  }
};
