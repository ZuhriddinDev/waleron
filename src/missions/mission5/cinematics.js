import * as THREE from 'three';
import { sound } from '../../audio/sound.js';

/**
 * 5-QISM: "ALOQA TUGUNI" — Sinematik sahnalar, portlash chang-tutuni,
 * Sirojning yaralanish sahnasi va Sektor 6 tog' ortidan oltin quyosh chiqishi (Sunrise).
 */
export class Mission5Cinematics {
  constructor({ scene, env, particles, player, squad }) {
    this.scene = scene;
    this.env = env;
    this.particles = particles;
    this.player = player;
    this.squad = squad;

    this.briefingCamera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.05, 45);
    this.sunriseProgress = 0; // 0 = tong oldi qorong'uligi, 1 = oltin tog' quyoshi
    this.sunriseTarget = 0;
    this.generatorRunning = false;
    this.smokeTimer = 0;

    // Rang palitralari (pre-dawn -> golden mountain sunrise)
    this._skyDark = new THREE.Color(0x121d2e);
    this._skyDawn = new THREE.Color(0xd98a54);
    this._fogDark = new THREE.Color(0x18263a);
    this._fogDawn = new THREE.Color(0xc98b63);
    this._hemiSkyDark = new THREE.Color(0x5d7ca6);
    this._hemiSkyDawn = new THREE.Color(0xffdfad);
    this._sunDark = new THREE.Color(0xadc8f0);
    this._sunDawn = new THREE.Color(0xffb85c);
  }

  setSunriseTarget(val, instant = false) {
    this.sunriseTarget = val;
    if (instant) {
      this.sunriseProgress = val;
      this._applyAtmosphere(val);
    }
  }

  /** Sektor 2 da mashina yoniga yaqinlashganda kutilmagan yo'l cheti portlashi */
  triggerAmbushExplosion() {
    const p = this.env.ambushBlastPos;
    this.particles.spawnExplosion(p, 2.0);
    sound.explosion(p);
    this.player.addShake(0.85);
    // Qo'shimcha tog' changi buluti
    for (let i = 0; i < 26; i++) {
      this.particles.spawnOne({
        pos: p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0.4, (Math.random() - 0.5) * 4)),
        vel: new THREE.Vector3((Math.random() - 0.5) * 6, 1.5 + Math.random() * 3.5, (Math.random() - 0.5) * 6),
        life: 1.6 + Math.random() * 1.1,
        size: 0.55,
        grow: 2.6,
        grav: -0.35,
        color: 0x6e685c,
      });
    }
  }

  /** Sektor 5 da Siroj Po'latov yonida minomyot/granata portlashi va tiz cho'kib panaga o'tishi (o'yinchi boshqaruvi qulflanmaydi!) */
  triggerSirojWoundedMoment() {
    const cover = this.env.sirojCoverPos;
    const blastPos = cover.clone().add(new THREE.Vector3(-2.4, 0.5, -2.2));
    this.particles.spawnExplosion(blastPos, 1.45);
    sound.explosion(blastPos);
    this.player.addShake(0.55);
    this.squad.setMemberWounded('siroj', true, cover);
  }

  updateBriefingCamera(worldTime) {
    // Shtab stoli va Mayor Akrom atrofida sokin kinematografik kamera harakati
    const ang = Math.sin(worldTime * 0.35) * 0.42;
    this.briefingCamera.aspect = window.innerWidth / window.innerHeight;
    this.briefingCamera.updateProjectionMatrix();
    this.briefingCamera.position.set(
      Math.sin(ang) * 2.55,
      95 + 1.88,
      1.95 + Math.cos(ang) * 0.35
    );
    this.briefingCamera.lookAt(0, 95 + 1.12, -0.35);

    for (let i = 0; i < this.env.hqMarkers.length; i++) {
      const m = this.env.hqMarkers[i];
      const on = Math.sin(worldTime * 6.5 + i * 1.8) > -0.15;
      m.led.visible = on;
      m.pt.intensity = on ? 0.95 : 0.1;
    }
  }

  _applyAtmosphere(k) {
    this.scene.background.copy(this._skyDark).lerp(this._skyDawn, k);
    this.scene.fog.color.copy(this._fogDark).lerp(this._fogDawn, k);
    this.env.hemiLight.color.copy(this._hemiSkyDark).lerp(this._hemiSkyDawn, k);
    this.env.hemiLight.intensity = 1.08 + k * 0.42;
    this.env.sunLight.color.copy(this._sunDark).lerp(this._sunDawn, k);
    this.env.sunLight.intensity = 1.75 + k * 0.95;
    this.env.sunLight.position.set(85, 38 + k * 55, -420);

    this.env.starMat.opacity = Math.max(0, 0.65 * (1 - k * 1.3));
    this.env.sunDiscMat.opacity = Math.min(0.95, k * 1.15);
    this.env.sunDisc.position.y = 8 + k * 54;
  }

  update(dt, worldTime) {
    this.env.map.updateCampfires(dt, worldTime, this.particles);

    // Aloqa minorasi uchidagi mayoq miltillashi
    const beaconOn = Math.sin(worldTime * 4.5) > 0;
    this.env.towerBeacon.visible = beaconOn;

    // Yonayotgan harbiy mashinadan va ishlayotgan dizel generatordan tutun chiqishi
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.09;
      if (this.player.pos.distanceTo(this.env.wreckFirePos) < 120) {
        this.particles.spawnOne({
          pos: this.env.wreckFirePos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8)),
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.6),
          life: 1.5 + Math.random() * 0.8,
          size: 0.34,
          grow: 2.2,
          grav: -0.4,
          color: 0x2a2e33,
        });
      }
      if (this.generatorRunning && this.player.pos.distanceTo(this.env.genPos) < 95) {
        this.particles.spawnOne({
          pos: this.env.genPos.clone().add(new THREE.Vector3(-0.9, 2.5, -0.4)),
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.4 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4),
          life: 0.9,
          size: 0.16,
          grow: 1.8,
          grav: -0.3,
          color: 0x646b73,
        });
      }
    }

    // Tong otishi silliq o'zgarishi
    if (Math.abs(this.sunriseProgress - this.sunriseTarget) > 0.001) {
      const rate = this.sunriseTarget > this.sunriseProgress ? 0.085 : 0.5;
      this.sunriseProgress += (this.sunriseTarget - this.sunriseProgress) * Math.min(1, dt * rate * 3.0);
      this._applyAtmosphere(this.sunriseProgress);
    }
  }
}
