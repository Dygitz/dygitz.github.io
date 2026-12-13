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
import { releaseFrame, saveFrame } from "./reload";
import { chapters, locations, measureCamera, measurePath, readPath, type Place } from "./route";
import { makeMusic } from "./music";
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

// The browser can restore scroll a second time just after the load event.
// Starting TextureLoader earlier would hold that event open for the map.
async function waitForLayout() {
  if (document.readyState !== "complete") {
    await new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
  }
  await document.fonts.ready;
  await new Promise(requestAnimationFrame);
}

export async function boot() {
  const canvas = document.querySelector<HTMLCanvasElement>("#space")!;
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
  function clearPosition() {
    document.getElementById("last-frame")?.remove();
    root.classList.remove("resuming");
    for (const element of document.querySelectorAll<HTMLElement>(
      ".launch,.contact-copy,#experience .work",
    )) {
      element.removeAttribute("style");
      element.classList.remove("approaching", "departed");
    }
  }
  function showStill() {
    navigationState.stop();
    clearPosition();
    switchLayout(true);
    root.classList.remove("preparing");
  }
  try {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      // Restore directly into the shorter document on a still-only visit.
      clearPosition();
      root.classList.add("simple");
      await waitForLayout();
      root.classList.remove("preparing");
      return;
    }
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
  const kit = { paint: enamel(), light: makeGlow() };
  const stage = new Stage(kit);
  const canvas = renderer.domElement;
  const aboutTitle = document.getElementById("about-title")!;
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
    aboutTitleY = 0,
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
    aboutTitleY = aboutTitle.getBoundingClientRect().top + scrollY;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    aspect = width / height;
    stage.resize(aspect);
  }
  function positionCopy(p: number, moving: boolean) {
    const phone = aspect <= 1;
    work.style.opacity = String(!moving || phone ? 1 : 1 - smooth(3.285, 3.397, p));
    if (phone)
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
  }

  // Keep the text in its final position even if the reader scrolls while
  // WebGL loads. The render loop takes over with the same parallax math.
  function position(event?: Event) {
    const still = document.getElementById("last-frame");
    if (still) {
      if (event?.type === "resize" || scrollY !== Number(still.dataset.scroll)) still.remove();
      else time = Number(still.dataset.time);
    }
    measure();
    positionCopy(readPath(scrollY, stops), root.dataset.motion === "on");
  }
  await waitForLayout();
  const loading = new AbortController();
  window.addEventListener("scroll", position, { passive: true, signal: loading.signal });
  window.addEventListener("resize", position, { signal: loading.signal });
  position();
  root.classList.remove("preparing");
  const loader = new TextureLoader();
  const [noise, map] = await Promise.all([
    loader.loadAsync("/flight/noise.webp"),
    loader.loadAsync("/flight/earth-data.webp"),
  ]).finally(() => loading.abort());
  const sky = makeSky(noise, renderer.domElement);
  const surface = makeSurface(renderer);
  const music = makeMusic(renderer.domElement);
  document.querySelector<HTMLElement>(".tools")!.inert = false;
  const earth = makeGlobe(map, kit);
  const probe = makeProbe(stage);
  const path = makeFlightPath(stage);
  const corridor = makeCorridor(stage, noise);
  const getProjects = prepare(() => makeProjects(stage, invalidate), 1150);
  const getLanding = prepare(() => makeLanding(stage), 1850);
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

  function draw(now: number, snapshot = false) {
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
    const opening = !root.classList.contains("flying");
    progress = tour || !moving || opening ? target : damp(progress, target, 18, dt);
    if (Math.abs(progress - target) < 0.0001) progress = target;
    speed = opening ? 0 : damp(speed, clamp((Math.abs(progress - lastProgress) / dt) * 1.2), 6, dt);
    lastProgress = progress;
    const p = progress;
    const rig = measureCamera(p);
    point = job(p, height);
    const f: Frame = {
      p,
      tour,
      aboutTitleY: aboutTitleY - scrollY,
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
    music(f);
    stage.fly(f);
    const satellite = probe(f);
    const sun = earth.prepare(f, satellite);
    path.update(f, getProjects(p > 3.2)?.(f));
    corridor(f);
    getLanding(p > 5)?.(f);
    positionCopy(p, moving);
    surface.begin(width, height, now, elapsed, speed > 0.115, moving);
    sky(renderer, f, sun);
    earth.draw(renderer);
    renderer.clearDepth();
    renderer.render(stage.world, stage.camera);
    surface.present();
    if (opening) {
      root.classList.remove("simple", "resuming");
      root.classList.add("flying");
      releaseFrame(canvas);
      resize();
    }
    if (moving && !snapshot) invalidate();
  }
  canvas.addEventListener("webglcontextrestored", () => {
    switchLayout(false);
    resize();
  });
  window.addEventListener("pagehide", (event) => {
    if (event.persisted || document.hidden || !root.classList.contains("flying")) return;
    // Draw once for readback without preserving a GPU buffer on every frame.
    draw(previous, true);
    saveFrame(canvas, time);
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
