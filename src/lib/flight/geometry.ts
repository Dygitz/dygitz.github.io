import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

import shade from "./enamel.glsl?raw";

export type Vec = [number, number, number];
export const PI = Math.PI;
export const TAU = 2 * PI;
export const half = PI / 2;
export const origin: Vec = [0, 0, 0];
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, value: number) => {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const damp = (a: number, b: number, rate: number, dt: number) =>
  mix(a, b, 1 - Math.exp(-rate * dt));

export function randomStream(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
}

export function group(parent: Object3D, pos: Vec = origin, rot: Vec = origin) {
  const g = new Group();
  parent.add(g);
  g.position.set(...pos);
  g.rotation.set(...rot);
  return g;
}

// An analytic studio environment. Three broad reflected softboxes, warm sunlight
// and blue bounce from the planet. Work in display space for the painted colors.
export function enamel() {
  return new ShaderMaterial({
    vertexShader: `
      attribute vec4 finish;
      varying vec4 paint;
      varying vec3 vNormal;
      varying vec3 eye;
      void main() {
        vec4 pos = vec4(position, 1.);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          pos = instanceMatrix * pos;
          n = mat3(instanceMatrix) * n;
        #endif
        pos = modelViewMatrix * pos;
        vNormal = normalMatrix * n;
        eye = -pos.xyz;
        paint = finish;
        gl_Position = projectionMatrix * pos;
      }`,
    fragmentShader: `
      varying vec4 paint;
      varying vec3 vNormal;
      varying vec3 eye;
      ${shade}
      void main(){
        gl_FragColor = vec4(enamelColor(normalize(vNormal),normalize(eye),paint),1.);
      }`,
  });
}

// Rounded superellipsoids keep a continuous tangent around the helmet and visor.
export function pod(width: number, height: number, depth: number, power: number, n = 48) {
  const geo = new SphereGeometry(1, n, n / 2);
  const p = geo.attributes.position;
  const normal = geo.attributes.normal;
  const signed = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  const dir = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    p.setXYZ(i, width * signed(x, power), height * signed(y, power), depth * signed(z, power));
    dir
      .set(
        signed(x, 2 - power) / width,
        signed(y, 2 - power) / height,
        signed(z, 2 - power) / depth,
      )
      .normalize();
    normal.setXYZ(i, dir.x, dir.y, dir.z);
  }
  return geo;
}

// Every rounded box has the same corner normals at a given subdivision.
// Weld the triangles once, then move each corner to fit the requested size.
const shells = new Map<number, BufferGeometry>();
function roundedBox([width, height, depth]: Vec, radius: number, steps: number) {
  if (!steps || !radius) return new BoxGeometry(width, height, depth);
  let shell = shells.get(steps);
  if (!shell) {
    const unit = new RoundedBoxGeometry(2, 2, 2, steps, 0.5);
    unit.deleteAttribute("uv");
    shell = mergeVertices(unit, 1e-6);
    shells.set(steps, shell);
  }
  const box = new BufferGeometry().copy(shell);
  const { position, normal } = box.attributes;
  const r = Math.min(radius, width / 2, height / 2, depth / 2);
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(
      i,
      Math.sign(position.getX(i)) * (width / 2 - r) + normal.getX(i) * r,
      Math.sign(position.getY(i)) * (height / 2 - r) + normal.getY(i) * r,
      Math.sign(position.getZ(i)) * (depth / 2 - r) + normal.getZ(i) * r,
    );
  }
  return box;
}

// Batch rigid pieces at each joint. Only the moving assemblies cost a draw call.
export class Parts {
  private pieces: BufferGeometry[] = [];

  add(geometry: BufferGeometry, color: number, at: Vec = origin, rot: Vec = origin, gloss = 0.35) {
    const g = geometry;
    // Give flat-shaded pieces indices so they can join the same batch.
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    g.deleteAttribute("uv");
    g.clearGroups();
    const transform = new Matrix4().makeRotationFromEuler(new Euler(...rot));
    transform.setPosition(...at);
    g.applyMatrix4(transform);
    const rgb = new Color().setHex(color, "srgb-linear");
    const finish = new Float32Array(g.attributes.position.count * 4);
    for (let j = 0; j < finish.length; j += 4) {
      finish[j] = rgb.r;
      finish[j + 1] = rgb.g;
      finish[j + 2] = rgb.b;
      finish[j + 3] = gloss;
    }
    g.setAttribute("finish", new BufferAttribute(finish, 4));
    this.pieces.push(g);
    return this;
  }

  box(
    size: Vec,
    radius: number,
    color: number,
    at: Vec = origin,
    rot: Vec = origin,
    gloss = 0.4,
    n = 2,
  ) {
    return this.add(roundedBox(size, radius, n), color, at, rot, gloss);
  }

  sphere(radius: number, color: number, at: Vec = origin, gloss = 0.45, n = 16) {
    return this.add(new SphereGeometry(radius, n, n / 2), color, at, origin, gloss);
  }

  cyl(
    top: number,
    bottom: number,
    length: number,
    color: number,
    at: Vec = origin,
    rot: Vec = origin,
    gloss = 0.4,
    segments = 24,
  ) {
    return this.add(new CylinderGeometry(top, bottom, length, segments), color, at, rot, gloss);
  }

  ring(
    radius: number,
    tube: number,
    color: number,
    at: Vec = origin,
    rot: Vec = origin,
    gloss = 0.5,
    segments = 40,
  ) {
    return this.add(new TorusGeometry(radius, tube, 8, segments), color, at, rot, gloss);
  }

  pipe(path: Vec[], radius: number, color: number, gloss = 0.4, segments = 18, sides = 6) {
    const spline = new CatmullRomCurve3(path.map((p) => new Vector3(...p)));
    return this.add(
      new TubeGeometry(spline, segments, radius, sides),
      color,
      origin,
      origin,
      gloss,
    );
  }

  lathe(
    profile: number[][],
    color: number,
    at: Vec = origin,
    rot: Vec = origin,
    gloss = 0.4,
    n = 48,
  ) {
    return this.add(
      new LatheGeometry(
        profile.map(([x, y]) => new Vector2(x, y)),
        n,
      ),
      color,
      at,
      rot,
      gloss,
    );
  }

  build(parent: Object3D, material: ShaderMaterial) {
    const mesh = new Mesh(mergeGeometries(this.pieces), material);
    this.pieces.length = 0;
    parent.add(mesh);
    return mesh;
  }
}

export function makeGlow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [i, alpha] of [1, 0.69, 0.38, 0.2, 0.105, 0.055, 0.025, 0.012, 0].entries()) {
    gradient.addColorStop(i / 8, "rgba(255,255,255," + alpha + ")");
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

export type Kit = { paint: ShaderMaterial; light: CanvasTexture };
export function glow(
  kit: Kit,
  parent: Object3D,
  color: number,
  width: number,
  at: Vec,
  opacity = 0.65,
) {
  const mat = new SpriteMaterial({
    map: kit.light,
    color,
    blending: AdditiveBlending,
    depthWrite: false,
    opacity,
  });
  const sprite = new Sprite(mat);
  sprite.position.set(...at);
  sprite.scale.setScalar(width);
  parent.add(sprite);
  return sprite;
}
