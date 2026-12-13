import type { Frame } from "./stage";
import { track } from "./route";

// Two stems of the same 32-bar score share a sample clock. The
// keys and strings carry the melody. The sequencer and drums come forward
// through the gate and fall away during the final approach.
export function rhythmLevel(p: number) {
  return track(
    [
      [0, 0.19],
      [0.5, 0.55],
      [1, 0.27],
      [2, 0.55],
      [3, 0.75],
      [3.5, 1],
      [4, 0.64],
      [5, 0.78],
      [5.42, 0.9],
      [5.95, 0],
    ],
    p,
  );
}

async function decode(context: AudioContext, url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load the score");
  return context.decodeAudioData(await response.arrayBuffer());
}

function score() {
  const context = new AudioContext();
  const rhythm = context.createGain();
  const master = context.createGain();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  analyser.minDecibels = -80;
  analyser.maxDecibels = -19;
  analyser.smoothingTimeConstant = 0.75;
  const spectrum = new Uint8Array(analyser.frequencyBinCount);
  const bands = [86, 172, 345, 689, 1378, 2756].map((hz) =>
    Math.max(1, Math.round((hz * analyser.fftSize) / context.sampleRate)),
  );
  rhythm.connect(master);
  master.gain.value = 0;
  master.connect(analyser).connect(context.destination);
  let timer = 0;
  let last = -1;
  let playing = false;
  let ready = false;

  async function start() {
    const [theme, pulse] = await Promise.all([
      decode(context, "/flight/orbit.mp3"),
      decode(context, "/flight/pulse.mp3"),
    ]);
    const when = context.currentTime + 0.04;
    // Start the fade after decoding. On a slow connection a gain ramp
    // scheduled at click time would have finished before the first note.
    master.gain.setTargetAtTime(playing ? 1 : 0, context.currentTime, 0.1);
    ready = true;
    for (const buffer of [theme, pulse]) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(buffer === theme ? master : rhythm);
      source.start(when);
    }
  }

  return {
    start,
    close() {
      clearTimeout(timer);
      void context.close();
    },
    fade(on: boolean) {
      clearTimeout(timer);
      playing = on;
      if (ready) master.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, on ? 0.12 : 0.043);
      if (on) return context.resume();
      if (document.hidden) return context.suspend();
      timer = window.setTimeout(() => void context.suspend(), 340);
    },
    mix(p: number) {
      const level = rhythmLevel(p);
      if (Math.abs(level - last) < 0.002) return;
      rhythm.gain.setTargetAtTime(level, context.currentTime, last < 0 ? 0.01 : 0.52);
      last = level;
    },
    meter(bars: HTMLElement[]) {
      analyser.getByteFrequencyData(spectrum);
      bars.forEach((bar, i) => {
        const bin = bands[i];
        const strength = Math.max(spectrum[bin], spectrum[bin + 1], spectrum[bin - 1]) / 255;
        bar.style.height = Math.round(4 + 16 * strength * strength) + "px";
      });
    },
  };
}

export function makeMusic(canvas: HTMLCanvasElement) {
  const button = document.querySelector<HTMLButtonElement>("#music")!;
  const bars = [...button.querySelectorAll("i")];
  const state = document.getElementById("music-state")!;
  let audio: ReturnType<typeof score> | undefined;
  let enabled = false;
  let available = true;
  let progress = 0;
  let meteredAt = -1;
  const audible = () => enabled && available && !document.hidden;
  if (!window.AudioContext) button.hidden = true;

  function sync() {
    state.textContent = enabled ? "on" : "off";
    button.setAttribute("aria-pressed", String(enabled));
    button.setAttribute("aria-label", "Music " + state.textContent);
    button.title = enabled ? "Pause music" : "Play music";
    if (!audible()) bars.forEach((bar) => (bar.style.height = ""));
    audio?.fade(audible())?.catch(unavailable);
  }
  function unavailable() {
    audio?.close();
    audio = undefined;
    enabled = false;
    button.removeAttribute("aria-busy");
    sync();
    button.title = "Music unavailable. Try again";
    button.setAttribute("aria-label", button.title);
  }
  button.addEventListener("click", async () => {
    try {
      // No sound files or audio graph until a visitor opts in. Resume in the
      // user gesture, before waiting for the network, including on iOS.
      const first = !audio;
      audio ??= score();
      enabled = !enabled;
      audio.mix(progress);
      sync();
      if (first) {
        button.setAttribute("aria-busy", "true");
        await audio.start();
        button.removeAttribute("aria-busy");
      }
    } catch {
      unavailable();
    }
  });
  document.addEventListener("visibilitychange", sync);
  canvas.addEventListener("webglcontextlost", () => {
    available = false;
    sync();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    available = true;
    sync();
  });
  return ({ p, moving, time }: Frame) => {
    progress = p;
    if (!audio || !audible()) return;
    audio.mix(p);
    if (moving && time - meteredAt > 0.05) {
      audio.meter(bars);
      meteredAt = time;
    }
  };
}
