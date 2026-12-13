import type { Frame } from "./stage";

// Everything is generated locally. No audio context exists until the visitor
// explicitly turns sound on.
function synthesizer() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);

  // A quiet open fifth with a slow beating pair of voices above it.
  const pitches = [73.416, 110, 146.832, 220, 293.664, 294.1];
  const voices = pitches.map((hz, i) => {
    const voice = context.createOscillator();
    voice.frequency.value = hz;
    const envelope = context.createGain();
    envelope.gain.value = 0.027 / (1 + i * 0.53);
    const tremolo = context.createOscillator();
    tremolo.frequency.value = 0.038 + 0.026 * i;
    const wobble = context.createGain();
    wobble.gain.value = envelope.gain.value * 0.72;
    tremolo.connect(wobble).connect(envelope.gain);
    voice.connect(envelope).connect(master);
    tremolo.start();
    voice.start();
    return voice;
  });

  // Air rush is a filtered, looping noise source. The camera sets its
  // brightness and volume, including during a manually reversed flight.
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const wind = context.createBufferSource();
  wind.buffer = buffer;
  wind.loop = true;
  const air = context.createBiquadFilter();
  air.type = "bandpass";
  air.Q.value = 0.59;
  const intake = context.createGain();
  intake.gain.value = 0;
  wind.connect(air).connect(intake).connect(master);
  wind.start();

  function note(hz: number, delay: number, length: number, volume = 0.061, glide = 1) {
    const t = context.currentTime + delay;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.setValueAtTime(hz, t);
    tone.frequency.exponentialRampToValueAtTime(hz * glide, t + length * 0.59);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.019);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    tone.connect(gain).connect(master);
    tone.start(t);
    tone.stop(t + length + 0.02);
  }
  function ping() {
    note(587.33, 0, 0.89);
    note(880, 0.093, 0.99, 0.035);
    note(987.77, 1.35, 0.81, 0.048);
    note(1174.66, 1.502, 1.16, 0.031);
  }
  function lift() {
    [293.66, 440, 554.37, 659.25, 880].forEach((hz, i) => note(hz, i * 0.099, 0.65, 0.036, 1.005));
  }
  function scan() {
    note(329.63, 0, 1.89, 0.029, 2.67);
    note(587.33, 1.84, 0.76, 0.038);
    note(880, 1.934, 1.04, 0.039);
  }
  function chirp() {
    note(440, 0, 0.38, 0.055, 1.5);
    note(659.25, 0.128, 0.5, 0.045, 1.333);
  }
  let lastP = 0,
    lastSpeed = -1,
    lastCue = -1;
  let lastTime = -1;
  let timeout = 0;
  return {
    enabled(value: boolean) {
      clearTimeout(timeout);
      if (value) context.resume().catch(() => {});
      master.gain.setTargetAtTime(value ? 0.77 : 0, context.currentTime, 0.067);
      if (!value) timeout = window.setTimeout(() => void context.suspend(), 420);
    },
    action(which: Element) {
      if (which.closest("#ping,#dish-target")) ping();
      else if (which.closest("#probe-target")) {
        note(739.99, 0, 0.32, 0.043, 1.33);
        note(987.77, 0.12, 0.52, 0.032);
        note(329.63, 1.54, 1.18, 0.039, 0.53);
      } else if (which.closest('[data-action="0"],#object-target') && lastP < 4.5) lift();
      else if (which.closest('[data-action="1"],#object-target')) scan();
      else if (which.closest("#pilot-target,#sound")) chirp();
      else if (which.closest("button,a")) note(659.25, 0, 0.23, 0.033);
    },
    update(f: Frame) {
      const { p, boost } = f;
      const now = context.currentTime;
      if (Math.abs(boost - lastSpeed) > 0.017) {
        air.frequency.setTargetAtTime(133 + 690 * boost, now, 0.13);
        intake.gain.setTargetAtTime(0.19 * boost, now, 0.105);
        voices[0].frequency.setTargetAtTime(73.416 + boost * 12, now, 0.13);
        lastSpeed = boost;
      }
      if (now - lastCue > 0.75 && Math.abs(lastP - p) < 0.4) {
        if (lastP < 3.5 && p >= 3.5) {
          note(110, 0, 1.85, 0.073, 4);
          note(440, 0.19, 1.22, 0.044);
          lastCue = now;
        }
        if (lastP < 5.96 && p >= 5.96) {
          note(146.83, 0, 0.45, 0.1, 0.42);
          note(440, 0.17, 1.26, 0.054);
          lastCue = now;
        }
      }
      const time = f.tour?.time ?? -1;
      if (time >= 0 && lastTime >= 0 && time - lastTime < 0.5) {
        if (lastTime < 31.6 && time >= 31.6) lift();
        if (lastTime < 41.44 && time >= 41.44) scan();
        if (lastTime < 52.5 && time >= 52.5) ping();
      }
      lastTime = time;
      lastP = p;
    },
  };
}

export function makeSoundscape(canvas: HTMLCanvasElement) {
  const button = document.querySelector<HTMLButtonElement>("#sound")!;
  const state = document.getElementById("sound-state")!;
  let audio: ReturnType<typeof synthesizer> | undefined;
  let enabled = false;
  let available = true;
  const audible = () => enabled && available && !document.hidden;
  if (!window.AudioContext) button.hidden = true;
  button.addEventListener("click", () => {
    try {
      audio ??= synthesizer();
      enabled = !enabled;
      state.textContent = enabled ? "on" : "off";
      button.setAttribute("aria-pressed", String(enabled));
      button.setAttribute("aria-label", "Sound " + state.textContent);
      audio.enabled(audible());
    } catch {
      button.hidden = true;
    }
  });
  function sync() {
    audio?.enabled(audible());
  }
  document.addEventListener("visibilitychange", sync);
  canvas.addEventListener("webglcontextlost", () => {
    available = false;
    sync();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    available = true;
    sync();
  });
  document.addEventListener("click", (e) => {
    if (audible()) audio?.action(e.target as Element);
  });
  return (f: Frame) => {
    if (audible()) audio?.update(f);
  };
}
