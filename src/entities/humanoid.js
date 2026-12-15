import * as T from 'three';

// Keep the original eleven joint indices stable for cached GLB templates.
export function extendRig(bones, meta) {
  const [hips,torso,head,,lk,,rk,ra,re,la,le]=bones;
  function joint(parent,name,x,y,z) {
    const b=new T.Bone();
    b.name=name;
    b.position.set(x,y,z);
    parent.add(b);
    bones.push(b);
    return b;
  }
  const palms=[],feet=[],digits=[];
  for(const [side,sign,elbow,knee,axis] of [
    ['r',1,re,rk,meta.bindLowerR],['l',-1,le,lk,meta.bindLowerL]
  ]) {
    const wrist=joint(elbow,side+'Wrist',0,0,0);
    wrist.position.copy(axis).multiplyScalar(meta.lowerLen);
    palms.push(wrist);
    const foot=joint(knee,side+'Foot',0,-meta.shinFootLen+0.075,0);
    feet.push(foot);
    joint(foot,side+'Toe',0,-0.045,-0.105);
    for(let i=0;i<5;i++) {
      let parent=wrist;
      for(let j=0;j<3;j++) {
        parent=joint(parent,side+['Thumb','Index','Middle','Ring','Little'][i]+(j+1),
          i===0 && !j ? -sign*0.025 : 0,j===0?-0.036:-0.023,j===0?(i-2)*0.019:0);
        digits.push(parent);
      }
    }
  }
  function insert(parent,child,name,fraction) {
    const b=joint(parent,name,0,0,0);
    b.position.copy(child.position).multiplyScalar(fraction);
    child.position.sub(b.position);
    b.add(child);
    return b;
  }
  const neck=insert(torso,head,'neck',0.88);
  for(const [arm,side] of [[ra,'r'],[la,'l']]) {
    const clav=joint(torso,side+'Clavicle',0,arm.position.y,0);
    arm.position.y=0;
    clav.add(arm);
  }
  joint(head,'jaw',0,0.036,-0.068);
  joint(head,'eyeL',-0.031,0.125,-0.084);
  joint(head,'eyeR',0.031,0.125,-0.084);
  const spine=insert(hips,torso,'spine',0.4);
  insert(spine,torso,'spineUpper',0.5);
  const mixer=new T.AnimationMixer(spine);
  const breath=new T.AnimationClip('Breath',3.6,[
    new T.NumberKeyframeTrack('.rotation[x]',[0,0.85,1.65,2.6,3.6],[0,0.006,0.012,0.005,0])
  ]);
  mixer.clipAction(breath).play();
  return {palms,feet,digits,neck,mixer};
}

// Split the lower limb influences without changing the sum of the skin weights.
export function weightExtremities(geo,meta) {
  const {position:p,skinWeight:w,skinIndex:b}=geo.attributes;
  const v=new T.Vector3();
  for(let i=0;i<p.count;i++) {
    const primary=b.getX(i),lower=b.getZ(i);
    const right=lower===8;
    if(right || lower===10) {
      const hand=right?11:29;
      const wrist=meta.wrist;
      v.set(Math.abs(p.getX(i))-wrist.x,p.getY(i)-wrist.y,p.getZ(i)-wrist.z);
      const along=v.dot(meta.bindLowerR);
      if(along < -0.035 || v.lengthSq()>0.036) continue;
      const influence=w.getZ(i)*T.MathUtils.smoothstep(along,-0.035,0.022);
      w.setZ(i,w.getZ(i)-influence);
      const finger=T.MathUtils.clamp(Math.round(v.z/0.019)+2,0,4);
      const segment=T.MathUtils.clamp(Math.floor((along-0.036)/0.023),0,2);
      b.setW(i,along>0.036?hand+3+3*finger+segment:hand);
      w.setW(i,influence);
    } else if((primary===3 || primary===5) && p.getY(i)<0.13) {
      const foot=primary===5?12:30;
      const f=w.getY(i)*(1-T.MathUtils.smoothstep(p.getY(i),0.04,0.13));
      w.setY(i,w.getY(i)-f);
      b.setW(i,foot+(p.getZ(i)<-0.11?1:0));
      w.setW(i,f);
    } else if(primary===2 && p.getZ(i)<-0.055) {
      const y=p.getY(i)-meta.height*0.84;
      if(y>0.01 && y<0.065) b.setX(i,50);
      else if(Math.abs(y-0.125)<0.012 && Math.abs(p.getX(i))<0.055) b.setX(i,p.getX(i)<0?51:52);
    }
  }
}

export function articulate(rig,ud,opts) {
  const {feet,palms,digits,neck}=rig.detail;
  const bones=rig.skinned.skeleton.bones;
  const near=ud.detailDistance<15 || ud.detailDistance==null;
  const curl=opts.surrendered?0:ud.weapon?.visible?0.49:0.14;
  if(near || rig.near!==near) {
    for(let i=0;i<digits.length;i++) {
      const sign=i<15?1:-1;
      digits[i].rotation.z=near?-sign*curl*(i%15<3?0.54:1):0;
    }
    bones[50].rotation.x=near && opts.talking?0.095*(1+Math.sin(performance.now()*0.019)):0;
    bones[51].rotation.y=bones[52].rotation.y=near?ud.head.rotation.y*0.18:0;
    rig.near=near;
  }
  for(let i=0;i<2;i++) {
    const leg=i?ud.lLeg:ud.rLeg;
    const angle=leg.rotation.x+(leg.userData.knee?.rotation.x||0);
    feet[i].rotation.x=T.MathUtils.clamp(-angle*0.65,-0.66,0.48);
    feet[i].children[0].rotation.x=Math.max(0,angle)*0.08;
    palms[i].rotation.z=(i?1:-1)*curl*0.19;
  }
  neck.rotation.y=ud.head.rotation.y*0.22;
}
