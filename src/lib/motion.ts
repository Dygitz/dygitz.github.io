const preference = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;

function setMotion(enabled: boolean) {
  root.dataset.motion = enabled ? "on" : "off";
  document.dispatchEvent(new Event("motionchange"));
}

export function toggleMotion() {
  setMotion(root.dataset.motion !== "on");
}

export function watchMotion(callback: (enabled: boolean) => void) {
  const update = () => callback(root.dataset.motion === "on");
  document.addEventListener("motionchange", update);
  update();
  return () => document.removeEventListener("motionchange", update);
}

preference.addEventListener("change", () => setMotion(!preference.matches));
setMotion(!preference.matches);
