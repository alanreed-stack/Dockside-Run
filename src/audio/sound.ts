// Synth sound: UI beeps, gunshots, engine, tyre squeal, siren and footsteps. No audio files.
import { S, keys } from '../state';

let ac: AudioContext;
interface Snd { out: GainNode; noise: AudioBuffer; eg: GainNode; ef: BiquadFilterNode; e1: OscillatorNode; e2: OscillatorNode; sg: GainNode; wg: GainNode; rg: GainNode }
let snd: Snd | null = null;
export const audio = { mute: false };
let stepD = 0, lastX = 0, lastY = 0;

export function beep(f: number, d = .1) {
  try {
    ac = ac || new AudioContext(); const o = ac.createOscillator(), v = ac.createGain();
    o.frequency.value = f; o.type = 'square'; v.gain.value = .04; o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  } catch (e) { /* no audio */ }
}

/** A car horn: two detuned square tones through a low-pass, a short double toot. */
export function honk() {
  if (!snd || audio.mute || S.paused) return;
  const t = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
  g.gain.value = 0; f.connect(g).connect(snd.out);
  for (const [a, b] of [[0, .16], [.24, .55]]) { g.gain.setValueAtTime(.05, t + a); g.gain.setValueAtTime(0, t + b); }
  for (const hz of [392, 494]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = hz; o.connect(f); o.start(t); o.stop(t + .6); }
}

/** Filtered noise burst, used for gunshots and wrecks. */
export function bang(vol: number, freq: number, len: number) {
  if (!snd || audio.mute) return;
  const t = ac.currentTime, n = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  n.buffer = snd.noise; f.type = 'lowpass'; f.frequency.value = freq * 2; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  n.connect(f).connect(g).connect(snd.out); n.start(t, Math.random(), len);
}

export function initSound() {
  try {
    ac = ac || new AudioContext(); ac.resume();
    const out = ac.createGain(); out.connect(ac.destination);
    const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const gain = (v: number, to: AudioNode = out) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
    const filt = (type: BiquadFilterType, f: number, to: AudioNode) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.connect(to); return n; };
    const osc = (type: OscillatorType, f: number, to: AudioNode | AudioParam) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to as AudioNode); o.start(); return o; };
    const loop = (to: AudioNode) => { const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(to); n.start(); };
    const eg = gain(0), ef = filt('lowpass', 600, eg), e1 = osc('sawtooth', 50, ef), e2 = osc('square', 25, ef);
    const sg = gain(0), sf = filt('bandpass', 1900, sg); sf.Q.value = 7; loop(sf);
    const wg = gain(0), siren = osc('triangle', 800, wg), lfo = ac.createGain(); lfo.gain.value = 250; lfo.connect(siren.frequency); osc('sine', .7, lfo);
    loop(filt('lowpass', 260, gain(.05)));
    // rain: hiss plus a lower patter
    const rg = gain(0); loop(filt('highpass', 1200, rg)); loop(filt('bandpass', 420, gain(.6, rg)));
    snd = { out, noise, eg, ef, e1, e2, sg, wg, rg };
  } catch (e) { snd = null; }
}

/** Rolling thunder, louder and sharper when the strike is close. */
export function thunder(near: number) {
  if (!snd || audio.mute) return;
  const t = ac.currentTime + (1 - near) * 2.5, n = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  n.buffer = snd.noise; n.loop = true; f.type = 'lowpass'; f.frequency.value = 120 + near * 260;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35 + near * .4, t + .08 + (1 - near) * .4); g.gain.exponentialRampToValueAtTime(.001, t + 3.5);
  n.connect(f).connect(g).connect(snd.out); n.start(t); n.stop(t + 3.6);
}
export const rainVolume = (v: number) => { if (snd) snd.rg.gain.setTargetAtTime(v * .07, ac.currentTime, .4); };

/** Per-frame mix. slip is tyre slip from 0 to 1. */
export function sound(slip: number) {
  if (!snd) return;
  const { player, cops } = S;
  const t = ac.currentTime, set = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, .06), c = player.inCar;
  set(snd.out.gain, audio.mute || !S.running || S.paused || document.hidden ? 0 : 1);
  const sp = c ? Math.abs(c.v) : 0, gear = Math.min(3, (sp / 90) | 0), rpm = c ? (sp - gear * 90) / 90 : 0, f = 42 + rpm * 52 + gear * 9 + (keys.up ? 6 : 0);
  set(snd.e1.frequency, f); set(snd.e2.frequency, f / 2); set(snd.ef.frequency, 300 + rpm * 700 + (keys.up ? 350 : 0));
  set(snd.eg.gain, c ? .045 + (keys.up ? .035 : 0) : 0); set(snd.sg.gain, slip * .12);
  const near = Math.min(1e9, ...cops.map(o => Math.hypot(o.x - player.x, o.y - player.y))); set(snd.wg.gain, near < 900 ? .09 * (1 - near / 900) : 0);
  stepD += c ? 0 : Math.min(5, Math.hypot(player.x - lastX, player.y - lastY)); lastX = player.x; lastY = player.y;
  if (stepD > 9 && !audio.mute) {
    stepD = 0; const n = ac.createBufferSource(), g = ac.createGain(), lp = ac.createBiquadFilter(); n.buffer = snd.noise; lp.frequency.value = 700;
    g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .07); n.connect(lp).connect(g).connect(snd.out); n.start(t, Math.random(), .08);
  }
}

/** The audio context, the master output and a two-second noise buffer, for the radio (null before the first click). */
export const audioParts = () => snd && !audio.mute ? { ac, out: snd.out, noise: snd.noise } : null;
