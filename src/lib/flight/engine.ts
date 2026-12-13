import { TextureLoader, WebGLRenderer } from "three";
import { toggleMotion, watchMotion } from "../motion";
import { makeCorridor } from "./corridor";
import { makeProjects } from "./projects";
import { makeProbe } from "./probe";
import { makeLanding } from "./landing";
import { makeLogbook } from "./logbook";
import { makeFlightPath } from "./flightPath";
import { makeGlobe } from "./globe";
import { clamp, damp, enamel, makeGlow, smooth } from "./geometry";
import { handleDrag, navigation } from "./controls";
import { scrollPosition } from "./journey";
import { chapters, locations, measureCamera, measurePath, readPath, type Place } from "./route";
import { makeSoundscape } from "./soundscape";
import { makeSurface } from "./surface";
import { makeSky } from "./sky";
import { Stage, type Frame } from "./stage";

const root = document.documentElement;
const button = (id: string) => document.getElementById(id) as HTMLButtonElement;

// The still layout omits the space reserved for flying between sections.
// Preserve the reader's place even if they scroll while the GPU is offline.
function switchLayout(still: boolean) {
  const positions = () =>
    chapters.map((id) => document.getElementById(id)!.getBoundingClientRect().top + scrollY);
  const at = readPath(scrollY, positions());
  if (still) root.classList.remove("flying");
  root.classList.toggle("simple", still);
  window.scrollTo(0, scrollPosition(at, positions()));
}

export async function boot() {
  let moving = false;
  const navigationState = navigation(() => moving && root.classList.contains("flying"));
  button("motion").addEventListener("click", toggleMotion);
  watchMotion((value) => {
    moving = value;
    if (!value) navigationState.stop();
    button("motion").setAttribute("aria-pressed", String(value));
    button("pilot-target").setAttribute(
      "aria-label",
      value ? "Make the robot do a flip" : "Change the robot’s expression",
    );
    button("motion").title = value ? "Pause motion" : "Resume motion";
  });
  const canvas = document.querySelector<HTMLCanvasElement>("#space")!;
  function showStill() {
    navigationState.stop();
    switchLayout(true);
    for (const element of document.querySelectorAll<HTMLElement>(
      ".launch,.contact-copy,#experience .work",
    )) {
      element.removeAttribute("style");
      element.classList.remove("approaching", "departed");
    }
  }
  try {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) return showStill();
    canvas.addEventListener("webglcontextlost", showStill);
    const renderer = new WebGLRenderer({ canvas, context: gl, antialias: false, alpha: false });
    renderer.autoClear = false;
    await initialise(renderer, navigationState);
  } catch (error) {
    showStill();
    console.warn("The 3D flight is unavailable. Using still frames.", error);
  }
}

// Start the distant scenery after the opening frame. A deep link can demand
// an object immediately, even if its idle callback has not run yet.
function prepare<T>(factory: () => T, timeout: number) {
  let value: T | undefined;
  const get = () => (value ??= factory());
  if ("requestIdleCallback" in window) window.requestIdleCallback(get, { timeout });
  else setTimeout(get, timeout);
  return (needed: boolean) => (needed ? get() : value);
}

