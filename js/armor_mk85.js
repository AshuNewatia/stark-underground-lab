// STARK INDUSTRIES // IRON MAN ARMOR DISPLAY (GLB + PBR + SUIT SCAN)
// Inspired by iron-man-flight-simulator-main/src/suit/loadSuitModel.ts:
//  - Loads models/ironman.glb via GLTFLoader, normalizes orientation/scale/grounding
//  - Preserves authored PBR textures & emissive maps (arc reactor, eyes, repulsors)
//  - Boosts envMapIntensity for photorealistic studio reflections
//  - Generates a matching holographic wireframe clone for the 3D Suit Scan (S key)
//  - Supports live finish variants (Mark LXXXV Original, Mark II Chrome, Mark XLII, War Machine + Minigun, Stealth)
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export const SUIT_VARIANTS = {
  mk85:       { name: "MARK LXXXV",     tint: 0xffffff, metalAdd: 0.0,  roughScale: 1.0,  minigun: false },
  mk2:        { name: "MARK II CHROME", tint: 0xd6e2ee, metalAdd: 0.15, roughScale: 0.55, minigun: false },
  mk42:       { name: "MARK XLII",      tint: 0xffe09e, metalAdd: 0.05, roughScale: 0.90, minigun: false },
  warmachine: { name: "WAR MACHINE",    tint: 0x555e6a, metalAdd: 0.05, roughScale: 1.25, minigun: true  },
  stealth:    { name: "MK XV STEALTH",  tint: 0x263142, metalAdd: 0.08, roughScale: 1.15, minigun: false },
};

export function normalizeSuitModel(model, targetHeight = 2.85) {
  model.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(model);
  let size = box.getSize(new THREE.Vector3());

  if (size.z > size.y * 1.25 && size.z > size.x) {
    model.rotation.x = -Math.PI / 2;
    model.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(model);
    size = box.getSize(new THREE.Vector3());
  } else if (size.x > size.y * 1.25 && size.x > size.z) {
    model.rotation.z = Math.PI / 2;
    model.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(model);
    size = box.getSize(new THREE.Vector3());
  }

  const s = targetHeight / Math.max(size.y, 1e-4);
  model.scale.multiplyScalar(s);
  model.updateMatrixWorld(true);

  box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;
  model.updateMatrixWorld(true);
}

