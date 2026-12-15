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

  update(dt, pos, home, radius) {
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
    return this.arrive.calculate(this, this.wish, dt);
  }
}
