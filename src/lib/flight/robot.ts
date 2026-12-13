import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import { Parts, TAU, half, glow, group, mix, origin, pod, type Kit, type Vec } from "./geometry";
import shade from "./enamel.glsl?raw";
import visorFragment from "./visor.frag.glsl?raw";

const ivory = 0xfff9ed,
  cream = 0xdeddd5,
  ink = 0x101828,
  rubber = 0x232934;
const tangerine = 0xff6213,
  copper = 0xc53608,
  gold = 0xff9127,
  steel = 0x8694a2;
const led = 0x77efff;
const neckHeight = 0.21;
const shoulderOffset = 0.602;
const front: Vec = [half, 0, 0];
const side: Vec = [0, 0, half];
const across: Vec = [0, half, 0];

function visor() {
  const material = new ShaderMaterial({
    uniforms: {
      gaze: { value: new Vector2() },
      blink: { value: 1 },
      joy: { value: 0 },
      scan: { value: 0 },
      time: { value: 0 },
    },
    vertexShader: `
      varying vec3 surface;
      varying vec3 view;
      varying vec3 norm;
      void main(){
        surface = position;
        vec4 pos = modelViewMatrix * vec4(position,1.);
        view = -pos.xyz;
        norm = normalMatrix * normal;
        gl_Position = projectionMatrix * pos;
      }`,
    fragmentShader: shade + visorFragment,
  });
  return new Mesh(pod(1.183, 0.883, 0.991, 0.793, 76), material);
}

function helmet(parent: Group, kit: Kit) {
  const head = group(parent, [0, neckHeight, 0]);
  const cradle = group(head, [0, 0.535, 0]);
  const shell = new Parts();
  // Ceramic outer shell, rubber seal and the double bezel around the display.
  const display = visor();
  display.position.set(0, 0.005, -0.032);
  cradle.add(display);
  // Recessed service hatch and ventilation slots on the back.
  shell.add(pod(0.78, 0.53, 0.257, 0.71, 32), cream, [0, 0.012, -0.78]);
  for (let j = -2; j <= 2; j++) {
    shell.box([0.052, 0.245, 0.035], 0.014, rubber, [j * 0.12, 0.01, -1.028 + j * j * 0.002]);
  }
  for (const s of [-1, 1]) {
    const x = (x: number, y = 0, z = -0.033): Vec => [s * x, y, z];
    shell.cyl(0.494, 0.494, 0.125, rubber, x(1.101), side);
    shell.cyl(0.46, 0.46, 0.14, ivory, x(1.165), side);
    shell.cyl(0.436, 0.436, 0.158, tangerine, x(1.222), side, 0.65, 48);
    shell.ring(0.387, 0.05, tangerine, x(1.3), across);
    shell.cyl(0.354, 0.354, 0.083, copper, x(1.318), side, 0.25, 36);
    shell.cyl(0.323, 0.323, 0.077, ink, x(1.337), side, 0.5, 36);
    shell.cyl(0.244, 0.244, 0.048, steel, x(1.361), side);
    shell.ring(0.23, 0.023, cream, x(1.388), across);
    shell.cyl(0.175, 0.175, 0.04, rubber, x(1.38), side);
    shell.cyl(0.086, 0.086, 0.03, led, x(1.402), side, -1);
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      shell.cyl(
        0.019,
        0.019,
        0.016,
        ivory,
        x(1.355, 0.385 * Math.sin(a), 0.385 * Math.cos(a) - 0.033),
        side,
      );
    }
    shell.pipe(
      [x(0.96, 0.06, -0.627), x(1.086, -0.28, -0.575), x(1, -0.48, -0.39), x(0.81, -0.585, -0.229)],
      0.052,
      rubber,
    );
    shell.box([0.19, 0.088, 0.182], 0.035, steel, x(0.651, 0.729, 0.139), [0, 0, -s * 0.32]);
  }
  shell.build(cradle, kit.paint);
  const aerial = group(cradle, [0.99, 0.247, -0.15], [0, 0, -0.32]);
  const pole = new Parts();
  pole.cyl(0.105, 0.159, 0.45, ink, [0, 0.23, 0]);
  pole.cyl(0.11, 0.11, 0.086, tangerine, [0, 0.482, 0]);
  pole.cyl(0.025, 0.035, 0.566, steel, [0, 0.797, 0]);
  pole.cyl(0.051, 0.051, 0.086, rubber, [0, 1.05, 0]);
  pole.sphere(0.12, tangerine, [0, 1.155, 0], 0.79, 20);
  pole.sphere(0.068, 0xffc069, [0, 1.216, 0.023], -1);
  pole.build(aerial, kit.paint);
  const light = glow(kit, aerial, 0xff803b, 0.77, [0, 1.18, 0.09]);
  return { head, aerial, display, light };
}

