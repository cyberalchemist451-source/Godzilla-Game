window.Kaiju3D = window.Kaiju3D || {};

/**
 * Street-scale soldiers posted across the city.
 * They render in near the player, patrol a small local radius, and fight when
 * the player is close or when a nearby soldier is attacked.
 */
window.Kaiju3D.Soldiers = (function () {
  const MathUtil = window.Kaiju3D.Math;

  const MAX_SOLDIERS = 28;
  const MAX_SHOTS = 28;
  const DESPAWN_AFTER = 5.4;
  const POST_SPACING = 108;
  const RENDER_RANGE = 62;
  const DESPAWN_RANGE = 84;
  const AGGRO_RANGE = 24;
  const PATROL_RADIUS = 5.8;
  const PATROL_SPEED = 1.45;
  const ALERT_RANGE = 34;
  const ALERT_FIRE_RANGE = 38;
  const ALERT_TIME = 12;

  function makeSoldier() {
    return {
      active: false,
      state: 'idle', // idle | ragdoll | held | thrown
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      yaw: 0,
      hp: 36,
      maxHp: 36,
      radius: 0.38,
      height: 1.78,
      speed: 3.4,
      fireCooldown: 0.8,
      walkPhase: 0,
      hitFlash: 0,
      despawnTimer: 0,
      ragdoll: null,
      postId: -1,
      homeX: 0,
      homeZ: 0,
      aggro: false,
      alerted: false,
      alertTimer: 0,
      patrolTx: 0,
      patrolTz: 0,
      patrolWait: 0
    };
  }

  function makeShot() {
    return {
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0
    };
  }

  function makeRagdoll(s) {
    const parts = [
      { name: 'torso', ox: 0, oy: 1.05, oz: 0, sx: 0.34, sy: 0.52, sz: 0.22 },
      { name: 'head', ox: 0, oy: 1.52, oz: 0, sx: 0.22, sy: 0.22, sz: 0.22 },
      { name: 'armL', ox: -0.28, oy: 1.12, oz: 0, sx: 0.12, sy: 0.42, sz: 0.12 },
      { name: 'armR', ox: 0.28, oy: 1.12, oz: 0, sx: 0.12, sy: 0.42, sz: 0.12 },
      { name: 'legL', ox: -0.12, oy: 0.42, oz: 0, sx: 0.14, sy: 0.72, sz: 0.14 },
      { name: 'legR', ox: 0.12, oy: 0.42, oz: 0, sx: 0.14, sy: 0.72, sz: 0.14 }
    ];
    return parts.map((p) => ({
      ...p,
      x: s.x + p.ox,
      y: s.y + p.oy,
      z: s.z + p.oz,
      vx: s.vx + (Math.random() - 0.5) * 3.4,
      vy: 2.2 + Math.random() * 2.8,
      vz: s.vz + (Math.random() - 0.5) * 3.4,
      yaw: s.yaw,
      pitch: (Math.random() - 0.5) * 0.8,
      roll: (Math.random() - 0.5) * 0.8
    }));
  }

  class SoldierManager3D {
    constructor() {
      this.units = Array.from({ length: MAX_SOLDIERS }, makeSoldier);
      this.shots = Array.from({ length: MAX_SHOTS }, makeShot);
      this.shotCursor = 0;
      this.held = null;
      this.posts = [];
      this._city = null;
    }

    clear() {
      for (let i = 0; i < this.units.length; i++) {
        this.units[i].active = false;
        this.units[i].ragdoll = null;
        this.units[i].state = 'idle';
      }
      for (let i = 0; i < this.shots.length; i++) this.shots[i].active = false;
      this.held = null;
      this.posts = [];
      this._city = null;
    }

    _alloc() {
      for (let i = 0; i < this.units.length; i++) {
        if (!this.units[i].active) return this.units[i];
      }
      return null;
    }

    _countActive() {
      let n = 0;
      for (let i = 0; i < this.units.length; i++) {
        if (this.units[i].active && this.units[i].state !== 'ragdoll') n++;
      }
      return n;
    }

    _spawnShot(x, y, z, vx, vy, vz) {
      let slot = null;
      for (let n = 0; n < MAX_SHOTS; n++) {
        const idx = (this.shotCursor + n) % MAX_SHOTS;
        if (!this.shots[idx].active) {
          slot = this.shots[idx];
          this.shotCursor = (idx + 1) % MAX_SHOTS;
          break;
        }
      }
      if (!slot) return;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = vx;
      slot.vy = vy;
      slot.vz = vz;
      slot.life = 0.85;
    }

    _ensurePosts(city) {
      if (this._city === city && this.posts.length) return;
      this._city = city;
      this.posts = [];
      const landDepth = city.depth - city.bayDepth - 16;
      let id = 0;
      for (let x = 48; x < city.width - 48; x += POST_SPACING) {
        for (let z = 48; z < landDepth; z += POST_SPACING) {
          const jx = x + ((id * 17) % 21) - 10;
          const jz = z + ((id * 29) % 21) - 10;
          const clear = city.resolveCircleCollision(jx, jz, 0.7);
          if (city.findBuildingAtCircle(clear.x, clear.z, 1.1)) continue;
          this.posts.push({
            id,
            x: clear.x,
            z: clear.z,
            yaw: (id % 8) * (Math.PI * 0.25),
            live: false
          });
          id++;
        }
      }
    }

    _spawnPost(post, city) {
      if (post.live) return;
      const count = 1 + (post.id % 2);
      let spawned = 0;
      for (let k = 0; k < count; k++) {
        const u = this._alloc();
        if (!u) break;
        const ox = (k === 0 ? 0 : 1.3);
        const clear = city.resolveCircleCollision(post.x + ox, post.z + (k === 0 ? 0 : 0.6), 0.45);
        u.active = true;
        u.state = 'idle';
        u.x = clear.x;
        u.y = typeof city.getStreetGroundY === 'function' ? city.getStreetGroundY(clear.x, clear.z) : 0;
        u.z = clear.z;
        u.homeX = clear.x;
        u.homeZ = clear.z;
        u.vx = 0;
        u.vy = 0;
        u.vz = 0;
        u.yaw = post.yaw;
        u.hp = u.maxHp;
        u.fireCooldown = 0.4 + Math.random() * 0.6;
        u.walkPhase = 0;
        u.hitFlash = 0;
        u.despawnTimer = 0;
        u.ragdoll = null;
        u.postId = post.id;
        u.aggro = false;
        u.alerted = false;
        u.alertTimer = 0;
        u.patrolTx = clear.x;
        u.patrolTz = clear.z;
        u.patrolWait = 0.15 + Math.random() * 0.5;
        this._pickPatrolTarget(u, city);
        spawned++;
      }
      post.live = spawned > 0;
    }

    _despawnPost(post) {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.postId !== post.id) continue;
        if (u.state === 'held' || u.state === 'thrown' || u.state === 'ragdoll') continue;
        u.active = false;
      }
      post.live = false;
    }

    spawnSquad(player, city, count = 3) {
      this._ensurePosts(city);
      let spawned = 0;
      for (let i = 0; i < this.posts.length && spawned < count; i++) {
        const post = this.posts[i];
        if (post.live) continue;
        this._spawnPost(post, city);
        spawned++;
      }
      return spawned;
    }

    findNearest(x, z, range, includeRagdoll = true) {
      let best = null;
      let bestD = range;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.state === 'held') continue;
        if (!includeRagdoll && u.state === 'ragdoll') continue;
        const d = Math.hypot(u.x - x, u.z - z);
        if (d < bestD) {
          bestD = d;
          best = u;
        }
      }
      return best;
    }

    kill(u, world, impulseX = 0, impulseZ = 0) {
      if (!u || !u.active || u.state === 'ragdoll') return;
      if (this.held === u) this.held = null;
      u.state = 'ragdoll';
      u.hp = 0;
      u.vx = impulseX;
      u.vz = impulseZ;
      u.ragdoll = makeRagdoll(u);
      u.despawnTimer = DESPAWN_AFTER;
      if (world && world.vfx) {
        world.vfx.spawnParticle({
          x: u.x, y: 1.1, z: u.z,
          vx: 0, vy: 1.4, vz: 0,
          size: 0.18, endSize: 0.42,
          r: 0.72, g: 0.12, b: 0.1, a: 0.7,
          life: 0.28
        });
      }
    }

    _alertSquad(u) {
      if (!u || !u.active) return;
      u.alerted = true;
      u.alertTimer = ALERT_TIME;
      for (let i = 0; i < this.units.length; i++) {
        const other = this.units[i];
        if (!other.active || other === u) continue;
        if (other.state === 'ragdoll' || other.state === 'held' || other.state === 'thrown') continue;
        if (Math.hypot(other.x - u.x, other.z - u.z) > ALERT_RANGE) continue;
        other.alerted = true;
        other.alertTimer = ALERT_TIME;
      }
    }

    damage(u, amount, world, impulseX = 0, impulseZ = 0) {
      if (!u || !u.active || u.state === 'ragdoll' || u.state === 'held') return false;
      u.hp -= amount;
      u.hitFlash = 0.12;
      this._alertSquad(u);
      if (u.hp <= 0) {
        this.kill(u, world, impulseX, impulseZ);
        return true;
      }
      u.vx += impulseX * 0.35;
      u.vz += impulseZ * 0.35;
      return false;
    }

    damageInArc(x, z, yaw, range, arcRadians, amount, world, knock = 4) {
      let hits = 0;
      const half = (arcRadians ?? 1.1) * 0.5;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.state === 'ragdoll' || u.state === 'held') continue;
        const dx = u.x - x;
        const dz = u.z - z;
        const dist = Math.hypot(dx, dz);
        if (dist > range + u.radius) continue;
        const ang = Math.atan2(dx, dz);
        if (MathUtil.angleDiff(yaw, ang) > half) continue;
        const inv = dist || 1;
        this.damage(u, amount, world, (dx / inv) * knock, (dz / inv) * knock);
        hits++;
      }
      return hits;
    }

    damageInRadius(x, y, z, radius, amount, world, knock = 4) {
      let hits = 0;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.state === 'ragdoll' || u.state === 'held') continue;
        const dx = u.x - x;
        const dz = u.z - z;
        const dy = (u.y + 0.9) - y;
        if (dx * dx + dz * dz + dy * dy > radius * radius) continue;
        const dist = Math.hypot(dx, dz) || 1;
        this.damage(u, amount, world, (dx / dist) * knock, (dz / dist) * knock);
        hits++;
      }
      return hits;
    }

    raycast(ox, oy, oz, dx, dy, dz, range) {
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len; dy /= len; dz /= len;
      let best = null;
      let bestT = range;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.state === 'held') continue;
        const cx = u.x - ox;
        const cy = (u.y + 0.95) - oy;
        const cz = u.z - oz;
        const t = cx * dx + cy * dy + cz * dz;
        if (t < 0.2 || t > bestT) continue;
        const px = ox + dx * t;
        const py = oy + dy * t;
        const pz = oz + dz * t;
        const rad = u.state === 'ragdoll' ? 0.55 : 0.48;
        if (Math.hypot(px - u.x, py - (u.y + 0.95), pz - u.z) <= rad) {
          best = u;
          bestT = t;
        }
      }
      if (!best) return null;
      return { unit: best, t: bestT, x: ox + dx * bestT, y: oy + dy * bestT, z: oz + dz * bestT };
    }

    hitscan(ox, oy, oz, dx, dy, dz, range, amount, world) {
      const hit = this.raycast(ox, oy, oz, dx, dy, dz, range);
      if (!hit) return null;
      const best = hit.unit;
      const bestT = hit.t;
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len; dy /= len; dz /= len;
      if (!best) return null;
      if (best.state !== 'ragdoll') {
        this.damage(best, amount, world, dx * 5.5, dz * 5.5);
      }
      return { unit: best, t: bestT, x: ox + dx * bestT, y: oy + dy * bestT, z: oz + dz * bestT };
    }

    tryGrab(player, world) {
      if (!player.canGrab || !player.canGrab()) return false;
      if (this.held) {
        this.throwHeld(player, world);
        return true;
      }
      const target = this.findNearest(player.x, player.z, player.def.stats.grabRange ?? 2.3, true);
      if (!target) return false;
      target.state = 'held';
      target.ragdoll = null;
      this.held = target;
      this._alertSquad(target);
      if (world && world.sfx && typeof world.sfx.playPunch === 'function') world.sfx.playPunch(false);
      return true;
    }

    throwHeld(player, world) {
      const u = this.held;
      if (!u) return;
      const throwSpeed = player.def.stats.throwSpeed ?? 16;
      const yaw = player.yaw;
      u.state = 'thrown';
      u.x = player.x + Math.sin(yaw) * 0.9;
      u.y = player.y + 1.15;
      u.z = player.z + Math.cos(yaw) * 0.9;
      u.vx = Math.sin(yaw) * throwSpeed + player.vx * 0.4;
      u.vy = 5.2;
      u.vz = Math.cos(yaw) * throwSpeed + player.vz * 0.4;
      this.held = null;
      if (world && world.sfx && typeof world.sfx.playPunch === 'function') world.sfx.playPunch(true);
    }

    update(dt, player, world) {
      const city = world.city;
      this._ensurePosts(city);
      for (let i = 0; i < this.posts.length; i++) {
        const post = this.posts[i];
        const dist = Math.hypot(post.x - player.x, post.z - player.z);
        if (!post.live && dist <= RENDER_RANGE) this._spawnPost(post, city);
        else if (post.live && dist >= DESPAWN_RANGE) this._despawnPost(post);
      }

      if (this.held) {
        const u = this.held;
        u.x = player.x + Math.sin(player.yaw) * 0.72;
        u.y = player.y + 0.15;
        u.z = player.z + Math.cos(player.yaw) * 0.72;
        u.yaw = player.yaw;
        u.vx = 0;
        u.vz = 0;
      }

      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active) continue;
        if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);

        if (u.state === 'held') continue;

        if (u.state === 'ragdoll') {
          u.despawnTimer -= dt;
          if (u.ragdoll) {
            for (let p = 0; p < u.ragdoll.length; p++) {
              const part = u.ragdoll[p];
              part.vy -= 18 * dt;
              part.x += part.vx * dt;
              part.y += part.vy * dt;
              part.z += part.vz * dt;
              part.pitch += part.vx * dt * 0.8;
              part.roll += part.vz * dt * 0.8;
              if (part.y < part.sy * 0.5) {
                part.y = part.sy * 0.5;
                part.vy *= -0.28;
                part.vx *= 0.72;
                part.vz *= 0.72;
              }
              const clear = city.resolveCircleCollision(part.x, part.z, 0.12);
              part.x = clear.x;
              part.z = clear.z;
            }
            u.x = u.ragdoll[0].x;
            u.y = Math.max(0, u.ragdoll[0].y - 1.05);
            u.z = u.ragdoll[0].z;
          }
          if (u.despawnTimer <= 0) {
            u.active = false;
            u.ragdoll = null;
          }
          continue;
        }

        if (u.state === 'thrown') {
          u.vy -= 18 * dt;
          u.x += u.vx * dt;
          u.y += u.vy * dt;
          u.z += u.vz * dt;
          const clear = city.resolveCircleCollision(u.x, u.z, u.radius);
          if (clear.x !== u.x || clear.z !== u.z) {
            const hitB = city.findBuildingAtCircle(u.x, u.z, u.radius + 0.2);
            if (hitB && player && typeof player.canDamageBuildings === 'function' && player.canDamageBuildings()) {
              city.damageBuilding(hitB, 8, world.vfx);
            } else if (hitB && world.vfx && typeof world.vfx.spawnSurfaceMark === 'function') {
              const face = typeof city.snapToBuildingFace === 'function'
                ? city.snapToBuildingFace(hitB, u.x, Math.max(0.4, u.y), u.z)
                : { x: u.x, y: Math.max(0.4, u.y), z: u.z, ...city.buildingFaceNormal(hitB, u.x, Math.max(0.4, u.y), u.z) };
              world.vfx.spawnSurfaceMark({
                kind: 'scuff',
                x: face.x, y: face.y, z: face.z,
                nx: face.nx, ny: face.ny, nz: face.nz
              });
            }
            u.vx *= -0.25;
            u.vz *= -0.25;
          }
          u.x = clear.x;
          u.z = clear.z;
          this.damageInRadius(u.x, u.y + 0.8, u.z, 1.1, 18, world, 6);
          const landY = typeof city.getStreetGroundY === 'function' ? city.getStreetGroundY(u.x, u.z) : 0;
          if (u.y <= landY) {
            u.y = landY;
            this.kill(u, world, u.vx, u.vz);
          }
          continue;
        }

        const dx = player.x - u.x;
        const dz = player.z - u.z;
        const dist = Math.hypot(dx, dz) || 1;
        if (u.alertTimer > 0) u.alertTimer = Math.max(0, u.alertTimer - dt);
        else u.alerted = false;
        u.aggro = u.alerted || dist <= AGGRO_RANGE;

        if (u.aggro) {
          u.yaw = Math.atan2(dx, dz);
          u.vx = MathUtil.lerp(u.vx, 0, Math.min(1, dt * 10));
          u.vz = MathUtil.lerp(u.vz, 0, Math.min(1, dt * 10));
          u.walkPhase += dt * 2.2;
        } else {
          if (u.patrolWait > 0) {
            u.patrolWait -= dt;
            u.vx = MathUtil.lerp(u.vx, 0, Math.min(1, dt * 8));
            u.vz = MathUtil.lerp(u.vz, 0, Math.min(1, dt * 8));
          } else {
            const pdx = u.patrolTx - u.x;
            const pdz = u.patrolTz - u.z;
            const pdist = Math.hypot(pdx, pdz);
            if (pdist < 0.35) {
              u.patrolWait = 0.45 + Math.random() * 1.1;
              this._pickPatrolTarget(u, city);
            } else {
              const inv = 1 / (pdist || 1);
              u.vx = pdx * inv * PATROL_SPEED;
              u.vz = pdz * inv * PATROL_SPEED;
              u.yaw = Math.atan2(pdx, pdz);
              u.walkPhase += dt * 7.2;
            }
          }
          u.x += u.vx * dt;
          u.z += u.vz * dt;
          const homeDist = Math.hypot(u.x - u.homeX, u.z - u.homeZ);
          if (homeDist > PATROL_RADIUS + 0.4) {
            u.x = u.homeX + (u.x - u.homeX) * ((PATROL_RADIUS + 0.4) / homeDist);
            u.z = u.homeZ + (u.z - u.homeZ) * ((PATROL_RADIUS + 0.4) / homeDist);
            this._pickPatrolTarget(u, city);
          }
        }

        const clear = city.resolveCircleCollision(u.x, u.z, u.radius);
        u.x = clear.x;
        u.z = clear.z;
        if (typeof city.resolveHumanoidObstacles === 'function') {
          const blocked = city.resolveHumanoidObstacles(u.x, u.z, u.radius, u.y);
          u.x = blocked.x;
          u.z = blocked.z;
        }
        if (typeof city.getStreetGroundY === 'function') u.y = city.getStreetGroundY(u.x, u.z);

        const fireRange = u.alerted ? ALERT_FIRE_RANGE : AGGRO_RANGE;
        if (u.aggro && dist <= fireRange) {
          u.fireCooldown -= dt;
          if (u.fireCooldown <= 0 && player.hp > 0) {
            u.fireCooldown = 0.95 + Math.random() * 0.7;
            const sinY = Math.sin(u.yaw);
            const cosY = Math.cos(u.yaw);
            const muzzleX = u.x + cosY * 0.04 + sinY * 0.80;
            const muzzleY = u.y + 1.10;
            const muzzleZ = u.z - sinY * 0.04 + cosY * 0.80;
            const aimY = player.y + 1.25;
            const spd = 38;
            const inv = 1 / dist;
            const dy = (aimY - muzzleY) * inv * spd;
            this._spawnShot(muzzleX, muzzleY, muzzleZ, dx * inv * spd, dy, dz * inv * spd);
            if (world.sfx && typeof world.sfx.playMilitaryShot === 'function') world.sfx.playMilitaryShot();
          }
        }
      }

      for (let i = 0; i < this.shots.length; i++) {
        const s = this.shots[i];
        if (!s.active) continue;
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.life <= 0 || s.y < 0) {
          s.active = false;
          continue;
        }
        if (city.findBuildingAtCircle(s.x, s.z, 0.08)) {
          s.active = false;
          continue;
        }
        const pdx = s.x - player.x;
        const pdz = s.z - player.z;
        const pdy = s.y - (player.y + 1.05);
        if (pdx * pdx + pdz * pdz < 0.42 * 0.42 && Math.abs(pdy) < 1.05) {
          s.active = false;
          if (typeof player.applyDamage === 'function') player.applyDamage(4, world);
        }
      }
    }

    _pickPatrolTarget(u, city) {
      for (let n = 0; n < 6; n++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 1.4 + Math.random() * PATROL_RADIUS;
        const tx = u.homeX + Math.cos(ang) * rad;
        const tz = u.homeZ + Math.sin(ang) * rad;
        const clear = city.resolveCircleCollision(tx, tz, u.radius + 0.08);
        if (city.findBuildingAtCircle(clear.x, clear.z, u.radius + 0.25)) continue;
        u.patrolTx = clear.x;
        u.patrolTz = clear.z;
        return;
      }
      u.patrolTx = u.homeX;
      u.patrolTz = u.homeZ;
    }

    _renderSoldier3D(renderer, u) {
      const flash = u.hitFlash > 0 ? 0.55 : 0;
      const stride = Math.sin(u.walkPhase) * 0.16;
      const bodyR = 0.34 + flash;
      const bodyG = 0.42 + flash * 0.4;
      const bodyB = 0.26;
      const vestR = 0.22 + flash * 0.3;
      const vestG = 0.28 + flash * 0.2;
      const vestB = 0.18;
      const skinR = 0.72;
      const skinG = 0.58;
      const skinB = 0.46;
      const yaw = u.yaw;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const y = u.y;

      renderer.pushBox(u.x, y + 1.02, u.z, 0.34, 0.50, 0.20, bodyR, bodyG, bodyB, 1, 0, yaw);
      renderer.pushBox(u.x, y + 1.08, u.z, 0.38, 0.28, 0.24, vestR, vestG, vestB, 1, 0, yaw);
      renderer.pushBox(u.x, y + 0.78, u.z, 0.36, 0.08, 0.22, 0.16, 0.16, 0.14, 1, 0, yaw);
      renderer.pushBox(u.x + cosY * 0.16, y + 1.08, u.z - sinY * 0.16, 0.08, 0.10, 0.06, 0.18, 0.20, 0.14, 1, 0, yaw);
      renderer.pushBox(u.x - cosY * 0.16, y + 1.08, u.z + sinY * 0.16, 0.08, 0.10, 0.06, 0.18, 0.20, 0.14, 1, 0, yaw);
      renderer.pushCylinder(u.x, y + 1.30, u.z, yaw, 0, 0, 0.08, 0.10, 0.08, skinR, skinG, skinB, 1, 0);
      renderer.pushHiSphere(u.x, y + 1.50, u.z, 0.20, 0.22, 0.20, skinR, skinG, skinB, 1, 0, yaw);
      renderer.pushHiSphere(u.x, y + 1.58, u.z, 0.22, 0.12, 0.22, 0.20, 0.26, 0.16, 1, 0, yaw);
      renderer.pushCylinder(u.x, y + 1.52, u.z, yaw, 0, 0, 0.23, 0.05, 0.23, 0.18, 0.22, 0.14, 1, 0);
      renderer.pushBox(u.x + sinY * 0.10, y + 1.50, u.z + cosY * 0.10, 0.16, 0.04, 0.05, 0.12, 0.12, 0.12, 1, 0, yaw);

      renderer.pushSphere(u.x + cosY * 0.22, y + 1.24, u.z - sinY * 0.22, 0.10, 0.09, 0.10, vestR, vestG, vestB, 1, 0, yaw);
      renderer.pushSphere(u.x - cosY * 0.22, y + 1.24, u.z + sinY * 0.22, 0.10, 0.09, 0.10, vestR, vestG, vestB, 1, 0, yaw);

      renderer.pushCylinder(
        u.x + cosY * 0.20 + sinY * 0.12, y + 1.12, u.z - sinY * 0.20 + cosY * 0.12,
        yaw, 1.05, 0, 0.07, 0.26, 0.07, bodyR, bodyG, bodyB, 1, 0
      );
      renderer.pushCylinder(
        u.x - cosY * 0.16 + sinY * 0.22, y + 1.14, u.z + sinY * 0.16 + cosY * 0.22,
        yaw, 1.18, 0, 0.07, 0.28, 0.07, bodyR, bodyG, bodyB, 1, 0
      );
      renderer.pushSphere(u.x + cosY * 0.10 + sinY * 0.28, y + 1.08, u.z - sinY * 0.10 + cosY * 0.28, 0.07, 0.07, 0.07, skinR, skinG, skinB, 1, 0, yaw);
      renderer.pushSphere(u.x - cosY * 0.06 + sinY * 0.46, y + 1.10, u.z + sinY * 0.06 + cosY * 0.46, 0.07, 0.07, 0.07, skinR, skinG, skinB, 1, 0, yaw);

      renderer.pushCylinder(
        u.x + cosY * 0.10 + sinY * stride, y + 0.52, u.z - sinY * 0.10 + cosY * stride,
        yaw, 0, 0, 0.08, 0.42, 0.08, 0.20, 0.24, 0.18, 1, 0
      );
      renderer.pushCylinder(
        u.x - cosY * 0.10 - sinY * stride, y + 0.52, u.z + sinY * 0.10 - cosY * stride,
        yaw, 0, 0, 0.08, 0.42, 0.08, 0.20, 0.24, 0.18, 1, 0
      );
      renderer.pushBox(
        u.x + cosY * 0.10 + sinY * stride, y + 0.12, u.z - sinY * 0.10 + cosY * stride,
        0.12, 0.16, 0.20, 0.12, 0.12, 0.11, 1, 0, yaw
      );
      renderer.pushBox(
        u.x - cosY * 0.10 - sinY * stride, y + 0.12, u.z + sinY * 0.10 - cosY * stride,
        0.12, 0.16, 0.20, 0.12, 0.12, 0.11, 1, 0, yaw
      );

      renderer.pushBox(u.x + cosY * 0.04 + sinY * 0.40, y + 1.10, u.z - sinY * 0.04 + cosY * 0.40, 0.05, 0.07, 0.50, 0.10, 0.10, 0.10, 1, 0, yaw);
      renderer.pushCylinder(u.x + cosY * 0.04 + sinY * 0.68, y + 1.10, u.z - sinY * 0.04 + cosY * 0.68, yaw, Math.PI * 0.5, 0, 0.025, 0.24, 0.025, 0.14, 0.14, 0.14, 1, 0);
      renderer.pushBox(u.x + cosY * 0.04 + sinY * 0.34, y + 1.02, u.z - sinY * 0.04 + cosY * 0.34, 0.04, 0.12, 0.06, 0.12, 0.12, 0.11, 1, 0, yaw);
      renderer.pushBox(u.x + cosY * 0.04 + sinY * 0.18, y + 1.10, u.z - sinY * 0.04 + cosY * 0.18, 0.06, 0.08, 0.14, 0.18, 0.16, 0.12, 1, 0, yaw);
    }

    render3D(renderer, time, camX, camZ, cullRadius) {
      const cullSq = cullRadius * cullRadius;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active) continue;
        const dx = u.x - camX;
        const dz = u.z - camZ;
        if (dx * dx + dz * dz > cullSq) continue;

        if (u.state === 'ragdoll' && u.ragdoll) {
          const fade = MathUtil.clamp(u.despawnTimer / 1.2, 0.15, 1);
          for (let p = 0; p < u.ragdoll.length; p++) {
            const part = u.ragdoll[p];
            renderer.pushBox(
              part.x, part.y, part.z,
              part.sx, part.sy, part.sz,
              0.28, 0.34, 0.22, fade, 0,
              part.yaw, part.pitch, part.roll
            );
          }
          continue;
        }

        this._renderSoldier3D(renderer, u);
      }

      for (let i = 0; i < this.shots.length; i++) {
        const s = this.shots[i];
        if (!s.active) continue;
        renderer.pushSphere(s.x, s.y, s.z, 0.05, 0.05, 0.12, 1.0, 0.86, 0.32, 1, 0.8);
      }
    }
  }

  return { SoldierManager3D };
})();
