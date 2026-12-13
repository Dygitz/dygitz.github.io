// Releasing at the end of a flick should carry the spin, but holding the
// model still before letting go should leave it where the visitor put it.
export function releaseMomentum(idleMs: number) {
  const remaining = Math.max(0, Math.min(1, (160 - idleMs) / 125));
  return remaining * remaining * (3 - 2 * remaining);
}

export class Spin {
  angle = 0;
  held = false;
  centering = false;
  private velocity = 0;

  constructor(
    private speedLimit: number,
    private friction: number,
  ) {}

  grab() {
    this.held = true;
    this.centering = false;
    this.velocity = 0;
  }

  turn(delta: number, dt: number) {
    this.angle += delta;
    const speed = Math.max(-this.speedLimit, Math.min(this.speedLimit, delta / dt));
    this.velocity += (speed - this.velocity) * 0.58;
  }

  release(momentum: number) {
    this.held = false;
    this.velocity *= momentum;
  }

  home() {
    this.release(0);
    this.angle = Math.atan2(Math.sin(this.angle), Math.cos(this.angle));
    this.centering = true;
  }

  advance(dt: number, moving: boolean) {
    if (!moving) this.velocity = 0;
    if (this.held) return;
    if (this.centering) {
      this.angle *= moving ? Math.exp(-7 * dt) : 0;
      if (Math.abs(this.angle) < 0.0001) {
        this.angle = 0;
        this.centering = false;
      }
      return;
    }
    // Integrate exponential drag over the entire frame, including slow frames.
    const decay = Math.exp(-this.friction * dt);
    this.angle += (this.velocity * (1 - decay)) / this.friction;
    this.velocity *= decay;
  }
}
