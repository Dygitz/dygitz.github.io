import {
  AdditiveBlending,
  BufferGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from "three";
import { clamp, damp, glow, group, mix, PI, smooth, type Kit } from "./geometry";
import { locations, track, type Place } from "./route";
import { Spin } from "./spin";
import type { ProbePose } from "./probe";
import type { Frame } from "./stage";
import fragment from "./globe.frag.glsl?raw";

const rad = PI / 180;
function locatePoint(point: Place, distance = 1) {
  const lon = point.lon * rad,
    lat = point.lat * rad;
  return new Vector3(
    Math.cos(lat) * Math.sin(lon),
    Math.sin(lat),
    Math.cos(lon) * Math.cos(lat),
  ).multiplyScalar(distance);
}

function signal(root: Group, kit: Kit) {
  const dot = group(root);
  const center = new Mesh(
    new SphereGeometry(0.015, 12, 8),
    new MeshBasicMaterial({ color: 0xfff8d0 }),
  );
  dot.add(center);
  glow(kit, dot, 0xff6814, 0.26, [0, 0, 0.018], 1);
  const ring = new Mesh(
    new PlaneGeometry(0.27, 0.27),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { phase: { value: 0 } },
      vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      varying vec2 coord;
      uniform float phase;
      void main(){
        float r=length(coord-.5);
        float highlight=1.-smoothstep(.012,.03,abs(r-.106));
        float wave=1.-smoothstep(.0,.014,abs(r-.106-phase*.37));
        gl_FragColor=vec4(1.,.42,.07,highlight+wave*(1.-phase));
      }`,
    }),
  );
  dot.add(ring);
  return { dot, ring };
}

function flightArc(origin: Place, destination: Place) {
  const a = locatePoint(origin, 1.009),
    b = locatePoint(destination, 1.009);
  const height = Math.min(0.33, a.distanceTo(b) * 0.63);
  const curve = (t: number) =>
    a
      .clone()
      .lerp(b, t)
      .normalize()
      .multiplyScalar(1.009 + Math.sin(t * PI) * height);
  const geometry = new BufferGeometry().setFromPoints(
    Array.from({ length: 65 }, (_, i) => curve(i / 64)),
  );
  const line = new Line(geometry, new LineBasicMaterial({ color: 0x69d8ff, transparent: true }));
  const spark = new Mesh(
    new SphereGeometry(0.009, 8, 6),
    new MeshBasicMaterial({ color: 0xdefeff }),
  );
  return { line, spark, curve, destination };
}

export function makeGlobe(map: Texture, kit: Kit) {
  const scene = new Scene();
  const lens = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 30);
  lens.position.z = 12;
  map.wrapS = RepeatWrapping;
  const system = group(scene);
  const axis = group(system);
  // SphereGeometry's zero longitude points along +X. Put Greenwich on +Z.
  const surface = new Mesh(
    new SphereGeometry(1, 112, 72),
    new ShaderMaterial({
      uniforms: {
        globe: { value: map },
        seconds: { value: 0 },
        overview: { value: 0 },
        lightDir: { value: new Vector3() },
      },
      vertexShader: `
      varying vec2 coordinates;
      varying vec3 vNormal;
      void main(){
        coordinates=uv;
        vNormal=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: fragment,
    }),
  );
  surface.rotation.y = -PI / 2;
  axis.add(surface);
  const atmosphere = new Mesh(
    new PlaneGeometry(2.92, 2.92),
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      varying vec2 u;
      void main(){
        float d = max(0.,length(u)-1.);
        vec3 halo=vec3(.046,.23,.58)*exp(-d*21.)+vec3(.38,.61,.93)*exp(-d*154.);
        gl_FragColor=vec4(halo,1.);
      }`,
    }),
  );
  atmosphere.position.z = -0.01;
  system.add(atmosphere);
  const solar = group(scene);
  glow(kit, solar, 0xff5519, 0.52, [0, 0, 0], 0.7);
  glow(kit, solar, 0xffbf66, 0.16, [0, 0, 0], 0.82);
  glow(kit, solar, 0xfffbcb, 0.082, [0, 0, 0], 1);
  const streak = glow(kit, solar, 0xff9867, 0.85, [0, 0, 0], 0.8);
  streak.scale.y = 0.022;
  const sun = new Vector2();
  const { dot, ring } = signal(system, kit);
  const arcs = Object.values(locations)
    .filter((site) => site !== locations.Waterloo && site !== locations.Remote)
    .map((site) => flightArc(locations.Waterloo, site));
  for (const { line, spark } of arcs) axis.add(line, spark);
  const label = document.querySelector<HTMLElement>("#globe-label")!;
  const pin = label.querySelector("span")!;
  const labelButton = document.querySelector<HTMLElement>("#globe-target")!;
  const rotationY = new Spin(5, 3.1);
  let pitch = 0,
    centeringPitch = false,
    lat = 0,
    lon = 0;
  let origin: Place | undefined;
  let radius = 0;
  const layout = { x: 0, y: 0, r: 0 };

  function home() {
    rotationY.home();
    centeringPitch = true;
  }

  function prepare(f: Frame, satellite?: ProbePose) {
    const { p, phone, aspect } = f;
    if (!origin) {
      lat = f.point.lat;
      lon = f.point.lon;
    }
    if (origin !== f.point) {
      origin = f.point;
      home();
      pin.textContent = f.point.name;
    }
    const view = smooth(0, 0.97, p);
    const landing = smooth(5.22, 6, p);
    const small = Math.min(0.202, aspect * 0.406);
    const size = phone
      ? Math.min(0.327, aspect * 0.75)
      : Math.min(f.height < 570 ? 0.704 : 0.779, aspect * 0.433);
    const horizon = phone ? 1.16 : 2.12;
    const startX = phone ? 1.12 : 1.19;
    const startY = phone ? 0.747 : 0.572;
    const center = phone ? 0.5 : 0.255;
    const top = phone ? 0.292 : 0.507;
    const gone = smooth(3, 3.89, p);
    radius = track(
      [
        [0, horizon],
        [0.17, horizon * 0.925],
        [0.78, size * 0.51],
        [1, size * 0.5],
        [1.53, phone ? small * 0.53 : size * 0.491],
        [2, phone ? small * 0.5 : size * 0.474],
        [3, phone ? small * 0.5 : size * 0.45],
        [3.72, 0.029],
        [4.3, 0.016],
        [5, 0.014],
        [6, phone ? 0.038 : 0.084],
      ],
      p,
    );
    const x = track(
      [
        [0, startX],
        [0.19, 0.965],
        [0.68, center - 0.04],
        [1, center],
        [1.34, phone ? -0.38 : 0.25],
        [1.651, phone ? 0.255 : 0.248],
        [1.93, phone ? 0.258 : 0.245],
        [3, phone ? 0.254 : 0.225],
        [3.83, -0.25],
        [4.7, -0.22],
        [5.35, phone ? -0.123 : 0.063],
        [6, phone ? 0.18 : 0.154],
      ],
      p,
    );
    let y = track(
      [
        [0, startY + horizon],
        [0.17, startY + horizon * 0.924 - 0.06],
        [0.68, top + 0.076],
        [1, top],
        [1.163, phone ? 0.049 : 0.49],
        [1.32, phone ? -0.25 : 0.487],
        [1.53, phone ? 0.727 : 0.477],
        [1.95, phone ? 0.201 : 0.49],
        [3, phone ? 0.205 : 0.55],
        [3.85, 0.09],
        [5, 0.14],
        [6, phone ? 0.164 : 0.31],
      ],
      p,
    );
    if (phone && p > 1.34 && p < 2) {
      const following = smooth(1.34, 1.51, p) * (1 - smooth(1.91, 2, p));
      y = mix(y, f.workTop + 0.19, following);
    }
    const cx = (x - 0.5) * aspect - f.pointerX * 0.009;
    const cy = 0.5 - y - f.pointerY * 0.008;
    system.position.set(cx, cy, 0);
    system.scale.setScalar(radius);
    layout.x = cx / aspect + 0.5;
    layout.y = 0.5 - cy;
    layout.r = radius;
    lens.left = -aspect / 2;
    lens.right = aspect / 2;
    lens.updateProjectionMatrix();
    const angle = phone ? -0.16 : -0.455;
    const sx = cx + Math.sin(angle) * radius;
    const sy = cy + Math.cos(angle) * radius;
    solar.position.set(sx, sy, 2.8);
    solar.visible = p < 0.59;
    solar.scale.setScalar((1 - smooth(0.04, 0.59, p)) * (phone ? 0.75 : 1));
    sun.set(0.5 + sx / aspect, 0.5 + sy);
    if (p > 0.24) sun.y += smooth(0.24, 0.58, p) * 4;
    const { uniforms } = surface.material;
    uniforms.seconds.value = f.time;
    uniforms.overview.value = view;
    uniforms.lightDir.value.set(-0.59, 0.85, mix(-0.27, 0.14, view)).normalize();
    const ease = f.moving ? f.dt : 1;
    lat = damp(lat, f.point.lat, 4.8, ease);
    lon = damp(lon, f.point.lon, 4.8, ease);
    const startAngle = 0.14 * Math.sin(f.time * 0.24);
    const rotation = mix(0.83 + startAngle, -lon * rad - 0.17, view);
    rotationY.advance(f.dt, f.moving);
    if (centeringPitch) {
      pitch = f.moving ? damp(pitch, 0, 7, f.dt) : 0;
      if (Math.abs(pitch) < 0.0001) {
        pitch = 0;
        centeringPitch = false;
      }
    }
    axis.rotation.set(
      mix(0.21, lat * rad + 0.04, view) + pitch,
      rotation + rotationY.angle + gone * 2.35 + landing * 1.4,
      0.1 - 0.21 * view + f.roll * 0.55,
      "ZXY",
    );
    for (const { line, spark, curve, destination } of arcs) {
      const focus = destination === f.point;
      line.visible = spark.visible = p > 0.55 && p < 3.67;
      line.material.opacity = (focus ? 0.92 : 0.38) * view * (1 - gone);
      line.material.color.setHex(focus ? 0xff8541 : 0xb1daff);
      if (spark.visible) spark.position.copy(curve((f.time * 0.195 + destination.lat * 0.1) % 1));
    }
    const remote = f.point === locations.Remote;
    const relay = remote ? satellite : undefined;
    const location = locatePoint(f.point, 1.022).applyQuaternion(axis.quaternion);
    dot.position.copy(location);
    dot.visible = !remote && p > 0.73 && p < 3.245 && location.z > 0.13;
    ring.material.uniforms.phase.value = (f.time * 0.66) % 1;
    const active = (dot.visible || !!relay) && (!phone || p < 1.197 || (p > 1.66 && p < 3.21));
    label.hidden = !active;
    if (active) {
      const left = relay?.x ?? clamp(layout.x + (location.x * radius) / aspect, 0.1, 0.87);
      const up = relay?.y ?? layout.y - location.y * radius;
      label.style.transform = "translate3d(" + left * f.width + "px," + up * f.height + "px,0)";
      label.classList.toggle("flipped", left > (phone ? 0.57 : 0.32));
    }
    const grip = p > 0.62 && p < 3.225 && (!phone || p < 1.216 || p > 1.68);
    labelButton.hidden = !grip;
    if (grip) {
      // The globe follows the camera, but the title follows native scroll.
      // Check the actual gap too, so a fast swipe can't push them together.
      const room = f.aboutTitleY - (layout.y + radius + 0.016) * f.height;
      const settled = 1 - smooth(0.02, phone ? 0.09 : 0.16, Math.abs(p - 1));
      const hint = phone ? settled * smooth(19, 27, room) : settled;
      labelButton.style.cssText = `left:${layout.x * 100}%;top:${layout.y * 100}%;width:${radius * f.height * 2}px;--hint:${hint}`;
    }
    return sun;
  }
  function draw(renderer: WebGLRenderer) {
    renderer.render(scene, lens);
  }
  return {
    prepare,
    draw,
    grab() {
      centeringPitch = false;
      rotationY.grab();
    },
    spin(dx: number, dy: number, dt: number, height: number) {
      const k = 1.11 / Math.max(80, radius * height);
      rotationY.turn(dx * k, dt);
      pitch = clamp(pitch + dy * k, -1.75, 0.66);
    },
    release(momentum: number) {
      rotationY.release(momentum);
    },
    home,
  };
}
