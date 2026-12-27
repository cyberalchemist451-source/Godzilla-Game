window.Kaiju3D = window.Kaiju3D || {};

window.Kaiju3D.VFX = (function () {
  const { Mat4 } = window.Kaiju3D.Math;

  const MAX_PARTICLES = 320;
  const MAX_DECALS = 90;
  const MAX_FOOTPRINTS = 48;
  const MAX_POISON_POOLS = 36;
  const MAX_SHOCKWAVES = 24;
  const MAX_SLASHES = 16;
  const MAX_FLOATING_TEXTS = 24;
  const MAX_SURFACE_MARKS = 96;
  const MAX_GAMMA_CRACKS = 96;
  const MAX_GAMMA_CRATERS = 8;

  function makePool(count) {
    const arr = new Array(count);
    for (let i = 0; i < count; i++) {
      arr[i] = {
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        gravity: 0,
        size: 4, endSize: 0.5,
        r: 1, g: 0.6, b: 0.2, a: 1, emissive: 0.6,
        life: 0, maxLife: 1,
        drag: 0.94, shape: 'sphere',
        rot: 0, vRot: 0
      };
    }
    return arr;
  }

  class VFXManager3D {
    constructor() {
      this.particlePool = makePool(MAX_PARTICLES);
      this.particleCursor = 0;

      this.decals = new Array(MAX_DECALS);
      for (let i = 0; i < MAX_DECALS; i++) {
        this.decals[i] = { active: false, x: 0, z: 0, radius: 0, r: 0.08, g: 0.09, b: 0.12 };
      }
      this.decalCursor = 0;

      this.footprints = new Array(MAX_FOOTPRINTS);
      for (let i = 0; i < MAX_FOOTPRINTS; i++) {
        this.footprints[i] = { active: false, x: 0, z: 0, yaw: 0, scale: 1, life: 0, maxLife: 12 };
      }
      this.footprintCursor = 0;

      this.poisonPools = new Array(MAX_POISON_POOLS);
      for (let i = 0; i < MAX_POISON_POOLS; i++) {
        this.poisonPools[i] = { active: false, x: 0, z: 0, radius: 44, life: 0, maxLife: 11.5, phase: 0, bubbleTimer: 0 };
      }
      this.poisonCursor = 0;

      this.shockwaves = [];
      this.carBlasts = [];
      this.slashes = [];
      this.floatingTexts = [];
      this.gammaBlasts = [];
      this.gammaCracks = new Array(MAX_GAMMA_CRACKS);
      for (let i = 0; i < MAX_GAMMA_CRACKS; i++) {
        this.gammaCracks[i] = { active: false, x: 0, z: 0, yaw: 0, len: 6, width: 0.4, life: 0, maxLife: 20 };
      }
      this.gammaCrackCursor = 0;
      this.gammaCraters = new Array(MAX_GAMMA_CRATERS);
      for (let i = 0; i < MAX_GAMMA_CRATERS; i++) {
        this.gammaCraters[i] = { active: false, x: 0, z: 0, radius: 92, life: 0, maxLife: 36, phase: 0, bubbleTimer: 0 };
      }
      this.gammaCraterCursor = 0;
      this.surfaceMarks = new Array(MAX_SURFACE_MARKS);
      for (let i = 0; i < MAX_SURFACE_MARKS; i++) {
        this.surfaceMarks[i] = {
          active: false, kind: 'bullet',
          x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 1,
          life: 0, maxLife: 11
        };
      }
      this.surfaceMarkCursor = 0;
      this.shakeTime = 0;
      this.shakeDuration = 0.2;
      this.shakeIntensity = 0;
      this.sfx = null;
      this._projScratch = { x: 0, y: 0, visible: false };
    }

    clear() {
      for (let i = 0; i < MAX_PARTICLES; i++) this.particlePool[i].active = false;
      for (let i = 0; i < MAX_DECALS; i++) this.decals[i].active = false;
      for (let i = 0; i < MAX_FOOTPRINTS; i++) this.footprints[i].active = false;
      for (let i = 0; i < MAX_POISON_POOLS; i++) this.poisonPools[i].active = false;
      this.particleCursor = 0;
      this.decalCursor = 0;
      this.footprintCursor = 0;
      this.poisonCursor = 0;
      this.shockwaves.length = 0;
      this.carBlasts.length = 0;
      this.slashes.length = 0;
      this.floatingTexts.length = 0;
      this.gammaBlasts.length = 0;
      for (let i = 0; i < MAX_GAMMA_CRACKS; i++) this.gammaCracks[i].active = false;
      this.gammaCrackCursor = 0;
      for (let i = 0; i < MAX_GAMMA_CRATERS; i++) this.gammaCraters[i].active = false;
      this.gammaCraterCursor = 0;
      for (let i = 0; i < MAX_SURFACE_MARKS; i++) this.surfaceMarks[i].active = false;
      this.surfaceMarkCursor = 0;
      this.shakeTime = 0;
      this.shakeDuration = 0.2;
      this.shakeIntensity = 0;
    }

    addShake(intensity, duration = 0.2) {
      if (intensity >= this.shakeIntensity || this.shakeTime <= 0) {
        this.shakeIntensity = intensity;
        this.shakeDuration = Math.max(0.05, duration);
      }
      if (duration > this.shakeTime) this.shakeTime = duration;
    }

    spawnParticle(opts) {
      let slot = null;
      for (let n = 0; n < MAX_PARTICLES; n++) {
        const idx = (this.particleCursor + n) % MAX_PARTICLES;
        if (!this.particlePool[idx].active) {
          slot = this.particlePool[idx];
          this.particleCursor = (idx + 1) % MAX_PARTICLES;
          break;
        }
      }
      if (!slot) {
        slot = this.particlePool[this.particleCursor];
        this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      }

      slot.active = true;
      slot.x = opts.x;
      slot.y = opts.y ?? 6;
      slot.z = opts.z;
      slot.vx = opts.vx || 0;
      slot.vy = opts.vy || 0;
      slot.vz = opts.vz || 0;
      slot.gravity = opts.gravity || 0;
      slot.size = opts.size || 6;
      slot.endSize = opts.endSize ?? 1;
      slot.r = opts.r ?? 1.0;
      slot.g = opts.g ?? 0.55;
      slot.b = opts.b ?? 0.18;
      slot.a = opts.a ?? 1;
      slot.emissive = opts.emissive ?? 0.5;
      slot.life = opts.life || 0.5;
      slot.maxLife = opts.life || 0.5;
      slot.drag = opts.drag ?? 0.94;
      slot.shape = opts.shape || 'sphere';
      slot.rot = opts.rot || 0;
      slot.vRot = opts.vRot || 0;
    }

    spawnSurfaceMark(opts) {
      const slot = this.surfaceMarks[this.surfaceMarkCursor];
      this.surfaceMarkCursor = (this.surfaceMarkCursor + 1) % MAX_SURFACE_MARKS;
      const nx = opts.nx ?? 0;
      const ny = opts.ny ?? 0;
      const nz = opts.nz ?? 1;
      slot.active = true;
      slot.kind = opts.kind || 'bullet';
      slot.x = (opts.x ?? 0) + nx * 0.045;
      slot.y = (opts.y ?? 0) + ny * 0.045;
      slot.z = (opts.z ?? 0) + nz * 0.045;
      slot.nx = nx;
      slot.ny = ny;
      slot.nz = nz;
      slot.life = opts.life ?? 11;
      slot.maxLife = slot.life;
    }

    spawnScorch(x, z, radius, r = 0.08, g = 0.09, b = 0.11) {
      const slot = this.decals[this.decalCursor];
      this.decalCursor = (this.decalCursor + 1) % MAX_DECALS;
      slot.active = true;
      slot.x = x;
      slot.z = z;
      slot.radius = radius;
      slot.r = r;
      slot.g = g;
      slot.b = b;
    }

    spawnMoltenFootprint(x, z, yaw, scale = 1.0, life = 12.0) {
      const slot = this.footprints[this.footprintCursor];
      this.footprintCursor = (this.footprintCursor + 1) % MAX_FOOTPRINTS;
      slot.active = true;
      slot.x = x;
      slot.z = z;
      slot.yaw = yaw;
      slot.scale = scale;
      slot.life = life;
      slot.maxLife = life;
    }

    spawnPoisonPool(x, z, radius = 46, life = 11.5) {
      // Refresh & slightly expand an existing overlapping pool to keep puddles dense and long-lasting
      for (let i = 0; i < MAX_POISON_POOLS; i++) {
        const p = this.poisonPools[i];
        if (!p.active) continue;
        const dx = p.x - x, dz = p.z - z;
        if (dx * dx + dz * dz < (radius * 0.58) * (radius * 0.58)) {
          p.radius = Math.min(68, Math.max(p.radius, radius) + 2.5);
          p.life = Math.max(p.life, life);
          p.maxLife = Math.max(p.maxLife, life);
          return p;
        }
      }
      const slot = this.poisonPools[this.poisonCursor];
      this.poisonCursor = (this.poisonCursor + 1) % MAX_POISON_POOLS;
      slot.active = true;
      slot.x = x;
      slot.z = z;
      slot.radius = radius;
      slot.life = life;
      slot.maxLife = life;
      slot.phase = Math.random() * 6.283;
      slot.bubbleTimer = 0.08 + Math.random() * 0.16;
      return slot;
    }

    getPoisonPoolAt(x, z, pad = 0) {
      for (let i = 0; i < MAX_POISON_POOLS; i++) {
        const p = this.poisonPools[i];
        if (!p.active) continue;
        const r = p.radius + pad;
        const dx = p.x - x, dz = p.z - z;
        if (dx * dx + dz * dz <= r * r) return p;
      }
      return null;
    }

    spawnShockwave(x, y, z, maxRadius, r = 0.45, g = 0.9, b = 1.0, life = 0.36, startRadiusOverride = null) {
      if (this.shockwaves.length >= MAX_SHOCKWAVES) this.shockwaves.shift();
      const startRadius = startRadiusOverride !== null
        ? startRadiusOverride
        : (maxRadius < 10 ? Math.max(0.16, maxRadius * 0.16) : 12);
      this.shockwaves.push({
        x, y, z,
        radius: startRadius,
        startRadius,
        maxRadius,
        r, g, b,
        life,
        maxLife: life
      });
    }

    spawnSlashArc(opts) {
      if (this.slashes.length >= MAX_SLASHES) this.slashes.shift();
      this.slashes.push({
        x: opts.x,
        y: opts.y ?? 20,
        z: opts.z,
        yaw: opts.yaw,
        arcSpread: opts.arcSpread || 1.2,
        radius: opts.radius || 90,
        clawCount: opts.clawCount || 1,
        thickness: opts.thickness,
        height: opts.height,
        rOff: opts.rOff,
        r: opts.r ?? 1.0,
        g: opts.g ?? 0.72,
        b: opts.b ?? 0.25,
        life: opts.life || 0.24,
        maxLife: opts.life || 0.24
      });
    }

    spawnGammaCracks(x, z, radius = 26, count = 18, life = 18, crackWidth = 0.55) {
      for (let i = 0; i < count; i++) {
        const slot = this.gammaCracks[this.gammaCrackCursor];
        this.gammaCrackCursor = (this.gammaCrackCursor + 1) % MAX_GAMMA_CRACKS;
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        const dist = (0.18 + Math.random() * 0.66) * radius;
        const len = (0.30 + Math.random() * 0.42) * radius;
        slot.active = true;
        slot.x = x + Math.sin(ang) * dist;
        slot.z = z + Math.cos(ang) * dist;
        slot.yaw = ang + (Math.random() - 0.5) * 0.45;
        slot.len = Math.max(2.2, len);
        slot.width = crackWidth * (0.75 + Math.random() * 0.55);
        slot.life = life;
        slot.maxLife = life;
      }
    }

    spawnGammaCrater(x, z, radius = 92, life = 34) {
      const slot = this.gammaCraters[this.gammaCraterCursor];
      this.gammaCraterCursor = (this.gammaCraterCursor + 1) % MAX_GAMMA_CRATERS;
      slot.active = true;
      slot.x = x;
      slot.z = z;
      slot.radius = radius;
      slot.life = life;
      slot.maxLife = life;
      slot.phase = Math.random() * 6.283;
      slot.bubbleTimer = 0.08;
      this.spawnScorch(x, z, radius * 1.05, 0.05, 0.09, 0.04);
      this.spawnGammaCracks(x, z, radius * 1.18, 28, life, Math.max(1.8, radius * 0.028));
      return slot;
    }

    spawnGammaBlast(x, y, z, radius = 310, duration = 2.65) {
      if (this.gammaBlasts.length >= 4) this.gammaBlasts.shift();
      this.gammaBlasts.push({ x, y: Math.max(2, y), z, elapsed: 0, duration, radius });
      this.spawnExplosion(x, Math.max(22, y), z, 2.0);
      // Primary street-level emerald shockwave sweeping smoothly from Hulk's palms out to exact AoE radius
      this.spawnShockwave(x, 1.4, z, radius, 0.28, 1.0, 0.36, 1.10, 1.8);
      this.spawnShockwave(x, 4.8, z, radius * 0.88, 0.68, 1.0, 0.52, 0.88, 1.4);
      this.spawnGammaCrater(x, z, Math.max(88, radius * 0.30), 36);
      this.addShake(15.5, 0.58);
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 85 + Math.random() * 145;
        this.spawnParticle({
          x: x + Math.cos(ang) * 18,
          y: 12 + Math.random() * 28,
          z: z + Math.sin(ang) * 18,
          vx: Math.cos(ang) * spd,
          vy: 75 + Math.random() * 140,
          vz: Math.sin(ang) * spd,
          gravity: i % 2 === 0 ? 42 : -22,
          size: 16 + Math.random() * 14,
          endSize: i % 2 === 0 ? 4 : 44,
          r: i % 3 === 0 ? 0.72 : 0.22,
          g: 1.0,
          b: i % 3 === 0 ? 0.42 : 0.26,
          a: 0.92,
          emissive: 1.6,
          life: 0.75 + Math.random() * 0.45
        });
      }
    }

    spawnFloatingText(x, y, z, text, color = '#ffd166', vy = 38, life = 0.9) {
      if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) this.floatingTexts.shift();
      this.floatingTexts.push({
        x, y, z,
        text,
        color,
        vy,
        life,
        maxLife: life
      });
    }

    spawnCarExplosion(x, y, z) {
      if (this.carBlasts.length >= 24) this.carBlasts.shift();
      this.carBlasts.push({ x, y: y + 0.35, z, life: 0.42, maxLife: 0.42 });
      this.spawnScorch(x, z, 1.8);
      if (this.sfx) this.sfx.playExplosion(0.26);

      for (let i = 0; i < 12; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 3.6 + Math.random() * 7.4;
        const isSmoke = i % 3 === 0;
        this.spawnParticle({
          x: x + (Math.random() - 0.5) * 1.1,
          y: y + Math.random() * 0.7,
          z: z + (Math.random() - 0.5) * 1.1,
          vx: Math.cos(ang) * spd,
          vy: 2.6 + Math.random() * 4.6,
          vz: Math.sin(ang) * spd,
          gravity: isSmoke ? -1.1 : 11,
          size: isSmoke ? 0.85 : 0.48,
          endSize: isSmoke ? 1.7 : 0.12,
          r: isSmoke ? 0.28 : 1.0,
          g: isSmoke ? 0.28 : (Math.random() < 0.5 ? 0.46 : 0.74),
          b: isSmoke ? 0.30 : 0.12,
          a: isSmoke ? 0.58 : 0.95,
          emissive: isSmoke ? 0 : 0.95,
          life: (isSmoke ? 0.7 : 0.34) + Math.random() * 0.18,
          drag: isSmoke ? 0.93 : 0.94,
          shape: isSmoke ? 'sphere' : 'box',
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 8
        });
      }

      for (let i = 0; i < 7; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 3.4 + Math.random() * 6.2;
        this.spawnParticle({
          x: x + (Math.random() - 0.5) * 0.8,
          y: y + Math.random() * 0.4,
          z: z + (Math.random() - 0.5) * 0.8,
          vx: Math.cos(ang) * spd,
          vy: 2.8 + Math.random() * 4.2,
          vz: Math.sin(ang) * spd,
          gravity: 16,
          size: 0.18 + Math.random() * 0.14,
          endSize: 0.08,
          r: i % 2 === 0 ? 0.28 : 0.18,
          g: i % 2 === 0 ? 0.26 : 0.17,
          b: i % 2 === 0 ? 0.24 : 0.16,
          emissive: 0,
          life: 0.38 + Math.random() * 0.2,
          drag: 0.93,
          shape: 'box',
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 10
        });
      }
    }

    spawnExplosion(x, y, z, scale = 1) {
      this.addShake(6 * scale, 0.26);
      this.spawnShockwave(x, Math.max(4, y * 0.2), z, 72 * scale, 1.0, 0.72, 0.22, 0.35);
      this.spawnScorch(x, z, 26 * scale);
      if (this.sfx) this.sfx.playExplosion(scale);

      const count = Math.min(24, Math.floor(15 * scale));
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (40 + Math.random() * 150) * scale;
        const isSmoke = i % 3 === 0;
        this.spawnParticle({
          x: x + (Math.random() - 0.5) * 18,
          y: y + Math.random() * 16,
          z: z + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: (45 + Math.random() * 140) * scale,
          vz: Math.sin(ang) * spd,
          gravity: isSmoke ? -15 : 220,
          size: (isSmoke ? 15 : 9) * scale,
          endSize: isSmoke ? 28 * scale : 2,
          r: isSmoke ? 0.32 : 1.0,
          g: isSmoke ? 0.34 : (Math.random() < 0.5 ? 0.42 : 0.75),
          b: isSmoke ? 0.38 : 0.14,
          a: isSmoke ? 0.65 : 0.95,
          emissive: isSmoke ? 0 : 0.9,
          life: (isSmoke ? 0.85 : 0.45) + Math.random() * 0.22,
          drag: isSmoke ? 0.92 : 0.95,
          shape: isSmoke ? 'sphere' : 'box',
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 9
        });
      }
    }

    spawnRubbleBurst(x, y, z, count = 8, r = 0.5, g = 0.53, b = 0.58) {
      const capped = Math.min(9, count);
      for (let i = 0; i < capped; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 28 + Math.random() * 95;
        this.spawnParticle({
          x: x + (Math.random() - 0.5) * 18,
          y: y + Math.random() * 10,
          z: z + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: 50 + Math.random() * 110,
          vz: Math.sin(ang) * spd,
          gravity: 280,
          size: 5 + Math.random() * 5,
          endSize: 2,
          r: i % 2 === 0 ? r : 0.28,
          g: i % 2 === 0 ? g : 0.31,
          b: i % 2 === 0 ? b : 0.36,
          emissive: 0,
          life: 0.42 + Math.random() * 0.3,
          drag: 0.93,
          shape: 'box',
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 12
        });
      }
    }

    update(dt) {
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeIntensity = 0;
      }

      for (let i = 0; i < MAX_SURFACE_MARKS; i++) {
        const mark = this.surfaceMarks[i];
        if (!mark.active) continue;
        mark.life -= dt;
        if (mark.life <= 0) mark.active = false;
      }

      const stepScale = dt * 60;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.particlePool[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        const damp = Math.pow(p.drag, stepScale);
        p.vx *= damp;
        p.vz *= damp;
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < 2) {
          p.y = 2;
          p.vy *= -0.3;
        }
        p.rot += p.vRot * dt;
      }

      for (let i = 0; i < MAX_FOOTPRINTS; i++) {
        const fp = this.footprints[i];
        if (!fp.active) continue;
        fp.life -= dt;
        if (fp.life <= 0) fp.active = false;
      }

      for (let i = 0; i < MAX_POISON_POOLS; i++) {
        const p = this.poisonPools[i];
        if (!p.active) continue;
        p.life -= dt;
        p.phase += dt * 4.2;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.bubbleTimer -= dt;
        if (p.bubbleTimer <= 0) {
          p.bubbleTimer = 0.24 + Math.random() * 0.26;
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * p.radius * 0.72;
          this.spawnParticle({
            x: p.x + Math.cos(ang) * rad,
            y: 2.5,
            z: p.z + Math.sin(ang) * rad,
            vx: (Math.random() - 0.5) * 14,
            vy: 22 + Math.random() * 28,
            vz: (Math.random() - 0.5) * 14,
            gravity: -8,
            size: 4.0 + Math.random() * 4.0,
            endSize: 1.0,
            r: 0.45, g: 0.96, b: 0.16,
            a: 0.72, emissive: 0.92,
            life: 0.45 + Math.random() * 0.25
          });
        }
      }

      for (let i = 0; i < MAX_GAMMA_CRACKS; i++) {
        const gc = this.gammaCracks[i];
        if (!gc.active) continue;
        gc.life -= dt;
        if (gc.life <= 0) gc.active = false;
      }

      for (let i = 0; i < MAX_GAMMA_CRATERS; i++) {
        const cr = this.gammaCraters[i];
        if (!cr.active) continue;
        cr.life -= dt;
        cr.phase += dt * 3.6;
        if (cr.life <= 0) {
          cr.active = false;
          continue;
        }
        cr.bubbleTimer -= dt;
        if (cr.bubbleTimer <= 0) {
          cr.bubbleTimer = 0.22 + Math.random() * 0.24;
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * cr.radius * 0.85;
          this.spawnParticle({
            x: cr.x + Math.cos(ang) * rad,
            y: 2.2,
            z: cr.z + Math.sin(ang) * rad,
            vx: (Math.random() - 0.5) * 12,
            vy: 20 + Math.random() * 24,
            vz: (Math.random() - 0.5) * 12,
            gravity: -10,
            size: 3.5 + Math.random() * 3.5,
            endSize: 1.0,
            r: 0.34, g: 1.0, b: 0.32,
            a: 0.72, emissive: 1.15,
            life: 0.48 + Math.random() * 0.24
          });
        }
      }

      for (let i = this.gammaBlasts.length - 1; i >= 0; i--) {
        const gb = this.gammaBlasts[i];
        gb.elapsed += dt;
        if (gb.elapsed >= gb.duration) {
          this.gammaBlasts[i] = this.gammaBlasts[this.gammaBlasts.length - 1];
          this.gammaBlasts.pop();
        }
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const s = this.shockwaves[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.shockwaves[i] = this.shockwaves[this.shockwaves.length - 1];
          this.shockwaves.pop();
          continue;
        }
        const t = 1 - s.life / s.maxLife;
        const r0 = s.startRadius ?? 12;
        s.radius = r0 + (s.maxRadius - r0) * (1 - (1 - t) * (1 - t));
      }

      for (let i = this.carBlasts.length - 1; i >= 0; i--) {
        this.carBlasts[i].life -= dt;
        if (this.carBlasts[i].life <= 0) {
          this.carBlasts[i] = this.carBlasts[this.carBlasts.length - 1];
          this.carBlasts.pop();
        }
      }

      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) {
          this.slashes[i] = this.slashes[this.slashes.length - 1];
          this.slashes.pop();
        }
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        if (ft.life <= 0) {
          this.floatingTexts[i] = this.floatingTexts[this.floatingTexts.length - 1];
          this.floatingTexts.pop();
          continue;
        }
        ft.y += ft.vy * dt;
      }
    }

    writeShakeOffset(out) {
      if (this.shakeTime <= 0) {
        out.x = 0;
        out.y = 0;
        return out;
      }
      const ratio = this.shakeTime / (this.shakeDuration || 0.2);
      const mag = this.shakeIntensity * (ratio > 1 ? 1 : ratio);
      out.x = (Math.random() - 0.5) * mag * 2;
      out.y = (Math.random() - 0.5) * mag * 2;
      return out;
    }

    render3D(renderer, cx, cz, cullRadius) {
      const cullSq = cullRadius * cullRadius;

      for (let i = 0; i < MAX_SURFACE_MARKS; i++) {
        const mark = this.surfaceMarks[i];
        if (!mark.active) continue;
        const dx = mark.x - cx, dz = mark.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;
        const fade = mark.life < 2.6 ? Math.max(0.08, mark.life / 2.6) : 1;
        let sx = 0.22, sy = 0.22, sz = 0.04;
        let r = 0.05, g = 0.045, b = 0.04, em = 0;
        if (mark.kind === 'scuff') {
          sx = 0.46; sy = 0.16; sz = 0.035;
          r = 0.18; g = 0.16; b = 0.14;
        } else if (mark.kind === 'burn') {
          sx = 0.34; sy = 0.34; sz = 0.04;
          r = 0.22; g = 0.08; b = 0.03;
          em = 0.55 * fade;
        } else if (mark.kind === 'crack') {
          sx = 0.72; sy = 0.10; sz = 0.04;
          r = 0.10; g = 0.09; b = 0.08;
        }
        if (Math.abs(mark.nx) > 0.5) {
          renderer.pushBox(mark.x, mark.y, mark.z, 0.04, sy, sx, r, g, b, 0.94 * fade, em);
        } else if (Math.abs(mark.ny) > 0.5) {
          renderer.pushBox(mark.x, mark.y, mark.z, sx, 0.035, sy, r, g, b, 0.94 * fade, em);
        } else {
          renderer.pushBox(mark.x, mark.y, mark.z, sx, sy, 0.04, r, g, b, 0.94 * fade, em);
        }
      }

      // Irradiated green ground cracks & molten gamma blast craters
      for (let i = 0; i < MAX_GAMMA_CRATERS; i++) {
        const cr = this.gammaCraters[i];
        if (!cr.active) continue;
        const dx = cr.x - cx, dz = cr.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;
        const frac = Math.max(0, Math.min(1, cr.life / cr.maxLife));
        const fade = frac < 0.18 ? (frac / 0.18) : 1;
        const pulse = 0.88 + Math.sin(cr.phase) * 0.12;
        const rad = cr.radius;
        // Charred dark obsidian-basalt blast crater basin + compact glowing emerald center vent
        renderer.pushCylinder(cr.x, 0.44, cr.z, 0, 0, 0, rad * 2.12, 0.62, rad * 2.12, 0.11, 0.12, 0.10, 0.94 * fade, 0);
        renderer.pushCylinder(cr.x, 0.50, cr.z, 0, 0, 0, rad * 1.82, 0.52, rad * 1.82, 0.04, 0.06, 0.04, 0.96 * fade, 0);
        renderer.pushCylinder(cr.x, 0.54, cr.z, 0, 0, 0, rad * 0.46, 0.44, rad * 0.46, 0.12, 0.58, 0.16, 0.88 * fade, 0.68 * pulse * fade);
        renderer.pushCylinder(cr.x, 0.57, cr.z, 0, 0, 0, rad * 0.22, 0.42, rad * 0.22, 0.36, 1.0, 0.34, 0.94 * fade, 0.95 * pulse * fade);
        if (renderer.pushGlowSphere) {
          renderer.pushGlowSphere(cr.x, 2.2, cr.z, rad * 0.85, 5.5, rad * 0.85, 0.22, 0.95, 0.26, 0.22 * pulse * fade, 1.8);
        }
      }

      for (let i = 0; i < MAX_GAMMA_CRACKS; i++) {
        const gc = this.gammaCracks[i];
        if (!gc.active) continue;
        const dx = gc.x - cx, dz = gc.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;
        const heat = Math.max(0, Math.min(1, gc.life / gc.maxLife));
        const fade = heat < 0.18 ? (heat / 0.18) : 1;
        const em = Math.min(1.0, 0.55 + heat * 0.85);
        // Deep dark jagged earth fissure under blazing molten gamma green crack
        renderer.pushBox(gc.x, 0.58, gc.z, gc.width * 1.95, 0.24, gc.len * 1.06, 0.03, 0.05, 0.03, 0.95 * fade, 0, gc.yaw, 0, 0);
        renderer.pushBox(gc.x, 0.66, gc.z, gc.width * 0.92, 0.24, gc.len, 0.34, 1.0, 0.32, 0.98 * fade, em, gc.yaw, 0, 0);
        if (renderer.pushGlowSphere) {
          renderer.pushGlowSphere(gc.x, 0.95, gc.z, gc.width * 1.9, 0.85, gc.len * 0.56, 0.32, 1.0, 0.36, 0.36 * fade * heat, 1.8, gc.yaw, 0, 0);
        }
      }

      // Colossal Gamma Green Mushroom Cloud Explosion (Minus One scale)
      for (let i = 0; i < this.gammaBlasts.length; i++) {
        const gb = this.gammaBlasts[i];
        const p = Math.min(1, gb.elapsed / gb.duration);
        const fade = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
        const rise = Math.pow(Math.min(1, p / 0.55), 0.62);

        if (gb.elapsed < 0.38 && renderer.pushGlowSphere) {
          const fl = Math.max(0, 1 - gb.elapsed / 0.38);
          const flR = 65 + (1 - fl) * (gb.radius * 0.85);
          renderer.pushGlowSphere(gb.x, gb.y + 38, gb.z, flR, flR * 0.92, flR, 0.68, 1.0, 0.52, 0.90 * fl, 2.2);
        }
        if (p < 0.58 && renderer.pushGlowSphere && renderer.pushGlowCylinder) {
          const sw = Math.min(1, p / 0.45);
          const swEase = 1 - Math.pow(1 - sw, 2.4);
          const swFade = p < 0.45 ? Math.max(0.18, 1 - sw * 0.65) : Math.max(0, 1 - (p - 0.45) / 0.13);
          const waveR = 2.0 + swEase * (gb.radius - 2.0);
          // Ground-hugging expanding emerald shockwave dome + bright glowing AoE pressure wall racing to exact blast radius
          renderer.pushGlowSphere(gb.x, 8, gb.z, waveR * 0.92, Math.max(18, 42 * (1 - sw * 0.45)), waveR * 0.92, 0.34, 1.0, 0.36, 0.32 * swFade, 2.1);
          renderer.pushGlowCylinder(gb.x, 2.2, gb.z, 0, 0, 0, waveR * 2.0, 6.5 * swFade + 2.5, waveR * 2.0, 0.22, 0.96, 0.30, 0.48 * swFade, 2.0);
          // Crisp 36-segment glowing green Mach shockwave wall & exact outer AoE perimeter ring
          const waveSegs = 36;
          const segArc = (2 * Math.PI * waveR) / waveSegs * 1.08;
          const wallH = 11.0 * swFade + 2.2;
          const wallThick = 6.5 * swFade + 2.5;
          for (let k = 0; k < waveSegs; k++) {
            const ang = (k / waveSegs) * Math.PI * 2;
            const wx = gb.x + Math.cos(ang) * waveR;
            const wz = gb.z + Math.sin(ang) * waveR;
            renderer.pushBox(wx, wallH * 0.45 + 0.5, wz, wallThick, wallH, segArc, 0.38, 1.0, 0.42, 0.88 * swFade, 1.0, -ang, 0, 0);
            renderer.pushGlowSphere(wx, 2.4, wz, wallThick * 0.85, wallH * 0.42, segArc * 0.56, 0.42, 1.0, 0.46, 0.42 * swFade, 2.2, -ang, 0, 0);
          }
          // Subtle pulsing green AoE boundary indicator at full gb.radius so player sees exact clap reach
          const ringFade = Math.max(0, 1 - p / 0.58) * 0.72;
          const ringSegLen = (2 * Math.PI * gb.radius) / waveSegs * 0.84;
          for (let k = 0; k < waveSegs; k++) {
            const ang = (k / waveSegs) * Math.PI * 2;
            const rx = gb.x + Math.cos(ang) * gb.radius;
            const rz = gb.z + Math.sin(ang) * gb.radius;
            renderer.pushBox(rx, 1.1, rz, 4.2, 1.6, ringSegLen, 0.34, 1.0, 0.40, ringFade, 1.0, -ang, 0, 0);
          }
        }
        const stemH = 55 + rise * 235;
        const stemR = (28 + rise * 30) * (0.75 + 0.25 * fade);
        if (renderer.pushGlowCylinder && renderer.pushGlowSphere) {
          renderer.pushGlowCylinder(gb.x, stemH * 0.5, gb.z, 0, 0, 0, stemR * 1.35, stemH, stemR * 1.35, 0.14, 0.78, 0.18, 0.54 * fade, 2.0);
          renderer.pushGlowCylinder(gb.x, stemH * 0.5, gb.z, 0, 0, 0, stemR * 0.68, stemH, stemR * 0.68, 0.66, 1.0, 0.46, 0.74 * fade, 2.0);
          const capY = stemH + 14;
          const capR = (58 + rise * 126) * (0.78 + 0.22 * fade);
          renderer.pushSphere(gb.x, capY + capR * 0.22, gb.z, capR * 1.55, capR * 0.88, capR * 1.55, 0.10, 0.22, 0.10, fade * 0.82, 0.20 * fade);
          renderer.pushGlowSphere(gb.x, capY, gb.z, capR * 1.25, capR * 0.72, capR * 1.25, 0.22, 0.95, 0.26, 0.70 * fade, 2.0);
          renderer.pushGlowSphere(gb.x, capY - capR * 0.08, gb.z, capR * 0.78, capR * 0.48, capR * 0.78, 0.72, 1.0, 0.48, 0.86 * fade, 2.2);
          renderer.pushGlowCylinder(gb.x, stemH * 0.56, gb.z, 0, 0, 0, capR * 0.92, 12, capR * 0.92, 0.64, 1.0, 0.58, 0.36 * fade, 2.0);
        }
      }

      // Ground scorch discs
      for (let i = 0; i < MAX_DECALS; i++) {
        const d = this.decals[i];
        if (!d.active) continue;
        const dx = d.x - cx, dz = d.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;
        renderer.pushCylinder(d.x, 0.35, d.z, 0, 0, 0, d.radius * 2, 0.4, d.radius * 2, d.r, d.g, d.b, 0.72, 0);
      }

      // Glowing molten Godzilla footprints seared into the asphalt (4-toed claw tracks cooling from magma to basalt!)
      for (let i = 0; i < MAX_FOOTPRINTS; i++) {
        const fp = this.footprints[i];
        if (!fp.active) continue;
        const dx = fp.x - cx, dz = fp.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;
        const heat = Math.max(0, Math.min(1, fp.life / fp.maxLife));
        const fade = heat < 0.14 ? (heat / 0.14) : 1;
        const sc = fp.scale;
        const sinY = Math.sin(fp.yaw), cosY = Math.cos(fp.yaw);
        const rX = cosY, rZ = -sinY;

        // Color cools from blazing incandescent yellow-orange -> molten lava red -> charred dark crust
        const em = Math.min(1, heat * 1.35);
        const lr = 0.14 + Math.min(1, heat * 1.45) * 0.86;
        const lg = 0.05 + Math.pow(heat, 1.35) * 0.62;
        const lb = 0.03 + Math.pow(heat, 2.4) * 0.20;

        // Dark charred asphalt scorch rim around footprint
        renderer.pushCylinder(fp.x, 0.38, fp.z, fp.yaw, 0, 0, 26 * sc, 0.38, 34 * sc, 0.10, 0.05, 0.04, 0.82 * fade, 0);
        // Incandescent molten heel & sole imprint
        renderer.pushCylinder(fp.x - sinY * (2.5 * sc), 0.50, fp.z - cosY * (2.5 * sc), fp.yaw, 0, 0, 17 * sc, 0.45, 22 * sc, lr, lg, lb, 0.94 * fade, em);
        if (heat > 0.28) {
          renderer.pushCylinder(fp.x - sinY * (2.0 * sc), 0.58, fp.z - cosY * (2.0 * sc), fp.yaw, 0, 0, 10 * sc, 0.42, 13 * sc, 1.0, 0.78 * heat, 0.24 * heat, 0.90 * fade, 1.0);
        }
        // 4 Searing molten clawed toe imprints fanned forward
        for (let toe = -1.5; toe <= 1.5; toe += 1) {
          const tYaw = fp.yaw + toe * 0.22;
          const tx = fp.x + sinY * (13.5 * sc) + rX * (toe * 5.2 * sc);
          const tz = fp.z + cosY * (13.5 * sc) + rZ * (toe * 5.2 * sc);
          renderer.pushCylinder(tx, 0.52, tz, tYaw, 0, 0, 4.6 * sc, 0.44, 11.5 * sc, lr, lg * 1.08, lb, 0.94 * fade, em);
        }
        // Subtle rising additive lava glow halo on fresh steps
        if (heat > 0.32 && renderer.pushGlowSphere) {
          const hG = (heat - 0.32) / 0.68;
          renderer.pushGlowSphere(fp.x + sinY * (2 * sc), 2.5, fp.z + cosY * (2 * sc), 24 * sc, 5.5, 30 * sc, 1.0, 0.32, 0.04, 0.34 * hG, 2.0, fp.yaw, 0, 0);
        }
      }

      // Biollante bubbling radioactive toxic sap / slime pools poisoning the pavement
      for (let i = 0; i < MAX_POISON_POOLS; i++) {
        const p = this.poisonPools[i];
        if (!p.active) continue;
        const dx = p.x - cx, dz = p.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;
        const frac = Math.max(0, Math.min(1, p.life / p.maxLife));
        const fade = frac < 0.18 ? (frac / 0.18) : 1;
        const pulse = 1 + Math.sin(p.phase) * 0.05;
        const rad = p.radius * pulse * (0.65 + 0.35 * fade);

        // Dark corroded acid border + vivid glowing chartreuse-emerald slime lake + glowing amber heart
        renderer.pushCylinder(p.x, 0.40, p.z, 0, 0, 0, rad * 2.12, 0.38, rad * 2.12, 0.08, 0.16, 0.05, 0.80 * fade, 0.10);
        renderer.pushCylinder(p.x, 0.50, p.z, 0, 0, 0, rad * 1.82, 0.46, rad * 1.82, 0.28, 0.88, 0.14, 0.90 * fade, 0.72 * fade);
        renderer.pushCylinder(p.x, 0.58, p.z, 0, 0, 0, rad * 1.08, 0.44, rad * 1.08, 0.86, 0.98, 0.22, 0.88 * fade, 0.94 * fade);

        // 3 bubbling slimy acid blisters swelling & popping on the puddle surface
        for (let b = 0; b < 3; b++) {
          const bAng = p.phase * 0.25 + b * 2.1;
          const bDist = rad * (0.28 + (b % 2) * 0.30);
          const bPop = Math.sin(((p.phase * 0.55 + b * 0.33) % 1) * Math.PI);
          const bRad = (4.5 + bPop * 5.2) * fade;
          renderer.pushSphere(p.x + Math.cos(bAng) * bDist, 1.2 + bPop * 2.2, p.z + Math.sin(bAng) * bDist,
            bRad, bRad * 0.78, bRad, 0.62, 0.98, 0.24, 0.88 * fade, 0.86);
        }
        if (renderer.pushGlowSphere) {
          renderer.pushGlowSphere(p.x, 3.0, p.z, rad * 1.65, 7.5, rad * 1.65, 0.36, 0.94, 0.14, 0.26 * fade, 2.0);
        }
      }

      for (let i = 0; i < this.carBlasts.length; i++) {
        const blast = this.carBlasts[i];
        const dx = blast.x - cx, dz = blast.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;
        const t = blast.life / blast.maxLife;
        const grow = 1 - t;
        const fire = 0.85 + grow * 1.15;
        renderer.pushSphere(blast.x, blast.y + grow * 0.35, blast.z, fire, fire * 0.82, fire, 1.0, 0.52, 0.12, 0.88 * t, 0.9);
        renderer.pushSphere(blast.x, blast.y + 0.55 + grow * 0.7, blast.z, fire * 0.72, fire * 0.9, fire * 0.72, 0.32, 0.30, 0.28, 0.42 * t, 0);
        if (renderer.pushGlowSphere) {
          renderer.pushGlowSphere(blast.x, blast.y + 0.2, blast.z, fire * 1.7, fire * 1.35, fire * 1.7, 1.0, 0.46, 0.08, 0.38 * t, 1.6);
        }
      }

      // Expanding 3D shockwave rings (auto-scaled so street-scale rings stay humanoid-proportioned)
      for (let i = 0; i < this.shockwaves.length; i++) {
        const s = this.shockwaves[i];
        const t = s.life / s.maxLife;
        const small = s.maxRadius < 10;
        const segs = s.maxRadius > 40 ? 28 : 12;
        const segLen = (2 * Math.PI * s.radius) / segs * 0.96;
        const thick = small ? Math.max(0.08, s.maxRadius * 0.085) * t : (s.maxRadius > 120 ? 7.5 : 4.5) * t;
        const tall = small ? Math.max(0.04, s.maxRadius * 0.045) * t : (s.maxRadius > 120 ? 6.5 : 3.5) * t;
        const yOff = small ? tall * 0.5 + 0.04 : Math.max(1.2, tall * 0.42);
        for (let k = 0; k < segs; k++) {
          const ang = (k / segs) * Math.PI * 2;
          const sx = s.x + Math.cos(ang) * s.radius;
          const sz = s.z + Math.sin(ang) * s.radius;
          renderer.pushBox(sx, s.y + yOff, sz, thick, tall, segLen, s.r, s.g, s.b, 0.86 * t, 1.0, -ang, 0, 0);
        }
      }

      // 3D slash arcs (tail swipe & claw slash trails)
      for (let i = 0; i < this.slashes.length; i++) {
        const sl = this.slashes[i];
        const t = sl.life / sl.maxLife;
        const segs = 8;
        const startYaw = sl.yaw - sl.arcSpread * 0.5;
        for (let c = 0; c < sl.clawCount; c++) {
          const rOff = (c - (sl.clawCount - 1) * 0.5) * (sl.rOff ?? 14);
          const rad = sl.radius + rOff;
          const thick = sl.thickness ?? 5;
          const tall = sl.height ?? 3.5;
          const yStep = sl.height ?? 4;
          const segLen = (sl.arcSpread * rad) / segs * 1.08;
          for (let k = 0; k < segs; k++) {
            const a = startYaw + ((k + 0.5) / segs) * sl.arcSpread;
            const px = sl.x + Math.sin(a) * rad;
            const pz = sl.z + Math.cos(a) * rad;
            renderer.pushBox(px, sl.y + c * yStep, pz, thick * t, tall * t, segLen, sl.r, sl.g, sl.b, 0.88 * t, 1.0, a + Math.PI * 0.5, 0, 0);
          }
        }
      }

      // Pooled 3D particles
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.particlePool[i];
        if (!p.active) continue;
        const dx = p.x - cx, dz = p.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;

        const t = p.life / p.maxLife;
        const size = p.endSize + (p.size - p.endSize) * t;
        const alpha = p.a * t;
        if (p.shape === 'box') {
          renderer.pushBox(p.x, p.y, p.z, size, size, size, p.r, p.g, p.b, alpha, p.emissive, p.rot, p.rot * 0.7, 0);
        } else if (p.emissive >= 0.9 && renderer.pushGlowSphere) {
          renderer.pushGlowSphere(p.x, p.y, p.z, size, size, size, p.r, p.g, p.b, alpha, p.emissive);
        } else {
          renderer.pushSphere(p.x, p.y, p.z, size, size, size, p.r, p.g, p.b, alpha, p.emissive);
        }
      }
    }

    renderOverlay2D(ctx2d, viewProj, viewW, viewH) {
      if (this.floatingTexts.length === 0) return;
      ctx2d.font = 'bold 14px system-ui, sans-serif';
      ctx2d.textAlign = 'center';
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i];
        Mat4.projectToScreen(ft.x, ft.y, ft.z, viewProj, viewW, viewH, this._projScratch);
        if (!this._projScratch.visible) continue;
        const t = ft.life / ft.maxLife;
        ctx2d.globalAlpha = t;
        ctx2d.fillStyle = '#000';
        ctx2d.fillText(ft.text, this._projScratch.x + 1, this._projScratch.y + 1);
        ctx2d.fillStyle = ft.color;
        ctx2d.fillText(ft.text, this._projScratch.x, this._projScratch.y);
      }
      ctx2d.globalAlpha = 1;
    }
  }

  return { VFXManager3D };
})();
