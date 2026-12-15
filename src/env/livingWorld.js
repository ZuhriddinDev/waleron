import { createDefaultContainer, write, VK_FORMAT_BC1_RGB_UNORM_BLOCK } from 'three/addons/libs/ktx-parse.module.js';
import { updateDetail } from '../entities/detail.js';
import { occluded } from './interior.js';
import * as T from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { getTerrainHeight } from '../engine/physics.js';
import { Personality, Conversation } from '../ai/personality.js';

export const wind = {strength:1};
const sand = new T.Color(0xc79659), sky = new T.Color(0x8296ae);
const smooth = T.MathUtils.smoothstep;
export function weatherAt(t) {
  const phase=t%260;
  const rain=smooth(phase,18,36)*(1-smooth(phase,78,97));
  const dust=smooth(phase,150,175)*(1-smooth(phase,207,232));
  return {rain,dust,night:(1-Math.cos(t*Math.PI/300))/2};
}

export function packKTX(bytes) {
  const c=createDefaultContainer();
  c.pixelWidth=c.pixelHeight=256;
  c.levelCount=1;
  c.vkFormat=VK_FORMAT_BC1_RGB_UNORM_BLOCK;
  Object.assign(c.dataFormatDescriptor[0],{colorModel:128,transferFunction:1,
    texelBlockDimension:[3,3,0,0],bytesPlane:[8,0,0,0,0,0,0,0],
    samples:[{bitOffset:0,bitLength:63,channelType:0,samplePosition:[0,0,0,0],sampleLower:0,sampleUpper:0xffffffff}]});
  c.levels.push({levelData:bytes,uncompressedByteLength:bytes.length});
  return write(c);
}

let ripple;
function loadRipples(gl) {
  if (!ripple) ripple=new Promise(resolve=>{
    const worker=new Worker(new URL('./weather.worker.js',import.meta.url),{type:'module'});
    worker.onerror=()=>{worker.terminate();resolve(null);};
    worker.onmessage=({data})=>{
      worker.terminate();
      const {bytes,bc1}=data;
      if (!bc1) {
        // Three samples the green channel of a roughness map.
        const rg=new Uint8Array(bytes.length*2);
        for(let i=0;i<bytes.length;i++) rg[2*i+1]=bytes[i];
        const texture=new T.DataTexture(rg,256,256,T.RGFormat);
        texture.minFilter=texture.magFilter=T.LinearFilter;
        texture.needsUpdate=true;
        resolve(texture);
      } else {
        new KTX2Loader().detectSupport(gl).parse(packKTX(bytes).buffer,resolve,()=>resolve(null));
      }
    };
    worker.postMessage({bc1:gl.extensions.has('WEBGL_compressed_texture_s3tc')});
  });
  return ripple;
}

