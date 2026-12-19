// STARK INDUSTRIES // PRIVATE UNDERGROUND ENGINEERING LAB (MARK X)
// Ground-up cinematic 3D multi-level underground laboratory for Lively Wallpaper.
// Procedural PBR architecture, armor display, elevator, conveyor line, glass control room and fans.
// Drones, robotic arms, ground robots, holograms, audio visuals and live displays are added by ./systems/
// (installWorkshopSystems); the simple animations below remain as a per-system fallback.
import * as THREE from "three";
import { buildMark85Armor, SUIT_VARIANTS } from "./armor_mk85.js";
import { installWorkshopSystems } from "./systems/index.js";

// ---- Procedural Canvas Texture Helpers ------------------------------------
function makeCanvas(w = 512, h = 512) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")];
}

function makeTex(c, srgb = true, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}

function createLabFloorTextures() {
  const [c, x] = makeCanvas(1024, 1024);
  const [bc, bx] = makeCanvas(1024, 1024);
  x.fillStyle = "#10141b"; x.fillRect(0, 0, 1024, 1024);
  bx.fillStyle = "#808080"; bx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 320; i++) {
    const px = Math.random() * 1024, py = Math.random() * 1024, r = 24 + Math.random() * 130;
    const g = x.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, Math.random() > 0.5 ? "rgba(180,220,255,0.025)" : "rgba(0,0,0,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  }
  x.strokeStyle = "rgba(4,6,10,0.85)"; x.lineWidth = 4;
  bx.strokeStyle = "#1a1a1a"; bx.lineWidth = 6;
  for (let i = 0; i <= 1024; i += 128) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1024); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke();
    bx.beginPath(); bx.moveTo(i, 0); bx.lineTo(i, 1024); bx.stroke();
    bx.beginPath(); bx.moveTo(0, i); bx.lineTo(1024, i); bx.stroke();
  }
  x.strokeStyle = "rgba(120,190,255,0.07)"; x.lineWidth = 1.5;
  for (let i = 3; i < 1024; i += 128) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1024); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke();
  }
  return { map: makeTex(c, true, 5, 4), bumpMap: makeTex(bc, false, 5, 4) };
}

function createBrushedMetalTextures(hex = "#46505c") {
  const [c, x] = makeCanvas(512, 512);
  const [bc, bx] = makeCanvas(512, 512);
  x.fillStyle = hex; x.fillRect(0, 0, 512, 512);
  bx.fillStyle = "#808080"; bx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1000; i++) {
    const y = Math.random() * 512, sx = Math.random() * 512, len = 50 + Math.random() * 462;
    const l = Math.random() > 0.5;
    x.fillStyle = l ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
    x.fillRect(sx, y, len, 1);
    bx.fillStyle = l ? "rgba(210,210,210,0.16)" : "rgba(45,45,45,0.16)";
    bx.fillRect(sx, y, len, 1);
  }
  return { map: makeTex(c, true, 1, 1), bumpMap: makeTex(bc, false, 1, 1) };
}

function createWallBulkheadTexture() {
  const [c, x] = makeCanvas(512, 512);
  x.fillStyle = "#141820"; x.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    x.fillStyle = y % 64 === 0 ? "#1a202a" : "#12161d";
    x.fillRect(0, y, 512, 30);
    x.fillStyle = "rgba(0,0,0,0.5)";
    x.fillRect(0, y + 30, 512, 2);
  }
  x.strokeStyle = "rgba(0,0,0,0.7)"; x.lineWidth = 5;
  x.strokeRect(2, 2, 508, 508);
  return makeTex(c, true, 4, 2);
}

// ---- Live Holographic Panel Factory ---------------------------------------
function createHoloDisplay(w, h, x, y, z, ry, mode, glowC, parent) {
  const [c, ctx] = makeCanvas(512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0.90, side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.12, h * 1.12), mat);
  mesh.position.set(x, y, z); mesh.rotation.y = ry;
  parent.add(mesh);
  return { ctx, tex, mode, mesh };
}

