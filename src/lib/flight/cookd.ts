import { Group, type ShaderMaterial } from "three";
import {
  Parts,
  group,
  half,
  origin,
  PI,
  pod,
  randomStream,
  smooth,
  TAU,
  type Vec,
} from "./geometry";

const porcelain = 0xfff4da;
const glaze = 0xce3317;
const wood = 0xed9936;
const front: Vec = [half, 0, 0];

function makeBowl(group: Group, paint: ShaderMaterial) {
  const bowl = new Parts();
  bowl.lathe(
    [
      [0, -1.06],
      [0.49, -1.06],
      [0.58, -1.04],
      [0.61, -1.01],
      [0.61, -0.94],
      [0.73, -0.896],
      [0.93, -0.79],
      [1.113, -0.624],
      [1.28, -0.395],
      [1.39, -0.118],
      [1.46, 0.15],
      [1.456, 0.2],
      [1.44, 0.211],
      [1.39, 0.168],
      [1.29, -0.11],
      [0, -0.11],
    ],
    glaze,
    origin,
    origin,
    0.79,
    88,
  );
  bowl.ring(1.427, 0.045, porcelain, [0, 0.179, 0], front, 0.84, 80);
  bowl.ring(1.436, 0.016, 0xffb533, [0, 0.051, 0], front, 0.69, 80);
  bowl.ring(1.384, 0.028, porcelain, [0, -0.14, 0], front, 0.61, 80);
  bowl.ring(0.599, 0.029, wood, [0, -1.035, 0], front);
  // The little waves follow the radius and slope of the glazed bowl.
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    for (let j = 0; j < 2; j++) {
      const wave: Vec[] = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10,
          theta = a + ((t - 0.5) * TAU) / 16;
        const y = -0.483 + 0.169 * Math.sin(t * PI) - j * 0.078;
        const r = 1.281 + 0.565 * (y + 0.4) - 0.12 * Math.pow(y + 0.4, 2);
        wave.push([r * Math.sin(theta), y, r * Math.cos(theta)]);
      }
      bowl.pipe(wave, 0.018, porcelain, 0.2, 10, 4);
    }
  }
  // Stock, surface oil and the nested coils of noodles in the soup.
  const rand = randomStream(590);
  bowl.cyl(1.382, 1.32, 0.1, 0xb9470c, [0, 0.008, 0], origin, 0.78, 64);
  for (let i = 0; i < 52; i++) {
    const r = Math.sqrt(rand()) * 1.27,
      a = TAU * rand();
    const pos: Vec = [r * Math.cos(a), 0.061 + rand() * 0.008, r * Math.sin(a)];
    const size = 0.02 + rand() * 0.076;
    bowl.cyl(size, size, 0.009, i % 2 ? 0xe65a0a : 0xff911d, pos, origin, 0.91, 12);
  }
  for (let j = 0; j < 17; j++) {
    const path: Vec[] = [];
    const start = TAU * rand(),
      r = 0.28 + 0.92 * rand();
    for (let i = 0; i < 32; i++) {
      const a = start + i * 0.104;
      const rad = r + Math.sin(a * 9) * 0.091;
      path.push([
        rad * Math.cos(a),
        0.074 + Math.cos(a * 8 + j) * 0.031 + rand() * 0.012,
        rad * Math.sin(a),
      ]);
    }
    bowl.pipe(path, 0.026, j % 2 ? 0xffba50 : 0xe88519, 0.36, 39, 6);
  }
  bowl.build(group, paint);
}

function egg(paint: ShaderMaterial, parent: Group) {
  const egg = new Parts();
  egg.add(pod(0.362, 0.18, 0.464, 0.93, 32), porcelain);
  egg.add(pod(0.202, 0.101, 0.22, 0.95, 24), 0xee6905, [0, 0.149, 0.056], origin, 0.75);
  egg.add(pod(0.166, 0.079, 0.18, 0.95, 24), 0xffb415, [0, 0.182, 0.052], origin, 0.76);
  egg.build(parent, paint);
}

