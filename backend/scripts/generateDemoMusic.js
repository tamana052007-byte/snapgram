import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { demoMusic } from '../config/demoMusic.js';

const outputDirectory = fileURLToPath(new URL('../assets/audio/', import.meta.url));
const sampleRate = 16000;
const duration = 6;
const moodScales = {
  calm: [0, 2, 4, 7, 9],
  upbeat: [0, 2, 4, 7, 9, 11],
  warm: [0, 2, 4, 5, 7, 9],
  dreamy: [0, 2, 3, 7, 9],
  nature: [0, 2, 4, 7, 9],
  focus: [0, 2, 4, 7],
  romantic: [0, 2, 4, 7, 9],
  cinematic: [0, 3, 5, 7, 10],
  playful: [0, 2, 4, 7, 11],
  nostalgic: [0, 2, 4, 7, 9]
};

const hashSeed = (value) => {
  let seed = 2166136261;
  for (const character of value) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  return seed >>> 0;
};

const midiFrequency = (note) => 440 * (2 ** ((note - 69) / 12));

const createTrack = (track) => {
  let seed = hashSeed(track.id);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const scale = moodScales[track.mood];
  const root = 48 + Math.floor(random() * 12);
  const bpm = 84 + Math.floor(random() * 35);
  const beatSeconds = 60 / bpm;
  const sampleCount = sampleRate * duration;
  const samples = new Float32Array(sampleCount);
  const melody = Array.from({ length: 16 }, () => scale[Math.floor(random() * scale.length)]);
  const chordSteps = [0, 5, 7, 2].map((step) => scale.reduce((closest, note) =>
    Math.abs(note - step) < Math.abs(closest - step) ? note : closest
  ));

  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / sampleRate;
    const beat = time / beatSeconds;
    const bar = Math.floor(beat / 4) % chordSteps.length;
    const withinBar = beat % 4;
    const chordRoot = root + chordSteps[bar];
    const padEnvelope = 0.55 + 0.45 * Math.sin(Math.PI * withinBar / 4);
    let pad = 0;
    for (const interval of [0, 4, 7]) {
      const frequency = midiFrequency(chordRoot + interval + 12);
      pad += Math.sin(2 * Math.PI * frequency * time) + 0.18 * Math.sin(4 * Math.PI * frequency * time);
    }

    const step = Math.floor(beat * 2);
    const elapsed = time - step * beatSeconds / 2;
    const melodyFrequency = midiFrequency(root + 12 + melody[step % melody.length]);
    const pluckEnvelope = Math.exp(-elapsed * (track.mood === 'calm' ? 4 : 5.5));
    const pluck = pluckEnvelope * (
      Math.sin(2 * Math.PI * melodyFrequency * time) +
      0.22 * Math.sin(4 * Math.PI * melodyFrequency * time)
    );
    const bassPhase = beat % 2;
    const bassEnvelope = Math.min(1, bassPhase * 14) * Math.exp(-bassPhase * 2.8);
    const bass = bassEnvelope * Math.sin(2 * Math.PI * midiFrequency(chordRoot - 12) * time);
    samples[index] = pad * 0.075 * padEnvelope + pluck * 0.11 + bass * 0.1;
  }

  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  const buffer = Buffer.alloc(44 + sampleCount * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(sampleCount * 2, 40);

  const gain = peak ? 0.78 / peak : 1;
  for (let index = 0; index < sampleCount; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index] * gain));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + index * 2);
  }
  return buffer;
};

await mkdir(outputDirectory, { recursive: true });
for (const track of demoMusic) {
  await writeFile(path.join(outputDirectory, track.filename), createTrack(track));
}
console.log(`Generated ${demoMusic.length} original demo loops.`);