async function initialise(renderer: WebGLRenderer, navigationState: ReturnType<typeof navigation>) {
  const loader = new TextureLoader();
  const [noise, map] = await Promise.all(
    ["/flight/noise.webp", "/flight/earth-data.webp"].map((url) => loader.loadAsync(url)),
  );
  const kit = { paint: enamel(), light: makeGlow() };
  const stage = new Stage(kit);
  const sky = makeSky(noise, renderer.domElement);
  const surface = makeSurface(renderer);
  const sound = makeSoundscape(renderer.domElement);
  const earth = makeGlobe(map, kit);
  const probe = makeProbe(stage);
  const path = makeFlightPath(stage);
  const corridor = makeCorridor(stage, noise);
  const canvas = renderer.domElement;
  const contact = document.querySelector<HTMLElement>(".contact-copy")!;
  const work = document.querySelector<HTMLElement>("#experience .work")!;
  let time = 0,
    previous = 0,
    token = 0,
    pointerX = 0,
    pointerY = 0;
  let x = 0,
    y = 0,
    moving = true,
    resized = true;
  let width = 0,
    height = 0,
    aspect = 1,
    stops: number[] = [];
  let point: Place = locations.Waterloo;
  let lastProgress = 0,
    progress = 0,
    speed = 0;
  const launch = document.querySelector<HTMLElement>(".launch")!;
  document.addEventListener("focusin", (event) => {
    // Offscreen anchors must still be reachable in normal tab order.
    const focus = event.target as Element;
    if (!focus.matches(":focus-visible")) return;
    if (launch.contains(focus) && progress > 0.32) window.scrollTo(0, 0);
    if (contact.contains(focus) && progress < 5.9) window.scrollTo(0, stops[6]);
  });
  function invalidate() {
    if (!token && !document.hidden) token = requestAnimationFrame(draw);
  }
  const resize = () => {
    resized = true;
    invalidate();
  };
  function measure() {
    resized = false;
    stops = measurePath(window.innerHeight);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    aspect = width / height;
    stage.resize(aspect);
  }
  const getProjects = prepare(() => makeProjects(stage, invalidate), 1150);
  const getLanding = prepare(() => makeLanding(stage, invalidate), 1850);
  const job = makeLogbook(invalidate);
  const touch = () => root.classList.add("touched");
  handleDrag(
    button("pilot-target"),
    {
      start() {
        path.grab();
        touch();
      },
      move: path.roll,
      end: path.release,
      tap() {
        path.celebrate(moving);
      },
    },
    invalidate,
  );
  handleDrag(
    button("globe-target"),
    {
      start: earth.grab,
      move(dx, dy, dt) {
        earth.spin(dx, dy, dt, height);
      },
      end: earth.release,
      tap: earth.home,
    },
    invalidate,
  );

  function draw(now: number) {
    token = 0;
    if (document.hidden || renderer.getContext().isContextLost()) return;
    if (resized) measure();
    const elapsed = previous ? now - previous : 16;
    const dt = clamp(elapsed / 1000, 0.001, 0.11);
    previous = now;
    time += moving ? dt : 0;
    x = damp(x, pointerX, 4.8, dt);
    y = damp(y, pointerY, 4.8, dt);
    const tour = navigationState.current();
    const target = tour?.progress ?? readPath(window.scrollY, stops);
    progress =
      tour || !moving || !root.classList.contains("flying")
        ? target
        : damp(progress, target, 18, dt);
    if (Math.abs(progress - target) < 0.0001) progress = target;
    speed = damp(speed, clamp((Math.abs(progress - lastProgress) / dt) * 1.2), 6, dt);
    lastProgress = progress;
    const p = progress;
    const rig = measureCamera(p);
    point = job(p, height);
    const f: Frame = {
      p,
      tour,
      workTop: (stops[2] - scrollY) / height,
      aspect,
      width,
      height,
      phone: aspect <= 1,
      moving,
      time,
      dt,
      pointerX: moving ? x : 0,
      pointerY: moving ? y : 0,
      travel: rig.distance,
      roll: rig.roll,
      flight: rig.flight,
      point,
      boost: moving ? Math.min(1, rig.flight * (0.18 + speed) + speed * 0.4) : 0,
    };
    sound(f);
    stage.fly(f);
    const satellite = probe(f);
    const sun = earth.prepare(f, satellite);
    path.update(f, getProjects(p > 3.2)?.(f), satellite);
    corridor(f);
    getLanding(p > 5)?.(f, earth.layout);
    work.style.opacity = String(!moving || f.phone ? 1 : 1 - smooth(3.285, 3.397, p));
    if (f.phone)
      work.style.setProperty(
        "--flight-top",
        Math.max(0, scrollY - stops[2] - 0.035 * height) + "px",
      );
    else work.style.removeProperty("--flight-top");
    const arrival = smooth(5.65, 5.91, p);
    contact.style.setProperty(
      "--descent-y",
      -clamp(stops[6] - scrollY, 0, 0.35 * height) * 0.93 + "px",
    );
    contact.style.setProperty("--descent-a", arrival.toString());
    contact.classList.toggle("approaching", moving && p < 5.71);
    launch.classList.toggle("departed", moving && p > 0.475);
    launch.style.transform = moving
      ? "translateY(" + Math.min(window.scrollY, height) * 0.26 + "px)"
      : "";
    launch.style.opacity = String(moving ? clamp(1.52 - p * 3.1) : 1);
    surface.begin(width, height, now, elapsed, speed > 0.115, moving);
    sky(renderer, f, sun);
    earth.draw(renderer);
    renderer.clearDepth();
    renderer.render(stage.world, stage.camera);
    surface.present();
    if (!root.classList.contains("flying")) {
      root.classList.remove("simple");
      root.classList.add("flying");
      resize();
    }
    if (moving) invalidate();
  }
  canvas.addEventListener("webglcontextrestored", () => {
    switchLayout(false);
    resize();
  });
  new ResizeObserver(resize).observe(document.body);
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", invalidate, { passive: true });
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    pointerX = (e.clientX / width - 0.5) * 2;
    pointerY = (0.5 - e.clientY / height) * 2;
  });
  document.addEventListener("pointerleave", () => {
    pointerX = pointerY = 0;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(token);
      token = 0;
    } else invalidate();
  });
  watchMotion((enabled) => {
    moving = enabled;
    if (!moving) path.stop();
    invalidate();
  });
}
