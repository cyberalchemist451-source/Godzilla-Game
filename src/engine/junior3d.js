window.Kaiju3D = window.Kaiju3D || {};

/**
 * Godzilla Junior NPC Manager — Spawns randomly on the map ONLY while SpaceGodzilla
 * is active. SpaceGodzilla's attacks knock him down or slam him into buildings; once a
 * health bar is reduced, Junior scrambles up and flees to a different quadrant of the city.
 */
window.Kaiju3D.Junior = (function () {
  const MathUtil = window.Kaiju3D.Math;
  const { Mat4 } = MathUtil;

  const JR_SKIN = -1.0;
  const JR_S = 0.96;
  const JR_V = 1.06;
  const JR_SY = JR_S * JR_V;
  const JR_BODY_R = 0.16, JR_BODY_G = 0.34, JR_BODY_B = 0.22;
  const JR_BELLY_R = 0.24, JR_BELLY_G = 0.44, JR_BELLY_B = 0.27;
  const JR_FIN_R = 0.26, JR_FIN_G = 0.56, JR_FIN_B = 0.36;

  class JuniorManager3D {
    constructor() {
      this.active = false;
      this.x = 0;
      this.y = 0;
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.yaw = 0;
      this.radius = 28;
      this.height = 84;
      this.maxHp = 320;
      this.hp = 320;
      this.barsReduced = 0;
      this.state = 'idle'; // 'idle' | 'knocked' | 'fleeing'
      this.fleeQueued = false;
      this.knockdownTimer = 0;
      this.knockdownDuration = 0.95;
      this.hitFlashTimer = 0;
      this.fleeTargetX = 0;
      this.fleeTargetZ = 0;
      this.fleeTargetQuadrant = 0;
      this.fleeTimer = 0;
      this.walkPhase = 0;
      this.wanderYaw = 0;
      this.wanderTimer = 0;
      this.impactCooldowns = new WeakMap();
      this.tail = [];
      for (let i = 0; i < 8; i++) {
        this.tail.push({ x: 0, y: 18, z: 0 });
      }
      this._projOut = { x: 0, y: 0, visible: false };
    }

    syncForKaiju(kaiju, city) {
      const shouldBeActive = Boolean(kaiju && kaiju.id === 'spacegodzilla' && city);
      if (!shouldBeActive) {
        this.active = false;
        return;
      }
      if (!this.active) {
        this.spawnRandomly(city, kaiju.x, kaiju.z);
      }
    }

    spawnRandomly(city, avoidX, avoidZ) {
      this.active = true;
      const avoidQ = this.getQuadrant(city, avoidX, avoidZ);
      const targetQ = (avoidQ + 1 + Math.floor(Math.random() * 3)) % 4;
      const pt = this._pickClearPointInQuadrant(city, targetQ, avoidX, avoidZ);
      this.x = pt.x;
      this.z = pt.z;
      this.y = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.yaw = Math.atan2(avoidX - this.x, avoidZ - this.z);
      this.maxHp = 320;
      this.hp = this.maxHp;
      this.barsReduced = 0;
      this.state = 'idle';
      this.fleeQueued = false;
      this.knockdownTimer = 0;
      this.hitFlashTimer = 0;
      this.fleeTimer = 0;
      this.walkPhase = 0;
      this.wanderYaw = this.yaw;
      this.wanderTimer = 1.5;
      this.impactCooldowns = new WeakMap();
      this._resetTail();
    }

    _resetTail() {
      for (let i = 0; i < this.tail.length; i++) {
        this.tail[i].x = this.x - Math.sin(this.yaw) * (16 + i * 7.5);
        this.tail[i].y = Math.max(4, 18 * (1 - (i / this.tail.length) * 0.65));
        this.tail[i].z = this.z - Math.cos(this.yaw) * (16 + i * 7.5);
      }
    }

    getQuadrant(city, x, z) {
      const midX = city.width * 0.5;
      const landDepth = city.depth - (city.bayDepth || 0);
      const midZ = landDepth * 0.5;
      const east = x >= midX ? 1 : 0;
      const south = z >= midZ ? 2 : 0;
      return east + south; // 0: NW, 1: NE, 2: SW, 3: SE
    }

    _pickClearPointInQuadrant(city, quadrant, avoidX = null, avoidZ = null) {
      const pad = 210;
      const midX = city.width * 0.5;
      const landDepth = Math.max(600, city.depth - (city.bayDepth || 0));
      const midZ = landDepth * 0.5;
      const minX = (quadrant & 1) ? midX + 90 : pad;
      const maxX = (quadrant & 1) ? city.width - pad : midX - 90;
      const minZ = (quadrant & 2) ? midZ + 90 : pad;
      const maxZ = (quadrant & 2) ? landDepth - pad : midZ - 90;

      let best = { x: (minX + maxX) * 0.5, z: (minZ + maxZ) * 0.5 };
      let bestScore = -1e9;
      for (let attempt = 0; attempt < 24; attempt++) {
        const cx = minX + Math.random() * Math.max(40, maxX - minX);
        const cz = minZ + Math.random() * Math.max(40, maxZ - minZ);
        let blocked = false;
        for (let i = 0; i < city.buildings.length; i++) {
          const b = city.buildings[i];
          if (b.destroyed) continue;
          if (cx >= b.x - 36 && cx <= b.x + b.w + 36 && cz >= b.z - 36 && cz <= b.z + b.d + 36) {
            blocked = true;
            break;
          }
        }
        const distAvoid = avoidX !== null ? Math.hypot(cx - avoidX, cz - avoidZ) : 900;
        const score = (blocked ? -10000 : 0) + Math.min(1200, distAvoid);
        if (score > bestScore) {
          bestScore = score;
          best = { x: cx, z: cz };
          if (!blocked && distAvoid > 520) break;
        }
      }
      return best;
    }

    _beginFlee(city, world) {
      const curQ = this.getQuadrant(city, this.x, this.z);
      const nextQ = (curQ + 1 + Math.floor(Math.random() * 3)) % 4;
      const dest = this._pickClearPointInQuadrant(city, nextQ, this.x, this.z);
      this.barsReduced += 1;
      this.state = 'fleeing';
      this.fleeQueued = false;
      this.fleeTargetQuadrant = nextQ;
      this.fleeTargetX = dest.x;
      this.fleeTargetZ = dest.z;
      this.fleeTimer = 8.5;
      this.knockdownTimer = 0;
      this.hp = this.maxHp;
      if (world && world.vfx) {
        world.vfx.spawnFloatingText(this.x, this.y + 92, this.z, 'JUNIOR FLEEING!', '#4ade80');
        world.vfx.spawnShockwave(this.x, 10, this.z, 95, 0.35, 0.95, 0.55, 0.36);
      }
      if (world && world.sfx && typeof world.sfx.playJuniorChirp === 'function') {
        world.sfx.playJuniorChirp(true);
      }
    }

    takeHit(damage, pushX, pushZ, upwardVel, knockDuration, world) {
      if (!this.active || !world || !world.city) return false;
      const city = world.city;
      const dmg = Math.max(1, damage);
      this.hp = Math.max(0, this.hp - dmg);
      this.hitFlashTimer = 0.20;

      const pushLen = Math.hypot(pushX, pushZ) || 1;
      const nx = pushX / pushLen;
      const nz = pushZ / pushLen;
      const speed = Math.min(720, pushLen);
      this.vx = nx * speed;
      this.vz = nz * speed;
      if (upwardVel > 0) this.vy = Math.max(this.vy, upwardVel);
      if (knockDuration > 0) {
        this.state = 'knocked';
        this.knockdownTimer = Math.max(this.knockdownTimer, knockDuration);
        this.knockdownDuration = Math.max(0.75, this.knockdownTimer);
      }

      if (world.vfx) {
        world.vfx.spawnParticle({
          x: this.x, y: Math.max(16, this.y + 38), z: this.z,
          vx: nx * 90, vy: 85, vz: nz * 90,
          size: 16, endSize: 34, r: 1.0, g: 0.72, b: 0.28, a: 0.82, emissive: 1, life: 0.28
        });
      }
      if (world.sfx && typeof world.sfx.playJuniorChirp === 'function' && knockDuration >= 0.45) {
        world.sfx.playJuniorChirp(false);
      }

      if (this.hp <= 0) {
        if (this.state === 'knocked' && this.knockdownTimer > 0.35) {
          this.fleeQueued = true;
          this.knockdownTimer = Math.min(this.knockdownTimer, 0.55);
        } else {
          this._beginFlee(city, world);
        }
      }
      return true;
    }

    applyConeAttack(ox, oy, oz, yaw, halfArc, range, vReach, damage, knockSpeed, upwardVel, knockDuration, world) {
      if (!this.active) return false;
      const dx = this.x - ox;
      const dz = this.z - oz;
      const dist = Math.hypot(dx, dz);
      const effRange = range + this.radius;
      if (dist > effRange) return false;
      if (Math.abs((this.y + 24) - oy) > vReach + 80) return false;
      if (halfArc < Math.PI * 0.98 && dist > 6) {
        const ang = Math.atan2(dx, dz);
        if (MathUtil.angleDiff(ang, yaw) > halfArc + 0.22) return false;
      }
      const dirX = dist > 1 ? dx / dist : Math.sin(yaw);
      const dirZ = dist > 1 ? dz / dist : Math.cos(yaw);
      return this.takeHit(damage, dirX * knockSpeed, dirZ * knockSpeed, upwardVel, knockDuration, world);
    }

    applyBeamSegment(sx, sy, sz, ex, ey, ez, beamRadius, damage, dirX, dirZ, world) {
      if (!this.active) return false;
      const d = MathUtil.pointToSegmentDist3D(
        this.x, this.y + 38, this.z,
        sx, sy, sz, ex, ey, ez
      );
      if (d > beamRadius + this.radius + 14) return false;
      const ox = dirX || 0;
      const oz = dirZ || 1;
      const len = Math.hypot(ox, oz) || 1;
      const knockSpeed = 290;
      return this.takeHit(damage * 0.45, (ox / len) * knockSpeed, (oz / len) * knockSpeed, 45, 0.42, world);
    }

    update(dt, kaiju, world) {
      if (!world || !world.city) return;
      this.syncForKaiju(kaiju, world.city);
      if (!this.active) return;

      const city = world.city;
      if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

      // SpaceGodzilla direct body collision / sprint ramming pushes Junior back hard!
      const kdx = this.x - kaiju.x;
      const kdz = this.z - kaiju.z;
      const kDist = Math.hypot(kdx, kdz);
      const minSep = (kaiju.radius || 58) + this.radius + 4;
      if (kaiju.y < 75 && kDist < minSep && this.state !== 'fleeing') {
        const nx = kDist > 0.5 ? kdx / kDist : Math.sin(kaiju.yaw);
        const nz = kDist > 0.5 ? kdz / kDist : Math.cos(kaiju.yaw);
        this.x = kaiju.x + nx * minSep;
        this.z = kaiju.z + nz * minSep;
        const speedMult = kaiju.isSprinting ? 460 : 240;
        if (kaiju.isSprinting || Math.hypot(kaiju.vx, kaiju.vz) > 40) {
          this.takeHit(kaiju.isSprinting ? 65 : 18, nx * speedMult, nz * speedMult, kaiju.isSprinting ? 140 : 40, kaiju.isSprinting ? 0.72 : 0.30, world);
        }
      }

      // Gravity & Airborne knockback arc
      if (this.y > 0 || this.vy > 0) {
        this.vy -= 440 * dt;
        this.y += this.vy * dt;
        if (this.y <= 0) {
          this.y = 0;
          if (Math.abs(this.vy) > 90 && world.vfx) {
            world.vfx.spawnRubbleBurst(this.x, 4, this.z, 6, 0.55, 0.52, 0.48);
          }
          this.vy = 0;
        }
      }

      if (this.state === 'knocked') {
        this.knockdownTimer -= dt;
        this.vx *= Math.pow(0.08, dt);
        this.vz *= Math.pow(0.08, dt);
        if (this.knockdownTimer <= 0 && this.y <= 0.5) {
          this.knockdownTimer = 0;
          if (this.fleeQueued) {
            this._beginFlee(city, world);
          } else {
            this.state = 'idle';
          }
        }
      } else if (this.state === 'fleeing') {
        this.fleeTimer -= dt;
        const tdx = this.fleeTargetX - this.x;
        const tdz = this.fleeTargetZ - this.z;
        const rem = Math.hypot(tdx, tdz);
        if (rem < 90 || this.fleeTimer <= 0) {
          this.state = 'idle';
          this.vx = 0;
          this.vz = 0;
          this.hp = this.maxHp;
        } else {
          const fleeSpeed = 245;
          const desiredYaw = Math.atan2(tdx, tdz);
          this.yaw = MathUtil.turnTowards(this.yaw, desiredYaw, 8.5 * dt, 12, dt);
          this.vx = MathUtil.lerp(this.vx, (tdx / rem) * fleeSpeed, Math.min(1, dt * 8));
          this.vz = MathUtil.lerp(this.vz, (tdz / rem) * fleeSpeed, Math.min(1, dt * 8));
          this.walkPhase += dt * 11.5;
        }
      } else {
        // Alert idle behavior: face SpaceGodzilla cautiously or patrol short distances
        const sdx = kaiju.x - this.x;
        const sdz = kaiju.z - this.z;
        const sDist = Math.hypot(sdx, sdz);
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 1.6 + Math.random() * 1.4;
          if (sDist < 520) {
            this.wanderYaw = Math.atan2(-sdx, -sdz) + (Math.random() - 0.5) * 0.7;
          } else {
            this.wanderYaw = Math.random() * Math.PI * 2;
          }
        }
        const moveSpd = sDist < 420 ? 78 : 34;
        this.yaw = MathUtil.turnTowards(this.yaw, this.wanderYaw, 4.2 * dt, 8, dt);
        this.vx = MathUtil.lerp(this.vx, Math.sin(this.wanderYaw) * moveSpd, Math.min(1, dt * 5));
        this.vz = MathUtil.lerp(this.vz, Math.cos(this.wanderYaw) * moveSpd, Math.min(1, dt * 5));
        this.walkPhase += dt * (moveSpd * 0.085);
      }

      this.x += this.vx * dt;
      this.z += this.vz * dt;

      // Building interactions: knocked-back Junior crashes into nearby buildings via spatial grid
      const speed = Math.hypot(this.vx, this.vz);
      const slamming = this.state === 'knocked' || speed > 135;
      const hasGrid = Array.isArray(city.grid) && city.gridCols > 0 && city.cellSize > 0;
      const checkBuilding = (b) => {
        if (b.destroyed) return;
        const bHeight = city.getCurrentHeight(b);
        if (this.y >= bHeight + 6) return;
        const cx = Math.max(b.x, Math.min(this.x, b.x + b.w));
        const cz = Math.max(b.z, Math.min(this.z, b.z + b.d));
        const dx = this.x - cx;
        const dz = this.z - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < this.radius * this.radius) {
          if (slamming && (this.knockdownTimer > 0 || speed > 145)) {
            const lastHit = this.impactCooldowns.get(b) ?? -99;
            if ((kaiju.simTime || 0) - lastHit >= 0.28) {
              this.impactCooldowns.set(b, kaiju.simTime || 0);
              const crashDmg = 185 + speed * 0.42;
              city.damageBuilding(b, crashDmg, world.vfx);
              if (world.vfx) {
                world.vfx.addShake(5.5, 0.22);
                world.vfx.spawnShockwave(cx, Math.max(12, this.y + 26), cz, 95, 1.0, 0.65, 0.28, 0.36);
                world.vfx.spawnRubbleBurst(cx, Math.min(bHeight * 0.6, this.y + 38), cz, 10, 0.6, 0.58, 0.54);
              }
              if (world.sfx) world.sfx.playBuildingHit();
              this.vx *= 0.48;
              this.vz *= 0.48;
            }
          }
          if (!b.destroyed) {
            const d = Math.sqrt(dSq) || 0.001;
            const push = this.radius - d;
            this.x += (dx / d) * push;
            this.z += (dz / d) * push;
            if (this.state === 'fleeing') {
              // Steer cleanly around intact skyscraper toward flee destination
              this.wanderYaw += 0.65;
            }
          }
        }
      };
      if (hasGrid) {
        const qPad = this.radius + 32;
        const c0 = MathUtil.clamp(Math.floor((this.x - qPad) / city.cellSize), 0, city.gridCols - 1);
        const c1 = MathUtil.clamp(Math.floor((this.x + qPad) / city.cellSize), 0, city.gridCols - 1);
        const r0 = MathUtil.clamp(Math.floor((this.z - qPad) / city.cellSize), 0, city.gridRows - 1);
        const r1 = MathUtil.clamp(Math.floor((this.z + qPad) / city.cellSize), 0, city.gridRows - 1);
        const qId = ++city._queryStamp;
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const bList = city.grid[r * city.gridCols + c];
            for (let i = 0; i < bList.length; i++) {
              const b = bList[i];
              if (b._qId === qId) continue;
              b._qId = qId;
              checkBuilding(b);
            }
          }
        }
      } else {
        for (let i = 0; i < city.buildings.length; i++) {
          checkBuilding(city.buildings[i]);
        }
      }

      const pad = this.radius + 30;
      const maxLandZ = city.depth - (city.bayDepth || 0) - pad;
      this.x = MathUtil.clamp(this.x, pad, city.width - pad);
      this.z = MathUtil.clamp(this.z, pad, Math.max(pad + 100, maxLandZ));

      // Update tail segments smoothly
      let ax = this.x - Math.sin(this.yaw) * 14;
      let ay = this.y + 18;
      let az = this.z - Math.cos(this.yaw) * 14;
      for (let i = 0; i < this.tail.length; i++) {
        const seg = this.tail[i];
        const t = i / (this.tail.length - 1);
        const sway = Math.sin(this.walkPhase - i * 0.55) * (this.state === 'fleeing' ? 0.32 : 0.14);
        const ty = this.yaw + Math.PI + sway;
        const stepLen = 7.8;
        const tx = ax + Math.sin(ty) * stepLen;
        const tz = az + Math.cos(ty) * stepLen;
        const targetY = this.y + 18 * (1 - t * 0.68);
        seg.x += (tx - seg.x) * Math.min(1, dt * 16);
        seg.y += (targetY - seg.y) * Math.min(1, dt * 14);
        seg.z += (tz - seg.z) * Math.min(1, dt * 16);
        const dx = seg.x - ax, dz = seg.z - az;
        const len = Math.hypot(dx, dz) || 1;
        seg.x = ax + (dx / len) * stepLen;
        seg.z = az + (dz / len) * stepLen;
        ax = seg.x; ay = seg.y; az = seg.z;
      }
    }

    render3D(renderer, time) {
      if (!this.active) return;
      const knockProg = this.knockdownTimer > 0
        ? Math.sin(Math.min(1, this.knockdownTimer / Math.max(0.2, this.knockdownDuration)) * Math.PI * 0.72)
        : 0;
      const flash = this.hitFlashTimer > 0 ? 0.55 : 0;
      const br = JR_BODY_R + flash, bg = JR_BODY_G + flash * 0.25, bb = JR_BODY_B + flash * 0.15;

      const stride = Math.sin(this.walkPhase) * (this.state === 'knocked' ? 0.15 : 1.0);
      const bob = Math.abs(Math.sin(this.walkPhase)) * 2.2 * JR_S;
      const bodyPitch = -knockProg * 1.15 + (this.state === 'fleeing' ? 0.22 : 0.04);
      const bodyRoll = knockProg * 0.28 + stride * 0.06;
      const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
      const rightX = cosY, rightZ = -sinY;
      const baseY = this.y + bob + knockProg * 8.0 * JR_S;

      renderer.pushCylinder(this.x, 0.45, this.z, 0, 0, 0, 32 * JR_S, 0.3, 32 * JR_S, 0.03, 0.05, 0.04, 0.40, 0);

      // Tail segments + emerald dorsal crests
      for (let i = this.tail.length - 1; i >= 0; i--) {
        const seg = this.tail[i];
        const t = i / this.tail.length;
        const r = 8.4 * JR_S * (1 - t * 0.72);
        const sYaw = i === 0 ? this.yaw : Math.atan2(this.tail[i - 1].x - seg.x, this.tail[i - 1].z - seg.z);
        renderer.pushSphere(seg.x, seg.y, seg.z, r * 1.35, r * 1.25, 11.2 * JR_S, br, bg, bb, 1, JR_SKIN, sYaw);
        if (i < this.tail.length - 1) {
          renderer.pushTohoFin(seg.x, seg.y + r * 0.52, seg.z, sYaw, -0.25, 0,
            6.5 * JR_S * (1 - t * 0.65), 8.5 * JR_S * (1 - t * 0.65), 7.5 * JR_S * (1 - t * 0.65), JR_FIN_R, JR_FIN_G, JR_FIN_B, 1, 0.12);
        }
      }

      // Chubby Baby/Junior Pillar Legs
      for (const side of [-1, 1]) {
        const ls = side === -1 ? stride : -stride;
        const liftY = Math.max(0, ls) * 4.5 * JR_S + knockProg * 6.5 * JR_S;
        const lx = this.x + rightX * (side * 7.8 * JR_S) + sinY * (ls * 4.5 * JR_S + knockProg * 9.0 * JR_S);
        const ly = baseY + 12.0 * JR_SY + liftY;
        const lz = this.z + rightZ * (side * 7.8 * JR_S) + cosY * (ls * 4.5 * JR_S + knockProg * 9.0 * JR_S);
        renderer.pushSphere(lx, ly, lz, 8.8 * JR_S, 14.5 * JR_SY, 11.2 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, bodyPitch, bodyRoll);
        renderer.pushSphere(lx + sinY * (2.5 * JR_S), Math.max(2.2, ly - 10.2 * JR_SY), lz + cosY * (2.5 * JR_S),
          7.6 * JR_S, 5.0 * JR_SY, 9.8 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw);
      }

      // Plump torso + lighter sage belly + 3 dorsal plates
      const tiltBack = -Math.sin(-bodyPitch) * 14.0 * JR_S;
      const chestX = this.x + sinY * tiltBack;
      const chestY = baseY + 26.5 * JR_SY - knockProg * 9.0 * JR_SY;
      const chestZ = this.z + cosY * tiltBack;
      renderer.pushHiSphere(this.x, baseY + 15.8 * JR_SY, this.z, 15.0 * JR_S, 16.5 * JR_SY, 16.2 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, bodyPitch, bodyRoll);
      renderer.pushHiSphere(chestX, chestY, chestZ, 13.8 * JR_S, 14.5 * JR_SY, 15.0 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, bodyPitch, bodyRoll);
      renderer.pushSphere(chestX + sinY * (6.8 * JR_S), chestY - 2.0 * JR_SY, chestZ + cosY * (6.8 * JR_S),
        9.4 * JR_S, 12.2 * JR_SY, 6.2 * JR_S, JR_BELLY_R, JR_BELLY_G, JR_BELLY_B, 1, 0, this.yaw, bodyPitch, bodyRoll);

      for (let d = 0; d < 4; d++) {
        const dt = d / 3;
        renderer.pushTohoFin(
          chestX - sinY * ((7.5 - dt * 2.5) * JR_S),
          baseY + (19.0 + d * 6.5) * JR_SY - knockProg * 6.0 * JR_SY,
          chestZ - cosY * ((7.5 - dt * 2.5) * JR_S),
          this.yaw, -0.35 + bodyPitch * 0.4, 0,
          7.5 * JR_S, 9.2 * JR_S, 8.5 * JR_S, JR_FIN_R, JR_FIN_G, JR_FIN_B, 1, 0.14
        );
      }

      // Short stubby arms raised when fleeing/knocked
      for (const side of [-1, 1]) {
        const panicRaise = this.state === 'fleeing' ? Math.sin(time * 16 + side) * 0.45 + 0.5 : knockProg * 0.8;
        const ax = chestX + rightX * (side * 8.2 * JR_S) + sinY * (5.2 * JR_S);
        const ay = chestY + (1.5 + panicRaise * 4.5) * JR_SY;
        const az = chestZ + rightZ * (side * 8.2 * JR_S) + cosY * (5.2 * JR_S);
        renderer.pushSphere(ax, ay, az, 5.2 * JR_S, 4.6 * JR_SY, 7.6 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw - side * 0.25, bodyPitch - 0.35, 0);
      }

      // Cute Rounded Head, Snout & Large Expressive Junior Eyes
      const hx = chestX + sinY * (6.2 * JR_S);
      const hy = chestY + 13.8 * JR_SY - knockProg * 4.5 * JR_SY;
      const hz = chestZ + cosY * (6.2 * JR_S);
      renderer.pushHiSphere(hx, hy, hz, 9.2 * JR_S, 8.0 * JR_SY, 10.6 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, bodyPitch * 0.6, 0);
      renderer.pushSphere(hx + sinY * (6.8 * JR_S), hy - 1.2 * JR_SY, hz + cosY * (6.8 * JR_S),
        5.8 * JR_S, 4.6 * JR_SY, 7.2 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, bodyPitch * 0.6, 0);
      for (const side of [-1, 1]) {
        renderer.pushSphere(
          hx + sinY * (5.2 * JR_S) + rightX * (side * 3.8 * JR_S),
          hy + 1.8 * JR_SY,
          hz + cosY * (5.2 * JR_S) + rightZ * (side * 3.8 * JR_S),
          1.9 * JR_S, 2.2 * JR_SY, 2.2 * JR_S, 1.0, 0.86, 0.28, 1, 0.72, this.yaw
        );
        renderer.pushSphere(
          hx + sinY * (6.2 * JR_S) + rightX * (side * 3.9 * JR_S),
          hy + 1.8 * JR_SY,
          hz + cosY * (6.2 * JR_S) + rightZ * (side * 3.9 * JR_S),
          0.95 * JR_S, 1.25 * JR_SY, 0.95 * JR_S, 0.05, 0.08, 0.10, 1, 0, this.yaw
        );
      }
    }

    renderOverlay2D(ctx2d, viewProjMat, viewW, viewH) {
      if (!this.active) return;
      Mat4.projectToScreen(this.x, this.y + 78, this.z, viewProjMat, viewW, viewH, this._projOut);
      if (!this._projOut.visible) return;
      const sx = this._projOut.x;
      const sy = this._projOut.y;
      if (sx < -80 || sx > viewW + 80 || sy < -60 || sy > viewH + 60) return;

      const barW = 76;
      const barH = 8;
      const x0 = sx - barW * 0.5;
      const y0 = sy - 16;
      const hpPct = Math.max(0, Math.min(1, this.hp / this.maxHp));

      ctx2d.save();
      ctx2d.font = '700 10px Inter, system-ui, sans-serif';
      ctx2d.textAlign = 'center';
      const label = this.state === 'fleeing' ? 'GODZILLA JR · FLEEING!' : 'GODZILLA JUNIOR';
      ctx2d.fillStyle = 'rgba(0,0,0,0.75)';
      ctx2d.fillText(label, sx + 1, y0 - 4);
      ctx2d.fillStyle = this.state === 'fleeing' ? '#fde047' : '#86efac';
      ctx2d.fillText(label, sx, y0 - 5);

      ctx2d.fillStyle = 'rgba(8, 12, 18, 0.85)';
      ctx2d.fillRect(x0 - 1, y0 - 1, barW + 2, barH + 2);
      ctx2d.fillStyle = this.state === 'fleeing' ? '#f59e0b' : '#22c55e';
      ctx2d.fillRect(x0, y0, barW * hpPct, barH);
      ctx2d.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx2d.lineWidth = 1;
      ctx2d.strokeRect(x0 - 0.5, y0 - 0.5, barW + 1, barH + 1);
      ctx2d.restore();
    }

    renderMinimap2D(ctx2d, x0, y0, sx, sz) {
      if (!this.active) return;
      ctx2d.save();
      ctx2d.fillStyle = this.state === 'fleeing' ? '#fde047' : '#22c55e';
      ctx2d.strokeStyle = '#0f172a';
      ctx2d.lineWidth = 1.5;
      ctx2d.beginPath();
      ctx2d.arc(x0 + this.x * sx, y0 + this.z * sz, 4.2, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.stroke();
      ctx2d.restore();
    }
  }

  return { JuniorManager3D };
})();
