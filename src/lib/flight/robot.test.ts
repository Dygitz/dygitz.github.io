import { Box3, CanvasTexture, Group, ShaderMaterial } from "three";
import { expect, it } from "vitest";
import { makePilot } from "./robot";

it("keeps the waving arm clear of the helmet throughout the greeting and landing", () => {
  const kit = { paint: new ShaderMaterial(), light: new CanvasTexture() };
  const pilot = makePilot(new Group(), kit, new Group());
  const arm = new Box3();
  const head = new Box3();
  // Measure along the diagonal between the ear and the raised forearm.
  // A gap along even one axis separates all the vertices of the two meshes.
  pilot.root.rotation.z = Math.atan(0.5);
  for (const landing of [0, 1]) {
    for (const [gazeX, gazeY] of [
      [0, 0],
      [0.4, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      for (let frame = 0; frame <= 60; frame++) {
        const time = frame / 15;
        pilot.update({
          time,
          dt: 1 / 15,
          gazeX,
          gazeY,
          landing,
          hand: 1,
          fly: 0,
          cheer: 0,
          lift: 0,
          scan: 0,
          thrust: 0,
        });
        pilot.root.updateMatrixWorld();
        head.setFromObject(pilot.head, true);
        arm.setFromObject(pilot.forearm, true);
        expect(arm.min.x - head.max.x).toBeGreaterThan(0.025);
      }
    }
  }
});
