// Hologram suite: the armor projected with Anderson Mancini's HolographicMaterial, a JARVIS AI core in the control room
// (aligh993/JARVIS) and GPU particle volumes (spatial-hud).
import * as THREE from "three";
import HolographicMaterial from "../vendor/HolographicMaterialVanilla.js";
import { JarvisCore } from "../vendor/jarvis-core.js";
import { VolumetricData } from "../vendor/spatial-hud-volumetric.js";
import { glowTexture } from "./util.js";

export function createHolograms({ lab, holoModel, lod, glowC, glow2C, suitShell, corePosition }) {
  // ---- 1. Armor projection above the holo-table (low-poly twin of the real model) ----
  const mats = [
    new HolographicMaterial({ hologramColor: glowC, fresnelAmount: 0.62, fresnelOpacity: 0.85, scanlineSize: 5.5, hologramBrightness: 0.9, signalSpeed: 0.32, hologramOpacity: 0.62, enableBlinking: false, depthTest: true, side: THREE.FrontSide }),
    new HolographicMaterial({ hologramColor: glowC, fresnelAmount: 0.5, fresnelOpacity: 0.9, scanlineSize: 8, hologramBrightness: 1, signalSpeed: 0.5, hologramOpacity: 0.0, enableBlinking: false, depthTest: true, side: THREE.FrontSide }),
  ];
  mats.forEach((m) => { m.depthWrite = false; m.uniforms.hologramColor.value = glowC; m.toneMapped = false; });
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  const projection = new THREE.Group(), parts = [];
  lod.forEach((o) => { // depth pre-pass keeps the projection crisp instead of summing every hidden layer
    const part = new THREE.Group(), pre = new THREE.Mesh(o.geometry, depthOnly), holo = new THREE.Mesh(o.geometry, mats[0]);
    pre.renderOrder = 5; holo.renderOrder = 6; part.add(pre, holo); part.matrixAutoUpdate = false; part.matrix.copy(o.matrix); projection.add(part); parts.push(part);
  });
  projection.scale.setScalar(0.66); projection.position.y = -1.02; holoModel.add(projection);
  const field = new VolumetricData({ count: 420, radius: 0.72, height: 1.9, size: 0.0085, accent: glowC }); holoModel.add(field.mesh);
  const scanU = { uColor: { value: glowC }, uTime: { value: 0 } };
  const plane = new THREE.Mesh(new THREE.CircleGeometry(0.62, 40), new THREE.ShaderMaterial({ uniforms: scanU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 p; void main(){ p=position.xy/.62; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform vec3 uColor; uniform float uTime; varying vec2 p; void main(){ float r=length(p); float g=step(.9,fract(p.x*9.))+step(.9,fract(p.y*9.)); float e=smoothstep(.93,.97,r)*(1.-smoothstep(.98,1.,r)); float s=smoothstep(.0,.9,fract(atan(p.y,p.x)/6.2832+uTime*.35)); gl_FragColor=vec4(uColor*(g*.07+e*.9+s*s*.16)*step(r,1.),1.); }" }));
  plane.rotation.x = -Math.PI / 2; holoModel.add(plane);
  // ---- 2. Full-size diagnostic shell, drawn only while a suit scan runs ----
  lod.forEach((o) => { const m = new THREE.Mesh(o.geometry, mats[1]); m.matrixAutoUpdate = false; m.matrix.copy(o.matrix); m.renderOrder = 6; suitShell.add(m); });
  suitShell.visible = false;
  // ---- 3. JARVIS core ----
  const jarvis = new JarvisCore({ radius: 1.12, accent: glowC, glowTexture: glowTexture() }); jarvis.group.position.copy(corePosition); lab.add(jarvis.group);
  const coreField = new VolumetricData({ count: 260, radius: 0.85, size: 0.013, accent: glow2C }); jarvis.group.add(coreField.mesh);
  return {
    jarvis, meshes: [projection, field.mesh, plane, jarvis.group],
    update(t, f, scanning, scan) {
      const ht = t % 600; mats[0].uniforms.time.value = ht; mats[1].uniforms.time.value = ht;
      mats[0].uniforms.fresnelAmount.value = 0.6 + f.bass * 0.18 + f.beatPulse * 0.08;
      field.update(t, scanning ? 1 : 0); coreField.update(t, f.live ? f.energy : 0); scanU.uTime.value = ht;
      plane.position.y = -0.02 + Math.sin(t * 0.8) * 0.92; plane.scale.setScalar(1 - Math.abs(Math.sin(t * 0.8)) * 0.25);
      suitShell.visible = scan > 0.01; mats[1].uniforms.hologramOpacity.value = scan * 0.62;
      jarvis.update(f.dt, t, f.energy, f.beatPulse);
    },
  };
}
