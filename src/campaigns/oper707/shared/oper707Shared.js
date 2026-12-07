import { buildChapterGroundDetail } from './ChapterGroundDetail.js';
import { buildChapterArchitecture, markRoutePoint } from './ChapterArchitecture.js';
import { buildAaaTacticalArena } from './AaaTacticalArenaKit.js';
import { addMissionAtmosphere } from './MissionAtmosphere.js';
import { buildVolumetricAtmosphere } from './VolumetricAtmosphere.js';
import { buildTacticalLevelProps } from './TacticalLevelProps.js';
import { attachChapterBiomeDirector } from '../../../env/structuresBuilder.js';
import * as THREE from 'three';
import { AmmoCrateManager } from '../../../entities/ammoCrate.js';
import { GrenadeSystem } from '../../../weapons/grenade.js';
import { WeaponPickupManager } from '../../../weapons/weaponPickup.js';
import { VehicleManager } from '../../../entities/vehicles/vehicleManager.js';
import { TacticalHelicopterSystem } from '../../../entities/helicopter.js';
import { Enemy } from '../../../ai/enemy.js';
import { disposeSceneGraph } from '../../../engine/dispose.js';
import { sound } from '../../../audio/sound.js';
import { settings, formatKeyCode } from '../../../settings/settings.js';
import { normalizeOper707Id, OPER707_MISSIONS } from '../../../campaign/oper707Campaign.js';
import { updateSoldierAnimation } from '../../../entities/characterRig.js';
import { setEnemyFactionTheme } from '../../../entities/characterGlbRig.js';

export class RadioTimeline {
  constructor(hud) {
    this.hud = hud;
    this.timers = [];
  }

  play(lines = []) {
    this.clear();
    // Barcha dialog ovozlarini oldindan RAM buferiga yuklab qo'yamiz (0ms kechikish!)
    sound.preloadVoiceIds(lines.map((ln) => ln.voiceId || sound.resolveVoiceId(ln.text)));
    let accDelay = 200;
    for (const ln of lines) {
      const d = ln.delay !== undefined ? ln.delay : accDelay;
      const dur = ln.dur || 4.8;
      const id = setTimeout(() => {
        if (ln.mystery) sound.mysteryStatic();
        if (ln.medBeep) sound.medicalMonitorBeep(ln.weakBeep);
        this.hud.showRadio(ln.speaker, ln.text, dur, ln.voiceId || null, ln.worldPos || null);
      }, d);
      this.timers.push(id);
      accDelay = d + dur * 1000 + 320;
    }
  }

  after(ms, fn) {
    const id = setTimeout(fn, ms);
    this.timers.push(id);
    return id;
  }

  clear() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}

export class TacticalWaveSpawner {
  constructor(scene, maxConcurrent = 8) {
    this.scene = scene;
    this.maxConcurrent = maxConcurrent;
    this.enemies = [];
    this.queue = [];
    this.killedTotal = 0;
  }

  clear() {
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
    this.queue = [];
  }

  spawnWave(defs) {
    this.queue.push(...defs);
    this.pump();
  }

  pump() {
    let active = this.enemies.filter((e) => e.alive && !e.disposed).length;
    while (active < this.maxConcurrent && this.queue.length > 0) {
      const def = this.queue.shift();
      this.enemies.push(new Enemy(this.scene, def));
      active++;
    }
  }

  remaining() {
    return this.enemies.filter((e) => e.alive && !e.disposed).length + this.queue.length;
  }

  onKilled() {
    this.killedTotal++;
    this.pump();
  }
}

/**
 * WALERON — OPER 707 (oper707_01 .. oper707_12) Missiyalari Bazaviy Runtime Tizimi:
 *  - Kanonik `oper707_01`..`oper707_12` identifikatorlari
 *  - Muhitga mos akustik aks-sado (`mountain`, `urban`, `bunker`, `indoor`)
 *  - Call of Duty uslubidagi 3D Qurol Pickup tizimi (`WeaponPickupManager`)
 *  - Dushman ratsiya chaqiruvi (`onEnemyRadioAlert`) va yolg'iz askar taslim bo'lishi (`Surrender`)
 *  - Tank, BTR, Vertolyotlar, Checkpoint va to'liq VRAM xotira tozalash.
 */
