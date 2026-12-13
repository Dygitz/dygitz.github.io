import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import {
  group,
  Parts,
  glow,
  origin,
  half,
  randomStream,
  smooth,
  TAU,
  type Kit,
  type Vec,
} from "./geometry";
import shade from "./enamel.glsl?raw";

const night = 0x141c34,
  porcelain = 0xf5eee1,
  pavement = 0xa5b0bd,
  sky = 0x5aaccf;
const metal = 0x405173,
  fire = 0xf04519,
  gold = 0xffab18;
const front: Vec = [half, 0, 0];

// A small street corner for the simulated vision sweep. The same geometry
// supplies the samples for the point cloud and the normal painted view.
function block(parts: Parts) {
  parts.box([4.015, 0.36, 3.136], 0.159, metal, [0, -0.194, 0]);
  parts.box([3.856, 0.196, 3.021], 0.098, night, [0, -0.352, 0]);
  parts.box([3.92, 0.046, 3.044], 0.022, 0x50d5ff, [0, -0.293, 0], origin, -1);
  parts.box([3.97, 0.083, 3.096], 0.04, 0x353e56, [0, -0.032, 0]);
  parts.box([3.94, 0.157, 1.343], 0.058, pavement, [0, 0.058, -0.861]);
  parts.box([3.94, 0.158, 0.263], 0.046, pavement, [0, 0.058, 1.39]);
  for (let i = 0; i < 11; i++) {
    parts.box(
      [0.305, 0.076, 0.119],
      0.011,
      porcelain,
      [-1.759 + i * 0.352, 0.104, -0.198],
      origin,
      0.32,
      1,
    );
    parts.box(
      [0.305, 0.075, 0.102],
      0.011,
      porcelain,
      [-1.759 + i * 0.352, 0.104, 1.264],
      origin,
      0.32,
      1,
    );
  }
  for (let i = 0; i < 5; i++) {
    parts.box(
      [0.638, 0.006, 0.139],
      0.003,
      porcelain,
      [0.71, 0.012, -0.028 + 0.273 * i],
      origin,
      0.16,
      1,
    );
    parts.box(
      [0.206, 0.005, 0.033],
      0.002,
      0xffd448,
      [-1.698 + 0.42 * i, 0.012, 0.55],
      origin,
      0.16,
      1,
    );
  }
  parts.box([0.043, 0.005, 0.54], 0.002, porcelain, [0.136, 0.012, 0.896], origin, 0.2, 1);
}

function cafe(parts: Parts) {
  const glass = 0x18466d;
  const teal = 0x3b96ab;
  // Street-facing shop, clerestory windows, rooftop equipment and sunshade.
  parts.box([1.762, 1.838, 1.039], 0.052, 0xffb156, [-0.804, 1.056, -0.948]);
  parts.box([1.84, 0.122, 1.114], 0.04, porcelain, [-0.804, 2.004, -0.948]);
  parts.box([1.673, 0.082, 0.952], 0.041, 0xb67455, [-0.804, 2.044, -0.948]);
  parts.box([1.817, 0.106, 1.082], 0.029, porcelain, [-0.804, 1.26, -0.948]);
  for (let i = 0; i < 4; i++) {
    const x = -1.45 + 0.425 * i;
    for (const y of [0.637, 1.627]) {
      const h = y < 1 ? 0.756 : 0.408;
      parts.box([0.366, h + 0.062, 0.069], 0.027, porcelain, [x, y, -0.42], origin, 0.32, 1);
      parts.box([0.316, h, 0.04], 0.014, glass, [x, y, -0.384], origin, 0.57, 1);
      parts.box(
        [0.243, 0.025, 0.043],
        0.008,
        i % 3 === 0 ? 0xffbd5f : sky,
        [x, y - 0.056, -0.364],
        origin,
        -0.28,
        1,
      );
      parts.box([0.375, 0.061, 0.118], 0.012, 0xffdfab, [x, y - h * 0.5, -0.405], origin, 0.34, 1);
    }
  }
  for (let i = 0; i < 13; i++) {
    const x = -1.61 + i * 0.135;
    const c = i % 2 ? porcelain : fire;
    parts.box([0.137, 0.059, 0.451], 0.013, c, [x, 1.102, -0.219], [0.42, 0, 0], 0.49, 1);
    parts.box([0.139, 0.136, 0.076], 0.037, c, [x, 0.965, -0.016], origin, 0.37, 1);
  }
  parts.box([0.528, 0.287, 0.389], 0.05, metal, [-1.21, 2.201, -0.919]);
  parts.cyl(0.126, 0.126, 0.02, night, [-1.21, 2.35, -0.911]);
  parts.ring(0.134, 0.026, pavement, [-1.21, 2.357, -0.911], front);
  parts.cyl(0.079, 0.057, 0.361, porcelain, [-0.237, 2.245, -1.21]);
  parts.cyl(0.113, 0.098, 0.092, metal, [-0.237, 2.445, -1.21]);
  // A narrow corner building with setbacks.
  parts.box([0.889, 1.227, 0.818], 0.04, teal, [0.554, 0.737, -1.073]);
  parts.box([0.934, 0.112, 0.892], 0.027, 0xa4ded1, [0.554, 1.36, -1.073]);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      parts.box(
        [0.174, 0.312, 0.063],
        0.019,
        glass,
        [0.287 + i * 0.263, 0.515 + j * 0.551, -0.65],
        origin,
        0.5,
        1,
      );
      parts.box(
        [0.227, 0.042, 0.1],
        0.02,
        porcelain,
        [0.287 + i * 0.263, 0.357 + j * 0.551, -0.64],
        origin,
        0.3,
        1,
      );
    }
  }
}

