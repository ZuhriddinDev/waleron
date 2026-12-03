import * as THREE from 'three';
import { getTerrainHeight, raycastWorld } from '../../engine/physics.js';
import { sound } from '../../audio/sound.js';
import { settings, formatKeyCode } from '../../settings/settings.js';
import { T72Tank } from './tank.js';
import { BTR80 } from './btr.js';

/**
 * Jang maydonidagi barcha T-72 Tanklar, BTR-80 zirhli texnikalar va ularning
 * uchuvchi snaryadlarini (125mm to'p snaryadi + 14.5mm KPVT) boshqaruvchi tizim.
 */
export class VehicleManager {
  constructor(scene, particles, colliders) {
    this.scene = scene;
    this.particles = particles;
    this.colliders = colliders;
    this.vehicles = [];
    this.shells = [];
    this.controlled = null;

    this.shellGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.42, 8);
    this.shellGeo.rotateX(Math.PI / 2);
    this.shellMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });
    this.kpvtGeo = new THREE.BoxGeometry(0.05, 0.05, 0.85);
    this.kpvtMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  }

  addTank(opts) {
    const t = new T72Tank(this.scene, this.particles, opts);
    this.vehicles.push(t);
    this.colliders.push(t.collider);
    return t;
  }

  addTunguska(opts) {
    const t = new T72Tank(this.scene, this.particles, { ...opts, faction: 'enemy', variant: 'tunguska' });
    this.vehicles.push(t);
    this.colliders.push(t.collider);
    return t;
  }

  addBTR(opts) {
    const b = new BTR80(this.scene, this.particles, opts);
    this.vehicles.push(b);
    this.colliders.push(b.collider);
    return b;
  }

  addMRAP(opts) {
    const b = new BTR80(this.scene, this.particles, { ...opts, faction: opts?.faction || 'ally', variant: 'mrap' });
    this.vehicles.push(b);
    this.colliders.push(b.collider);
    return b;
  }

  spawnShell = (cfg) => {
    const mesh = new THREE.Mesh(
      cfg.isHeavyShell ? this.shellGeo : this.kpvtGeo,
      cfg.isHeavyShell ? this.shellMat : this.kpvtMat
    );
    mesh.position.copy(cfg.origin);
    mesh.lookAt(cfg.origin.clone().add(cfg.dir));
    this.scene.add(mesh);

    this.shells.push({
      mesh,
      vel: cfg.dir.clone().multiplyScalar(cfg.speed),
      gravity: cfg.gravity,
      radius: cfg.radius,
      damage: cfg.damage,
      faction: cfg.faction,
      isHeavyShell: cfg.isHeavyShell,
      life: 3.5,
    });
  };

  mountVehicle(veh, player, squad, hud) {
    if (!veh || !veh.alive || this.controlled) return;
    this.controlled = veh;
    veh.playerControlled = true;
    veh.thirdPersonCam = false;
    veh.turretYaw = 0;
    veh.gunPitch = 0.02;
    sound.startVehicleEngine(veh.type === 'tank');

    if (veh.type === 'btr' && squad) {
      veh.carryingSquad = true;
    }
    hud?.showToast(`${veh.label} BOSHQARUVI QABUL QILINDI · [V] KAMERA · [E] TUSHISH`);
  }

  dismountVehicle(player, squad) {
    const veh = this.controlled;
    if (!veh) return;
    veh.playerControlled = false;
    veh.speed = 0;
    sound.stopVehicleEngine();

    // O'yinchini texnika yoniga xavfsiz tushirish
    const rightX = Math.cos(veh.yaw) * 2.8;
    const rightZ = -Math.sin(veh.yaw) * 2.8;
    const exitX = veh.pos.x + rightX;
    const exitZ = veh.pos.z + rightZ;
    player.pos.set(exitX, getTerrainHeight(exitX, exitZ), exitZ);
    player.vel.set(0, 0, 0);
    player.yaw = veh.yaw;
    player.camera.rotation.order = 'YXZ';

    if (veh.carryingSquad && squad) {
      veh.carryingSquad = false;
      squad.members.forEach((m, idx) => {
        const sx = veh.pos.x - rightX + (idx * 1.4 - 0.7);
        const sz = veh.pos.z - rightZ + 1.5;
        m.pos.set(sx, getTerrainHeight(sx, sz), sz);
        m.mesh.visible = true;
      });
    }
    this.controlled = null;
  }

  aliveEnemyVehicles() {
    return this.vehicles.filter((v) => v.faction === 'enemy' && v.alive);
  }

  applyExplosionDamage(center, radius, maxDamage, onVehicleDestroyed) {
    for (const v of this.vehicles) {
      if (!v.alive) continue;
      const d = v.pos.distanceTo(center);
      if (d < radius + 2.4) {
        const dmg = maxDamage * Math.max(0.25, 1 - d / (radius + 2.8));
        if (v.takeDamage(dmg, true)) {
          onVehicleDestroyed?.(v);
        }
      }
    }
  }

  raycastEnemyVehicle(origin, dir, maxDist) {
    let best = null;
    for (const v of this.vehicles) {
      if (v.faction !== 'enemy' || !v.alive) continue;
      const h = v.raycastHit(origin, dir, best ? best.t : maxDist);
      if (h) best = { vehicle: v, ...h };
    }
    return best;
  }

  update(dt, { input, player, squad, hud, enemies, enemyCallbacks, onVehicleDestroyed, onRangeTargetShellHit }) {
    const iKey = settings.current.controls.interact || 'KeyE';
    let promptText = null;

    // Boshqariladigan texnikaga chiqish / tushish
    if (this.controlled) {
      const v = this.controlled;
      if (!v.alive) {
        this.dismountVehicle(player, squad);
      } else {
        player.pos.copy(v.pos);
        player.vel.set(0, 0, 0);
        const reloadTxt = v.type === 'tank'
          ? (v.reloadCd > 0 ? `O'QLANMOQDA ${v.reloadCd.toFixed(1)}s` : '125MM SHAY')
          : '14.5MM KPVT SHAY';
        const hpPct = Math.round((v.hp / v.maxHp) * 100);
        hud.setWaveCounter(`⚙ ${v.label} · ZIRH: ${hpPct}% · ${reloadTxt} · [V] PRITSEL · [${formatKeyCode(iKey)}] TUSHISH`);

        if (input.wasPressed(iKey)) {
          hud.setWaveCounter(null);
          this.dismountVehicle(player, squad);
        }
      }
    } else {
      for (const v of this.vehicles) {
        if (v.driveable && v.alive && player.pos.distanceTo(v.pos) <= 4.8) {
          promptText = `[${formatKeyCode(iKey)}] — ${v.label}NI BOSHQARISH`;
          if (input.wasPressed(iKey)) {
            this.mountVehicle(v, player, squad, hud);
            promptText = null;
          }
          break;
        }
      }
    }

    const allyTargets = this.vehicles.filter((v) => v.faction === 'ally' && v.alive);

    for (const v of this.vehicles) {
      v.update(dt, {
        input: v.playerControlled ? input : null,
        player,
        squad,
        enemies,
        allyTargets,
        obstacles: this.vehicles,
        worldColliders: this.colliders,
        spawnShell: this.spawnShell,
      });
    }

    // Uchuvchi snaryadlar fizikasi va portlashi
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      s.vel.y -= s.gravity * dt;

      const prev = s.mesh.position.clone();
      const stepDist = s.vel.length() * dt;
      const stepDir = s.vel.clone().normalize();

      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.lookAt(s.mesh.position.clone().add(s.vel));

      if (s.isHeavyShell) {
        this.particles.spawnOne({
          pos: s.mesh.position.clone(),
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.4, (Math.random() - 0.5) * 1.2),
          life: 0.45,
          size: 0.22,
          grow: 2.0,
          grav: -0.3,
          color: 0x94a3b8,
        });
      }

      let hitPoint = null;
      const gy = getTerrainHeight(s.mesh.position.x, s.mesh.position.z) + 0.08;
      if (s.mesh.position.y <= gy) {
        hitPoint = new THREE.Vector3(s.mesh.position.x, gy, s.mesh.position.z);
      }
      if (!hitPoint) {
        for (const v of this.vehicles) {
          if (!v.alive || v.faction === s.faction) continue;
          const vh = v.raycastHit(prev, stepDir, stepDist + 0.6);
          if (vh) { hitPoint = vh.point; break; }
        }
      }
      if (!hitPoint && enemies && s.faction === 'ally') {
        for (const e of enemies) {
          if (!e.alive) continue;
          const eh = e.raycastHit(prev, stepDir, stepDist + 0.6);
          if (eh) { hitPoint = prev.clone().addScaledVector(stepDir, eh.t); break; }
        }
      }
      if (!hitPoint) {
        const wHit = raycastWorld(prev, stepDir, stepDist, this.colliders, false);
        if (wHit && !this.vehicles.some((v) => v.collider === wHit.collider && v.faction === s.faction)) {
          hitPoint = wHit.point;
        }
      }

      if (hitPoint || s.life <= 0) {
        const p = hitPoint || s.mesh.position.clone();
        this.scene.remove(s.mesh);
        this.shells.splice(i, 1);

        if (s.isHeavyShell) {
          this.particles.spawnExplosion(p, 2.1);
          sound.explosion(p);
        } else {
          this.particles.spawnImpact(p, 'metal');
          sound.bulletImpact(p, 'metal');
        }

        onRangeTargetShellHit?.(p, s.radius, s.damage);

        // Nishonlarga radius zarari
        for (const v of this.vehicles) {
          if (!v.alive || v.faction === s.faction) continue;
          const d = v.pos.distanceTo(p);
          if (d < s.radius + 2.2) {
            if (v.takeDamage(s.damage * (1 - d / (s.radius + 3.0)), true)) {
              onVehicleDestroyed?.(v);
            }
          }
        }
        if (s.faction === 'ally' && enemies) {
          for (const e of enemies) {
            if (!e.alive) continue;
            const d = e.pos.distanceTo(p);
            if (d < s.radius) {
              if (e.takeDamage(s.damage * (1 - d / s.radius))) {
                player.stats.kills++;
                enemyCallbacks?.onVehicleKilledEnemy?.(e);
              }
            }
          }
        } else if (s.faction === 'enemy' && player.alive && !this.controlled) {
          const dp = player.pos.distanceTo(p);
          if (dp < s.radius) {
            player.addShake(0.65);
            enemyCallbacks?.onHitPlayer?.(Math.round(28 * (1 - dp / s.radius)), p);
          }
        }
      }
    }

    return promptText;
  }

  clear() {
    if (this.controlled) {
      sound.stopVehicleEngine();
      this.controlled = null;
    }
    for (const v of this.vehicles) {
      const idx = this.colliders.indexOf(v.collider);
      if (idx !== -1) this.colliders.splice(idx, 1);
      v.dispose();
    }
    for (const s of this.shells) this.scene.remove(s.mesh);
    this.vehicles = [];
    this.shells = [];
  }

  dispose() {
    this.clear();
  }
}
