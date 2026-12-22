window.Kaiju3D = window.Kaiju3D || {};

/**
 * Basic city sky cycle. Day shows sun and clouds; night shows moon and stars.
 * Day-to-night takes 30 minutes, then night-to-day takes another 30 minutes.
 */
window.Kaiju3D.Sky = (function () {
  const DAY_TO_NIGHT_SEC = 30 * 60;
  const FULL_CYCLE_SEC = DAY_TO_NIGHT_SEC * 2;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerp3(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  class SkyCycle3D {
    constructor() {
      this.mode = 'cycle'; // cycle | day | night
      this.phase = 0; // 0 = day, 0.5 = night
      this.time = 0;
      this.state = this._buildState();
    }

    setMode(mode) {
      this.mode = mode === 'day' || mode === 'night' ? mode : 'cycle';
      if (this.mode === 'day') this.phase = 0;
      if (this.mode === 'night') this.phase = 0.5;
      this.state = this._buildState();
    }

    cycleMode() {
      if (this.mode === 'cycle') this.setMode('day');
      else if (this.mode === 'day') this.setMode('night');
      else this.setMode('cycle');
      return this.mode;
    }

    setPhase(phase) {
      this.phase = ((phase % 1) + 1) % 1;
      this.state = this._buildState();
    }

    update(dt) {
      this.time += dt;
      if (this.mode === 'cycle') {
        this.phase = (this.phase + dt / FULL_CYCLE_SEC) % 1;
      } else if (this.mode === 'day') {
        this.phase = 0;
      } else {
        this.phase = 0.5;
      }
      this.state = this._buildState();
      return this.state;
    }

    _buildState() {
      const angle = this.phase * Math.PI * 2;
      const sunElev = Math.cos(angle);
      const day = smoothstep(-0.18, 0.28, sunElev);
      const dusk = 1 - Math.min(1, Math.abs(sunElev) / 0.38);
      const sunDir = [
        Math.sin(angle) * 0.82,
        sunElev * 0.34,
        -Math.cos(angle) * 0.48
      ];
      const sl = Math.hypot(sunDir[0], sunDir[1], sunDir[2]) || 1;
      sunDir[0] /= sl; sunDir[1] /= sl; sunDir[2] /= sl;
      const moonDir = [-sunDir[0], -sunDir[1], -sunDir[2]];

      const dayZenith = [0.28, 0.52, 0.86];
      const dayHorizon = [0.62, 0.76, 0.92];
      const duskZenith = [0.18, 0.16, 0.32];
      const duskHorizon = [0.86, 0.42, 0.22];
      const nightZenith = [0.015, 0.025, 0.07];
      const nightHorizon = [0.04, 0.06, 0.12];

      let zenith = lerp3(nightZenith, dayZenith, day);
      let horizon = lerp3(nightHorizon, dayHorizon, day);
      zenith = lerp3(zenith, duskZenith, dusk * 0.55);
      horizon = lerp3(horizon, duskHorizon, dusk * 0.72);

      const ambientLow = lerp3([0.07, 0.09, 0.16], [0.18, 0.22, 0.30], day);
      const ambientHigh = lerp3([0.14, 0.17, 0.26], [0.40, 0.46, 0.58], day);
      const lightDir = day > 0.18 ? sunDir : moonDir;
      const lightStrength = lerp(0.26, 0.68, day);

      return {
        phase: this.phase,
        mode: this.mode,
        time: this.time,
        day,
        dusk,
        sunDir,
        moonDir,
        zenith,
        horizon,
        fog: horizon,
        clear: horizon,
        ambientLow,
        ambientHigh,
        lightDir,
        lightStrength,
        sunAlpha: Math.max(0, sunElev) * day,
        moonAlpha: Math.max(0, -sunElev) * (1 - day * 0.35),
        starAlpha: (1 - day) * 0.95,
        cloudAlpha: 0.22 + day * 0.55
      };
    }
  }

  return { SkyCycle3D, DAY_TO_NIGHT_SEC, FULL_CYCLE_SEC };
})();
