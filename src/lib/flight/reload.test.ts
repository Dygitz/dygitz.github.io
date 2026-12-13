import { afterEach, expect, it, vi } from "vitest";
import { releaseFrame, saveFrame } from "./reload";

afterEach(() => vi.unstubAllGlobals());

it("saves the scene clock and the actual parallax offset between stops", () => {
  const setItem = vi.fn();
  vi.stubGlobal("sessionStorage", { setItem });
  vi.stubGlobal("innerWidth", 390);
  vi.stubGlobal("innerHeight", 844);
  vi.stubGlobal("scrollY", 200);
  vi.stubGlobal("document", {
    documentElement: { dataset: { motion: "on" }, classList: { contains: () => false } },
    querySelector: () => ({
      getBoundingClientRect: () => ({ top: -148 }),
      style: { opacity: "1", getPropertyValue: () => "0" },
    }),
  });
  const canvas = { toDataURL: () => "data:image/jpeg;base64,AA==" } as HTMLCanvasElement;
  saveFrame(canvas, 12.4);
  const [key, value] = setItem.mock.calls[0];
  expect(key).toBe("flight:frame");
  expect(JSON.parse(value)).toMatchObject({
    width: 390,
    height: 844,
    scrollY: 200,
    rise: 52,
    time: 12.4,
    image: canvas.toDataURL(),
  });

  setItem.mockImplementation(() => {
    throw new DOMException("Storage full", "QuotaExceededError");
  });
  expect(() => saveFrame(canvas, 12.5)).not.toThrow();
});

it("keeps the old frame until the live canvas has appeared, even if a fade is interrupted", async () => {
  const remove = vi.fn();
  vi.stubGlobal("document", { getElementById: () => ({ remove }) });
  let finish!: () => void;
  const finished = new Promise<void>((resolve) => (finish = resolve));
  const canvas = {
    getAnimations: () => [{ finished }, { finished: Promise.reject(new Error("cancelled")) }],
  } as unknown as HTMLCanvasElement;

  const release = releaseFrame(canvas);
  expect(remove).not.toHaveBeenCalled();
  finish();
  await release;
  expect(remove).toHaveBeenCalledOnce();
});
