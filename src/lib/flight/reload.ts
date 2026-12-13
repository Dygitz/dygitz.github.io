// Save only the 3D canvas, never the page, its text or any open dialogs.
// FlightDeck consumes this frame once, while parsing the next document.
export function saveFrame(canvas: HTMLCanvasElement, time: number) {
  try {
    const launch = document.querySelector<HTMLElement>(".launch")!;
    const work = document.querySelector<HTMLElement>("#experience .work")!;
    const contact = document.querySelector<HTMLElement>(".contact-copy")!;
    const frame = {
      width: innerWidth,
      height: innerHeight,
      scrollY,
      time,
      motion: document.documentElement.dataset.motion,
      // Keep the browser-rendered copy aligned with the scene between stops.
      rise: launch.getBoundingClientRect().top + scrollY,
      intro: Number(launch.style.opacity),
      clip: parseFloat(work.style.getPropertyValue("--flight-top")) || 0,
      work: Number(work.style.opacity),
      descent: parseFloat(contact.style.getPropertyValue("--descent-y")),
      arrival: Number(contact.style.getPropertyValue("--descent-a")),
      touched: document.documentElement.classList.contains("touched"),
      at: Date.now(),
      image: canvas.toDataURL("image/jpeg", 0.9),
    };
    sessionStorage.setItem("flight:frame", JSON.stringify(frame));
  } catch {
    // Storage can be unavailable or full. The live scene works without it.
  }
}

export async function releaseFrame(canvas: HTMLCanvasElement) {
  const still = document.getElementById("last-frame");
  if (!still) return;
  await Promise.allSettled(canvas.getAnimations().map((a) => a.finished));
  still.remove();
}
