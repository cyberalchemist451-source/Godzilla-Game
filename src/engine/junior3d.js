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
      this.targetCrystal = null;
      this.crystalAttackCooldown = 0;
      this.attackAnimTimer = 0;
      this.attackSide = 1;
      this.detourTimer = 0;
      this.detourX = 0;
      this.detourZ = 0;
      this.impactCooldowns = new WeakMap();
      this.tail = [];
      for (let i = 0; i < 10; i++) {
        this.tail.push({ x: 0, y: 14, z: 0 });
      }
      this._projOut = { x: 0, y: 0, visible: false };
    }

    syncForKaiju(kaiju, city) {
      const shouldBeActive = Boolean(kaiju && kaiju.id === 'spacegodzilla' && city);
      if (!shouldBeActive) {
        this.active = false;
        this.targetCrystal = null;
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
      this.targetCrystal = null;
      this.crystalAttackCooldown = 0;
      this.attackAnimTimer = 0;
      this.attackSide = 1;
      this.detourTimer = 0;
      this.detourX = 0;
      this.detourZ = 0;
      this.impactCooldowns = new WeakMap();
      this._resetTail();
    }

    _resetTail() {
      for (let i = 0; i < this.tail.length; i++) {
        this.tail[i].x = this.x - Math.sin(this.yaw) * (10 + (i + 1) * 5.2);
        this.tail[i].y = Math.max(3.5, 14 * (1 - (i / this.tail.length) * 0.72));
        this.tail[i].z = this.z - Math.cos(this.yaw) * (10 + (i + 1) * 5.2);
      }
    }

    _findNearestCrystal(city) {
      if (!city || !Array.isArray(city.spawnedCrystals) || city.spawnedCrystals.length === 0) return null;
      let best = null;
      let bestDistSq = Infinity;
      for (let i = 0; i < city.spawnedCrystals.length; i++) {
        const c = city.spawnedCrystals[i];
        if (!c || c.hp <= 0) continue;
        const dx = c.x - this.x;
        const dz = c.z - this.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = c;
        }
      }
      return best;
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
      if (this.crystalAttackCooldown > 0) this.crystalAttackCooldown = Math.max(0, this.crystalAttackCooldown - dt);
      if (this.attackAnimTimer > 0) this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
      if (this.detourTimer > 0) this.detourTimer = Math.max(0, this.detourTimer - dt);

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
        this.targetCrystal = null;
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
        this.targetCrystal = null;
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
          let dirX = tdx / rem;
          let dirZ = tdz / rem;
          if (this.detourTimer > 0) {
            dirX = dirX * 0.25 + this.detourX * 0.9;
            dirZ = dirZ * 0.25 + this.detourZ * 0.9;
            const dl = Math.hypot(dirX, dirZ) || 1;
            dirX /= dl; dirZ /= dl;
          }
          const desiredYaw = Math.atan2(dirX, dirZ);
          this.yaw = MathUtil.turnTowards(this.yaw, desiredYaw, 8.5 * dt, 12, dt);
          this.vx = MathUtil.lerp(this.vx, dirX * fleeSpeed, Math.min(1, dt * 8));
          this.vz = MathUtil.lerp(this.vz, dirZ * fleeSpeed, Math.min(1, dt * 8));
          this.walkPhase += dt * 11.5;
        }
      } else {
        const targetCrystal = this._findNearestCrystal(city);
        this.targetCrystal = targetCrystal;
        if (targetCrystal) {
          const cdx = targetCrystal.x - this.x;
          const cdz = targetCrystal.z - this.z;
          const cDist = Math.hypot(cdx, cdz) || 0.001;
          const reachDist = this.radius + (targetCrystal.curRadius || 32) + 28;
          if (cDist > reachDist) {
            const pursueSpd = 132;
            let dirX = cdx / cDist;
            let dirZ = cdz / cDist;
            if (this.detourTimer > 0) {
              dirX = dirX * 0.22 + this.detourX * 0.92;
              dirZ = dirZ * 0.22 + this.detourZ * 0.92;
              const dl = Math.hypot(dirX, dirZ) || 1;
              dirX /= dl; dirZ /= dl;
            }
            const goalYaw = Math.atan2(dirX, dirZ);
            this.yaw = MathUtil.turnTowards(this.yaw, goalYaw, 6.4 * dt, 11, dt);
            this.vx = MathUtil.lerp(this.vx, dirX * pursueSpd, Math.min(1, dt * 7));
            this.vz = MathUtil.lerp(this.vz, dirZ * pursueSpd, Math.min(1, dt * 7));
            this.walkPhase += dt * (pursueSpd * 0.075);
          } else {
            this.detourTimer = 0;
            const goalYaw = Math.atan2(cdx, cdz);
            this.yaw = MathUtil.turnTowards(this.yaw, goalYaw, 7.5 * dt, 12, dt);
            this.vx = MathUtil.lerp(this.vx, 0, Math.min(1, dt * 12));
            this.vz = MathUtil.lerp(this.vz, 0, Math.min(1, dt * 12));
            this.walkPhase += dt * 3.0;
            if (this.crystalAttackCooldown <= 0) {
              this.crystalAttackCooldown = 0.92;
              this.attackAnimTimer = 0.36;
              this.attackSide = -(this.attackSide || 1);
              if (typeof city.damageSpawnedCrystal === 'function') {
                city.damageSpawnedCrystal(targetCrystal, 26, world.vfx);
              }
              if (world.sfx && typeof world.sfx.playJuniorChirp === 'function' && Math.hypot(kaiju.x - this.x, kaiju.z - this.z) < 720) {
                world.sfx.playJuniorChirp(false);
              }
            }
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
      }

      this.x += this.vx * dt;
      this.z += this.vz * dt;

      // Building interactions: knocked-back Junior crashes into nearby buildings via spatial grid
      const speed = Math.hypot(this.vx, this.vz);
      const slamming = this.state === 'knocked' || (this.state === 'fleeing' && speed > 175);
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
          if (slamming && (this.knockdownTimer > 0 || speed > 175)) {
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
            const nx = dx / d;
            const nz = dz / d;
            const push = this.radius - d;
            this.x += nx * push;
            this.z += nz * push;
            if (this.state === 'fleeing' || (this.state === 'idle' && this.targetCrystal)) {
              const gx = this.state === 'fleeing' ? (this.fleeTargetX - this.x) : (this.targetCrystal.x - this.x);
              const gz = this.state === 'fleeing' ? (this.fleeTargetZ - this.z) : (this.targetCrystal.z - this.z);
              const tx1 = -nz, tz1 = nx;
              const dot1 = tx1 * gx + tz1 * gz;
              const sideBias = Math.abs(dot1) > 4 ? (dot1 >= 0 ? 1 : -1)
                : ((tx1 * (this.x - b.cx) + tz1 * (this.z - b.cz)) >= 0 ? 1 : -1);
              this.detourX = tx1 * sideBias;
              this.detourZ = tz1 * sideBias;
              this.detourTimer = 0.52;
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

      // Keep Junior clear of spawned crystal core while preserving close bite reach
      if (this.targetCrystal && this.targetCrystal.hp > 0 && this.state !== 'fleeing') {
        const c = this.targetCrystal;
        const dx = this.x - c.x;
        const dz = this.z - c.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const minCrystalDist = this.radius + (c.curRadius || 32) * 0.72;
        if (dist < minCrystalDist) {
          this.x = c.x + (dx / dist) * minCrystalDist;
          this.z = c.z + (dz / dist) * minCrystalDist;
        }
      }

      const pad = this.radius + 30;
      const maxLandZ = city.depth - (city.bayDepth || 0) - pad;
      this.x = MathUtil.clamp(this.x, pad, city.width - pad);
      this.z = MathUtil.clamp(this.z, pad, Math.max(pad + 100, maxLandZ));

      // Update dense continuous tail chain segments rooted smoothly at pelvis back
      let ax = this.x - Math.sin(this.yaw) * (9.5 * JR_S);
      let ay = this.y + 14.2 * JR_SY;
      let az = this.z - Math.cos(this.yaw) * (9.5 * JR_S);
      const stepLen = 5.2 * JR_S;
      for (let i = 0; i < this.tail.length; i++) {
        const seg = this.tail[i];
        const t = i / (this.tail.length - 1);
        const sway = Math.sin(this.walkPhase - i * 0.45) * (this.state === 'fleeing' ? 0.30 : 0.14);
        const ty = this.yaw + Math.PI + sway;
        const tx = ax + Math.sin(ty) * stepLen;
        const tz = az + Math.cos(ty) * stepLen;
        const targetY = this.y + (14.2 - t * 10.6) * JR_SY;
        seg.x += (tx - seg.x) * Math.min(1, dt * 18);
        seg.y += (targetY - seg.y) * Math.min(1, dt * 15);
        seg.z += (tz - seg.z) * Math.min(1, dt * 18);
        const dx = seg.x - ax, dz = seg.z - az;
        const len = Math.hypot(dx, dz) || 1;
        seg.x = ax + (dx / len) * stepLen;
        seg.z = az + (dz / len) * stepLen;
        ax = seg.x; ay = seg.y; az = seg.z;
      }
    }

    _drawSeg(renderer, ax, ay, az, bx, by, bz, diam, r, g, b, em) {
      const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      const dist = Math.hypot(dx, dy, dz) || 0.001;
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.acos(Math.max(-1, Math.min(1, dy / dist)));
      if (typeof renderer.pushCapsule === 'function') {
        renderer.pushCapsule(mx, my, mz, yaw, pitch, 0, diam, dist + diam * 0.35, diam, r, g, b, 1, em);
      } else {
        renderer.pushCylinder(mx, my, mz, yaw, pitch, 0, diam, dist, diam, r, g, b, 1, em);
      }
    }

    render3D(renderer, time) {
      if (!this.active) return;
      const knockProg = this.knockdownTimer > 0
        ? Math.sin(Math.min(1, this.knockdownTimer / Math.max(0.2, this.knockdownDuration)) * Math.PI * 0.72)
        : 0;
      const attackProg = this.attackAnimTimer > 0
        ? Math.sin((1 - this.attackAnimTimer / 0.36) * Math.PI)
        : 0;
      const flash = this.hitFlashTimer > 0 ? 0.55 : 0;
      const br = JR_BODY_R + flash, bg = JR_BODY_G + flash * 0.25, bb = JR_BODY_B + flash * 0.15;

      const stride = Math.sin(this.walkPhase) * (this.state === 'knocked' ? 0.15 : 1.0);
      const bob = Math.abs(Math.sin(this.walkPhase)) * 1.8 * JR_S;
      const bodyPitch = -knockProg * 1.05 + (this.state === 'fleeing' ? 0.20 : 0.06) + attackProg * 0.24;
      const bodyRoll = knockProg * 0.22 + stride * 0.05;
      const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
      const rightX = cosY, rightZ = -sinY;
      const baseY = this.y + bob + knockProg * 7.5 * JR_S;

      // Ground contact shadow
      renderer.pushCylinder(this.x, 0.45, this.z, 0, 0, 0, 30 * JR_S, 0.3, 30 * JR_S, 0.03, 0.05, 0.04, 0.40, 0);

      // Local-to-world transform pivoting cleanly around Junior's pelvis (this.x, pelvisY, this.z)
      const pelvisY = baseY + 14.5 * JR_SY;
      const cp = Math.cos(bodyPitch), sp = Math.sin(bodyPitch);
      const cr = Math.cos(bodyRoll), sr = Math.sin(bodyRoll);
      const toWorld = (lx, ly, lz) => {
        const y0 = ly;
        const x1 = lx * cr - y0 * sr;
        const y1 = lx * sr + y0 * cr;
        const y2 = y1 * cp - lz * sp;
        const z2 = y1 * sp + lz * cp;
        return {
          x: this.x + rightX * x1 + sinY * z2,
          y: pelvisY + y2,
          z: this.z + rightZ * x1 + cosY * z2
        };
      };

      // 1. Continuous capsule-bridged tail rooted cleanly inside pelvis back + emerald dorsal crests
      const rootTail = toWorld(0, -1.2 * JR_SY, -6.5 * JR_S);
      let prevTail = rootTail;
      for (let i = 0; i < this.tail.length; i++) {
        const seg = this.tail[i];
        const t = i / (this.tail.length - 1);
        const diam = (11.2 - t * 8.4) * JR_S;
        const sy = Math.max(2.6, seg.y + knockProg * 4.5 * (1 - t));
        this._drawSeg(renderer, prevTail.x, prevTail.y, prevTail.z, seg.x, sy, seg.z, diam, br, bg, bb, JR_SKIN);
        renderer.pushSphere(seg.x, sy, seg.z, diam * 1.02, diam * 0.96, diam * 1.02, br, bg, bb, 1, JR_SKIN, this.yaw);
        if (i < this.tail.length - 2 && i % 2 === 0) {
          const sYaw = i === 0 ? this.yaw : Math.atan2(prevTail.x - seg.x, prevTail.z - seg.z);
          renderer.pushTohoFin(seg.x, sy + diam * 0.36, seg.z, sYaw, -0.32, 0,
            5.6 * JR_S * (1 - t * 0.55), 7.4 * JR_S * (1 - t * 0.55), 6.2 * JR_S * (1 - t * 0.55), JR_FIN_R, JR_FIN_G, JR_FIN_B, 1, 0.14);
        }
        prevTail = { x: seg.x, y: sy, z: seg.z };
      }

      // 2. Plump overlapping pelvis, torso, chest, shoulder yoke & neck (all overlapping diameters, zero gaps!)
      const pelvW = toWorld(0, 0, 0);
      const bellyW = toWorld(0, 6.2 * JR_SY, 1.4 * JR_S);
      const chestW = toWorld(0, 12.6 * JR_SY, 2.8 * JR_S);
      const neckBaseW = toWorld(0, 18.2 * JR_SY, 4.2 * JR_S);
      renderer.pushHiSphere(pelvW.x, pelvW.y, pelvW.z, 17.0 * JR_S, 17.5 * JR_SY, 18.2 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, bodyPitch, bodyRoll);
      renderer.pushHiSphere(bellyW.x, bellyW.y, bellyW.z, 16.0 * JR_S, 16.2 * JR_SY, 16.8 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, bodyPitch, bodyRoll);
      renderer.pushHiSphere(chestW.x, chestW.y, chestW.z, 14.6 * JR_S, 14.4 * JR_SY, 15.2 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, bodyPitch, bodyRoll);
      // Sage belly armor integrated flush into front of torso
      const belFront = toWorld(0, 5.2 * JR_SY, 5.2 * JR_S);
      const chFront = toWorld(0, 11.4 * JR_SY, 6.0 * JR_S);
      renderer.pushHiSphere(belFront.x, belFront.y, belFront.z, 11.2 * JR_S, 13.5 * JR_SY, 8.6 * JR_S, JR_BELLY_R, JR_BELLY_G, JR_BELLY_B, 1, 0, this.yaw, bodyPitch, bodyRoll);
      renderer.pushHiSphere(chFront.x, chFront.y, chFront.z, 9.8 * JR_S, 11.0 * JR_SY, 7.6 * JR_S, JR_BELLY_R, JR_BELLY_G, JR_BELLY_B, 1, 0, this.yaw, bodyPitch, bodyRoll);

      // Emerald Toho maple-leaf dorsal fins embedded cleanly along spine & neck
      const jrFins = [
        { y: 1.5,  z: -6.2, s: 0.72 },
        { y: 6.2,  z: -5.4, s: 0.92 },
        { y: 11.2, z: -4.0, s: 1.04 },
        { y: 16.0, z: -2.0, s: 0.88 },
        { y: 20.6, z: 0.4,  s: 0.68 }
      ];
      for (const jf of jrFins) {
        const fw = toWorld(0, jf.y * JR_SY, jf.z * JR_S);
        renderer.pushTohoFin(fw.x, fw.y, fw.z, this.yaw, -0.45 + bodyPitch * 0.4, 0,
          7.8 * JR_S * jf.s, 9.8 * JR_S * jf.s, 8.6 * JR_S * jf.s, JR_FIN_R, JR_FIN_G, JR_FIN_B, 1, 0.16);
      }

      // 3. Articulated Touching Pillar Legs (Hip -> Thigh Capsule -> Knee -> Shin Capsule -> Foot + 3 Claws)
      for (const side of [-1, 1]) {
        const ls = side === -1 ? stride : -stride;
        const hipL = { x: side * 5.6 * JR_S, y: -1.8 * JR_SY, z: 0.6 * JR_S };
        const thighPitch = ls * 0.36 + 0.22 + knockProg * 0.72;
        const kneeL = {
          x: side * 6.4 * JR_S,
          y: hipL.y - Math.cos(thighPitch) * 6.8 * JR_SY,
          z: hipL.z + Math.sin(thighPitch) * 6.8 * JR_S
        };
        const ankleL = {
          x: side * 6.6 * JR_S,
          y: kneeL.y - 6.0 * JR_SY + knockProg * 2.5 * JR_SY,
          z: kneeL.z + (ls * 2.2 - 0.8) * JR_S
        };
        const hipW = toWorld(hipL.x, hipL.y, hipL.z);
        const kneeW = toWorld(kneeL.x, kneeL.y, kneeL.z);
        const ankleW = toWorld(ankleL.x, ankleL.y, ankleL.z);
        if (ankleW.y < this.y + 2.2 * JR_SY && knockProg < 0.2) ankleW.y = this.y + 2.2 * JR_SY;

        renderer.pushHiSphere(hipW.x, hipW.y, hipW.z, 9.6 * JR_S, 9.6 * JR_SY, 10.2 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw);
        this._drawSeg(renderer, hipW.x, hipW.y, hipW.z, kneeW.x, kneeW.y, kneeW.z, 8.6 * JR_S, br, bg, bb, JR_SKIN);
        renderer.pushHiSphere(kneeW.x, kneeW.y, kneeW.z, 8.0 * JR_S, 7.6 * JR_SY, 8.2 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw);
        this._drawSeg(renderer, kneeW.x, kneeW.y, kneeW.z, ankleW.x, ankleW.y, ankleW.z, 7.2 * JR_S, br, bg, bb, JR_SKIN);
        const footW = { x: ankleW.x + sinY * (2.2 * JR_S), y: ankleW.y - 0.8 * JR_SY, z: ankleW.z + cosY * (2.2 * JR_S) };
        renderer.pushHiSphere(footW.x, footW.y, footW.z, 8.2 * JR_S, 4.8 * JR_SY, 10.4 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = this.yaw + toe * 0.22;
          renderer.pushClaw(footW.x + Math.sin(tYaw) * (4.2 * JR_S), footW.y - 0.6 * JR_SY, footW.z + Math.cos(tYaw) * (4.2 * JR_S),
            tYaw, 1.48, 0, 1.4 * JR_S, 2.8 * JR_S, 1.4 * JR_S, 0.90, 0.90, 0.82, 1, 0);
        }
      }

      // 4. Connected Stubby Arms (Shoulder -> Elbow -> Hand + Claws; swipes at crystals or flails when fleeing!)
      for (const side of [-1, 1]) {
        const isAtkArm = attackProg > 0 && (this.attackSide || 1) === side;
        const panicRaise = this.state === 'fleeing' ? (Math.sin(time * 16 + side) * 0.40 + 0.55) : knockProg * 0.7;
        const swingFwd = isAtkArm ? attackProg * 1.15 : (panicRaise * 0.3 + stride * side * 0.25);
        const shL = { x: side * 6.4 * JR_S, y: 14.0 * JR_SY, z: 3.4 * JR_S };
        const elL = { x: side * (7.8 + panicRaise * 1.6) * JR_S, y: (11.8 + panicRaise * 3.2 + (isAtkArm ? attackProg * 2.2 : 0)) * JR_SY, z: (6.6 + swingFwd * 3.2) * JR_S };
        const hdL = { x: side * (7.4 + panicRaise * 2.0) * JR_S, y: (10.8 + panicRaise * 5.2 + (isAtkArm ? attackProg * 1.6 : 0)) * JR_SY, z: (10.2 + swingFwd * 5.2) * JR_S };
        const shW = toWorld(shL.x, shL.y, shL.z);
        const elW = toWorld(elL.x, elL.y, elL.z);
        const hdW = toWorld(hdL.x, hdL.y, hdL.z);

        renderer.pushSphere(shW.x, shW.y, shW.z, 6.4 * JR_S, 6.2 * JR_SY, 6.6 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw);
        this._drawSeg(renderer, shW.x, shW.y, shW.z, elW.x, elW.y, elW.z, 4.8 * JR_S, br, bg, bb, JR_SKIN);
        renderer.pushSphere(elW.x, elW.y, elW.z, 4.8 * JR_S, 4.6 * JR_SY, 4.8 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw);
        this._drawSeg(renderer, elW.x, elW.y, elW.z, hdW.x, hdW.y, hdW.z, 4.2 * JR_S, br, bg, bb, JR_SKIN);
        renderer.pushSphere(hdW.x, hdW.y, hdW.z, 4.6 * JR_S, 4.2 * JR_SY, 4.8 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw);
        for (let c = -1; c <= 1; c++) {
          renderer.pushClaw(hdW.x + rightX * (c * 1.1 * JR_S) + sinY * (1.8 * JR_S), hdW.y, hdW.z + rightZ * (c * 1.1 * JR_S) + cosY * (1.8 * JR_S),
            this.yaw + c * 0.16, 1.45, 0, 0.85 * JR_S, 2.2 * JR_S, 0.85 * JR_S, 0.90, 0.90, 0.82, 1, 0);
        }
      }

      // 5. Seamless Neck, Cute Rounded Head, Overlapping Snout, Hinged Jaw & Socketed Golden Eyes
      const headW = toWorld(0, 23.0 * JR_SY, 6.2 * JR_S);
      this._drawSeg(renderer, neckBaseW.x, neckBaseW.y, neckBaseW.z, headW.x, headW.y - 1.5 * JR_SY, headW.z, 9.8 * JR_S, br, bg, bb, JR_SKIN);
      const hp = bodyPitch * 0.52 - (attackProg * 0.18 + (this.state === 'fleeing' ? 0.18 : 0));
      renderer.pushHiSphere(headW.x, headW.y, headW.z, 11.4 * JR_S, 10.2 * JR_SY, 12.6 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, hp, 0);
      // Cheek / brow domes blending cranium cleanly into upper snout (diameter overlaps cranium completely)
      const snoutW = { x: headW.x + sinY * (5.0 * JR_S), y: headW.y - 0.8 * JR_SY, z: headW.z + cosY * (5.0 * JR_S) };
      renderer.pushHiSphere(snoutW.x, snoutW.y, snoutW.z, 7.6 * JR_S, 5.4 * JR_SY, 8.8 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, hp, 0);
      // Hinged lower jaw (snaps open on crystal bite & fleeing panic)
      const jawOpen = Math.max(0.08, attackProg * 0.55, this.state === 'fleeing' ? 0.38 : 0);
      renderer.pushSphere(snoutW.x, snoutW.y - (2.1 + jawOpen * 2.2) * JR_SY, snoutW.z,
        6.6 * JR_S, 3.0 * JR_SY, 8.0 * JR_S, br, bg, bb, 1, JR_SKIN, this.yaw, hp + jawOpen, 0);
      // Softly socketed brow ridges + expressive amber-gold eyes & dark pupils flush against upper cheeks
      for (const side of [-1, 1]) {
        renderer.pushSphere(
          headW.x + sinY * (3.6 * JR_S) + rightX * (side * 3.8 * JR_S),
          headW.y + 2.4 * JR_SY,
          headW.z + cosY * (3.6 * JR_S) + rightZ * (side * 3.8 * JR_S),
          3.4 * JR_S, 2.2 * JR_SY, 3.8 * JR_S, br * 0.9, bg * 0.9, bb * 0.9, 1, JR_SKIN, this.yaw, hp, 0
        );
        renderer.pushSphere(
          headW.x + sinY * (4.1 * JR_S) + rightX * (side * 4.0 * JR_S),
          headW.y + 1.4 * JR_SY,
          headW.z + cosY * (4.1 * JR_S) + rightZ * (side * 4.0 * JR_S),
          2.0 * JR_S, 2.2 * JR_SY, 2.2 * JR_S, 1.0, 0.86, 0.28, 1, 0.72, this.yaw
        );
        renderer.pushSphere(
          headW.x + sinY * (4.8 * JR_S) + rightX * (side * 4.35 * JR_S),
          headW.y + 1.4 * JR_SY,
          headW.z + cosY * (4.8 * JR_S) + rightZ * (side * 4.35 * JR_S),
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
      const label = this.state === 'fleeing'
        ? 'GODZILLA JR · FLEEING!'
        : (this.targetCrystal ? 'GODZILLA JR · CRYSTAL ATTACK!' : 'GODZILLA JUNIOR');
      ctx2d.fillStyle = 'rgba(0,0,0,0.75)';
      ctx2d.fillText(label, sx + 1, y0 - 4);
      ctx2d.fillStyle = this.state === 'fleeing' ? '#fde047' : (this.targetCrystal ? '#38bdf8' : '#86efac');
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
