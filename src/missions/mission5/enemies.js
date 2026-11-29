import { Enemy } from '../../ai/enemy.js';
import { getCanyonCenterX, getTerrainHeight } from '../../engine/physics.js';

/**
 * 5-QISM: "ALOQA TUGUNI" — Jami 50 nafar qurolli jangaridan iborat to'lqinli (Wave-based) AI boshqaruvchisi.
 * 60 FPS kafolati uchun bir vaqtning o'zida sahnada ko'pi bilan 8 ta faol dushman bo'ladi;
 * safdan chiqqanlar o'rniga zaxiradagilar silliq qo'shilib boradi.
 *
 * Taqsimot:
 *  - Sektor 2 (Tog' yo'lidagi pistirma): 7 nafar
 *  - Sektor 3 (Chegara posti):          8 nafar
 *  - Sektor 4 (50 kishilik katta hujum): 19 nafar (3 to'lqin: 7 + 6 + 6)
 *  - Sektor 5 (Aloqa Tuguni hovlisi):    7 nafar
 *  - Sektor 6 (Oxirgi tonggi mudofaa):   9 nafar (2 to'lqin: 5 + 4)
 *  JAMI = 7 + 8 + 19 + 7 + 9 = 50 nafar!
 */
export class Mission5EnemyManager {
  constructor(scene, env) {
    this.scene = scene;
    this.env = env;
    this.enemies = [];
    this.pendingDefs = [];
    this.maxConcurrent = 8;

    this.totalMissionEnemies = 50;
    this.killedInMission = 0;
  }

  clearAll() {
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
    this.pendingDefs = [];
  }

  /** Checkpoint tiklanganda oldingi sektorlarda yo'q qilinganlar sonini moslashtirish */
  syncProgressForSector(sector) {
    const priorKills = { 1: 0, 2: 0, 3: 7, 4: 15, 5: 34, 6: 41 };
    this.killedInMission = priorKills[sector] ?? 0;
  }

  enqueueWave(defs) {
    this.pendingDefs.push(...defs);
    this._pumpQueue();
  }

  _pumpQueue() {
    let aliveNow = this.enemies.filter((e) => e.alive && !e.disposed).length;
    while (aliveNow < this.maxConcurrent && this.pendingDefs.length > 0) {
      const def = this.pendingDefs.shift();
      this.enemies.push(new Enemy(this.scene, def));
      aliveNow++;
    }
  }

  onEnemyKilled() {
    this.killedInMission = Math.min(this.totalMissionEnemies, this.killedInMission + 1);
    this._pumpQueue();
  }

  activeRemainingInWave() {
    const alive = this.enemies.filter((e) => e.alive && !e.disposed).length;
    return alive + this.pendingDefs.length;
  }

  totalRemainingInMission() {
    return Math.max(0, this.totalMissionEnemies - this.killedInMission);
  }

  update(dt, player, squad, colliders, particles, callbacks) {
    this._pumpQueue();
    for (const e of this.enemies) {
      e.update(dt, player, squad, colliders, particles, callbacks);
    }
  }

  // ---- Har bir sektor va to'lqin uchun aniq taktik joylashuvlar ----

  spawnSector2Ambush() {
    const c = (z) => getCanyonCenterX(z);
    this.enqueueWave([
      { x: c(-54) - 4.5, z: -54, ambush: true, patrolOffset: 2.2, variant: 0 },
      { x: c(-60) + 4.8, z: -60, ambush: true, patrolOffset: 2.0, variant: 1 },
      { x: c(-68) - 3.6, z: -68, ambush: true, patrolOffset: 2.4, variant: 2 },
      { x: c(-75) + 4.2, z: -75, ambush: true, patrolOffset: 1.8, variant: 0 },
      { x: c(-83) - 5.2, y: getTerrainHeight(c(-83) - 5.2, -83) + 1.2, z: -83, role: 'sniper', fixedPos: true, ambush: true },
      { x: c(-90) + 3.2, z: -90, ambush: true, patrolOffset: 2.2, variant: 1 },
      { x: c(-98) - 2.6, z: -98, ambush: true, patrolOffset: 2.0, variant: 2 },
    ]);
  }

  spawnSector3Outpost() {
    this.enqueueWave([
      { x: -3.2, z: -140, patrolOffset: 2.4, variant: 0 },
      { x: 7.2, z: -142, patrolOffset: 2.2, variant: 1 },
      { x: -5.7, y: this.env.outpostTowerY, z: -154, role: 'sniper', fixedPos: true, ambush: true },
      { x: 0.5, z: -152, patrolOffset: 2.0, variant: 2 },
      { x: 6.4, z: -156, patrolOffset: 1.8, variant: 0 },
      { x: 2.5, z: -161, patrolOffset: 0, fixedPos: true, variant: 1 }, // Bino ichidagi qo'riqchi
      { x: -2.8, z: -170, patrolOffset: 2.2, variant: 2 },
      { x: 7.5, z: -174, patrolOffset: 2.0, variant: 0 },
    ]);
  }

