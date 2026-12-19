// One analysis pass per frame, shared by every audio-reactive object.
// DSP: PSCactux log bands + spectral-flux onset detector; band split proportions from audiowave's AudioEngine.
// Input is strictly the real signal (livelyAudioListener or the local deck, both published by hud.js as window.hudRaw).
import { makeLogBands, reduceBands } from "../vendor/audio-bins.js";
import { OnsetDetector } from "../vendor/audio-onset.js";

const BANDS = 64;
export class AudioBus {
  constructor() {
    this.seen = 0; this.raw = null; this.n = 0; this.gain = 1; this.target = new Float32Array(BANDS);
    this.onset = new OnsetDetector({ minFlux: 0.012, ratio: 1.6, sensitivity: 2.5, refractory: 0.2, binStart: 0, binEnd: 24 });
    this.frame = { bands: new Float32Array(BANDS), bass: 0, mid: 0, treble: 0, energy: 0, beat: false, beatPulse: 0, beatCount: 0, live: false, time: 0, dt: 0 };
  }
  update(time, dt) {
    const f = this.frame, src = window.hudRaw; f.time = time; f.dt = dt; f.beat = false;
    f.live = !!src && performance.now() - src.stamp < 500;
    let bass = 0, mid = 0, treble = 0, peak = 0;
    if (f.live && src.stamp !== this.seen) {
      this.seen = src.stamp; const d = src.data, n = d.length;
      if (n !== this.n) { this.n = n; this.logBands = makeLogBands({ binCount: n, sampleRate: 44100, bandCount: Math.min(BANDS, n - 1), fMin: 30, fMax: 15000 }); this.onset.reset(); }
      for (let i = 0; i < n; i++) if (d[i] > peak) peak = d[i];
      // Slow automatic gain: Lively's capture level follows the Windows volume slider.
      const want = peak > 0.004 ? Math.min(6, 0.92 / peak) : 1; this.gain += (want - this.gain) * (want < this.gain ? 0.25 : 0.012);
      const g = this.gain * (window.hudSens || 1);
      reduceBands(d, this.logBands, this.target, 1 / g);
      for (let i = 0; i < BANDS; i++) this.target[i] = peak > 0.004 ? Math.min(1, Math.pow(this.target[i], 0.8)) : 0;
      const be = Math.max(2, Math.floor(n * 0.05)), me = Math.floor(n * 0.3), te = Math.floor(n * 0.8);
      for (let i = 0; i < te; i++) { if (i < be) bass += d[i]; else if (i < me) mid += d[i]; else treble += d[i]; }
      this.b = Math.min(1, (bass / be) * g); this.m = Math.min(1, (mid / (me - be)) * g * 1.8); this.t = Math.min(1, (treble / (te - me)) * g * 3);
      f.beat = peak > 0.004 && this.onset.process(d, time, 1 / g);
    }
    if (!f.live) { this.target.fill(0); this.b = this.m = this.t = 0; }
    const up = 1 - Math.exp(-dt * 26), dn = 1 - Math.exp(-dt * 7), ease = (c, t) => c + (t - c) * (t > c ? up : dn);
    let sum = 0; for (let i = 0; i < BANDS; i++) sum += f.bands[i] = ease(f.bands[i], this.target[i]);
    f.energy = sum / BANDS; f.bass = ease(f.bass, this.b); f.mid = ease(f.mid, this.m); f.treble = ease(f.treble, this.t);
    if (f.beat) f.beatCount++;
    f.beatPulse = f.beat ? 1 : Math.max(0, f.beatPulse - dt * 3.5);
    return f;
  }
}
