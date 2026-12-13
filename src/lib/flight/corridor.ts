import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  CylinderGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  Object3D,
  MeshBasicMaterial,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  type Texture,
} from "three";
import {
  Parts,
  TAU,
  PI,
  half,
  randomStream,
  origin,
  glow,
  group,
  smooth,
  type Kit,
} from "./geometry";
import { track } from "./route";
import type { Frame, Stage } from "./stage";
import tunnel from "./tunnel.frag.glsl?raw";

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

function makeRocks(stage: Stage) {
  const rand = randomStream(34290);
  // Split the belt into irregular low-poly minerals. The camera lane stays clear.
  const rocks = Array.from({ length: 3 }, (_, variant) => {
    const geo = new IcosahedronGeometry(1, variant === 2 ? 2 : 1);
    const pos = geo.attributes.position;
    const color = new Float32Array(pos.count * 4);
    const dir = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      dir.fromBufferAttribute(pos, i);
      const { x, y, z } = dir;
      const d =
        0.8 +
        0.09 * Math.sin(5 * x + 2 * y + variant) +
        0.17 * Math.cos(8 * z + 6 * y - variant * 17) +
        0.12 * Math.sin(z * 15 + x);
      pos.setXYZ(i, x * d, y * d * 0.82, z * d * 0.72);
    }
    geo.computeVertexNormals();
    const palette = [0x777993, 0x715569, 0x818fa0];
    const tone = new Color().setHex(palette[variant], "srgb-linear");
    for (let i = 0; i < pos.count; i += 3) {
      const c = 0.63 + rand() * 0.5;
      for (let j = i; j < i + 3; j++) color.set([tone.r * c, tone.g * c, tone.b * c, 0.09], j * 4);
    }
    geo.setAttribute("finish", new BufferAttribute(color, 4));
    const records = Array.from({ length: 59 }, (_, i) => {
      const angle = rand() * TAU;
      const radius = (variant === 2 ? 4.4 : 2.9) + rand() * 8.7;
      const z = i < 15 ? -7 - rand() * 12 : i < 39 ? -25 - rand() * 21 : -66 - rand() * 26;
      return {
        x: Math.sin(angle) * radius,
        y: Math.cos(angle) * radius * 0.79,
        z,
        size: (variant === 2 ? 0.53 : 0.21) * (0.36 + rand() ** 3 * 1.84),
        rot: rand() * TAU,
        speed: rand() * 0.33 - 0.165,
      };
    });
    const mesh = new InstancedMesh(geo, stage.kit.paint, records.length);
    stage.world.add(mesh);
    mesh.frustumCulled = false;
    return { records, mesh };
  });
  const body = new Object3D();
  return (f: Frame) => {
    for (const { records, mesh } of rocks) {
      let count = 0;
      for (const { x, y, z, size, rot, speed } of records) {
        const distance = -z - f.travel;
        if (distance < 0.16 || distance > 17) continue;
        const factor = distance * 0.344;
        if (Math.abs(x) > factor * f.aspect + size + 1.7 || Math.abs(y) > factor + size + 1.7)
          continue;
        const lane =
          smooth(0.08, 0.34, f.p) * (1 - smooth(0.56, 0.92, f.p)) +
          smooth(3.16, 3.43, f.p) * (1 - smooth(3.74, 4, f.p)) +
          smooth(5.12, 5.51, f.p) * (1 - smooth(5.59, 5.82, f.p));
        if (!lane) continue;
        const weight = lane * (1 - smooth(9, 17, distance)) * smooth(0.29, 1.5, distance);
        const angle = rot + f.time * speed + f.travel * 0.027;
        body.scale.setScalar(size * weight);
        body.position.set(x + Math.sin(angle) * 0.18, y + Math.cos(angle) * 0.32, z);
        body.rotation.set(angle, angle * 0.73 + rot, angle * 0.94);
        body.updateMatrix();
        mesh.setMatrixAt(count++, body.matrix);
      }
      mesh.count = count;
      mesh.visible = !!count;
      if (count) mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

function gate(kit: Kit) {
  const hub = new Group();
  const sectors = 28;
  const pitch = TAU / sectors;
  // A maintenance gantry built from one repeatable wedge. Even at point blank
  // range there are distinct handrails, stanchions, docking lights and seams.
  const parts = new Parts();
  parts.box([0.872, 0.94, 0.89], 0.061, 0x303c51, [0, 4.29, 0], origin, 0.49, 1);
  parts.box([0.946, 0.556, 1.01], 0.06, 0xf7eee2, [0, 4.363, 0], origin, 0.4, 1);
  parts.box([0.865, 0.44, 0.063], 0.029, 0xa2aec0, [0, 4.37, 0.517], origin, 0.51, 1);
  parts.box([0.543, 0.251, 0.086], 0.025, 0x1e2939, [0, 4.392, 0.568], origin, 0.46, 1);
  for (let i = -2; i <= 2; i++)
    parts.box(
      [0.038, 0.139, 0.057],
      0.008,
      0x928f8b,
      [0.091 * i, 4.39, 0.615],
      [0, 0, -0.27],
      0.31,
      1,
    );
  for (const side of [-1, 1]) {
    parts.box([0.118, 0.72, 1.247], 0.027, 0xec6c28, [side * 0.352, 4.26, 0], origin, 0.38, 1);
    parts.box([0.076, 0.17, 0.081], 0.013, 0xffbf66, [side * 0.354, 4.48, 0.638], origin, -1, 1);
    parts.box([0.064, 0.49, 0.41], 0.018, 0x879bba, [side * 0.322, 4.803, 0], origin, 0.39, 1);
    parts.box([0.076, 0.85, 0.145], 0.019, 0x495975, [side * 0.27, 4.226, 0.65], origin, 0.44, 1);
  }
  parts.box([0.676, 0.24, 1.123], 0.042, 0x657489, [0, 3.941, 0], origin, 0.72, 1);
  parts.box([0.598, 0.082, 0.076], 0.019, 0xbcfdff, [0, 3.838, 0.588], origin, -1, 1);
  parts.box([0.447, 0.145, 0.686], 0.018, 0x243148, [0, 3.746, 0], origin, 0.35, 1);
  parts.box([0.38, 0.059, 0.51], 0.012, 0x6ad9ff, [0, 3.666, 0], origin, -1, 1);
  const sector = parts.build(new Group(), kit.paint);
  const blocks = new InstancedMesh(sector.geometry, kit.paint, sectors);
  const matrix = new Object3D();
  for (let i = 0; i < sectors; i++) {
    matrix.rotation.z = i * pitch;
    matrix.updateMatrix();
    blocks.setMatrixAt(i, matrix.matrix);
  }
  hub.add(blocks);
  const frame = new Parts();
  for (const side of [-1, 1]) {
    frame.ring(4.91, 0.106, 0x57647b, [0, 0, 0.35 * side], origin, 0.65, 96);
    frame.ring(4.78, 0.035, 0xff9842, [0, 0, 0.384 * side], origin, -1, 96);
    frame.ring(4.578, 0.032, 0xffdb9c, [0, 0, 0.732 * side], origin, 0.62, 96);
    frame.ring(3.731, 0.045, 0x9beeff, [0, 0, 0.41 * side], origin, -1, 96);
  }
  frame.build(hub, kit.paint);
  const inner = new Mesh(
    new TorusGeometry(3.74, 0.27, 12, 108),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      vertexShader: `
      varying vec2 vUv;
      void main() {vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec2 vUv;
      void main(){
        float d=cos(vUv.y*6.283185);
        gl_FragColor=vec4(.17,.67,1.,pow(1.-abs(d),2.)*.68);
      }`,
    }),
  );
  hub.add(inner);
  const lamps = group(hub);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    glow(
      kit,
      lamps,
      i % 2 ? 0xff7846 : 0x41c7ff,
      1.88,
      [Math.sin(a) * 3.8, Math.cos(a) * 3.8, 0.72],
      0.65,
    );
  }
  return hub;
}