function drawHoloDisplay(sc, t, lv, bins, suitName, scanPct, glowC) {
  const { ctx, tex, mode } = sc;
  const col = "#" + glowC.getHexString();
  ctx.clearRect(0, 0, 512, 256);
  ctx.fillStyle = "rgba(3, 14, 26, 0.72)";
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = col; ctx.lineWidth = 2.5;
  ctx.strokeRect(5, 5, 502, 246);
  ctx.fillStyle = col; ctx.globalAlpha = 0.18;
  ctx.fillRect(8, 8, 496, 28);
  ctx.globalAlpha = 1;
  ctx.font = "bold 14px monospace";

  if (mode === "reactor") {
    ctx.fillText("ARC REACTOR // LIVE ENERGY ANALYSIS", 18, 27);
    const cx = 105, cy = 148;
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    [66, 48, 28].forEach((r) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.6;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30);
      ctx.lineTo(cx + Math.cos(a) * (54 + lv * 14), cy + Math.sin(a) * (54 + lv * 14)); ctx.stroke();
    }
    ctx.font = "12px monospace";
    const rows = [
      ["CORE OUTPUT", (3.2 + lv * 5.6).toFixed(2) + " GJ/S", 0.65 + lv * 0.35],
      ["PLASMA TEMP", Math.round(4100 + lv * 1900) + " K", 0.55 + lv * 0.4],
      ["MAG CONTAIN", "99.94%", 0.98],
      ["GRID SYNC",   lv > 0.04 ? "AUDIO LOCK" : "STANDBY", 0.4 + lv * 0.6],
    ];
    rows.forEach(([k, val, p], i) => {
      const y = 72 + i * 44;
      ctx.fillStyle = col; ctx.fillText(k, 204, y);
      ctx.fillStyle = "#ffffff"; ctx.fillText(val, 395, y);
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(204, y + 8, 280, 10);
      ctx.fillStyle = col; ctx.globalAlpha = 0.75; ctx.fillRect(206, y + 10, 276 * Math.min(1, p), 6);
      ctx.globalAlpha = 1;
    });
  } else if (mode === "blueprint") {
    ctx.fillText(`ENGINEERING BLUEPRINT // ${suitName}`, 18, 27);
    ctx.strokeStyle = "rgba(93,232,255,0.16)"; ctx.lineWidth = 1;
    for (let i = 20; i < 492; i += 28) { ctx.beginPath(); ctx.moveTo(i, 42); ctx.lineTo(i, 242); ctx.stroke(); }
    for (let j = 42; j < 242; j += 28) { ctx.beginPath(); ctx.moveTo(20, j); ctx.lineTo(492, j); ctx.stroke(); }
    const cx = 135; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, 78, 18, 22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(cx - 36, 106, 72, 58);
    ctx.strokeRect(cx - 58, 108, 18, 56); ctx.strokeRect(cx + 40, 108, 18, 56);
    ctx.strokeRect(cx - 26, 168, 22, 62); ctx.strokeRect(cx + 4, 168, 22, 62);
    const sy = 52 + ((t * 42) % 180);
    ctx.strokeStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(65, sy); ctx.lineTo(205, sy); ctx.stroke();
    ctx.fillStyle = col; ctx.font = "12px monospace";
    const specs = [
      "ALLOY: GOLD-TITANIUM NANO",
      "ACTUATORS: 142 SERVO-NODES",
      "FLIGHT THRUST: 14.8 KN",
      `SUIT SCAN: ${scanPct > 0 ? Math.round(scanPct) + "%" : "NOMINAL"}`,
      "REPULSOR BUS: CHARGED",
    ];
    specs.forEach((s, i) => ctx.fillText(s, 240, 78 + i * 34));
  } else if (mode === "drones") {
    ctx.fillText("AUTONOMOUS DRONE & ROBOTICS TRACKING", 18, 27);
    const rx = 110, ry = 148, rr = 74;
    ctx.strokeStyle = col; ctx.lineWidth = 1.4;
    [rr, rr * 0.66, rr * 0.33].forEach((r) => { ctx.beginPath(); ctx.arc(rx, ry, r, 0, Math.PI * 2); ctx.stroke(); });
    const ang = (t * 1.5) % (Math.PI * 2);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(ang) * rr, ry + Math.sin(ang) * rr); ctx.stroke();
    [[0.4, 0.25], [-0.5, 0.3], [0.2, -0.55], [-0.35, -0.4], [0.5, -0.1]].forEach(([bx, by], i) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(rx + bx * rr, ry + by * rr, 3.2 + Math.sin(t * 5 + i), 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = col; ctx.font = "11.5px monospace";
    [
      "SCOUT-01  [ORB]   : PATROL OK",
      "QUAD-02   [ROTOR] : MEZZANINE",
      "INSP-03   [SUIT]  : SCANNING",
      "CARGO-04  [TRANS] : ASSEMBLY",
      "DUM-E / ROVER-02  : FLOOR OPS",
      "ANDROID-01        : BENCH OPS",
    ].forEach((ln, i) => ctx.fillText(ln, 212, 72 + i * 28));
  } else if (mode === "ai") {
    ctx.fillText("J.A.R.V.I.S. // WORKSHOP AI & SPECTRUM", 18, 27);
    const barCount = 32, bw = 468 / barCount;
    for (let i = 0; i < barCount; i++) {
      const v = bins && bins.length ? bins[Math.min(bins.length - 1, Math.floor((i / barCount) * bins.length))] : 0.04;
      const bh = Math.max(5, Math.min(132, v * 145));
      ctx.fillStyle = col; ctx.globalAlpha = 0.35 + v * 0.65;
      ctx.fillRect(22 + i * bw, 212 - bh, bw - 3, bh);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff"; ctx.font = "12px monospace";
    ctx.fillText(`AI STATUS: ONLINE   //   ELEVATOR: AUTO   //   CONVEYOR: ACTIVE`, 22, 238);
  }
  tex.needsUpdate = true;
}

// ---- Main Underground Laboratory Builder ----------------------------------
export function buildUndergroundLab(scene) {
  const lab = new THREE.Group();
  scene.add(lab);

  const floorTex = createLabFloorTextures();
  const metalTex = createBrushedMetalTextures("#4a5564");
  const wallTex = createWallBulkheadTexture();

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex.map, bumpMap: floorTex.bumpMap, bumpScale: 0.02, roughness: 0.46, metalness: 0.42 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.62, metalness: 0.48 });
  const titanium = new THREE.MeshStandardMaterial({ map: metalTex.map, bumpMap: metalTex.bumpMap, bumpScale: 0.012, roughness: 0.28, metalness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x13171f, bumpMap: metalTex.bumpMap, bumpScale: 0.01, roughness: 0.48, metalness: 0.72 });
  const red = new THREE.MeshStandardMaterial({ color: 0xa4101a, roughness: 0.2, metalness: 0.9 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xebb838, roughness: 0.18, metalness: 0.96 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8ad4ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.10, envMapIntensity: 0.45, depthWrite: false });

  const glowC = new THREE.Color(0x38dcff);
  const glow2C = new THREE.Color(0xff2e3b);
  // Emissive strips bypass tone mapping so they keep the exact HUD accent instead of clipping to white.
  const glow = new THREE.MeshBasicMaterial({ color: glowC, toneMapped: false });
  const amberGlow = new THREE.MeshBasicMaterial({ color: 0xffa028 });
  const redGlow = new THREE.MeshBasicMaterial({ color: 0xff2e3b });
  const glows = [glow];

  const box = (w, h, d, mat, x, y, z, parent = lab) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.castShadow = true; m.receiveShadow = true;
    m.position.set(x, y, z); parent.add(m); return m;
  };
  const cyl = (rt, rb, h, mat, x, y, z, parent = lab, seg = 24) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.castShadow = true; m.receiveShadow = true;
    m.position.set(x, y, z); parent.add(m); return m;
  };

  // =========================================================================
  // 1. MASSIVE UNDERGROUND ARCHITECTURE (2 FLOORS, ARCHES, CONTROL ROOM, FANS)
  // =========================================================================
  const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(30, 0.3, 24), floorMat);
  mainFloor.position.set(0, -0.15, -2); mainFloor.receiveShadow = true; lab.add(mainFloor);

  // Back, Left & Right Massive Bulkhead Walls
  box(30, 11.5, 0.5, wallMat, 0, 5.75, -12.2);
  box(0.5, 11.5, 24, wallMat, -13.5, 5.75, -2);
  box(0.5, 11.5, 24, wallMat, 13.5, 5.75, -2);

  // Structural Steel I-Beam Pillars & Overhead Ribbed Ceiling Arches
  [-10, -5, 0, 5, 10].forEach((px) => {
    box(0.65, 11.2, 0.75, dark, px, 5.6, -11.8);
    box(0.08, 10.6, 0.08, glow, px, 5.5, -11.4);
  });
  [-10, -5, 0, 5].forEach((pz) => {
    box(27, 0.45, 0.55, dark, 0, 10.6, pz);
    box(25, 0.06, 0.14, glow, 0, 10.34, pz);
  });

  // Glowing Floor Energy Conduits
  [-6, 0, 6].forEach((cx) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.10, 20), glow);
    strip.rotation.x = -Math.PI / 2; strip.position.set(cx, 0.012, -2); lab.add(strip);
  });

  // Upper Mezzanine Balcony (Y = 4.6)
  box(26.5, 0.32, 4.6, dark, 0, 4.6, -9.8);
  box(26.5, 0.06, 0.10, glow, 0, 4.62, -7.48);
  // Glass Safety Railing along Mezzanine
  const mezRail = new THREE.Mesh(new THREE.BoxGeometry(26.0, 1.05, 0.06), glass);
  mezRail.position.set(0, 5.28, -7.52); lab.add(mezRail);
  box(26.2, 0.06, 0.08, titanium, 0, 5.82, -7.52);

  // Glass-Walled Control Room (Upper Left Mezzanine)
  const ctrlRoom = new THREE.Group();
  ctrlRoom.position.set(-7.6, 4.76, -9.5);
  lab.add(ctrlRoom);
  box(7.2, 0.15, 4.2, dark, 0, 3.6, 0, ctrlRoom);
  const crFront = new THREE.Mesh(new THREE.BoxGeometry(7.0, 3.5, 0.08), glass);
  crFront.position.set(0, 1.75, 2.05); ctrlRoom.add(crFront);
  const crSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.5, 4.1), glass);
  crSide.position.set(3.5, 1.75, 0); ctrlRoom.add(crSide);
  box(5.6, 0.9, 0.9, titanium, 0, 0.45, 0.4, ctrlRoom); // interior console desk
  box(5.4, 0.05, 0.1, glow, 0, 0.93, 0.85, ctrlRoom);
  const welder = new THREE.PointLight(0xbfe2ff, 0, 5.5, 1.6); lab.add(welder); // shared by every welding tool

  // 2 Massive Animated Industrial Exhaust Fans (Back Wall, Upper Level)
  const fans = [];
  [-1.2, 5.4].forEach((fx) => {
    const fg = new THREE.Group();
    fg.position.set(fx, 7.6, -11.7);
    lab.add(fg);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.18, 12, 36), dark);
    fg.add(frame);
    const backGlow = new THREE.Mesh(new THREE.CircleGeometry(1.62, 32), new THREE.MeshBasicMaterial({ color: 0x0c3452 }));
    backGlow.position.z = -0.18; fg.add(backGlow);
    const hub = new THREE.Group();
    fg.add(hub);
    cyl(0.32, 0.32, 0.28, titanium, 0, 0, 0, hub, 16).rotation.x = Math.PI / 2;
    for (let b = 0; b < 6; b++) {
      const ba = (b / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.48, 0.05), titanium);
      blade.position.set(Math.cos(ba) * 0.82, Math.sin(ba) * 0.82, 0);
      blade.rotation.z = ba + Math.PI / 2;
      blade.rotation.x = 0.25;
      hub.add(blade);
    }
    fans.push(hub);
  });

  // Illuminated 2-Story Arc Reactor Energy Core (Back-Center-Left)
  const coreTower = new THREE.Group();
  coreTower.position.set(-7.6, 0, -4.8);
  lab.add(coreTower);
  cyl(1.45, 1.65, 0.4, dark, 0, 0.2, 0, coreTower, 32);
  cyl(1.45, 1.45, 0.4, dark, 0, 4.4, 0, coreTower, 32);
  const plasmaColMat = new THREE.MeshBasicMaterial({ toneMapped: false, color: glowC, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  glows.push(plasmaColMat);
  const plasmaCol = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 4.0, 24), plasmaColMat);
  plasmaCol.position.y = 2.3; coreTower.add(plasmaCol);
  const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 4.0, 28, 1, true), glass);
  glassCyl.position.y = 2.3; coreTower.add(glassCyl);
  const coreRings = [];
  [1.1, 2.3, 3.5].forEach((ry) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 10, 36), glow);
    r.rotation.x = Math.PI / 2; r.position.y = ry; coreTower.add(r);
    coreRings.push(r);
  });
  const coreLight = new THREE.PointLight(0x38dcff, 4.0, 12);
  coreLight.position.set(0, 2.3, 0); coreTower.add(coreLight);

  // Large Mechanical Hydraulic Elevator Platform (Far Right)
  const elevator = new THREE.Group();
  elevator.position.set(10.2, 0.2, -7.2);
  lab.add(elevator);
  box(3.8, 0.28, 3.6, titanium, 0, 0, 0, elevator);
  box(3.9, 0.06, 3.7, amberGlow, 0, 0.15, 0, elevator);
  [-1.85, 1.85].forEach((ex) => {
    box(0.18, 10.2, 0.18, dark, 10.2 + ex, 5.1, -8.9);
    box(0.18, 10.2, 0.18, dark, 10.2 + ex, 5.1, -5.5);
  });
  // Cargo crate riding the elevator
  box(1.3, 1.1, 1.2, dark, 0, 0.70, 0, elevator);
  box(1.34, 0.06, 1.24, glow, 0, 0.95, 0, elevator);

  // =========================================================================
  // 2. MAIN ATTRACTION: IRON MAN SUIT DISPLAY + SECONDARY ASSEMBLY STATION
  // =========================================================================
  const SUIT_POS = { x: -1.6, z: -2.2 };
  const primarySuit = buildMark85Armor({ titanium, dark, glow }, glows);
  primarySuit.position.set(SUIT_POS.x, 0, SUIT_POS.z);
  primarySuit.rotation.y = 0.22;
  primarySuit.scale.setScalar(1.22);
  lab.add(primarySuit);

  // Secondary Armor Assembly Station + Conveyor Belt + Robotic Arm Holding Helmet
  const asmGroup = new THREE.Group();
  asmGroup.position.set(5.4, 0, -1.6);
  lab.add(asmGroup);
  // Moving Conveyor Belt
  box(5.6, 0.75, 1.45, dark, 0, 0.375, 0, asmGroup);
  box(5.65, 0.04, 1.50, titanium, 0, 0.76, 0, asmGroup);
  const beltItems = [];
  for (let i = 0; i < 4; i++) {
    const item = new THREE.Group();
    item.position.set(-2.2 + i * 1.45, 0.88, 0);
    asmGroup.add(item);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.34), i % 2 ? red : gold);
    item.add(plate);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), glow);
    item.add(core);
    beltItems.push(item);
  }
  // Overhead Welding Arm above Conveyor
  const convArm = new THREE.Group(); convArm.position.set(0, 0.78, -0.95); asmGroup.add(convArm);
  cyl(0.22, 0.26, 0.4, dark, 0, 0.2, 0, convArm, 16);
  const cArm1 = new THREE.Group(); cArm1.position.y = 0.42; convArm.add(cArm1);
  box(0.11, 1.25, 0.11, titanium, 0, 0.62, 0, cArm1);
  const cArm2 = new THREE.Group(); cArm2.position.y = 1.25; cArm1.add(cArm2);
  box(0.09, 0.95, 0.09, dark, 0, 0.25, 0.38, cArm2).rotation.x = 1.1;

  // Dedicated Robotic Arm Holding a Glowing Iron Man Helmet (Left-Foreground Workbench)
  const bench = new THREE.Group();
  bench.position.set(-6.8, 0, 2.2);
  bench.rotation.y = 0.42;
  lab.add(bench);
  box(3.4, 0.12, 1.35, dark, 0, 0.96, 0, bench);
  box(3.45, 0.04, 1.4, titanium, 0, 1.02, 0, bench);
  [-1.5, 1.5].forEach((lx) => box(0.16, 0.96, 1.15, titanium, lx, 0.48, 0, bench));
  const helmArm = new THREE.Group(); helmArm.position.set(-0.9, 1.04, -0.25); bench.add(helmArm);
  cyl(0.16, 0.20, 0.16, dark, 0, 0.08, 0, helmArm, 16);
  const hArm1 = new THREE.Group(); hArm1.position.y = 0.16; helmArm.add(hArm1);
  box(0.07, 0.65, 0.07, titanium, 0, 0.32, 0, hArm1);
  const hArm2 = new THREE.Group(); hArm2.position.y = 0.65; hArm1.add(hArm2);
  box(0.06, 0.55, 0.06, dark, 0.22, 0.14, 0, hArm2).rotation.z = -1.1;
  // Held Iron Man Helmet
  const heldHelm = new THREE.Group(); heldHelm.position.set(0.50, 0.24, 0); hArm2.add(heldHelm);
  const hhSkull = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 14), red); hhSkull.scale.set(0.88, 1.06, 1.02); heldHelm.add(hhSkull);
  const hhFace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.10), gold); hhFace.position.set(0, -0.02, 0.14); heldHelm.add(hhFace);
  [-0.055, 0.055].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.018, 0.02), glow);
    eye.position.set(ex, 0.03, 0.20); heldHelm.add(eye);
  });

  // Suspended Armor Components Hanging from Ceiling Gantry Hooks
  const suspended = [];
  [[2.5, 6.2, -5.5], [4.2, 5.8, -5.2]].forEach(([sx, sy, sz], i) => {
    const sg = new THREE.Group(); sg.position.set(sx, sy, sz); lab.add(sg);
    cyl(0.025, 0.025, 4.2, titanium, 0, 2.1, 0, sg, 8);
    const part = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.78, 0.32), i === 0 ? red : gold);
    sg.add(part);
    const pGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 16), glow);
    pGlow.rotation.x = Math.PI / 2; sg.add(pGlow);
    suspended.push(sg);
  });

  // =========================================================================
  // 3. MOVING ROBOTS, HUMANOID ASSISTANT & 4 AUTONOMOUS FLYING DRONES
  // =========================================================================
  // Humanoid Robotic Assistant ("STARK-BOT") working at the Secondary Station
  const android = new THREE.Group();
  android.position.set(3.2, 0, -3.4);
  android.rotation.y = -0.5;
  lab.add(android);
  [-0.16, 0.16].forEach((lx) => cyl(0.075, 0.065, 0.95, titanium, lx, 0.48, 0, android, 12));
  box(0.52, 0.68, 0.28, dark, 0, 1.32, 0, android);
  box(0.14, 0.14, 0.30, glow, 0, 1.38, 0.02, android);
  const andHead = new THREE.Group(); andHead.position.set(0, 1.82, 0); android.add(andHead);
  box(0.24, 0.26, 0.24, titanium, 0, 0, 0, andHead);
  box(0.18, 0.05, 0.04, glow, 0, 0.02, 0.12, andHead);
  const andArmL = new THREE.Group(); andArmL.position.set(-0.34, 1.56, 0); android.add(andArmL);
  cyl(0.055, 0.05, 0.62, titanium, 0, -0.30, 0.15, andArmL, 10).rotation.x = -0.5;
  const andArmR = new THREE.Group(); andArmR.position.set(0.34, 1.56, 0); android.add(andArmR);
  cyl(0.055, 0.05, 0.62, titanium, 0, -0.30, 0.15, andArmR, 10).rotation.x = -0.5;

  // 2 Wheeled Maintenance Robots (DUM-E & ROVER-02) + Welding Sparks
  function makeWheeledBot(colorMat) {
    const bot = new THREE.Group();
    lab.add(bot);
    cyl(0.45, 0.50, 0.16, dark, 0, 0.14, 0, bot, 8);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.018, 8, 28), glow);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.22; bot.add(ring);
    const tur = new THREE.Group(); tur.position.y = 0.26; bot.add(tur);
    cyl(0.18, 0.22, 0.34, titanium, 0, 0.17, 0, tur, 16);
    const s1 = new THREE.Group(); s1.position.y = 0.36; tur.add(s1);
    box(0.11, 0.95, 0.11, colorMat, 0, 0.48, 0, s1);
    const s2 = new THREE.Group(); s2.position.y = 0.95; s1.add(s2);
    box(0.085, 0.78, 0.085, titanium, 0.34, 0.16, 0, s2).rotation.z = -1.15;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    tip.position.set(0.70, 0.28, 0); s2.add(tip);
    return { bot, tur, s1, s2, tip };
  }
  const dumE = makeWheeledBot(titanium);
  const rover2 = makeWheeledBot(gold);
  // Welding sparks attached to DUM-E
  const SPARK_N = 32, sparkPos = new Float32Array(SPARK_N * 3);
  const sparkVel = Array.from({ length: SPARK_N }, () => new THREE.Vector3());
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0x9be8ff, size: 0.065, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  dumE.tip.add(sparks);
  const resetSpark = (i) => {
    sparkPos[i * 3] = 0; sparkPos[i * 3 + 1] = 0; sparkPos[i * 3 + 2] = 0;
    sparkVel[i].set((Math.random() - 0.5) * 0.055, (Math.random() - 0.15) * 0.055, (Math.random() - 0.5) * 0.055);
  };
  for (let i = 0; i < SPARK_N; i++) resetSpark(i);

  // 4 Autonomous Flying Drones
  const droneGroup = new THREE.Group();
  lab.add(droneGroup);
  const droneBeamMat = new THREE.MeshBasicMaterial({ toneMapped: false, color: glowC, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  glows.push(droneBeamMat);

  // Drone 1: Orb Scout
  const dScout = new THREE.Group(); droneGroup.add(dScout);
  dScout.add(new THREE.Mesh(new THREE.SphereGeometry(0.20, 18, 14), titanium));
  const dsHalo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 8, 32), glow); dsHalo.rotation.x = Math.PI / 2; dScout.add(dsHalo);
  const dsCone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.5, 18, 1, true), droneBeamMat); dsCone.position.y = -0.9; dScout.add(dsCone);
  dScout.userData.halo = dsHalo;

  // Drone 2: Quad-Rotor Utility
  const dQuad = new THREE.Group(); droneGroup.add(dQuad);
  dQuad.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.12, 8), dark));
  const qRotors = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const dx = Math.cos(a) * 0.38, dz = Math.sin(a) * 0.38;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.04), titanium);
    arm.position.set(dx * 0.5, 0, dz * 0.5); arm.rotation.y = -a; dQuad.add(arm);
    const duct = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 6, 20), glow);
    duct.rotation.x = Math.PI / 2; duct.position.set(dx, 0, dz); dQuad.add(duct);
    const rot = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.008, 0.03), droneBeamMat);
    rot.position.set(dx, 0.01, dz); dQuad.add(rot); qRotors.push(rot);
  }

  // Drone 3: Suit Inspector Drone with Laser
  const dInsp = new THREE.Group(); droneGroup.add(dInsp);
  dInsp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.10, 6), gold));
  const diRing = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.012, 6, 6), glow); diRing.rotation.x = Math.PI / 2; dInsp.add(diRing);
  const diLaserGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0.18), new THREE.Vector3(0, 0, 1.2)]);
  const diLaser = new THREE.Line(diLaserGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
  dInsp.add(diLaser);

  // Drone 4: Component Carrier Drone (carries glowing armor module)
  const dCargo = new THREE.Group(); droneGroup.add(dCargo);
  dCargo.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.32), dark));
  [-0.26, 0.26].forEach((cx) => {
    const thr = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 20), glow);
    thr.rotation.x = Math.PI / 2; thr.position.set(cx, 0, 0); dCargo.add(thr);
  });
  const payload = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.22), red);
  payload.position.y = -0.24; dCargo.add(payload);

  // =========================================================================
  // 4. FLOATING 3D HOLOGRAPHIC DISPLAYS & ROTATING 3D ARMOR HOLOGRAM
  // =========================================================================
  // Central-Right Holographic Table with Rotating 3D Wireframe Armor Model
  const holoTable = new THREE.Group();
  holoTable.position.set(2.4, 0, 2.2);
  lab.add(holoTable);
  cyl(1.15, 1.32, 0.20, dark, 0, 0.10, 0, holoTable, 8);
  cyl(0.90, 0.98, 0.78, dark, 0, 0.50, 0, holoTable, 8);
  cyl(1.08, 1.12, 0.08, titanium, 0, 0.92, 0, holoTable, 8);
  const htRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.52, 48), glow);
  htRing.rotation.x = -Math.PI / 2; htRing.position.y = 0.97; holoTable.add(htRing);

  const holoModel = new THREE.Group(); holoModel.position.y = 2.18; holoTable.add(holoModel);
  const hmWire = new THREE.MeshBasicMaterial({ toneMapped: false, color: glowC, wireframe: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const hmSolid = new THREE.MeshBasicMaterial({ toneMapped: false, color: glowC, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  glows.push(hmWire, hmSolid);
  const hmCone = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.38, 1.25, 32, 1, true), droneBeamMat);
  hmCone.position.y = -0.62; holoModel.add(hmCone);
  // Wireframe 3D Armor Bust + Orbiting Rings
  const hTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.62, 8, 3), hmWire); holoModel.add(hTorso);
  const hHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), hmWire); hHead.position.y = 0.52; holoModel.add(hHead);
  const hRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.012, 8, 64), hmSolid); hRing1.rotation.x = Math.PI / 2.2; holoModel.add(hRing1);
  const hRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.010, 8, 64), hmSolid); hRing2.rotation.set(0.6, 0, 1.1); holoModel.add(hRing2);
  const holoLight = new THREE.PointLight(0x38dcff, 3.0, 9);
  holoLight.position.set(2.4, 2.5, 2.2); lab.add(holoLight);

  // 4 Floating Live-Animated Holographic Screens Distributed Across the Lab
  const holoDisplays = [
    createHoloDisplay(2.6, 1.3, -5.6, 2.65, -4.2, 0.45, "reactor", glowC, lab),
    createHoloDisplay(2.4, 1.2, -6.5, 2.05, 1.9, 0.42, "blueprint", glowC, lab),
    createHoloDisplay(2.6, 1.3, 4.6, 2.85, -4.6, -0.35, "drones", glowC, lab),
    createHoloDisplay(2.8, 1.4, 0.6, 5.95, -7.2, 0.0, "ai", glowC, lab),
    createHoloDisplay(2.5, 1.25, 7.5, 2.25, 0.9, -0.62, "arms", glowC, lab),
  ];

  // Blinking Status Indicator Lights
  const indicators = [];
  [[-10, 4.9, -11.3], [-5, 4.9, -11.3], [5, 4.9, -11.3], [10, 4.9, -11.3], [8.4, 4.9, -5.5]].forEach(([ix, iy, iz], i) => {
    const im = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), i % 2 ? redGlow.clone() : amberGlow.clone());
    im.position.set(ix, iy, iz); lab.add(im);
    indicators.push(im);
  });

  // Atmospheric Dust Motes & Rising Steam Vents
  const DUST_N = 220, dustArr = new Float32Array(DUST_N * 3);
  for (let i = 0; i < DUST_N; i++) {
    dustArr[i * 3] = (Math.random() - 0.5) * 24;
    dustArr[i * 3 + 1] = Math.random() * 9.5;
    dustArr[i * 3 + 2] = -11 + Math.random() * 19;
  }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(dustArr, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0x9ce2ff, size: 0.045, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const dust = new THREE.Points(dustGeo, dustMat); lab.add(dust);
  glows.push(dustMat);

  // ---- Cinematic Underground Lighting -------------------------------------
  scene.add(new THREE.HemisphereLight(0x8ec2ff, 0x0a0e16, 0.65));
  const suitSpot = new THREE.SpotLight(0xffe6bc, 5.2, 22, Math.PI / 5.2, 0.72, 1.2);
  const goldKey = new THREE.PointLight(0xffd28a, 2.8, 10, 1.6);
  goldKey.position.set(1.8, 4.2, 1.6); scene.add(goldKey);
  const crimsonRim = new THREE.PointLight(0xff2a38, 2.2, 9, 1.8);
  crimsonRim.position.set(-4.2, 3.2, -3.8); scene.add(crimsonRim);
  suitSpot.position.set(0.5, 8.8, 3.2);
  suitSpot.target = primarySuit;
  suitSpot.castShadow = true;
  suitSpot.shadow.mapSize.set(1024, 1024);
  scene.add(suitSpot);

  const rimBlue = new THREE.PointLight(0x28c8ff, 4.5, 18, 1.5);
  rimBlue.position.set(-2.5, 4.5, -5.5); scene.add(rimBlue);

  const warmFill = new THREE.PointLight(0xff6b35, 2.2, 16, 1.6);
  warmFill.position.set(7.5, 4.2, 1.5); scene.add(warmFill);

  // ---- State & Animation Loop ---------------------------------------------
  let robotsActive = true, dronesActive = true, faceplateOpen = false;
  let currentSuitKey = "mk85";
  let scanActive = false, scanStart = 0, scanProgress = 0, lastT = 0, lastScreenT = 0, faceAngle = 0;

  // ---- Upgraded systems (async: they swap in once their models are loaded) ----
  const own = {}; let ext = null;
  const ready = installWorkshopSystems({
    lab, own, glowC, glow2C, primarySuit, SUIT_POS, mats: { titanium, dark, red, gold, glass, glow }, chest: new THREE.Vector3(0, 2.235, 0.36),
    droneGroup, scout: dScout, oldDrones: [dQuad, dInsp, dCargo], dumE, rover2, oldSparks: sparks, asmGroup, beltItems, convArm, bench, helmArm, heldHelm,
    holoModel, oldBust: [hTorso, hHead], coreTower, plasmaCol, holoDisplays, welder, fans, elevator, android, suspended, indicators, coreRings, dust,
    movingParts: [dumE.tur, dumE.s1, dumE.s2, rover2.tur, rover2.s1, rover2.s2, andHead, andArmL, andArmR],
    suitName: () => SUIT_VARIANTS[currentSuitKey].name, scanProgress: () => scanProgress,
  }).then((e) => { ext = e; return e; }).catch((e) => { console.error("Workshop systems failed to start", e); return null; });
  let scanFade = 0;

  return {
    ready, floor: mainFloor,
    setVisualizer(v) { ready.then((e) => e && e.setVisualizer(!!v)); },
    setAccent(hex, hex2) {
      const col = new THREE.Color(hex);
      if (hex2) glow2C.set(hex2);
      glowC.copy(col);
      glows.forEach((m) => { if (m && m.color) m.color.copy(col); });
      coreLight.color.copy(col);
      holoLight.color.copy(col);
      rimBlue.color.copy(col);
    },
    setSuitVariant(key) {
      currentSuitKey = SUIT_VARIANTS[key] ? key : "mk85";
      primarySuit.userData.applyVariant(currentSuitKey);
    },
    setRobotsActive(v) { robotsActive = !!v; },
    setDronesActive(v) { dronesActive = !!v; droneGroup.visible = dronesActive; },
    setFaceplateOpen(v) { faceplateOpen = !!v; },
    triggerSuitScan() { scanActive = true; scanStart = lastT; scanProgress = 1; },
    getState() {
      return { suit: currentSuitKey, suitName: SUIT_VARIANTS[currentSuitKey].name, robots: robotsActive, drones: dronesActive, faceplateOpen, scanActive, scanProgress: Math.round(scanProgress) };
    },
    tick(t, level = 0, bins = null, dt = 1 / 30) {
      lastT = t;
      const audio = ext ? ext.update(t, dt, { robotsActive, scanActive, scanFade }) : null, beat = audio ? audio.beatPulse : 0;
      const u = primarySuit.userData;

      // Primary Armor Inspection Rotation & Audio-Reactive Core/Flaps
      u.turntable.rotation.y = scanActive ? (t - scanStart) * 0.55 : Math.sin(t * 0.18) * 0.35;
      u.head.rotation.y = Math.sin(t * 0.42) * 0.22;
      faceAngle += ((faceplateOpen ? -1.15 : 0) - faceAngle) * 0.12;
      u.faceplate.rotation.x = faceAngle;
      u.reactorSpin.rotation.z = t * (0.8 + level * 4.0);
      u.reactorCore.scale.set(1 + level * 0.35, 1, 1 + level * 0.35);
      u.reactorHalo.scale.setScalar(1 + level * 0.45);
      if (u.pulseAudio) u.pulseAudio(level);
      u.flaps.forEach(({ pivot, side, idx }) => {
        pivot.rotation.y = side * (-0.12 - level * 0.45 - (scanActive ? 0.35 : 0) - Math.sin(t * 1.1 + idx) * 0.04);
      });
      if (u.minigun.visible) u.gunBarrels.rotation.z = t * (2.5 + level * 14);

      // Suit Scan Ring & Wireframe
      if (scanActive) {
        const el = t - scanStart;
        if (el > 8.5) { scanActive = false; scanProgress = 0; }
        else {
          const p = Math.min(1, el / 4.2);
          scanProgress = p * 100;
          const fade = el > 6.5 ? Math.max(0, 1 - (el - 6.5) / 2.0) : 1;
          u.scanRing.position.y = 0.5 + p * 3.1;
          u.scanTorusMat.opacity = 0.9 * fade;
          u.scanBandMat.opacity = 0.25 * fade;
          scanFade = fade * Math.min(1, el * 1.5);
        }
      } else {
        u.scanRing.position.y = 1.9 + Math.sin(t * 0.7) * 1.4;
        u.scanTorusMat.opacity = 0.35;
        u.scanBandMat.opacity = 0.08;
        scanFade = 0;
      }

      // Industrial Fans, Elevator, Conveyor Belt, Reactor Core, Suspended Parts
      fans.forEach((f, i) => { f.rotation.z = t * (i === 0 ? 1.8 : -1.5); });
      elevator.position.y = 2.4 + Math.sin(t * 0.22) * 2.15;
      beltItems.forEach((it) => { it.position.x += 0.45 * dt; if (it.position.x > 2.6) it.position.x = -2.6; });
      coreRings.forEach((r, i) => { r.position.y = 1.1 + i * 1.2 + Math.sin(t * 2 + i) * 0.14; r.scale.setScalar(1 + level * 0.18); });
      coreLight.intensity = 3.2 + level * 5.0 + beat * 2.2;
      // Beat-driven rig: warm key breathes with the bass, crimson rim and cool rim trade places on every hit.
      goldKey.intensity = 2.8 + (audio ? audio.bass * 1.2 : 0); crimsonRim.intensity = 2.2 + beat * 3.2; rimBlue.intensity = 4.5 - beat * 1.2 + (audio ? audio.treble * 2.5 : 0);
      suspended.forEach((sg, i) => { sg.rotation.y = Math.sin(t * 0.4 + i) * 0.35; });

      // Rotating 3D Armor Hologram
      holoModel.rotation.y = t * 0.52;
      holoModel.position.y = 2.18 + Math.sin(t * 1.4) * 0.05;
      hRing1.rotation.z = t * 0.6; hRing2.rotation.y = -t * 0.8;
      holoLight.intensity = 2.4 + level * 5.0;

      // Blinking Indicator Lights
      indicators.forEach((im, i) => { im.visible = Math.sin(t * 3.5 + i * 1.3) > -0.2; });

      // Moving Robots & Humanoid Assistant
      if (robotsActive) {
        if (!own.arms) {
          u.maintArms.forEach((ma) => {
            ma.j1.rotation.x = Math.sin(t * 0.65 + ma.phase) * 0.16;
            ma.j2.rotation.x = Math.cos(t * 0.85 + ma.phase) * 0.20;
          });
          cArm1.rotation.z = Math.sin(t * 0.9) * 0.28;
          cArm2.rotation.x = Math.cos(t * 1.2) * 0.22;
          hArm1.rotation.y = Math.sin(t * 0.7) * 0.38;
          heldHelm.rotation.y = Math.sin(t * 1.1) * 0.45;
        }
        andHead.rotation.y = Math.sin(t * 0.8) * 0.35;
        andArmL.rotation.x = Math.sin(t * 1.6) * 0.22;
        andArmR.rotation.x = Math.cos(t * 1.6) * 0.22;

        // DUM-E & Rover-02 floor patrols (fallback)
        if (!own.robots) {
        dumE.bot.position.set(-4.2 + Math.sin(t * 0.24) * 2.2, 0, 1.8 + Math.cos(t * 0.20) * 1.5);
        dumE.tur.rotation.y = t * 0.35;
        dumE.s1.rotation.z = 0.1 + Math.sin(t * 0.9) * 0.14;
        dumE.s2.rotation.z = -0.4 + Math.cos(t * 1.1) * 0.16;

        rover2.bot.position.set(2.8 + Math.cos(t * 0.22) * 2.5, 0, -4.8 + Math.sin(t * 0.28) * 1.8);
        rover2.tur.rotation.y = -t * 0.3;

        const welding = Math.sin(t * 1.4) > 0.35 || level > 0.45;
        sparks.visible = welding;
        if (welding) {
          for (let i = 0; i < SPARK_N; i++) {
            sparkPos[i * 3] += sparkVel[i].x; sparkPos[i * 3 + 1] += sparkVel[i].y; sparkPos[i * 3 + 2] += sparkVel[i].z;
            sparkVel[i].y -= 0.0024;
            if (Math.abs(sparkPos[i * 3 + 1]) > 0.7 || Math.random() < 0.08) resetSpark(i);
          }
          sparkGeo.attributes.position.needsUpdate = true;
        }
        }
      } else {
        sparks.visible = false;
      }

      // 4 Autonomous Flying Drones (fallback)
      if (dronesActive && !own.drones) {
        const dt = t * 0.38;
        const sx = Math.sin(dt) * 6.5, sz = -1.5 + Math.sin(dt * 2) * 3.8, sy = 4.6 + Math.sin(t * 1.5) * 0.35;
        dScout.rotation.y = Math.atan2(sx - dScout.position.x, sz - dScout.position.z);
        dScout.position.set(sx, sy, sz);
        dsHalo.rotation.z = t * 2.8;

        const qt = t * 0.28 + 2.0;
        const qx = Math.cos(qt) * 7.8, qz = -4.2 + Math.sin(qt) * 3.4, qy = 6.2 + Math.sin(t * 1.2) * 0.25;
        dQuad.rotation.y = Math.atan2(qx - dQuad.position.x, qz - dQuad.position.z);
        dQuad.position.set(qx, qy, qz);
        qRotors.forEach((r, i) => { r.rotation.y = t * (i % 2 ? 28 : -28); });

        const mt = t * (scanActive ? 1.2 : 0.65);
        const mx = SUIT_POS.x + Math.cos(mt) * 1.85, mz = SUIT_POS.z + Math.sin(mt) * 1.85;
        const my = 2.4 + Math.sin(t * 0.9) * 0.95;
        dInsp.position.set(mx, my, mz);
        dInsp.lookAt(SUIT_POS.x, my - 0.1, SUIT_POS.z);
        diRing.rotation.z = t * 3.5;
        diLaser.visible = scanActive || Math.sin(t * 2.0) > 0.2;

        const ct = t * 0.34;
        dCargo.position.set(1.8 + Math.sin(ct) * 3.6, 3.1 + Math.cos(ct * 2) * 0.3, -1.8 + Math.cos(ct) * 1.2);
        dCargo.rotation.y = Math.cos(ct) > 0 ? Math.PI / 2 : -Math.PI / 2;
      }

      // Atmospheric Dust Motes
      for (let i = 0; i < DUST_N; i++) {
        dustArr[i * 3 + 1] += 0.004 + level * 0.012;
        if (dustArr[i * 3 + 1] > 9.5) dustArr[i * 3 + 1] = 0.1;
      }
      dustGeo.attributes.position.needsUpdate = true;

      // Update Live Holographic Displays (~10 FPS for ultra-low CPU)
      if (!own.displays && t - lastScreenT > 0.10) {
        lastScreenT = t;
        holoDisplays.forEach((sc) => drawHoloDisplay(sc, t, level, bins, SUIT_VARIANTS[currentSuitKey].name, scanProgress, glowC));
      }
    },
  };
}
