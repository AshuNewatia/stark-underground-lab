// Source: https://github.com/aligh993/JARVIS @ c52bfae (dashboard.html three.js core)
// License: MIT, (c) 2026 Ali Ghanbari - see licenses/THIRD_PARTY.md
// Changes: renderer/page/gestures removed; 58 ring objects + halos baked into one line buffer, nodes into one Points, pulses into one Points; accent colour; subsystem data table kept
import * as THREE from "three";

export const NAMES = [
  ["ARC REACTOR CORE","POWER GENERATION"],
  ["SECONDARY POWER CELL","POWER GENERATION"],
  ["POWER DISTRIBUTION BUS","POWER GENERATION"],
  ["SUIT-UP SEQUENCE","MECHANICAL / DEPLOY"],
  ["MARK VII ASSEMBLY","MECHANICAL / DEPLOY"],
  ["NANO-PLATING ARRAY","MECHANICAL / DEPLOY"],
  ["FLIGHT STABILIZERS","PROPULSION"],
  ["REPULSOR CALIBRATION","PROPULSION"],
  ["THRUST VECTORING","PROPULSION"],
  ["GLOBAL COMMS ARRAY","COMMUNICATIONS"],
  ["ENCRYPTED UPLINK","COMMUNICATIONS"],
  ["AVENGERS CHANNEL","COMMUNICATIONS"],
  ["BIOMETRIC MONITOR","LIFE SUPPORT"],
  ["OXYGEN REGULATION","LIFE SUPPORT"],
  ["THERMAL REGULATION","LIFE SUPPORT"],
  ["THREAT ANALYSIS","DEFENSE INTELLIGENCE"],
  ["HOSTILE SIGNATURE SCAN","DEFENSE INTELLIGENCE"],
  ["PERIMETER DEFENSE GRID","DEFENSE INTELLIGENCE"],
  ["ENVIRONMENTAL SENSORS","SENSING"],
  ["ATMOSPHERIC ANALYSIS","SENSING"],
  ["ACOUSTIC SURVEILLANCE","SENSING"],
  ["RADAR SWEEP","SENSING"],
  ["SATELLITE UPLINK","NAVIGATION"],
  ["GPS TRIANGULATION","NAVIGATION"],
  ["FLIGHT PATH PLOTTING","NAVIGATION"],
  ["AI CORE PROCESSES","COGNITION"],
  ["NATURAL LANGUAGE ENGINE","COGNITION"],
  ["PREDICTIVE MODELING","COGNITION"],
  ["SECURITY PROTOCOLS","ACCESS CONTROL"],
  ["WORKSHOP LOCKDOWN","ACCESS CONTROL"],
  ["IDENTITY VERIFICATION","ACCESS CONTROL"],
  ["HOLOGRAPHIC DISPLAY","INTERFACE"],
  ["GESTURE CONTROL","INTERFACE"],
  ["WORKSHOP DIAGNOSTICS","MAINTENANCE"],
  ["ACTUATOR CALIBRATION","MAINTENANCE"],
  ["WEATHER TRACKING","SENSING"],
  ["STORM CELL FORECAST","SENSING"],
  ["REMOTE PILOT LINK","CONTROL"],
  ["AUTOPILOT OVERRIDE","CONTROL"],
  ["STARK INDUSTRIES LEDGER","LOGISTICS"],
  ["SUPPLY CHAIN TRACKING","LOGISTICS"],
  ["STRUCTURAL INTEGRITY","DIAGNOSTICS"],
  ["CYBERSECURITY FIREWALL","DEFENSE INTELLIGENCE"],
];

// Same deterministic telemetry seed as the dashboard's NODE_DATA.
export const NODE_DATA = NAMES.map(([name, category], i) => {
  const seed = (i * 57) % 100;
  const status = (i === 15 || i === 33 || i === 40) ? "warning" : "online";
  return {
    id: String(i + 1).padStart(3, "0"), name, category, status,
    integrity: status === "warning" ? 52 + (seed % 18) : 86 + (seed % 13),
    throughput: 58 + (seed % 37),
    signal: status === "warning" ? 38 + (seed % 22) : 74 + (seed % 22),
  };
});

function fibonacciSphere(count, radius) {
  const pts = [], gAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2, rAtY = Math.sqrt(1 - y * y), theta = gAngle * i;
    pts.push(new THREE.Vector3(Math.cos(theta) * rAtY * radius, y * radius, Math.sin(theta) * rAtY * radius));
  }
  return pts;
}
function randomArc(radius, segments, start, sweep) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2));
  return Array.from({ length: segments + 1 }, (_, i) => {
    const a = start + (i / segments) * sweep;
    return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0).applyMatrix4(m);
  });
}
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