function chassis(root: Group, kit: Kit) {
  const torso = new Parts();
  torso.add(pod(0.648, 0.655, 0.489, 0.82), ivory, [0, -0.542, 0]);
  torso.cyl(0.47, 0.418, 0.31, rubber, [0, -0.032, 0]);
  torso.ring(0.423, 0.061, gold, [0, -0.048, 0], front);
  // Recessed instrument panel with a charge indicator and two vents.
  torso.add(pod(0.519, 0.355, 0.162, 0.69, 32), cream, [0, -0.5, 0.35]);
  torso.box([0.56, 0.216, 0.076], 0.036, steel, [0, -0.472, 0.49]);
  torso.box([0.514, 0.178, 0.038], 0.018, ink, [0, -0.472, 0.525]);
  for (let i = 0; i < 3; i++)
    torso.box([0.043, 0.086, 0.012], 0.005, led, [-0.18 + i * 0.07, -0.472, 0.544], origin, -1, 1);
  for (const y of [-0.44, -0.504])
    torso.box([0.158, 0.022, 0.012], 0.005, steel, [0.118, y, 0.544], origin, 0.4, 1);
  torso.add(pod(0.52, 0.286, 0.446, 0.735, 32), rubber, [0, -1, 0]);
  torso.cyl(0.527, 0.527, 0.118, copper, [0, -0.903, 0]);
  torso.box([0.365, 0.144, 0.065], 0.028, ink, [0, -0.903, 0.511]);
  for (let j = -1; j <= 1; j++)
    torso.box(
      [0.057, 0.063, 0.02],
      0.008,
      j === 1 ? 0x387a95 : led,
      [j * 0.085, -0.903, 0.547],
      origin,
      -1,
      1,
    );
  // Backpack with center panel and the paired engine bells.
  torso.box([1.28, 1.295, 0.565], 0.168, ink, [0, -0.407, -0.487]);
  torso.box([1.04, 1.13, 0.426], 0.118, cream, [0, -0.4, -0.66]);
  torso.box([0.475, 0.896, 0.082], 0.044, rubber, [0, -0.399, -0.858]);
  for (let i = 0; i < 5; i++)
    torso.box([0.353, 0.043, 0.054], 0.014, steel, [0, -0.144 - i * 0.095, -0.902], [0.24, 0, 0]);
  torso.box([0.325, 0.062, 0.022], 0.012, led, [0, -0.707, -0.913], origin, -1);
  for (const s of [-1, 1]) {
    const tank: Vec = [0.546 * s, -0.44, -0.729];
    torso.add(pod(0.234, 0.651, 0.25, 0.52, 32), tangerine, tank);
    for (const y of [-0.04, -0.74]) torso.cyl(0.264, 0.264, 0.123, cream, [tank[0], y, tank[2]]);
    torso.cyl(0.211, 0.169, 0.183, rubber, [tank[0], -1.041, tank[2]]);
    torso.cyl(0.148, 0.226, 0.227, steel, [tank[0], -1.211, tank[2]]);
    torso.cyl(0.213, 0.232, 0.065, ink, [tank[0], -1.304, tank[2]]);
    torso.cyl(0.17, 0.17, 0.043, led, [tank[0], -1.343, tank[2]], origin, -1);
    torso.ring(0.183, 0.016, 0x30dbff, [tank[0], -1.353, tank[2]], front, -1);
    torso.pipe(
      [
        [s * 0.509, -0.252, 0.232],
        [s * 0.675, -0.68, 0.213],
        [s * 0.632, -0.925, -0.09],
        [s * 0.52, -0.866, -0.457],
      ],
      0.043,
      rubber,
    );
  }
  torso.build(root, kit.paint);
}

