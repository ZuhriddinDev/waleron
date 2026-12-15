import { vaultImpulse } from './vault.js';
import * as THREE from 'three';
import { moveBody } from '../engine/physics.js';
import { sound } from '../audio/sound.js';
import { settings } from '../settings/settings.js';

/**
 * Birinchi shaxs O'yinchi Kontrolleri:
 * WASD, Shift (Sprint yoki SVD optikasida Nafas ushlash), C/Ctrl Crouch, Space Jump,
 */
export class Player {
  constructor(input, weapons, grenades) {
    this.input = input;
    this.weapons = weapons;
    this.grenades = grenades;

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.08, 420);
    this.camera.rotation.order = 'YXZ';
    this.shotRight = new THREE.Vector3();
    this.shotUp = new THREE.Vector3();

    this.pos = new THREE.Vector3(0, 0, 16);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;

    this.sensitivity = 1.0;
    this.adsSensitivity = 0.65;
    this.invertY = false;
    this.baseFov = 75;
    this.shakeScale = 1.0;
    this.headBob = true;
    this.difficulty = 'NORMAL';

    this.hp = 100;
    this.alive = true;
    this.timeSinceHit = 10;

    this.onGround = true;
    this.wasOnGround = true;
    this.landDip = 0;
    this.lastVelX = 0;
    this.lastVelY = 0;
    this.crouched = false;
    this.prone = false;
    this.sprinting = false;
    this.eyeHeight = 1.65;
    this.currentFov = 75;
    this.shake = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.recoilVelPitch = 0;
    this.recoilVelYaw = 0;
    this.burstBloom = 0;
    this.consecutiveShots = 0;
    this.stepDist = 0;
    this.nvg = false;
    this.sliding = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.slideDir = new THREE.Vector3();
    this.slideRoll = 0;
    this.respawnInvuln = 0;

    // SVD Snayper nafasni ushlab turish (Shift bosilganda 4 soniya)
    this.breathLeft = 4.0;
    this.breathCooldown = 0;
    this.holdingBreath = false;

    // [L] Taktik Tibbiy Ukol (3 ta shpris — jonni 100% ga to'ldiradi + adrenalin tezligi)
    this.stims = 3;
    this.maxStims = 3;
    this.armor = 50;
    this.maxArmor = 50;
    this.armorPlates = 2;
    this.maxArmorPlates = 3;
    this.stimActiveTimer = 0;
    this.stimHealRate = 0;
    this.adrenalineTimer = 0;