/** The tangled wire-sphere AI core with its subsystem node network and travelling data pulses. */
export class JarvisCore {
  constructor({ radius: R = 1, accent, ringCount = 42, glowTexture }) {
    this.group = new THREE.Group(); this.core = new THREE.Group(); this.group.add(this.core);
    this.accent = accent; this.intro = 0;
    const pos = [], lum = [];
    const addLine = (pts, l) => { for (let i = 0; i < pts.length - 1; i++) { pos.push(...pts[i].toArray(), ...pts[i + 1].toArray()); lum.push(l, l); } };
    for (let i = 0; i < ringCount; i++) addLine(randomArc(R * (0.86 + Math.random() * 0.22), 56, 0, Math.PI * 2), Math.random() < 0.12 ? 0.55 : 0.06 + Math.random() * 0.14);
    for (let i = 0; i < 6; i++) addLine(randomArc(R * (1.25 + Math.random() * 0.3), 40, Math.random() * 6.28, Math.PI * (0.5 + Math.random() * 0.9)), 0.4);
    // nearest-neighbour edges between subsystem nodes
    this.nodes = fibonacciSphere(NODE_DATA.length, R * 1.005); this.edges = [];
    const keys = new Set();
    this.nodes.forEach((p, i) => {
      this.nodes.map((q, j) => ({ j, d: p.distanceTo(q) })).filter((o) => o.j !== i).sort((a, b) => a.d - b.d).slice(0, 2).forEach(({ j }) => {
        const k = i < j ? `${i}:${j}` : `${j}:${i}`; if (keys.has(k)) return;
        keys.add(k); this.edges.push([i, j]); addLine([p, this.nodes[j]], 0.3);
      });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("lum", new THREE.Float32BufferAttribute(lum, 1));
    this.u = { uColor: { value: accent }, uGain: { value: 0 }, uMap: { value: glowTexture } };
    this.core.add(new THREE.LineSegments(geo, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute float lum; varying float l; void main(){ l=lum; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "uniform vec3 uColor; uniform float uGain; varying float l; void main(){ gl_FragColor=vec4((uColor+l*.35)*l*uGain,1.); }",
    })));
    const pointMat = () => new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute vec2 sz; varying float w; void main(){ w=sz.y; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=sz.x*projectionMatrix[1][1]*540./-mv.z; }",
      fragmentShader: "uniform sampler2D uMap; uniform vec3 uColor; uniform float uGain; varying float w; void main(){ float a=texture2D(uMap,gl_PointCoord).a; gl_FragColor=vec4(mix(uColor+.25,vec3(1.,.23,.19),w)*a*uGain*.9,1.); }",
    });
    const DECOR = 200, pts = [...this.nodes, ...fibonacciSphere(DECOR, R).map((p) => p.multiplyScalar(0.94 + Math.random() * 0.12)), new THREE.Vector3()];
    const pg = new THREE.BufferGeometry().setFromPoints(pts), sz = new Float32Array(pts.length * 2);
    pts.forEach((_, i) => { const n = i < this.nodes.length; sz[i * 2] = i === pts.length - 1 ? R * 0.8 : R * (n ? 0.1 : 0.022); sz[i * 2 + 1] = n && NODE_DATA[i].status === "warning" ? 1 : 0; });
    pg.setAttribute("sz", new THREE.BufferAttribute(sz, 2)); this.core.add(new THREE.Points(pg, pointMat()));
    this.pulses = Array.from({ length: 16 }, () => ({ edge: this.pick(), t: Math.random(), speed: 0.12 + Math.random() * 0.22 }));
    this.pulsePos = new THREE.BufferAttribute(new Float32Array(48), 3);
    const ug = new THREE.BufferGeometry(); ug.setAttribute("position", this.pulsePos); ug.setAttribute("sz", new THREE.BufferAttribute(new Float32Array(32).map((_, i) => (i % 2 ? 0 : R * 0.075)), 2));
    const pm = new THREE.Points(ug, pointMat()); pm.frustumCulled = false; this.core.add(pm);
  }
  pick() { return this.edges[Math.floor(Math.random() * this.edges.length)]; }
  update(dt, t, level = 0, beat = 0) {
    this.intro = Math.min(1, this.intro + dt / 2.2); const e = easeOutCubic(this.intro);
    this.core.scale.setScalar((0.15 + 0.85 * e) * (1 + beat * 0.035));
    this.u.uGain.value = e * (0.85 + Math.sin(t * 1.3) * 0.08 + level * 0.9);
    this.core.rotation.y += (0.09 + level * 0.5) * dt; this.core.rotation.x = Math.sin(t * 0.18) * 0.16;
    this.pulses.forEach((p, i) => {
      p.t += p.speed * dt * (1 + level * 3);
      if (p.t >= 1) { p.t = 0; p.edge = this.pick(); p.speed = 0.12 + Math.random() * 0.22; }
      const a = this.nodes[p.edge[0]], b = this.nodes[p.edge[1]];
      this.pulsePos.setXYZ(i, a.x + (b.x - a.x) * p.t, a.y + (b.y - a.y) * p.t, a.z + (b.z - a.z) * p.t);
    });
    this.pulsePos.needsUpdate = true;
  }
}