function cake(paint: ShaderMaterial, parent: Group) {
  const cake = new Parts();
  cake.cyl(0.242, 0.242, 0.096, porcelain);
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14;
    cake.cyl(
      0.044,
      0.044,
      0.09,
      porcelain,
      [0.226 * Math.cos(a), 0, 0.226 * Math.sin(a)],
      origin,
      0.3,
      8,
    );
  }
  const path: Vec[] = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 0.257,
      r = i * 0.004;
    path.push([r * Math.sin(a), 0.043, r * Math.cos(a)]);
  }
  cake.pipe(path, 0.024, 0xfc6175, 0.24, 54, 6);
  cake.build(parent, paint);
}

function greens(paint: ShaderMaterial, parent: Group) {
  const greens = new Parts();
  for (let j = -1; j <= 1; j++) {
    const a = -j * 0.47;
    greens.box([0.51, 0.87, 0.048], 0.014, 0x204633, [j * 0.342, 0, 0], [0, 0, a]);
    for (let k = -2; k <= 2; k++) {
      greens.box(
        [0.016, 0.78, 0.017],
        0.005,
        0x377a48,
        [j * 0.342 + k * 0.087 * Math.cos(a), k * 0.087 * Math.sin(a), 0.018],
        [0, 0, a],
        0.17,
        1,
      );
    }
  }
  greens.build(parent, paint);
}

function mushroom(paint: ShaderMaterial, parent: Group) {
  const top = new Parts();
  top.add(pod(0.28, 0.181, 0.27, 0.91, 22), 0x773210);
  top.add(pod(0.226, 0.074, 0.209, 0.93, 18), 0xffd398, [0, -0.09, 0]);
  for (let i = 0; i < 3; i++)
    top.box([0.293, 0.029, 0.033], 0.014, 0xf1bb7a, [0, 0.161, 0], [0, (i * PI) / 3, 0]);
  top.build(parent, paint);
}

function toppings(paint: ShaderMaterial, parent: Group) {
  const spring = new Parts();
  const rand = randomStream(81234);
  for (let i = 0; i < 28; i++) {
    const a = rand() * TAU;
    const r = Math.pow(rand(), 0.6) * 1.18;
    spring.ring(
      0.052,
      0.018,
      i % 2 ? 0x65ca48 : 0x459820,
      [r * Math.cos(a), 0.158 + rand() * 0.14, r * Math.sin(a)],
      [rand() * 2, rand(), rand()],
      0.33,
      12,
    );
    const radius = 1.23 * rand();
    spring.add(
      pod(0.021, 0.015, 0.053, 0.92, 8),
      porcelain,
      [radius * Math.sin(a), 0.153 + rand() * 0.044, radius * Math.cos(a)],
      [0, a, 0.32],
    );
  }
  for (let i = 0; i < 15; i++) {
    spring.box(
      [0.141, 0.122, 0.126],
      0.042,
      0xffba1b,
      [-0.872 + rand() * 0.44, 0.173 + 0.142 * rand(), -0.22 + rand() * 0.44],
      [rand(), rand(), rand()],
      0.73,
      1,
    );
  }
  spring.build(parent, paint);
}

