window.Kaiju3D = window.Kaiju3D || {};

/**
 * 3D KaijuRegistry & KaijuInstance
 *
 * Adding a new playable Kaiju (including flying Kaiju like Rodan, Mothra, King Ghidorah):
 * 1. Create `src/kaiju/<name>3d.js` and call `Kaiju3D.KaijuRegistry.register({ ... })`.
 * 2. Set `capabilities: { canFly: true, maxAltitude: 220, ascendSpeed: 130, flySpeedMultiplier: 1.45 }`
 *    for aerial Kaiju (Space ascends, Ctrl/F descends; flies cleanly over shorter buildings).
 * 3. Define `abilities` mapped to `beam` (Shift+B), `sweep` (Shift+T), and `melee` (Shift+C).
 * 4. Implement `render3D(renderer, kaiju, time)` using renderer.pushBox / pushWedge / pushCylinder / pushSphere.
 */
window.Kaiju3D.KaijuRegistry = (function () {
  const MathUtil = window.Kaiju3D.Math;
  const registry = new Map();

  function register(definition) {
    if (!definition || !definition.id) {
      throw new Error('Kaiju definition must include an id');
    }
    registry.set(definition.id, definition);
  }

  function get(id) {
    return registry.get(id) || null;
  }

  function list() {
    return Array.from(registry.values());
  }

  class KaijuInstance3D {
    constructor(def, x, z) {
      this.def = def;
      this.id = def.id;
      this.x = x;
      this.y = 0; // 3D altitude above ground
      this.z = z;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.radius = def.stats.radius ?? 30;
      this.height = def.stats.height ?? 56;
      this.yaw = Math.PI; // face North (-Z) initially
      this.pitch = 0;
      this.roll = 0;

      this.energy = def.stats.maxEnergy ?? 200;
      this.maxEnergy = def.stats.maxEnergy ?? 200;

      this.walkPhase = 0;
      this.walkIntensity = 0;
      this.isSprinting = false;
      this.sprintIntensity = 0;
      this.simTime = 0;
      this.tailWhipTimer = 0;
      this.tailWhipDuration = 0.50;
      this.tailSpinOffset = 0;
      this.tailSpinActive = false;
      this.pendingSweep = null;
      this.wingGaleTimer = 0;
      this.wingGaleDuration = 0.62;
      this.quakeTimer = 0;
      this.tailSide = 1;
      this.clawTimer = 0;
      this.clawDuration = 0.44;
      this.clawSide = 1;
      this.biteSeq = 2;
      this.meleeHeadIndex = 0;
      this.meleeTargetYaw = null;
      this.pendingMelee = null;
      this.roarTimer = 0;
      this.roarDuration = 1.4;
      this.roarWaveTimer = 0;
      this.activeBeam = null;
      this.activeDorsalRays = null;
      this.activeWeaponsSalvo = null;
      this.activeCrystalEruption = null;
      this.activeWingGale = null;
      this.beamChargeRatio = 0;
      this.beamFiring = false;
      this.beamReleaseTimer = 0;
      this.beamReleaseDuration = 0.68;
      this.beamReleaseStart = 0;
      this.mouthPos = {
        x: x + Math.sin(this.yaw) * (this.radius * 0.9),
        y: def.stats.mouthHeight ?? 100,
        z: z + Math.cos(this.yaw) * (this.radius * 0.9)
      };
      this.mouthPositions = [
        { x: this.mouthPos.x, y: this.mouthPos.y, z: this.mouthPos.z },
        { x: this.mouthPos.x, y: this.mouthPos.y, z: this.mouthPos.z },
        { x: this.mouthPos.x, y: this.mouthPos.y, z: this.mouthPos.z }
      ];
      this.hornPos = {
        x: this.mouthPos.x,
        y: (def.stats.mouthHeight ?? 100) + 18,
        z: this.mouthPos.z
      };
      this.budPos = {
        x: x,
        y: (def.stats.height ?? 160) * 0.96,
        z: z
      };
      this.activeHornSlash = null;
      this.activeSilkShot = null;
      this.activeTeleport = null;
      this.activeNuclearBlasts = [];
      this.activeVineSprouts = [];
      this.activeVineWhip = null;
      this.activeDropkick = null;
      this.activeSomersault = null;
      this.movementOverride = null;
      this.activeMeleeStyle = null;
      this.comboStep = -1;
      this._shrinkStage = 0;
      this._shrinkRingTimer = 0;
      this.activeMeltdownPulse = null;
      this.activeMechaFire = null;
      this.activeMechaProjectiles = [];
      this.mechaWeaponToggle = 0;
      this.meltdownFlash = 0;
      this.blastDamage = 0;
      this.blastHealDelay = 0;
      this.healSteamTimer = 0;
      this.teleportCooldown = 0;
      this.isBurning = false;
      this.burnBlend = 0;
      this.burnSteamTimer = 0;
      this.burnAuraTimer = 0;
      this.burnWaveTimer = 0;
      this.isBloomed = false;
      this.bloomBlend = 0;
      this.isBerserk = false;
      this.berserkTimer = 0;
      this.berserkBlend = 0;
      this.berserkTransformTimer = 0;
      this._berserkSparkTimer = 0;
      this.isLeaping = false;
      this.leapTimer = 0;
      this.activeLonginus = null;
      this._lastInputSprint = false;
      this.isFlying = false;
      this._breathFlightAudioActive = false;
      this._breathFlightTick = 0;
      this._danceHopIdx = 0;
      this.isBurrowed = false;
      this.burrowDustTimer = 0;
      this.perchedBuilding = null;
      this.targetAltitude = 0;
      this.wingPhase = 0;
      this.wingFlapIntensity = 0;
      this.cooldowns = { beam: 0, sweep: 0, melee: 0, roar: 0, special: 0 };

      const segCount = def.stats.tailSegments ?? 14;
      const tailBaseY = def.stats.tailBaseY ?? 17;
      this.tailSegLength = def.stats.tailSegmentLength ?? 9.5;
      this.tail = new Array(segCount);
      for (let i = 0; i < segCount; i++) {
        const t = i / segCount;
        this.tail[i] = {
          x: x - Math.sin(this.yaw) * (this.radius * 0.55 + (i + 1) * this.tailSegLength),
          y: tailBaseY * (1 - t * 0.7),
          z: z - Math.cos(this.yaw) * (this.radius * 0.55 + (i + 1) * this.tailSegLength)
        };
      }
    }

    getWeightClass() {
      return this.def.stats?.weightClass === 'light' ? 'light' : 'heavy';
    }

    isLightWeight() {
      return this.getWeightClass() === 'light';
    }

    canFly() {
      return Boolean(this.def.capabilities && this.def.capabilities.canFly);
    }

    canBurrow() {
      return Boolean(this.def.capabilities && this.def.capabilities.canBurrow);
    }

    canTeleport() {
      return Boolean(this.def.capabilities && this.def.capabilities.canTeleport);
    }

    canBurn() {
      return Boolean(this.def.capabilities && this.def.capabilities.canBurn);
    }

    canBloom() {
      return Boolean(this.def.capabilities && this.def.capabilities.canBloom);
    }

    canLeap() {
      return Boolean(this.def.capabilities && this.def.capabilities.canLeap);
    }

    hasSpaceAbility() {
      return this.canFly() || this.canBurrow() || this.canTeleport() || this.canBurn() || this.canBloom() || this.canLeap();
    }

    isBurrowedNow() {
      return this.canBurrow() && (this.isBurrowed || this.y < -4);
    }

    isAirborne() {
      return this.y > 2 && !this.perchedBuilding;
    }

    triggerLeap(world) {
      if (!this.canLeap() || this.y > 3 || this.activeLonginus || this.isLeaping) return false;
      const sprinting = Boolean(this.isSprinting || this._lastInputSprint);
      this.vy = sprinting ? 315 : 275;
      const surge = sprinting
        ? (this.isBerserk ? 430 : 320)
        : (this.isBerserk ? 245 : 175);
      this.vx = Math.sin(this.yaw) * surge + this.vx * 0.25;
      this.vz = Math.cos(this.yaw) * surge + this.vz * 0.25;
      this.y = 4;
      this.isLeaping = true;
      this.leapTimer = 0;
      if (world && world.vfx) {
        const gc = this.isBerserk ? [0.95, 0.20, 0.24] : [0.52, 0.24, 0.92];
        world.vfx.spawnShockwave(this.x, 6, this.z, this.radius * 2.4, gc[0], gc[1], gc[2], 0.36);
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 65 + Math.random() * 95;
          world.vfx.spawnParticle({
            x: this.x + Math.cos(ang) * 18,
            y: 6 + Math.random() * 8,
            z: this.z + Math.sin(ang) * 18,
            vx: Math.cos(ang) * spd,
            vy: 28 + Math.random() * 48,
            vz: Math.sin(ang) * spd,
            gravity: 40,
            size: 12 + Math.random() * 6,
            endSize: 28,
            r: 0.56, g: 0.55, b: 0.54,
            a: 0.52,
            emissive: 0,
            life: 0.42 + Math.random() * 0.18
          });
        }
        world.vfx.addShake(5.2, 0.2);
      }
      if (world && world.sfx && typeof world.sfx.playFootstep === 'function') {
        world.sfx.playFootstep();
      }
      return true;
    }

    toggleFlight(world) {
      if (this.canLeap()) return this.triggerLeap(world);
      if (this.canBurn()) return this.toggleBurn(world);
      if (this.canBloom()) return this.toggleBloom(world);
      if (this.canTeleport()) return this.triggerTeleport(world);
      if (this.canBurrow()) return this.toggleBurrow(world);
      if (!this.canFly()) return false;
      const cap = this.def.capabilities;
      this.isFlying = !this.isFlying;
      const cruiseAlt = cap.cruiseAltitude ?? Math.round((cap.maxAltitude ?? 220) * 0.78);
      if (this.isFlying) {
        this.targetAltitude = Math.min(cap.maxAltitude ?? 245, Math.max(cruiseAlt, this.y + 85));
        this.perchedBuilding = null;
      } else {
        this.targetAltitude = 0;
      }
      if (world && world.vfx) {
        const gc = (this.def.capabilities?.jetpack || this.def.capabilities?.breathFlight)
          ? [0.35, 0.86, 1.0]
          : this.def.capabilities?.levitates
            ? [0.35, 0.92, 1.0]
            : this.def.theme?.accentColor === '#fbbf24'
              ? [1.0, 0.78, 0.22]
              : [0.7, 0.85, 1.0];
        world.vfx.spawnShockwave(this.x, Math.max(4, this.y), this.z, this.radius * 2.4, gc[0], gc[1], gc[2], 0.38);
        if (this.def.capabilities?.breathFlight && this.isFlying) {
          world.vfx.spawnShockwave(this.x, Math.max(8, this.y + 10), this.z, this.radius * 2.1, 0.24, 0.88, 1.0, 0.42);
          for (let j = 0; j < 14; j++) {
            const ang = (j / 14) * Math.PI * 2 + Math.random() * 0.3;
            world.vfx.spawnParticle({
              x: this.x + Math.cos(ang) * 18, y: Math.max(6, this.y + 20), z: this.z + Math.sin(ang) * 18,
              vx: Math.cos(ang) * (95 + Math.random() * 110), vy: -45 + Math.random() * 45, vz: Math.sin(ang) * (95 + Math.random() * 110),
              gravity: -18, size: 12 + Math.random() * 7, endSize: 28,
              r: j % 2 === 0 ? 0.35 : 0.92, g: j % 2 === 0 ? 0.92 : 0.98, b: 1.0,
              a: 0.82, emissive: 0.95, life: 0.44 + Math.random() * 0.20
            });
          }
        }
        if (this.def.capabilities?.jetpack && this.isFlying) {
          world.vfx.spawnShockwave(this.x, Math.max(8, this.y + 8), this.z, this.radius * 1.8, 1.0, 0.62, 0.16, 0.32);
          for (let j = 0; j < 12; j++) {
            const ang = (j / 12) * Math.PI * 2 + Math.random() * 0.3;
            world.vfx.spawnParticle({
              x: this.x + Math.cos(ang) * 20, y: Math.max(6, this.y + 18), z: this.z + Math.sin(ang) * 20,
              vx: Math.cos(ang) * (85 + Math.random() * 90), vy: -35 + Math.random() * 45, vz: Math.sin(ang) * (85 + Math.random() * 90),
              gravity: -15, size: 12 + Math.random() * 6, endSize: 28,
              r: j % 2 === 0 ? 1.0 : 0.78, g: j % 2 === 0 ? 0.62 : 0.88, b: j % 2 === 0 ? 0.18 : 1.0,
              a: 0.72, emissive: j % 2 === 0 ? 0.95 : 0.35, life: 0.45 + Math.random() * 0.20
            });
          }
        }
        world.vfx.addShake(this.isFlying ? 3.8 : 4.2, 0.22);
      }
      if (world && world.sfx) {
        if (this.def.capabilities?.jetpack && typeof world.sfx.playJetThruster === 'function') {
          world.sfx.playJetThruster(this.isFlying);
        } else if (this.def.capabilities?.levitates && typeof world.sfx.playLevitation === 'function') {
          world.sfx.playLevitation(this.isFlying);
        } else if (typeof world.sfx.playWingFlap === 'function') {
          world.sfx.playWingFlap(1.1);
        }
      }
      return this.isFlying;
    }

    toggleBurrow(world) {
      if (!this.canBurrow()) return false;
      const cap = this.def.capabilities;
      const prevBurrowed = this.isBurrowed;
      this.isBurrowed = !this.isBurrowed;
      this.targetAltitude = this.isBurrowed ? (cap.burrowDepth ?? -112) : 0;
      if (world && world.vfx) {
        const gc = this.isBurrowed ? [0.68, 0.44, 0.20] : [1.0, 0.56, 0.14];
        world.vfx.spawnShockwave(this.x, 8, this.z, this.radius * (this.isBurrowed ? 2.1 : 2.9), gc[0], gc[1], gc[2], 0.45);
        world.vfx.spawnRubbleBurst(this.x, 12, this.z, this.isBurrowed ? 12 : 20, 0.42, 0.28, 0.18);
        world.vfx.addShake(this.isBurrowed ? 6.5 : 10.5, this.isBurrowed ? 0.26 : 0.42);
      }
      if (world && world.city && prevBurrowed && !this.isBurrowed) {
        world.city.damageInCone3D(this.x, 0, this.z, 0, Math.PI, this.radius * 2.1, 160, 260, world.vfx);
        if (world.military) world.military.destroyInRadius3D(this.x, 25, this.z, this.radius * 2.1, 140, world);
      }
      if (world && world.sfx) {
        if (typeof world.sfx.playBurrow === 'function') {
          world.sfx.playBurrow(this.isBurrowed);
        } else {
          world.sfx.playFootstep();
        }
      }
      return this.isBurrowed;
    }

    toggleBurn(world) {
      if (!this.canBurn()) return false;
      this.isBurning = !this.isBurning;
      if (world && world.vfx) {
        if (this.isBurning) {
          this.burnAuraTimer = 0;
          this.burnWaveTimer = 0.25;
          // Immediately sear twin molten footprints right beneath both planted feet on ignition
          if (typeof world.vfx.spawnMoltenFootprint === 'function') {
            const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
            world.vfx.spawnMoltenFootprint(this.x - cosY * 21 + sinY * 10, this.z + sinY * 21 + cosY * 10, this.yaw - 0.08, 1.05);
            world.vfx.spawnMoltenFootprint(this.x + cosY * 21 + sinY * 10, this.z - sinY * 21 + cosY * 10, this.yaw + 0.08, 1.05);
          }
          world.vfx.spawnShockwave(this.x, 26, this.z, this.radius * 3.4, 1.0, 0.22, 0.04, 0.48);
          world.vfx.spawnShockwave(this.x, 78, this.z, this.radius * 2.5, 1.0, 0.65, 0.14, 0.40);
          world.vfx.addShake(8.2, 0.34);
          for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.25;
            const spd = 75 + Math.random() * 145;
            const isSteam = i % 3 === 0;
            world.vfx.spawnParticle({
              x: this.x + Math.cos(ang) * (24 + Math.random() * 24),
              y: 28 + Math.random() * 98,
              z: this.z + Math.sin(ang) * (24 + Math.random() * 24),
              vx: Math.cos(ang) * spd,
              vy: 85 + Math.random() * 120,
              vz: Math.sin(ang) * spd,
              gravity: -35,
              size: isSteam ? 18 : 9 + Math.random() * 7,
              endSize: isSteam ? 42 : 2,
              r: isSteam ? 1.0 : 1.0,
              g: isSteam ? 0.72 : (0.18 + Math.random() * 0.38),
              b: isSteam ? 0.56 : 0.04,
              a: isSteam ? 0.46 : 0.94,
              emissive: isSteam ? 0.32 : 1.0,
              life: isSteam ? 0.65 : 0.45 + Math.random() * 0.25,
              drag: 0.94
            });
          }
        } else {
          world.vfx.spawnShockwave(this.x, 32, this.z, this.radius * 2.0, 0.75, 0.78, 0.85, 0.32);
          world.vfx.addShake(3.0, 0.16);
        }
      }
      if (world && world.sfx && typeof world.sfx.playBurningToggle === 'function') {
        world.sfx.playBurningToggle(this.isBurning);
      }
      return this.isBurning;
    }

    triggerMeltdownPulse(world) {
      if (this.activeMeltdownPulse) return false;
      this.isBurning = false;
      this.burnBlend = 1.0;
      this.meltdownFlash = 1.0;

      // Cancel any active beam cleanly so the omnidirectional Nuclear Pulse takes center stage
      if (this.activeBeam) {
        this.activeBeam = null;
        this.beamFiring = false;
        this.beamChargeRatio = 0;
        if (world && world.sfx && typeof world.sfx.stopBeamAudio === 'function') {
          world.sfx.stopBeamAudio(0.05);
        }
      }

      const blastR = this.def.capabilities?.meltdownRadius ?? 645;
      const blastScale = blastR / 860;
      this.activeMeltdownPulse = {
        elapsed: 0,
        duration: 1.85,
        radius: blastR,
        wave1Done: false,
        wave2Done: false,
        x: this.x,
        z: this.z
      };

      if (world && world.vfx) {
        world.vfx.spawnExplosion(this.x, 48, this.z, Math.max(1.2, 3.0 * blastScale));
        world.vfx.spawnShockwave(this.x, 18, this.z, blastR * 1.15, 1.0, 0.24, 0.04, 0.85);
        world.vfx.spawnShockwave(this.x, 76, this.z, blastR * 0.98, 1.0, 0.78, 0.24, 0.74);
        world.vfx.spawnShockwave(this.x, 134, this.z, blastR * 0.80, 1.0, 0.94, 0.65, 0.62);
        world.vfx.spawnScorch(this.x, this.z, Math.round(240 * blastScale), 0.16, 0.04, 0.02);
        world.vfx.addShake(22.0, 0.95);
        for (let i = 0; i < 40; i++) {
          const ang = (i / 40) * Math.PI * 2 + Math.random() * 0.18;
          const spd = 280 + Math.random() * 440;
          const isHot = i % 3 === 0;
          world.vfx.spawnParticle({
            x: this.x + Math.cos(ang) * 26,
            y: 34 + Math.random() * 115,
            z: this.z + Math.sin(ang) * 26,
            vx: Math.cos(ang) * spd,
            vy: 70 + Math.random() * 210,
            vz: Math.sin(ang) * spd,
            gravity: 85,
            size: isHot ? 18 : 22 + Math.random() * 14,
            endSize: 3.0,
            r: 1.0,
            g: isHot ? 0.88 : (0.18 + Math.random() * 0.34),
            b: isHot ? 0.38 : 0.04,
            a: 0.96,
            emissive: 1.0,
            life: 0.68 + Math.random() * 0.42,
            drag: 0.94
          });
        }
      }
      if (world && world.sfx) {
        if (typeof world.sfx.playNuclearPulse === 'function') {
          world.sfx.playNuclearPulse();
        } else if (typeof world.sfx.playNuclearDetonation === 'function') {
          world.sfx.playNuclearDetonation();
        }
      }
      return true;
    }

    toggleBloom(world) {
      if (!this.canBloom()) return false;
      this.isBloomed = !this.isBloomed;
      // Stop any active beam cleanly when morphing between Beast Form and Flower Form
      if (this.activeBeam) {
        this.activeBeam = null;
        this.beamFiring = false;
        this.beamChargeRatio = 0;
        if (world && world.sfx && typeof world.sfx.stopBeamAudio === 'function') {
          world.sfx.stopBeamAudio(0.06);
        }
      }
      if (this.isBloomed) {
        this.vx = 0;
        this.vz = 0;
        this.isSprinting = false;
      }
      if (world && world.vfx) {
        const gc = this.isBloomed ? [0.95, 0.22, 0.38] : [0.24, 0.86, 0.34];
        world.vfx.spawnShockwave(this.x, 38, this.z, this.radius * 2.6, gc[0], gc[1], gc[2], 0.42);
        world.vfx.addShake(4.8, 0.24);
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
          const isPetal = i % 2 === 0;
          world.vfx.spawnParticle({
            x: this.x + Math.cos(ang) * (28 + Math.random() * 32),
            y: 30 + Math.random() * 90,
            z: this.z + Math.sin(ang) * (28 + Math.random() * 32),
            vx: Math.cos(ang) * (55 + Math.random() * 75),
            vy: 55 + Math.random() * 90,
            vz: Math.sin(ang) * (55 + Math.random() * 75),
            gravity: 35,
            size: 7 + Math.random() * 5,
            endSize: 2,
            r: isPetal ? 0.96 : 0.26,
            g: isPetal ? 0.22 : 0.82,
            b: isPetal ? 0.38 : 0.24,
            a: 0.88,
            emissive: isPetal ? 0.72 : 0.35,
            life: 0.48 + Math.random() * 0.25,
            drag: 0.94
          });
        }
      }
      if (world && world.sfx && typeof world.sfx.playBloomToggle === 'function') {
        world.sfx.playBloomToggle(this.isBloomed);
      }
      return this.isBloomed;
    }

    triggerTeleport(world) {
      if (!this.canTeleport()) return false;
      if (this.activeTeleport || this.teleportCooldown > 0) return false;
      const cap = this.def.capabilities || {};
      const cost = cap.teleportEnergyCost ?? 12;
      if (this.energy < cost) return false;

      // Determine teleport direction: live movement input -> current velocity -> aim cursor -> facing yaw
      let dirX = 0;
      let dirZ = 0;
      const inp = world && world.input;
      if (inp) {
        if (typeof inp.moveX === 'number') dirX += inp.moveX;
        if (typeof inp.moveY === 'number') dirZ += inp.moveY;
        if (inp.up) dirZ -= 1;
        if (inp.down) dirZ += 1;
        if (inp.left) dirX -= 1;
        if (inp.right) dirX += 1;
      }
      let tpYaw = this.yaw;
      if (Math.hypot(dirX, dirZ) > 0.1) {
        tpYaw = Math.atan2(dirX, dirZ);
      } else if (Math.hypot(this.vx, this.vz) > 14) {
        tpYaw = Math.atan2(this.vx, this.vz);
      } else if (world && world.aim) {
        const adx = world.aim.x - this.x;
        const adz = world.aim.z - this.z;
        if (Math.hypot(adx, adz) > 28) {
          tpYaw = Math.atan2(adx, adz);
        }
      }

      const dist = cap.teleportDistance ?? 270;
      const pad = this.radius + 8;
      const maxW = (world && world.city ? world.city.width : 2400) - pad;
      const maxD = (world && world.city ? world.city.depth : 2400) - 32;
      const destX = MathUtil.clamp(this.x + Math.sin(tpYaw) * dist, pad, maxW);
      const destZ = MathUtil.clamp(this.z + Math.cos(tpYaw) * dist, pad, maxD);

      // Cancel any active beam cleanly so beam geometry never stretches across a blink
      if (this.activeBeam) {
        this.activeBeam = null;
        this.beamFiring = false;
        this.beamChargeRatio = 0;
        if (world && world.sfx && typeof world.sfx.stopBeamAudio === 'function') {
          world.sfx.stopBeamAudio(0.05);
        }
      }

      this.energy = Math.max(0, this.energy - cost);
      this.teleportCooldown = cap.teleportCooldown ?? 1.35;
      this.yaw = tpYaw;

      const warpAt = 0.14;
      this.activeTeleport = {
        elapsed: 0,
        warpAt,
        duration: 0.58,
        warped: false,
        sx: this.x,
        sz: this.z,
        dx: destX,
        dz: destZ,
        yaw: tpYaw,
        blastRadius: cap.teleportBlastRadius ?? 162,
        damage: cap.teleportDamage ?? 220
      };

      // Departure alien cyber-warp vortex VFX & audio
      if (world && world.vfx) {
        world.vfx.spawnShockwave(this.x, 16, this.z, this.radius * 2.3, 0.20, 0.92, 1.0, 0.28);
        world.vfx.spawnShockwave(this.x, 54, this.z, this.radius * 1.7, 1.0, 0.14, 0.30, 0.24);
        world.vfx.addShake(4.2, 0.16);
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
          const isRed = i % 2 === 0;
          const rad = 26 + Math.random() * 34;
          world.vfx.spawnParticle({
            x: this.x + Math.cos(ang) * rad,
            y: 18 + Math.random() * 115,
            z: this.z + Math.sin(ang) * rad,
            vx: -Math.cos(ang) * 140,
            vy: 65 + Math.random() * 90,
            vz: -Math.sin(ang) * 140,
            gravity: -60,
            size: 8 + Math.random() * 6,
            endSize: 1.5,
            r: isRed ? 1.0 : 0.25,
            g: isRed ? 0.16 : 0.94,
            b: isRed ? 0.32 : 1.0,
            a: 0.94,
            emissive: 1.0,
            life: 0.24 + Math.random() * 0.12,
            drag: 0.93
          });
        }
      }
      if (world && world.sfx) {
        if (typeof world.sfx.playTeleport === 'function') {
          world.sfx.playTeleport(warpAt);
        } else if (typeof world.sfx.playTailSwipe === 'function') {
          world.sfx.playTailSwipe();
        }
      }
      return true;
    }

    canTrigger(slotKey) {
      const ability = this.def.abilities[slotKey];
      if (!ability) return { ok: false, reason: 'No ability' };
      if ((this.cooldowns[slotKey] ?? 0) > 0) return { ok: false, reason: 'Cooldown' };
      if (this.activeBeam && slotKey === 'beam') return { ok: false, reason: 'Active' };
      const cost = ability.energyCost ?? 0;
      if (this.energy < cost) return { ok: false, reason: 'Low energy' };
      return { ok: true };
    }

    triggerAbility(slotKey, world) {
      const check = this.canTrigger(slotKey);
      if (!check.ok) return false;
      const ability = this.def.abilities[slotKey];
      this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
      if (ability.kind !== 'beam') {
        this.cooldowns[slotKey] = ability.cooldown ?? 1.0;
      }
      if (this.isBurning && this.energy <= 0.05 && !this.activeMeltdownPulse) {
        this.triggerMeltdownPulse(world);
        return true;
      }
      window.Kaiju3D.Abilities.triggerAbility(this, slotKey, ability, world);
      return true;
    }

    update(dt, input, world) {
      this.simTime += dt;
      this._lastInputSprint = Boolean(input && input.sprint);
      this.berserkBlend = MathUtil.lerp(this.berserkBlend, this.isBerserk ? 1 : 0, Math.min(1, dt * (this.isBerserk ? 7.5 : 3.5)));
      if (this.berserkTransformTimer > 0) {
        this.berserkTransformTimer = Math.max(0, this.berserkTransformTimer - dt);
      }
      if (this.isBerserk) {
        this.berserkTimer -= dt;
        if (this.berserkTimer <= 0) {
          this.isBerserk = false;
          this.berserkTimer = 0;
        } else if (world && world.vfx) {
          this._berserkSparkTimer -= dt;
          if (this._berserkSparkTimer <= 0) {
            this._berserkSparkTimer = 0.11;
            const ang = Math.random() * Math.PI * 2;
            const rad = 14 + Math.random() * 24;
            const isGreen = Math.random() < 0.48;
            world.vfx.spawnParticle({
              x: this.x + Math.cos(ang) * rad,
              y: (this.y || 0) + 46 + Math.random() * 76,
              z: this.z + Math.sin(ang) * rad,
              vx: (Math.random() - 0.5) * 45,
              vy: 68 + Math.random() * 82,
              vz: (Math.random() - 0.5) * 45,
              gravity: -18,
              size: 6.5 + Math.random() * 4.5,
              endSize: 1.5,
              r: isGreen ? 0.28 : 0.96,
              g: isGreen ? 0.96 : 0.18,
              b: isGreen ? 0.44 : 0.22,
              a: 0.90,
              emissive: 1.0,
              life: 0.36 + Math.random() * 0.22,
              drag: 0.95
            });
          }
        }
      }
      for (const key of Object.keys(this.cooldowns)) {
        if (this.cooldowns[key] > 0) {
          this.cooldowns[key] = Math.max(0, this.cooldowns[key] - dt);
        }
      }
      if (this.isBurning) {
        // Slower passive meltdown drain (~62s from full) while building hotter toward critical 0 energy!
        if (!this.activeBeam) {
          this.energy = Math.max(0, this.energy - 3.2 * dt);
        }
      } else if (!this.activeBeam) {
        this.energy = Math.min(this.maxEnergy, this.energy + (this.def.stats.energyRegen ?? 15) * dt);
      }
      if (this.isBurning && this.energy <= 0.05 && !this.activeMeltdownPulse) {
        this.triggerMeltdownPulse(world);
      }
      if (this.activeMeltdownPulse) {
        const mp = this.activeMeltdownPulse;
        mp.elapsed += dt;
        // Keep Godzilla's entire body blindingly molten-hot during the pulse, then cool smoothly
        if (mp.elapsed < 0.48) {
          this.meltdownFlash = 1.0;
        } else {
          const cool = Math.max(0, 1 - (mp.elapsed - 0.48) / (mp.duration - 0.48));
          this.meltdownFlash = cool * cool;
        }
        if (!mp.wave1Done && mp.elapsed >= 0.04) {
          mp.wave1Done = true;
          if (world && world.city) {
            world.city.damageInCone3D(mp.x, 0, mp.z, 0, Math.PI, mp.radius, 340, 680, world.vfx);
            world.city.crushTreesCircle(mp.x, 0, mp.z, mp.radius, world.vfx);
          }
          if (world && world.military) {
            world.military.destroyInRadius3D(mp.x, 65, mp.z, mp.radius + 65, 340, world);
          }
        }
        if (!mp.wave2Done && mp.elapsed >= 0.34) {
          mp.wave2Done = true;
          if (world && world.city) {
            world.city.damageInCone3D(mp.x, 0, mp.z, 0, Math.PI, mp.radius * 1.14, 340, 340, world.vfx);
          }
          if (world && world.military) {
            world.military.destroyInRadius3D(mp.x, 65, mp.z, mp.radius * 1.18, 340, world);
          }
          if (world && world.vfx) {
            world.vfx.spawnShockwave(mp.x, 34, mp.z, mp.radius * 1.18, 1.0, 0.36, 0.06, 0.56);
            world.vfx.addShake(13.0, 0.42);
          }
        }
        if (mp.elapsed >= mp.duration) {
          this.activeMeltdownPulse = null;
          this.meltdownFlash = 0;
        }
      } else {
        this.meltdownFlash = Math.max(0, (this.meltdownFlash || 0) - dt * 2.5);
      }
      if (this.tailWhipTimer > 0) {
        this.tailWhipTimer = Math.max(0, this.tailWhipTimer - dt);
        if (this.tailSpinActive) {
          const dur = this.tailWhipDuration || 1.42;
          const p = Math.max(0, Math.min(1, 1 - this.tailWhipTimer / dur));
          const dir = this.tailSide || 1;
          const smooth = (t) => t * t * (3 - 2 * t);
          if (p < 0.25) {
            this.tailSpinOffset = -dir * smooth(p / 0.25) * 0.52;
          } else if (p < 0.78) {
            const sp = smooth((p - 0.25) / 0.53);
            this.tailSpinOffset = dir * (-0.52 + sp * (Math.PI * 2 + 0.64));
          } else {
            const st = smooth((p - 0.78) / 0.22);
            this.tailSpinOffset = dir * (Math.PI * 2 + 0.12 * (1 - st));
          }
          if (this.tailWhipTimer === 0) {
            this.tailSpinOffset = 0;
            this.tailSpinActive = false;
          }
        }
      } else {
        this.tailSpinOffset = 0;
        this.tailSpinActive = false;
      }
      if (this.pendingSweep) {
        this.pendingSweep.delay -= dt;
        if (this.pendingSweep.delay <= 0) {
          const pendingS = this.pendingSweep;
          this.pendingSweep = null;
          window.Kaiju3D.Abilities.executeTailSweep(this, pendingS, world);
        }
      }
      if (this.wingGaleTimer > 0) this.wingGaleTimer = Math.max(0, this.wingGaleTimer - dt);
      if (this.quakeTimer > 0) this.quakeTimer = Math.max(0, this.quakeTimer - dt);
      if (this.clawTimer > 0) {
        this.clawTimer = Math.max(0, this.clawTimer - dt);
        if (this.meleeTargetYaw !== null) {
          this.yaw = MathUtil.turnTowards(this.yaw, this.meleeTargetYaw, 10.8 * dt, 13, dt);
        }
        if (this.clawTimer === 0) this.meleeTargetYaw = null;
      }

      if (this.pendingMelee) {
        this.pendingMelee.delay -= dt;
        if (this.pendingMelee.delay <= 0) {
          const pending = this.pendingMelee;
          this.pendingMelee = null;
          window.Kaiju3D.Abilities.executeMeleeBash(this, pending, world);
        }
      }
      if (this.canBurn()) {
        this.burnBlend = MathUtil.lerp(this.burnBlend, this.isBurning ? 1 : 0, Math.min(1, dt * 4.5));
        if (this.isBurning && world) {
          // Passive nuclear meltdown heat aura: steadily melts & destroys everything around Burning Godzilla!
          this.burnAuraTimer -= dt;
          if (this.burnAuraTimer <= 0) {
            this.burnAuraTimer = 0.20;
            const auraRadius = this.def.capabilities?.burnAuraRadius ?? 195;
            const auraDps = this.def.capabilities?.burnAuraDps ?? 150;
            if (world.city) {
              world.city.damageInCone3D(this.x, 0, this.z, 0, Math.PI, auraRadius, 215, auraDps * 0.20, world.vfx);
              world.city.crushTreesCircle(this.x, 0, this.z, auraRadius * 0.88, world.vfx);
            }
            if (world.military) {
              world.military.destroyInRadius3D(this.x, 48, this.z, auraRadius + 30, 195, world);
            }
          }
          if (world.vfx) {
            this.burnWaveTimer -= dt;
            if (this.burnWaveTimer <= 0) {
              this.burnWaveTimer = 0.62;
              const auraRadius = this.def.capabilities?.burnAuraRadius ?? 195;
              world.vfx.spawnShockwave(this.x, 8, this.z, auraRadius * 0.96, 1.0, 0.26, 0.04, 0.54);
            }
            this.burnSteamTimer -= dt;
            if (this.burnSteamTimer <= 0) {
              const heatFrac = Math.max(0, Math.min(1, 1 - (this.energy / (this.maxEnergy || 200))));
              this.burnSteamTimer = Math.max(0.038, 0.095 - heatFrac * 0.055);
              const ang = Math.random() * Math.PI * 2;
              const rad = 14 + Math.random() * 34;
              const isEmber = Math.random() < (0.45 + heatFrac * 0.30);
              world.vfx.spawnParticle({
                x: this.x + Math.cos(ang) * rad,
                y: 36 + Math.random() * 88,
                z: this.z + Math.sin(ang) * rad,
                vx: (Math.random() - 0.5) * (32 + heatFrac * 35),
                vy: isEmber ? (75 + Math.random() * (75 + heatFrac * 60)) : (45 + Math.random() * 44),
                vz: (Math.random() - 0.5) * (32 + heatFrac * 35),
                gravity: -20,
                size: isEmber ? (4.5 + heatFrac * 3.0 + Math.random() * 3.5) : (14 + Math.random() * 9),
                endSize: isEmber ? 1.0 : 36,
                r: 1.0,
                g: isEmber ? (0.34 + heatFrac * 0.42 + Math.random() * 0.24) : (0.78 - heatFrac * 0.14),
                b: isEmber ? (0.05 + heatFrac * 0.25) : (0.68 - heatFrac * 0.24),
                a: isEmber ? 0.94 : 0.34,
                emissive: isEmber ? 1.0 : (0.22 + heatFrac * 0.35),
                life: isEmber ? 0.55 : 0.72,
                drag: 0.96
              });
            }
          }
        }
      }
      if (this.canBloom()) {
        this.bloomBlend = MathUtil.lerp(this.bloomBlend, this.isBloomed ? 1 : 0, Math.min(1, dt * 4.2));
      }
      // Slow G-cell regeneration for blast burns, scarring & wounds (Godzilla Minus One self-blast damage)
      if (this.blastDamage > 0) {
        if (this.blastHealDelay > 0) {
          this.blastHealDelay = Math.max(0, this.blastHealDelay - dt);
        } else {
          this.blastDamage = Math.max(0, this.blastDamage - 0.082 * dt);
        }
        if (this.blastDamage > 0.04 && world && world.vfx) {
          this.healSteamTimer -= dt;
          if (this.healSteamTimer <= 0) {
            this.healSteamTimer = Math.max(0.055, 0.12 - this.blastDamage * 0.065);
            const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
            const rX = cosY, rZ = -sinY;
            const isEmber = Math.random() < (this.blastDamage * 0.48);
            const zone = Math.random();
            let px, py, pz;
            if (zone < 0.28) {
              // Head, snout, jaw & neck wounds
              const sideOff = (Math.random() < 0.72 ? 1 : -1) * (8 + Math.random() * 10);
              px = this.x + sinY * (24 + Math.random() * 16) + rX * sideOff;
              py = this.y + (this.def.stats.mouthHeight ?? 112) - 8 + Math.random() * 18;
              pz = this.z + cosY * (24 + Math.random() * 16) + rZ * sideOff;
            } else if (zone < 0.76) {
              // Torso, flanks, shoulders & arms
              const fwdOff = (Math.random() - 0.35) * 44;
              const sideOff = (Math.random() - 0.45) * 56;
              px = this.x + sinY * fwdOff + rX * sideOff;
              py = this.y + 38 + Math.random() * 64;
              pz = this.z + cosY * fwdOff + rZ * sideOff;
            } else {
              // Thighs, legs & tail
              const fwdOff = -10 - Math.random() * 48;
              const sideOff = (Math.random() - 0.5) * 48;
              px = this.x + sinY * fwdOff + rX * sideOff;
              py = this.y + 18 + Math.random() * 44;
              pz = this.z + cosY * fwdOff + rZ * sideOff;
            }
            world.vfx.spawnParticle({
              x: px, y: py, z: pz,
              vx: (Math.random() - 0.5) * 24,
              vy: isEmber ? (60 + Math.random() * 60) : (48 + Math.random() * 40),
              vz: (Math.random() - 0.5) * 24,
              gravity: -18,
              size: isEmber ? (3.2 + Math.random() * 2.4) : (4.8 + Math.random() * 3.4),
              endSize: isEmber ? 0.8 : 13,
              r: isEmber ? 1.0 : 0.70,
              g: isEmber ? (0.28 + Math.random() * 0.25) : 0.72,
              b: isEmber ? 0.12 : 0.74,
              a: isEmber ? 0.90 : (0.14 + this.blastDamage * 0.12),
              emissive: isEmber ? 0.95 : 0.05,
              life: isEmber ? 0.45 : 0.65,
              drag: 0.95
            });
          }
        }
      }
      if (this.teleportCooldown > 0) {
        this.teleportCooldown = Math.max(0, this.teleportCooldown - dt);
      }
      if (this.activeTeleport) {
        const tp = this.activeTeleport;
        tp.elapsed += dt;
        if (!tp.warped && tp.elapsed >= tp.warpAt) {
          tp.warped = true;
          this.x = tp.dx;
          this.z = tp.dz;
          this.y = 0;
          this.vx = 0;
          this.vz = 0;
          this.yaw = tp.yaw;
          // Re-seed tail cleanly behind Gigan's arrival spot so segments never stretch across the city
          const segCount = this.tail.length;
          const tailBaseY = this.def.stats.tailBaseY ?? 38;
          const sinTp = Math.sin(this.yaw);
          const cosTp = Math.cos(this.yaw);
          for (let i = 0; i < segCount; i++) {
            const t = i / Math.max(1, segCount);
            this.tail[i].x = this.x - sinTp * (this.radius * 0.55 + (i + 1) * this.tailSegLength);
            this.tail[i].y = tailBaseY * (1 - t * 0.7);
            this.tail[i].z = this.z - cosTp * (this.radius * 0.55 + (i + 1) * this.tailSegLength);
          }

          // Arrival cyber-warp explosion: obliterate buildings underfoot & blast everything around arrival
          if (world && world.city) {
            this._crushBuildingsUnderFoot3D(world, 999);
            world.city.damageInCone3D(tp.dx, 0, tp.dz, 0, Math.PI, tp.blastRadius, 195, tp.damage, world.vfx);
            world.city.crushTreesCircle(tp.dx, 0, tp.dz, tp.blastRadius * 0.78, world.vfx);
          }
          if (world && world.military) {
            world.military.destroyInRadius3D(tp.dx, 35, tp.dz, tp.blastRadius + 30, 175, world);
          }
          if (world && world.vfx) {
            world.vfx.spawnExplosion(tp.dx, 34, tp.dz, 1.48);
            world.vfx.spawnShockwave(tp.dx, 14, tp.dz, tp.blastRadius * 1.18, 1.0, 0.14, 0.30, 0.44);
            world.vfx.spawnShockwave(tp.dx, 56, tp.dz, tp.blastRadius * 0.88, 0.24, 0.94, 1.0, 0.38);
            world.vfx.spawnScorch(tp.dx, tp.dz, 44, 0.14, 0.04, 0.06);
            world.vfx.addShake(10.5, 0.36);
            for (let i = 0; i < 16; i++) {
              const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.25;
              const spd = 140 + Math.random() * 240;
              const isCyan = i % 3 === 0;
              world.vfx.spawnParticle({
                x: tp.dx + Math.cos(ang) * 14,
                y: 24 + Math.random() * 76,
                z: tp.dz + Math.sin(ang) * 14,
                vx: Math.cos(ang) * spd,
                vy: 65 + Math.random() * 175,
                vz: Math.sin(ang) * spd,
                gravity: 120,
                size: 11 + Math.random() * 9,
                endSize: 2,
                r: isCyan ? 0.24 : 1.0,
                g: isCyan ? 0.94 : (i % 2 === 0 ? 0.20 : 0.52),
                b: isCyan ? 1.0 : 0.24,
                a: 0.95,
                emissive: 1.0,
                life: 0.36 + Math.random() * 0.24,
                drag: 0.94
              });
            }
          }
        }
        if (tp.elapsed >= tp.duration) {
          this.activeTeleport = null;
        }
      }
      if (this.activeHornSlash) {
        this.activeHornSlash.elapsed += dt;
        if (this.activeHornSlash.elapsed >= this.activeHornSlash.duration) {
          this.activeHornSlash = null;
        }
      }

      if (this.roarTimer > 0) {
        this.roarTimer = Math.max(0, this.roarTimer - dt);
        if (this.def.abilities?.roar?.isShrinkEmote) {
          const prog = 1 - this.roarTimer / (this.roarDuration || 3.2);
          this._shrinkRingTimer -= dt;
          if (this._shrinkRingTimer <= 0 && ((prog < 0.22) || (prog >= 0.44 && prog < 0.64))) {
            this._shrinkRingTimer = 0.11;
            const isShrinking = prog < 0.22;
            const tPhase = isShrinking ? (prog / 0.22) : ((prog - 0.44) / 0.20);
            const ringR = isShrinking
              ? this.radius * (1.85 - tPhase * 1.25)
              : this.radius * (0.45 + tPhase * 1.85);
            const isRed = (Math.floor(prog * 30) % 2) === 0;
            if (world.vfx) {
              world.vfx.spawnShockwave(this.x, 12 + tPhase * 42, this.z, ringR,
                isRed ? 1.0 : 0.22, isRed ? 0.18 : 0.90, isRed ? 0.26 : 1.0, 0.28);
            }
          }
          if (prog >= 0.44 && this._shrinkStage < 1) {
            this._shrinkStage = 1;
            if (world.vfx) world.vfx.addShake(3.2, 0.18);
          } else if (prog >= 0.62 && this._shrinkStage < 2) {
            this._shrinkStage = 2;
            if (world.vfx) {
              world.vfx.spawnShockwave(this.x, 10, this.z, this.radius * 2.2, 0.26, 0.90, 1.0, 0.38);
              world.vfx.addShake(6.2, 0.24);
            }
            if (world.sfx) world.sfx.playFootstep();
          }
        } else if (this.def.abilities?.roar?.isDanceEmote) {
          const prog = 1 - this.roarTimer / (this.roarDuration || 2.4);
          const hopIdx = Math.min(3, Math.floor(prog * 3));
          if (hopIdx > this._danceHopIdx) {
            this._danceHopIdx = hopIdx;
            if (world.vfx) {
              world.vfx.spawnShockwave(this.x, 4, this.z, this.radius * 1.8, 0.75, 0.82, 0.88, 0.26);
              world.vfx.addShake(2.8, 0.14);
            }
            if (world.sfx) world.sfx.playFootstep();
          }
        } else {
          this.roarWaveTimer -= dt;
          if (this.roarWaveTimer <= 0 && this.roarTimer > 0.25) {
            this.roarWaveTimer = 0.28;
            const mouthY = this.y + (this.def.stats.mouthHeight ?? 103);
            const mx = this.x + Math.sin(this.yaw) * (this.radius * 0.85);
            const mz = this.z + Math.cos(this.yaw) * (this.radius * 0.85);
            world.vfx.spawnShockwave(mx, mouthY, mz, this.radius * 3.4, 0.72, 0.90, 1.0, 0.42);
          }
        }
      } else {
        this._danceHopIdx = 0;
        this._shrinkStage = 0;
        this._shrinkRingTimer = 0;
      }

      if (this.activeBeam) {
        window.Kaiju3D.Abilities.runAbility(this, this.activeBeam.slotKey, this.activeBeam.ability, world, dt, input);
        if (this.isBurning && this.energy <= 0.05 && !this.activeMeltdownPulse) {
          this.triggerMeltdownPulse(world);
        }
      } else if (this.beamReleaseTimer > 0) {
        this.beamReleaseTimer = Math.max(0, this.beamReleaseTimer - dt);
        const t = this.beamReleaseTimer / (this.beamReleaseDuration || 0.68);
        const smooth = t * t * (3 - 2 * t);
        this.beamChargeRatio = (this.beamReleaseStart || 0) * smooth;
        if (this.beamReleaseTimer === 0) {
          this.beamChargeRatio = 0;
          this.beamReleaseStart = 0;
        }
      }
      if (window.Kaiju3D.Abilities.updateSpecialAbilities3D) {
        window.Kaiju3D.Abilities.updateSpecialAbilities3D(this, world, dt, input);
      }

      // 3D Flight Altitude, Weight-Based Landing / Building Perch, & Burrowing Cycle
      if (this.activeSomersault) {
        // Somersault arc controls x/y/z directly
      } else if (this.canFly()) {
        const cap = this.def.capabilities;
        const ascendSpeed = cap.ascendSpeed ?? 140;
        const maxAlt = cap.maxAltitude ?? 220;
        const prevY = this.y;
        const wasAirborne = this.isAirborne();
        const isLight = this.isLightWeight();
        const support = this._findLandingSupport3D(world.city, prevY);
        const minSurfaceY = isLight ? support.roofY : 0;
        let targetVy = 0;

        if (input.ascend) {
          targetVy = ascendSpeed;
          this.isFlying = true;
          this.perchedBuilding = null;
          this.targetAltitude = MathUtil.clamp(this.y + ascendSpeed * 0.3, 0, maxAlt);
        } else if (input.descend) {
          targetVy = -ascendSpeed;
          this.targetAltitude = MathUtil.clamp(this.y - ascendSpeed * 0.3, minSurfaceY, maxAlt);
          if (this.y <= minSurfaceY + 3) {
            this.isFlying = false;
            this.perchedBuilding = isLight ? support.building : null;
          }
        } else {
          const desiredAlt = (!this.isFlying && isLight) ? Math.max(this.targetAltitude, minSurfaceY) : this.targetAltitude;
          const altDiff = desiredAlt - this.y;
          if (Math.abs(altDiff) > 1.5) {
            targetVy = MathUtil.clamp(altDiff * 3.4, -ascendSpeed * (this.isFlying ? 1.0 : 0.92), ascendSpeed);
          } else {
            targetVy = 0;
            this.y = desiredAlt;
          }
        }

        this.vy = MathUtil.lerp(this.vy, targetVy, Math.min(1, dt * 7.5));
        this.y = MathUtil.clamp(this.y + this.vy * dt, minSurfaceY, maxAlt);

        // Heavy flyers landing / descending onto buildings instantly obliterate them!
        const descending = !this.isFlying || input.descend || this.vy < -18;
        if (!isLight && descending && prevY > 2) {
          this._crushBuildingsUnderFoot3D(world, prevY);
        }

        if (isLight && !this.isFlying && !input.ascend && this.y <= minSurfaceY + 2 && support.building) {
          this.perchedBuilding = support.building;
        } else if (this.isFlying || input.ascend || !support.building || this.y > minSurfaceY + 4) {
          this.perchedBuilding = null;
        }

        const perchedNow = Boolean(isLight && this.perchedBuilding && !this.isFlying);
        const airborneNow = (this.y > 2 && !perchedNow) || this.isFlying;
        this.wingFlapIntensity = MathUtil.lerp(this.wingFlapIntensity, airborneNow ? 1 : 0, Math.min(1, dt * 6));
        if (airborneNow) {
          const prevWing = this.wingPhase;
          const isLevitator = Boolean(cap && (cap.levitates || cap.jetpack || cap.breathFlight));
          const flapSpeed = (this.vy > 18 ? 7.4 : 5.6) * (this.isSprinting ? 1.24 : 1);
          this.wingPhase += dt * (isLevitator ? 3.2 : flapSpeed);
          // Trigger downstroke wing-flap audio right as wings sweep down past horizontal (skip for wingless levitation, jetpacks & breath flight)
          if (!isLevitator && Math.floor((prevWing + Math.PI * 1.15) / (Math.PI * 2)) !== Math.floor((this.wingPhase + Math.PI * 1.15) / (Math.PI * 2))) {
            if (world.sfx && typeof world.sfx.playWingFlap === 'function') world.sfx.playWingFlap(0.85);
          }
          // 1971 Showa Godzilla continuous backward Atomic Breath propulsion while flying
          if (cap && cap.breathFlight) {
            if (!this.activeBeam) {
              if (!this._breathFlightAudioActive) {
                this._breathFlightAudioActive = true;
                if (world.sfx && typeof world.sfx.startBeamAudio === 'function') {
                  world.sfx.startBeamAudio('atomic');
                }
              }
              this.jetTrailTimer = (this.jetTrailTimer || 0) - dt;
              if (this.jetTrailTimer <= 0 && world && world.vfx) {
                this.jetTrailTimer = this.isSprinting ? 0.032 : 0.05;
                const bSin = Math.sin(this.yaw), bCos = Math.cos(this.yaw);
                const mp = this.mouthPos;
                const sx = mp ? mp.x : (this.x - bSin * 36);
                const sy = mp ? mp.y : (this.y + 92);
                const sz = mp ? mp.z : (this.z - bCos * 36);
                const isVapor = Math.random() < 0.58;
                world.vfx.spawnParticle({
                  x: sx - bSin * 18 + (Math.random() - 0.5) * 16,
                  y: sy - 8 + (Math.random() - 0.5) * 12,
                  z: sz - bCos * 18 + (Math.random() - 0.5) * 16,
                  vx: -bSin * (250 + Math.random() * 140) + (Math.random() - 0.5) * 55,
                  vy: -115 - Math.random() * 75,
                  vz: -bCos * (250 + Math.random() * 140) + (Math.random() - 0.5) * 55,
                  gravity: -20,
                  size: isVapor ? 14 : 10 + Math.random() * 6,
                  endSize: isVapor ? 44 : 32,
                  r: isVapor ? 0.88 : 0.80,
                  g: isVapor ? 0.95 : 0.92,
                  b: 1.0,
                  a: isVapor ? 0.28 : 0.36,
                  emissive: isVapor ? 0.16 : 0.28,
                  life: isVapor ? 0.58 : 0.40,
                  drag: 0.95
                });
              }
              this._breathFlightTick -= dt;
              if (this._breathFlightTick <= 0) {
                this._breathFlightTick = 0.22;
                const backYaw = this.yaw + Math.PI;
                const jetX = this.x - Math.sin(this.yaw) * 48;
                const jetZ = this.z - Math.cos(this.yaw) * 48;
                if (world && world.city) {
                  world.city.damageInCone3D(jetX, Math.max(0, this.y - 45), jetZ, backYaw, 0.52, 235, 190, 34, world.vfx);
                }
                if (world && world.military) {
                  world.military.destroyInRadius3D(jetX - Math.sin(this.yaw) * 90, Math.max(12, this.y - 35), jetZ - Math.cos(this.yaw) * 90, 95, 120, world);
                }
              }
            } else if (this._breathFlightAudioActive) {
              this._breathFlightAudioActive = false;
            }
          }
          // Continuous jetpack exhaust sparks & contrail smoke while Kiryu is airborne
          if (cap && cap.jetpack && world && world.vfx) {
            this.jetTrailTimer = (this.jetTrailTimer || 0) - dt;
            if (this.jetTrailTimer <= 0) {
              this.jetTrailTimer = this.isSprinting ? 0.045 : 0.07;
              const jSin = Math.sin(this.yaw), jCos = Math.cos(this.yaw);
              const jRx = jCos, jRz = -jSin;
              const side = Math.random() < 0.5 ? -1 : 1;
              const isFlame = Math.random() < 0.55;
              world.vfx.spawnParticle({
                x: this.x + jRx * (side * 16) - jSin * 28 + (Math.random() - 0.5) * 6,
                y: this.y + 68 + (Math.random() - 0.5) * 8,
                z: this.z + jRz * (side * 16) - jCos * 28 + (Math.random() - 0.5) * 6,
                vx: -jSin * (120 + Math.random() * 80) + (Math.random() - 0.5) * 24,
                vy: -95 - Math.random() * 65,
                vz: -jCos * (120 + Math.random() * 80) + (Math.random() - 0.5) * 24,
                gravity: isFlame ? 0 : -18,
                size: isFlame ? 8 : 13,
                endSize: isFlame ? 1.5 : 32,
                r: isFlame ? 1.0 : 0.78,
                g: isFlame ? (0.64 + Math.random() * 0.25) : 0.84,
                b: isFlame ? 0.20 : 0.92,
                a: isFlame ? 0.92 : 0.36,
                emissive: isFlame ? 1.0 : 0.12,
                life: isFlame ? 0.24 : 0.52,
                drag: 0.95
              });
            }
          }
        } else if (this._breathFlightAudioActive) {
          this._breathFlightAudioActive = false;
          if (!this.activeBeam && world.sfx && typeof world.sfx.stopBeamAudio === 'function') {
            world.sfx.stopBeamAudio(0.14);
          }
        }
        // Impact dust + stomp shake on landing touch-down (ground or rooftop perch)
        if (wasAirborne && this.y <= minSurfaceY + 1.5 && !this.isFlying) {
          this.y = minSurfaceY;
          this.vy = 0;
          if (isLight && support.building) {
            world.vfx.addShake(1.8, 0.14);
            if (world.sfx) world.sfx.playFootstep();
            world.vfx.spawnParticle({
              x: this.x, y: minSurfaceY + 4, z: this.z,
              vx: 0, vy: 28, vz: 0,
              size: 14, endSize: 32,
              r: 0.72, g: 0.74, b: 0.78, a: 0.42, emissive: 0, life: 0.42
            });
          } else {
            world.vfx.addShake(this.def.stats.footstepShake ?? 4.5, 0.24);
            if (world.sfx) world.sfx.playFootstep();
            world.vfx.spawnShockwave(this.x, 4, this.z, this.radius * 2.1, 0.65, 0.58, 0.42, 0.32);
          }
        }
      } else if (this.canBurrow()) {
        const cap = this.def.capabilities;
        const burrowSpeed = cap.ascendSpeed ?? 210;
        const minDepth = cap.burrowDepth ?? -112;
        const wasSubmerged = this.y < -16;
        const altDiff = this.targetAltitude - this.y;
        let targetVy = 0;
        if (Math.abs(altDiff) > 1.5) {
          targetVy = MathUtil.clamp(altDiff * 4.2, -burrowSpeed, burrowSpeed);
        } else {
          this.y = this.targetAltitude;
        }
        this.vy = MathUtil.lerp(this.vy, targetVy, Math.min(1, dt * 10));
        this.y = MathUtil.clamp(this.y + this.vy * dt, minDepth, 0);
        if (wasSubmerged && this.y >= -16 && !this.isBurrowed) {
          // Breach clear any building directly overhead when erupting back to street level
          this._crushBuildingsUnderFoot3D(world, 999);
        }
        if (this.y < -8) {
          this.burrowDustTimer -= dt;
          const movingUnderground = Math.hypot(this.vx, this.vz) > 12;
          if (this.burrowDustTimer <= 0 && movingUnderground) {
            this.burrowDustTimer = this.isSprinting ? 0.08 : 0.13;
            world.vfx.spawnRubbleBurst(this.x, 4, this.z, 3, 0.42, 0.30, 0.18);
          }
        }
      } else if (this.canLeap()) {
        if (this.isLeaping || this.y > 0) {
          this.leapTimer += dt;
          const prevY = this.y;
          this.vy -= 660 * dt;
          this.y += this.vy * dt;
          if (this.y <= 0) {
            this.y = 0;
            this.vy = 0;
            this.isLeaping = false;
            this.leapTimer = 0;
            this._crushBuildingsUnderFoot3D(world, prevY);
            if (world && world.city) {
              world.city.damageInCone3D(this.x, 0, this.z, 0, Math.PI, this.radius * 2.2, 90, 260, world.vfx);
            }
            if (world && world.military) {
              world.military.destroyInRadius3D(this.x, 0, this.z, this.radius * 2.4, 80, world);
            }
            if (world && world.vfx) {
              const gc = this.isBerserk ? [0.95, 0.20, 0.24] : [0.52, 0.24, 0.92];
              world.vfx.spawnShockwave(this.x, 6, this.z, this.radius * 2.6, gc[0], gc[1], gc[2], 0.38);
              world.vfx.spawnRubbleBurst(this.x, 8, this.z, 10, 0.58, 0.55, 0.52);
              world.vfx.addShake(this.isBerserk ? 9.5 : 7.0, 0.28);
            }
            if (world && world.sfx) world.sfx.playFootstep();
          }
        } else {
          this.y = 0;
          this.vy = 0;
          this.isLeaping = false;
          this.leapTimer = 0;
        }
        this.perchedBuilding = null;
      } else {
        this.y = 0;
        this.vy = 0;
        this.perchedBuilding = null;
      }

      // WASD / Analog Touch Joystick Ground & Flight XZ Movement
      let mx = typeof input.moveX === 'number' ? input.moveX : 0;
      let mz = typeof input.moveY === 'number' ? input.moveY : 0;
      if (input.up) mz -= 1;
      if (input.down) mz += 1;
      if (input.left) mx -= 1;
      if (input.right) mx += 1;

      const rawMag = Math.hypot(mx, mz);
      const warpLocked = Boolean(this.activeTeleport && !this.activeTeleport.warped);
      const bloomLocked = Boolean(this.canBloom() && (this.isBloomed || this.bloomBlend > 0.35));
      const dropkickLocked = Boolean(this.activeDropkick);
      const somersaultLocked = Boolean(this.activeSomersault);
      const overrideLocked = Boolean(this.movementOverride);
      const moving = !warpLocked && !bloomLocked && !dropkickLocked && !somersaultLocked && !overrideLocked && rawMag > 0.08;
      const wantsSprint = moving && Boolean(input.sprint) && !this.activeBeam;
      this.isSprinting = wantsSprint;
      this.sprintIntensity = MathUtil.lerp(this.sprintIntensity, wantsSprint ? 1 : 0, Math.min(1, dt * 8));

      if (overrideLocked) {
        this.vx = this.movementOverride.vx;
        this.vz = this.movementOverride.vz;
        if (typeof this.movementOverride.yaw === 'number') this.yaw = this.movementOverride.yaw;
        this.walkIntensity = 0;
        this.sprintIntensity = 0;
      } else if (somersaultLocked) {
        this.walkIntensity = 0;
        this.sprintIntensity = 0;
      } else if (dropkickLocked) {
        const dk = this.activeDropkick;
        const u = dk.elapsed / dk.duration;
        const rampUp = u < 0.14 ? Math.sin((u / 0.14) * Math.PI * 0.5) : 1;
        const rampDown = u > 0.84 ? Math.max(0, (1 - u) / 0.16) : 1;
        const spd = dk.speed * Math.max(0.18, rampUp * rampDown);
        this.vx = Math.sin(dk.yaw) * spd;
        this.vz = Math.cos(dk.yaw) * spd;
        this.yaw = dk.yaw;
        this.walkIntensity = 0;
        this.sprintIntensity = 0;
      } else if (moving) {
        const moveScale = Math.min(1, rawMag);
        this.walkIntensity = MathUtil.lerp(this.walkIntensity, this.isLeaping ? 0 : moveScale, Math.min(1, dt * 6));
        mx /= rawMag;
        mz /= rawMag;
        const flyMult = this.isAirborne() ? (this.def.capabilities?.flySpeedMultiplier ?? 1.45) : 1;
        const flySprintMult = (this.isAirborne() && wantsSprint) ? (this.def.capabilities?.flySprintMultiplier ?? 1) : 1;
        const burrowMult = this.isBurrowedNow() ? (this.def.capabilities?.burrowSpeedMultiplier ?? 1.55) : 1;
        const beamMult = this.activeBeam ? 0.42 : 1;
        const sprintMult = wantsSprint ? (this.def.stats.sprintSpeedMultiplier ?? 1.75) : 1;
        const berserkMult = (this.isBerserk && wantsSprint) ? (this.def.stats.berserkSprintMultiplier ?? 2.0) : (this.isBerserk ? 1.25 : 1);
        const speed = (this.def.stats.speed ?? 195) * flyMult * flySprintMult * burrowMult * beamMult * sprintMult * berserkMult * moveScale;

        if (this.isLeaping) {
          const curHoriz = Math.hypot(this.vx, this.vz);
          const airSpeed = Math.max(curHoriz, speed * 0.85);
          this.vx = MathUtil.lerp(this.vx, mx * airSpeed, Math.min(1, dt * 2.4));
          this.vz = MathUtil.lerp(this.vz, mz * airSpeed, Math.min(1, dt * 2.4));
        } else {
          this.vx = MathUtil.lerp(this.vx, mx * speed, Math.min(1, dt * 10));
          this.vz = MathUtil.lerp(this.vz, mz * speed, Math.min(1, dt * 10));
        }

        if (!this.activeBeam && !this.activeLonginus && this.clawTimer <= 0 && !this.tailSpinActive) {
          const moveYaw = Math.atan2(mx, mz);
          this.yaw = MathUtil.turnTowards(this.yaw, moveYaw, 5.6 * dt, 9, dt);
        }

        const prevPhase = this.walkPhase;
        const cadence = this.def.stats.walkCadence ?? Math.PI; // 60 BPM universal step rate (1 step = pi rad)
        const sprintCadenceMult = wantsSprint ? (this.def.stats.sprintCadenceMultiplier ?? 1.55) : 1;
        const berserkCadenceMult = (this.isBerserk && wantsSprint) ? 1.55 : 1;
        this.walkPhase += dt * (this.activeBeam ? cadence * 0.55 : cadence) * sprintCadenceMult * berserkCadenceMult;
        // Fire footstep shake, thud SFX, and dust burst right when swinging foot plants flat (pi/2, 3*pi/2, ...)
        const prevStrike = Math.floor((prevPhase + Math.PI * 0.5) / Math.PI);
        const currStrike = Math.floor((this.walkPhase + Math.PI * 0.5) / Math.PI);
        if (!this.isAirborne() && !this.isLeaping && prevStrike !== currStrike) {
          const strikeSide = (currStrike & 1) === 1 ? -1 : 1;
          const sinY = Math.sin(this.yaw);
          const cosY = Math.cos(this.yaw);
          const footWorldX = this.x + cosY * (strikeSide * 21) + sinY * 14;
          const footWorldZ = this.z - sinY * (strikeSide * 21) + cosY * 14;
          const shakeScale = wantsSprint ? 1.45 : 1;
          world.vfx.addShake((this.def.stats.footstepShake ?? 2.2) * shakeScale, this.def.stats.footstepShakeDuration ?? 0.14);
          if (world.sfx) world.sfx.playFootstep();
          if (world.military) world.military.destroyInRadius3D(this.x, this.y, this.z, this.radius * 1.42, 60, world);
          world.vfx.spawnParticle({
            x: footWorldX,
            y: 3,
            z: footWorldZ,
            vx: (Math.random() - 0.5) * (wantsSprint ? 52 : 32),
            vy: wantsSprint ? 22 : 14,
            vz: (Math.random() - 0.5) * (wantsSprint ? 52 : 32),
            size: wantsSprint ? 16 : 11,
            endSize: wantsSprint ? 34 : 22,
            r: this.isBurning ? 1.0 : 0.48,
            g: this.isBurning ? 0.42 : 0.51,
            b: this.isBurning ? 0.08 : 0.56,
            a: wantsSprint ? 0.52 : 0.40,
            emissive: this.isBurning ? 0.95 : 0,
            life: wantsSprint ? 0.56 : 0.46
          });
          if (this.isBurning && typeof world.vfx.spawnMoltenFootprint === 'function') {
            world.vfx.spawnMoltenFootprint(footWorldX, footWorldZ, this.yaw + strikeSide * 0.08, wantsSprint ? 1.15 : 1.0);
            for (let e = 0; e < 4; e++) {
              const eAng = Math.random() * Math.PI * 2;
              const eSpd = 35 + Math.random() * 75;
              world.vfx.spawnParticle({
                x: footWorldX + (Math.random() - 0.5) * 16,
                y: 4,
                z: footWorldZ + (Math.random() - 0.5) * 16,
                vx: Math.cos(eAng) * eSpd,
                vy: 45 + Math.random() * 85,
                vz: Math.sin(eAng) * eSpd,
                gravity: 160,
                size: 4.5 + Math.random() * 3.5,
                endSize: 1.0,
                r: 1.0, g: 0.38 + Math.random() * 0.36, b: 0.05,
                a: 0.95, emissive: 1.0,
                life: 0.42 + Math.random() * 0.24
              });
            }
          }
        }
      } else if (this.isLeaping) {
        this.vx = MathUtil.lerp(this.vx, 0, Math.min(1, dt * 0.6));
        this.vz = MathUtil.lerp(this.vz, 0, Math.min(1, dt * 0.6));
        this.walkIntensity = MathUtil.lerp(this.walkIntensity, 0, Math.min(1, dt * 7));
      } else {
        this.vx = MathUtil.lerp(this.vx, 0, Math.min(1, dt * 12));
        this.vz = MathUtil.lerp(this.vz, 0, Math.min(1, dt * 12));
        this.walkIntensity = MathUtil.lerp(this.walkIntensity, 0, Math.min(1, dt * 7));
        const neutralPhase = Math.round(this.walkPhase / Math.PI) * Math.PI;
        this.walkPhase = MathUtil.lerp(this.walkPhase, neutralPhase, Math.min(1, dt * 6));
        // Allow rooted Flower-Form Biollante to smoothly rotate aim with joystick/WASD while staying completely stationary
        if (bloomLocked && rawMag > 0.10 && !this.activeBeam) {
          const aimYaw = Math.atan2(mx / rawMag, mz / rawMag);
          this.yaw = MathUtil.turnTowards(this.yaw, aimYaw, 6.2 * dt, 10, dt);
        }
      }

      // Subtle pitch/roll when flying
      if (this.isAirborne()) {
        const targetPitch = MathUtil.clamp(-this.vy / 260, -0.35, 0.35);
        this.pitch = MathUtil.lerp(this.pitch, targetPitch, Math.min(1, dt * 6));
      } else {
        this.pitch = MathUtil.lerp(this.pitch, 0, Math.min(1, dt * 10));
      }

      this.x += this.vx * dt;
      this.z += this.vz * dt;

      this._resolveCollisions3D(dt, world);

      const pad = this.radius + 6;
      this.x = MathUtil.clamp(this.x, pad, world.city.width - pad);
      this.z = MathUtil.clamp(this.z, pad, world.city.depth - 28);

      world.city.crushTreesCircle(this.x, this.y, this.z, this.radius * 0.9, world.vfx);
      if (world.military && !this.isAirborne()) {
        world.military.destroyInRadius3D(this.x, this.y, this.z, this.radius * 1.12, 48, world);
      }
      this._updateTail(dt);
    }

    _forEachNearbyBuilding(city, pad, fn) {
      const cellSize = city.cellSize || 264;
      const hasGrid = Array.isArray(city.grid) && city.gridCols > 0;
      if (hasGrid) {
        const c0 = MathUtil.clamp(Math.floor((this.x - pad) / cellSize), 0, city.gridCols - 1);
        const c1 = MathUtil.clamp(Math.floor((this.x + pad) / cellSize), 0, city.gridCols - 1);
        const r0 = MathUtil.clamp(Math.floor((this.z - pad) / cellSize), 0, city.gridRows - 1);
        const r1 = MathUtil.clamp(Math.floor((this.z + pad) / cellSize), 0, city.gridRows - 1);
        const qId = ++city._queryStamp;
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const list = city.grid[r * city.gridCols + c];
            for (let i = 0; i < list.length; i++) {
              const b = list[i];
              if (b._qId === qId) continue;
              b._qId = qId;
              fn(b);
            }
          }
        }
      } else {
        const buildings = city.buildings;
        for (let i = 0; i < buildings.length; i++) {
          fn(buildings[i]);
        }
      }
    }

    _findLandingSupport3D(city, prevY) {
      let roofY = 0;
      let roofBuilding = null;
      const perchRadius = this.radius * 0.72;
      this._forEachNearbyBuilding(city, this.radius + 40, (b) => {
        if (b.destroyed) return;
        const bHeight = city.getCurrentHeight(b);
        if (prevY < bHeight - 16) return;
        const closestX = Math.max(b.x, Math.min(this.x, b.x + b.w));
        const closestZ = Math.max(b.z, Math.min(this.z, b.z + b.d));
        const dx = this.x - closestX;
        const dz = this.z - closestZ;
        if (dx * dx + dz * dz <= perchRadius * perchRadius && bHeight > roofY) {
          roofY = bHeight;
          roofBuilding = b;
        }
      });
      return { roofY, building: roofBuilding };
    }

    _crushBuildingsUnderFoot3D(world, prevY) {
      if (this.activeSomersault && !this.activeSomersault.landed) return;
      const city = world.city;
      const crushRadius = this.radius * 1.05;
      let crushedAny = 0;
      let maxHitY = 12;
      this._forEachNearbyBuilding(city, this.radius + 45, (b) => {
        if (b.destroyed) return;
        const bHeight = city.getCurrentHeight(b);
        if (prevY < bHeight - 28 || this.y > bHeight + 10) return;
        const closestX = Math.max(b.x, Math.min(this.x, b.x + b.w));
        const closestZ = Math.max(b.z, Math.min(this.z, b.z + b.d));
        const dx = this.x - closestX;
        const dz = this.z - closestZ;
        if (dx * dx + dz * dz <= crushRadius * crushRadius) {
          city.damageBuilding(b, b.hp + 9999, world.vfx);
          crushedAny++;
          maxHitY = Math.max(maxHitY, Math.min(bHeight * 0.6, 48));
        }
      });
      if (crushedAny > 0 && world.vfx) {
        world.vfx.addShake(11.5, 0.36);
        world.vfx.spawnShockwave(this.x, maxHitY, this.z, this.radius * 2.8, 1.0, 0.68, 0.22, 0.48);
        world.vfx.spawnRubbleBurst(this.x, maxHitY, this.z, 12, 0.62, 0.58, 0.55);
        if (world.sfx) world.sfx.playExplosion(1.3);
      }
      return crushedAny;
    }

    _resolveCollisions3D(dt, world) {
      const baseStompDps = this.def.stats.stompDps ?? 46;
      const activeStompDps = this.isSprinting
        ? baseStompDps * (this.def.stats.sprintStompDpsMultiplier ?? 3.2)
        : baseStompDps;
      const moveSpeed = Math.hypot(this.vx, this.vz);
      const ramReadySpeed = (this.def.stats.speed ?? 62) * 1.15;
      const ramCooldown = this.def.stats.ramImpactCooldown ?? 0.34;
      const ramDamage = this.def.stats.ramImpactDamage ?? 165;
      const deepBurrow = this.canBurrow() && this.y < -28;
      const isLight = this.isLightWeight();
      if (this.activeSomersault && !this.activeSomersault.landed) return;
      const city = world.city;

      this._forEachNearbyBuilding(city, this.radius + 120, (b) => {
        if (b.destroyed) return;

        // Flying Kaiju soaring above (or light flyer perched on top of) a building's roof clear it cleanly
        const bHeight = city.getCurrentHeight(b);
        if (this.y >= bHeight + 4 || (isLight && this.y >= bHeight - 4)) return;

        const closestX = Math.max(b.x, Math.min(this.x, b.x + b.w));
        const closestZ = Math.max(b.z, Math.min(this.z, b.z + b.d));
        const dx = this.x - closestX;
        const dz = this.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < this.radius * this.radius) {
          if (deepBurrow) {
            // Subterranean tunneling undermines foundations from beneath without wall blocking
            const drillDps = this.isSprinting ? 260 : 145;
            city.damageBuilding(b, drillDps * dt, world.vfx);
            return;
          }

          city.damageBuilding(b, activeStompDps * dt, world.vfx);

          // Holding Shift while moving (or executing Showa Flying Dropkick) slams straight through buildings!
          if ((this.activeDropkick || (this.isSprinting && moveSpeed >= ramReadySpeed)) && !b.destroyed) {
            const activeCooldown = this.activeDropkick ? 0.12 : ramCooldown;
            const activeDmg = this.activeDropkick ? (this.activeDropkick.damage ?? 230) : ramDamage;
            if (this.simTime - (b._lastRamAt ?? -99) >= activeCooldown) {
              b._lastRamAt = this.simTime;
              city.damageBuilding(b, activeDmg, world.vfx);
              world.vfx.addShake(this.activeDropkick ? 9.5 : (this.def.stats.ramShake ?? 6.2), 0.24);
              world.vfx.spawnShockwave(closestX, Math.max(8, this.y + 24), closestZ, this.radius * 1.9, 1.0, 0.72, 0.26, 0.36);
              world.vfx.spawnRubbleBurst(closestX, Math.min(bHeight * 0.65, this.y + 68), closestZ, this.activeDropkick ? 12 : 7, 0.65, 0.62, 0.58);
              if (world.sfx) world.sfx.playBuildingHit();
            }
          }

          if (!b.destroyed) {
            const dist = Math.sqrt(distSq) || 0.001;
            const overlap = this.radius - dist;
            if (dist > 0.001) {
              this.x += (dx / dist) * overlap;
              this.z += (dz / dist) * overlap;
            } else {
              const left = Math.abs(this.x - b.x);
              const right = Math.abs(b.x + b.w - this.x);
              const top = Math.abs(this.z - b.z);
              const bottom = Math.abs(b.z + b.d - this.z);
              const m = Math.min(left, right, top, bottom);
              if (m === left) this.x = b.x - this.radius;
              else if (m === right) this.x = b.x + b.w + this.radius;
              else if (m === top) this.z = b.z - this.radius;
              else this.z = b.z + b.d + this.radius;
            }
          }
        }
      });
    }

    _updateTail(dt) {
      const baseDist = this.radius * 0.52;
      const tailBaseY = this.def.stats.tailBaseY ?? 17;
      const bodySpinYaw = this.yaw + (this.tailSpinActive ? this.tailSpinOffset : 0);
      const prevSpinYaw = this._prevTailBodyYaw ?? bodySpinYaw;
      const deltaSpin = bodySpinYaw - prevSpinYaw;
      this._prevTailBodyYaw = bodySpinYaw;

      // Carry tail segments through active body spin with progressive outer-tip give for colossal mass feel
      if (this.tailSpinActive && Math.abs(deltaSpin) > 0.0001) {
        const len = this.tail.length;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const seg = this.tail[i];
          const carryD = deltaSpin * (1 - t * 0.16);
          const cosD = Math.cos(carryD);
          const sinD = Math.sin(carryD);
          const dx = seg.x - this.x;
          const dz = seg.z - this.z;
          seg.x = this.x + (dx * cosD + dz * sinD);
          seg.z = this.z + (-dx * sinD + dz * cosD);
        }
      }

      let anchorX = this.x - Math.sin(bodySpinYaw) * baseDist;
      let anchorY = this.y + tailBaseY;
      let anchorZ = this.z - Math.cos(bodySpinYaw) * baseDist;

      const whipDuration = this.tailWhipDuration || this.def.abilities.sweep?.animDuration || 0.34;
      const isWhipping = this.tailWhipTimer > 0;
      const whipProgress = isWhipping ? 1 - this.tailWhipTimer / whipDuration : 0;
      const tailDir = this.tailSide || 1;
      let whipOffset = 0;
      let spinVel = 0;
      if (isWhipping) {
        if (this.tailSpinActive) {
          if (whipProgress < 0.25) {
            const w = Math.sin((whipProgress / 0.25) * Math.PI * 0.5);
            whipOffset = tailDir * w * 0.34;
          } else if (whipProgress < 0.78) {
            spinVel = Math.sin(((whipProgress - 0.25) / 0.53) * Math.PI);
            whipOffset = -tailDir * spinVel * 0.56;
          } else {
            // Heavy elastic follow-through arc as colossal tail brakes after the spin
            const ft = Math.sin(((whipProgress - 0.78) / 0.22) * Math.PI);
            whipOffset = tailDir * ft * 0.56;
          }
        } else if (whipProgress < 0.28) {
          whipOffset = -tailDir * Math.sin((whipProgress / 0.28) * Math.PI * 0.5) * 0.58;
        } else {
          whipOffset = tailDir * Math.sin(((whipProgress - 0.28) / 0.72) * Math.PI) * 1.65;
        }
      }

      for (let i = 0; i < this.tail.length; i++) {
        const seg = this.tail[i];
        const t = i / this.tail.length;
        const sway = Math.sin(this.walkPhase - i * 0.38) * (0.09 + t * 0.16) * (this.tailSpinActive ? 0.15 : 1);
        const curveFactor = this.tailSpinActive ? (0.24 + Math.pow(t, 1.35) * 1.12) : (0.85 + t * 0.45);
        const desiredYaw = bodySpinYaw + Math.PI + sway + whipOffset * curveFactor;
        const targetX = anchorX + Math.sin(desiredYaw) * this.tailSegLength;
        const targetZ = anchorZ + Math.cos(desiredYaw) * this.tailSegLength;
        const spinLift = this.tailSpinActive ? spinVel * t * 9 : 0;
        const targetY = this.y + tailBaseY * (1 - t * 0.72) + spinLift + Math.sin(this.walkPhase - i * 0.35) * 1.6;

        const followRate = this.tailSpinActive ? 28 : (isWhipping ? 38 : 14);
        seg.x += (targetX - seg.x) * Math.min(1, dt * followRate);
        seg.y += (targetY - seg.y) * Math.min(1, dt * (this.tailSpinActive ? 18 : 14));
        seg.z += (targetZ - seg.z) * Math.min(1, dt * followRate);

        const dx = seg.x - anchorX;
        const dz = seg.z - anchorZ;
        const d = Math.hypot(dx, dz) || 1;
        seg.x = anchorX + (dx / d) * this.tailSegLength;
        seg.z = anchorZ + (dz / d) * this.tailSegLength;

        anchorX = seg.x;
        anchorY = seg.y;
        anchorZ = seg.z;
      }
    }

    render3D(renderer, time) {
      this.def.render3D(renderer, this, time);
      window.Kaiju3D.Abilities.renderActiveBeam3D(renderer, this, time);
    }
  }

  return { register, get, list, KaijuInstance3D };
})();