    this.stats = { shots: 0, hits: 0, headshots: 0, kills: 0, stealthKills: 0 };
  }

  reset(startPos = new THREE.Vector3(0, 0, 16), startYaw = 0) {
    this.pos.copy(startPos);
    this.vel.set(0, 0, 0);
    this.yaw = startYaw;
    this.pitch = 0;
    this.hp = 100;
    this.alive = true;
    this.timeSinceHit = 10;
    this.crouched = false;
    this.prone = false;
    this.sprinting = false;
    this.eyeHeight = 1.65;
    this.currentFov = this.baseFov || 75;
    this.camera.rotation.set(0, startYaw, 0);
    this.shake = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.recoilVelPitch = 0;
    this.recoilVelYaw = 0;
    this.burstBloom = 0;
    this.consecutiveShots = 0;
    this.nvg = false;
    this.breathLeft = 4.0;
    this.breathCooldown = 0;
    this.holdingBreath = false;
    this.stims = 3;
    this.maxStims = 3;
    this.armor = 50;
    this.maxArmor = 50;
    this.armorPlates = 2;
    this.maxArmorPlates = 3;
    this.stimActiveTimer = 0;
    this.stimHealRate = 0;
    this.adrenalineTimer = 0;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.slideDir = new THREE.Vector3();
    this.slideRoll = 0;
    this.respawnInvuln = 0;
    this.stats = { shots: 0, hits: 0, headshots: 0, kills: 0, stealthKills: 0 };
    this.weapons.reset();
    this.grenades.reset(3);
  }

  reviveAtCurrentSpot() {
    this.alive = true;
    this.hp = 100;
    this.timeSinceHit = 10;
    this.crouched = false;
    this.prone = false;
    this.sprinting = false;
    this.sliding = false;
    this.slideTimer = 0;
    this.eyeHeight = 1.65;
    this.pitch = 0;
    this.vel.set(0, 0, 0);
    this.shake = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.recoilVelPitch = 0;
    this.recoilVelYaw = 0;
    this.burstBloom = 0;
    this.consecutiveShots = 0;
    this.respawnInvuln = 2.5;
    this.camera.rotation.set(0, this.yaw, 0);
    this.camera.position.set(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
    const cur = this.weapons?.current;
    if (cur && cur.mag <= 0) {
      cur.mag = cur.magSize || 30;
    }
  }

  refillAllAmmo() {
    this.weapons.reset();
    this.grenades.reset(3);
    this.stims = this.maxStims;
    this.armorPlates = this.maxArmorPlates;
    this.armor = this.maxArmor;
    if (this.alive) this.hp = 100;
  }

  tryUseArmorPlate(callbacks = {}) {
    if (!this.alive) return false;
    if (this.armorPlates <= 0) {
      callbacks.onArmorFeedback?.('empty', 0);
      return false;
    }
    if (this.armor >= this.maxArmor - 0.5) {
      callbacks.onArmorFeedback?.('full', this.armorPlates);
      return false;
    }
    this.armorPlates--;
    this.armor = this.maxArmor;
    sound.reloadStep?.('in');
    callbacks.onArmorFeedback?.('used', this.armorPlates);
    return true;
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.weapons.resize(w, h);
  }

  applyGameplaySettings(gp = {}) {
    this.sensitivity = gp.mouseSensitivity ?? 1.0;
    this.adsSensitivity = gp.adsSensitivity ?? 0.65;
    this.invertY = !!gp.invertY;
    this.baseFov = gp.fov ?? 75;
    this.shakeScale = gp.cameraShake ?? 1.0;
    this.headBob = gp.headBob !== false;
    this.difficulty = gp.difficulty || 'NORMAL';
    this.weapons.headBobEnabled = this.headBob;
  }

  addShake(amount) {
    this.shake = Math.min(1.5, this.shake + amount * this.shakeScale);
  }

  takeDamage(amount) {
    if (!this.alive || this.respawnInvuln > 0) return;
    const diffMul = { EASY: 0.65, NORMAL: 1.0, HARD: 1.32, VETERAN: 1.65 }[this.difficulty] || 1.0;
    let dmg = amount * diffMul;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.55);
      this.armor -= absorbed;
      dmg -= absorbed;
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.timeSinceHit = 0;
    this.addShake(0.32);
    sound.hurt();
    if (this.hp <= 0) {
      this.alive = false;
    }
  }

  update(dt, colliders, callbacks = {}) {
    const inp = this.input;

    if (!this.alive) {
      this.eyeHeight += (0.35 - this.eyeHeight) * Math.min(1, dt * 5);
      this.camera.position.set(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
      this.camera.rotation.z += (0.42 - this.camera.rotation.z) * Math.min(1, dt * 4);
      return;
    }

    if (this.respawnInvuln > 0) {
      this.respawnInvuln = Math.max(0, this.respawnInvuln - dt);
    }

    // [L] Taktik Ukol orqali tez va silliq 100% sog'liq tiklanishi + Adrenalin effekti
    if (this.adrenalineTimer > 0) {
      this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
    }
    if (this.stimActiveTimer > 0) {
      this.stimActiveTimer = Math.max(0, this.stimActiveTimer - dt);
      this.hp = Math.min(100, this.hp + this.stimHealRate * dt);
      if (this.stimActiveTimer <= 0 && this.timeSinceHit >= 0.6) {
        this.hp = 100;
      }
    }

    // CoD sog'liq tiklanishi (4.5s zararsiz)
    this.timeSinceHit += dt;
    if (this.timeSinceHit >= 4.5 && this.hp < 100) {
      this.hp = Math.min(100, this.hp + 24 * dt);
    }
    sound.tickHeartbeat(dt, this.hp);

    const curWep = this.weapons.current;
    const isScoped = this.weapons.isScopeOverlayActive;
    const kb = settings.current.controls;

    // Sichqoncha qarash (ADS sezgirligi, SVD optika va Invert-Y sozlamalari bilan)
    const zoomSensMul = isScoped ? (0.35 * this.adsSensitivity) : (1 - this.weapons.adsT * (1 - this.adsSensitivity));
    const sens = 0.0021 * this.sensitivity * zoomSensMul;
    const lookDX = inp.dx;
    const lookDY = inp.dy * (this.invertY ? -1 : 1);
    const prevYaw = this.yaw;
    const prevPitch = this.pitch;
    this.yaw -= lookDX * sens;
    this.pitch = Math.max(-1.46, Math.min(1.46, this.pitch - lookDY * sens));
    this.lastVelX = (this.yaw - prevYaw) / Math.max(0.004, dt);
    this.lastVelY = (this.pitch - prevPitch) / Math.max(0.004, dt);

    // Snayper nafas tebranishi va Shift bilan nafasni ushlash (4 soniya)
    if (this.breathCooldown > 0) this.breathCooldown -= dt;
    const wantHoldBreath = isScoped && inp.isDown(kb.sprint) && this.breathCooldown <= 0 && this.breathLeft > 0.1;
    if (wantHoldBreath !== this.holdingBreath) {
      this.holdingBreath = wantHoldBreath;
      if (isScoped) sound.breathHold(wantHoldBreath);
    }
    if (this.holdingBreath) {
      this.breathLeft = Math.max(0, this.breathLeft - dt);
      if (this.breathLeft <= 0) {
        this.holdingBreath = false;
        this.breathCooldown = 2.2;
        sound.breathHold(false);
      }
    } else {
      this.breathLeft = Math.min(4.0, this.breathLeft + dt * 0.85);
    }

    if (isScoped && !this.holdingBreath) {
      const t = performance.now() * 0.0018;
      this.pitch += Math.cos(t * 1.3) * 0.0045 * dt * 60 * 0.04;
      this.yaw += Math.sin(t * 0.9) * 0.0038 * dt * 60 * 0.04;
    }

    // Harakat (Key Rebinding + MW2019 Taktik Sprint & Taktik Sirpanish [Slide])
    const fwd = (inp.isDown(kb.moveForward) ? 1 : 0) - (inp.isDown(kb.moveBack) ? 1 : 0);
    const str = (inp.isDown(kb.moveRight) ? 1 : 0) - (inp.isDown(kb.moveLeft) ? 1 : 0);
    const crouchHeld = inp.isDown(kb.crouch) || inp.isDown('ControlLeft') || inp.isDown('ControlRight');
    const crouchPressed = inp.wasPressed(kb.crouch) || inp.wasPressed('ControlLeft') || inp.wasPressed('ControlRight');
    const pronePressed = inp.wasPressed('KeyZ');

    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);

    if (pronePressed && this.onGround && !this.sliding) {
      this.prone = !this.prone;
      sound.footstep(false);
    }
    if (crouchPressed && this.prone) this.prone = false;
    if (inp.wasPressed(kb.jump) && this.prone) this.prone = false;

    const adsWanted = inp.isMouseDown(2);
    const wantSprint = inp.isDown(kb.sprint) && fwd > 0 && !crouchHeld && !adsWanted && !inp.isMouseDown(0) && !this.weapons.isReloading && this.slideTimer <= 0;
    if (wantSprint && this.prone) this.prone = false;

    // Yugurish paytida [C] bosilsa — Call of Duty Taktik Sirpanish (Slide)!
    if (crouchPressed && this.sprinting && this.onGround && this.slideCooldown <= 0) {
      this.prone = false;
      this.slideTimer = 0.56;
      this.slideCooldown = 0.95;
      this.slideDir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
      sound.footstep(true);
    }

    this.sliding = this.slideTimer > 0;
    const blockedOverhead = (this.crouched || this.prone) && colliders.some((box) =>
      !box.noSolid && !box.broken &&
      this.pos.x + 0.38 > box.minx && this.pos.x - 0.38 < box.maxx &&
      this.pos.z + 0.38 > box.minz && this.pos.z - 0.38 < box.maxz &&
      this.pos.y + 1.75 > box.miny && this.pos.y + 1.15 < box.maxy
    );
    this.crouched = !this.prone && (crouchHeld || this.sliding || blockedOverhead);
    this.sprinting = wantSprint && !this.crouched && !this.prone;

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const scale = fwd && str ? Math.SQRT1_2 : 1;
    let mx = (-sin * fwd + cos * str) * scale;
    let mz = (-cos * fwd - sin * str) * scale;
    const mLen = fwd || str ? 1 : 0;

    let topSpeed = 4.75;
    if (this.sliding) {
      const slideT = this.slideTimer / 0.56;
      topSpeed = 3.2 + slideT * 7.6;
      mx = this.slideDir.x;
      mz = this.slideDir.z;
    } else if (this.prone) {
      topSpeed = 1.75;
    } else if (this.sprinting) {
      topSpeed = 7.35;
    } else if (this.crouched) {
      topSpeed = 2.65;
    }
    if (this.weapons.adsT > 0.3 && !this.sliding) topSpeed *= 0.68;
    if (this.adrenalineTimer > 0) topSpeed *= 1.12;

    if (this.onGround && inp.wasPressed(kb.jump) && !this.crouched && !this.prone) {
      const impulse = fwd > 0 ? vaultImpulse(this.pos, this.yaw, colliders) : 0;
      this.vaultTime = impulse ? 0.52 : 0;
      this.vel.y = impulse || 7.4;
      this.onGround = false;
      sound.footstep(true);
    }

    this.wasOnGround = this.onGround;
    const bodyH = this.prone ? 0.68 : this.crouched ? 1.15 : 1.75;
    const movementDelta = callbacks.movementDelta ?? dt;
    const steps = Math.max(1, Math.ceil(movementDelta * 60));
    const stepTime = movementDelta / steps;
    let landingSpeed = 0;
    for (let step = 0; step < steps; step++) {
      const accel = this.sliding ? 18 : this.onGround ? (mLen > 0 ? 25 : 29) : 3.5;
      const blend = 1 - Math.exp(-accel * stepTime);
      this.vel.x += (mx * topSpeed - this.vel.x) * blend;
      this.vel.z += (mz * topSpeed - this.vel.z) * blend;

      const wasOnGround = this.onGround;
      const verticalSpeed = this.vel.y;
      this.onGround = moveBody(this.pos, this.vel, stepTime, 0.38, bodyH, colliders);
      if (!wasOnGround && this.onGround) landingSpeed = Math.max(landingSpeed, -verticalSpeed);
    }

    if (landingSpeed > 3.0) {
      this.landDip = Math.min(0.18, landingSpeed * 0.018);
      sound.footstep(true);
    }
    this.landDip *= Math.exp(-12 * dt);

    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && hSpeed > 1.2 && !this.crouched) {
      this.stepDist += hSpeed * movementDelta;
      if (this.stepDist > (this.sprinting ? 2.35 : 1.95)) {
        this.stepDist = 0;
        sound.footstep(this.sprinting);
      }
    }

    // Qurol va Taktik tugmalar (Rebindable)
    if (inp.wasPressed(kb.weapon1)) this.weapons.switchTo(0);
    if (inp.wasPressed(kb.weapon2)) this.weapons.switchTo(1);
    if (inp.wasPressed(kb.weapon3)) this.weapons.switchTo(2);
    if (inp.wasPressed(kb.weapon4)) this.weapons.switchTo(3);
    if (inp.wasPressed(kb.reload)) this.weapons.startReload();
    if (inp.wasPressed(kb.inspect || 'KeyI')) this.weapons.startInspect();
    if (inp.wasPressed(kb.stim || 'KeyL')) {
      this.tryUseStim(callbacks);
    }
    if (inp.wasPressed('KeyT')) {
      this.tryUseArmorPlate(callbacks);
    }
    if (inp.wasPressed('KeyB')) {
      const mode = this.weapons.toggleFireMode();
      if (mode) callbacks.onFireModeChanged?.(mode);
    }
    if (inp.wasPressed(kb.grenade)) {
      if (!callbacks.onTryThrowbackGrenade?.()) {
        this.grenades.beginThrow('frag');
      }
    }
    if (inp.wasPressed(kb.flash)) this.grenades.beginThrow('flash');
    if (inp.wasPressed('KeyV')) this.grenades.beginThrow('smoke');
    const throwing = this.grenades.pendingThrow && this.grenades.updateThrow(dt, this.camera.position, this.getAimDirection(), colliders);
    if (inp.wasPressed(kb.nvg)) {
      this.nvg = !this.nvg;
      sound.nvgToggle(this.nvg);
      callbacks.onToggleNVG?.(this.nvg);
    }

    // Otish fizikasi: Ikki bosqichli prujinali tepki (Spring-Damped Recoil) va navbatli tarqalish (Progressive Burst Bloom)
    this.recoilPitch += this.recoilVelPitch * dt;
    this.recoilYaw += this.recoilVelYaw * dt;
    const velDamp = Math.exp(-dt * 26);
    this.recoilVelPitch *= velDamp;
    this.recoilVelYaw *= velDamp;

    const triggerPulled = !throwing && (curWep.auto ? inp.isMouseDown(0) : inp.wasMousePressed(0));
    const recoverRate = triggerPulled ? 9.5 : 15.5;
    const recoilDecay = Math.exp(-dt * recoverRate);
    this.recoilPitch = Math.min(curWep.auto ? 0.068 : 0.092, Math.max(0, this.recoilPitch * recoilDecay));
    this.recoilYaw = THREE.MathUtils.clamp(this.recoilYaw * recoilDecay, -0.032, 0.032);
    if (!triggerPulled) {
      this.burstBloom *= Math.exp(-dt * 11.5);
      if (this.burstBloom < 0.0005) {
        this.burstBloom = 0;
        this.consecutiveShots = 0;
      }
    } else {
      this.burstBloom *= Math.exp(-dt * 2.8);
    }

    this.weapons.tickFireCooldown(callbacks.fireDelta ?? dt, triggerPulled && curWep.auto);
    if (triggerPulled) {
      this.sprinting = false;
      const shotLimit = curWep.auto ? 3 : 1;
      for (let shot = 0; shot < shotLimit; shot++) {
        const lookDir = this.getAimDirection();
        const fired = this.weapons.tryFire(this.camera.position, lookDir);
        if (!fired) break;
        this.stats.shots++;
        this.consecutiveShots = (this.consecutiveShots || 0) + 1;

        const adsMul = 1 - this.weapons.adsT * 0.44;
        // Yotib otish (Prone [Z]) snayper va pulemyot tepkisini 50% kamaytiradi!
        const crouchMul = this.prone ? 0.50 : this.crouched ? 0.68 : 1.0;
        const singleMul = (fired.canToggleFireMode && fired.fireMode === 'SINGLE') ? 0.58 : 1.0;

        // Dastlabki 1-2 o'q juda barqaror (taktik yakka/qisqa navbat mukofotlanadi!), uzun navbatda tepki va tebranish kuchayadi
        const sprayFactor = Math.min(1.45, 0.82 + this.consecutiveShots * 0.065);
        const upKick = fired.recoilUp * adsMul * crouchMul * singleMul * sprayFactor * (0.88 + Math.random() * 0.24);
        const patternBias = Math.sin(this.consecutiveShots * 0.85) * 0.35;
        const sideKick = ((Math.random() - 0.5) * 1.75 + patternBias) * fired.recoilSide * adsMul * crouchMul * singleMul * sprayFactor;

        this.recoilPitch = Math.min(fired.auto ? 0.065 : 0.092, this.recoilPitch + upKick * 0.42);
        this.recoilYaw = THREE.MathUtils.clamp(this.recoilYaw + sideKick * 0.44, -0.028, 0.028);
        this.recoilVelPitch += upKick * 9.2;
        this.recoilVelYaw += sideKick * 7.5;

        const shakeAmt = fired.id === 'rpg' ? 0.36
          : (fired.id === 'orsis' || fired.id === 'sniper') ? 0.19
          : fired.id === 'svd' ? 0.145
          : (fired.id === 'pkm' || fired.id === 'pkp') ? 0.072
          : fired.id === 'akm' ? 0.068
          : 0.052;
        this.addShake(shakeAmt * (1 - this.weapons.adsT * 0.22));

        const adsFraction = Math.min(1, this.weapons.adsT * 1.18);
        const baseSpread = fired.hipSpread * (1 - adsFraction) + fired.adsSpread * adsFraction;
        const scopedStillMul = (fired.scoped && adsFraction > 0.85)
          ? (this.holdingBreath ? 0.03 : 0.22)
          : (1 - adsFraction * 0.75);
        const movePenalty = ((hSpeed / 5.0) * 0.015 + (this.onGround ? 0 : 0.034)) * scopedStillMul;
        const firstShotBonus = this.consecutiveShots <= 1 ? 0.45 : (this.consecutiveShots === 2 ? 0.72 : 1.0);
        const totalSpread = (baseSpread * firstShotBonus + this.burstBloom * (1 - adsFraction * 0.55) + movePenalty) * crouchMul * singleMul;

        this.burstBloom = Math.min(0.026, this.burstBloom + (fired.auto ? 0.0026 : 0.0016) * adsMul);

        // Joriy o'q pre-recoil mo'ljal bo'ylab uchadi, tepki esa keyingi o'qqa ta'sir qiladi
        this.shotRight.set(-lookDir.z, 0, lookDir.x).normalize();
        this.shotUp.crossVectors(this.shotRight, lookDir);
        const pellets = fired.pellets || 1;
        for (let p = 0; p < pellets; p++) {
          const spreadRadius = Math.sqrt(Math.random()) * totalSpread;
          const angle = Math.random() * Math.PI * 2;
          const shotDir = lookDir.clone()
            .addScaledVector(this.shotRight, Math.cos(angle) * spreadRadius)
            .addScaledVector(this.shotUp, Math.sin(angle) * spreadRadius)
            .normalize();
          callbacks.onPlayerShot?.(this.camera.position.clone(), shotDir, fired, p > 0);
        }
      }
    }

    // Kamera pozitsiyasi, Head Bob, Landing Dip va sozlanuvchi FOV
    const headBobOffset = this.headBob && this.onGround && hSpeed > 0.6
      ? Math.sin(this.weapons.bobPhase * 0.5) * 0.022 * Math.min(1.2, hSpeed / 5.0) * (1 - this.weapons.adsT * 0.8)
      : 0;
    const targetEye = (this.prone ? 0.54 : this.sliding ? 0.84 : this.crouched ? 1.06 : 1.65) - this.landDip;
    this.eyeHeight += (targetEye - this.eyeHeight) * (1 - Math.exp(-14 * dt));

    const baseFov = this.baseFov || 75;
    const adsFov = curWep.scoped ? curWep.adsFov : Math.min(baseFov - 15, curWep.adsFov || 50);
    const moveFovBoost = this.sliding ? 9.5 : (this.sprinting ? 6.5 : 0);
    const isCriticalState = this.alive && this.hp > 0 && this.hp <= 15 && this.stimActiveTimer <= 0;
    const adrenalineFov = this.stimActiveTimer > 0
      ? Math.sin((this.stimActiveTimer / 0.78) * Math.PI) * 4.5
      : (this.adrenalineTimer > 0 ? 1.8 : 0);
    const criticalFov = isCriticalState ? -3.2 : 0;
    const targetFov = baseFov - this.weapons.adsT * (baseFov - adsFov) + moveFovBoost + adrenalineFov + criticalFov;
    this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-14 * dt));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    this.shake = Math.max(0, this.shake - dt * 2.8);
    const sx = (Math.random() - 0.5) * this.shake * 0.045;
    const sy = (Math.random() - 0.5) * this.shake * 0.045;
    const critSway = isCriticalState ? Math.sin(performance.now() * 0.0024) * 0.018 : 0;
    this.vaultTime = Math.max(0, (this.vaultTime || 0) - dt);
    const vault = this.headBob ? Math.sin(this.vaultTime * Math.PI / 0.52) : 0;
    const targetRoll = -vault * 0.075 + (this.sliding ? -0.068 : -str * 0.016) + critSway;
    this.slideRoll = (this.slideRoll || 0) + (targetRoll - (this.slideRoll || 0)) * (1 - Math.exp(-12 * dt));

    this.camera.position.set(this.pos.x, this.pos.y + this.eyeHeight + headBobOffset - vault * 0.09, this.pos.z);
    this.camera.rotation.set(THREE.MathUtils.clamp(this.pitch + this.recoilPitch, -1.46, 1.46) + sy - this.landDip * 0.35, this.yaw + this.recoilYaw + sx, this.slideRoll);

    this.weapons.update(dt, {
      adsWanted: adsWanted && !throwing,
      moveSpeed: hSpeed,
      onGround: this.onGround,
      sprinting: this.sprinting,
      sliding: this.sliding,
      lookDX,
      lookDY,
    });
    if (throwing && this.grenades.throwRig?.visible) this.weapons.holder.visible = false;
  }

  getAimDirection(out = new THREE.Vector3()) {
    const pitch = THREE.MathUtils.clamp(this.pitch + this.recoilPitch, -1.46, 1.46);
    const yaw = this.yaw + this.recoilYaw;
    const cp = Math.cos(pitch);
    return out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  }

  /**
   * [L] Taktik Tibbiy Ukol (3 ta shpris):
   *  - Jon 100 bo'lsa shpris isrof bo'lmaydi.
   *  - Jon kamaygan bo'lsa 1 ta shpris ishlatib jonni 100% ga to'ldiradi va 4.5s adrenalin beradi!
   */
  tryUseStim(callbacks = {}) {
    if (!this.alive || this.stimActiveTimer > 0) return false;
    if (this.hp >= 99.5) {
      sound.uiClick?.();
      callbacks.onStimFeedback?.('full', this.stims);
      return false;
    }
    if (this.stims <= 0) {
      sound.emptyClick?.();
      callbacks.onStimFeedback?.('empty', 0);
      return false;
    }

    this.stims--;
    const missingAfterSurge = Math.max(0, 100 - Math.min(100, this.hp + 38));
    this.hp = Math.min(100, this.hp + 38);
    this.stimHealRate = Math.max(95, missingAfterSurge / 0.52);
    this.stimActiveTimer = 0.78;
    this.adrenalineTimer = 4.5;
    this.timeSinceHit = 5.0;
    this.shake = Math.min(this.shake, 0.08);
    this.weapons.startStimAnim?.();
    callbacks.onStimFeedback?.('used', this.stims);
    return true;
  }

  getCrosshairSpread() {
    const w = this.weapons.current;
    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    return w.hipSpread * 420 + hSpeed * 2.8 + this.weapons.kickZ * 240 + (this.onGround ? 0 : 14);
  }
}
