import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { read } from 'three/addons/libs/ktx-parse.module.js';
import { makeBoxCollider } from '../src/engine/physics.js';
import { LivingWorld, weatherAt, packKTX } from '../src/env/livingWorld.js';
import { fitInterior, occluded } from '../src/env/interior.js';
import { vaultImpulse } from '../src/player/vault.js';
import { matchPose, solveLeg } from '../src/entities/locomotion.js';
import { Personality } from '../src/ai/personality.js';

test('weather, pooled drops, NPC memory and mission cleanup',()=>{
  for(const fog of [new T.Fog(0,1,250),new T.FogExp2(0,0.002)]) {
    const scene=new T.Scene();
    scene.fog=fog;
    const tint=new T.Vector3();
    const world=new LivingWorld(scene,{gradePass:{uniforms:{uWeather:{value:tint}}}},{},false);
    const actor={pos:new T.Vector3(),vel:new T.Vector3(),state:'PATROL'};
    const buffer=world.streaks.geometry.attributes.position;
    for(let i=0;i<1200;i++) world.update(0.2,{enemies:[actor]},{members:[]},actor,{},{});
    assert.deepEqual(actor.mind.memory,['rain','dust']);
    assert.equal(buffer,world.streaks.geometry.attributes.position);
    assert.equal(weatherAt(300).night,1);
    world.dispose();
    assert.equal(scene.children.length,0);
    assert.equal(fog.far??fog.density,fog.isFog?250:0.002);
    assert.equal(tint.x,1);
  }
});

test('tired NPC pauses and resumes patrol',()=>{
  const m=new Personality();
  const actor={state:'PATROL',vel:new T.Vector3(1,0,0)};
  m.fatigue=0.9;
  m.update(actor,0.2,'clear');
  assert.equal(m.pace,0);
  actor.vel.x=0;
  for(let i=0;i<22;i++) m.update(actor,0.2,'clear');
  assert.ok(m.pace>0);
});

test('door, lamp and conservative occlusion',()=>{
  const wall=makeBoxCollider(0,1,2,4,3,0.2);
  const prop=makeBoxCollider(0,1,0,1,1,1);
  assert.ok(occluded(new T.Vector3(0,1,4),prop,[wall]));
  assert.ok(!occluded(new T.Vector3(10,1,4),prop,[wall]));
  const crate=new T.Group(), boxes=[];
  fitInterior(new T.Group(),boxes,[wall,prop],crate,2.3,3,0.24,{timber:new T.MeshBasicMaterial()});
  const hud={showToast(){}},player={pos:new T.Vector3(0,0,4)};
  boxes[0].interactive.use(player,hud);
  assert.equal(boxes[0].noSolid,false);
  prop.interactive.use(player,hud);
  assert.equal(crate.children[1].visible,true);
});

test('vault requires clearance, IK shortens raised leg',()=>{
  const b=makeBoxCollider(0,0.7,-1,2,1.4,0.7),p=new T.Vector3();
  assert.ok(vaultImpulse(p,0,[b])>7.4);
  assert.equal(vaultImpulse(p,0,[b,makeBoxCollider(0,2,-1,2,0.1,1)]),0);
  const leg=new T.Group();
  leg.userData.knee=new T.Group();
  const pose=matchPose({lLeg:leg},3.2,0,0.016);
  assert.equal(pose.speed,3.2);
  solveLeg(leg,0.1,0,0,1);
  assert.ok(leg.userData.knee.rotation.x>0.5);
});

test('weather worker produces BC1 KTX2 and uncompressed fallback',async()=>{
  let output;
  globalThis.self={postMessage(data){output=data;}};
  await import('../src/env/weather.worker.js');
  await self.onmessage({data:{bc1:true}});
  assert.equal(read(packKTX(output.bytes)).levels[0].levelData.length,32768);
  await self.onmessage({data:{bc1:false}});
  assert.equal(output.bytes.length,65536);
  delete globalThis.self;
});