function utensils(root: Group, paint: ShaderMaterial) {
  const sticks = group(root);
  const woodwork = new Parts();
  for (const s of [-1, 1]) {
    const angle = -1.014 + s * 0.092;
    const shaft = (r: number): Vec => [-Math.sin(angle) * r, Math.cos(angle) * r, s * 0.078];
    woodwork.cyl(0.057, 0.027, 2.286, 0xc64313, shaft(0.985), [0, 0, angle], 0.62);
    for (let i = 0; i < 3; i++)
      woodwork.cyl(0.058, 0.058, 0.041, 0xffcb66, shaft(2.03 - i * 0.078), [0, 0, angle], 0.76);
    woodwork.cyl(0.059, 0.059, 0.18, 0x3a1f28, shaft(2.216), [0, 0, angle], 0.74);
  }
  woodwork.build(sticks, paint);
  const bundle = group(root);
  const noodles = new Parts();
  for (let i = 0; i < 10; i++) {
    const off = (i - 4) * 0.051;
    const path: Vec[] = [];
    for (let k = 0; k < 29; k++) {
      const t = k / 28;
      const u = Math.sin(t * PI);
      const y = Math.max(0, 1.06 * u);
      path.push([
        off + 0.049 * Math.sin(t * 31 + i * 3) + 0.16 * (1 - u) * Math.sin(i * 2),
        y * (1 + off * 0.42),
        0.31 * Math.cos(PI * t) + 0.035 * Math.cos(t * 36 + i) + 0.08 * (1 - u),
      ]);
    }
    noodles.pipe(path, 0.023, i % 3 ? 0xffc155 : 0xffa823, 0.33, 48, 6);
  }
  noodles.build(bundle, paint);
  return { sticks, bundle };
}

export function makeCookd(parent: Group, paint: ShaderMaterial) {
  const root = group(parent);
  const food = group(root);
  makeBowl(food, paint);
  const { sticks, bundle } = utensils(food, paint);
  const pieces: { node: Group; offset: Vec; rot: Vec; d: Vec; delay: number }[] = [];
  function add(build: typeof egg, offset: Vec, rot: Vec, d: Vec) {
    const node = group(food, offset, rot);
    build(paint, node);
    pieces.push({ node, offset, rot, d, delay: pieces.length * 0.058 });
  }
  add(greens, [-0.41, 0.436, -0.86], [-0.36, 0, 0.3], [-0.42, 0.63, -0.42]);
  add(egg, [-0.716, 0.213, 0.42], [0.32, 0.6, 0.18], [-0.48, 0.89, 0.082]);
  add(egg, [0.717, 0.241, -0.319], [0.38, -0.53, -0.32], [0.446, 0.661, -0.25]);
  add(cake, [0.34, 0.172, 0.868], [0.01, -0.06, 0.07], [0.47, 0.62, 0.45]);
  add(mushroom, [0.876, 0.18, 0.489], [0.36, -0.52, -0.54], [0.389, 1.14, 0.17]);
  add(mushroom, [-1.06, 0.167, -0.462], [0.13, 0.05, 0.43], [-0.34, 0.27, -0.1]);
  add(toppings, [0, 0, 0], origin, [0, 0.58, 0]);
  return {
    root,
    sticks,
    update(t: number, supply: number, lift: number, yaw: number, tilt: number) {
      const opened = smooth(0.02, 1, lift);
      const wiggle = 0.037 * Math.sin(t * 2);
      const height = 0.653 + wiggle + opened * 0.946 + (1 - supply) * 0.55;
      food.rotation.set(
        0.408 + tilt + 0.045 * Math.sin(t * 0.8),
        yaw - 0.126 + Math.sin(t * 0.54) * 0.145 + (1 - supply) * 1.76,
        0.124 + wiggle,
      );
      food.position.y = -0.02 - opened * 0.286;
      const dx = -0.116 + wiggle;
      sticks.scale.y = 0.85;
      sticks.position.set(dx, 0.132 + height, 0.035);
      sticks.rotation.set(0.065, 0.16 + 0.124 * Math.sin(t * 0.97), -0.081 - opened * 0.24);
      bundle.position.set(dx, 0.089, 0.035);
      bundle.scale.y = height;
      for (const { node, offset, d, rot, delay } of pieces) {
        const raised = 1 - smooth(delay, 1, supply) + smooth(delay, 0.82 + delay * 0.41, lift);
        const fly = raised * (1 + 0.079 * Math.cos(t * 2 + delay * 16));
        node.position.set(offset[0] + d[0] * fly, offset[1] + d[1] * fly, offset[2] + d[2] * fly);
        node.rotation.set(
          rot[0] + raised * 0.34,
          rot[1] + raised * (0.64 + delay * 1.6),
          rot[2] + raised * 0.25,
        );
      }
    },
  };
}
