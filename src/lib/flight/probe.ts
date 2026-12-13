import { Group } from "three";
import { Parts, damp, glow, group, half, origin, smooth, type Kit } from "./geometry";
import { locations, track } from "./route";
import type { Frame, Stage } from "./stage";

function solarProbe(kit: Kit) {
  const probe = new Group();
  const hub = new Parts();
  hub.box([0.94, 0.84, 0.87], 0.14, 0xf59425);
  hub.box([0.99, 0.81, 0.53], 0.034, 0xbc5110);
  hub.box([1.08, 0.87, 0.46], 0.04, 0xe69335);
  hub.cyl(0.235, 0.235, 1.06, 0x273849, origin, [half, 0, 0]);
  hub.cyl(0.145, 0.145, 1.11, 0x59e8ff, origin, [half, 0, 0], -1);
  hub.cyl(0.072, 0.072, 1.83, 0xdfe3e9, origin, [0, 0, half]);
  hub.cyl(0.132, 0.174, 0.48, 0xb9c3d0, [0, 0.527, 0]);
  hub.cyl(0.25, 0.18, 0.135, 0x29323e, [0, -0.476, 0]);
  for (const s of [-1, 1]) {
    hub.box([1.75, 0.925, 0.073], 0.018, 0xbac3d6, [s * 1.595, 0, 0]);
    hub.box([1.686, 0.86, 0.079], 0.01, 0x1c4391, [s * 1.596, 0, 0]);
    for (let j = -2; j <= 2; j++)
      hub.box([0.014, 0.86, 0.083], 0.005, 0x7698ca, [s * 1.596 + 0.281 * j, 0, 0], origin, 0.2, 1);
    for (let j = -1; j <= 1; j++)
      hub.box([1.677, 0.014, 0.083], 0.005, 0x7698ca, [s * 1.596, 0.22 * j, 0], origin, 0.2, 1);
  }
  hub.build(probe, kit.paint);
  const axis = group(probe, [0, 0.666, 0]);
  const dish = new Parts();
  dish.lathe(
    [
      [0, 0],
      [0.15, 0.016],
      [0.29, 0.062],
      [0.445, 0.14],
      [0.55, 0.22],
      [0.547, 0.25],
      [0.44, 0.18],
      [0.29, 0.108],
      [0.15, 0.063],
      [0, 0.05],
    ],
    0xf4f5ec,
  );
  dish.cyl(0.017, 0.04, 0.4, 0xabbeca, [0, 0.232, 0]);
  dish.sphere(0.059, 0xf97030, [0, 0.438, 0]);
  dish.build(axis, kit.paint);
  const glint = glow(kit, probe, 0xffd79d, 2.2, [2.43, 0.43, 0.07], 0.65);
  return { probe, axis, glint };
}

export interface ProbePose {
  x: number;
  y: number;
}

// A distant satellite on the opening approach doubles as the location
// marker for the remote jobs later in the flight.
export function makeProbe(stage: Stage) {
  const { probe, glint, axis } = solarProbe(stage.kit);
  const lens = glow(stage.kit, probe, 0x4dcfff, 1.98, [0, 0, 0.59]);
  stage.deck.add(probe);
  let link = 0;
  return (f: Frame): ProbePose | undefined => {
    const { p, phone, time, dt, moving } = f;
    const remote = p > 1.53 && p < 3.32 && f.point === locations.Remote;
    link = moving ? damp(link, +remote, 9, dt) : +remote;
    const intro = p < 0.55;
    probe.visible = intro || (p > 1.53 && p < 3.32 && (!phone || link > 0.002));
    if (!probe.visible) return;
    const t = time * 0.13;
    let x: number,
      y: number,
      size: number,
      depth = 19;
    if (intro) {
      x =
        track(
          [
            [0, phone ? 0.796 : 0.519],
            [0.185, phone ? 0.957 : 0.496],
            [0.43, phone ? 1.42 : 0.52],
          ],
          p,
        ) +
        Math.sin(t) * 0.041 -
        f.pointerX * 0.015;
      y =
        track(
          [
            [0, phone ? 0.234 : 0.174],
            [0.2, phone ? 0.17 : 0.107],
            [0.43, -0.46],
          ],
          p,
        ) +
        Math.cos(t * 0.9) * 0.026 +
        f.pointerY * 0.009;
      size = track(
        [
          [0, phone ? 0.016 : 0.024],
          [0.2, 0.037],
          [0.45, 0.235],
        ],
        p,
      );
    } else {
      x = phone ? 0.36 : 0.126;
      y = phone ? 0.238 : Math.max(0.247, 0.15 + 58 / f.height);
      size =
        (phone ? 0.022 * link : 0.022 + 0.024 * link) *
        smooth(1.56, 1.92, p) *
        (1 - smooth(3, 3.29, p));
      depth = 13;
    }
    stage.place(probe, x, y, size, depth);
    probe.rotation.set(
      0.21 + 0.34 * Math.sin(0.75 * t),
      0.42 * Math.cos(t) + (intro ? p * 7 : 0),
      0.42 + Math.sin(0.4 * time) * 0.14 - link * 0.83,
    );
    axis.rotation.set(0.42 + 0.36 * Math.sin(time * 0.29), 0, -0.32);
    const flash = Math.pow(0.5 + 0.5 * Math.cos(t * 16), 5);
    glint.material.opacity = 0.1 + 0.8 * flash;
    lens.material.opacity = link * (0.67 + 0.27 * Math.sin(9 * time));
    lens.visible = lens.material.opacity > 0.01;
    return { x, y };
  };
}
