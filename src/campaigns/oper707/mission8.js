import * as THREE from 'three';
import { setActiveTerrain } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import {
  buildAirportTerminalInterior,
  createStoryCharacter3D,
} from './shared/worldKit.js';
import { updateSoldierAnimation } from '../../entities/characterRig.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 8-BOB: "TERMINAL ICHIDA" (ID: oper707_08)
 *  - Yirik yo‘lovchi terminali interyeri: Ro‘yxatdan o‘tish zali (Check-in), Xavfsizlik skanerlari, Yuk karuseli va Kutish darvozalari (Gates)
 *  - 4 ta taktik vazifa uyg‘unligi:
 *    1) Terrorchilarni CQB jangda yo‘q qilish
 *    2) Garovdagi tinch fuqarolarni qutqarish [E]
 *    3) O‘rnatilgan 3 ta portlovchi bombani vaqt tugamasidan topib zararsizlantirish [E]
 *    4) Aeroportni to‘liq xavfsizlantirish (100% original WALERON ssenariysi va dialoglari).
 */
export class Oper707Mission8 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_08',
      partNum: 8,
      title: 'Terminal ichida',
      loadoutType: 'oper707',
      includeAliInSquad: true,
      deployCaption: '◈ 8-BOB: AEROPORT YO‘LOVCHI TERMINALI · SHTURM VA ZARARSIZLANTIRISH...',
      briefingLines: [
        '8-BOB: TERMINAL ICHIDA',
        'Hudud: Aeroport bosh yo‘lovchi terminali (Check-in · Yuk zali · Parvoz darvozalari)',
        'Xavf: Terrorchilar terminal ustunlariga masofaviy bombalar o‘rnatgan, yo‘lovchilar garovda',
        'Vazifa: Terrorchilarni yo‘q qiling, fuqarolarni ozod eting va 3 ta bombani zararsizlantiring.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: '"OPER 707, sapyor razvedkasi terminal ichida uchta faol portlovchi qurilma signalini aniqladi!"', dur: 5.0 },
        { speaker: 'KAPITAN ALI', text: '"Diqqat! Har bir zalni soniyalar ichida tozalaymiz: fuqarolarni ozod qiling va Tarpeda — bombalarni ketma-ket zararsizlantir!"', dur: 5.2 },
      ],
    });

    setActiveTerrain({
      minZ: -242,
      maxZ: 22,
      freeBounds: { minX: -16.4, maxX: 16.4, minZ: -238, maxZ: 18 },
      centerX() {
        return 0;
      },
      halfWidth() {
        return 16.2;
      },
      height() {
        return 0;
      },
    });

    this.bombs = [];
    this.civilians = [];
    this.bombTimer = 180;
    this.bombTimerActive = false;
    this.beepAcc = 0;

    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.FogExp2(0x1e293b, 0.0055);

    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 1.35);
    this.root.add(hemi);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x64748b,
      cliffColor: 0x475569,
    });
    this.barrels = this.map.barrels;

    this.terminal = buildAirportTerminalInterior(this.root, this.colliders);

    this.ammoCrates.addCrate(-10.5, -12);
    this.ammoCrates.addCrate(10.5, -96);
    this.ammoCrates.addCrate(-10.5, -174);

    // 3 ta miltillovchi C4/Bomba paketi modeli
    for (const bPos of this.terminal.bombSpots) {
      const g = new THREE.Group();
      g.position.copy(bPos);
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.16, 0.30),
        new THREE.MeshStandardMaterial({ color: 0x3f4739, roughness: 0.7 })
      );
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      led.position.set(0.12, 0.10, 0);
      g.add(pack, led);
      this.root.add(g);
      this.bombs.push({ group: g, led, pos: bPos, defused: false });
    }

    // Terminal ichidagi garovdagi fuqarolar
    for (const cPos of this.terminal.civilianSpots) {
      const civ = createStoryCharacter3D('civilian');
      civ.position.copy(cPos);
      this.root.add(civ);
      this.civilians.push({ mesh: civ, pos: cPos, rescued: false });
    }
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this._z1Ready = false;
    this._z2Ready = false;
    this._z3Ready = false;

    if (sector === 1) {
      // 1-ZONA: Ro'yxatdan o'tish zali (Check-in Hall) — Terrorchilar + Fuqaro + 1-Bomba!
      for (const b of this.bombs) { b.defused = false; b.led.material.color.setHex(0xef4444); }
      for (const c of this.civilians) { c.rescued = false; c.mesh.visible = true; }
      this.bombTimer = 185;
      this.bombTimerActive = true;

      this.player.reset(new THREE.Vector3(0, 0, 14), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      this.pickups.spawnDroppedWeapon({ weaponId: 'vityaz', pos: new THREE.Vector3(2.2, 0.2, 10), yaw: 0 });

      this.spawner.spawnWave([
        { x: -6.5, z: -18, role: 'assault' },
        { x: 6.5, z: -20, role: 'assault' },
        { x: -4.2, z: -34, role: 'heavy' },
        { x: 5.2, z: -38, role: 'assault' },
        { x: -7.5, z: -52, role: 'sniper' },
        { x: 6.8, z: -54, role: 'leader' },
      ]);

      this.hud.showToast('RO‘YXATDAN O‘TISH ZALI · VAQT KETMOQDA!');
      this.hud.setObjective('CHECK-IN ZALINI TOZALAB FUQARONI QUTQARING VA 1-BOMBANI O‘CHIRING', this.bombs[0].pos);
      return;
    }

    if (sector === 2) {
      // 2-ZONA: Xavfsizlik skanerlari va Yuk Qabul Qilish Zali (Baggage Claim) — 2-Bomba!
      this.bombs[0].defused = true;
      this.bombs[0].led.material.color.setHex(0x22c55e);
      this.civilians[0].rescued = true;
      this.bombTimer = Math.max(this.bombTimer, 135);
      this.bombTimerActive = true;

      if (this.player.pos.z > -62) {
        this.player.reset(new THREE.Vector3(0, 0, -66), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      this.spawner.spawnWave([
        { x: -4.5, z: -86, role: 'assault' },
        { x: 4.5, z: -88, role: 'assault' },
        { x: -8.2, z: -110, role: 'heavy' },
        { x: 8.2, z: -116, role: 'sniper' },
        { x: -3.5, z: -136, role: 'assault' },
        { x: 3.8, z: -146, role: 'leader' },
        { x: 0, z: -152, role: 'heavy' },
      ]);

      this.hud.showToast('YUK QABUL QILISH ZALI · 2-BOMBA FAOL!');
      this.hud.setObjective('YUK KARUSELI ZALINI TOZALAB 2-BOMBANI ZARARSIZLANTIRING', this.bombs[1].pos);

      this.radio.play([
        { delay: 250, speaker: 'SIROJ PO‘LATOV', text: '"Xavfsizlik skanerlaridan o‘tdik! Yuk karuseli o‘rtasida ikkinchi bomba signali chiqyapti!"', dur: 4.6 },
      ]);
      return;
    }

    if (sector === 3) {
      // 3-ZONA: Parvoz Kutish Darvozalari (Departure Gates A1–A4) — Yakuniy Shturm va 3-Bomba!
      this.bombs[0].defused = true;
      this.bombs[1].defused = true;
      this.bombs[0].led.material.color.setHex(0x22c55e);
      this.bombs[1].led.material.color.setHex(0x22c55e);
      this.civilians[0].rescued = true;
      this.civilians[1].rescued = true;
      this.bombTimer = Math.max(this.bombTimer, 95);
      this.bombTimerActive = true;

      if (this.player.pos.z > -158) {
        this.player.reset(new THREE.Vector3(0, 0, -162), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      this.spawner.spawnWave([
        { x: -6.8, z: -180, role: 'assault' },
        { x: 6.8, z: -182, role: 'heavy' },
        { x: -9.5, z: -198, role: 'sniper' },
        { x: 9.5, z: -200, role: 'rpg' },
        { x: -5.2, z: -214, role: 'heavy' },
        { x: 5.2, z: -216, role: 'assault' },
        { x: 0, z: -224, role: 'leader' },
      ]);

      this.hud.showToast('KUTISH ZALI (GATE A1) · SO‘NGGI BOMBA VA QO‘MONDON!');
      this.hud.setObjective('GATE A1 ZALIDAGI TERRORCHILARNI YO‘Q QILIB 3-BOMBANI O‘CHIRING!', this.bombs[2].pos);

      this.radio.play([
        { delay: 250, speaker: 'KAPITAN ALI', text: '"Oxirgi marra — parvoz darvozalari! Uchinchi asosiy bomba A1 peshtaxtasida o‘rnatilgan. Olg‘a, OPER 707!"', dur: 5.0 },
      ]);
    }
  }

  _setupZoneClearInteractions(zoneIdx) {
    const civ = this.civilians[zoneIdx];
    const bomb = this.bombs[zoneIdx];

    if (civ && !civ.rescued) {
      this.addInteractable({
        pos: civ.pos,
        radius: 4.5,
        label: 'GAROVDAGI FUQARONI OZOD QILISH',
        onUse: () => {
          civ.rescued = true;
          sound.objectiveComplete();
          this.hud.showToast('FUQARO XAVFSIZ ZONAGA CHIQARILDI!');
        },
      });
    }

    this.hud.setObjective(`${zoneIdx + 1}-PORTLOVCHI BOMBA SIMLARINI KESING [E]`, bomb.pos);
    this.addInteractable({
      pos: bomb.pos,
      radius: 4.0,
      label: `${zoneIdx + 1}-PORTLOVCHI BOMBANI ZARARSIZLANTIRISH`,
      onUse: () => {
        bomb.defused = true;
        bomb.led.material.color.setHex(0x22c55e);
        if (civ) civ.rescued = true;
        sound.c4Beep(false);
        sound.objectiveComplete();

        if (zoneIdx === 0) {
          this.hud.showToast('1-BOMBA ZARARSIZLANTIRILDI (1/3)!');
          this.saveCheckpoint(2);
          this.startFromSector(2);
        } else if (zoneIdx === 1) {
          this.hud.showToast('2-BOMBA ZARARSIZLANTIRILDI (2/3)!');
          this.saveCheckpoint(3);
          this.startFromSector(3);
        } else {
          this.bombTimerActive = false;
          this.hud.setStopwatch(null);
          this.hud.showToast('BARCHA BOMBALAR ZARARSIZLANTIRILDI — AEROPORT OZOD ETILDI!');
          this.hud.setObjective('AEROPORT TO‘LIQ XAVFSIZLANTIRILDI');

          this.radio.play([
            { delay: 250, speaker: 'TARPEDA', text: '"Kapitan, uchinchi qurilma ham o‘chirildi. Terminal xavfsiz, garovdagilar qutqarildi."', dur: 4.6 },
            { delay: 5100, speaker: 'MAYOR AKROM (SHTAB)', text: '"Ajoyib natija, OPER 707! Yuzlab insonlar hayotini saqlab qoldingiz. Bazaga qayting — yangi yirik nishon aniqlandi."', dur: 5.5 },
          ]);

          this.completeMission(10.5, 'ZARARSIZLANTIRILGAN BOMBALAR', '3 / 3 · AEROPORT SAQLAB QOLINDI');
        }
      },
    });
  }

  _checkSectorClear() {
    if (this.sector === 1 && this.spawner.remaining() === 0 && !this._z1Ready) {
      this._z1Ready = true;
      this.hud.showToast('CHECK-IN ZALI TOZA — 1-BOMBANI ZARARSIZLANTIRING [E]!');
      this._setupZoneClearInteractions(0);
    } else if (this.sector === 2 && this.spawner.remaining() === 0 && !this._z2Ready) {
      this._z2Ready = true;
      this.hud.showToast('YUK ZALI TOZA — 2-BOMBANI ZARARSIZLANTIRING [E]!');
      this._setupZoneClearInteractions(1);
    } else if (this.sector === 3 && this.spawner.remaining() === 0 && !this._z3Ready) {
      this._z3Ready = true;
      this.hud.showToast('GATE A1 TOZA — SO‘NGGI 3-BOMBANI O‘CHIRING [E]!');
      this._setupZoneClearInteractions(2);
    }
  }

  _onUpdateMission(dt, worldTime, enemyCallbacks) {
    if (this.bombTimerActive) {
      this.bombTimer -= dt;
      const mins = Math.max(0, Math.floor(this.bombTimer / 60));
      const secs = Math.max(0, Math.floor(this.bombTimer % 60));
      this.hud.setStopwatch(`BOMBA TAYMERI: ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);

      this.beepAcc += dt;
      if (this.beepAcc >= (this.bombTimer < 25 ? 0.55 : 1.4)) {
        this.beepAcc = 0;
        sound.c4Beep(true);
      }

      if (this.bombTimer <= 0) {
        this.bombTimerActive = false;
        this.particles.spawnExplosion(this.player.pos, 3.0);
        sound.explosion(this.player.pos);
        enemyCallbacks?.onHitPlayer?.(999, this.player.pos);
      }
    }

    for (let i = 0; i < this.civilians.length; i++) {
      const c = this.civilians[i];
      if (!c.mesh.visible) continue;
      if (c.rescued) {
        c.mesh.position.z += dt * 4.2;
        c.mesh.rotation.y = Math.PI;
        updateSoldierAnimation(c.mesh.userData, { dt, speed: 4.2, walkPhase: worldTime * 5 + i, idleSeed: i });
        if (c.mesh.position.z > 18) c.mesh.visible = false;
      } else {
        updateSoldierAnimation(c.mesh.userData, { dt, speed: 0, crouched: true, idleSeed: i * 1.6 });
      }
    }
  }
}
