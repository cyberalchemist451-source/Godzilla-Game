window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const { SoundEngine } = window.Kaiju3D.SFX;

  class KaijuSFXMethods {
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
      if (kaijuId === 'eva01' && typeof this.playEvaRoar === 'function') {
        this.playEvaRoar();
        return;
      }
      if (this._customRoars && this._customRoars.has(kaijuId)) {
        this._customRoars.get(kaijuId).call(this, kaijuId);
        return;
      }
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

    playEvaRoar() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const dur = 1.95;
      this._duckMusic(0.30, dur * 0.9, 0.55);

      // 1. Sharp metallic jaw-bolt unlatch snap
      const snap = ctx.createOscillator();
      const snG = ctx.createGain();
      snap.type = 'triangle';
      snap.frequency.setValueAtTime(980, now);
      snap.frequency.exponentialRampToValueAtTime(210, now + 0.065);
      snG.gain.setValueAtTime(0.001, now);
      snG.gain.linearRampToValueAtTime(0.34, now + 0.004);
      snG.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      snap.connect(snG); snG.connect(out);
      snap.start(now); snap.stop(now + 0.09);

      // 2. Dissonant twin shriek formants through warm distortion + vocal-cord flutter LFO
      const lfo = ctx.createOscillator();
      const ld = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(34, now);
      lfo.frequency.linearRampToValueAtTime(22, now + dur);
      ld.gain.value = 34;
      lfo.connect(ld);
      lfo.start(now); lfo.stop(now + dur + 0.05);

      const drive = this.roarCurve || this.warmCurve;
      const ws = drive ? ctx.createWaveShaper() : null;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.1;
      bp.frequency.setValueAtTime(520, now + 0.04);
      bp.frequency.exponentialRampToValueAtTime(1750, now + 0.34);
      bp.frequency.exponentialRampToValueAtTime(860, now + dur);

      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.001, now + 0.03);
      bus.gain.linearRampToValueAtTime(0.28, now + 0.11);
      bus.gain.setValueAtTime(0.26, now + 1.05);
      bus.gain.exponentialRampToValueAtTime(0.001, now + dur);

      if (ws) {
        ws.curve = drive;
        ws.connect(bp);
      }
      bp.connect(bus);
      bus.connect(out);
      if (this.roarEchoIn) bus.connect(this.roarEchoIn);
      if (this.sfxHallSend) bus.connect(this.sfxHallSend);

      const harmonics = [
        [270, 610, 390, 'sawtooth', 0.55],
        [302, 682, 438, 'sawtooth', 0.45],
        [78, 58, 36, 'triangle', 0.60]
      ];
      for (const [f0, fPeak, fEnd, type, lv] of harmonics) {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f0, now + 0.03);
        osc.frequency.exponentialRampToValueAtTime(fPeak, now + 0.30);
        osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
        if (type === 'sawtooth') ld.connect(osc.frequency);
        og.gain.value = lv;
        osc.connect(og);
        og.connect(ws || bp);
        osc.start(now + 0.03);
        osc.stop(now + dur + 0.04);
      }

      if (this.noiseBuffer) {
        const rasp = ctx.createBufferSource();
        rasp.buffer = this.noiseBuffer;
        rasp.loop = true;
        const rBp = ctx.createBiquadFilter();
        rBp.type = 'bandpass'; rBp.Q.value = 1.4;
        rBp.frequency.setValueAtTime(760, now + 0.04);
        rBp.frequency.exponentialRampToValueAtTime(1480, now + 0.35);
        rBp.frequency.exponentialRampToValueAtTime(620, now + dur);
        const rG = ctx.createGain();
        rG.gain.setValueAtTime(0.001, now + 0.04);
        rG.gain.linearRampToValueAtTime(0.24, now + 0.14);
        rG.gain.exponentialRampToValueAtTime(0.001, now + dur);
        rasp.connect(rBp); rBp.connect(rG); rG.connect(out);
        if (this.roarEchoIn) rG.connect(this.roarEchoIn);
        rasp.start(now + 0.04, 0.15, dur);
      }
    }

    playEvaArmorSplit() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      // 3 cascading restraint-pylon hydraulic bolts bursting open
      for (let k = 0; k < 3; k++) {
        const t = now + k * 0.085;
        const cl = ctx.createOscillator();
        const clG = ctx.createGain();
        cl.type = 'triangle';
        cl.frequency.setValueAtTime(640 + k * 190, t);
        cl.frequency.exponentialRampToValueAtTime(145, t + 0.14);
        clG.gain.setValueAtTime(0.001, t);
        clG.gain.linearRampToValueAtTime(0.22, t + 0.005);
        clG.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        cl.connect(clG); clG.connect(out);
        if (this.sfxHallSend) clG.connect(this.sfxHallSend);
        cl.start(t); cl.stop(t + 0.18);
      }
      if (this.noiseBuffer) {
        const stm = ctx.createBufferSource();
        stm.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass'; hp.frequency.setValueAtTime(1600, now); hp.frequency.exponentialRampToValueAtTime(520, now + 0.72); hp.Q.value = 1.1;
        const sG = ctx.createGain();
        sG.gain.setValueAtTime(0.001, now);
        sG.gain.linearRampToValueAtTime(0.26, now + 0.04);
        sG.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
        stm.connect(hp); hp.connect(sG); sG.connect(out);
        stm.start(now, Math.random() * 0.4, 0.78);
      }
    }

    playLonginusCharge() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const dur = 1.15;
      // Twin braiding helix crystalline AT resonance climbing smoothly into fusion snap
      for (const [f0, f1, type, gain] of [
        [280, 960, 'sine', 0.14],
        [420, 1440, 'triangle', 0.11],
        [140, 240, 'sawtooth', 0.08]
      ]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(gain, now + 0.32);
        g.gain.linearRampToValueAtTime(gain * 1.15, now + dur - 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g); g.connect(out);
        if (this.sfxHallSend) g.connect(this.sfxHallSend);
        osc.start(now); osc.stop(now + dur + 0.04);
      }
    }

    playLonginusThrow() {
      if (!this.isReady()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      this._duckMusic(0.28, 1.3, 0.6);

      // Massive supersonic spear launch thump + glass/AT-field ring + air-shear tear
      const sub = ctx.createOscillator();
      const sG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(165, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + 0.72);
      sG.gain.setValueAtTime(0.001, now);
      sG.gain.linearRampToValueAtTime(0.42, now + 0.006);
      sG.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      sub.connect(sG); sG.connect(out);
      sub.start(now); sub.stop(now + 0.80);

      for (const freq of [1180, 1760]) {
        const ring = ctx.createOscillator();
        const rG = ctx.createGain();
        ring.type = 'sine';
        ring.frequency.setValueAtTime(freq, now);
        ring.frequency.exponentialRampToValueAtTime(freq * 0.42, now + 1.05);
        rG.gain.setValueAtTime(0.001, now);
        rG.gain.linearRampToValueAtTime(0.16, now + 0.008);
        rG.gain.exponentialRampToValueAtTime(0.001, now + 1.10);
        ring.connect(rG); rG.connect(out);
        if (this.roarEchoIn) rG.connect(this.roarEchoIn);
        ring.start(now); ring.stop(now + 1.14);
      }

      if (this.noiseBuffer) {
        const boom = ctx.createBufferSource();
        boom.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'bandpass'; lp.Q.value = 0.75;
        lp.frequency.setValueAtTime(2600, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + 0.92);
        const nG = ctx.createGain();
        nG.gain.setValueAtTime(0.001, now);
        nG.gain.linearRampToValueAtTime(0.40, now + 0.004);
        nG.gain.exponentialRampToValueAtTime(0.001, now + 0.96);
        boom.connect(lp); lp.connect(nG); nG.connect(out);
        if (this.sfxHallSend) nG.connect(this.sfxHallSend);
        boom.start(now, 0.05, 1.0);
      }
    }
  }

  for (const key of Object.getOwnPropertyNames(KaijuSFXMethods.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(
      SoundEngine.prototype,
      key,
      Object.getOwnPropertyDescriptor(KaijuSFXMethods.prototype, key)
    );
  }
})();
