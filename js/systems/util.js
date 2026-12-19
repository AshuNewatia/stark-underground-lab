// Shared helpers for the workshop systems.
import * as THREE from "three";
import { mergeBufferGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Merge meshes (with their local transforms, relative to root) into one geometry with vertex colours. */
export function bakeMeshes(meshes, root, colorOf) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m = new THREE.Matrix4();
  return mergeBufferGeometries(meshes.map((o) => {
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    const c = colorOf(o), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  }));
}

/**
 * Collapse never-moving meshes into one mesh per material. Anything inside `dynamic` subtrees,
 * transparent, instanced or hidden is left alone.
 */
export function batchStatic(root, dynamic) {
  root.updateMatrixWorld(true);
  const skip = new Set(dynamic), groups = new Map(), inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  (function walk(o) {
    if (skip.has(o) || !o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.material.transparent && o.geometry.index && o.children.length === 0) {
      const lit = !o.material.isMeshBasicMaterial;
      const key = o.material.uuid + (lit && o.castShadow) + (lit && o.receiveShadow);
      (groups.get(key) || groups.set(key, []).get(key)).push(o);
    }
    o.children.forEach(walk);
  })(root);
  let removed = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
      return g;
    });
    const merged = new THREE.Mesh(mergeBufferGeometries(geos), list[0].material), lit = !list[0].material.isMeshBasicMaterial;
    merged.castShadow = lit && list[0].castShadow; merged.receiveShadow = lit && list[0].receiveShadow;
    merged.matrixAutoUpdate = false;
    list.forEach((o) => { o.parent.remove(o); o.geometry.dispose(); }); geos.forEach((g) => g.dispose());
    root.add(merged); removed += list.length - 1;
  }
  return removed;
}

export function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** One pooled spark system shared by every welding tool: a single draw call. */
export class Sparks {
  constructor(max, map) {
    this.max = max; this.head = 0; this.alive = 0;
    this.pos = new Float32Array(max * 3).fill(-99); this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.col = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.055, map, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.points.frustumCulled = false;
  }
  emit(p, n = 1) {
    for (let k = 0; k < n; k++) {
      const i = this.head; this.head = (i + 1) % this.max;
      this.pos.set([p.x, p.y, p.z], i * 3);
      const a = Math.random() * 6.283, s = 0.4 + Math.random() * 1.5;
      this.vel.set([Math.cos(a) * s, Math.random() * 1.7, Math.sin(a) * s], i * 3); this.life[i] = 0.35 + Math.random() * 0.5;
    }
  }
  update(dt) {
    let alive = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; const j = i * 3;
      if (this.life[i] <= 0) { this.pos[j + 1] = -99; alive++; continue; }
      this.vel[j + 1] -= 5.5 * dt;
      for (let k = 0; k < 3; k++) this.pos[j + k] += this.vel[j + k] * dt;
      if (this.pos[j + 1] < 0.02) { this.pos[j + 1] = 0.02; this.vel[j + 1] *= -0.35; }
      const h = Math.min(1, this.life[i] * 2.2); this.col[j] = h; this.col[j + 1] = h * h * 0.75; this.col[j + 2] = h * h * h * 0.45; alive++;
    }
    this.points.visible = alive > 0;
    if (alive) { this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true; }
  }
}