export class LivingWorld {
  constructor(scene,renderer,mission,low) {
    this.scene=scene;
    this.renderer=renderer;
    this.time=this.wet=this.tick=0;
    this.chat=new Conversation();
    this.outdoors=![4,8,10].includes(mission.partNum) && mission.id!=='oper707_prologue';
    if (!this.outdoors) return;
    this.group=new T.Group();
    scene.add(this.group);
    this.lights=[];
    scene.traverse(obj=>{
      if (obj.isDirectionalLight || obj.isHemisphereLight || obj.isAmbientLight)
        this.lights.push([obj,obj.intensity]);
    });
    this.fog=scene.fog;
    this.baseFog=this.fog?.clone();
    const count=low?350:1250;
    const pos=new Float32Array(count*6);
    for(let i=0;i<pos.length;i+=6) {
      pos[i]=Math.random()*32-16;
      pos[i+1]=Math.random()*14-3;
      pos[i+2]=Math.random()*32-16;
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
    this.streaks=new T.LineSegments(geo,new T.LineBasicMaterial({transparent:true,depthWrite:false}));
    this.streaks.frustumCulled=false;
    this.group.add(this.streaks);
    this.water=new T.MeshStandardMaterial({color:0x526571,transparent:true,roughness:0.24,metalness:0.2,depthWrite:false});
    this.pools=new T.InstancedMesh(new T.CircleGeometry(1,18),this.water,low?8:22);
    this.pools.frustumCulled=false;
    this.group.add(this.pools);
    this.dummy=new T.Object3D();
    if (typeof Worker!=='undefined') loadRipples(renderer.webgl).then(texture=>{
      if(!texture || this.disposed) return;
      this.water.roughnessMap=texture;
      this.water.roughness=0.68;
      this.water.needsUpdate=true;
    }).catch(()=>{});
  }

  update(dt,mission,squad,player,hud,input) {
    this.time+=dt;
    this.tick-=dt;
    const {rain,dust,night}=this.outdoors?weatherAt(this.time):{rain:0,dust:0,night:0};
    const weather=rain>0.35?'rain':dust>0.35?'dust':'clear';
    if(this.tick<=0) {
      const step=0.2-this.tick;
      this.tick=0.2;
      for(const list of [mission.enemies||[],squad.members]) for(const actor of list) {
        if(!actor || actor.alive===false) continue;
        if(actor.pos) {
          const distance=actor.pos.distanceTo(player.pos);
          actor.nearViewer=distance<40;
          const ud=actor.mesh?.userData;
          if(ud) updateDetail(ud,distance);
        }
        actor.mind??=new Personality();
        actor.mind.update(actor,step,weather);
      }
      this.chat.update(step,squad.members,weather,hud,player);
      this.near=null;
      let best=2.6**2;
      this.covered=false;
      for(const box of mission.colliders||[]) {
        const p=player.pos;
        if(box.roof && p.x>box.minx && p.x<box.maxx && p.z>box.minz && p.z<box.maxz && p.y<box.miny) this.covered=true;
        if(box.interior) {
          const {crate,walls}=box.interior;
          crate.visible=crate.children.some(c=>c.isPointLight && c.visible) ||
            !occluded(player.camera.position,box,walls);
        }
        if(!box.interactive || box.broken) continue;
        const d=(p.x-(box.minx+box.maxx)/2)**2+(p.z-(box.minz+box.maxz)/2)**2;
        if(d<best && Math.abs(p.y-box.miny)<1.6) {best=d;this.near=box;}
      }
      if(this.near!==this.previous && this.near) hud.showToast(this.near.interactive.label);
      this.previous=this.near;
      if(this.pools && this.wet>0.01) this.placeWater(player.pos);
    }
    if(this.near && input.wasPressed('KeyH')) {
      this.near.interactive.use(player,hud);
      if(player.weapons) player.weapons.interactTime=0.54;
    }
    if(!this.group) return;
    wind.strength=1+rain*1.3+dust*3;
    this.wet=T.MathUtils.clamp(this.wet+dt*(rain*0.055-0.009),0,1);
    this.pools.visible=this.wet>0.01 && !!this.placed && !this.covered;
    this.water.opacity=this.wet*0.64;
    for(const [light,base] of this.lights) light.intensity=base*(1-night*0.72-rain*0.18);
    const tint=this.renderer.gradePass.uniforms.uWeather.value;
    tint.set(1-night*0.56,1-night*0.44,1-night*0.21);
    if(this.fog && this.scene.fog===this.fog) {
      this.fog.color.copy(this.baseFog.color).lerp(sky,rain*0.56).lerp(sand,dust*0.9).multiplyScalar(1-night*0.54);
      if(this.fog.isFogExp2) this.fog.density=this.baseFog.density+rain*0.006+dust*0.021;
      else this.fog.far=T.MathUtils.lerp(this.baseFog.far,Math.min(this.baseFog.far,58),dust*0.85+rain*0.3);
    }
    const lines=this.streaks;
    lines.visible=rain+dust>0.01 && !this.covered;
    if(!lines.visible) return;
    lines.position.copy(player.pos);
    lines.material.color.setHex(dust?0xdba660:0xcbe6ff);
    lines.material.opacity=0.45*rain+0.38*dust;
    const attr=lines.geometry.attributes.position, a=attr.array;
    for(let i=0;i<a.length;i+=6) {
      a[i]=(a[i]+16+dt*(dust?10:2))%32-16;
      a[i+1]=(a[i+1]+17-dt*(dust?0.4:16))%14-3;
      a[i+3]=a[i]-(dust?0.12:0.04);
      a[i+4]=a[i+1]+(dust?0.01:0.32);
      a[i+5]=a[i+2];
    }
    attr.needsUpdate=true;
  }

  placeWater(p) {
    const x=Math.floor(p.x/8),z=Math.floor(p.z/8);
    if(this.placed && this.x===x && this.z===z) return;
    this.placed=true;this.x=x;this.z=z;
    const d=this.dummy;
    let n=0;
    const span=this.pools.instanceMatrix.count<10?1:2;
    for(let i=x-span;i<=x+span;i++) for(let j=z-span;j<=z+span;j++) {
      if(n>=this.pools.instanceMatrix.count) break;
      const seed=Math.sin(i*34+j*71);
      const px=i*8+4+seed*3,pz=j*8+4+Math.cos(i+j*31)*3;
      const y=getTerrainHeight(px,pz);
      if(Math.abs(getTerrainHeight(px+1,pz)-y)+Math.abs(getTerrainHeight(px,pz+1)-y)>0.09) continue;
      d.position.set(px,y+0.022,pz);
      d.rotation.set(-Math.PI/2,0,seed*3);
      d.scale.set(1.25+seed*0.5,0.52+seed*0.2,1);
      d.updateMatrix();
      this.pools.setMatrixAt(n++,d.matrix);
    }
    this.pools.count=n;
    this.pools.instanceMatrix.needsUpdate=true;
  }

  dispose() {
    this.disposed=true;
    wind.strength=1;
    if(!this.group) return;
    this.renderer.gradePass.uniforms.uWeather.value.set(1,1,1);
    for(const [light,base] of this.lights) light.intensity=base;
    if(this.fog) {
      this.fog.color.copy(this.baseFog.color);
      if(this.fog.isFogExp2) this.fog.density=this.baseFog.density;
      else this.fog.far=this.baseFog.far;
    }
    this.group.removeFromParent();
    for(const obj of [this.streaks,this.pools]) {
      obj.dispose?.();obj.geometry.dispose();obj.material.dispose();
    }
  }
}
