// Source: https://github.com/PSCactux/audio-visualizer @ ccafda9 (src/visuals/terrain3d.ts)
// License: MIT, (c) 2026 PSCactux - see licenses/THIRD_PARTY.md
// Changes: own renderer/scene/camera/fog removed, renders as an object in the shared scene; size/rows configurable; accent colour instead of rainbow
import * as THREE from "three";

export class TerrainVisualizer {
  constructor({ halfCols = 40, rows = 44, width = 5.4, depth = 3.0, height = 1.15, accent }) {
    this.HALF = halfCols; this.COLS = halfCols * 2; this.ROWS = rows; this.HEIGHT = height;
    this.accent = accent; this.interval = 1 / 30; this.rowTimer = 0; this.quiet = 0;
    this.history = new Float32Array(this.COLS * rows);
    this.geometry = new THREE.PlaneGeometry(width, depth, this.COLS - 1, rows - 1);
    this.geometry.rotateX(-Math.PI / 2);
    const count = this.geometry.attributes.position.count;
    this.geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    for (const k of ["position", "color"]) this.geometry.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.geometry.deleteAttribute("uv"); this.geometry.deleteAttribute("normal");
    // Lines along both grid directions only (the original wireframe also drew every diagonal).
    const idx = [], C = this.COLS;
    for (let r = 0; r < rows; r++) for (let c = 0; c < C; c++) {
      const i = r * C + c;
      if (c < C - 1) idx.push(i, i + 1);
      if (r < rows - 1 && c % 3 === 0) idx.push(i, i + C);
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", this.geometry.attributes.position);
    lineGeo.setAttribute("color", this.geometry.attributes.color);
    lineGeo.setIndex(idx);
    this.object = new THREE.Group();
    this.wireMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.object.add(new THREE.LineSegments(lineGeo, this.wireMat));
    this.object.children.forEach((o) => { o.frustumCulled = false; });
    this.lineGeo = lineGeo;
    this.write({ beatPulse: 0 });
  }
  render(f) {
    this.rowTimer += f.dt;
    if (this.rowTimer < this.interval) return;
    this.rowTimer %= this.interval;
    // Once silence has scrolled all the way through there is nothing left to upload.
    this.quiet = f.live ? 0 : this.quiet + 1;
    if (this.quiet > this.ROWS + 2) return;
    // Scroll history back by one row (row 0 is the farthest).
    this.history.copyWithin(0, this.COLS);
    const front = (this.ROWS - 1) * this.COLS;
    for (let c = 0; c < this.HALF; c++) {
      const band = Math.floor((c / this.HALF) * f.bands.length * 0.85);
      const v = Math.pow(f.bands[band], 1.7);
      this.history[front + this.HALF - 1 - c] = v;
      this.history[front + this.HALF + c] = v;
    }
    this.write(f);
  }
  write(f) {
    const pos = this.geometry.attributes.position, col = this.geometry.attributes.color, a = this.accent;
    for (let r = 0; r < this.ROWS; r++) {
      const age = 1 - r / (this.ROWS - 1);
      for (let c = 0; c < this.COLS; c++) {
        const i = r * this.COLS + c, v = this.history[i];
        pos.array[i * 3 + 1] = v * this.HEIGHT;
        const k = (0.13 + v * 1.1 + f.beatPulse * 0.1) * (1 - age * 0.75), w = v * v * 0.55;
        col.array[i * 3] = a.r * k + w; col.array[i * 3 + 1] = a.g * k + w; col.array[i * 3 + 2] = a.b * k + w;
      }
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }
}
