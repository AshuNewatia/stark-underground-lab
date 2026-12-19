// Six robotic arms built from roboFORGE's CAD arm: its CCD inverse kinematics picks poses on the real armor surface,
// its quintic trajectories move between them and the HMI demo's rate-limited axis servos execute them.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RS_LINKS } from "../vendor/roboforge-arm-manifest.js";
import { solveIK, solveIKAvoidingCollisions } from "../vendor/roboforge-ik.js";
import { buildLinearTrajectory } from "../vendor/roboforge-trajectory.js";
import { AxisServo } from "../vendor/hmi-axis-servo.js";

const REST = [0, 1.15, -0.9, 0.5, 0, 0], SPEED = [1.7, 1.5, 1.6, 2.2, 2.4, 3.1];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

/** Kinematic chain with the interface roboFORGE's solver expects from its Robot class. */
class Rig {
  constructor(base, scale, avoid) {
    this.root = new THREE.Object3D(); this.root.matrixAutoUpdate = true; this.root.position.copy(base.position); this.root.quaternion.copy(base.quaternion); this.root.scale.setScalar(scale);
    this.nodes = [this.root]; this.joints = []; this.avoid = avoid; this.selfCollision = !!avoid; this.floorClearance = false; this.scale = scale;
    let parent = this.root;
    for (const l of RS_LINKS.slice(1)) {
      const group = new THREE.Object3D(), articulator = new THREE.Object3D(), tip = new THREE.Object3D();
      group.position.fromArray(l.parentOffset); tip.position.fromArray(l.tipOffset); parent.add(group); group.add(articulator); articulator.add(tip);
      this.joints.push({ group, articulator, tip, type: "revolute", axisVec: new THREE.Vector3().fromArray(l.axis), value: 0, min: l.min, max: l.max, link: { radius: l.collisionRadius } });
      this.nodes.push(articulator); parent = articulator;
    }
    this.servos = this.joints.map((j, i) => new AxisServo({ min: j.min, max: j.max, speed: SPEED[i] }));
    this.setAll(REST); this.servos.forEach((s, i) => { s.feedback = s.setpoint = REST[i]; });
  }
  _applyJointTransform(j) { j.articulator.quaternion.setFromAxisAngle(j.axisVec, j.value); }
  _snapshotJointValues() { return this.joints.map((j) => j.value); }
  _restoreJointValues(s) { this.setAll(s); }
  setAll(v) { this.joints.forEach((j, i) => { j.value = v[i]; this._applyJointTransform(j); }); }
  getEndEffectorWorldPosition(out) { const t = this.joints[5].tip; t.updateWorldMatrix(true, false); return out.setFromMatrixPosition(t.matrixWorld); }
  _hasViolation() { return this.checkSelfCollision(); }
  checkSelfCollision() { // elbows and wrist must stay out of the armor
    if (!this.avoid) return false;
    for (let i = 2; i < 6; i++) { const g = this.joints[i].group; g.updateWorldMatrix(true, false); _c.setFromMatrixPosition(g.matrixWorld); if (this.avoid(_c)) return true; }
    return false;
  }
}