function arm(root: Group, s: number, kit: Kit) {
  const shoulder = group(root, [shoulderOffset * s, -0.325, 0]);
  const upper = new Parts();
  upper.sphere(0.21, rubber);
  upper.cyl(0.152, 0.147, 0.39, steel, [0, -0.249, 0]);
  upper.add(pod(0.254, 0.216, 0.244, 0.78, 24), ivory, [0, -0.109, 0]);
  upper.cyl(0.215, 0.202, 0.096, tangerine, [0, -0.274, 0]);
  upper.cyl(0.16, 0.16, 0.04, ink, [0, -0.362, 0]);
  upper.sphere(0.177, rubber, [0, -0.49, 0]);
  upper.cyl(0.104, 0.104, 0.377, steel, [0, -0.49, 0], side);
  upper.build(shoulder, kit.paint);
  const elbow = group(shoulder, [0, -0.49, 0]);
  const lower = new Parts();
  lower.cyl(0.133, 0.154, 0.18, ink, [0, -0.128, 0]);
  lower.add(pod(0.218, 0.263, 0.227, 0.72, 24), ivory, [0, -0.32, 0]);
  lower.cyl(0.228, 0.236, 0.112, tangerine, [0, -0.461, 0]);
  lower.cyl(0.215, 0.207, 0.077, copper, [0, -0.542, 0]);
  lower.cyl(0.147, 0.138, 0.124, rubber, [0, -0.615, 0]);
  lower.build(elbow, kit.paint);
  const wrist = group(elbow, [0, -0.631, 0]);
  const hand = new Parts();
  hand.box([0.414, 0.306, 0.204], 0.095, rubber, [0, -0.149, 0]);
  hand.box([0.328, 0.228, 0.082], 0.038, ivory, [0, -0.146, -0.068]);
  hand.box([0.142, 0.232, 0.158], 0.067, rubber, [-0.203 * s, -0.192, 0.038], [0, 0, -0.62 * s]);
  hand.sphere(0.08, steel, [-0.257 * s, -0.276, 0.088]);
  for (let k = -1; k <= 1; k++) {
    const rot = k * 0.16;
    hand.box([0.128, 0.197, 0.172], 0.062, ink, [k * 0.144, -0.332, 0], [0, 0, rot]);
    hand.box(
      [0.121, 0.173, 0.154],
      0.058,
      rubber,
      [k * 0.173, -0.462 + k * k * 0.037, 0.037],
      [-0.37, 0, rot],
    );
    hand.box(
      [0.11, 0.064, 0.1],
      0.025,
      cream,
      [k * 0.187, -0.513 + k * k * 0.037, 0.079],
      [-0.37, 0, rot],
    );
  }
  hand.build(wrist, kit.paint);
  return { shoulder, elbow, wrist };
}

function leg(root: Group, s: number, kit: Kit) {
  const hip = group(root, [s * 0.303, -1.016, 0]);
  const upper = new Parts();
  upper.sphere(0.202, ink);
  upper.add(pod(0.226, 0.282, 0.209, 0.8, 24), cream, [0, -0.199, 0]);
  upper.cyl(0.218, 0.207, 0.068, tangerine, [0, -0.33, 0]);
  upper.cyl(0.149, 0.149, 0.256, rubber, [0, -0.445, 0]);
  upper.sphere(0.165, ink, [0, -0.548, 0]);
  upper.build(hip, kit.paint);
  const knee = group(hip, [0, -0.532, 0]);
  const boot = new Parts();
  boot.add(pod(0.235, 0.282, 0.226, 0.76, 24), ivory, [0, -0.251, 0]);
  boot.cyl(0.249, 0.247, 0.122, tangerine, [0, -0.33, 0]);
  boot.cyl(0.227, 0.236, 0.046, copper, [0, -0.413, 0]);
  boot.add(pod(0.281, 0.194, 0.38, 0.7, 24), cream, [0, -0.541, 0.095]);
  boot.box([0.556, 0.141, 0.758], 0.069, rubber, [0, -0.671, 0.096]);
  boot.box([0.46, 0.053, 0.668], 0.02, ink, [0, -0.739, 0.096]);
  for (let i = 0; i < 5; i++)
    boot.box([0.409, 0.035, 0.061], 0.01, steel, [0, -0.764, i * 0.124 - 0.154], origin, 0.35, 1);
  boot.cyl(0.114, 0.114, 0.475, steel, [0, -0.18, 0], side);
  boot.cyl(0.079, 0.079, 0.488, ink, [0, -0.18, 0], side);
  boot.build(knee, kit.paint);
  return { hip, knee };
}

