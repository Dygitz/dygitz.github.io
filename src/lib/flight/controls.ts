import { gsap } from "gsap";
import { measurePath } from "./route";
import { releaseMomentum } from "./spin";
import { duration, sampleJourney, scrollPosition, stopsInTime, type Journey } from "./journey";

type Drag = {
  start?(): void;
  move(x: number, y: number, dt: number): void;
  end?(momentum: number): void;
  tap(): void;
};

export function handleDrag(button: HTMLButtonElement, actions: Drag, invalidate: () => void) {
  let finger: { x: number; y: number; t: number; id: number; length: number } | undefined;
  let dragged = false;
  button.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    button.setPointerCapture(e.pointerId);
    finger = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, length: 0 };
    dragged = false;
    actions.start?.();
    invalidate();
  });
  button.addEventListener("pointermove", (e) => {
    if (finger?.id !== e.pointerId) return;
    const dx = e.clientX - finger.x,
      dy = e.clientY - finger.y;
    finger.length += Math.hypot(dx, dy);
    if (finger.length >= 5) {
      actions.move(dx, dy, Math.max(0.01, (e.timeStamp - finger.t) * 0.001));
      dragged = true;
      invalidate();
    }
    finger.x = e.clientX;
    finger.y = e.clientY;
    finger.t = e.timeStamp;
  });
  function release(e: PointerEvent) {
    if (e.pointerId !== finger?.id) return;
    const momentum =
      e.type === "pointerup" && dragged ? releaseMomentum(e.timeStamp - finger.t) : 0;
    finger = undefined;
    actions.end?.(momentum);
    invalidate();
  }
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
  button.addEventListener("click", (e) => {
    if (!e.detail || !dragged) actions.tap();
    invalidate();
  });
}

const control = (id: string) => document.getElementById(id) as HTMLButtonElement;

function focusAt(section: HTMLElement) {
  if (!section.hasAttribute("tabindex")) section.tabIndex = -1;
  section.focus({ preventScroll: true });
}

// Native scroll stays in charge. Clicking "Start flight" temporarily drives
// that same scroll position, so a wheel or touch gesture can take over anywhere.
export function navigation(enabled: () => boolean) {
  const deck = document.getElementById("playback")!;
  const scrubber = deck.querySelector<HTMLInputElement>("input")!;
  const play = control("play");
  const skip = control("skip");
  const close = control("exit-flight");
  const root = document.documentElement;
  const clock = { seconds: 0 };
  let tour: Journey | undefined;
  let tween: gsap.core.Tween | undefined;
  let guide: gsap.core.Tween | undefined;
  let stops: number[] = [];
  let seeking = false;
  let resumeOnRelease = false;

  function playback(playing: boolean) {
    // Seeking suppresses GSAP's completion callback. A release at the far
    // edge should land the flight just like playing through the last frame.
    if (playing && clock.seconds >= duration) {
      exit();
      return;
    }
    play.setAttribute("aria-label", playing ? "Pause flight" : "Resume flight");
    play.title = play.getAttribute("aria-label")!;
    play.classList.toggle("playing", playing);
    guide?.paused(!playing);
  }

  function stop() {
    tween?.kill();
    tween = undefined;
    if (!guide) return;
    guide.kill();
    guide = undefined;
    tour = undefined;
    seeking = false;
    deck.hidden = true;
    root.classList.remove("guided");
  }
  function exit() {
    stop();
    const sections = document.querySelectorAll<HTMLElement>(
      "#home,#about,#experience,#projects,#blindseer,#contact",
    );
    const current = [...sections].findLast(
      (item) => item.getBoundingClientRect().top <= innerHeight * 0.48,
    );
    if (current) focusAt(current);
  }
  function sync() {
    tour = sampleJourney(clock.seconds);
    if (!seeking) scrubber.value = clock.seconds.toFixed(2);
    scrubber.style.setProperty("--filled", (clock.seconds / duration) * 100 + "%");
    const time = Math.round(clock.seconds);
    if (scrubber.getAttribute("aria-valuetext") !== time + " seconds") {
      scrubber.setAttribute("aria-valuetext", time + " seconds");
    }
    window.scrollTo(0, scrollPosition(tour.progress, stops));
  }
  function measure() {
    stops = measurePath(innerHeight);
    if (guide) sync();
  }
  function fly() {
    stop();
    root.classList.add("guided");
    deck.hidden = false;
    clock.seconds = 0;
    measure();
    guide = gsap.to(clock, {
      seconds: duration,
      duration,
      ease: "none",
      onUpdate: sync,
      onComplete: exit,
    });
    sync();
    playback(true);
    play.focus({ preventScroll: true });
  }

  window.addEventListener("resize", () => {
    if (guide) measure();
  });
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("popstate", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && guide) playback(false);
  });
  window.addEventListener(
    "pointerdown",
    (event) => {
      const which = event.target as Element;
      if (which.closest("#playback,#sound")) return;
      stop();
    },
    { passive: true },
  );
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && guide) {
      exit();
      return;
    }
    const focused = e.target as Element;
    if (focused === scrubber) return;
    if (
      ["PageDown", "PageUp", "Home", "End", "ArrowUp", "ArrowDown", " "].includes(e.key) &&
      !(e.key === " " && focused.closest("button"))
    )
      stop();
  });
  document.addEventListener("focusin", (e) => {
    if (guide && (e.target as Element).closest("main")) stop();
  });

  play.addEventListener("click", () => {
    if (guide) playback(guide.paused());
  });
  close.addEventListener("click", exit);
  skip.addEventListener("click", () => {
    if (!guide) return;
    const jump = stopsInTime.find((time) => time > clock.seconds + 0.2);
    if (!jump) {
      exit();
      return;
    }
    guide.time(jump);
    sync();
  });
  scrubber.max = String(duration);
  scrubber.addEventListener("pointerdown", () => {
    if (!guide) return;
    seeking = true;
    resumeOnRelease = !guide.paused();
    playback(false);
  });
  function resume() {
    if (!seeking) return;
    seeking = false;
    if (guide && resumeOnRelease) playback(true);
  }
  window.addEventListener("pointerup", resume);
  window.addEventListener("pointercancel", resume);
  scrubber.addEventListener("input", () => {
    if (!guide) return;
    if (!seeking) playback(false);
    guide.time(+scrubber.value, true);
    sync();
  });
  document.addEventListener("click", (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (
      !link ||
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      !enabled()
    )
      return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    stop();
    if (link.classList.contains("primary") && root.classList.contains("flying")) {
      fly();
      return;
    }
    const top = target.getBoundingClientRect().top + scrollY;
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    const pos = { value: scrollY };
    tween = gsap.to(pos, {
      value: top,
      duration: Math.min(2.9, 0.9 + (Math.abs(top - scrollY) / innerHeight) * 0.29),
      ease: "power1.inOut",
      onUpdate() {
        window.scrollTo(0, pos.value);
      },
      onComplete() {
        focusAt(target);
      },
    });
  });
  return { stop, current: () => tour };
}
