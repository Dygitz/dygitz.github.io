import { track, type Keys } from "./route";

// Seconds along the optional guided flight. Keeping the model actions on the
// same clock as the camera makes seeking and flying backwards deterministic.
export const stopsInTime = [4, 15, 31, 41, 52] as const;
export const duration = 55.4;
const shots: Keys = [
  [0, 0],
  [0.58, 0.088],
  [1.64, 0.425],
  [2.34, 0.667],
  [4, 1],
  [11.7, 1],
  [13.45, 1.56],
  [15, 2],
  [16, 2.025],
  [25.2, 2.98],
  [26, 3],
  [27.5, 3.238],
  [28.74, 3.591],
  [29.78, 3.826],
  [31, 4],
  [37.3, 4],
  [39.41, 4.618],
  [41, 5],
  [48, 5],
  [49.67, 5.588],
  [50.82, 5.824],
  [51.69, 5.975],
  [52, 6],
  [duration, 6],
];

export function sampleJourney(time: number) {
  return {
    time,
    progress: track(shots, time),
    lift: track(
      [
        [31.5, 0],
        [33.65, 1],
        [35.6, 1],
        [37.43, 0],
      ],
      time,
    ),
    scan: track(
      [
        [41.4, 0],
        [44.68, 1],
        [47.93, 1],
        [49.1, 0],
      ],
      time,
    ),
    signal: Math.max(0, Math.min(1, (time - 52.49) / 2.65)),
    salute: track(
      [
        [0, 0],
        [0.57, 1],
        [1.22, 0],
        [51.86, 0],
        [52.45, 1],
        [54.44, 1],
        [55.17, 0],
      ],
      time,
    ),
  };
}

export type Journey = ReturnType<typeof sampleJourney>;

export function scrollPosition(p: number, stops: number[]) {
  const i = Math.floor(p);
  if (i < 0) return stops[0];
  if (i >= stops.length - 1) return stops.at(-1)!;
  return stops[i] + (stops[i + 1] - stops[i]) * (p - i);
}
