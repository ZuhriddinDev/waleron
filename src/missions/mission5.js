import * as THREE from 'three';
import { AmmoCrateManager } from '../entities/ammoCrate.js';
import { sound } from '../audio/sound.js';
import { M5_DIALOGUES, RadioQueue } from './mission5/dialogues.js';
import { setupMission5Terrain, buildMission5Environment } from './mission5/environment.js';
import { Mission5EnemyManager } from './mission5/enemies.js';
import { Mission5Cinematics } from './mission5/cinematics.js';
import { Mission5SectorController } from './mission5/sectors.js';

/**
 * 5-QISM: "ALOQA TUGUNI" (~18–20 daqiqalik kengaytirilgan 6-sektorli kampaniya missiyasi):
 *  - Qahramonlar: Tarpeda (OPER 707), Mayor Akrom (Shtab), Kapitan Ali, Siroj Po'latov.
 *  - Arsenal: [1] AK-74 · [2] SVD Dragunov · [3] PKM Pulemyot · [4] RPG-7 Granatomyot.
 *  - Sektor 1: So'nggi Signal (3D Shtab xarita brifingi + Qurol tayyorlash + Mashinada chiqish)
 *  - Sektor 2: Tog' Yo'lidagi Pistirma (Yonayotgan mashina, kutilmagan portlash, pistirma jangi)
 *  - Sektor 3: 4-Chegara Posti (Kuzatuv minorasi, postni tozalash, ratsiyani [E] tiklash)
 *  - Sektor 4: 50 Kishilik Hujum (To'lqinli taktik mudofaa, RPG/PKM jangi)
 *  - Sektor 5: Strategik Aloqa Tuguni (Minora, Siroj yaralanishi hissiy sahnasi, Generator va Kommutator)
 *  - Sektor 6: Oxirgi Mudofaa + Oltin Tog' Quyoshi Chiqishi + Sirli Signal ("Bu hali tugagani yo'q...")
 */
export class Mission5 {
  constructor({ scene, hud, ui, particles, player, squad, input, checkpoints, onVictory }) {
    this.id = 5;
    this.title = '5-QISM: ALOQA TUGUNI';
    this.loadoutType = 'oper707';
    this.callsign = 'TARPEDA · OPER 707';
    this.deathCallsign = '"Tarpeda (OPER 707)"';
    this.has3DBriefing = true;

    this.scene = scene;
    this.hud = hud;
    this.ui = ui;
    this.particles = particles;
    this.player = player;
    this.squad = squad;
    this.input = input;
    this.checkpoints = checkpoints;
    this.onVictory = onVictory;

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.colliders = [];
    this.ammoCrates = new AmmoCrateManager(scene);
    this.radio = new RadioQueue(hud);

    this.inBriefing = false;
    this.elapsed = 0;

    setupMission5Terrain();
    this.env = buildMission5Environment(scene, this.root, this.colliders, this.ammoCrates);
    this.barrels = this.env.barrels;

    this.enemyMgr = new Mission5EnemyManager(scene, this.env);
    this.cinematics = new Mission5Cinematics({
      scene,
      env: this.env,
      particles,
      player,
      squad,
    });
    this.sectorCtrl = new Mission5SectorController({
      mission: this,
      env: this.env,
      enemyMgr: this.enemyMgr,
      cinematics: this.cinematics,
      radio: this.radio,
      hud,
      ui,
      player,
      squad,
      input,
      checkpoints,
      onVictory,
    });
  }

  get enemies() {
    return this.enemyMgr.enemies;
  }

  /** Sektor 1 boshi: Mayor Akrom bilan 3D Shtab xarita brifingi */
  beginWithBriefing(onDeployReady) {
    this.inBriefing = true;
    this.env.hqRoom.visible = true;

    this.ui.showBriefingOverlay({
      lines: [
        '5-QISM: ALOQA TUGUNI — "SO\'NGGI SIGNAL"',
        '2000-yil, avgust. Tog\'li chegara hududi · OPER 707 maxsus guruhi',
        'Komandir: Mayor Akrom · Guruh: Tarpeda, Kapitan Ali, Siroj Po\'latov',
      ],
      onLaunchPressed: () => {
        if (!this.inBriefing) return;
        this.inBriefing = false;
        this.radio.clear();
        this.ui.playBlackFadeTransition(
          1600,
          () => {
            this.env.hqRoom.visible = false;
            this.startFromSector(1);
            onDeployReady?.();
          },
          '◈ OPER 707 QUROL-ASLAHA VA TEXNIKA MAYDONIGA CHIQMOQDA...'
        );
      },
    });

    this.hud.show(true);
    this.hud.setMinimalRadioOnly(true);
    this.radio.play(M5_DIALOGUES.briefing);
  }

  startFromSector(sector = 1) {
    this.inBriefing = false;
    this.env.hqRoom.visible = false;
    this.hud.setMinimalRadioOnly(false);
    this.hud.setCallsign(this.callsign);
    this.sectorCtrl.enterSector(sector);
  }

  onEnemyKilled(enemy, info = {}) {
    this.sectorCtrl.onEnemyKilled(enemy, info);
  }

  onPlayerFired() {}

  getActiveCamera() {
    return this.inBriefing ? this.cinematics.briefingCamera : this.player.camera;
  }

  update(dt, worldTime, enemyCallbacks) {
    if (this.inBriefing) {
      this.cinematics.updateBriefingCamera(worldTime);
      return;
    }

    this.elapsed += dt;

    const nearAmmo = this.ammoCrates.update(dt, worldTime, this.player, this.input, this.hud);
    this.cinematics.update(dt, worldTime);
    this.sectorCtrl.update(dt, nearAmmo);

    this.enemyMgr.update(dt, this.player, this.squad, this.colliders, this.particles, enemyCallbacks);
    this.squad.update(dt, this.player, this.enemies, this.colliders, (e) => {
      this.onEnemyKilled(e, { headshot: false, byPlayer: false });
    });
  }

  dispose() {
    this.radio.clear();
    sound.stopGeneratorHum();
    this.hud.setWaveCounter(null);
    this.hud.setCallsign('BURGUT-1');
    this.enemyMgr.clearAll();
    this.squad.dispose();
    this.ammoCrates.dispose();
    this.env.dispose();
    this.scene.remove(this.root);
  }
}
