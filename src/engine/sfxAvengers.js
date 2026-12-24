window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const { SoundEngine } = window.Kaiju3D.SFX;

  const AVENGERS_TIMING = Object.freeze({
    stepDur: 0.125, // 120 BPM (16th-note pulse)
    totalSteps: 256 // 16 bars (32.0s seamless loop)
  });

  const TIMP_HZ = Object.freeze({
    A1: 55.00,
    B1: 61.74,
    C2: 65.41,
    D2: 73.42,
    E2: 82.41,
    F2s: 92.50,
    G2: 98.00
  });

  const OSTINATO_STEPS = new Set([0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15]);
  const SPICCATO_STEPS = new Set([0, 2, 4, 6, 8, 10, 12, 14]);

  class AvengersMusicMethods {
    _getAvengersTiming() {
      return AVENGERS_TIMING;
    }

    /**
     * Warm resonant French horn choir with optional climax trumpet octave top layer.
     * <= 2 oscillators per voice note, scaled by 1 / Math.sqrt(n) to prevent clipping.
     */
    _playHeroicHorn(midiNotes, t, dur = 0.5, level = 1.0, withTrumpetTop = false) {
      const ctx = this.ctx;
      const notes = Array.isArray(midiNotes) ? midiNotes : [midiNotes];
      if (!ctx || !notes.length) return;

      const chordScale = 1 / Math.sqrt(Math.max(1, notes.length));
      const dyn = Math.max(0.15, Math.min(1.10, level));
      const safeDur = Math.max(0.08, dur);
      const hornAttack = Math.min(0.055, safeDur * 0.25);
      const bloomPeakTime = t + Math.min(0.11, safeDur * 0.45);
      const sustainEnd = t + safeDur * 0.78;
      const releaseEnd = t + safeDur + 0.18;
      const stopAt = releaseEnd + 0.025;

      // Dark resonant horn body routed through 620Hz->780Hz brassBus
      const bodyPeak = 0.120 * dyn * chordScale;
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0, t);
      bodyGain.gain.linearRampToValueAtTime(bodyPeak, t + hornAttack);
      bodyGain.gain.linearRampToValueAtTime(bodyPeak * 0.82, sustainEnd);
      bodyGain.gain.linearRampToValueAtTime(0, releaseEnd);
      bodyGain.connect(this.brassBus || this.musicGain);

      // Delayed bell-flare bloom routed through 1580Hz fanfareBus (zero per-note filters)
      const bloomPeak = 0.040 * dyn * chordScale;
      const bloomGain = ctx.createGain();
      bloomGain.gain.setValueAtTime(0, t);
      bloomGain.gain.linearRampToValueAtTime(bloomPeak * 0.22, t + hornAttack);
      bloomGain.gain.linearRampToValueAtTime(bloomPeak, bloomPeakTime);
      bloomGain.gain.linearRampToValueAtTime(bloomPeak * 0.65, sustainEnd);
      bloomGain.gain.linearRampToValueAtTime(0, t + safeDur + 0.14);
      bloomGain.connect(this.fanfareBus || this.brassBus || this.musicGain);

      // Shared slow vibrato LFO on sustained heroic horn lines
      let lfoGain = null;
      if (safeDur >= 0.42) {
        const lfo = ctx.createOscillator();
        lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = 4.6;
        lfoGain.gain.setValueAtTime(0, t);
        lfoGain.gain.setValueAtTime(0, t + 0.10);
        lfoGain.gain.linearRampToValueAtTime(5.5, t + 0.28);
        lfoGain.gain.linearRampToValueAtTime(0, releaseEnd);
        lfo.connect(lfoGain);
        lfo.start(t);
        lfo.stop(stopAt);
      }

      const scoopEnd = t + Math.min(0.042, safeDur * 0.22);
      for (let i = 0; i < notes.length; i++) {
        const freq = this._midiToFreq(notes[i]);

        const fund = ctx.createOscillator();
        const fundGain = ctx.createGain();
        fund.type = 'triangle';
        fund.frequency.setValueAtTime(freq * 0.986, t);
        fund.frequency.linearRampToValueAtTime(freq, scoopEnd);
        fundGain.gain.value = 0.38;
        fund.connect(fundGain);
        fundGain.connect(bodyGain);

        const horn = ctx.createOscillator();
        const hornGain = ctx.createGain();
        horn.type = 'sawtooth';
        horn.detune.value = (i & 1) === 0 ? -6.5 : 6.5;
        horn.frequency.setValueAtTime(freq * 0.986, t);
        horn.frequency.linearRampToValueAtTime(freq, scoopEnd);
        hornGain.gain.value = 0.30;
        horn.connect(hornGain);
        hornGain.connect(bodyGain);
        hornGain.connect(bloomGain);

        if (lfoGain) {
          lfoGain.connect(fund.detune);
          lfoGain.connect(horn.detune);
        }
        fund.start(t);
        horn.start(t);
        fund.stop(stopAt);
        horn.stop(stopAt);
      }

      // Climax heroic trumpet octave doubling on top melody note
      if (withTrumpetTop) {
        const topMidi = Math.min(86, Math.max(...notes) + 12);
        const tFreq = this._midiToFreq(topMidi);
        const tPeak = 0.052 * dyn;
        const tReleaseEnd = t + safeDur + 0.14;
        const tStopAt = tReleaseEnd + 0.025;

        const tGain = ctx.createGain();
        tGain.gain.setValueAtTime(0, t);
        tGain.gain.linearRampToValueAtTime(tPeak, t + 0.024);
        tGain.gain.linearRampToValueAtTime(tPeak * 0.80, sustainEnd);
        tGain.gain.linearRampToValueAtTime(0, tReleaseEnd);
        tGain.connect(this.fanfareBus || this.brassBus || this.musicGain);

        const tCore = ctx.createOscillator();
        const tCoreG = ctx.createGain();
        tCore.type = 'triangle';
        tCore.detune.value = -2.5;
        tCore.frequency.setValueAtTime(tFreq * 0.992, t);
        tCore.frequency.linearRampToValueAtTime(tFreq, t + 0.024);
        tCoreG.gain.value = 0.36;
        tCore.connect(tCoreG);
        tCoreG.connect(tGain);

        const tFlare = ctx.createOscillator();
        const tFlareG = ctx.createGain();
        tFlare.type = 'sawtooth';
        tFlare.detune.value = 3.5;
        tFlare.frequency.setValueAtTime(tFreq * 0.992, t);
        tFlare.frequency.linearRampToValueAtTime(tFreq, t + 0.024);
        tFlareG.gain.value = 0.32;
        tFlare.connect(tFlareG);
        tFlareG.connect(tGain);

        if (lfoGain) {
          lfoGain.connect(tCore.detune);
          lfoGain.connect(tFlare.detune);
        }
        tCore.start(t);
        tFlare.start(t);
        tCore.stop(tStopAt);
        tFlare.stop(tStopAt);
      }
    }

    /**
     * Crisp rhythmic spiccato string ostinato routed cleanly via shared stringsBus / bassBus.
     */
    _playSpiccatoString(midiNotes, t, dur = 0.11, accent = 1.0, toBassBus = false) {
      const ctx = this.ctx;
      const notes = Array.isArray(midiNotes) ? midiNotes : [midiNotes];
      if (!ctx || !notes.length) return;

      const chordScale = 1 / Math.sqrt(Math.max(1, notes.length));
      const dyn = Math.max(0.15, Math.min(1.10, accent));
      const safeDur = Math.max(0.045, dur);
      const peak = 0.066 * dyn * chordScale;
      const attackEnd = t + 0.010;
      const decayKnee = t + Math.min(safeDur * 0.65, 0.070);
      const releaseEnd = t + safeDur + 0.055;
      const stopAt = releaseEnd + 0.018;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(peak, attackEnd);
      gain.gain.linearRampToValueAtTime(peak * 0.44, decayKnee);
      gain.gain.linearRampToValueAtTime(0, releaseEnd);
      gain.connect(toBassBus ? (this.bassBus || this.musicGain) : (this.stringsBus || this.musicGain));

      for (let i = 0; i < notes.length; i++) {
        const freq = this._midiToFreq(notes[i]);

        const body = ctx.createOscillator();
        const bodyG = ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(freq, t);
        bodyG.gain.value = 0.46;
        body.connect(bodyG);
        bodyG.connect(gain);

        const bow = ctx.createOscillator();
        const bowG = ctx.createGain();
        bow.type = 'sawtooth';
        bow.detune.value = (i & 1) === 0 ? -5.5 : 5.5;
        bow.frequency.setValueAtTime(freq, t);
        bowG.gain.value = 0.26;
        bow.connect(bowG);
        bowG.connect(gain);

        body.start(t);
        bow.start(t);
        body.stop(stopAt);
        bow.stop(stopAt);
      }
    }

    /**
     * Cinematic orchestral percussion: 'timpani', 'taiko'/'tom', 'snare_tick', 'crash'/'anvil'.
     */
    _playMarvelPercussion(t, kind = 'timpani', accent = 1.0, pitch = 68) {
      const ctx = this.ctx;
      if (!ctx) return;

      const dyn = Math.max(0.15, Math.min(1.10, accent));

      if (kind === 'timpani') {
        const base = Math.max(42, pitch || 68);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * 1.42, t);
        osc.frequency.exponentialRampToValueAtTime(base * 0.64, t + 0.30);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.135 * dyn, t + 0.006);
        gain.gain.linearRampToValueAtTime(0.045 * dyn, t + 0.15);
        gain.gain.linearRampToValueAtTime(0, t + 0.42);
        osc.connect(gain);
        gain.connect(this.musicGain);
        if (this.hallSend) gain.connect(this.hallSend);
        osc.start(t);
        osc.stop(t + 0.44);

        if (this.noiseBuffer) {
          const mallet = ctx.createBufferSource();
          mallet.buffer = this.noiseBuffer;
          const mGain = ctx.createGain();
          mGain.gain.setValueAtTime(0, t);
          mGain.gain.linearRampToValueAtTime(0.052 * dyn, t + 0.005);
          mGain.gain.linearRampToValueAtTime(0, t + 0.11);
          mallet.connect(mGain);
          mGain.connect(this.bassBus || this.musicGain);
          mallet.start(t, Math.random() * 1.5, 0.13);
        }
        return;
      }

      if (kind === 'taiko' || kind === 'tom') {
        const base = Math.max(40, pitch || 58);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(base * 1.65, t);
        osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.22);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.130 * dyn, t + 0.005);
        gain.gain.linearRampToValueAtTime(0.038 * dyn, t + 0.13);
        gain.gain.linearRampToValueAtTime(0, t + 0.34);
        osc.connect(gain);
        gain.connect(this.bassBus || this.musicGain);
        if (this.hallSend) gain.connect(this.hallSend);
        osc.start(t);
        osc.stop(t + 0.36);

        if (this.noiseBuffer) {
          const slap = ctx.createBufferSource();
          slap.buffer = this.noiseBuffer;
          const sGain = ctx.createGain();
          sGain.gain.setValueAtTime(0, t);
          sGain.gain.linearRampToValueAtTime(0.055 * dyn, t + 0.004);
          sGain.gain.linearRampToValueAtTime(0, t + 0.085);
          slap.connect(sGain);
          sGain.connect(this.bassBus || this.musicGain);
          slap.start(t, Math.random() * 1.5, 0.10);
        }
        return;
      }

      if (kind === 'snare_tick') {
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1250, t);
          bp.Q.value = 1.6;
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0, t);
          nGain.gain.linearRampToValueAtTime(Math.min(0.055, 0.050 * dyn), t + 0.003);
          nGain.gain.linearRampToValueAtTime(0, t + 0.052);
          src.connect(bp);
          bp.connect(nGain);
          nGain.connect(this.musicGain);
          if (this.hallSend) nGain.connect(this.hallSend);
          src.start(t, Math.random() * 1.5, 0.065);
        }

        const shell = ctx.createOscillator();
        const shGain = ctx.createGain();
        shell.type = 'triangle';
        shell.frequency.setValueAtTime(195, t);
        shell.frequency.exponentialRampToValueAtTime(135, t + 0.032);
        shGain.gain.setValueAtTime(0, t);
        shGain.gain.linearRampToValueAtTime(0.022 * dyn, t + 0.002);
        shGain.gain.linearRampToValueAtTime(0, t + 0.038);
        shell.connect(shGain);
        shGain.connect(this.musicGain);
        shell.start(t);
        shell.stop(t + 0.045);
        return;
      }

      if (kind === 'crash' || kind === 'anvil') {
        const isAnvil = kind === 'anvil';
        if (this.noiseBuffer) {
          const sw = ctx.createBufferSource();
          sw.buffer = this.noiseBuffer;
          sw.loop = true;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(isAnvil ? 1320 : 1120, t);
          bp.frequency.exponentialRampToValueAtTime(isAnvil ? 720 : 480, t + (isAnvil ? 0.45 : 1.15));
          bp.Q.value = isAnvil ? 2.1 : 1.35;

          const swG = ctx.createGain();
          swG.gain.setValueAtTime(0, t);
          swG.gain.linearRampToValueAtTime((isAnvil ? 0.052 : 0.068) * dyn, t + (isAnvil ? 0.006 : 0.026));
          swG.gain.linearRampToValueAtTime(0.024 * dyn, t + (isAnvil ? 0.20 : 0.48));
          swG.gain.linearRampToValueAtTime(0, t + (isAnvil ? 0.56 : 1.32));
          sw.connect(bp);
          bp.connect(swG);
          swG.connect(this.musicGain);
          if (this.hallSend) swG.connect(this.hallSend);
          sw.start(t, Math.random() * 1.5);
          sw.stop(t + (isAnvil ? 0.58 : 1.36));
        }

        const base = isAnvil ? (pitch > 180 ? pitch : 510) : 340;
        const ratios = isAnvil ? [1.0, 1.49, 2.13] : [1.0, 1.38];
        const pPeak = (isAnvil ? 0.030 : 0.022) * dyn;
        const pEnd = t + (isAnvil ? 0.58 : 0.72);

        for (let i = 0; i < ratios.length; i++) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = i === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(Math.min(1150, base * ratios[i]), t);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(pPeak, t + 0.004);
          g.gain.linearRampToValueAtTime(pPeak * 0.35, t + 0.18);
          g.gain.linearRampToValueAtTime(0, pEnd);
          osc.connect(g);
          g.connect(this.stringsBus || this.musicGain);
          osc.start(t);
          osc.stop(pEnd + 0.02);
        }
      }
    }

    /**
     * 16-bar (256-step @ 120 BPM) E minor Avengers-inspired orchestral score.
     * Intro ostinato (1-4) -> Heroic Horn Theme (5-8) -> Elevation C-G-D-B7 (9-12) -> Climax & Turnaround (13-16).
     */
    _getAvengersScore() {
      if (this._cachedAvengersScore) return this._cachedAvengersScore;

      const score = Array.from({ length: AVENGERS_TIMING.totalSteps }, () => ({}));

      const setBrass = (step, notes, dur, level = 1.0, withTrumpetTop = false) => {
        score[step].brass = { notes, dur, level: Math.min(1.10, level), withTrumpetTop };
      };
      const setStrings = (step, notes, dur, level = 0.85, legato = true) => {
        score[step].strings = { notes, dur, level: Math.min(1.00, level), legato };
      };
      const setPad = (step, notes, dur) => {
        score[step].pad = { notes, dur };
      };
      const setPerc = (step, timpHz, accent, kind = 'timpani', extraKind = null) => {
        score[step].perc = {
          timpHz,
          accent: Math.min(1.10, accent),
          kind,
          extraKind
        };
      };

      const getBarHarmonicState = (bar, s) => {
        // Intro (Bars 0..3)
        if (bar === 0) return { root: 40, fifth: 47, pass1: 43, pass2: 42, spicc: [52, 59, 64], timp: TIMP_HZ.E2, dyn: 0.78 };
        if (bar === 1) return { root: 40, fifth: 47, pass1: 43, pass2: 42, spicc: [52, 55, 64], timp: TIMP_HZ.E2, dyn: 0.88 };
        if (bar === 2) {
          const root = s < 8 ? 40 : s < 12 ? 43 : 45;
          return { root, fifth: root + 7, pass1: root + 3, pass2: root + 2, spicc: [52, 59, 64], timp: TIMP_HZ.E2, dyn: 0.94 };
        }
        if (bar === 3) {
          const root = s < 8 ? 36 : s < 12 ? 38 : 35;
          const timp = s < 8 ? TIMP_HZ.C2 : s < 12 ? TIMP_HZ.D2 : TIMP_HZ.B1;
          return { root, fifth: root + 7, pass1: root + 4, pass2: root + 7, spicc: s < 8 ? [48, 55, 60] : [50, 54, 59], timp, dyn: 0.98 };
        }

        // Section A: Heroic Horn Theme (Bars 4..7)
        if (bar === 4 || bar === 6) {
          return { root: 40, fifth: 47, pass1: 43, pass2: 42, spicc: [52, 59, 64], timp: TIMP_HZ.E2, dyn: 0.96 };
        }
        if (bar === 5) {
          const root = s >= 8 && s < 12 ? 38 : 40;
          return { root, fifth: root + 7, pass1: 43, pass2: 42, spicc: [52, 59, 64], timp: root === 38 ? TIMP_HZ.D2 : TIMP_HZ.E2, dyn: 0.96 };
        }
        if (bar === 7) {
          const isD = s >= 8;
          return {
            root: isD ? 38 : 36,
            fifth: isD ? 45 : 43,
            pass1: isD ? 42 : 40,
            pass2: isD ? 45 : 43,
            spicc: isD ? [50, 57, 62] : [48, 55, 60],
            timp: isD ? TIMP_HZ.D2 : TIMP_HZ.C2,
            dyn: 1.00
          };
        }

        // Section B: Heroic Elevation (Bars 8..11) -> C -> G -> D -> B7
        if (bar === 8) return { root: 36, fifth: 43, pass1: 40, pass2: 43, spicc: [60, 64, 67], timp: TIMP_HZ.C2, dyn: 1.04 };
        if (bar === 9) return { root: 43, fifth: 50, pass1: 47, pass2: 50, spicc: [59, 62, 67], timp: TIMP_HZ.G2, dyn: 1.06 };
        if (bar === 10) return { root: 38, fifth: 45, pass1: 42, pass2: 45, spicc: [57, 62, 66], timp: TIMP_HZ.D2, dyn: 1.08 };
        if (bar === 11) return { root: 35, fifth: 42, pass1: 39, pass2: 42, spicc: [59, 63, 66], timp: TIMP_HZ.B1, dyn: 1.08 };

        // Section C: Full Orchestra Climax & Turnaround (Bars 12..15)
        if (bar === 12) return { root: 40, fifth: 47, pass1: 43, pass2: 42, spicc: [64, 67, 71], timp: TIMP_HZ.E2, dyn: 1.10 };
        if (bar === 13 || bar === 14) {
          const isD = s >= 8;
          return {
            root: isD ? 38 : 36,
            fifth: isD ? 45 : 43,
            pass1: isD ? 42 : 40,
            pass2: isD ? 45 : 43,
            spicc: isD ? [62, 66, 69] : [60, 64, 67],
            timp: isD ? TIMP_HZ.D2 : TIMP_HZ.C2,
            dyn: 1.10
          };
        }
        return { root: 35, fifth: 42, pass1: 39, pass2: 47, spicc: [59, 63, 66], timp: TIMP_HZ.B1, dyn: 1.08 };
      };

      for (let step = 0; step < AVENGERS_TIMING.totalSteps; step++) {
        const bar = Math.floor(step / 16);
        const s = step % 16;
        const h = getBarHarmonicState(bar, s);

        // Driving ostinato bassline
        if (OSTINATO_STEPS.has(s)) {
          let midi = h.root;
          if (s === 6 || s === 14) midi = h.fifth;
          else if (s === 10) midi = h.pass1;
          else if (s === 11 || s === 15) midi = h.pass2;

          const isSyncopatedPeak = (s === 0 || s === 6 || s === 12);
          const isQuarter = (s % 4 === 0);
          const accent = Math.min(1.0, (isSyncopatedPeak ? 0.96 : isQuarter ? 0.78 : s % 2 === 0 ? 0.60 : 0.46) * h.dyn);
          const dur = isSyncopatedPeak ? 0.21 : 0.11;
          score[step].bass = { midi, dur, accent };
        }

        // Crisp spiccato string ostinato motor (octaves on full-brass steps so total mix stays ultra-clean)
        if (SPICCATO_STEPS.has(s)) {
          const spiccAccent = (s === 0 || s === 6 || s === 12 ? 0.88 : 0.64) * h.dyn;
          const spiccNotes = bar >= 4 ? [h.spicc[0], h.spicc[h.spicc.length - 1]] : h.spicc;
          score[step].spiccato = { notes: spiccNotes, dur: 0.11, accent: Math.min(1.10, spiccAccent) };
        }

        // Syncopated orchestral percussion (+0, +6, +12)
        if (s === 0 || s === 6 || s === 12) {
          const isMajorHit = (step === 64 || step === 128 || step === 192);
          const isCrashHit = (step === 0 || step === 96 || step === 160 || step === 216);
          const kind = (bar >= 8 && (s === 6 || s === 12)) ? 'taiko' : 'timpani';
          const extra = isMajorHit ? 'anvil' : isCrashHit ? 'crash' : null;
          const percAccent = (s === 0 ? 0.98 : s === 6 ? 0.86 : 0.90) * h.dyn;
          setPerc(step, h.timp, percAccent, kind, extra);
        }
      }

      // Lush warm orchestral string pads
      setPad(0, [52, 59, 64], 2.0);
      setPad(16, [52, 55, 64], 2.0);
      setPad(32, [52, 59, 64], 2.0);
      setPad(48, [48, 55, 60], 1.1);
      setPad(56, [50, 54, 59], 1.0);
      setPad(64, [52, 59, 64], 4.0);
      setPad(96, [52, 59, 64], 2.0);
      setPad(112, [48, 55, 60], 1.0);
      setPad(120, [50, 54, 57], 1.0);
      setPad(128, [48, 55, 60, 64], 2.0);
      setPad(144, [43, 50, 55, 59], 2.0);
      setPad(160, [50, 54, 57, 62], 2.0);
      setPad(176, [47, 54, 59, 63], 2.0);
      setPad(192, [40, 52, 59, 64], 2.0);
      setPad(208, [48, 55, 60, 64], 1.0);
      setPad(216, [50, 54, 57, 62], 1.0);
      setPad(224, [48, 55, 60, 64], 1.0);
      setPad(232, [50, 54, 57, 62], 1.0);
      setPad(240, [47, 54, 59, 63], 2.0);

      // Intro low brass swells & Bar 4 crescendo into Heroic Fanfare
      setBrass(16, [40, 52], 0.52, 0.62);
      setBrass(22, [40, 52], 0.44, 0.68);
      setBrass(32, [40, 52], 0.52, 0.74);
      setBrass(38, [43, 55], 0.44, 0.78);
      setBrass(44, [45, 57], 0.38, 0.84);
      setBrass(48, [36, 48, 60], 0.55, 0.88);
      setBrass(56, [38, 50, 62], 0.36, 0.94);
      setBrass(60, [35, 47, 59], 0.22, 0.98);
      setBrass(62, [50, 62], 0.22, 1.02); // D4 pickup!

      setPerc(56, TIMP_HZ.D2, 0.74, 'timpani', 'snare_tick');
      setPerc(58, TIMP_HZ.D2, 0.80, 'snare_tick');
      setPerc(60, TIMP_HZ.B1, 0.86, 'timpani', 'snare_tick');
      setPerc(62, TIMP_HZ.B1, 0.94, 'snare_tick');
      setPerc(63, TIMP_HZ.E2, 1.00, 'taiko', 'snare_tick');

      // Section A: Iconic Heroic Horn Theme (Bars 5..8, steps 64..127)
      // Bar 5 (Em): E4 -> B4 -> A4 -> G4
      setBrass(64, [40, 52, 64], 0.68, 0.98);
      setStrings(64, [64, 67, 71], 0.70, 0.82, true);
      setBrass(70, [47, 59, 71], 0.68, 1.00);
      setStrings(70, [67, 71, 76], 0.70, 0.84, true);
      setBrass(76, [45, 57, 69], 0.22, 0.96);
      setBrass(78, [43, 55, 67], 0.22, 0.96);

      // Bar 6 (Em -> D -> Em): F#4 -> G4 -> E4 -> D4 pickup
      setBrass(80, [42, 54, 66], 0.68, 0.98);
      setStrings(80, [66, 71, 74], 0.68, 0.82, true);
      setBrass(86, [43, 55, 67], 0.22, 0.94);
      setBrass(88, [40, 52, 59, 64], 0.68, 1.00);
      setStrings(88, [64, 67, 71], 0.70, 0.84, true);
      setBrass(94, [50, 62], 0.22, 0.96);

      // Bar 7 (Em): E4 -> B4 -> C5 -> B4
      setBrass(96, [40, 52, 64], 0.68, 1.02);
      setStrings(96, [64, 67, 71], 0.70, 0.86, true);
      setBrass(102, [47, 59, 71], 0.68, 1.04);
      setStrings(102, [67, 71, 76], 0.70, 0.88, true);
      setBrass(108, [48, 60, 72], 0.22, 1.02);
      setBrass(110, [47, 59, 71], 0.22, 1.00);

      // Bar 8 (C -> D): A4 -> G4 -> F#4 -> G4 -> A4
      setBrass(112, [36, 48, 60, 69], 0.68, 1.02);
      setStrings(112, [69, 72, 76], 0.70, 0.88, true);
      setBrass(118, [48, 55, 67], 0.22, 0.98);
      setBrass(120, [38, 50, 57, 66], 0.45, 1.04);
      setStrings(120, [66, 69, 74], 0.48, 0.90, true);
      setBrass(124, [50, 59, 67], 0.22, 1.02);
      setBrass(126, [50, 62, 69], 0.22, 1.04);
      setPerc(124, TIMP_HZ.D2, 0.88, 'timpani', 'snare_tick');
      setPerc(126, TIMP_HZ.D2, 0.96, 'snare_tick');

      // Section B: Heroic Elevation (Bars 9..12, steps 128..191)
      // Bar 9 (C major): G4 -> C5 -> B4 -> A4
      setBrass(128, [36, 48, 55, 67], 0.68, 1.04);
      setStrings(128, [67, 72, 76], 0.70, 0.90, true);
      setBrass(134, [48, 60, 64, 72], 0.68, 1.06);
      setStrings(134, [72, 76, 79], 0.70, 0.92, true);
      setBrass(140, [55, 62, 71], 0.22, 1.02);
      setBrass(142, [52, 60, 69], 0.22, 1.02);

      // Bar 10 (G major): B4 -> D5 -> C5 -> B4
      setBrass(144, [43, 55, 62, 71], 0.68, 1.06);
      setStrings(144, [71, 74, 79], 0.70, 0.92, true);
      setBrass(150, [50, 59, 67, 74], 0.68, 1.08);
      setStrings(150, [74, 79, 83], 0.70, 0.94, true);
      setBrass(156, [48, 60, 72], 0.22, 1.04);
      setBrass(158, [47, 59, 71], 0.22, 1.04);

      // Bar 11 (D major): A4 -> D5 -> C5 -> B4 -> A4
      setBrass(160, [38, 50, 57, 69], 0.68, 1.06);
      setStrings(160, [69, 74, 78], 0.70, 0.92, true);
      setBrass(166, [50, 57, 66, 74], 0.45, 1.08);
      setStrings(166, [74, 78, 81], 0.48, 0.94, true);
      setBrass(170, [50, 60, 72], 0.22, 1.04);
      setBrass(172, [50, 59, 71], 0.22, 1.04);
      setBrass(174, [50, 57, 69], 0.22, 1.04);

      // Bar 12 (B7 Dominant Push): B4 -> F#4 -> G4 -> A4 -> B4 -> D#5
      setBrass(176, [35, 47, 54, 63, 71], 0.68, 1.06);
      setStrings(176, [66, 71, 75], 0.70, 0.94, true);
      setBrass(182, [47, 54, 66], 0.22, 1.04);
      setBrass(184, [47, 55, 67], 0.22, 1.06);
      setBrass(186, [47, 57, 69], 0.22, 1.06);
      setBrass(188, [47, 59, 63, 71], 0.22, 1.08);
      setBrass(190, [47, 59, 63, 75], 0.24, 1.10, true);
      setPerc(188, TIMP_HZ.B1, 0.92, 'timpani', 'snare_tick');
      setPerc(190, TIMP_HZ.F2s, 1.00, 'snare_tick');
      setPerc(191, TIMP_HZ.B1, 1.06, 'taiko', 'snare_tick');

      // Section C: Octave-Doubled Heroic Climax with Trumpet Flare & Seamless Turnaround (Bars 13..16)
      // Bar 13 (Em): E5 -> B4 -> E5 -> D5 -> C5
      setBrass(192, [40, 52, 64, 76], 0.68, 1.10, true);
      setStrings(192, [64, 67, 71, 76, 79], 0.72, 0.96, true);
      setBrass(198, [47, 59, 71], 0.45, 1.08);
      setStrings(198, [67, 71, 76], 0.48, 0.94, true);
      setBrass(202, [52, 64, 76], 0.22, 1.08, true);
      setBrass(204, [50, 62, 74], 0.22, 1.06);
      setBrass(206, [48, 60, 72], 0.22, 1.06);

      // Bar 14 (C -> D): B4 -> C5 -> D5 -> E5 -> D5
      setBrass(208, [36, 48, 60, 71], 0.45, 1.08);
      setStrings(208, [67, 71, 76], 0.48, 0.94, true);
      setBrass(212, [48, 60, 72], 0.22, 1.06);
      setBrass(214, [50, 62, 74], 0.22, 1.08);
      setBrass(216, [38, 50, 62, 76], 0.68, 1.10, true);
      setStrings(216, [66, 69, 74, 76], 0.70, 0.98, true);
      setBrass(222, [50, 62, 74], 0.22, 1.08);

      // Bar 15 (C -> D): C5 -> B4 -> A4 -> B4 -> C5
      setBrass(224, [36, 48, 60, 72], 0.68, 1.08, true);
      setStrings(224, [67, 72, 76], 0.70, 0.96, true);
      setBrass(230, [48, 59, 71], 0.22, 1.06);
      setBrass(232, [38, 50, 57, 69], 0.45, 1.08);
      setStrings(232, [66, 69, 74], 0.48, 0.94, true);
      setBrass(236, [50, 59, 71], 0.22, 1.06);
      setBrass(238, [50, 60, 72], 0.22, 1.08);

      // Bar 16 (B7sus4 -> B7 Seamless Loop Turnaround): B4 -> A4 -> F#4 -> G4 -> F#4
      setBrass(240, [35, 47, 54, 64, 71], 0.45, 1.08);
      setStrings(240, [64, 66, 71], 0.48, 0.94, true);
      setBrass(244, [47, 54, 63, 69], 0.45, 1.08);
      setStrings(244, [63, 66, 69], 0.48, 0.94, true);
      setBrass(248, [35, 47, 54, 63, 66], 0.38, 1.08);
      setBrass(252, [47, 59, 67], 0.20, 1.06);
      setBrass(254, [35, 47, 59, 63, 66], 0.24, 1.10);

      setPerc(248, TIMP_HZ.B1, 0.88, 'timpani', 'snare_tick');
      setPerc(250, TIMP_HZ.B1, 0.94, 'snare_tick');
      setPerc(252, TIMP_HZ.F2s, 0.98, 'timpani', 'snare_tick');
      setPerc(253, TIMP_HZ.F2s, 1.02, 'snare_tick');
      setPerc(254, TIMP_HZ.B1, 1.06, 'taiko', 'snare_tick');
      setPerc(255, TIMP_HZ.E2, 1.10, 'timpani', 'snare_tick');

      this._cachedAvengersScore = score;
      return score;
    }

    _scheduleAvengersStep(step, t) {
      const score = this._getAvengersScore();
      const ev = score[step];
      if (!ev) return;

      if (ev.bass) {
        this._playBowedBass(
          this._midiToFreq(ev.bass.midi),
          t,
          ev.bass.dur,
          ev.bass.accent
        );
      }

      if (ev.pad) {
        this._playWarmStringPad(ev.pad.notes, t, ev.pad.dur);
      }

      if (ev.strings) {
        this._playSubtleStrings(
          ev.strings.notes,
          t,
          ev.strings.dur,
          ev.strings.level,
          ev.strings.legato
        );
      } else if (ev.spiccato) {
        // Keep spiccato string engine clean underneath when sustained upper strings aren't overlapping
        this._playSpiccatoString(
          ev.spiccato.notes,
          t,
          ev.spiccato.dur,
          ev.spiccato.accent,
          false
        );
      }

      if (ev.brass) {
        this._playHeroicHorn(
          ev.brass.notes,
          t,
          ev.brass.dur,
          ev.brass.level,
          Boolean(ev.brass.withTrumpetTop)
        );
      }

      if (ev.perc) {
        this._playMarvelPercussion(t, ev.perc.kind, ev.perc.accent, ev.perc.timpHz);
        if (ev.perc.extraKind) {
          this._playMarvelPercussion(t, ev.perc.extraKind, ev.perc.accent * 0.90, ev.perc.timpHz);
        }
      }
    }
  }

  for (const key of Object.getOwnPropertyNames(AvengersMusicMethods.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(
      SoundEngine.prototype,
      key,
      Object.getOwnPropertyDescriptor(AvengersMusicMethods.prototype, key)
    );
  }
})();
