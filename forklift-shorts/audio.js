// Synthesizes BGM + SFX into audio.wav (mono 44.1k). Reads events.json (box impacts).
const fs = require('fs'); const path = require('path');
const SR = 44100, DUR = 33, N = SR * DUR;
const L = new Float32Array(N);
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
const osc = (type, ph) => { const f = ph % 1; switch (type) { case 'sin': return Math.sin(2 * Math.PI * ph); case 'sq': return f < .5 ? .7 : -.7; case 'saw': return 2 * f - 1; case 'tri': return 1 - 4 * Math.abs(f - .5); } };
function tone({ t, d, f, f2 = null, type = 'sin', v = .3, a = .005, decay = 0, r = .03, vib = 0 }) {
  let ph = 0; const n = Math.floor(d * SR), i0 = Math.floor(t * SR);
  for (let k = 0; k < n; k++) {
    const tt = k / SR; let fr = f2 == null ? f : f * Math.pow(f2 / f, tt / d); if (vib) fr *= 1 + vib * Math.sin(2 * Math.PI * 6 * tt);
    ph += fr / SR;
    const env = Math.min(1, tt / a) * Math.min(1, (d - tt) / r) * (decay ? Math.exp(-tt * decay) : 1);
    const i = i0 + k; if (i >= 0 && i < N) L[i] += osc(type, ph) * v * env;
  }
}
function noise({ t, d, v = .3, lp = 1, lp2 = null, hp = 0, a = .003, decay = 0, r = .03 }) {
  const n = Math.floor(d * SR), i0 = Math.floor(t * SR); let y = 0, yh = 0, xp = 0;
  for (let k = 0; k < n; k++) {
    const tt = k / SR; const c = lp2 == null ? lp : lp * Math.pow(lp2 / lp, tt / d);
    const x = rnd(); y += c * (x - y); let out = y;
    if (hp) { yh = hp * (yh + out - xp); xp = out; out = yh; }
    const env = Math.min(1, tt / a) * Math.min(1, (d - tt) / r) * (decay ? Math.exp(-tt * decay) : 1);
    const i = i0 + k; if (i >= 0 && i < N) L[i] += out * v * env;
  }
}
const kick = (t, v = .7) => tone({ t, d: .25, f: 140, f2: 42, v, decay: 14 });
const hat = (t, v = .08) => noise({ t, d: .05, v, hp: .9, decay: 60 });
const snare = (t, v = .25) => { noise({ t, d: .18, v, lp: .6, decay: 22 }); tone({ t, d: .1, f: 200, f2: 150, v: v * .5, decay: 30 }); };
const whoosh = (t, d = .4, v = .25) => noise({ t, d, v, lp: .02, lp2: .5, a: d * .6, r: d * .4 });
const swooshDown = (t, d = .4, v = .22) => noise({ t, d, v, lp: .5, lp2: .02, a: .02, r: d * .5 });
const pop = (t, f = 600, v = .25) => tone({ t, d: .09, f, f2: f * 1.6, v, decay: 25 });
const ding = (t, f = 1046, v = .2) => { tone({ t, d: .6, f, v, decay: 6 }); tone({ t, d: .6, f: f * 2.01, v: v * .3, decay: 9 }); };
const thud = (t, v = .8) => { kick(t, v); noise({ t, d: .3, v: v * .5, lp: .15, decay: 14 }); };
const note = m => 440 * Math.pow(2, (m - 69) / 12);

// ---- BGM ----
function beat(t0, t1, bpm, bass, { kickOn = true, hatOn = true, snareOn = true, bv = .11 } = {}) {
  const sb = 60 / bpm / 2; // 8th note
  for (let i = 0, t = t0; t < t1 - .01; i++, t += sb) {
    const m = bass[i % bass.length];
    if (m) tone({ t, d: sb * .9, f: note(m), type: 'sq', v: bv, decay: 4, r: .02 });
    if (kickOn && i % 4 === 0) kick(t, .55);
    if (snareOn && i % 8 === 4) snare(t, .18);
    if (hatOn) hat(t, i % 2 ? .05 : .08);
  }
}
const tense = [45, 45, 57, 45, 48, 45, 50, 47];   // A minor-ish
const light = [48, 0, 55, 0, 52, 0, 55, 0];       // C major, airy
const happy = [48, 60, 55, 60, 53, 65, 55, 67];
beat(0.0, 9.3, 124, tense);
beat(9.3, 12.6, 124, tense, { snareOn: false, bv: .13 });
beat(12.6, 15.0, 140, tense);
beat(19.9, 26.9, 112, light, { kickOn: true, snareOn: false, bv: .06 });
beat(27.0, 33.0, 132, happy, { bv: .09 });