function streetFurniture(parts: Parts) {
  const rnd = randomStream(7246);
  for (const [x, z, h] of [
    [1.454, -0.92, 0.97],
    [-1.56, 1.389, 0.68],
  ]) {
    parts.cyl(0.206, 0.136, 0.244, 0xcf6440, [x, 0.263, z]);
    parts.cyl(0.053, 0.072, h, 0x714538, [x, 0.327 + h * 0.5, z]);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 7;
      const y = 0.25 + h + (i === 7 ? 0.35 : rnd() * 0.23);
      const r = i === 7 ? 0 : 0.18;
      parts.add(
        new IcosahedronGeometry((rnd() * 0.13 + 0.22) * h, 1),
        [0x2d8b5b, 0x77bf44, 0x479b4b][i % 3],
        [x + r * Math.sin(a), y, z + r * Math.cos(a)],
        [a, a, 0.1],
        0.13,
      );
    }
  }
  parts.cyl(0.033, 0.043, 1.11, metal, [1.209, 0.687, -0.248]);
  parts.box([0.229, 0.622, 0.19], 0.055, night, [1.208, 1.207, -0.248]);
  for (let i = 0; i < 3; i++) {
    const y = 1.375 - 0.167 * i;
    parts.cyl(
      0.072,
      0.072,
      0.051,
      [0xff3416, 0x784529, 0x124643][i],
      [1.208, y, -0.144],
      front,
      i === 0 ? -1 : 0.34,
    );
  }
  // Bollards and a luminous crossing sign.
  for (const x of [0.278, 1.098, 1.777]) {
    parts.cyl(0.032, 0.041, 0.216, 0xe34917, [x, 0.241, 1.319]);
    parts.cyl(0.032, 0.037, 0.063, porcelain, [x, 0.284, 1.319]);
  }
  parts.cyl(0.026, 0.035, 1.49, metal, [-1.795, 0.871, -0.266]);
  parts.pipe(
    [
      [-1.795, 1.587, -0.266],
      [-1.795, 1.762, -0.196],
      [-1.795, 1.795, 0.036],
    ],
    0.026,
    metal,
  );
  parts.box([0.134, 0.075, 0.333], 0.036, night, [-1.795, 1.795, 0.148]);
  parts.box([0.102, 0.029, 0.264], 0.014, 0xffe876, [-1.795, 1.758, 0.161], origin, -1);
}

function taxi(parts: Parts) {
  const wheel: Vec = [half, 0, 0];
  parts.box([1.24, 0.289, 0.568], 0.103, gold, [0, 0.265, 0]);
  parts.box([0.739, 0.285, 0.479], 0.116, night, [-0.087, 0.44, 0]);
  parts.box([0.601, 0.06, 0.408], 0.029, gold, [-0.091, 0.568, 0]);
  parts.box([0.146, 0.074, 0.207], 0.021, 0xffdf85, [-0.109, 0.628, 0], origin, -1);
  parts.box([1.221, 0.095, 0.551], 0.038, 0xf06b13, [0, 0.161, 0]);
  for (const s of [-1, 1]) {
    parts.box([0.048, 0.199, 0.021], 0.01, gold, [-0.123, 0.45, s * 0.241], origin, 0.4, 1);
    parts.box([0.06, 0.08, 0.151], 0.023, porcelain, [0.606, 0.262, s * 0.154], origin, -1, 1);
    parts.box([0.06, 0.066, 0.097], 0.014, fire, [-0.609, 0.262, s * 0.154], origin, -1, 1);
    for (const wheelX of [-0.383, 0.383]) {
      parts.cyl(0.144, 0.144, 0.102, night, [wheelX, 0.151, s * 0.256], wheel);
      parts.cyl(0.084, 0.084, 0.104, steel, [wheelX, 0.151, s * 0.262], wheel);
      parts.cyl(0.051, 0.051, 0.109, porcelain, [wheelX, 0.151, s * 0.263], wheel);
    }
  }
}
const steel = 0x7898ad;

