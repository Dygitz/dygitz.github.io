// Closed-form damped motion keeps a throw on the same arc even when the
// display skips a frame. Distances are measured in fractions of the viewport.
export class Spring {
  offset = 0;
  velocity = 0;

  move(delta: number, dt: number, limit: number) {
    this.offset = Math.max(-limit, Math.min(limit, this.offset + delta));
    const speed = Math.max(-0.84, Math.min(0.84, delta / dt));
    this.velocity += (speed - this.velocity) * 0.52;
  }
  advance(dt: number) {
    const a = 3.75,
      b = 5.43;
    const { offset: x, velocity: v } = this;
    const c = Math.cos(b * dt);
    const s = Math.sin(b * dt);
    const decay = Math.exp(-a * dt);
    const w = (v + a * x) / b;
    this.offset = decay * (x * c + w * s);
    this.velocity = decay * (v * c - (b * x + a * w) * s);
  }
  reset() {
    this.offset = this.velocity = 0;
  }
}
