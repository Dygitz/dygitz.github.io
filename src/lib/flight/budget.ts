// A short rolling sample avoids reacting to the first shader compile or to a
// single slow frame. During flight trade distant detail for lower input latency.
// Text is always rendered by the browser at the screen's native resolution.
const budgets = [
  { idle: 2_300_000, flight: 2_300_000 },
  { idle: 1_650_000, flight: 1_050_000 },
  { idle: 1_265_000, flight: 660_000 },
  { idle: 900_000, flight: 315_000 },
];

export class PixelBudget {
  private tier = 0;
  private samples = 0;
  private elapsed = 0;
  private quick = 0;
  private flyingUntil = 0;

  multisample(enabled: boolean, ratio: number) {
    return (!enabled || this.tier < 2) && ratio <= 1.45;
  }

  sample(ms: number) {
    if (ms <= 0 || ms > 330) return;
    this.samples++;
    this.elapsed += ms;
    if (this.elapsed < 540 || this.samples < 9) return;
    const avg = this.elapsed / this.samples;
    if (avg > 27) {
      this.tier = Math.min(budgets.length - 1, this.tier + (avg > 57 ? 2 : 1));
      this.quick = 0;
    } else if (avg < 19) {
      if (++this.quick >= 6) {
        this.tier = Math.max(0, this.tier - 1);
        this.quick = 0;
      }
    } else this.quick = 0;
    this.samples = this.elapsed = 0;
  }

  ratio(now: number, area: number, dpr: number, fast: boolean, enabled: boolean) {
    if (fast) this.flyingUntil = now + 382;
    const { idle, flight } = budgets[enabled ? this.tier : 0];
    const limit = now < this.flyingUntil ? flight : idle;
    return Math.min(dpr, 1.85, Math.sqrt(limit / area));
  }
}
