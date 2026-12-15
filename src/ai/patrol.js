import { steerAround } from './walkMesh.js';
import { ArriveBehavior, Vector3 } from 'yuka';

export class Patrol {
  constructor(phase = 0) {
    this.phase = phase;
    this.position = new Vector3();
    // The game applies collisions and integrates the desired velocity itself.
    this.velocity = new Vector3();
    this.maxSpeed = 1.45;
    this.wish = new Vector3();
    this.arrive = new ArriveBehavior(new Vector3(), 0.45, 0.06);
    this.best = Infinity;
    this.stalled = 0;
  }

  update(dt, pos, home, radius, boxes, pace = 1) {
    this.position.set(pos.x, 0, pos.z);
    const target = this.arrive.target;
    target.set(home.x + Math.sin(this.phase) * radius, 0,
      home.z + Math.cos(this.phase) * radius * 0.65);
    const distance = this.position.distanceTo(target);
    if (distance < this.best - 0.08) {
      this.best = distance;
      this.stalled = 0;
    } else {
      this.stalled += dt;
    }
    if (radius > 0 && (distance < Math.min(0.25, radius * 0.4) || this.stalled > 1.2)) {
      this.phase += Math.PI / 2;
      this.best = Infinity;
      this.stalled = 0;
    }
    if (boxes && distance>1) {
      this.pos=pos;
      const next=steerAround(this,target,boxes,dt);
      if(next!==target) target.set(next.x,0,next.z);
    }
    const wish = this.arrive.calculate(this, this.wish, dt);
    // Extract displacement from a looping walk cycle, preserving mean speed.
    const speed = wish.length() * pace;
    if (speed > 0.01 && dt > 0) {
      const phase = this.stepPhase || 0;
      const delta = speed * dt * Math.PI / 0.79;
      this.stepPhase = (phase + delta) % (2 * Math.PI);
      const advance = delta - 0.044 * (Math.sin(2 * (phase + delta)) - Math.sin(2 * phase));
      wish.multiplyScalar(advance / delta);
    }
    return wish;
  }
}