// ---- SFX ----
whoosh(0, .3); thud(.32, .9); thud(.75, .7); tone({ t: .75, d: .25, f: 880, f2: 1320, type: 'sq', v: .08, decay: 10 });
whoosh(2.75, .35); [523, 659, 784].forEach((f, i) => tone({ t: 3.0 + i * .07, d: .2, f, type: 'sq', v: .1, decay: 10 })); swooshDown(3.95, .35);
pop(4.4, 500); pop(5.1, 650); pop(5.45, 750); pop(5.9, 900, .2);
for (const t of [9.3, 10.4, 11.5]) tone({ t, d: .14, f: 880, type: 'sq', v: .14, r: .02 });
for (let t = 9.3; t < 12.6; t += .275) noise({ t, d: .02, v: .12, hp: .95, decay: 80 });
tone({ t: 12.6, d: .35, f: 1320, type: 'sq', v: .14, r: .05 });
noise({ t: 12.92, d: .03, v: .3, hp: .8 }); pop(12.93, 1000, .2); pop(12.6, 800, .15);
// engine
tone({ t: 13.3, d: 1.75, f: 55, f2: 85, type: 'saw', v: .16, a: .1, r: .2, vib: .08 });
tone({ t: 13.3, d: 1.75, f: 110, f2: 170, type: 'sq', v: .04, a: .1, r: .2 });
// slow-mo
tone({ t: 15.0, d: 1.4, f: 300, f2: 45, v: .35, a: .02, r: .5 });
noise({ t: 15.0, d: 1.2, v: .2, lp: .05, lp2: .01, a: .05, r: .6 });
noise({ t: 15.05, d: .6, v: .1, lp: .9, hp: .97, a: .01, r: .3 }); // brake screech (stretched)
tone({ t: 15.05, d: .8, f: 2400, f2: 1900, type: 'saw', v: .025, a: .01, r: .3, vib: .02 });
for (let t = 15.2; t < 17.2; t += .62) { kick(t, .45); kick(t + .18, .3); } // heartbeat
// box impacts from physics
const ev = JSON.parse(fs.readFileSync(path.join(__dirname, 'events.json')));
for (const e of ev) if (e.type === 'box') { thud(e.t, .25 + .4 * e.v); noise({ t: e.t, d: .12, v: .2 * e.v, lp: .4, decay: 30 }); }
// forklift slam
thud(16.49, 1.0); noise({ t: 16.49, d: .5, v: .35, lp: .3, decay: 8 });
// game over
[392, 330, 262, 196].forEach((f, i) => tone({ t: 17.7 + i * .2, d: i === 3 ? .6 : .18, f, type: 'sq', v: .14, r: .05, vib: i === 3 ? .03 : 0 }));
noise({ t: 17.75, d: .15, v: .3, hp: .7, decay: 20 });
pop(18.2, 400, .15); pop(18.7, 700, .2);
// explanation
whoosh(19.2, .35); swooshDown(19.5, .4);
pop(19.65, 500); pop(19.75, 300, .2); pop(20.05, 800);
tone({ t: 21.0, d: .3, f: 150, type: 'sq', v: .12, r: .05 }); tone({ t: 21.0, d: .3, f: 158, type: 'sq', v: .1, r: .05 });
ding(22.4, 1046); ding(22.5, 1318, .15);
pop(23.6, 900, .15); pop(24.0, 700); pop(24.5, 800); pop(25.35, 1000);
tone({ t: 25.5, d: .5, f: 600, f2: 300, type: 'tri', v: .12, vib: .1 });
// clear
whoosh(26.7, .35); thud(27.45, .9); ding(27.55, 1568, .2); ding(27.62, 2093, .12);
for (let t = 27.75; t < 30.2; t += .5) tone({ t, d: .25, f: 1050, type: 'sq', v: .09, r: .01 }); // reverse beeper
[523, 659, 784, 1046].forEach((f, i) => tone({ t: 29.6 + i * .09, d: i === 3 ? .6 : .12, f, type: 'sq', v: .12, decay: i === 3 ? 4 : 0 }));
noise({ t: 29.6, d: .8, v: .12, hp: .95, decay: 5 });
for (let i = 0; i < 3; i++) pop(29.8 + i * .15, 900 + i * 200, .18);
whoosh(30.75, .3); thud(31.15, .5); pop(31.65, 700); pop(31.85, 1000, .2);
// master: fade in/out, soft clip, normalize
let pk = 0; for (let i = 0; i < N; i++) { const t = i / SR; L[i] = Math.tanh(L[i] * 1.2) * Math.min(1, (DUR - t) / .6); pk = Math.max(pk, Math.abs(L[i])); }
const g = .89 / pk;
const buf = Buffer.alloc(44 + N * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 2);
fs.writeFileSync(path.join(__dirname, 'audio.wav'), buf);
console.log('audio ok, box events:', ev.length);
