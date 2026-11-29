import * as THREE from 'three';
import { raySphere, rayAABB } from './physics.js';

const bodyBox = {};

export function raycastCharacter(origin, direction, range, position, crouched, headRadius) {
  const { x, y, z } = position;
  const head = raySphere(origin.x, origin.y, origin.z, direction.x, direction.y, direction.z,
    x, y + (crouched ? 1.18 : 1.58), z, headRadius, range);
  Object.assign(bodyBox, {
    minx: x - 0.30, maxx: x + 0.30,
    miny: y + 0.05, maxy: y + (crouched ? 1.04 : 1.44),
    minz: z - 0.30, maxz: z + 0.30,
  });
  const body = rayAABB(origin.x, origin.y, origin.z, direction.x, direction.y, direction.z, bodyBox, range);
  if (head >= 0 && (body < 0 || head <= body + 0.12)) return { t: head, headshot: true, damageScale: 2.5 };
  if (body < 0) return null;
  const hitHeight = origin.y + direction.y * body - y;
  const hitWidth = Math.abs(origin.x + direction.x * body - x);
  const limb = hitHeight < (crouched ? 0.40 : 0.68) || (hitWidth > 0.245 && hitHeight < 1.29);
  return { t: body, headshot: false, damageScale: limb ? 0.75 : 1 };
}

const FLIGHT_SPEED = 420;
const GRAVITY = 13;
const SEGMENT_LENGTH = 20;

export class MarksmanShots {
  constructor() {
    this.shots = [];
    this.end = new THREE.Vector3();
    this.direction = new THREE.Vector3();
  }

  fire(origin, direction, muzzle, weapon, extraPellet, range = 320) {
    this.shots.push({
      origin: origin.clone(), position: origin.clone(), direction: direction.clone(),
      muzzle: muzzle.clone(), weapon, extraPellet, range, distance: 0, elapsed: 0,
    });
  }

  update(dt, resolveSegment) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      shot.elapsed += dt;
      while (shot.distance < shot.range) {
        const next = Math.min(shot.distance + SEGMENT_LENGTH, shot.range);
        if (next > shot.elapsed * FLIGHT_SPEED) break;
        const time = next / FLIGHT_SPEED;
        this.end.copy(shot.origin).addScaledVector(shot.direction, next);
        this.end.y -= 0.5 * GRAVITY * time * time;
        this.direction.subVectors(this.end, shot.position);
        const segmentLength = this.direction.length();
        this.direction.divideScalar(segmentLength);
        const last = next >= shot.range;
        const hit = resolveSegment(shot.position, this.direction, shot.weapon,
          shot.extraPellet, segmentLength, last, shot.muzzle);
        if (hit || last) {
          this.shots.splice(i, 1);
          break;
        }
        shot.distance = next;
        shot.position.copy(this.end);
      }
    }
  }

  clear() {
    this.shots.length = 0;
  }
}
