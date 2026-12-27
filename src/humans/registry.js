window.Kaiju3D = window.Kaiju3D || {};

/**
 * Street-scale playable humans. Separate from the kaiju registry so the
 * HUD can keep two dropdowns and the camera can switch scale cleanly.
 */
window.Kaiju3D.HumanRegistry = (function () {
  const MathUtil = window.Kaiju3D.Math;
  const registry = new Map();

  function register(definition) {
    if (!definition || !definition.id) {
      throw new Error('Human definition must include an id');
    }
    registry.set(definition.id, definition);
  }

  function get(id) {
    return registry.get(id) || null;
  }

  function list() {
    return Array.from(registry.values());
  }

  class HumanInstance3D {
    constructor(def, x, z) {
      this.def = def;
      this.id = def.id;
      this.scaleKind = 'human';
      this.x = x;
      this.y = 0;
      this.z = z;
      this.groundY = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.radius = def.stats.radius ?? 0.38;
      this.height = def.stats.height ?? 1.82;
      this.yaw = Math.PI;
      this.pitch = 0;
      this.roll = 0;
      this.visualPitch = 0;
      this.visualRoll = 0;
      this.visualTorsoTwist = 0;
      this.flapOpen = 0;
      this.hoverBlend = 0;
      this.aimElev = 0;
      this.beamRecoverTimer = 0;
      this.landSquashTimer = 0;
      this.energy = def.stats.maxEnergy ?? 100;
      this.maxEnergy = def.stats.maxEnergy ?? 100;
      this.hp = def.stats.maxHp ?? 100;
      this.maxHp = def.stats.maxHp ?? 100;
      this.walkPhase = 0;
      this.walkIntensity = 0;
      this.isSprinting = false;
      this.sprintIntensity = 0;
      this.simTime = 0;
      this.cooldowns = { beam: 0, chest: 0, sweep: 0, melee: 0, roar: 0, grab: 0 };
      this.activeBeam = null;
      this.activeChest = null;
      this.activeMechaFire = null;
      this.beamFiring = false;
      this.beamChargeRatio = 0;
      this.chestChargeRatio = 0;
      this.jumpCharge = 0;
      this.jumpHoldTime = 0;
      this.wasJumpChargeHeld = false;
      this.isChargedJumping = false;
      this.heldCar = null;
      this.heldEnemy = null;
      this.grabArmSide = 1;
      this.grabHandLocal = null;
      this.liftTimer = 0;
      this.liftDuration = 0.38;
      this.liftStart = null;
      this.gammaSmashTimer = 0;
      this.gammaSmashDuration = 0.44;
      this.pendingGammaBlast = null;
      this.fireArmSide = 1;
      this.blastArmSide = 0;
      this.fireArmTimer = 0;
      this.palmBeam = null;
      this.slamState = null;
      this.slamImpact = false;
      this.slamTarget = null;
      this.landPoseTimer = 0;
      this.isFlying = false;
      this.landing = false;
      this.lastSpaceTap = -10;
      this.isBurrowed = false;
      this.isBurning = false;
      this.isBloomed = false;
      this.clawTimer = 0;
      this.clawDuration = 0.28;
      this.clawSide = 1;
      this.clawKind = 'punch';
      this.roarTimer = 0;
      this.ashWeapon = 'shotgun';
      this.drivingCar = null;
      this.swapTimer = 0;
      this.groovyTimer = 0;
      this.beamRecoil = 0;
      this.necroTimer = 0;
      this.meleeTimer = 0;
      this.sawRevTimer = 0;
      this.sawBuzzTimer = 0;
      this.pendingPortalCar = null;
      this.portalEffect = null;
      this.jumpQueued = false;
      this.gunTick = 0;
      this.hurtFlash = 0;
      this.mouthPos = { x: x, y: 1.45, z: z };
      this.projectiles = Array.from({ length: 28 }, () => ({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        traveled: 0,
        range: 180,
        damage: 10,
        buildingDamage: 1.4,
        markKind: 'bullet'
      }));
    }

    canFly() { return !(this.def.capabilities && this.def.capabilities.canFly === false); }
    canChargeJump() { return Boolean(this.def.capabilities && this.def.capabilities.chargeJump); }
    canGrabCars() { return Boolean(this.def.capabilities && this.def.capabilities.canGrabCars); }
    canBurrow() { return false; }
    canTeleport() { return false; }
    canBurn() { return false; }
    canBloom() { return false; }
    canGrab() { return Boolean(this.def.capabilities && this.def.capabilities.canGrab); }
    canDrive() { return Boolean(this.def.capabilities && this.def.capabilities.drivingCapable); }
    canDamageBuildings() { return Boolean(this.def.capabilities && this.def.capabilities.canDamageBuildings); }
    isPoweredArmor() { return Boolean(this.def.capabilities && this.def.capabilities.poweredArmor) || this.id === 'ironman' || this.id === 'ironmonger'; }
    isArticulatedHuman() { return this.isPoweredArmor() || Boolean(this.def.capabilities && (this.def.capabilities.gammaHulk || this.def.capabilities.normalHuman)); }

    _playStepSfx(world, sprint = false) {
      if (!world || !world.sfx) return;
      if (this.isPoweredArmor() && typeof world.sfx.playArmorStep === 'function') world.sfx.playArmorStep(sprint);
      else if (this.id === 'hulk' && typeof world.sfx.playHulkStep === 'function') world.sfx.playHulkStep(sprint);
      else if ((this.id === 'hulk' || this.id === 'ash') && typeof world.sfx.playFootstep === 'function') world.sfx.playFootstep();
    }

    _playPunchSfx(world, hit = true) {
      if (!world || !world.sfx) return;
      if (this.id === 'hulk' && typeof world.sfx.playHulkPunch === 'function') world.sfx.playHulkPunch(hit);
      else if (typeof world.sfx.playPunch === 'function') world.sfx.playPunch(hit);
    }
    hasSpaceAbility() { return this.canFly() || this.canChargeJump(); }
    isAirborne() { return this.isFlying || this.landing || this.y > (this.groundY ?? 0) + 0.08; }
    isBurrowedNow() { return false; }

    jump(world) {
      if (this.drivingCar) return false;
      if (this.canChargeJump()) return false;
      if (this.isFlying || this.landing || this.slamState) return false;
      if (this.y > (this.groundY ?? 0) + 0.08 || this.vy > 0.4) return false;
      this.vy = this.def.stats.jumpSpeed ?? 7.4;
      this.y = (this.groundY ?? 0) + 0.02;
      if (world && world.vfx && this.isPoweredArmor()) {
        if (typeof world.vfx.spawnShockwave === 'function') {
          world.vfx.spawnShockwave(this.x, this.y + 0.04, this.z, 1.45, 0.82, 0.94, 1.0, 0.22);
        }
        if (typeof world.vfx.spawnParticle === 'function') {
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            world.vfx.spawnParticle({
              x: this.x + Math.cos(a) * 0.28,
              y: this.y + 0.08,
              z: this.z + Math.sin(a) * 0.28,
              vx: Math.cos(a) * 2.2,
              vy: 0.75 + Math.random() * 0.6,
              vz: Math.sin(a) * 2.2,
              size: 0.09, endSize: 0.22,
              r: 0.82, g: 0.90, b: 0.98, a: 0.68,
              life: 0.24
            });
          }
        }
        world.vfx.addShake(0.14, 0.09);
      }
      return true;
    }

    startFlight(world) {
      if (!this.canFly()) return false;
      this.isFlying = true;
      this.landing = false;
      this.vy = Math.max(this.vy, 3.6);
      this.y = Math.max(this.y, (this.groundY ?? 0) + 0.12);
      if (world && world.vfx && this.isPoweredArmor()) {
        if (typeof world.vfx.spawnShockwave === 'function') {
          world.vfx.spawnShockwave(this.x, this.y + 0.04, this.z, 1.45, 0.82, 0.94, 1.0, 0.22);
        }
        if (typeof world.vfx.spawnParticle === 'function') {
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            world.vfx.spawnParticle({
              x: this.x + Math.cos(a) * 0.28,
              y: this.y + 0.08,
              z: this.z + Math.sin(a) * 0.28,
              vx: Math.cos(a) * 2.2,
              vy: 0.75 + Math.random() * 0.6,
              vz: Math.sin(a) * 2.2,
              size: 0.09, endSize: 0.22,
              r: 0.82, g: 0.90, b: 0.98, a: 0.68,
              life: 0.24
            });
          }
        }
        world.vfx.addShake(0.14, 0.09);
      }
      return true;
    }

    beginLanding() {
      return this.isFlying;
    }

    handleSpacePress(world) {
      if (this.canChargeJump()) return true;
      if (this.isFlying) return true;
      const now = this.simTime;
      if (now - this.lastSpaceTap <= 0.34) {
        this.lastSpaceTap = -10;
        return this.startFlight(world);
      }
      this.lastSpaceTap = now;
      return this.jump(world);
    }

    toggleFlight(world) {
      return this.handleSpacePress(world);
    }

    _launchQuickJump(world) {
      if (this.slamState || this.y > (this.groundY ?? 0) + 0.24) return false;
      this.jumpBoundSide = (this.jumpBoundSide === 1 ? -1 : 1);
      const tapVy = this.def.stats.jumpSpeed ?? 11.6;
      this.vy = tapVy;
      this.y = (this.groundY ?? 0) + 0.04;
      this.isChargedJumping = false;
      this.jumpCharge = 0;
      this.jumpHoldTime = 0;
      if (world && world.vfx) {
        world.vfx.addShake(0.28, 0.10);
        if (typeof world.vfx.spawnShockwave === 'function') {
          world.vfx.spawnShockwave(this.x, this.y + 0.04, this.z, 1.65, 0.36, 0.96, 0.36, 0.18);
        }
      }
      if (world && world.sfx && typeof world.sfx.playHulkJump === 'function') {
        world.sfx.playHulkJump(0.12, false);
      }
      return true;
    }

    _launchChargedJump(world, sprint) {
      if (this.slamState || this.y > (this.groundY ?? 0) + 0.24) {
        this.jumpCharge = 0;
        return false;
      }
      const c = MathUtil.clamp(this.jumpCharge || 0.14, 0.14, 1.0);
      this.jumpBoundSide = (this.jumpBoundSide === 1 ? -1 : 1);
      const minVy = this.def.stats.minChargeJumpSpeed ?? 15.0;
      const maxVy = this.def.stats.maxChargeJumpSpeed ?? 39.0;
      const sprintBonus = sprint ? (this.def.stats.jumpSprintDistanceMult ?? 1.75) : 1.0;
      const fwdSpd = (7.5 + c * 25.0) * sprintBonus;
      const fx = Math.sin(this.yaw);
      const fz = Math.cos(this.yaw);
      const curFwd = this.vx * fx + this.vz * fz;
      const addFwd = Math.max(0, fwdSpd - curFwd);
      this.vx += fx * addFwd;
      this.vz += fz * addFwd;
      this.vy = minVy + c * (maxVy - minVy);
      this.y = (this.groundY ?? 0) + 0.08;
      this.isChargedJumping = true;
      this.jumpCharge = 0;
      if (world && world.vfx) {
        world.vfx.addShake(0.6 + c * 1.4, 0.16);
        if (typeof world.vfx.spawnShockwave === 'function') {
          world.vfx.spawnShockwave(this.x, this.y + 0.06, this.z, 2.2 + c * 5.2, 0.36, 0.96, 0.36, 0.28);
        }
        if (c > 0.45 && typeof world.vfx.spawnSurfaceMark === 'function') {
          world.vfx.spawnSurfaceMark({ kind: 'crack', x: this.x, y: this.y + 0.02, z: this.z, nx: 0, ny: 1, nz: 0, life: 12 });
        }
      }
      if (world && world.sfx && typeof world.sfx.playHulkJump === 'function') {
        world.sfx.playHulkJump(c, sprint);
      }
      return true;
    }

    _executeGammaSmash(world, ability, chargeFrac, skipRoar = false, keepAnim = false) {
      const frac = MathUtil.clamp(chargeFrac || 0, 0, 1);
      const tier = frac >= 0.94 ? 4 : frac >= 0.65 ? 3 : frac >= 0.34 ? 2 : 1;
      const meleeR = (this.def.abilities.melee && this.def.abilities.melee.range) || 2.8;
      const radius = tier === 4
        ? (ability.tier4Radius ?? 310)
        : tier === 3
          ? meleeR * 10
          : tier === 2
            ? meleeR * 5
            : meleeR * 3;
      const unitDmg = tier === 4 ? 950 : tier === 3 ? 420 : tier === 2 ? 240 : 140;
      const bldDmg = tier === 4 ? (ability.tier4BuildingDamage ?? 720) : tier === 3 ? 320 : tier === 2 ? 140 : 55;
      const knock = tier === 4 ? 48 : tier === 3 ? 32 : tier === 2 ? 24 : 16;

      if (world.soldiers && typeof world.soldiers.damageInRadius === 'function') {
        world.soldiers.damageInRadius(this.x, this.y + 0.5, this.z, radius, unitDmg, world, knock);
      }
      if (world.city) {
        if (tier >= 4) {
          world.city.damageInCone3D(this.x, 0, this.z, 0, Math.PI, radius, 280, bldDmg, world.vfx);
          if (typeof world.city.crushTreesCircle === 'function') {
            world.city.crushTreesCircle(this.x, 0, this.z, radius * 0.92, world.vfx);
          }
          if (world.military && typeof world.military.destroyInRadius3D === 'function') {
            world.military.destroyInRadius3D(this.x, 60, this.z, radius + 45, 280, world);
          }
        } else if (typeof world.city.damageInCone3D === 'function' && this.canDamageBuildings()) {
          world.city.damageInCone3D(this.x, 0, this.z, 0, Math.PI, radius, 120, bldDmg, world.vfx);
        }
        if (world.city.cars) {
          for (let i = 0; i < world.city.cars.length; i++) {
            const car = world.city.cars[i];
            if (!car.alive) continue;
            if (Math.hypot(car.x - this.x, car.z - this.z) <= radius + 2.2) {
              world.city.damageCar(car, unitDmg, world.vfx);
            }
          }
        }
      }

      if (world.vfx) {
        if (tier === 4 && typeof world.vfx.spawnGammaBlast === 'function') {
          world.vfx.spawnGammaBlast(this.x, Math.max(12, this.y), this.z, radius);
        } else {
          const swRgb = tier >= 3 ? [0.24, 1.0, 0.30] : tier === 2 ? [0.34, 0.98, 0.36] : [0.48, 0.96, 0.44];
          world.vfx.addShake(tier === 3 ? 9.5 : tier === 2 ? 6.2 : 3.5, tier === 3 ? 0.42 : 0.28);
          if (typeof world.vfx.spawnShockwave === 'function') {
            world.vfx.spawnShockwave(this.x, this.y + 0.12, this.z, radius * 1.15, swRgb[0], swRgb[1], swRgb[2], 0.42 + tier * 0.08);
            if (tier >= 2) {
              world.vfx.spawnShockwave(this.x, this.y + 0.35, this.z, radius * 0.72, 0.78, 1.0, 0.56, 0.36);
            }
          }
          if (tier === 3 && typeof world.vfx.spawnGammaCracks === 'function') {
            world.vfx.spawnGammaCracks(this.x, this.z, radius * 0.96, 22, 22, 0.68);
          }
          const pCount = 10 + tier * 6;
          for (let k = 0; k < pCount; k++) {
            const ang = (k / pCount) * Math.PI * 2 + Math.random() * 0.2;
            const spd = (3.5 + tier * 3.8) * (0.6 + Math.random() * 0.7);
            world.vfx.spawnParticle({
              x: this.x + Math.cos(ang) * 0.6,
              y: this.y + 0.18,
              z: this.z + Math.sin(ang) * 0.6,
              vx: Math.cos(ang) * spd,
              vy: 2.4 + tier * 2.2 + Math.random() * 3.0,
              vz: Math.sin(ang) * spd,
              gravity: 14,
              size: 0.18 + tier * 0.14,
              endSize: 0.42 + tier * 0.25,
              r: k % 2 === 0 ? 0.32 : 0.55,
              g: 1.0,
              b: k % 2 === 0 ? 0.34 : 0.48,
              a: 0.88,
              emissive: 1.5,
              life: 0.34 + tier * 0.08
            });
          }
        }
      }
      if (!keepAnim) {
        this.gammaSmashTimer = 0.44;
        this.gammaSmashDuration = 0.44;
        this.clawKind = 'clap';
        this.clawTimer = 0.42;
        this.clawDuration = 0.42;
      }
      this.landPoseTimer = Math.max(this.landPoseTimer, tier >= 3 ? 0.58 : 0.36);
      if (world.sfx && typeof world.sfx.playGammaSmash === 'function') {
        world.sfx.playGammaSmash(tier, skipRoar);
      }
    }

    canTrigger(slotKey) {
      const ability = this.def.abilities[slotKey];
      if (!ability) return { ok: false, reason: 'No ability' };
      if (!ability.restartable && (this.cooldowns[slotKey] ?? 0) > 0) return { ok: false, reason: 'Cooldown' };
      if (this.activeBeam && slotKey === 'beam') return { ok: false, reason: 'Active' };
      if ((this.activeChest || this.pendingGammaBlast) && slotKey === 'chest') return { ok: false, reason: 'Active' };
      const cost = ability.energyCost ?? 0;
      if (this.energy < cost) return { ok: false, reason: 'Low energy' };
      return { ok: true };
    }

    triggerAbility(slotKey, world) {
      if (slotKey === 'grab') {
        if ((this.cooldowns.grab || 0) > 0) return false;
        if (this.canDrive() && world && world.city) {
          if (this.drivingCar) {
            const car = this.drivingCar;
            const exitX = car.x - Math.cos(car.yaw) * 1.65;
            const exitZ = car.z + Math.sin(car.yaw) * 1.65;
            const safe = typeof world.city.resolveHumanoidBuildingCollision === 'function'
              ? world.city.resolveHumanoidBuildingCollision(exitX, exitZ, this.radius, car.y, car.y)
              : world.city.resolveCircleCollision(exitX, exitZ, this.radius);
            car.driver = null;
            this.drivingCar = null;
            this.x = MathUtil.clamp(safe.x, 1, world.city.width - 1);
            this.z = MathUtil.clamp(safe.z, 1, world.city.depth - 1);
            this.groundY = typeof world.city.getHumanoidSupportY === 'function'
              ? world.city.getHumanoidSupportY(this.x, this.z, this.radius, car.y + 0.5, car.y + 0.5)
              : 0;
            this.y = this.groundY;
            this.vx = 0;
            this.vy = 0;
            this.vz = 0;
            this.yaw = car.yaw;
            this.cooldowns.grab = 0.28;
            if (world.sfx && typeof world.sfx.stopCarEngine === 'function') world.sfx.stopCarEngine();
            return true;
          }
          const nearCar = typeof world.city.findNearestDrivableCar === 'function'
            ? world.city.findNearestDrivableCar(this.x, this.z, 5.4)
            : null;
          if (nearCar) {
            this.drivingCar = nearCar;
            nearCar.driver = this;
            this.x = nearCar.x;
            this.y = nearCar.y;
            this.z = nearCar.z;
            this.yaw = nearCar.yaw;
            this.vx = 0;
            this.vy = 0;
            this.vz = 0;
            this.activeBeam = null;
            this.beamFiring = false;
            this.necroTimer = 0;
            this.cooldowns.grab = 0.28;
            if (world.sfx && typeof world.sfx.startCarEngine === 'function') world.sfx.startCarEngine();
            return true;
          }
          if (world.vfx && typeof world.vfx.spawnFloatingText === 'function') {
            world.vfx.spawnFloatingText(this.x, this.y + 2.1, this.z, 'No car nearby', '#94a3b8', 1.15, 0.9);
          }
          return false;
        }
        if (!this.canGrab()) return false;
        if (this.canGrabCars() && world && world.city) {
          if (this.heldCar) {
            const throwSpeed = this.def.stats.throwSpeed ?? 34;
            let dx = Math.sin(this.yaw);
            let dz = Math.cos(this.yaw);
            let dy = 0.22;
            if (world.aim) {
              const ax = world.aim.x - this.x;
              const ay = world.aim.y - (this.y + 2.4);
              const az = world.aim.z - this.z;
              const len = Math.hypot(ax, ay, az);
              if (len > 0.25) {
                dx = ax / len;
                dy = MathUtil.clamp(ay / len + 0.16, 0.06, 0.65);
                dz = az / len;
              }
            }
            const car = this.heldCar;
            car.x = this.x + dx * 1.1;
            car.y = this.y + 2.3;
            car.z = this.z + dz * 1.1;
            world.city.throwCar(car, dx * throwSpeed + this.vx * 0.3, Math.max(5.0, dy * throwSpeed), dz * throwSpeed + this.vz * 0.3);
            this.heldCar = null;
            this.liftTimer = 0;
            world.city.activeHeldCar = null;
            this.clawTimer = 0.44;
            this.clawDuration = 0.44;
            this.clawKind = 'throw';
            this.cooldowns.grab = 0.24;
            this._playPunchSfx(world, true);
            return true;
          }
          const soldiers = world.soldiers;
          if (soldiers && soldiers.held) {
            const okS = soldiers.tryGrab(this, world);
            if (okS) this.cooldowns.grab = 0.18;
            return okS;
          }
          const nearCar = world.city.findNearestCar(this.x, this.z, this.def.stats.carGrabRange ?? 4.8);
          if (nearCar) {
            const liftOrigin = { x: nearCar.x, y: 0.4, z: nearCar.z };
            const grabbed = world.city.pickupCar(nearCar);
            if (grabbed) {
              this.heldCar = grabbed;
              this.liftStart = liftOrigin;
              this.liftDuration = 0.38;
              this.liftTimer = 0.38;
              world.city.activeHeldCar = grabbed;
              this.cooldowns.grab = 0.22;
              this._playPunchSfx(world, false);
              return true;
            }
          }
        }
        const soldiers = world && world.soldiers;
        if (!soldiers) return false;
        const ok = soldiers.tryGrab(this, world);
        if (ok) this.cooldowns.grab = 0.18;
        return ok;
      }

      const check = this.canTrigger(slotKey);
      if (!check.ok) return false;
      const ability = this.def.abilities[slotKey];
      if (!ability) return false;
      if (this.drivingCar && ability.kind !== 'groovy') return false;

      if (ability.kind === 'weaponSwap') {
        this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
        this.cooldowns[slotKey] = ability.cooldown ?? 0.36;
        this.ashWeapon = this.ashWeapon === 'chainsaw' ? 'shotgun' : 'chainsaw';
        this.swapTimer = 0.36;
        this.sawBuzzTimer = 0;
        if (this.ashWeapon === 'chainsaw') {
          this.sawRevTimer = 0.72;
          if (world && world.sfx && typeof world.sfx.updateChainsawLoop === 'function') {
            world.sfx.updateChainsawLoop(1.0, false);
          }
        } else {
          this.sawRevTimer = 0;
          if (world && world.sfx && typeof world.sfx.stopChainsawLoop === 'function') {
            world.sfx.stopChainsawLoop();
          }
          if (world && world.sfx && typeof world.sfx.playShotgunCock === 'function') {
            world.sfx.playShotgunCock(0.04);
          }
        }
        if (world && world.vfx && typeof world.vfx.spawnFloatingText === 'function') {
          world.vfx.spawnFloatingText(this.x, this.y + 2.15, this.z, this.ashWeapon === 'chainsaw' ? 'CHAINSAW!' : 'BOOMSTICK!', '#f59e0b', 1.3, 0.95);
        }
        return true;
      }

      if (ability.kind === 'necronomicon') {
        this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
        this.cooldowns[slotKey] = ability.cooldown ?? 7.0;
        this.necroTimer = 1.65;
        if (world && world.aim) {
          const adx = world.aim.x - this.x;
          const adz = world.aim.z - this.z;
          if (Math.hypot(adx, adz) > 0.4) this.yaw = Math.atan2(adx, adz);
        }
        let dist = 7.2;
        if (world && world.aim) {
          dist = MathUtil.clamp(Math.hypot(world.aim.x - this.x, world.aim.z - this.z), 4.5, 15.0);
        }
        let px = this.x + Math.sin(this.yaw) * dist;
        let pz = this.z + Math.cos(this.yaw) * dist;
        if (world && world.city && typeof world.city.resolveCircleCollision === 'function') {
          const safe = world.city.resolveCircleCollision(px, pz, 2.7);
          px = MathUtil.clamp(safe.x, 4, world.city.width - 4);
          pz = MathUtil.clamp(safe.z, 4, world.city.depth - 4);
        }
        const groundAtDrop = (world && world.city && typeof world.city.getStreetGroundY === 'function') ? world.city.getStreetGroundY(px, pz) : 0;
        this.portalEffect = { x: px, y: groundAtDrop + 16.5, z: pz, radius: 3.6, timer: 2.4 };
        this.pendingPortalCar = { delay: 0.92, x: px, z: pz, yaw: this.yaw + 0.35 };
        if (world && world.sfx) {
          if (typeof world.sfx.playAshSummonLine === 'function') world.sfx.playAshSummonLine();
          if (typeof world.sfx.playNecronomiconPortal === 'function') world.sfx.playNecronomiconPortal();
        }
        if (world && world.vfx && typeof world.vfx.spawnFloatingText === 'function') {
          world.vfx.spawnFloatingText(this.x, this.y + 2.25, this.z, 'Klaatu... Barada... Nikto!', '#6ee7b7', 1.55, 1.45);
        }
        return true;
      }

      if (ability.kind === 'ashAttack') {
        this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
        if (world && world.aim) {
          const adx = world.aim.x - this.x;
          const adz = world.aim.z - this.z;
          if (Math.hypot(adx, adz) > 0.35) this.yaw = Math.atan2(adx, adz);
        }
        if (this.ashWeapon === 'chainsaw') {
          this.cooldowns[slotKey] = 0.32;
          this.clawSide *= -1;
          this.meleeTimer = 0.34;
          this.clawTimer = 0.34;
          this.clawDuration = 0.34;
          this.clawKind = 'chainsaw';
          this.sawBuzzTimer = 1.25;
          const range = ability.slashRange ?? 4.1;
          const arc = ability.slashConeHalfAngle ?? 1.08;
          let hitCount = 0;
          if (world && world.soldiers && typeof world.soldiers.damageInArc === 'function') {
            hitCount = world.soldiers.damageInArc(this.x, this.z, this.yaw, range, arc, ability.slashDamage ?? 125, world, 11);
          }
          if (world && world.city && typeof world.city.damageCarsInArc === 'function') {
            if (world.city.damageCarsInArc(this.x, this.z, this.yaw, range, arc, 24, world.vfx) > 0) hitCount++;
          }
          if (world && world.vfx && typeof world.vfx.spawnParticle === 'function') {
            for (let k = 0; k < 10; k++) {
              const t = -0.85 + (k / 9) * 1.7;
              const ang = this.yaw + t * arc;
              const rr = range * (0.45 + Math.random() * 0.45);
              world.vfx.spawnParticle({
                x: this.x + Math.sin(ang) * rr,
                y: this.y + 1.05 + (Math.random() - 0.5) * 0.35,
                z: this.z + Math.cos(ang) * rr,
                vx: Math.sin(ang) * 4.5, vy: 1.5 + Math.random() * 1.8, vz: Math.cos(ang) * 4.5,
                size: 0.09, endSize: 0.02,
                r: 1.0, g: hitCount > 0 ? 0.35 : 0.78, b: 0.16, a: 0.95, emissive: 2.2, life: 0.18
              });
            }
            world.vfx.addShake(hitCount > 0 ? 0.55 : 0.22, 0.09);
          }
          if (world && world.sfx && typeof world.sfx.playChainsawSlash === 'function') {
            world.sfx.playChainsawSlash(hitCount > 0);
          }
          return true;
        }

        // Boomstick double-barrel buckshot cone blast (damage & knockback scale cleanly with range)
        this.cooldowns[slotKey] = ability.cooldown ?? 0.38;
        this.beamRecoil = 0.38;
        this.clawTimer = 0.22;
        this.clawDuration = 0.22;
        this.clawKind = 'punch';
        const range = ability.range ?? 14.5;
        const halfCone = ability.coneHalfAngle ?? 0.44;
        const baseDmg = ability.damage ?? 96;
        let hitSomething = false;
        if (world && world.soldiers && Array.isArray(world.soldiers.units)) {
          for (let i = 0; i < world.soldiers.units.length; i++) {
            const u = world.soldiers.units[i];
            if (!u.active || u.state === 'ragdoll') continue;
            const dx = u.x - this.x;
            const dz = u.z - this.z;
            const dist = Math.hypot(dx, dz);
            if (dist > range + (u.radius || 0.4)) continue;
            const diff = Math.abs(MathUtil.angleDiff(this.yaw, Math.atan2(dx, dz)));
            const angPad = Math.atan2((u.radius || 0.4) + 0.35, Math.max(1, dist));
            if (diff <= halfCone + angPad) {
              const t = MathUtil.clamp(1 - dist / range, 0, 1);
              const dmg = baseDmg * (0.35 + 0.65 * t * t);
              const knock = (6 + 18 * t);
              const nx = dist > 0.05 ? dx / dist : Math.sin(this.yaw);
              const nz = dist > 0.05 ? dz / dist : Math.cos(this.yaw);
              world.soldiers.damage(u, dmg, world, nx * knock, nz * knock);
              hitSomething = true;
            }
          }
        }
        if (world && world.city && typeof world.city.damageCarsInArc === 'function') {
          if (world.city.damageCarsInArc(this.x, this.z, this.yaw, range * 0.72, halfCone * 2, 22, world.vfx) > 0) hitSomething = true;
        }
        if (world && world.city && this.canDamageBuildings() && typeof world.city.damageInCone3D === 'function') {
          world.city.damageInCone3D(this.x, this.y + 1.0, this.z, this.yaw, halfCone, range * 0.55, 10, 6, world.vfx);
        }
        if (world && world.vfx && typeof world.vfx.spawnParticle === 'function') {
          const mx = this.x + Math.sin(this.yaw) * 0.92;
          const my = this.y + 1.32;
          const mz = this.z + Math.cos(this.yaw) * 0.92;
          world.vfx.spawnGlowSphere && world.vfx.spawnGlowSphere(mx, my, mz, 0.35, 1.0, 0.78, 0.32, 0.08);
          for (let k = 0; k < 11; k++) {
            const spreadA = this.yaw + (Math.random() - 0.5) * halfCone * 1.85;
            const spreadY = (Math.random() - 0.45) * 0.28;
            const spd = 28 + Math.random() * 14;
            world.vfx.spawnParticle({
              x: mx, y: my, z: mz,
              vx: Math.sin(spreadA) * spd, vy: spreadY * spd * 0.35, vz: Math.cos(spreadA) * spd,
              size: 0.14, endSize: 0.05,
              r: 1.0, g: 0.84, b: 0.38, a: 0.96, emissive: 2.6, life: 0.14 + Math.random() * 0.08
            });
          }
          world.vfx.addShake(hitSomething ? 0.82 : 0.55, 0.12);
        }
        if (world && world.sfx && typeof world.sfx.playShotgunBlast === 'function') {
          world.sfx.playShotgunBlast();
        }
        return true;
      }

      if (ability.kind === 'groovy') {
        this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
        this.cooldowns[slotKey] = ability.cooldown ?? 1.25;
        this.roarTimer = 0.85;
        this.groovyTimer = 0.75;
        if (this.ashWeapon === 'chainsaw') this.sawRevTimer = Math.max(this.sawRevTimer || 0, 0.75);
        if (world && world.sfx && typeof world.sfx.playAshGroovy === 'function') {
          world.sfx.playAshGroovy(this.ashWeapon);
        }
        if (world && world.vfx && typeof world.vfx.spawnFloatingText === 'function') {
          world.vfx.spawnFloatingText(this.x, this.y + 2.2, this.z, 'Groovy.', '#60a5fa', 1.7, 1.25);
        }
        return true;
      }

      if (ability.kind === 'thunderclap') {
        this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
        this.cooldowns[slotKey] = ability.cooldown ?? 0.52;
        this.clawTimer = ability.animDuration ?? 0.38;
        this.clawDuration = this.clawTimer;
        this.clawKind = 'clap';
        const range = ability.range ?? 11.5;
        const cx = this.x + Math.sin(this.yaw) * (range * 0.45);
        const cz = this.z + Math.cos(this.yaw) * (range * 0.45);
        if (world.soldiers && typeof world.soldiers.damageInArc === 'function') {
          world.soldiers.damageInArc(this.x, this.z, this.yaw, range, 1.35, ability.damage ?? 34, world, ability.knock ?? 16);
        }
        if (world.city && typeof world.city.damageCarsInArc === 'function') {
          world.city.damageCarsInArc(this.x, this.z, this.yaw, range, 1.35, 28, world.vfx);
        }
        if (world.city && this.canDamageBuildings() && typeof world.city.damageInCone3D === 'function') {
          world.city.damageInCone3D(this.x, 0, this.z, this.yaw, 0.72, range * 0.85, 60, ability.buildingDamage ?? 9, world.vfx);
        }
        if (world.vfx) {
          world.vfx.addShake(1.6, 0.18);
          if (typeof world.vfx.spawnShockwave === 'function') {
            world.vfx.spawnShockwave(cx, this.y + 1.35, cz, range * 0.78, 0.62, 1.0, 0.58, 0.24);
          }
        }
        if (world.sfx && typeof world.sfx.playGammaSmash === 'function') world.sfx.playGammaSmash(1);
        return true;
      }

      if (ability.kind === 'gammaSmash') {
        this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
        this.activeChest = { slotKey, ability, elapsed: 0 };
        this.chestChargeRatio = 0;
        if (world && world.sfx && typeof world.sfx.startGammaCharge === 'function') {
          world.sfx.startGammaCharge();
        }
        return true;
      }

      if (ability.kind === 'autoGun' || ability.kind === 'repulsor') {
        this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
        this.activeBeam = { slotKey, ability, elapsed: 0 };
        this.beamFiring = ability.kind === 'autoGun';
        this.beamChargeRatio = 0;
        this.gunTick = ability.kind === 'repulsor' ? (ability.windup ?? 2.0) : 0;
        if (ability.kind === 'repulsor') {
          this._shotSide = -(this._shotSide || 1);
          this.fireArmSide = this._shotSide;
          this.blastArmSide = 0;
          this.fireArmTimer = 0;
          this._palmLaserStarted = false;
          this.palmBeam = null;
          if (world && world.sfx && typeof world.sfx.playRepulsorCharge === 'function') {
            world.sfx.playRepulsorCharge(ability.windup ?? 0.55);
          }
        }
        return true;
      }

      if (ability.kind === 'unibeam') {
        this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
        this.activeChest = { slotKey, ability, elapsed: 0 };
        this.chestChargeRatio = 0;
        this._unibeamFiringStarted = false;
        if (world && world.sfx && typeof world.sfx.playUnibeamStart === 'function') {
          world.sfx.playUnibeamStart();
        }
        return true;
      }

      this.energy = Math.max(0, this.energy - (ability.energyCost ?? 0));
      this.cooldowns[slotKey] = ability.cooldown ?? 0.4;

      if (ability.kind === 'groundSlam') {
        this.clawKind = 'slam';
        this.clawTimer = 0.2;
        this.clawDuration = 0.2;
        if (ability.cursorJump && !this.isFlying) {
          const minR = ability.minJumpRange ?? 3.5;
          const maxR = ability.maxJumpRange ?? 64;
          const aim = world && world.aim;
          let dirX = Math.sin(this.yaw);
          let dirZ = Math.cos(this.yaw);
          let horizDist = minR * 2;
          let targetY = this.groundY ?? 0;
          if (aim && Number.isFinite(aim.x) && Number.isFinite(aim.z)) {
            const dx = aim.x - this.x;
            const dz = aim.z - this.z;
            const rawD = Math.hypot(dx, dz);
            if (rawD > 0.25) {
              dirX = dx / rawD;
              dirZ = dz / rawD;
              this.yaw = Math.atan2(dirX, dirZ);
              horizDist = MathUtil.clamp(rawD, minR, maxR);
            } else {
              horizDist = minR;
            }
            if (Number.isFinite(aim.y)) {
              targetY = Math.min(this.y + 22, Math.max(0, aim.y));
            }
          }
          const g = ability.gravity ?? 34;
          const startY = this.y;
          const apexH = Math.max(4.5, Math.min(ability.jumpHeight ?? 15.0, 4.0 + horizDist * 0.24));
          const peakY = Math.max(startY + (horizDist > 6 ? 3.8 : 2.6), targetY + apexH);
          const vy0 = Math.sqrt(2 * g * Math.max(0.5, peakY - startY));
          const tUp = vy0 / g;
          const tDown = Math.sqrt(2 * Math.max(0.5, peakY - targetY) / g);
          const tFlight = Math.max(0.28, tUp + tDown);
          const vx0 = dirX * (horizDist / tFlight);
          const vz0 = dirZ * (horizDist / tFlight);
          this.vx = vx0;
          this.vz = vz0;
          this.vy = vy0;
          this.y = Math.max(this.y, (this.groundY ?? 0) + 0.06);
          this.isFlying = false;
          this.landing = false;
          this.isChargedJumping = false;
          this.jumpBoundSide = (this.jumpBoundSide === 1 ? -1 : 1);
          this.jumpCharge = 0;
          this.jumpHoldTime = 0;
          this.slamState = 'rise';
          this.slamImpact = true;
          this.slamTarget = {
            x: this.x + dirX * horizDist,
            z: this.z + dirZ * horizDist,
            y: targetY,
            vx: vx0,
            vz: vz0,
            gravity: g
          };
          if (world && world.vfx) {
            world.vfx.addShake(0.45, 0.14);
            if (typeof world.vfx.spawnShockwave === 'function') {
              world.vfx.spawnShockwave(this.x, this.y + 0.06, this.z, 2.2, 0.42, 0.96, 0.38, 0.24);
            }
            if (typeof world.vfx.spawnParticle === 'function') {
              for (let k = 0; k < 8; k++) {
                const a = (k / 8) * Math.PI * 2;
                world.vfx.spawnParticle({
                  x: this.x + Math.cos(a) * 0.36,
                  y: this.y + 0.10,
                  z: this.z + Math.sin(a) * 0.36,
                  vx: Math.cos(a) * 2.8,
                  vy: 1.0 + Math.random() * 0.8,
                  vz: Math.sin(a) * 2.8,
                  size: 0.14, endSize: 0.34,
                  r: 0.56, g: 0.54, b: 0.48, a: 0.72,
                  life: 0.28
                });
              }
            }
          }
          if (world && world.sfx && typeof world.sfx.playHulkJump === 'function') {
            world.sfx.playHulkJump(0.48, true);
          }
          return true;
        }
        this.slamTarget = null;
        if (this.isFlying || this.y > (this.groundY ?? 0) + 0.35) {
          this.isFlying = false;
          this.landing = true;
          this.slamState = 'dive';
          this.vy = Math.min(this.vy, -26);
        } else {
          this.slamState = 'rise';
          this.vy = 8.4;
          this.y = (this.groundY ?? 0) + 0.04;
        }
        this.slamImpact = true;
        if (world && world.vfx && this.isPoweredArmor()) {
        if (typeof world.vfx.spawnShockwave === 'function') {
          world.vfx.spawnShockwave(this.x, this.y + 0.04, this.z, 1.45, 0.82, 0.94, 1.0, 0.22);
        }
        if (typeof world.vfx.spawnParticle === 'function') {
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            world.vfx.spawnParticle({
              x: this.x + Math.cos(a) * 0.28,
              y: this.y + 0.08,
              z: this.z + Math.sin(a) * 0.28,
              vx: Math.cos(a) * 2.2,
              vy: 0.75 + Math.random() * 0.6,
              vz: Math.sin(a) * 2.2,
              size: 0.09, endSize: 0.22,
              r: 0.82, g: 0.90, b: 0.98, a: 0.68,
              life: 0.24
            });
          }
        }
        world.vfx.addShake(0.14, 0.09);
      }
        return true;
      }

      if (ability.kind === 'punch' || ability.kind === 'kick') {
        this.clawTimer = ability.animDuration ?? 0.36;
        this.clawDuration = this.clawTimer;
        if (this.heldEnemy && this.heldEnemy.active && this.heldEnemy.state === 'held') {
          this.clawSide = -(this.grabArmSide || 1);
        } else {
          this.clawSide *= -1;
        }
        this.clawKind = ability.kind;

        // Physically throw weight forward with a crisp step-in lunge
        if (this.isArticulatedHuman() && ability.kind === 'punch') {
          const fx = Math.sin(this.yaw);
          const fz = Math.cos(this.yaw);
          const curFwd = this.vx * fx + this.vz * fz;
          const targetFwd = Math.max(curFwd + 4.8, this.isSprinting ? 12.6 : 8.6);
          const addFwd = Math.max(0, targetFwd - curFwd);
          this.vx += fx * addFwd;
          this.vz += fz * addFwd;
          if (!this.isFlying && this.y <= (this.groundY ?? 0) + 0.14) {
            this._playStepSfx(world, true);
            if (world.vfx && typeof world.vfx.spawnParticle === 'function') {
              const leadSide = -(this.clawSide || 1);
              const px = this.x + fx * 0.32 + Math.cos(this.yaw) * leadSide * 0.14;
              const pz = this.z + fz * 0.32 - Math.sin(this.yaw) * leadSide * 0.14;
              for (let k = 0; k < 3; k++) {
                world.vfx.spawnParticle({
                  x: px + (Math.random() - 0.5) * 0.18,
                  y: (this.groundY ?? this.y) + 0.06,
                  z: pz + (Math.random() - 0.5) * 0.18,
                  vx: -fx * 1.4 + (Math.random() - 0.5) * 1.4,
                  vy: 0.45 + Math.random() * 0.45,
                  vz: -fz * 1.4 + (Math.random() - 0.5) * 1.4,
                  size: 0.08, endSize: 0.20,
                  r: 0.72, g: 0.70, b: 0.66, a: 0.48,
                  life: 0.22
                });
              }
            }
          }
        }

        const range = ability.range ?? 1.7;
        const arc = ability.arcRadians ?? 1.1;
        const hx = this.x + Math.sin(this.yaw) * range * 0.72;
        const hz = this.z + Math.cos(this.yaw) * range * 0.72;
        let hit = false;
        if (world.soldiers && typeof world.soldiers.damageInArc === 'function') {
          hit = world.soldiers.damageInArc(this.x, this.z, this.yaw, range, arc, ability.damage ?? 16, world, ability.knock ?? 5) > 0;
        }
        if (world.city && typeof world.city.damageCarsInArc === 'function') {
          const carDmg = ability.kind === 'kick' ? 14 : Math.max(10, Math.round((ability.damage ?? 16) * 0.48));
          hit = world.city.damageCarsInArc(this.x, this.z, this.yaw, range, arc, carDmg, world.vfx) > 0 || hit;
        }
        if (world.city && this.canDamageBuildings() && (ability.buildingDamage ?? 0) >= 24 && typeof world.city.damageInCone3D === 'function') {
          hit = world.city.damageInCone3D(this.x, 0, this.z, this.yaw, arc * 0.55, range + 1.4, 30, ability.buildingDamage, world.vfx) > 0 || hit;
        }
        const building = world.city.findBuildingAtCircle(hx, hz, range > 3 ? 1.4 : 0.55);
        if (building) {
          hit = true;
          const markY = this.y + (ability.kind === 'kick' ? 0.55 : 1.12);
          const face = typeof world.city.snapToBuildingFace === 'function'
            ? world.city.snapToBuildingFace(building, hx, markY, hz)
            : { x: hx, y: markY, z: hz, ...world.city.buildingFaceNormal(building, hx, markY, hz) };
          if (world.vfx && typeof world.vfx.spawnSurfaceMark === 'function') {
            world.vfx.spawnSurfaceMark({
              kind: 'scuff',
              x: face.x, y: face.y, z: face.z,
              nx: face.nx, ny: face.ny, nz: face.nz
            });
          }
          if (this.canDamageBuildings()) {
            world.city.damageBuilding(building, ability.buildingDamage ?? 4, world.vfx);
          }
        }
        this._playPunchSfx(world, hit);
        if (world.vfx) world.vfx.addShake(hit ? 0.62 : 0.24, 0.10);
        return true;
      }

      if (ability.kind === 'roar') {
        this.roarTimer = ability.animDuration ?? 0.7;
        const line = ability.line || 'I am... Iron man';
        if (world.sfx && ability.voiceProfile === 'hulk' && typeof world.sfx.playHulkRoar === 'function') {
          world.sfx.playHulkRoar(line);
        } else if (world.sfx && (ability.voiceProfile === 'stane' || this.id === 'ironmonger') && typeof world.sfx.playIronMongerLine === 'function') {
          world.sfx.playIronMongerLine(line);
        } else if (world.sfx && typeof world.sfx.playIronManLine === 'function' && this.id === 'ironman') {
          world.sfx.playIronManLine(line);
        } else if (world.sfx) {
          world.sfx.playRoar(this.id);
        }
        if (world.vfx && typeof world.vfx.spawnFloatingText === 'function') {
          const textColor = (this.def.theme && this.def.theme.accentColor) || '#f5c542';
          world.vfx.spawnFloatingText(this.x, this.y + (this.height || 1.9) + 0.35, this.z, line, textColor, 1.9, 1.25);
        }
        return true;
      }

      return false;
    }

    applyDamage(amount, world) {
      if (this.hp <= 0) return;
      this.hp = Math.max(0, this.hp - amount);
      this.hurtFlash = 0.16;
      if (world && world.vfx) world.vfx.addShake(0.7, 0.1);
      if (this.hp <= 0 && world && world.city) {
        if (this.drivingCar) {
          this.drivingCar.driver = null;
          this.drivingCar = null;
          if (world.sfx && typeof world.sfx.stopCarEngine === 'function') world.sfx.stopCarEngine();
        }
        const spawn = world.city.getSpawnPoint();
        this.x = spawn.x;
        this.z = spawn.z;
        this.y = typeof world.city.getStreetGroundY === 'function' ? world.city.getStreetGroundY(spawn.x, spawn.z) : 0;
        this.groundY = this.y;
        this.vx = 0;
        this.vy = 0;
        this.vz = 0;
        this.isFlying = false;
        this.landing = false;
        this.slamState = null;
        this.slamImpact = false;
        this.slamTarget = null;
        this.landPoseTimer = 0;
        this.activeChest = null;
        this.fireArmTimer = 0;
        this.blastArmSide = 0;
        this.palmBeam = null;
        this.lastSpaceTap = -10;
        if (world.sfx && typeof world.sfx.stopFlightThruster === 'function') world.sfx.stopFlightThruster();
        if (world.sfx && typeof world.sfx.stopRepulsorCharge === 'function') world.sfx.stopRepulsorCharge();
        if (world.sfx && typeof world.sfx.stopRepulsorSustain === 'function') world.sfx.stopRepulsorSustain(false);
        if (world.sfx && typeof world.sfx.stopUnibeam === 'function') world.sfx.stopUnibeam(false);
        if (world.sfx && typeof world.sfx.stopChainsawLoop === 'function') world.sfx.stopChainsawLoop();
        this.hp = this.maxHp;
        this.energy = this.maxEnergy;
        if (world.soldiers) world.soldiers.clear();
        this._clearProjectiles();
      }
    }

    _clearProjectiles() {
      for (let i = 0; i < this.projectiles.length; i++) this.projectiles[i].active = false;
    }

    _spawnProjectile(x, y, z, dx, dy, dz, ability) {
      let slot = null;
      for (let i = 0; i < this.projectiles.length; i++) {
        if (!this.projectiles[i].active) {
          slot = this.projectiles[i];
          break;
        }
      }
      if (!slot) slot = this.projectiles[0];
      const speed = this.def.stats.projectileSpeed ?? 128;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = dx * speed;
      slot.vy = dy * speed;
      slot.vz = dz * speed;
      slot.traveled = 0;
      slot.range = ability.range ?? 180;
      slot.damage = ability.damage ?? 10;
      slot.buildingDamage = ability.buildingDamage ?? 1.4;
      slot.markKind = (ability.kind === 'laser' || ability.kind === 'repulsor' || ability.damageProfile === 'burn') ? 'burn' : 'bullet';
      slot.style = ability.kind === 'repulsor' ? 'repulsor' : 'bullet';
    }

    _impactProjectile(p, world, hx, hy, hz) {
      p.active = false;
      if (world && world.vfx) {
        world.vfx.spawnParticle({
          x: hx, y: hy, z: hz,
          vx: (Math.random() - 0.5) * 1.6,
          vy: 0.9,
          vz: (Math.random() - 0.5) * 1.6,
          size: p.style === 'repulsor' ? 0.12 : 0.08,
          endSize: p.style === 'repulsor' ? 0.28 : 0.2,
          r: p.style === 'repulsor' ? 0.55 : 1.0,
          g: p.style === 'repulsor' ? 0.88 : 0.74,
          b: p.style === 'repulsor' ? 1.0 : 0.24,
          a: 0.8,
          life: 0.12
        });
      }
    }

    _updateProjectiles(dt, world) {
      for (let i = 0; i < this.projectiles.length; i++) {
        const p = this.projectiles[i];
        if (!p.active) continue;
        const step = Math.hypot(p.vx, p.vy, p.vz) * dt;
        if (step <= 0) {
          p.active = false;
          continue;
        }
        const dx = p.vx / (step / dt);
        const dy = p.vy / (step / dt);
        const dz = p.vz / (step / dt);
        let hitT = step;
        let hitKind = null;
        let soldierHit = null;

        const buildingT = world.city.raycastBuildings(p.x, p.y, p.z, dx, dy, dz, step);
        if (buildingT >= 0 && buildingT < hitT) {
          hitT = buildingT;
          hitKind = 'building';
        }
        if (dy < -0.0001) {
          const groundT = -p.y / dy;
          if (groundT >= 0 && groundT < hitT) {
            hitT = groundT;
            hitKind = 'ground';
          }
        }
        if (world.soldiers && typeof world.soldiers.raycast === 'function') {
          soldierHit = world.soldiers.raycast(p.x, p.y, p.z, dx, dy, dz, hitT);
          if (soldierHit && soldierHit.t < hitT) {
            hitT = soldierHit.t;
            hitKind = 'soldier';
          }
        }
        let carHit = null;
        if (world.city && typeof world.city.raycastCar === 'function') {
          carHit = world.city.raycastCar(p.x, p.y, p.z, dx, dy, dz, hitT);
          if (carHit && carHit.t < hitT) {
            hitT = carHit.t;
            hitKind = 'car';
          }
        }

        if (hitKind) {
          const hx = p.x + dx * hitT;
          const hy = p.y + dy * hitT;
          const hz = p.z + dz * hitT;
          if (hitKind === 'soldier' && soldierHit && soldierHit.unit && soldierHit.unit.state !== 'ragdoll') {
            world.soldiers.damage(soldierHit.unit, p.damage, world, dx * 5.5, dz * 5.5);
          } else if (hitKind === 'car' && carHit && carHit.car) {
            world.city.damageCar(carHit.car, 4, world.vfx);
            if (world.vfx && typeof world.vfx.spawnSurfaceMark === 'function') {
              world.vfx.spawnSurfaceMark({
                kind: p.markKind || 'bullet',
                x: carHit.x, y: carHit.y, z: carHit.z,
                nx: -dx, ny: -dy, nz: -dz
              });
            }
          } else if (hitKind === 'building') {
            const hit = world.city.raycastBuildingHit(p.x, p.y, p.z, dx, dy, dz, step + 0.05);
            const b = hit ? hit.building : world.city.findBuildingAtCircle(hx, hz, 0.7);
            if (world.vfx && typeof world.vfx.spawnSurfaceMark === 'function') {
              world.vfx.spawnSurfaceMark({
                kind: p.markKind || 'bullet',
                x: hit ? hit.x : hx,
                y: hit ? hit.y : hy,
                z: hit ? hit.z : hz,
                nx: hit ? hit.nx : -dx,
                ny: hit ? hit.ny : -dy,
                nz: hit ? hit.nz : -dz
              });
            }
            if (b && this.canDamageBuildings()) {
              world.city.damageBuilding(b, p.buildingDamage, world.vfx);
            }
          } else if (hitKind === 'ground' && world.vfx && typeof world.vfx.spawnSurfaceMark === 'function') {
            world.vfx.spawnSurfaceMark({
              kind: p.markKind || 'bullet',
              x: hx, y: 0.04, z: hz,
              nx: 0, ny: 1, nz: 0,
              life: 8
            });
          }
          this._impactProjectile(p, world, hx, hy, hz);
          continue;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.traveled += step;
        if (p.traveled >= p.range || p.y < -0.2) p.active = false;
      }
    }

    update(dt, input, world) {
      this.simTime += dt;
      for (const key of Object.keys(this.cooldowns)) {
        if (this.cooldowns[key] > 0) this.cooldowns[key] = Math.max(0, this.cooldowns[key] - dt);
      }
      if (this.clawTimer > 0) {
        this.clawTimer = Math.max(0, this.clawTimer - dt);
        if (this.clawTimer === 0) this.clawKind = 'punch';
      }
      if (this.liftTimer > 0) this.liftTimer = Math.max(0, this.liftTimer - dt);
      if (this.gammaSmashTimer > 0) this.gammaSmashTimer = Math.max(0, this.gammaSmashTimer - dt);
      if (this.roarTimer > 0) this.roarTimer = Math.max(0, this.roarTimer - dt);
      if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      if (this.landPoseTimer > 0) this.landPoseTimer = Math.max(0, this.landPoseTimer - dt);
      if (this.landSquashTimer > 0) this.landSquashTimer = Math.max(0, this.landSquashTimer - dt);
      if (this.fireArmTimer > 0) this.fireArmTimer = Math.max(0, this.fireArmTimer - dt);
      if (this.beamRecoverTimer > 0) this.beamRecoverTimer = Math.max(0, this.beamRecoverTimer - dt);
      if (this.swapTimer > 0) this.swapTimer = Math.max(0, this.swapTimer - dt);
      if (this.groovyTimer > 0) this.groovyTimer = Math.max(0, this.groovyTimer - dt);
      if (this.beamRecoil > 0) this.beamRecoil = Math.max(0, this.beamRecoil - dt);
      if (this.necroTimer > 0) this.necroTimer = Math.max(0, this.necroTimer - dt);
      if (this.meleeTimer > 0) this.meleeTimer = Math.max(0, this.meleeTimer - dt);
      if (this.sawRevTimer > 0) this.sawRevTimer = Math.max(0, this.sawRevTimer - dt);
      if (this.sawBuzzTimer > 0) this.sawBuzzTimer = Math.max(0, this.sawBuzzTimer - dt);
      if (this.id === 'ash' && world && world.sfx) {
        const sawOut = this.ashWeapon === 'chainsaw' && !this.drivingCar && this.necroTimer <= 0;
        if (!sawOut) {
          if (typeof world.sfx.stopChainsawLoop === 'function') world.sfx.stopChainsawLoop();
        } else if (typeof world.sfx.updateChainsawLoop === 'function') {
          const slashingNow = Boolean(input.beam || this.meleeTimer > 0);
          if (slashingNow) this.sawBuzzTimer = Math.max(this.sawBuzzTimer, 1.0);
          // 0..1 throttle: active buzz during attack -> smooth 1.0s wind-down -> 0.0 idle putter; swap rev spikes -> idle putter
          const buzzThrottle = slashingNow ? 1.0 : Math.min(1, this.sawBuzzTimer / 1.0);
          const revThrottle = this.sawRevTimer > 0 ? Math.sin(Math.min(1, this.sawRevTimer / 0.72) * Math.PI * 0.85) : 0;
          world.sfx.updateChainsawLoop(Math.max(buzzThrottle, revThrottle), this.meleeTimer > 0);
        }
      }
      if (this.portalEffect) {
        this.portalEffect.timer -= dt;
        if (this.portalEffect.timer <= 0) this.portalEffect = null;
      }
      if (this.pendingPortalCar) {
        this.pendingPortalCar.delay -= dt;
        if (this.pendingPortalCar.delay <= 0) {
          const pc = this.pendingPortalCar;
          this.pendingPortalCar = null;
          if (world && world.city && typeof world.city.summonDeathcoaster === 'function') {
            world.city.summonDeathcoaster(pc.x, pc.z, pc.yaw, 16.5, () => {
              if (world.sfx && typeof world.sfx.playAshDropLine === 'function') {
                world.sfx.playAshDropLine();
              }
            });
          }
        }
      }
      if (!this.beamFiring && this.fireArmTimer <= 0) this.palmBeam = null;

      const regen = this.def.stats.energyRegen ?? 12;
      this.energy = Math.min(this.maxEnergy, this.energy + regen * dt);
      if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + (this.def.stats.hpRegen ?? 3) * dt);

      if (this.drivingCar) {
        const car = this.drivingCar;
        if (!car.alive) {
          car.driver = null;
          this.drivingCar = null;
          if (world && world.sfx && typeof world.sfx.stopCarEngine === 'function') world.sfx.stopCarEngine();
        } else {
          if (world && world.city && typeof world.city.updateDrivenCar === 'function') {
            world.city.updateDrivenCar(car, dt, input, world);
          }
          this.x = car.x;
          this.y = car.y;
          this.z = car.z;
          this.yaw = car.yaw;
          this.vx = car.vx;
          this.vz = car.vz;
          this.vy = 0;
          this.groundY = car.y;
          this.walkIntensity = 0;
          this.sprintIntensity = 0;
          return;
        }
      }

      const turn = MathUtil.clamp(input.turn || 0, -1, 1);
      const rawStrafe = MathUtil.clamp(input.strafe || 0, -1, 1);
      const strafeSteer = this.isFlying
        ? -rawStrafe * ((this.activeBeam || this.activeChest) ? 0.25 : 0.72)
        : 0;
      const effectiveTurn = MathUtil.clamp(turn + strafeSteer, -1, 1);
      if (input.faceAim && world && world.aim) {
        const dx = world.aim.x - this.x;
        const dz = world.aim.z - this.z;
        if (dx * dx + dz * dz > 0.02) {
          const aimYaw = Math.atan2(dx, dz);
          this.yaw = MathUtil.turnTowards(this.yaw, aimYaw, (this.def.stats.turnSpeed ?? 2.6) * 2.8 * dt, 16, dt);
          this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
        }
      } else if (Math.abs(effectiveTurn) > 0.04) {
        this.yaw += effectiveTurn * (this.def.stats.turnSpeed ?? 2.6) * dt;
        this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
      }

      let forward = MathUtil.clamp(input.forward || 0, -1, 1);
      let strafe = rawStrafe;
      const rawMag = Math.hypot(forward, strafe);
      const moving = rawMag > 0.08;
      const wantsSprint = moving && Boolean(input.sprint);
      this.isSprinting = wantsSprint;
      this.sprintIntensity = MathUtil.lerp(this.sprintIntensity, wantsSprint ? 1 : 0, Math.min(1, dt * 8));

      if (this.canChargeJump()) {
        const grounded = !this.slamState && this.y <= (this.groundY ?? 0) + 0.16;
        const holdingNow = Boolean(input.jumpChargeHeld) && grounded;
        const chargeDelay = this.def.stats.jumpChargeDelay ?? 1.0;
        if (holdingNow) {
          this.jumpQueued = false;
          this.wasJumpChargeHeld = true;
          this.jumpHoldTime = (this.jumpHoldTime || 0) + dt;
          if (this.jumpHoldTime >= chargeDelay) {
            this.jumpCharge = Math.min(1.0, (this.jumpCharge || 0.14) + dt * (this.def.stats.jumpChargeSpeed ?? 1.05));
          } else {
            this.jumpCharge = 0;
          }
        } else if (this.wasJumpChargeHeld || this.jumpQueued) {
          const charged = (this.jumpHoldTime || 0) >= chargeDelay && this.jumpCharge > 0.02;
          this.wasJumpChargeHeld = false;
          this.jumpQueued = false;
          this.jumpHoldTime = 0;
          if (charged) {
            this._launchChargedJump(world, Boolean(input.sprint));
          } else {
            this.jumpCharge = 0;
            this._launchQuickJump(world);
          }
        } else {
          this.jumpHoldTime = 0;
          this.jumpCharge = 0;
        }
      }

      if (this.slamTarget && this.slamState) {
        this.vx = this.slamTarget.vx;
        this.vz = this.slamTarget.vz;
        this.walkIntensity = MathUtil.lerp(this.walkIntensity, 0, Math.min(1, dt * 10));
      } else if (moving) {
        const moveScale = Math.min(1, rawMag);
        forward /= rawMag;
        strafe /= rawMag;
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        const mx = sinY * forward - cosY * strafe;
        const mz = cosY * forward + sinY * strafe;
        const usingChestB = !!(this.activeChest || this.pendingGammaBlast);
        const gunMult = (!this.isFlying && usingChestB) ? 0.5 : (this.activeBeam ? 0.72 : 1);
        const walkSpeed = this.def.stats.speed ?? 6.2;
        const sprintMult = this.def.stats.sprintSpeedMultiplier ?? 1.7;
        let speed;
        if (this.isFlying) {
          const flySpeed = walkSpeed * sprintMult * (this.def.stats.flySpeedMultiplier ?? 2);
          speed = flySpeed * (wantsSprint ? (this.def.stats.flySprintMultiplier ?? 2) : 1);
        } else {
          speed = walkSpeed * (wantsSprint ? sprintMult : 1);
        }
        speed *= gunMult * moveScale;
        if (this.isChargedJumping && this.y > (this.groundY ?? 0) + 0.18) {
          this.vx = MathUtil.lerp(this.vx, this.vx + mx * speed * 0.25, Math.min(1, dt * 2.2));
          this.vz = MathUtil.lerp(this.vz, this.vz + mz * speed * 0.25, Math.min(1, dt * 2.2));
        } else {
          this.vx = MathUtil.lerp(this.vx, mx * speed, Math.min(1, dt * 12));
          this.vz = MathUtil.lerp(this.vz, mz * speed, Math.min(1, dt * 12));
        }
        const airborneNonFly = !this.isFlying && this.y > (this.groundY ?? 0) + 0.20;
        if (airborneNonFly) {
          this.walkIntensity = MathUtil.lerp(this.walkIntensity, 0, Math.min(1, dt * 14));
        } else {
          this.walkIntensity = MathUtil.lerp(this.walkIntensity, moveScale, Math.min(1, dt * 8));
          const prevStepBucket = Math.floor((this.walkPhase + Math.PI * 0.5) / Math.PI);
          const stepCadenceMult = (!this.isFlying && usingChestB) ? 0.56 : 1;
          this.walkPhase += dt * (wantsSprint ? 13.5 : 8) * stepCadenceMult;
          const nextStepBucket = Math.floor((this.walkPhase + Math.PI * 0.5) / Math.PI);
          if (!this.isFlying && this.y <= this.groundY + 0.12 && nextStepBucket !== prevStepBucket) {
            this._playStepSfx(world, wantsSprint);
          }
        }
      } else {
        const decel = (this.isChargedJumping && this.y > (this.groundY ?? 0) + 0.18) ? 0.42 : 14;
        this.vx = MathUtil.lerp(this.vx, 0, Math.min(1, dt * decel));
        this.vz = MathUtil.lerp(this.vz, 0, Math.min(1, dt * decel));
        this.walkIntensity = MathUtil.lerp(this.walkIntensity, 0, Math.min(1, dt * 8));
      }

      if (this.activeBeam) {
        const ability = this.activeBeam.ability;
        if (!input.beam || this.energy <= 0.2) {
          this.activeBeam = null;
          this.beamFiring = false;
          this.beamChargeRatio = 0;
          this.palmBeam = null;
          this.blastArmSide = 0;
          this.beamRecoverTimer = 0.42;
          this._palmLaserStarted = false;
          if (world.sfx && typeof world.sfx.stopRepulsorCharge === 'function') world.sfx.stopRepulsorCharge();
          if (world.sfx && typeof world.sfx.stopRepulsorSustain === 'function') world.sfx.stopRepulsorSustain(true);
        } else {
          this.activeBeam.elapsed += dt;
          this.energy = Math.max(0, this.energy - (ability.energyDrain ?? 8) * dt);
          const windup = ability.kind === 'repulsor' ? (ability.windup ?? 0.55) : 0;
          this.beamChargeRatio = windup > 0 ? Math.min(1, this.activeBeam.elapsed / windup) : 1;
          this.beamFiring = this.activeBeam.elapsed >= windup;
          this.gunTick -= dt;
          if (this.beamFiring && ability.kind === 'repulsor') {
            this._tickPalmLaser(dt, world, ability);
          } else if (ability.kind === 'repulsor' && world && world.aim) {
            this.chestAimYaw = Math.atan2(world.aim.x - this.x, world.aim.z - this.z);
          } else if (this.beamFiring && this.gunTick <= 0) {
            this.gunTick = ability.fireInterval ?? 0.09;
            this._fireGun(world);
          }
        }
      }

      if (this.pendingGammaBlast) {
        const pb = this.pendingGammaBlast;
        pb.delay -= dt;
        if (!pb.smashStarted && pb.delay <= (pb.smashDelay ?? 0.16)) {
          pb.smashStarted = true;
          this.roarTimer = 0;
          this.clawKind = 'clap';
          this.clawTimer = 0.40;
          this.clawDuration = 0.40;
          this.gammaSmashTimer = 0.42;
          this.gammaSmashDuration = 0.42;
        }
        if (world && world.vfx && Math.random() < dt * 18) {
          const ang = Math.random() * Math.PI * 2;
          world.vfx.spawnParticle({
            x: this.x + Math.cos(ang) * 1.4,
            y: this.y + 0.9 + Math.random() * 1.6,
            z: this.z + Math.sin(ang) * 1.4,
            vx: -Math.cos(ang) * 2.2,
            vy: 2.2,
            vz: -Math.sin(ang) * 2.2,
            size: 0.22, endSize: 0.08,
            r: 0.42, g: 1.0, b: 0.36, a: 0.95, emissive: 2.4, life: 0.24
          });
        }
        if (pb.delay <= 0) {
          this.pendingGammaBlast = null;
          this._executeGammaSmash(world, pb.ability, pb.frac, pb.skipRoar !== false, true);
        }
      }

      if (this.activeChest) {
        const ability = this.activeChest.ability;
        if (ability.kind === 'gammaSmash') {
          if (!input.chest || this.energy <= 0.2) {
            const frac = this.chestChargeRatio || 0;
            this.activeChest = null;
            this.chestChargeRatio = 0;
            this.chestAimYaw = null;
            if (frac >= 0.94) {
              // Tier 4 sequence: Hulk roars ("RAAAAAAAAH!") to the sky first (0.56s), then slams fists together (0.16s) -> unleashes massive explosion boom!
              this.cooldowns.chest = (ability.cooldown ?? 1.25) + 0.72;
              this.roarTimer = 0.56;
              this.roarDuration = 0.56;
              this.pendingGammaBlast = { delay: 0.72, smashDelay: 0.16, smashStarted: false, skipRoar: true, ability, frac };
              if (world && world.sfx) {
                if (typeof world.sfx.playHulkGammaMaxRoar === 'function') world.sfx.playHulkGammaMaxRoar();
                else if (typeof world.sfx.stopGammaCharge === 'function') world.sfx.stopGammaCharge();
              }
            } else {
              // Lower tiers: punchy "RAAA!" roar first (~0.20s), then physical palm clap -> crisp explosion boom at 0.34s!
              this.cooldowns.chest = (ability.cooldown ?? 1.2) + 0.34;
              this.roarTimer = 0.20;
              this.roarDuration = 0.20;
              if (world && world.sfx) {
                if (typeof world.sfx.playHulkQuickRoar === 'function') world.sfx.playHulkQuickRoar(frac);
                else if (typeof world.sfx.stopGammaCharge === 'function') world.sfx.stopGammaCharge();
              }
              this.pendingGammaBlast = { delay: 0.34, smashDelay: 0.16, smashStarted: false, skipRoar: true, ability, frac };
            }
          } else {
            this.activeChest.elapsed += dt;
            if (this.chestChargeRatio < 1.0) {
              this.energy = Math.max(0, this.energy - (ability.energyDrain ?? 9) * dt);
            }
            const maxTime = ability.maxChargeTime ?? 2.6;
            this.chestChargeRatio = Math.min(1.0, this.activeChest.elapsed / maxTime);
            const tier = this.chestChargeRatio >= 0.94 ? 4 : this.chestChargeRatio >= 0.65 ? 3 : this.chestChargeRatio >= 0.34 ? 2 : 1;
            if (world.sfx && typeof world.sfx.updateGammaCharge === 'function') {
              world.sfx.updateGammaCharge(this.chestChargeRatio, tier);
            }
          }
        } else if (!input.chest || this.energy <= 0.2) {
          this.activeChest = null;
          this.chestChargeRatio = 0;
          this.chestBeam = null;
          this.chestAimYaw = null;
          this._unibeamFiringStarted = false;
          this.cooldowns.chest = ability.cooldown ?? 1.1;
          if (world.sfx && typeof world.sfx.stopUnibeam === 'function') world.sfx.stopUnibeam();
        } else {
          this.activeChest.elapsed += dt;
          this.energy = Math.max(0, this.energy - (ability.energyDrain ?? 18) * dt);
          const windup = ability.windup ?? 0.28;
          this.chestChargeRatio = Math.min(1, this.activeChest.elapsed / windup);
          if (world.aim) this.chestAimYaw = Math.atan2(world.aim.x - this.x, world.aim.z - this.z);
          if (this.activeChest.elapsed >= windup) {
            if (!this._unibeamFiringStarted) {
              this._unibeamFiringStarted = true;
              if (world.sfx && typeof world.sfx.startUnibeamFire === 'function') world.sfx.startUnibeamFire();
            }
            this._tickUnibeam(dt, world, ability);
          }
        }
      }

      const prevY = this.y;
      const maxAlt = this.def.stats.maxAltitude ?? 240;
      if (this.slamState === 'rise' && this.vy <= (this.slamTarget ? 0 : 0.4)) {
        this.slamState = 'dive';
        if (!this.slamTarget) this.vy = Math.min(this.vy, -24);
      }
      if (this.isFlying && !this.slamState) {
        const climbSpeed = this.def.stats.flyAscendSpeed ?? 10.5;
        const descendSpeed = this.def.stats.flyDescendSpeed ?? climbSpeed;
        let targetVy = 0;
        if (input.ascend) targetVy = climbSpeed;
        else if (input.descend) targetVy = -descendSpeed;
        this.vy = MathUtil.lerp(this.vy, targetVy, Math.min(1, dt * 8));
        this.landing = Boolean(input.descend && !input.ascend);
      } else {
        const activeGravity = (this.slamTarget && this.slamState)
          ? this.slamTarget.gravity
          : (this.def.stats.gravity ?? 20);
        this.vy -= activeGravity * dt;
        if (this.slamState === 'dive' && !this.slamTarget) this.vy = Math.min(this.vy, -22);
      }
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      if (this.y > maxAlt) {
        this.y = maxAlt;
        this.vy = Math.min(this.vy, 0);
      }

      const resolved = typeof world.city.resolveHumanoidBuildingCollision === 'function'
        ? world.city.resolveHumanoidBuildingCollision(this.x, this.z, this.radius, this.y, prevY)
        : world.city.resolveCircleCollision(this.x, this.z, this.radius);
      this.x = resolved.x;
      this.z = resolved.z;
      if (typeof world.city.resolveHumanoidObstacles === 'function') {
        const blocked = world.city.resolveHumanoidObstacles(this.x, this.z, this.radius, this.y);
        this.x = blocked.x;
        this.z = blocked.z;
      }

      const support = typeof world.city.getHumanoidSupportY === 'function'
        ? world.city.getHumanoidSupportY(this.x, this.z, this.radius, this.y, prevY)
        : 0;
      this.groundY = support;
      const descendingOntoSurface = this.isFlying && this.landing && this.y <= support + 0.02;
      if (this.isFlying && this.y < support) {
        this.y = support;
        this.vy = Math.max(this.vy, 0);
      }
      if (descendingOntoSurface || !this.isFlying) {
        if (this.y <= support) {
          const impactVy = this.vy;
          this.y = support;
          this.vy = 0;
          this.groundY = support;
          this.isFlying = false;
          this.landing = false;
          const wasJump = this.isChargedJumping;
          this.isChargedJumping = false;
          if (this.slamImpact) this._resolveGroundSlam(world);
          else if (wasJump && impactVy < -14) {
            this.landPoseTimer = Math.max(this.landPoseTimer, 0.50);
            if (world.soldiers && typeof world.soldiers.damageInRadius === 'function') {
              world.soldiers.damageInRadius(this.x, this.y + 0.5, this.z, 5.2, 34, world, 12);
            }
            if (world.city && world.city.cars) {
              for (let c = 0; c < world.city.cars.length; c++) {
                const car = world.city.cars[c];
                if (car.alive && Math.hypot(car.x - this.x, car.z - this.z) <= 5.5) {
                  world.city.damageCar(car, 28, world.vfx);
                }
              }
            }
            if (world.vfx) {
              world.vfx.addShake(2.2, 0.22);
              world.vfx.spawnShockwave(this.x, this.y + 0.1, this.z, 5.5, 0.52, 0.88, 0.42, 0.34);
            }
            if (world.sfx) {
              if (!this.isPoweredArmor() && typeof world.sfx.playHulkImpact === 'function') world.sfx.playHulkImpact(true);
              else if (typeof world.sfx.playGroundSlam === 'function') world.sfx.playGroundSlam();
            }
          } else if (impactVy < (this.canChargeJump() ? -14.2 : -10.5) && this.isArticulatedHuman()) {
            this.landPoseTimer = Math.max(this.landPoseTimer, 0.44);
            if (this.canChargeJump() && world.sfx && typeof world.sfx.playHulkImpact === 'function') {
              world.sfx.playHulkImpact(true);
            }
          } else if (impactVy < -3.6 && this.isArticulatedHuman()) {
            this.landSquashTimer = Math.max(this.landSquashTimer, 0.22);
            if (!wasJump && this.canChargeJump() && impactVy < -5.5 && world.sfx && typeof world.sfx.playHulkImpact === 'function') {
              world.sfx.playHulkImpact(false);
            }
          }
        }
      }

      if (this.heldEnemy && (!this.heldEnemy.active || this.heldEnemy.state !== 'held')) {
        this.heldEnemy = null;
        this.grabHandLocal = null;
      }
      if (this.heldCar && world.city) {
        const endX = this.x + Math.sin(this.yaw) * 0.22;
        const endY = this.y + (this.height || 2.95) - 0.14;
        const endZ = this.z + Math.cos(this.yaw) * 0.22;
        if (this.liftTimer > 0 && this.liftStart) {
          const p = 1 - this.liftTimer / (this.liftDuration || 0.38);
          const ease = 1 - Math.pow(1 - p, 3);
          const arcOut = Math.sin(p * Math.PI) * 0.95;
          this.heldCar.x = MathUtil.lerp(this.liftStart.x, endX, ease) + Math.sin(this.yaw) * arcOut;
          this.heldCar.y = MathUtil.lerp(this.liftStart.y, endY, ease);
          this.heldCar.z = MathUtil.lerp(this.liftStart.z, endZ, ease) + Math.cos(this.yaw) * arcOut;
          this.heldCar.pitch = -Math.sin(p * Math.PI) * 0.45;
          this.heldCar.roll = 0;
          this.heldCar.yaw = this.yaw + Math.PI * 0.5 * ease;
        } else {
          this.heldCar.x = endX;
          this.heldCar.y = endY;
          this.heldCar.z = endZ;
          this.heldCar.yaw = this.yaw + Math.PI * 0.5;
          this.heldCar.pitch = 0;
          this.heldCar.roll = 0;
        }
        world.city.activeHeldCar = this.heldCar;
      }

      const pad = this.radius + 0.4;
      this.x = MathUtil.clamp(this.x, pad, world.city.width - pad);
      this.z = MathUtil.clamp(this.z, pad, world.city.depth - 8);

      this.mouthPos.x = this.x + Math.sin(this.yaw) * 0.48;
      this.mouthPos.y = this.y + (this.height || 1.9) * 0.68;
      this.mouthPos.z = this.z + Math.cos(this.yaw) * 0.48;

      if (this.isArticulatedHuman()) {
        const horizSpd = Math.hypot(this.vx || 0, this.vz || 0);
        const flySpeed = Math.min(1, horizSpd / 20);
        const hoverTarget = (this.isFlying && flySpeed < 0.20 && !this.landing) ? 1 : 0;
        this.hoverBlend = MathUtil.lerp(this.hoverBlend, hoverTarget, Math.min(1, dt * 8));

        let targetPitch = 0;
        let targetRoll = 0;
        if (this.landPoseTimer > 0) {
          const lp = Math.min(1, this.landPoseTimer / 0.55);
          targetPitch = 0.46 * lp;
        } else if (this.slamState === 'dive') {
          targetPitch = 0.92;
        } else if (this.slamState === 'rise') {
          targetPitch = -0.18;
        } else if (this.isFlying) {
          const cruise = 0.16 + flySpeed * 1.02 + (this.sprintIntensity || 0) * 0.20;
          if (flySpeed > 0.18) {
            const climbAngle = Math.atan2(this.vy || 0, Math.max(1.5, horizSpd));
            targetPitch = MathUtil.clamp(cruise - climbAngle * 0.85, 0.08, 1.72);
          } else if (this.vy > 1.2) {
            targetPitch = 0.05;
          } else if (this.landing || this.vy < -1.2) {
            targetPitch = -0.10;
          } else {
            targetPitch = cruise;
          }
          const lateralVel = this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw);
          const turnBank = -effectiveTurn * (0.28 + flySpeed * 0.34);
          targetRoll = MathUtil.clamp(-lateralVel * 0.018 + turnBank, -0.48, 0.48);
        } else if (this.walkIntensity > 0.06) {
          targetPitch = 0.04 + this.walkIntensity * 0.04 + (this.sprintIntensity || 0) * 0.07;
          targetRoll = MathUtil.clamp(-(turn || 0) * 0.09, -0.12, 0.12);
        }
        if (this.activeChest || this.activeBeam || this.fireArmTimer > 0) targetPitch *= 0.24;
        else if (this.clawTimer > 0) targetPitch *= 0.28;
        this.visualPitch = MathUtil.lerp(this.visualPitch, targetPitch, Math.min(1, dt * (this.clawTimer > 0 ? 14 : 9)));
        this.visualRoll = MathUtil.lerp(this.visualRoll, targetRoll, Math.min(1, dt * 8.5));

        const targetFlaps = this.slamState === 'dive'
          ? 0.25
          : this.landing
            ? 0.95
            : this.isFlying
              ? Math.min(1, 0.18 + flySpeed * 0.35 + (this.sprintIntensity || 0) * 0.42 + (Math.abs(targetRoll) * 0.6))
              : 0.04;
        this.flapOpen = MathUtil.lerp(this.flapOpen, targetFlaps, Math.min(1, dt * 9));

        let targetTwist = 0;
        let targetElev = 0;
        let twistRate = 12;
        if (this.clawTimer > 0 && !this.activeBeam && !this.activeChest) {
          const p = Math.max(0, Math.min(1, 1 - this.clawTimer / (this.clawDuration || 0.36)));
          if (this.id === 'hulk' && this.clawKind === 'punch') {
            const pW = p < 0.38 ? Math.sin((p / 0.38) * Math.PI * 0.5) : p < 0.58 ? Math.cos(((p - 0.38) / 0.20) * Math.PI * 0.5) : 0;
            const pA = p < 0.30 ? 0 : p < 0.72 ? Math.sin(((p - 0.30) / 0.42) * Math.PI * 0.5) : Math.cos(((p - 0.72) / 0.28) * Math.PI * 0.5);
            targetTwist = (this.clawSide || 1) * (0.48 * pW - 0.74 * pA);
            twistRate = 22;
          } else {
            const pEnv = p <= 0 ? 0 : p < 0.10 ? Math.sin((p / 0.10) * Math.PI * 0.5) : p < 0.58 ? 1 : 0.5 + 0.5 * Math.cos(((p - 0.58) / 0.42) * Math.PI);
            const pDrive = p <= 0.12
              ? 0
              : p < 0.36
                ? Math.sin(((p - 0.12) / 0.24) * Math.PI * 0.5)
                : p < 0.62
                  ? 1
                  : 0.5 + 0.5 * Math.cos(((p - 0.62) / 0.38) * Math.PI);
            const pCoil = pEnv * (1 - pDrive);
            targetTwist = (this.clawSide || 1) * (0.24 * pCoil - 0.66 * pDrive);
            twistRate = 26;
          }
        } else if (!this.isFlying && this.walkIntensity > 0.08 && !this.activeBeam && !this.activeChest && !this.landPoseTimer) {
          targetTwist = Math.sin(this.walkPhase) * (0.11 + (this.sprintIntensity || 0) * 0.07) * this.walkIntensity;
        } else if (world && world.aim && (this.activeBeam || this.activeChest || this.fireArmTimer > 0)) {
          const aimDx = world.aim.x - this.x;
          const aimDz = world.aim.z - this.z;
          const aimHoriz = Math.hypot(aimDx, aimDz);
          if (aimHoriz > 0.08) {
            const dYaw = Math.atan2(aimDx, aimDz) - this.yaw;
            const norm = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
            const maxTwist = this.activeChest ? 1.15 : 0.85;
            targetTwist = MathUtil.clamp(norm, -maxTwist, maxTwist);
            targetElev = MathUtil.clamp(Math.atan2(world.aim.y - (this.y + (this.height || 1.9) * 0.72), aimHoriz), -0.95, 0.95);
          }
        }
        this.visualTorsoTwist = MathUtil.lerp(this.visualTorsoTwist, targetTwist, Math.min(1, dt * twistRate));
        this.aimElev = MathUtil.lerp(this.aimElev, targetElev, Math.min(1, dt * 12));
      }

      if (world.sfx && this.isPoweredArmor()) {
        if (this.isFlying && typeof world.sfx.updateFlightThruster === 'function') {
          const speed = Math.hypot(this.vx, this.vz);
          const sprint = this.sprintIntensity || 0;
          const power = 0.38 + Math.min(1, speed / 22) * 0.28 + sprint * 0.55 + (this.vy > 1 ? 0.12 : 0);
          world.sfx.updateFlightThruster(power, sprint);
        } else if (typeof world.sfx.stopFlightThruster === 'function') {
          world.sfx.stopFlightThruster();
        }
      }

      this._updateProjectiles(dt, world);
    }

    _fireGun(world) {
      const ability = this.activeBeam.ability;
      const side = ability.kind === 'repulsor' ? (this.fireArmSide || this._shotSide || 1) : 0;
      const reach = ability.kind === 'repulsor' ? 0.42 : 0.48;
      this.mouthPos.x = this.x + Math.sin(this.yaw) * reach + Math.cos(this.yaw) * side * 0.28;
      this.mouthPos.y = this.y + (ability.kind === 'repulsor' ? 1.38 : 1.24);
      this.mouthPos.z = this.z + Math.cos(this.yaw) * reach - Math.sin(this.yaw) * side * 0.28;
      let ox = this.mouthPos.x;
      let oy = this.mouthPos.y;
      let oz = this.mouthPos.z;
      if (ability.kind === 'repulsor' && Array.isArray(this.palmWorld)) {
        const palm = this.palmWorld.find((p) => p.side === side);
        if (palm) {
          ox = palm.x;
          oy = palm.y;
          oz = palm.z;
        }
      }
      let dx = world.aim.x - ox;
      let dy = world.aim.y - oy;
      let dz = world.aim.z - oz;
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len; dy /= len; dz /= len;
      if (ability.kind === 'repulsor') {
        this._fireRepulsorLaser(world, ox, oy, oz, dx, dy, dz, ability, side);
        return;
      }

      this._spawnProjectile(ox, oy, oz, dx, dy, dz, ability);

      if (world.vfx) {
        world.vfx.spawnParticle({
          x: ox, y: oy, z: oz,
          vx: dx * 2, vy: dy * 2, vz: dz * 2,
          size: 0.07,
          endSize: 0.02,
          r: 1.0, g: 0.88, b: 0.38,
          a: 0.95, emissive: 0.9,
          life: 0.05
        });
      }
      if (world.sfx && typeof world.sfx.playGunshot === 'function') {
        world.sfx.playGunshot();
      }
    }

    _fireRepulsorLaser(world, ox, oy, oz, dx, dy, dz, ability, side, applyDamage = true) {
      const range = ability.range ?? 170;
      let hitT = range;
      const buildingT = world.city && typeof world.city.raycastBuildings === 'function'
        ? world.city.raycastBuildings(ox, oy, oz, dx, dy, dz, range)
        : -1;
      if (buildingT >= 0 && buildingT < hitT) hitT = buildingT;
      if (dy < -0.0001) {
        const groundT = -oy / dy;
        if (groundT >= 0 && groundT < hitT) hitT = groundT;
      }
      let soldierHit = null;
      if (world.soldiers && typeof world.soldiers.raycast === 'function') {
        soldierHit = world.soldiers.raycast(ox, oy, oz, dx, dy, dz, hitT);
        if (soldierHit && soldierHit.t < hitT) hitT = soldierHit.t;
      }
      let carHit = null;
      if (world.city && typeof world.city.raycastCar === 'function') {
        carHit = world.city.raycastCar(ox, oy, oz, dx, dy, dz, hitT);
        if (carHit && carHit.t < hitT) hitT = carHit.t;
      }
      const hx = ox + dx * hitT;
      const hy = oy + dy * hitT;
      const hz = oz + dz * hitT;
      this.palmBeam = { ox, oy, oz, dx, dy, dz, hitT, range };
      this.fireArmTimer = 0.42;
      this.blastArmSide = side;
      this.fireArmSide = side;
      this._palmLaserStarted = true;
      if (!applyDamage) return;
      if (soldierHit && soldierHit.unit && soldierHit.t <= hitT + 0.01) {
        world.soldiers.damage(soldierHit.unit, ability.damage ?? 16, world, dx * 6, dz * 6);
      } else if (carHit && carHit.car && carHit.t <= hitT + 0.01) {
        world.city.damageCar(carHit.car, 8, world.vfx);
      } else if (buildingT >= 0 && buildingT <= hitT + 0.02) {
        const hit = world.city.raycastBuildingHit(ox, oy, oz, dx, dy, dz, range);
        if (hit && world.vfx && typeof world.vfx.spawnSurfaceMark === 'function') {
          world.vfx.spawnSurfaceMark({
            kind: 'burn',
            x: hit.x, y: hit.y, z: hit.z,
            nx: hit.nx, ny: hit.ny, nz: hit.nz
          });
        }
        if (hit && hit.building && this.canDamageBuildings()) {
          world.city.damageBuilding(hit.building, ability.buildingDamage ?? 2.4, world.vfx);
        }
      } else if (world.vfx && typeof world.vfx.spawnSurfaceMark === 'function' && hitT < range - 0.05) {
        world.vfx.spawnSurfaceMark({
          kind: 'burn',
          x: hx, y: Math.max(0.04, hy), z: hz,
          nx: 0, ny: 1, nz: 0,
          life: 8
        });
      }
      if (world.vfx && hitT < range - 0.05) {
        for (let k = 0; k < 3; k++) {
          const spA = Math.random() * Math.PI * 2;
          const spSpd = 2.5 + Math.random() * 5.0;
          world.vfx.spawnParticle({
            x: hx, y: hy, z: hz,
            vx: Math.cos(spA) * spSpd - dx * 2.5,
            vy: 1.2 + Math.random() * 3.8,
            vz: Math.sin(spA) * spSpd - dz * 2.5,
            size: k === 0 ? 0.17 : 0.08, endSize: k === 0 ? 0.36 : 0.02,
            r: k === 2 ? 0.78 : 1.0, g: k === 2 ? 0.96 : 0.90, b: k === 0 ? 0.95 : (k === 1 ? 0.34 : 1.0),
            a: 0.95, emissive: 2.2,
            life: k === 0 ? 0.11 : 0.22
          });
        }
      }
    }

    _palmOrigin(side) {
      if (Array.isArray(this.palmWorld)) {
        const palm = this.palmWorld.find((p) => p.side === side);
        if (palm) return palm;
      }
      return {
        x: this.x + Math.sin(this.yaw) * 0.42 + Math.cos(this.yaw) * side * 0.28,
        y: this.y + 1.38,
        z: this.z + Math.cos(this.yaw) * 0.42 - Math.sin(this.yaw) * side * 0.28
      };
    }

    _tickPalmLaser(dt, world, ability) {
      const side = this.fireArmSide || this._shotSide || 1;
      const origin = this._palmOrigin(side);
      const ox = origin.x;
      const oy = origin.y;
      const oz = origin.z;
      let dx = world.aim.x - ox;
      let dy = world.aim.y - oy;
      let dz = world.aim.z - oz;
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len; dy /= len; dz /= len;
      if (!this._palmLaserStarted) {
        this._palmLaserStarted = true;
        this.blastArmSide = side;
        this.gunTick = 0;
        if (world.sfx && typeof world.sfx.stopRepulsorCharge === 'function') world.sfx.stopRepulsorCharge();
        if (world.sfx && typeof world.sfx.playRepulsor === 'function') world.sfx.playRepulsor();
        if (world.sfx && typeof world.sfx.startRepulsorSustain === 'function') world.sfx.startRepulsorSustain();
      }
      this.blastArmSide = side;
      this._fireRepulsorLaser(world, ox, oy, oz, dx, dy, dz, ability, side, this.gunTick <= 0);
      if (this.gunTick <= 0) this.gunTick = ability.fireInterval ?? 0.08;
    }

    _tickUnibeam(dt, world, ability) {
      this._unibeamTick = (this._unibeamTick || 0) - dt;
      const chest = this.chestWorld;
      const ox = chest ? chest.x : this.x + Math.sin(this.yaw) * 0.16;
      const oy = chest ? chest.y : this.y + 1.34;
      const oz = chest ? chest.z : this.z + Math.cos(this.yaw) * 0.16;
      let dx = world.aim.x - ox;
      let dy = world.aim.y - oy;
      let dz = world.aim.z - oz;
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len; dy /= len; dz /= len;
      this.chestAimYaw = Math.atan2(world.aim.x - this.x, world.aim.z - this.z);
      this.chestBeam = { ox, oy, oz, dx, dy, dz, range: ability.range ?? 96 };
      if (this._unibeamTick > 0) return;
      this._unibeamTick = ability.fireInterval ?? 0.07;
      const range = ability.range ?? 96;
      let hitT = range;
      const buildingT = world.city.raycastBuildings(ox, oy, oz, dx, dy, dz, range);
      if (buildingT >= 0 && buildingT < hitT) hitT = buildingT;
      if (dy < -0.0001) {
        const groundT = -oy / dy;
        if (groundT >= 0 && groundT < hitT) hitT = groundT;
      }
      let soldierHit = null;
      if (world.soldiers && typeof world.soldiers.raycast === 'function') {
        soldierHit = world.soldiers.raycast(ox, oy, oz, dx, dy, dz, hitT);
        if (soldierHit && soldierHit.t < hitT) hitT = soldierHit.t;
      }
      let carHit = null;
      if (world.city && typeof world.city.raycastCar === 'function') {
        carHit = world.city.raycastCar(ox, oy, oz, dx, dy, dz, hitT);
        if (carHit && carHit.t < hitT) hitT = carHit.t;
      }
      const hx = ox + dx * hitT;
      const hy = oy + dy * hitT;
      const hz = oz + dz * hitT;
      this.chestBeam.hitT = hitT;
      if (soldierHit && soldierHit.unit && soldierHit.t <= hitT + 0.01) {
        world.soldiers.damage(soldierHit.unit, ability.damage ?? 18, world, dx * 7, dz * 7);
      } else if (carHit && carHit.car && carHit.t <= hitT + 0.01) {
        world.city.damageCar(carHit.car, 10, world.vfx);
      } else if (buildingT >= 0 && buildingT <= hitT + 0.02) {
        const hit = world.city.raycastBuildingHit(ox, oy, oz, dx, dy, dz, range);
        if (hit && world.vfx && typeof world.vfx.spawnSurfaceMark === 'function') {
          world.vfx.spawnSurfaceMark({
            kind: 'burn',
            x: hit.x, y: hit.y, z: hit.z,
            nx: hit.nx, ny: hit.ny, nz: hit.nz
          });
        }
        if (hit && hit.building && this.canDamageBuildings()) {
          world.city.damageBuilding(hit.building, ability.buildingDamage ?? 7, world.vfx);
        }
      }
      if (world.vfx && hitT < range - 0.05) {
        for (let k = 0; k < 4; k++) {
          const spA = Math.random() * Math.PI * 2;
          const spSpd = 3.2 + Math.random() * 6.4;
          world.vfx.spawnParticle({
            x: hx, y: hy, z: hz,
            vx: Math.cos(spA) * spSpd - dx * 3.0,
            vy: 1.4 + Math.random() * 4.5,
            vz: Math.sin(spA) * spSpd - dz * 3.0,
            size: k === 0 ? 0.22 : 0.10, endSize: k === 0 ? 0.48 : 0.02,
            r: k === 1 ? 0.72 : 1.0, g: k === 1 ? 0.95 : 0.92, b: k === 2 ? 0.42 : 1.0,
            a: 0.94, emissive: 2.4,
            life: k === 0 ? 0.12 : 0.26
          });
        }
      }
    }

    _resolveGroundSlam(world) {
      this.slamImpact = false;
      this.slamState = null;
      this.slamTarget = null;
      this.landPoseTimer = 0.95;
      const ability = this.def.abilities.sweep || {};
      const radius = ability.radius ?? 4.4;
      const isCursorJump = Boolean(ability.cursorJump);
      if (world.soldiers && typeof world.soldiers.damageInRadius === 'function') {
        world.soldiers.damageInRadius(this.x, this.y + 0.4, this.z, radius, ability.damage ?? 30, world, ability.knock ?? 11);
        if (isCursorJump) {
          world.soldiers.damageInRadius(this.x, this.y + 0.4, this.z, Math.min(3.8, radius * 0.45), 45, world, 10);
        }
      }
      if (world.city && world.city.cars) {
        const carRad = radius + (isCursorJump ? 2.4 : 2.0);
        const carDmg = isCursorJump ? 38 : 16;
        for (let i = 0; i < world.city.cars.length; i++) {
          const car = world.city.cars[i];
          if (!car.alive) continue;
          if (Math.hypot(car.x - this.x, car.z - this.z) <= carRad) {
            world.city.damageCar(car, carDmg, world.vfx);
          }
        }
      }
      if (world.city && isCursorJump && this.canDamageBuildings() && (ability.buildingDamage ?? 0) > 0 && typeof world.city.damageInCone3D === 'function') {
        world.city.damageInCone3D(this.x, this.y + 1.2, this.z, this.yaw, radius + 1.5, Math.PI * 2, ability.buildingDamage, world.vfx);
      }
      if (world.vfx) {
        world.vfx.addShake(isCursorJump ? 3.4 : 2.4, isCursorJump ? 0.30 : 0.22);
        if (typeof world.vfx.spawnShockwave === 'function') {
          if (isCursorJump) {
            world.vfx.spawnShockwave(this.x, this.y + 0.10, this.z, radius * 1.25, 0.45, 0.96, 0.38, 0.42);
            world.vfx.spawnShockwave(this.x, this.y + 0.08, this.z, radius * 0.85, 0.84, 0.88, 0.82, 0.30);
          } else {
            world.vfx.spawnShockwave(this.x, this.y + 0.08, this.z, radius * 1.15, 0.72, 0.78, 0.86, 0.38);
          }
        }
        if (typeof world.vfx.spawnScorch === 'function') {
          world.vfx.spawnScorch(this.x, this.z, radius * 0.46, 0.12, 0.11, 0.10);
        }
        const crackCount = isCursorJump ? 14 : 10;
        for (let i = 0; i < crackCount; i++) {
          const a = (i / crackCount) * Math.PI * 2;
          const dist = 0.65 + (i % 4) * (isCursorJump ? 0.78 : 0.55);
          if (typeof world.vfx.spawnSurfaceMark === 'function') {
            world.vfx.spawnSurfaceMark({
              kind: 'crack',
              x: this.x + Math.sin(a) * dist,
              y: this.y + 0.04,
              z: this.z + Math.cos(a) * dist,
              nx: 0, ny: 1, nz: 0,
              life: 14
            });
          }
          world.vfx.spawnParticle({
            x: this.x + Math.sin(a) * (isCursorJump ? 0.65 : 0.4),
            y: this.y + 0.12,
            z: this.z + Math.cos(a) * (isCursorJump ? 0.65 : 0.4),
            vx: Math.sin(a) * (isCursorJump ? 4.2 : 2.4),
            vy: (isCursorJump ? 2.8 : 1.6) + Math.random() * (isCursorJump ? 2.2 : 1.0),
            vz: Math.cos(a) * (isCursorJump ? 4.2 : 2.4),
            size: isCursorJump ? 0.18 : 0.10, endSize: isCursorJump ? 0.42 : 0.22,
            r: 0.44, g: 0.42, b: 0.36, a: 0.85,
            life: isCursorJump ? 0.38 : 0.28
          });
        }
      }
      if (world.sfx) {
        if (!this.isPoweredArmor() && typeof world.sfx.playHulkImpact === 'function') world.sfx.playHulkImpact(true);
        else if (typeof world.sfx.playGroundSlam === 'function') world.sfx.playGroundSlam();
      }
    }

    render3D(renderer, time) {
      this.def.render3D(renderer, this, time);
      this._renderMeleeSwipe(renderer);
      this._renderTracers(renderer);
      this._renderUnibeam(renderer, time);
    }

    _renderTracers(renderer) {
      for (let i = 0; i < this.projectiles.length; i++) {
        const p = this.projectiles[i];
        if (!p.active) continue;
        const horiz = Math.hypot(p.vx, p.vz) || 0.0001;
        const yaw = Math.atan2(p.vx, p.vz);
        const pitch = -Math.atan2(p.vy, horiz);
        if (p.style === 'repulsor') {
          continue;
        } else {
          renderer.pushBox(p.x, p.y, p.z, 0.035, 0.035, 0.92, 1.0, 0.82, 0.28, 0.92, 1.0, yaw, pitch, 0);
          renderer.pushSphere(p.x, p.y, p.z, 0.045, 0.045, 0.045, 1.0, 0.94, 0.62, 1, 1.0, yaw);
        }
      }
    }

    _renderUnibeam(renderer, time = 0) {
      if (!this.activeChest) return;
      if (this.chestChargeRatio < 1) {
        if (this.chestWorld) {
          const c = this.chestWorld;
          const r = this.chestChargeRatio;
          const yaw = this.chestAimYaw ?? this.yaw;
          const pulse = 0.09 + r * 0.18 + Math.sin((time || 0) * 32) * 0.025;
          renderer.pushGlowCylinder(c.x, c.y, c.z, yaw, Math.PI / 2, 0, pulse * 1.45, 0.018, pulse * 1.45, 1.0, 0.72, 0.16, 0.62 + r * 0.34, 2.6);
          renderer.pushGlowSphere(c.x, c.y, c.z, 0.07 + r * 0.11, 0.07 + r * 0.11, 0.07 + r * 0.11, 1.0, 0.98, 0.84, 0.98, 2.9 + r * 0.6);
          renderer.pushGlowSphere(c.x, c.y, c.z, (0.28 - r * 0.12) * 1.5, 0.028, 0.028, 1.0, 0.82, 0.22, 0.85 * r, 2.8);
        }
        return;
      }
      if (!this.chestBeam) return;
      const b = this.chestBeam;
      const len = b.hitT ?? b.range;
      const flicker = 1 + 0.08 * Math.sin((time || 0) * 46);
      const mx = b.ox + b.dx * len * 0.5;
      const my = b.oy + b.dy * len * 0.5;
      const mz = b.oz + b.dz * len * 0.5;
      const yaw = Math.atan2(b.dx, b.dz);
      const pitch = Math.acos(Math.max(-1, Math.min(1, b.dy)));
      const coreLen = Math.max(0.04, len - 0.08);
      renderer.pushCylinder(
        b.ox + b.dx * (0.08 + coreLen * 0.5),
        b.oy + b.dy * (0.08 + coreLen * 0.5),
        b.oz + b.dz * (0.08 + coreLen * 0.5),
        yaw, pitch, 0, 0.17 * flicker, coreLen, 0.17 * flicker,
        1.0, 0.98, 0.84, 1.0, 1.0
      );
      renderer.pushGlowCylinder(mx, my, mz, yaw, pitch, 0, 0.54 * flicker, len, 0.54 * flicker, 1.0, 0.46, 0.05, 0.72, 3.6);
      renderer.pushGlowCylinder(mx, my, mz, yaw, pitch, 0, 0.36 * flicker, len, 0.36 * flicker, 1.0, 0.82, 0.18, 0.95, 3.9);
      renderer.pushGlowCylinder(mx, my, mz, yaw, pitch, 0, 0.19 * flicker, len, 0.19 * flicker, 1.0, 0.98, 0.84, 1.0, 4.2);
      // Chest reactor muzzle corona disc + surging yellow-orange shockwave rings along beam
      renderer.pushGlowCylinder(b.ox + b.dx * 0.08, b.oy + b.dy * 0.08, b.oz + b.dz * 0.08, yaw, pitch, 0, 0.62 * flicker, 0.042, 0.62 * flicker, 1.0, 0.78, 0.18, 0.90, 4.0);
      for (let k = 0; k < 3; k++) {
        const phase = (((time || 0) * 5.8 + k * 0.33) % 1);
        const dist = 0.25 + phase * Math.max(0.5, len - 0.5);
        const rw = (0.50 + phase * 0.26) * (1 - phase * 0.25);
        renderer.pushGlowCylinder(
          b.ox + b.dx * dist, b.oy + b.dy * dist, b.oz + b.dz * dist,
          yaw, pitch, 0, rw, 0.036, rw, 1.0, 0.84, 0.24, 0.84 * (1 - phase * 0.38), 3.9
        );
      }
      renderer.pushGlowSphere(b.ox, b.oy, b.oz, 0.28 * flicker, 0.28 * flicker, 0.28 * flicker, 1.0, 0.98, 0.86, 1, 3.0);
      const ex = b.ox + b.dx * len, ey = b.oy + b.dy * len, ez = b.oz + b.dz * len;
      renderer.pushGlowSphere(ex, ey, ez, 0.42 * flicker, 0.42 * flicker, 0.42 * flicker, 1.0, 0.84, 0.24, 0.98, 3.0);
    }

    _renderMeleeSwipe(renderer) {
      if (this.clawTimer <= 0 || this.clawKind === 'slam') return;
      const kick = this.clawKind === 'kick';
      const t = 1 - this.clawTimer / (this.clawDuration || 0.36);
      if (this.isPoweredArmor() && !kick) {
        if (t < 0.20 || t > 0.72) return;
        const burst = (t - 0.20) / 0.52;
        const fade = Math.sin(burst * Math.PI);
        if (fade <= 0.04) return;
        const side = this.clawSide || 1;
        const palm = Array.isArray(this.palmWorld)
          ? this.palmWorld.find((p) => p.side === side)
          : null;
        const fx = Math.sin(this.yaw);
        const fz = Math.cos(this.yaw);
        const ox = palm ? palm.x + fx * (0.08 + burst * 0.20) : this.x + fx * (0.78 + burst * 0.24);
        const oy = palm ? palm.y : this.y + 1.24;
        const oz = palm ? palm.z + fz * (0.08 + burst * 0.20) : this.z + fz * (0.78 + burst * 0.24);
        const ringR = 0.14 + burst * 0.28;
        renderer.pushGlowCylinder(ox, oy, oz, this.yaw, Math.PI / 2, 0, ringR, 0.018, ringR, 1.0, 0.88, 0.62, 0.42 * fade, 1.6);
        renderer.pushGlowSphere(ox, oy, oz, 0.08 + (1 - burst) * 0.06, 0.08 + (1 - burst) * 0.06, 0.14, 1.0, 0.90, 0.66, 0.36 * fade, 1.4);
        return;
      }
      const fade = Math.sin(MathUtil.clamp(t, 0, 1) * Math.PI);
      if (fade <= 0.02) return;
      const reach = kick ? 0.92 : 0.74;
      const sweep = kick ? 0.62 : 0.48;
      const y = this.y + (kick ? 0.52 : 1.16);
      const side = this.clawSide || 1;
      for (let i = 0; i < 3; i++) {
        const trail = Math.max(0, t - i * 0.08);
        const a = this.yaw + side * (sweep * 0.5 - trail * sweep);
        const px = this.x + Math.sin(a) * (reach - i * 0.06);
        const pz = this.z + Math.cos(a) * (reach - i * 0.06);
        const alpha = (0.34 - i * 0.09) * fade;
        renderer.pushBox(px, y, pz, 0.045, kick ? 0.035 : 0.04, 0.38 - i * 0.06, 1.0, 0.84, 0.48, alpha, 0.22, a);
      }
    }
  }

  return { register, get, list, HumanInstance3D };
})();
