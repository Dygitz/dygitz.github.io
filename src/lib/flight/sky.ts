import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  LineSegments,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { randomStream, smooth } from "./geometry";
import type { Frame } from "./stage";
import skyFragment from "./sky.frag.glsl?raw";

export function makeSky(noise: Texture, canvas: HTMLCanvasElement) {
  noise.wrapS = noise.wrapT = RepeatWrapping;
  const scene = new Scene();
  const lens = new OrthographicCamera(-1, 1, 1, -1, 0, 4);
  const common = {
    drift: { value: new Vector2() },
    dust: { value: 0 },
    aspect: { value: 1 },
    seconds: { value: 0 },
    flight: { value: 0 },
    arrival: { value: 0 },
    sun: { value: new Vector2(1, 0.4) },
    field: { value: noise },
    pixel: { value: 1 },
    distance: { value: 0 },
    tilt: { value: 0 },
  };
  const bg = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: common,
      depthWrite: false,
      vertexShader: `varying vec2 vUv;void main() { vUv=uv;gl_Position=vec4(position.xy,.99,1.); }`,
      fragmentShader: skyFragment,
    }),
  );
  // Fog is low frequency. Update a small offscreen pass as it changes and
  // composite the stars and silhouettes separately at display resolution.
  const field = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const haze = new Scene();
  haze.add(bg);
  const layer = new Mesh(
    bg.geometry,
    new ShaderMaterial({
      uniforms: { snapshot: { value: field.texture } },
      depthWrite: false,
      vertexShader: bg.material.vertexShader,
      fragmentShader: `varying vec2 vUv; uniform sampler2D snapshot;
      void main(){gl_FragColor=texture2D(snapshot,vUv);}`,
    }),
  );
  scene.add(layer);
  let lastTime = -1,
    lastP = -1,
    lastX = 0,
    lastY = 0;
  canvas.addEventListener("webglcontextrestored", () => {
    lastP = -1;
  });
  const rand = randomStream(7812);
  const count = 3730;
  const data = new Float32Array(count * 3);
  const mag = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    data[i * 3] = rand();
    data[i * 3 + 1] = rand();
    data[i * 3 + 2] = rand();
    mag[i] = Math.pow(rand(), 6);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(data, 3));
  geometry.setAttribute("power", new BufferAttribute(mag, 1));
  const stars = new Points(
    geometry,
    new ShaderMaterial({
      uniforms: common,
      vertexShader: `
      attribute float power;
      uniform float seconds, pixel, distance, tilt, aspect, arrival;
      uniform vec2 drift;
      varying float beam;
      varying vec3 star;
      void main(){
        vec2 center = vec2(.5);
        float z = position.z;
        vec2 p = fract(position.xy-drift*(.39+z*.16)+vec2(.0007,.00015)*seconds*z)-.5;
        float a = tilt*(.22+z*.35);
        p*=vec2(2.76,1.67);
        p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
        p*=1.+.04*z*cos(distance*.3);
        gl_Position=vec4(p/vec2(aspect,1.)*2.,.85,1.);
        float twinkle=.68+.32*sin(position.x*69.+seconds*(.55+z*2.));
        float big=smoothstep(.948,.998,power);
        float intensity = (.27+power*.91+.39*z)*twinkle;
        star = mix(vec3(.5,.69,1.),vec3(1.,.78,.52),smoothstep(.72,.94,position.z)) * intensity;
        star *= 1.-.38*arrival;
        beam = big;
        gl_PointSize=(2.25+power*4.1 + 22.*big*twinkle)*pixel;
      }`,
      fragmentShader: `
      varying float beam;
      varying vec3 star;
      void main() {
        vec2 p = abs(gl_PointCoord*2.-1.);
        float r=length(p);
        float ray=exp(-min(p.x,p.y)*45.)*pow(max(1.-r,0.),2.);
        float bri = .67*(1.-smoothstep(.03,.62-beam*.39,r)) + .4*exp(-r*3.9);
        gl_FragColor=vec4(star*(bri+beam*ray),1.);
      }`,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  stars.frustumCulled = false;
  scene.add(stars);

  // Dust is projected in perspective. The streak ends sample the previous
  // camera position so the warp effect reverses when scrolling back uphill.
  const dust = new BufferGeometry();
  const lines = [];
  for (let i = 0; i < 520; i++) {
    const x = rand() - 0.5,
      y = rand() - 0.5,
      z = rand();
    lines.push(x, y, z, x, y, z + 1);
  }
  dust.setAttribute("position", new BufferAttribute(new Float32Array(lines), 3));
  const trails = new LineSegments(
    dust,
    new ShaderMaterial({
      uniforms: common,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
      uniform float seconds, flight, aspect, tilt, distance;
      varying vec3 color;
      void main() {
        float end=step(1., position.z);
        float z=fract(position.z+distance*.044+seconds*.002);
        vec2 v=position.xy;
        float a=z*tilt;
        vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*v;
        p/=(1.16-z*.98+end*flight*.112);
        color=mix(vec3(.21,.54,1.),vec3(1.,.57,.3),step(.32,position.y));
        color *= z*(1.-end)*(.66+position.x)*flight;
        gl_Position=vec4(p*2./vec2(aspect,1.),.4,1.);
      }`,
      fragmentShader: `varying vec3 color;void main(){gl_FragColor=vec4(color,1.);}`,
    }),
  );
  trails.frustumCulled = false;
  scene.add(trails);
  return (renderer: WebGLRenderer, f: Frame, sun: Vector2) => {
    common.aspect.value = f.aspect;
    common.sun.value.copy(sun);
    common.seconds.value = f.time;
    common.pixel.value = renderer.domElement.width / f.width;
    common.distance.value = f.travel;
    common.tilt.value = f.roll;
    common.arrival.value = smooth(5.27, 5.97, f.p);
    common.dust.value = smooth(3.24, 3.99, f.p) * (1 - smooth(4.25, 4.95, f.p));
    common.flight.value = f.boost;
    common.drift.value.set(
      f.pointerX * 0.014 + Math.sin(f.travel * 0.063) * 0.29,
      f.pointerY * 0.011 - f.travel * 0.011,
    );
    trails.visible = f.boost > 0.01;
    const scale = Math.min(1, Math.sqrt(365000 / (f.width * f.height)));
    const w = Math.max(1, Math.round(f.width * scale)),
      h = Math.max(1, Math.round(f.height * scale));
    if (
      field.width !== w ||
      field.height !== h ||
      Math.abs(lastP - f.p) > 0.0021 ||
      Math.abs(lastX - f.pointerX) + Math.abs(lastY - f.pointerY) > 0.21 ||
      f.time - lastTime > 0.26 ||
      (f.boost > 0.04 && f.time - lastTime > 0.064)
    ) {
      field.setSize(w, h);
      const main = renderer.getRenderTarget();
      renderer.setRenderTarget(field);
      renderer.render(haze, lens);
      renderer.setRenderTarget(main);
      lastP = f.p;
      lastX = f.pointerX;
      lastY = f.pointerY;
      lastTime = f.time;
    }
    renderer.render(scene, lens);
  };
}
