// The car radio: five stations of original music made on the fly with Web Audio synths (no recordings).
// Each song is a new random tune in its station's style: trap beats, R&B electric piano, boom-chick country,
// a gospel organ with claps. Between songs the DJ talks or an ad plays, shown as a caption with a muffled
// "voice" under it. The talk station is all talk. Plays only in a car; N or the phone's radio tab changes it.
import { S } from '../state';
import { $ } from '../config';
import { audioParts } from './sound';
import { STATIONS, TITLE_A, TITLE_B, ARTISTS, DJ, ADS } from './radio-data';
export { STATIONS };

type Ctx = NonNullable<ReturnType<typeof audioParts>>;
interface Song { title: string; artist: string; bpm: number; root: number; prog: number[][]; mel: number[]; len: number; seed: number }

let cur = 0, bus: GainNode | null = null, busAc: AudioContext | null = null;
let song: Song | null = null, songT = 0, breakT = 0, caption = '', stepN = 0, nextT = 0, voiceT = 0;
export const station = () => cur;
const pickOf = <T>(a: T[]) => a[(Math.random() * a.length) | 0];

export function tune(i: number) { cur = i; song = null; breakT = 0; stepN = 0; nextT = 0; startBreak(true); }
export function nextStation() { tune(cur + 1 >= STATIONS.length ? -1 : cur + 1); }
export const nowPlaying = () => cur < 0 ? 'Radio off' : `${STATIONS[cur].freq} ${STATIONS[cur].name}: ${caption}`;

// chord progressions as scale degrees (semitones from the root) per style
const PROGS: Record<string, number[][][]> = {
  trap: [[[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], [[0, 3, 7], [5, 8, 12], [8, 12, 15], [7, 11, 14]]],
  rnb: [[[2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 11], [9, 12, 16, 19]], [[5, 9, 12, 16], [4, 7, 11, 14], [2, 5, 9, 12], [0, 4, 7, 11]]],
  country: [[[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], [[0, 4, 7], [0, 4, 7], [5, 9, 12], [7, 11, 14]]],
  gospel: [[[0, 4, 7, 12], [9, 12, 16], [5, 9, 12, 16], [7, 11, 14, 17]], [[0, 4, 7, 10], [5, 9, 12], [0, 4, 7], [7, 11, 14, 17]]],
};
const BPM: Record<string, [number, number]> = { trap: [66, 76], rnb: [76, 88], country: [100, 118], gospel: [88, 100] };
const SCALE: Record<string, number[]> = { trap: [0, 3, 5, 7, 10, 12], rnb: [0, 2, 4, 7, 9, 12], country: [0, 2, 4, 7, 9, 12], gospel: [0, 2, 4, 7, 9, 12] };

function newSong(style: string): Song {
  const [a, b] = BPM[style];
  return { title: `${pickOf(TITLE_A)} ${pickOf(TITLE_B)}`, artist: pickOf(ARTISTS[style]), bpm: a + Math.random() * (b - a), root: 40 + ((Math.random() * 8) | 0),
    prog: pickOf(PROGS[style]), mel: Array.from({ length: 16 }, () => Math.random() < .55 ? pickOf(SCALE[style]) + (Math.random() < .3 ? 12 : 0) : -1),
    len: 55 + Math.random() * 35, seed: Math.random() };
}

function startBreak(first = false) {
  const st = STATIONS[cur]; if (!st) return;
  song = null; breakT = st.style === 'talk' ? 7 : first ? 2.5 : 6;
  const line = st.style === 'talk' || Math.random() < .55 ? pickOf(DJ[st.style]) : pickOf(ADS);
  caption = `${ADS.includes(line) ? 'Ad' : st.dj}: "${line}"`; voiceT = breakT - .5;
  show();
}

function show() { const r = $('radio'); r.textContent = S.player.inCar && cur >= 0 ? `📻 ${STATIONS[cur].freq} ${STATIONS[cur].name} · ${caption}` : ''; r.hidden = !r.textContent; }

/** Called every frame: schedules the next notes a moment ahead of the audio clock. */
export function tickRadio(dt: number) {
  const A = audioParts(), on = !!A && cur >= 0 && !!S.player.inCar && S.running && !S.paused && !document.hidden;
  if (A && (!bus || busAc !== A.ac)) { busAc = A.ac; bus = A.ac.createGain(); const lp = A.ac.createBiquadFilter(); lp.frequency.value = 5200; bus.connect(lp).connect(A.out); }
  if (bus && A) bus.gain.setTargetAtTime(on ? .32 : 0, A.ac.currentTime, .15);
  show();
  if (!on || !A) return;
  const st = STATIONS[cur];
  if (!song) {
    if ((breakT -= dt) > 0) { if ((voiceT -= dt) > 0) voice(A, dt); return; }
    if (st.style === 'talk') { startBreak(); return; }
    song = newSong(st.style); songT = 0; stepN = 0; nextT = A.ac.currentTime + .05; caption = `"${song.title}" by ${song.artist}`; show();
  }
  if ((songT += dt) > song.len) { startBreak(); return; }
  const step = 60 / song.bpm / 4;
  if (nextT < A.ac.currentTime - .1) nextT = A.ac.currentTime + .02;
  while (nextT < A.ac.currentTime + .2) { play(A, st.style, song, stepN, nextT, step); stepN++; nextT += st.style === 'rnb' || st.style === 'gospel' ? step * (stepN % 2 ? 1.16 : .84) : step; }
}

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function env(A: Ctx, t: number, peak: number, dec: number, attack = .004) { const g = A.ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + dec); g.connect(bus!); return g; }
function tone(A: Ctx, type: OscillatorType, f: number, t: number, peak: number, dec: number, glideTo = 0, attack = .004) {
  const o = A.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dec * .5);
  o.connect(env(A, t, peak, dec, attack)); o.start(t); o.stop(t + dec + .05);
}
function noise(A: Ctx, t: number, peak: number, dec: number, type: BiquadFilterType, f: number) {
  const n = A.ac.createBufferSource(), fl = A.ac.createBiquadFilter(); n.buffer = A.noise; fl.type = type; fl.frequency.value = f;
  n.connect(fl).connect(env(A, t, peak, dec, .001)); n.start(t, Math.random() * 1.5, dec + .05);
}