export async function createArms({ lab, stations, sparks, glowC, welder }) {
  const gltf = await new GLTFLoader().loadAsync("models/rs_arm.glb"), geos = RS_LINKS.map((l) => gltf.scene.getObjectByName(l.id).geometry);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8f959d, vertexColors: true, roughness: 0.36, metalness: 0.6 }), N = stations.length, group = new THREE.Group(); lab.add(group);
  const links = geos.map((g) => { const im = new THREE.InstancedMesh(g, mat, N); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(im); return im; });
  // Tool tips: one instanced glow + one line batch for the laser scanners.
  const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), N); tips.frustumCulled = false; group.add(tips);
  const beamPos = new Float32Array(N * 24), beamGeo = new THREE.BufferGeometry(); beamGeo.setAttribute("position", new THREE.BufferAttribute(beamPos, 3).setUsage(THREE.DynamicDrawUsage));
  const beams = new THREE.LineSegments(beamGeo, new THREE.LineBasicMaterial({ color: glowC, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); beams.frustumCulled = false; group.add(beams);
  const arms = stations.map((s, i) => ({ ...s, rig: new Rig(s.base, s.scale, s.avoid), state: "REST", timer: 0.8 + i * 0.9, home: true, traj: null, t: 0, job: null, n: 0, tipPos: new THREE.Vector3(), err: 0 }));
  const white = new THREE.Color(0xfff2d0), dim = new THREE.Color(0x182028), tmpC = new THREE.Color(), one = new THREE.Vector3(1, 1, 1), tm = new THREE.Matrix4(), id = new THREE.Quaternion();

  const plan = (arm, target, dur) => { // solve from the pose the axes are really in, then hand over a blended trajectory
    const r = arm.rig, now = r.servos.map((s) => s.feedback); r.setAll(now);
    const res = solveIKAvoidingCollisions(r, target, { maxIter: 30, tolerance: 0.02, restarts: 5 }), goal = r._snapshotJointValues(); r.setAll(now);
    arm.err = res.error; arm.traj = buildLinearTrajectory(now, goal, dur); arm.t = 0; return res.error < 0.12;
  };
  const rest = (arm, dur = 1.6) => { arm.traj = buildLinearTrajectory(arm.rig.servos.map((s) => s.feedback), arm.rest || REST, dur); arm.t = 0; arm.state = "RETRACT"; };

  function think(arm, dt, t, hold) {
    arm.t += dt; const done = !arm.traj || arm.t >= arm.traj.duration();
    if (hold && arm.yields && arm.state !== "RETRACT" && !arm.home) { rest(arm); return; }
    switch (arm.state) {
      case "REST": if ((arm.timer -= dt) <= 0 && !(hold && arm.yields)) { arm.job = arm.nextJob(arm.n++, t); if (!arm.job) { arm.timer = 1; break; }
        arm.job.sample(_a, _b, t); _a.addScaledVector(_b, arm.hover ?? 0.3); arm.home = false; if (plan(arm, _a, 1.5)) arm.state = "APPROACH"; else rest(arm, 1.2); /* solver stuck in this pose: start over from the rest pose */ } break;
      case "APPROACH": if (done) { arm.job.sample(_a, _b, t); _a.addScaledVector(_b, arm.standoff ?? 0.07); if (plan(arm, _a, 0.8)) arm.state = "ENGAGE"; else rest(arm); } break;
      case "ENGAGE": if (done) { arm.state = "WORK"; arm.timer = arm.job.duration; arm.traj = null; } break;
      case "WORK": if ((arm.timer -= dt) <= 0) { if (arm.n % 3) { arm.state = "REST"; arm.timer = 0.15; } else { rest(arm); } } break;
      case "RETRACT": if (done) { arm.home = true; arm.state = "REST"; arm.timer = 1.2 + Math.random() * 2; arm.traj = null; } break;
    }
    if (arm.state === "WORK") { // track the (slowly turning) surface with a live solve
      arm.job.sample(_a, _b, t); _a.addScaledVector(_b, arm.standoff ?? 0.07);
      const w = arm.tool === "scan" ? 0.11 : 0.035; _a.y += Math.sin(t * 2.3 + arm.n) * w; _a.x += Math.cos(t * 1.7) * w * 0.6;
      arm.rig.setAll(arm.rig.servos.map((s) => s.setpoint)); arm.err = solveIK(arm.rig, _a, { maxIter: 4, tolerance: 0.012 }).error; if (arm.err > 0.09) { rest(arm); return; } // the part has left the work envelope
      arm.rig.joints.forEach((j, i) => { arm.rig.servos[i].setpoint = j.value; });
    } else if (arm.traj) arm.traj.sample(arm.t).forEach((v, i) => { arm.rig.servos[i].setpoint = v; });
  }

  return {
    arms, group,
    update(t, dt, active, scanning) {
      let weld = null; beamPos.fill(-99);
      arms.forEach((arm, i) => {
        if (active) { think(arm, dt, t, scanning); arm.rig.servos.forEach((s) => s.step(dt)); }
        arm.rig.joints.forEach((j, k) => { j.value = arm.rig.servos[k].feedback; arm.rig._applyJointTransform(j); });
        arm.rig.root.updateMatrixWorld(true); arm.rig.nodes.forEach((n, k) => links[k].setMatrixAt(i, n.matrixWorld));
        arm.rig.getEndEffectorWorldPosition(arm.tipPos); tm.compose(arm.tipPos, id, one); tips.setMatrixAt(i, tm);
        const on = active && arm.state === "WORK";
        if (arm.onMove) arm.onMove(arm, t);
        if (on && arm.tool === "weld") { const f = 0.5 + 0.5 * Math.sin(t * 60) + 0.3 * Math.random(); if (Math.random() < dt * 34) sparks.emit(arm.tipPos, 3); tips.setColorAt(i, tmpC.copy(white).multiplyScalar(0.7 + f * 0.6)); if (!weld || arm.priority) weld = { p: arm.tipPos, f }; }
        else if (on && arm.tool === "scan") { tips.setColorAt(i, glowC); arm.job.sample(_a, _b, t); _c.set(-_b.z, 0, _b.x); for (let k = 0; k < 4; k++) { const o = i * 24 + k * 6, u = (k / 3 - 0.5) * 0.4; beamPos[o] = arm.tipPos.x; beamPos[o + 1] = arm.tipPos.y; beamPos[o + 2] = arm.tipPos.z; beamPos[o + 3] = _a.x + _c.x * u; beamPos[o + 4] = _a.y + Math.sin(t * 4) * 0.2; beamPos[o + 5] = _a.z + _c.z * u; } }
        else tips.setColorAt(i, tmpC.copy(glowC).lerp(dim, 0.55));
      });
      links.forEach((l) => { l.instanceMatrix.needsUpdate = true; }); tips.instanceMatrix.needsUpdate = true; tips.instanceColor.needsUpdate = true; beamGeo.attributes.position.needsUpdate = true;
      if (weld) { welder.position.copy(weld.p); welder.intensity = 1.4 + 2.6 * weld.f; } else welder.intensity *= 0.6;
    },
  };
}
