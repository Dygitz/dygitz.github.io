import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
} from "three";
import {
  Parts,
  group,
  half,
  origin,
  randomStream,
  smooth,
  TAU,
  type Kit,
  type Vec,
} from "./geometry";
import type { Frame, Stage } from "./stage";
import { landingSize, track } from "./route";

// The far rows have a longer stride so the mountains have their own parallax.
// Carve out the level area at the front for the landing pad.
function landscape(parent: Group) {
  const rand = randomStream(1225);
  const points = [];
  const indices = [];
  const cols = 164,
    rows = 59;
  const craters = Array.from({ length: 37 }, () => ({
    x: (rand() - 0.5) * 62,
    z: -4 - rand() * 23,
    r: 0.8 + rand() * 3.8,
  }));
  for (let j = 0; j <= rows; j++) {
    const distance = 9 - j * 0.46 - (j / rows) ** 5 * 62;
    for (let i = 0; i <= cols; i++) {
      const span = 32 + Math.max(0, -distance) * 1.32;
      const x = ((i + rand() * 0.74) / cols - 0.5) * span * 2;
      const z = distance + rand() * 0.24;
      const rough = 0.53 * Math.sin(x + z * 0.51) + 0.15 * Math.sin(x * 2.65 - z) + 0.4 * rand();
      const hills =
        1.3 +
        0.71 * Math.sin(x * 0.252 + z * 0.13) +
        0.59 * Math.cos(x * 0.14 + z * 0.398) +
        0.12 * rough;
      const mountain = Math.max(0.28, hills) * (0.94 + rand() * 0.19);
      const ridge = 1.1 + smooth(8, 33, Math.abs(x)) * 1.85;
      let y = -0.08 + 0.12 * rough + smooth(7, 28, -z) * mountain * ridge;
      for (const c of craters) {
        const rim = Math.hypot(x - c.x, z - c.z) / c.r;
        if (rim < 1.38)
          y += c.r * (0.146 * Math.exp(-((rim - 1) ** 2) * 15) - 0.17 * smooth(0.91, 0.28, rim));
      }
      if (z > -4 && Math.abs(x) < 12) y = -0.061 + 0.067 * rough;
      points.push(x, y, z);
      if (i < cols && j < rows) {
        const v = j * (cols + 1) + i;
        indices.push(v, v + 1, v + cols + 1, v + 1, v + cols + 2, v + cols + 1);
      }
    }
  }
  const base = new BufferGeometry();
  base.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  base.setIndex(indices);
  const geo = base.toNonIndexed();
  geo.computeVertexNormals();
  const ground = new Mesh(
    geo,
    new ShaderMaterial({
      uniforms: { arrival: { value: 0 } },
      vertexShader: `
      varying vec3 tone;
      varying vec3 local;
      void main() {
        local=position;
        vec3 key = normalize(vec3(.56,.29,-.86));
        float day = max(0.,dot(normal,key));
        vec3 shadow = vec3(.113,.136,.252) + vec3(.091,.069,.15)*normal.y;
        tone=shadow + vec3(.923,.51,.325)*day*day;
        float haze=smoothstep(1.,62.,-position.z);
        tone=mix(tone,vec3(.955,.426,.32),haze*.77);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 tone;
      varying vec3 local;
      uniform float arrival;
      void main(){
        float shadow = smoothstep(.18,2.64,length(local.xz));
        float grain=fract(sin(dot(gl_FragCoord.xy,vec2(44.152,81.53)))*42318.32);
        vec3 glow=vec3(.067,.4,.72)*arrival*(1.-smoothstep(.4,3.72,length(local.xz)));
        gl_FragColor=vec4(tone*(.46+.54*shadow+grain*.065)+glow,1.);
      }`,
    }),
  );
  parent.add(ground);
  return ground.material.uniforms;
}

const steel = 0x58627a,
  ink = 0x242939;
const flat: Vec = [half, 0, 0];

