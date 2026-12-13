import { gsap } from "gsap";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  RingGeometry,
  ShaderMaterial,
  Vector3,
} from "three";
import {
  Parts,
  clamp,
  damp,
  glow,
  group,
  half,
  origin,
  PI,
  randomStream,
  smooth,
  TAU,
  type Kit,
  type Vec,
} from "./geometry";
import type { Frame, Stage } from "./stage";
import { track } from "./route";

// The far rows have a longer stride so the mountains have their own parallax.
// Carve out the level area at the front for the landing pad and the transmitter.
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
      uniforms: { pad: { value: 0 }, mast: { value: 0 }, arrival: { value: 0 } },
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
      uniform float pad, mast, arrival;
      void main(){
        float shadow = smoothstep(.18,2.64,length(local.xz-vec2(pad,0.)));
        vec2 q=local.xz-vec2(mast,-.51);
        shadow *= .51+.49*smoothstep(.0,2.8,length(q+vec2(q.y*.92,-.5)));
        float grain=fract(sin(dot(gl_FragCoord.xy,vec2(44.152,81.53)))*42318.32);
        vec3 glow=vec3(.067,.4,.72)*arrival*(1.-smoothstep(.4,3.72,length(local.xz-vec2(pad,0.))));
        gl_FragColor=vec4(tone*(.46+.54*shadow+grain*.065)+glow,1.);
      }`,
    }),
  );
  parent.add(ground);
  return ground.material.uniforms;
}

const offwhite = 0xe8e9e3,
  orange = 0xf96d20,
  steel = 0x58627a,
  ink = 0x242939;
const flat: Vec = [half, 0, 0];

function transmitter(parent: Group, kit: Kit) {
  const station = group(parent);
  const foot = new Parts();
  foot.cyl(0.71, 0.99, 0.27, steel, [0, 0.022, 0]);
  foot.cyl(0.65, 0.69, 0.16, ink, [0, 0.23, 0]);
  foot.cyl(0.39, 0.59, 0.74, offwhite, [0, 0.65, 0]);
  foot.cyl(0.445, 0.449, 0.21, orange, [0, 0.953, 0]);
  foot.cyl(0.33, 0.365, 0.21, ink, [0, 1.147, 0]);
  for (let i = 0; i < 4; i++) {
    const x = Math.cos(half * i + 0.58),
      z = Math.sin(half * i + 0.58);
    foot.pipe(
      [
        [x * 0.32, 0.82, z * 0.32],
        [x * 0.96, 0.21, z * 0.96],
      ],
      0.093,
      orange,
      0.35,
      3,
    );
    foot.cyl(0.142, 0.214, 0.134, ink, [x * 0.96, 0.115, z * 0.96]);
  }
  foot.box([0.86, 0.288, 0.828], 0.083, offwhite, [0, 1.289, 0]);
  for (const z of [-1, 1]) {
    foot.box([0.33, 1.22, 0.245], 0.058, steel, [0.1, 1.94, z * 0.328], [0, 0, -0.22]);
    foot.cyl(0.291, 0.291, 0.16, orange, [0.215, 2.45, z * 0.41], flat);
    foot.cyl(0.157, 0.157, 0.16, offwhite, [0.215, 2.45, z * 0.495], flat);
    foot.cyl(0.084, 0.084, 0.16, ink, [0.215, 2.45, z * 0.52], flat);
  }
  foot.pipe(
    [
      [0, 0.58, 0.461],
      [0.176, 0.9, 0.57],
      [-0.2, 1.4, 0.51],
      [0.022, 2.32, 0.432],
    ],
    0.047,
    ink,
    0.19,
  );
  foot.build(station, kit.paint);
  const swivel = group(station, [0.214, 2.45, 0]);
  const parts = new Parts();
  parts.cyl(0.314, 0.25, 0.366, steel, [0, 0.19, 0]);
  parts.cyl(0.493, 0.461, 0.215, orange, [0, 0.416, 0]);
  const curve = (r: number) => 0.45 + 0.225 * r * r;
  const profile = Array.from({ length: 12 }, (_, i) => [i * 0.14, curve(i * 0.14)]);
  const parabola = [...profile, ...profile.reverse().map(([r, y]) => [r, y + 0.096])];
  parts.lathe(parabola, offwhite, origin, origin, 0.28, 48);
  parts.ring(1.54, 0.055, orange, [0, curve(1.54) + 0.04, 0], flat);
  parts.cyl(0.33, 0.38, 0.08, steel, [0, 0.603, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const radial = (r: number): Vec => [r * Math.sin(a), curve(r), r * Math.cos(a)];
    parts.pipe([radial(0.34), radial(0.69), radial(1.13), radial(1.53)], 0.039, steel, 0.37, 7, 4);
    if (i % 4 === 0) {
      const [x, y, z] = radial(1.25);
      parts.pipe(
        [
          [x, y, z],
          [x * 0.078, 2.189, z * 0.078],
        ],
        0.03,
        ink,
        0.27,
        2,
      );
    }
  }
  parts.cyl(0.129, 0.176, 0.338, ink, [0, 2.175, 0]);
  parts.cyl(0.147, 0.147, 0.135, orange, [0, 2.34, 0]);
  parts.sphere(0.115, 0xfaf9d1, [0, 2.459, 0], -1);
  parts.build(swivel, kit.paint);
  const light = glow(kit, swivel, 0xff8044, 1.54, [0, 2.47, 0]);
  return { station, swivel, light };
}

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

// Radio waves start at the dish's focal point and converge on the live
// position of Earth. A second, orange pulse is the echo coming back.
function radio(stage: Stage) {
  const root = group(stage.deck);
  root.visible = false;
  const signal = { phase: 0 };
  const circles = Array.from({ length: 6 }, (_, i) => {
    const ring = new Mesh(
      new RingGeometry(0.953, 1, 64),
      new MeshBasicMaterial({
        color: i < 3 ? 0x77ebff : 0xffac4d,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      }),
    );
    root.add(ring);
    const lamp = glow(stage.kit, root, ring.material.color.getHex(), 0.7, origin);
    return { ring, lamp };
  });
  const source = new Vector3(),
    dest = new Vector3();
  const halo = glow(stage.kit, root, 0xffbf71, 1.9, origin);
  return {
    signal,
    update(
      f: Frame,
      target: Group | Mesh | import("three").Sprite,
      earth: { x: number; y: number },
    ) {
      const { phase } = signal;
      root.visible = f.p > 5.76 && phase > 0 && phase < 1;
      if (!root.visible) return;
      target.getWorldPosition(source);
      stage.deck.worldToLocal(source);
      const h = 15 * 2 * Math.tan((19 * PI) / 180);
      dest.set((earth.x - 0.5) * h * f.aspect, (0.5 - earth.y) * h, -15);
      halo.position.copy(dest);
      halo.material.opacity = smooth(0.27, 0.48, phase) * (1 - smooth(0.56, 0.7, phase));
      for (const [i, { ring, lamp }] of circles.entries()) {
        const outward = i < 3;
        const t = clamp((phase - (i % 3) * 0.047 - (outward ? 0.028 : 0.496)) / 0.356);
        const k = outward ? t : 1 - t;
        ring.position.copy(source).lerp(dest, k);
        ring.rotation.set(0.88, 0, 0.48, "ZXY");
        ring.scale.setScalar((0.096 + Math.sin(t * PI) * 0.51) * (f.phone ? 0.66 : 1));
        ring.material.opacity = Math.sin(t * PI);
        lamp.position.copy(ring.position);
        lamp.material.opacity = ring.material.opacity * 0.47;
      }
    },
  };
}

// The same eight-point mission patch from the name and the pressure suit.
// A hinged crossbar unfolds on landing. Folds settle in the fabric and a
// narrow wave of light travels across it when a reply arrives from Earth.
function flag(parent: Group, kit: Kit) {
  const pole = group(parent);
  const mount = new Parts();
  mount.cyl(0.029, 0.041, 4.56, offwhite, [0, 2.22, 0]);
  mount.cyl(0.046, 0.084, 0.65, steel, [0, 0.302, 0]);
  mount.cyl(0.138, 0.264, 0.26, ink, [0, 0.09, 0]);
  mount.cyl(0.155, 0.166, 0.05, orange, [0, 0.21, 0]);
  for (const y of [0.65, 2.896, 4.39]) mount.cyl(0.057, 0.057, 0.085, orange, [0, y, 0]);
  mount.sphere(0.082, 0xffc476, [0, 4.56, 0], -1);
  mount.build(pole, kit.paint);
  const arm = group(pole, [0, 4.384, 0]);
  new Parts().cyl(0.018, 0.018, 2.65, steel, [1.32, 0, 0], [0, 0, half]).build(arm, kit.paint);
  const fabric = new Mesh(
    new PlaneGeometry(1, 1, 32, 9),
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: { settle: { value: 0 }, reply: { value: 0 } },
      vertexShader: `
      varying vec2 t;
      varying float shade;
      uniform float settle;
      void main(){
        t=uv;
        float fold=uv.x*11.2-(1.-uv.y)*.66+settle;
        float ripples=sin(fold)+.46*sin(fold*1.97+settle);
        vec3 v=vec3(.02+uv.x*2.57, (uv.y-1.)*1.49,0.);
        v.z=ripples*(1.-uv.y)*(.096+.046*uv.x);
        v.y-=.036*ripples*(1.-uv.y);
        shade=.88+.11*cos(fold)+.09*cos(fold*1.97);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
      fragmentShader: `
      varying vec2 t;varying float shade;
      uniform float reply;
      void main(){
        vec2 q=abs((t-vec2(.52,.5))*vec2(1.74,1.));
        float mark=min(min(q.x,q.y),abs(q.x-q.y)*.7071);
        float a=max(mark-.051,length(q)-.344);
        float star=1.-smoothstep(-.01,.01,a);
        vec3 c=mix(vec3(.96,.298,.066),vec3(1.,.982,.896),star);
        c*=1.-.49*step(t.x,.056);
        c+=.64*exp(-abs(reply-t.x)*12.);
        gl_FragColor=vec4(c*shade,1.);
      }`,
    }),
  );
  arm.add(fabric);
  return (x: number, size: number, age: number, reply: number) => {
    pole.visible = size > 0;
    pole.scale.setScalar(Math.max(0.001, size));
    pole.position.set(x, 0.008, -1.66);
    arm.scale.x = 0.016 + 0.984 * smooth(0.036, 0.585, age);
    arm.rotation.z = -0.038 - 1.446 * (1 - smooth(0.03, 0.564, age));
    fabric.material.uniforms.settle.value = Math.exp(-age * 2.4) * Math.sin(age * 11);
    fabric.material.uniforms.reply.value = (reply - 0.51) * 6.1;
  };
}

