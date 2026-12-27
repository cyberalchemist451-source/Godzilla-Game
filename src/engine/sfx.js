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
      this.fanfareBus = null;
      this.bassBus = null;
      this.stringsBus = null;
      this.musicTimer = null;
      this.musicStep = 0;
      this.nextNoteTime = 0;
      this.musicTheme = 'godzilla';
      this._primed = false;
      this._voiceBuffers = {};
      this._voiceLoading = {};
      this._activeVoiceClip = null;
      this._pendingVoicePlay = null;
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

        const fanfareLp = this.ctx.createBiquadFilter();
        fanfareLp.type = 'lowpass';
        fanfareLp.frequency.value = 1580;
        fanfareLp.Q.value = 0.65;
        fanfareLp.connect(this.musicGain);
        if (this.hallSend) fanfareLp.connect(this.hallSend);
        this.fanfareBus = fanfareLp;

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
        this.preloadVoices();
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
        const now = this.ctx.currentTime;
        const g = this.musicGain.gain;
        if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
        g.setTargetAtTime(this.musicEnabled ? 0.24 : 0, now, 0.06);
      }
      if (this.musicEnabled) {
        this.unlock();
      }
    }

    _getMusicTiming() {
      if (this.musicTheme === 'avengers' && typeof this._getAvengersTiming === 'function') {
        return this._getAvengersTiming();
      }
      return { stepDur: 0.147, totalSteps: 192 };
    }

    setMusicTheme(theme) {
      const nextTheme = theme === 'avengers' ? 'avengers' : 'godzilla';
      if (this.musicTheme === nextTheme) return;
      this.musicTheme = nextTheme;
      this.musicStep = 0;

      if (this.ctx) {
        const now = this.ctx.currentTime;
        if (this.musicGain) {
          const g = this.musicGain.gain;
          if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
          g.setTargetAtTime(0, now, 0.015);
          if (this.musicEnabled) {
            g.setTargetAtTime(0.24, now + 0.14, 0.045);
          }
        }
        this.nextNoteTime = now + 0.16;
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
          const { stepDur, totalSteps } = this._getMusicTiming();
          this._scheduleMusicStep(this.musicStep, this.nextNoteTime);
          this.nextNoteTime += stepDur;
          this.musicStep = (this.musicStep + 1) % totalSteps;
        }
      }, 70);
    }

    _midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    _scheduleMusicStep(step, t) {
      if (this.musicTheme === 'avengers' && typeof this._scheduleAvengersStep === 'function') {
        return this._scheduleAvengersStep(step, t);
      }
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

    playCrabChitter(angry = false) {
      if (!this.isReady() || this.muted) return;
      const nowMs = performance.now();
      if (nowMs - (this.lastCrabTime || 0) < (angry ? 260 : 420)) return;
      this.lastCrabTime = nowMs;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Crisp chitin mandible snap + eerie Micro-Oxygen hiss
      const clicks = angry ? [0, 0.045, 0.09] : [0, 0.055];
      for (let i = 0; i < clicks.length; i++) {
        const t = now + clicks[i];
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(angry ? 1120 - i * 140 : 780, t);
        o.frequency.exponentialRampToValueAtTime(290, t + 0.032);
        g.gain.setValueAtTime(angry ? 0.055 : 0.036, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
        o.connect(g); g.connect(out);
        o.start(t); o.stop(t + 0.042);
      }

      if (angry) {
        const hiss = ctx.createBufferSource();
        hiss.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1950, now);
        bp.frequency.exponentialRampToValueAtTime(760, now + 0.14);
        bp.Q.value = 1.6;
        const hG = ctx.createGain();
        hG.gain.setValueAtTime(0.05, now);
        hG.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        hiss.connect(bp); bp.connect(hG); hG.connect(out);
        hiss.start(now, 0.02, 0.16);
      }
    }

    playMicroOxygenSpit() {
      if (!this.isReady() || this.muted) return;
      const nowMs = performance.now();
      if (nowMs - (this.lastSpitTime || 0) < 160) return;
      this.lastSpitTime = nowMs;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g); g.connect(out);
      osc.start(now); osc.stop(now + 0.13);
    }

    playGunshot() {
      if (!this.isReady()) return;
      const nowMs = performance.now();
      if (nowMs - (this.lastGunTime || 0) < 55) return;
      this.lastGunTime = nowMs;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = 'square';
      click.frequency.setValueAtTime(920, now);
      click.frequency.exponentialRampToValueAtTime(180, now + 0.045);
      clickGain.gain.setValueAtTime(0.07, now);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      click.connect(clickGain);
      clickGain.connect(out);
      click.start(now);
      click.stop(now + 0.055);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1800, now);
      bp.Q.value = 0.8;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.09, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      noise.start(now, 0.02, 0.06);
    }

    playPunch(hit = true) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Servo hydraulic arm whip into strike
      const swish = ctx.createBufferSource();
      swish.buffer = this.noiseBuffer;
      const sBp = ctx.createBiquadFilter();
      sBp.type = 'bandpass';
      sBp.frequency.setValueAtTime(650, now);
      sBp.frequency.exponentialRampToValueAtTime(hit ? 1900 : 1200, now + 0.055);
      sBp.Q.value = 1.4;
      const sG = ctx.createGain();
      sG.gain.setValueAtTime(0.055, now);
      sG.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      swish.connect(sBp); sBp.connect(sG); sG.connect(out);
      swish.start(now, 0.04, 0.08);

      // Heavy titanium gauntlet thud
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hit ? 168 : 230, now);
      osc.frequency.exponentialRampToValueAtTime(hit ? 42 : 92, now + 0.11);
      gain.gain.setValueAtTime(hit ? 0.19 : 0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain); gain.connect(out);
      osc.start(now); osc.stop(now + 0.13);

      if (hit) {
        const clang = ctx.createOscillator();
        const cGain = ctx.createGain();
        clang.type = 'sine';
        clang.frequency.setValueAtTime(880, now);
        clang.frequency.exponentialRampToValueAtTime(510, now + 0.08);
        cGain.gain.setValueAtTime(0.065, now);
        cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        clang.connect(cGain); cGain.connect(out);
        if (this.sfxHallSend) cGain.connect(this.sfxHallSend);
        clang.start(now); clang.stop(now + 0.10);
      }
    }

    playArmorStep(sprint = false) {
      if (!this.isReady() || this.muted) return;
      const nowMs = performance.now();
      if (nowMs - (this.lastArmorStepTime || 0) < (sprint ? 165 : 230)) return;
      this.lastArmorStepTime = nowMs;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const thud = ctx.createOscillator();
      const tG = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(sprint ? 98 : 80, now);
      thud.frequency.exponentialRampToValueAtTime(32, now + 0.08);
      tG.gain.setValueAtTime(sprint ? 0.068 : 0.044, now);
      tG.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      thud.connect(tG); tG.connect(out);
      thud.start(now); thud.stop(now + 0.095);

      // Low mechanical titanium boot knock
      const clack = ctx.createOscillator();
      const cG = ctx.createGain();
      clack.type = 'triangle';
      clack.frequency.setValueAtTime(sprint ? 360 : 280, now);
      clack.frequency.exponentialRampToValueAtTime(125, now + 0.036);
      cG.gain.setValueAtTime(sprint ? 0.024 : 0.016, now);
      cG.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
      clack.connect(cG); cG.connect(out);
      clack.start(now); clack.stop(now + 0.046);
    }

    playRepulsorCharge(duration = 0.55) {
      if (!this.isReady()) return;
      this.stopRepulsorCharge();
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const dur = Math.max(0.25, duration);
      const tMid = now + dur * 0.45;
      const tPeak = now + dur;
      const tEnd = now + dur + 0.08;

      const activeOscs = [];
      const activeGains = [];
      const activeBufs = [];

      // 1. Movie mechanical gauntlet servo ratchets & palm plate lock-ins (3 crisp metallic ticks)
      const ratchetSteps = [
        [0, 620, 240, 0.062],
        [Math.min(0.085, dur * 0.16), 790, 310, 0.058],
        [Math.min(0.17, dur * 0.32), 980, 360, 0.068]
      ];
      for (const [off, f0, f1, amp] of ratchetSteps) {
        const t = now + off;
        const click = ctx.createOscillator();
        const cG = ctx.createGain();
        click.type = 'triangle';
        click.frequency.setValueAtTime(f0, t);
        click.frequency.exponentialRampToValueAtTime(f1, t + 0.045);
        cG.gain.setValueAtTime(amp, t);
        cG.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        click.connect(cG); cG.connect(out);
        click.start(t); click.stop(t + 0.06);
        activeOscs.push(click); activeGains.push(cG);
      }

      // Pneumatic/mechanical gear actuator slide during wrist articulate
      const mechNoise = ctx.createBufferSource();
      mechNoise.buffer = this.noiseBuffer;
      const mBp = ctx.createBiquadFilter();
      mBp.type = 'bandpass';
      mBp.frequency.setValueAtTime(950, now);
      mBp.frequency.exponentialRampToValueAtTime(1650, now + Math.min(0.24, dur * 0.45));
      mBp.Q.value = 1.6;
      const mG = ctx.createGain();
      mG.gain.setValueAtTime(0.001, now);
      mG.gain.linearRampToValueAtTime(0.055, now + 0.04);
      mG.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.28, dur * 0.55));
      mechNoise.connect(mBp); mBp.connect(mG); mG.connect(out);
      mechNoise.start(now, 0.02, Math.min(0.30, dur * 0.58));
      activeBufs.push(mechNoise); activeGains.push(mG);

      // 2. Deeper-octave iconic 2008 Mark III capacitor whine (175 -> 860 Hz sine core)
      const whine = ctx.createOscillator();
      const whineGain = ctx.createGain();
      whine.type = 'sine';
      whine.frequency.setValueAtTime(175, now);
      whine.frequency.exponentialRampToValueAtTime(380, tMid);
      whine.frequency.exponentialRampToValueAtTime(860, tPeak);
      whineGain.gain.setValueAtTime(0.001, now);
      whineGain.gain.exponentialRampToValueAtTime(0.065, now + Math.min(0.14, dur * 0.28));
      whineGain.gain.exponentialRampToValueAtTime(0.125, tPeak);
      whineGain.gain.exponentialRampToValueAtTime(0.001, tEnd);
      whine.connect(whineGain); whineGain.connect(out);
      if (this.sfxHallSend) whineGain.connect(this.sfxHallSend);
      whine.start(now); whine.stop(tEnd + 0.02);
      activeOscs.push(whine); activeGains.push(whineGain);

      // 3. Clean upper harmonic glow (350 -> 1720 Hz, well below shrill whistle range)
      const coil = ctx.createOscillator();
      const coilGain = ctx.createGain();
      coil.type = 'triangle';
      coil.frequency.setValueAtTime(350, now);
      coil.frequency.exponentialRampToValueAtTime(760, tMid);
      coil.frequency.exponentialRampToValueAtTime(1720, tPeak);
      coilGain.gain.setValueAtTime(0.001, now);
      coilGain.gain.exponentialRampToValueAtTime(0.025, now + dur * 0.35);
      coilGain.gain.exponentialRampToValueAtTime(0.052, tPeak);
      coilGain.gain.exponentialRampToValueAtTime(0.001, tEnd);
      coil.connect(coilGain); coilGain.connect(out);
      coil.start(now); coil.stop(tEnd + 0.02);
      activeOscs.push(coil); activeGains.push(coilGain);

      // 4. Heavy mechanical gyro / flywheel spool underneath (88 -> 410 Hz warm lowpassed saw)
      const harm = ctx.createOscillator();
      const harmFilter = ctx.createBiquadFilter();
      const harmGain = ctx.createGain();
      harm.type = 'sawtooth';
      harm.frequency.setValueAtTime(88, now);
      harm.frequency.exponentialRampToValueAtTime(410, tPeak);
      harmFilter.type = 'lowpass';
      harmFilter.frequency.setValueAtTime(240, now);
      harmFilter.frequency.exponentialRampToValueAtTime(1150, tPeak);
      harmFilter.Q.value = 1.8;
      harmGain.gain.setValueAtTime(0.001, now);
      harmGain.gain.exponentialRampToValueAtTime(0.042, now + dur * 0.35);
      harmGain.gain.exponentialRampToValueAtTime(0.088, tPeak);
      harmGain.gain.exponentialRampToValueAtTime(0.001, tEnd);
      harm.connect(harmFilter); harmFilter.connect(harmGain); harmGain.connect(out);
      harm.start(now); harm.stop(tEnd + 0.02);
      activeOscs.push(harm); activeGains.push(harmGain);

      this._repulsorCharge = { oscs: activeOscs, gains: activeGains, bufs: activeBufs };
    }

    stopRepulsorCharge() {
      if (!this._repulsorCharge || !this.ctx) return;
      const now = this.ctx.currentTime;
      const rc = this._repulsorCharge;
      this._repulsorCharge = null;
      try {
        for (const g of rc.gains) g.gain.setTargetAtTime(0.0001, now, 0.02);
        for (const o of rc.oscs) o.stop(now + 0.06);
        for (const b of rc.bufs) b.stop(now + 0.06);
      } catch (_) {}
    }

    playRepulsor() {
      if (!this.isReady()) return;
      const nowMs = performance.now();
      if (nowMs - (this.lastRepulsorTime || 0) < 90) return;
      this.lastRepulsorTime = nowMs;
      this._duckMusic(0.56, 0.38, 0.50);
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // 1. Deeper-octave heavy sub-cannon concussion punch (135 -> 27 Hz)
      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(135, now);
      boom.frequency.exponentialRampToValueAtTime(27, now + 0.34);
      boomGain.gain.setValueAtTime(0.28, now);
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      boom.connect(boomGain); boomGain.connect(out);
      if (this.sfxHallSend) boomGain.connect(this.sfxHallSend);
      boom.start(now); boom.stop(now + 0.40);

      // 2. Deeper resonant plasma punch sweep (720 -> 54 Hz through warm closing filter)
      const blast = ctx.createOscillator();
      const bLp = ctx.createBiquadFilter();
      const blastGain = ctx.createGain();
      blast.type = 'sawtooth';
      blast.frequency.setValueAtTime(720, now);
      blast.frequency.exponentialRampToValueAtTime(54, now + 0.28);
      bLp.type = 'lowpass';
      bLp.frequency.setValueAtTime(1650, now);
      bLp.frequency.exponentialRampToValueAtTime(190, now + 0.29);
      bLp.Q.value = 1.4;
      blastGain.gain.setValueAtTime(0.18, now);
      blastGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
      blast.connect(bLp); bLp.connect(blastGain); blastGain.connect(out);
      if (this.sfxHallSend) blastGain.connect(this.sfxHallSend);
      blast.start(now); blast.stop(now + 0.33);

      // 3. Deeper metallic Mark III repulsor ring tail (960 -> 285 Hz)
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(960, now);
      chime.frequency.exponentialRampToValueAtTime(285, now + 0.34);
      chimeGain.gain.setValueAtTime(0.095, now);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      chime.connect(chimeGain); chimeGain.connect(out);
      if (this.sfxHallSend) chimeGain.connect(this.sfxHallSend);
      chime.start(now); chime.stop(now + 0.38);

      // 4. Breathy rocket-ignition explosive air blast
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1550, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 0.28);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
      noise.connect(lp); lp.connect(nGain); nGain.connect(out);
      if (this.sfxHallSend) nGain.connect(this.sfxHallSend);
      noise.start(now, 0.01, 0.32);
    }

    startRepulsorSustain() {
      if (!this.isReady() || this._repulsorSustain) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Deep warm chest-link rocket core + breathy filtered combustion burn (NO high synth whistle)
      const core = ctx.createOscillator();
      const coreGain = ctx.createGain();
      core.type = 'sine';
      core.frequency.setValueAtTime(72, now);

      const burnLow = ctx.createBufferSource();
      burnLow.buffer = this.noiseBuffer;
      burnLow.loop = true;
      const bLp = ctx.createBiquadFilter();
      bLp.type = 'lowpass';
      bLp.frequency.setValueAtTime(340, now);
      const lG = ctx.createGain();

      const burnBreath = ctx.createBufferSource();
      burnBreath.buffer = this.noiseBuffer;
      burnBreath.loop = true;
      const bBp = ctx.createBiquadFilter();
      bBp.type = 'bandpass';
      bBp.frequency.setValueAtTime(740, now);
      bBp.Q.value = 0.52;
      const bG = ctx.createGain();

      // Gentle 18 Hz combustion flutter so sustained beam sounds like a real breathy burn
      const flutter = ctx.createOscillator();
      const flDepth = ctx.createGain();
      flutter.type = 'sine';
      flutter.frequency.setValueAtTime(18, now);
      flDepth.gain.setValueAtTime(0.018, now);
      flutter.connect(flDepth);
      flDepth.connect(lG.gain);
      flDepth.connect(bG.gain);

      coreGain.gain.setValueAtTime(0.001, now);
      coreGain.gain.linearRampToValueAtTime(0.065, now + 0.07);
      lG.gain.setValueAtTime(0.001, now);
      lG.gain.linearRampToValueAtTime(0.078, now + 0.07);
      bG.gain.setValueAtTime(0.001, now);
      bG.gain.linearRampToValueAtTime(0.052, now + 0.07);

      core.connect(coreGain); coreGain.connect(out);
      burnLow.connect(bLp); bLp.connect(lG); lG.connect(out);
      burnBreath.connect(bBp); bBp.connect(bG); bG.connect(out);

      core.start(now); burnLow.start(now, 0.08); burnBreath.start(now, 0.42); flutter.start(now);
      this._repulsorSustain = { core, coreGain, burnLow, lG, burnBreath, bG, flutter };
    }

    stopRepulsorSustain(playTail = true) {
      if (!this._repulsorSustain || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const rs = this._repulsorSustain;
      this._repulsorSustain = null;
      try {
        rs.coreGain.gain.setTargetAtTime(0.0001, now, 0.03);
        rs.lG.gain.setTargetAtTime(0.0001, now, 0.03);
        rs.bG.gain.setTargetAtTime(0.0001, now, 0.03);
        rs.core.stop(now + 0.09);
        rs.burnLow.stop(now + 0.09);
        rs.burnBreath.stop(now + 0.09);
        rs.flutter.stop(now + 0.09);

        if (playTail) {
          const out = this.sfxBus || this.masterGain;
          const tail = ctx.createOscillator();
          const tG = ctx.createGain();
          tail.type = 'sine';
          tail.frequency.setValueAtTime(360, now);
          tail.frequency.exponentialRampToValueAtTime(84, now + 0.14);
          tG.gain.setValueAtTime(0.045, now);
          tG.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          tail.connect(tG); tG.connect(out);
          tail.start(now); tail.stop(now + 0.16);
        }
      } catch (_) {}
    }

    updateFlightThruster(power = 0.5, sprint = 0) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const p = Math.max(0.15, Math.min(1.4, power));
      const s = Math.max(0, Math.min(1, sprint));
      if (!this._flightThruster) {
        // Pure deep breathy rocket thruster burn + subtle sub-bass thrust (NO continuous vacuum whine!)
        const subOsc = ctx.createOscillator();
        const burnNoise = ctx.createBufferSource();
        const subNoise = ctx.createBufferSource();
        const flutter = ctx.createOscillator();
        const subOscGain = ctx.createGain();
        const burnGain = ctx.createGain();
        const subGain = ctx.createGain();
        const flDepth = ctx.createGain();
        const burnBp = ctx.createBiquadFilter();
        const lowF = ctx.createBiquadFilter();

        subOsc.type = 'sine';
        burnNoise.buffer = this.noiseBuffer; burnNoise.loop = true;
        subNoise.buffer = this.noiseBuffer; subNoise.loop = true;
        burnBp.type = 'bandpass'; burnBp.Q.value = 0.55;
        lowF.type = 'lowpass'; lowF.Q.value = 0.65;

        flutter.type = 'sine';
        flutter.frequency.setValueAtTime(14, now);
        flDepth.gain.setValueAtTime(0.008, now);
        flutter.connect(flDepth);
        flDepth.connect(burnGain.gain);

        subOsc.connect(subOscGain);
        burnNoise.connect(burnBp); burnBp.connect(burnGain);
        subNoise.connect(lowF); lowF.connect(subGain);

        subOscGain.connect(out);
        burnGain.connect(out);
        subGain.connect(out);

        subOsc.start(now); burnNoise.start(now, 0.12); subNoise.start(now, 0.55); flutter.start(now);
        this._flightThruster = { subOsc, burnNoise, subNoise, flutter, subOscGain, burnGain, subGain, burnBp, lowF, wasSprint: false };
      }
      const t = this._flightThruster;
      t.subOsc.frequency.setTargetAtTime(48 + p * 22 + s * 18, now, 0.08);
      t.burnBp.frequency.setTargetAtTime(320 + p * 220 + s * 340, now, 0.08);
      t.lowF.frequency.setTargetAtTime(165 + p * 115 + s * 125, now, 0.08);
      t.subOscGain.gain.setTargetAtTime(0.024 + p * 0.022 + s * 0.020, now, 0.08);
      t.burnGain.gain.setTargetAtTime(0.028 + p * 0.030 + s * 0.038, now, 0.08);
      t.subGain.gain.setTargetAtTime(0.040 + p * 0.042 + s * 0.044, now, 0.08);

      // Sonic intake boom when engaging Shift supersonic boost
      const nowSprint = s > 0.65;
      if (nowSprint && !t.wasSprint && performance.now() - (this.lastSupersonicTime || 0) > 1050) {
        this.lastSupersonicTime = performance.now();
        const kick = ctx.createOscillator();
        const kG = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(128, now);
        kick.frequency.exponentialRampToValueAtTime(34, now + 0.18);
        kG.gain.setValueAtTime(0.14, now);
        kG.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
        kick.connect(kG); kG.connect(out);
        kick.start(now); kick.stop(now + 0.21);
      }
      t.wasSprint = nowSprint;
    }

    stopFlightThruster() {
      if (!this._flightThruster || !this.ctx) return;
      const now = this.ctx.currentTime;
      const t = this._flightThruster;
      this._flightThruster = null;
      try {
        t.subOscGain.gain.setTargetAtTime(0.0001, now, 0.045);
        t.burnGain.gain.setTargetAtTime(0.0001, now, 0.045);
        t.subGain.gain.setTargetAtTime(0.0001, now, 0.045);
        t.subOsc.stop(now + 0.12);
        t.burnNoise.stop(now + 0.12);
        t.subNoise.stop(now + 0.12);
        t.flutter.stop(now + 0.12);
      } catch (_) {}
    }

    playUnibeamStart() {
      if (!this.isReady()) return;
      this.stopUnibeam(false);
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();
      const harmGain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(58, now);
      osc.frequency.exponentialRampToValueAtTime(215, now + 0.28);

      harm.type = 'sine';
      harm.frequency.setValueAtTime(195, now);
      harm.frequency.exponentialRampToValueAtTime(720, now + 0.28);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.10, now + 0.22);
      harmGain.gain.setValueAtTime(0.001, now);
      harmGain.gain.linearRampToValueAtTime(0.06, now + 0.24);

      osc.connect(gain); gain.connect(out);
      harm.connect(harmGain); harmGain.connect(out);
      if (this.sfxHallSend) harmGain.connect(this.sfxHallSend);

      osc.start(now); harm.start(now);
      this._unibeamAudio = { osc, harm, gain, harmGain };
    }

    startUnibeamFire() {
      if (!this.isReady() || this._unibeamBeam) return;
      this._duckMusic(0.50, 0.48, 0.55);
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Deeper-octave chest cannon concussion blast
      const hit = ctx.createOscillator();
      const hG = ctx.createGain();
      hit.type = 'sine';
      hit.frequency.setValueAtTime(125, now);
      hit.frequency.exponentialRampToValueAtTime(28, now + 0.34);
      hG.gain.setValueAtTime(0.28, now);
      hG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      hit.connect(hG); hG.connect(out);
      if (this.sfxHallSend) hG.connect(this.sfxHallSend);
      hit.start(now); hit.stop(now + 0.40);

      // Deep sustained sub-core + wide breathy rocket burn
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(46, now);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(0.11, now + 0.05);

      const roarLow = ctx.createBufferSource();
      roarLow.buffer = this.noiseBuffer; roarLow.loop = true;
      const rLp = ctx.createBiquadFilter();
      rLp.type = 'lowpass'; rLp.frequency.setValueAtTime(360, now);
      const lG = ctx.createGain();
      lG.gain.setValueAtTime(0.001, now);
      lG.gain.linearRampToValueAtTime(0.11, now + 0.05);

      const roarBreath = ctx.createBufferSource();
      roarBreath.buffer = this.noiseBuffer; roarBreath.loop = true;
      const rBp = ctx.createBiquadFilter();
      rBp.type = 'bandpass'; rBp.frequency.setValueAtTime(680, now); rBp.Q.value = 0.52;
      const bG = ctx.createGain();
      bG.gain.setValueAtTime(0.001, now);
      bG.gain.linearRampToValueAtTime(0.072, now + 0.05);

      sub.connect(subG); subG.connect(out);
      roarLow.connect(rLp); rLp.connect(lG); lG.connect(out);
      roarBreath.connect(rBp); rBp.connect(bG); bG.connect(out);
      if (this.sfxHallSend) bG.connect(this.sfxHallSend);

      sub.start(now); roarLow.start(now, 0.05); roarBreath.start(now, 0.32);
      this._unibeamBeam = { sub, subG, roarLow, lG, roarBreath, bG };
    }

    stopUnibeam(playTail = true) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (this._unibeamAudio) {
        const ua = this._unibeamAudio;
        this._unibeamAudio = null;
        try {
          ua.gain.gain.setTargetAtTime(0.0001, now, 0.03);
          ua.harmGain.gain.setTargetAtTime(0.0001, now, 0.03);
          ua.osc.stop(now + 0.09);
          ua.harm.stop(now + 0.09);
        } catch (_) {}
      }
      if (this._unibeamBeam) {
        const ub = this._unibeamBeam;
        this._unibeamBeam = null;
        try {
          ub.subG.gain.setTargetAtTime(0.0001, now, 0.035);
          ub.lG.gain.setTargetAtTime(0.0001, now, 0.035);
          ub.bG.gain.setTargetAtTime(0.0001, now, 0.035);
          ub.sub.stop(now + 0.11);
          ub.roarLow.stop(now + 0.11);
          ub.roarBreath.stop(now + 0.11);
          if (playTail) {
            const out = this.sfxBus || this.masterGain;
            const down = ctx.createOscillator();
            const dG = ctx.createGain();
            down.type = 'sine';
            down.frequency.setValueAtTime(260, now);
            down.frequency.exponentialRampToValueAtTime(52, now + 0.18);
            dG.gain.setValueAtTime(0.06, now);
            dG.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
            down.connect(dG); dG.connect(out);
            down.start(now); down.stop(now + 0.20);
          }
        } catch (_) {}
      }
    }

    playGroundSlam() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Dedicated bright metallic street-canyon reverb tail (keeps steely ring crisp above 820 Hz)
      const clangBus = ctx.createGain();
      clangBus.gain.setValueAtTime(1.0, now);
      clangBus.connect(out);
      if (this.sfxHallSend) clangBus.connect(this.sfxHallSend);

      const d1 = ctx.createDelay(0.4);
      const d2 = ctx.createDelay(0.4);
      d1.delayTime.value = 0.058;
      d2.delayTime.value = 0.132;
      const dLp = ctx.createBiquadFilter();
      dLp.type = 'lowpass';
      dLp.frequency.value = 2600;
      const fb = ctx.createGain();
      fb.gain.setValueAtTime(0.36, now);
      fb.gain.exponentialRampToValueAtTime(0.01, now + 1.05);
      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.34, now);
      wet.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      clangBus.connect(d1);
      d1.connect(d2);
      d2.connect(dLp);
      dLp.connect(fb);
      fb.connect(d1);
      dLp.connect(wet);
      wet.connect(out);

      // 1. Deep seismic armor-on-asphalt sub impact
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(108, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.32);
      subGain.gain.setValueAtTime(0.25, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      sub.connect(subGain); subGain.connect(out);
      if (this.sfxHallSend) subGain.connect(this.sfxHallSend);
      sub.start(now); sub.stop(now + 0.36);

      // 2. Dual inharmonic FM strikes: deep anvil body (192:311) + bright cold-rolled steel shell (542:1468)
      const fmSpecs = [
        { car: 192, mod: 311, depth0: 460, depth1: 28, amp: 0.21, dur: 0.34, carType: 'triangle' },
        { car: 542, mod: 1468, depth0: 920, depth1: 42, amp: 0.14, dur: 0.26, carType: 'sine' }
      ];
      for (const spec of fmSpecs) {
        const fmMod = ctx.createOscillator();
        const fmDepth = ctx.createGain();
        const fmCar = ctx.createOscillator();
        const fmOut = ctx.createGain();
        fmMod.type = 'sine';
        fmCar.type = spec.carType;
        fmMod.frequency.setValueAtTime(spec.mod, now);
        fmCar.frequency.setValueAtTime(spec.car, now);
        fmDepth.gain.setValueAtTime(spec.depth0, now);
        fmDepth.gain.exponentialRampToValueAtTime(spec.depth1, now + spec.dur * 0.65);
        fmOut.gain.setValueAtTime(spec.amp, now);
        fmOut.gain.exponentialRampToValueAtTime(0.001, now + spec.dur);
        fmMod.connect(fmDepth);
        fmDepth.connect(fmCar.frequency);
        fmCar.connect(fmOut);
        fmOut.connect(clangBus);
        fmMod.start(now); fmCar.start(now);
        fmMod.stop(now + spec.dur + 0.02); fmCar.stop(now + spec.dur + 0.02);
      }

      // 3. Steely titanium-alloy modal plate partials (dense upper steel harmonics over deep anvil ring)
      const modes = [
        [148, 0.20, 0.78, 'triangle'],
        [232, 0.17, 0.68, 'sine'],
        [376, 0.14, 0.56, 'sine'],
        [594, 0.12, 0.44, 'sine'],
        [868, 0.105, 0.36, 'sine'],
        [1184, 0.085, 0.30, 'sine'],
        [1590, 0.062, 0.24, 'sine'],
        [2140, 0.042, 0.18, 'sine']
      ];
      for (const [freq, amp, dur, type] of modes) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq * 1.012, now);
        osc.frequency.exponentialRampToValueAtTime(freq, now + 0.018);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g); g.connect(clangBus);
        osc.start(now); osc.stop(now + dur + 0.02);
      }

      // 4. Sharp steel-on-concrete transient crack + asphalt rubble crunch
      const clack = ctx.createBufferSource();
      clack.buffer = this.noiseBuffer;
      const clackBp = ctx.createBiquadFilter();
      clackBp.type = 'bandpass';
      clackBp.frequency.setValueAtTime(2200, now);
      clackBp.Q.value = 2.2;
      const clackG = ctx.createGain();
      clackG.gain.setValueAtTime(0.18, now);
      clackG.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      clack.connect(clackBp); clackBp.connect(clackG); clackG.connect(clangBus);
      clack.start(now, 0.01, 0.055);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.24);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.16, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(lp); lp.connect(nGain); nGain.connect(out);
      if (this.sfxHallSend) nGain.connect(this.sfxHallSend);
      noise.start(now, 0.02, 0.26);
    }

    _playHulkCreatureRoar(duration = 1.36, level = 0.26) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.36, Math.max(0.6, duration - 0.15), 0.62);

      // Human chest-belt glottal source (138 -> 94 Hz, NO 40Hz kaiju sub-bass) sculpted through "R -> AAAAH" vocal formants
      const rawBus = ctx.createGain();
      rawBus.gain.setValueAtTime(0.001, now);
      rawBus.gain.linearRampToValueAtTime(level, now + 0.045);
      rawBus.gain.setValueAtTime(level, now + duration * 0.35);
      rawBus.gain.exponentialRampToValueAtTime(0.001, now + duration);

      const vocalDrive = ctx.createWaveShaper();
      if (this.warmCurve) vocalDrive.curve = this.warmCurve;
      rawBus.connect(vocalDrive);

      // Parallel human vocal-tract formants: R onset (500/1100/1750 Hz) -> wide open belting AAAAH (780/1235/2520 Hz)
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass'; f1.Q.value = 4.5;
      f1.frequency.setValueAtTime(520, now);
      f1.frequency.linearRampToValueAtTime(785, now + 0.14);

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass'; f2.Q.value = 6.0;
      f2.frequency.setValueAtTime(1120, now);
      f2.frequency.linearRampToValueAtTime(1235, now + 0.14);

      const f3 = ctx.createBiquadFilter();
      f3.type = 'bandpass'; f3.Q.value = 8.0;
      f3.frequency.setValueAtTime(1750, now);
      f3.frequency.linearRampToValueAtTime(2520, now + 0.16);

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 95;

      const mix = ctx.createGain();
      mix.gain.value = 1.45;
      vocalDrive.connect(f1); f1.connect(hp);
      vocalDrive.connect(f2); f2.connect(hp);
      vocalDrive.connect(f3); f3.connect(hp);
      hp.connect(mix);
      mix.connect(out);
      if (this.roarEchoIn) mix.connect(this.roarEchoIn);
      if (this.sfxHallSend) mix.connect(this.sfxHallSend);

      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      vib.type = 'sine';
      vib.frequency.value = 34;
      vibG.gain.value = 11;
      vib.connect(vibG);
      vib.start(now); vib.stop(now + duration + 0.04);

      for (const [type, f0, fPeak, f1Val, gVal, det] of [
        ['sawtooth', 124, 152, 96, 0.56, 0],
        ['sawtooth', 126, 154, 98, 0.42, -11],
        ['triangle', 64, 76, 49, 0.22, 6] // gentle false-fold subharmonic rasp only
      ]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.detune.value = det;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.linearRampToValueAtTime(fPeak, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(f1Val, now + Math.max(0.28, duration - 0.05));
        if (type === 'sawtooth') vibG.connect(osc.frequency);
        g.gain.value = gVal;
        osc.connect(g); g.connect(rawBus);
        osc.start(now); osc.stop(now + duration + 0.04);
      }

      if (this.noiseBuffer) {
        const breath = ctx.createBufferSource();
        breath.buffer = this.noiseBuffer; breath.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.setValueAtTime(1450, now); bp.Q.value = 1.0;
        const bG = ctx.createGain();
        bG.gain.setValueAtTime(0, now);
        bG.gain.linearRampToValueAtTime(level * 0.48, now + 0.06);
        bG.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.28, duration - 0.06));
        breath.connect(bp); bp.connect(bG); bG.connect(out);
        breath.start(now, 0.12); breath.stop(now + duration);
      }
    }

    _voiceUrl(key) {
      if (key === 'hulk') return 'assets/audio/hulk-smash.mp3?v=voice3';
      if (key === 'hulkRoar') return 'assets/audio/hulk-roar.mp3?v=voice3';
      if (key === 'ironmonger') return 'assets/audio/ironmonger-scraps.mp3?v=voice1';
      if (key === 'ironman') return 'assets/audio/ironman-line.mp3?v=voice1';
      if (key === 'ashGroovy') return 'assets/audio/ash-groovy.mp3?v=ash1';
      if (key === 'ashHail') return 'assets/audio/ash-hail.mp3?v=ash1';
      if (key === 'ashSmart') return 'assets/audio/ash-smart.mp3?v=ash1';
      if (key === 'ashKlaatu') return 'assets/audio/ash-klaatu.mp3?v=ash1';
      if (key === 'skeletonCar') return 'assets/audio/skeleton-car.mp3?v=ash1';
      return null;
    }

    _preloadVoiceClip(key) {
      const url = this._voiceUrl(key);
      if (!url || !this.ctx || this._voiceBuffers[key] || this._voiceLoading[key]) return;
      if (typeof fetch !== 'function') return;
      this._voiceLoading[key] = fetch(url)
        .then((r) => (r && r.ok ? r.arrayBuffer() : null))
        .then((buf) => (buf && this.ctx ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) {
            this._voiceBuffers[key] = decoded;
            const pend = this._pendingVoicePlay;
            if (pend && pend.key === key && (Date.now() - pend.ts) < 1500) {
              this._pendingVoicePlay = null;
              this._playVoiceClip(pend.key, pend.opts);
            }
          }
        })
        .catch(() => {})
        .finally(() => { delete this._voiceLoading[key]; });
    }

    preloadVoices() {
      this._preloadVoiceClip('hulk');
      this._preloadVoiceClip('hulkRoar');
      this._preloadVoiceClip('ironmonger');
      this._preloadVoiceClip('ironman');
      this._preloadVoiceClip('ashGroovy');
      this._preloadVoiceClip('ashHail');
      this._preloadVoiceClip('ashSmart');
      this._preloadVoiceClip('ashKlaatu');
      this._preloadVoiceClip('skeletonCar');
    }

    _stopActiveVoiceClip() {
      const prev = this._activeVoiceClip;
      if (!prev || !this.ctx) return;
      this._activeVoiceClip = null;
      const now = this.ctx.currentTime;
      try { prev.gain.gain.setTargetAtTime(0, now, 0.004); } catch (_) {}
      try { prev.src.stop(now + 0.016); } catch (_) {}
    }

    _playVoiceClip(key, opts = {}) {
      if (this.muted || !this.isReady()) return false;
      const buf = this._voiceBuffers[key];
      if (!buf) {
        this._pendingVoicePlay = { key, opts, ts: Date.now() };
        this._preloadVoiceClip(key);
        return false;
      }
      this._pendingVoicePlay = null;
      this._stopActiveVoiceClip();
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = opts.playbackRate || 1.0;

      const gain = ctx.createGain();
      const vol = opts.gain ?? 0.95;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);

      let tail = src;
      if (opts.helmetPresence) {
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = opts.highpass || 120;
        const eq = ctx.createBiquadFilter();
        eq.type = 'peaking';
        eq.frequency.value = opts.peakFreq || 1800;
        eq.Q.value = 1.2;
        eq.gain.value = opts.peakGain || 3.2;
        tail.connect(hp);
        hp.connect(eq);
        tail = eq;
      }
      if (opts.grit && this.warmCurve) {
        const ws = ctx.createWaveShaper();
        ws.curve = this.warmCurve;
        ws.oversample = '2x';
        tail.connect(ws);
        tail = ws;
      }
      tail.connect(gain);
      gain.connect(out);
      if (opts.roarEcho && this.roarEchoIn) gain.connect(this.roarEchoIn);
      if (opts.hallSend && this.sfxHallSend) {
        const hG = ctx.createGain();
        hG.gain.value = opts.hallSend;
        gain.connect(hG);
        hG.connect(this.sfxHallSend);
      }

      this._duckMusic(opts.duck ?? 0.36, buf.duration + 0.15, 0.55);
      src.start(now, 0);
      this._activeVoiceClip = { src, gain, key };
      src.onended = () => {
        if (this._activeVoiceClip && this._activeVoiceClip.src === src) {
          this._activeVoiceClip = null;
        }
      };
      return true;
    }

    playHulkRoar(line = 'Hulk smash!') {
      if (this.muted) return;
      const played = this._playVoiceClip('hulk', {
        gain: 1.24,
        playbackRate: 1.0,
        grit: false,
        roarEcho: true,
        hallSend: 0.42,
        duck: 0.26
      });
      if (!played && typeof location !== 'undefined' && location.protocol === 'file:' && typeof speechSynthesis !== 'undefined') {
        try {
          speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(line);
          const voice = this._pickStaneVoice();
          if (voice) utter.voice = voice;
          utter.pitch = 0.52;
          utter.rate = 0.94;
          utter.volume = 1.0;
          speechSynthesis.speak(utter);
        } catch (_) {}
      }
      if (!played) this._playHulkCreatureRoar(1.18, 0.24);
    }

    playHulkJump(charge = 0.5, sprinting = false) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const c = Math.max(0.1, Math.min(1, charge));
      const sub = ctx.createOscillator();
      const g = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(64 + c * 28, now);
      sub.frequency.exponentialRampToValueAtTime(22, now + 0.24 + c * 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22 + c * 0.12, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28 + c * 0.16);
      sub.connect(g); g.connect(out);
      if (this.sfxHallSend) g.connect(this.sfxHallSend);
      sub.start(now); sub.stop(now + 0.48);

      if (this.noiseBuffer) {
        const nz = ctx.createBufferSource();
        nz.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(sprinting ? 720 : 520, now);
        const nG = ctx.createGain();
        nG.gain.setValueAtTime(0.001, now);
        nG.gain.linearRampToValueAtTime(0.14 + c * 0.08, now + 0.015);
        nG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        nz.connect(lp); lp.connect(nG); nG.connect(out);
        nz.start(now, Math.random() * 0.5, 0.26);
      }
    }

    playHulkStep(sprint = false) {
      if (!this.isReady() || this.muted) return;
      const nowMs = performance.now();
      if (nowMs - (this.lastHulkStepTime || 0) < (sprint ? 145 : 210)) return;
      this.lastHulkStepTime = nowMs;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Blunt heavy barefoot-on-asphalt THUD (punchy chest-band thump without sub-bass mud)
      const thud = ctx.createOscillator();
      const thudLp = ctx.createBiquadFilter();
      const tG = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(sprint ? 116 : 98, now);
      thud.frequency.exponentialRampToValueAtTime(34, now + (sprint ? 0.14 : 0.12));
      thudLp.type = 'lowpass';
      thudLp.frequency.setValueAtTime(sprint ? 340 : 280, now);
      tG.gain.setValueAtTime(0.001, now);
      tG.gain.linearRampToValueAtTime(sprint ? 0.28 : 0.20, now + 0.005);
      tG.gain.exponentialRampToValueAtTime(0.001, now + (sprint ? 0.15 : 0.13));
      thud.connect(thudLp); thudLp.connect(tG); tG.connect(out);
      thud.start(now); thud.stop(now + 0.17);

      // Subtle heavy weight body layer
      const sub = ctx.createOscillator();
      const sG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(sprint ? 82 : 70, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.13);
      sG.gain.setValueAtTime(0.001, now);
      sG.gain.linearRampToValueAtTime(sprint ? 0.22 : 0.15, now + 0.005);
      sG.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      sub.connect(sG); sG.connect(out);
      sub.start(now); sub.stop(now + 0.16);

      // Gritty asphalt heel-plant scuff
      if (this.noiseBuffer) {
        const sc = ctx.createBufferSource();
        sc.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(sprint ? 380 : 300, now);
        bp.frequency.exponentialRampToValueAtTime(125, now + 0.065);
        bp.Q.value = 0.85;
        const nG = ctx.createGain();
        nG.gain.setValueAtTime(0.001, now);
        nG.gain.linearRampToValueAtTime(sprint ? 0.14 : 0.095, now + 0.004);
        nG.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        sc.connect(bp); bp.connect(nG); nG.connect(out);
        sc.start(now, Math.random() * 0.5, 0.09);
      }
    }

    playHulkPunch(hit = true) {
      if (!this.isReady() || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Deep muscular air-whoosh swing (zero robotic servo chirp)
      if (this.noiseBuffer) {
        const swish = ctx.createBufferSource();
        swish.buffer = this.noiseBuffer;
        const sBp = ctx.createBiquadFilter();
        sBp.type = 'bandpass';
        sBp.frequency.setValueAtTime(hit ? 460 : 520, now);
        sBp.frequency.exponentialRampToValueAtTime(170, now + 0.11);
        sBp.Q.value = 0.75;
        const sG = ctx.createGain();
        sG.gain.setValueAtTime(0.001, now);
        sG.gain.linearRampToValueAtTime(hit ? 0.14 : 0.17, now + 0.012);
        sG.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        swish.connect(sBp); sBp.connect(sG); sG.connect(out);
        swish.start(now, Math.random() * 0.4, 0.14);
      }

      if (!hit) {
        // Heavy haymaker whiff air-thump
        const wh = ctx.createOscillator();
        const wG = ctx.createGain();
        wh.type = 'triangle';
        wh.frequency.setValueAtTime(98, now);
        wh.frequency.exponentialRampToValueAtTime(42, now + 0.10);
        wG.gain.setValueAtTime(0.001, now);
        wG.gain.linearRampToValueAtTime(0.11, now + 0.010);
        wG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        wh.connect(wG); wG.connect(out);
        wh.start(now); wh.stop(now + 0.12);
        return;
      }

      // Crushing Hulk WHAM impact: thick chest punch + broad kinetic smack + concrete crack (zero metallic bell plunk)
      const body = ctx.createOscillator();
      const bodyDrive = this.warmCurve ? ctx.createWaveShaper() : null;
      const bodyLp = ctx.createBiquadFilter();
      const bG = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(162, now);
      body.frequency.exponentialRampToValueAtTime(34, now + 0.22);
      bodyLp.type = 'lowpass';
      bodyLp.frequency.setValueAtTime(620, now);
      bodyLp.frequency.exponentialRampToValueAtTime(150, now + 0.24);
      bG.gain.setValueAtTime(0.001, now);
      bG.gain.linearRampToValueAtTime(0.46, now + 0.005);
      bG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      if (bodyDrive) {
        bodyDrive.curve = this.warmCurve;
        body.connect(bodyDrive); bodyDrive.connect(bodyLp);
      } else {
        body.connect(bodyLp);
      }
      bodyLp.connect(bG); bG.connect(out);
      if (this.sfxHallSend) bG.connect(this.sfxHallSend);
      body.start(now); body.stop(now + 0.28);

      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.28);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(0.40, now + 0.006);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      sub.connect(subG); subG.connect(out);
      sub.start(now); sub.stop(now + 0.32);

      if (this.noiseBuffer) {
        // Broad kinetic WHAM smack burst (980 -> 240 Hz noise crunch)
        const wham = ctx.createBufferSource();
        wham.buffer = this.noiseBuffer;
        const wBp = ctx.createBiquadFilter();
        wBp.type = 'bandpass';
        wBp.frequency.setValueAtTime(1020, now);
        wBp.frequency.exponentialRampToValueAtTime(250, now + 0.14);
        wBp.Q.value = 0.72;
        const wG = ctx.createGain();
        wG.gain.setValueAtTime(0.001, now);
        wG.gain.linearRampToValueAtTime(0.46, now + 0.003);
        wG.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        wham.connect(wBp); wBp.connect(wG); wG.connect(out);
        if (this.sfxHallSend) wG.connect(this.sfxHallSend);
        wham.start(now, Math.random() * 0.4, 0.19);

        // Low debris/impact rumble tail
        const crunch = ctx.createBufferSource();
        crunch.buffer = this.noiseBuffer;
        const cLp = ctx.createBiquadFilter();
        cLp.type = 'lowpass';
        cLp.frequency.setValueAtTime(1400, now);
        cLp.frequency.exponentialRampToValueAtTime(190, now + 0.34);
        const cG = ctx.createGain();
        cG.gain.setValueAtTime(0.001, now);
        cG.gain.linearRampToValueAtTime(0.28, now + 0.006);
        cG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        crunch.connect(cLp); cLp.connect(cG); cG.connect(out);
        if (this.sfxHallSend) cG.connect(this.sfxHallSend);
        crunch.start(now, Math.random() * 0.4, 0.38);
      }
    }

    playHulkImpact(heavy = true) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const dur = heavy ? 0.52 : 0.26;
      const level = heavy ? 0.34 : 0.20;

      // 1. Subterranean pavement-cratering sub bass drop (no metallic clang)
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(heavy ? 98 : 82, now);
      sub.frequency.exponentialRampToValueAtTime(20, now + dur * 0.85);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(level, now + 0.008);
      subG.gain.exponentialRampToValueAtTime(0.001, now + dur);
      sub.connect(subG); subG.connect(out);
      if (this.sfxHallSend) subG.connect(this.sfxHallSend);
      sub.start(now); sub.stop(now + dur + 0.04);

      // 2. Heavy blunt body punch + bass thud transient
      const body = ctx.createOscillator();
      const bodyLp = ctx.createBiquadFilter();
      const bodyG = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(heavy ? 142 : 118, now);
      body.frequency.exponentialRampToValueAtTime(34, now + 0.16);
      bodyLp.type = 'lowpass';
      bodyLp.frequency.setValueAtTime(heavy ? 480 : 340, now);
      bodyG.gain.setValueAtTime(0.001, now);
      bodyG.gain.linearRampToValueAtTime(level * 0.82, now + 0.006);
      bodyG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      body.connect(bodyLp); bodyLp.connect(bodyG); bodyG.connect(out);
      body.start(now); body.stop(now + 0.20);

      // 3. Concrete / asphalt fracture crunch & swirling dust tail
      if (this.noiseBuffer) {
        const crack = ctx.createBufferSource();
        crack.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(heavy ? 880 : 540, now);
        lp.frequency.exponentialRampToValueAtTime(140, now + dur);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.001, now);
        cg.gain.linearRampToValueAtTime(heavy ? 0.28 : 0.15, now + 0.006);
        cg.gain.exponentialRampToValueAtTime(0.001, now + dur);
        crack.connect(lp); lp.connect(cg); cg.connect(out);
        if (this.sfxHallSend) cg.connect(this.sfxHallSend);
        crack.start(now, Math.random() * 0.4, dur + 0.02);
      }

      // 4. Low guttural landing grunt on heavy Hulk landings
      if (heavy) {
        const grunt = ctx.createOscillator();
        const gp = ctx.createBiquadFilter();
        const gg = ctx.createGain();
        grunt.type = 'sawtooth';
        grunt.frequency.setValueAtTime(92, now);
        grunt.frequency.exponentialRampToValueAtTime(52, now + 0.28);
        gp.type = 'bandpass';
        gp.frequency.setValueAtTime(310, now);
        gp.Q.value = 1.8;
        gg.gain.setValueAtTime(0.001, now);
        gg.gain.linearRampToValueAtTime(0.095, now + 0.014);
        gg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        grunt.connect(gp); gp.connect(gg); gg.connect(out);
        grunt.start(now); grunt.stop(now + 0.30);
      }
    }

    startGammaCharge() {
      if (!this.isReady() || this._gammaCharge) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const hum = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const gain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      hum.type = 'sawtooth';
      hum.frequency.setValueAtTime(74, now);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(52, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, now);
      lp.Q.value = 1.6;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
      hum.connect(lp); sub.connect(lp);
      lp.connect(gain); gain.connect(out);
      hum.start(now); sub.start(now);
      this._gammaCharge = { hum, sub, gain, lp, tickAt: now + 0.12 };
    }

    updateGammaCharge(frac = 0, tier = 1) {
      if (!this._gammaCharge || !this.ctx) return;
      const gc = this._gammaCharge;
      const now = this.ctx.currentTime;
      const f = Math.max(0, Math.min(1, frac));
      gc.hum.frequency.setTargetAtTime(74 + f * 96 + tier * 14, now, 0.05);
      gc.sub.frequency.setTargetAtTime(52 + f * 38, now, 0.05);
      gc.lp.frequency.setTargetAtTime(320 + f * 920, now, 0.06);
      gc.gain.gain.setTargetAtTime(0.045 + f * 0.065, now, 0.05);
      // Subtle electric gamma crackle spark ticks at Tier 4 peak fury
      if (tier >= 4 && now >= gc.tickAt && this.noiseBuffer) {
        gc.tickAt = now + 0.08 + Math.random() * 0.09;
        const sp = this.ctx.createBufferSource();
        sp.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 1480 + Math.random() * 480; bp.Q.value = 2.6;
        const sG = this.ctx.createGain();
        sG.gain.setValueAtTime(0.001, now);
        sG.gain.linearRampToValueAtTime(0.042, now + 0.004);
        sG.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
        sp.connect(bp); bp.connect(sG); sG.connect(this.sfxBus || this.masterGain);
        sp.start(now, Math.random() * 0.8, 0.055);
      }
    }

    stopGammaCharge() {
      const gc = this._gammaCharge;
      if (!gc || !this.ctx) return;
      this._gammaCharge = null;
      const now = this.ctx.currentTime;
      try {
        gc.gain.gain.setTargetAtTime(0, now, 0.015);
        gc.hum.stop(now + 0.07);
        gc.sub.stop(now + 0.07);
      } catch (_) {}
    }

    _fadeVoiceKey(key, fadeSec = 0.05) {
      const prev = this._activeVoiceClip;
      if (!prev || prev.key !== key || !this.ctx) return;
      this._activeVoiceClip = null;
      const now = this.ctx.currentTime;
      try { prev.gain.gain.setTargetAtTime(0, now, Math.max(0.008, fadeSec * 0.32)); } catch (_) {}
      try { prev.src.stop(now + Math.max(0.03, fadeSec + 0.04)); } catch (_) {}
    }

    playHulkQuickRoar(frac = 0.2) {
      this.stopGammaCharge();
      if (!this.isReady()) return;
      const playedRoar = this._playVoiceClip('hulkRoar', {
        gain: 1.16,
        playbackRate: 1.22,
        grit: false,
        roarEcho: true,
        hallSend: 0.38,
        duck: 0.32
      });
      this._playHulkCreatureRoar(0.42, playedRoar ? 0.18 : 0.32);
    }

    playHulkGammaMaxRoar() {
      this.stopGammaCharge();
      if (!this.isReady()) return;
      const playedRoar = this._playVoiceClip('hulkRoar', {
        gain: 1.28,
        playbackRate: 0.98,
        grit: false,
        roarEcho: true,
        hallSend: 0.46,
        duck: 0.26
      });
      // Human "RAAAAAH!" formant backing layer sized to lead right into the 0.72s clap boom
      this._playHulkCreatureRoar(0.86, playedRoar ? 0.20 : 0.38);
    }

    playGammaSmash(tier = 1, skipRoar = false) {
      this.stopGammaCharge();
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Clear any lingering roar tail cleanly at impact so the explosion boom bursts at full headroom
      if (skipRoar) {
        this._fadeVoiceKey('hulkRoar', 0.06);
      } else {
        const playedRoar = this._playVoiceClip('hulkRoar', {
          gain: tier >= 3 ? 1.18 : 1.06,
          playbackRate: 1.14 - tier * 0.02,
          grit: false,
          roarEcho: true,
          hallSend: 0.38,
          duck: 0.32
        });
        this._playHulkCreatureRoar(0.68, playedRoar ? 0.16 : 0.28);
      }

      const scale = tier >= 4 ? 1.65 : tier === 3 ? 1.38 : tier === 2 ? 1.18 : 0.98;
      const dur = tier >= 4 ? 1.95 : tier === 3 ? 1.28 : tier === 2 ? 0.92 : 0.65;
      this._duckMusic(tier >= 4 ? 0.16 : 0.26, dur * 0.85, 0.75);

      // 1. Supersonic palm-clap transient snap + punch kick (cuts cleanly through on every speaker size)
      const kick = ctx.createOscillator();
      const kG = ctx.createGain();
      kick.type = 'triangle';
      kick.frequency.setValueAtTime(165 + tier * 18, now);
      kick.frequency.exponentialRampToValueAtTime(38, now + Math.min(0.45, dur * 0.45));
      kG.gain.setValueAtTime(0.001, now);
      kG.gain.linearRampToValueAtTime(Math.min(0.68, 0.42 * scale), now + 0.005);
      kG.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.65, dur * 0.62));
      kick.connect(kG); kG.connect(out);
      if (this.sfxHallSend) kG.connect(this.sfxHallSend);
      kick.start(now); kick.stop(now + Math.min(0.68, dur * 0.65));

      // 2. Deep seismic sub boom (stays clear above 34Hz highpass during the primary body)
      const sub = ctx.createOscillator();
      const sG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(124 + tier * 16, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + dur * 0.85);
      sG.gain.setValueAtTime(0.001, now);
      sG.gain.linearRampToValueAtTime(Math.min(0.64, 0.36 * scale), now + 0.012);
      sG.gain.exponentialRampToValueAtTime(0.001, now + dur);
      sub.connect(sG); sG.connect(out);
      if (this.sfxHallSend) sG.connect(this.sfxHallSend);
      sub.start(now); sub.stop(now + dur + 0.04);

      if (this.noiseBuffer) {
        // 3. Sharp supersonic clap crack right at fist collision (400-3400 Hz)
        const snap = ctx.createBufferSource();
        snap.buffer = this.noiseBuffer;
        const bpSnap = ctx.createBiquadFilter();
        bpSnap.type = 'bandpass';
        bpSnap.frequency.setValueAtTime(1850, now);
        bpSnap.frequency.exponentialRampToValueAtTime(420, now + 0.22);
        bpSnap.Q.value = 0.85;
        const snG = ctx.createGain();
        snG.gain.setValueAtTime(0.001, now);
        snG.gain.linearRampToValueAtTime(Math.min(0.62, 0.40 * scale), now + 0.003);
        snG.gain.exponentialRampToValueAtTime(0.001, now + 0.24 + tier * 0.04);
        snap.connect(bpSnap); bpSnap.connect(snG); snG.connect(out);
        if (this.sfxHallSend) snG.connect(this.sfxHallSend);
        snap.start(now, Math.random() * 0.4, 0.35 + tier * 0.04);

        // 4. Rolling thunderous fireball explosion & crumbling pavement debris roar
        const boom = ctx.createBufferSource();
        boom.buffer = this.noiseBuffer;
        boom.loop = true;
        const bLp = ctx.createBiquadFilter();
        bLp.type = 'lowpass';
        bLp.frequency.setValueAtTime(1950 + tier * 380, now);
        bLp.frequency.exponentialRampToValueAtTime(165, now + dur * 0.92);
        bLp.Q.value = 0.95;
        const bG = ctx.createGain();
        bG.gain.setValueAtTime(0.001, now);
        bG.gain.linearRampToValueAtTime(Math.min(0.65, 0.38 * scale), now + 0.008);
        bG.gain.setValueAtTime(Math.min(0.55, 0.30 * scale), now + Math.min(0.18, dur * 0.16));
        bG.gain.exponentialRampToValueAtTime(0.001, now + dur);
        boom.connect(bLp); bLp.connect(bG); bG.connect(out);
        if (this.roarEchoIn) bG.connect(this.roarEchoIn);
        if (this.sfxHallSend) bG.connect(this.sfxHallSend);
        boom.start(now, Math.random() * 0.5, dur + 0.04);
      }

      if (tier >= 4 && typeof this.playNuclearDetonation === 'function') {
        this.playNuclearDetonation();
      }
    }

    playIronManLine(line = 'I am... Iron man') {
      if (this.muted) return;
      const played = this._playVoiceClip('ironman', {
        gain: 0.95,
        playbackRate: 1.0,
        helmetPresence: true,
        highpass: 130,
        peakFreq: 2400,
        peakGain: 3.0,
        hallSend: 0.22,
        duck: 0.44
      });
      if (!played && typeof location !== 'undefined' && location.protocol === 'file:' && typeof speechSynthesis !== 'undefined') {
        try {
          speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(line);
          utter.rate = 0.92;
          utter.pitch = 0.82;
          utter.volume = 1;
          speechSynthesis.speak(utter);
        } catch (_) {}
      }
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      // Sleek HUD telemetry double-ping instead of raw square buzz
      for (const [offset, f0, f1] of [[0, 1180, 1580], [0.065, 1580, 1960]]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, now + offset);
        osc.frequency.exponentialRampToValueAtTime(f1, now + offset + 0.055);
        gain.gain.setValueAtTime(0.032, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
        osc.connect(gain); gain.connect(out);
        osc.start(now + offset); osc.stop(now + offset + 0.075);
      }
    }

    _pickStaneVoice() {
      if (typeof speechSynthesis === 'undefined' || typeof speechSynthesis.getVoices !== 'function') return null;
      const voices = speechSynthesis.getVoices() || [];
      if (!voices.length) return null;
      const en = voices.filter((v) => /^en/i.test(v.lang || ''));
      const pool = en.length ? en : voices;
      return pool.find((v) => /\b(david|mark|george|daniel|guy|arthur|james|ryan|richard|christopher|eric)\b/i.test(v.name || ''))
        || pool.find((v) => /male/i.test(v.name || ''))
        || pool[0];
    }

    /**
     * Angry Obadiah Stane (Jeff Bridges) delivery with instant restart
     * so rapid R-key taps cleanly reset to the opening "Tony..." syllable.
     */
    playIronMongerLine(line = 'Tony Stark built this in a cave! With a box of scraps!') {
      if (this.muted) return;
      const played = this._playVoiceClip('ironmonger', {
        gain: 1.02,
        playbackRate: 1.0,
        helmetPresence: true,
        highpass: 110,
        peakFreq: 1650,
        peakGain: 3.6,
        grit: true,
        hallSend: 0.20,
        duck: 0.36
      });
      if (!played && typeof location !== 'undefined' && location.protocol === 'file:' && typeof speechSynthesis !== 'undefined') {
        try {
          if (this._staneSpeechTimer) {
            clearTimeout(this._staneSpeechTimer);
            this._staneSpeechTimer = null;
          }
          const seq = (this._staneSpeakSeq = (this._staneSpeakSeq || 0) + 1);
          const wasBusy = speechSynthesis.speaking || speechSynthesis.pending;
          speechSynthesis.cancel();
          const speakNow = () => {
            if (seq !== this._staneSpeakSeq) return;
            const utter = new SpeechSynthesisUtterance(line);
            const voice = this._pickStaneVoice();
            if (voice) utter.voice = voice;
            utter.pitch = 0.52;
            utter.rate = 1.12;
            utter.volume = 1.0;
            speechSynthesis.speak(utter);
          };
          if (wasBusy) {
            this._staneSpeechTimer = setTimeout(speakNow, 22);
          } else {
            speakNow();
          }
        } catch (_) {}
      }

      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Interrupt any previous suit-comms bark immediately so rapid taps cut cleanly ("tony-tony-tony")
      if (this._staneBark) {
        try { this._staneBark.g.gain.setTargetAtTime(0, now, 0.004); } catch (_) {}
        try { this._staneBark.osc.stop(now + 0.018); } catch (_) {}
        try { this._staneBark.sub.stop(now + 0.018); } catch (_) {}
        this._staneBark = null;
      }

      // Heavy helmet comms squawk + gravelly low-baritone bark impulse
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.008);
      g.gain.linearRampToValueAtTime(0.036, now + 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
      g.connect(out);

      const sub = ctx.createOscillator();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(108, now);
      sub.frequency.exponentialRampToValueAtTime(76, now + 0.12);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      const subG = ctx.createGain();
      subG.gain.value = 0.45;
      sub.connect(lp); lp.connect(subG); subG.connect(g);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
      const oG = ctx.createGain();
      oG.gain.value = 0.35;
      osc.connect(oG); oG.connect(g);

      if (this.noiseBuffer) {
        const nz = ctx.createBufferSource();
        nz.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 960; bp.Q.value = 1.4;
        const nG = ctx.createGain();
        nG.gain.setValueAtTime(0, now);
        nG.gain.linearRampToValueAtTime(0.035, now + 0.003);
        nG.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
        nz.connect(bp); bp.connect(nG); nG.connect(out);
        nz.start(now, Math.random() * 0.5, 0.04);
      }

      sub.start(now); osc.start(now);
      sub.stop(now + 0.16); osc.stop(now + 0.16);
      this._staneBark = { g, osc, sub };
    }

    playJump() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.09);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain); gain.connect(out);
      osc.start(now); osc.stop(now + 0.12);

      const jet = ctx.createBufferSource();
      jet.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(920, now); bp.Q.value = 1.1;
      const jG = ctx.createGain();
      jG.gain.setValueAtTime(0.045, now);
      jG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      jet.connect(bp); bp.connect(jG); jG.connect(out);
      jet.start(now, 0.01, 0.12);
    }

    playAshGroovy(weapon = 'shotgun') {
      if (this.muted) return;
      this._playVoiceClip('ashGroovy', {
        gain: 1.15,
        playbackRate: 1.0,
        grit: false,
        hallSend: 0.25,
        duck: 0.34
      });
      if (!this.isReady()) return;
      if (weapon !== 'chainsaw') {
        this.playShotgunCock(0.28);
      }
    }

    playAshSummonLine() {
      if (this.muted) return;
      this._playVoiceClip('ashKlaatu', {
        gain: 1.08,
        playbackRate: 1.48,
        grit: false,
        roarEcho: true,
        hallSend: 0.35,
        duck: 0.36
      });
      this.playNecronomiconPortal();
    }

    playAshDropLine(pickHail = null) {
      if (this.muted) return null;
      const useHail = pickHail === null ? Math.random() < 0.5 : Boolean(pickHail);
      const key = useHail ? 'ashHail' : 'ashSmart';
      this._playVoiceClip(key, {
        gain: 1.18,
        playbackRate: 1.0,
        grit: false,
        hallSend: 0.28,
        duck: 0.34
      });
      return useHail ? 'Hail to the king, baby!' : 'Shop smart! Shop S-Mart!';
    }

    playSkeletonCarShout() {
      if (this.muted) return;
      this._playVoiceClip('skeletonCar', {
        gain: 1.04,
        playbackRate: 0.96 + Math.random() * 0.08,
        grit: false,
        hallSend: 0.24,
        duck: 0.20
      });
    }

    playShotgunCock(delay = 0) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const out = this.sfxBus || this.masterGain;
      for (const [dt, fStart, fEnd, bpFreq, gLvl] of [
        [0, 1450, 720, 2100, 0.22],
        [0.095, 1920, 880, 2650, 0.25]
      ]) {
        const t = t0 + dt;
        const click = ctx.createOscillator();
        const cG = ctx.createGain();
        click.type = 'triangle';
        click.frequency.setValueAtTime(fStart, t);
        click.frequency.exponentialRampToValueAtTime(fEnd, t + 0.032);
        cG.gain.setValueAtTime(0.001, t);
        cG.gain.linearRampToValueAtTime(gLvl, t + 0.002);
        cG.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
        click.connect(cG); cG.connect(out);
        click.start(t); click.stop(t + 0.045);

        if (this.noiseBuffer) {
          const nz = ctx.createBufferSource();
          nz.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass'; bp.frequency.value = bpFreq; bp.Q.value = 2.2;
          const nG = ctx.createGain();
          nG.gain.setValueAtTime(0.001, t);
          nG.gain.linearRampToValueAtTime(gLvl * 0.72, t + 0.002);
          nG.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
          nz.connect(bp); bp.connect(nG); nG.connect(out);
          nz.start(t, Math.random() * 0.4, 0.05);
        }
      }
    }

    playShotgunBlast() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // 12-gauge double-barrel punch kick
      const thump = ctx.createOscillator();
      const tG = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(178, now);
      thump.frequency.exponentialRampToValueAtTime(36, now + 0.22);
      tG.gain.setValueAtTime(0.001, now);
      tG.gain.linearRampToValueAtTime(0.46, now + 0.003);
      tG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      thump.connect(tG); tG.connect(out);
      thump.start(now); thump.stop(now + 0.28);

      if (this.noiseBuffer) {
        // Sharp supersonic Boomstick muzzle crack
        const crack = ctx.createBufferSource();
        crack.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(1850, now);
        hp.frequency.exponentialRampToValueAtTime(420, now + 0.18);
        hp.Q.value = 0.7;
        const cG = ctx.createGain();
        cG.gain.setValueAtTime(0.001, now);
        cG.gain.linearRampToValueAtTime(0.52, now + 0.002);
        cG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        crack.connect(hp); hp.connect(cG); cG.connect(out);
        if (this.sfxHallSend) cG.connect(this.sfxHallSend);
        crack.start(now, Math.random() * 0.4, 0.28);

        // Dense buckshot canyon boom tail
        const boom = ctx.createBufferSource();
        boom.buffer = this.noiseBuffer;
        const bLp = ctx.createBiquadFilter();
        bLp.type = 'lowpass';
        bLp.frequency.setValueAtTime(3200, now);
        bLp.frequency.exponentialRampToValueAtTime(220, now + 0.56);
        const bG = ctx.createGain();
        bG.gain.setValueAtTime(0.001, now);
        bG.gain.linearRampToValueAtTime(0.38, now + 0.005);
        bG.gain.exponentialRampToValueAtTime(0.001, now + 0.60);
        boom.connect(bLp); bLp.connect(bG); bG.connect(out);
        if (this.roarEchoIn) bG.connect(this.roarEchoIn);
        if (this.sfxHallSend) bG.connect(this.sfxHallSend);
        boom.start(now, Math.random() * 0.4, 0.64);
      }
    }

    playChainsawRev(dur = 0.68, delay = 0) {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const out = this.sfxBus || this.masterGain;

      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const drive = this.warmCurve ? ctx.createWaveShaper() : null;
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc2.type = 'square';
      osc.frequency.setValueAtTime(48, t0);
      osc.frequency.linearRampToValueAtTime(118, t0 + dur * 0.42);
      osc.frequency.exponentialRampToValueAtTime(52, t0 + dur);
      osc2.frequency.setValueAtTime(96, t0);
      osc2.frequency.linearRampToValueAtTime(234, t0 + dur * 0.42);
      osc2.frequency.exponentialRampToValueAtTime(104, t0 + dur);

      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(540, t0);
      bp.frequency.linearRampToValueAtTime(1450, t0 + dur * 0.42);
      bp.frequency.exponentialRampToValueAtTime(620, t0 + dur);
      bp.Q.value = 1.25;

      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.24, t0 + 0.04);
      g.gain.setValueAtTime(0.22, t0 + dur * 0.48);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      if (drive) {
        drive.curve = this.warmCurve;
        osc.connect(drive); osc2.connect(g2); g2.connect(drive);
        drive.connect(bp);
      } else {
        osc.connect(bp); osc2.connect(g2); g2.connect(bp);
      }
      bp.connect(g); g.connect(out);
      if (this.sfxHallSend) g.connect(this.sfxHallSend);
      osc.start(t0); osc2.start(t0);
      osc.stop(t0 + dur + 0.04); osc2.stop(t0 + dur + 0.04);

      if (this.noiseBuffer) {
        const teeth = ctx.createBufferSource();
        teeth.buffer = this.noiseBuffer;
        teeth.loop = true;
        const tBp = ctx.createBiquadFilter();
        tBp.type = 'bandpass';
        tBp.frequency.setValueAtTime(1900, t0);
        tBp.frequency.linearRampToValueAtTime(3200, t0 + dur * 0.42);
        tBp.Q.value = 1.6;
        const tnG = ctx.createGain();
        tnG.gain.setValueAtTime(0.001, t0);
        tnG.gain.linearRampToValueAtTime(0.11, t0 + 0.06);
        tnG.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        teeth.connect(tBp); tBp.connect(tnG); tnG.connect(out);
        teeth.start(t0, Math.random() * 0.5, dur + 0.02);
      }
    }

    startChainsawLoop() {
      if (!this.isReady() || this._sawAudio) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      // Continuous 2-stroke Homelite chainsaw loop:
      // Idle = slow throbbing 4.6Hz putter; Rev / Slash = screaming high-RPM buzz
      const engOsc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const chugLfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const subGain = ctx.createGain();
      const drive = this.warmCurve ? ctx.createWaveShaper() : null;
      const bp = ctx.createBiquadFilter();
      const masterG = ctx.createGain();

      engOsc.type = 'sawtooth';
      subOsc.type = 'triangle';
      engOsc.frequency.setValueAtTime(34, now);
      subOsc.frequency.setValueAtTime(68, now);
      subGain.gain.value = 0.42;

      chugLfo.type = 'sine';
      chugLfo.frequency.setValueAtTime(4.8, now);
      lfoGain.gain.setValueAtTime(140, now);

      bp.type = 'lowpass';
      bp.frequency.setValueAtTime(380, now);
      bp.Q.value = 1.9;

      masterG.gain.setValueAtTime(0.0001, now);
      masterG.gain.linearRampToValueAtTime(0.072, now + 0.08);

      if (drive) {
        drive.curve = this.warmCurve;
        engOsc.connect(drive);
        subOsc.connect(subGain); subGain.connect(drive);
        drive.connect(bp);
      } else {
        engOsc.connect(bp);
        subOsc.connect(subGain); subGain.connect(bp);
      }
      chugLfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);

      bp.connect(masterG);
      masterG.connect(out);
      if (this.sfxHallSend) {
        const hallG = ctx.createGain();
        hallG.gain.value = 0.25;
        masterG.connect(hallG);
        hallG.connect(this.sfxHallSend);
      }

      engOsc.start(now);
      subOsc.start(now);
      chugLfo.start(now);

      let teethSrc = null;
      let teethBp = null;
      let teethG = null;
      if (this.noiseBuffer) {
        teethSrc = ctx.createBufferSource();
        teethSrc.buffer = this.noiseBuffer;
        teethSrc.loop = true;
        teethBp = ctx.createBiquadFilter();
        teethBp.type = 'bandpass';
        teethBp.frequency.setValueAtTime(1850, now);
        teethBp.Q.value = 1.7;
        teethG = ctx.createGain();
        teethG.gain.setValueAtTime(0.006, now);
        teethSrc.connect(teethBp);
        teethBp.connect(teethG);
        teethG.connect(out);
        teethSrc.start(now, 0.2);
      }

      this._sawAudio = { engOsc, subOsc, chugLfo, lfoGain, bp, masterG, teethSrc, teethBp, teethG };
    }

    updateChainsawLoop(throttle = 0, slicing = false) {
      if (!this.isReady() || this.muted) {
        this.stopChainsawLoop();
        return;
      }
      if (!this._sawAudio) this.startChainsawLoop();
      const sa = this._sawAudio;
      if (!sa) return;
      const t = Math.max(0, Math.min(1.2, throttle));
      const now = this.ctx.currentTime;
      const tau = t > 0.35 ? 0.035 : 0.14;
      const engF = 33 + t * 92 + (slicing ? 10 : 0);
      sa.engOsc.frequency.setTargetAtTime(engF, now, tau);
      sa.subOsc.frequency.setTargetAtTime(engF * 2.02, now, tau);
      // 2-stroke idle putter slows to chug (~4.8Hz); high throttle blurs into rapid 22Hz buzz
      sa.chugLfo.frequency.setTargetAtTime(4.8 + t * 17.5, now, tau);
      sa.lfoGain.gain.setTargetAtTime(155 * (1 - Math.min(0.85, t * 0.85)) + t * 90, now, tau);
      sa.bp.frequency.setTargetAtTime(340 + t * 1450 + (slicing ? 260 : 0), now, tau);
      sa.masterG.gain.setTargetAtTime(0.068 + t * 0.145, now, tau);

      if (sa.teethG && sa.teethBp) {
        sa.teethG.gain.setTargetAtTime(0.005 + Math.pow(t, 1.35) * 0.115 + (slicing ? 0.025 : 0), now, tau);
        sa.teethBp.frequency.setTargetAtTime(1750 + t * 1550, now, tau);
      }
    }

    stopChainsawLoop() {
      const sa = this._sawAudio;
      if (!sa || !this.ctx) return;
      this._sawAudio = null;
      const now = this.ctx.currentTime;
      try {
        sa.masterG.gain.setTargetAtTime(0, now, 0.045);
        sa.engOsc.stop(now + 0.14);
        sa.subOsc.stop(now + 0.14);
        sa.chugLfo.stop(now + 0.14);
        if (sa.teethG && sa.teethSrc) {
          sa.teethG.gain.setTargetAtTime(0, now, 0.04);
          sa.teethSrc.stop(now + 0.12);
        }
      } catch (_) {}
    }

    playChainsawSlash(hit = false) {
      if (hit && this.noiseBuffer && this.isReady()) {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const out = this.sfxBus || this.masterGain;
        const rip = ctx.createBufferSource();
        rip.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.setValueAtTime(1180, now); bp.Q.value = 0.9;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        rip.connect(bp); bp.connect(g); g.connect(out);
        rip.start(now, Math.random() * 0.5, 0.24);
      }
    }

    playNecronomiconPortal() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const dur = 1.35;

      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(62, now);
      sub.frequency.linearRampToValueAtTime(138, now + 0.72);
      sub.frequency.exponentialRampToValueAtTime(42, now + dur);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(0.24, now + 0.35);
      subG.gain.exponentialRampToValueAtTime(0.001, now + dur);
      sub.connect(subG); subG.connect(out);
      if (this.roarEchoIn) subG.connect(this.roarEchoIn);
      sub.start(now); sub.stop(now + dur + 0.04);

      if (this.noiseBuffer) {
        const whoosh = ctx.createBufferSource();
        whoosh.buffer = this.noiseBuffer;
        whoosh.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(340, now);
        bp.frequency.exponentialRampToValueAtTime(1850, now + 0.65);
        bp.frequency.exponentialRampToValueAtTime(380, now + dur);
        bp.Q.value = 1.8;
        const wG = ctx.createGain();
        wG.gain.setValueAtTime(0.001, now);
        wG.gain.linearRampToValueAtTime(0.22, now + 0.45);
        wG.gain.exponentialRampToValueAtTime(0.001, now + dur);
        whoosh.connect(bp); bp.connect(wG); wG.connect(out);
        if (this.sfxHallSend) wG.connect(this.sfxHallSend);
        whoosh.start(now, Math.random() * 0.4, dur + 0.04);
      }
    }

    playCarLandSlam() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const sub = ctx.createOscillator();
      const sG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + 0.48);
      sG.gain.setValueAtTime(0.001, now);
      sG.gain.linearRampToValueAtTime(0.46, now + 0.008);
      sG.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      sub.connect(sG); sG.connect(out);
      sub.start(now); sub.stop(now + 0.55);

      // Comical heavy suspension spring twang + steel chassis clank
      for (const [f0, f1, delay, amp, dur] of [
        [240, 145, 0.0, 0.24, 0.22],
        [480, 310, 0.05, 0.16, 0.28],
        [210, 120, 0.26, 0.15, 0.20]
      ]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f0, now + delay);
        osc.frequency.exponentialRampToValueAtTime(f1, now + delay + dur);
        g.gain.setValueAtTime(0.001, now + delay);
        g.gain.linearRampToValueAtTime(amp, now + delay + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        osc.connect(g); g.connect(out);
        if (this.sfxHallSend) g.connect(this.sfxHallSend);
        osc.start(now + delay); osc.stop(now + delay + dur + 0.03);
      }

      if (this.noiseBuffer) {
        const crash = ctx.createBufferSource();
        crash.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.setValueAtTime(780, now); bp.Q.value = 0.85;
        const nG = ctx.createGain();
        nG.gain.setValueAtTime(0.001, now);
        nG.gain.linearRampToValueAtTime(0.32, now + 0.005);
        nG.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        crash.connect(bp); bp.connect(nG); nG.connect(out);
        crash.start(now, Math.random() * 0.4, 0.38);
      }
    }

    playCarImpact(heavy = true) {
      if (!this.isReady()) return;
      const nowMs = performance.now();
      if (nowMs - (this._lastCarHitMs || 0) < 90) return;
      this._lastCarHitMs = nowMs;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(heavy ? 148 : 115, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(heavy ? 0.32 : 0.18, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g); g.connect(out);
      osc.start(now); osc.stop(now + 0.20);

      if (this.noiseBuffer) {
        const nz = ctx.createBufferSource();
        nz.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.setValueAtTime(heavy ? 920 : 620, now); bp.Q.value = 1.0;
        const nG = ctx.createGain();
        nG.gain.setValueAtTime(0.001, now);
        nG.gain.linearRampToValueAtTime(heavy ? 0.24 : 0.14, now + 0.004);
        nG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        nz.connect(bp); bp.connect(nG); nG.connect(out);
        nz.start(now, Math.random() * 0.5, 0.18);
      }
    }

    startCarEngine() {
      if (!this.isReady() || this._carAudio) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;

      const engOsc = ctx.createOscillator();
      const engSub = ctx.createOscillator();
      const engLp = ctx.createBiquadFilter();
      const engGain = ctx.createGain();

      engOsc.type = 'sawtooth';
      engSub.type = 'triangle';
      engOsc.frequency.setValueAtTime(46, now);
      engSub.frequency.setValueAtTime(23, now);
      engLp.type = 'lowpass';
      engLp.frequency.setValueAtTime(260, now);
      engLp.Q.value = 1.4;
      engGain.gain.setValueAtTime(0.001, now);
      engGain.gain.linearRampToValueAtTime(0.08, now + 0.12);

      const subG = ctx.createGain();
      subG.gain.value = 0.65;
      engOsc.connect(engLp);
      engSub.connect(subG); subG.connect(engLp);
      engLp.connect(engGain); engGain.connect(out);
      engOsc.start(now); engSub.start(now);

      let screechSrc = null;
      let screechBp = null;
      let screechGain = null;
      if (this.noiseBuffer) {
        screechSrc = ctx.createBufferSource();
        screechSrc.buffer = this.noiseBuffer;
        screechSrc.loop = true;
        screechBp = ctx.createBiquadFilter();
        screechBp.type = 'bandpass';
        screechBp.frequency.setValueAtTime(1420, now);
        screechBp.Q.value = 4.6;
        screechGain = ctx.createGain();
        screechGain.gain.setValueAtTime(0.0001, now);
        screechSrc.connect(screechBp);
        screechBp.connect(screechGain);
        screechGain.connect(out);
        if (this.sfxHallSend) screechGain.connect(this.sfxHallSend);
        screechSrc.start(now, 0.1);
      }

      this._carAudio = { engOsc, engSub, engLp, engGain, screechSrc, screechBp, screechGain };
    }

    updateCarEngine(speedAbs = 0, gas = 0, slipRatio = 0, braking = false) {
      if (!this.isReady() || this.muted) {
        this.stopCarEngine();
        return;
      }
      if (!this._carAudio) this.startCarEngine();
      const ca = this._carAudio;
      if (!ca) return;
      const now = this.ctx.currentTime;
      const rpmNorm = Math.min(1.3, (speedAbs / 34) * 0.78 + Math.abs(gas) * 0.42);
      const baseFreq = 42 + rpmNorm * 88;
      ca.engOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      ca.engSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
      ca.engLp.frequency.setTargetAtTime(240 + rpmNorm * 520, now, 0.06);
      ca.engGain.gain.setTargetAtTime(0.065 + rpmNorm * 0.085, now, 0.05);

      if (ca.screechGain && ca.screechBp) {
        const squeal = (slipRatio > 0.18 || (braking && speedAbs > 6.5))
          ? Math.min(0.19, (slipRatio * 0.22) + (braking && speedAbs > 6.5 ? 0.11 : 0))
          : 0.0001;
        ca.screechGain.gain.setTargetAtTime(squeal, now, 0.035);
        ca.screechBp.frequency.setTargetAtTime(1280 + Math.min(620, speedAbs * 18 + slipRatio * 420), now, 0.05);
      }
    }

    stopCarEngine() {
      const ca = this._carAudio;
      if (!ca || !this.ctx) return;
      this._carAudio = null;
      const now = this.ctx.currentTime;
      try {
        ca.engGain.gain.setTargetAtTime(0, now, 0.04);
        ca.engOsc.stop(now + 0.12);
        ca.engSub.stop(now + 0.12);
        if (ca.screechGain && ca.screechSrc) {
          ca.screechGain.gain.setTargetAtTime(0, now, 0.03);
          ca.screechSrc.stop(now + 0.10);
        }
      } catch (_) {}
    }

    playArrowTwang() {
      if (!this.isReady()) return;
      const nowMs = performance.now();
      if (nowMs - (this._lastArrowMs || 0) < 95) return;
      this._lastArrowMs = nowMs;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.09);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
      osc.connect(g); g.connect(out);
      osc.start(now); osc.stop(now + 0.11);
    }

    playUndeadDeath(isSkeleton = false) {
      if (!this.isReady()) return;
      const nowMs = performance.now();
      if (nowMs - (this._lastUndeadSfx || 0) < 60) return;
      this._lastUndeadSfx = nowMs;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      if (isSkeleton) {
        for (let k = 0; k < 2; k++) {
          const t = now + k * 0.045;
          const b = ctx.createOscillator();
          const bG = ctx.createGain();
          b.type = 'triangle';
          b.frequency.setValueAtTime(520 + k * 210, t);
          b.frequency.exponentialRampToValueAtTime(260, t + 0.055);
          bG.gain.setValueAtTime(0.001, t);
          bG.gain.linearRampToValueAtTime(0.11, t + 0.003);
          bG.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
          b.connect(bG); bG.connect(out);
          b.start(t); b.stop(t + 0.075);
        }
      } else if (this.noiseBuffer) {
        const sq = ctx.createBufferSource();
        sq.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'bandpass'; lp.frequency.value = 540; lp.Q.value = 1.2;
        const sG = ctx.createGain();
        sG.gain.setValueAtTime(0.001, now);
        sG.gain.linearRampToValueAtTime(0.14, now + 0.006);
        sG.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        sq.connect(lp); lp.connect(sG); sG.connect(out);
        sq.start(now, Math.random() * 0.4, 0.16);
      }
    }

    registerRoar(kaijuId, fn) {
      if (!this._customRoars) this._customRoars = new Map();
      this._customRoars.set(kaijuId, fn);
    }
  }

  return { SoundEngine };
})();