  spawnSector4Wave(waveNum) {
    if (waveNum === 1) {
      // 1-to'lqin (7 nafar): Vodiy markazi va chap qanot
      this.enqueueWave([
        { x: -7.5, z: -244, ambush: true, patrolOffset: 2.5, variant: 0 },
        { x: -4.2, z: -248, ambush: true, patrolOffset: 2.2, variant: 1 },
        { x: 1.2, z: -250, ambush: true, patrolOffset: 2.6, variant: 2 },
        { x: 6.5, z: -254, ambush: true, patrolOffset: 2.4, variant: 0 },
        { x: -2.0, z: -262, ambush: true, patrolOffset: 2.5, variant: 1 },
        { x: 4.8, z: -266, ambush: true, patrolOffset: 2.0, variant: 2 },
        { x: 9.8, z: -260, role: 'sniper', fixedPos: true, ambush: true },
      ]);
    } else if (waveNum === 2) {
      // 2-to'lqin (6 nafar): Ikki qanotdan bochkalar va toshlar orqali siqib kelish
      this.enqueueWave([
        { x: -8.2, z: -256, ambush: true, patrolOffset: 2.6, variant: 1 },
        { x: -3.5, z: -268, ambush: true, patrolOffset: 2.4, variant: 2 },
        { x: 2.4, z: -274, ambush: true, patrolOffset: 2.4, variant: 0 },
        { x: 7.8, z: -262, ambush: true, patrolOffset: 2.2, variant: 1 },
        { x: -5.8, z: -282, ambush: true, patrolOffset: 2.0, variant: 2 },
        { x: 4.5, z: -286, ambush: true, patrolOffset: 2.2, variant: 0 },
      ]);
    } else if (waveNum === 3) {
      // 3-to'lqin (6 nafar): Yuqori marradan snayper ko'magida yakuniy zarba
      this.enqueueWave([
        { x: -6.5, z: -288, ambush: true, patrolOffset: 2.4, variant: 2 },
        { x: -1.2, z: -296, ambush: true, patrolOffset: 2.5, variant: 0 },
        { x: 3.8, z: -298, ambush: true, patrolOffset: 2.4, variant: 1 },
        { x: 8.2, z: -306, ambush: true, patrolOffset: 2.0, variant: 2 },
        { x: -7.8, z: -314, role: 'sniper', fixedPos: true, ambush: true },
        { x: 2.0, z: -318, ambush: true, patrolOffset: 2.2, variant: 0 },
      ]);
    }
  }

  spawnSector5Hub() {
    this.enqueueWave([
      { x: -5.8, z: -374, ambush: true, patrolOffset: 2.2, variant: 0 },
      { x: 5.6, z: -376, ambush: true, patrolOffset: 2.2, variant: 1 },
      { x: 11.5, y: this.env.hubTowerWatchY, z: -408, role: 'sniper', fixedPos: true, ambush: true },
      { x: -7.2, z: -420, ambush: true, patrolOffset: 2.0, variant: 2 },
      { x: 2.8, z: -422, ambush: true, patrolOffset: 2.4, variant: 0 },
      { x: 7.2, z: -429, ambush: true, fixedPos: true, variant: 1 }, // Radio Markazi eshigi oldida
      { x: -2.5, z: -438, ambush: true, patrolOffset: 2.2, variant: 2 },
    ]);
  }

  spawnSector6FinalWave(waveNum) {
    if (waveNum === 1) {
      // 1-to'lqin (5 nafar): Shimoliy va g'arbiy yo'lakdan Aloqa Minorasiga qarshi hujum
      this.enqueueWave([
        { x: -9.5, z: -466, ambush: true, patrolOffset: 2.5, variant: 0 },
        { x: -3.5, z: -470, ambush: true, patrolOffset: 2.4, variant: 1 },
        { x: 2.8, z: -472, ambush: true, patrolOffset: 2.4, variant: 2 },
        { x: 8.8, z: -465, ambush: true, patrolOffset: 2.2, variant: 0 },
        { x: 0.0, z: -478, role: 'sniper', fixedPos: true, ambush: true },
      ]);
    } else {
      // 2-to'lqin (4 nafar): Tong otar chog'idagi eng so'nggi guruh
      this.enqueueWave([
        { x: -7.2, z: -468, ambush: true, patrolOffset: 2.6, variant: 1 },
        { x: -1.8, z: -474, ambush: true, patrolOffset: 2.4, variant: 2 },
        { x: 3.6, z: -474, ambush: true, patrolOffset: 2.4, variant: 0 },
        { x: 9.2, z: -468, ambush: true, patrolOffset: 2.2, variant: 1 },
      ]);
    }
  }
}
