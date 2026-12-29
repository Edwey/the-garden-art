/* audio.js — generative score: dark drone/heartbeat -> music-box lullaby.
   Everything is synthesized with WebAudio; no audio files. */

const AudioEngine = {
  ctx: null,
  master: null,
  droneGain: null,
  boxGain: null,
  padGain: null,
  delay: null,
  scene: "off",
  schedTimer: null,
  nextNoteTime: 0,
  beatTimer: null,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;
    this.master.connect(this.ctx.destination);

    // shared echo for the music box
    this.delay = this.ctx.createDelay(1.0);
    this.delay.delayTime.value = 0.42;
    const fb = this.ctx.createGain(); fb.gain.value = 0.38;
    const wet = this.ctx.createGain(); wet.gain.value = 0.35;
    this.delay.connect(fb); fb.connect(this.delay);
    this.delay.connect(wet); wet.connect(this.master);

    this.droneGain = this.ctx.createGain(); this.droneGain.gain.value = 0;
    this.droneGain.connect(this.master);
    this.boxGain = this.ctx.createGain(); this.boxGain.gain.value = 0;
    this.boxGain.connect(this.master); this.boxGain.connect(this.delay);
    this.padGain = this.ctx.createGain(); this.padGain.gain.value = 0;
    this.padGain.connect(this.master);

    this.buildDrone();
    this.buildPad();
    this.fadeMaster(0.9, 2.5);
  },

  fadeMaster(v, t) {
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, t / 3);
  },

  buildDrone() {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 220; lp.Q.value = 0.8;
    lp.connect(this.droneGain);
    for (const [f, g] of [[55, 0.5], [55 * 1.5, 0.22], [55 * 2.02, 0.1]]) {
      const o = c.createOscillator();
      o.type = "sine"; o.frequency.value = f;
      const og = c.createGain(); og.gain.value = g;
      // slow breathing LFO per voice
      const lfo = c.createOscillator(); lfo.frequency.value = 0.05 + Math.random() * 0.06;
      const lg = c.createGain(); lg.gain.value = g * 0.35;
      lfo.connect(lg); lg.connect(og.gain);
      o.connect(og); og.connect(lp);
      o.start(); lfo.start();
    }
  },

  buildPad() {
    const c = this.ctx;
    // two slow-shifting warm triangles for the lullaby bed
    this.padOscs = [];
    for (const f of [130.8, 196.0]) { // C3, G3
      const o = c.createOscillator();
      o.type = "triangle"; o.frequency.value = f;
      const g = c.createGain(); g.gain.value = 0.05;
      o.connect(g); g.connect(this.padGain);
      o.start();
      this.padOscs.push(o);
    }
  },

  /* heartbeat: lub-dub every ~1.15s while dark */
  startHeartbeat() {
    this.stopHeartbeat();
    const beat = () => {
      if (this.scene !== "dark") return;
      const t = this.ctx.currentTime;
      for (const dt of [0, 0.22]) {
        const o = this.ctx.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(70, t + dt);
        o.frequency.exponentialRampToValueAtTime(38, t + dt + 0.12);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + dt);
        g.gain.exponentialRampToValueAtTime(dt === 0 ? 0.35 : 0.22, t + dt + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.22);
        o.connect(g); g.connect(this.master);
        o.start(t + dt); o.stop(t + dt + 0.3);
      }
    };
    beat();
    this.beatTimer = setInterval(beat, 1150);
  },
  stopHeartbeat() { if (this.beatTimer) { clearInterval(this.beatTimer); this.beatTimer = null; } },

  /* music box note */
  pluck(freq, when, vel) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = "sine"; o.frequency.value = freq;
    const o2 = c.createOscillator(); o2.type = "sine"; o2.frequency.value = freq * 3.01;
    const g = c.createGain(); const g2 = c.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vel, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 1.8);
    g2.gain.setValueAtTime(0.0001, when);
    g2.gain.exponentialRampToValueAtTime(vel * 0.18, when + 0.006);
    g2.gain.exponentialRampToValueAtTime(0.0001, when + 0.7);
    o.connect(g); g.connect(this.boxGain);
    o2.connect(g2); g2.connect(this.boxGain);
    o.start(when); o.stop(when + 2);
    o2.start(when); o2.stop(when + 1);
  },

  /* gentle generative lullaby on a pentatonic ladder */
  startLullaby() {
    this.stopLullaby();
    // C major pentatonic, two octaves
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    let deg = 3;
    const chords = [[0, 2, 4], [5, 7, 4], [3, 5, 2], [4, 6, 3]]; // loose color sets
    let chordIdx = 0;
    const step = () => {
      if (this.scene !== "garden") return;
      const t = this.ctx.currentTime + 0.08;
      // mostly stepwise, sometimes leap
      const r = Math.random();
      if (r < 0.62) deg += Math.random() < 0.5 ? -1 : 1;
      else deg += (Math.random() * 5 | 0) - 2;
      deg = clamp(deg, 0, scale.length - 1);
      this.pluck(scale[deg], t, 0.16 + Math.random() * 0.1);
      // occasional harmony note a third below
      if (Math.random() < 0.3) {
        this.pluck(scale[clamp(deg - 2, 0, scale.length - 1)], t + 0.02, 0.07);
      }
      // every ~8 notes, a soft chord bloom
      if (Math.random() < 0.09) {
        const ch = chords[chordIdx++ % chords.length];
        for (const d of ch) this.pluck(scale[clamp(d, 0, scale.length - 1)] / 2, t + 0.05, 0.05);
      }
      this.nextNoteTime = t;
      this.lullabyTimer = setTimeout(step, 420 + Math.random() * 480);
    };
    step();
  },
  stopLullaby() { if (this.lullabyTimer) { clearTimeout(this.lullabyTimer); this.lullabyTimer = null; } },

  setScene(name) {
    if (!this.ctx || this.scene === name) return;
    this.scene = name;
    const t = this.ctx.currentTime;
    const dg = this.droneGain.gain, bg = this.boxGain.gain, pg = this.padGain.gain;
    if (name === "dark") {
      dg.setTargetAtTime(0.5, t, 1.2);
      bg.setTargetAtTime(0, t, 0.8);
      pg.setTargetAtTime(0, t, 0.8);
      this.startHeartbeat();
      this.stopLullaby();
    } else if (name === "garden") {
      dg.setTargetAtTime(0.12, t, 1.5);
      bg.setTargetAtTime(0.9, t, 1.0);
      pg.setTargetAtTime(0.5, t, 1.5);
      this.stopHeartbeat();
      this.startLullaby();
    } else { // off / end
      dg.setTargetAtTime(0.06, t, 1.5);
      bg.setTargetAtTime(0.4, t, 1.5);
      pg.setTargetAtTime(0.25, t, 1.5);
      this.stopHeartbeat();
      this.stopLullaby();
    }
  },
};
