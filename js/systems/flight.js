// Routes and simulation for the four drones (no rendering here, so it can be tested headless).
// Physics + cascaded PID: roboFORGE. Route arcs: DroneCommander.
import * as THREE from "three";
import { DronePhysics } from "../vendor/roboforge-drone-physics.js";
import { DroneController, wrapAngle } from "../vendor/roboforge-drone-pid.js";
import { computeArcControls } from "../vendor/dronecommander-flight.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), _t = new THREE.Vector3();
export const SUIT = V(-1.6, 0, -2.2);
const B = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1));
/** Solid parts of the existing lab, in world units. */
export const OBSTACLES = [
  B(-13.5, 4.4, -12.2, 13.5, 5.9, -7.45),     // mezzanine + railing
  B(-11.3, 4.7, -12, -3.9, 8.5, -7.35),       // control room
  B(-9.3, 0, -6.5, -5.9, 4.7, -3.1),          // reactor tower
  B(-2.5, 0, -3.1, -0.7, 4.15, -1.3),         // armor
  B(2.55, 0, -2.4, 8.3, 1.2, -0.8),           // conveyor
  B(1.4, 0, 1.2, 3.4, 3.4, 3.2),              // hologram table
  B(2.1, 5.7, -5.9, 2.9, 10.5, -5.1), B(3.8, 5.3, -5.6, 4.6, 10.5, -4.8), // hanging armor parts
  B(8.2, 0, -9.1, 12.2, 10.5, -5.3),          // elevator
  B(-8.6, 0, 1.2, -5.1, 1.1, 3.2),            // workbench
];

class FlightPath {
  constructor(legs, speed) {
    this.legs = legs.map((a, i) => {
      const b = legs[(i + 1) % legs.length], arc = a.via && computeArcControls(a.p, a.via, b.p);
      const curve = arc ? new THREE.CubicBezierCurve3(a.p, arc.controlPoint1, arc.controlPoint2, b.p) : new THREE.LineCurve3(a.p, b.p);
      curve.arcLengthDivisions = 60;
      return { curve, len: curve.getLength(), dwell: b.dwell || 0, name: b.name };
    });
    this.speed = speed; this.i = 0; this.s = 0; this.wait = 0; this.station = legs[0].name || null; this.v = 0;
  }
  advance(dt, lag) {
    const L = this.legs[this.i];
    if (this.wait > 0) { this.wait -= dt; this.v = 0; if (this.wait > 0) return; this.next(); return; }
    // Ease in/out of stations; hold the carrot back when the airframe falls behind.
    const rem = L.len - this.s, brake = L.dwell ? Math.min(1, 0.12 + rem / 1.6) : 1, hold = Math.max(0, 1 - Math.max(0, lag - 0.7) / 1.2);
    const want = this.speed * brake * hold; this.v += Math.max(-2.5 * dt, Math.min(1.1 * dt, want - this.v));
    this.s += this.v * dt;
    if (this.s >= L.len) { if (L.dwell) { this.s = L.len; this.wait = L.dwell; this.station = L.name; this.arrived = L.name; } else { const over = this.s - L.len; this.next(); this.s = over; } }
  }
  next() { this.i = (this.i + 1) % this.legs.length; this.s = 0; this.station = null; }
  point(ahead, out) {
    let i = this.i, s = this.s + (this.wait > 0 ? 0 : ahead), L = this.legs[i];
    if (s > L.len) { if (L.dwell) s = L.len; else { s -= L.len; i = (i + 1) % this.legs.length; L = this.legs[i]; s = Math.min(s, L.len); } }
    return L.curve.getPointAt(Math.min(1, s / L.len), out);
  }
}

/** Sample a closed curve into arcs: each leg passes exactly through its true mid-point. */
const sampled = (fn, n) => Array.from({ length: n }, (_, i) => ({ p: V(...fn(i / n)), via: V(...fn((i + 0.5) / n)) }));
const helix = sampled((u) => [SUIT.x + Math.cos(u * 4 * Math.PI) * 3.05, 3.0 - Math.cos(u * 2 * Math.PI) * 1.05, SUIT.z + Math.sin(u * 4 * Math.PI) * 3.05], 16);
const eight = sampled((u) => { const a = u * 2 * Math.PI; return [-0.2 + Math.sin(a) * 7, 5.5 + Math.cos(a * 2) * 0.3, 0.3 + Math.sin(a * 2) * 2.6]; }, 12);