export function buildMark85Armor(sharedMats, glows) {
  const root = new THREE.Group();
  const { titanium, dark, glow } = sharedMats;
  const ringMat = glow.clone();
  glows.push(ringMat);

  const goldAccent = new THREE.MeshStandardMaterial({ color: 0xd9b36c, metalness: 0.95, roughness: 0.22 });
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x2b313a, metalness: 0.86, roughness: 0.34 });

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = root) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    parent.add(m); return m;
  };
  const CYL = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s);
  const SPH = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

  // ---- 1. Circular Maintenance Platform & Rotating Turntable ----
  add(CYL(2.18, 2.40, 0.22, 48), dark, 0, 0.11, 0);
  add(CYL(1.84, 1.96, 0.16, 48), titanium, 0, 0.26, 0);
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.14, 0.022, 10, 64), ringMat);
  outerRing.rotation.x = Math.PI / 2; outerRing.position.y = 0.225; root.add(outerRing);

  const turntable = new THREE.Group();
  root.add(turntable);
  add(CYL(1.44, 1.52, 0.12, 48), dark, 0, 0.36, 0, 0, 0, 0, turntable);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.40, 0.024, 10, 64), ringMat);
  innerRing.rotation.x = Math.PI / 2; innerRing.position.y = 0.425; turntable.add(innerRing);

  // Rear gantry spine
  add(new THREE.BoxGeometry(0.24, 3.25, 0.14), dark, 0, 2.0, -0.78, 0, 0, 0, turntable);
  add(new THREE.BoxGeometry(0.09, 3.05, 0.18), titanium, 0, 2.0, -0.72, 0, 0, 0, turntable);
  add(new THREE.BoxGeometry(0.028, 2.8, 0.028), ringMat, 0, 2.0, -0.62, 0, 0, 0, turntable);

  // Container for the loaded Iron Man GLB model (feet rest cleanly on turntable at y=0.43)
  const suitMount = new THREE.Group();
  suitMount.position.y = 0.43;
  turntable.add(suitMount);

  // Subtle cool blue Arc Reactor glow light at chest height
  const reactorPointLight = new THREE.PointLight(0x6aeaff, 2.2, 4.2, 1.8);
  reactorPointLight.position.set(0, 2.05, 0.45);
  suitMount.add(reactorPointLight);

  // Optional War Machine shoulder minigun (shown on War Machine variant)
  const minigun = new THREE.Group();
  minigun.position.set(-0.42, 2.48, -0.14);
  minigun.visible = false;
  suitMount.add(minigun);
  add(new THREE.BoxGeometry(0.11, 0.28, 0.13), gunmetal, 0, 0.13, 0, -0.22, 0, 0, minigun);
  const gunHead = new THREE.Group(); gunHead.position.set(0, 0.28, 0.08); minigun.add(gunHead);
  add(new THREE.BoxGeometry(0.18, 0.16, 0.34), dark, 0, 0, 0.04, 0, 0, 0, gunHead);
  const gunBarrels = new THREE.Group(); gunBarrels.position.set(0, 0, 0.38); gunHead.add(gunBarrels);
  for (let b = 0; b < 6; b++) {
    const ba = (b / 6) * Math.PI * 2;
    add(CYL(0.014, 0.014, 0.46, 8), titanium, Math.cos(ba) * 0.044, Math.sin(ba) * 0.044, 0, Math.PI / 2, 0, 0, gunBarrels);
  }

  // ---- 2. Non-Obstructing Robotic Maintenance Arms (Rear/Side Arc) ----
  const maintArms = [];
  const armAngles = [Math.PI * 0.62, Math.PI * 0.85, -Math.PI * 0.85, -Math.PI * 0.62];
  armAngles.forEach((a, i) => {
    const ag = new THREE.Group();
    ag.position.set(Math.sin(a) * 1.98, 0.34, Math.cos(a) * 1.98);
    ag.rotation.y = a + Math.PI;
    root.add(ag);
    add(CYL(0.15, 0.19, 0.22, 14), dark, 0, 0.11, 0, 0, 0, 0, ag);
    const j1 = new THREE.Group(); j1.position.y = 0.24; ag.add(j1);
    add(SPH(0.09), goldAccent, 0, 0, 0, 0, 0, 0, j1);
    add(new THREE.BoxGeometry(0.075, 1.12, 0.075), titanium, 0, 0.56, 0, 0, 0, 0, j1);
    const j2 = new THREE.Group(); j2.position.y = 1.12; j1.add(j2);
    add(SPH(0.075), goldAccent, 0, 0, 0, 0, 0, 0, j2);
    add(new THREE.BoxGeometry(0.06, 0.82, 0.06), dark, 0, 0.30, 0.25, 0.72, 0, 0, j2);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), ringMat);
    tip.position.set(0, 0.58, 0.52); j2.add(tip);
    maintArms.push({ j1, j2, phase: i * 1.4 });
  });

  // ---- 3. Suit Scan Volumetric Laser Ring & Holographic Wireframe Shell ----
  const scanRing = new THREE.Group();
  scanRing.position.y = 1.8;
  root.add(scanRing);
  const scanTorusMat = new THREE.MeshBasicMaterial({ toneMapped: false, color: ringMat.color, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false });
  const scanBandMat = new THREE.MeshBasicMaterial({ toneMapped: false, color: ringMat.color, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const scanTorus = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.016, 8, 64), scanTorusMat);
  scanTorus.rotation.x = Math.PI / 2; scanRing.add(scanTorus);
  scanRing.add(new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.28, 48, 1, true), scanBandMat));

  const wireMat = new THREE.MeshBasicMaterial({ color: ringMat.color, wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const wireShell = new THREE.Group();
  wireShell.position.y = 0.43;
  turntable.add(wireShell);
  glows.push(scanTorusMat, scanBandMat, wireMat);

  // ---- 4. Load High-Detail Iron Man GLB Model ----
  const suitMaterials = [];
  let pendingVariant = "mk85";

  function applyVariant(key) {
    pendingVariant = key;
    const v = SUIT_VARIANTS[key] || SUIT_VARIANTS.mk85;
    minigun.visible = !!v.minigun;
    suitMaterials.forEach((rec) => {
      rec.mat.color.copy(rec.origColor).multiply(new THREE.Color(v.tint));
      if (typeof rec.mat.metalness === "number") {
        rec.mat.metalness = THREE.MathUtils.clamp(rec.origMetal + v.metalAdd, 0, 1);
      }
      if (typeof rec.mat.roughness === "number") {
        rec.mat.roughness = THREE.MathUtils.clamp(rec.origRough * v.roughScale, 0.06, 0.95);
      }
      rec.mat.needsUpdate = true;
    });
  }

  let modelReady; const modelPromise = new Promise((r) => { modelReady = r; });
  const loader = new GLTFLoader();
  loader.load("models/ironman.glb", (gltf) => {
    const model = gltf.scene;
    normalizeSuitModel(model, 2.88);

    // Enhance PBR materials & capture emissive maps (arc reactor, eyes, repulsors)
    const seen = new Set();
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m || seen.has(m)) return;
        seen.add(m);
        // Floor the roughness after the texture lookup: mirror-smooth texels on a 143k mesh only produce white sparkle.
        m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = max(roughnessFactor, 0.27);"); };
        if ("envMapIntensity" in m) m.envMapIntensity = Math.max(m.envMapIntensity || 1.0, 1.45);
        if ("emissiveIntensity" in m && (m.emissiveMap || m.emissiveIntensity > 0)) {
          m.emissiveIntensity = Math.max(m.emissiveIntensity || 1.0, 1.8);
        }
        suitMaterials.push({
          mat: m,
          origColor: m.color ? m.color.clone() : new THREE.Color(0xffffff),
          origMetal: typeof m.metalness === "number" ? m.metalness : 0.85,
          origRough: typeof m.roughness === "number" ? m.roughness : 0.28,
          baseEmissive: typeof m.emissiveIntensity === "number" ? m.emissiveIntensity : 0,
        });
      });
    });

    suitMount.add(model);

    // The Suit Scan shell is filled in by systems/holograms.js (low-poly twin + holographic shader).
    modelReady(model);

    applyVariant(pendingVariant);
  }, undefined, (err) => {
    console.error("Failed to load models/ironman.glb", err);
  });

  // Expose compatible interface for lab_scene.js tick()
  const dummyObj = new THREE.Group();
  root.userData = {
    turntable,
    suitMount,
    onModel: (fn) => modelPromise.then(fn),
    head: dummyObj,
    faceplate: dummyObj,
    reactorCore: dummyObj,
    reactorSpin: dummyObj,
    reactorHalo: dummyObj,
    reactorPointLight,
    flaps: [],
    armPivots: [],
    minigun,
    gunHead,
    gunBarrels,
    maintArms,
    scanRing,
    scanTorusMat,
    scanBandMat,
    wireMat,
    wireShell,
    applyVariant,
    pulseAudio(level) {
      reactorPointLight.intensity = 2.0 + level * 4.5;
      suitMaterials.forEach((rec) => {
        if (rec.baseEmissive > 0) {
          rec.mat.emissiveIntensity = rec.baseEmissive + level * 2.2;
        }
      });
    },
  };
  return root;
}
