// Synthesizes the video's backing track from scratch: a quiet lofi loop led by the bass.
// Usage: node scripts/music.mjs [--seconds 180] [--bpm 72] [--out public/music.wav]
// No samples and no dependencies, so the track is ours to publish. Same arguments, same audio.
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SECONDS = Number(flag('seconds', 180));
const BPM = Number(flag('bpm', 72));
const OUT = flag('out', join(root, 'public', 'music.wav'));

const SR = 44100;
const N = Math.round(SECONDS * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const beat = 60 / BPM;
const bar = beat * 4;

// Seeded noise, so every run gives the same track.
let seed = 20261213;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const add = (buf, i, v) => {
  if (i >= 0 && i < N) buf[i] += v;
};

// Dm9, G13, Cmaj9, A7: a two-five-one that turns back on itself. Bass roots, then chord tones.
const CHORDS = [
  { root: 38, tones: [60, 64, 65, 69] },
  { root: 43, tones: [59, 64, 65, 69] },
  { root: 36, tones: [59, 62, 64, 67] },
  { root: 33, tones: [55, 61, 64, 67] },
];

/** A round sine bass with a little second harmonic and a soft pluck. */
const bass = (t0, midi, dur, gain) => {
  const f = hz(midi);
  const n = Math.round(dur * SR);
  const start = Math.round(t0 * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.012) * Math.exp(-t * 1.6) * Math.min(1, (dur - t) / 0.05);
    const v = (Math.sin(2 * Math.PI * f * t) + 0.28 * Math.sin(4 * Math.PI * f * t) + 0.08 * Math.sin(6 * Math.PI * f * t)) * env * gain;
    add(L, start + i, v);
    add(R, start + i, v);
  }
};

/** An electric-piano style chord: detuned sines with a slow tremolo, spread across the stereo field. */
const keys = (t0, tones, dur, gain) => {
  const n = Math.round(dur * SR);
  const start = Math.round(t0 * SR);
  tones.forEach((midi, k) => {
    const f = hz(midi);
    const pan = 0.3 + (0.4 * k) / (tones.length - 1);
    const late = Math.round(k * 0.018 * SR); // a slight strum
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.03) * Math.exp(-t * 0.9) * Math.min(1, (dur - t) / 0.2);
      const trem = 1 - 0.18 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 4.2 * t));
      const v =
        (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.004 * t) + 0.12 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 4)) *
        env * trem * gain;
      add(L, start + late + i, v * (1 - pan));
      add(R, start + late + i, v * pan);
    }
  });
};

const kick = (t0, gain) => {
  const n = Math.round(0.28 * SR);
  const start = Math.round(t0 * SR);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    phase += (2 * Math.PI * (46 + 70 * Math.exp(-t * 32))) / SR;
    const v = Math.sin(phase) * Math.exp(-t * 13) * gain;
    add(L, start + i, v);
    add(R, start + i, v);
  }
};

/** A burst of filtered noise: short and bright for a hat, longer and duller for a rim. */
const noiseHit = (t0, dur, decay, bright, gain, pan) => {
  const n = Math.round(dur * SR);
  const start = Math.round(t0 * SR);
  let low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const white = rand() * 2 - 1;
    low += (white - low) * bright;
    const v = (bright > 0.5 ? white - low : low) * Math.exp(-t * decay) * gain;
    add(L, start + i, v * (1 - pan));
    add(R, start + i, v * pan);
  }
};

const bars = Math.ceil(SECONDS / bar);
const swing = beat * 0.07;
for (let b = 0; b < bars; b++) {
  const t = b * bar;
  const chord = CHORDS[b % CHORDS.length];
  const next = CHORDS[(b + 1) % CHORDS.length];
  const turn = b % 8 === 7;

  // Bass: the root, an echo of it, the fifth, then a step into the next bar.
  bass(t, chord.root, beat * 1.4, 0.5);
  bass(t + beat * 1.5 + swing, chord.root, beat * 0.45, 0.3);
  bass(t + beat * 2, chord.root + 7, beat * 1.1, 0.38);
  bass(t + beat * 3.5 + swing, turn ? chord.root + 12 : next.root + 1, beat * 0.45, 0.3);

  keys(t + 0.01, chord.tones, bar * 0.98, 0.05);
  if (b % 2 === 1) keys(t + beat * 2.5 + swing, chord.tones.slice(1), beat * 1.4, 0.03);

  kick(t, 0.5);
  kick(t + beat * 2.5 + swing, 0.36);
  noiseHit(t + beat, 0.12, 30, 0.25, 0.16, 0.45);
  noiseHit(t + beat * 3, 0.12, 30, 0.25, 0.16, 0.55);
  for (let e = 0; e < 8; e++) {
    noiseHit(t + e * (beat / 2) + (e % 2 ? swing : 0), 0.04, 90, 0.9, e % 2 ? 0.035 : 0.022, 0.62);
  }
}

// Tape hiss and the odd crackle, then a gentle low-pass, soft saturation and fades.
let hiss = 0;
let lpL = 0;
let lpR = 0;
const fadeIn = 1.5 * SR;
const fadeOut = 4 * SR;
let peak = 0;
for (let i = 0; i < N; i++) {
  hiss += (rand() * 2 - 1 - hiss) * 0.2;
  const crackle = rand() < 0.00022 ? (rand() * 2 - 1) * 0.1 : 0;
  const wow = 1 + 0.012 * Math.sin((2 * Math.PI * 0.4 * i) / SR);
  lpL += ((L[i] + hiss * 0.008 + crackle) * wow - lpL) * 0.3;
  lpR += ((R[i] + hiss * 0.008 - crackle * 0.6) * wow - lpR) * 0.3;
  const fade = Math.min(1, i / fadeIn, (N - i) / fadeOut);
  L[i] = Math.tanh(lpL * 1.5) * fade;
  R[i] = Math.tanh(lpR * 1.5) * fade;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}

const scale = 0.8 / peak;
const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  data.writeInt16LE(Math.round(L[i] * scale * 32767), i * 4);
  data.writeInt16LE(Math.round(R[i] * scale * 32767), i * 4 + 2);
}
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(SR, 24);
header.writeUInt32LE(SR * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);
await writeFile(OUT, Buffer.concat([header, data]));
console.log(`wrote ${OUT}: ${SECONDS}s at ${BPM} bpm`);
