// Source: https://github.com/pajadasty/audiowave @ fbe5f04 (src/visualizers/modes/Bars3DVisualizer.ts, SphereVisualizer.ts)
// License: MIT (declared in README) - see licenses/THIRD_PARTY.md
// Changes: 64 bar + 64 peak meshes collapsed into two InstancedMeshes; sphere displacement moved from the CPU to the vertex shader; shared scene; accent colour
import * as THREE from "three";

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _Y = new THREE.Vector3(0, 1, 0);

/** Circular 3D spectrum with falling peak caps (Bars3DVisualizer). */
export class Bars3DVisualizer {
  constructor({ radius = 2.62, barCount = 72, maxHeight = 0.85, width = 0.15, depth = 0.1, accent, accent2 }) {
    Object.assign(this, { radius, barCount, maxHeight, width, depth, accent, accent2 });
    this.group = new THREE.Group();
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const mat = () => new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.72, depthWrite: false });
    this.bars = new THREE.InstancedMesh(geo, mat(), barCount);
    this.peaks = new THREE.InstancedMesh(geo, mat(), barCount);
    this.heights = new Float32Array(barCount); this.peakHeights = new Float32Array(barCount);
    for (const im of [this.bars, this.peaks]) { im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(im); }
    this.update({ bands: new Float32Array(96), bass: 0, beatPulse: 0, dt: 0.016 });
  }
  update(f) {
    this.group.rotation.y += f.dt * (0.06 + f.bass * 0.35);
    const half = this.barCount / 2;
    for (let i = 0; i < this.barCount; i++) {
      // Symmetrical FFT mapping (both halves mirror each other).
      const m = i < half ? i : this.barCount - 1 - i;
      const v = f.bands[Math.min(f.bands.length - 1, Math.floor((m / half) * f.bands.length * 0.88))];
      const target = 0.025 + Math.pow(v, 1.35) * this.maxHeight;
      this.heights[i] += (target - this.heights[i]) * Math.min(1, f.dt * (target > this.heights[i] ? 24 : 9));
      const h = this.heights[i];
      this.peakHeights[i] = h >= this.peakHeights[i] ? h : Math.max(h, this.peakHeights[i] - f.dt * 0.55);
      const a = (i / this.barCount) * Math.PI * 2;
      _q.setFromAxisAngle(_Y, -a); _p.set(Math.cos(a) * this.radius, 0, Math.sin(a) * this.radius);
      _m.compose(_p, _q, _s.set(this.depth, h, this.width)); this.bars.setMatrixAt(i, _m);
      _p.y = this.peakHeights[i] + 0.03; _m.compose(_p, _q, _s.set(this.depth, 0.014, this.width)); this.peaks.setMatrixAt(i, _m);
      const e = h / this.maxHeight;
      _c.copy(this.accent).lerp(this.accent2, Math.min(1, e * 1.1)).multiplyScalar(0.35 + e * 0.7 + f.beatPulse * 0.25); this.bars.setColorAt(i, _c);
      _c.copy(this.accent).multiplyScalar(0.25 + e); this.peaks.setColorAt(i, _c);
    }
    for (const im of [this.bars, this.peaks]) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
}

/** Audio-displaced plasma sphere with pulsing core and gyro rings (SphereVisualizer). */
export class SphereVisualizer {
  constructor({ radius = 0.5, detail = 12, accent, accent2 }) {
    this.group = new THREE.Group();
    this.uniforms = { uTime: { value: 0 }, uBass: { value: 0 }, uTreble: { value: 0 }, uBeat: { value: 0 }, uA: { value: accent }, uB: { value: accent2 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime,uBass,uTreble; varying float vD; varying vec3 vN,vV;
        void main(){ vec3 o=position/${radius.toFixed(3)}*2.5;
          // original: 1 + (bass*.6 + freqAmp*.8) * sin(ox*2 + oy*2 + now*.003)
          float w=sin(o.x*2.+o.y*2.+uTime*3.); float w2=sin(o.z*3.1-o.y*2.3+uTime*4.3);
          vD=(uBass*.42+.035)*w+(uTreble*.5+.02)*w2*w;
          vec4 mv=modelViewMatrix*vec4(position*(1.+vD),1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz);
          gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uA,uB; uniform float uBass,uBeat; varying float vD; varying vec3 vN,vV;
        void main(){ float f=pow(1.-abs(dot(vN,vV)),1.6); vec3 c=mix(uA,uB,clamp(vD*3.,0.,.8));
          gl_FragColor=vec4(c*(f*(1.1+uBass)+.10+max(vD,0.)*1.6+uBeat*.35),1.); }`,
    });
    this.sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), mat);
    this.coreMat = new THREE.MeshBasicMaterial({ color: accent.clone(), wireframe: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.48, 2), this.coreMat);
    this.group.add(this.sphere, this.innerCore);
    this.ringMat = new THREE.MeshBasicMaterial({ color: accent.clone(), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.rings = [0, 1, 2].map((i) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(radius * (1.3 + i * 0.2), radius * 0.018, 6, 56), this.ringMat);
      r.rotation.set(Math.PI / (2 + i), (i * Math.PI) / 4, 0); this.group.add(r); return r;
    });
  }
  update(f) {
    const u = this.uniforms; u.uTime.value = f.time; u.uBass.value = f.bass; u.uTreble.value = f.treble; u.uBeat.value = f.beatPulse;
    this.innerCore.scale.setScalar(1 + f.bass * 0.8 + f.beatPulse * 0.15);
    this.innerCore.rotation.x -= f.dt * 1.5; this.innerCore.rotation.y += f.dt * 2;
    this.rings.forEach((ring, i) => {
      const speed = (i + 1) * 0.35 + f.treble * 2;
      ring.rotation.z += f.dt * speed; ring.rotation.x += f.dt * speed * 0.5;
      ring.scale.setScalar(1 + (i === 0 ? f.bass : i === 1 ? f.mid : f.treble) * 0.3);
    });
  }
}
