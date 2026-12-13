import { describe, expect, it } from "vitest";
import { PixelBudget } from "./budget";

describe("adaptive drawing resolution", () => {
  it("caps large high-DPI screens and ignores a single long compile", () => {
    const b = new PixelBudget();
    b.sample(450);
    const area = 1920 * 1080;
    const scale = b.ratio(0, area, 3, true, true);
    expect(scale ** 2 * area).toBeCloseTo(2300000);
    expect(b.multisample(true, 1)).toBe(true);
  });

  it("lowers the pixel count under load and recovers detail at rest", () => {
    const b = new PixelBudget();
    const pixels = (now: number, fast = false, moving = true) =>
      b.ratio(now, 1300000, 1, fast, moving);
    for (let i = 0; i < 30; i++) b.sample(69);
    const moving = pixels(100, true);
    expect(moving).toBeLessThan(0.65);
    expect(b.multisample(true, 1)).toBe(false);
    expect(pixels(115)).toBe(moving);
    expect(pixels(135, false, false)).toBe(1);
    expect(pixels(800)).toBeGreaterThan(moving);
    for (let i = 0; i < 830; i++) b.sample(16.66);
    expect(pixels(16000, true)).toBe(1);
    expect(b.multisample(true, 1)).toBe(true);
  });
});
