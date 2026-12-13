import { Group, PerspectiveCamera, Scene, type Object3D } from "three";
import { PI, type Kit } from "./geometry";
import type { Journey } from "./journey";
import type { Place } from "./route";

export interface Frame {
  p: number;
  time: number;
  dt: number;
  aspect: number;
  phone: boolean;
  width: number;
  height: number;
  pointerX: number;
  pointerY: number;
  travel: number;
  flight: number;
  roll: number;
  boost: number;
  moving: boolean;
  tour?: Journey;
  point: Place;
  aboutTitleY: number;
  workTop: number;
}

export class Stage {
  readonly world = new Scene();
  readonly camera = new PerspectiveCamera(38, 1, 0.025, 200);
  readonly deck = new Group();
  private readonly lens = 2 * Math.tan((19 * PI) / 180);
  aspect = 1;

  constructor(public kit: Kit) {
    this.world.add(this.deck);
  }

  resize(aspect: number) {
    this.camera.aspect = this.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  fly(f: Frame) {
    this.camera.position.set(f.pointerX * 0.18, f.pointerY * 0.12, -f.travel);
    this.camera.rotation.z = f.roll;
    this.camera.updateMatrixWorld();
    this.deck.position.copy(this.camera.position);
    this.deck.quaternion.copy(this.camera.quaternion);
  }

  // Block the foreground on a camera rig. Coordinates are fractions of the
  // visible frame, so the same model can fly a different path on a phone.
  place(g: Object3D, x: number, y: number, size: number, z: number) {
    const height = z * this.lens;
    g.position.set(this.aspect * (x - 0.5) * height, (0.5 - y) * height, -z);
    g.scale.setScalar(height * size);
  }
}
