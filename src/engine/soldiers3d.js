window.Kaiju3D = window.Kaiju3D || {};

/**
 * Street-scale soldiers posted across the city.
 * They render in near the player, patrol a small local radius, and fight when
 * the player is close or when a nearby soldier is attacked.
 */
window.Kaiju3D.Soldiers = (function () {
  const MathUtil = window.Kaiju3D.Math;
  const { Mat4 } = MathUtil;

  const MAX_SOLDIERS = 28;
  const MAX_CRABS = 18;
  const MAX_AGGREGATES = 4;
  const MAX_UNDEAD = 54;
  const MAX_UNITS = MAX_SOLDIERS + MAX_CRABS + MAX_AGGREGATES + MAX_UNDEAD;
  const MAX_SHOTS = 54;
  const DESPAWN_AFTER = 4.2;

  function isUndeadKind(kind) {
    return kind === 'deadite' || kind === 'skeleton' || kind === 'archer';
  }
  const POST_SPACING = 108;
  const CRAB_POST_SPACING = 128;
  const AGGREGATE_POST_SPACING = 340;
  const RENDER_RANGE = 62;
  const DESPAWN_RANGE = 84;
  const AGGREGATE_RENDER_RANGE = 190;
  const AGGREGATE_KAIJU_RANGE = 460;
  const AGGRO_RANGE = 24;
  const AGGREGATE_AGGRO_RANGE = 36;
  const PATROL_RADIUS = 5.8;
  const PATROL_SPEED = 1.45;
  const ALERT_RANGE = 34;
  const ALERT_FIRE_RANGE = 38;
  const ALERT_TIME = 12;

  function makeSoldier() {
    return {
      active: false,
      kind: 'soldier', // 'soldier' | 'crab' | 'aggregate'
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
      kind: 'bullet', // 'bullet' | 'microOxygen' | 'microOxygenBoss'
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0
    };
  }

  function makeRagdoll(s) {
    const isAgg = s.kind === 'aggregate';
    const isCrab = s.kind === 'crab';
    const isSkeleton = s.kind === 'skeleton' || s.kind === 'archer';
    const isDeadite = s.kind === 'deadite';
    const sc = s.scale || 1;
    const parts = isAgg
      ? [
        { name: 'thorax', ox: 0, oy: 2.9 * sc, oz: 0, sx: 2.2 * sc, sy: 1.5 * sc, sz: 2.6 * sc },
        { name: 'hood', ox: 0, oy: 4.8 * sc, oz: 0.9 * sc, sx: 1.7 * sc, sy: 1.0 * sc, sz: 1.6 * sc },
        { name: 'scytheL', ox: -1.6 * sc, oy: 4.1 * sc, oz: 0.5 * sc, sx: 0.55 * sc, sy: 0.65 * sc, sz: 2.2 * sc },
        { name: 'scytheR', ox: 1.6 * sc, oy: 4.1 * sc, oz: 0.5 * sc, sx: 0.55 * sc, sy: 0.65 * sc, sz: 2.2 * sc },
        { name: 'clawL', ox: -1.1 * sc, oy: 2.5 * sc, oz: 1.4 * sc, sx: 0.72 * sc, sy: 0.68 * sc, sz: 1.4 * sc },
        { name: 'clawR', ox: 1.1 * sc, oy: 2.5 * sc, oz: 1.4 * sc, sx: 0.72 * sc, sy: 0.68 * sc, sz: 1.4 * sc },
        { name: 'tail', ox: 0, oy: 2.1 * sc, oz: -2.0 * sc, sx: 0.62 * sc, sy: 0.62 * sc, sz: 2.4 * sc }
      ]
      : isCrab
      ? [
        { name: 'carapace', ox: 0, oy: 0.42 * sc, oz: 0, sx: 0.72 * sc, sy: 0.28 * sc, sz: 0.82 * sc },
        { name: 'crest', ox: 0, oy: 0.56 * sc, oz: 0.28 * sc, sx: 0.44 * sc, sy: 0.22 * sc, sz: 0.36 * sc },
        { name: 'clawL', ox: -0.34 * sc, oy: 0.36 * sc, oz: 0.34 * sc, sx: 0.16 * sc, sy: 0.16 * sc, sz: 0.42 * sc },
        { name: 'clawR', ox: 0.34 * sc, oy: 0.36 * sc, oz: 0.34 * sc, sx: 0.16 * sc, sy: 0.16 * sc, sz: 0.42 * sc },
        { name: 'tail', ox: 0, oy: 0.40 * sc, oz: -0.44 * sc, sx: 0.16 * sc, sy: 0.16 * sc, sz: 0.48 * sc }
      ]
      : isSkeleton
      ? [
        { name: 'ribcage', ox: 0, oy: 1.05, oz: 0, sx: 0.28, sy: 0.38, sz: 0.16 },
        { name: 'skull', ox: 0, oy: 1.50, oz: 0, sx: 0.20, sy: 0.22, sz: 0.20 },
        { name: 'boneL', ox: -0.24, oy: 1.10, oz: 0, sx: 0.08, sy: 0.42, sz: 0.08 },
        { name: 'boneR', ox: 0.24, oy: 1.10, oz: 0, sx: 0.08, sy: 0.42, sz: 0.08 },
        { name: 'femurL', ox: -0.10, oy: 0.46, oz: 0, sx: 0.09, sy: 0.52, sz: 0.09 },
        { name: 'femurR', ox: 0.10, oy: 0.46, oz: 0, sx: 0.09, sy: 0.52, sz: 0.09 }
      ]
      : isDeadite
      ? [
        { name: 'torso', ox: 0, oy: 1.02, oz: 0, sx: 0.34, sy: 0.50, sz: 0.20 },
        { name: 'head', ox: 0, oy: 1.48, oz: 0, sx: 0.22, sy: 0.22, sz: 0.22 },
        { name: 'armL', ox: -0.26, oy: 1.10, oz: 0, sx: 0.11, sy: 0.44, sz: 0.11 },
        { name: 'armR', ox: 0.26, oy: 1.10, oz: 0, sx: 0.11, sy: 0.44, sz: 0.11 },
        { name: 'legL', ox: -0.12, oy: 0.42, oz: 0, sx: 0.13, sy: 0.68, sz: 0.13 },
        { name: 'legR', ox: 0.12, oy: 0.42, oz: 0, sx: 0.13, sy: 0.68, sz: 0.13 }
      ]
      : [
        { name: 'torso', ox: 0, oy: 1.05, oz: 0, sx: 0.34, sy: 0.52, sz: 0.22 },
        { name: 'head', ox: 0, oy: 1.52, oz: 0, sx: 0.22, sy: 0.22, sz: 0.22 },
        { name: 'armL', ox: -0.28, oy: 1.12, oz: 0, sx: 0.12, sy: 0.42, sz: 0.12 },
        { name: 'armR', ox: 0.28, oy: 1.12, oz: 0, sx: 0.12, sy: 0.42, sz: 0.12 },
        { name: 'legL', ox: -0.12, oy: 0.42, oz: 0, sx: 0.14, sy: 0.72, sz: 0.14 },
        { name: 'legR', ox: 0.12, oy: 0.42, oz: 0, sx: 0.14, sy: 0.72, sz: 0.14 }
      ];
    const spread = isAgg ? 9.5 : (isSkeleton || isDeadite) ? 5.6 : 3.4;
    const lift = isAgg ? 6.5 : (isSkeleton || isDeadite) ? 3.4 : 2.2;
    return parts.map((p) => ({
      ...p,
      x: s.x + p.ox,
      y: s.y + p.oy,
      z: s.z + p.oz,
      vx: s.vx + (Math.random() - 0.5) * spread,
      vy: lift + Math.random() * (isAgg ? 7.5 : 2.8),
      vz: s.vz + (Math.random() - 0.5) * spread,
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
      this._holder = null;
      this.posts = [];
      this.crabPosts = [];
      this.aggPosts = [];
      this.undeadSpawnEnabled = false;
      this.undeadPatrolCooldown = 0;
      this._carShoutDone = false;
      this._carShoutDelay = 0.55;
      this._projScratch = { x: 0, y: 0, visible: false };
      this._city = null;
    }

    hasActiveUndead() {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.active && isUndeadKind(u.kind)) return true;
      }
      return false;
    }

    setUndeadMode(spawnEnabled, keepExisting = true) {
      this.undeadSpawnEnabled = Boolean(spawnEnabled);
      this.undeadPatrolCooldown = 0;
      if (keepExisting) {
        for (let i = 0; i < this.units.length; i++) {
          const u = this.units[i];
          if (!u.active) continue;
          if (!isUndeadKind(u.kind)) {
            u.active = false;
            u.ragdoll = null;
            u.state = 'idle';
          }
        }
        for (let i = 0; i < this.shots.length; i++) {
          if (this.shots[i].kind !== 'arrow') this.shots[i].active = false;
        }
        for (let i = 0; i < this.posts.length; i++) this.posts[i].live = false;
        for (let i = 0; i < this.crabPosts.length; i++) this.crabPosts[i].live = false;
        for (let i = 0; i < this.aggPosts.length; i++) this.aggPosts[i].live = false;
      } else {
        this.clear();
      }
    }

    clear(preserveUndead = false) {
      for (let i = 0; i < this.units.length; i++) {
        if (preserveUndead && this.units[i].active && isUndeadKind(this.units[i].kind)) continue;
        this.units[i].active = false;
        this.units[i].ragdoll = null;
        this.units[i].state = 'idle';
      }
      for (let i = 0; i < this.shots.length; i++) {
        if (preserveUndead && this.shots[i].active && this.shots[i].kind === 'arrow') continue;
        this.shots[i].active = false;
      }
      if (this._holder) {
        this._holder.heldEnemy = null;
        this._holder.grabHandLocal = null;
        this._holder = null;
      }
      this.held = null;
      this.posts = [];
      this.crabPosts = [];
      this.aggPosts = [];
      if (!preserveUndead) {
        this.undeadSpawnEnabled = false;
        this._city = null;
      }
    }

    _alloc(kind = 'soldier') {
      const limit = kind === 'aggregate' ? MAX_AGGREGATES : kind === 'crab' ? MAX_CRABS : isUndeadKind(kind) ? MAX_UNDEAD : MAX_SOLDIERS;
      const activeCount = isUndeadKind(kind) ? this._countUndeadActive() : this._countActive(kind);
      if (activeCount >= limit) return null;
      for (let i = 0; i < this.units.length; i++) {
        if (!this.units[i].active) return this.units[i];
      }
      return null;
    }

    _countUndeadActive() {
      let n = 0;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.active && u.state !== 'ragdoll' && isUndeadKind(u.kind)) n++;
      }
      return n;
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
      slot.life = kind === 'microOxygenBoss' ? 1.55 : kind === 'microOxygen' ? 1.15 : kind === 'arrow' ? 1.45 : 0.85;
    }

    _spawnUndeadPatrol(city, focusX, focusZ, count = 8, minDist = 20, maxDist = 52) {
      if (!city) return 0;
      const landDepth = city.depth - (city.bayDepth || 0) - 16;
      let anchor = null;
      for (let t = 0; t < 16; t++) {
        const ang = Math.random() * Math.PI * 2;
        const r = minDist + Math.random() * (maxDist - minDist);
        const cx = MathUtil.clamp(focusX + Math.cos(ang) * r, 10, city.width - 10);
        const cz = MathUtil.clamp(focusZ + Math.sin(ang) * r, 10, landDepth);
        const clear = city.resolveCircleCollision(cx, cz, 1.4);
        if (!city.findBuildingAtCircle(clear.x, clear.z, 2.0)) {
          anchor = clear;
          break;
        }
      }
      if (!anchor) anchor = { x: MathUtil.clamp(focusX + 24, 12, city.width - 12), z: MathUtil.clamp(focusZ + 18, 12, landDepth) };
      const kinds = ['deadite', 'deadite', 'skeleton', 'skeleton', 'deadite', 'archer', 'skeleton', 'deadite', 'archer'];
      let spawned = 0;
      for (let i = 0; i < count; i++) {
        const kind = kinds[i % kinds.length];
        const u = this._alloc(kind);
        if (!u) break;
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
        const rad = 1.4 + Math.random() * 4.8;
        const pos = city.resolveCircleCollision(anchor.x + Math.cos(ang) * rad, anchor.z + Math.sin(ang) * rad, 0.55);
        u.active = true;
        u.kind = kind;
        u.scale = 0.96 + Math.random() * 0.08;
        u.state = 'idle';
        u.x = pos.x;
        u.y = typeof city.getStreetGroundY === 'function' ? city.getStreetGroundY(pos.x, pos.z) : 0;
        u.z = pos.z;
        u.homeX = anchor.x;
        u.homeZ = anchor.z;
        u.vx = 0;
        u.vy = 0;
        u.vz = 0;
        u.yaw = Math.atan2(focusX - pos.x, focusZ - pos.z);
        u.maxHp = kind === 'deadite' ? 24 : 16;
        u.hp = u.maxHp;
        u.radius = 0.40;
        u.height = 1.78;
        u.speed = kind === 'deadite' ? 4.35 : kind === 'skeleton' ? 5.05 : 3.9;
        u.fireCooldown = 0.6 + Math.random() * 1.1;
        u.lungeTimer = 0;
        u.walkPhase = Math.random() * Math.PI * 2;
        u.hitFlash = 0;
        u.despawnTimer = 0;
        u.ragdoll = null;
        u.postId = -1;
        u.aggro = true;
        u.alerted = true;
        u.alertTimer = 18;
        this._pickPatrolTarget(u, city);
        spawned++;
      }
      return spawned;
    }

    _ensurePosts(city) {
      if (this._city === city && this.posts.length) return;
      this._city = city;
      this.posts = [];
      this.crabPosts = [];
      this.aggPosts = [];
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

      // Less-frequent boss-size Medium Destoroyah Aggregate Form roamers
      let aggId = 20000;
      let ax = 0;
      for (let x = 140; x < city.width - 90; x += AGGREGATE_POST_SPACING, ax++) {
        let az = 0;
        for (let z = 140; z < landDepth - 40; z += AGGREGATE_POST_SPACING, az++) {
          if (((ax * 5 + az * 11) % 3) !== 0) continue; // Rare (~1/3 grid cells at 340m spacing)
          const jx = x + ((aggId * 37) % 41) - 20;
          const jz = z + ((aggId * 53) % 41) - 20;
          const clear = city.resolveCircleCollision(jx, jz, 2.2);
          if (city.findBuildingAtCircle(clear.x, clear.z, 2.6)) continue;
          this.aggPosts.push({
            id: aggId,
            x: clear.x,
            z: clear.z,
            yaw: (aggId % 8) * (Math.PI * 0.25),
            live: false
          });
          aggId++;
        }
      }
      if (typeof city.getSpawnPoint === 'function') {
        const sp = city.getSpawnPoint();
        const nearBoss = city.resolveCircleCollision(sp.x - 32, sp.z - 46, 2.4);
        if (!city.findBuildingAtCircle(nearBoss.x, nearBoss.z, 2.6)) {
          this.aggPosts.push({ id: aggId, x: nearBoss.x, z: nearBoss.z, yaw: Math.PI * 0.25, live: false });
        }
      }
    }

    _spawnPost(post, city, kind = 'soldier') {
      if (post.live) return;
      const isAgg = kind === 'aggregate';
      const isCrab = kind === 'crab';
      const count = isAgg ? 1 : isCrab ? (2 + (post.id % 2)) : (1 + (post.id % 2));
      let spawned = 0;
      for (let k = 0; k < count; k++) {
        const u = this._alloc(kind);
        if (!u) break;
        const ox = k === 0 ? 0 : (isCrab ? (k - 0.5) * 1.65 : 1.3);
        const oz = k === 0 ? 0 : (isCrab ? (k % 2 === 0 ? -1.1 : 1.2) : 0.6);
        const clear = city.resolveCircleCollision(post.x + ox, post.z + oz, isAgg ? 2.0 : isCrab ? 0.55 : 0.45);
        u.active = true;
        u.kind = kind;
        u.scale = isAgg ? (0.96 + (post.id % 4) * 0.05) : isCrab ? (0.86 + ((post.id + k * 7) % 10) * 0.035) : 1;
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
        u.maxHp = isAgg ? 520 : isCrab ? 42 : 36;
        u.hp = u.maxHp;
        u.radius = isAgg ? 1.65 * u.scale : isCrab ? 0.52 * u.scale : 0.38;
        u.height = isAgg ? 6.6 * u.scale : isCrab ? 0.88 * u.scale : 1.78;
        u.speed = isAgg ? 4.6 : isCrab ? 5.2 : 3.4;
        u.fireCooldown = isAgg ? (1.2 + Math.random() * 0.8) : isCrab ? (0.9 + Math.random() * 1.2) : (0.4 + Math.random() * 0.6);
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

    findNearest(x, z, range, includeRagdoll = true, allowAggregate = true) {
      let best = null;
      let bestD = range;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.state === 'held') continue;
        if (!allowAggregate && u.kind === 'aggregate') continue;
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
      if (this.held === u) {
        this.held = null;
        if (this._holder) {
          this._holder.heldEnemy = null;
          this._holder.grabHandLocal = null;
          this._holder = null;
        }
      }
      u.state = 'ragdoll';
      u.hp = 0;
      u.vx = impulseX;
      u.vz = impulseZ;
      u.ragdoll = makeRagdoll(u);
      u.despawnTimer = DESPAWN_AFTER;
      const isAgg = u.kind === 'aggregate';
      const isCrab = u.kind === 'crab';
      const isUndead = isUndeadKind(u.kind);
      const isSkeleton = u.kind === 'skeleton' || u.kind === 'archer';
      if ((isAgg || isUndead) && world && world.city) {
        world.city.score += isAgg ? 150 : 12;
      }
      if (world && world.vfx) {
        if (isAgg) {
          if (typeof world.vfx.spawnExplosion === 'function') world.vfx.spawnExplosion(u.x, u.y + 3.2, u.z, 0.36);
          if (typeof world.vfx.spawnShockwave === 'function') world.vfx.spawnShockwave(u.x, u.y + 0.5, u.z, 8.5, 0.94, 0.16, 0.56, 0.42);
          if (typeof world.vfx.spawnFloatingText === 'function') world.vfx.spawnFloatingText(u.x, u.y + 8.5, u.z, '+150', '#f472b6');
        }
        world.vfx.spawnParticle({
          x: u.x, y: isAgg ? u.y + 3.0 : isCrab ? u.y + 0.48 : 1.1, z: u.z,
          vx: 0, vy: isAgg ? 3.8 : 1.5, vz: 0,
          size: isAgg ? 1.4 : isCrab ? 0.22 : 0.18, endSize: isAgg ? 3.6 : isCrab ? 0.56 : 0.42,
          r: (isCrab || isAgg) ? 0.92 : isSkeleton ? 0.90 : 0.72,
          g: (isCrab || isAgg) ? 0.16 : isSkeleton ? 0.88 : 0.12,
          b: (isCrab || isAgg) ? 0.52 : isSkeleton ? 0.78 : 0.1,
          a: 0.84,
          life: isAgg ? 0.45 : 0.30
        });
      }
      if ((isCrab || isAgg) && world && world.sfx && typeof world.sfx.playCrabChitter === 'function') {
        world.sfx.playCrabChitter(true);
      } else if (isUndead && world && world.sfx && typeof world.sfx.playUndeadDeath === 'function') {
        world.sfx.playUndeadDeath(isSkeleton);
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
      if ((u.kind === 'crab' || u.kind === 'aggregate') && world && world.sfx && typeof world.sfx.playCrabChitter === 'function') {
        world.sfx.playCrabChitter(true);
      }
      if (u.hp <= 0) {
        this.kill(u, world, impulseX, impulseZ);
        return true;
      }
      const knockScale = u.kind === 'aggregate' ? 0.08 : 0.35;
      u.vx += impulseX * knockScale;
      u.vz += impulseZ * knockScale;
      return false;
    }

    killAggregatesInRadius3D(ox, oy, oz, radius, verticalReach, world) {
      let hits = 0;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.kind !== 'aggregate' || u.state === 'ragdoll') continue;
        if (Math.abs(u.y - oy) > verticalReach + 14) continue;
        const d = MathUtil.dist2D(ox, oz, u.x, u.z);
        if (d <= radius + u.radius + 8) {
          const inv = d || 1;
          this.kill(u, world, ((u.x - ox) / inv) * 28, ((u.z - oz) / inv) * 28);
          hits++;
        }
      }
      return hits;
    }

    killAggregatesInCone3D(ox, oy, oz, yaw, halfConeRad, range, verticalReach, world) {
      let hits = 0;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.kind !== 'aggregate' || u.state === 'ragdoll') continue;
        if (Math.abs(u.y - oy) > verticalReach + 14) continue;
        const d = MathUtil.dist2D(ox, oz, u.x, u.z);
        if (d > range + u.radius + 8) continue;
        if (d <= 28 || MathUtil.angleDiff(yaw, Math.atan2(u.x - ox, u.z - oz)) <= halfConeRad + 0.24) {
          const inv = d || 1;
          this.kill(u, world, ((u.x - ox) / inv) * 32, ((u.z - oz) / inv) * 32);
          hits++;
        }
      }
      return hits;
    }

    killAggregatesInBeam3D(ax, ay, az, bx, by, bz, radius, world) {
      let hits = 0;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.kind !== 'aggregate' || u.state === 'ragdoll') continue;
        const d = MathUtil.pointToSegmentDist3D(u.x, u.y + u.height * 0.5, u.z, ax, ay, az, bx, by, bz);
        if (d <= radius + u.radius + 14) {
          this.kill(u, world, (Math.random() - 0.5) * 36, (Math.random() - 0.5) * 36);
          hits++;
        }
      }
      return hits;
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
        const cy = u.y + (u.kind === 'aggregate' ? Math.min(2.0, u.height * 0.35) : u.kind === 'crab' ? 0.44 * (u.scale || 1) : 0.9);
        const dy = cy - y;
        const effRad = radius + (u.kind === 'aggregate' ? u.radius * 0.8 : 0);
        if (dx * dx + dz * dz + dy * dy > effRad * effRad) continue;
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
        if (u.kind === 'aggregate') {
          const baseRad = (1.65 * (u.scale || 1)) + (u.state === 'ragdoll' ? 0.25 : 0);
          const heights = [0.24, 0.54, 0.84];
          for (let k = 0; k < heights.length; k++) {
            const targetY = u.y + u.height * heights[k];
            const cx = u.x - ox;
            const cy = targetY - oy;
            const cz = u.z - oz;
            const t = cx * dx + cy * dy + cz * dz;
            if (t < 0.2 || t > bestT) continue;
            const px = ox + dx * t;
            const py = oy + dy * t;
            const pz = oz + dz * t;
            if (Math.hypot(px - u.x, py - targetY, pz - u.z) <= baseRad) {
              best = u;
              bestT = t;
            }
          }
          continue;
        }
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

    _defaultGrabHandLocal(player) {
      if (player.id === 'hulk') return { fwd: 0.90, lat: 0.56, up: 2.22 };
      if (player.id === 'ironmonger') return { fwd: 0.90, lat: 0.52, up: 2.40 };
      return { fwd: 0.54, lat: 0.30, up: 1.72 };
    }

    _syncHeldPosition(player, time = 0) {
      const u = this.held;
      if (!u || !player) return;
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      const gh = player.grabHandLocal || this._defaultGrabHandLocal(player);
      const dangle = Math.sin(time * 8.5) * 0.02;
      const handX = player.x + sinY * gh.fwd + cosY * gh.lat;
      const handY = player.y + gh.up + dangle;
      const handZ = player.z + cosY * gh.fwd - sinY * gh.lat;
      const gripHeight = u.kind === 'crab' ? 0.45 * (u.scale || 1) : 1.24;
      u.x = handX + sinY * 0.06;
      u.y = handY - gripHeight;
      u.z = handZ + cosY * 0.06;
      u.yaw = player.yaw + Math.PI * 0.85;
      u.vx = 0;
      u.vz = 0;
    }

    tryGrab(player, world) {
      if (!player.canGrab || !player.canGrab()) return false;
      if (this.held) {
        this.throwHeld(player, world);
        return true;
      }
      const target = this.findNearest(player.x, player.z, player.def.stats.grabRange ?? 2.3, true, false);
      if (!target) return false;
      target.state = 'held';
      target.ragdoll = null;
      this.held = target;
      this._holder = player;
      player.heldEnemy = target;
      player.grabArmSide = 1;
      player.grabHandLocal = this._defaultGrabHandLocal(player);
      this._syncHeldPosition(player, (world && world.time) || player.simTime || 0);
      this._alertSquad(target);
      if (world && world.sfx && typeof world.sfx.playPunch === 'function') world.sfx.playPunch(false);
      return true;
    }

    throwHeld(player, world) {
      const u = this.held;
      if (!u) return;
      this._syncHeldPosition(player, (world && world.time) || player.simTime || 0);
      const throwSpeed = player.def.stats.throwSpeed ?? 16;
      const yaw = player.yaw;
      u.state = 'thrown';
      u.x += Math.sin(yaw) * 0.25;
      u.y += u.kind === 'crab' ? 0.25 : 0.72;
      u.z += Math.cos(yaw) * 0.25;
      u.vx = Math.sin(yaw) * throwSpeed + player.vx * 0.4;
      u.vy = 5.4;
      u.vz = Math.cos(yaw) * throwSpeed + player.vz * 0.4;
      this.held = null;
      this._holder = null;
      player.heldEnemy = null;
      player.grabHandLocal = null;
      player.clawTimer = 0.34;
      player.clawDuration = 0.34;
      player.clawSide = player.grabArmSide || 1;
      player.clawKind = 'throwHeld';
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
      for (let i = 0; i < this.aggPosts.length; i++) {
        const post = this.aggPosts[i];
        const dist = Math.hypot(post.x - player.x, post.z - player.z);
        if (!post.live && dist <= AGGREGATE_RENDER_RANGE) this._spawnPost(post, city, 'aggregate');
        else if (post.live && dist >= AGGREGATE_RENDER_RANGE + 48) this._despawnPost(post);
      }

      if (this.undeadSpawnEnabled) {
        this.undeadPatrolCooldown = Math.max(0, (this.undeadPatrolCooldown || 0) - dt);
        const curUndead = this._countUndeadActive();
        if (curUndead < 14) {
          // Initial multi-pack horde flood within Ash's render range
          this._spawnUndeadPatrol(city, player.x, player.z, 8, 22, 46);
          this._spawnUndeadPatrol(city, player.x, player.z, 8, 26, 52);
          this._spawnUndeadPatrol(city, player.x, player.z, 7, 28, 56);
          this.undeadPatrolCooldown = 3.2;
        } else if (curUndead < 36 && this.undeadPatrolCooldown <= 0) {
          this._spawnUndeadPatrol(city, player.x, player.z, 8, 24, 54);
          this.undeadPatrolCooldown = 3.4;
        }
      }

      if (player && player.drivingCar) {
        if (!this._carShoutDone) {
          this._carShoutDelay = Math.max(0, (this._carShoutDelay ?? 0.55) - dt);
          const carSpeed = Math.hypot(player.vx || 0, player.vz || 0);
          if (this._carShoutDelay <= 0 && (carSpeed > 1.2 || this._carShoutDelay === 0)) {
            let nearest = null;
            let bestD = 58;
            for (let i = 0; i < this.units.length; i++) {
              const u = this.units[i];
              if (!u.active || u.state === 'ragdoll') continue;
              if (u.kind !== 'skeleton' && u.kind !== 'archer') continue;
              const d = Math.hypot(u.x - player.x, u.z - player.z);
              if (d <= bestD) {
                bestD = d;
                nearest = u;
              }
            }
            if (nearest) {
              nearest.lungeTimer = 0.36;
              nearest.yaw = Math.atan2(player.x - nearest.x, player.z - nearest.z);
              if (world && world.sfx && typeof world.sfx.playSkeletonCarShout === 'function') {
                world.sfx.playSkeletonCarShout();
              }
              if (world && world.vfx && typeof world.vfx.spawnFloatingText === 'function') {
                world.vfx.spawnFloatingText(nearest.x, nearest.y + 2.2, nearest.z, 'Get the guy in the car!', '#fde68a', 1.32, 1.55);
              }
              this._carShoutDone = true;
            }
          }
        }
      } else {
        this._carShoutDone = false;
        this._carShoutDelay = 0.55;
      }

      if (this.held) {
        if (!this.held.active || this.held.state !== 'held') {
          this.held = null;
          if (player) { player.heldEnemy = null; player.grabHandLocal = null; }
          this._holder = null;
        } else {
          this._syncHeldPosition(player, (world && world.time) || player.simTime || 0);
          this.held.walkPhase += dt * 11;
        }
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
        if (this.undeadSpawnEnabled && isUndeadKind(u.kind) && dist > DESPAWN_RANGE + 6) {
          u.active = false;
          u.ragdoll = null;
          continue;
        }
        const aggroDist = u.kind === 'aggregate' ? AGGREGATE_AGGRO_RANGE : isUndeadKind(u.kind) ? 58 : AGGRO_RANGE;
        if (u.alertTimer > 0) u.alertTimer = Math.max(0, u.alertTimer - dt);
        else u.alerted = false;
        u.aggro = isUndeadKind(u.kind) ? (dist <= aggroDist) : (u.alerted || dist <= aggroDist);

        if (u.aggro) {
          u.yaw = Math.atan2(dx, dz);
          if (u.kind === 'deadite' || u.kind === 'skeleton' || u.kind === 'archer') {
            const stopDist = u.kind === 'archer' ? 14.5 : 1.75;
            if (dist > stopDist) {
              const weave = Math.sin(u.walkPhase * 0.45 + i * 0.7) * 0.28;
              const inv = 1 / dist;
              const dirX = dx * inv;
              const dirZ = dz * inv;
              const spd = u.speed || 4.4;
              u.vx = (dirX - dirZ * weave) * spd;
              u.vz = (dirZ + dirX * weave) * spd;
              u.x += u.vx * dt;
              u.z += u.vz * dt;
              u.walkPhase += dt * (u.kind === 'skeleton' ? 12.5 : 9.5);
            } else {
              u.vx = MathUtil.lerp(u.vx, 0, Math.min(1, dt * 10));
              u.vz = MathUtil.lerp(u.vz, 0, Math.min(1, dt * 10));
              u.walkPhase += dt * 4.5;
            }
          } else if (u.kind === 'aggregate') {
            if (dist > 3.6) {
              const sway = Math.sin(u.walkPhase * 0.4) * 0.24;
              const inv = 1 / dist;
              const dirX = dx * inv;
              const dirZ = dz * inv;
              const spd = u.speed || 4.6;
              u.vx = (dirX - dirZ * sway) * spd;
              u.vz = (dirZ + dirX * sway) * spd;
              u.x += u.vx * dt;
              u.z += u.vz * dt;
              u.walkPhase += dt * 7.8;
            } else {
              u.vx = MathUtil.lerp(u.vx, 0, Math.min(1, dt * 10));
              u.vz = MathUtil.lerp(u.vz, 0, Math.min(1, dt * 10));
              u.walkPhase += dt * 4.5;
            }
          } else if (u.kind === 'crab') {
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
              const pSpd = u.kind === 'aggregate' ? 2.3 : u.kind === 'crab' ? 2.65 : PATROL_SPEED;
              u.vx = pdx * inv * pSpd;
              u.vz = pdz * inv * pSpd;
              u.yaw = Math.atan2(pdx, pdz);
              u.walkPhase += dt * (u.kind === 'aggregate' ? 5.2 : u.kind === 'crab' ? 13.5 : 7.2);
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

        const fireRange = isUndeadKind(u.kind) ? 34 : (u.alerted ? ALERT_FIRE_RANGE : aggroDist);
        if (u.aggro && dist <= fireRange) {
          u.fireCooldown -= dt;
          if (u.kind === 'archer') {
            if (u.fireCooldown <= 0 && player.hp > 0 && dist <= 32) {
              u.lungeTimer = 0.24;
              u.fireCooldown = 1.65 + Math.random() * 0.9;
              const sinY = Math.sin(u.yaw);
              const cosY = Math.cos(u.yaw);
              const muzzleX = u.x + sinY * 0.65;
              const muzzleY = u.y + 1.28;
              const muzzleZ = u.z + cosY * 0.65;
              const aimY = player.y + 1.15;
              const spd = 29;
              const inv = 1 / dist;
              this._spawnShot(muzzleX, muzzleY, muzzleZ, dx * inv * spd, (aimY - muzzleY) * inv * spd + 0.4, dz * inv * spd, 'arrow');
              if (world.sfx && typeof world.sfx.playArrowTwang === 'function') world.sfx.playArrowTwang();
            }
          } else if (u.kind === 'deadite' || u.kind === 'skeleton') {
            if (u.fireCooldown <= 0 && player.hp > 0 && dist <= 2.35 && Math.abs((player.y + 0.8) - (u.y + 0.8)) < 2.2) {
              u.lungeTimer = 0.26;
              u.fireCooldown = 1.05 + Math.random() * 0.45;
              if (typeof player.applyDamage === 'function') player.applyDamage(u.kind === 'deadite' ? 4 : 3, world);
            }
          } else if (u.kind === 'aggregate') {
            if (u.fireCooldown <= 0 && player.hp > 0) {
              const playerHeightDiff = Math.abs((player.y + 0.9) - (u.y + 2.6));
              if (dist <= 4.3 && playerHeightDiff < 4.5) {
                u.lungeTimer = 0.36;
                u.fireCooldown = 1.25 + Math.random() * 0.45;
                if (typeof player.applyDamage === 'function') player.applyDamage(12, world);
                if (world.vfx) world.vfx.addShake(0.85, 0.14);
                if (world.sfx && typeof world.sfx.playCrabChitter === 'function') world.sfx.playCrabChitter(true);
              } else if (dist <= 32) {
                u.lungeTimer = 0.28;
                u.fireCooldown = 2.0 + Math.random() * 0.9;
                const sinY = Math.sin(u.yaw);
                const cosY = Math.cos(u.yaw);
                const s = u.scale || 1;
                const muzzleX = u.x + sinY * (1.5 * s);
                const muzzleY = u.y + 3.2 * s;
                const muzzleZ = u.z + cosY * (1.5 * s);
                const aimY = player.y + 1.05;
                const spd = 28;
                const inv = 1 / dist;
                this._spawnShot(muzzleX, muzzleY, muzzleZ, dx * inv * spd, (aimY - muzzleY) * inv * spd, dz * inv * spd, 'microOxygenBoss');
                if (world.sfx && typeof world.sfx.playMicroOxygenSpit === 'function') world.sfx.playMicroOxygenSpit();
              }
            }
          } else if (u.kind === 'crab') {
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
        const hitRad = s.kind === 'microOxygenBoss' ? 0.62 : s.kind === 'arrow' ? 0.48 : 0.42;
        if (pdx * pdx + pdz * pdz < hitRad * hitRad && Math.abs(pdy) < (s.kind === 'microOxygenBoss' ? 1.35 : 1.05)) {
          s.active = false;
          if (typeof player.applyDamage === 'function') player.applyDamage(s.kind === 'microOxygenBoss' ? 10 : 4, world);
        }
      }
    }

    updateAggregatesOnly(dt, kaiju, world) {
      const city = world.city;
      this._ensurePosts(city);
      for (let i = 0; i < this.aggPosts.length; i++) {
        const post = this.aggPosts[i];
        const dist = Math.hypot(post.x - kaiju.x, post.z - kaiju.z);
        if (!post.live && dist <= AGGREGATE_KAIJU_RANGE) this._spawnPost(post, city, 'aggregate');
        else if (post.live && dist >= AGGREGATE_KAIJU_RANGE + 90) this._despawnPost(post);
      }

      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        const isUndead = isUndeadKind(u.kind);
        if (!u.active || (u.kind !== 'aggregate' && !isUndead)) continue;
        if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
        if (u.lungeTimer > 0) u.lungeTimer = Math.max(0, u.lungeTimer - dt);

        if (u.state === 'ragdoll') {
          u.despawnTimer -= dt;
          if (u.ragdoll) {
            for (let p = 0; p < u.ragdoll.length; p++) {
              const part = u.ragdoll[p];
              part.vy -= 26 * dt;
              part.x += part.vx * dt;
              part.y += part.vy * dt;
              part.z += part.vz * dt;
              part.pitch += part.vx * dt * 0.6;
              part.roll += part.vz * dt * 0.6;
              if (part.y < part.sy * 0.5) {
                part.y = part.sy * 0.5;
                part.vy *= -0.25;
                part.vx *= 0.72;
                part.vz *= 0.72;
              }
            }
          }
          if (u.despawnTimer <= 0) {
            u.active = false;
            u.ragdoll = null;
          }
          continue;
        }

        const dx = kaiju.x - u.x;
        const dz = kaiju.z - u.z;
        const dist = Math.hypot(dx, dz) || 1;
        if (isUndead) {
          if (dist < (kaiju.radius || 7) + 2.2) {
            const inv = 1 / dist;
            this.kill(u, world, -dx * inv * 16, -dz * inv * 16);
            continue;
          }
          u.yaw = Math.atan2(dx, dz);
          const stopD = u.kind === 'archer' ? 28 : 6;
          if (dist <= 165 && dist > stopD) {
            const inv = 1 / dist;
            const spd = u.speed || 4.4;
            u.vx = dx * inv * spd;
            u.vz = dz * inv * spd;
            u.x += u.vx * dt;
            u.z += u.vz * dt;
            u.walkPhase += dt * (u.kind === 'skeleton' ? 11.5 : 8.5);
          } else if (u.kind === 'archer' && dist <= 46) {
            u.fireCooldown -= dt;
            if (u.fireCooldown <= 0) {
              u.fireCooldown = 1.9 + Math.random() * 0.9;
              const spd = 29;
              const inv = 1 / dist;
              this._spawnShot(u.x, u.y + 1.28, u.z, dx * inv * spd, (kaiju.y + 8 - u.y) * inv * spd, dz * inv * spd, 'arrow');
            }
          }
          const clear = city.resolveCircleCollision(u.x, u.z, u.radius);
          u.x = clear.x;
          u.z = clear.z;
          if (typeof city.getStreetGroundY === 'function') u.y = city.getStreetGroundY(u.x, u.z);
          continue;
        }
        if (dist <= 165) {
          u.yaw = Math.atan2(dx, dz);
          if (dist > 38) {
            const inv = 1 / dist;
            const spd = (u.speed || 4.6) * 2.2;
            u.vx = dx * inv * spd;
            u.vz = dz * inv * spd;
            u.x += u.vx * dt;
            u.z += u.vz * dt;
            u.walkPhase += dt * 7.8;
          }
        } else {
          if (u.patrolWait > 0) {
            u.patrolWait -= dt;
          } else {
            const pdx = u.patrolTx - u.x;
            const pdz = u.patrolTz - u.z;
            const pdist = Math.hypot(pdx, pdz);
            if (pdist < 0.8) {
              u.patrolWait = 0.4 + Math.random() * 0.8;
              this._pickPatrolTarget(u, city);
            } else {
              const inv = 1 / (pdist || 1);
              u.vx = pdx * inv * 3.0;
              u.vz = pdz * inv * 3.0;
              u.x += u.vx * dt;
              u.z += u.vz * dt;
              u.yaw = Math.atan2(pdx, pdz);
              u.walkPhase += dt * 5.2;
            }
          }
        }
        const clear = city.resolveCircleCollision(u.x, u.z, u.radius);
        u.x = clear.x;
        u.z = clear.z;
        if (typeof city.getStreetGroundY === 'function') u.y = city.getStreetGroundY(u.x, u.z);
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

    _renderDestoroyahAggregate3D(renderer, u, time) {
      // 1995 Godzilla vs. Destoroyah Aggregate Form (wingless multi-limbed crustacean horror with spider-neck scythes, circular chest orifice & extendable inner jaw)
      const s = u.scale || 1;
      const f = u.hitFlash > 0 ? 0.42 : 0;
      const shellR = Math.min(1, 0.37 + f), shellG = Math.min(1, 0.042 + f * 0.2), shellB = Math.min(1, 0.082 + f * 0.2);
      const darkR = Math.min(1, 0.14 + f * 0.2), darkG = Math.min(1, 0.024 + f * 0.1), darkB = 0.045;
      const ridgeR = Math.min(1, 0.54 + f * 0.3), ridgeG = 0.075, ridgeB = 0.115;
      const ventR = 0.96, ventG = 0.22, ventB = 0.64;
      const hornR = 0.96, hornG = 0.78, hornB = 0.22;
      const yaw = u.yaw;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const strideBob = Math.sin(u.walkPhase * 2) * 0.14 * s;
      const lunge = u.lungeTimer > 0 ? Math.sin((u.lungeTimer / 0.36) * Math.PI) : 0;
      const torsoPitch = 0.12 + lunge * 0.28;

      const pt = (lx, ly, lz) => ({
        x: u.x + cosY * (lx * s) + sinY * (lz * s),
        y: u.y + ly * s + strideBob,
        z: u.z - sinY * (lx * s) + cosY * (lz * s)
      });

      // 1. Clustered Lower Crustacean Skirt Legs (concealed under layered hip armor plates per 1995 suit design)
      for (let pair = 0; pair < 4; pair++) {
        const lzBase = 0.55 - pair * 0.46;
        const spreadZ = (1.5 - pair) * 0.28;
        for (const side of [-1, 1]) {
          const ph = u.walkPhase + pair * 1.55 + (side > 0 ? Math.PI : 0);
          const lift = Math.max(0, Math.sin(ph)) * 0.36;
          const stepF = Math.cos(ph) * 0.36;
          const root = pt(side * 0.92, 1.85, lzBase);
          const knee = pt(side * 1.62, 1.45 + lift, lzBase + spreadZ + stepF * 0.5);
          const foot = pt(side * 1.88, 0.06 + lift * 0.45, lzBase + spreadZ * 1.25 + stepF);
          const ux = knee.x - root.x, uy = knee.y - root.y, uz = knee.z - root.z;
          renderer.pushCylinder((root.x + knee.x) * 0.5, (root.y + knee.y) * 0.5, (root.z + knee.z) * 0.5, Math.atan2(ux, uz), Math.atan2(Math.hypot(ux, uz), uy), 0, 0.24 * s, Math.hypot(ux, uy, uz), 0.24 * s, ridgeR, ridgeG, ridgeB, 1, 0);
          const tx = foot.x - knee.x, ty = foot.y - knee.y, tz = foot.z - knee.z;
          renderer.pushCylinder((knee.x + foot.x) * 0.5, (knee.y + foot.y) * 0.5, (knee.z + foot.z) * 0.5, Math.atan2(tx, tz), Math.atan2(Math.hypot(tx, tz), ty), 0, 0.17 * s, Math.hypot(tx, ty, tz), 0.17 * s, darkR, darkG, darkB, 1, 0);
        }
      }

      // 2. Heavy Multi-Plated Lower Carapace Skirt & Armored Crustacean Thorax
      const lowerShell = pt(0, 2.05, -0.05);
      renderer.pushHiSphere(lowerShell.x, lowerShell.y, lowerShell.z, 2.65 * s, 1.85 * s, 2.95 * s, shellR, shellG, shellB, 1, 0, yaw, torsoPitch * 0.5, 0);
      const skirtRim = pt(0, 1.38, 0.02);
      renderer.pushCylinder(skirtRim.x, skirtRim.y, skirtRim.z, yaw, torsoPitch * 0.3, 0, 2.75 * s, 0.65 * s, 2.95 * s, darkR, darkG, darkB, 1, 0);

      const upperTorax = pt(0, 3.55, 0.25);
      renderer.pushHiSphere(upperTorax.x, upperTorax.y, upperTorax.z, 2.35 * s, 2.15 * s, 2.35 * s, shellR, shellG, shellB, 1, 0, yaw, torsoPitch, 0);
      for (const side of [-1, 1]) {
        // Layered pectoral & shoulder armor plates
        const pec = pt(side * 0.85, 3.85, 0.92);
        renderer.pushHiSphere(pec.x, pec.y, pec.z, 1.25 * s, 1.15 * s, 1.10 * s, ridgeR, ridgeG, ridgeB, 1, 0, yaw - side * 0.2, torsoPitch, 0);
        const pauldron = pt(side * 1.48, 4.32, 0.30);
        renderer.pushBox(pauldron.x, pauldron.y, pauldron.z, 0.82 * s, 0.56 * s, 1.32 * s, darkR, darkG, darkB, 1, 0, yaw - side * 0.3, -0.2, side * 0.32);
      }

      // 5 Serrated Dorsal Chitin Spines down the armored back (NO wings!)
      for (let sp = 0; sp < 5; sp++) {
        const dorsal = pt(0, 4.75 - sp * 0.45, -0.68 - sp * 0.32);
        renderer.pushBox(dorsal.x, dorsal.y, dorsal.z, (0.34 - sp * 0.03) * s, (0.95 - sp * 0.08) * s, 0.44 * s, ridgeR, ridgeG, ridgeB, 1, 0, yaw, -0.58, 0);
      }

      // 3. Distinctive Circular Chest Micro-Oxygen Orifice / Vent (glows brighter before spit!)
      const ventPulse = 0.65 + 0.35 * Math.sin(time * 5.2) + lunge * 0.85;
      const ventRim = pt(0, 3.05, 1.22);
      renderer.pushCylinder(ventRim.x, ventRim.y, ventRim.z, yaw, Math.PI * 0.5 + 0.08, 0, 0.58 * s, 0.22 * s, 0.58 * s, darkR, darkG, darkB, 1, 0);
      const ventCore = pt(0, 3.05, 1.28);
      renderer.pushSphere(ventCore.x, ventCore.y, ventCore.z, 0.38 * s, 0.38 * s, 0.24 * s, ventR, ventG, ventB, 1, 1.15 * ventPulse);
      if (renderer.pushGlowSphere) {
        renderer.pushGlowSphere(ventCore.x, ventCore.y, ventCore.z, 0.64 * s, 0.64 * s, 0.42 * s, ventR, ventG, ventB, 0.46, 2.2);
      }

      // 4. 4 Long Signature Spider-Like Shoulder / Neck Scythe Appendages (defining movie Aggregate silhouette!)
      for (const side of [-1, 1]) {
        for (let row = 0; row < 2; row++) {
          const swing = Math.sin(u.walkPhase + side * 0.9 + row * 1.4) * 0.16 + lunge * 0.38;
          const root = pt(side * (1.05 + row * 0.18), 4.55 - row * 0.65, 0.38 - row * 0.16);
          const joint = pt(side * (2.35 + row * 0.32), 5.35 - row * 0.72 + swing * 0.4, 0.75 + lunge * 0.35);
          const bladeTip = pt(side * (1.85 + row * 0.22), 3.65 - row * 0.55 + lunge * 0.6, 2.45 + lunge * 0.65);
          const ux = joint.x - root.x, uy = joint.y - root.y, uz = joint.z - root.z;
          renderer.pushCylinder((root.x + joint.x) * 0.5, (root.y + joint.y) * 0.5, (root.z + joint.z) * 0.5, Math.atan2(ux, uz), Math.atan2(Math.hypot(ux, uz), uy), 0, 0.17 * s, Math.hypot(ux, uy, uz), 0.17 * s, ridgeR, ridgeG, ridgeB, 1, 0);
          const bx = bladeTip.x - joint.x, by = bladeTip.y - joint.y, bz = bladeTip.z - joint.z;
          renderer.pushCylinder((joint.x + bladeTip.x) * 0.5, (joint.y + bladeTip.y) * 0.5, (joint.z + bladeTip.z) * 0.5, Math.atan2(bx, bz), Math.atan2(Math.hypot(bx, bz), by), 0, 0.13 * s, Math.hypot(bx, by, bz), 0.13 * s, darkR, darkG, darkB, 1, 0);
          renderer.pushBox(bladeTip.x, bladeTip.y, bladeTip.z, 0.12 * s, 0.18 * s, 0.68 * s, darkR, darkG, darkB, 1, 0, yaw - side * 0.32, 0.42, 0);
        }
      }

      // 5. Articulated Front Arms Tipped with Heavy Crab-Like Pincer Claws
      for (const side of [-1, 1]) {
        const reach = lunge * 0.55 + Math.sin(u.walkPhase + side) * 0.14;
        const sh = pt(side * 1.32, 3.82, 0.65);
        const elbow = pt(side * 1.78, 3.22 + reach * 0.35, 1.38 + lunge * 0.4);
        const wrist = pt(side * (1.28 - lunge * 0.32), 2.85 + reach * 0.45, 2.28 + lunge * 0.65);
        const ux = elbow.x - sh.x, uy = elbow.y - sh.y, uz = elbow.z - sh.z;
        renderer.pushCylinder((sh.x + elbow.x) * 0.5, (sh.y + elbow.y) * 0.5, (sh.z + elbow.z) * 0.5, Math.atan2(ux, uz), Math.atan2(Math.hypot(ux, uz), uy), 0, 0.25 * s, Math.hypot(ux, uy, uz), 0.25 * s, shellR, shellG, shellB, 1, 0);
        const fx = wrist.x - elbow.x, fy = wrist.y - elbow.y, fz = wrist.z - elbow.z;
        renderer.pushCylinder((elbow.x + wrist.x) * 0.5, (elbow.y + wrist.y) * 0.5, (elbow.z + wrist.z) * 0.5, Math.atan2(fx, fz), Math.atan2(Math.hypot(fx, fz), fy), 0, 0.22 * s, Math.hypot(fx, fy, fz), 0.22 * s, ridgeR, ridgeG, ridgeB, 1, 0);
        // Twin pincer claw jaws
        const snap = 0.16 + Math.sin(time * 6 + side) * 0.05 + lunge * 0.28;
        const pincerTop = pt(side * (1.22 - lunge * 0.32), 2.98 + snap * 0.4, 2.72 + lunge * 0.72);
        const pincerBot = pt(side * (1.22 - lunge * 0.32), 2.68 - snap * 0.2, 2.66 + lunge * 0.72);
        renderer.pushBox(pincerTop.x, pincerTop.y, pincerTop.z, 0.26 * s, 0.22 * s, 0.76 * s, darkR, darkG, darkB, 1, 0, yaw - side * 0.22, -snap, 0);
        renderer.pushBox(pincerBot.x, pincerBot.y, pincerBot.z, 0.20 * s, 0.16 * s, 0.62 * s, ridgeR, ridgeG, ridgeB, 1, 0, yaw - side * 0.22, snap * 0.8, 0);
      }

      // 6. Thick Hunched Neck, Demonic Jagged-Frilled Head, Crescent Horn & Extendable Inner Jaw
      const neck = pt(0, 4.92, 0.78);
      renderer.pushCylinder(neck.x, neck.y, neck.z, yaw, 0.44 + lunge * 0.18, 0, 0.78 * s, 1.35 * s, 0.82 * s, shellR, shellG, shellB, 1, 0);
      const head = pt(0, 5.65, 1.24 + lunge * 0.22);
      renderer.pushHiSphere(head.x, head.y, head.z, 1.48 * s, 1.05 * s, 1.65 * s, shellR, shellG, shellB, 1, 0, yaw, torsoPitch + 0.12, 0);
      // Golden-amber forehead slicer horn
      const hornBase = pt(0, 6.26, 1.68 + lunge * 0.22);
      renderer.pushBox(hornBase.x, hornBase.y, hornBase.z, 0.18 * s, 0.78 * s, 0.52 * s, hornR, hornG, hornB, 1, 0.55, yaw, 0.58, 0);
      for (const side of [-1, 1]) {
        // Prominent jagged flaring devil cheek/crown frills
        const frill1 = pt(side * 0.88, 5.95, 1.02);
        renderer.pushBox(frill1.x, frill1.y, frill1.z, 0.96 * s, 0.24 * s, 1.28 * s, ridgeR, ridgeG, ridgeB, 1, 0, yaw - side * 0.58, -0.28, side * 0.34);
        const frill2 = pt(side * 1.38, 6.32, 0.52);
        renderer.pushBox(frill2.x, frill2.y, frill2.z, 0.56 * s, 0.18 * s, 0.88 * s, darkR, darkG, darkB, 1, 0, yaw - side * 0.68, -0.36, side * 0.28);
        // Menacing golden eyes under dark brow
        const eye1 = pt(side * 0.32, 5.66, 1.98 + lunge * 0.22);
        const eye2 = pt(side * 0.56, 5.60, 1.82 + lunge * 0.22);
        renderer.pushSphere(eye1.x, eye1.y, eye1.z, 0.18 * s, 0.12 * s, 0.16 * s, 1.0, 0.86, 0.18, 1, 2.4);
        renderer.pushSphere(eye2.x, eye2.y, eye2.z, 0.14 * s, 0.10 * s, 0.14 * s, 1.0, 0.62, 0.12, 1, 1.9);
        // Outer crustacean mandibles
        const mand = pt(side * (0.44 + lunge * 0.16), 5.18, 2.04 + lunge * 0.22);
        renderer.pushBox(mand.x, mand.y, mand.z, 0.24 * s, 0.24 * s, 0.72 * s, darkR, darkG, darkB, 1, 0, yaw - side * (0.34 + lunge * 0.26), 0.16, 0);
      }

      // Extendable Xenomorph-style Pharyngeal Inner Jaw (shoots forward during bite/spit!)
      const jawZ = 1.92 + lunge * 1.15;
      const jawStem = pt(0, 5.22, jawZ * 0.92);
      renderer.pushCylinder(jawStem.x, jawStem.y, jawStem.z, yaw, Math.PI * 0.5 + 0.06, 0, 0.16 * s, (0.75 + lunge * 0.95) * s, 0.16 * s, 0.86, 0.18, 0.42, 1, 0.55);
      const jawHead = pt(0, 5.22, jawZ + 0.26);
      renderer.pushSphere(jawHead.x, jawHead.y, jawHead.z, 0.30 * s, 0.26 * s, 0.38 * s, 1.0, 0.30, 0.66, 1, 1.05 + lunge);

      // 7. Long Segmented Whip Tail Tipped with Sharp Twin Pincer Barb
      for (let t = 0; t < 6; t++) {
        const swayX = Math.sin(time * 4.2 + t * 0.65) * (0.14 + t * 0.08);
        const tp = pt(swayX, 1.65 + t * 0.26, -1.65 - t * 0.56);
        const tw = (0.72 - t * 0.085) * s;
        renderer.pushCylinder(tp.x, tp.y, tp.z, yaw, 1.18 - t * 0.12, 0, tw * 0.55, 0.68 * s, tw * 0.55, t % 2 === 0 ? shellR : darkR, shellG, shellB, 1, 0);
      }
      const tailEnd = pt(Math.sin(time * 4.2 + 3.4) * 0.54, 3.02, -4.65);
      for (const side of [-1, 1]) {
        renderer.pushBox(tailEnd.x + cosY * side * 0.18 * s, tailEnd.y, tailEnd.z - sinY * side * 0.18 * s, 0.16 * s, 0.22 * s, 0.62 * s, darkR, darkG, darkB, 1, 0, yaw + side * 0.34, -0.45, 0);
      }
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

    _renderDeadite3D(renderer, u, time) {
      const f = u.hitFlash > 0 ? 0.45 : 0;
      const yaw = u.yaw;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const y = u.y;
      const stride = Math.sin(u.walkPhase) * 0.24;
      const lunge = u.lungeTimer > 0 ? Math.sin((u.lungeTimer / 0.26) * Math.PI) : 0;
      const skinR = Math.min(1, 0.42 + f), skinG = Math.min(1, 0.49 + f * 0.3), skinB = Math.min(1, 0.36 + f * 0.2);
      const ragR = Math.min(1, 0.22 + f * 0.3), ragG = 0.24, ragB = 0.20;
      const swayRoll = Math.sin(u.walkPhase * 0.5) * 0.14;
      // Slumped zombie torso & torn grime vest
      renderer.pushBox(u.x, y + 1.00, u.z, 0.34, 0.48, 0.20, ragR, ragG, ragB, 1, 0, yaw, 0.22, swayRoll);
      renderer.pushBox(u.x + sinY * 0.08, y + 1.06, u.z + cosY * 0.08, 0.18, 0.22, 0.08, 0.48, 0.07, 0.07, 1, 0, yaw);
      // Pale rotting skull-ish head & glowing possessed yellow eyes
      renderer.pushHiSphere(u.x + sinY * 0.08, y + 1.46, u.z + cosY * 0.08, 0.20, 0.22, 0.20, skinR, skinG, skinB, 1, 0, yaw, 0.15, swayRoll);
      renderer.pushSphere(u.x + sinY * 0.16 + cosY * 0.05, y + 1.48, u.z + cosY * 0.16 - sinY * 0.05, 0.036, 0.028, 0.036, 1.0, 0.96, 0.55, 1, 2.2);
      renderer.pushSphere(u.x + sinY * 0.16 - cosY * 0.05, y + 1.48, u.z + cosY * 0.16 + sinY * 0.05, 0.036, 0.028, 0.036, 1.0, 0.96, 0.55, 1, 2.2);
      // Outstretched clawing zombie arms
      for (const side of [-1, 1]) {
        const reach = 0.22 + lunge * 0.30 + Math.sin(u.walkPhase + side) * 0.08;
        renderer.pushCylinder(
          u.x + cosY * side * 0.22 + sinY * reach, y + 1.16 + lunge * 0.14, u.z - sinY * side * 0.22 + cosY * reach,
          yaw, 1.24 - lunge * 0.25, swayRoll, 0.062, 0.46, 0.062, skinR, skinG, skinB, 1, 0
        );
      }
      // Shambling tattered trousers legs
      renderer.pushCylinder(u.x + cosY * 0.10 + sinY * stride, y + 0.44, u.z - sinY * 0.10 + cosY * stride, yaw, 0, 0, 0.075, 0.52, 0.075, 0.18, 0.15, 0.14, 1, 0);
      renderer.pushCylinder(u.x - cosY * 0.10 - sinY * stride, y + 0.44, u.z + sinY * 0.10 - cosY * stride, yaw, 0, 0, 0.075, 0.52, 0.075, 0.18, 0.15, 0.14, 1, 0);
    }

    _renderSkeleton3D(renderer, u, time, isArcher) {
      const f = u.hitFlash > 0 ? 0.35 : 0;
      const yaw = u.yaw;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const y = u.y;
      const stride = Math.sin(u.walkPhase) * 0.26;
      const lunge = u.lungeTimer > 0 ? Math.sin((u.lungeTimer / 0.26) * Math.PI) : 0;
      const boneR = Math.min(1, 0.86 + f), boneG = Math.min(1, 0.82 + f * 0.3), boneB = Math.min(1, 0.72 + f * 0.3);
      // Spine & stacked ribcage
      renderer.pushCylinder(u.x, y + 1.04, u.z, yaw, 0, 0, 0.042, 0.54, 0.042, boneR, boneG, boneB, 1, 0);
      for (let rb = 0; rb < 3; rb++) {
        renderer.pushBox(u.x, y + 0.94 + rb * 0.12, u.z, 0.28 - rb * 0.02, 0.045, 0.16, boneR, boneG, boneB, 1, 0, yaw);
      }
      renderer.pushBox(u.x, y + 0.74, u.z, 0.24, 0.08, 0.15, boneR, boneG, boneB, 1, 0, yaw);
      // Skull with hollowed eye sockets & jawbone
      renderer.pushHiSphere(u.x + sinY * 0.02, y + 1.48, u.z + cosY * 0.02, 0.19, 0.21, 0.20, boneR, boneG, boneB, 1, 0, yaw);
      renderer.pushBox(u.x + sinY * 0.08, y + 1.37, u.z + cosY * 0.08, 0.12, 0.06, 0.12, boneR, boneG, boneB, 1, 0, yaw);
      renderer.pushSphere(u.x + sinY * 0.12 + cosY * 0.045, y + 1.49, u.z + cosY * 0.12 - sinY * 0.045, 0.036, 0.032, 0.036, 0.08, 0.06, 0.05, 1, 0);
      renderer.pushSphere(u.x + sinY * 0.12 - cosY * 0.045, y + 1.49, u.z + cosY * 0.12 + sinY * 0.045, 0.036, 0.032, 0.036, 0.08, 0.06, 0.05, 1, 0);
      // Slender bone arms & femurs
      renderer.pushCylinder(u.x + cosY * 0.09 + sinY * stride, y + 0.40, u.z - sinY * 0.09 + cosY * stride, yaw, 0, 0, 0.038, 0.56, 0.038, boneR, boneG, boneB, 1, 0);
      renderer.pushCylinder(u.x - cosY * 0.09 - sinY * stride, y + 0.40, u.z + sinY * 0.09 - cosY * stride, yaw, 0, 0, 0.038, 0.56, 0.038, boneR, boneG, boneB, 1, 0);
      renderer.pushCylinder(u.x + cosY * 0.21 + sinY * 0.14, y + 1.12, u.z - sinY * 0.21 + cosY * 0.14, yaw, 1.10, 0, 0.036, 0.42, 0.036, boneR, boneG, boneB, 1, 0);
      renderer.pushCylinder(u.x - cosY * 0.21 + sinY * 0.20, y + 1.14 + lunge * 0.16, u.z + sinY * 0.21 + cosY * 0.20, yaw, 1.18 - lunge * 0.35, 0, 0.036, 0.44, 0.036, boneR, boneG, boneB, 1, 0);
      if (isArcher) {
        // Curved wooden bow in left hand + drawn arrow!
        const bx = u.x + cosY * 0.08 + sinY * 0.38;
        const bz = u.z - sinY * 0.08 + cosY * 0.38;
        renderer.pushBox(bx, y + 1.38, bz, 0.045, 0.46, 0.075, 0.44, 0.25, 0.11, 1, 0, yaw, 0.28, 0);
        renderer.pushBox(bx, y + 1.00, bz, 0.045, 0.46, 0.075, 0.44, 0.25, 0.11, 1, 0, yaw, -0.28, 0);
        renderer.pushCylinder(u.x + sinY * 0.50, y + 1.22, u.z + cosY * 0.50, yaw, Math.PI * 0.5, 0, 0.016, 0.58, 0.016, 0.62, 0.46, 0.22, 1, 0);
      } else {
        // Rusty medieval broadsword/shield skeleton warrior
        renderer.pushBox(u.x - cosY * 0.18 + sinY * (0.44 + lunge * 0.22), y + 1.16 + lunge * 0.18, u.z + sinY * 0.18 + cosY * (0.44 + lunge * 0.22), 0.035, 0.52, 0.09, 0.55, 0.58, 0.62, 1, 0, yaw, 0.85 - lunge * 0.6, 0);
        renderer.pushCylinder(u.x + cosY * 0.26 + sinY * 0.22, y + 1.12, u.z - sinY * 0.26 + cosY * 0.22, yaw + 0.5, Math.PI * 0.5, 0, 0.24, 0.05, 0.24, 0.36, 0.28, 0.20, 1, 0);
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
          const isCrab = u.kind === 'crab' || u.kind === 'aggregate';
          const isSkel = u.kind === 'skeleton' || u.kind === 'archer';
          const isDead = u.kind === 'deadite';
          const rr = isCrab ? 0.36 : isSkel ? 0.86 : isDead ? 0.38 : 0.28;
          const rg = isCrab ? 0.045 : isSkel ? 0.82 : isDead ? 0.42 : 0.34;
          const rb = isCrab ? 0.08 : isSkel ? 0.72 : isDead ? 0.32 : 0.22;
          for (let p = 0; p < u.ragdoll.length; p++) {
            const part = u.ragdoll[p];
            renderer.pushBox(
              part.x, part.y, part.z,
              part.sx, part.sy, part.sz,
              rr, rg, rb, fade, 0,
              part.yaw, part.pitch, part.roll
            );
          }
          continue;
        }

        if (u.kind === 'aggregate') this._renderDestoroyahAggregate3D(renderer, u, time);
        else if (u.kind === 'crab') this._renderDestoroyahCrab3D(renderer, u, time);
        else if (u.kind === 'deadite') this._renderDeadite3D(renderer, u, time);
        else if (u.kind === 'skeleton' || u.kind === 'archer') this._renderSkeleton3D(renderer, u, time, u.kind === 'archer');
        else this._renderSoldier3D(renderer, u);
      }

      for (let i = 0; i < this.shots.length; i++) {
        const s = this.shots[i];
        if (!s.active) continue;
        if (s.kind === 'arrow') {
          const aYaw = Math.atan2(s.vx, s.vz);
          const aPitch = Math.atan2(Math.hypot(s.vx, s.vz), s.vy);
          renderer.pushCylinder(s.x, s.y, s.z, aYaw, aPitch, 0, 0.022, 0.72, 0.022, 0.56, 0.36, 0.16, 1, 0);
          const sp = Math.hypot(s.vx, s.vy, s.vz) || 1;
          const tx = s.x + (s.vx / sp) * 0.36, ty = s.y + (s.vy / sp) * 0.36, tz = s.z + (s.vz / sp) * 0.36;
          renderer.pushBox(tx, ty, tz, 0.055, 0.055, 0.11, 0.78, 0.80, 0.84, 1, 0, aYaw, aPitch - Math.PI * 0.5, 0);
        } else if (s.kind === 'microOxygenBoss') {
          renderer.pushGlowSphere(s.x, s.y, s.z, 0.38, 0.38, 0.38, 0.86, 0.10, 0.96, 0.60, 2.4);
          renderer.pushGlowSphere(s.x, s.y, s.z, 0.20, 0.20, 0.20, 1.0, 0.48, 0.84, 0.98, 3.0);
        } else if (s.kind === 'microOxygen') {
          renderer.pushGlowSphere(s.x, s.y, s.z, 0.16, 0.16, 0.16, 0.78, 0.12, 0.92, 0.52, 2.2);
          renderer.pushGlowSphere(s.x, s.y, s.z, 0.08, 0.08, 0.08, 1.0, 0.42, 0.78, 0.96, 2.8);
        } else {
          renderer.pushSphere(s.x, s.y, s.z, 0.05, 0.05, 0.12, 1.0, 0.86, 0.32, 1, 0.8);
        }
      }
    }

    renderAggregates3D(renderer, time, camX, camZ, cullRadius) {
      const cullSq = cullRadius * cullRadius;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        const isUndead = isUndeadKind(u.kind);
        if (!u.active || (u.kind !== 'aggregate' && !isUndead)) continue;
        const dx = u.x - camX;
        const dz = u.z - camZ;
        if (dx * dx + dz * dz > cullSq) continue;

        if (u.state === 'ragdoll' && u.ragdoll) {
          const fade = MathUtil.clamp(u.despawnTimer / 1.2, 0.15, 1);
          const isSkel = u.kind === 'skeleton' || u.kind === 'archer';
          const rr = isUndead ? (isSkel ? 0.86 : 0.38) : 0.38;
          const rg = isUndead ? (isSkel ? 0.82 : 0.42) : 0.05;
          const rb = isUndead ? (isSkel ? 0.72 : 0.32) : 0.09;
          for (let p = 0; p < u.ragdoll.length; p++) {
            const part = u.ragdoll[p];
            renderer.pushBox(
              part.x, part.y, part.z,
              part.sx, part.sy, part.sz,
              rr, rg, rb, fade, isUndead ? 0 : 0.12,
              part.yaw, part.pitch, part.roll
            );
          }
          continue;
        }
        if (u.kind === 'deadite') this._renderDeadite3D(renderer, u, time);
        else if (u.kind === 'skeleton' || u.kind === 'archer') this._renderSkeleton3D(renderer, u, time, u.kind === 'archer');
        else this._renderDestoroyahAggregate3D(renderer, u, time);
      }
      for (let i = 0; i < this.shots.length; i++) {
        const s = this.shots[i];
        if (!s.active || s.kind !== 'arrow') continue;
        const aYaw = Math.atan2(s.vx, s.vz);
        const aPitch = Math.atan2(Math.hypot(s.vx, s.vz), s.vy);
        renderer.pushCylinder(s.x, s.y, s.z, aYaw, aPitch, 0, 0.022, 0.72, 0.022, 0.56, 0.36, 0.16, 1, 0);
      }
    }

    renderOverlay2D(ctx2d, viewProjMat, viewW, viewH) {
      if (!Mat4 || typeof Mat4.projectToScreen !== 'function') return;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.active || u.kind !== 'aggregate' || u.state === 'ragdoll') continue;
        Mat4.projectToScreen(u.x, u.y + u.height + 1.15, u.z, viewProjMat, viewW, viewH, this._projScratch);
        if (!this._projScratch.visible) continue;
        const sx = this._projScratch.x;
        const sy = this._projScratch.y;
        if (sx < -100 || sx > viewW + 100 || sy < -60 || sy > viewH + 60) continue;

        const barW = 104;
        const barH = 8;
        const x0 = sx - barW * 0.5;
        const y0 = sy - 14;
        const pct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));

        ctx2d.save();
        ctx2d.font = '700 10px Inter, system-ui, sans-serif';
        ctx2d.textAlign = 'center';
        ctx2d.fillStyle = 'rgba(0,0,0,0.78)';
        ctx2d.fillText('DESTOROYAH AGGREGATE', sx + 1, y0 - 4);
        ctx2d.fillStyle = '#fda4af';
        ctx2d.fillText('DESTOROYAH AGGREGATE', sx, y0 - 5);

        ctx2d.fillStyle = 'rgba(10, 12, 18, 0.85)';
        ctx2d.fillRect(x0 - 1, y0 - 1, barW + 2, barH + 2);
        ctx2d.fillStyle = '#ec4899';
        ctx2d.fillRect(x0, y0, barW * pct, barH);
        ctx2d.strokeStyle = 'rgba(244, 114, 182, 0.65)';
        ctx2d.lineWidth = 1;
        ctx2d.strokeRect(x0 - 0.5, y0 - 0.5, barW + 1, barH + 1);
        ctx2d.restore();
      }
    }
  }

  return { SoldierManager3D };
})();
