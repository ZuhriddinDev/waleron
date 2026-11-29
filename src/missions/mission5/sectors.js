import * as THREE from 'three';
import { getTerrainHeight, getCanyonCenterX } from '../../engine/physics.js';
import { sound } from '../../audio/sound.js';
import { M5_DIALOGUES } from './dialogues.js';

/**
 * 5-QISM: "ALOQA TUGUNI" — 6 ta ketma-ket sektor oqimi, [E] interaktiv obyektlari,
 * to'lqinlar almashinuvi va avto-checkpoint nazoratchisi.
 */
export class Mission5SectorController {
  constructor({ mission, env, enemyMgr, cinematics, radio, hud, ui, player, squad, input, checkpoints, onVictory }) {
    this.mission = mission;
    this.env = env;
    this.enemyMgr = enemyMgr;
    this.cinematics = cinematics;
    this.radio = radio;
    this.hud = hud;
    this.ui = ui;
    this.player = player;
    this.squad = squad;
    this.input = input;
    this.checkpoints = checkpoints;
    this.onVictory = onVictory;

    this.sector = 1;
    this.wave = 1;
    this.gearChecked = false;
    this.deploying = false;
    this.ambushTriggered = false;
    this.distantGunfireTimer = 1.6;
    this.outpostCombatDone = false;
    this.outpostRadioRestored = false;
    this.sirojWoundedTriggered = false;
    this.hubCombatDone = false;
    this.generatorStarted = false;
    this.hubConsoleRestored = false;
    this.victoryTimer = -1;
  }

  enterSector(sector) {
    this.radio.clear();
    this.enemyMgr.clearAll();
    this.enemyMgr.syncProgressForSector(sector);
    this.sector = sector;
    this.victoryTimer = -1;
    this.deploying = false;
    this.hud.setWaveCounter(null);
    this.squad.setCustomAdvanceTargets(null);
    if (sector >= 2 && this.squad.members.length === 0) {
      this.squad.deploy(this.player.pos, { rosterType: 'oper707' });
    }
    if (sector < 6) {
      this.squad.setMemberWounded('siroj', false);
    }
    sound.stopGeneratorHum();
    this.cinematics.generatorRunning = false;

    if (sector === 1) {
      this.gearChecked = false;
      this.cinematics.setSunriseTarget(0, true);
      const sp = new THREE.Vector3(0, getTerrainHeight(0, 16), 16);
      this.player.reset(sp, 0);
      this.squad.deploy(sp, { rosterType: 'oper707' });
      this.hud.setObjective('Qurol stendini tekshiring [E] va harbiy mashinaga chiqing (1/6)', 10.5, 3.6);
      this.radio.play(M5_DIALOGUES.sector1Prep);
    } else if (sector === 2) {
      this.ambushTriggered = false;
      this.distantGunfireTimer = 1.8;
      this.cinematics.setSunriseTarget(0.05, true);
      const sx = getCanyonCenterX(-22);
      const sp = new THREE.Vector3(sx, getTerrainHeight(sx, -22), -22);
      if (this.player.pos.z > -16) {
        this.player.pos.copy(sp);
        this.player.vel.set(0, 0, 0);
        this.squad.deploy(sp, { rosterType: 'oper707' });
      }
      this.hud.setObjective("Tog' yo'li bo'ylab 4-Chegara Postiga harakatlaning (2/6)", -56, getCanyonCenterX(-56));
      this.radio.play(M5_DIALOGUES.sector2Start);
    } else if (sector === 3) {
      this.outpostCombatDone = false;
      this.outpostRadioRestored = false;
      this.env.outpostRadioLedMat.color.setHex(0xff2e2e);
      this.cinematics.setSunriseTarget(0.12, false);
      this.enemyMgr.spawnSector3Outpost();
      this.hud.setObjective('4-Chegara Postini dushmandan tozalang (3/6)', -158, 2.5);
      this._refreshWaveHUD('CHEGARA POSTI');
      this.radio.play(M5_DIALOGUES.sector3Start);
    } else if (sector === 4) {
      this.wave = 1;
      this.cinematics.setSunriseTarget(0.24, false);
      this.enemyMgr.spawnSector4Wave(1);
      this.hud.setObjective('50 kishilik hujumni mudofaa chizig\'ida qaytaring (4/6)', -255, 0);
      this._refreshWaveHUD("HUJUM TO'LQINI 1/3");
      this.radio.play(M5_DIALOGUES.sector4Wave1);
    } else if (sector === 5) {
      this.sirojWoundedTriggered = false;
      this.hubCombatDone = false;
      this.generatorStarted = false;
      this.hubConsoleRestored = false;
      this.env.genLedMat.color.setHex(0xff3322);
      this.env.hubConsoleLedMat.color.setHex(0xff3322);
      this.cinematics.setSunriseTarget(0.42, false);
      this.enemyMgr.spawnSector5Hub();
      this.hud.setObjective('Strategik Aloqa Tuguniga ko\'tariling va hovlini tozalang (5/6)', -422, 0);
      this._refreshWaveHUD('ALOQA TUGUNI');
      this.radio.play(M5_DIALOGUES.sector5Start);
    } else if (sector === 6) {
      this.wave = 1;
      this.generatorStarted = true;
      this.hubConsoleRestored = true;
      this.cinematics.generatorRunning = true;
      this.env.genLedMat.color.setHex(0x22c55e);
      this.env.hubConsoleLedMat.color.setHex(0x22c55e);
      sound.startGeneratorHum(this.env.genPos);
      this.squad.setMemberWounded('siroj', true, this.env.sirojCoverPos);
      this.cinematics.setSunriseTarget(0.72, false);
      this.enemyMgr.spawnSector6FinalWave(1);
      this.hud.setObjective('Tong otguncha Aloqa Minorasini oxirgi hujumdan himoya qiling! (6/6)', -468, 0);
      this._refreshWaveHUD("SO'NGGI MUDOFAA 1/2");
      this.radio.play(M5_DIALOGUES.sector6Start);
    }
  }

