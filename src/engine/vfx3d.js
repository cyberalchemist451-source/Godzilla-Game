window.Kaiju3D = window.Kaiju3D || {};

window.Kaiju3D.VFX = (function () {
  const { Mat4 } = window.Kaiju3D.Math;

  const MAX_PARTICLES = 320;
  const MAX_DECALS = 90;
  const MAX_SHOCKWAVES = 24;
  const MAX_SLASHES = 16;
  const MAX_FLOATING_TEXTS = 24;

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

      this.shockwaves = [];
      this.slashes = [];
      this.floatingTexts = [];
      this.shakeTime = 0;
      this.shakeDuration = 0.2;
      this.shakeIntensity = 0;
      this.sfx = null;
      this._projScratch = { x: 0, y: 0, visible: false };
    }

    clear() {
      for (let i = 0; i < MAX_PARTICLES; i++) this.particlePool[i].active = false;
      for (let i = 0; i < MAX_DECALS; i++) this.decals[i].active = false;
      this.particleCursor = 0;
      this.decalCursor = 0;
      this.shockwaves.length = 0;
      this.slashes.length = 0;
      this.floatingTexts.length = 0;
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

    spawnShockwave(x, y, z, maxRadius, r = 0.45, g = 0.9, b = 1.0, life = 0.36) {
      if (this.shockwaves.length >= MAX_SHOCKWAVES) this.shockwaves.shift();
      this.shockwaves.push({
        x, y, z,
        radius: 12,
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
        r: opts.r ?? 1.0,
        g: opts.g ?? 0.72,
        b: opts.b ?? 0.25,
        life: opts.life || 0.24,
        maxLife: opts.life || 0.24
      });
    }

    spawnFloatingText(x, y, z, text, color = '#ffd166') {
      if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) this.floatingTexts.shift();
      this.floatingTexts.push({
        x, y, z,
        text,
        color,
        vy: 38,
        life: 0.9,
        maxLife: 0.9
      });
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

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const s = this.shockwaves[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.shockwaves[i] = this.shockwaves[this.shockwaves.length - 1];
          this.shockwaves.pop();
          continue;
        }
        const t = 1 - s.life / s.maxLife;
        s.radius = 12 + (s.maxRadius - 12) * (1 - (1 - t) * (1 - t));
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

      // Ground scorch discs
      for (let i = 0; i < MAX_DECALS; i++) {
        const d = this.decals[i];
        if (!d.active) continue;
        const dx = d.x - cx, dz = d.z - cz;
        if (dx * dx + dz * dz > cullSq) continue;
        renderer.pushCylinder(d.x, 0.35, d.z, 0, 0, 0, d.radius * 2, 0.4, d.radius * 2, d.r, d.g, d.b, 0.72, 0);
      }

      // Expanding 3D shockwave rings (approximated via segmented ring bars)
      for (let i = 0; i < this.shockwaves.length; i++) {
        const s = this.shockwaves[i];
        const t = s.life / s.maxLife;
        const segs = 12;
        const segLen = (2 * Math.PI * s.radius) / segs * 0.92;
        for (let k = 0; k < segs; k++) {
          const ang = (k / segs) * Math.PI * 2;
          const sx = s.x + Math.cos(ang) * s.radius;
          const sz = s.z + Math.sin(ang) * s.radius;
          renderer.pushBox(sx, s.y + 2, sz, 4.5 * t, 3.5 * t, segLen, s.r, s.g, s.b, 0.8 * t, 0.9, -ang, 0, 0);
        }
      }

      // 3D slash arcs (tail swipe & claw slash trails)
      for (let i = 0; i < this.slashes.length; i++) {
        const sl = this.slashes[i];
        const t = sl.life / sl.maxLife;
        const segs = 8;
        const startYaw = sl.yaw - sl.arcSpread * 0.5;
        for (let c = 0; c < sl.clawCount; c++) {
          const rOff = (c - (sl.clawCount - 1) * 0.5) * 14;
          const rad = sl.radius + rOff;
          const segLen = (sl.arcSpread * rad) / segs * 1.08;
          for (let k = 0; k < segs; k++) {
            const a = startYaw + ((k + 0.5) / segs) * sl.arcSpread;
            const px = sl.x + Math.sin(a) * rad;
            const pz = sl.z + Math.cos(a) * rad;
            renderer.pushBox(px, sl.y + c * 4, pz, 5 * t, 3.5 * t, segLen, sl.r, sl.g, sl.b, 0.88 * t, 1.0, a + Math.PI * 0.5, 0, 0);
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