export class Oper707MissionBase {
  constructor(ctx, {
    id,
    partNum,
    title,
    loadoutType = 'oper707',
    includeAliInSquad = true,
    briefingLines = [],
    briefingDialogues = [],
    deployCaption = '◈ OPER 707 AMALIYOT HUDUDIGA TUSHMOQDA...',
  }) {
    this.id = normalizeOper707Id(id);
    this.partNum = partNum;
    this.title = partNum === 0 ? `PROLOG: ${title.toUpperCase()}` : `${partNum}-BOB: ${title.toUpperCase()}`;
    this.loadoutType = loadoutType;
    this.callsign = partNum === 0 ? 'TARPEDA · MAXSUS GURUH' : 'TARPEDA · OPER 707';
    this.deathCallsign = '"Tarpeda"';
    this.has3DBriefing = true;
    this.modalOpen = false;
    this.includeAliInSquad = includeAliInSquad;
    this.briefingLines = briefingLines;
    this.briefingDialogues = briefingDialogues;
    this.deployCaption = deployCaption;

    // Bob mavzusiga mos dushman GLB fraksiyasi: tog' jangarilari (0,1,2,3,5,6,11) vs Azam Kartel qo'shini (4,7,8,9,10,12)
    this.enemyFactionTheme = [4, 7, 8, 9, 10, 12].includes(partNum) ? 'kartel' : 'mountain';
    setEnemyFactionTheme(this.enemyFactionTheme);

    // Xarita muhitiga mos akustik aks-sado tanlash
    const envByPart = {
      4: 'bunker',
      7: 'urban',
      8: 'indoor',
      9: 'urban',
      10: 'indoor',
      12: 'indoor',
    };
    this.acousticEnv = envByPart[partNum] || 'mountain';
    sound.setAcousticEnvironment(this.acousticEnv);

    this.scene = ctx.scene;
    this.renderer = ctx.renderer || null;
    this.hud = ctx.hud;
    this.ui = ctx.ui;
    this.particles = ctx.particles;
    this.player = ctx.player;
    this.squad = ctx.squad;
    this.input = ctx.input;
    this.checkpoints = ctx.checkpoints;
    this.onVictory = ctx.onVictory;

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.colliders = [];
    this.barrels = [];

    this.ammoCrates = new AmmoCrateManager(this.scene);
    this.pickups = new WeaponPickupManager(this.scene);
    this.vehicles = new VehicleManager(this.scene, this.particles, this.colliders);
    this.helis = new TacticalHelicopterSystem(this.scene, this.particles);
    this.enemyRockets = new GrenadeSystem(this.scene, this.particles);
    this.spawner = new TacticalWaveSpawner(this.scene, 8);
    this.radio = new RadioTimeline(this.hud);

    this.briefingCamera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 440);
    this.cutsceneCamera = null;
    this.inBriefing = false;
    this.briefingTime = 0;
    this.briefingDuration = 7.2;
    this._sectorInitializedForBriefing = false;
    this._finishBriefingFn = null;
    this.sector = 1;
    this.elapsed = 0;
    this.victoryTimer = -1;
    this.victoryExtra = null;
    this.interactables = [];
    this.levelInteractables = [];
  }

  applyEnvironmentArt() {
    if (this.atmosphere || this.biomeDirector) return;
    const gfxQuality = settings.current?.graphics?.effectsQuality || 'HIGH';
    buildChapterArchitecture(this.root, this.colliders, this.partNum);
    buildAaaTacticalArena(this.root, this.colliders, this.partNum);
    buildChapterGroundDetail(this.root, this.partNum);
    buildTacticalLevelProps(this);
    this.biomeDirector = attachChapterBiomeDirector(this, gfxQuality);
    if (!this.biomeDirector?.skyDome) {
      this.atmosphere = addMissionAtmosphere(this.root, this.scene, this.partNum);
    } else {
      this.atmosphere = this.biomeDirector.skyDome;
    }
    this.volumetricAtmosphere = buildVolumetricAtmosphere(this.root, this.partNum);
    this.volumetricAtmosphere.setQuality(gfxQuality);
  }

  get enemies() {
    return this.spawner.enemies;
  }

  routePoint(x, z, label, facing = 0) {
    return markRoutePoint(this.root, this.map, x, z, label, facing);
  }

  addInteractable({ pos, radius = 3.4, label, onUse }) {
    const item = { pos, radius, label, done: false, onUse };
    this.interactables.push(item);
    return item;
  }

  addLevelInteractable({ pos, radius = 3.0, label, onUse }) {
    const item = { pos, radius, label, done: false, onUse };
    this.levelInteractables.push(item);
    return item;
  }

  beginWithBriefing(onDeployReady) {
    // Haqiqiy missiya muhitini (1-sektorni) darhol yuklab, dushmanlarni vaqtincha muzlatib qo'yamiz
    this.startFromSector(1);
    this._sectorInitializedForBriefing = true;
    this.inBriefing = true;
    this.briefingTime = 0;
    for (const e of this.enemies) e.holdFire = true;

    const meta = OPER707_MISSIONS.find((m) => m.id === this.id) || {};
    const finishIntro = (skipped = false) => {
      if (!this.inBriefing) return;
      this.inBriefing = false;
      this._finishBriefingFn = null;
      for (const e of this.enemies) e.holdFire = false;
      this.hud.setMinimalRadioOnly(false);
      if (skipped) {
        this.ui.playBlackFadeTransition(
          380,
          () => {
            this.ui.hideAll();
            onDeployReady?.();
          },
          this.deployCaption
        );
      } else {
        this.ui.hideAll();
        onDeployReady?.();
      }
    };
    this._finishBriefingFn = finishIntro;

    this.ui.showBriefingOverlay({
      chapter: meta,
      onLaunchPressed: () => finishIntro(true),
    });

    this.hud.show(true);
    this.hud.setMinimalRadioOnly(true);
    this.radio.play(this.briefingDialogues);
  }

  startFromSector(sector = 1, extra = {}) {
    setEnemyFactionTheme(this.enemyFactionTheme || 'mountain');
    this.inBriefing = false;
    this._finishBriefingFn = null;
    this.cutsceneCamera = null;
    sound.setAcousticEnvironment(this.acousticEnv);
    this.hud.setMinimalRadioOnly(false);
    this.hud.setCallsign(this.callsign);
    this.hud.setWaveCounter(null);
    this.hud.setStopwatch(null);
    this.radio.clear();
    this.spawner.clear();
    this.pickups.clear();
    this.enemyRockets.reset(0);
    this.victoryTimer = -1;
    this.sector = sector;
    if (sector === 1 && this.levelInteractables) {
      for (const it of this.levelInteractables) it.done = false;
    }

    if (this.vehicles.controlled) {
      this.vehicles.dismountVehicle(this.player, this.squad);
    }

    this._onEnterSector(sector, extra);
  }

  _onEnterSector(_sector, _extra) {}
  _onUpdateMission(_dt, _worldTime, _enemyCallbacks) {}

  saveCheckpoint(nextSector, extra = {}) {
    this.checkpoints.save({
      sector: nextSector,
      player: this.player,
      squad: this.squad,
      extra,
      hud: this.hud,
    });
  }

  completeMission(delaySec = 4.2, extraStatLabel = 'MAXSUS BO\'LINMA', extraStatValue = 'OPER 707 — TOPSHIRIQ BAJARILDI') {
    this.victoryExtra = { extraStatLabel, extraStatValue };
    this.victoryTimer = delaySec;
  }

  onExplosion(center, radius) {
    this.vehicles.applyExplosionDamage(center, radius, 260, (veh) => this._onVehicleDestroyed(veh));
    this._onExplosionCustom?.(center, radius);
  }

  _onVehicleDestroyed(_veh) {
    this.hud.showToast('ZIRHLI TEXNIKA YO\'Q QILINDI!');
    this._checkSectorClear?.();
  }

  onEnemyKilled(enemy, info = {}) {
    if (info.byPlayer && info.headshot) this.squad.onPlayerHeadshotKill();
    if (enemy && !enemy.weaponDropped && enemy.weaponId) {
      enemy.weaponDropped = true;
      this.pickups.spawnDroppedWeapon({
        weaponId: enemy.weaponId,
        pos: enemy.pos,
        yaw: enemy.yaw,
      });
      if (enemy.fragCount > 0) {
        this.pickups.spawnDroppedGrenade({ kind: 'frag', pos: enemy.pos });
      }
      if (enemy.smokeCount > 0) {
        this.pickups.spawnDroppedGrenade({ kind: 'smoke', pos: enemy.pos });
      }
    }
    this.spawner.onKilled();
    this._onEnemyKilledCustom?.(enemy, info);
    this._checkSectorClear?.();
  }

  onPlayerFired() {}

  getActiveCamera() {
    if (this.inBriefing) return this.briefingCamera;
    if (this.cutsceneCamera) return this.cutsceneCamera;
    if (this.vehicles.controlled) {
      const vehicle = this.vehicles.controlled;
      if (!vehicle.thirdPersonCam) {
        const camera = this.sightCamera ??= new THREE.PerspectiveCamera();
        const base = this.player.camera;
        const fov = Math.min(base.fov, vehicle.type === 'tank' ? 40 : 52);
        if (camera.aspect !== base.aspect || camera.fov !== fov || camera.far !== base.far) {
          Object.assign(camera, { aspect: base.aspect, fov, near: base.near, far: base.far });
          camera.updateProjectionMatrix();
        }
        vehicle.mesh.userData.muzzle.getWorldPosition(camera.position);
        camera.rotation.set(vehicle.gunPitch, vehicle.yaw + vehicle.turretYaw, 0, 'YXZ');
        camera.translateZ(-0.18);
        return camera;
      }
      vehicle.updateCamera(this.player.camera);
    }
    return this.player.camera;
  }

  update(dt, worldTime, enemyCallbacks) {
    if (this.inBriefing) {
      this.briefingTime += dt;
      const p = Math.min(1, this.briefingTime / this.briefingDuration);
      const smooth = p * p * (3 - 2 * p);

      this.briefingCamera.aspect = window.innerWidth / window.innerHeight;
      this.briefingCamera.updateProjectionMatrix();

      // Haqiqiy missiya xaritasi bo'ylab silliq kinokamera parvozi -> Otryad -> Tarpeda 1-shaxs ko'zi!
      const px = this.player.pos.x;
      const py = this.player.pos.y;
      const pz = this.player.pos.z;

      const startX = px + 6.8;
      const startY = py + 24;
      const startZ = pz - 22.0;
      const midX = px - 2.4;
      const midY = py + 2.4;
      const midZ = pz + 4.2;
      const endX = px;
      const endY = py + 1.65;
      const endZ = pz;

      if (p < 0.62) {
        const k = (p / 0.62);
        const s = k * k * (3 - 2 * k);
        this.briefingCamera.position.set(
          THREE.MathUtils.lerp(startX, midX, s),
          THREE.MathUtils.lerp(startY, midY, s),
          THREE.MathUtils.lerp(startZ, midZ, s)
        );
        this.briefingCamera.lookAt(
          THREE.MathUtils.lerp(px, px + 0.4, s),
          THREE.MathUtils.lerp(py + 1.8, py + 1.35, s),
          THREE.MathUtils.lerp(pz - 8.0, pz - 6.5, s)
        );
      } else {
        const k = (p - 0.62) / 0.38;
        const s = k * k * (3 - 2 * k);
        this.briefingCamera.position.set(
          THREE.MathUtils.lerp(midX, endX, s),
          THREE.MathUtils.lerp(midY, endY, s),
          THREE.MathUtils.lerp(midZ, endZ, s)
        );
        this.briefingCamera.lookAt(
          px - Math.sin(this.player.yaw) * 16 * s,
          THREE.MathUtils.lerp(py + 1.35, endY + Math.sin(this.player.pitch) * 16, s),
          THREE.MathUtils.lerp(pz - 6.5, pz - Math.cos(this.player.yaw) * 16, s)
        );
      }

      // Otryad askarlarining jonli tayyorgarlik harakati va gulxan/tutun yangilanishi
      this.map?.updateCampfires?.(dt, worldTime, this.particles);
      this._onUpdate?.(dt, worldTime);
      for (let i = 0; i < this.squad.members.length; i++) {
        const m = this.squad.members[i];
        updateSoldierAnimation(m.mesh.userData, {
          dt,
          speed: 0,
          aiming: true,
          talking: this.hud.radioTimer > 0 && i === 0,
          idleSeed: i * 1.7 + smooth,
        });
      }

      if (this.briefingTime >= this.briefingDuration) {
        this._finishBriefingFn?.(false);
      }
      return;
    }

    this.elapsed += dt;
    this.map?.updateCampfires?.(dt, worldTime, this.particles);
    this._onUpdate?.(dt, worldTime);

    const nearAmmo = !this.vehicles.controlled && this.ammoCrates.update(dt, worldTime, this.player, this.input, this.hud);
    const vehPrompt = this.vehicles.update(dt, {
      input: this.input,
      player: this.player,
      squad: this.squad,
      hud: this.hud,
      enemies: this.enemies,
      enemyCallbacks: {
        ...enemyCallbacks,
        onVehicleKilledEnemy: (e) => this.onEnemyKilled(e, { headshot: false, byPlayer: true }),
      },
      onVehicleDestroyed: (v) => this._onVehicleDestroyed(v),
      onRangeTargetShellHit: (pos, rad, dmg) => this._onRangeTargetShellHit?.(pos, rad, dmg),
    });

    const iKey = settings.current.controls.interact || 'KeyE';
    let customPrompt = vehPrompt;
    if (!customPrompt && !this.vehicles.controlled) {
      const allInteractables = this.levelInteractables?.length
        ? [...this.interactables, ...this.levelInteractables]
        : this.interactables;
      for (const it of allInteractables) {
        if (it.done || it.disabled) continue;
        if (this.player.pos.distanceTo(it.pos) <= it.radius) {
          customPrompt = `[${formatKeyCode(iKey)}] — ${it.label}`;
          if (this.input.wasPressed(iKey)) {
            it.done = true;
            it.onUse?.(it);
            customPrompt = null;
          }
          break;
        }
      }
    }

    // Yerdagi 3D qurollarni olish (missiya obyekti yoki o'q-dori qutisi ustun turadi)
    const pickupPrompt = this.pickups.update(
      dt,
      this.player,
      this.input,
      this.hud,
      this.colliders,
      !customPrompt && !nearAmmo && !this.vehicles.controlled
    );
    if (!customPrompt && pickupPrompt) {
      customPrompt = pickupPrompt;
    }

    if (customPrompt) this.hud.setInteractPrompt(customPrompt);
    else if (!nearAmmo) this.hud.setInteractPrompt(null);

    this.enemyRockets.update(dt, (pos, rad, dmg = 165, sourceTag = 'enemy_frag') => {
      if (sourceTag === 'throwback') {
        // O'yinchi qaytarib otgan granata dushmanlarga to'liq portlash zarari beradi!
        for (const e of this.enemies) {
          if (!e || !e.alive || e.disposed) continue;
          const de = e.pos.distanceTo(pos);
          if (de < rad) {
            const falloff = 1 - de / rad;
            const push = e.pos.clone().sub(pos).normalize();
            const killed = e.takeDamage(Math.round(dmg * (0.45 + 0.95 * falloff)), push, 'blast', 5.2);
            e.applyExplosionForce(push, falloff, killed);
            if (killed) {
              this.player.stats.kills++;
              sound.killConfirm(false);
              this.hud.showKillScore(false);
              this.onEnemyKilled(e, { headshot: false, byPlayer: true });
            }
          }
        }
      }
      const dp = this.player.pos.distanceTo(pos);
      if (dp < rad && !this.vehicles.controlled) {
        this.player.addShake(0.75);
        const selfMul = sourceTag === 'throwback' ? 0.55 : 1.0;
        enemyCallbacks?.onHitPlayer?.(Math.round(36 * (1 - dp / rad) * selfMul), pos);
      } else if (this.vehicles.controlled && this.vehicles.controlled.pos.distanceTo(pos) < rad + 2) {
        this.vehicles.controlled.takeDamage(95, true);
        this.player.addShake(0.65);
      }
    }, this.colliders, null, null, (flashPos) => {
      // Dushman otgan Flashbang portlasa: o'yinchi qarab turgan bo'lsa ko'zini qamashtiradi!
      if (!this.player?.alive || this.vehicles.controlled) return;
      const cam = this.getActiveCamera();
      const distF = cam.position.distanceTo(flashPos);
      if (distF < 15.5) {
        const toFlash = flashPos.clone().sub(cam.position).normalize();
        const camDir = new THREE.Vector3();
        cam.getWorldDirection(camDir);
        const facing = THREE.MathUtils.smoothstep(camDir.dot(toFlash), -0.15, 0.80);
        const strength = (1 - distF / 15.5) * (0.22 + 0.78 * facing);
        this.hud.showFlash(strength);
        this.player.addShake(0.45 * strength);
      }
    });

    this.helis.update(dt, this.enemies, this.vehicles.aliveEnemyVehicles(), this.player);

    const wrappedEnemyCbs = {
      ...enemyCallbacks,
      enemies: this.enemies,
      onEnemyMedicHeal: (medicPos) => {
        for (const other of this.enemies) {
          if (other.alive && !other.disposed && other.hp < other.maxHp && other.pos.distanceTo(medicPos) < 12) {
            other.hp = Math.min(other.maxHp, other.hp + 28);
          }
        }
      },
      onHitPlayer: (dmg, attackerPos) => {
        if (this.vehicles.controlled) return;
        enemyCallbacks?.onHitPlayer?.(dmg, attackerPos);
      },
      onEnemyLaunchRocket: (muzzle, dir) => {
        this.enemyRockets.launchRocket(muzzle, dir);
      },
      onEnemyThrowGrenade: (kind, from, targetPos) => {
        this.enemyRockets.throwEnemyGrenade(from, targetPos, kind, this.colliders);
        if (kind === 'frag') {
          this.hud.showToast('⚠ DIQQAT: DUSHMAN GRANATA OTDI — QOCHING!');
        } else if (kind === 'flash') {
          this.hud.showToast('⚡ DIQQAT: DUSHMAN FLASHBANG OTDI — YUZINGIZNI BURING!');
        }
      },
      onEnemyBledOut: (enemy) => {
        this.onEnemyKilled(enemy, { headshot: false, byPlayer: true });
      },
      onCommanderCallReinforcements: (flarePos) => {
        const flareKey = `${this.sector}`;
        if (this._sectorFlareUsed === flareKey) return;
        this._sectorFlareUsed = flareKey;
        sound.flareLaunch?.(flarePos);
        this.particles.spawnReinforcementFlare?.(flarePos);
        this.hud.showToast('⚠ DUSHMAN KOMANDIRI QIZIL SIGNAL OTDI — ZAXIRA KELMOQDA!');
        this.radio.after(2600, () => {
          if (this.sector !== Number(flareKey)) return;
          this.spawner.spawnWave([
            { x: flarePos.x - 4.5, z: flarePos.z - 6.0, role: 'rusher', ambush: true },
            { x: flarePos.x + 4.5, z: flarePos.z - 7.0, role: 'assault', ambush: true },
          ]);
        });
      },
      isBlockedBySmoke: (a, b) => {
        return this.enemyRockets.isLineBlockedBySmoke(a, b) ||
          !!this.player?.grenades?.isLineBlockedBySmoke?.(a, b);
      },
      onJuggernautSpotted: () => {
        sound.juggernautSting?.();
        this.hud.showToast('⚠ DIQQAT: AZAM KARTELNING PO‘LAT ODAMI (JUGGERNAUT)!');
      },
      onEnemyRadioAlert: (alertPos) => {
        // Barcha dushmanlarni emas, faqat 25m atrofdagi yaqin bo'linmani taktik uyg'otish!
        for (const other of this.enemies) {
          if (other.alive && other.pos.distanceTo(alertPos) < 25) {
            other.alert();
          }
        }
      },
      canEnemySurrender: () => this.partNum !== 8 && this.spawner.remaining() === 1 && this.vehicles.aliveEnemyVehicles().length === 0,
      onEnemySurrendered: (surrEnemy) => {
        this.hud.showToast('OXIRGI DUSHMAN QUROL TASHLAB TASLIM BO\'LDI!');
        this.onEnemyKilled(surrEnemy, { headshot: false, byPlayer: false });
      },
    };

    for (const e of this.enemies) {
      e.update(dt, this.player, this.squad, this.colliders, this.particles, wrappedEnemyCbs);
    }

    if (!this.vehicles.controlled || !this.vehicles.controlled.carryingSquad) {
      this.squad.update(dt, this.player, this.enemies, this.colliders, (e) => {
        this.onEnemyKilled(e, { headshot: false, byPlayer: false });
      }, this.vehicles.controlled || this.inBriefing || this.cutsceneCamera ? null : this.hud.objectivePos);
    }

    this._onUpdateMission(dt, worldTime, enemyCallbacks);
    if (this.biomeDirector) {
      this.biomeDirector.update(dt, worldTime, this.player?.pos, this.particles);
    }
    if (this.volumetricAtmosphere) {
      const activeCam = this.getActiveCamera?.() || this.player?.camera;
      this.volumetricAtmosphere.update(dt, worldTime, activeCam?.position);
    }

    if (this.victoryTimer > 0) {
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) {
        this.victoryTimer = -1;
        this.checkpoints.clear(true);
        this.onVictory?.({
          missionId: this.id,
          title: `${this.title} — BAJARILDI`,
          timeSec: this.elapsed,
          extraStatLabel: this.victoryExtra?.extraStatLabel,
          extraStatValue: this.victoryExtra?.extraStatValue,
          isOper707Prologue: this.id === 'oper707_prologue' || this.partNum === 0,
          isOper707Finale: this.id === 'oper707_12' || this.partNum === 12,
        });
      }
    }
  }

  dispose() {
    this.radio.clear();
    sound.stopGeneratorHum();
    sound.stopBaseSiren();
    sound.stopVehicleEngine();
    this.hud.setWaveCounter(null);
    this.hud.setStopwatch(null);
    this.hud.setCallsign('BURGUT-1');
    this.spawner.clear();
    this.pickups.dispose();
    this.enemyRockets.reset(0);
    this.vehicles.dispose();
    this.helis.dispose();
    this.squad.dispose();
    this.ammoCrates.dispose();
    this.scene.remove(this.root);
    disposeSceneGraph(this.root);
  }
}
