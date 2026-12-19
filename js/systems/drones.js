// Autonomous drones: roboFORGE airframe + physics, DroneCommander arcs and exhaust. 4 draw calls + the original Orb Scout.
import * as THREE from "three";
import { Fleet } from "./flight.js";
import { buildDroneMesh } from "../vendor/roboforge-drone-mesh.js";
import { ExhaustTrail } from "../vendor/dronecommander-flight.js";
import { bakeMeshes } from "./util.js";

export function createDrones({ group, scout, glowC, payloadMaterial, suit }) {
  const fleet = new Fleet(), flyers = fleet.drones.slice(1), N = flyers.length;
  // Bake the airframe once, then instance it.
  const src = buildDroneMesh(), props = [], body = [], lights = [];
  src.group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.transparent) props.push(o); else if (o.geometry.type === "TorusGeometry" || (o.geometry.type === "SphereGeometry" && o.geometry.parameters.radius < 0.05)) lights.push(o); else body.push(o);
  });
  const shell = new THREE.Color(1, 1, 1), hull = new THREE.InstancedMesh(
    bakeMeshes(body, src.group, (o) => (o.material.color.r > 0.6 ? shell : o.material.color.clone().multiplyScalar(1.6))),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.62 }), N);
  const lamp = new THREE.InstancedMesh(bakeMeshes(lights, src.group, () => shell), new THREE.MeshBasicMaterial({ color: glowC, vertexColors: true, toneMapped: false }), N);
  const disc = new THREE.CircleGeometry(0.16, 20); disc.rotateX(-Math.PI / 2);
  const rotorU = { uTime: { value: 0 }, uColor: { value: glowC } };
  const rotors = new THREE.InstancedMesh(disc, new THREE.ShaderMaterial({
    uniforms: rotorU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float spin; varying vec2 vP; varying float vS; void main(){ vP=position.xz/.16; vS=spin; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }",
    fragmentShader: "uniform float uTime; uniform vec3 uColor; varying vec2 vP; varying float vS; void main(){ float r=length(vP); float b=.5+.5*cos(atan(vP.y,vP.x)*2.+uTime*31.*vS); float a=smoothstep(.12,.3,r)*(1.-smoothstep(.94,1.,r)); float rim=smoothstep(.86,.95,r)*(1.-smoothstep(.95,1.,r)); gl_FragColor=vec4((uColor*.5+.12)*a*(.10+.5*b*b*b)+uColor*rim*.45,1.); }",
  }), N * 8);
  disc.setAttribute("spin", new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 8 }, (_, i) => (i % 2 ? -1 : 1) * (0.9 + (i % 5) * 0.06)), 1));
  flyers.forEach((d, i) => hull.setColorAt(i, new THREE.Color(d.tint)));
  hull.castShadow = true;
  for (const m of [hull, lamp, rotors]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); }
  const propLocal = props.map((p) => p.position.clone().setY(p.position.y + 0.004));
  // Cargo: the module that is picked up at the conveyor and delivered to the workbench.
  const payload = new THREE.Group();
  payload.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.28), payloadMaterial));
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), new THREE.MeshBasicMaterial({ color: glowC, toneMapped: false })); payload.add(core); group.add(payload);
  // Inspector: a scanning light sheet that follows the armor.
  const sheetGeo = new THREE.BufferGeometry(); sheetGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3)); sheetGeo.setAttribute("e", new THREE.Float32BufferAttribute([0, 1, 1], 1));
  const sheetU = { uColor: { value: glowC }, uA: { value: 0 } };
  const sheet = new THREE.Mesh(sheetGeo, new THREE.ShaderMaterial({ uniforms: sheetU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float e; varying float v; void main(){ v=e; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform vec3 uColor; uniform float uA; varying float v; void main(){ gl_FragColor=vec4(uColor*uA*(.10+.55*pow(v,8.)),1.); }" }));
  sheet.frustumCulled = false; group.add(sheet);
  const trail = new ExhaustTrail(160, glowC); group.add(trail.mesh);

  const m = new THREE.Matrix4(), pm = new THREE.Matrix4(), s = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), lastPuff = new Float32Array(4);
  return {
    fleet: fleet.drones, meshes: [hull, lamp, rotors, payload, sheet, trail.mesh],
    update(t, dt, scanning) {
      if (!group.visible) return;
      fleet.step(dt, scanning);
      flyers.forEach((d, i) => {
        m.compose(d.phys.position, d.phys.quat, s.setScalar(d.scale)); hull.setMatrixAt(i, m); lamp.setMatrixAt(i, m);
        propLocal.forEach((p, k) => { pm.compose(p, q, one); pm.premultiply(m); rotors.setMatrixAt(i * 8 + k, pm); });
      });
      hull.instanceMatrix.needsUpdate = lamp.instanceMatrix.needsUpdate = rotors.instanceMatrix.needsUpdate = true; rotorU.uTime.value = t % 1000;
      const sc = fleet.drones[0]; scout.position.copy(sc.phys.position); scout.quaternion.copy(sc.phys.quat); scout.userData.halo.rotation.z = t * 2.8;
      const c = fleet.drones[3]; payload.visible = c.loaded; payload.position.copy(v.set(0, -0.3, 0).applyQuaternion(c.phys.quat).add(c.phys.position)); payload.quaternion.copy(c.phys.quat);
      fleet.drones.forEach((d, i) => { if (t - lastPuff[i] > 0.07 && d.path.v > 0.3) { lastPuff[i] = t; trail.emit(d.phys.position.x, d.phys.position.y - 0.12 * (i ? d.scale : 1.6), d.phys.position.z, t); } });
      trail.uniforms.uTime.value = t;
      // light sheet: drone lens -> two points either side of the suit axis at the scan height
      const n = fleet.drones[2], a = sheetGeo.attributes.position, sweep = 2.4 + Math.sin(t * 1.3) * 1.5; v.set(n.face.z - n.phys.position.z, 0, -(n.face.x - n.phys.position.x)).normalize().multiplyScalar(0.62);
      a.setXYZ(0, n.phys.position.x, n.phys.position.y - 0.02, n.phys.position.z); a.setXYZ(1, n.face.x + v.x, sweep, n.face.z + v.z); a.setXYZ(2, n.face.x - v.x, sweep, n.face.z - v.z); a.needsUpdate = true;
      sheetU.uA.value = scanning ? 1 : 0.55 + 0.25 * Math.sin(t * 9);
    },
  };
}
