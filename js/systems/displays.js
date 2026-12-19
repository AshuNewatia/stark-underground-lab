// JARVIS-style diagnostic interfaces. Every panel shows live state from the running systems; one panel is redrawn per tick
// (round robin), so there is never more than one canvas upload in a frame.
import * as THREE from "three";
import { NODE_DATA } from "../vendor/jarvis-core.js";

const W = 1024, H = 512, PI2 = Math.PI * 2;
export function createDisplays({ panels, glowC, glow2C, lod, get }) {
  const list = panels.map((p) => {
    const c = document.createElement("canvas"); c.width = W; c.height = H; p.tex.dispose(); p.tex.image = c;
    p.ctx = c.getContext("2d", { willReadFrequently: true }); // CPU-backed: uploading a GPU canvas stalls the pipeline (25 -> 30 fps)
    p.tex.generateMipmaps = true; p.tex.minFilter = THREE.LinearMipmapLinearFilter; p.tex.anisotropy = 4;
    p.mesh.material.toneMapped = false; p.mesh.material.opacity = 1; return p;
  });
  // Front/side silhouettes of the real armor, plotted once from the low-poly twin.
  const plot = (side) => {
    const c = document.createElement("canvas"); c.width = 220; c.height = 400; const x = c.getContext("2d"), v = new THREE.Vector3(); x.fillStyle = "#fff"; x.globalAlpha = 0.16;
    lod.forEach((o) => { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrix); x.fillRect(110 + (side ? v.z : v.x) * 132, 394 - v.y * 134, 1.3, 1.3); } }); return c;
  };
  const front = plot(false), profile = plot(true), tint = document.createElement("canvas"); tint.width = 220; tint.height = 400; const tx = tint.getContext("2d");
  const ghost = (x, img, dx, dy, col) => { tx.globalCompositeOperation = "source-over"; tx.clearRect(0, 0, 220, 400); tx.drawImage(img, 0, 0); tx.globalCompositeOperation = "source-in"; tx.fillStyle = col; tx.fillRect(0, 0, 220, 400); x.drawImage(tint, dx, dy); };
  const F = (s, b) => `${b ? "700 " : "600 "}${s}px Bahnschrift, "Segoe UI", sans-serif`;
  const bar = (x, px, py, w, p, col, h = 10) => { x.globalAlpha = 0.22; x.fillStyle = col; x.fillRect(px, py, w, h); x.globalAlpha = 1; x.fillRect(px, py, w * Math.max(0, Math.min(1, p)), h); };
  const row = (x, px, py, w, k, v, p, col, warn) => { x.font = F(21); x.fillStyle = col; x.fillText(k, px, py); x.textAlign = "right"; x.fillStyle = warn ? "#ff5a4a" : "#f2fbff"; x.fillText(v, px + w, py); x.textAlign = "left"; if (p != null) bar(x, px, py + 9, w, p, warn ? "#ff5a4a" : col, 7); };
  const hist = new Float32Array(120); let page = 0, pageT = 0;

  const draw = {
    reactor(x, t, f, col) {
      const cx = 215, cy = 285; x.strokeStyle = col; x.lineWidth = 3;
      for (const [r, n, s, w] of [[165, 60, 0.2, 10], [138, 10, -0.5, 18], [104, 24, 0.8, 5]]) { x.lineWidth = w; x.setLineDash([(PI2 * r) / n * 0.62, (PI2 * r) / n * 0.38]); x.lineDashOffset = t * s * 60; x.globalAlpha = w > 9 ? 0.75 : 0.5; x.beginPath(); x.arc(cx, cy, r, 0, PI2); x.stroke(); } x.setLineDash([]); x.globalAlpha = 1;
      x.lineWidth = 4; for (let i = 0; i < 64; i++) { const v = f.bands[i < 32 ? i * 2 : (63 - i) * 2], a = (i / 64) * PI2 - Math.PI / 2, r = 52 + v * 44; x.globalAlpha = 0.35 + v * 0.65; x.beginPath(); x.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.stroke(); } x.globalAlpha = 1;
      x.fillStyle = "#fff"; x.font = F(30, 1); x.textAlign = "center"; x.fillText(Math.round(100 + f.energy * 220) + "%", cx, cy + 11); x.textAlign = "left";
      row(x, 450, 112, 530, "CORE OUTPUT", (3.2 + f.energy * 5.6).toFixed(2) + " GJ/S", 0.4 + f.energy * 0.6, col); row(x, 450, 172, 530, "LOW BAND", (f.bass * 100).toFixed(0) + " %", f.bass, col); row(x, 450, 232, 530, "MID BAND", (f.mid * 100).toFixed(0) + " %", f.mid, col); row(x, 450, 292, 530, "HIGH BAND", (f.treble * 100).toFixed(0) + " %", f.treble, col);
      row(x, 450, 352, 530, "SYNC", f.live ? `AUDIO LOCK / ${f.beatCount} BEATS` : "STANDBY", null, col);
      hist.copyWithin(0, 1); hist[119] = f.energy; x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 120; i++) { const y = 480 - hist[i] * 95; i ? x.lineTo(450 + i * 4.45, y) : x.moveTo(450, y); } x.stroke();
    },
    blueprint(x, t, f, col, s) {
      x.strokeStyle = col; x.lineWidth = 1; x.globalAlpha = 0.13; x.beginPath(); for (let i = 24; i < 520; i += 32) { x.moveTo(i, 70); x.lineTo(i, 494); } for (let j = 78; j < 494; j += 32) { x.moveTo(20, j); x.lineTo(510, j); } x.stroke(); x.globalAlpha = 1;
      ghost(x, front, 30, 86, col); ghost(x, profile, 275, 86, col);
      const sy = s.scan ? 486 - s.scan * 3.9 : 92 + ((t * 50) % 390); x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); x.moveTo(24, sy); x.lineTo(506, sy); x.stroke();
      const working = s.arms.filter((a) => a.state === "WORK").length;
      row(x, 550, 112, 430, "FINISH", s.suit, null, col); row(x, 550, 162, 430, "GLTF SHELL", "143,022 FACETS", null, col);
      row(x, 550, 212, 430, "SUIT SCAN", s.scan ? Math.round(s.scan) + " %" : "NOMINAL", s.scan ? s.scan / 100 : 1, col); row(x, 550, 278, 430, "SERVICE ARMS", `${working} / ${Math.min(4, s.arms.length)} ENGAGED`, working / 4, col);
      NODE_DATA.slice(3, 7).forEach((n, i) => row(x, 550, 344 + i * 42, 430, n.name, n.integrity + " %", null, col, n.status === "warning"));
    },
    drones(x, t, f, col, s) {
      const cx = 235, cy = 285, k = 15.5; x.strokeStyle = col; x.lineWidth = 2; for (const r of [195, 130, 65]) { x.globalAlpha = 0.45; x.beginPath(); x.arc(cx, cy, r, 0, PI2); x.stroke(); }
      const a = (t * 1.5) % PI2, g = x.createConicGradient ? x.createConicGradient(a - 1, cx, cy) : null; if (g) { g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.158, col); g.addColorStop(0.16, "rgba(0,0,0,0)"); x.fillStyle = g; x.globalAlpha = 0.3; x.beginPath(); x.arc(cx, cy, 195, 0, PI2); x.fill(); } x.globalAlpha = 1;
      const px = (p) => cx + p.x * k, pz = (p) => cy + (p.z + 2) * k; x.strokeRect(cx - 1.6 * k - 12, cy - 0.2 * k - 12, 24, 24);
      x.fillStyle = col; s.robots.forEach((r) => { x.globalAlpha = 0.8; x.fillRect(px(r) - 4, pz(r) - 4, 8, 8); }); x.globalAlpha = 1; x.font = F(17);
      s.drones.forEach((d, i) => { const X = px(d.phys.position), Y = pz(d.phys.position); x.fillStyle = "#fff"; x.beginPath(); x.arc(X, Y, 6, 0, PI2); x.fill(); x.fillText(String(i + 1), X + 10, Y + 6); });
      if (!s.drones.length || !s.dronesOn) { x.fillStyle = col; x.font = F(28, 1); x.fillText("FLEET DOCKED", 490, 260); return; }
      s.drones.forEach((d, i) => { const y = 112 + i * 100, st = d.path.wait > 0 ? "HOLD " + d.path.station : d.role; row(x, 490, y, 490, d.id, st, null, col); x.font = F(19); x.fillStyle = col; x.fillText(`ALT ${d.phys.position.y.toFixed(1)} m`, 490, y + 30); x.fillText(`SPD ${d.phys.velocity.length().toFixed(2)} m/s`, 640, y + 30); x.fillText(`PWR ${Math.round(d.phys.collective * 100)} %`, 845, y + 30); bar(x, 490, y + 42, 490, d.phys.collective, col, 5); });
    },
    ai(x, t, f, col, s) {
      if (t - pageT > 5) { pageT = t; page = (page + 1) % Math.ceil(NODE_DATA.length / 6); }
      const w = 960 / 64; for (let i = 0; i < 64; i++) { const v = f.bands[i]; x.fillStyle = col; x.globalAlpha = 0.35 + v * 0.65; const h = 4 + v * 130; x.fillRect(32 + i * w, 478 - h, w - 4, h); } x.globalAlpha = 1;
      Array.from({ length: 6 }, (_, i) => NODE_DATA[(page * 6 + i) % NODE_DATA.length]).forEach((n, i) => { const c = i % 2, X = 32 + c * 490, Y = 112 + (i >> 1) * 78, warn = n.status === "warning"; row(x, X, Y, 450, `${n.id}  ${n.name}`, n.integrity + " %", n.integrity / 100, col, warn); x.font = F(16); x.globalAlpha = 0.7; x.fillStyle = col; x.fillText(`${n.category}   LINK ${n.signal}   LOAD ${n.throughput}`, X, Y + 38); x.globalAlpha = 1; });
    },
    arms(x, t, f, col, s) {
      const J = ["A1", "A2", "A3", "A4", "A5", "A6"]; x.font = F(17); x.fillStyle = col; J.forEach((j, i) => x.fillText(j, 270 + i * 92, 96));
      s.arms.forEach((a, i) => { const y = 134 + i * 62; x.font = F(21, 1); x.fillStyle = "#f2fbff"; x.fillText(a.label, 32, y); x.font = F(17); x.fillStyle = a.state === "WORK" ? "#ffb52e" : col; x.fillText(a.state, 32, y + 22);
        a.rig.servos.forEach((sv, k) => { x.fillStyle = col; x.font = F(18); x.fillText((sv.feedback * 57.2958).toFixed(0) + "\u00b0", 270 + k * 92, y); bar(x, 270 + k * 92, y + 12, 74, (sv.feedback - sv.min) / (sv.max - sv.min), col, 6); });
        x.textAlign = "right"; x.fillStyle = "#f2fbff"; x.font = F(18); x.fillText((a.err * 100).toFixed(1) + " cm", 985, y); x.textAlign = "left"; });
    },
  };
  const titles = { reactor: "ARC REACTOR // LIVE ENERGY ANALYSIS", blueprint: "ARMOR DIAGNOSTICS", drones: "DRONE & ROBOTICS TRACKING", ai: "J.A.R.V.I.S. // SUBSYSTEM MONITOR", arms: "SERVICE ARMS // INVERSE KINEMATICS" };
  let next = 0, last = 0;
  const paint = (p, t, f) => {
    const x = p.ctx, col = "#" + glowC.getHexString(); x.clearRect(0, 0, W, H); x.fillStyle = "rgba(4,17,30,.72)"; x.fillRect(0, 0, W, H);
    x.strokeStyle = col; x.lineWidth = 3; x.globalAlpha = 0.8; x.beginPath(); x.moveTo(26, 4); x.lineTo(W - 4, 4); x.lineTo(W - 4, H - 26); x.lineTo(W - 26, H - 4); x.lineTo(4, H - 4); x.lineTo(4, 26); x.closePath(); x.stroke();
    x.globalAlpha = 0.2; x.fillStyle = col; x.fillRect(16, 14, W - 32, 44); x.globalAlpha = 1; x.fillRect(16, 14, 6, 44); x.font = F(25, 1); x.fillText(titles[p.mode], 36, 45);
    x.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4); x.beginPath(); x.arc(W - 40, 36, 7, 0, PI2); x.fill(); x.globalAlpha = 1;
    draw[p.mode](x, t, f, col, get()); p.tex.needsUpdate = true;
  };
  return { update(t, f, interval = 0.045) { if (t - last < interval) return; last = t; paint(list[next], t, f); next = (next + 1) % list.length; } };
}
