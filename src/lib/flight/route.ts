export const chapters = [
  "home",
  "about",
  "experience",
  "projects",
  "blindseer",
  "contact",
] as const;
export type Chapter = (typeof chapters)[number];
export type Place = { name: string; lat: number; lon: number };

const waterloo: Place = { name: "Waterloo, ON", lat: 43.47, lon: -80.54 };
const paoli: Place = { name: "Paoli, PA", lat: 40.04, lon: -75.48 };
const remote: Place = { name: "Remote", lat: 28, lon: -36 };

// One stop per job, including the two summers at Palturai. Remote work is
// shown on the orbital relay rather than inventing a terrestrial job location.
export const locations: Record<string, Place> = {
  "New York": { name: "New York, NY", lat: 40.71, lon: -74.01 },
  "San Francisco": { name: "San Francisco, CA", lat: 37.77, lon: -122.42 },
  Pittsburgh: { name: "Pittsburgh, PA", lat: 40.44, lon: -79.99 },
  Paoli: paoli,
  Waterloo: waterloo,
  Remote: remote,
};

export function locate(location = "") {
  return locations[location.split(",")[0]] ?? remote;
}

export function readPath(offset: number, stops: number[]) {
  if (offset <= stops[0]) return 0;
  for (let i = 1; i < stops.length; i++) {
    if (offset < stops[i]) return i - 1 + (offset - stops[i - 1]) / (stops[i] - stops[i - 1]);
  }
  return stops.length - 1;
}

export function measurePath(viewHeight: number) {
  const section = (id: Chapter) => document.getElementById(id)!;
  const top = (id: Chapter) => section(id).getBoundingClientRect().top + window.scrollY;
  const experience = top("experience");
  const end = Math.max(
    experience + viewHeight * 0.32,
    experience + section("experience").offsetHeight - viewHeight,
  );
  return [0, top("about"), experience, end, top("projects"), top("blindseer"), top("contact")];
}

// Each key is [scroll progress, value]. Curve segments use slope-limited
// Hermite interpolation so moving backwards follows exactly the same arc.
export type Keys = [number, number][];
export function track(keys: Keys, progress: number) {
  const n = keys.length - 1;
  if (progress <= keys[0][0]) return keys[0][1];
  if (progress >= keys[n][0]) return keys[n][1];
  const slope = (i: number) => {
    if (!i || i === n) return 0;
    const [x, y] = keys[i];
    const a = (y - keys[i - 1][1]) / (x - keys[i - 1][0]);
    const b = (keys[i + 1][1] - y) / (keys[i + 1][0] - x);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  let i = 0;
  while (keys[i + 1][0] < progress) i++;
  const [x, y] = keys[i];
  const [x1, y1] = keys[i + 1];
  const w = x1 - x,
    t = (progress - x) / w;
  return (
    y + (y1 - y) * t * t * (3 - 2 * t) + w * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
  );
}

// The pilot and pad share a final scale. Leave room for the contact links
// above and the footer below on narrow and short screens.
export function landingSize(aspect: number, height: number) {
  return Math.min(0.068, 0.137 * aspect, 0.054 + Math.max(0, height - 400) * 0.00007);
}

export function measureCamera(p: number) {
  return {
    distance: track(
      [
        [0, 0],
        [0.25, 1.6],
        [0.66, 11],
        [1, 14],
        [2, 16],
        [3, 20],
        [3.62, 46],
        [4, 53],
        [5, 67],
        [5.7, 89],
        [6, 94],
      ],
      p,
    ),
    roll: track(
      [
        [0, 0],
        [0.26, -0.12],
        [0.66, 0.21],
        [1, 0.02],
        [2, -0.1],
        [3, -0.22],
        [3.55, 0.3],
        [4, 0.04],
        [4.5, -0.18],
        [5, 0.07],
        [5.46, 0.21],
        [6, 0],
      ],
      p,
    ),
    flight: track(
      [
        [0, 0],
        [0.14, 0.25],
        [0.38, 1],
        [0.62, 1],
        [0.99, 0],
        [1.48, 0.31],
        [2, 0.05],
        [2.9, 0.16],
        [3.42, 1],
        [3.77, 1],
        [4, 0],
        [4.56, 0.82],
        [5, 0],
        [5.45, 1],
        [5.75, 0.75],
        [5.99, 0],
      ],
      p,
    ),
  };
}
