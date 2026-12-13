import { describe, expect, it } from "vitest";
import { rhythmLevel } from "./music";

describe("flight score", () => {
  it("brings the rhythm forward in the gate and leaves only the theme at touchdown", () => {
    expect(rhythmLevel(0)).toBeLessThan(rhythmLevel(2));
    expect(rhythmLevel(3.5)).toBe(1);
    expect(rhythmLevel(6)).toBe(0);
  });

  it("keeps the mix continuous even when travelling backwards", () => {
    let last = rhythmLevel(6);
    for (let i = 599; i >= 0; i--) {
      const level = rhythmLevel(i / 100);
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(1);
      expect(Math.abs(level - last)).toBeLessThan(0.03);
      last = level;
    }
  });
});
