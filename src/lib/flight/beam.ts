import {
  AdditiveBlending,
  DoubleSide,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type Object3D,
} from "three";
import { glow, smooth } from "./geometry";
import type { Stage } from "./stage";

// Both demonstrations share a beam. Its ends are model-space anchors,
// so it stays attached while the visitor spins either side of the scene.
export type Demonstration = { amount: number; target: Object3D; kind: "lift" | "scan" };

export function makeBeam(stage: Stage) {
  const geo = new PlaneGeometry(1, 1);
  const vertices = geo.attributes.position;
  const uniforms = { time: { value: 0 }, power: { value: 0 }, lift: { value: 0 } };
  const mesh = new Mesh(
    geo,
    new ShaderMaterial({
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms,
      vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float time,power,lift;
      varying vec2 v;
      void main(){
        float x=abs(v.x*2.-1.);
        float band=pow(.5+.5*sin(v.y*31.-time*6.),12.);
        float sheen=pow(max(x,0.),14.);
        float core=pow(1.-x,5.);
        vec3 tint=mix(vec3(.04,.62,1.),vec3(.97,.56,.126),lift);
        float alpha=mix(.13+.11*band+.5*sheen, .146+.28*band+.45*core+.19*sheen,lift);
        gl_FragColor=vec4(tint,alpha*power);
      }`,
    }),
  );
  mesh.frustumCulled = false;
  stage.world.add(mesh);
  const source = glow(stage.kit, mesh, 0x83edff, 0.65, [0, 0, 0]);
  const a = new Vector3(),
    b = new Vector3();
  return (time: number, demo: Demonstration | undefined, hand: Object3D, visor: Object3D) => {
    const amount = demo?.amount ?? 0;
    const lifting = demo?.kind === "lift";
    const power = smooth(0, 0.21, amount) * (lifting ? 1 : 1 - smooth(0.83, 1, amount));
    mesh.visible = power > 0.002;
    if (!demo || !mesh.visible) return;
    const from = lifting ? hand : visor;
    from.getWorldPosition(a);
    source.position.copy(a);
    source.material.color.setHex(lifting ? 0xffac42 : 0x57cfff);
    source.material.opacity = 0.91 * power;
    for (let j = 0; j < 2; j++) {
      const s = j ? 1 : -1;
      if (lifting) b.set(0, s * 0.132, 0);
      else b.set(0, 0.17, s * 1.492);
      demo.target.localToWorld(b);
      vertices.setXYZ(j, b.x, b.y, b.z);
      vertices.setXYZ(j + 2, a.x, a.y + s * 0.008, a.z);
    }
    vertices.needsUpdate = true;
    uniforms.time.value = time;
    uniforms.power.value = power;
    uniforms.lift.value = +lifting;
  };
}