export function makeLanding(stage: Stage, invalidate: () => void) {
  const ground = group(stage.deck);
  const uniforms = landscape(ground);
  const { station, swivel, light } = transmitter(ground, stage.kit);
  const { pad, shadow } = platform(ground, stage.kit);
  const dust = ejecta(pad);
  const waves = radio(stage);
  const deploy = flag(ground, stage.kit);
  const { signal } = waves;
  const handle = document.querySelector<HTMLButtonElement>("#dish-target")!;
  const ping = document.querySelector<HTMLButtonElement>("#ping")!;
  const answer = ping.querySelector("span")!;
  let lastP = 0,
    age = 4,
    tilt = 0;
  let guided = false;
  function transmitSignal() {
    gsap.killTweensOf(signal);
    if (document.documentElement.dataset.motion === "off") {
      signal.phase = 0.27;
      answer.textContent = "Echo received";
      invalidate();
      return;
    }
    answer.textContent = "Pinging…";
    gsap.to(signal, {
      phase: 1,
      duration: 2.65 * (1 - signal.phase),
      ease: "none",
      onUpdate: invalidate,
      onComplete() {
        answer.textContent = "Ping again";
      },
    });
  }
  function send() {
    guided = false;
    signal.phase = 0;
    transmitSignal();
  }
  handle.addEventListener("click", send);
  ping.addEventListener("click", send);

  return (f: Frame, earth: { x: number; y: number }) => {
    const { p, phone, aspect, height, dt, moving } = f;
    handle.hidden = p < 5.84;
    ground.visible = p > 5.42;
    if (!ground.visible) {
      if (lastP > 5.42) {
        guided = false;
        gsap.killTweensOf(signal);
        signal.phase = 0;
        answer.textContent = "Ping Earth";
        waves.update(f, light, earth);
      }
      lastP = p;
      return;
    }
    if (f.tour) {
      if (!guided) gsap.killTweensOf(signal);
      guided = true;
      signal.phase = f.tour.signal;
      const text = signal.phase === 1 ? "Ping again" : signal.phase > 0 ? "Pinging…" : "Ping Earth";
      if (answer.textContent !== text) answer.textContent = text;
    } else if (guided) {
      guided = false;
      if (signal.phase > 0 && signal.phase < 1) transmitSignal();
    }
    if (!moving && gsap.isTweening(signal)) {
      gsap.killTweensOf(signal);
      signal.phase = 0.27;
      answer.textContent = "Echo received";
    }
    const size = phone ? Math.min(0.053, 0.097 * aspect) : 0.056;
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
    ping.style.opacity = String(smooth(5.834, 5.96, p));
    const cam = track(
      [
        [5.42, 30],
        [5.8, 16],
        [6, 9],
      ],
      p,
    );
    stage.place(ground, 0.5, y, scale, cam);
    const stationX = phone ? 0.258 : 0.285;
    const robotX = phone ? 0.698 : 0.636;
    const stationScale = (phone ? size : 0.064) / 0.056;
    station.position.set(((stationX - 0.5) * aspect) / 0.056, 0, -0.51);
    station.scale.setScalar(stationScale);
    pad.position.x = ((robotX - 0.5) * aspect) / 0.056;
    pad.scale.setScalar(size / 0.056);
    pad.position.y = 0.008;
    uniforms.pad.value = pad.position.x;
    uniforms.mast.value = station.position.x;
    uniforms.arrival.value = smooth(5.77, 5.96, p) * (1 - smooth(5.975, 6, p));
    const transmit = smooth(0.001, 0.12, signal.phase) * (1 - smooth(0.8, 1, signal.phase));
    const swivelTarget = 0.3 * Math.sin(f.time * 0.74) + f.pointerX * 0.3;
    tilt = damp(tilt, swivelTarget * (1 - transmit), 6, moving ? dt : 1);
    swivel.rotation.set(
      0.52 + tilt * 0.56,
      0.1,
      0.75 - tilt * 0.25 + f.pointerY * 0.18 * (1 - transmit),
      "ZXY",
    );
    light.material.opacity = 0.62 + 0.26 * Math.sin(f.time * 6) + transmit;
    handle.style.cssText =
      "left:" +
      stationX * 100 +
      "%;top:" +
      (y - scale * stationScale * 2.42) * 100 +
      "%;width:" +
      height * scale * stationScale * 3.93 +
      "px";
    if (p >= 5.967 && lastP < 5.967 && lastP > 5.42 && moving) age = 0;
    lastP = p;
    shadow.material.opacity = descend * 0.94;
    age += dt;
    const mastScale = phone ? smooth(0.52, 0.76, aspect) * 0.55 : 0.934;
    deploy(
      ((phone ? 0.862 : 0.788) * aspect) / 0.056 - (0.5 * aspect) / 0.056,
      mastScale,
      moving ? Math.min(age, smooth(5.8, 5.97, p)) : 2,
      signal.phase,
    );
    dust.visible = moving && age < 1.81;
    dust.material.uniforms.age.value = age;
    dust.material.uniforms.size.value = height / 847;
    waves.update(f, light, earth);
  };
}
