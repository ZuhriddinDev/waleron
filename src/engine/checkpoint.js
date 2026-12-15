const CP_STORAGE_KEY = 'waleron_uzb_checkpoint_v1';

/**
 * Avtomatik va Doimiy (localStorage) Nazorat Nuqtasi (Checkpoint) tizimi.
 * O'yinchi halok bo'lganda YOKI brauzer sahifasi yangilanganda (F5) oxirgi sektordan tiklash imkonini beradi.
 * Buzilgan saqlash ma'lumotlari xavfsiz tutiladi va o'yinni ishdan chiqarmaydi.
 */
export class CheckpointManager {
  constructor() {
    this.data = null;
    this.activeMissionId = null;
  }

  setMissionContext(missionId) {
    this.activeMissionId = missionId;
    this.data = this._loadFromDisk(missionId);
  }

  clear(clearDisk = false) {
    this.data = null;
    if (clearDisk && this.activeMissionId !== null) {
      this._removeFromDisk(this.activeMissionId);
    }
  }

  hasCheckpoint(missionId = this.activeMissionId) {
    if (missionId === this.activeMissionId && this.data !== null) return true;
    return this._loadFromDisk(missionId) !== null;
  }

  getSavedCheckpointMeta(missionId) {
    return this._loadFromDisk(missionId);
  }

  save({ sector, player, squad, extra = {}, hud }) {
    if (this.restoring) return;
    const payload = {
      missionId: this.activeMissionId,
      sector,
      playerPos: { x: player.pos.x, y: player.pos.y, z: player.pos.z },
      playerYaw: player.yaw,
      squadPos: squad ? squad.getPositions() : null,
      weaponsSnap: player.weapons.snapshot(),
      grenades: player.grenades.count,
      flashes: player.grenades.flashCount,
      smokes: typeof player.grenades.smokeCount === 'number' ? player.grenades.smokeCount : 2,
      stims: typeof player.stims === 'number' ? player.stims : 3,
      armor: typeof player.armor === 'number' ? player.armor : 50,
      armorPlates: typeof player.armorPlates === 'number' ? player.armorPlates : 2,
      stats: { ...player.stats },
      extra: JSON.parse(JSON.stringify(extra || {})),
      savedAt: Date.now(),
    };
    this.data = payload;
    this._saveToDisk(this.activeMissionId, payload);
    hud?.showCheckpointBanner('NAZORAT NUQTASI SAQLANDI');
  }

  resume(mission, player, squad) {
    const snapshot = this.data || this._loadFromDisk(this.activeMissionId);
    if (!snapshot?.playerPos) return false;
    this.restoring = true;
    try {
      mission.startFromSector(Number(snapshot.sector) || 1, structuredClone(snapshot.extra || {}));
      this.data = snapshot;
      this.restore({ player, squad });
      return true;
    } finally {
      this.restoring = false;
    }
  }

  restore({ player, squad }) {
    const d = this.data || this._loadFromDisk(this.activeMissionId);
    if (!d || !d.playerPos) return null;
    this.data = d;

    player.pos.set(Number(d.playerPos.x) || 0, Number(d.playerPos.y) || 0, Number(d.playerPos.z) || 0);
    player.vel.set(0, 0, 0);
    player.yaw = Number(d.playerYaw) || 0;
    player.pitch = 0;
    player.recoilPitch = 0;
    player.recoilYaw = 0;
    player.recoilPitchVel = 0;
    player.recoilYawVel = 0;
    player.burstBloom = 0;
    player.sliding = false;
    player.slideTimer = 0;
    player.invulnTimer = 0;
    player.hp = 100;
    player.armor = typeof d.armor === 'number' ? d.armor : 50;
    player.armorPlates = typeof d.armorPlates === 'number' ? d.armorPlates : 2;
    player.alive = true;
    player.timeSinceHit = 10;
    player.camera.rotation.z = 0;
    if (d.weaponsSnap) player.weapons.restoreSnapshot(d.weaponsSnap);
    player.grenades.reset(d.grenades ?? 3, d.flashes ?? 2, d.smokes ?? 2);
    player.stims = typeof d.stims === 'number' ? d.stims : 3;
    if (d.stats) player.stats = { ...player.stats, ...d.stats };

    if (squad && Array.isArray(d.squadPos)) {
      squad.restorePositions(d.squadPos);
    }
    return { sector: Number(d.sector) || 1, extra: JSON.parse(JSON.stringify(d.extra || {})) };
  }

  _readStore() {
    try {
      const raw = localStorage.getItem(CP_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  _loadFromDisk(missionId) {
    if (missionId === null || missionId === undefined) return null;
    const all = this._readStore();
    const item = all[String(missionId)];
    if (!item || typeof item.sector !== 'number' || !item.playerPos) return null;
    return item;
  }

  _saveToDisk(missionId, payload) {
    if (missionId === null || missionId === undefined) return;
    try {
      const all = this._readStore();
      all[String(missionId)] = payload;
      localStorage.setItem(CP_STORAGE_KEY, JSON.stringify(all));
    } catch {}
  }

  _removeFromDisk(missionId) {
    try {
      const all = this._readStore();
      delete all[String(missionId)];
      localStorage.setItem(CP_STORAGE_KEY, JSON.stringify(all));
    } catch {}
  }
}
