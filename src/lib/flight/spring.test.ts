import { expect, it } from "vitest";
import { Spring } from "./spring";

it("returns the robot to the flight path consistently across frame rates", () => {
  const a = new Spring();
  const b = new Spring();
  for (const spring of [a, b]) spring.move(0.28, 0.024, 0.18);
  expect(a.offset).toBe(0.18);
  for (let i = 0; i < 20; i++) a.advance(1 / 60);
  for (let i = 0; i < 5; i++) b.advance(1 / 15);
  expect(a.offset).toBeCloseTo(b.offset, 8);
  expect(a.velocity).toBeCloseTo(b.velocity, 8);
  a.advance(3);
  expect(Math.abs(a.offset)).toBeLessThan(0.0001);
});