function platform(parent: Group, kit: Kit) {
  const pad = group(parent);
  const parts = new Parts();
  parts.cyl(1.42, 1.61, 0.173, ink, [0, -0.013, 0], origin, 0.36, 12);
  parts.cyl(1.39, 1.456, 0.052, steel, [0, 0.094, 0], origin, 0.4, 12);
  parts.ring(1.231, 0.026, 0xe0e9ff, [0, 0.117, 0], flat, -1);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * TAU) / 12;
    const spot: Vec = [Math.sin(a) * 1.424, 0.071, Math.cos(a) * 1.424];
    parts.box(
      [0.31, 0.045, 0.082],
      0.01,
      i % 3 === 0 ? 0xff8242 : 0x65f5ff,
      spot,
      [0, a, 0],
      -1,
      1,
    );
  }
  parts.build(pad, kit.paint);
  const shadow = new Mesh(
    new PlaneGeometry(2.79, 1.9),
    new MeshBasicMaterial({
      color: 0x020716,
      map: kit.light,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.position.set(-0.14, 0.13, 0.19);
  shadow.rotation.x = -half;
  pad.add(shadow);
  return { pad, shadow };
}

// Dust kicked up at touchdown follows ballistic arcs, then settles completely.
function ejecta(parent: Group) {
  const rand = randomStream(5812);
  const geo = new BufferGeometry();
  const data = [];
  for (let i = 0; i < 320; i++) data.push(rand() * TAU, rand(), rand());
  geo.setAttribute("position", new BufferAttribute(new Float32Array(data), 3));
  const cloud = new Points(
    geo,
    new ShaderMaterial({
      uniforms: { age: { value: 2 }, size: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
      uniform float age,size;
      varying float alpha;
      void main(){
        float t=clamp((age-.2*position.y)*(.68+position.z),0.,1.);
        float radius=.48+t*(1.1+position.y*3.);
        float y=.15+t*(1.-t)*(1.42+3.*position.y);
        vec3 local=vec3(sin(position.x)*radius,y,cos(position.x)*radius);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
        gl_PointSize=(2.+6.*position.y)*size;
        alpha=sin(t*3.141593)*.62;
      }`,
      fragmentShader: `
      varying float alpha;
      void main(){
        gl_FragColor=vec4(1.,.68,.35,(1.-smoothstep(.04,.5,length(gl_PointCoord-.5)))*alpha);
      }`,
    }),
  );
  cloud.frustumCulled = false;
  parent.add(cloud);
  return cloud;
}

export function makeLanding(stage: Stage) {
  const ground = group(stage.deck);
  const uniforms = landscape(ground);
  const { pad, shadow } = platform(ground, stage.kit);
  const dust = ejecta(pad);
  pad.position.y = 0.008;
  let lastP = 0;
  let age = 4;

  return (f: Frame) => {
    const { p, aspect, height, dt, moving } = f;
    ground.visible = p > 5.42;
    if (!ground.visible) {
      lastP = p;
      age = 4;
      return;
    }
    const scale = track(
      [
        [5.42, 0.012],
        [5.7, 0.038],
        [5.97, 0.056],
        [6, 0.056],
      ],
      p,
    );
    const descend = smooth(5.43, 5.978, p);
    const y = track(
      [
        [5.42, 3.76],
        [5.65, 1.882],
        [5.8, 1.075],
        [5.977, 0.877],
        [6, 0.877],
      ],
      p,
    );
    const cam = track(
      [
        [5.42, 30],
        [5.8, 16],
        [6, 9],
      ],
      p,
    );
    stage.place(ground, 0.5, y, scale, cam);
    pad.scale.setScalar(landingSize(aspect, height) / 0.056);
    uniforms.arrival.value = smooth(5.77, 5.96, p) * (1 - smooth(5.975, 6, p));
    if (p >= 5.967 && lastP < 5.967 && lastP > 5.42 && moving) age = 0;
    lastP = p;
    shadow.material.opacity = descend * 0.94;
    age += dt;
    dust.visible = moving && age < 1.81;
    dust.material.uniforms.age.value = age;
    dust.material.uniforms.size.value = height / 847;
  };
}
