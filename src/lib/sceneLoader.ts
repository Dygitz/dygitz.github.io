// Each click advances from the last request, even if its images are still
// downloading. Only the newest request may replace the visible scene.
export function createSceneLoader(count: number, prepare: (index: number) => Promise<void>) {
  let current = 0;
  let requested = 0;
  let sequence = 0;

  return async (step: number) => {
    const request = ++sequence;
    const index = (requested + step + count) % count;
    requested = index;
    try {
      if (index !== current) await prepare(index);
    } catch (error) {
      if (request !== sequence) return;
      requested = current;
      throw error;
    }
    if (request !== sequence) return;
    current = index;
    return index;
  };
}
