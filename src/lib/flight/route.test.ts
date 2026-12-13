import { describe, expect, it } from "vitest";
import { jobs } from "../../data/jobs";
import { duration, sampleJourney, scrollPosition, stopsInTime } from "./journey";
import { locate, locations, measureCamera, readPath, track, type Keys } from "./route";

describe("the guided flight and manual scroll", () => {
  const stops = [0, 1180, 2190, 2678, 4299, 5100, 6000];

  it("reaches the same camera position in both directions with unequal sections", () => {
    for (let i = 0; i <= 180; i++) {
      const p = i / 30;
      const y = scrollPosition(p, stops);
      expect(readPath(y, stops)).toBeCloseTo(p, 9);
    }
    expect(readPath(-91, stops)).toBe(0);
    expect(readPath(6321, stops)).toBe(6);
    expect(scrollPosition(-0.1, stops)).toBe(0);
    expect(scrollPosition(6.7, stops)).toBe(6000);
  });

  it("doesn't reverse the camera or overshoot a hold", () => {
    let last = 0;
    for (let i = 0; i <= duration * 20; i++) {
      const { progress } = sampleJourney(i / 20);
      const { distance, flight } = measureCamera(progress);
      expect(distance).toBeGreaterThanOrEqual(last);
      expect(flight).toBeGreaterThanOrEqual(0);
      expect(flight).toBeLessThanOrEqual(1);
      last = distance;
    }
    expect(last).toBe(94);
    expect(stopsInTime.map((time) => sampleJourney(time).progress)).toEqual([1, 2, 4, 5, 6]);
  });

  it("reconstructs the model actions when seeking in either direction", () => {
    expect(sampleJourney(54)).toMatchObject({ salute: 1, progress: 6 });
    expect(sampleJourney(46)).toMatchObject({ scan: 1, lift: 0, salute: 0, progress: 5 });
    expect(sampleJourney(34)).toMatchObject({ lift: 1, scan: 0, salute: 0, progress: 4 });
    expect(sampleJourney(0)).toMatchObject({ lift: 0, scan: 0, salute: 0, progress: 0 });
    expect(sampleJourney(duration)).toMatchObject({ salute: 0, progress: 6 });
  });

  it("interpolates to exact keyframes with continuous velocity", () => {
    const keys: Keys = [
      [0, 0],
      [0.4, 1],
      [0.6, 4],
      [0.7, 4],
      [0.8, 2],
      [1, 0],
    ];
    for (const [t, value] of keys) {
      expect(track(keys, t)).toBe(value);
      const step = 0.000001;
      const before = (value - track(keys, t - step)) / step;
      const after = (track(keys, t + step) - value) / step;
      expect(Math.abs(before - after)).toBeLessThan(0.001);
    }
    expect(track(keys, 0.647)).toBe(4);
  });

  it("uses real city labels for on-site roles, and a relay for remote work", () => {
    for (const job of jobs) {
      expect(locate(job.location)).toBe(locations[job.location!.split(",")[0]]);
    }
    expect(locate()).toBe(locations.Remote);
    expect(locate("Waterloo, Ontario, Canada · Hybrid").name).toBe("Waterloo, ON");
  });
});