export function makeCorridor(stage: Stage, noise: Texture) {
  const { kit } = stage;
  const { probe, glint, axis } = solarProbe(kit);
  stage.deck.add(probe);
  const hoops = group(stage.world);
  const gateOne = gate(kit);
  hoops.add(gateOne);
  gateOne.position.z = -43;
  const uniforms = {
    field: { value: noise },
    strength: { value: 0 },
    seconds: { value: 0 },
    distanceFlown: { value: 0 },
  };
  const tube = new Mesh(
    new CylinderGeometry(3.57, 2.42, 15, 96, 1, true),
    new ShaderMaterial({
      uniforms,
      side: BackSide,
      depthWrite: false,
      transparent: true,
      blending: AdditiveBlending,
      vertexShader: `varying vec2 tube;
      void main(){tube=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: tunnel,
    }),
  );
  tube.position.z = -50.51;
  tube.rotation.x = half;
  hoops.add(tube);
  const rings = group(hoops);
  const runner = new MeshBasicMaterial({ color: 0x74dfff });
  const orbit = new TorusGeometry(3.66, 0.034, 6, 96, PI * 1.67);
  for (let i = 0; i < 4; i++) {
    const halo = new Mesh(orbit, runner);
    halo.position.z = -44 - i * 1.74;
    halo.rotation.z = i * 1.852;
    rings.add(halo);
  }
  const drift = makeRocks(stage);
  return (f: Frame) => {
    const { p, phone, time } = f;
    probe.visible = p < 0.55 || (!phone && p > 1.53 && p < 3.32);
    if (probe.visible) {
      const intro = p < 1;
      const t = time * 0.13;
      const x = intro
        ? track(
            [
              [0, phone ? 0.796 : 0.519],
              [0.185, phone ? 0.957 : 0.496],
              [0.43, phone ? 1.42 : 0.52],
            ],
            p,
          )
        : 0.115;
      const y = intro
        ? track(
            [
              [0, phone ? 0.234 : 0.174],
              [0.2, phone ? 0.17 : 0.107],
              [0.43, -0.46],
            ],
            p,
          )
        : 0.22;
      const size = intro
        ? track(
            [
              [0, phone ? 0.016 : 0.024],
              [0.2, 0.037],
              [0.45, 0.235],
            ],
            p,
          )
        : 0.033;
      stage.place(
        probe,
        x + Math.sin(t) * 0.041 - f.pointerX * 0.015,
        y + Math.cos(t * 0.9) * 0.026 + f.pointerY * 0.009,
        size,
        19,
      );
      probe.rotation.set(
        0.21 + 0.34 * Math.sin(0.75 * t),
        0.42 * Math.cos(t) + p * 7,
        0.42 + Math.sin(0.4 * time) * 0.14,
      );
      axis.rotation.set(0.42 + 0.36 * Math.sin(time * 0.29), 0, -0.32);
      glint.material.opacity = 0.1 + 0.8 * Math.pow(0.5 + 0.5 * Math.cos(t * 16), 5);
      if (!intro) {
        const remote = f.point.name === "Remote";
        stage.place(
          probe,
          phone ? 0.098 : 0.126,
          phone ? 0.14 : 0.247,
          (remote ? 0.046 : 0.022) * smooth(1.56, 1.92, p) * (1 - smooth(3, 3.29, p)),
          13,
        );
      }
    }
    drift(f);
    hoops.visible = p > 3.105 && p < 3.884;
    if (hoops.visible) {
      uniforms.strength.value = smooth(3.24, 3.467, p) * (1 - smooth(3.62, 3.88, p));
      uniforms.distanceFlown.value = f.travel;
      uniforms.seconds.value = time;
      const scale = phone ? smooth(3.276, 3.599, p) : smooth(3.195, 3.503, p);
      hoops.scale.set(scale, scale, 1);
      hoops.position.x = (scale - 1) * (phone ? 1.65 : 5);
      hoops.position.y = (1 - scale) * (phone ? -0.54 : 0.38);
      hoops.rotation.z = time * 0.068 + p * 2;
      rings.rotation.z = time * 0.75;
    }
  };
}
