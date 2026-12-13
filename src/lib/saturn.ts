import fragmentSource from "./saturn.frag.glsl?raw";
import { watchMotion } from "./motion";

// A single full-screen triangle. Each fragment traces a ray against the
// spheres and the ring plane, so there are no meshes or 3D runtime to load.
const vertexSource = `#version 300 es
out vec2 position;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  position = p * 1.46;
  gl_Position = vec4(p, 0., 1.);
}`;

function createRenderer(canvas: HTMLCanvasElement, texture: HTMLImageElement) {
  const gl = canvas.getContext("webgl2", { depth: false, antialias: false });
  if (!gl) return;

  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }

  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);

  const axis = gl.getUniformLocation(program, "axis");
  const inclination = gl.getUniformLocation(program, "inclination");
  const spin = gl.getUniformLocation(program, "spin");
  const orbit = gl.getUniformLocation(program, "orbit");

  return (size: number, roll: number, tilt: number, rotation: number, phase: number) => {
    if (canvas.width !== size) {
      canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
    }
    gl.uniform2f(axis, Math.cos(roll), Math.sin(roll));
    gl.uniform1f(inclination, tilt);
    gl.uniform1f(spin, rotation);
    gl.uniform1f(orbit, phase);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

export function setupSaturn(canvas: HTMLCanvasElement) {
  const planet = canvas.parentElement!;
  let draw: ReturnType<typeof createRenderer>;
  let enabled = false, visible = false, loading = false;
  let time = 0, width = 0, frame = 0, last = 0;
  let spin = 0, velocity = 0, tilt = 0, targetTilt = 0;
  let drag: { id: number; x: number; time: number } | undefined;

  function animate(now: number) {
    frame = requestAnimationFrame(animate);
    if (!drag && now - last < 1000 / 32) return;
    const dt = Math.min((now - last) / 1000, .08);
    last = now;
    time += dt;
    if (!drag) {
      spin += velocity * dt;
      velocity *= Math.exp(-3 * dt);
    }
    tilt += (targetTilt - tilt) * (1 - Math.exp(-dt * 6));
    const center = canvas.getBoundingClientRect().top + width / 2;
    const scroll = Math.max(-1, Math.min(1, center / innerHeight - .5));
    const size = Math.min(1152, Math.round(width * Math.min(devicePixelRatio, 2)));
    draw!(size, .674 + scroll * .16, .143 + scroll * .045 + tilt, spin - time * .006, 1.58 - time * .055 + spin * 2);
    canvas.classList.add("live");
  }

  function playback() {
    cancelAnimationFrame(frame);
    if (!enabled || !draw) canvas.classList.remove("live");
    if (!visible || document.hidden || !enabled) return;
    if (!draw && !loading) {
      loading = true;
      const map = new Image();
      map.src = "/orbit/gas-giant.webp";
      map.decode().then(() => {
        draw = createRenderer(canvas, map);
        playback();
      }).catch(() => { /* Keep the illustrated planet. */ });
    }
    if (draw) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, time: event.timeStamp };
    velocity = 0;
  });
  canvas.addEventListener("pointermove", event => {
    targetTilt = Math.max(-.08, Math.min(.08, (.5 - event.offsetY / width) * .15));
    if (drag?.id !== event.pointerId) return;
    const delta = (drag.x - event.clientX) / width * .64;
    velocity = Math.max(-.65, Math.min(.65, delta * 1000 / Math.max(8, event.timeStamp - drag.time)));
    spin += delta;
    drag.x = event.clientX;
    drag.time = event.timeStamp;
  });
  canvas.addEventListener("lostpointercapture", () => { drag = undefined; });
  canvas.addEventListener("pointerleave", () => { targetTilt = 0; });
  canvas.addEventListener("webglcontextlost", () => {
    draw = undefined;
    playback();
  });

  new ResizeObserver(() => { width = canvas.clientWidth; }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio > .02;
    playback();
  }, { threshold: .02 }).observe(planet);
  document.addEventListener("visibilitychange", playback);
  watchMotion(motion => {
    enabled = motion;
    playback();
  });
}
