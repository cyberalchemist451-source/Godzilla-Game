window.Kaiju3D = window.Kaiju3D || {};

/**
 * Pooled, low-RAM military responder squads (tanks & jet fighter squadrons).
 * They occasionally spawn in small groups, approach Godzilla, and fire harmless
 * tracer rounds/rockets that spark on his hide while being destroyed by footsteps or attacks.
 */
window.Kaiju3D.Military = (function () {
  const MathUtil = window.Kaiju3D.Math;

  const MAX_TANKS = 12;
  const MAX_PLANES = 6;
  const MAX_UNITS = MAX_TANKS + MAX_PLANES;
  const MAX_PROJECTILES = 36;

  function makeUnitPool() {
    const arr = new Array(MAX_UNITS);
    for (let i = 0; i < MAX_UNITS; i++) {
      arr[i] = {
        active: false,
        kind: 'tank', // 'tank' | 'plane'
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        yaw: 0, pitch: 0, roll: 0,
        turretYaw: 0,
        radius: 12,
        speed: 55,
        desiredRange: 210,
        fireCooldown: 1.5,
        burstLeft: 0,
        passTimer: 0,
        altOffset: 0,
        acidHp: 1.0,
        acidTick: 0
      };
    }
    return arr;
  }

  function makeProjectilePool() {
    const arr = new Array(MAX_PROJECTILES);
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      arr[i] = {
        active: false,
        kind: 'shell',
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        yaw: 0, pitch: 0,
        life: 0
      };
    }
    return arr;
  }

  class MilitaryManager3D {
    constructor() {
      this.units = makeUnitPool();
      this.projectiles = makeProjectilePool();
      this.projCursor = 0;
      this.spawnTimer = 1.6;
      this.waveCounter = 0;
    }

    clear() {
      for (let i = 0; i < MAX_UNITS; i++) this.units[i].active = false;
      for (let i = 0; i < MAX_PROJECTILES; i++) this.projectiles[i].active = false;
      this.projCursor = 0;
      this.spawnTimer = 1.6;
      this.waveCounter = 0;
    }

    _allocUnit(kind) {
      const limit = kind === 'tank' ? MAX_TANKS : MAX_PLANES;
      let countOfKind = 0;
      let freeSlot = null;
      for (let i = 0; i < MAX_UNITS; i++) {
        const u = this.units[i];
        if (u.active) {
          if (u.kind === kind) countOfKind++;
        } else if (!freeSlot) {
          freeSlot = u;
        }
      }
      if (countOfKind >= limit) return null;
      return freeSlot;
    }

    _spawnProjectile(kind, x, y, z, vx, vy, vz, life = 1.4) {
      let slot = null;
      for (let n = 0; n < MAX_PROJECTILES; n++) {
        const idx = (this.projCursor + n) % MAX_PROJECTILES;
        if (!this.projectiles[idx].active) {
          slot = this.projectiles[idx];
          this.projCursor = (idx + 1) % MAX_PROJECTILES;
          break;
        }
      }
      if (!slot) {
        slot = this.projectiles[this.projCursor];
        this.projCursor = (this.projCursor + 1) % MAX_PROJECTILES;
      }
      slot.active = true;
      slot.kind = kind;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = vx;
      slot.vy = vy;
      slot.vz = vz;
      slot.yaw = Math.atan2(vx, vz);
      const horiz = Math.hypot(vx, vz) || 1;
      slot.pitch = -Math.atan2(vy, horiz);
      slot.life = life;
    }

    _isBlockedByBuilding(x, z, radius, city) {
      if (typeof city.findBuildingAtCircle === 'function') {
        return city.findBuildingAtCircle(x, z, radius);
      }
      for (let i = 0; i < city.buildings.length; i++) {
        const b = city.buildings[i];
        if (b.destroyed) continue;
        if (x + radius > b.x && x - radius < b.x + b.w && z + radius > b.z && z - radius < b.z + b.d) {
          return b;
        }
      }
      return null;
    }

    spawnTankSquad(kaiju, city, count = 4) {
      const landDepth = city.depth - city.bayDepth - 20;
      const baseAngle = Math.random() * Math.PI * 2;
      const spawnDist = 360 + Math.random() * 140;
      let cx = MathUtil.clamp(kaiju.x + Math.cos(baseAngle) * spawnDist, 75, city.width - 75);
      let cz = MathUtil.clamp(kaiju.z + Math.sin(baseAngle) * spawnDist, 75, landDepth - 60);

      // Snap anchor onto nearest clear road corridor if possible
      if (city.roads.length > 0 && this._isBlockedByBuilding(cx, cz, 22, city)) {
        let bestRoad = null;
        let bestDistSq = 1e9;
        for (let i = 0; i < city.roads.length; i++) {
          const r = city.roads[i];
          const rx = MathUtil.clamp(cx, r.x + 18, r.x + r.w - 18);
          const rz = MathUtil.clamp(cz, r.z + 18, r.z + r.d - 18);
          const dSq = (rx - cx) * (rx - cx) + (rz - cz) * (rz - cz);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestRoad = { rx, rz };
          }
        }
        if (bestRoad) {
          cx = bestRoad.rx;
          cz = MathUtil.clamp(bestRoad.rz, 75, landDepth - 60);
        }
      }

      const toYaw = Math.atan2(kaiju.x - cx, kaiju.z - cz);
      const sideX = Math.cos(toYaw);
      const sideZ = -Math.sin(toYaw);
      const backX = -Math.sin(toYaw);
      const backZ = -Math.cos(toYaw);

      let spawned = 0;
      for (let k = 0; k < count; k++) {
        const u = this._allocUnit('tank');
        if (!u) break;

        const row = Math.floor(k / 2);
        const col = k % 2 === 0 ? -1 : 1;
        let sx = MathUtil.clamp(cx + sideX * (col * 20) + backX * (row * 34), 45, city.width - 45);
        let sz = MathUtil.clamp(cz + sideZ * (col * 20) + backZ * (row * 34), 45, landDepth - 35);
        const blocker = this._isBlockedByBuilding(sx, sz, 13, city);
        if (blocker) {
          // Nudge outside building edge
          const dx = sx - blocker.cx;
          const dz = sz - blocker.cz;
          if (Math.abs(dx) > Math.abs(dz)) {
            sx = dx >= 0 ? blocker.x + blocker.w + 15 : blocker.x - 15;
          } else {
            sz = dz >= 0 ? blocker.z + blocker.d + 15 : blocker.z - 15;
          }
        }

        u.active = true;
        u.kind = 'tank';
        u.x = sx;
        u.y = 0;
        u.z = sz;
        u.vx = 0;
        u.vy = 0;
        u.vz = 0;
        u.yaw = toYaw;
        u.turretYaw = toYaw;
        u.pitch = 0;
        u.roll = 0;
        u.radius = 12;
        u.speed = 54 + Math.random() * 12;
        u.desiredRange = 175 + Math.random() * 115;
        u.fireCooldown = 1.0 + Math.random() * 1.4;
        u.burstLeft = 0;
        u.passTimer = 0;
        u.acidHp = 1.0;
        u.acidTick = 0;
        spawned++;
      }
      return spawned;
    }

    spawnJetSquad(kaiju, city, count = 3) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 680 + Math.random() * 140;
      const leadX = MathUtil.clamp(kaiju.x + Math.cos(ang) * dist, -120, city.width + 120);
      const leadZ = MathUtil.clamp(kaiju.z + Math.sin(ang) * dist, -120, city.depth + 120);
      const toYaw = Math.atan2(kaiju.x - leadX, kaiju.z - leadZ);
      const rightX = Math.cos(toYaw);
      const rightZ = -Math.sin(toYaw);
      const backX = -Math.sin(toYaw);
      const backZ = -Math.cos(toYaw);

      let spawned = 0;
      for (let k = 0; k < count; k++) {
        const u = this._allocUnit('plane');
        if (!u) break;

        const sideSlot = k === 0 ? 0 : (k % 2 === 1 ? -Math.ceil(k / 2) : Math.ceil(k / 2));
        const wingDist = Math.abs(sideSlot);
        u.active = true;
        u.kind = 'plane';
        u.x = leadX + rightX * (sideSlot * 42) + backX * (wingDist * 34);
        u.y = 128 + wingDist * 10;
        u.z = leadZ + rightZ * (sideSlot * 42) + backZ * (wingDist * 34);
        u.yaw = toYaw;
        u.turretYaw = toYaw;
        u.pitch = 0;
        u.roll = 0;
        u.radius = 15;
        u.speed = 235;
        u.desiredRange = 220;
        u.fireCooldown = 0.9 + k * 0.28;
        u.burstLeft = 2;
        u.passTimer = 0;
        u.altOffset = (k % 3) * 12;
        u.vx = Math.sin(toYaw) * u.speed;
        u.vy = 0;
        u.vz = Math.cos(toYaw) * u.speed;
        spawned++;
      }
      return spawned;
    }

    spawnWave(kaiju, city) {
      this.waveCounter++;
      if (this.waveCounter === 1) {
        this.spawnTankSquad(kaiju, city, 3);
        this.spawnJetSquad(kaiju, city, 3);
        return;
      }
      if (this.waveCounter % 2 === 0) {
        this.spawnTankSquad(kaiju, city, 3 + Math.floor(Math.random() * 2));
      } else {
        this.spawnJetSquad(kaiju, city, 3 + (Math.random() < 0.35 ? 1 : 0));
      }
    }

    _destroyUnit(u, world) {
      if (!u.active) return;
      u.active = false;
      const isPlane = u.kind === 'plane';
      const pts = isPlane ? 75 : 50;
      if (world.city) {
        world.city.score += pts;
      }
      if (world.vfx) {
        world.vfx.spawnExplosion(u.x, isPlane ? u.y : 6, u.z, isPlane ? 0.85 : 0.65);
        world.vfx.spawnFloatingText(u.x, (isPlane ? u.y : 12) + 16, u.z, `+${pts}`, '#ffd166');
      }
    }

    destroyInRadius3D(ox, oy, oz, radius, verticalReach, world) {
      let hits = 0;
      for (let i = 0; i < MAX_UNITS; i++) {
        const u = this.units[i];
        if (!u.active) continue;
        if (Math.abs(u.y - oy) > verticalReach) continue;
        const d = MathUtil.dist2D(ox, oz, u.x, u.z);
        if (d <= radius + u.radius) {
          this._destroyUnit(u, world);
          hits++;
        }
      }
      if (world.city && typeof world.city.destroyCarsInRadius === 'function') {
        world.city.destroyCarsInRadius(ox, oz, radius, world.vfx);
      }
      if (world.soldiers && typeof world.soldiers.killAggregatesInRadius3D === 'function') {
        hits += world.soldiers.killAggregatesInRadius3D(ox, oy, oz, radius, verticalReach, world);
      }
      return hits;
    }

    clearAllAircraft3D(world, outPositions = null) {
      let hits = 0;
      for (let i = 0; i < MAX_UNITS; i++) {
        const u = this.units[i];
        if (!u.active || u.kind !== 'plane') continue;
        if (outPositions) outPositions.push({ x: u.x, y: u.y, z: u.z });
        this._destroyUnit(u, world);
        hits++;
      }
      return hits;
    }

    destroyInCone3D(ox, oy, oz, yaw, halfConeRad, range, verticalReach, world) {
      let hits = 0;
      for (let i = 0; i < MAX_UNITS; i++) {
        const u = this.units[i];
        if (!u.active) continue;
        if (Math.abs(u.y - oy) > verticalReach) continue;
        const d = MathUtil.dist2D(ox, oz, u.x, u.z);
        if (d > range + u.radius) continue;
        if (d <= 28 || MathUtil.angleDiff(yaw, Math.atan2(u.x - ox, u.z - oz)) <= halfConeRad + 0.22) {
          this._destroyUnit(u, world);
          hits++;
        }
      }
      if (world.city && typeof world.city.destroyCarsInCone === 'function') {
        world.city.destroyCarsInCone(ox, oz, yaw, halfConeRad, range, world.vfx);
      }
      if (world.soldiers && typeof world.soldiers.killAggregatesInCone3D === 'function') {
        hits += world.soldiers.killAggregatesInCone3D(ox, oy, oz, yaw, halfConeRad, range, verticalReach, world);
      }
      return hits;
    }

    destroyInBeam3D(ax, ay, az, bx, by, bz, radius, world) {
      let hits = 0;
      for (let i = 0; i < MAX_UNITS; i++) {
        const u = this.units[i];
        if (!u.active) continue;
        const d = MathUtil.pointToSegmentDist3D(u.x, u.y + 4, u.z, ax, ay, az, bx, by, bz);
        if (d <= radius + u.radius + 14) {
          this._destroyUnit(u, world);
          hits++;
        }
      }
      if (world.city && typeof world.city.destroyCarsInBeam === 'function') {
        world.city.destroyCarsInBeam(ax, ay, az, bx, by, bz, radius, world.vfx);
      }
      if (world.soldiers && typeof world.soldiers.killAggregatesInBeam3D === 'function') {
        hits += world.soldiers.killAggregatesInBeam3D(ax, ay, az, bx, by, bz, radius, world);
      }
      return hits;
    }

    update(dt, kaiju, world) {
      const { city, vfx, sfx } = world;
      const landDepth = city.depth - city.bayDepth - 24;

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnWave(kaiju, city);
        this.spawnTimer = 6.5 + Math.random() * 3.0;
      }

      // 1. Update tanks & jet fighters
      for (let i = 0; i < MAX_UNITS; i++) {
        const u = this.units[i];
        if (!u.active) continue;

        const dx = kaiju.x - u.x;
        const dz = kaiju.z - u.z;
        const dist2d = Math.hypot(dx, dz) || 1;
        const dirToKaijuYaw = Math.atan2(dx, dz);

        if (u.kind === 'tank') {
          u.turretYaw = MathUtil.lerpAngle(u.turretYaw, dirToKaijuYaw, Math.min(1, dt * 6));
          const acidPool = (vfx && typeof vfx.getPoisonPoolAt === 'function')
            ? vfx.getPoisonPoolAt(u.x, u.z, u.radius)
            : null;
          const treadSpeed = acidPool ? u.speed * 0.56 : u.speed;

          if (dist2d > u.desiredRange) {
            u.yaw = MathUtil.lerpAngle(u.yaw, dirToKaijuYaw, Math.min(1, dt * 4.5));
            const nextX = u.x + Math.sin(u.yaw) * treadSpeed * dt;
            const nextZ = u.z + Math.cos(u.yaw) * treadSpeed * dt;

            const blockX = this._isBlockedByBuilding(nextX, u.z, u.radius, city);
            const blockZ = this._isBlockedByBuilding(u.x, nextZ, u.radius, city);
            if (!blockX) {
              u.x = nextX;
            } else {
              // Slide smoothly along the clear Z street axis around buildings
              u.z += (dz >= 0 ? 1 : -1) * treadSpeed * 0.72 * dt;
            }
            if (!blockZ) {
              u.z = nextZ;
            } else if (!blockX) {
              u.x += (dx >= 0 ? 1 : -1) * treadSpeed * 0.72 * dt;
            }

            u.x = MathUtil.clamp(u.x, 20, city.width - 20);
            u.z = MathUtil.clamp(u.z, 20, landDepth);
          }

          // Tanks rolling over Biollante's toxic sap/slime pools corrode, smoke & melt rapidly!
          if (acidPool) {
            u.acidHp -= dt * 1.25;
            u.acidTick -= dt;
            if (u.acidTick <= 0 && vfx) {
              u.acidTick = 0.14;
              vfx.spawnParticle({
                x: u.x + (Math.random() - 0.5) * 12,
                y: 6 + Math.random() * 6,
                z: u.z + (Math.random() - 0.5) * 12,
                vx: (Math.random() - 0.5) * 32,
                vy: 38 + Math.random() * 44,
                vz: (Math.random() - 0.5) * 32,
                gravity: -15,
                size: 6 + Math.random() * 4,
                endSize: 16,
                r: 0.45, g: 0.96, b: 0.18,
                a: 0.82, emissive: 0.92,
                life: 0.42
              });
            }
            if (u.acidHp <= 0) {
              if (vfx) {
                vfx.spawnShockwave(u.x, 8, u.z, 38, 0.42, 0.96, 0.18, 0.30);
              }
              this._destroyUnit(u, world);
              continue;
            }
          }

          // Tanks squished under Godzilla's feet while grounded
          if (!kaiju.isAirborne() && dist2d <= kaiju.radius * 1.12) {
            this._destroyUnit(u, world);
            continue;
          }

          // Fire harmless shell tracers at Godzilla
          u.fireCooldown -= dt;
          if (u.fireCooldown <= 0 && dist2d <= 360) {
            u.fireCooldown = 1.9 + Math.random() * 0.9;
            const barrelLen = 14;
            const sx = u.x + Math.sin(u.turretYaw) * barrelLen;
            const sy = 9.5;
            const sz = u.z + Math.cos(u.turretYaw) * barrelLen;
            const tx = kaiju.x + (Math.random() - 0.5) * 26;
            const ty = kaiju.y + 72 + (Math.random() - 0.5) * 28;
            const tz = kaiju.z + (Math.random() - 0.5) * 26;
            const vx = tx - sx, vy = ty - sy, vz = tz - sz;
            const len = Math.hypot(vx, vy, vz) || 1;
            const shellSpeed = 380;
            this._spawnProjectile('shell', sx, sy, sz, (vx / len) * shellSpeed, (vy / len) * shellSpeed, (vz / len) * shellSpeed, 1.3);
            if (sfx && typeof sfx.playMilitaryShot === 'function') sfx.playMilitaryShot();
          }
        } else {
          // Swept-wing jet fighter looping strafe runs at kaiju chest/head altitude
          let targetYaw = dirToKaijuYaw;
          if (u.passTimer > 0) {
            u.passTimer -= dt;
            // Bank outward into a wide sweeping orbit before turning back for another attack run
            targetYaw = u.yaw + 1.15 * dt;
          } else if (dist2d < 135) {
            u.passTimer = 1.85;
            u.burstLeft = 2;
          }

          const yawDelta = MathUtil.angleDiff(u.yaw, targetYaw);
          const sign = Math.sin(targetYaw - u.yaw) >= 0 ? 1 : -1;
          const nextYaw = u.passTimer > 0 ? targetYaw : MathUtil.lerpAngle(u.yaw, targetYaw, Math.min(1, dt * 2.1));
          const turnRate = nextYaw - u.yaw;
          u.yaw = nextYaw;
          u.roll = MathUtil.lerp(u.roll, MathUtil.clamp(-sign * yawDelta * 0.9, -0.75, 0.75), Math.min(1, dt * 6));

          const targetAlt = (u.passTimer > 0 ? 162 : 122) + u.altOffset + kaiju.y * 0.6;
          u.y = MathUtil.lerp(u.y, targetAlt, Math.min(1, dt * 2.6));
          u.pitch = MathUtil.clamp(-(targetAlt - u.y) * 0.012, -0.25, 0.25) - turnRate * 0.05;

          u.x += Math.sin(u.yaw) * u.speed * dt;
          u.z += Math.cos(u.yaw) * u.speed * dt;

          // Keep planes looping cleanly near the city arena
          if (u.x < -380 || u.x > city.width + 380 || u.z < -380 || u.z > city.depth + 380) {
            u.passTimer = 0;
          }

          // Fire harmless aerial tracers when lining up a strafe pass
          u.fireCooldown -= dt;
          if (u.passTimer <= 0 && u.fireCooldown <= 0 && dist2d >= 145 && dist2d <= 440 && MathUtil.angleDiff(u.yaw, dirToKaijuYaw) < 0.55) {
            const sx = u.x + Math.sin(u.yaw) * 14;
            const sy = u.y - 2;
            const sz = u.z + Math.cos(u.yaw) * 14;
            const tx = kaiju.x + (Math.random() - 0.5) * 32;
            const ty = kaiju.y + 92 + (Math.random() - 0.5) * 36;
            const tz = kaiju.z + (Math.random() - 0.5) * 32;
            const vx = tx - sx, vy = ty - sy, vz = tz - sz;
            const len = Math.hypot(vx, vy, vz) || 1;
            const rocketSpeed = 520;
            this._spawnProjectile('rocket', sx, sy, sz, (vx / len) * rocketSpeed, (vy / len) * rocketSpeed, (vz / len) * rocketSpeed, 1.0);
            if (sfx && typeof sfx.playMilitaryShot === 'function') sfx.playMilitaryShot();
            u.burstLeft--;
            u.fireCooldown = u.burstLeft > 0 ? 0.22 : 1.8;
            if (u.burstLeft <= 0) u.burstLeft = 2;
          }
        }
      }

      // 2. Update tracers & harmless spark impacts on Godzilla
      const kaijuMidY = kaiju.y + 78;
      for (let i = 0; i < MAX_PROJECTILES; i++) {
        const p = this.projectiles[i];
        if (!p.active) continue;

        p.life -= dt;
        if (p.life <= 0 || p.y <= 1) {
          p.active = false;
          continue;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        // Harmless spark impact on Godzilla's armored hide (0 damage)
        const dKaiju = Math.hypot(p.x - kaiju.x, (p.y - kaijuMidY) * 0.55, p.z - kaiju.z);
        if (dKaiju <= kaiju.radius * 0.92) {
          p.active = false;
          if (vfx) {
            vfx.spawnParticle({
              x: p.x, y: p.y, z: p.z,
              vx: -p.vx * 0.14 + (Math.random() - 0.5) * 45,
              vy: 28 + Math.random() * 40,
              vz: -p.vz * 0.14 + (Math.random() - 0.5) * 45,
              gravity: 160,
              size: 7.5,
              endSize: 1.5,
              r: 1.0, g: 0.72, b: 0.22,
              a: 0.95,
              emissive: 1.0,
              life: 0.20,
              shape: 'sphere'
            });
          }
          continue;
        }

        // Stop if projectile hits a standing building
        const b = this._isBlockedByBuilding(p.x, p.z, 2, city);
        if (b && p.y < city.getCurrentHeight(b)) {
          p.active = false;
        }
      }
    }

    render3D(renderer, time, focusX, focusZ, cullRadius) {
      const cullSq = (cullRadius + 240) * (cullRadius + 240);

      for (let i = 0; i < MAX_UNITS; i++) {
        const u = this.units[i];
        if (!u.active) continue;
        const dx = u.x - focusX;
        const dz = u.z - focusZ;
        if (dx * dx + dz * dz > cullSq) continue;

        if (u.kind === 'tank') {
          const sinY = Math.sin(u.yaw);
          const cosY = Math.cos(u.yaw);
          const rightX = cosY;
          const rightZ = -sinY;

          // Armored olive hull & tracks
          renderer.pushBox(u.x, 4.2, u.z, 13.5, 4.8, 19.5, 0.25, 0.32, 0.20, 1, 0, u.yaw);
          renderer.pushBox(u.x - rightX * 6.5, 2.4, u.z - rightZ * 6.5, 3.2, 4.4, 21.0, 0.11, 0.13, 0.12, 1, 0, u.yaw);
          renderer.pushBox(u.x + rightX * 6.5, 2.4, u.z + rightZ * 6.5, 3.2, 4.4, 21.0, 0.11, 0.13, 0.12, 1, 0, u.yaw);

          // Rotated turret + elevated cannon barrel aimed at Godzilla
          renderer.pushBox(u.x, 8.2, u.z, 8.8, 3.6, 10.5, 0.29, 0.36, 0.23, 1, 0, u.turretYaw);
          const tSin = Math.sin(u.turretYaw);
          const tCos = Math.cos(u.turretYaw);
          renderer.pushCylinder(
            u.x + tSin * 9.5, 9.6, u.z + tCos * 9.5,
            u.turretYaw, Math.PI * 0.5 - 0.18, 0,
            1.6, 13.0, 1.6,
            0.22, 0.27, 0.19, 1, 0
          );
        } else {
          // Swept-wing jet fighter
          const sinY = Math.sin(u.yaw);
          const cosY = Math.cos(u.yaw);
          const rightX = cosY;
          const rightZ = -sinY;

          // Sleek fuselage & cockpit canopy
          renderer.pushBox(u.x, u.y, u.z, 5.2, 3.8, 23.0, 0.54, 0.60, 0.67, 1, 0, u.yaw, u.pitch, u.roll);
          renderer.pushBox(u.x + sinY * 4.5, u.y + 2.1, u.z + cosY * 4.5, 2.8, 2.0, 6.2, 0.35, 0.85, 1.0, 0.9, 0.55, u.yaw, u.pitch, u.roll);

          // Swept wings & vertical tail fin
          renderer.pushBox(u.x - rightX * 7.2 - sinY * 1.5, u.y - 0.3, u.z - rightZ * 7.2 - cosY * 1.5, 14.0, 1.1, 7.2, 0.48, 0.54, 0.62, 1, 0, u.yaw + 0.32, u.pitch, u.roll);
          renderer.pushBox(u.x + rightX * 7.2 - sinY * 1.5, u.y - 0.3, u.z + rightZ * 7.2 - cosY * 1.5, 14.0, 1.1, 7.2, 0.48, 0.54, 0.62, 1, 0, u.yaw - 0.32, u.pitch, u.roll);
          renderer.pushWedge(u.x - sinY * 8.2, u.y + 1.8, u.z - cosY * 8.2, u.yaw, u.pitch, u.roll, 1.4, 5.8, 6.0, 0.46, 0.52, 0.60, 1, 0);

          // Glowing jet afterburner
          const pulse = 0.85 + Math.sin(time * 22 + i) * 0.15;
          renderer.pushSphere(
            u.x - sinY * 12.2, u.y, u.z - cosY * 12.2,
            3.2 * pulse, 3.2 * pulse, 5.5,
            1.0, 0.58, 0.14, 1, 1.0, u.yaw
          );
        }
      }

      // Active tracer rounds
      for (let i = 0; i < MAX_PROJECTILES; i++) {
        const p = this.projectiles[i];
        if (!p.active) continue;
        const dx = p.x - focusX;
        const dz = p.z - focusZ;
        if (dx * dx + dz * dz > cullSq) continue;

        const isRocket = p.kind === 'rocket';
        renderer.pushBox(
          p.x, p.y, p.z,
          isRocket ? 2.2 : 2.6, isRocket ? 2.2 : 2.6, isRocket ? 11.0 : 8.5,
          1.0, isRocket ? 0.62 : 0.82, isRocket ? 0.16 : 0.28,
          1, 1.0, p.yaw, p.pitch, 0
        );
      }
    }
  }

  return { MilitaryManager3D };
})();
