import { gsap } from "gsap";
import { Vector3 } from "three";
import { makeStreet } from "./blindseer";
import type { Demonstration } from "./beam";
import { handleDrag } from "./controls";
import { makeCookd } from "./cookd";
import { clamp, damp, smooth } from "./geometry";
import { track } from "./route";
import { Spin } from "./spin";
import type { Stage, Frame } from "./stage";

export function makeProjects(stage: Stage, invalidate: () => void) {
  const actions = [...document.querySelectorAll<HTMLButtonElement>("button[data-action]")];
  const handle = document.querySelector<HTMLButtonElement>("#object-target")!;
  const noodle = makeCookd(stage.deck, stage.kit.paint);
  const street = makeStreet(stage.deck, stage.kit);
  const label = document.querySelector<HTMLElement>("#scan-label")!;
  label.querySelector("span")!.textContent = "Car at crossing";
  const pos = new Vector3();
  let active = -1;
  const views = actions.map((button) => ({
    button,
    phase: 0,
    on: false,
    guided: false,
    spin: new Spin(7, 4.3),
    tilt: 0,
  }));

  function describe(view: (typeof views)[number]) {
    view.button.setAttribute("aria-pressed", String(view.on));
    view.button.textContent = (view.on ? view.button.dataset.reset : view.button.dataset.play)!;
  }

  function settle(index: number) {
    const view = views[index];
    view.guided = false;
    const motion = document.documentElement.dataset.motion === "on";
    gsap.killTweensOf(view);
    const remaining = Math.abs(+view.on - view.phase);
    if (motion && remaining > 0) {
      gsap.to(view, {
        phase: +view.on,
        duration: (index === 0 ? 1.23 : 2.38) * Math.sqrt(remaining),
        ease: "power1.inOut",
        onUpdate: invalidate,
      });
    } else view.phase = +view.on;
  }

  function toggle(index: number) {
    const view = views[index];
    view.on = !view.on;
    describe(view);
    settle(index);
    invalidate();
  }
  actions.forEach((button, index) => button.addEventListener("click", () => toggle(index)));
  handleDrag(
    handle,
    {
      start() {
        views[active]?.spin.grab();
      },
      move(dx, dy, dt) {
        const view = views[active];
        if (!view?.spin.held) return;
        view.spin.turn((dx * 5) / handle.offsetWidth, dt);
        view.tilt = clamp(view.tilt + (dy / handle.offsetWidth) * 2, -0.24, 0.446);
      },
      end(momentum) {
        for (const view of views) if (view.spin.held) view.spin.release(momentum);
      },
      tap() {
        if (active >= 0) toggle(active);
      },
    },
    invalidate,
  );

  return (f: Frame) => {
    const { phone, aspect, time, p, height, moving, dt } = f;
    let demo: Demonstration | undefined;
    active = p > 3.74 && p < 4.28 ? 0 : p > 4.7 && p < 5.25 ? 1 : -1;
    handle.hidden = active < 0;
    for (const [index, view] of views.entries()) {
      if (f.tour) {
        if (!view.guided) {
          gsap.killTweensOf(view);
          view.spin.home();
        }
        view.guided = true;
        view.phase = index === 0 ? f.tour.lift : f.tour.scan;
        const on = view.phase >= 0.5;
        if (view.on !== on) {
          view.on = on;
          describe(view);
        }
      } else if (view.guided) {
        // A drag or exit can interrupt either action between its two poses.
        // Ease to the pose already indicated by the button.
        settle(index);
      }
      if (!moving && gsap.isTweening(view)) {
        gsap.killTweensOf(view);
        view.phase = +view.on;
      }
      view.spin.advance(dt, moving);
      if (!view.spin.held && moving) {
        view.tilt = damp(view.tilt, 0, 2.5, dt);
      }
    }
    function grip(index: number, x: number, y: number, r: number) {
      if (active !== index) return;
      const label = views[index].button.textContent!;
      handle.setAttribute("aria-label", label);
      handle.style.cssText =
        "left:" + x * 100 + "%;top:" + y * 100 + "%;width:" + r * height + "px";
    }
    noodle.root.visible = p > 3.44 && p < 4.626;
    if (noodle.root.visible) {
      const supply = smooth(3.5, 3.969, p) * (1 - smooth(4.058, 4.59, p));
      const x = track(
        [
          [3.44, 0.5],
          [3.955, phone ? 0.475 : 0.718],
          [4.11, phone ? 0.494 : 0.729],
          [4.626, phone ? 1.3 : 1.71],
        ],
        p,
      );
      const y =
        track(
          [
            [3.44, 0.533],
            [3.854, phone ? 0.42 : 0.619],
            [4, phone ? 0.313 : 0.551],
            [4.2, phone ? -0.021 : 0.298],
            [4.626, -0.493],
          ],
          p,
        ) +
        0.012 * Math.sin(time * 1.328);
      const size = phone ? Math.min(0.101, aspect * 0.208) : Math.min(0.184, aspect * 0.121);
      const scale = smooth(3.44, 3.966, p) * (1 + smooth(4, 4.59, p) * 0.7);
      const item = views[0];
      stage.place(noodle.root, x, y, Math.max(0.0001, size * scale), 20 - 11 * supply);
      noodle.update(
        time,
        supply,
        item.phase,
        item.spin.angle + f.pointerX * 0.14,
        item.tilt - f.pointerY * 0.058,
      );
      grip(0, x, y, size * 3.06);
      if (active === 0) demo = { kind: "lift", amount: item.phase * supply, target: noodle.sticks };
    }
    street.root.visible = p > 4.35 && p < 5.61;
    label.hidden = true;
    if (street.root.visible) {
      const item = views[1];
      const supply = smooth(4.345, 4.947, p) * (1 - smooth(5.17, 5.64, p));
      const size = phone ? Math.min(0.078, aspect * 0.156) : Math.min(0.149, aspect * 0.092);
      const scale = smooth(4.348, 4.97, p) * (1 + smooth(5.08, 5.61, p) * 0.84);
      const x = track(
        [
          [4.35, 0.15],
          [4.97, phone ? 0.49 : 0.267],
          [5.15, phone ? 0.46 : 0.247],
          [5.61, -0.97],
        ],
        p,
      );
      const y =
        track(
          [
            [4.35, 0.914],
            [4.97, phone ? 0.331 : 0.523],
            [5.2, phone ? -0.046 : 0.212],
            [5.61, -0.423],
          ],
          p,
        ) +
        0.012 * Math.sin(time * 1.25);
      stage.place(street.root, x, y, size * scale, 17 - supply * 9);
      street.update(
        time,
        supply,
        item.phase,
        item.spin.angle + f.pointerX * 0.15,
        item.tilt - f.pointerY * 0.094,
      );
      grip(1, x, y, size * 4.49);
      if (active === 1 && item.phase > 0.36) {
        street.roof.getWorldPosition(pos);
        pos.project(stage.camera);
        if (pos.x > -0.9 && pos.x < 0.9 && pos.y > -0.77 && pos.y < 0.65) {
          label.style.transform =
            "translate3d(" +
            ((pos.x + 1) / 2) * f.width +
            "px," +
            ((1 - pos.y) / 2) * height +
            "px,0)";
          label.hidden = false;
        }
      }
      if (active === 1) demo = { kind: "scan", amount: item.phase * supply, target: street.sweep };
    }
    return demo;
  };
}
