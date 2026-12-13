import { gsap } from "gsap";
import { clamp, damp, mix, PI, smooth, TAU } from "./geometry";
import { makeBeam, type Demonstration } from "./beam";
import { makePilot } from "./robot";
import { track } from "./route";
import { Spring } from "./spring";
import type { ProbePose } from "./probe";
import type { Frame, Stage } from "./stage";

export function makeFlightPath(stage: Stage) {
  const beam = makeBeam(stage);
  const pilot = makePilot(stage.deck, stage.kit, stage.world);
  const grip = document.querySelector<HTMLButtonElement>("#pilot-target")!;
  const state = { roll: 0, flip: 0, joy: 0, lift: 0, burst: 0 };
  let caught = false,
    velocity = 0,
    cheek = 0,
    focus = 0;
  let sequence: gsap.core.Timeline | undefined;
  const horizontal = new Spring(),
    vertical = new Spring();
  let pointerInside = false;
  let width = 1,
    height = 1,
    dragActive = false;
  grip.addEventListener("pointerenter", () => {
    pointerInside = true;
  });
  grip.addEventListener("pointerleave", () => {
    pointerInside = false;
  });

  function celebrate(moving: boolean) {
    sequence?.kill();
    if (!moving) {
      state.joy = state.joy > 0.5 ? 0 : 1;
      return;
    }
    state.flip %= TAU;
    sequence = gsap
      .timeline()
      .to(state, { joy: 1, lift: -0.052, burst: 0.3, duration: 0.22, ease: "power2.out" })
      .to(state, { flip: TAU, lift: 0.075, burst: 1, duration: 0.68, ease: "power2.inOut" })
      .to(state, { lift: 0, burst: 0, duration: 0.67, ease: "elastic.out(1,.72)" }, "-=.19")
      .to(state, { joy: 0, duration: 0.33 }, "-=.23");
  }

  function update(f: Frame, demo?: Demonstration, probe?: ProbePose) {
    const scan = demo?.kind === "scan" ? demo.amount : 0;
    const lift = demo?.kind === "lift" ? demo.amount : 0;
    const { p, time: t, flight, phone, aspect, moving } = f;
    width = f.width;
    height = f.height;
    dragActive = moving && p < 0.21;
    const dt = moving ? f.dt : 1;
    if (!caught) {
      horizontal.advance(dt);
      vertical.advance(dt);
      if (moving) state.roll += velocity * dt;
      velocity *= Math.exp(-dt * 4.7);
      if (Math.abs(velocity) < 0.28 && moving) {
        state.roll = damp(state.roll, Math.round(state.roll / TAU) * TAU, 5.6, dt);
      }
    }
    const square = phone ? smooth(0.58, 0.88, aspect) : 0;
    const startY = phone ? 0.668 + square * 0.015 : 0.484;
    const approach = 1 - smooth(0, 0.26, p);
    const landing = smooth(5.78, 6, p);
    const endSize = phone ? Math.min(0.053, aspect * 0.097) : 0.056;
    const baseSize = phone
      ? Math.min(mix(0.09, 0.098, smooth(680, 790, height)) - 0.009 * square, aspect * 0.195)
      : Math.min(0.15, aspect * 0.097);
    const size = track(
      [
        [0, baseSize],
        [0.17, baseSize * 1.07],
        [0.51, phone ? 0.056 : 0.076],
        [0.89, phone ? 0.029 : 0.045],
        [1.33, phone ? 0.021 : 0.042],
        [2, phone ? 0.026 : 0.033],
        [3, phone ? 0.024 : 0.038],
        [3.34, 0.062],
        [3.66, 0.044],
        [4, phone ? 0.032 : 0.045],
        [4.54, 0.052],
        [5, phone ? 0.028 : 0.043],
        [5.46, 0.065],
        [5.86, endSize * 1.04],
        [6, endSize],
      ],
      p,
    );
    const x = track(
      [
        [0, phone ? 0.475 + square * 0.066 : 0.706],
        [0.105, phone ? 0.545 : 0.752],
        [0.335, 0.53],
        [0.646, phone ? 0.27 : 0.154],
        [1, phone ? 0.157 : 0.103],
        [1.37, phone ? 1.36 : 0.16],
        [1.67, phone ? 0.833 : 0.276],
        [2, phone ? 0.831 : 0.394],
        [2.55, phone ? 0.82 : 0.351],
        [3, phone ? 0.802 : 0.109],
        [3.255, phone ? 0.77 : 0.319],
        [3.42, phone ? 0.439 : 0.478],
        [3.52, phone ? 0.492 : 0.558],
        [3.74, 0.54],
        [4, phone ? 0.154 : 0.509],
        [4.14, phone ? 0.634 : 0.519],
        [4.274, phone ? 1.18 : 0.5],
        [4.366, phone ? 1.081 : 0.481],
        [4.56, 0.435],
        [5, phone ? 0.817 : 0.439],
        [5.246, phone ? 1.17 : 0.495],
        [5.352, phone ? 1.12 : 0.589],
        [5.5, 0.675],
        [5.86, phone ? 0.773 : 0.68],
        [6, phone ? 0.698 : 0.636],
      ],
      p,
    );
    let y = track(
      [
        [0, startY],
        [0.16, 0.56],
        [0.34, 0.455],
        [0.57, 0.526],
        [0.83, 0.42],
        [1, phone ? 0.356 : 0.693],
        [1.322, phone ? 0.046 : 0.383],
        [1.53, phone ? 0.786 : 0.273],
        [2, phone ? 0.206 : 0.244],
        [2.54, phone ? 0.197 : 0.73],
        [3, phone ? 0.204 : 0.693],
        [3.266, phone ? 0.189 : 0.667],
        [3.37, phone ? 0.54 : 0.61],
        [3.55, 0.501],
        [3.76, 0.35],
        [4, phone ? 0.204 : 0.266],
        [4.213, phone ? 0.15 : 0.358],
        [4.56, 0.64],
        [5, phone ? 0.321 : 0.236],
        [5.18, phone ? 0.207 : 0.362],
        [5.37, 0.63],
        [5.71, 0.626],
        [5.88, 0.645],
        [5.976, 0.873 - endSize * 2.27],
        [6, 0.869 - endSize * 2.36],
      ],
      p,
    );
    if (phone && p > 1.34 && p < 2) {
      const following = smooth(1.34, 1.54, p) * (1 - smooth(1.92, 2, p));
      y = mix(y, f.workTop + 0.188, following);
    }
    const pitch = track(
      [
        [0, 0.139],
        [0.1, -0.084],
        [0.26, -0.528],
        [0.528, -0.78],
        [0.818, -0.27],
        [1, 0.05],
        [2, 0],
        [3, 0.066],
        [3.42, -1.04],
        [3.732, -0.974],
        [4, 0],
        [4.55, -1.03],
        [5, 0],
        [5.56, -1.04],
        [6, 0],
      ],
      p,
    );
    const turn = track(
      [
        [0, -0.561],
        [0.09, -0.32],
        [0.24, -1.46],
        [0.458, -PI],
        [0.72, -PI * 1.72],
        [1, -TAU + 0.75],
        [1.55, -TAU + 0.32],
        [2, -TAU - 0.87],
        [2.6, -TAU - 0.54],
        [3, -TAU + 0.48],
        [3.32, -PI - 0.44],
        [3.68, -PI],
        [4, 0.773],
        [4.56, PI],
        [5, TAU - 0.706],
        [5.5, PI],
        [6, -0.335],
      ],
      p,
    );
    const bank = track(
      [
        [0, -0.288],
        [0.155, 0.233],
        [0.51, -0.42],
        [0.853, -0.185],
        [1, -0.27],
        [2, 0.39],
        [3, -0.35],
        [3.48, 0.22],
        [3.66, -0.49],
        [4, -0.218],
        [4.55, 0.527],
        [5, 0.284],
        [5.44, -0.277],
        [6, 0],
      ],
      p,
    );
    const blink = 0.5 + 0.5 * Math.sin(t * 1.65 - 0.6);
    const attention = probe?.attention ?? 0;
    const a = f.pointerX,
      b = f.pointerY;
    const drift = (1 - landing) * (phone ? 0.64 : 1);
    const dx = horizontal.offset * approach;
    const dy = vertical.offset * approach;
    const cx = x + dx + (Math.sin(0.72 * t) * 0.011 + a * (0.022 + flight * 0.135)) * drift;
    const cy =
      y -
      attention * 0.034 +
      dy -
      landing * state.burst * 0.118 +
      (0.017 * Math.sin(1.64 * t) - (0.013 + 0.102 * flight) * b) * drift -
      (state.lift * size) / baseSize;
    // Pull the chase camera close before the gantry passes the pilot.
    const chase = smooth(3.02, 3.29, p) * (1 - smooth(3.57, 3.84, p));
    const depth = mix(mix(6.4, 13, flight), 9, landing);
    stage.place(pilot.root, cx, cy, size, mix(depth, 3.28, chase));
    focus = damp(focus, pointerInside ? 1 : 0, 5.5, dt);
    cheek = damp(cheek, f.tour?.salute ?? Math.max(attention, state.joy), 8, dt);
    pilot.root.rotation.set(
      pitch - state.flip + a * 0.037 * (1 - landing) + dy * 2.38,
      turn + state.roll + a * 0.16,
      bank + drift * (blink * 0.103 + b * 0.093 - a * flight * 0.41) - dx * 0.83,
      "ZXY",
    );
    const wave = 0.78 + 0.22 * Math.cos(t * 1.5);
    const hand =
      (1 - lift) * (1 - flight) * clamp(approach * wave + focus + landing * 0.94 + state.joy * 0.8);
    const thrust = clamp(
      f.boost + state.burst + Math.abs(velocity) * 0.046 + Math.hypot(dx, dy) * 3.6,
    );
    pilot.update({
      time: t,
      dt: f.dt,
      gazeX: probe ? mix(a, clamp((probe.x - cx) * 6, -1, 1), attention) : a,
      gazeY: probe ? mix(b, clamp((cy - probe.y) * 4, -1, 1), attention) : b,
      fly: flight,
      cheer: cheek,
      landing: landing * (1 - state.burst),
      scan,
      lift,
      hand,
      thrust: clamp(thrust + attention * 0.34),
    });
    beam(t, demo, pilot.palm, pilot.optics);
    const r = size * f.height;
    grip.hidden = cy < 0 || cy > 1 || cx < 0 || cx > 1;
    grip.style.cssText =
      "top:" +
      cy * f.height +
      "px;left:" +
      cx * f.width +
      "px;width:" +
      Math.max(44, r * 3.05) +
      "px";
  }
  return {
    update,
    celebrate,
    grab() {
      caught = true;
      velocity = 0;
    },
    roll(dx: number, dy: number, dt: number) {
      if (dragActive) {
        horizontal.move((dx / width) * 0.62, dt, 0.134);
        vertical.move((dy / height) * 0.71, dt, width > height ? 0.142 : 0.082);
      }
      const delta = ((dx + 0.18 * dy) * 6.48) / grip.offsetWidth;
      state.roll += delta;
      velocity = mix(velocity, clamp(delta / dt, -17, 17), 0.67);
    },
    release(momentum: number) {
      caught = false;
      velocity *= momentum;
      horizontal.velocity *= momentum;
      vertical.velocity *= momentum;
    },
    stop() {
      horizontal.reset();
      vertical.reset();
      sequence?.kill();
      Object.assign(state, { roll: 0, flip: 0, lift: 0, burst: 0, joy: 0 });
      velocity = 0;
    },
  };
}
