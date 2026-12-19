// Source: https://github.com/PSCactux/audio-visualizer @ ccafda9 (src/dsp/onset.ts)
// License: MIT, (c) 2026 PSCactux - see licenses/THIRD_PARTY.md
// Changes: TypeScript types stripped
export class OnsetDetector {
  prev = null;
  history = [];
  lastOnset = -Infinity;
  opts;
  /** Latest flux and threshold, exposed for debugging/visual use. */
  flux = 0;
  threshold = 0;
  constructor(options = {}) {
    this.opts = {
      historySize: 43,
      ratio: 1.5,
      sensitivity: 3,
      minFlux: 0.02,
      refractory: 0.12,
      binStart: 0,
      binEnd: Number.POSITIVE_INFINITY,
      ...options
    };
  }
  reset() {
    this.prev = null;
    this.history = [];
    this.lastOnset = -Infinity;
    this.flux = 0;
    this.threshold = 0;
  }
  /**
   * Feeds one magnitude spectrum frame (values normalized by `scale`).
   * Returns true when this frame is detected as an onset.
   */
  process(spectrum, timeSec, scale = 255) {
    const { binStart } = this.opts;
    const binEnd = Math.min(this.opts.binEnd, spectrum.length);
    const n = binEnd - binStart;
    if (!this.prev || this.prev.length !== n) {
      this.prev = new Float32Array(n);
      for (let i = 0; i < n; i++) this.prev[i] = spectrum[binStart + i] / scale;
      return false;
    }
    let flux = 0;
    for (let i = 0; i < n; i++) {
      const v = spectrum[binStart + i] / scale;
      const diff = v - this.prev[i];
      if (diff > 0) flux += diff;
      this.prev[i] = v;
    }
    flux /= n;
    this.flux = flux;
    const h = this.history;
    const med = median(h);
    const mad = median(h.map((x) => Math.abs(x - med)));
    this.threshold = Math.max(
      this.opts.minFlux,
      this.opts.ratio * med + this.opts.sensitivity * mad
    );
    const warmedUp = h.length >= Math.min(this.opts.historySize, 8);
    h.push(flux);
    if (h.length > this.opts.historySize) h.shift();
    if (warmedUp && flux > this.threshold && timeSec - this.lastOnset >= this.opts.refractory) {
      this.lastOnset = timeSec;
      return true;
    }
    return false;
  }
}
function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