function exhaust(root: Group, kit: Kit, s: number) {
  const nozzle = group(root, [s * 0.546, -1.353, -0.729]);
  const flare = glow(kit, nozzle, 0x36ccff, 1.38, [0, -0.1, 0]);
  const fire = new Mesh(
    pod(0.142, 0.56, 0.142, 0.93, 24),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
      varying vec3 local;
      varying vec3 n;
      void main(){
        n = normalize(normalMatrix * normal);
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 local;
      varying vec3 n;
      void main(){
        float v = clamp(local.y*.9+.5,0.,1.);
        vec3 color=mix(vec3(.12,.44,1.),vec3(.55,1.,1.),v);
        gl_FragColor=vec4(color,(.3+.7*abs(n.z))*smoothstep(.01,.63,v));
      }`,
    }),
  );
  nozzle.add(fire);
  return { nozzle, flare, fire };
}

// World-space contrails. Sample the actual engine bells so that roll, loops,
// camera motion and changes of direction all leave the right curve in space.
function vaporTrail(world: Group | import("three").Scene, nozzle: Group) {
  const count = 28;
  const path = Array.from({ length: count }, () => new Vector3());
  const positions = new BufferAttribute(new Float32Array(count * 6), 3);
  const uvs = new BufferAttribute(new Float32Array(count * 4), 2);
  const indices = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    uvs.setXY(i * 2, 0, t);
    uvs.setXY(i * 2 + 1, 1, t);
    const n = i * 2;
    if (i) indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", positions);
  geo.setAttribute("uv", uvs);
  geo.setIndex(indices);
  const ribbon = new Mesh(
    geo,
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { intensity: { value: 0 } },
      vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 vUv;
      uniform float intensity;
      void main() {
        float k = 1.-abs(vUv.x*2.-1.);
        float energy = intensity * (1.-vUv.y);
        gl_FragColor = vec4(mix(vec3(.045,.42,.95),vec3(.333,.98,1.),k*energy), k*energy);
      }`,
    }),
  );
  world.add(ribbon);
  ribbon.frustumCulled = false;
  const down = new Vector3();
  const prev = new Vector3();
  let active = false;
  return (intensity: number, dt: number) => {
    if (intensity < 0.02) {
      active = ribbon.visible = false;
      return;
    }
    ribbon.visible = true;
    const pos = path[0];
    nozzle.getWorldPosition(pos);
    down.set(0, -0.17, 0);
    nozzle.localToWorld(down).sub(pos);
    const width = down.length();
    if (!active || prev.distanceTo(pos) > width * 40) path.forEach((p) => p.copy(pos));
    prev.copy(pos);
    active = true;
    // Advect older samples in the current jet direction, letting them taper out.
    const t = 1 - Math.exp(-dt * 63);
    for (let i = count - 1; i > 0; i--) {
      path[i].lerp(path[i - 1], t).addScaledVector(down, t * 1.18);
    }
    for (let i = 0; i < count; i++) {
      const p = path[i],
        a = path[Math.max(0, i - 1)],
        b = path[Math.min(count - 1, i + 1)];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const w = (width * (1.28 + i * 0.025)) / Math.max(0.001, Math.hypot(dx, dy));
      positions.setXYZ(i * 2, p.x - dy * w, p.y + dx * w, p.z);
      positions.setXYZ(i * 2 + 1, p.x + dy * w, p.y - dx * w, p.z);
    }
    positions.needsUpdate = true;
    ribbon.material.uniforms.intensity.value = intensity;
  };
}

export interface Pose {
  time: number;
  dt: number;
  gazeX: number;
  gazeY: number;
  fly: number;
  cheer: number;
  landing: number;
  scan: number;
  lift: number;
  hand: number;
  thrust: number;
}

