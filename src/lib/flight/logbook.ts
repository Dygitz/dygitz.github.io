import { locate, locations, type Place } from "./route";

// Keyboard, pointer, and natural scroll all steer the same waypoint.
export function makeLogbook(invalidate: () => void) {
  const rows = [...document.querySelectorAll<HTMLButtonElement>(".role")];
  let index = -1,
    chosen = -1,
    lastY = 0;
  let point = locations.Waterloo;
  document.addEventListener("visit-job", (event) => {
    const detail = (event as CustomEvent<{ index: number; point: Place }>).detail;
    chosen = detail.index;
    lastY = scrollY;
    invalidate();
  });
  return (p: number, height: number) => {
    let next = -1;
    if (p > 1.49 && p < 3.45) {
      if (chosen >= 0 && Math.abs(scrollY - lastY) > height * 0.15) chosen = -1;
      if (chosen >= 0) next = chosen;
      else {
        const fraction = Math.min(1, Math.max(0, p - 2));
        next = Math.round(fraction * (rows.length - 1));
      }
    } else chosen = -1;
    if (next !== index) {
      rows[index]?.classList.remove("tracked");
      rows[next]?.classList.add("tracked");
      index = next;
      point = index === -1 ? locations.Waterloo : locate(rows[next].dataset.site);
    }
    return point;
  };
}
