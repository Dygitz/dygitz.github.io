import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { PixelBudget } from "./budget";

export function makeSurface(renderer: WebGLRenderer) {
  const budget = new PixelBudget();
  const layer = new WebGLRenderTarget(1, 1, { samples: 4 });
  const scene = new Scene();
  const camera = new OrthographicCamera();
  // Offscreen multisampling can be disabled while running on a slow device
  // without ever replacing the canvas or losing an in-flight gesture.
  scene.add(
    new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: { picture: { value: layer.texture } },
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.);}`,
        fragmentShader: `varying vec2 vUv;uniform sampler2D picture;
      void main(){gl_FragColor=texture2D(picture,vUv);}`,
      }),
    ),
  );
  const canvas = renderer.domElement;
  let msaa = false;
  return {
    begin(
      width: number,
      height: number,
      time: number,
      delta: number,
      fast: boolean,
      moving: boolean,
    ) {
      if (moving) budget.sample(delta);
      const pixel = budget.ratio(time, width * height, devicePixelRatio, fast, moving);
      const w = Math.round(width * pixel),
        h = Math.round(height * pixel);
      if (w !== canvas.width || h !== canvas.height) renderer.setSize(w, h, false);
      const active = budget.multisample(moving, pixel);
      if (!active && msaa) layer.dispose();
      msaa = active;
      if (msaa) {
        layer.setSize(w, h);
        renderer.setRenderTarget(layer);
      }
      renderer.clear();
    },
    present() {
      if (!msaa) return;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
  };
}