/** One sixteenth-note step of the current song. */
function play(A: Ctx, style: string, s: Song, n: number, t: number, step: number) {
  const i = n % 16, bar = (n / 16) | 0, ch = s.prog[bar % s.prog.length], r = s.root, chance = (k: number) => ((Math.sin((n + 1) * 12.9898 * (s.seed + k)) * 43758.5) % 1 + 1) % 1;
  if (style === 'trap') {
    if (i === 0 || i === 7 || i === 10 || (i === 14 && bar % 2)) { tone(A, 'sine', 150, t, .9, .18, 48); tone(A, 'sine', hz(r - 12 + ch[0]), t, .5, .9); }
    if (i === 8) { noise(A, t, .55, .18, 'bandpass', 1800); tone(A, 'triangle', 190, t, .25, .08); }
    noise(A, t, i % 4 === 2 ? .16 : .1, .035, 'highpass', 8000);
    if (chance(1) < .25) noise(A, t + step / 2, .08, .03, 'highpass', 8000); // hat rolls
    if (i === 0) ch.forEach(d => tone(A, 'sawtooth', hz(r + 12 + d), t, .035, step * 15, 0, .25));
    const m = s.mel[i]; if (m >= 0 && bar % 4 > 1) tone(A, 'sine', hz(r + 24 + m), t, .12, .35);
  } else if (style === 'rnb') {
    if (i === 0 || i === 6 || i === 10) tone(A, 'sine', 120, t, .7, .22, 50);
    if (i === 4 || i === 12) noise(A, t, .28, .1, 'bandpass', 2600);
    if (i % 2 === 0) noise(A, t, .06, .04, 'highpass', 7000);
    if (i === 0 || i === 7) ch.forEach((d, k) => { tone(A, 'sine', hz(r + 12 + d), t + k * .012, .09, 1.6); tone(A, 'triangle', hz(r + 24 + d), t + k * .012, .02, .5); });
    if (i % 4 === 0) tone(A, 'sine', hz(r - 12 + ch[(i / 4) % 2 ? 2 : 0]), t, .4, step * 3.5);
    const m = s.mel[i]; if (m >= 0 && bar % 2) tone(A, 'triangle', hz(r + 24 + m), t, .07, .5, 0, .04);
  } else if (style === 'country') {
    if (i === 0 || i === 8) tone(A, 'sine', 110, t, .6, .16, 50);
    if (i === 4 || i === 12) noise(A, t, .3, .09, 'bandpass', 2200);
    if (i % 2 === 0) noise(A, t, .04, .03, 'highpass', 6000);
    if (i === 0 || i === 8) tone(A, 'triangle', hz(r - 12 + (i ? ch[2] - 12 : ch[0])), t, .45, step * 3.5);
    if (i === 4 || i === 12 || i === 14) ch.forEach((d, k) => tone(A, 'sawtooth', hz(r + 12 + d), t + k * .015, .03, .25));
    const m = s.mel[i]; if (m >= 0 && bar % 4 >= 2) { tone(A, 'sawtooth', hz(r + 24 + m), t, .035, .45, 0, .05); }
  } else if (style === 'gospel') {
    if (i === 0 || i === 10) tone(A, 'sine', 110, t, .6, .2, 48);
    if (i === 4 || i === 12) { for (const k of [0, .012, .024]) noise(A, t + k, .22, .06, 'bandpass', 1500); }
    if (i === 0 || i === 8) ch.forEach(d => { for (const h of [1, 2, 3]) tone(A, 'sine', hz(r + 12 + d) * h, t, .045 / h, step * 7.5, 0, .03); });
    if (i % 4 === 0) tone(A, 'sine', hz(r - 12 + ch[0]), t, .4, step * 3.5);
    const m = s.mel[i]; if (m >= 0 && bar % 2) tone(A, 'triangle', hz(r + 24 + m), t, .06, .6, 0, .06);
  }
}

/** A muffled radio voice under the DJ caption: band-passed noise chopped into syllables. */
function voice(A: Ctx, dt: number) {
  if (Math.random() > dt * 6) return;
  const t = A.ac.currentTime + .02, len = .08 + Math.random() * .14;
  noise(A, t, .5, len, 'bandpass', 500 + Math.random() * 900);
  tone(A, 'triangle', 110 + Math.random() * 60, t, .08, len);
}
