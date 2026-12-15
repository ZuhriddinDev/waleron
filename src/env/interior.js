import * as T from 'three';
import {makeBoxCollider,rayAABB} from '../engine/physics.js';

// A single opaque wall must hide all eight corners of the prop.
export function occluded(p,box,walls) {
  for(const wall of walls) {
    if(wall.broken || wall.noSolid) continue;
    let hidden=true;
    for(let i=0;i<8;i++) {
      const x=i&1?box.minx:box.maxx,y=i&2?box.miny:box.maxy,z=i&4?box.minz:box.maxz;
      const t=rayAABB(p.x,p.y,p.z,x-p.x,y-p.y,z-p.z,wall,1);
      if(t<=0 || t>=1) {hidden=false;break;}
    }
    if(hidden) return true;
  }
  return false;
}

export function fitInterior(g,colliders,walls,crate,doorW,frontZ,floorH,mats) {
  const {x,y,z}=g.position;
  const door=new T.Mesh(new T.BoxGeometry(doorW,2.48,0.12),mats.timber);
  door.position.set(doorW,floorH+1.24,frontZ-Math.sign(frontZ)*0.26);
  g.add(door);
  const box=makeBoxCollider(x,y+door.position.y,z+door.position.z,doorW,2.48,0.12,'wood');
  box.noSolid=box.noShoot=true;
  box.interactive={
    label:'[H] · Eshik',
    use(player,hud) {
      if(box.noSolid && Math.abs(player.pos.z-z-door.position.z)<0.55 &&
        Math.abs(player.pos.x-x)<doorW/2+0.4) return hud.showToast('Eshikdan bir qadam chekining');
      box.noSolid=box.noShoot=!box.noSolid;
      door.position.x=box.noSolid?doorW:0;
      hud.showToast(box.noSolid?'Eshik ochildi':'Eshik yopildi');
    }
  };
  colliders.push(box);
  const prop=walls.pop();
  prop.interior={crate,walls};
  const lamp=new T.LOD();
  const mat=new T.MeshBasicMaterial({color:0x514735});
  lamp.addLevel(new T.Mesh(new T.CylinderGeometry(0.09,0.12,0.24,14),mat),0);
  lamp.addLevel(new T.Mesh(new T.BoxGeometry(0.18,0.24,0.18),mat),12,0.15);
  lamp.addLevel(new T.Group(),36,0.1);
  lamp.position.y=0.59;
  crate.add(lamp);
  const light=new T.PointLight(0xffda91,0,4);
  light.position.y=0.82;
  crate.add(light);
  light.visible=false;
  prop.interactive={
    label:'[H] · Chiroq',
    use(player,hud) {
      light.visible=!light.visible;
      light.intensity=light.visible?6:0;
      mat.color.setHex(light.visible?0xffdda0:0x514735);
      hud.showToast(light.visible?'Chiroq yoqildi':'Chiroq o‘chirildi');
    }
  };
}
