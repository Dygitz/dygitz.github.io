import { describe, expect, it } from "vitest";
import { releaseMomentum, Spin } from "./spin";

describe("direct manipulation", () => {
  it("holds a drag still and distinguishes stopping from flicking", () => {
    const spin = new Spin(5, 3.1);
    spin.grab();
    spin.turn(0.42, 0.01);
    spin.advance(0.5, true);
    expect(spin.angle).toBe(0.42);
    spin.release(releaseMomentum(240));
    spin.advance(1, true);
    expect(spin.angle).toBe(0.42);
    expect(releaseMomentum(16)).toBe(1);
    expect(releaseMomentum(85)).toBeGreaterThan(releaseMomentum(105));
  });

  it("carries the same flick distance at 15 and 60 frames per second", () => {
    function flick(fps: number) {
      const spin = new Spin(7, 4.3);
      spin.grab();
      spin.turn(-0.8, 0.055);
      spin.release(1);
      for (let i = 0; i < fps; i++) spin.advance(1 / fps, true);
      return spin.angle;
    }
    expect(flick(60)).toBeLessThan(-0.8);
    expect(flick(15)).toBeCloseTo(flick(60), 9);
  });

  it("returns along the short arc and stops immediately with motion paused", () => {
    const spin = new Spin(5, 3.1);
    spin.grab();
    spin.turn(4 * Math.PI - 0.2, 0.21);
    spin.home();
    expect(spin.angle).toBeCloseTo(-0.2);
    spin.advance(1 / 60, true);
    expect(spin.angle).toBeGreaterThan(-0.2);
    expect(spin.angle).toBeLessThan(0);
    spin.advance(1 / 60, false);
    expect(spin.angle).toBe(0);
  });
});
