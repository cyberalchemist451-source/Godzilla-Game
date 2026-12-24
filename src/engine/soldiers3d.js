window.Kaiju3D = window.Kaiju3D || {};

/**
 * Street-scale soldiers posted across the city.
 * They render in near the player, patrol a small local radius, and fight when
 * the player is close or when a nearby soldier is attacked.
 */
window.Kaiju3D.Soldiers = (function () {
  const MathUtil = window.Kaiju3D.Math;

  const MAX_SOLDIERS = 28;
  const MAX_CRABS = 18;
  const MAX_UNITS = MAX_SOLDIERS + MAX_CRABS;
  const MAX_SHOTS = 36;
  const DESPAWN_AFTER = 5.4;
  const POST_SPACING = 108;
  const CRAB_POST_SPACING = 128;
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
      kind: 'soldier', // 'soldier' | 'crab'
      scale: 1,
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
      lungeTimer: 0,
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
      kind: 'bullet', // 'bullet' | 'microOxygen'
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0
    };
  }

  function makeRagdoll(s) {
    const isCrab = s.kind === 'crab';
    const sc = s.scale || 1;
    const parts = isCrab
      ? [
        { name: 'carapace', ox: 0, oy: 0.42 * sc, oz: 0, sx: 0.72 * sc, sy: 0.28 * sc, sz: 0.82 * sc },
        { name: 'crest', ox: 0, oy: 0.56 * sc, oz: 0.28 * sc, sx: 0.44 * sc, sy: 0.22 * sc, sz: 0.36 * sc },
        { name: 'clawL', ox: -0.34 * sc, oy: 0.36 * sc, oz: 0.34 * sc, sx: 0.16 * sc, sy: 0.16 * sc, sz: 0.42 * sc },
        { name: 'clawR', ox: 0.34 * sc, oy: 0.36 * sc, oz: 0.34 * sc, sx: 0.16 * sc, sy: 0.16 * sc, sz: 0.42 * sc },
        { name: 'tail', ox: 0, oy: 0.40 * sc, oz: -0.44 * sc, sx: 0.16 * sc, sy: 0.16 * sc, sz: 0.48 * sc }
      ]
      : [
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
      this.units = Array.from({ length: MAX_UNITS }, makeSoldier);
      this.shots = Array.from({ length: MAX_SHOTS }, makeShot);
      this.shotCursor = 0;
      this.held = null;
      this.posts = [];
      this.crabPosts = [];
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
      this.crabPosts = [];
      this._city = null;
    }

    _alloc(kind = 'soldier') {
      if (this._countActive(kind) >= (kind === 'crab' ? MAX_CRABS : MAX_SOLDIERS)) return null;
      for (let i = 0; i < this.units.length; i++) {
        if (!this.units[i].active) return this.units[i];
      }
      return null;
    }

    _countActive(kind = null) {
      let n = 0;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.active && u.state !== 'ragdoll' && (!kind || u.kind === kind)) n++;
      }
      return n;
    }

    _spawnShot(x, y, z, vx, vy, vz, kind = 'bullet') {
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
      slot.kind = kind;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = vx;
      slot.vy = vy;
      slot.vz = vz;
      slot.life = kind === 'microOxygen' ? 1.15 : 0.85;
    }

    _ensurePosts(city) {
      if (this._city === city && this.posts.length) return;
      this._city = city;
      this.posts = [];
      this.crabPosts = [];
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

      // Sporadic Destoroyah juvenile crab nests roaming alleyways and roadsides
      let crabId = 10000;
      let gx = 0;
      for (let x = 76; x < city.width - 48; x += CRAB_POST_SPACING, gx++) {
        let gz = 0;
        for (let z = 76; z < landDepth; z += CRAB_POST_SPACING, gz++) {
          if (((gx * 7 + gz * 13) % 5) > 2) continue; // Sporadic ~60% cluster distribution
          const jx = x + ((crabId * 23) % 27) - 13;
          const jz = z + ((crabId * 31) % 27) - 13;
          const clear = city.resolveCircleCollision(jx, jz, 0.9);
          if (city.findBuildingAtCircle(clear.x, clear.z, 1.3)) continue;
          this.crabPosts.push({
            id: crabId,
            x: clear.x,
            z: clear.z,
            yaw: (crabId % 8) * (Math.PI * 0.25),
            live: false
          });
          crabId++;
        }
      }

      if (typeof city.getSpawnPoint === 'function') {
        const sp = city.getSpawnPoint();
        const near = city.resolveCircleCollision(sp.x + 22, sp.z - 28, 1.0);
        if (!city.findBuildingAtCircle(near.x, near.z, 1.2)) {
          this.crabPosts.push({ id: crabId, x: near.x, z: near.z, yaw: Math.PI * 0.75, live: false });
        }
      }
    }

    _spawnPost(post, city, kind = 'soldier') {
      if (post.live) return;
      const isCrab = kind === 'crab';
      const count = isCrab ? (2 + (post.id % 2)) : (1 + (post.id % 2));
      let spawned = 0;
      for (let k = 0; k < count; k++) {
        const u = this._alloc(kind);
        if (!u) break;
        const ox = k === 0 ? 0 : (isCrab ? (k - 0.5) * 1.65 : 1.3);
        const oz = k === 0 ? 0 : (isCrab ? (k % 2 === 0 ? -1.1 : 1.2) : 0.6);
        const clear = city.resolveCircleCollision(post.x + ox, post.z + oz, isCrab ? 0.55 : 0.45);
        u.active = true;
        u.kind = kind;
        u.scale = isCrab ? (0.86 + ((post.id + k * 7) % 10) * 0.035) : 1;
        u.state = 'idle';
        u.x = clear.x;
        u.y = typeof city.getStreetGroundY === 'function' ? city.getStreetGroundY(clear.x, clear.z) : 0;
        u.z = clear.z;
        u.homeX = clear.x;
        u.homeZ = clear.z;
        u.vx = 0;
        u.vy = 0;
        u.vz = 0;
        u.yaw = post.yaw + k * 0.7;
        u.maxHp = isCrab ? 42 : 36;
        u.hp = u.maxHp;
        u.radius = isCrab ? 0.52 * u.scale : 0.38;
        u.height = isCrab ? 0.88 * u.scale : 1.78;
        u.speed = isCrab ? 5.2 : 3.4;
        u.fireCooldown = isCrab ? (0.9 + Math.random() * 1.2) : (0.4 + Math.random() * 0.6);
        u.lungeTimer = 0;
        u.walkPhase = Math.random() * Math.PI * 2;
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
        const isCrab = u.kind === 'crab';
        world.vfx.spawnParticle({
          x: u.x, y: isCrab ? u.y + 0.48 : 1.1, z: u.z,
          vx: 0, vy: 1.5, vz: 0,
          size: isCrab ? 0.22 : 0.18, endSize: isCrab ? 0.56 : 0.42,
          r: isCrab ? 0.92 : 0.72, g: isCrab ? 0.16 : 0.12, b: isCrab ? 0.52 : 0.1, a: 0.78,
          life: 0.30
        });
      }
      if (u.kind === 'crab' && world && world.sfx && typeof world.sfx.playCrabChitter === 'function') {
        world.sfx.playCrabChitter(true);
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
      if (u.kind === 'crab' && world && world.sfx && typeof world.sfx.playCrabChitter === 'function') {
        world.sfx.playCrabChitter(true);
      }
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
        const cy = u.y + (u.kind === 'crab' ? 0.44 * (u.scale || 1) : 0.9);
        const dy = cy - y;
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
        const cyOff = u.kind === 'crab' ? 0.45 * (u.scale || 1) : 0.95;
        const cx = u.x - ox;
        const cy = (u.y + cyOff) - oy;
        const cz = u.z - oz;
        const t = cx * dx + cy * dy + cz * dz;
        if (t < 0.2 || t > bestT) continue;
        const px = ox + dx * t;
        const py = oy + dy * t;
        const pz = oz + dz * t;
        const baseRad = u.kind === 'crab' ? 0.72 * (u.scale || 1) : 0.48;
        const rad = u.state === 'ragdoll' ? baseRad + 0.1 : baseRad;
        if (Math.hypot(px - u.x, py - (u.y + cyOff), pz - u.z) <= rad) {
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
        if (!post.live && dist <= RENDER_RANGE) this._spawnPost(post, city, 'soldier');
        else if (post.live && dist >= DESPAWN_RANGE) this._despawnPost(post);
      }
      for (let i = 0; i < this.crabPosts.length; i++) {
        const post = this.crabPosts[i];
        const dist = Math.hypot(post.x - player.x, post.z - player.z);
        if (!post.live && dist <= RENDER_RANGE + 8) this._spawnPost(post, city, 'crab');
        else if (post.live && dist >= DESPAWN_RANGE + 8) this._despawnPost(post);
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
        if (u.lungeTimer > 0) u.lungeTimer = Math.max(0, u.lungeTimer - dt);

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
          if (u.kind === 'crab') {
            // Destoroyah juvenile crabs scuttle aggressively toward target with lateral crab weave
            if (dist > 1.7) {
              const weave = Math.sin(u.walkPhase * 0.45) * 0.42;
              const inv = 1 / dist;
              const dirX = dx * inv;
              const dirZ = dz * inv;
              const spd = u.speed || 5.2;
              u.vx = (dirX - dirZ * weave) * spd;
              u.vz = (dirZ + dirX * weave) * spd;
              u.x += u.vx * dt;
              u.z += u.vz * dt;
              u.walkPhase += dt * 16.5;
            } else {
              u.vx = MathUtil.lerp(u.vx, 0, Math.min(1, dt * 10));
              u.vz = MathUtil.lerp(u.vz, 0, Math.min(1, dt * 10));
              u.walkPhase += dt * 8.0;
            }
          } else {
            u.vx = MathUtil.lerp(u.vx, 0, Math.min(1, dt * 10));
            u.vz = MathUtil.lerp(u.vz, 0, Math.min(1, dt * 10));
            u.walkPhase += dt * 2.2;
          }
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
              u.patrolWait = u.kind === 'crab' ? (0.18 + Math.random() * 0.45) : (0.45 + Math.random() * 1.1);
              this._pickPatrolTarget(u, city);
            } else {
              const inv = 1 / (pdist || 1);
              const pSpd = u.kind === 'crab' ? 2.65 : PATROL_SPEED;
              u.vx = pdx * inv * pSpd;
              u.vz = pdz * inv * pSpd;
              u.yaw = Math.atan2(pdx, pdz);
              u.walkPhase += dt * (u.kind === 'crab' ? 13.5 : 7.2);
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
          if (u.kind === 'crab') {
            if (u.fireCooldown <= 0 && player.hp > 0) {
              const playerHeightDiff = Math.abs((player.y + 0.6) - (u.y + 0.4));
              if (dist <= 2.35 && playerHeightDiff < 1.8) {
                // Close pharyngeal inner-jaw bite & claw lunge
                u.lungeTimer = 0.28;
                u.fireCooldown = 1.05 + Math.random() * 0.45;
                if (typeof player.applyDamage === 'function') player.applyDamage(5, world);
                if (world.sfx && typeof world.sfx.playCrabChitter === 'function') world.sfx.playCrabChitter(true);
              } else if (dist <= 19) {
                // Mid-range Micro-Oxygen projectile spit
                u.lungeTimer = 0.20;
                u.fireCooldown = 1.85 + Math.random() * 1.0;
                const sinY = Math.sin(u.yaw);
                const cosY = Math.cos(u.yaw);
                const muzzleX = u.x + sinY * 0.62;
                const muzzleY = u.y + 0.50 * (u.scale || 1);
                const muzzleZ = u.z + cosY * 0.62;
                const aimY = player.y + 1.05;
                const spd = 25;
                const inv = 1 / dist;
                this._spawnShot(muzzleX, muzzleY, muzzleZ, dx * inv * spd, (aimY - muzzleY) * inv * spd, dz * inv * spd, 'microOxygen');
                if (world.sfx && typeof world.sfx.playMicroOxygenSpit === 'function') world.sfx.playMicroOxygenSpit();
              }
            }
          } else if (u.fireCooldown <= 0 && player.hp > 0) {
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
            this._spawnShot(muzzleX, muzzleY, muzzleZ, dx * inv * spd, dy, dz * inv * spd, 'bullet');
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

    _renderDestoroyahCrab3D(renderer, u, time) {
      // 1995 Godzilla vs. Destoroyah Juvenile Crawler / Micro-Crab Form
      const s = u.scale || 1;
      const f = u.hitFlash > 0 ? 0.45 : 0;
      const shellR = Math.min(1, 0.36 + f), shellG = Math.min(1, 0.045 + f * 0.2), shellB = Math.min(1, 0.08 + f * 0.2);
      const darkR = 0.145 + f * 0.2, darkG = 0.028 + f * 0.1, darkB = 0.05;
      const ridgeR = Math.min(1, 0.50 + f * 0.3), ridgeG = 0.08, ridgeB = 0.12;
      const bellyR = 0.78, bellyG = 0.12, bellyB = 0.18;
      const yaw = u.yaw;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const bob = Math.sin(u.walkPhase * 2) * 0.028 * s;
      const lunge = u.lungeTimer > 0 ? Math.sin((u.lungeTimer / 0.28) * Math.PI) : 0;
      const bodyPitch = -0.06 + lunge * 0.22;

      const pt = (lx, ly, lz) => ({
        x: u.x + cosY * (lx * s) + sinY * (lz * s),
        y: u.y + ly * s + bob,
        z: u.z - sinY * (lx * s) + cosY * (lz * s)
      });

      // 1. Broad Armored Horseshoe-Crab / Trilobite Thorax & Glowing Micro-Oxygen Underbelly
      const bellyP = pt(0, 0.28, 0.02);
      renderer.pushSphere(bellyP.x, bellyP.y, bellyP.z, 0.64 * s, 0.20 * s, 0.72 * s, bellyR, bellyG, bellyB, 1, 0.35, yaw, bodyPitch, 0);
      const mainShell = pt(0, 0.42, 0.02);
      renderer.pushHiSphere(mainShell.x, mainShell.y, mainShell.z, 0.86 * s, 0.28 * s, 0.92 * s, shellR, shellG, shellB, 1, 0, yaw, bodyPitch, 0);
      const rimShell = pt(0, 0.36, 0.04);
      renderer.pushBox(rimShell.x, rimShell.y, rimShell.z, 0.92 * s, 0.10 * s, 0.74 * s, darkR, darkG, darkB, 1, 0, yaw, bodyPitch, 0);

      // 3 overlapping spiked abdominal carapace segments behind main shell
      for (let seg = 0; seg < 3; seg++) {
        const szScale = 1 - seg * 0.22;
        const pSeg = pt(0, 0.40 - seg * 0.02, -0.34 - seg * 0.16);
        renderer.pushHiSphere(pSeg.x, pSeg.y, pSeg.z, 0.62 * szScale * s, 0.22 * szScale * s, 0.26 * s, ridgeR, ridgeG, ridgeB, 1, 0, yaw, bodyPitch - 0.1, 0);
        // Lateral carapace barbs / spikes
        for (const side of [-1, 1]) {
          const sp = pt(side * 0.32 * szScale, 0.40 - seg * 0.02, -0.36 - seg * 0.16);
          renderer.pushBox(sp.x, sp.y, sp.z, 0.14 * s, 0.06 * s, 0.12 * s, darkR, darkG, darkB, 1, 0, yaw - side * 0.45);
        }
      }

      // 2. Signature Destoroyah Head Hood, Swept-Back Devil Crown Fins, Horn & 4 Menacing Bead Eyes
      const hood = pt(0, 0.44, 0.38);
      renderer.pushHiSphere(hood.x, hood.y, hood.z, 0.56 * s, 0.24 * s, 0.52 * s, shellR, shellG, shellB, 1, 0, yaw, bodyPitch + 0.14, 0);
      // Central embryonic golden-amber Destoroyah Slicer Horn nub
      const hornP = pt(0, 0.57, 0.52);
      renderer.pushBox(hornP.x, hornP.y, hornP.z, 0.07 * s, 0.16 * s, 0.16 * s, 0.90, 0.72, 0.24, 1, 0.35, yaw, 0.45, 0);
      for (const side of [-1, 1]) {
        // Backward-swept winged jagged head crown / frill
        const crest1 = pt(side * 0.26, 0.56, 0.24);
        renderer.pushBox(crest1.x, crest1.y, crest1.z, 0.28 * s, 0.06 * s, 0.40 * s, ridgeR, ridgeG, ridgeB, 1, 0, yaw - side * 0.52, -0.26, side * 0.28);
        const crestTip = pt(side * 0.40, 0.64, 0.04);
        renderer.pushBox(crestTip.x, crestTip.y, crestTip.z, 0.16 * s, 0.05 * s, 0.24 * s, darkR, darkG, darkB, 1, 0, yaw - side * 0.62, -0.35, side * 0.22);
        // 2 Pairs of small glowing crustacean eyes beneath armored brow
        const eyeIn = pt(side * 0.09, 0.43, 0.61);
        const eyeOut = pt(side * 0.17, 0.42, 0.56);
        renderer.pushSphere(eyeIn.x, eyeIn.y, eyeIn.z, 0.055 * s, 0.045 * s, 0.055 * s, 1.0, 0.84, 0.18, 1, 2.2);
        renderer.pushSphere(eyeOut.x, eyeOut.y, eyeOut.z, 0.042 * s, 0.036 * s, 0.042 * s, 1.0, 0.62, 0.14, 1, 1.8);
        // Lateral biting pincer mandibles
        const mandSnap = 0.22 + Math.sin(time * 9 + side) * 0.06 + lunge * 0.35;
        const mandP = pt(side * (0.14 + mandSnap * 0.18), 0.29, 0.66);
        renderer.pushBox(mandP.x, mandP.y, mandP.z, 0.08 * s, 0.07 * s, 0.24 * s, darkR, darkG, darkB, 1, 0, yaw - side * (0.35 + mandSnap * 0.4), 0.12, 0);
      }

      // Alien-inspired Extendable Pharyngeal Inner Jaw (darts out when biting/spitting!)
      const jawExt = 0.56 + lunge * 0.38;
      const jawStem = pt(0, 0.30, jawExt * 0.88);
      renderer.pushCylinder(jawStem.x, jawStem.y, jawStem.z, yaw, Math.PI * 0.5 + 0.08, 0, 0.055 * s, (0.28 + lunge * 0.34) * s, 0.055 * s, 0.82, 0.16, 0.32, 1, 0.45);
      const jawHead = pt(0, 0.30, jawExt + 0.10);
      renderer.pushSphere(jawHead.x, jawHead.y, jawHead.z, 0.095 * s, 0.085 * s, 0.12 * s, 1.0, 0.32, 0.64, 1, 0.9 + lunge);

      // 3. 2 Front Scythe-Pincer Claw Arms (reaching ahead & slashing on lunge)
      for (const side of [-1, 1]) {
        const swing = lunge * 0.45 + Math.sin(u.walkPhase + side) * 0.14;
        const sh = pt(side * 0.28, 0.32, 0.38);
        const elbow = pt(side * 0.46, 0.32 + swing * 0.15, 0.56 + lunge * 0.12);
        const tip = pt(side * (0.32 - lunge * 0.14), 0.26 + lunge * 0.10, 0.82 + lunge * 0.16);
        renderer.pushCylinder((sh.x + elbow.x) * 0.5, (sh.y + elbow.y) * 0.5, (sh.z + elbow.z) * 0.5, yaw + side * 0.65, 1.28, 0, 0.075 * s, 0.28 * s, 0.075 * s, ridgeR, ridgeG, ridgeB, 1, 0);
        renderer.pushCylinder((elbow.x + tip.x) * 0.5, (elbow.y + tip.y) * 0.5, (elbow.z + tip.z) * 0.5, yaw - side * 0.45, 1.38, 0, 0.068 * s, 0.34 * s, 0.068 * s, darkR, darkG, darkB, 1, 0);
        renderer.pushBox(tip.x, tip.y, tip.z, 0.07 * s, 0.08 * s, 0.20 * s, 0.28, 0.05, 0.08, 1, 0, yaw - side * 0.55);
      }

      // 4. 6 Rapid-Scuttling Crustacean Legs (3 pairs left & right in tripod gait!)
      for (let pair = 0; pair < 3; pair++) {
        const lzBase = 0.20 - pair * 0.22;
        const legSpreadZ = (1 - pair) * 0.14;
        for (const side of [-1, 1]) {
          const ph = u.walkPhase + pair * 2.1 + (side > 0 ? Math.PI : 0);
          const lift = Math.max(0, Math.sin(ph)) * 0.12;
          const stepF = Math.cos(ph) * 0.11;
          const root = pt(side * 0.32, 0.30, lzBase);
          const knee = pt(side * 0.58, 0.42 + lift, lzBase + legSpreadZ + stepF * 0.5);
          const foot = pt(side * 0.68, 0.02 + lift * 0.7, lzBase + legSpreadZ * 1.4 + stepF);
          const ux = knee.x - root.x, uy = knee.y - root.y, uz = knee.z - root.z;
          renderer.pushCylinder((root.x + knee.x) * 0.5, (root.y + knee.y) * 0.5, (root.z + knee.z) * 0.5, Math.atan2(ux, uz), Math.atan2(Math.hypot(ux, uz), uy), 0, 0.055 * s, Math.hypot(ux, uy, uz), 0.055 * s, ridgeR, ridgeG, ridgeB, 1, 0);
          const tx = foot.x - knee.x, ty = foot.y - knee.y, tz = foot.z - knee.z;
          renderer.pushCylinder((knee.x + foot.x) * 0.5, (knee.y + foot.y) * 0.5, (knee.z + foot.z) * 0.5, Math.atan2(tx, tz), Math.atan2(Math.hypot(tx, tz), ty), 0, 0.042 * s, Math.hypot(tx, ty, tz), 0.042 * s, darkR, darkG, darkB, 1, 0);
        }
      }

      // 5. Segmented Whip Tail & Destoroyah Pincer Stinger Tip
      for (let t = 0; t < 4; t++) {
        const tp = pt(Math.sin(time * 5 + t * 0.8) * 0.05, 0.34 + t * 0.09, -0.70 - t * 0.17);
        const tw = (0.16 - t * 0.025) * s;
        renderer.pushCylinder(tp.x, tp.y, tp.z, yaw, 1.15 - t * 0.18, 0, tw * 0.55, 0.22 * s, tw * 0.55, t % 2 === 0 ? shellR : darkR, shellG, shellB, 1, 0);
      }
      const tailTip = pt(Math.sin(time * 5 + 3.0) * 0.05, 0.66, -1.32);
      for (const side of [-1, 1]) {
        renderer.pushBox(tailTip.x + cosY * side * 0.06 * s, tailTip.y, tailTip.z - sinY * side * 0.06 * s, 0.05 * s, 0.06 * s, 0.18 * s, darkR, darkG, darkB, 1, 0, yaw + side * 0.28, -0.45, 0);
      }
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
          const isCrab = u.kind === 'crab';
          for (let p = 0; p < u.ragdoll.length; p++) {
            const part = u.ragdoll[p];
            renderer.pushBox(
              part.x, part.y, part.z,
              part.sx, part.sy, part.sz,
              isCrab ? 0.36 : 0.28, isCrab ? 0.045 : 0.34, isCrab ? 0.08 : 0.22, fade, 0,
              part.yaw, part.pitch, part.roll
            );
          }
          continue;
        }

        if (u.kind === 'crab') this._renderDestoroyahCrab3D(renderer, u, time);
        else this._renderSoldier3D(renderer, u);
      }

      for (let i = 0; i < this.shots.length; i++) {
        const s = this.shots[i];
        if (!s.active) continue;
        if (s.kind === 'microOxygen') {
          renderer.pushGlowSphere(s.x, s.y, s.z, 0.16, 0.16, 0.16, 0.78, 0.12, 0.92, 0.52, 2.2);
          renderer.pushGlowSphere(s.x, s.y, s.z, 0.08, 0.08, 0.08, 1.0, 0.42, 0.78, 0.96, 2.8);
        } else {
          renderer.pushSphere(s.x, s.y, s.z, 0.05, 0.05, 0.12, 1.0, 0.86, 0.32, 1, 0.8);
        }
      }
    }
  }

  return { SoldierManager3D };
})();
