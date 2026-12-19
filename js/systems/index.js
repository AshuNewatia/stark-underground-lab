// Installs the upgraded workshop systems into the existing lab. Each system is isolated: if one fails to start,
// the original animation it would have replaced keeps running.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { normalizeSuitModel } from "../armor_mk85.js";
import { AudioBus } from "./audio.js";
import { createDrones } from "./drones.js";
import { createArms } from "./arms.js";
import { createRobots } from "./robots.js";
import { createHolograms } from "./holograms.js";
import { createReactor } from "./reactor.js";
import { createDisplays } from "./displays.js";
import { Sparks, batchStatic, glowTexture } from "./util.js";

export async function installWorkshopSystems(P) {
  const { lab, own, glowC, glow2C, primarySuit, mats } = P, u = primarySuit.userData, sys = {}, hideInMirror = [];
  const attempt = async (name, fn) => { try { sys[name] = await fn(); own[name] = true; } catch (e) { console.error(`Workshop system "${name}" unavailable, keeping the original`, e); } };
  const audio = new AudioBus(), sparks = new Sparks(220, glowTexture()); lab.add(sparks.points);
  lab.updateMatrixWorld(true);

  // Low-poly twin of the armor: hologram, scan shell, mirror image, shadow caster and IK surface.
  let lod = []; const proxies = [];
  await attempt("lod", async () => {
    const scene = (await new GLTFLoader().loadAsync("models/ironman_lod.glb")).scene; normalizeSuitModel(scene, 2.88);
    scene.traverse((o) => { if (o.isMesh) lod.push({ geometry: o.geometry, matrix: o.matrixWorld.clone() }); }); return lod;
  });

  await attempt("drones", () => { const d = createDrones({ group: P.droneGroup, scout: P.scout, glowC, payloadMaterial: mats.gold }); P.oldDrones.forEach((o) => P.droneGroup.remove(o)); return d; });
  await attempt("robots", () => createRobots({ lab, glowC, dumE: P.dumE, rover2: P.rover2, sparks }));
  if (sys.robots) { P.oldSparks.parent.remove(P.oldSparks); }

  await attempt("arms", async () => {
    if (!lod.length) throw new Error("armor surface missing");
    const ray = new THREE.Raycaster(), hits = [], surf = lod.map((l) => { const m = new THREE.Mesh(l.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.matrixWorld.copy(l.matrix); m.matrixAutoUpdate = false; return m; });
    const touch = (a, y, x) => { // real contact point + outward direction in suit space
      const o = new THREE.Vector3(Math.sin(a) * 1.6, y, Math.cos(a) * 1.6), d = new THREE.Vector3(x, y, 0).sub(o).normalize(); ray.set(o, d); hits.length = 0;
      surf.forEach((m) => m.raycast(ray, hits)); hits.sort((p, q) => p.distance - q.distance); return hits[0] ? { p: hits[0].point.clone(), n: d.clone().negate() } : null;
    };
    const suit = P.SUIT_POS, avoid = (p) => p.y > 0.5 && p.y < 4.1 && Math.hypot(p.x - suit.x, p.z - suit.z) < 0.62;
    const at = (parent, x, y, z, ry = 0) => { const o = new THREE.Object3D(); parent.add(o); o.position.set(x, y, z); o.rotation.y = ry; o.updateWorldMatrix(true, false); const r = new THREE.Object3D(); o.getWorldPosition(r.position); o.getWorldQuaternion(r.quaternion); parent.remove(o); return r; };
    const ped = (x, z, h, r, parent, y = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 20), mats.dark); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; parent.add(m); const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.04, 20), mats.titanium); c.position.set(x, y + h, z); parent.add(c); const g = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, 0.012, 6, 28), mats.glow); g.rotation.x = Math.PI / 2; g.position.set(x, y + h - 0.06, z); parent.add(g); };
    const heights = [[1.92, 1.25, 2.08, 0.95], [2.05, 1.6, 1.05, 1.85], [1.7, 2.08, 1.2, 1.95], [1.35, 2.05, 1.0, 1.75]], names = ["SERVICE-01", "SERVICE-02", "SERVICE-03", "SERVICE-04"];
    const stations = [0.42, 0.74, -0.74, -0.42].map((k, i) => {
      const a = k * Math.PI, R = 1.76, x = Math.sin(a) * R, z = Math.cos(a) * R, h = 0.78; ped(x, z, h, 0.2, primarySuit, 0.34);
      const spots = heights[i].map((y, n) => touch(a, y, Math.sin(a) * (n % 2 ? 0.14 : 0.04))).filter(Boolean);
      return { label: names[i], base: at(primarySuit, x, 0.34 + h + 0.02, z, a), scale: 3.1, avoid, yields: true, tool: i === 1 || i === 3 ? "scan" : "weld", standoff: i === 1 || i === 3 ? 0.26 : 0.06, hover: 0.34, priority: i === 0,
        nextJob: (n) => { const s = spots[n % spots.length]; return s && { duration: 3.5 + (n % 3), sample: (p, q) => { const M = u.suitMount.matrixWorld; p.copy(s.p).applyMatrix4(M); q.copy(s.n).transformDirection(M); } }; } };
    });
    // Conveyor welder follows a moving part; bench arm carries the spare helmet between inspection poses.
    const wp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0); ped(0, -1.05, 0.95, 0.24, P.asmGroup);
    stations.push({ label: "CONVEYOR", base: at(P.asmGroup, 0, 0.97, -1.05, 0), scale: 2.55, tool: "weld", standoff: 0.05, hover: 0.4,
      nextJob: () => { const it = P.beltItems.find((b) => b.position.x > -1.45 && b.position.x < -0.45); return it && { duration: 2.4, sample: (p, q) => { it.getWorldPosition(p); p.y += 0.1; q.copy(up); } }; } });
    const spotsB = [[-0.25, 2.15, 0.25], [-0.1, 1.85, 0.45], [-0.55, 2.3, 0.35]]; lab.attach(P.heldHelm);
    stations.push({ label: "BENCH", base: at(P.bench, -0.95, 1.04, -0.3, 0), scale: 2.05, tool: "grip", standoff: 0, hover: 0.06,
      nextJob: (n) => ({ duration: 4.5, sample: (p, q) => { P.bench.localToWorld(p.fromArray(spotsB[n % 3])); q.copy(up); } }),
      onMove: (arm, t) => { P.heldHelm.position.copy(arm.tipPos); P.heldHelm.rotation.set(Math.sin(t * 0.5) * 0.15, 0.5 + Math.sin(t * 0.35) * 0.9, 0); } });
    const arms = await createArms({ lab, stations, sparks, glowC, welder: P.welder });
    u.maintArms.forEach((m) => primarySuit.remove(m.j1.parent)); P.asmGroup.remove(P.convArm); P.bench.remove(P.helmArm); return arms;
  });

  await attempt("holo", () => { if (!lod.length) throw new Error("armor twin missing"); const h = createHolograms({ lab, holoModel: P.holoModel, lod, glowC, glow2C, suitShell: u.wireShell, corePosition: new THREE.Vector3(-7.6, 6.62, -9.3) }); P.oldBust.forEach((o) => P.holoModel.remove(o)); hideInMirror.push(...h.meshes.slice(1, 3)); return h; });
  await attempt("reactor", () => { const r = createReactor({ lab, suitRoot: primarySuit, suitMount: u.suitMount, chest: P.chest, coreTower: P.coreTower, glowC, glow2C }); P.coreTower.remove(P.plasmaCol); return r; });
  await attempt("displays", () => createDisplays({ panels: P.holoDisplays, glowC, glow2C, lod, get: () => ({ suit: P.suitName(), scan: P.scanProgress(), drones: sys.drones?.fleet || [], dronesOn: P.droneGroup.visible, robots: (sys.robots?.units || []).map((r) => ({ x: r.x, z: r.z })), arms: sys.arms?.arms || [] }) }));

  // Batch everything that never moves (one mesh per material) and the rigid sub-assemblies of things that do.
  [...P.fans, P.elevator, P.dumE.bot, P.rover2.bot, P.android, ...P.beltItems].forEach((g) => batchStatic(g, P.movingParts));
  batchStatic(u.turntable, [u.suitMount, u.wireShell]); batchStatic(primarySuit, [u.turntable, u.scanRing]);
  batchStatic(lab, [primarySuit, P.droneGroup, P.holoModel, P.heldHelm, P.elevator, P.dumE.bot, P.rover2.bot, P.android, ...P.fans, ...P.beltItems, ...P.suspended, ...P.indicators, ...P.coreRings]);
  lab.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial) o.castShadow = o.receiveShadow = false; });

  // The mirror image and the shadow map use the 34k twin instead of the 143k original.
  u.onModel((model) => {
    const meshes = []; model.traverse((o) => { if (o.isMesh) meshes.push(o); });
    lod.forEach((l, i) => { const m = new THREE.Mesh(l.geometry, meshes[Math.min(i, meshes.length - 1)].material); m.matrixAutoUpdate = false; m.matrix.copy(l.matrix); m.castShadow = true; m.visible = false; u.suitMount.add(m); proxies.push(m); });
    if (lod.length) hideInMirror.push(model);
  });
  P.dust.material.map = glowTexture(); P.dust.material.size *= 1.8; P.dust.material.needsUpdate = true; // round motes instead of square pixels
  hideInMirror.push(sparks.points, P.dust);

  return {
    sys, audio, hideInMirror, proxies,
    setVisualizer(v) { sys.reactor?.setVisible(v); },
    update(t, dt, st) {
      const f = audio.update(t, dt);
      sys.drones?.update(t, dt, st.scanActive);
      if (st.robotsActive) sys.robots?.update(t, dt);
      sys.arms?.update(t, dt, st.robotsActive, st.scanActive);
      sys.holo?.update(t, f, st.scanActive, st.scanFade); sys.reactor?.update(t, f); sys.displays?.update(t, f); sparks.update(dt);
      return f;
    },
  };
}
