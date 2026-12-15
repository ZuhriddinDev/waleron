import * as T from 'three';
import { makeBoxCollider, getTerrainHeight } from '../engine/physics.js';
import { buildEnterableMilitaryBuilding } from '../env/structuresBuilder.js';

const smooth=T.MathUtils.smoothstep;
const river=z=>66+Math.sin(z*0.034)*5;
export function valleyHeight(x,z) {
  const edge=Math.max(Math.abs(x),Math.abs(z+80));
  const hills=smooth(edge,176,250)*(18+10*Math.sin(x*0.052)*Math.cos(z*0.04));
  const channel=1-smooth(Math.abs(x-river(z)),4,8);
  const underpass=(1-smooth(Math.abs(x+115),6,11))*(1-smooth(Math.abs(z+165),13,29));
  return hills-1.15*channel-3.2*underpass;
}

const sites=[
  [-110,20,'Qishloq'],[-115,-162,'Yerosti yo‘li'],[66,-76,'Ko‘prik'],
  [132,-150,'Zavod'],[122,46,'Qarag‘ayzor'],[0,-255,'Dovon']
];
const roads=[
  [[-110,20],[0,20],[66,20],[122,46],[150,20]],
  [[-110,20],[-115,-162],[0,-255],[132,-150],[150,20]],
  [[-115,-76],[0,-76],[66,-76],[150,-76]],
  [[-115,-162],[0,-162],[66,-162],[132,-150]]
];

export class Valley {
  constructor(root,boxes) {
    this.root=root;
    this.roads=roads;
    this.sites=sites.map(([x,z,name])=>({x,z,name,seen:false}));
    this.chunks=new Map();
    this.tiles=new T.Group();
    root.add(this.tiles);
    this.trunk=new T.CylinderGeometry(0.13,0.24,3,6);
    this.crown=new T.ConeGeometry(1.6,5.7,8);
    this.bark=new T.MeshStandardMaterial({color:0x51392f});
    this.needle=new T.MeshStandardMaterial({color:0x244831,flatShading:true});
    const cement=new T.MeshStandardMaterial({color:0xb5a491});
    const brick=new T.MeshStandardMaterial({color:0x995941});
    const wood=new T.MeshStandardMaterial({color:0x785639});
    const box=(x,y,z,w,h,d,mat=cement)=>{
      const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
      mesh.position.set(x,y,z);
      mesh.castShadow=mesh.receiveShadow=true;
      root.add(mesh);
      boxes.push(makeBoxCollider(x,y,z,w,h,d,mat===wood?'wood':'concrete'));
    };
    // Water follows the recessed riverbed. Three raised decks connect both banks.
    const water=new T.PlaneGeometry(10,360,1,180);
    water.rotateX(-Math.PI/2);
    const p=water.attributes.position;
    for(let i=0;i<p.count;i++) {
      const z=p.getZ(i)-80;
      p.setXYZ(i,p.getX(i)+river(z),-0.36,z);
    }
    root.add(new T.Mesh(water,new T.MeshStandardMaterial({color:0x397882,roughness:0.24})));
    for(const z of [20,-76,-162]) {
      box(river(z),0,z,22,0.28,6,wood);
      for(const s of [-1,1]) box(river(z),0.62,z+s*2.9,18,1,0.15,wood);
    }
    for(const x of [-138,-86]) for(const z of [-34,4,47]) {
      buildEnterableMilitaryBuilding(root,boxes,x,z,{w:12,d:10,doorSide:z===47?-1:1});
      // External stairs to a walkable roof.
      for(let i=0;i<14;i++) box(x+7,(i+1)*0.1485,z+5-i*0.69,2.1,(i+1)*0.297,0.7);
    }
    // Recessed cellar, ramped on both ends, with a roof at street level.
    box(-115,-0.17,-165,14,0.34,24);
    for(const x of [-120,-110]) box(x,-1.7,-165,0.4,3.4,24,brick);
    for(const z of [-174,-165,-156]) {
      const lamp=new T.Mesh(new T.BoxGeometry(1,0.09,0.2),new T.MeshBasicMaterial({color:0xffdb95}));
      lamp.position.set(-115,-0.39,z);
      root.add(lamp);
    }
    // Warehouse with an open central aisle and a mezzanine.
    for(const x of [119,145]) {
      box(x,4,-150,0.55,8,36,brick);
      for(const z of [-163,-150,-137]) box(x+(x===119?3:-3),2,z,0.7,4,0.7);
    }
    box(132,8.1,-150,27,0.4,37);
    box(123,4,-150,8,0.3,36);
    for(let i=0;i<14;i++) box(125,(i+1)*0.148,-122-i*0.75,3,(i+1)*0.296,0.78);
    for(let i=0;i<3;i++) {
      const stack=new T.Mesh(new T.CylinderGeometry(1.2,2,22,12),brick);
      stack.position.set(153,11,-161+i*9);
      root.add(stack);
      boxes.push(makeBoxCollider(153,11,-161+i*9,3.4,22,3.4));
    }
    const dirt=new T.MeshStandardMaterial({color:0x96805d,roughness:1});
    for(const road of roads) for(let i=1;i<road.length;i++) {
      const [ax,az]=road[i-1],[bx,bz]=road[i];
      const len=Math.hypot(bx-ax,bz-az),steps=Math.ceil(len/2);
      const geo=new T.PlaneGeometry(4,len,1,steps);
      geo.rotateX(-Math.PI/2);
      geo.rotateY(Math.atan2(bx-ax,bz-az));
      geo.translate((ax+bx)/2,0,(az+bz)/2);
      const attr=geo.attributes.position;
      for(let j=0;j<attr.count;j++) attr.setY(j,valleyHeight(attr.getX(j),attr.getZ(j))+0.035);
      geo.computeVertexNormals();
      const strip=new T.Mesh(geo,dirt);
      strip.receiveShadow=true;
      root.add(strip);
    }
    for(const site of this.sites) {
      const flag=new T.Group();
      const pole=new T.Mesh(new T.CylinderGeometry(0.04,0.06,4,6),wood);
      pole.position.y=2;
      const marker=new T.Mesh(new T.BoxGeometry(1.45,0.84,0.04),new T.MeshBasicMaterial({color:0xffb538}));
      marker.position.set(0.74,3.5,0);
      flag.add(pole,marker);
      flag.position.set(site.x,getTerrainHeight(site.x,site.z)+0.18,site.z);
      site.marker=marker;
      root.add(flag);
    }
  }

