import { createAccretionDisk } from "./accretion";
import { toggleMotion, watchMotion } from "./motion";
import { createSceneLoader } from "./sceneLoader";
import { createStarField } from "./starField";

export function setupScenes(hero: HTMLElement) {
  const scenes = [...hero.querySelectorAll<HTMLElement>("[data-scene]")];
  const current = hero.querySelector<HTMLElement>(".current")!;
  const status = hero.querySelector<HTMLElement>("#scene-status")!;
  const switcher = hero.querySelector<HTMLElement>(".switcher")!;
  const motion = hero.querySelector<HTMLButtonElement>("#motion")!;
  const label = motion.querySelector<HTMLElement>("#motion-state")!;
  const canvas = hero.querySelector<HTMLCanvasElement>("#starlight")!;
  scenes[0].append(canvas);
  const stars = createStarField(canvas);
  const disk = hero.querySelector<HTMLCanvasElement>("#accretion")!;
  const drawDisk = createAccretionDisk(disk);
  let active = 0, warp = 0;
  let moving = false, visible = false;
  let width = hero.clientWidth, height = hero.clientHeight;

  const move = createSceneLoader(scenes.length, async index => {
    const scene = scenes[index];
    const source = scene.querySelector("source")!;
    const background = scene.querySelector<HTMLImageElement>(".environment img")!;
    if (!source.srcset || (background.complete && !background.naturalWidth)) {
      source.srcset = source.dataset.srcset!;
    }
    const images = [...scene.querySelectorAll("img")];
    for (const image of images) {
      if (!image.src || (image.complete && !image.naturalWidth)) image.src = image.dataset.src!;
    }
    await Promise.all(images.map(image => image.decode()));
  });

  async function showScene(step: number) {
    let next: number | undefined;
    switcher.setAttribute("aria-busy", "true");
    status.classList.add("sr-only");
    try {
      next = await move(step);
    } catch {
      status.textContent = "Could not load scene. Try again.";
      status.classList.remove("sr-only");
      switcher.removeAttribute("aria-busy");
      return;
    }
    if (next === undefined) return;
    switcher.removeAttribute("aria-busy");
    const scene = scenes[next];
    status.textContent = scene.dataset.scene!;
    if (next === active) return;
    scenes[active].classList.remove("active");
    scene.classList.add("active");
    scene.append(canvas);
    active = next;
    current.textContent = String(next + 1).padStart(2, "0");
    warp = moving ? 1 : 0;
  }

  switcher.querySelectorAll<HTMLButtonElement>("[data-step]").forEach(button => {
    button.addEventListener("click", () => showScene(Number(button.dataset.step)));
  });
  switcher.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      showScene(event.key === "ArrowRight" ? 1 : -1);
    }
  });

  // Separate layers respond to camera movement at different depths. Dragging
  // the foreground adds a damped spring offset without hijacking scrolling.
  const pointer = { x: 0, y: 0 };
  let drag: { x: number; y: number; id: number } | undefined;
  let px = 0, py = 0, offsetX = 0, offsetY = 0, vx = 0, vy = 0;
  hero.addEventListener("pointermove", event => {
    if (!moving) return;
    if (drag?.id === event.pointerId) {
      const range = Math.min(130, width * .14);
      offsetX = range * Math.tanh((event.clientX - drag.x) / range);
      offsetY = range * Math.tanh((event.clientY - drag.y) / range);
    } else if (event.pointerType === "mouse") {
      pointer.x = event.clientX / width * 2 - 1;
      pointer.y = event.clientY / height * 2 - 1;
    }
  });
  hero.addEventListener("pointerleave", () => { pointer.x = pointer.y = 0; });
  hero.querySelectorAll<HTMLElement>(".figure").forEach(figure => {
    figure.addEventListener("pointerdown", event => {
      if (!moving || !event.isPrimary || event.button !== 0) return;
      drag = { x: event.clientX - offsetX, y: event.clientY - offsetY, id: event.pointerId };
      vx = vy = 0;
      figure.setPointerCapture(event.pointerId);
    });
    figure.addEventListener("lostpointercapture", () => { drag = undefined; });
  });

  let frame = 0, last = 0, time = 0;
  function animate(now: number) {
    const dt = Math.min((now - last) / 1000, .04);
    last = now;
    time += dt;
    const ease = 1 - Math.exp(-dt * 4.5);
    px += (pointer.x - px) * ease;
    py += (pointer.y - py) * ease;
    if (!drag) {
      vx -= (offsetX * 42 + vx * 7) * dt;
      vy -= (offsetY * 42 + vy * 7) * dt;
      offsetX += vx * dt;
      offsetY += vy * dt;
    }

    const scroll = Math.min(1, Math.max(0, window.scrollY / height));
    const bob = Math.sin(time * .86);
    const style = scenes[active].style;
    style.setProperty("--sky-x", `${px * -5}px`);
    style.setProperty("--sky-y", `${py * -4 + scroll * height * .08}px`);
    style.setProperty("--approach", String(1 + scroll * .14));
    style.setProperty("--drift-x", `${offsetX + px * 13 + Math.sin(time * .55) * 6 + width * scroll * .06}px`);
    style.setProperty("--drift-y", `${offsetY + py * 10 + bob * 9 - height * scroll * .12}px`);
    style.setProperty("--roll", `${offsetX * .09 + px * 1.45 + bob * 1.1 + scroll * 12}deg`);
    style.setProperty("--tension", String(1 - (offsetX + px * 13) / width * 1.55));

    warp = Math.max(0, warp - dt * 1.2);
    stars?.draw(time, dt, px, py, Math.sin(Math.PI * warp));
    if (scenes[active].contains(disk)) drawDisk(time);
    frame = requestAnimationFrame(animate);
  }

  function playback() {
    cancelAnimationFrame(frame);
    if (!document.hidden && moving && visible) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  new ResizeObserver(() => {
    width = hero.clientWidth;
    height = hero.clientHeight;
    stars?.resize();
  }).observe(hero);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    playback();
  }).observe(hero);
  document.addEventListener("visibilitychange", playback);
  motion.addEventListener("click", toggleMotion);
  watchMotion(enabled => {
    moving = enabled;
    motion.setAttribute("aria-pressed", String(enabled));
    label.textContent = enabled ? "on" : "off";
    if (!moving) {
      drag = undefined;
      warp = offsetX = offsetY = vx = vy = px = py = 0;
      scenes.forEach(scene => scene.removeAttribute("style"));
      stars?.resize();
    }
    playback();
  });
}
