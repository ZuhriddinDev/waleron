import * as T from 'three';
import { getTerrainHeight } from './physics.js';

let R,ready;
const active=new Set();
export function preparePhysics() {
  return ready??=import('@dimforge/rapier3d-compat').then(async module=>{
    await module.init();
    R=module;
  }).catch(error=>console.warn('Animation fallback',error));
}

const zero={x:0,y:0,z:0};
const axis={x:1,y:0,z:0};
const temp=new T.Quaternion(), inv=new T.Quaternion(), point=new T.Vector3();
const down=new T.Vector3(0,-1,0);
const V=()=>new T.Vector3();

export class Fall {
  constructor(actor,boxes) {
    this.age=this.acc=0;
    this.parts=[];
    const world=this.world=new R.World({x:0,y:-9.81,z:0});
    world.timestep=1/60;
    const p=actor.pos;
    const heights=new Float32Array(17*17);
    for(let x=0;x<17;x++) for(let z=0;z<17;z++)
      heights[x*17+z]=getTerrainHeight(p.x+x-8,p.z+z-8);
    world.createCollider(R.ColliderDesc.heightfield(16,16,heights,{x:16,y:1,z:16}).setTranslation(p.x,0,p.z));
    for(const b of boxes) {
      if(b.broken || b.noSolid || b.maxx<p.x-6 || b.minx>p.x+6 || b.maxz<p.z-6 || b.minz>p.z+6 ||
        b.maxy<p.y-6 || b.miny>p.y+3) continue;
      const size=[b.maxx-b.minx,b.maxy-b.miny,b.maxz-b.minz];
      if(!size.every(n=>Number.isFinite(n)&&n>0)) continue;
      world.createCollider(R.ColliderDesc.cuboid(...size.map(n=>n/2))
        .setTranslation((b.maxx+b.minx)/2,(b.maxy+b.miny)/2,(b.maxz+b.minz)/2));
    }
    actor.mesh.updateWorldMatrix(true,true);
    const {bones:b,detail}=actor.mesh.userData.glbRig;
    const add=(bone,parent,end,radius,mass,limits)=>{
      const start=bone.getWorldPosition(V()),rot=bone.getWorldQuaternion(new T.Quaternion());
      const vec=end?end.getWorldPosition(V()).sub(start).applyQuaternion(rot.clone().invert()):V();
      const rb=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(start.x,start.y,start.z)
        .setRotation(rot).setLinearDamping(0.5).setAngularDamping(2.8).setCcdEnabled(true));
      const shape=end?R.ColliderDesc.capsule(Math.max(0.01,vec.length()/2-radius),radius)
        .setRotation(new T.Quaternion().setFromUnitVectors(down,vec.clone().normalize()))
        .setTranslation(vec.x/2,vec.y/2,vec.z/2):R.ColliderDesc.ball(radius);
      world.createCollider(shape.setMass(mass).setFriction(0.88).setCollisionGroups(0x00010002),rb);
      if(parent) {
        const anchor=start.clone().sub(parent.start).applyQuaternion(parent.rot.clone().invert());
        const desc=limits?R.JointData.revolute(anchor,zero,axis):R.JointData.spherical(anchor,zero);
        const joint=world.createImpulseJoint(desc,parent.rb,rb,true);
        if(limits) {
          joint.setLimits(...limits);
          joint.configureMotorPosition(T.MathUtils.clamp(bone.rotation.x,...limits),4,0.65);
        }
      }
      const part={bone,rb,start,rot,initial:bone.quaternion.clone(),offset:bone.position.clone()};
      this.parts.push(part);
      return part;
    };
    const hips=add(b.hips,null,null,0.15,12);
    const trunk=add(b.torso,hips,b.head,0.165,24,[-0.52,0.74]);
    add(b.head,trunk,null,0.13,5,[-0.58,0.58]);
    for(const [s,i] of [['r',0],['l',1]]) {
      const thigh=add(b[s+'Leg'],hips,b[s+'Knee'],0.092,7,[-1.75,0.65]);
      add(b[s+'Knee'],thigh,detail.feet[i],0.075,4,[0,2.28]);
      const arm=add(b[s+'Arm'],trunk,b[s+'Elbow'],0.068,3);
      add(b[s+'Elbow'],arm,detail.palms[i],0.057,2,[-2.38,0.08]);
    }
    const vel=actor.vel;
    for(const {rb} of this.parts) rb.setLinvel({x:vel.x*0.47,y:Math.min(2,vel.y),z:vel.z*0.47},true);
    const tilt=new T.Vector3(actor.fallForward?2.4:-2.4,0,actor.deathSide*3)
      .applyQuaternion(actor.mesh.quaternion);
    trunk.rb.setAngvel(tilt,true);
    active.add(this);
  }

  update(dt) {
    if(!this.world) return;
    this.age+=dt;
    this.acc+=Math.min(dt,0.05);
    while(this.acc>=1/60) {
      this.world.step();
      this.acc-=1/60;
    }
    const t=T.MathUtils.smoothstep(this.age,0,0.15);
    for(const part of this.parts) {
      const {bone,rb}=part;
      const parent=bone.parent;
      parent.getWorldQuaternion(inv).invert();
      temp.copy(rb.rotation()).premultiply(inv);
      bone.quaternion.copy(part.initial).slerp(temp,t);
      if(part===this.parts[0]) {
        point.copy(rb.translation());
        bone.position.copy(part.offset).lerp(parent.worldToLocal(point),t);
      }
      bone.updateWorldMatrix(false,false);
    }
    if(this.age>4.5 || (this.age>0.9 && this.parts.every(p=>p.rb.isSleeping()))) this.stop();
  }
  stop() {
    this.world?.free();
    this.world=null;
    this.parts.length=0;
    active.delete(this);
  }
}

export function updateFall(actor,boxes,dt) {
  if(!R || !actor.mesh.userData.glbRig || actor.fixedPos) return false;
  if(!actor.fall) {
    if(actor.deadTimer>0.1) return false;
    if(active.size>=5) active.values().next().value.stop();
    actor.fall=new Fall(actor,boxes);
  }
  actor.fall.update(dt);
  return true;
}

export function clearFalls() {
  for(const fall of active) fall.stop();
}