  loadTile(x,z) {
    const group=new T.Group(),dummy=new T.Object3D();
    const trunks=new T.InstancedMesh(this.trunk,this.bark,44);
    const crowns=new T.InstancedMesh(this.crown,this.needle,44);
    let n=0;
    for(let i=0;i<44;i++) {
      const seed=x*177+z*331+i*13.5;
      const wx=x*50+25+Math.sin(seed*9.36)*24,wz=z*50+25+Math.cos(seed*3.37)*24;
      if(Math.abs(wx)<34 || Math.abs(wx-river(wz))<9 || Math.abs(wx+115)<35 && wz<65 && wz>-196 ||
        wx>112 && wx<160 && wz<-112 && wz>-182 || Math.abs(wz+76)<4 || Math.abs(wz+162)<4 || Math.abs(wz-20)<4) continue;
      if(i>13 && !(wx>83 && wz>24)) continue;
      const y=valleyHeight(wx,wz),s=1+Math.cos(seed)*0.32;
      dummy.scale.setScalar(s);
      dummy.position.set(wx,y+1.4*s,wz);
      dummy.updateMatrix();
      trunks.setMatrixAt(n,dummy.matrix);
      dummy.position.y=y+4.4*s;
      dummy.updateMatrix();
      crowns.setMatrixAt(n++,dummy.matrix);
    }
    trunks.count=crowns.count=n;
    group.add(trunks,crowns);
    this.tiles.add(group);
    this.chunks.set(x+','+z,{x,z,group});
  }

  update(pos,hud) {
    const x=Math.floor(pos.x/50),z=Math.floor(pos.z/50);
    if(this.cx!==x || this.cz!==z) {
      this.cx=x;this.cz=z;
      for(const [k,tile] of this.chunks) if(Math.abs(tile.x-x)>2 || Math.abs(tile.z-z)>2) {
        tile.group.removeFromParent();
        for(const mesh of tile.group.children) mesh.dispose();
        this.chunks.delete(k);
      }
      for(let a=x-2;a<=x+2;a++) for(let b=z-2;b<=z+2;b++)
        if(!this.chunks.has(a+','+b)) this.loadTile(a,b);
    }
    for(const site of this.sites) if(!site.seen && (pos.x-site.x)**2+(pos.z-site.z)**2<36 &&
        Math.abs(pos.y-site.marker.parent.position.y)<2.5) {
      site.seen=true;
      site.marker.material.color.setHex(0x68ebaa);
      const count=this.sites.filter(s=>s.seen).length;
      hud.showToast(site.name+' · '+count+'/6'+(count===6?' · Barcha manzillar topildi!':''));
    }
  }
  dispose() {
    this.tiles.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    this.chunks.clear();
  }
}
