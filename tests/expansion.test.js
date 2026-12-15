import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {extendRig,weightExtremities} from '../src/entities/humanoid.js';
import {makeBoxCollider,setActiveTerrain} from '../src/engine/physics.js';
import {preparePhysics,updateFall} from '../src/engine/ragdoll.js';
import {findRoute} from '../src/ai/walkMesh.js';
import {Patrol} from '../src/ai/patrol.js';

function fixture() {
  const names=['hips','torso','head','lLeg','lKnee','rLeg','rKnee','rArm','rElbow','lArm','lElbow'];
  const mesh=new T.Group(),bones={};
  const list=names.map((name,i)=>{
    const bone=bones[name]=new T.Bone();
    bone.name=name;
    (i===0?mesh:bones[names[[0,0,1,0,3,0,5,1,7,1,9][i]]]).add(bone);
    bone.position.fromArray([[0,0.92,0],[0,0.06,0],[0,0.51,0],[-0.1,-0.04,0],[0,-0.4,0],
      [0.1,-0.04,0],[0,-0.4,0],[0.21,0.38,0],[0,-0.28,0],[-0.21,0.38,0],[0,-0.28,0]][i]);
    return bone;
  });
  const meta={bindLowerR:new T.Vector3(0,-1,0),bindLowerL:new T.Vector3(0,-1,0),lowerLen:0.26,shinFootLen:0.48,
    wrist:new T.Vector3(0.21,0.82,0),height:1.8};
  const detail=extendRig(list,meta);
  mesh.userData.glbRig={bones,detail};
  return {mesh,list,bones,meta,pos:new T.Vector3(),vel:new T.Vector3(0.8,0,1),deathSide:0.2};
}

test('55 joint hierarchy keeps hands and feet weighted',()=>{
  const {list,meta}=fixture();
  assert.equal(new Set(list.map(b=>b.name)).size,55);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0.21,0.75,0,0.1,0.01,0],3));
  g.setAttribute('skinIndex',new T.Float32BufferAttribute([1,7,8,0,5,6,3,0],4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0],4));
  weightExtremities(g,meta);
  for(let i=0;i<2;i++){
    const w=new T.Vector4().fromBufferAttribute(g.attributes.skinWeight,i);
    assert.ok(Math.abs(w.x+w.y+w.z+w.w-1)<0.0001);
    assert.ok(g.attributes.skinIndex.getW(i)>=11);
  }
});

test('Rapier settles and releases the simulation',async()=>{
  setActiveTerrain({height:()=>0});
  await preparePhysics();
  const actor=fixture();
  for(let i=0;i<300;i++) assert.ok(updateFall(actor,[],1/60));
  assert.equal(actor.fall.world,null);
  assert.ok(actor.bones.hips.position.y<0.55 && actor.bones.hips.position.y>0);
  for(const bone of actor.list) assert.ok(Number.isFinite(bone.quaternion.length()));
});

test('navigation routes around closed panels and takes the direct route after opening',()=>{
  setActiveTerrain({height:()=>0});
  const start={x:0,y:0,z:0},goal={x:0,y:0,z:-9};
  const wall=makeBoxCollider(0,1,-4,5,2,0.3);
  const path=findRoute(start,goal,[wall]);
  assert.ok(path.some(node=>Math.abs(node.x)>2.5));
  wall.noSolid=true;
  assert.deepEqual(findRoute(start,goal,[wall]),[]);
});

test('patrol displacement is stable across refresh rates',()=>{
  function travel(fps) {
    const p=new Patrol(), home=new T.Vector3(), pos=home.clone();
    for(let i=0;i<fps*2;i++) pos.addScaledVector(p.update(1/fps,pos,home,10,[]),1/fps);
    return pos.z;
  }
  assert.ok(Math.abs(travel(30)-travel(144))<0.01);
});
