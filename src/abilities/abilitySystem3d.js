window.Kaiju3D = window.Kaiju3D || {};

window.Kaiju3D.Abilities = (function () {
  const MathUtil = window.Kaiju3D.Math;
  const customKinds = new Map();
  const customBeamStyles = new Map();
  const specialUpdaters = [];
  const specialRenderers = [];

  function registerKind(kind, handler) {
    if (!kind || !handler) return;
    customKinds.set(kind, handler);
    if (typeof handler.update === 'function') specialUpdaters.push(handler.update);
    if (typeof handler.render3D === 'function') specialRenderers.push(handler.render3D);
  }

  function registerBeamStyle(style, renderFn) {
    if (!style || typeof renderFn !== 'function') return;
    customBeamStyles.set(style, renderFn);
  }

  function registerSpecialEffect({ update, render3D }) {
    if (typeof update === 'function') specialUpdaters.push(update);
    if (typeof render3D === 'function') specialRenderers.push(render3D);
  }

  function triggerAbility(kaiju, slotKey, ability, world) {
    const { city, vfx } = world;

    if (typeof ability.onTrigger === 'function') {
      ability.onTrigger(kaiju, ability, world);
      return;
    }

    if (ability.kind === 'beam') {
      kaiju.beamReleaseTimer = 0;
      kaiju.beamReleaseStart = 0;
      const idleSinceBeam = kaiju.simTime - (kaiju.lastBeamEndedAt ?? -999);
      const isEscalating = Boolean(ability.escalatingCooldown && idleSinceBeam >= ability.escalatingCooldown);
      const fireDuration = isEscalating
        ? (ability.escalateFireDuration ?? 4.25)
        : (ability.fireDuration ?? 2.45);
      const isBloomBeam = Boolean(kaiju.isBloomed && ability.bloomDps);
      const chargeStyle = isBloomBeam ? 'laser' : (ability.beamAudioStyle || ability.beamStyle || 'atomic');
      kaiju.activeBeam = {
        slotKey,
        ability,
        elapsed: 0,
        chargeDuration: isBloomBeam ? 0.36 : (ability.chargeDuration ?? 0.26),
        fireDuration,
        isEscalating,
        isBloomBeam,
        smokeEnd: isEscalating ? 0.65 : 0.16,
        laserStart: isEscalating ? 1.37 : 0.34,
        shinStage: 'charge',
        shinDownTilt: 0,
        tickTimer: 0,
        nukeFired: false,
        nukeCooldown: 0,
        lastNukeX: 0,
        lastNukeZ: 0,
        soundFired: false,
        sx: kaiju.x, sy: kaiju.y + 38, sz: kaiju.z,
        ex: world.aim.x, ey: world.aim.y, ez: world.aim.z
      };
      kaiju.beamTargetYaw = Math.atan2(world.aim.x - kaiju.x, world.aim.z - kaiju.z);
      vfx.addShake(3, 0.2);
      if (world.sfx) world.sfx.playBeamCharge(kaiju.activeBeam.chargeDuration, chargeStyle);
      return;
    }


    const customHandler = customKinds.get(ability.kind);
    if (customHandler && typeof customHandler.trigger === 'function') {
      customHandler.trigger(kaiju, slotKey, ability, world);
      return;
    }

    if (ability.kind === 'sweep') {
      kaiju.tailSide = -(kaiju.tailSide || 1);
      const dur = ability.animDuration ?? 0.34;
      kaiju.tailWhipDuration = dur;
      kaiju.tailWhipTimer = dur;

      if (ability.spinSweep) {
        kaiju.tailSpinActive = true;
        kaiju.tailSpinOffset = 0;
        vfx.addShake(3.2, 0.16);
        kaiju.pendingSweep = {
          delay: dur * 0.42,
          ability,
          tailSide: kaiju.tailSide
        };
        return;
      }

      const originYaw = kaiju.yaw + Math.PI;
      const halfArc = (ability.arcRadians ?? Math.PI * 1.45) * 0.5;
      const range = ability.range ?? 145;
      const vReach = ability.verticalReach ?? 45;

      vfx.addShake(ability.shake ?? 8, 0.25);
      if (world.sfx) world.sfx.playTailSwipe();

      const gc = ability.glowRgb ?? [0.34, 0.81, 0.88];
      vfx.spawnSlashArc({
        x: kaiju.x,
        y: kaiju.y + (kaiju.def.stats.sweepHeight ?? 28),
        z: kaiju.z,
        yaw: originYaw + kaiju.tailSide * 0.25,
        arcSpread: halfArc * 2,
        radius: range * 0.72,
        clawCount: 1,
        r: gc[0], g: gc[1], b: gc[2],
        life: 0.28
      });
      vfx.spawnShockwave(kaiju.x, kaiju.y + 8, kaiju.z, range, gc[0], gc[1], gc[2], 0.3);
      city.damageInCone3D(kaiju.x, kaiju.y, kaiju.z, originYaw, halfArc, range, vReach, ability.damage ?? 95, vfx);
      if (world.junior) {
        world.junior.applyConeAttack(kaiju.x, kaiju.y, kaiju.z, originYaw, halfArc, range, vReach, ability.damage ?? 95, 480, 155, 0.85, world);
      }
      if (world.military) {
        world.military.destroyInCone3D(kaiju.x, kaiju.y + 48, kaiju.z, originYaw, halfArc, range + 25, 130, world);
      }
      return;
    }

    if (ability.kind === 'melee') {
      const aimYaw = Math.atan2(world.aim.x - kaiju.x, world.aim.z - kaiju.z);
      const totalDur = ability.animDuration ?? 0.44;
      const windUpRatio = ability.windUpRatio ?? 0.36;
      const turnGap = MathUtil.angleDiff(kaiju.yaw, aimYaw);
      const extraTurnDur = Math.min(0.24, Math.max(0, (turnGap - 0.35) / 10.5));
      const stretchedDur = totalDur + extraTurnDur;
      kaiju.clawTimer = stretchedDur;
      kaiju.clawDuration = stretchedDur;
      kaiju.clawSide *= -1;
      if (Array.isArray(ability.comboStyles) && ability.comboStyles.length > 0) {
        kaiju.comboStep = ((kaiju.comboStep ?? -1) + 1) % ability.comboStyles.length;
        kaiju.activeMeleeStyle = ability.comboStyles[kaiju.comboStep];
      } else {
        kaiju.activeMeleeStyle = null;
      }
      kaiju.biteSeq = ((kaiju.biteSeq ?? 2) + 1) % 3;
      const headCycle = [0, 2, 1]; // Left -> Right -> Center head alternating strike order
      kaiju.meleeHeadIndex = headCycle[kaiju.biteSeq];
      if (kaiju.def && kaiju.def.abilities?.beam?.beamCount > 1) {
        kaiju.clawSide = kaiju.meleeHeadIndex === 0 ? -1 : kaiju.meleeHeadIndex === 2 ? 1 : kaiju.clawSide;
      }
      kaiju.meleeTargetYaw = aimYaw;

      // Schedule bash impact after wind-up (giving body time to turn smoothly toward cursor)
      kaiju.pendingMelee = {
        delay: totalDur * windUpRatio + extraTurnDur,
        ability,
        aimYaw
      };
      return;
    }

    if (ability.kind === 'roar') {
      const dur = ability.animDuration ?? 1.4;
      kaiju.roarTimer = dur;
      kaiju.roarDuration = dur;
      kaiju.roarWaveTimer = 0.08;
      vfx.addShake(ability.shake ?? 4.5, 1.05);
      if (world.sfx) world.sfx.playRoar(kaiju.id);
    }
  }

  function executeTailSweep(kaiju, pending, world) {
    const { city, vfx } = world;
    const ability = pending.ability;
    const originYaw = kaiju.yaw;
    const halfArc = (ability.arcRadians ?? Math.PI * 1.45) * 0.5;
    const range = ability.range ?? 270;
    const vReach = ability.verticalReach ?? 110;
    const gc = ability.glowRgb ?? [0.34, 0.81, 0.88];

    vfx.addShake(ability.shake ?? 11.5, 0.34);
    if (world.sfx) world.sfx.playTailSwipe();

    const fwdX = Math.sin(originYaw);
    const fwdZ = Math.cos(originYaw);
    vfx.spawnSlashArc({
      x: kaiju.x + fwdX * 18,
      y: kaiju.y + (kaiju.def.stats.sweepHeight ?? 38),
      z: kaiju.z + fwdZ * 18,
      yaw: originYaw,
      arcSpread: halfArc * 1.85,
      radius: range * 0.78,
      clawCount: 1,
      r: gc[0], g: gc[1], b: gc[2],
      life: 0.38
    });
    vfx.spawnShockwave(kaiju.x + fwdX * 64, kaiju.y + 12, kaiju.z + fwdZ * 64, range * 1.05, gc[0], gc[1], gc[2], 0.38);
    city.damageInCone3D(kaiju.x, kaiju.y, kaiju.z, originYaw, halfArc, range, vReach, ability.damage ?? 170, vfx);
    if (world.junior) {
      world.junior.applyConeAttack(kaiju.x, kaiju.y, kaiju.z, originYaw, halfArc, range, vReach, ability.damage ?? 170, 520, 170, 0.90, world);
    }
    if (world.military) {
      world.military.destroyInCone3D(kaiju.x, kaiju.y + 48, kaiju.z, originYaw, halfArc, range + 35, 140, world);
    }
  }

  function executeMeleeBash(kaiju, pending, world) {
    const { city, vfx } = world;
    const ability = pending.ability;
    const aimYaw = pending.aimYaw;
    const range = ability.range ?? 195;
    const halfArc = (ability.arcRadians ?? 1.38) * 0.5;
    const vReach = ability.verticalReach ?? 115;

    const fwdX = Math.sin(aimYaw);
    const fwdZ = Math.cos(aimYaw);
    const rightX = fwdZ;
    const rightZ = -fwdX;

    kaiju.vx += fwdX * (ability.lungeSpeed ?? 95);
    kaiju.vz += fwdZ * (ability.lungeSpeed ?? 95);

    const hitBuildings = [];
    const hits = city.damageInCone3D(kaiju.x, kaiju.y, kaiju.z, aimYaw, halfArc, range, vReach, ability.damage ?? 165, vfx, hitBuildings);
    const juniorHit = world.junior
      ? world.junior.applyConeAttack(kaiju.x, kaiju.y, kaiju.z, aimYaw, halfArc, range + 32, vReach, ability.damage ?? 165, 580, 190, 1.05, world)
      : false;
    const militaryHits = world.military
      ? world.military.destroyInCone3D(kaiju.x, kaiju.y + 82, kaiju.z, aimYaw, halfArc, range + 25, 120, world)
      : 0;

    if (hits > 0 || juniorHit || militaryHits > 0 || ability.meleeStyle === 'laserHorn' || ability.meleeStyle === 'scytheSlash' || ability.meleeStyle === 'martialArts') {
      if (ability.meleeStyle === 'martialArts') {
        const gc = ability.glowRgb ?? [0.32, 0.88, 1.0];
        const connected = hits > 0 || juniorHit || militaryHits > 0;
        const isSpin = kaiju.activeMeleeStyle === 'kickSpin';
        vfx.addShake((ability.shake ?? 6.2) * (connected ? 1.15 : 0.55), 0.20);
        vfx.spawnSlashArc({
          x: kaiju.x + fwdX * 18,
          y: kaiju.y + (kaiju.def.stats.meleeHeight ?? 90),
          z: kaiju.z + fwdZ * 18,
          yaw: aimYaw,
          arcSpread: isSpin ? Math.PI * 1.35 : halfArc * 1.9,
          radius: range * 0.82,
          clawCount: isSpin ? 2 : 1,
          r: gc[0], g: gc[1], b: gc[2],
          life: 0.24
        });
        if (world.sfx) world.sfx.playClawSlash(connected);
      } else if (ability.meleeStyle === 'laserHorn') {
        const gc = ability.glowRgb ?? [1.0, 0.78, 0.18];
        kaiju.activeHornSlash = {
          elapsed: 0,
          duration: 0.34,
          aimYaw,
          sideSign: kaiju.clawSide || 1,
          range: range + 42,
          coreRgb: ability.coreRgb ?? [1.0, 0.98, 0.85],
          glowRgb: gc
        };
        vfx.addShake((ability.shake ?? 7.0) * (hits > 0 ? 1.2 : 0.7), 0.24);
        vfx.spawnSlashArc({
          x: kaiju.x,
          y: kaiju.y + (kaiju.def.stats.mouthHeight ?? 138),
          z: kaiju.z,
          yaw: aimYaw,
          arcSpread: halfArc * 2.1,
          radius: range * 0.92,
          clawCount: 1,
          r: gc[0], g: gc[1], b: gc[2],
          life: 0.26
        });
        if (world.sfx && typeof world.sfx.playLaserHorn === 'function') {
          world.sfx.playLaserHorn(hits > 0);
        } else if (world.sfx) {
          world.sfx.playClawSlash(hits > 0);
        }
      } else if (ability.meleeStyle === 'scytheSlash') {
        const gc = ability.glowRgb ?? [1.0, 0.16, 0.28];
        const connected = hits > 0 || juniorHit || militaryHits > 0;
        vfx.addShake((ability.shake ?? 6.8) * (connected ? 1.18 : 0.55), 0.24);
        vfx.spawnSlashArc({
          x: kaiju.x + fwdX * 14,
          y: kaiju.y + (kaiju.def.stats.meleeHeight ?? 92),
          z: kaiju.z + fwdZ * 14,
          yaw: aimYaw - (kaiju.clawSide || 1) * 0.12,
          arcSpread: halfArc * 2.25,
          radius: range * 0.88,
          clawCount: 2,
          r: gc[0], g: gc[1], b: gc[2],
          life: 0.30
        });
        if (world.sfx) world.sfx.playClawSlash(connected);
      } else {
        vfx.addShake((ability.shake ?? 6.5) * 1.15, 0.25);
        if (world.sfx) world.sfx.playClawSlash(true);
      }

      if (hits > 0) {
        // Trajectory of the sweeping arm/horn knocks rubble & dust chunks along the swing vector on contact
        const acrossSign = -(kaiju.clawSide || 1);
        const trajX = fwdX * 0.76 + rightX * acrossSign * 0.65;
        const trajZ = fwdZ * 0.76 + rightZ * acrossSign * 0.65;
        const maxBuildings = Math.min(hitBuildings.length, 3);
        const chunksPerHit = maxBuildings > 1 ? 6 : 9;

        for (let h = 0; h < maxBuildings; h++) {
          const b = hitBuildings[h];
          const bHeight = city.getCurrentHeight(b);
          const impactY = Math.min(bHeight * 0.8, kaiju.y + (kaiju.def.stats.meleeHeight ?? 84));
          const wallRgb = b.wallColor || [0.46, 0.48, 0.52];

          for (let p = 0; p < chunksPerHit; p++) {
            const isDust = p % 4 === 0;
            const speed = (175 + Math.random() * 195) * (isDust ? 0.62 : 1.0);
            const spread = (Math.random() - 0.5) * 115;
            vfx.spawnParticle({
              x: b.cx + (Math.random() - 0.5) * (b.w * 0.45),
              y: Math.max(8, impactY + (Math.random() - 0.5) * 26),
              z: b.cz + (Math.random() - 0.5) * (b.d * 0.45),
              vx: trajX * speed - trajZ * spread,
              vy: (isDust ? 45 : 95) + Math.random() * 130,
              vz: trajZ * speed + trajX * spread,
              gravity: isDust ? -20 : 360,
              size: isDust ? 16 : 6.5 + Math.random() * 5.5,
              endSize: isDust ? 30 : 3.5,
              r: isDust ? 0.46 : wallRgb[0] * (0.82 + Math.random() * 0.25),
              g: isDust ? 0.48 : wallRgb[1] * (0.82 + Math.random() * 0.25),
              b: isDust ? 0.52 : wallRgb[2] * (0.82 + Math.random() * 0.25),
              a: isDust ? 0.52 : 0.96,
              emissive: ability.meleeStyle === 'laserHorn' && isDust ? 0.9 : 0,
              life: isDust ? 0.55 : 0.58 + Math.random() * 0.22,
              drag: isDust ? 0.91 : 0.97,
              shape: isDust ? 'sphere' : 'box',
              rot: Math.random() * Math.PI,
              vRot: (Math.random() - 0.5) * 11
            });
          }
        }
      }
    } else {
      vfx.addShake(2.2, 0.14);
      if (world.sfx) world.sfx.playClawSlash(false);
    }
  }

  function endBeam(kaiju, ability, world) {
    kaiju.lastBeamEndedAt = kaiju.simTime;
    if (kaiju.activeBeam) {
      kaiju.cooldowns[kaiju.activeBeam.slotKey] = ability.cooldown ?? 1.0;
    }
    const releaseStart = kaiju.beamFiring ? 1.0 : (kaiju.beamChargeRatio || 0);
    kaiju.activeBeam = null;
    kaiju.beamFiring = false;
    kaiju.beamReleaseDuration = 0.68;
    kaiju.beamReleaseStart = releaseStart;
    kaiju.beamReleaseTimer = releaseStart > 0.02 ? kaiju.beamReleaseDuration : 0;
    kaiju.beamChargeRatio = releaseStart > 0.02 ? releaseStart : 0;
    if (world.sfx && typeof world.sfx.stopBeamAudio === 'function') {
      world.sfx.stopBeamAudio(0.09);
    }
  }


  function updateSpecialAbilities3D(kaiju, world, dt, input) {
    for (let i = 0; i < specialUpdaters.length; i++) {
      specialUpdaters[i](kaiju, world, dt, input);
    }
  }

  function runAbility(kaiju, slotKey, ability, world, dt, input) {
    if (typeof ability.onUpdate === 'function') {
      return ability.onUpdate(kaiju, ability, world, dt, input);
    }
    if (ability.kind === 'beam') {
      updateBeamAbility(kaiju, ability, world, dt, input);
    }
  }

  function updateBeamAbility(kaiju, ability, world, dt, input) {
    const beam = kaiju.activeBeam;
    if (!beam) return;

    beam.elapsed += dt;
    const total = beam.chargeDuration + beam.fireDuration;
    const hasHoldFlag = Boolean(input && typeof input.beam === 'boolean');

    const targetYaw = Math.atan2(world.aim.x - kaiju.x, world.aim.z - kaiju.z);
    const turnSpeed = beam.elapsed < beam.chargeDuration ? 7.6 : 4.8;
    kaiju.yaw = MathUtil.turnTowards(kaiju.yaw, targetYaw, turnSpeed * dt, 11, dt);

    if (beam.elapsed < beam.chargeDuration) {
      if (hasHoldFlag && !input.beam) {
        endBeam(kaiju, ability, world);
        return;
      }
      const ratio = beam.elapsed / beam.chargeDuration;
      kaiju.beamChargeRatio = ratio;
      kaiju.beamFiring = false;
      const isBurningBeam = Boolean(kaiju.isBurning && ability.burningDpsMultiplier);
      const isBloomBeam = Boolean(kaiju.isBloomed && ability.bloomDps);
      const gc = isBurningBeam
        ? (ability.burningGlowRgb ?? [1.0, 0.12, 0.04])
        : isBloomBeam
          ? (ability.bloomGlowRgb ?? [1.0, 0.18, 0.34])
          : (ability.glowRgb ?? [0.22, 0.85, 1.0]);

      // Spawn climbing sparks off the currently igniting dorsal plates (skip for Showa unlit plates)
      if (ability.beamStyle !== 'showaVapor') {
        let sparkX = kaiju.x;
        let sparkY = kaiju.y + 65;
        let sparkZ = kaiju.z;
        const spineProg = ability.beamStyle === 'minusOne'
          ? (1 - Math.pow(Math.max(0, 1 - Math.min(1, Math.max(0, (ratio - 0.02) / 0.76))), 1 / 2.2))
          : Math.min(1, ratio / 0.92);
        if (isBloomBeam && kaiju.budPos) {
          sparkX = kaiju.budPos.x;
          sparkY = kaiju.budPos.y;
          sparkZ = kaiju.budPos.z;
        } else if (spineProg < 0.50 && kaiju.tail && kaiju.tail.length > 0) {
          const tailIdx = Math.min(kaiju.tail.length - 1, Math.max(0, Math.floor((1 - spineProg / 0.50) * (kaiju.tail.length - 1))));
          const seg = kaiju.tail[tailIdx];
          sparkX = seg.x;
          sparkY = seg.y + 24;
          sparkZ = seg.z;
        } else {
          const backT = Math.min(1, Math.max(0, (spineProg - 0.50) / 0.50));
          const sinY = Math.sin(kaiju.yaw);
          const cosY = Math.cos(kaiju.yaw);
          sparkX = kaiju.x + sinY * ((-26 + backT * 52) * 1.2);
          sparkY = kaiju.y + (62 + backT * 82);
          sparkZ = kaiju.z + cosY * ((-26 + backT * 52) * 1.2);
        }
        world.vfx.spawnParticle({
          x: sparkX + (Math.random() - 0.5) * 16,
          y: sparkY + Math.random() * 14,
          z: sparkZ + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 55,
          vy: 35 + Math.random() * 65,
          vz: (Math.random() - 0.5) * 55,
          size: 6 + ratio * 6,
          endSize: 1.5,
          r: Math.min(1, gc[0] + 0.25), g: Math.min(1, gc[1] + 0.18), b: Math.min(1, gc[2] + 0.15),
          emissive: 1,
          life: 0.28
        });
      }

      // Godzilla Minus One dramatic vacuum-inhale vortex sucking air & ionized blue streaks into open jaws!
      if (ability.beamStyle === 'minusOne') {
        const mp = kaiju.mouthPos || { x: kaiju.x + Math.sin(kaiju.yaw) * 48, y: kaiju.y + 122, z: kaiju.z + Math.cos(kaiju.yaw) * 48 };
        const fwdX = Math.sin(kaiju.yaw), fwdZ = Math.cos(kaiju.yaw);
        const rgtX = fwdZ, rgtZ = -fwdX;
        const count = ratio > 0.45 ? 3 : 2;
        for (let inh = 0; inh < count; inh++) {
          const dist = 85 + Math.random() * 155;
          const spreadLat = (Math.random() - 0.5) * (95 + ratio * 55);
          const spreadY = (Math.random() - 0.45) * 85;
          const px = mp.x + fwdX * dist + rgtX * spreadLat;
          const py = Math.max(8, mp.y + spreadY);
          const pz = mp.z + fwdZ * dist + rgtZ * spreadLat;
          const vx = (mp.x - px) * (2.6 + ratio * 1.4);
          const vy = (mp.y - py) * (2.6 + ratio * 1.4);
          const vz = (mp.z - pz) * (2.6 + ratio * 1.4);
          const isBlue = inh === 0 || ratio > 0.62;
          world.vfx.spawnParticle({
            x: px, y: py, z: pz, vx, vy, vz,
            size: isBlue ? (5 + ratio * 5) : (9 + ratio * 4),
            endSize: 1.0,
            r: isBlue ? 0.35 : 0.72, g: isBlue ? 0.92 : 0.80, b: isBlue ? 1.0 : 0.88,
            a: isBlue ? 0.86 : 0.45,
            emissive: isBlue ? 1.0 : 0.2,
            life: 0.34,
            drag: 0.99
          });
        }
      }

      // Pull energy vortex particles into mouth(s), forehead horn, or Biollante's Rose Bud as charge crests
      if (ratio > 0.55) {
        const bCount = ability.beamCount || 1;
        const primaryOrigin = isBloomBeam && kaiju.budPos
          ? kaiju.budPos
          : (ability.originFromHorn && kaiju.hornPos) ? kaiju.hornPos : kaiju.mouthPos;
        const origins = bCount > 1 && kaiju.mouthPositions ? kaiju.mouthPositions : [primaryOrigin];
        const nOrigins = bCount > 1 ? Math.min(bCount, origins.length) : 1;
        for (let m = 0; m < nOrigins; m++) {
          const mp = origins[m];
          const mx = mp ? mp.x : kaiju.x + Math.sin(kaiju.yaw) * (kaiju.radius * 0.9);
          const my = mp ? mp.y : kaiju.y + (kaiju.def.stats.mouthHeight ?? 100);
          const mz = mp ? mp.z : kaiju.z + Math.cos(kaiju.yaw) * (kaiju.radius * 0.9);
          const ang = Math.random() * Math.PI * 2;
          const dist = 16 + Math.random() * 24;
          world.vfx.spawnParticle({
            x: mx + Math.cos(ang) * dist,
            y: my + (Math.random() - 0.5) * 14,
            z: mz + Math.sin(ang) * dist,
            vx: -Math.cos(ang) * 92,
            vy: 0,
            vz: -Math.sin(ang) * 92,
            size: 5.5,
            endSize: 0.5,
            r: gc[0], g: gc[1], b: gc[2],
            emissive: 1,
            life: 0.22
          });
        }
      }
      if (beam.elapsed >= beam.chargeDuration * 0.72 && beam.isEscalating) {
        beam.shinDownTilt = Math.min(1, (beam.elapsed - beam.chargeDuration * 0.72) / (beam.chargeDuration * 0.28));
      }
      return;
    }

    if (hasHoldFlag) {
      if (!input.beam) {
        endBeam(kaiju, ability, world);
        return;
      }
      const drainRate = (kaiju.isBurning && ability.burningEnergyDrain) ? ability.burningEnergyDrain : (ability.energyDrain ?? 14);
      const drain = drainRate * dt;
      kaiju.energy = Math.max(0, kaiju.energy - drain);
      if (kaiju.energy <= 0) {
        endBeam(kaiju, ability, world);
        if (kaiju.isBurning && typeof kaiju.triggerMeltdownPulse === 'function') {
          kaiju.triggerMeltdownPulse(world);
        }
        return;
      }
    } else if (beam.elapsed >= total) {
      endBeam(kaiju, ability, world);
      return;
    }

    const isBurningBeam = Boolean(kaiju.isBurning && ability.burningDpsMultiplier);
    const isBloomBeam = Boolean(kaiju.isBloomed && ability.bloomDps);
    const isSapArc = ability.beamStyle === 'bioLaser' && !isBloomBeam;
    beam.isBurningBeam = isBurningBeam;
    beam.isBloomBeam = isBloomBeam;
    beam.isSapArc = isSapArc;

    if (!beam.soundFired) {
      beam.soundFired = true;
      const fireStyle = beam.isEscalating
        ? 'shinEscalate'
        : isBloomBeam
          ? 'laser'
          : (ability.beamAudioStyle || (ability.beamStyle === 'minusOne' ? 'atomic' : (ability.beamStyle || 'atomic')));
      if (world.sfx) {
        if (ability.beamStyle === 'minusOne' && typeof world.sfx.playPistonSlam === 'function') {
          world.sfx.playPistonSlam();
        }
        if (hasHoldFlag && typeof world.sfx.startBeamAudio === 'function') {
          world.sfx.startBeamAudio(fireStyle);
        } else {
          world.sfx.playBeamFire(beam.fireDuration, fireStyle);
        }
      }
    }

    kaiju.beamChargeRatio = 1;
    kaiju.beamFiring = true;

    const fireElapsed = beam.elapsed - beam.chargeDuration;
    const isShin = ability.beamStyle === 'shinLaser';
    if (isShin) {
      if (fireElapsed < beam.smokeEnd) beam.shinStage = 'smoke';
      else if (fireElapsed < beam.laserStart) beam.shinStage = 'fire';
      else beam.shinStage = 'laser';

      if (beam.isEscalating) {
        if (fireElapsed < beam.laserStart) {
          beam.shinDownTilt = 1.0;
        } else {
          const liftT = Math.min(1, (fireElapsed - beam.laserStart) / 0.36);
          beam.shinDownTilt = 1.0 - (liftT * liftT * (3 - 2 * liftT));
        }
      } else {
        beam.shinDownTilt = 0;
      }
    }

    // Anchor beam origin directly inside open mouth, Biollante's Rose Bud apex, or Megalon's Horn
    const beamOrigin = (isBloomBeam && kaiju.budPos)
      ? kaiju.budPos
      : (ability.originFromHorn && kaiju.hornPos) ? kaiju.hornPos : kaiju.mouthPos;
    const sx = beamOrigin ? beamOrigin.x : kaiju.x + Math.sin(kaiju.yaw) * (kaiju.radius * 0.9);
    const sy = beamOrigin ? beamOrigin.y : kaiju.y + (kaiju.def.stats.mouthHeight ?? 100);
    const sz = beamOrigin ? beamOrigin.z : kaiju.z + Math.cos(kaiju.yaw) * (kaiju.radius * 0.9);

    // Blend aim downward toward pavement during 10s escalating downward smoke/firestorm
    const downTilt = beam.shinDownTilt || 0;
    const groundAimX = sx + Math.sin(kaiju.yaw) * 145;
    const groundAimZ = sz + Math.cos(kaiju.yaw) * 145;
    const targetX = world.aim.x * (1 - downTilt) + groundAimX * downTilt;
    const targetY = world.aim.y * (1 - downTilt) + 3 * downTilt;
    const targetZ = world.aim.z * (1 - downTilt) + groundAimZ * downTilt;

    let dx = targetX - sx;
    let dy = targetY - sy;
    let dz = targetZ - sz;
    const aimLen = Math.hypot(dx, dy, dz) || 1;
    dx /= aimLen;
    dy /= aimLen;
    dz /= aimLen;

    const maxRange = isBloomBeam ? (ability.bloomRange ?? 940) : (ability.range ?? 620);
    let dist = maxRange;
    let ex, ey, ez;
    if (isSapArc) {
      // Biollante Beast Form: shorter-range heavy liquid arc splashes down onto the street at cursor (clamped to maxRange)!
      const aimDx2 = targetX - sx;
      const aimDz2 = targetZ - sz;
      const aimDist2 = Math.hypot(aimDx2, aimDz2) || 1;
      const splashDist = MathUtil.clamp(aimDist2, 95, maxRange);
      const nx2 = aimDx2 / aimDist2;
      const nz2 = aimDz2 / aimDist2;
      ex = sx + nx2 * splashDist;
      ey = 2;
      ez = sz + nz2 * splashDist;
      dist = splashDist;
      beam.arcPeak = Math.min(62, 18 + splashDist * 0.14);
    } else {
      if (dy < -0.02) {
        const groundT = (2 - sy) / dy;
        if (groundT > 20 && groundT < dist) {
          dist = groundT;
        }
      }
      // For Minus One nuclear impact beam, stop right at the first building or ground impact point so the explosion lands right where it hits!
      if (ability.nuclearImpact && world.city && typeof world.city.raycastBuildings === 'function') {
        const hitT = world.city.raycastBuildings(sx, sy, sz, dx, dy, dz, dist);
        if (hitT > 24 && hitT < dist) {
          dist = hitT;
        }
      }
      ex = sx + dx * dist;
      ey = Math.max(2, sy + dy * dist);
      ez = sz + dz * dist;
    }

    beam.sx = sx; beam.sy = sy; beam.sz = sz;
    beam.ex = ex; beam.ey = ey; beam.ez = ez;

    const effRadius = isBurningBeam
      ? (ability.beamRadius ?? 34) * (ability.burningWidthMultiplier ?? 1.9)
      : isBloomBeam
        ? (ability.bloomBeamRadius ?? 38)
        : (ability.beamRadius ?? 24);
    const effDps = isBurningBeam
      ? (ability.dps ?? 320) * (ability.burningDpsMultiplier ?? 2.5)
      : isBloomBeam
        ? (ability.bloomDps ?? 680)
        : (ability.dps ?? 240);

    world.vfx.addShake(isBurningBeam ? 6.8 : (isShin && beam.shinStage === 'laser') ? 5.6 : 4.2, 0.08);

    const gc = isBurningBeam
      ? (ability.burningGlowRgb ?? [1.0, 0.12, 0.04])
      : isBloomBeam
        ? (ability.bloomGlowRgb ?? [1.0, 0.18, 0.34])
        : (ability.glowRgb ?? [0.18, 0.77, 1.0]);
    const cc = isBurningBeam
      ? (ability.burningCoreRgb ?? [1.0, 0.94, 0.72])
      : isBloomBeam
        ? (ability.bloomCoreRgb ?? [1.0, 0.96, 0.72])
        : (ability.coreRgb ?? [0.94, 0.99, 1.0]);

    // Godzilla Minus One: Colossal Thermonuclear Mushroom Cloud Explosion at Point of Impact!
    if (ability.nuclearImpact) {
      beam.nukeCooldown = Math.max(0, (beam.nukeCooldown || 0) - dt);
      const movedFromLast = Math.hypot(ex - (beam.lastNukeX || 0), ez - (beam.lastNukeZ || 0));
      if (!beam.nukeFired || (beam.nukeCooldown <= 0 && movedFromLast > 210)) {
        beam.nukeFired = true;
        beam.nukeCooldown = 1.05;
        beam.lastNukeX = ex;
        beam.lastNukeZ = ez;
        const blastR = ability.impactExplosionRadius ?? 310;
        const blastDmg = ability.impactExplosionDamage ?? 460;
        world.city.damageInCone3D(ex, 0, ez, 0, Math.PI, blastR, 280, blastDmg, world.vfx);
        world.city.crushTreesCircle(ex, 0, ez, blastR * 0.92, world.vfx);
        if (world.military) world.military.destroyInRadius3D(ex, 60, ez, blastR + 45, 280, world);
        if (!Array.isArray(kaiju.activeNuclearBlasts)) kaiju.activeNuclearBlasts = [];
        if (kaiju.activeNuclearBlasts.length >= 4) kaiju.activeNuclearBlasts.shift();
        kaiju.activeNuclearBlasts.push({ x: ex, y: Math.max(2, ey), z: ez, elapsed: 0, duration: 2.65, radius: blastR });
        world.vfx.spawnExplosion(ex, Math.max(22, ey), ez, 2.0);
        world.vfx.spawnShockwave(ex, 16, ez, blastR * 1.25, 0.45, 0.94, 1.0, 0.62);
        world.vfx.spawnShockwave(ex, 52, ez, blastR * 1.05, 1.0, 0.56, 0.14, 0.72);
        world.vfx.spawnScorch(ex, ez, 92, 0.08, 0.04, 0.02);
        world.vfx.addShake(15.5, 0.58);
        // If Godzilla Minus One is caught inside his own Heat Ray blast radius, inflict burns, wounds & scarring that slowly heal!
        const selfBlastDist = Math.hypot(ex - kaiju.x, ez - kaiju.z);
        if (selfBlastDist <= blastR + kaiju.radius) {
          const prox = Math.max(0.50, Math.min(1.0, 1.18 - (selfBlastDist / (blastR + kaiju.radius)) * 0.68));
          kaiju.blastDamage = Math.min(1.0, Math.max(kaiju.blastDamage || 0, prox));
          kaiju.blastHealDelay = 1.45;
          for (let w = 0; w < 14; w++) {
            const ang = Math.random() * Math.PI * 2;
            const isAsh = w % 2 === 0;
            world.vfx.spawnParticle({
              x: kaiju.x + Math.cos(ang) * 28,
              y: 38 + Math.random() * 88,
              z: kaiju.z + Math.sin(ang) * 28,
              vx: Math.cos(ang) * (70 + Math.random() * 110),
              vy: 55 + Math.random() * 95,
              vz: Math.sin(ang) * (70 + Math.random() * 110),
              gravity: isAsh ? -15 : 90,
              size: isAsh ? 16 : 7,
              endSize: isAsh ? 34 : 1.5,
              r: isAsh ? 0.16 : 1.0,
              g: isAsh ? 0.14 : 0.30,
              b: isAsh ? 0.14 : 0.08,
              a: isAsh ? 0.58 : 0.92,
              emissive: isAsh ? 0.05 : 0.96,
              life: 0.55 + Math.random() * 0.30
            });
          }
        }
        if (world.sfx && typeof world.sfx.playNuclearDetonation === 'function') {
          world.sfx.playNuclearDetonation();
        }
      }
    }

    if (isShin && beam.shinStage === 'smoke') {
      // Stage 1: Heavy belching black smoke clouds & scorching embers pouring down onto the street
      for (let f = 0; f < 5; f++) {
        const startFrac = 0.08 + Math.random() * 0.45;
        const speed = 380 + Math.random() * 240;
        const isEmber = f === 0;
        world.vfx.spawnParticle({
          x: sx + (ex - sx) * startFrac + (Math.random() - 0.5) * 14,
          y: sy + (ey - sy) * startFrac + (Math.random() - 0.5) * 10,
          z: sz + (ez - sz) * startFrac + (Math.random() - 0.5) * 14,
          vx: dx * speed + (Math.random() - 0.5) * 95,
          vy: dy * speed + (Math.random() - 0.3) * 55,
          vz: dz * speed + (Math.random() - 0.5) * 95,
          gravity: isEmber ? 80 : -35,
          size: isEmber ? 6 : 18 + Math.random() * 14,
          endSize: isEmber ? 2 : 42,
          r: isEmber ? 1.0 : 0.08,
          g: isEmber ? 0.38 : 0.07,
          b: isEmber ? 0.06 : 0.10,
          a: isEmber ? 0.92 : 0.86,
          emissive: isEmber ? 1.0 : 0,
          life: isEmber ? 0.34 : 0.58 + Math.random() * 0.25,
          drag: 0.95,
          shape: 'sphere'
        });
      }
      if (beam.isEscalating) {
        // Outward rolling black smoke billowing in all 360 directions from impact point
        for (let a = 0; a < 4; a++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 190 + Math.random() * 180;
          world.vfx.spawnParticle({
            x: ex + Math.cos(ang) * 16, y: 10, z: ez + Math.sin(ang) * 16,
            vx: Math.cos(ang) * spd, vy: 28 + Math.random() * 45, vz: Math.sin(ang) * spd,
            gravity: -28, size: 22, endSize: 52, r: 0.09, g: 0.08, b: 0.11, a: 0.82, emissive: 0, life: 0.65, drag: 0.94
          });
        }
      }
    } else if (isShin && beam.shinStage === 'fire') {
      // Stage 2: Belching fire gout! When escalating after >10s, radiates fiery gouts in ALL directions 360°!
      if (ey < 28) world.vfx.spawnScorch(ex, ez, beam.isEscalating ? 32 : 20, 0.12, 0.04, 0.02);
      for (let f = 0; f < 4; f++) {
        const startFrac = 0.06 + Math.random() * 0.42;
        const speed = 520 + Math.random() * 260;
        const isViolet = f === 0 && fireElapsed > beam.laserStart - 0.18;
        world.vfx.spawnParticle({
          x: sx + (ex - sx) * startFrac + (Math.random() - 0.5) * 12,
          y: sy + (ey - sy) * startFrac + (Math.random() - 0.5) * 10,
          z: sz + (ez - sz) * startFrac + (Math.random() - 0.5) * 12,
          vx: dx * speed + (Math.random() - 0.5) * 120,
          vy: dy * speed + (Math.random() - 0.3) * 85,
          vz: dz * speed + (Math.random() - 0.5) * 120,
          gravity: -40,
          size: 16 + Math.random() * 11,
          endSize: 34,
          r: isViolet ? 0.72 : 1.0,
          g: isViolet ? 0.14 : 0.44 + Math.random() * 0.25,
          b: isViolet ? 1.0 : 0.08,
          a: 0.88,
          emissive: 1.0,
          life: 0.34 + Math.random() * 0.20,
          drag: 0.96
        });
      }
      if (beam.isEscalating) {
        // 360° radiating firestreams gouting across the entire intersection in all directions
        for (let rIdx = 0; rIdx < 6; rIdx++) {
          const ang = (rIdx / 6) * Math.PI * 2 + fireElapsed * 5.2 + Math.random() * 0.45;
          const rSpd = 320 + Math.random() * 260;
          world.vfx.spawnParticle({
            x: ex + Math.cos(ang) * 14, y: 12, z: ez + Math.sin(ang) * 14,
            vx: Math.cos(ang) * rSpd, vy: 22 + Math.random() * 75, vz: Math.sin(ang) * rSpd,
            gravity: -25,
            size: 18 + Math.random() * 12, endSize: 38,
            r: 1.0, g: 0.42 + Math.random() * 0.28, b: 0.06,
            a: 0.88, emissive: 1.0, life: 0.42 + Math.random() * 0.18, drag: 0.95
          });
        }
      }
    } else if ((isShin && beam.shinStage === 'laser') || ability.beamStyle === 'laser') {
      // Stage 3 / Coherent laser: keep the beam shaft completely solid and unbroken;
      // Shin Godzilla's razor-thin Purple Photon Ray carves glowing melted molten scars across buildings!
      if (isShin && beam.shinStage === 'laser' && world.city && typeof world.city.carveMoltenScar3D === 'function') {
        world.city.carveMoltenScar3D(sx, sy, sz, ex, ey, ez, ability.beamRadius ?? 15, dt, world.vfx);
      }
    } else if (ability.beamStyle === 'showaVapor') {
      // Pressurized misty white-pale-blue compressed-air vapor stream racing from Showa Godzilla's mouth
      for (let f = 0; f < 3; f++) {
        const startFrac = 0.04 + Math.random() * 0.42;
        const spreadR = 10 + startFrac * 44;
        const jetSpeed = 680 + Math.random() * 320;
        const ang = Math.random() * Math.PI * 2;
        world.vfx.spawnParticle({
          x: sx + (ex - sx) * startFrac + Math.cos(ang) * spreadR * 0.35,
          y: sy + (ey - sy) * startFrac + Math.sin(ang) * spreadR * 0.28,
          z: sz + (ez - sz) * startFrac + Math.sin(ang) * spreadR * 0.35,
          vx: dx * jetSpeed + Math.cos(ang) * 95,
          vy: dy * jetSpeed + 22 + Math.sin(ang) * 55,
          vz: dz * jetSpeed + Math.sin(ang) * 95,
          gravity: -18,
          size: 10 + Math.random() * 7,
          endSize: 38 + Math.random() * 14,
          r: 0.86 + Math.random() * 0.10,
          g: 0.94 + Math.random() * 0.04,
          b: 1.0,
          a: 0.26 + Math.random() * 0.14,
          emissive: 0.22,
          life: 0.36 + Math.random() * 0.18,
          drag: 0.95
        });
      }
    } else if (ability.beamStyle === 'sonic') {
      // Supersonic compression vapor puffs & shockwaves racing forward through the scream cone
      beam.sonicPulseTimer = (beam.sonicPulseTimer ?? 0) - dt;
      if (beam.sonicPulseTimer <= 0) {
        beam.sonicPulseTimer = 0.14;
        const midX = sx + (ex - sx) * 0.45;
        const midY = Math.max(12, sy + (ey - sy) * 0.45);
        const midZ = sz + (ez - sz) * 0.45;
        world.vfx.spawnShockwave(midX, midY, midZ, (ability.beamRadius ?? 52) * 2.2, gc[0], gc[1], gc[2], 0.30);
        world.vfx.spawnShockwave(ex, Math.max(10, ey), ez, (ability.beamRadius ?? 52) * 2.8, cc[0], cc[1], cc[2], 0.34);
      }
      for (let f = 0; f < 3; f++) {
        const startFrac = 0.08 + Math.random() * 0.55;
        const spreadR = 14 + startFrac * 58;
        const jetSpeed = 760 + Math.random() * 340;
        const ang = Math.random() * Math.PI * 2;
        world.vfx.spawnParticle({
          x: sx + (ex - sx) * startFrac + Math.cos(ang) * spreadR * 0.35,
          y: sy + (ey - sy) * startFrac + Math.sin(ang) * spreadR * 0.25,
          z: sz + (ez - sz) * startFrac + Math.sin(ang) * spreadR * 0.35,
          vx: dx * jetSpeed + Math.cos(ang) * 95,
          vy: dy * jetSpeed + 18 + Math.sin(ang) * 55,
          vz: dz * jetSpeed + Math.sin(ang) * 95,
          gravity: -15,
          size: 8 + Math.random() * 6,
          endSize: 28,
          r: f === 0 ? cc[0] : gc[0],
          g: f === 0 ? cc[1] : gc[1],
          b: f === 0 ? cc[2] : 0.90,
          a: 0.44,
          emissive: 0.55,
          life: 0.24 + Math.random() * 0.14,
          drag: 0.96
        });
      }
    } else if (isSapArc) {
      // Biollante Beast Form: heavy arcing droplets of glowing radioactive sap + bubbling street poison pools!
      const arcPeak = beam.arcPeak || 42;
      for (let d = 0; d < 4; d++) {
        const u = 0.08 + Math.random() * 0.85;
        const px = sx + (ex - sx) * u + (Math.random() - 0.5) * 14;
        const py = Math.max(4, sy + (ey - sy) * u + Math.sin(u * Math.PI) * arcPeak + (Math.random() - 0.5) * 10);
        const pz = sz + (ez - sz) * u + (Math.random() - 0.5) * 14;
        const isAmber = d === 0;
        world.vfx.spawnParticle({
          x: px, y: py, z: pz,
          vx: (ex - sx) * 1.1 + (Math.random() - 0.5) * 75,
          vy: (ey - sy) * 0.8 + (Math.cos(u * Math.PI) * arcPeak * 2.2) + (Math.random() - 0.5) * 45,
          vz: (ez - sz) * 1.1 + (Math.random() - 0.5) * 75,
          gravity: 260,
          size: 8 + Math.random() * 7,
          endSize: 2.5,
          r: isAmber ? 0.94 : 0.36,
          g: isAmber ? 0.98 : 0.94,
          b: isAmber ? 0.22 : 0.14,
          a: 0.92,
          emissive: 0.92,
          life: 0.32 + Math.random() * 0.18,
          drag: 0.96
        });
      }
      // Coat the landing ground in persistent bubbling toxic slime pools every 0.15s
      beam.sapPoolTimer = (beam.sapPoolTimer ?? 0) - dt;
      if (beam.sapPoolTimer <= 0) {
        beam.sapPoolTimer = 0.15;
        if (typeof world.vfx.spawnPoisonPool === 'function') {
          world.vfx.spawnPoisonPool(ex, ez, 48, 12.0);
        }
        world.vfx.spawnShockwave(ex, 4, ez, 52, 0.38, 0.96, 0.16, 0.26);
      }
    } else if (ability.beamStyle === 'auroraCorona') {
      // Rising prismatic aurora borealis curtain wisps drifting gently off SpaceGodzilla's Corona Beam
      for (let a = 0; a < 3; a++) {
        const u = 0.08 + Math.random() * 0.76;
        const spreadR = 14 + u * 36;
        const pYaw = Math.atan2(ex - sx, ez - sz);
        const rgtX = Math.cos(pYaw), rgtZ = -Math.sin(pYaw);
        const lat = (Math.random() - 0.5) * spreadR;
        const hueIdx = (a + Math.floor(beam.elapsed * 7)) % 3;
        const ar = hueIdx === 0 ? 0.16 : hueIdx === 1 ? 0.78 : 1.0;
        const ag = hueIdx === 0 ? 0.98 : hueIdx === 1 ? 0.28 : 0.60;
        const ab = hueIdx === 0 ? 0.66 : hueIdx === 1 ? 1.0 : 0.22;
        world.vfx.spawnParticle({
          x: sx + (ex - sx) * u + rgtX * lat,
          y: Math.max(6, sy + (ey - sy) * u + (Math.random() - 0.25) * 18),
          z: sz + (ez - sz) * u + rgtZ * lat,
          vx: dx * 280 + rgtX * (Math.random() - 0.5) * 55,
          vy: 38 + Math.random() * 52,
          vz: dz * 280 + rgtZ * (Math.random() - 0.5) * 55,
          gravity: -28,
          size: 9 + Math.random() * 6,
          endSize: 22 + Math.random() * 10,
          r: ar, g: ag, b: ab,
          a: 0.48,
          emissive: 0.95,
          life: 0.34 + Math.random() * 0.22,
          drag: 0.96,
          shape: 'sphere'
        });
      }
    } else {
      // Standard plasma / deep-purple laser stream particles
      for (let f = 0; f < 3; f++) {
        const startFrac = 0.05 + Math.random() * 0.34;
        const distOut = dist * startFrac;
        const mouthClear = Math.min(1, Math.max(0.18, (distOut - 12) / 65));
        const fx = sx + (ex - sx) * startFrac;
        const fy = sy + (ey - sy) * startFrac;
        const fz = sz + (ez - sz) * startFrac;
        const jetSpeed = 620 + Math.random() * 340;
        const jitter = 2.0 + mouthClear * 6.5;
        const spread = (14 + startFrac * 95) * mouthClear;
        const isHotCore = f === 0;
        world.vfx.spawnParticle({
          x: fx + (Math.random() - 0.5) * jitter,
          y: fy + (Math.random() - 0.5) * jitter,
          z: fz + (Math.random() - 0.5) * jitter,
          vx: dx * jetSpeed + (Math.random() - 0.5) * spread,
          vy: dy * jetSpeed + (Math.random() - 0.3) * spread + 22 * mouthClear,
          vz: dz * jetSpeed + (Math.random() - 0.5) * spread,
          gravity: -45,
          size: (isHotCore ? 9 + Math.random() * 5 : 14 + Math.random() * 10) * (0.28 + 0.72 * mouthClear),
          endSize: (isHotCore ? 4 : 26) * (0.4 + 0.6 * mouthClear),
          r: isHotCore ? cc[0] : gc[0] * 0.95,
          g: isHotCore ? cc[1] : gc[1] * 0.95,
          b: isHotCore ? cc[2] : gc[2] * 0.95,
          a: isHotCore ? 0.92 : 0.62,
          emissive: 1.0,
          life: 0.24 + Math.random() * 0.22,
          drag: 0.97,
          shape: 'sphere'
        });
      }
    }

    // Impact fire eruption & ground scorch at beam end
    if (Math.random() < 0.85) {
      if (ey < 22) world.vfx.spawnScorch(ex, ez, isBurningBeam ? 32 : 18, isBurningBeam ? 0.16 : 0.04, isBurningBeam ? 0.04 : 0.04, isBurningBeam ? 0.02 : 0.14);
      const isFireStage = isShin && (beam.shinStage === 'smoke' || beam.shinStage === 'fire');
      for (let k = 0; k < 2; k++) {
        world.vfx.spawnParticle({
          x: ex + (Math.random() - 0.5) * 18,
          y: ey + Math.random() * 10,
          z: ez + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 180,
          vy: 55 + Math.random() * 140,
          vz: (Math.random() - 0.5) * 180,
          gravity: 110,
          size: (isBurningBeam ? 18 : 13) + Math.random() * 9,
          endSize: 2,
          r: isFireStage ? 1.0 : (k === 0 ? cc[0] : gc[0]),
          g: isFireStage ? 0.45 : (k === 0 ? cc[1] : gc[1]),
          b: isFireStage ? 0.10 : (k === 0 ? cc[2] : gc[2]),
          a: 0.85,
          emissive: 1.0,
          life: 0.28 + Math.random() * 0.18
        });
      }
    }

    beam.tickTimer -= dt;
    if (beam.tickTimer <= 0) {
      beam.tickTimer = 0.09;
      const dmgPerTick = effDps * 0.09;
      if (isShin && beam.shinStage === 'fire' && beam.isEscalating) {
        // Radiating downward firestorm scorches buildings & vehicles in ALL directions around impact!
        world.city.damageInCone3D(ex, 16, ez, kaiju.yaw, Math.PI, 290, 125, dmgPerTick * 0.65, world.vfx);
        if (world.military) world.military.destroyInRadius3D(ex, 24, ez, 300, 130, world);
      } else {
        world.city.damageInBeam3D(sx, sy, sz, ex, ey, ez, effRadius, dmgPerTick, world.vfx);
        if (world.junior) {
          world.junior.applyBeamSegment(sx, sy, sz, ex, ey, ez, effRadius, dmgPerTick, dx, dz, world);
        }
        if (world.military) {
          world.military.destroyInBeam3D(sx, sy, sz, ex, ey, ez, effRadius + 14, world);
        }
      }
    }
  }


  function renderActiveBeam3D(renderer, kaiju, time) {
    const pushGlowSph = renderer.pushGlowSphere ? renderer.pushGlowSphere.bind(renderer) : renderer.pushSphere.bind(renderer);
    const pushGlowCyl = renderer.pushGlowCylinder ? renderer.pushGlowCylinder.bind(renderer) : pushGlowSph;
    const pushSolidCyl = renderer.pushCylinder ? renderer.pushCylinder.bind(renderer) : pushGlowCyl;
    const pushSolidSph = renderer.pushSphere ? renderer.pushSphere.bind(renderer) : pushGlowSph;
    const pushSolidWedge = renderer.pushWedge ? renderer.pushWedge.bind(renderer) : null;
    const pushSolidCrystal = renderer.pushCrystal ? renderer.pushCrystal.bind(renderer) : pushSolidWedge;
    const helpers = { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge, pushSolidCrystal };

    for (let i = 0; i < specialRenderers.length; i++) {
      specialRenderers[i](renderer, kaiju, time, helpers);
    }

    const beam = kaiju.activeBeam;
    if (!beam || !kaiju.beamFiring) return;

    const ability = beam.ability;
    const isBurningBeam = Boolean(beam.isBurningBeam || (kaiju.isBurning && ability.burningDpsMultiplier));
    const isBloomBeam = Boolean(beam.isBloomBeam || (kaiju.isBloomed && ability.bloomDps));
    const gc = isBurningBeam
      ? (ability.burningGlowRgb ?? [1.0, 0.12, 0.04])
      : isBloomBeam
        ? (ability.bloomGlowRgb ?? [1.0, 0.18, 0.34])
        : (ability.glowRgb ?? [0.18, 0.77, 1.0]);
    const cc = isBurningBeam
      ? (ability.burningCoreRgb ?? [1.0, 0.94, 0.72])
      : isBloomBeam
        ? (ability.bloomCoreRgb ?? [1.0, 0.96, 0.72])
        : (ability.coreRgb ?? [0.94, 0.99, 1.0]);

    // Biollante Flower Form: Massive Solar-Crimson & Golden-Emerald Rose Bud Hyper-Laser!

    const styleRenderer = customBeamStyles.get(ability.beamStyle);
    if (styleRenderer && styleRenderer(renderer, kaiju, beam, time, { isBurningBeam, isBloomBeam, gc, cc, ...helpers })) {
      return;
    }

    const dx = beam.ex - beam.sx;
    const dy = beam.ey - beam.sy;
    const dz = beam.ez - beam.sz;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1) return;

    const horiz = Math.hypot(dx, dz);
    const beamYaw = Math.atan2(dx, dz);
    const beamPitch = Math.atan2(horiz, dy);

    const pulse = 1 + Math.sin(time * 48) * 0.14;
    const baseRad = (isBurningBeam ? (ability.beamRadius ?? 34) * (ability.burningWidthMultiplier ?? 1.9) : (ability.beamRadius ?? 24)) * pulse;

    // Seamless volumetric plasma stream built from overlapping stretched flame ellipsoids (no hard cylinder end-caps or flat polygon rings)
    const segs = 18;

    for (let i = 0; i < segs; i++) {
      const u0 = i / segs;
      const u1 = (i + 1) / segs;
      const t0 = Math.pow(u0, 1.48);
      const t1 = Math.pow(u1, 1.48);
      const tm = (t0 + t1) * 0.5;
      const capsuleLen = Math.max(12, len * (t1 - t0) * 2.15);
      const distOut = len * tm;
      const mouthTaper = 0.09 + 0.91 * Math.min(1, Math.pow(distOut / 78, 0.90));
      const farFlare = 1.0 + tm * 0.45;
      const beamScale = mouthTaper * farFlare;

      const sx = beam.sx + dx * tm;
      const sy = beam.sy + dy * tm;
      const sz = beam.sz + dz * tm;

      pushGlowSph(sx, sy, sz, baseRad * 1.95 * beamScale, capsuleLen * 1.15, baseRad * 1.95 * beamScale, gc[0] * 0.86, gc[1] * 0.88, gc[2], isBurningBeam ? 0.34 : 0.24, 2.0, beamYaw, beamPitch, 0);
      pushGlowSph(sx, sy, sz, baseRad * 1.05 * beamScale, capsuleLen * 1.08, baseRad * 1.05 * beamScale, gc[0], gc[1], gc[2], isBurningBeam ? 0.58 : 0.44, 2.0, beamYaw, beamPitch, 0);
      pushGlowSph(sx, sy, sz, baseRad * 0.44 * (0.24 + 0.76 * mouthTaper) * (0.88 + tm * 0.32), capsuleLen * 1.04, baseRad * 0.44 * (0.24 + 0.76 * mouthTaper) * (0.88 + tm * 0.32), cc[0], cc[1], cc[2], isBurningBeam ? 0.92 : 0.80, 2.0, beamYaw, beamPitch, 0);
    }

    // Churning volumetric nuclear flame billows racing & undulating along the beam outside the snout
    const phase = (time * 8.2) % 1;
    const rightX = Math.cos(beamYaw);
    const rightZ = -Math.sin(beamYaw);
    for (let k = 0; k < 10; k++) {
      const kt = 0.07 + ((k / 10 + phase) % 1) * 0.93;
      const distOut = len * kt;
      const nodeTaper = 0.14 + 0.86 * Math.min(1, Math.max(0, (distOut - 10) / 72));
      const wobble = Math.sin(time * 24 + k * 2.3) * baseRad * 0.24 * nodeTaper;
      const rise = Math.cos(time * 19 + k * 1.7) * baseRad * 0.16 * nodeTaper;
      const kx = beam.sx + dx * kt + rightX * wobble;
      const ky = beam.sy + dy * kt + rise;
      const kz = beam.sz + dz * kt + rightZ * wobble;
      const kr = baseRad * nodeTaper * (0.78 + kt * 1.15);
      pushGlowSph(kx, ky, kz, kr * 1.05, kr * 1.35, kr * 1.05, gc[0], gc[1] * 0.94, gc[2], 0.36, 2.0, beamYaw, beamPitch, 0);
    }

    // 1995 Burning Godzilla Red Spiral Heat Ray: blazing crimson-gold helical plasma rings corkscrewing along the massive red beam!
    if (isBurningBeam) {
      const ringCount = 9;
      for (let r = 0; r < ringCount; r++) {
        const ru = ((time * 4.2 + r / ringCount) % 1);
        const rx = beam.sx + dx * ru;
        const ry = beam.sy + dy * ru;
        const rz = beam.sz + dz * ru;
        const spiralRad = baseRad * (1.28 + ru * 0.65);
        const env = Math.sin(ru * Math.PI);
        pushGlowCyl(rx, ry, rz, beamYaw, beamPitch, 0, spiralRad, 14, spiralRad, 1.0, 0.56, 0.08, 0.54 * env, 2.0);
        pushGlowCyl(rx, ry, rz, beamYaw, beamPitch, 0, spiralRad * 0.78, 8, spiralRad * 0.78, 1.0, 0.92, 0.52, 0.65 * env, 2.0);
      }
    }

    // Contained inner-mouth plasma core (stays inside jaws) & billowing incandescent impact fireball
    pushGlowSph(beam.sx, beam.sy, beam.sz, baseRad * 0.17, baseRad * 0.26, baseRad * 0.17, cc[0], cc[1], cc[2], 0.92, 2.0, beamYaw, beamPitch, 0);
    pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 2.15, baseRad * 2.15, baseRad * 2.15, gc[0], gc[1], gc[2], 0.56, 2.0);
    pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 1.15, baseRad * 1.15, baseRad * 1.15, cc[0], cc[1], cc[2], 0.78, 2.0);
  }


  return {
    triggerAbility,
    runAbility,
    updateSpecialAbilities3D,
    executeMeleeBash,
    executeTailSweep,
    renderActiveBeam3D,
    registerKind,
    registerBeamStyle,
    registerSpecialEffect
  };
})();
