// Source: https://github.com/PSCactux/audio-visualizer @ ccafda9 (src/dsp/bins.ts)
// License: MIT, (c) 2026 PSCactux - see licenses/THIRD_PARTY.md
// Changes: TypeScript types stripped
export function makeLogBands(opts) {
  const { binCount, sampleRate, bandCount } = opts;
  const nyquist = sampleRate / 2;
  const binHz = nyquist / binCount;
  const fMin = Math.max(opts.fMin ?? 30, binHz);
  const fMax = Math.min(opts.fMax ?? 16e3, nyquist);
  const ratio = fMax / fMin;
  const bands = [];
  let start = Math.floor(fMin / binHz);
  for (let i = 0; i < bandCount; i++) {
    const fHigh = fMin * Math.pow(ratio, (i + 1) / bandCount);
    const maxEnd = binCount - (bandCount - i - 1);
    let end = Math.min(Math.round(fHigh / binHz), maxEnd);
    if (end <= start) end = start + 1;
    bands.push({ start, end, fLow: start * binHz, fHigh: end * binHz });
    start = end;
  }
  return bands;
}
export function reduceBands(spectrum, bands, out, scale = 255) {
  for (let i = 0; i < bands.length; i++) {
    const { start, end } = bands[i];
    let max = 0;
    for (let b = start; b < end; b++) {
      const v = spectrum[b];
      if (v > max) max = v;
    }
    out[i] = max / scale;
  }
  return out;
}
export function bandIndexForFrequency(bands, hz) {
  for (let i = 0; i < bands.length; i++) {
    if (hz >= bands[i].fLow && hz < bands[i].fHigh) return i;
  }
  return -1;
}
export function rangeEnergy(spectrum, sampleRate, fLow, fHigh, scale = 255) {
  const binHz = sampleRate / 2 / spectrum.length;
  const start = Math.max(0, Math.floor(fLow / binHz));
  const end = Math.min(spectrum.length, Math.max(start + 1, Math.ceil(fHigh / binHz)));
  let sum = 0;
  for (let b = start; b < end; b++) sum += spectrum[b];
  return sum / (end - start) / scale;
}
