import { Group } from "three";
import { Parts, damp, glow, group, half, mix, origin, smooth, TAU, type Kit } from "./geometry";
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
  attention: number;
}

// This is the same relay that later marks the two remote jobs. Call it out
// of high orbit and it dives behind the pilot, passes between the pilot and
// the camera, then recedes. Its apparent size follows its actual depth.
export function makeProbe(stage: Stage) {
  const button = document.querySelector<HTMLButtonElement>("#probe-target")!;
  const { probe, glint, axis } = solarProbe(stage.kit);
  const lens = glow(stage.kit, probe, 0x4dcfff, 1.98, [0, 0, 0.59]);
  stage.deck.add(probe);
  let called = false;
  let phase = 0;
  let link = 0;
  let hover = 0;
  let pointed = false;
  button.addEventListener("click", () => {
    called = true;
    button.setAttribute("aria-disabled", "true");
  });
  button.addEventListener("pointerenter", () => (pointed = true));
  button.addEventListener("pointerleave", () => (pointed = false));

  return (f: Frame): ProbePose | undefined => {
    const { p, phone, time, dt, moving } = f;
    const remote = f.point === locations.Remote;
    link = moving ? damp(link, +remote, 9, dt) : +remote;
    if (called) {
      phase += dt / 3.82;
      if (phase >= 1 || !moving || p > 0.16) {
        called = false;
        button.setAttribute("aria-disabled", "false");
        phase = 0;
      }
    }
    button.hidden = !moving || !!f.tour || p > 0.047;
    hover = damp(hover, !button.hidden && pointed && !called ? 1 : 0, 7.5, dt);
    const intro = p < 0.55;
    probe.visible = intro || (p > 1.53 && p < 3.32 && (!phone || link > 0.002));
    if (!probe.visible) return;
    const t = time * 0.13;
    let x: number,
      y: number,
      size: number,
      depth = 19,
      attention = 0;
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
      if (called) {
        const weight = 1 - smooth(0.003, 0.16, p);
        attention = weight * smooth(0, 0.24, phase) * (1 - smooth(0.74, 1, phase));
        const close = phone ? 5.44 : 4.18;
        depth = mix(
          19,
          track(
            [
              [0, 19],
              [0.26, 10.7],
              [0.58, close],
              [0.723, close + 0.42],
              [0.945, 15.3],
              [1, 19],
            ],
            phase,
          ),
          weight,
        );
        x = mix(
          x,
          track(
            [
              [0, x],
              [0.21, phone ? 0.926 : 0.826],
              [0.352, phone ? 0.873 : 0.936],
              [0.503, phone ? 0.738 : 0.832],
              [0.623, phone ? 0.431 : 0.653],
              [0.741, phone ? 0.21 : 0.493],
              [0.866, phone ? 0.556 : 0.543],
              [0.942, phone ? 0.851 : 0.558],
              [1, x],
            ],
            phase,
          ),
          weight,
        );
        y = mix(
          y,
          track(
            [
              [0, y],
              [0.212, phone ? 0.424 : 0.19],
              [0.36, phone ? 0.582 : 0.464],
              [0.587, phone ? 0.805 : 0.774],
              [0.728, phone ? 0.713 : 0.685],
              [0.87, phone ? 0.508 : 0.387],
              [0.946, phone ? 0.362 : 0.233],
              [1, y],
            ],
            phase,
          ),
          weight,
        );
      }
      depth -= hover * 2.2;
      size *= 19 / depth;
      if (!button.hidden) {
        button.style.cssText =
          "left:" +
          x * 100 +
          "%;top:" +
          y * 100 +
          "%;width:" +
          Math.max(44, size * f.height * 4.4) +
          "px;height:" +
          Math.max(44, size * f.height * 2.4) +
          "px";
      }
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
    const tilt = attention * Math.sin(TAU * phase);
    probe.rotation.set(
      0.21 + 0.34 * Math.sin(0.75 * t) + tilt * 0.64,
      0.42 * Math.cos(t) + (intro ? p * 7 : 0) + tilt * 1.3,
      0.42 + Math.sin(0.4 * time) * 0.14 - attention * 0.69 - tilt * 0.42 - link * 0.83,
    );
    axis.rotation.set(
      0.42 + 0.36 * Math.sin(time * 0.29) + attention * 0.49,
      0,
      -0.32 + tilt * 0.8,
    );
    const flash = Math.pow(0.5 + 0.5 * Math.cos(t * 16), 5);
    glint.material.opacity = 0.1 + 0.8 * flash + 0.72 * hover;
    lens.material.opacity = (attention + link + hover) * (0.67 + 0.27 * Math.sin(9 * time));
    lens.visible = lens.material.opacity > 0.01;
    return { x, y, attention };
  };
}
