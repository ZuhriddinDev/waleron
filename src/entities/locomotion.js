import { getTerrainHeight } from '../engine/physics.js';

// Sample procedural cycles once. Match desired velocity, foot phase and current pose.
const clips=[];
for(const speed of [0,1.45,2.3,3.2,4.6,6]) {
  const gain=Math.min(1.35,speed/3.2);
  for(let frame=0;frame<32;frame++) {
    const phase=frame*Math.PI/16;
    const s=Math.sin(phase), c=Math.cos(phase);
    clips.push({speed,s,c,hip:s*gain*0.62,left:Math.max(0,-c)*gain*0.85+0.06,
      right:Math.max(0,c)*gain*0.85+0.06});
  }
}

export function matchPose(ud,speed,phase,dt) {
  ud.matchDelay=(ud.matchDelay||0)-dt;
  if(ud.matchDelay>0 && ud.pose) return ud.pose;
  ud.matchDelay=0.045;
  const s=Math.sin(phase+speed*0.04), c=Math.cos(phase+speed*0.04);
  const current=ud.lLeg.rotation.x;
  let best=Infinity;
  for(const pose of clips) {
    const cost=(speed-pose.speed)**2*0.35+3*((s-pose.s)**2+(c-pose.c)**2)
      +(current-pose.hip)**2*0.45;
    if(cost<best) {best=cost;ud.pose=pose;}
  }
  return ud.pose;
}

// Solve the two-link leg in the sagittal plane, retaining the swing trajectory.
export function solveLeg(leg,offset,hip,knee,blend) {
  const joint=leg.userData.knee;
  if(!joint) return;
  const a=0.39,b=0.405;
  const down=a*Math.cos(hip)+b*Math.cos(hip+knee)-offset;
  const forward=a*Math.sin(hip)+b*Math.sin(hip+knee);
  const angle=Math.acos(Math.max(-1,Math.min(1,(down*down+forward*forward-a*a-b*b)/(2*a*b))));
  const target=Math.atan2(forward,down)-Math.atan2(b*Math.sin(angle),a+b*Math.cos(angle));
  leg.rotation.x+=(target-leg.rotation.x)*blend;
  joint.rotation.x+=(angle-joint.rotation.x)*blend;
}

export function fitFeet(ud,pose,blend) {
  const pos=ud.walker, yaw=ud.walkYaw;
  const ground=getTerrainHeight(pos.x,pos.z);
  const dx=Math.cos(yaw)*0.14,dz=-Math.sin(yaw)*0.14;
  const slope=Math.abs(pos.y-ground)<0.16 ?
    Math.max(-0.08,Math.min(0.08,(getTerrainHeight(pos.x+dx,pos.z+dz)-getTerrainHeight(pos.x-dx,pos.z-dz))/2)) : 0;
  solveLeg(ud.lLeg,Math.max(0,-2*slope),pose.hip,pose.left,blend);
  solveLeg(ud.rLeg,Math.max(0,2*slope),-pose.hip,pose.right,blend);
}
