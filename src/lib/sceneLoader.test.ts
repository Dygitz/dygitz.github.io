import { describe, expect, it, vi } from "vitest";
import { createSceneLoader } from "./sceneLoader";

describe("space scene navigation", () => {
  it("wraps in both directions", async () => {
    const step = createSceneLoader(3, async () => {});
    expect(await step(-1)).toBe(2);
    expect(await step(1)).toBe(0);
  });

  it("ignores delayed artwork from a skipped scene", async () => {
    let finish!: () => void;
    const slow = new Promise<void>(resolve => { finish = resolve; });
    const step = createSceneLoader(3, index => index === 1 ? slow : Promise.resolve());
    const first = step(1);
    expect(await step(1)).toBe(2);
    finish();
    expect(await first).toBeUndefined();
  });

  it("can return to the visible scene while the next image loads", async () => {
    const prepare = vi.fn(async () => { throw new Error("offline"); });
    const step = createSceneLoader(3, prepare);
    const first = step(1);
    expect(await step(-1)).toBe(0);
    expect(await first).toBeUndefined();
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("retries from the last visible scene after a failed download", async () => {
    const prepare = vi.fn(async () => {});
    const step = createSceneLoader(3, prepare);
    await step(1);
    prepare.mockRejectedValueOnce(new Error("offline"));
    await expect(step(1)).rejects.toThrow("offline");
    expect(await step(1)).toBe(2);
  });
});