  _refreshWaveHUD(label) {
    const waveLeft = this.enemyMgr.activeRemainingInWave();
    const totalLeft = this.enemyMgr.totalRemainingInMission();
    if (waveLeft > 0) {
      this.hud.setWaveCounter(`⚔ ${label} · QOLDI: ${waveLeft} (JAMI: ${totalLeft}/50)`);
    } else {
      this.hud.setWaveCounter(null);
    }
  }

  onEnemyKilled(enemy, { headshot = false, byPlayer = true } = {}) {
    if (byPlayer && headshot) this.squad.onPlayerHeadshotKill();
    this.enemyMgr.onEnemyKilled();

    const waveLeft = this.enemyMgr.activeRemainingInWave();

    if (this.sector === 2) {
      this._refreshWaveHUD("TOG' YO'LI PISTIRMASI");
      if (waveLeft === 0) {
        this.hud.setWaveCounter(null);
        this.checkpoints.save({ sector: 3, player: this.player, squad: this.squad, hud: this.hud });
        this.enterSector(3);
      }
    } else if (this.sector === 3) {
      this._refreshWaveHUD('CHEGARA POSTI');
      if (waveLeft === 0 && !this.outpostCombatDone) {
        this.outpostCombatDone = true;
        this.hud.setWaveCounter(null);
        this.hud.setObjective('Post binosi ichidagi harbiy ratsiyani ishga tushiring [E] (3/6)', this.env.outpostRadioPos.z, this.env.outpostRadioPos.x);
        this.radio.play(M5_DIALOGUES.sector3Cleared);
      }
    } else if (this.sector === 4) {
      this._refreshWaveHUD(`HUJUM TO'LQINI ${this.wave}/3`);
      if (waveLeft === 0) {
        if (this.wave < 3) {
          this.wave++;
          this.enemyMgr.spawnSector4Wave(this.wave);
          this._refreshWaveHUD(`HUJUM TO'LQINI ${this.wave}/3`);
          this.radio.play(this.wave === 2 ? M5_DIALOGUES.sector4Wave2 : M5_DIALOGUES.sector4Wave3);
        } else {
          this.hud.setWaveCounter(null);
          this.checkpoints.save({ sector: 5, player: this.player, squad: this.squad, hud: this.hud });
          this.enterSector(5);
        }
      }
    } else if (this.sector === 5) {
      this._refreshWaveHUD('ALOQA TUGUNI');
      if (!this.sirojWoundedTriggered && waveLeft <= 4) {
        this.sirojWoundedTriggered = true;
        this.cinematics.triggerSirojWoundedMoment();
        this.radio.play(M5_DIALOGUES.sector5SirojWounded);
      }
      if (waveLeft === 0 && !this.hubCombatDone) {
        this.hubCombatDone = true;
        this.hud.setWaveCounter(null);
        this.hud.setObjective('Dizel generatorni [E] va Radio Markazi kommutatorini [E] yoqing (5/6)', this.env.genPos.z, this.env.genPos.x);
        this.radio.play(M5_DIALOGUES.sector5GeneratorReady);
      }
    } else if (this.sector === 6) {
      this._refreshWaveHUD(`SO'NGGI MUDOFAA ${this.wave}/2`);
      if (waveLeft === 0) {
        if (this.wave < 2) {
          this.wave = 2;
          this.cinematics.setSunriseTarget(0.92, false);
          this.enemyMgr.spawnSector6FinalWave(2);
          this._refreshWaveHUD("SO'NGGI MUDOFAA 2/2");
          this.radio.play(M5_DIALOGUES.sector6Wave2);
        } else {
          this._beginFinaleSequence();
        }
      }
    }
  }