export const ROUTES = [
  { id: "SCOUT-01", role: "PATROL", speed: 1.5, tint: 0xffffff, scale: 1, legs: eight },
  { id: "QUAD-02", role: "MEZZANINE", speed: 1.15, tint: 0x9fb4c8, scale: 0.6, legs: [
    { p: V(-2.6, 6.7, -5.9), via: V(-1.2, 7.1, -5.4), dwell: 3.5, name: "CTRL ROOM" }, { p: V(0.3, 7.1, -5.9), via: V(1.5, 7.1, -4.5), dwell: 3, name: "FAN 02" },
    { p: V(3.2, 7.0, -3.4), via: V(5.4, 6.9, -4.0) }, { p: V(6.8, 6.8, -5.4), via: V(5.6, 7.2, -3.9), dwell: 3.5, name: "LIFT BAY" },
    { p: V(3.2, 7.4, -3.1), via: V(0.0, 7.2, -4.0) } ] },
  { id: "INSP-03", role: "ARMOR SCAN", speed: 1.0, tint: 0xe2a93a, scale: 0.4, face: SUIT, legs: helix },
  { id: "CARGO-04", role: "LOGISTICS", speed: 1.35, tint: 0xc9262b, scale: 0.8, legs: [
    { p: V(7.2, 2.15, -1.6), via: V(1.4, 4.9, 1.2), dwell: 3, name: "PICKUP" }, { p: V(-5.6, 2.15, 1.75), via: V(0.8, 4.5, 4.6), dwell: 3, name: "DELIVERY" } ] },
];

export class Fleet {
  constructor() {
    this.acc = 0; this.hits = 0;
    this.drones = ROUTES.map((r, k) => {
      const phys = new DronePhysics(); phys.reset(r.legs[0].p.clone()); phys.collideRadius = k === 0 ? 0.35 : 0.56 * r.scale;
      phys.collideFn = (p, v, rad) => this.collide(p, v, rad);
      const ctl = new DroneController(phys), path = new FlightPath(r.legs, r.speed); phys.collective = ctl.hoverCollective;
      ctl.setTarget(phys.position); ctl.maxYawRate = 1.4;
      return { ...r, phys, ctl, path, yaw: 0, yawCmd: 0, want: new THREE.Vector3(), loaded: false };
    });
  }
  collide(p, v, rad) {
    for (const b of OBSTACLES) {
      b.clampPoint(p, _t); const d = _t.distanceTo(p);
      if (d >= rad) continue;
      this.hits++;
      if (d > 1e-4) { _t.sub(p).negate().divideScalar(d); p.addScaledVector(_t, rad - d); const vn = v.dot(_t); if (vn < 0) v.addScaledVector(_t, -1.2 * vn); } else p.y = b.max.y + rad;
    }
  }
  step(frameDt, scanning) {
    this.acc = Math.min(0.1, this.acc + frameDt); const h = 1 / 120;
    while (this.acc >= h) { this.acc -= h; for (const d of this.drones) this.control(d, h, scanning); }
  }
  control(d, h, scanning) {
    const p = d.phys.position, { path } = d;
    path.speed = d.speed * (scanning && d.face ? 1.7 : 1);
    path.point(0, _t); path.advance(h, _t.distanceTo(p));
    path.point(path.v / 1.2, d.want); // look ahead by the position loop's steady-state lag
    // Traffic separation: the higher airframe yields upwards.
    for (const o of this.drones) if (o !== d) { const q = o.phys.position, gap = p.distanceTo(q); if (gap < 1.7 && (p.y > q.y || (p.y === q.y && d.id > o.id))) d.want.y += (1.7 - gap) * 0.8; }
    if (d.face) d.yaw = Math.atan2(d.face.x - p.x, d.face.z - p.z); else if (path.v > 0.25) { path.point(0.9, _t); const dx = _t.x - p.x, dz = _t.z - p.z; if (dx * dx + dz * dz > 0.02) d.yaw = Math.atan2(dx, dz); }
    if (path.arrived === "PICKUP") { d.loaded = true; } else if (path.arrived === "DELIVERY") { d.loaded = false; } path.arrived = null;
    // Slew the heading command: a step would saturate the mixer's small yaw authority and cost roll/pitch control.
    let e = wrapAngle(d.yaw - d.yawCmd); d.yawCmd = wrapAngle(d.yawCmd + Math.max(-1.1 * h, Math.min(1.1 * h, e)));
    d.ctl.setTarget(d.want, d.yawCmd);
    const out = d.ctl.step(h); d.phys.applyControl(out.collective, out.moment); d.phys.step(h);
  }
}