export function makePilot(world: Group, kit: Kit, trails: Group | import("three").Scene) {
  const root = group(world);
  const body = group(root);
  chassis(body, kit);
  const { head, aerial, display, light } = helmet(body, kit);
  const left = arm(body, -1, kit);
  const right = arm(body, 1, kit);
  const legs = [-1, 1].map((s) => leg(body, s, kit));
  const jets = [-1, 1].map((s) => {
    const jet = exhaust(body, kit, s);
    return { ...jet, path: vaporTrail(trails, jet.nozzle) };
  });
  const palm = group(right.wrist, [0, -0.434, 0.126]);
  const optics = group(display, [0, 0.011, 1.026]);
  function update({
    time: t,
    dt,
    gazeX: x,
    gazeY: y,
    fly,
    cheer,
    landing,
    scan,
    lift,
    hand,
    thrust,
  }: Pose) {
    const idle = (1 - fly) * (1 - landing);
    const bob = Math.sin(1.78 * t);
    const wave = Math.sin(t * 5.7);
    const beat = t % 4.7;
    const blink = Math.min(1, Math.abs(beat - 3.65) * 11, Math.abs(beat - 3.94) * 16);
    const face = display.material.uniforms;
    face.blink.value = blink;
    face.time.value = t;
    face.joy.value = cheer;
    face.gaze.value.set(x * 0.091, y * 0.058);
    face.scan.value = scan;
    // The head leans away as the shoulder extends, clearing the earpiece.
    head.position.set(-0.116 * hand, neckHeight + 0.038 * hand, 0);
    right.shoulder.position.x = shoulderOffset + 0.09 * hand;
    head.rotation.set(
      -y * 0.21 - 0.017 * bob - fly * 0.24 + scan * 0.323 - lift * 0.14,
      x * 0.315 - 0.065 + lift * 0.24 - scan * 0.34,
      0.036 * bob + cheer * 0.113 - hand * 0.028,
    );
    aerial.rotation.z = -0.31 + bob * 0.08 + Math.cos(7 * t) * 0.14 * fly;
    light.material.opacity = 0.42 + 0.4 * Math.pow(0.5 + 0.5 * Math.cos(t * 4), 5);
    body.rotation.x = mix(-0.065, 0.15, landing) + bob * 0.043 * idle + fly * 0.09;
    body.rotation.z = 0.04 * Math.sin(t) * idle;
    left.shoulder.rotation.set(
      -0.29 - 0.25 * idle,
      0,
      -0.45 - 0.42 * idle - 0.58 * fly - 0.14 * bob,
    );
    left.elbow.rotation.set(-0.24 - 0.33 * idle, 0, -0.095 - 0.2 * idle);
    left.wrist.rotation.set(0.07, 0.32, 0.033 - wave * 0.095);
    right.shoulder.rotation.set(
      -0.1 - 0.14 * hand - lift * 0.85,
      0.04 + 0.028 * hand,
      0.33 + 0.39 * idle + 0.72 * fly + hand * (0.925 + 0.305 * landing) + lift * 0.38,
    );
    right.elbow.rotation.set(
      -0.21 - 0.11 * hand - lift * 0.41,
      0.05,
      0.14 + hand * (0.3 + 0.072 * wave) + lift * 0.68,
    );
    right.wrist.rotation.set(0.17, -0.22, hand * (0.55 + 0.32 * Math.sin(5.7 * t + 0.32)));
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const { hip, knee } = legs[i];
      const motion = Math.sin(t * 1.55 + s) * 0.14;
      hip.rotation.set(
        idle * (s === -1 ? -1.05 : -0.23) + fly * 0.29 + motion * (1 - landing),
        0,
        s * (0.21 + 0.12 * idle),
      );
      knee.rotation.set(
        idle * (s === -1 ? 0.44 : 0.92) + fly * 0.34 + motion * 0.55 * (1 - landing),
        s * 0.069,
        -0.05 * s,
      );
      const { flare, fire, path } = jets[i];
      const power =
        (1 - landing) *
        (0.16 + 0.035 * Math.sin(t * 17 + s) + thrust * (1 + 0.076 * Math.sin(t * 27 + s)));
      fire.scale.y = power * 1.52;
      fire.position.y = -0.5 * fire.scale.y;
      flare.material.opacity = Math.min(0.96, power * 1.6);
      fire.visible = power > 0.01;
      path(thrust, dt);
    }
  }
  return { root, update, palm, optics, head, forearm: right.elbow };
}
