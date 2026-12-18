window.Kaiju3D = window.Kaiju3D || {};

/**
 * Lightweight zero-asset procedural Web Audio API sound effects.
 * Reuses a single 1-second noise buffer and limits per-effect trigger rates
 * so CPU & RAM stay minimal even during chain explosions.
 */
window.Kaiju3D.SFX = (function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.roarCurve = null;
      this.warmCurve = null;
      this.roarEchoIn = null;
      this.sfxBus = null;
      this.sfxHallSend = null;
      this.lastHitTime = 0;
      this.lastExplosionTime = 0;
      this.lastShotTime = 0;
      this._beamActiveUntil = 0;
      this._activeBeamAudio = null;
      this._beamStopTimer = null;

      // Music bus & shared per-family filters (cuts per-note AudioNode & biquad allocations by ~70%)
      this.musicEnabled = true;
      this.musicGain = null;
      this.musicDuckGain = null;
      this._duckUntil = 0;
      this.hallSend = null;
      this.brassBus = null;
      this.bassBus = null;
      this.stringsBus = null;
      this.musicTimer = null;
      this.musicStep = 0;
      this.nextNoteTime = 0;
      this._primed = false;
    }

    unlock() {
      if (this.muted && !this.musicEnabled) return false;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;

      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        try { navigator.audioSession.type = 'playback'; } catch (_) {}
      }

      if (!this.ctx) {
        this.ctx = new AudioCtx();

        // Transparent gentle high-threshold ceiling (18ms attack prevents sub-bass cycle-ripple distortion/static)
        const safetyLimiter = this.ctx.createDynamicsCompressor();
        safetyLimiter.threshold.value = -1.0;
        safetyLimiter.knee.value = 10;
        safetyLimiter.ratio.value = 3.2;
        safetyLimiter.attack.value = 0.018;
        safetyLimiter.release.value = 0.25;

        const outputTrim = this.ctx.createGain();
        outputTrim.gain.value = 0.84;
        safetyLimiter.connect(outputTrim);
        outputTrim.connect(this.ctx.destination);

        // --- BUS 1: Independent SFX Chain (ample headroom so normal SFX & breath never compress into static) ---
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 1.0;

        const dcCutSfx = this.ctx.createBiquadFilter();
        dcCutSfx.type = 'highpass';
        dcCutSfx.frequency.value = 32;

        const sfxCompressor = this.ctx.createDynamicsCompressor();
        sfxCompressor.threshold.value = -3.5;
        sfxCompressor.knee.value = 12;
        sfxCompressor.ratio.value = 2.4;
        sfxCompressor.attack.value = 0.018;
        sfxCompressor.release.value = 0.24;

        const sfxTrim = this.ctx.createGain();
        sfxTrim.gain.value = 0.84;

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.76;
        this.sfxBus.connect(dcCutSfx);
        dcCutSfx.connect(sfxCompressor);
        sfxCompressor.connect(sfxTrim);
        sfxTrim.connect(this.masterGain);
        this.masterGain.connect(safetyLimiter);

        // --- BUS 2: Independent Music Chain (shared static bus filters keep real-time CPU load tiny) ---
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicEnabled ? 0.24 : 0;

        this.musicDuckGain = this.ctx.createGain();
        this.musicDuckGain.gain.value = 1.0;

        const bassBoost = this.ctx.createBiquadFilter();
        bassBoost.type = 'lowshelf';
        bassBoost.frequency.value = 130;
        bassBoost.gain.value = 2.0;

        const trebleCut = this.ctx.createBiquadFilter();
        trebleCut.type = 'highshelf';
        trebleCut.frequency.value = 2400;
        trebleCut.gain.value = -5.0;

        const warmCeiling = this.ctx.createBiquadFilter();
        warmCeiling.type = 'lowpass';
        warmCeiling.frequency.value = 3100;
        warmCeiling.Q.value = 0.55;

        const musicComp = this.ctx.createDynamicsCompressor();
        musicComp.threshold.value = -4.0;
        musicComp.knee.value = 12;
        musicComp.ratio.value = 2.2;
        musicComp.attack.value = 0.018;
        musicComp.release.value = 0.26;

        const musicTrim = this.ctx.createGain();
        musicTrim.gain.value = 0.85;

        this.musicGain.connect(this.musicDuckGain);
        this.musicDuckGain.connect(bassBoost);
        bassBoost.connect(trebleCut);
        trebleCut.connect(warmCeiling);
        warmCeiling.connect(musicComp);
        musicComp.connect(musicTrim);
        musicTrim.connect(safetyLimiter);

        // Lightweight damped delay hall (SFX hall routed inside sfxBus so it stays level-controlled)
        if (typeof this.ctx.createDelay === 'function') {
          const makeHallBus = (delayA, delayB, cutoff, sendLevel, target) => {
            const send = this.ctx.createGain();
            send.gain.value = sendLevel;
            const d1 = this.ctx.createDelay(0.2);
            d1.delayTime.value = delayA;
            const d2 = this.ctx.createDelay(0.2);
            d2.delayTime.value = delayB;
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = cutoff;
            const fb = this.ctx.createGain();
            fb.gain.value = 0.16;

            send.connect(d1);
            send.connect(d2);
            d1.connect(lp);
            d2.connect(lp);
            lp.connect(target);
            lp.connect(fb);
            fb.connect(d1);
            return send;
          };
          this.hallSend = makeHallBus(0.037, 0.067, 740, 0.10, this.musicGain);
          this.sfxHallSend = makeHallBus(0.043, 0.079, 820, 0.11, this.sfxBus);
        }

        // Shared orchestral instrument sub-buses (avoids instantiating 48kHz modulating filters on every note)
        const brassLp1 = this.ctx.createBiquadFilter();
        brassLp1.type = 'lowpass';
        brassLp1.frequency.value = 620;
        brassLp1.Q.value = 0.65;
        const brassLp2 = this.ctx.createBiquadFilter();
        brassLp2.type = 'lowpass';
        brassLp2.frequency.value = 780;
        brassLp2.Q.value = 0.6;
        brassLp1.connect(brassLp2);
        brassLp2.connect(this.musicGain);
        if (this.hallSend) brassLp2.connect(this.hallSend);
        this.brassBus = brassLp1;

        const bassLp = this.ctx.createBiquadFilter();
        bassLp.type = 'lowpass';
        bassLp.frequency.value = 390;
        bassLp.Q.value = 0.7;
        bassLp.connect(this.musicGain);
        if (this.hallSend) bassLp.connect(this.hallSend);
        this.bassBus = bassLp;

        const strLp = this.ctx.createBiquadFilter();
        strLp.type = 'lowpass';
        strLp.frequency.value = 1380;
        strLp.Q.value = 0.55;
        strLp.connect(this.musicGain);
        if (this.hallSend) strLp.connect(this.hallSend);
        this.stringsBus = strLp;

        // DC-free 3-second seamless pink noise buffer normalized to predictable ~0.18 RMS / <=0.72 peak
        const len = Math.floor(this.ctx.sampleRate * 3.0);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        let sum = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.033;
          b2 = 0.950 * b2 + w * 0.048;
          const s = b0 + b1 + b2;
          data[i] = s;
          sum += s;
        }
        const dcMean = sum / len;
        let sumSq = 0;
        let maxAbs = 0.001;
        for (let i = 0; i < len; i++) {
          data[i] -= dcMean;
          const v = data[i];
          sumSq += v * v;
          if (Math.abs(v) > maxAbs) maxAbs = Math.abs(v);
        }
        const rms = Math.sqrt(sumSq / len) || 0.001;
        const norm = Math.min(0.72 / maxAbs, 0.19 / rms);
        for (let i = 0; i < len; i++) data[i] *= norm;
        const fadeLen = Math.min(3072, Math.floor(len * 0.05));
        for (let i = 0; i < fadeLen; i++) {
          const f = 0.5 - 0.5 * Math.cos((i / fadeLen) * Math.PI);
          data[i] = data[i] * f + data[len - fadeLen + i] * (1 - f);
        }

        // High-resolution 2048-sample smooth waveshaper curves (zero quantization grain)
        const curve = new Float32Array(2048);
        const warmCurve = new Float32Array(2048);
        for (let i = 0; i < 2048; i++) {
          const x = (i * 2) / 2047 - 1;
          curve[i] = Math.tanh(x * 3.2 + 0.18 * x * x);
          warmCurve[i] = Math.tanh(x * 1.9);
        }
        this.roarCurve = curve;
        this.warmCurve = warmCurve;

        // Shared city-canyon slapback echo routed cleanly through sfxBus
        if (typeof this.ctx.createDelay === 'function') {
          const echoDelay = this.ctx.createDelay(0.25);
          echoDelay.delayTime.value = 0.092;
          const echoFilter = this.ctx.createBiquadFilter();
          echoFilter.type = 'lowpass';
          echoFilter.frequency.value = 880;
          const echoFeedback = this.ctx.createGain();
          echoFeedback.gain.value = 0.14;
          const echoOut = this.ctx.createGain();
          echoOut.gain.value = 0.13;

          echoDelay.connect(echoFilter);
          echoFilter.connect(echoOut);
          echoOut.connect(this.sfxBus);
          echoFilter.connect(echoFeedback);
          echoFeedback.connect(echoDelay);
          this.roarEchoIn = echoDelay;
        }

        if (typeof this.ctx.addEventListener === 'function') {
          this.ctx.addEventListener('statechange', () => {
            if (this.ctx && this.ctx.state === 'running') {
              this._primed = true;
              this.nextNoteTime = this.ctx.currentTime + 0.06;
            }
          });
        }
      }

      // Play a silent 1-sample buffer inside user gestures to satisfy strict iOS Safari / mobile Web Audio unlock
      if (!this._primed || this.ctx.state !== 'running') {
        try {
          const silentBuf = this.ctx.createBuffer(1, 1, 22050);
          const silentSrc = this.ctx.createBufferSource();
          silentSrc.buffer = silentBuf;
          silentSrc.connect(this.ctx.destination);
          silentSrc.start(0);
        } catch (_) {}
        if (this.ctx.state === 'running') this._primed = true;
      }

      if (this.ctx.state !== 'running') {
        try {
          const p = this.ctx.resume();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              if (this.ctx && this.ctx.state === 'running') {
                this._primed = true;
                this.nextNoteTime = this.ctx.currentTime + 0.06;
              }
            }).catch(() => {});
          }
        } catch (_) {}
      }
      this._ensureMusicScheduler();
      return this.ctx.state === 'running';
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1.0, this.ctx.currentTime, 0.02);
      }
      if (!this.muted) this.unlock();
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = Boolean(enabled);
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.24 : 0, this.ctx.currentTime, 0.06);
      }
      if (this.musicEnabled) {
        this.unlock();
      }
    }

    _duckMusic(level = 0.50, hold = 0.45, release = 0.55) {
      if (!this.musicDuckGain || !this.ctx || !this.musicEnabled) return;
      const now = this.ctx.currentTime;
      if (now + hold < this._duckUntil) return;
      this._duckUntil = now + hold;
      const g = this.musicDuckGain.gain;
      if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
      g.setTargetAtTime(level, now, 0.045);
      g.setTargetAtTime(1.0, now + hold, Math.max(0.16, release * 0.48));
    }

    _ensureMusicScheduler() {
      if (this.musicTimer || !this.ctx) return;
      this.nextNoteTime = this.ctx.currentTime + 0.08;
      // 16th-note lookahead scheduler at ~102 BPM (classic heavy Ifukube Godzilla march)
      this.musicTimer = setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || !this.musicEnabled || document.hidden) {
          if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.1;
          return;
        }
        if (this.nextNoteTime < this.ctx.currentTime - 0.04) {
          this.nextNoteTime = this.ctx.currentTime + 0.02;
        }
        while (this.nextNoteTime < this.ctx.currentTime + 0.28) {
          this._scheduleMusicStep(this.musicStep, this.nextNoteTime);
          this.nextNoteTime += 0.147;
          this.musicStep = (this.musicStep + 1) % 192;
        }
      }, 70);
    }

    _midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    _scheduleMusicStep(step, t) {
      // 12-Bar (192-step) Note-for-Note Akira Ifukube Godzilla March with 3-tier orchestral escalation:
      //   Bars 1-4  (steps   0..63 ): Section I  - Stark A-minor brass statement (C-B-A | C-B-A | C-B-A-G-A-B-C-B -> A)
      //   Bars 5-8  (steps  64..127): Section II - Exact motif + French horns & harmonized upper strings in parallel 3rds/octaves -> chromatic climb
      //   Bars 9-12 (steps 128..191): Section III- Climax transposed up a 4th to D minor (F-E-D | F-E-D | F-E-D-C-D-E-F-E -> D) + E7 turnaround to Bar 1
      const bassStep = step % 16;
      const bar = Math.floor(step / 16);
      const tier = bar < 4 ? 0 : bar < 8 ? 1 : 2;
      const dynScale = tier === 0 ? 0.86 : tier === 1 ? 1.00 : 1.12;

      // Bass ostinato root progression across all 12 bars
      let root = 33; // A1 pedal (Bars 1-7)
      if (bar === 3) {
        root = bassStep >= 12 ? 28 : 33; // E1 pickup at end of Bar 4
      } else if (bar === 7) {
        // Chromatic bridge into D minor (A1 -> Bb1 -> C2 -> C#2)
        root = bassStep < 4 ? 33 : bassStep < 8 ? 34 : bassStep < 12 ? 36 : 37;
      } else if (bar >= 8 && bar <= 10) {
        root = 38; // D2 driving ostinato in Section III climax
      } else if (bar === 11) {
        // Dominant descent back to Bar 1 A1 (D2 -> C2 -> B1 -> E1)
        root = bassStep < 4 ? 38 : bassStep < 8 ? 36 : bassStep < 12 ? 35 : 28;
      }

      const bassHit = (
        bassStep === 0 || bassStep === 2 || bassStep === 3 ||
        bassStep === 4 || bassStep === 6 || bassStep === 7 ||
        bassStep === 8 || bassStep === 10 || bassStep === 11 ||
        bassStep === 12 || bassStep === 14 || bassStep === 15
      );
      if (bassHit) {
        const isDownbeat = (bassStep % 4 === 0);
        const pitch = (bassStep === 6 || bassStep === 14) && bar !== 7 && bar !== 11 ? root + 7 : root;
        const accent = (isDownbeat ? 1.0 : (bassStep % 2 === 0 ? 0.65 : 0.44)) * dynScale;
        this._playBowedBass(this._midiToFreq(pitch), t, isDownbeat ? 0.22 : 0.12, accent);
      }

      // Exact note-for-note melody events across the 12-bar score
      const score = this._getGodzillaScore()[step];
      if (score) {
        if (score.brass) {
          this._playOrganicBrass(score.brass, t, score.dur, score.brassLevel || dynScale);
        }
        if (score.strings) {
          this._playSubtleStrings(score.strings, t, score.strDur || score.dur, score.strLevel || (0.85 * dynScale), Boolean(score.legato));
        }
      }

      // Warm cello/viola orchestral pad sustaining the harmonic bedrock
      if (step === 0 || step === 64) {
        this._playWarmStringPad([45, 52, 57], t, 2.5);
      } else if (step === 128) {
        this._playWarmStringPad([50, 57, 62], t, 2.5);
      } else if (step === 176) {
        this._playWarmStringPad([44, 52, 56], t, 2.0);
      }

      // Heavy orchestral timpani, concert bass drum & tam-tam gong peaks matching the escalation
      const timpRoot = bar >= 8 && bar <= 10 ? 73 : bar === 11 ? 62 : 68;
      if (step % 8 === 0) {
        const withGong = step === 0 || step === 32 || step === 64 || step === 96 || step === 128 || step === 160;
        this._playConcertPercussion(t, 0.96 * dynScale, timpRoot, withGong);
      } else if (step % 8 === 4) {
        this._playConcertPercussion(t, 0.74 * dynScale, timpRoot - 12, false);
      } else if ((bar === 3 || bar === 7 || bar === 11) && (bassStep === 12 || bassStep === 14)) {
        // Marching timpani crescendo pickup rolls at section turnarounds
        this._playConcertPercussion(t, (bassStep === 12 ? 0.76 : 0.95) * dynScale, timpRoot - 5, false);
      }
    }

    _getGodzillaScore() {
      if (this._cachedScore) return this._cachedScore;
      const ev = {};
      const addMotif = (baseStep, tr, durHold, withStrings, tierLevel) => {
        const br = (m, extra) => extra ? [m - 12 + tr, m + tr, m + 7 + tr] : [m - 12 + tr, m + tr];
        const harm = (m) => {
          // Diatonic upper-third + octave string harmonization in A minor / D minor
          const thirdMap = { 48: 52, 47: 50, 45: 48, 43: 47, 53: 57, 52: 55, 50: 53, 48.5: 52 };
          const h3 = (thirdMap[m + tr] ?? (m + tr + 3));
          return [m + tr + 12, h3 + 12];
        };

        // Measure A: C - B - A, C - B - A
        const mC = 48, mB = 47, mA = 45, mG = 43;
        ev[baseStep + 0]  = { brass: br(mC), dur: 0.25, brassLevel: tierLevel, strings: withStrings ? harm(mC) : null, strDur: 0.28, strLevel: tierLevel * 0.85, legato: true };
        ev[baseStep + 2]  = { brass: br(mB), dur: 0.25, brassLevel: tierLevel, strings: withStrings ? harm(mB) : null, strDur: 0.28, strLevel: tierLevel * 0.85, legato: true };
        ev[baseStep + 4]  = { brass: br(mA, true), dur: 0.54, brassLevel: tierLevel, strings: withStrings ? harm(mA) : null, strDur: 0.62, strLevel: tierLevel * 0.92, legato: true };
        ev[baseStep + 8]  = { brass: br(mC), dur: 0.25, brassLevel: tierLevel, strings: withStrings ? harm(mC) : null, strDur: 0.28, strLevel: tierLevel * 0.85, legato: true };
        ev[baseStep + 10] = { brass: br(mB), dur: 0.25, brassLevel: tierLevel, strings: withStrings ? harm(mB) : null, strDur: 0.28, strLevel: tierLevel * 0.85, legato: true };
        ev[baseStep + 12] = { brass: br(mA, true), dur: 0.54, brassLevel: tierLevel, strings: withStrings ? harm(mA) : null, strDur: 0.62, strLevel: tierLevel * 0.92, legato: true };

        // Measure B: C - B - A - G - A - B - C - B -> landing on A!
        const run = [mC, mB, mA, mG, mA, mB, mC, mB];
        for (let i = 0; i < run.length; i++) {
          const n = run[i];
          ev[baseStep + 16 + i * 2] = {
            brass: br(n),
            dur: 0.22,
            brassLevel: tierLevel,
            strings: withStrings ? harm(n) : null,
            strDur: 0.25,
            strLevel: tierLevel * 0.88,
            legato: true
          };
        }

        // Measure C: Sustained tonic resolution (A or D)
        ev[baseStep + 32] = {
          brass: [mA - 12 + tr, mA + tr, mA + 7 + tr, mA + 12 + tr],
          dur: durHold,
          brassLevel: tierLevel * 1.08,
          strings: [mA + tr + 12, mA + tr + 15, mA + tr + 19],
          strDur: durHold * 1.15,
          strLevel: withStrings ? tierLevel * 0.95 : 0.65
        };
      };

      // Section I (Bars 1-4): Stark low brass theme + soft opening string halo
      addMotif(0, 0, 1.05, false, 0.88);
      ev[0].strings = [64, 69, 72];
      ev[0].strDur = 2.4;
      ev[0].strLevel = 0.55;
      ev[48] = { brass: [33, 45], dur: 0.42, brassLevel: 0.85, strings: [64, 69, 72], strDur: 1.9, strLevel: 0.62 };
      ev[56] = { brass: [31, 43], dur: 0.36, brassLevel: 0.90 };
      ev[60] = { brass: [32, 44], dur: 0.42, brassLevel: 0.95 }; // G# leading note pickup into Bar 5!

      // Section II (Bars 5-8): Exact theme restated stronger + Strings harmonizing note-for-note in 3rds/octaves!
      addMotif(64, 0, 1.10, true, 1.02);
      ev[112] = { brass: [33, 45, 57], dur: 0.46, brassLevel: 1.02, strings: [69, 72, 76], strDur: 0.85, strLevel: 0.92 };
      ev[116] = { brass: [34, 46, 58], dur: 0.46, brassLevel: 1.05, strings: [70, 74, 77], strDur: 0.85, strLevel: 0.95 };
      ev[120] = { brass: [36, 48, 60], dur: 0.46, brassLevel: 1.08, strings: [72, 76, 79], strDur: 0.85, strLevel: 0.98 };
      ev[124] = { brass: [37, 49, 61], dur: 0.46, brassLevel: 1.12, strings: [73, 76, 81], strDur: 0.58, strLevel: 1.02 };

      // Section III (Bars 9-12): Climax up a 4th in D minor (F-E-D | F-E-D | F-E-D-C-D-E-F-E -> D) + E7 turnaround to Bar 1!
      addMotif(128, 5, 1.10, true, 1.12);
      ev[176] = { brass: [38, 50, 62], dur: 0.46, brassLevel: 1.12, strings: [74, 77, 81], strDur: 0.72, strLevel: 1.02, legato: true };
      ev[180] = { brass: [36, 48, 60], dur: 0.46, brassLevel: 1.10, strings: [72, 76, 79], strDur: 0.72, strLevel: 1.00, legato: true };
      ev[184] = { brass: [35, 47, 59], dur: 0.46, brassLevel: 1.08, strings: [71, 74, 77], strDur: 0.72, strLevel: 0.98, legato: true };
      ev[188] = { brass: [28, 40, 52, 56], dur: 0.52, brassLevel: 1.14, strings: [64, 68, 71, 76], strDur: 0.68, strLevel: 1.05, legato: true };

      this._cachedScore = ev;
      return ev;
    }

    _playOrganicBrass(midiNotes, t, dur, level = 1.0) {
      const ctx = this.ctx;
      const chordScale = 1 / Math.sqrt(Math.max(1, midiNotes.length));
      const releaseEnd = t + dur + 0.13;
      const stopAt = releaseEnd + 0.02;

      const peak = 0.24 * level * chordScale;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.032);
      gain.gain.linearRampToValueAtTime(peak * 0.82, t + dur * 0.82);
      gain.gain.linearRampToValueAtTime(0, releaseEnd);
      gain.connect(this.brassBus || this.musicGain);

      for (let i = 0; i < midiNotes.length; i++) {
        const freq = this._midiToFreq(midiNotes[i]);
        // Warm triangle fundamental + detuned sawtooth horn pair (routed through shared brassBus filter)
        const fund = ctx.createOscillator();
        const fundGain = ctx.createGain();
        fund.type = 'triangle';
        fund.frequency.setValueAtTime(freq * 0.988, t);
        fund.frequency.linearRampToValueAtTime(freq, t + 0.035);
        fundGain.gain.value = 0.38;
        fund.connect(fundGain);
        fundGain.connect(gain);
        fund.start(t);
        fund.stop(stopAt);

        const horn = ctx.createOscillator();
        const hornGain = ctx.createGain();
        horn.type = 'sawtooth';
        horn.detune.value = (i & 1) === 0 ? -5.5 : 5.5;
        horn.frequency.setValueAtTime(freq * 0.988, t);
        horn.frequency.linearRampToValueAtTime(freq, t + 0.035);
        hornGain.gain.value = 0.34;
        horn.connect(hornGain);
        hornGain.connect(gain);
        horn.start(t);
        horn.stop(stopAt);
      }
    }

    _playBowedBass(freq, t, dur, accent) {
      const ctx = this.ctx;
      const releaseEnd = t + dur + 0.08;
      const stopAt = releaseEnd + 0.02;

      const peak = 0.21 * accent;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.016);
      gain.gain.linearRampToValueAtTime(peak * 0.72, t + dur * 0.75);
      gain.gain.linearRampToValueAtTime(0, releaseEnd);
      gain.connect(this.bassBus || this.musicGain);

      // Warm wooden body (triangle) + filtered bow harmonics (sawtooth) via shared bassBus filter
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(freq, t);
      bodyGain.gain.value = 0.56;

      const bow = ctx.createOscillator();
      const bowGain = ctx.createGain();
      bow.type = 'sawtooth';
      bow.frequency.setValueAtTime(freq, t);
      bow.detune.value = 4.5;
      bowGain.gain.value = 0.34;

      body.connect(bodyGain);
      bodyGain.connect(gain);
      bow.connect(bowGain);
      bowGain.connect(gain);
      body.start(t);
      bow.start(t);
      body.stop(stopAt);
      bow.stop(stopAt);
    }

    _playWarmStringPad(midiNotes, t, dur) {
      const ctx = this.ctx;
      const chordScale = 1 / Math.sqrt(Math.max(1, midiNotes.length));
      const releaseEnd = t + dur + 0.40;
      const stopAt = releaseEnd + 0.03;

      const peak = 0.092 * chordScale;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.32);
      gain.gain.setValueAtTime(peak, t + dur * 0.72);
      gain.gain.linearRampToValueAtTime(0, releaseEnd);
      gain.connect(this.stringsBus || this.musicGain);

      for (let i = 0; i < midiNotes.length; i++) {
        const freq = this._midiToFreq(midiNotes[i]);
        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.detune.value = (i & 1) === 0 ? -7 : 7;
        osc.frequency.setValueAtTime(freq, t);
        oGain.gain.value = 0.34;
        osc.connect(oGain);
        oGain.connect(gain);
        osc.start(t);
        osc.stop(stopAt);
      }
    }

    _playSubtleStrings(midiNotes, t, dur, level = 1.0, legato = false) {
      const ctx = this.ctx;
      const chordScale = 1 / Math.sqrt(Math.max(1, midiNotes.length));
      const attackDur = legato ? 0.040 : 0.095;
      const releaseEnd = t + dur + (legato ? 0.16 : 0.28);
      const stopAt = releaseEnd + 0.02;

      const peak = 0.090 * level * chordScale;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(peak, t + attackDur);
      gain.gain.linearRampToValueAtTime(peak * 0.85, t + dur * 0.78);
      gain.gain.linearRampToValueAtTime(0, releaseEnd);
      gain.connect(this.stringsBus || this.musicGain);

      for (let i = 0; i < midiNotes.length; i++) {
        const freq = this._midiToFreq(midiNotes[i]);
        const core = ctx.createOscillator();
        const coreGain = ctx.createGain();
        core.type = 'triangle';
        core.frequency.setValueAtTime(freq, t);
        coreGain.gain.value = 0.44;
        core.connect(coreGain);
        coreGain.connect(gain);
        core.start(t);
        core.stop(stopAt);

        const bow = ctx.createOscillator();
        const bowGain = ctx.createGain();
        bow.type = 'sawtooth';
        bow.detune.value = (i & 1) === 0 ? -7 : 7;
        bow.frequency.setValueAtTime(freq, t);
        bowGain.gain.value = 0.24;
        bow.connect(bowGain);
        bowGain.connect(gain);
        bow.start(t);
        bow.stop(stopAt);
      }
    }

    _playConcertPercussion(t, accent, timpaniPitch, withGong) {
      const ctx = this.ctx;

      // Deep tuned timpani + concert bass drum boom (clean zero-end ramp eliminates truncation pop)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(timpaniPitch * 1.35, t);
      osc.frequency.exponentialRampToValueAtTime(timpaniPitch * 0.60, t + 0.34);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.28 * accent, t + 0.006);
      gain.gain.linearRampToValueAtTime(0.08 * accent, t + 0.16);
      gain.gain.linearRampToValueAtTime(0, t + 0.44);
      osc.connect(gain);
      gain.connect(this.musicGain);
      if (this.hallSend) gain.connect(this.hallSend);
      osc.start(t);
      osc.stop(t + 0.46);

      // Soft felt mallet thud routed via bassBus (saves per-hit filter allocation)
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0, t);
      nGain.gain.linearRampToValueAtTime(0.10 * accent, t + 0.005);
      nGain.gain.linearRampToValueAtTime(0, t + 0.13);
      src.connect(nGain);
      nGain.connect(this.bassBus || this.musicGain);
      src.start(t, Math.random() * 1.5, 0.15);

      // Warm dark tam-tam gong swell instead of bright high-frequency cymbal hiss
      if (withGong) {
        const gong = ctx.createBufferSource();
        gong.buffer = this.noiseBuffer;
        gong.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(520, t);
        bp.frequency.exponentialRampToValueAtTime(260, t + 1.4);
        bp.Q.value = 1.6;
        const gGain = ctx.createGain();
        gGain.gain.setValueAtTime(0, t);
        gGain.gain.linearRampToValueAtTime(0.085, t + 0.12);
        gGain.gain.linearRampToValueAtTime(0.04, t + 0.65);
        gGain.gain.linearRampToValueAtTime(0, t + 1.58);
        gong.connect(bp);
        bp.connect(gGain);
        gGain.connect(this.musicGain);
        if (this.hallSend) gGain.connect(this.hallSend);
        gong.start(t, Math.random() * 1.5);
        gong.stop(t + 1.62);
      }
    }

    isReady() {
      if (this.muted || !this.ctx) return false;
      if (this.ctx.state !== 'running' && typeof this.ctx.resume === 'function') {
        try { this.ctx.resume().catch(() => {}); } catch (_) {}
      }
      return true;
    }

    playFootstep() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Balanced colossus sub-bass stomp thud (smooth attack & stop strictly after fade-out to avoid truncation click)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(56, now);
      osc.frequency.exponentialRampToValueAtTime(21, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.25);

      // Low pavement crunch
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.08, now + 0.005);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      src.start(now, Math.random() * 0.5, 0.15);
    }

    _createMechaLaserGraph(ctx, beamBus, now, noiseOff, duration, startOctaveLow) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.1;

      const lGain = ctx.createGain();

      const hSrc = ctx.createBufferSource();
      hSrc.buffer = this.noiseBuffer;
      hSrc.loop = true;
      const hBp = ctx.createBiquadFilter();
      hBp.type = 'bandpass';
      hBp.Q.value = 1.0;
      const hGain = ctx.createGain();

      if (startOctaveLow) {
        osc1.frequency.setValueAtTime(110, now);
        osc1.frequency.exponentialRampToValueAtTime(220, now + duration);
        osc2.frequency.setValueAtTime(220, now);
        osc2.frequency.exponentialRampToValueAtTime(440, now + duration);
        lp.frequency.setValueAtTime(490, now);
        lp.frequency.exponentialRampToValueAtTime(980, now + duration);
        hBp.frequency.setValueAtTime(420, now);
        hBp.frequency.exponentialRampToValueAtTime(840, now + duration);

        lGain.gain.setValueAtTime(0, now);
        lGain.gain.linearRampToValueAtTime(0.11, now + Math.min(0.05, duration * 0.25));
        lGain.gain.linearRampToValueAtTime(0.24, now + duration);

        hGain.gain.setValueAtTime(0, now);
        hGain.gain.linearRampToValueAtTime(0.06, now + Math.min(0.05, duration * 0.25));
        hGain.gain.linearRampToValueAtTime(0.16, now + duration);
      } else {
        osc1.frequency.setValueAtTime(220, now);
        osc2.frequency.setValueAtTime(440, now);
        lp.frequency.setValueAtTime(980, now);
        hBp.frequency.setValueAtTime(840, now);

        lGain.gain.setValueAtTime(0, now);
        lGain.gain.linearRampToValueAtTime(0.24, now + 0.025);
        hGain.gain.setValueAtTime(0, now);
        hGain.gain.linearRampToValueAtTime(0.16, now + 0.03);
      }

      osc1.connect(lp); osc2.connect(lp);
      lp.connect(lGain); lGain.connect(beamBus);
      osc1.start(now); osc2.start(now);

      hSrc.connect(hBp); hBp.connect(hGain); hGain.connect(beamBus);
      hSrc.start(now, noiseOff());

      return {
        nodes: [osc1, osc2, hSrc],
        windDown: {
          duration: 1.0,
          chargeStart: now,
          chargeEnd: startOctaveLow ? (now + duration) : now,
          params: [
            { param: osc1.frequency, low: 110, high: 220 },
            { param: osc2.frequency, low: 220, high: 440 },
            { param: lp.frequency,   low: 490, high: 980 },
            { param: hBp.frequency,  low: 420, high: 840 }
          ]
        }
      };
    }

    playBeamCharge(duration = 0.72, style = 'atomic') {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.42, duration + 0.16, 0.45);

      if (style === 'mechaLaser') {
        this._stopActiveBeamNodes(0.03);
        const beamCeiling = ctx.createBiquadFilter();
        beamCeiling.type = 'lowpass';
        beamCeiling.frequency.value = 1850;
        beamCeiling.Q.value = 0.55;

        const beamBus = ctx.createGain();
        beamBus.gain.setValueAtTime(0.95, now);
        beamBus.connect(beamCeiling);
        beamCeiling.connect(out);
        if (this.sfxHallSend) beamCeiling.connect(this.sfxHallSend);

        const noiseOff = () => (this.noiseBuffer ? Math.random() * Math.max(0.2, this.noiseBuffer.duration - 1.5) : 0);
        const graph = this._createMechaLaserGraph(ctx, beamBus, now, noiseOff, duration, true);
        this._activeBeamAudio = {
          style: 'mechaLaser',
          bus: beamBus,
          ceiling: beamCeiling,
          nodes: graph.nodes,
          windDown: graph.windDown
        };
        return;
      }

      if (style === 'sonic') {
        // Quick pneumatic pterosaur chest inhale & throat hiss before Sonic Scream Blast
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(75, now);
        sub.frequency.exponentialRampToValueAtTime(145, now + duration);
        subG.gain.setValueAtTime(0, now);
        subG.gain.linearRampToValueAtTime(0.16, now + duration * 0.85);
        subG.gain.linearRampToValueAtTime(0, now + duration + 0.04);
        sub.connect(subG); subG.connect(out);
        sub.start(now); sub.stop(now + duration + 0.05);

        const air = ctx.createBufferSource();
        air.buffer = this.noiseBuffer;
        air.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.6;
        bp.frequency.setValueAtTime(520, now);
        bp.frequency.exponentialRampToValueAtTime(1550, now + duration);
        const aG = ctx.createGain();
        aG.gain.setValueAtTime(0, now);
        aG.gain.linearRampToValueAtTime(0.16, now + duration * 0.88);
        aG.gain.linearRampToValueAtTime(0, now + duration + 0.04);
        air.connect(bp); bp.connect(aG); aG.connect(out);
        air.start(now, Math.random() * 1.4, duration + 0.05);
        return;
      }

      if (style === 'minusOne') {
        // 2023 Godzilla Minus One hydraulic dorsal-spine piston lock sequence (starts slow at tail tip & speeds up up his back!) + deep vacuum inhale
        const hushAt = now + duration * 0.90;
        const endAt = now + duration + 0.03;

        // 1. 13 staggered mechanical hydraulic dorsal-plate piston lock-out clacks starting slow at tail tip & accelerating up the back!
        const clackCount = 13;
        for (let i = 0; i < clackCount; i++) {
          const frac = i / (clackCount - 1);
          const accelFrac = 1 - Math.pow(1 - frac, 2.2);
          const tClack = now + (0.02 + accelFrac * 0.76) * duration;
          const th = ctx.createOscillator();
          const thG = ctx.createGain();
          th.type = 'triangle';
          th.frequency.setValueAtTime(160 + frac * 190, tClack);
          th.frequency.exponentialRampToValueAtTime(52 + frac * 28, tClack + 0.085);
          thG.gain.setValueAtTime(0.001, tClack);
          thG.gain.linearRampToValueAtTime(0.18 + frac * 0.08, tClack + 0.006);
          thG.gain.exponentialRampToValueAtTime(0.001, tClack + 0.10);
          th.connect(thG); thG.connect(out);
          th.start(tClack); th.stop(tClack + 0.11);

          // Metallic hydraulic snap burst
          const cSrc = ctx.createBufferSource();
          cSrc.buffer = this.noiseBuffer;
          const cBp = ctx.createBiquadFilter();
          cBp.type = 'bandpass';
          cBp.Q.value = 2.6;
          cBp.frequency.setValueAtTime(620 + frac * 680, tClack);
          const cG = ctx.createGain();
          cG.gain.setValueAtTime(0.001, tClack);
          cG.gain.linearRampToValueAtTime(0.12 + frac * 0.06, tClack + 0.004);
          cG.gain.exponentialRampToValueAtTime(0.001, tClack + 0.065);
          cSrc.connect(cBp); cBp.connect(cG); cG.connect(out);
          cSrc.start(tClack, (i * 0.17) % 1.2, 0.08);
        }

        // 2. Deep cavernous vacuum inhale suction rushing into jaws
        const inh = ctx.createBufferSource();
        inh.buffer = this.noiseBuffer;
        inh.loop = true;
        const iBp = ctx.createBiquadFilter();
        iBp.type = 'bandpass';
        iBp.Q.value = 1.1;
        iBp.frequency.setValueAtTime(180, now);
        iBp.frequency.exponentialRampToValueAtTime(980, hushAt);
        const iG = ctx.createGain();
        iG.gain.setValueAtTime(0.001, now);
        iG.gain.linearRampToValueAtTime(0.24, now + duration * 0.86);
        iG.gain.linearRampToValueAtTime(0.01, hushAt);
        iG.gain.linearRampToValueAtTime(0, endAt);
        inh.connect(iBp); iBp.connect(iG); iG.connect(out);
        inh.start(now, Math.random() * 1.2, duration + 0.05);

        // 3. Climbing Cherenkov sub-reactor & harmonic charge hum
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(38, now);
        sub.frequency.exponentialRampToValueAtTime(112, hushAt);
        subG.gain.setValueAtTime(0, now);
        subG.gain.linearRampToValueAtTime(0.26, now + duration * 0.88);
        subG.gain.linearRampToValueAtTime(0.02, hushAt);
        subG.gain.linearRampToValueAtTime(0, endAt);
        sub.connect(subG); subG.connect(out);
        sub.start(now); sub.stop(endAt + 0.02);

        const ch = ctx.createOscillator();
        const chLp = ctx.createBiquadFilter();
        chLp.type = 'lowpass';
        chLp.frequency.setValueAtTime(320, now);
        chLp.frequency.exponentialRampToValueAtTime(1250, hushAt);
        const chG = ctx.createGain();
        ch.type = 'sawtooth';
        ch.frequency.setValueAtTime(110, now);
        ch.frequency.exponentialRampToValueAtTime(340, hushAt);
        chG.gain.setValueAtTime(0.001, now);
        chG.gain.linearRampToValueAtTime(0.18, now + duration * 0.88);
        chG.gain.linearRampToValueAtTime(0.01, hushAt);
        chG.gain.linearRampToValueAtTime(0, endAt);
        ch.connect(chLp); chLp.connect(chG); chG.connect(out);
        if (this.sfxHallSend) chG.connect(this.sfxHallSend);
        ch.start(now); ch.stop(endAt + 0.02);
        return;
      }

      if (style === 'shinLaser') {
        // 2016 Shin Godzilla jaw-unhinge buildup: deep tectonic spine rumble, pulsing reactor hum,
        // and cavernous inward vacuum-inhale whoosh dropping into an eerie brief hush right before firing
        const hushAt = now + duration * 0.90;
        const endAt = now + duration + 0.03;

        const wSub = ctx.createOscillator();
        const wSubG = ctx.createGain();
        wSub.type = 'sine';
        wSub.frequency.setValueAtTime(36, now);
        wSub.frequency.exponentialRampToValueAtTime(78, hushAt);
        wSubG.gain.setValueAtTime(0, now);
        wSubG.gain.linearRampToValueAtTime(0.22, now + duration * 0.82);
        wSubG.gain.linearRampToValueAtTime(0.03, hushAt);
        wSubG.gain.linearRampToValueAtTime(0, endAt);
        wSub.connect(wSubG); wSubG.connect(out);
        wSub.start(now); wSub.stop(endAt + 0.02);

        // Pulsing low-mid dorsal reactor throb (warm 92->230Hz & 138->345Hz, zero high-pitched whistle)
        const c1 = ctx.createOscillator();
        const c2 = ctx.createOscillator();
        c1.type = 'sawtooth';
        c1.frequency.setValueAtTime(92, now);
        c1.frequency.exponentialRampToValueAtTime(230, hushAt);
        c2.type = 'triangle';
        c2.detune.value = 6;
        c2.frequency.setValueAtTime(138, now);
        c2.frequency.exponentialRampToValueAtTime(345, hushAt);

        const cLp = ctx.createBiquadFilter();
        cLp.type = 'lowpass';
        cLp.Q.value = 0.85;
        cLp.frequency.setValueAtTime(280, now);
        cLp.frequency.exponentialRampToValueAtTime(820, hushAt);

        const pulseLfo = ctx.createOscillator();
        const pulseDepth = ctx.createGain();
        pulseLfo.type = 'sine';
        pulseLfo.frequency.setValueAtTime(10, now);
        pulseLfo.frequency.linearRampToValueAtTime(24, hushAt);
        pulseDepth.gain.value = 105;
        pulseLfo.connect(pulseDepth);
        pulseDepth.connect(cLp.frequency);

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0, now);
        cGain.gain.linearRampToValueAtTime(0.20, now + duration * 0.82);
        cGain.gain.linearRampToValueAtTime(0.015, hushAt);
        cGain.gain.linearRampToValueAtTime(0, endAt);

        c1.connect(cLp); c2.connect(cLp);
        cLp.connect(cGain); cGain.connect(out);
        if (this.sfxHallSend) cGain.connect(this.sfxHallSend);
        c1.start(now); c2.start(now); pulseLfo.start(now);
        c1.stop(endAt + 0.02); c2.stop(endAt + 0.02); pulseLfo.stop(endAt + 0.02);

        // Cavernous inward air-suck vacuum whoosh as jaws split apart
        const air = ctx.createBufferSource();
        air.buffer = this.noiseBuffer;
        air.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.9;
        bp.frequency.setValueAtTime(190, now);
        bp.frequency.exponentialRampToValueAtTime(540, hushAt);
        const aGain = ctx.createGain();
        aGain.gain.setValueAtTime(0, now);
        aGain.gain.linearRampToValueAtTime(0.17, now + duration * 0.80);
        aGain.gain.linearRampToValueAtTime(0.01, hushAt);
        aGain.gain.linearRampToValueAtTime(0, endAt);
        air.connect(bp); bp.connect(aGain); aGain.connect(out);
        air.start(now, Math.random() * 1.4, duration + 0.05);
        return;
      }

      // 1. Deep nuclear turbine sub-swell rising up the spine
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(42, now);
      sub.frequency.exponentialRampToValueAtTime(104, now + duration);
      subGain.gain.setValueAtTime(0, now);
      subGain.gain.linearRampToValueAtTime(0.22, now + duration * 0.88);
      subGain.gain.linearRampToValueAtTime(0, now + duration + 0.05);
      sub.connect(subGain);
      subGain.connect(out);
      sub.start(now);
      sub.stop(now + duration + 0.06);

      // 2. Audible Cherenkov dorsal-spine harmonic charge swell (bold mid-range turbine climb)
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(395, now + duration);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(290, now);
      osc2.frequency.exponentialRampToValueAtTime(790, now + duration);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.85;
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.exponentialRampToValueAtTime(1750, now + duration);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.24, now + duration * 0.90);
      gain.gain.linearRampToValueAtTime(0, now + duration + 0.045);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      if (this.sfxHallSend) gain.connect(this.sfxHallSend);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + duration + 0.06);
      osc2.stop(now + duration + 0.06);

      // 3. Electric throat surge noise as charge peaks at jaws
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(680, now);
      bp.frequency.exponentialRampToValueAtTime(1520, now + duration);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + duration * 0.92);
      nGain.gain.linearRampToValueAtTime(0, now + duration + 0.04);

      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      src.start(now, Math.random() * 1.4, duration + 0.05);
    }

    _stopActiveBeamNodes(fadeSec = 0.09) {
      if (this._beamStopTimer) {
        clearTimeout(this._beamStopTimer);
        this._beamStopTimer = null;
      }
      const active = this._activeBeamAudio;
      if (!active || !this.ctx) return fadeSec;
      this._activeBeamAudio = null;
      const now = this.ctx.currentTime;
      const bus = active.bus;
      const curGain = typeof bus.gain.value === 'number' ? bus.gain.value : 0.95;
      if (typeof bus.gain.cancelScheduledValues === 'function') bus.gain.cancelScheduledValues(now);

      let actualFade = fadeSec;
      if (active.windDown && fadeSec >= 0.06) {
        const wd = active.windDown;
        const span = wd.chargeEnd - wd.chargeStart;
        const u = span > 0.001 ? Math.max(0, Math.min(1, (now - wd.chargeStart) / span)) : 1;
        actualFade = Math.max(0.18, wd.duration * u);
        for (let i = 0; i < wd.params.length; i++) {
          const item = wd.params[i];
          const curVal = item.low * Math.pow(item.high / item.low, u);
          if (typeof item.param.cancelScheduledValues === 'function') item.param.cancelScheduledValues(now);
          item.param.setValueAtTime(curVal, now);
          item.param.exponentialRampToValueAtTime(item.low, now + actualFade);
        }
        bus.gain.setValueAtTime(Math.max(0.0001, curGain), now);
        bus.gain.linearRampToValueAtTime(Math.max(0.0001, curGain * 0.46), now + actualFade * 0.45);
        bus.gain.exponentialRampToValueAtTime(0.0001, now + actualFade);
      } else {
        bus.gain.setValueAtTime(Math.max(0.0001, curGain), now);
        bus.gain.linearRampToValueAtTime(0.0001, now + actualFade);
      }

      const stopAt = now + actualFade + 0.04;
      for (const node of active.nodes) {
        try { node.stop(stopAt); } catch (_) {}
      }
      return actualFade;
    }

    stopBeamAudio(fadeSec = 0.09) {
      const actualFade = this._stopActiveBeamNodes(fadeSec);
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._beamActiveUntil = now + actualFade;
      this._duckUntil = 0;
      if (this.musicDuckGain && this.musicEnabled) {
        const g = this.musicDuckGain.gain;
        if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
        g.setTargetAtTime(1.0, now + actualFade * 0.4, 0.28);
      }
    }

    startBeamAudio(style = 'atomic', options = null) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const maxHold = 18.0;
      this._beamActiveUntil = Math.max(this._beamActiveUntil, now + maxHold);
      this._duckMusic(0.18, maxHold, 0.72);

      // Seamless handoff from Mechagodzilla's 1s octave-up charge directly into the steady firing tone
      if (style === 'mechaLaser' && this._activeBeamAudio && this._activeBeamAudio.style === 'mechaLaser') {
        const wd = this._activeBeamAudio.windDown;
        if (wd && wd.params) {
          for (let i = 0; i < wd.params.length; i++) {
            const item = wd.params[i];
            if (typeof item.param.cancelScheduledValues === 'function') item.param.cancelScheduledValues(now);
            item.param.setTargetAtTime(item.high, now, 0.02);
          }
          wd.chargeEnd = now;
        }
        return;
      }

      this._stopActiveBeamNodes(0.03);

      const beamCeiling = ctx.createBiquadFilter();
      beamCeiling.type = 'lowpass';
      beamCeiling.frequency.value = 1850;
      beamCeiling.Q.value = 0.55;

      const beamBus = ctx.createGain();
      beamBus.gain.setValueAtTime(0.95, now);
      beamBus.connect(beamCeiling);
      beamCeiling.connect(out);
      if (this.sfxHallSend) beamCeiling.connect(this.sfxHallSend);

      const nodes = [];
      this._activeBeamAudio = { bus: beamBus, ceiling: beamCeiling, nodes };
      const noiseOff = () => (this.noiseBuffer ? Math.random() * Math.max(0.2, this.noiseBuffer.duration - 1.5) : 0);

      if (style === 'sonic') {
        beamCeiling.frequency.setValueAtTime(2800, now);

        // Initial sonic boom thump
        const boom = ctx.createOscillator();
        const boomG = ctx.createGain();
        boom.type = 'sine';
        boom.frequency.setValueAtTime(118, now);
        boom.frequency.exponentialRampToValueAtTime(34, now + 0.28);
        boomG.gain.setValueAtTime(0.001, now);
        boomG.gain.linearRampToValueAtTime(0.26, now + 0.012);
        boomG.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
        boom.connect(boomG); boomG.connect(beamBus);
        boom.start(now); boom.stop(now + 0.32);

        // Sustained supersonic Rodan shriek with pulsing warble LFO
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = 11.5;
        lfoG.gain.value = 54;
        lfo.connect(lfoG);

        const s1 = ctx.createOscillator();
        s1.type = 'sawtooth';
        s1.frequency.setValueAtTime(690, now);
        s1.frequency.linearRampToValueAtTime(610, now + 0.45);
        lfoG.connect(s1.frequency);

        const s2 = ctx.createOscillator();
        s2.type = 'triangle';
        s2.frequency.setValueAtTime(1035, now);
        s2.frequency.linearRampToValueAtTime(915, now + 0.45);
        lfoG.connect(s2.frequency);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(920, now);
        bp.Q.value = 1.1;

        const shriekG = ctx.createGain();
        shriekG.gain.setValueAtTime(0, now);
        shriekG.gain.linearRampToValueAtTime(0.24, now + 0.04);
        s1.connect(bp); s2.connect(bp); bp.connect(shriekG); shriekG.connect(beamBus);
        lfo.start(now); s1.start(now); s2.start(now);
        nodes.push(lfo, s1, s2);

        // Roaring Mach jet pressure wind noise
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = this.noiseBuffer;
        windSrc.loop = true;
        const windLp = ctx.createBiquadFilter();
        windLp.type = 'bandpass';
        windLp.frequency.setValueAtTime(780, now);
        windLp.Q.value = 0.75;
        const windG = ctx.createGain();
        windG.gain.setValueAtTime(0, now);
        windG.gain.linearRampToValueAtTime(0.30, now + 0.05);
        windSrc.connect(windLp); windLp.connect(windG); windG.connect(beamBus);
        windSrc.start(now, noiseOff());
        nodes.push(windSrc);
        return;
      }

      if (style === 'shinLaser' || style === 'shinEscalate') {
        const isEsc = style === 'shinEscalate';
        const smokeEnd = isEsc ? 0.65 : 0.16;
        const laserStart = isEsc ? 1.37 : 0.34;
        const dipTime = now + Math.max(0.08, laserStart - 0.085);
        const lockTime = now + laserStart;
        // Warm protective ceiling eliminates ear-fatiguing 1.5kHz+ whistles while keeping full plasma bite
        beamCeiling.frequency.setValueAtTime(1520, now);

        // 1. Stage 1 & 2: Billowing black-smoke belch -> roaring firestorm gout -> brief vacuum hush -> blowtorch bed
        const smokeSrc = ctx.createBufferSource();
        smokeSrc.buffer = this.noiseBuffer;
        smokeSrc.loop = true;
        const smokeLp = ctx.createBiquadFilter();
        smokeLp.type = 'lowpass';
        smokeLp.Q.value = 0.68;
        smokeLp.frequency.setValueAtTime(260, now);
        smokeLp.frequency.linearRampToValueAtTime(isEsc ? 820 : 660, now + smokeEnd + 0.10);
        smokeLp.frequency.exponentialRampToValueAtTime(220, dipTime);
        smokeLp.frequency.linearRampToValueAtTime(390, lockTime + 0.08);

        const smokeG = ctx.createGain();
        smokeG.gain.setValueAtTime(0, now);
        smokeG.gain.linearRampToValueAtTime(0.24, now + 0.05);
        smokeG.gain.linearRampToValueAtTime(isEsc ? 0.34 : 0.28, now + smokeEnd + 0.06);
        // Signature movie drop-out right as billowing fire sucks inward into a razor-thin laser
        smokeG.gain.linearRampToValueAtTime(0.035, dipTime);
        smokeG.gain.linearRampToValueAtTime(0.21, lockTime + 0.06);
        smokeSrc.connect(smokeLp); smokeLp.connect(smokeG); smokeG.connect(beamBus);
        smokeSrc.start(now, noiseOff());
        nodes.push(smokeSrc);

        // Cavernous furnace sub-rumble during smoke & firestorm gouts
        const fSub = ctx.createOscillator();
        const fSubG = ctx.createGain();
        fSub.type = 'sine';
        fSub.frequency.setValueAtTime(76, now);
        fSub.frequency.exponentialRampToValueAtTime(32, lockTime);
        fSubG.gain.setValueAtTime(0, now);
        fSubG.gain.linearRampToValueAtTime(0.22, now + Math.min(0.12, smokeEnd * 0.75));
        fSubG.gain.linearRampToValueAtTime(0.02, dipTime);
        fSubG.gain.linearRampToValueAtTime(0, lockTime + 0.03);
        fSub.connect(fSubG); fSubG.connect(beamBus);
        fSub.start(now); fSub.stop(lockTime + 0.05);
        nodes.push(fSub);

        // 2. Coherent Laser Focus Ignition Snap at lockTime (shockwave thud + downward plasma-focus snap)
        const snapSub = ctx.createOscillator();
        const snapSubG = ctx.createGain();
        snapSub.type = 'sine';
        snapSub.frequency.setValueAtTime(116, now);
        snapSub.frequency.setValueAtTime(116, lockTime);
        snapSub.frequency.exponentialRampToValueAtTime(29, lockTime + 0.28);
        snapSubG.gain.setValueAtTime(0, now);
        snapSubG.gain.setValueAtTime(0, Math.max(now, lockTime - 0.005));
        snapSubG.gain.linearRampToValueAtTime(0.28, lockTime + 0.012);
        snapSubG.gain.exponentialRampToValueAtTime(0.0001, lockTime + 0.30);
        snapSub.connect(snapSubG); snapSubG.connect(beamBus);
        snapSub.start(now); snapSub.stop(lockTime + 0.32);
        nodes.push(snapSub);

        const snapOsc = ctx.createOscillator();
        const snapLp = ctx.createBiquadFilter();
        const snapG = ctx.createGain();
        snapOsc.type = 'sawtooth';
        snapOsc.frequency.setValueAtTime(520, now);
        snapOsc.frequency.setValueAtTime(520, lockTime);
        snapOsc.frequency.exponentialRampToValueAtTime(128, lockTime + 0.19);
        snapLp.type = 'lowpass';
        snapLp.frequency.setValueAtTime(1150, lockTime);
        snapLp.frequency.exponentialRampToValueAtTime(340, lockTime + 0.19);
        snapG.gain.setValueAtTime(0, now);
        snapG.gain.setValueAtTime(0, Math.max(now, lockTime - 0.005));
        snapG.gain.linearRampToValueAtTime(0.21, lockTime + 0.008);
        snapG.gain.exponentialRampToValueAtTime(0.0001, lockTime + 0.21);
        snapOsc.connect(snapLp); snapLp.connect(snapG); snapG.connect(beamBus);
        snapOsc.start(now); snapOsc.stop(lockTime + 0.23);
        nodes.push(snapOsc);

        // 3. Stage 3 Sustained Purple Photon Laser: tectonic sub-bass earthquake + searing low-mid plasma-welder hum
        const tectSub = ctx.createOscillator();
        const tectSubG = ctx.createGain();
        tectSub.type = 'sine';
        tectSub.frequency.setValueAtTime(49, now);
        tectSub.frequency.setValueAtTime(49, lockTime);
        tectSub.frequency.exponentialRampToValueAtTime(42, lockTime + 1.2);
        tectSubG.gain.setValueAtTime(0, now);
        tectSubG.gain.setValueAtTime(0, lockTime);
        tectSubG.gain.linearRampToValueAtTime(0.23, lockTime + 0.05);
        tectSub.connect(tectSubG); tectSubG.connect(beamBus);
        tectSub.start(now);
        nodes.push(tectSub);

        const pOsc1 = ctx.createOscillator();
        pOsc1.type = 'sawtooth';
        pOsc1.detune.value = -6;
        pOsc1.frequency.setValueAtTime(108, now);

        const pOsc2 = ctx.createOscillator();
        pOsc2.type = 'sawtooth';
        pOsc2.detune.value = 6;
        pOsc2.frequency.setValueAtTime(162, now);

        const pOsc3 = ctx.createOscillator();
        pOsc3.type = 'triangle';
        pOsc3.frequency.setValueAtTime(216, now);

        const plasmaLfo = ctx.createOscillator();
        const lfoPitch = ctx.createGain();
        const lfoFilt = ctx.createGain();
        plasmaLfo.type = 'sine';
        plasmaLfo.frequency.value = 27;
        lfoPitch.gain.value = 6.5;
        lfoFilt.gain.value = 90;
        plasmaLfo.connect(lfoPitch);
        plasmaLfo.connect(lfoFilt);
        lfoPitch.connect(pOsc1.frequency);
        lfoPitch.connect(pOsc2.frequency);

        const pMix = ctx.createGain();
        pMix.gain.value = 0.52;
        const p1G = ctx.createGain(); p1G.gain.value = 0.48;
        const p2G = ctx.createGain(); p2G.gain.value = 0.36;
        const p3G = ctx.createGain(); p3G.gain.value = 0.28;
        pOsc1.connect(p1G); p1G.connect(pMix);
        pOsc2.connect(p2G); p2G.connect(pMix);
        pOsc3.connect(p3G); p3G.connect(pMix);

        const pLp = ctx.createBiquadFilter();
        pLp.type = 'lowpass';
        pLp.Q.value = 0.9;
        pLp.frequency.setValueAtTime(840, now);
        pLp.frequency.setValueAtTime(840, lockTime);
        pLp.frequency.exponentialRampToValueAtTime(620, lockTime + 0.65);
        lfoFilt.connect(pLp.frequency);

        if (this.warmCurve) {
          const shaper = ctx.createWaveShaper();
          shaper.curve = this.warmCurve;
          pMix.connect(shaper);
          shaper.connect(pLp);
        } else {
          pMix.connect(pLp);
        }

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0, now);
        sGain.gain.setValueAtTime(0, dipTime);
        sGain.gain.linearRampToValueAtTime(0.02, lockTime);
        sGain.gain.linearRampToValueAtTime(0.23, lockTime + 0.035);
        pLp.connect(sGain); sGain.connect(beamBus);

        pOsc1.start(now); pOsc2.start(now); pOsc3.start(now); plasmaLfo.start(now);
        nodes.push(pOsc1, pOsc2, pOsc3, plasmaLfo);

        // Broad non-resonant pressurized cutting-torch air shear (replaces Q=3.6 1320Hz whistle)
        const pSrc = ctx.createBufferSource();
        pSrc.buffer = this.noiseBuffer;
        pSrc.loop = true;
        const pBp = ctx.createBiquadFilter();
        pBp.type = 'bandpass';
        pBp.Q.value = 0.80;
        pBp.frequency.setValueAtTime(660, now);
        pBp.frequency.setValueAtTime(660, lockTime);
        pBp.frequency.exponentialRampToValueAtTime(510, lockTime + 0.55);

        const pGain = ctx.createGain();
        pGain.gain.setValueAtTime(0, now);
        pGain.gain.setValueAtTime(0, Math.max(now, lockTime - 0.01));
        pGain.gain.linearRampToValueAtTime(0.16, lockTime + 0.04);
        pSrc.connect(pBp); pBp.connect(pGain); pGain.connect(beamBus);
        pSrc.start(now, noiseOff());
        nodes.push(pSrc);
        return;
      }

      if (style === 'mechaLaser') {
        const graph = this._createMechaLaserGraph(ctx, beamBus, now, noiseOff, 1.0, false);
        nodes.push(...graph.nodes);
        this._activeBeamAudio.style = 'mechaLaser';
        this._activeBeamAudio.windDown = graph.windDown;
        return;
      }

      if (style === 'laser') {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(290, now);
        osc1.frequency.exponentialRampToValueAtTime(220, now + 0.55);
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(580, now);
        osc2.frequency.exponentialRampToValueAtTime(440, now + 0.55);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 1.1;
        lp.frequency.setValueAtTime(1450, now);
        lp.frequency.exponentialRampToValueAtTime(980, now + 0.55);

        const lGain = ctx.createGain();
        lGain.gain.setValueAtTime(0, now);
        lGain.gain.linearRampToValueAtTime(0.24, now + 0.025);

        osc1.connect(lp); osc2.connect(lp);
        lp.connect(lGain); lGain.connect(beamBus);
        osc1.start(now); osc2.start(now);
        nodes.push(osc1, osc2);

        const hSrc = ctx.createBufferSource();
        hSrc.buffer = this.noiseBuffer;
        hSrc.loop = true;
        const hBp = ctx.createBiquadFilter();
        hBp.type = 'bandpass';
        hBp.frequency.setValueAtTime(1250, now);
        hBp.frequency.exponentialRampToValueAtTime(840, now + 0.65);
        hBp.Q.value = 1.0;
        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(0, now);
        hGain.gain.linearRampToValueAtTime(0.16, now + 0.03);
        hSrc.connect(hBp); hBp.connect(hGain); hGain.connect(beamBus);
        hSrc.start(now, noiseOff());
        nodes.push(hSrc);
        return;
      }

      if (style === 'lightning') {
        const thump = ctx.createOscillator();
        const thumpG = ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(118, now);
        thump.frequency.exponentialRampToValueAtTime(28, now + 0.36);
        thumpG.gain.setValueAtTime(0.001, now);
        thumpG.gain.linearRampToValueAtTime(0.24, now + 0.006);
        thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        thump.connect(thumpG); thumpG.connect(beamBus);
        thump.start(now); thump.stop(now + 0.40);

        const zap1 = ctx.createOscillator();
        const zap2 = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        zap1.type = 'sawtooth';
        zap1.frequency.setValueAtTime(220, now);
        zap1.frequency.exponentialRampToValueAtTime(175, now + 0.6);
        zap2.type = 'triangle';
        zap2.frequency.setValueAtTime(330, now);
        zap2.frequency.exponentialRampToValueAtTime(262, now + 0.6);
        lfo.type = 'sine';
        lfo.frequency.value = 15;
        lfoG.gain.value = 26;
        lfo.connect(lfoG);
        lfoG.connect(zap1.frequency);
        lfoG.connect(zap2.frequency);

        const zFilter = ctx.createBiquadFilter();
        zFilter.type = 'lowpass';
        zFilter.frequency.setValueAtTime(1050, now);
        zFilter.frequency.exponentialRampToValueAtTime(740, now + 0.7);
        zFilter.Q.value = 0.85;
        const zGain = ctx.createGain();
        zGain.gain.setValueAtTime(0.001, now);
        zGain.gain.linearRampToValueAtTime(0.22, now + 0.03);
        zap1.connect(zFilter); zap2.connect(zFilter);
        zFilter.connect(zGain); zGain.connect(beamBus);
        zap1.start(now); zap2.start(now); lfo.start(now);
        nodes.push(zap1, zap2, lfo);

        const arcSrc = ctx.createBufferSource();
        arcSrc.buffer = this.noiseBuffer;
        arcSrc.loop = true;
        const arcBp = ctx.createBiquadFilter();
        arcBp.type = 'bandpass';
        arcBp.frequency.setValueAtTime(680, now);
        arcBp.frequency.exponentialRampToValueAtTime(920, now + 0.65);
        arcBp.Q.value = 0.95;
        const arcG = ctx.createGain();
        arcG.gain.setValueAtTime(0.001, now);
        arcG.gain.linearRampToValueAtTime(0.11, now + 0.03);
        arcSrc.connect(arcBp); arcBp.connect(arcG); arcG.connect(beamBus);
        arcSrc.start(now, noiseOff());
        nodes.push(arcSrc);
        return;
      }

      // Standard continuous Atomic Breath
      const boomSub = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boomSub.type = 'sine';
      boomSub.frequency.setValueAtTime(98, now);
      boomSub.frequency.exponentialRampToValueAtTime(28, now + 0.30);
      boomGain.gain.setValueAtTime(0, now);
      boomGain.gain.linearRampToValueAtTime(0.24, now + 0.010);
      boomGain.gain.linearRampToValueAtTime(0, now + 0.32);
      boomSub.connect(boomGain); boomGain.connect(beamBus);
      boomSub.start(now); boomSub.stop(now + 0.34);

      const blastNoise = ctx.createBufferSource();
      blastNoise.buffer = this.noiseBuffer;
      const blastLp = ctx.createBiquadFilter();
      blastLp.type = 'lowpass';
      blastLp.Q.value = 0.6;
      blastLp.frequency.setValueAtTime(1100, now);
      blastLp.frequency.exponentialRampToValueAtTime(260, now + 0.30);
      const blastGain = ctx.createGain();
      blastGain.gain.setValueAtTime(0, now);
      blastGain.gain.linearRampToValueAtTime(0.22, now + 0.012);
      blastGain.gain.linearRampToValueAtTime(0, now + 0.32);
      blastNoise.connect(blastLp); blastLp.connect(blastGain); blastGain.connect(beamBus);
      blastNoise.start(now, noiseOff(), 0.34);

      const core1 = ctx.createOscillator();
      const c1Gain = ctx.createGain();
      core1.type = 'sawtooth';
      core1.frequency.setValueAtTime(124, now);
      core1.frequency.exponentialRampToValueAtTime(94, now + 0.7);
      c1Gain.gain.value = 0.42;

      const core2 = ctx.createOscillator();
      const c2Gain = ctx.createGain();
      core2.type = 'triangle';
      core2.frequency.setValueAtTime(186, now);
      core2.frequency.exponentialRampToValueAtTime(140, now + 0.7);
      c2Gain.gain.value = 0.58;

      const coreLp = ctx.createBiquadFilter();
      coreLp.type = 'lowpass';
      coreLp.Q.value = 0.65;
      coreLp.frequency.setValueAtTime(760, now);
      coreLp.frequency.exponentialRampToValueAtTime(460, now + 0.7);

      const coreGain = ctx.createGain();
      coreGain.gain.setValueAtTime(0, now);
      coreGain.gain.linearRampToValueAtTime(0.22, now + 0.08);
      core1.connect(c1Gain); c1Gain.connect(coreLp);
      core2.connect(c2Gain); c2Gain.connect(coreLp);
      coreLp.connect(coreGain); coreGain.connect(beamBus);
      core1.start(now); core2.start(now);
      nodes.push(core1, core2);

      const fireSrc = ctx.createBufferSource();
      fireSrc.buffer = this.noiseBuffer;
      fireSrc.loop = true;
      const flameLp = ctx.createBiquadFilter();
      flameLp.type = 'lowpass';
      flameLp.Q.value = 0.6;
      flameLp.frequency.setValueAtTime(740, now);
      flameLp.frequency.exponentialRampToValueAtTime(410, now + 0.75);
      const flameGain = ctx.createGain();
      flameGain.gain.setValueAtTime(0, now);
      flameGain.gain.linearRampToValueAtTime(0.30, now + 0.07);
      fireSrc.connect(flameLp); flameLp.connect(flameGain); flameGain.connect(beamBus);
      fireSrc.start(now, noiseOff());
      nodes.push(fireSrc);

      const sizzleSrc = ctx.createBufferSource();
      sizzleSrc.buffer = this.noiseBuffer;
      sizzleSrc.loop = true;
      const sizzleBp = ctx.createBiquadFilter();
      sizzleBp.type = 'bandpass';
      sizzleBp.frequency.setValueAtTime(1120, now);
      sizzleBp.frequency.exponentialRampToValueAtTime(700, now + 0.75);
      sizzleBp.Q.value = 0.65;
      const sizzleGain = ctx.createGain();
      sizzleGain.gain.setValueAtTime(0, now);
      sizzleGain.gain.linearRampToValueAtTime(0.17, now + 0.08);
      sizzleSrc.connect(sizzleBp); sizzleBp.connect(sizzleGain); sizzleGain.connect(beamBus);
      sizzleSrc.start(now, noiseOff());
      nodes.push(sizzleSrc);
    }

    playBeamFire(duration = 1.25, style = 'atomic') {
      if (!this.isReady()) return;
      this.startBeamAudio(style);
      const now = this.ctx.currentTime;
      this._beamActiveUntil = now + duration;
      this._duckMusic(0.18, duration + 0.16, 0.72);
      if (this._beamStopTimer) clearTimeout(this._beamStopTimer);
      this._beamStopTimer = setTimeout(() => this.stopBeamAudio(0.08), Math.max(80, duration * 1000));
    }

    playDorsalRays() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.34, 1.05, 0.55);

      // Deep photon shockwave sub-boom
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(98, now);
      sub.frequency.exponentialRampToValueAtTime(27, now + 0.88);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(0.26, now + 0.02);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
      sub.connect(subG); subG.connect(out);
      sub.start(now); sub.stop(now + 0.94);

      // Warm 2016 Shin multi-beam plasma volley (low-mid plasma arc sweeps instead of high whistles)
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 26;
      lfoDepth.gain.value = 11;
      lfo.connect(lfoDepth);
      lfo.start(now); lfo.stop(now + 1.14);

      const rLp = ctx.createBiquadFilter();
      rLp.type = 'lowpass';
      rLp.Q.value = 0.85;
      rLp.frequency.setValueAtTime(980, now);
      rLp.frequency.exponentialRampToValueAtTime(520, now + 1.05);

      const rBus = ctx.createGain();
      rBus.gain.value = 1.0;
      rLp.connect(rBus);
      rBus.connect(out);
      if (this.sfxHallSend) rBus.connect(this.sfxHallSend);

      const sweeps = [
        { delay: 0.00, fStart: 390, fMid: 210, fEnd: 132, type: 'sawtooth', peak: 0.13 },
        { delay: 0.06, fStart: 465, fMid: 255, fEnd: 162, type: 'triangle', peak: 0.12 },
        { delay: 0.12, fStart: 325, fMid: 175, fEnd: 108, type: 'sawtooth', peak: 0.12 }
      ];
      for (let i = 0; i < sweeps.length; i++) {
        const sw = sweeps[i];
        const t = now + sw.delay;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = sw.type;
        osc.frequency.setValueAtTime(sw.fStart, t);
        osc.frequency.exponentialRampToValueAtTime(sw.fMid, t + 0.24);
        osc.frequency.exponentialRampToValueAtTime(sw.fEnd, now + 1.06);
        lfoDepth.connect(osc.frequency);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(sw.peak, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.08);
        osc.connect(g); g.connect(rLp);
        osc.start(t); osc.stop(now + 1.12);
      }

      // Pressurized blowtorch air-shear sweep across the sky
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.85;
      bp.frequency.setValueAtTime(640, now);
      bp.frequency.exponentialRampToValueAtTime(320, now + 0.95);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.18, now + 0.04);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.02);
      src.connect(bp); bp.connect(nGain); nGain.connect(out);
      src.start(now, 0, 1.05);
    }

    playAllWeaponsSalvo() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.36, 0.92, 0.50);

      // Twin eye-laser zap
      const eye = ctx.createOscillator();
      const eyeLp = ctx.createBiquadFilter();
      eyeLp.type = 'lowpass';
      eyeLp.frequency.value = 1800;
      const eyeG = ctx.createGain();
      eye.type = 'sawtooth';
      eye.frequency.setValueAtTime(840, now);
      eye.frequency.exponentialRampToValueAtTime(280, now + 0.42);
      eyeG.gain.setValueAtTime(0.001, now);
      eyeG.gain.linearRampToValueAtTime(0.16, now + 0.02);
      eyeG.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      eye.connect(eyeLp); eyeLp.connect(eyeG); eyeG.connect(out);
      eye.start(now); eye.stop(now + 0.48);

      // 4 staggered rocket pod launches + autocannon salvos
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.14;
        const mSrc = ctx.createBufferSource();
        mSrc.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(760, t);
        bp.frequency.exponentialRampToValueAtTime(260, t + 0.18);
        const mG = ctx.createGain();
        mG.gain.setValueAtTime(0.001, t);
        mG.gain.linearRampToValueAtTime(0.14, t + 0.015);
        mG.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
        mSrc.connect(bp); bp.connect(mG); mG.connect(out);
        mSrc.start(t, (i * 0.23) % 1.2, 0.22);

        const th = ctx.createOscillator();
        const thG = ctx.createGain();
        th.type = 'triangle';
        th.frequency.setValueAtTime(125, t);
        th.frequency.exponentialRampToValueAtTime(34, t + 0.15);
        thG.gain.setValueAtTime(0.001, t);
        thG.gain.linearRampToValueAtTime(0.15, t + 0.008);
        thG.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
        th.connect(thG); thG.connect(out);
        th.start(t); th.stop(t + 0.18);
      }
    }

    playCrystalEruption() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.38, 1.15, 0.55);

      // Deep seismic crust fracture sub
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(86, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + 0.85);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(0.28, now + 0.02);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.90);
      sub.connect(subG); subG.connect(out);
      sub.start(now); sub.stop(now + 0.92);

      // Shattering asphalt/earth eruption crunch
      const rockSrc = ctx.createBufferSource();
      rockSrc.buffer = this.noiseBuffer;
      const rockLp = ctx.createBiquadFilter();
      rockLp.type = 'lowpass';
      rockLp.frequency.setValueAtTime(1150, now);
      rockLp.frequency.exponentialRampToValueAtTime(180, now + 0.85);
      const rockG = ctx.createGain();
      rockG.gain.setValueAtTime(0.001, now);
      rockG.gain.linearRampToValueAtTime(0.22, now + 0.025);
      rockG.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      rockSrc.connect(rockLp); rockLp.connect(rockG); rockG.connect(out);
      rockSrc.start(now, 0, 0.90);

      // Crystalline resonant chime & harmonic shimmer as spires jut upward
      const freqs = [587, 880, 1175];
      for (let i = 0; i < freqs.length; i++) {
        const t = now + i * 0.065;
        const cOsc = ctx.createOscillator();
        const cG = ctx.createGain();
        cOsc.type = i === 1 ? 'triangle' : 'sine';
        cOsc.frequency.setValueAtTime(freqs[i], t);
        cOsc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.48, t + 0.65);
        cG.gain.setValueAtTime(0.001, t);
        cG.gain.linearRampToValueAtTime(0.11, t + 0.02);
        cG.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        cOsc.connect(cG); cG.connect(out);
        if (this.sfxHallSend) cG.connect(this.sfxHallSend);
        cOsc.start(t); cOsc.stop(t + 0.75);
      }
    }

    playTailSwipe() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Heavy wind whoosh
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340, now);
      filter.frequency.exponentialRampToValueAtTime(90, now + 0.28);
      filter.Q.value = 1.2;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.03, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 0.06);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      src.start(now, 0, 0.32);

      // Low impact punch
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.24);
      oGain.gain.setValueAtTime(0.001, now);
      oGain.gain.linearRampToValueAtTime(0.20, now + 0.005);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(oGain);
      oGain.connect(out);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    playClawSlash(hit = true) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Weighty Kaiju arm air-whoosh
      const whooshSrc = ctx.createBufferSource();
      whooshSrc.buffer = this.noiseBuffer;
      const whooshBp = ctx.createBiquadFilter();
      whooshBp.type = 'bandpass';
      whooshBp.frequency.setValueAtTime(380, now);
      whooshBp.frequency.exponentialRampToValueAtTime(115, now + 0.18);
      whooshBp.Q.value = 1.1;

      const whooshGain = ctx.createGain();
      whooshGain.gain.setValueAtTime(0.03, now);
      whooshGain.gain.linearRampToValueAtTime(hit ? 0.16 : 0.15, now + 0.03);
      whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

      whooshSrc.connect(whooshBp);
      whooshBp.connect(whooshGain);
      whooshGain.connect(out);
      whooshSrc.start(now, 0.05, 0.20);

      if (!hit) return;

      // Heavy structural crash impact (deep slam + concrete smash + structural crunch)
      this._duckMusic(0.65, 0.22, 0.45);

      const slam = ctx.createOscillator();
      const slamGain = ctx.createGain();
      slam.type = 'sine';
      slam.frequency.setValueAtTime(84, now);
      slam.frequency.exponentialRampToValueAtTime(21, now + 0.34);
      slamGain.gain.setValueAtTime(0.001, now);
      slamGain.gain.linearRampToValueAtTime(0.26, now + 0.005);
      slamGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      slam.connect(slamGain);
      slamGain.connect(out);
      slam.start(now);
      slam.stop(now + 0.38);

      const smashSrc = ctx.createBufferSource();
      smashSrc.buffer = this.noiseBuffer;
      const smashLp = ctx.createBiquadFilter();
      smashLp.type = 'lowpass';
      smashLp.frequency.setValueAtTime(920, now);
      smashLp.frequency.exponentialRampToValueAtTime(145, now + 0.36);
      const smashGain = ctx.createGain();
      smashGain.gain.setValueAtTime(0.001, now);
      smashGain.gain.linearRampToValueAtTime(0.16, now + 0.005);
      smashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      smashSrc.connect(smashLp);
      smashLp.connect(smashGain);
      smashGain.connect(out);
      if (this.sfxHallSend) smashGain.connect(this.sfxHallSend);
      smashSrc.start(now, 0.12, 0.40);

      const crunchSrc = ctx.createBufferSource();
      crunchSrc.buffer = this.noiseBuffer;
      const crunchBp = ctx.createBiquadFilter();
      crunchBp.type = 'bandpass';
      crunchBp.Q.value = 1.15;
      crunchBp.frequency.setValueAtTime(1180, now);
      crunchBp.frequency.exponentialRampToValueAtTime(420, now + 0.26);
      const crunchGain = ctx.createGain();
      crunchGain.gain.setValueAtTime(0.001, now);
      crunchGain.gain.linearRampToValueAtTime(0.12, now + 0.005);
      crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      crunchSrc.connect(crunchBp);
      crunchBp.connect(crunchGain);
      crunchGain.connect(out);
      crunchSrc.start(now, 0.24, 0.29);
    }

    playBuildingHit() {
      if (!this.isReady()) return;
      const nowMs = performance.now();
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const duringBeam = now < this._beamActiveUntil;
      if (nowMs - this.lastHitTime < (duringBeam ? 240 : 150)) return;
      this.lastHitTime = nowMs;

      const atten = duringBeam ? 0.40 : 1.0;
      const out = this.sfxBus || this.masterGain;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(560, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08 * atten, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      src.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      src.start(now, Math.random() * 1.4, 0.11);
    }

    playExplosion(scale = 1) {
      if (!this.isReady()) return;
      const nowMs = performance.now();
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const duringBeam = now < this._beamActiveUntil;
      if (nowMs - this.lastExplosionTime < (duringBeam ? 270 : 190)) return;
      this.lastExplosionTime = nowMs;

      const atten = duringBeam ? 0.52 : 1.0;
      const dur = Math.min(0.85, 0.45 * scale);
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.65, 0.22, 0.45);

      // Sub detonation
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(88, now);
      osc.frequency.exponentialRampToValueAtTime(22, now + dur);
      oGain.gain.setValueAtTime(0.001, now);
      oGain.gain.linearRampToValueAtTime(0.18 * atten, now + 0.006);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(oGain);
      oGain.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);

      // Concrete crumble noise
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(720, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + dur);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.09 * atten, now + 0.006);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(lp);
      lp.connect(nGain);
      nGain.connect(out);
      if (this.sfxHallSend && !duringBeam) nGain.connect(this.sfxHallSend);
      src.start(now, Math.random() * 1.4, dur + 0.02);
    }

    playMilitaryShot() {
      if (!this.isReady()) return;
      const nowMs = performance.now();
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const duringBeam = now < this._beamActiveUntil;
      if (nowMs - this.lastShotTime < (duringBeam ? 280 : 180)) return;
      this.lastShotTime = nowMs;

      const atten = duringBeam ? 0.55 : 1.0;
      const out = this.sfxBus || this.masterGain;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.065);
      gain.gain.setValueAtTime(0.06 * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playWingFlap(strength = 1.0) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Deep leather wing downstroke air thump
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.frequency.exponentialRampToValueAtTime(110, now + 0.28);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.13 * strength, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      src.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      src.start(now, Math.random() * 0.3, 0.32);

      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(64, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.22);
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.14 * strength, now + 0.015);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      sub.connect(sGain);
      sGain.connect(out);
      sub.start(now);
      sub.stop(now + 0.26);
    }

    playWingGale() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.45, 0.72, 0.42);

      // Upstroke intake sweep + massive twin-wing downstroke thunderclap at +0.16s
      const intakeSrc = ctx.createBufferSource();
      intakeSrc.buffer = this.noiseBuffer;
      const intakeBp = ctx.createBiquadFilter();
      intakeBp.type = 'bandpass';
      intakeBp.frequency.setValueAtTime(160, now);
      intakeBp.frequency.exponentialRampToValueAtTime(360, now + 0.16);
      intakeBp.Q.value = 1.0;
      const intakeGain = ctx.createGain();
      intakeGain.gain.setValueAtTime(0.01, now);
      intakeGain.gain.linearRampToValueAtTime(0.11, now + 0.13);
      intakeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      intakeSrc.connect(intakeBp); intakeBp.connect(intakeGain); intakeGain.connect(out);
      intakeSrc.start(now, Math.random() * 0.4, 0.24);

      const slamAt = now + 0.15;
      const galeSrc = ctx.createBufferSource();
      galeSrc.buffer = this.noiseBuffer;
      const galeLp = ctx.createBiquadFilter();
      galeLp.type = 'lowpass';
      galeLp.frequency.setValueAtTime(640, slamAt);
      galeLp.frequency.exponentialRampToValueAtTime(145, slamAt + 0.56);
      const galeGain = ctx.createGain();
      galeGain.gain.setValueAtTime(0.001, slamAt);
      galeGain.gain.linearRampToValueAtTime(0.24, slamAt + 0.04);
      galeGain.gain.exponentialRampToValueAtTime(0.001, slamAt + 0.58);
      galeSrc.connect(galeLp); galeLp.connect(galeGain); galeGain.connect(out);
      if (this.sfxHallSend) galeGain.connect(this.sfxHallSend);
      galeSrc.start(slamAt, Math.random() * 0.5, 0.60);

      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(76, slamAt);
      sub.frequency.exponentialRampToValueAtTime(22, slamAt + 0.34);
      sGain.gain.setValueAtTime(0.001, slamAt);
      sGain.gain.linearRampToValueAtTime(0.24, slamAt + 0.015);
      sGain.gain.exponentialRampToValueAtTime(0.001, slamAt + 0.36);
      sub.connect(sGain); sGain.connect(out);
      sub.start(slamAt);
      sub.stop(slamAt + 0.38);
    }

    playLevitation(ascending = true) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(ascending ? 140 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(ascending ? 290 : 120, now + 0.38);
      osc2.frequency.setValueAtTime(ascending ? 210 : 420, now);
      osc2.frequency.exponentialRampToValueAtTime(ascending ? 435 : 180, now + 0.38);
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.15, now + 0.04);
      g.gain.linearRampToValueAtTime(0, now + 0.40);
      osc.connect(g); osc2.connect(g); g.connect(out);
      osc.start(now); osc2.start(now);
      osc.stop(now + 0.42); osc2.stop(now + 0.42);
    }

    playBurrow(diving = true) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.55, 0.55, 0.35);

      const sub = ctx.createOscillator();
      const sG = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(diving ? 105 : 44, now);
      sub.frequency.exponentialRampToValueAtTime(diving ? 34 : 138, now + 0.45);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(diving ? 260 : 520, now);
      sG.gain.setValueAtTime(0.001, now);
      sG.gain.linearRampToValueAtTime(0.20, now + 0.03);
      sG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      sub.connect(lp); lp.connect(sG); sG.connect(out);
      sub.start(now); sub.stop(now + 0.50);

      const dirtSrc = ctx.createBufferSource();
      dirtSrc.buffer = this.noiseBuffer;
      const dirtBp = ctx.createBiquadFilter();
      dirtBp.type = 'bandpass';
      dirtBp.frequency.setValueAtTime(diving ? 420 : 680, now);
      dirtBp.frequency.exponentialRampToValueAtTime(diving ? 140 : 210, now + 0.48);
      dirtBp.Q.value = 0.9;
      const dirtG = ctx.createGain();
      dirtG.gain.setValueAtTime(0.001, now);
      dirtG.gain.linearRampToValueAtTime(0.22, now + 0.04);
      dirtG.gain.exponentialRampToValueAtTime(0.001, now + 0.50);
      dirtSrc.connect(dirtBp); dirtBp.connect(dirtG); dirtG.connect(out);
      if (this.sfxHallSend) dirtG.connect(this.sfxHallSend);
      dirtSrc.start(now, Math.random() * 0.4, 0.52);
    }

    playJuniorChirp(fleeing = false) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(fleeing ? 460 : 580, now);
      osc.frequency.exponentialRampToValueAtTime(fleeing ? 820 : 320, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(fleeing ? 620 : 240, now + 0.30);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(g); g.connect(out);
      osc.start(now); osc.stop(now + 0.34);
    }

    playLaserHorn(hit = true) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(hit ? 0.24 : 0.16, now + 0.015);
      g.gain.linearRampToValueAtTime(0, now + 0.23);
      osc.connect(lp); lp.connect(g); g.connect(out);
      osc.start(now); osc.stop(now + 0.25);
    }

    playSilkShot() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Pressurized liquid-silk jet hiss & taut whip-whoosh from Mothra's mouth
      const jetSrc = ctx.createBufferSource();
      jetSrc.buffer = this.noiseBuffer;
      const jetBp = ctx.createBiquadFilter();
      jetBp.type = 'bandpass';
      jetBp.Q.value = 1.45;
      jetBp.frequency.setValueAtTime(1180, now);
      jetBp.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      jetBp.frequency.exponentialRampToValueAtTime(860, now + 0.28);
      const jetG = ctx.createGain();
      jetG.gain.setValueAtTime(0.001, now);
      jetG.gain.linearRampToValueAtTime(0.20, now + 0.022);
      jetG.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      jetSrc.connect(jetBp); jetBp.connect(jetG); jetG.connect(out);
      jetSrc.start(now, Math.random() * 0.8, 0.32);

      // Elastic silk-strand whip snap
      const whip = ctx.createOscillator();
      const whipG = ctx.createGain();
      whip.type = 'triangle';
      whip.frequency.setValueAtTime(340, now);
      whip.frequency.exponentialRampToValueAtTime(112, now + 0.14);
      whipG.gain.setValueAtTime(0.001, now);
      whipG.gain.linearRampToValueAtTime(0.14, now + 0.012);
      whipG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      whip.connect(whipG); whipG.connect(out);
      whip.start(now); whip.stop(now + 0.18);

      // Delayed sticky web-snare impact thump (~0.13s flight time)
      const hitAt = now + 0.13;
      const splat = ctx.createOscillator();
      const splatG = ctx.createGain();
      splat.type = 'sine';
      splat.frequency.setValueAtTime(135, hitAt);
      splat.frequency.exponentialRampToValueAtTime(44, hitAt + 0.12);
      splatG.gain.setValueAtTime(0.001, hitAt);
      splatG.gain.linearRampToValueAtTime(0.16, hitAt + 0.01);
      splatG.gain.exponentialRampToValueAtTime(0.001, hitAt + 0.14);
      splat.connect(splatG); splatG.connect(out);
      splat.start(hitAt); splat.stop(hitAt + 0.16);
    }

    playRoar(kaijuId = 'godzilla') {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const ROAR_PROFILES = {
        mechagodzilla: { dur: 1.85, f0: [195, 292], f1: [245, 368], f2: [148, 222], bp: [1150, 820], type: 'sawtooth', duck: 0.44 },
        rodan: { dur: 1.65, f0: [310, 465], f1: [590, 885], f2: [280, 410], bp: [1480, 1080], type: 'sawtooth', duck: 0.44 },
        mothra: { dur: 1.70, f0: [440, 587], f1: [660, 880], f2: [520, 690], bp: [1350, 1650], type: 'triangle', duck: 0.48 },
        gigan: { dur: 1.75, f0: [275, 412], f1: [420, 630], f2: [220, 330], bp: [1280, 960], type: 'sawtooth', duck: 0.44 },
        destoroyah: { dur: 2.10, f0: [108, 162], f1: [168, 252], f2: [58, 86], bp: [680, 310], type: 'sawtooth', duck: 0.38 },
        spacegodzilla: { dur: 2.15, f0: [142, 214], f1: [228, 342], f2: [72, 108], bp: [840, 380], type: 'sawtooth', duck: 0.38 }
      };
      const prof = ROAR_PROFILES[kaijuId];
      if (prof) {
        const dur = prof.dur;
        this._duckMusic(prof.duck, dur * 0.85, 0.55);
        const bus = ctx.createGain();
        bus.gain.value = 1.0;
        bus.connect(out);
        if (this.sfxHallSend) bus.connect(this.sfxHallSend);
        if (this.roarEchoIn) bus.connect(this.roarEchoIn);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(prof.bp[0], now);
        bp.frequency.exponentialRampToValueAtTime(prof.bp[1], now + dur);
        bp.Q.value = kaijuId === 'mothra' ? 2.4 : 1.7;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0, now);
        env.gain.linearRampToValueAtTime(0.24, now + 0.05);
        env.gain.linearRampToValueAtTime(0.18, now + dur * 0.62);
        env.gain.linearRampToValueAtTime(0, now + dur);
        bp.connect(env);
        env.connect(bus);
        if (kaijuId === 'rodan' || kaijuId === 'mothra' || kaijuId === 'gigan') {
          const lfo = ctx.createOscillator();
          const ld = ctx.createGain();
          lfo.frequency.value = kaijuId === 'mothra' ? 14 : 21;
          ld.gain.value = kaijuId === 'mothra' ? 32 : 55;
          lfo.connect(ld);
          lfo.start(now); lfo.stop(now + dur + 0.04);
          for (let i = 0; i < 2; i++) {
            const o = ctx.createOscillator();
            o.type = prof.type;
            o.frequency.setValueAtTime(prof.f0[i], now);
            o.frequency.exponentialRampToValueAtTime(prof.f1[i], now + 0.28);
            o.frequency.exponentialRampToValueAtTime(prof.f2[i], now + dur);
            ld.connect(o.frequency);
            o.connect(bp); o.start(now); o.stop(now + dur + 0.04);
          }
        } else {
          for (let i = 0; i < 2; i++) {
            const o = ctx.createOscillator();
            o.type = prof.type;
            o.frequency.setValueAtTime(prof.f0[i], now);
            o.frequency.exponentialRampToValueAtTime(prof.f1[i], now + 0.30);
            o.frequency.exponentialRampToValueAtTime(prof.f2[i], now + dur);
            o.connect(bp); o.start(now); o.stop(now + dur + 0.04);
          }
        }
        return;
      }

      if (kaijuId === 'jetjaguar') {
        // Ant-Man quantum shrink down -> giant growth surge -> triumphant 1973 Jet Jaguar hero chime
        this._duckMusic(0.50, 2.8, 0.55);
        const bus = ctx.createGain();
        bus.gain.value = 0.95;
        bus.connect(out);
        if (this.sfxHallSend) bus.connect(this.sfxHallSend);

        // Shrink chirp (1450 Hz -> 220 Hz) + quantum flutter ticks
        const shOsc = ctx.createOscillator();
        const shGain = ctx.createGain();
        shOsc.type = 'triangle';
        shOsc.frequency.setValueAtTime(1450, now);
        shOsc.frequency.exponentialRampToValueAtTime(220, now + 0.58);
        shGain.gain.setValueAtTime(0.001, now);
        shGain.gain.linearRampToValueAtTime(0.18, now + 0.04);
        shGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        shOsc.connect(shGain); shGain.connect(bus);
        shOsc.start(now); shOsc.stop(now + 0.66);

        // Growth surge swell (190 Hz -> 1180 Hz at 1.40s)
        const grAt = now + 1.38;
        const grOsc = ctx.createOscillator();
        const grGain = ctx.createGain();
        grOsc.type = 'sawtooth';
        grOsc.frequency.setValueAtTime(190, grAt);
        grOsc.frequency.exponentialRampToValueAtTime(1180, grAt + 0.56);
        grGain.gain.setValueAtTime(0.001, grAt);
        grGain.gain.linearRampToValueAtTime(0.14, grAt + 0.16);
        grGain.gain.exponentialRampToValueAtTime(0.001, grAt + 0.64);
        grOsc.connect(grGain); grGain.connect(bus);
        grOsc.start(grAt); grOsc.stop(grAt + 0.68);

        // Triumphant robot pose fanfare chime at 2.02s
        const chord = [523.25, 659.25, 783.99, 1046.5];
        for (let k = 0; k < chord.length; k++) {
          const t0 = now + 2.00 + k * 0.075;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(chord[k], t0);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.52);
          o.connect(g); g.connect(bus);
          o.start(t0); o.stop(t0 + 0.56);
        }
        return;
      }

      if (kaijuId === 'showagodzilla') {
        // 1965 Monster Zero celebratory Showa Godzilla jumping dance call + rhythmic hop thuds!
        const dur = 1.65;
        this._duckMusic(0.46, 1.85, 0.55);
        const bus = ctx.createGain();
        bus.gain.value = 1.0;
        bus.connect(out);
        if (this.sfxHallSend) bus.connect(this.sfxHallSend);
        if (this.roarEchoIn) bus.connect(this.roarEchoIn);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1180, now);
        bp.frequency.exponentialRampToValueAtTime(760, now + dur);
        bp.Q.value = 1.6;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0, now);
        env.gain.linearRampToValueAtTime(0.24, now + 0.05);
        env.gain.linearRampToValueAtTime(0.19, now + 0.95);
        env.gain.linearRampToValueAtTime(0, now + dur);
        bp.connect(env);
        env.connect(bus);

        for (const [f0, f1, f2] of [[250, 385, 195], [375, 575, 290]]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f0, now);
          o.frequency.exponentialRampToValueAtTime(f1, now + 0.24);
          o.frequency.exponentialRampToValueAtTime(f2, now + dur);
          o.connect(bp);
          o.start(now);
          o.stop(now + dur + 0.04);
        }

        // Bouncy hop-jump spring whoops aligned with the 3 victory hops
        for (let h = 0; h < 3; h++) {
          const th = now + h * 0.78;
          const hop = ctx.createOscillator();
          const hopG = ctx.createGain();
          hop.type = 'triangle';
          hop.frequency.setValueAtTime(115, th);
          hop.frequency.exponentialRampToValueAtTime(215, th + 0.14);
          hop.frequency.exponentialRampToValueAtTime(75, th + 0.34);
          hopG.gain.setValueAtTime(0.001, th);
          hopG.gain.linearRampToValueAtTime(0.14, th + 0.04);
          hopG.gain.exponentialRampToValueAtTime(0.001, th + 0.36);
          hop.connect(hopG); hopG.connect(out);
          hop.start(th); hop.stop(th + 0.38);
        }
        return;
      }

      if (kaijuId === 'ghidorah') {
        // Signature Showa/Heisei King Ghidorah "Bidibidibidi" alien metallic trill & multi-head shriek
        const dur = 2.05;
        this._duckMusic(0.40, 1.75, 0.55);
        const bus = ctx.createGain();
        bus.gain.value = 1.0;
        bus.connect(out);
        if (this.sfxHallSend) bus.connect(this.sfxHallSend);
        if (this.roarEchoIn) bus.connect(this.roarEchoIn);

        const trillLfo = ctx.createOscillator();
        const trillDepth = ctx.createGain();
        trillLfo.type = 'sine';
        trillLfo.frequency.setValueAtTime(22, now);
        trillLfo.frequency.linearRampToValueAtTime(16, now + dur);
        trillDepth.gain.value = 78;
        trillLfo.connect(trillDepth);
        trillLfo.start(now);
        trillLfo.stop(now + dur + 0.05);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1320, now);
        bp.frequency.exponentialRampToValueAtTime(1750, now + 0.35);
        bp.frequency.exponentialRampToValueAtTime(980, now + dur);
        bp.Q.value = 2.0;

        const trillEnv = ctx.createGain();
        trillEnv.gain.setValueAtTime(0.001, now);
        trillEnv.gain.linearRampToValueAtTime(0.22, now + 0.04);
        trillEnv.gain.setValueAtTime(0.19, now + 1.25);
        trillEnv.gain.exponentialRampToValueAtTime(0.001, now + dur);
        bp.connect(trillEnv);
        trillEnv.connect(bus);

        for (const [f0, f1, f2] of [[370, 510, 320], [555, 765, 480], [210, 290, 165]]) {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f0, now);
          osc.frequency.exponentialRampToValueAtTime(f1, now + 0.38);
          osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
          trillDepth.connect(osc.frequency);
          osc.connect(bp);
          osc.start(now);
          osc.stop(now + dur + 0.05);
        }
        return;
      }

      // 2016 Shin Godzilla haunting, pained skyward howl:
      // Strained 1954/2016 bowed-metal groan breaking into a quivering minor-interval wail & hollow mournful moan
      if (kaijuId === 'shingodzilla') {
        const dur = 2.65;
        this._duckMusic(0.32, 2.25, 0.72);

        const shinBus = ctx.createGain();
        shinBus.gain.value = 1.0;
        const ceiling = ctx.createBiquadFilter();
        ceiling.type = 'lowpass';
        ceiling.Q.value = 0.75;
        ceiling.frequency.setValueAtTime(1680, now);
        ceiling.frequency.exponentialRampToValueAtTime(1280, now + 0.95);
        ceiling.frequency.exponentialRampToValueAtTime(480, now + dur);
        ceiling.connect(shinBus);
        shinBus.connect(out);
        if (this.sfxHallSend) shinBus.connect(this.sfxHallSend);
        if (this.roarEchoIn) shinBus.connect(this.roarEchoIn);

        const drive = ctx.createGain();
        drive.gain.value = 0.44;
        const shaper = ctx.createWaveShaper();
        shaper.curve = this.roarCurve;
        drive.connect(shaper);

        // Dual tortured vocal-tract formants: strained wail formant + deep hollow cavernous howl
        const wailBp = ctx.createBiquadFilter();
        wailBp.type = 'bandpass';
        wailBp.Q.value = 3.1;
        wailBp.frequency.setValueAtTime(760, now);
        wailBp.frequency.exponentialRampToValueAtTime(1240, now + 0.44);
        wailBp.frequency.exponentialRampToValueAtTime(980, now + 1.05);
        wailBp.frequency.exponentialRampToValueAtTime(340, now + dur);

        const wailG = ctx.createGain();
        wailG.gain.setValueAtTime(0.001, now);
        wailG.gain.linearRampToValueAtTime(0.24, now + 0.14);
        wailG.gain.setValueAtTime(0.22, now + 0.95);
        wailG.gain.exponentialRampToValueAtTime(0.001, now + dur);

        const hollowBp = ctx.createBiquadFilter();
        hollowBp.type = 'bandpass';
        hollowBp.Q.value = 2.2;
        hollowBp.frequency.setValueAtTime(310, now);
        hollowBp.frequency.exponentialRampToValueAtTime(520, now + 0.46);
        hollowBp.frequency.exponentialRampToValueAtTime(360, now + 1.18);
        hollowBp.frequency.exponentialRampToValueAtTime(125, now + dur);

        const hollowG = ctx.createGain();
        hollowG.gain.setValueAtTime(0.001, now);
        hollowG.gain.linearRampToValueAtTime(0.28, now + 0.18);
        hollowG.gain.setValueAtTime(0.28, now + 1.10);
        hollowG.gain.exponentialRampToValueAtTime(0.001, now + dur);

        shaper.connect(wailBp); wailBp.connect(wailG); wailG.connect(ceiling);
        shaper.connect(hollowBp); hollowBp.connect(hollowG); hollowG.connect(ceiling);

        // Shuddering agonized vocal-cord tremor LFO (quivering pain break!)
        const tremor = ctx.createOscillator();
        const tremorDepth = ctx.createGain();
        tremor.type = 'sine';
        tremor.frequency.setValueAtTime(12, now);
        tremor.frequency.linearRampToValueAtTime(19, now + 0.55);
        tremor.frequency.exponentialRampToValueAtTime(6.5, now + dur);
        tremorDepth.gain.setValueAtTime(16, now);
        tremorDepth.gain.linearRampToValueAtTime(28, now + 0.65);
        tremorDepth.gain.exponentialRampToValueAtTime(6, now + dur);
        tremor.connect(tremorDepth);
        tremor.start(now); tremor.stop(now + dur + 0.05);

        // 3 dissonant bowed-string voices (minor-2nd + stretched tritone) rising into a pained break then collapsing into a hollow moan
        const voices = [
          { type: 'sawtooth', gain: 0.92, f: [122, 212, 198, 146, 162, 92, 46] },
          { type: 'sawtooth', gain: 0.66, f: [130, 226, 214, 155, 174, 98, 49] }, // tragic minor-2nd dissonance!
          { type: 'triangle', gain: 0.54, f: [184, 318, 292, 218, 240, 138, 69] }
        ];
        for (let i = 0; i < voices.length; i++) {
          const v = voices[i];
          const osc = ctx.createOscillator();
          const vg = ctx.createGain();
          osc.type = v.type;
          vg.gain.value = v.gain;
          osc.frequency.setValueAtTime(v.f[0], now);
          osc.frequency.exponentialRampToValueAtTime(v.f[1], now + 0.42);
          osc.frequency.exponentialRampToValueAtTime(v.f[2], now + 0.78);
          osc.frequency.exponentialRampToValueAtTime(v.f[3], now + 0.96); // pained voice-crack dip
          osc.frequency.exponentialRampToValueAtTime(v.f[4], now + 1.18); // straining cry surge
          osc.frequency.exponentialRampToValueAtTime(v.f[5], now + 1.88);
          osc.frequency.exponentialRampToValueAtTime(v.f[6], now + dur);
          tremorDepth.connect(osc.frequency);
          osc.connect(vg); vg.connect(drive);
          osc.start(now); osc.stop(now + dur + 0.05);
        }

        // Deep mournful sub-bass chest groan
        const sub = ctx.createOscillator();
        const subLp = ctx.createBiquadFilter();
        subLp.type = 'lowpass';
        subLp.frequency.value = 185;
        const subG = ctx.createGain();
        sub.type = 'sawtooth';
        sub.frequency.setValueAtTime(64, now);
        sub.frequency.exponentialRampToValueAtTime(86, now + 0.44);
        sub.frequency.exponentialRampToValueAtTime(62, now + 1.15);
        sub.frequency.exponentialRampToValueAtTime(26, now + dur);
        subG.gain.setValueAtTime(0.001, now);
        subG.gain.linearRampToValueAtTime(0.24, now + 0.16);
        subG.gain.setValueAtTime(0.24, now + 1.05);
        subG.gain.exponentialRampToValueAtTime(0.001, now + dur);
        sub.connect(subLp); subLp.connect(subG); subG.connect(shinBus);
        sub.start(now); sub.stop(now + dur + 0.05);

        // Ragged wheezing scarred-gill breath rattle
        const rasp = ctx.createBufferSource();
        rasp.buffer = this.noiseBuffer;
        rasp.loop = true;
        const raspBp = ctx.createBiquadFilter();
        raspBp.type = 'bandpass';
        raspBp.Q.value = 2.0;
        raspBp.frequency.setValueAtTime(480, now);
        raspBp.frequency.exponentialRampToValueAtTime(720, now + 0.48);
        raspBp.frequency.exponentialRampToValueAtTime(175, now + dur);
        const raspG = ctx.createGain();
        raspG.gain.setValueAtTime(0.001, now);
        raspG.gain.linearRampToValueAtTime(0.15, now + 0.12);
        raspG.gain.setValueAtTime(0.14, now + 1.00);
        raspG.gain.exponentialRampToValueAtTime(0.001, now + dur);
        rasp.connect(raspBp); raspBp.connect(raspG); raspG.connect(shinBus);
        rasp.start(now, Math.random() * 0.8); rasp.stop(now + dur + 0.05);
        return;
      }

      const dur = 2.45;
      this._duckMusic(0.36, 2.05, 0.65);

      // Soft-attenuated asymmetric waveshaper eliminates quantization grain/clipping
      const roarDrive = ctx.createGain();
      roarDrive.gain.value = 0.42;
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.roarCurve;

      // Dual formant vocal tract:
      // 1) "SKREE" metallic bow-resin screech formant (nasal reed bite sweeping down into throat)
      const screechFormant = ctx.createBiquadFilter();
      screechFormant.type = 'bandpass';
      screechFormant.Q.value = 3.5;
      screechFormant.frequency.setValueAtTime(1020, now);
      screechFormant.frequency.exponentialRampToValueAtTime(1620, now + 0.24);
      screechFormant.frequency.exponentialRampToValueAtTime(1380, now + 0.52);
      screechFormant.frequency.exponentialRampToValueAtTime(640, now + 0.82);
      screechFormant.frequency.exponentialRampToValueAtTime(220, now + dur);

      const screechGain = ctx.createGain();
      screechGain.gain.setValueAtTime(0.001, now);
      screechGain.gain.linearRampToValueAtTime(0.24, now + 0.06);
      screechGain.gain.setValueAtTime(0.21, now + 0.48);
      screechGain.gain.exponentialRampToValueAtTime(0.08, now + 0.92);
      screechGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      // 2) "-OONK" hollow cavern throat formant carrying the massive mid/low vowel body
      const throatFormant = ctx.createBiquadFilter();
      throatFormant.type = 'bandpass';
      throatFormant.Q.value = 2.1;
      throatFormant.frequency.setValueAtTime(420, now);
      throatFormant.frequency.exponentialRampToValueAtTime(640, now + 0.24);
      throatFormant.frequency.exponentialRampToValueAtTime(480, now + 0.58);
      throatFormant.frequency.exponentialRampToValueAtTime(310, now + 1.15);
      throatFormant.frequency.exponentialRampToValueAtTime(145, now + dur);

      const throatGain = ctx.createGain();
      throatGain.gain.setValueAtTime(0.001, now);
      throatGain.gain.linearRampToValueAtTime(0.25, now + 0.14);
      throatGain.gain.setValueAtTime(0.27, now + 0.72);
      throatGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      // Dry + canyon skyscraper slapback bus
      const roarBus = ctx.createGain();
      roarBus.gain.value = 1.0;
      const bodyCeiling = ctx.createBiquadFilter();
      bodyCeiling.type = 'lowpass';
      bodyCeiling.frequency.setValueAtTime(2900, now);
      bodyCeiling.frequency.exponentialRampToValueAtTime(720, now + dur);

      shaper.connect(screechFormant);
      screechFormant.connect(screechGain);
      screechGain.connect(bodyCeiling);

      shaper.connect(throatFormant);
      throatFormant.connect(throatGain);
      throatGain.connect(bodyCeiling);

      bodyCeiling.connect(roarBus);
      roarBus.connect(out);
      if (this.sfxHallSend) roarBus.connect(this.sfxHallSend);
      if (this.roarEchoIn) roarBus.connect(this.roarEchoIn);

      // 1. Sharp "SK-" rosin bow-bite attack transient (0.00 -> 0.09s)
      const biteSrc = ctx.createBufferSource();
      biteSrc.buffer = this.noiseBuffer;
      biteSrc.loop = true;
      const biteFilter = ctx.createBiquadFilter();
      biteFilter.type = 'bandpass';
      biteFilter.Q.value = 2.6;
      biteFilter.frequency.setValueAtTime(1450, now);
      biteFilter.frequency.exponentialRampToValueAtTime(2350, now + 0.045);
      biteFilter.frequency.exponentialRampToValueAtTime(980, now + 0.14);
      const biteGain = ctx.createGain();
      biteGain.gain.setValueAtTime(0.001, now);
      biteGain.gain.linearRampToValueAtTime(0.18, now + 0.014);
      biteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      biteSrc.connect(biteFilter);
      biteFilter.connect(biteGain);
      biteGain.connect(roarBus);
      biteSrc.start(now);
      biteSrc.stop(now + 0.18);

      // 2. Slowed resin-glove stick-slip FM + glottal ratchet
      const fmMod = ctx.createOscillator();
      const fmDepth = ctx.createGain();
      fmMod.type = 'triangle';
      fmMod.frequency.setValueAtTime(46, now);
      fmMod.frequency.exponentialRampToValueAtTime(34, now + 0.55);
      fmMod.frequency.exponentialRampToValueAtTime(15, now + dur);
      fmDepth.gain.setValueAtTime(95, now);
      fmDepth.gain.linearRampToValueAtTime(132, now + 0.56); // smooth string-chatter swell into -OONK
      fmDepth.gain.exponentialRampToValueAtTime(26, now + dur);
      fmMod.connect(fmDepth);

      // Primary bowed contrabass pitch contour:
      // rise into metallic SKREE (150->238Hz) -> iconic crack/bounce (154->180Hz) -> deep -OONK drop (54Hz)
      const wire1 = ctx.createOscillator();
      wire1.type = 'sawtooth';
      wire1.frequency.setValueAtTime(148, now);
      wire1.frequency.exponentialRampToValueAtTime(238, now + 0.24);
      wire1.frequency.exponentialRampToValueAtTime(222, now + 0.50);
      wire1.frequency.exponentialRampToValueAtTime(152, now + 0.62);
      wire1.frequency.exponentialRampToValueAtTime(178, now + 0.78);
      wire1.frequency.exponentialRampToValueAtTime(112, now + 1.45);
      wire1.frequency.exponentialRampToValueAtTime(54, now + dur);
      fmDepth.connect(wire1.frequency);

      // Stretched tritone-fifth metallic wire mode (~1.49x) for unmistakable iron-string SKREE overtone
      const wire2 = ctx.createOscillator();
      wire2.type = 'sawtooth';
      wire2.frequency.setValueAtTime(220, now);
      wire2.frequency.exponentialRampToValueAtTime(355, now + 0.24);
      wire2.frequency.exponentialRampToValueAtTime(331, now + 0.50);
      wire2.frequency.exponentialRampToValueAtTime(226, now + 0.62);
      wire2.frequency.exponentialRampToValueAtTime(265, now + 0.78);
      wire2.frequency.exponentialRampToValueAtTime(167, now + 1.45);
      wire2.frequency.exponentialRampToValueAtTime(80, now + dur);
      fmDepth.connect(wire2.frequency);

      // Upper stiff-wire stretched partial (~2.96x, sawtooth+filter avoids square-wave waveshaper aliasing static)
      const wire3 = ctx.createOscillator();
      wire3.type = 'sawtooth';
      const wire3Lp = ctx.createBiquadFilter();
      wire3Lp.type = 'lowpass';
      wire3Lp.frequency.setValueAtTime(2200, now);
      const wire3Gain = ctx.createGain();
      wire3.frequency.setValueAtTime(438, now);
      wire3.frequency.exponentialRampToValueAtTime(704, now + 0.24);
      wire3.frequency.exponentialRampToValueAtTime(656, now + 0.50);
      wire3.frequency.exponentialRampToValueAtTime(448, now + 0.66);
      wire3.frequency.exponentialRampToValueAtTime(295, now + 1.25);
      wire3Gain.gain.setValueAtTime(0.001, now);
      wire3Gain.gain.linearRampToValueAtTime(0.28, now + 0.05);
      wire3Gain.gain.setValueAtTime(0.24, now + 0.46);
      wire3Gain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      wire3.connect(wire3Lp);
      wire3Lp.connect(wire3Gain);

      const wire2Gain = ctx.createGain();
      wire2Gain.gain.value = 0.68;
      wire2.connect(wire2Gain);

      wire1.connect(roarDrive);
      wire2Gain.connect(roarDrive);
      wire3Gain.connect(roarDrive);
      roarDrive.connect(shaper);

      fmMod.start(now);
      wire1.start(now);
      wire2.start(now);
      wire3.start(now);
      fmMod.stop(now + dur + 0.05);
      wire1.stop(now + dur + 0.05);
      wire2.stop(now + dur + 0.05);
      wire3.stop(now + 1.3);

      // 3. Titanic sub-bass chest resonance (30-95 Hz) anchoring the -OONK weight
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(74, now);
      sub.frequency.exponentialRampToValueAtTime(92, now + 0.24);
      sub.frequency.exponentialRampToValueAtTime(76, now + 0.58);
      sub.frequency.exponentialRampToValueAtTime(52, now + 1.35);
      sub.frequency.exponentialRampToValueAtTime(29, now + dur);

      const subLp = ctx.createBiquadFilter();
      subLp.type = 'lowpass';
      subLp.frequency.value = 215;

      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.20, now + 0.12);
      subGain.gain.setValueAtTime(0.24, now + 0.65);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      sub.connect(subLp);
      subLp.connect(subGain);
      subGain.connect(roarBus);
      sub.start(now);
      sub.stop(now + dur + 0.05);

      // 4. Smooth filter-modulated glottal breath (zero sawtooth gain-click artifacts)
      const air = ctx.createBufferSource();
      air.buffer = this.noiseBuffer;
      air.loop = true;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(600, now);
      airFilter.frequency.exponentialRampToValueAtTime(440, now + 0.55);
      airFilter.frequency.exponentialRampToValueAtTime(165, now + dur);
      airFilter.Q.value = 1.8;

      const chatterLfo = ctx.createOscillator();
      const chatterDepth = ctx.createGain();
      chatterLfo.type = 'sine';
      chatterLfo.frequency.setValueAtTime(19, now);
      chatterLfo.frequency.exponentialRampToValueAtTime(8, now + dur);
      chatterDepth.gain.value = 85;
      chatterLfo.connect(chatterDepth);
      chatterDepth.connect(airFilter.frequency);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.001, now);
      airGain.gain.linearRampToValueAtTime(0.11, now + 0.10);
      airGain.gain.setValueAtTime(0.12, now + 0.70);
      airGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      air.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(roarBus);
      air.start(now);
      chatterLfo.start(now);
      air.stop(now + dur + 0.05);
      chatterLfo.stop(now + dur + 0.05);
    }

    playTeleport(delaySec = 0.14) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.28, delaySec + 0.65, 0.62);

      // 1) Departure alien cyber-warp phase zip (rising FM-shimmered sweep + vacuum pull)
      const depBus = ctx.createGain();
      depBus.gain.value = 1.0;
      const depLp = ctx.createBiquadFilter();
      depLp.type = 'lowpass';
      depLp.Q.value = 1.2;
      depLp.frequency.setValueAtTime(1650, now);
      depLp.frequency.exponentialRampToValueAtTime(920, now + delaySec + 0.16);
      depLp.connect(depBus);
      depBus.connect(out);
      if (this.sfxHallSend) depBus.connect(this.sfxHallSend);

      const warpOsc = ctx.createOscillator();
      const warpOsc2 = ctx.createOscillator();
      const fm = ctx.createOscillator();
      const fmGain = ctx.createGain();
      warpOsc.type = 'sawtooth';
      warpOsc2.type = 'triangle';
      warpOsc.frequency.setValueAtTime(210, now);
      warpOsc.frequency.exponentialRampToValueAtTime(840, now + delaySec);
      warpOsc2.frequency.setValueAtTime(315, now);
      warpOsc2.frequency.exponentialRampToValueAtTime(1260, now + delaySec);
      fm.type = 'sine';
      fm.frequency.setValueAtTime(36, now);
      fm.frequency.linearRampToValueAtTime(68, now + delaySec);
      fmGain.gain.setValueAtTime(34, now);
      fm.connect(fmGain);
      fmGain.connect(warpOsc.frequency);
      fmGain.connect(warpOsc2.frequency);

      const wGain = ctx.createGain();
      wGain.gain.setValueAtTime(0.001, now);
      wGain.gain.linearRampToValueAtTime(0.18, now + 0.025);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + delaySec + 0.06);
      warpOsc.connect(wGain);
      warpOsc2.connect(wGain);
      wGain.connect(depLp);
      warpOsc.start(now); warpOsc2.start(now); fm.start(now);
      warpOsc.stop(now + delaySec + 0.08);
      warpOsc2.stop(now + delaySec + 0.08);
      fm.stop(now + delaySec + 0.08);

      // Departure air-implosion whoosh
      const whoosh = ctx.createBufferSource();
      whoosh.buffer = this.noiseBuffer;
      const wBp = ctx.createBiquadFilter();
      wBp.type = 'bandpass';
      wBp.Q.value = 1.6;
      wBp.frequency.setValueAtTime(340, now);
      wBp.frequency.exponentialRampToValueAtTime(1400, now + delaySec);
      const whooshG = ctx.createGain();
      whooshG.gain.setValueAtTime(0.001, now);
      whooshG.gain.linearRampToValueAtTime(0.16, now + delaySec * 0.72);
      whooshG.gain.exponentialRampToValueAtTime(0.001, now + delaySec + 0.05);
      whoosh.connect(wBp); wBp.connect(whooshG); whooshG.connect(out);
      whoosh.start(now, Math.random() * 0.6, delaySec + 0.08);

      // 2) Arrival plasma rematerialization snap + tectonic shockwave thump
      const tArr = now + Math.max(0.02, delaySec);
      const arrSub = ctx.createOscillator();
      const arrSubG = ctx.createGain();
      arrSub.type = 'sine';
      arrSub.frequency.setValueAtTime(118, tArr);
      arrSub.frequency.exponentialRampToValueAtTime(26, tArr + 0.42);
      arrSubG.gain.setValueAtTime(0.001, tArr);
      arrSubG.gain.linearRampToValueAtTime(0.32, tArr + 0.012);
      arrSubG.gain.exponentialRampToValueAtTime(0.001, tArr + 0.46);
      arrSub.connect(arrSubG); arrSubG.connect(out);
      arrSub.start(tArr); arrSub.stop(tArr + 0.48);

      const snapOsc = ctx.createOscillator();
      const snapLp = ctx.createBiquadFilter();
      snapLp.type = 'lowpass';
      snapLp.frequency.setValueAtTime(1500, tArr);
      snapLp.frequency.exponentialRampToValueAtTime(320, tArr + 0.32);
      const snapG = ctx.createGain();
      snapOsc.type = 'sawtooth';
      snapOsc.frequency.setValueAtTime(760, tArr);
      snapOsc.frequency.exponentialRampToValueAtTime(135, tArr + 0.30);
      snapG.gain.setValueAtTime(0.001, tArr);
      snapG.gain.linearRampToValueAtTime(0.20, tArr + 0.014);
      snapG.gain.exponentialRampToValueAtTime(0.001, tArr + 0.34);
      snapOsc.connect(snapLp); snapLp.connect(snapG); snapG.connect(out);
      if (this.sfxHallSend) snapG.connect(this.sfxHallSend);
      snapOsc.start(tArr); snapOsc.stop(tArr + 0.36);

      const crackle = ctx.createBufferSource();
      crackle.buffer = this.noiseBuffer;
      const cBp = ctx.createBiquadFilter();
      cBp.type = 'bandpass';
      cBp.Q.value = 0.9;
      cBp.frequency.setValueAtTime(980, tArr);
      cBp.frequency.exponentialRampToValueAtTime(240, tArr + 0.38);
      const cG = ctx.createGain();
      cG.gain.setValueAtTime(0.001, tArr);
      cG.gain.linearRampToValueAtTime(0.22, tArr + 0.012);
      cG.gain.exponentialRampToValueAtTime(0.001, tArr + 0.40);
      crackle.connect(cBp); cBp.connect(cG); cG.connect(out);
      crackle.start(tArr, Math.random() * 0.8, 0.42);
    }

    playNuclearDetonation() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.18, 1.85, 0.82);

      // Brief eerie pressure-drop punch -> thunderous 2023 Ginza thermonuclear shockwave boom!
      const tBoom = now + 0.035;
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92, tBoom);
      sub.frequency.exponentialRampToValueAtTime(21, tBoom + 1.45);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.setValueAtTime(0.001, tBoom);
      subG.gain.linearRampToValueAtTime(0.46, tBoom + 0.025);
      subG.gain.exponentialRampToValueAtTime(0.001, tBoom + 1.65);
      sub.connect(subG); subG.connect(out);
      sub.start(now); sub.stop(tBoom + 1.70);

      // Rolling seismic nuclear blast roar
      const roar = ctx.createBufferSource();
      roar.buffer = this.noiseBuffer;
      roar.loop = true;
      const rLp = ctx.createBiquadFilter();
      rLp.type = 'lowpass';
      rLp.Q.value = 0.75;
      rLp.frequency.setValueAtTime(1450, tBoom);
      rLp.frequency.exponentialRampToValueAtTime(145, tBoom + 1.65);
      const rG = ctx.createGain();
      rG.gain.setValueAtTime(0.001, tBoom);
      rG.gain.linearRampToValueAtTime(0.38, tBoom + 0.022);
      rG.gain.exponentialRampToValueAtTime(0.001, tBoom + 1.72);
      roar.connect(rLp); rLp.connect(rG); rG.connect(out);
      if (this.sfxHallSend) rG.connect(this.sfxHallSend);
      roar.start(tBoom, Math.random() * 0.8, 1.76);
    }

    playPistonSlam() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Simultaneous heavy hydraulic KA-CHUNK slam-down right as ALL dorsal plates lock back in on fire!
      const slamSub = ctx.createOscillator();
      const slamSubG = ctx.createGain();
      slamSub.type = 'triangle';
      slamSub.frequency.setValueAtTime(145, now);
      slamSub.frequency.exponentialRampToValueAtTime(34, now + 0.15);
      slamSubG.gain.setValueAtTime(0.001, now);
      slamSubG.gain.linearRampToValueAtTime(0.36, now + 0.008);
      slamSubG.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      slamSub.connect(slamSubG); slamSubG.connect(out);
      slamSub.start(now); slamSub.stop(now + 0.19);

      const slamSnap = ctx.createBufferSource();
      slamSnap.buffer = this.noiseBuffer;
      const sBp = ctx.createBiquadFilter();
      sBp.type = 'bandpass';
      sBp.Q.value = 1.8;
      sBp.frequency.setValueAtTime(920, now);
      sBp.frequency.exponentialRampToValueAtTime(220, now + 0.13);
      const sSnapG = ctx.createGain();
      sSnapG.gain.setValueAtTime(0.001, now);
      sSnapG.gain.linearRampToValueAtTime(0.26, now + 0.005);
      sSnapG.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      slamSnap.connect(sBp); sBp.connect(sSnapG); sSnapG.connect(out);
      slamSnap.start(now, Math.random() * 0.5, 0.17);
    }

    playNuclearPulse() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.14, 1.9, 0.85);

      // 1995 Burning Godzilla Meltdown Pulse: titanic omnidirectional reactor discharge + seismic shockwave!
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, now);
      sub.frequency.exponentialRampToValueAtTime(22, now + 1.45);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(0.46, now + 0.025);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 1.60);
      sub.connect(subG); subG.connect(out);
      sub.start(now); sub.stop(now + 1.65);

      // Sweeping resonant nuclear pulse wave (harmonic sawtooth dive)
      const pulse = ctx.createOscillator();
      const pulse2 = ctx.createOscillator();
      const pLp = ctx.createBiquadFilter();
      pLp.type = 'lowpass';
      pLp.Q.value = 1.4;
      pLp.frequency.setValueAtTime(1600, now);
      pLp.frequency.exponentialRampToValueAtTime(180, now + 1.35);
      pulse.type = 'sawtooth';
      pulse2.type = 'triangle';
      pulse.frequency.setValueAtTime(260, now);
      pulse.frequency.exponentialRampToValueAtTime(48, now + 1.35);
      pulse2.frequency.setValueAtTime(390, now);
      pulse2.frequency.exponentialRampToValueAtTime(72, now + 1.35);
      const pG = ctx.createGain();
      pG.gain.setValueAtTime(0.001, now);
      pG.gain.linearRampToValueAtTime(0.32, now + 0.02);
      pG.gain.exponentialRampToValueAtTime(0.001, now + 1.42);
      pulse.connect(pLp); pulse2.connect(pLp); pLp.connect(pG); pG.connect(out);
      if (this.sfxHallSend) pG.connect(this.sfxHallSend);
      pulse.start(now); pulse2.start(now);
      pulse.stop(now + 1.46); pulse2.stop(now + 1.46);

      // Superheated thermal shockwave blast roar
      const blast = ctx.createBufferSource();
      blast.buffer = this.noiseBuffer;
      blast.loop = true;
      const bLp = ctx.createBiquadFilter();
      bLp.type = 'lowpass';
      bLp.frequency.setValueAtTime(1550, now);
      bLp.frequency.exponentialRampToValueAtTime(160, now + 1.55);
      const bG = ctx.createGain();
      bG.gain.setValueAtTime(0.001, now);
      bG.gain.linearRampToValueAtTime(0.38, now + 0.018);
      bG.gain.exponentialRampToValueAtTime(0.001, now + 1.62);
      blast.connect(bLp); bLp.connect(bG); bG.connect(out);
      blast.start(now, Math.random() * 0.7, 1.66);
    }

    playJetThruster(takingOff = true) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Kiryu jetpack turbine spool + pressurized rocket afterburner roar
      const turb = ctx.createOscillator();
      const turbLp = ctx.createBiquadFilter();
      turbLp.type = 'lowpass';
      turbLp.frequency.value = 1450;
      const turbG = ctx.createGain();
      turb.type = 'sawtooth';
      turb.frequency.setValueAtTime(takingOff ? 185 : 540, now);
      turb.frequency.exponentialRampToValueAtTime(takingOff ? 640 : 150, now + 0.44);
      turbG.gain.setValueAtTime(0.001, now);
      turbG.gain.linearRampToValueAtTime(takingOff ? 0.16 : 0.11, now + 0.04);
      turbG.gain.exponentialRampToValueAtTime(0.001, now + 0.50);
      turb.connect(turbLp); turbLp.connect(turbG); turbG.connect(out);
      turb.start(now); turb.stop(now + 0.52);

      const jet = ctx.createBufferSource();
      jet.buffer = this.noiseBuffer;
      const jBp = ctx.createBiquadFilter();
      jBp.type = 'bandpass';
      jBp.Q.value = 0.85;
      jBp.frequency.setValueAtTime(takingOff ? 360 : 880, now);
      jBp.frequency.exponentialRampToValueAtTime(takingOff ? 960 : 280, now + 0.52);
      const jG = ctx.createGain();
      jG.gain.setValueAtTime(0.001, now);
      jG.gain.linearRampToValueAtTime(takingOff ? 0.28 : 0.18, now + 0.03);
      jG.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      jet.connect(jBp); jBp.connect(jG); jG.connect(out);
      jet.start(now, Math.random() * 0.8, 0.62);
    }

    playAutocannonShot() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Crisp metallic Mechagodzilla rotary hand-gun punch
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.065);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      osc.connect(lp); lp.connect(g); g.connect(out);
      osc.start(now); osc.stop(now + 0.08);

      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(1150, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.055);
      const sG = ctx.createGain();
      sG.gain.setValueAtTime(0.001, now);
      sG.gain.linearRampToValueAtTime(0.13, now + 0.003);
      sG.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
      snap.connect(bp); bp.connect(sG); sG.connect(out);
      snap.start(now, Math.random() * 0.9, 0.07);
    }

    playRocketLaunch() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Punchy shoulder-pod rocket tube thump + whistling missile whoosh
      const th = ctx.createOscillator();
      const thG = ctx.createGain();
      th.type = 'triangle';
      th.frequency.setValueAtTime(145, now);
      th.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      thG.gain.setValueAtTime(0.001, now);
      thG.gain.linearRampToValueAtTime(0.18, now + 0.006);
      thG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      th.connect(thG); thG.connect(out);
      th.start(now); th.stop(now + 0.18);

      const whoosh = ctx.createBufferSource();
      whoosh.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(920, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.22);
      const wG = ctx.createGain();
      wG.gain.setValueAtTime(0.001, now);
      wG.gain.linearRampToValueAtTime(0.18, now + 0.015);
      wG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      whoosh.connect(bp); bp.connect(wG); wG.connect(out);
      whoosh.start(now, Math.random() * 0.9, 0.26);
    }

    playBurningToggle(isBurning) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.34, 0.75, 0.45);

      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sawtooth';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isBurning ? 420 : 680, now);
      lp.frequency.exponentialRampToValueAtTime(isBurning ? 960 : 180, now + 0.58);
      sub.frequency.setValueAtTime(isBurning ? 56 : 120, now);
      sub.frequency.exponentialRampToValueAtTime(isBurning ? 132 : 42, now + 0.55);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(isBurning ? 0.28 : 0.16, now + 0.03);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      sub.connect(lp); lp.connect(subG); subG.connect(out);
      sub.start(now); sub.stop(now + 0.65);

      // Pressurized nuclear steam-vent burst
      const steam = ctx.createBufferSource();
      steam.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.0;
      bp.frequency.setValueAtTime(isBurning ? 780 : 1120, now);
      bp.frequency.exponentialRampToValueAtTime(isBurning ? 340 : 420, now + 0.55);
      const sG = ctx.createGain();
      sG.gain.setValueAtTime(0.001, now);
      sG.gain.linearRampToValueAtTime(isBurning ? 0.24 : 0.16, now + 0.025);
      sG.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      steam.connect(bp); bp.connect(sG); sG.connect(out);
      steam.start(now, Math.random() * 0.7, 0.62);
    }

    playVineAttack(mode = 'sprout') {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const isWhip = mode === 'whip';

      // Earth-rupture / vine-whip thump
      const th = ctx.createOscillator();
      const thG = ctx.createGain();
      th.type = 'triangle';
      th.frequency.setValueAtTime(isWhip ? 145 : 115, now);
      th.frequency.exponentialRampToValueAtTime(34, now + 0.36);
      thG.gain.setValueAtTime(0.001, now);
      thG.gain.linearRampToValueAtTime(0.24, now + 0.012);
      thG.gain.exponentialRampToValueAtTime(0.001, now + 0.40);
      th.connect(thG); thG.connect(out);
      th.start(now); th.stop(now + 0.42);

      // Whipping foliage / thorny tearing crack
      const lashes = isWhip ? 3 : 2;
      for (let i = 0; i < lashes; i++) {
        const t = now + i * (isWhip ? 0.15 : 0.09);
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.5;
        bp.frequency.setValueAtTime(isWhip ? 980 : 620, t);
        bp.frequency.exponentialRampToValueAtTime(280, t + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.20, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        src.connect(bp); bp.connect(g); g.connect(out);
        src.start(t, (i * 0.29) % 1.1, 0.26);
      }
    }

    playBloomToggle(isBloomed) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Lush rustling leaf-fold whoosh + haunting resonant 1989 Biollante botanical chord
      const rustle = ctx.createBufferSource();
      rustle.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(isBloomed ? 440 : 880, now);
      bp.frequency.exponentialRampToValueAtTime(isBloomed ? 920 : 380, now + 0.52);
      const rG = ctx.createGain();
      rG.gain.setValueAtTime(0.001, now);
      rG.gain.linearRampToValueAtTime(0.18, now + 0.06);
      rG.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      rustle.connect(bp); bp.connect(rG); rG.connect(out);
      rustle.start(now, Math.random() * 0.8, 0.60);

      const notes = isBloomed ? [220, 330, 440] : [330, 247, 165];
      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(notes[i], now + i * 0.04);
        osc.frequency.exponentialRampToValueAtTime(notes[i] * (isBloomed ? 1.12 : 0.88), now + 0.62);
        g.gain.setValueAtTime(0.001, now + i * 0.04);
        g.gain.linearRampToValueAtTime(0.09, now + i * 0.04 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.66);
        osc.connect(g); g.connect(out);
        if (this.sfxHallSend) g.connect(this.sfxHallSend);
        osc.start(now + i * 0.04); osc.stop(now + 0.68);
      }
    }
  }

  return { SoundEngine };
})();