function scanSurface(phase: { value: number }) {
  return new ShaderMaterial({
    uniforms: { phase },
    vertexShader: `
      attribute vec4 finish;
      varying vec3 normalV,eye,p;
      varying vec4 pigment;
      void main() {
        p=position;
        pigment=finish;
        vec4 view=modelViewMatrix*vec4(position,1.);
        eye=-view.xyz;
        normalV=normalMatrix*normal;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:
      shade +
      `
      uniform float phase;
      varying vec3 normalV,eye,p;
      varying vec4 pigment;
      void main(){
        vec3 n=normalize(normalV);
        vec3 v=normalize(eye);
        vec3 color=enamelColor(n,v,pigment);
        float dist=phase*5.1 - 2.46 - p.x;
        float edge=pow(1.-clamp(dot(v,n),0.,1.),1.85);
        vec3 grid=abs(fract(p*9.)-.5);
        float a=1.-smoothstep(.41,.49,max(grid.x,min(grid.y,grid.z)));
        vec3 holo = vec3(.011,.073,.152) + vec3(.03,.47,.69)*(edge+.16*a+.11*p.y);
        holo+=vec3(.0,.37,.5)*smoothstep(.93,1.,sin(p.y*132.))*.4;
        if(pigment.g>.85 && p.y<.027) holo+=vec3(.46,.69,.82);
        color=mix(color,holo,smoothstep(-.029,.029,dist));
        color+=vec3(.08,.98,1.)*exp(-abs(dist)*11.);
        gl_FragColor=vec4(color,1.);
      }`,
  });
}

// Sample triangle area, not vertex count, so the scanning effect remains
// equally dense on large flat walls and tiny beveled edges.
function scanCloud(mesh: Mesh, phase: { value: number }) {
  const source = mesh.geometry.getAttribute("position");
  const indices = mesh.geometry.index!;
  const coords = [];
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    n = new Vector3();
  const random = randomStream(952);
  for (let i = 0; i < indices.count; i += 3) {
    a.fromBufferAttribute(source, indices.getX(i));
    b.fromBufferAttribute(source, indices.getX(i + 1)).sub(a);
    c.fromBufferAttribute(source, indices.getX(i + 2)).sub(a);
    n.crossVectors(b, c);
    const count = Math.floor(n.length() * 116 + random());
    for (let j = 0; j < count; j++) {
      let u = random(),
        v = random();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      coords.push(a.x + b.x * u + c.x * v, a.y + b.y * u + c.y * v, a.z + b.z * u + c.z * v);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(coords), 3));
  const cloud = new Points(
    geo,
    new ShaderMaterial({
      uniforms: { phase },
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float phase;
      varying float glow;
      void main(){
        float d=phase*5.1-2.46-position.x;
        glow=smoothstep(-.17,.0,d)*(.45+exp(-abs(d)*3.9));
        vec4 projected=projectionMatrix*modelViewMatrix*vec4(position,1.);
        projected.z-=.00004*projected.w;
        gl_Position=projected;
        gl_PointSize=1.45+glow*.67;
      }`,
      fragmentShader: `
      varying float glow;
      void main(){gl_FragColor=vec4(.18,.79,1.,glow*(1.-smoothstep(.16,.5,length(gl_PointCoord-.5))));}`,
    }),
  );
  mesh.add(cloud);
  return cloud;
}

export function makeStreet(parent: Group, kit: Kit) {
  const root = group(parent);
  const world = group(root);
  const street = new Parts();
  block(street);
  cafe(street);
  streetFurniture(street);
  const phase = { value: 0 };
  const model = street.build(world, scanSurface(phase));
  const cloud = scanCloud(model, phase);
  const signal = glow(kit, world, 0xff4c12, 0.42, [1.208, 1.375, -0.104], 0.78);
  const streetlight = glow(kit, world, 0xffc865, 0.94, [-1.795, 1.682, 0.161], 0.65);
  const car = new Parts();
  taxi(car);
  const vehicle = car.build(world, kit.paint);
  const sweep = group(world);
  const roof = group(vehicle, [0, 0.696, 0]);
  glow(kit, vehicle, 0xffcb65, 0.614, [0.642, 0.25, 0.194]);
  return {
    root,
    roof,
    sweep,
    update(time: number, approach: number, scan: number, yaw: number, tilt: number) {
      phase.value = scan;
      sweep.position.x = scan * 5.1 - 2.46;
      cloud.visible = scan > 0.002;
      signal.material.opacity = 0.7 + 0.24 * Math.sin(time * 4);
      streetlight.material.opacity = 0.64 + 0.15 * Math.sin(time * 1.56);
      const drive = 1 - smooth(0, 0.99, approach);
      vehicle.position.set(-0.742 - drive * 2.47, 0.012, 0.868);
      vehicle.visible = approach > 0.54;
      vehicle.scale.setScalar(smooth(0.54, 0.81, approach));
      world.position.y = -0.423;
      world.rotation.set(
        0.478 + tilt,
        -0.486 + 0.119 * Math.sin(time * 0.58) + yaw + drive * 2.07,
        -0.035,
      );
    },
  };
}
