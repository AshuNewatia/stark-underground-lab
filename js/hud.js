(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const fx = $("fx"), ctx = fx.getContext("2d");
  const root = document.documentElement;
  const BINS = 64;
  const colorThief = typeof ColorThief !== "undefined" ? new ColorThief() : null;

  const palettes = {
    reactor: ["#38dcff", "#ff2e3b"],
    stark: ["#ffb52e", "#ff2a2a"],
    adaptive: null,
    warmachine: ["#c8d4e0", "#ff7a1a"],
  };
  const SUIT_ORDER = ["mk85", "mk2", "mk42", "warmachine", "stealth"];

  const S = {
    sens: 1, palette: "reactor", parallax: true, hud: true,
    suit: "mk85", robots: true, drones: true, visor: false, cam: "wide",
    level: 0, hasSignal: false, lastAudio: 0, mx: 0, my: 0,
    shuffle: false, loop: false, vol: 0.8, muted: false,
    quality: "auto", reflections: true, viz: true,
  };
  try { Object.assign(S, JSON.parse(localStorage.getItem("stark_underground_mk10") || "{}")); } catch (e) {}
  if (!palettes.hasOwnProperty(S.palette)) S.palette = "reactor";

  const save = () => {
    try {
      localStorage.setItem("stark_underground_mk10", JSON.stringify({
        sens: S.sens, palette: S.palette, parallax: S.parallax,
        suit: S.suit, robots: S.robots, drones: S.drones, visor: S.visor, vol: S.vol,
        quality: S.quality, reflections: S.reflections, viz: S.viz,
      }));
    } catch (e) {}
  };

  let bins = new Float32Array(BINS), smooth = new Float32Array(BINS);
  let accent = ["#38dcff", "#ff2e3b"], albumRgb = [56, 220, 255];
  window.hudBins = smooth;

  function applyAccent() {
    let p = palettes[S.palette];
    if (!p) {
      const [r, g, b] = albumRgb;
      p = [`rgb(${r},${g},${b})`, "#ff2e3b"];
    }
    accent = p;
    root.style.setProperty("--ac", p[0]);
    root.style.setProperty("--ac2", p[1]);
    if (window.workshop) window.workshop.setAccent(p[0], p[1]);
  }

  function applyWorkshopState() {
    window.hudParallax = S.parallax;
    if (!window.workshop) return;
    window.workshop.setSuitVariant(S.suit);
    window.workshop.setRobotsActive(S.robots);
    window.workshop.setDronesActive(S.drones);
    window.workshop.setFaceplateOpen(S.visor);
    const st = window.workshop.getState();
    $("tSuit").textContent = st.suitName;
    $("tBots").textContent = S.robots ? "Active" : "Standby";
    $("tDrones").textContent = S.drones ? "4 Airborne" : "Docked";
  }

  const fxBox = { x: 0, y: 0, w: 0, h: 0 };
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    // The spectrum only uses a bottom-centre strip, so the canvas covers just that instead of the whole screen.
    const span = Math.min(innerWidth * 0.24, 420) + 12; fxBox.x = innerWidth / 2 - span; fxBox.y = innerHeight - 200; fxBox.w = span * 2; fxBox.h = 130;
    fx.style.cssText = `left:${fxBox.x}px;top:${fxBox.y}px;width:${fxBox.w}px;height:${fxBox.h}px`;
    fx.width = fxBox.w * dpr; fx.height = fxBox.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, -fxBox.x * dpr, -fxBox.y * dpr);
  }
  addEventListener("resize", resize); resize();

  // ---- Real Local Audio Player (Web Audio API) + Lively System Audio ----
  const audioEl = new Audio();
  audioEl.crossOrigin = "anonymous";
  audioEl.volume = S.vol;
  let audioCtx = null, analyser = null, freqData = null, mediaSrc = null;
  let playlist = [], curIdx = -1, localActive = false;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      mediaSrc = audioCtx.createMediaElementSource(audioEl);
      mediaSrc.connect(analyser);
      analyser.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) return "--:--";
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  function renderQueue() {
    $("qCount").textContent = playlist.length;
    const list = $("qList");
    if (!playlist.length) {
      list.innerHTML = '<div class="qEmpty">No local tracks loaded. Click 📂 or drag-and-drop MP3/WAV files onto the player.</div>';
      return;
    }
    list.innerHTML = "";
    playlist.forEach((tr, i) => {
      const row = document.createElement("div");
      row.className = "qItem" + (i === curIdx ? " active" : "");
      row.textContent = `${i + 1}. ${tr.name}`;
      row.onclick = () => playLocalTrack(i);
      list.appendChild(row);
    });
  }

  function loadFiles(files) {
    const valid = Array.from(files).filter((f) => f.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|flac)$/i.test(f.name));
    if (!valid.length) return toast("NO AUDIO FILES FOUND");
    valid.forEach((f) => playlist.push({ name: f.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(f) }));
    renderQueue();
    toast(`LOADED ${valid.length} TRACK${valid.length > 1 ? "S" : ""}`);
    if (!localActive || audioEl.paused) playLocalTrack(playlist.length - valid.length);
  }

  function playLocalTrack(idx) {
    if (!playlist.length) return;
    ensureAudioCtx();
    curIdx = (idx + playlist.length) % playlist.length;
    const tr = playlist[curIdx];
    audioEl.src = tr.url;
    audioEl.play().catch(() => {});
    localActive = true;
    S.hasSignal = true;
    $("title").textContent = tr.name;
    $("artist").textContent = `Local Deck // Track ${curIdx + 1} of ${playlist.length}`;
    $("stateTxt").textContent = "Local Deck";
    $("np").classList.remove("idle");
    setPlayIcon(false);
    renderQueue();
  }

  audioEl.addEventListener("ended", () => {
    if (S.loop) { audioEl.currentTime = 0; audioEl.play(); return; }
    if (playlist.length > 1) {
      playLocalTrack(S.shuffle ? Math.floor(Math.random() * playlist.length) : curIdx + 1);
    } else setPlayIcon(true);
  });

  // Lively Wallpaper Official System Audio & Now Playing Listeners
  window.livelyAudioListener = function (data) {
    if (!data || !data.length) return;
    S.lastAudio = performance.now();
    window.hudRaw = { data, stamp: S.lastAudio }; // full-resolution spectrum for the 3D systems
    window.hudSens = S.sens;
    const usable = Math.min(data.length, 96);
    let sum = 0;
    for (let i = 0; i < BINS; i++) {
      const pos = (i / BINS) * usable, i0 = Math.floor(pos), f = pos - i0;
      const v = (data[i0] || 0) * (1 - f) + (data[Math.min(i0 + 1, data.length - 1)] || 0) * f;
      bins[i] = Math.min(1, Math.pow(Math.max(0, v), 0.72) * S.sens * (1 + (i / BINS) * 0.85));
      sum += bins[i];
    }
    S.level = Math.min(1, (sum / BINS) * 1.65);
    window.hudLevel = S.level;
  };

  window.livelyCurrentTrack = function (raw) {
    if (localActive) return;
    let obj = null;
    try { obj = JSON.parse(raw); } catch (e) {}
    S.hasSignal = !!obj;
    $("title").textContent = obj?.Title || "Awaiting Audio Signal";
    $("artist").textContent = obj?.Artist || "Play system media or drop local MP3/WAV files here";
    $("stateTxt").textContent = obj ? "System Audio" : "Standby";
    $("np").classList.toggle("idle", !obj);
    const img = $("art").firstElementChild;
    img.src = obj?.Thumbnail ? "data:image/png;base64," + obj.Thumbnail : "photos/painting.jpg";
    if (!obj) { bins.fill(0); S.level = 0; window.hudLevel = 0; window.hudRaw = null; }
  };

  $("art").firstElementChild.addEventListener("load", () => {
    if (colorThief && S.palette === "adaptive") {
      try { albumRgb = colorThief.getColor($("art").firstElementChild); applyAccent(); } catch (e) {}
    }
  });

  window.livelyPropertyListener = function (name, val) {
    if (name === "hudOverlay") setHud(!!val);
    else if (name === "mouseParallax") { S.parallax = !!val; $("parallax").checked = S.parallax; applyWorkshopState(); }
    else if (name === "suitVariant") { S.suit = SUIT_ORDER[+val] || val; $("suitSel").value = S.suit; applyWorkshopState(); }
    else if (name === "robotsActive") { S.robots = !!val; $("robotsToggle").checked = S.robots; applyWorkshopState(); }
    else if (name === "dronesActive") { S.drones = !!val; $("dronesToggle").checked = S.drones; applyWorkshopState(); }
    else if (name === "quality") { S.quality = ["auto", "high", "balanced", "eco"][+val] || "auto"; applyQuality(); }
    else if (name === "reflections") { S.reflections = !!val; applyQuality(); }
    else if (name === "visualizer3d") { S.viz = !!val; applyQuality(); }
    else if (name === "30fps" && window.setFpsCap) window.setFpsCap(!!val);
  };

  function applyQuality() {
    $("qualitySel").value = S.quality; $("reflToggle").checked = S.reflections; $("vizToggle").checked = S.viz;
    if (window.setQuality) window.setQuality(S.quality, S.reflections);
    if (window.workshop && window.workshop.setVisualizer) window.workshop.setVisualizer(S.viz);
  }

  function pumpWebAudio() {
    if (!analyser || !localActive || audioEl.paused) return;
    analyser.getByteFrequencyData(freqData);
    const norm = pumpWebAudio.buf || (pumpWebAudio.buf = new Float32Array(freqData.length));
    for (let i = 0; i < freqData.length; i++) norm[i] = freqData[i] / 255;
    window.livelyAudioListener(norm);
  }

  // ---- Real-Time Audio Visualizer Overlay (Spectrum + Smooth Waveform) ----
  const eqBars = Array.from(document.querySelectorAll("#miniEq b"));
  function draw(now) {
    pumpWebAudio();
    const w = innerWidth, h = innerHeight, t = now * 0.001;
    ctx.clearRect(fxBox.x, fxBox.y, fxBox.w, fxBox.h);

    const live = now - S.lastAudio < 500 && S.level > 0.005;
    if (!live) { S.level *= 0.90; window.hudLevel = S.level; }
    for (let i = 0; i < BINS; i++) {
      const tg = live ? bins[i] : 0;
      smooth[i] += (tg - smooth[i]) * (tg > smooth[i] ? 0.45 : 0.16);
    }

    eqBars.forEach((b, i) => {
      const v = live ? smooth[Math.min(BINS - 1, i * 8 + 2)] : 0;
      b.style.height = Math.max(2, Math.round(v * 11)) + "px";
    });

    if (S.hud) {
      // Bottom-Center Segmented Frequency Spectrum + Smooth Waveform (strictly real-audio reactive)
      const baseY = h - 78, maxH = Math.min(105, h * 0.12), seg = 4, gapY = 2;
      const span = Math.min(w * 0.24, 420), gap = span / BINS, bw = Math.max(2, gap * 0.6);
      const grad = ctx.createLinearGradient(0, baseY - maxH, 0, baseY);
      grad.addColorStop(0, accent[1]); grad.addColorStop(1, accent[0]);
      ctx.fillStyle = grad;

      for (let i = 0; i < BINS; i++) {
        const sv = smooth[i];
        const n = Math.max(1, Math.round((sv * maxH) / (seg + gapY)));
        ctx.globalAlpha = live ? (0.35 + sv * 0.65) : 0.22;
        const xr = w / 2 + (i + 0.5) * gap, xl = w / 2 - (i + 0.5) * gap;
        for (let j = 0; j < n; j++) {
          const y = baseY - (j + 1) * (seg + gapY);
          ctx.fillRect(xr - bw / 2, y, bw, seg);
          ctx.fillRect(xl - bw / 2, y, bw, seg);
        }
      }

      // Smooth waveform ribbon when audio is active
      if (live) {
        ctx.beginPath();
        ctx.strokeStyle = accent[0];
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.72;
        const x0 = w / 2 - span, x1 = w / 2 + span;
        for (let i = 0; i < BINS; i++) {
          const x = x0 + (i / (BINS - 1)) * (x1 - x0);
          const y = baseY - 12 - smooth[i] * maxH * 0.85;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  // Drawn from the single render loop in index.html; only falls back to its own loop if WebGL never starts.
  window.hudDraw = draw;
  setTimeout(() => { if (!window.hudDriven) { const solo = (n) => { if (window.hudDriven) return; draw(n); requestAnimationFrame(solo); }; requestAnimationFrame(solo); } }, 4000);

  // ---- Clock & Telemetry Updates ----
  function tickClock() {
    const d = new Date(), hr = d.getHours();
    $("clock").textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    $("date").textContent = d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
    $("greet").textContent = (hr < 5 ? "Working late" : hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening") + ", sir";
    setTimeout(tickClock, 1000 * (60 - d.getSeconds()) + 50);
  }
  tickClock();

  setInterval(() => {
    const live = performance.now() - S.lastAudio < 500 && S.level > 0.005;
    $("reactor").style.setProperty("--lv", S.level.toFixed(2));
    $("tPwr").textContent = Math.round(100 + S.level * 220) + "%";
    $("tBar").style.width = Math.round(S.level * 100) + "%";
    $("tFeed").textContent = localActive ? (audioEl.paused ? "Paused" : "Local Deck") : live ? "System Live" : "Standby";

    if (window.workshop) {
      const st = window.workshop.getState();
      $("bScan").classList.toggle("scanning", !!st.scanActive);
      $("bScan").textContent = st.scanActive ? `◎ SCANNING ${st.scanProgress}%` : "◎ RUN SUIT SCAN";
    }
    if (localActive && isFinite(audioEl.duration) && audioEl.duration > 0) {
      $("tCur").textContent = fmtTime(audioEl.currentTime);
      $("tDur").textContent = fmtTime(audioEl.duration);
      $("progFill").style.width = ((audioEl.currentTime / audioEl.duration) * 100).toFixed(2) + "%";
    }
  }, 150);

  // ---- Controls & Interactions ----
  function toast(s) {
    const el = $("toast"); el.textContent = s; el.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 1700);
  }
  function setHud(on) { S.hud = on; $("hud").classList.toggle("off", !on); document.body.classList.toggle("nohud", !on); $("hudToggle").checked = on; }
  function setPanel(open) { $("panel").classList.toggle("hide", !open); $("gear").classList.toggle("open", open); }
  function setPlayIcon(paused) { $("icPause").style.display = paused ? "none" : ""; $("icPlay").style.display = paused ? "" : "none"; }
  function setCamera(cam) {
    S.cam = cam;
    document.querySelectorAll(".camBtn").forEach((b) => b.classList.toggle("active", b.dataset.cam === cam));
    if (window.setCameraPreset) window.setCameraPreset(cam);
    toast("CAMERA: " + cam.toUpperCase());
  }
  function runSuitScan() {
    if (window.workshop && window.workshop.triggerSuitScan) {
      window.workshop.triggerSuitScan();
      toast("SUIT DIAGNOSTIC SCAN INITIATED");
    }
  }

  function syncUi() {
    $("sens").value = S.sens; $("sensV").textContent = S.sens.toFixed(1) + "×";
    $("palette").value = S.palette; $("parallax").checked = S.parallax; $("hudToggle").checked = S.hud;
    $("suitSel").value = S.suit; $("robotsToggle").checked = S.robots;
    $("dronesToggle").checked = S.drones; $("visorToggle").checked = S.visor;
    $("volSlider").value = S.vol;
    applyWorkshopState(); applyQuality();
  }

  $("gear").onclick = () => setPanel($("panel").classList.contains("hide"));
  $("close").onclick = () => setPanel(false);
  $("bScan").onclick = runSuitScan;
  $("sens").oninput = (e) => { S.sens = +e.target.value; $("sensV").textContent = S.sens.toFixed(1) + "×"; save(); };
  $("palette").onchange = (e) => { S.palette = e.target.value; applyAccent(); save(); };
  $("suitSel").onchange = (e) => { S.suit = e.target.value; applyWorkshopState(); save(); toast("ARMOR: " + e.target.selectedOptions[0].text.split(" (")[0].toUpperCase()); };
  $("hudToggle").onchange = (e) => setHud(e.target.checked);
  $("parallax").onchange = (e) => { S.parallax = e.target.checked; applyWorkshopState(); save(); };
  $("robotsToggle").onchange = (e) => { S.robots = e.target.checked; applyWorkshopState(); save(); };
  $("dronesToggle").onchange = (e) => { S.drones = e.target.checked; applyWorkshopState(); save(); };
  $("visorToggle").onchange = (e) => { S.visor = e.target.checked; applyWorkshopState(); save(); };
  $("qualitySel").onchange = (e) => { S.quality = e.target.value; applyQuality(); save(); };
  $("reflToggle").onchange = (e) => { S.reflections = e.target.checked; applyQuality(); save(); };
  $("vizToggle").onchange = (e) => { S.viz = e.target.checked; applyQuality(); save(); };
  document.querySelectorAll(".camBtn").forEach((b) => { b.onclick = () => setCamera(b.dataset.cam); });
  $("reset").onclick = () => {
    Object.assign(S, { sens: 1, palette: "reactor", parallax: true, suit: "mk85", robots: true, drones: true, visor: false, quality: "auto", reflections: true, viz: true });
    setHud(true); setCamera("wide"); syncUi(); applyAccent(); save(); toast("DEFAULTS RESTORED");
  };

  let sysPaused = false;
  function mediaCmd(action) {
    fetch("http://127.0.0.1:8777/" + action, { mode: "no-cors", cache: "no-store" })
      .catch(() => toast("DROP LOCAL AUDIO 📂 OR RUN START-MEDIA-HELPER.BAT"));
  }
  $("bPlay").onclick = () => {
    if (localActive) {
      if (audioEl.paused) { audioEl.play(); setPlayIcon(false); } else { audioEl.pause(); setPlayIcon(true); }
      return;
    }
    sysPaused = !sysPaused; setPlayIcon(sysPaused); mediaCmd("playpause");
  };
  $("bPrev").onclick = () => { if (localActive && playlist.length) playLocalTrack(curIdx - 1); else mediaCmd("prev"); };
  $("bNext").onclick = () => { if (localActive && playlist.length) playLocalTrack(S.shuffle ? Math.floor(Math.random() * playlist.length) : curIdx + 1); else mediaCmd("next"); };
  $("bShuf").onclick = () => { S.shuffle = !S.shuffle; $("bShuf").classList.toggle("on", S.shuffle); };
  $("bLoop").onclick = () => { S.loop = !S.loop; $("bLoop").classList.toggle("on", S.loop); };
  $("bLoad").onclick = () => $("audioFile").click();
  $("audioFile").onchange = (e) => { if (e.target.files.length) loadFiles(e.target.files); e.target.value = ""; };
  $("bQueue").onclick = () => $("queuePop").classList.toggle("hide");
  $("art").onclick = () => $("queuePop").classList.toggle("hide");
  $("qClear").onclick = () => { playlist = []; curIdx = -1; audioEl.pause(); localActive = false; renderQueue(); };
  $("progWrap").onclick = (e) => {
    if (!localActive || !isFinite(audioEl.duration)) return;
    const rect = $("progWrap").getBoundingClientRect();
    audioEl.currentTime = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * audioEl.duration;
  };
  $("volSlider").oninput = (e) => {
    S.vol = +e.target.value; S.muted = S.vol === 0; audioEl.volume = S.vol;
    $("icVolOn").style.display = S.muted ? "none" : ""; $("icVolOff").style.display = S.muted ? "" : "none"; save();
  };
  $("bMute").onclick = () => {
    S.muted = !S.muted; audioEl.muted = S.muted;
    $("icVolOn").style.display = S.muted ? "none" : ""; $("icVolOff").style.display = S.muted ? "" : "none";
    if (!localActive) mediaCmd("mute");
  };

  const np = $("np");
  np.addEventListener("dragover", (e) => { e.preventDefault(); np.classList.add("dragover"); });
  np.addEventListener("dragleave", () => np.classList.remove("dragover"));
  np.addEventListener("drop", (e) => { e.preventDefault(); np.classList.remove("dragover"); if (e.dataTransfer.files.length) loadFiles(e.dataTransfer.files); });

  addEventListener("mousemove", (e) => {
    window.hudMouseX = e.clientX / innerWidth - 0.5;
    window.hudMouseY = e.clientY / innerHeight - 0.5;
    document.body.classList.remove("idle");
    clearTimeout(S.idleT);
    S.idleT = setTimeout(() => { if ($("panel").classList.contains("hide")) document.body.classList.add("idle"); }, 3500);
  });

  addEventListener("keydown", (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.key !== "Escape") return;
    const k = e.key.toLowerCase();
    if (k === "h") setHud(!S.hud);
    else if (k === "o") setPanel($("panel").classList.contains("hide"));
    else if (k === "s") runSuitScan();
    else if (k === "m") { S.suit = SUIT_ORDER[(SUIT_ORDER.indexOf(S.suit) + 1) % SUIT_ORDER.length]; $("suitSel").value = S.suit; applyWorkshopState(); save(); toast("ARMOR: " + S.suit.toUpperCase()); }
    else if (k === "f") { S.visor = !S.visor; $("visorToggle").checked = S.visor; applyWorkshopState(); save(); }
    else if (k === "r") { S.robots = !S.robots; $("robotsToggle").checked = S.robots; applyWorkshopState(); save(); }
    else if (k === "d") { S.drones = !S.drones; $("dronesToggle").checked = S.drones; applyWorkshopState(); save(); }
    else if (k === "1") setCamera("wide");
    else if (k === "2") setCamera("armor");
    else if (k === "3") setCamera("holo");
    else if (k === "4") setCamera("orbit");
    else if (e.code === "Space") { e.preventDefault(); $("bPlay").click(); }
    else if (e.key === "Escape") { setPanel(false); $("queuePop").classList.add("hide"); }
  });

  window.__hud = { applyAll: () => { syncUi(); applyAccent(); } };
  syncUi(); applyAccent();
})();
