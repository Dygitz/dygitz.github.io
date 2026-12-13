import { Group, ShaderMaterial } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { describe, expect, it } from "vitest";
import { Parts, type Vec } from "./geometry";

const cases: [Vec, number, number][] = [
  [[0.48, 0.184, 0.075], 0.034, 1],
  [[1.1, 0.51, 0.16], 0.04, 2],
  [[0.23, 1.1, 0.08], 0.2, 2], // radius clamped to the narrow side
  [[0.8, 1.2, 0.8], 0.122, 4],
];

describe("batched rounded parts", () => {
  it.each(cases)("keeps every face and normal for %j", (size, radius, steps) => {
    const geometry = new Parts()
      .box(size, radius, 0xffffff, undefined, undefined, 0.5, steps)
      .build(new Group(), new ShaderMaterial()).geometry;
    const standard = new RoundedBoxGeometry(...size, steps, radius);
    expect(geometry.attributes.position.count).toBeLessThan(standard.attributes.position.count / 3);
    const expanded = geometry.toNonIndexed();
    for (const attribute of ["position", "normal"]) {
      const actual = expanded.getAttribute(attribute).array;
      const expected = standard.getAttribute(attribute).array;
      expect(actual.length).toEqual(expected.length);
      let maxError = 0;
      for (let i = 0; i < actual.length; i++)
        maxError = Math.max(maxError, Math.abs(actual[i] - expected[i]));
      expect(maxError).toBeLessThan(0.000001);
    }
  });
});
