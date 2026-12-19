// Ground robots: DUM-E, ROVER-02 and four instanced micro crawlers. Differential-drive units steered by roboFORGE's PID
// along authored aisles; they give way to each other instead of passing through.
import * as THREE from "three";
import { PID, wrapAngle } from "../vendor/roboforge-drone-pid.js";
import { bakeMeshes } from "./util.js";

const CIRCLE = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [-1.6 + Math.cos(a) * 3.5, -2.2 + Math.sin(a) * 3.5]; });
export const FLOOR_ROUTES = {
  dumE: { r: 0.55, speed: 0.75, stops: { 1: 4, 3: 3 }, pts: [[-4.4, 3.9], [-2.2, 2.75], [-0.1, 3.9], [-1.4, 5.5], [-4.2, 5.6]] },
  rover: { r: 0.55, speed: 0.8, stops: { 1: 4, 4: 4 }, pts: [[2.4, -5.5], [7.1, -4.1], [6.6, -6.2], [0.5, -6.9], [-4.0, -6.9], [-1.2, -6.5]] },
  micro: [
    { r: 0.24, speed: 0.95, stops: { 3: 2.5 }, pts: CIRCLE.map((p) => p.slice()) },
    { r: 0.24, speed: 0.85, stops: { 1: 3, 4: 2 }, pts: [[2.0, 0.1], [5.2, 0.15], [5.7, 2.4], [4.2, 4.4], [1.3, 4.6], [4.4, 4.6], [5.9, 2.4], [5.2, 0.15]] },
    { r: 0.24, speed: 1.1, stops: { 2: 2 }, pts: [[9.2, 4.6], [9.5, 0.4], [9.4, -4.0], [10.6, -4.2], [10.8, 4.2]] },
    { r: 0.24, speed: 0.9, stops: { 0: 3 }, pts: [[-10.2, 4.8], [-10.6, -0.4], [-10.4, -6.4], [-11.6, -6.2], [-11.8, 4.6]] },
  ],
};

export class Rover {
  constructor(route) { Object.assign(this, route); [this.x, this.z] = this.pts[0]; this.i = 1; this.yaw = 0; this.v = 0; this.wait = 0; this.pid = new PID(3.2, 0, 0.25); this.busy = false; this.roll = 0; }
  step(dt, others) {
    if (this.wait > 0) { this.wait -= dt; this.v = 0; this.busy = true; return; } this.busy = false;
    const [tx, tz] = this.pts[this.i], dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d < 0.22) { if (this.stops[this.i]) this.wait = this.stops[this.i]; this.i = (this.i + 1) % this.pts.length; return; }
    const err = wrapAngle(Math.atan2(dx, dz) - this.yaw);
    this.yaw = wrapAngle(this.yaw + Math.max(-2.4, Math.min(2.4, this.pid.step(err, dt))) * dt);
    let want = this.speed * Math.max(0, Math.cos(err)) ** 3 * Math.min(1, 0.3 + d);
    for (const o of others) if (o !== this) { const ox = o.x - this.x, oz = o.z - this.z, g = Math.hypot(ox, oz) - this.r - o.r; if (g < 0.65 && ox * Math.sin(this.yaw) + oz * Math.cos(this.yaw) > 0 && others.indexOf(o) < others.indexOf(this)) want = 0; }
    this.v += Math.max(-4 * dt, Math.min(1.6 * dt, want - this.v));
    this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; this.roll += this.v * dt;
  }
}

export function createRobots({ lab, glowC, dumE, rover2, sparks }) {
  const units = [new Rover(FLOOR_ROUTES.dumE), new Rover(FLOOR_ROUTES.rover), ...FLOOR_ROUTES.micro.map((r) => new Rover(r))], micro = units.slice(2);
  // Micro crawler: one baked body + one lamp mesh, instanced.
  const g = new THREE.Group(), add = (geo, col, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
  const body = [add(new THREE.BoxGeometry(0.3, 0.1, 0.4), 0x8d99a8, 0, 0.14, 0), add(new THREE.CylinderGeometry(0.1, 0.13, 0.08, 10), 0x2a313b, 0, 0.23, -0.02), add(new THREE.BoxGeometry(0.22, 0.03, 0.12), 0xa4101a, 0, 0.2, 0.13), add(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 5), 0x8d99a8, -0.1, 0.3, -0.14)];
  for (const sx of [-1, 1]) for (const z of [-0.13, 0, 0.13]) body.push(add(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 12), 0x14171c, sx * 0.17, 0.065, z, 0, Math.PI / 2));
  const lampSrc = [add(new THREE.BoxGeometry(0.16, 0.025, 0.02), 0xffffff, 0, 0.15, 0.205), add(new THREE.SphereGeometry(0.018, 8, 6), 0xffffff, -0.1, 0.42, -0.14), add(new THREE.TorusGeometry(0.105, 0.008, 5, 18), 0xffffff, 0, 0.275, -0.02, Math.PI / 2)];
  const hull = new THREE.InstancedMesh(bakeMeshes(body, g, (o) => o.material.color), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.55 }), micro.length);
  const lamps = new THREE.InstancedMesh(bakeMeshes(lampSrc, g, (o) => o.material.color), new THREE.MeshBasicMaterial({ color: glowC, vertexColors: true, toneMapped: false }), micro.length);
  hull.castShadow = true; for (const m of [hull, lamps]) { m.frustumCulled = false; lab.add(m); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(1.25, 1.25, 1.25), w = new THREE.Vector3();
  const big = (u, b, t, dt) => {
    b.bot.position.set(u.x, 0, u.z); b.bot.rotation.y = u.yaw;
    const work = u.busy ? 1 : 0; b.k = (b.k || 0) + (work - (b.k || 0)) * Math.min(1, dt * 2.5);
    b.tur.rotation.y = -Math.PI / 2 + Math.sin(t * 0.5) * 0.5 * (1 - b.k); b.s1.rotation.z = 0.12 - b.k * 0.35 + Math.sin(t * 0.9) * 0.08; b.s2.rotation.z = -0.35 - b.k * 0.55 + Math.sin(t * 2.1) * 0.06;
    if (b.k > 0.8 && Math.random() < dt * 14) { b.tip.getWorldPosition(w); sparks.emit(w, 2); }
  };
  return {
    units,
    update(t, dt) {
      units.forEach((u) => u.step(dt, units)); big(units[0], dumE, t, dt); big(units[1], rover2, t, dt);
      micro.forEach((u, i) => { m.compose(p.set(u.x, Math.abs(Math.sin(u.roll * 9)) * 0.004, u.z), q.setFromAxisAngle(Y, u.yaw), s); hull.setMatrixAt(i, m); lamps.setMatrixAt(i, m); });
      hull.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
    },
  };
}