  _beginFinaleSequence() {
    this.sector = 7;
    this.hud.setWaveCounter(null);
    this.cinematics.setSunriseTarget(1.0, false); // To'liq oltin tog' quyoshi!
    this.squad.setMemberWounded('siroj', false);
    this.hud.setObjective('Aloqa Tuguni himoya qilindi — Shtab aloqada!', -448, 0);

    this.radio.play([
      {
        speaker: 'Mayor Akrom',
        text: '"OPER 707! Strategik Aloqa Tuguni to\'liq saqlab qolindi! Vatan oldidagi burchingizni sharaf bilan bajardingiz, yigitlar!"',
        dur: 5.8,
        delay: 250,
      },
      {
        speaker: 'Kapitan Ali',
        text: '"Eshitdingmi, Siroj? Minora bizda qoldi! Evakuatsiya vertolyoti yo\'lda, Tarpeda!"',
        dur: 4.5,
        delay: 6300,
      },
      {
        speaker: "Noma'lum Signal",
        text: '"...sh-sh-sh... Bu hali tugagani yo\'q..."',
        dur: 4.8,
        delay: 11200,
        mystery: true,
      },
    ]);

    this.victoryTimer = 15.8;
  }

  update(dt, nearAmmoPrompt) {
    let customPrompt = null;

    // ---- SEKTOR 1: Qurol stendi va Harbiy mashinada jo'nab ketish ----
    if (this.sector === 1 && !this.deploying) {
      const distRack = this.player.pos.distanceTo(this.env.rackPos);
      const distTruck = this.player.pos.distanceTo(this.env.deployTruckPos);

      if (!this.gearChecked && distRack <= 3.3) {
        customPrompt = '[E] — OPER 707 ARSENALINI TEKSHIRISH (AK-74 · SVD · PKM · RPG-7)';
        if (this.input.wasPressed('KeyE')) {
          this.gearChecked = true;
          this.env.rackLight.color.setHex(0x4ade80);
          this.player.weapons.refillAllReserve();
          this.player.grenades.count = 4;
          sound.ammoResupply();
          this.hud.showToast('ARSENAL SHAY: [1] AK-74 · [2] SVD · [3] PKM · [4] RPG-7');
          this.hud.setObjective('Harbiy mashina yoniga boring va [E] bilan yo\'lga chiqing (1/6)', this.env.deployTruckPos.z, this.env.deployTruckPos.x);
        }
      } else if (distTruck <= 4.4) {
        customPrompt = this.gearChecked
          ? "[E] — HARBIY MASHINADA TOG' YO'LIGA JO'NASH"
          : '[E] — JO\'NASH (AVVAL QUROL STENDINI TEKSHIRISH TAVSIYA ETILADI)';
        if (this.input.wasPressed('KeyE')) {
          this.deploying = true;
          this.gearChecked = true;
          this.player.weapons.refillAllReserve();
          sound.ammoResupply();
          this.ui.playBlackFadeTransition(
            1800,
            () => {
              const sx = getCanyonCenterX(-22);
              const sp = new THREE.Vector3(sx, getTerrainHeight(sx, -22), -22);
              this.player.pos.copy(sp);
              this.player.vel.set(0, 0, 0);
              this.squad.deploy(sp, { rosterType: 'oper707' });
              this.checkpoints.save({ sector: 2, player: this.player, squad: this.squad, hud: this.hud });
              this.enterSector(2);
              this.input.lock();
            },
            "◈ OPER 707 TOG' CHEGARA YO'LIGA KIRMOQDA..."
          );
        }
      }
    }

    // ---- SEKTOR 2: Uzoqdan o'q ovozlari va Kutilmagan Pistirma Portlashi ----
    if (this.sector === 2 && !this.ambushTriggered) {
      this.distantGunfireTimer -= dt;
      if (this.distantGunfireTimer <= 0) {
        this.distantGunfireTimer = 2.4 + Math.random() * 1.8;
        sound.ak74Shot(new THREE.Vector3(0, 8, -95), true);
      }
      if (this.player.pos.z <= -41) {
        this.ambushTriggered = true;
        this.cinematics.triggerAmbushExplosion();
        this.enemyMgr.spawnSector2Ambush();
        this.hud.setObjective("Tog' yo'lidagi pistirmani yorib o'ting! (2/6)", -76, getCanyonCenterX(-76));
        this._refreshWaveHUD("TOG' YO'LI PISTIRMASI");
        this.radio.play(M5_DIALOGUES.sector2Ambush);
      }
    }

    // ---- SEKTOR 3: Post binosi ichidagi ratsiyani tiklash [E] ----
    if (this.sector === 3 && this.outpostCombatDone && !this.outpostRadioRestored) {
      if (this.player.pos.distanceTo(this.env.outpostRadioPos) <= 3.1) {
        customPrompt = '[E] — HARBIY RATSIYA ORQALI SHTAB BILAN ALOQANI TIKLASH';
        if (this.input.wasPressed('KeyE')) {
          this.outpostRadioRestored = true;
          this.env.outpostRadioLedMat.color.setHex(0x22c55e);
          sound.radioRestore();
          this.hud.showToast('SHTAB ALOQASI TIKLANDI!');
          this.radio.play(M5_DIALOGUES.sector3RadioRestored);
          this.hud.setObjective('Vodiy mudofaa chizig\'iga chiqing (z = -215) (3/6)', -216, 0);
        }
      }
    }
    if (this.sector === 3 && this.outpostRadioRestored && this.player.pos.z <= -202) {
      this.checkpoints.save({ sector: 4, player: this.player, squad: this.squad, hud: this.hud });
      this.enterSector(4);
    }

    // ---- SEKTOR 5: Siroj yaqiniga borilganda trigger + Generator & Kommutator [E] ----
    if (this.sector === 5 && !this.sirojWoundedTriggered && this.player.pos.z <= -404) {
      this.sirojWoundedTriggered = true;
      this.cinematics.triggerSirojWoundedMoment();
      this.radio.play(M5_DIALOGUES.sector5SirojWounded);
    }

    if (this.sector === 5 && this.hubCombatDone) {
      if (!this.generatorStarted && this.player.pos.distanceTo(this.env.genPos) <= 3.5) {
        customPrompt = '[E] — ZAXIRA DIZEL GENERATORINI ISHGA TUSHIRISH';
        if (this.input.wasPressed('KeyE')) {
          this.generatorStarted = true;
          this.cinematics.generatorRunning = true;
          this.env.genLedMat.color.setHex(0x22c55e);
          sound.radioRestore();
          sound.startGeneratorHum(this.env.genPos);
          this.hud.showToast('DIZEL GENERATOR ISHGA TUSHDI!');
          this.hud.setObjective('Radio Markazi binosi ichidagi Asosiy Kommutatorni yoqing [E] (5/6)', this.env.hubConsolePos.z, this.env.hubConsolePos.x);
        }
      } else if (this.generatorStarted && !this.hubConsoleRestored && this.player.pos.distanceTo(this.env.hubConsolePos) <= 3.3) {
        customPrompt = '[E] — STRATEGIK ALOQA TUGUNI KOMMUTATORINI FAOLASHTIRISH';
        if (this.input.wasPressed('KeyE')) {
          this.hubConsoleRestored = true;
          this.env.hubConsoleLedMat.color.setHex(0x22c55e);
          sound.radioRestore();
          this.hud.showToast('ALOQA TUGUNI TIKLANDI — OXIRGI MUDOFAA!');
          this.checkpoints.save({ sector: 6, player: this.player, squad: this.squad, hud: this.hud });
          this.enterSector(6);
        }
      }
    }

    if (customPrompt) {
      this.hud.setInteractPrompt(customPrompt);
    } else if (!nearAmmoPrompt) {
      this.hud.setInteractPrompt(null);
    }

    if (this.victoryTimer > 0) {
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) {
        this.victoryTimer = -1;
        this.onVictory?.({
          missionId: 5,
          title: '5-QISM: ALOQA TUGUNI — BAJARILDI',
          timeSec: this.mission.elapsed,
          extraStatLabel: 'MAXSUS GURUH HOLATI',
          extraStatValue: "OPER 707 — ALOQA TUGUNI SAQLAB QOLINDI",
        });
      }
    }
  }
}
