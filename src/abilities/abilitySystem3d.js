window.Kaiju3D = window.Kaiju3D || {};

window.Kaiju3D.Abilities = (function () {
  const MathUtil = window.Kaiju3D.Math;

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

    if (ability.kind === 'vineSprout') {
      // Biollante Left Click: Sprout 4 snapping thorny flytrap vines straight out of the ground at cursor!
      const maxRange = ability.range ?? 460;
      const adx = world.aim.x - kaiju.x;
      const adz = world.aim.z - kaiju.z;
      const aDist = Math.hypot(adx, adz) || 1;
      const clampDist = MathUtil.clamp(aDist, 98, maxRange);
      const aimYaw = Math.atan2(adx, adz);
      kaiju.yaw = MathUtil.turnTowards(kaiju.yaw, aimYaw, 1.8, 12, 0.12);
      const pad = 42;
      const tx = MathUtil.clamp(kaiju.x + (adx / aDist) * clampDist, pad, (city.width || 2400) - pad);
      const tz = MathUtil.clamp(kaiju.z + (adz / aDist) * clampDist, pad, (city.depth || 2400) - 42);

      const tendrils = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
        const offR = i === 0 ? 6 : (22 + Math.random() * 24);
        tendrils.push({
          ox: Math.cos(ang) * offR,
          oz: Math.sin(ang) * offR,
          az: ang + (Math.random() - 0.5) * 0.5,
          height: 130 + Math.random() * 52,
          lean: 36 + Math.random() * 34,
          delay: i * 0.04,
          phase: Math.random() * 6.28
        });
      }
      if (!Array.isArray(kaiju.activeVineSprouts)) kaiju.activeVineSprouts = [];
      if (kaiju.activeVineSprouts.length >= 6) kaiju.activeVineSprouts.shift();
      kaiju.activeVineSprouts.push({
        tx, tz,
        elapsed: 0,
        duration: ability.duration ?? 0.96,
        impactRadius: ability.impactRadius ?? 118,
        damage: ability.damage ?? 205,
        hitDone: false,
        tendrils
      });
      vfx.spawnShockwave(tx, 8, tz, (ability.impactRadius ?? 118) * 0.85, 0.24, 0.88, 0.28, 0.34);
      vfx.spawnRubbleBurst(tx, 10, tz, 9, 0.34, 0.26, 0.16);
      vfx.addShake(ability.shake ?? 6.4, 0.24);
      if (world.sfx && typeof world.sfx.playVineAttack === 'function') {
        world.sfx.playVineAttack('sprout');
      } else if (world.sfx) {
        world.sfx.playTailSwipe();
      }
      return;
    }

    if (ability.kind === 'vineWhip') {
      // Biollante T: Lash 6 colossal thorny flytrap vines 360° around her body!
      kaiju.activeVineWhip = {
        elapsed: 0,
        duration: ability.duration ?? 1.05,
        range: ability.range ?? 295,
        verticalReach: ability.verticalReach ?? 145,
        damage: ability.damage ?? 210,
        hit1Done: false,
        hit2Done: false,
        seed: Math.random() * 6.28
      };
      vfx.spawnShockwave(kaiju.x, 22, kaiju.z, (ability.range ?? 295) * 0.92, 0.24, 0.92, 0.32, 0.44);
      vfx.addShake(ability.shake ?? 10.5, 0.36);
      if (world.sfx && typeof world.sfx.playVineAttack === 'function') {
        world.sfx.playVineAttack('whip');
      } else if (world.sfx) {
        world.sfx.playTailSwipe();
      }
      return;
    }

    if (ability.kind === 'mechaAssault') {
      // Mechagodzilla Left Click: alternates between continuous Twin Hand Machine Guns & Shoulder Pod Rockets on each click!
      const mode = ((kaiju.mechaWeaponToggle || 0) % 2 === 0) ? 'guns' : 'rockets';
      kaiju.mechaWeaponToggle = (kaiju.mechaWeaponToggle || 0) + 1;
      const aimYaw = Math.atan2(world.aim.x - kaiju.x, world.aim.z - kaiju.z);
      kaiju.yaw = MathUtil.turnTowards(kaiju.yaw, aimYaw, 1.5, 14, 0.14);
      kaiju.activeMechaFire = {
        mode,
        ability,
        elapsed: 0,
        minDuration: mode === 'guns' ? 0.24 : 0.30,
        fireTimer: 0,
        sideIdx: 0,
        gunRecoil: [0, 0]
      };
      return;
    }

    if (ability.kind === 'somersaultPunch') {
      const adx = world.aim.x - kaiju.x;
      const adz = world.aim.z - kaiju.z;
      const rawDist = Math.hypot(adx, adz);
      const jumpYaw = rawDist > 8 ? Math.atan2(adx, adz) : kaiju.yaw;
      const maxRange = ability.maxRange ?? 390;
      const dist = rawDist > 12 ? Math.min(maxRange, rawDist) : 180;
      const pad = 42;
      const tx = MathUtil.clamp(kaiju.x + Math.sin(jumpYaw) * dist, pad, (city.width || 2400) - pad);
      const tz = MathUtil.clamp(kaiju.z + Math.cos(jumpYaw) * dist, pad, (city.depth || 2400) - pad);
      kaiju.yaw = jumpYaw;
      kaiju.roarTimer = 0;
      kaiju.activeSomersault = {
        elapsed: 0,
        duration: ability.duration ?? 0.92,
        flightDur: 0.70,
        sx: kaiju.x,
        sy: kaiju.y,
        sz: kaiju.z,
        tx,
        tz,
        yaw: jumpYaw,
        damage: ability.damage ?? 245,
        impactRadius: ability.impactRadius ?? 185,
        landed: false
      };
      vfx.addShake(5.0, 0.20);
      vfx.spawnShockwave(kaiju.x, Math.max(8, kaiju.y + 8), kaiju.z, kaiju.radius * 1.9, 0.28, 0.88, 1.0, 0.30);
      if (world.sfx && typeof world.sfx.playTailSwipe === 'function') world.sfx.playTailSwipe();
      return;
    }

    if (ability.kind === 'dropkick') {
      const adx = world.aim.x - kaiju.x;
      const adz = world.aim.z - kaiju.z;
      const kickYaw = Math.hypot(adx, adz) > 8 ? Math.atan2(adx, adz) : kaiju.yaw;
      kaiju.yaw = kickYaw;
      kaiju.roarTimer = 0;
      kaiju.activeDropkick = {
        elapsed: 0,
        duration: ability.duration ?? 1.08,
        yaw: kickYaw,
        speed: ability.speed ?? 560,
        damage: ability.damage ?? 230,
        range: ability.range ?? 165,
        dustTimer: 0,
        hitTick: 0
      };
      vfx.addShake(6.5, 0.24);
      vfx.spawnShockwave(kaiju.x, 8, kaiju.z, kaiju.radius * 2.1, 0.85, 0.88, 0.92, 0.36);
      if (world.sfx) {
        if (typeof world.sfx.playRoar === 'function') world.sfx.playRoar('showagodzilla');
        if (typeof world.sfx.playTailSwipe === 'function') world.sfx.playTailSwipe();
      }
      return;
    }

    if (ability.kind === 'dorsalRays') {
      const range = ability.range ?? 360;
      const vReach = ability.verticalReach ?? 260;
      const damage = ability.damage ?? 185;
      const duration = ability.duration ?? 1.20;
      const gc = ability.glowRgb ?? [0.56, 0.04, 1.0];

      // 1. Vaporize ALL aircraft across the sky & blast ground units in radiating radius
      const killedPlanes = [];
      if (world.military && typeof world.military.clearAllAircraft3D === 'function') {
        world.military.clearAllAircraft3D(world, killedPlanes);
      }
      if (world.military) {
        world.military.destroyInRadius3D(kaiju.x, kaiju.y + 45, kaiju.z, range, vReach, world);
      }

      // 2. Radiating photon blast around Shin Godzilla's body
      city.damageInCone3D(kaiju.x, kaiju.y, kaiju.z, kaiju.yaw, Math.PI, range, vReach, damage, vfx);
      vfx.addShake(ability.shake ?? 11.5, 0.48);
      vfx.spawnShockwave(kaiju.x, kaiju.y + 42, kaiju.z, range, gc[0], gc[1], gc[2], 0.56);
      vfx.spawnShockwave(kaiju.x, kaiju.y + 18, kaiju.z, range * 0.85, 0.94, 0.65, 1.0, 0.38);
      for (let s = 0; s < 24; s++) {
        const ang = (s / 24) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 280 + Math.random() * 240;
        vfx.spawnParticle({
          x: kaiju.x + Math.cos(ang) * 26,
          y: kaiju.y + 38 + Math.random() * 48,
          z: kaiju.z + Math.sin(ang) * 26,
          vx: Math.cos(ang) * spd,
          vy: 45 + Math.random() * 140,
          vz: Math.sin(ang) * spd,
          gravity: 25,
          size: 8 + Math.random() * 6,
          endSize: 2,
          r: gc[0], g: gc[1], b: 1.0, a: 0.95, emissive: 1,
          life: 0.38 + Math.random() * 0.22
        });
      }
      if (world.sfx && typeof world.sfx.playDorsalRays === 'function') {
        world.sfx.playDorsalRays();
      } else if (world.sfx) {
        world.sfx.playBeamFire(0.95, 'shinLaser');
      }

      // 3. Build slicing dorsal spine beam array (direct locks on every downed aircraft + 18 sweeping 360° sky beams)
      const rays = [];
      for (let p = 0; p < killedPlanes.length; p++) {
        const targetPos = killedPlanes[p];
        rays.push({
          spineIdx: p % 12,
          targetPos,
          az: Math.atan2(targetPos.x - kaiju.x, targetPos.z - kaiju.z),
          elevStart: 0.35,
          elevSweep: 0.22,
          len: Math.hypot(targetPos.x - kaiju.x, targetPos.y - (kaiju.y + 95), targetPos.z - kaiju.z) + 40
        });
      }
      const rayCount = 18;
      for (let r = 0; r < rayCount; r++) {
        const baseAz = (r / rayCount) * Math.PI * 2 + (r % 2) * 0.14;
        rays.push({
          spineIdx: r % 12,
          targetPos: null,
          az: baseAz,
          elevStart: 0.22 + (r % 4) * 0.26,
          elevSweep: 0.65 * (r % 2 === 0 ? 1 : -0.75),
          len: 520 + (r % 3) * 140
        });
      }
      kaiju.activeDorsalRays = { elapsed: 0, duration, rays };
      return;
    }

    if (ability.kind === 'weaponsSalvo') {
      const range = ability.range ?? 420;
      const vReach = ability.verticalReach ?? 220;
      const duration = ability.duration ?? 0.95;
      const damage = ability.damage ?? 195;

      // Gather priority targets (nearby standing buildings + active ground/air military)
      const candTargets = [];
      if (world.military && world.military.units) {
        for (let i = 0; i < world.military.units.length; i++) {
          const u = world.military.units[i];
          if (!u.active) continue;
          if (MathUtil.dist2D(kaiju.x, kaiju.z, u.x, u.z) <= range * 1.35) {
            candTargets.push({ x: u.x, y: u.kind === 'plane' ? u.y : 10, z: u.z, unit: u });
          }
        }
      }
      const nearBuildings = city.queryRect ? city.queryRect(kaiju.x, kaiju.z, range) : city.buildings;
      for (let i = 0; i < nearBuildings.length; i++) {
        const b = nearBuildings[i];
        if (b.destroyed) continue;
        if (MathUtil.dist2D(kaiju.x, kaiju.z, b.cx, b.cz) <= range) {
          candTargets.push({ x: b.cx, y: Math.max(16, city.getCurrentHeight(b) * 0.55), z: b.cz, building: b });
        }
      }

      const aimYaw = Math.atan2(world.aim.x - kaiju.x, world.aim.z - kaiju.z);
      const missiles = [];
      const missileCount = 10;
      for (let m = 0; m < missileCount; m++) {
        const launchAt = (m % 5) * 0.085;
        const flightDur = 0.36 + (m % 3) * 0.06;
        let tgt;
        if (candTargets.length > 0) {
          const pick = candTargets[m % candTargets.length];
          tgt = { x: pick.x + (Math.random() - 0.5) * 14, y: pick.y, z: pick.z + (Math.random() - 0.5) * 14 };
        } else {
          const spreadYaw = aimYaw + ((m / (missileCount - 1)) - 0.5) * 2.4;
          const dist = 190 + (m % 3) * 70;
          tgt = { x: kaiju.x + Math.sin(spreadYaw) * dist, y: 12, z: kaiju.z + Math.cos(spreadYaw) * dist };
        }
        missiles.push({
          podIdx: m % 2,
          launchAt,
          flightDur,
          detonated: false,
          tx: tgt.x,
          ty: tgt.y,
          tz: tgt.z,
          arcHeight: 42 + (m % 3) * 18,
          dmg: Math.round(damage * 0.24)
        });
      }

      // Twin eye-lasers + immediate shock & rotary plasma cannon burst damage
      const bolts = [];
      for (let b = 0; b < 14; b++) {
        const bAt = 0.04 + b * 0.052;
        const bYaw = aimYaw + (Math.sin(b * 2.1) * 1.15);
        const dist = 220 + (b % 4) * 55;
        bolts.push({
          handIdx: b % 2,
          startAt: bAt,
          endAt: bAt + 0.16,
          tx: kaiju.x + Math.sin(bYaw) * dist,
          ty: 18 + (b % 3) * 22,
          tz: kaiju.z + Math.cos(bYaw) * dist,
          hitDone: false
        });
      }

      vfx.addShake(ability.shake ?? 11, 0.45);
      vfx.spawnShockwave(kaiju.x, kaiju.y + 32, kaiju.z, range * 0.72, 1.0, 0.58, 0.16, 0.36);
      city.damageInCone3D(kaiju.x, kaiju.y, kaiju.z, aimYaw, Math.PI * 0.72, range * 0.75, vReach, damage * 0.35, vfx);
      if (world.military) {
        world.military.destroyInCone3D(kaiju.x, kaiju.y + 60, kaiju.z, aimYaw, Math.PI * 0.85, range, vReach, world);
      }
      if (world.sfx && typeof world.sfx.playAllWeaponsSalvo === 'function') {
        world.sfx.playAllWeaponsSalvo();
      } else if (world.sfx) {
        world.sfx.playBeamFire(0.85, 'laser');
      }

      kaiju.activeWeaponsSalvo = {
        elapsed: 0,
        duration,
        aimYaw,
        missiles,
        bolts
      };
      return;
    }

    if (ability.kind === 'crystalEruption') {
      const range = ability.range ?? 335;
      const vReach = ability.verticalReach ?? 240;
      const duration = ability.duration ?? 2.60;
      const damage = ability.damage ?? 195;
      const ox = kaiju.x;
      const oz = kaiju.z;
      const crystals = [];

      // Concentric inner & outer rings of jagged crystal formations erupting from the earth
      const rings = [
        { count: 8,  minR: 108, maxR: 148, minH: 82,  maxH: 118, w: 24, delayBase: 0.00, delaySpan: 0.07 },
        { count: 12, minR: 215, maxR: 320, minH: 102, maxH: 148, w: 30, delayBase: 0.11, delaySpan: 0.12 }
      ];
      for (const ring of rings) {
        for (let i = 0; i < ring.count; i++) {
          const az = (i / ring.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
          const dist = ring.minR + Math.random() * (ring.maxR - ring.minR);
          const cx = ox + Math.sin(az) * dist;
          const cz = oz + Math.cos(az) * dist;
          const h = ring.minH + Math.random() * (ring.maxH - ring.minH);
          const w = ring.w * (0.85 + Math.random() * 0.35);
          const delay = ring.delayBase + (i / ring.count) * ring.delaySpan;
          crystals.push({
            x: cx,
            z: cz,
            az,
            yaw: az + (Math.random() - 0.5) * 0.6,
            tilt: 0.18 + Math.random() * 0.18,
            h,
            w,
            delay
          });
          vfx.spawnScorch(cx, cz, w * 0.95, 0.08, 0.14, 0.20);
          for (let p = 0; p < 3; p++) {
            vfx.spawnParticle({
              x: cx + (Math.random() - 0.5) * 14,
              y: 6,
              z: cz + (Math.random() - 0.5) * 14,
              vx: Math.sin(az) * (95 + Math.random() * 85) + (Math.random() - 0.5) * 70,
              vy: 90 + Math.random() * 145,
              vz: Math.cos(az) * (95 + Math.random() * 85) + (Math.random() - 0.5) * 70,
              gravity: 340,
              size: p === 0 ? 8.5 : 7.0,
              endSize: 2.5,
              r: p === 0 ? 0.85 : 0.42,
              g: p === 0 ? 0.96 : 0.88,
              b: 1.0,
              a: 0.92,
              emissive: p === 0 ? 0.8 : 0.2,
              life: 0.48 + Math.random() * 0.24,
              shape: 'box'
            });
          }
        }
      }

      vfx.addShake(ability.shake ?? 11.5, 0.52);
      vfx.spawnShockwave(ox, 16, oz, range * 0.62, 0.68, 0.95, 1.0, 0.46);
      city.damageInCone3D(ox, 0, oz, 0, Math.PI, range * 0.60, vReach, damage * 0.60, vfx);
      if (world.junior) {
        world.junior.applyConeAttack(ox, 0, oz, 0, Math.PI, range * 0.60, vReach, damage * 0.55, 520, 185, 0.95, world);
      }
      if (world.military) {
        world.military.destroyInRadius3D(ox, 40, oz, range * 0.65, vReach, world);
      }
      if (world.sfx && typeof world.sfx.playCrystalEruption === 'function') {
        world.sfx.playCrystalEruption();
      } else if (world.sfx) {
        world.sfx.playTailSwipe();
      }

      kaiju.activeCrystalEruption = {
        ox,
        oz,
        elapsed: 0,
        duration,
        range,
        verticalReach: vReach,
        damage,
        outerDone: false,
        crystals
      };
      return;
    }

    if (ability.kind === 'seismicQuake') {
      const range = ability.range ?? 285;
      const vReach = ability.verticalReach ?? 220;
      const damage = ability.damage ?? 190;
      const duration = ability.animDuration ?? 0.58;
      const gc = ability.glowRgb ?? [1.0, 0.55, 0.12];

      kaiju.quakeTimer = duration;
      vfx.addShake(ability.shake ?? 11.8, 0.48);
      if (world.sfx && typeof world.sfx.playCrystalEruption === 'function') {
        world.sfx.playCrystalEruption();
      } else if (world.sfx && typeof world.sfx.playExplosion === 'function') {
        world.sfx.playExplosion(1.4);
      }

      vfx.spawnShockwave(kaiju.x, 10, kaiju.z, range * 0.65, gc[0], gc[1], gc[2], 0.46);
      vfx.spawnShockwave(kaiju.x, 18, kaiju.z, range, 0.92, 0.34, 0.10, 0.56);
      vfx.spawnRubbleBurst(kaiju.x, 16, kaiju.z, 18, 0.44, 0.28, 0.16);
      city.damageInCone3D(kaiju.x, 0, kaiju.z, 0, Math.PI, range, vReach, damage, vfx);
      if (world.military) {
        world.military.destroyInRadius3D(kaiju.x, 40, kaiju.z, range, vReach, world);
      }
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 160 + Math.random() * 190;
        vfx.spawnParticle({
          x: kaiju.x + Math.sin(ang) * 32,
          y: 8,
          z: kaiju.z + Math.cos(ang) * 32,
          vx: Math.sin(ang) * spd,
          vy: 140 + Math.random() * 150,
          vz: Math.cos(ang) * spd,
          gravity: 340,
          size: 8 + Math.random() * 5,
          endSize: 2,
          r: i % 2 === 0 ? gc[0] : 0.44,
          g: i % 2 === 0 ? gc[1] : 0.30,
          b: i % 2 === 0 ? gc[2] : 0.18,
          a: 0.95,
          emissive: i % 2 === 0 ? 0.75 : 0,
          life: 0.48 + Math.random() * 0.25,
          shape: 'box'
        });
      }
      return;
    }

    if (ability.kind === 'wingGale') {
      const originYaw = kaiju.yaw;
      const halfArc = (ability.arcRadians ?? Math.PI * 1.45) * 0.5;
      const range = ability.range ?? 295;
      const vReach = ability.verticalReach ?? 230;
      const damage = ability.damage ?? 165;
      const duration = ability.animDuration ?? 0.62;
      const gc = ability.glowRgb ?? [1.0, 0.84, 0.25];

      kaiju.wingGaleDuration = duration;
      kaiju.wingGaleTimer = duration;
      vfx.addShake(ability.shake ?? 11.0, 0.38);
      if (world.sfx && typeof world.sfx.playWingGale === 'function') {
        world.sfx.playWingGale();
      } else if (world.sfx && typeof world.sfx.playWingFlap === 'function') {
        world.sfx.playWingFlap(1.35);
      }

      const fwdX = Math.sin(originYaw);
      const fwdZ = Math.cos(originYaw);
      const rightX = fwdZ;
      const rightZ = -fwdX;
      vfx.spawnShockwave(kaiju.x, kaiju.y + 34, kaiju.z, range * 0.65, gc[0], gc[1], gc[2], 0.36);
      city.damageInCone3D(kaiju.x, kaiju.y, kaiju.z, originYaw, halfArc, range, vReach, damage * 0.55, vfx);
      if (world.military) {
        world.military.destroyInCone3D(kaiju.x, kaiju.y + 48, kaiju.z, originYaw, halfArc, range + 35, vReach, world);
        world.military.destroyInRadius3D(kaiju.x, kaiju.y + 42, kaiju.z, range * 0.45, vReach, world);
      }

      // Swirling wing-draft vortex wisps rising around both colossal golden wings
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const spread = (Math.random() - 0.5) * halfArc * 1.4;
        const ang = originYaw + spread;
        const spd = 210 + Math.random() * 190;
        vfx.spawnParticle({
          x: kaiju.x + rightX * (side * (35 + Math.random() * 48)) + fwdX * 14,
          y: kaiju.y + 42 + Math.random() * 45,
          z: kaiju.z + rightZ * (side * (35 + Math.random() * 48)) + fwdZ * 14,
          vx: Math.sin(ang) * spd + rightX * (side * 65),
          vy: -12 + Math.random() * 65,
          vz: Math.cos(ang) * spd + rightZ * (side * 65),
          gravity: -18,
          size: 10 + Math.random() * 8,
          endSize: 28,
          r: gc[0], g: gc[1], b: 0.65,
          a: 0.58,
          emissive: 0.45,
          life: 0.44 + Math.random() * 0.22
        });
      }

      kaiju.activeWingGale = {
        elapsed: 0,
        duration,
        slammed: false,
        originYaw,
        halfArc,
        range,
        verticalReach: vReach,
        damage,
        gc
      };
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

    if (ability.kind === 'silkShot') {
      const aimYaw = Math.atan2(world.aim.x - kaiju.x, world.aim.z - kaiju.z);
      const duration = ability.animDuration ?? 0.56;
      const range = ability.range ?? 460;
      const damage = ability.damage ?? 150;
      const impactRadius = ability.impactRadius ?? 92;

      kaiju.clawTimer = duration;
      kaiju.clawDuration = duration;
      kaiju.meleeTargetYaw = aimYaw;

      const origin = kaiju.mouthPos || {
        x: kaiju.x + Math.sin(aimYaw) * 28,
        y: kaiju.y + (kaiju.def.stats.mouthHeight ?? 68),
        z: kaiju.z + Math.cos(aimYaw) * 28
      };
      let dx = world.aim.x - origin.x;
      let dy = Math.max(6, world.aim.y) - origin.y;
      let dz = world.aim.z - origin.z;
      const rawDist = Math.hypot(dx, dy, dz) || 1;
      const dist = Math.max(85, Math.min(range, rawDist));
      dx /= rawDist; dy /= rawDist; dz /= rawDist;

      const tx = origin.x + dx * dist;
      const ty = Math.max(6, origin.y + dy * dist);
      const tz = origin.z + dz * dist;

      // Immediate mouth silk spray puffs
      for (let i = 0; i < 6; i++) {
        const spd = 190 + Math.random() * 190;
        vfx.spawnParticle({
          x: origin.x + (Math.random() - 0.5) * 6,
          y: origin.y + (Math.random() - 0.5) * 6,
          z: origin.z + (Math.random() - 0.5) * 6,
          vx: dx * spd + (Math.random() - 0.5) * 55,
          vy: dy * spd + (Math.random() - 0.3) * 45,
          vz: dz * spd + (Math.random() - 0.5) * 55,
          gravity: 110,
          size: 4.5 + Math.random() * 3.5,
          endSize: 1.2,
          r: 0.96, g: 0.97, b: 1.0,
          a: 0.88,
          emissive: 0.45,
          life: 0.24 + Math.random() * 0.14
        });
      }

      vfx.addShake(ability.shake ?? 3.6, 0.16);
      if (world.sfx && typeof world.sfx.playSilkShot === 'function') {
        world.sfx.playSilkShot();
      } else if (world.sfx) {
        world.sfx.playClawSlash(false);
      }

      kaiju.activeSilkShot = {
        elapsed: 0,
        duration,
        flightDur: 0.13,
        hitDone: false,
        aimYaw,
        tx, ty, tz,
        dx, dy, dz,
        range,
        damage,
        impactRadius,
        seed: Math.random() * 50
      };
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
    // Mechagodzilla continuous alternating Click weapons (Twin Hand Machine Guns <-> Shoulder Pod Rockets)
    if (kaiju.activeMechaFire) {
      const mf = kaiju.activeMechaFire;
      const ab = mf.ability;
      mf.elapsed += dt;
      mf.gunRecoil[0] = Math.max(0, mf.gunRecoil[0] - dt * 11);
      mf.gunRecoil[1] = Math.max(0, mf.gunRecoil[1] - dt * 11);

      const isHeld = Boolean(input && input.meleeHeld);
      const stillFiring = (mf.elapsed < mf.minDuration || isHeld) && kaiju.energy > 0.5 && !kaiju.activeBeam;
      if (!stillFiring) {
        kaiju.activeMechaFire = null;
      } else {
        const aimYaw = Math.atan2(world.aim.x - kaiju.x, world.aim.z - kaiju.z);
        kaiju.yaw = MathUtil.turnTowards(kaiju.yaw, aimYaw, 6.2 * dt, 11, dt);
        const drain = (ab.energyDrain ?? 11) * dt;
        kaiju.energy = Math.max(0, kaiju.energy - drain);

        mf.fireTimer -= dt;
        if (mf.fireTimer <= 0) {
          const isGuns = mf.mode === 'guns';
          mf.fireTimer = isGuns ? 0.072 : 0.175;
          const sIdx = mf.sideIdx % 2;
          mf.sideIdx++;
          mf.gunRecoil[sIdx] = 1.0;

          const sinY = Math.sin(kaiju.yaw), cosY = Math.cos(kaiju.yaw);
          const rX = cosY, rZ = -sinY;
          const sideSign = sIdx === 0 ? -1 : 1;
          const fallbackOrigin = isGuns
            ? { x: kaiju.x + rX * (sideSign * 30) + sinY * 44, y: kaiju.y + 84, z: kaiju.z + rZ * (sideSign * 30) + cosY * 44 }
            : { x: kaiju.x + rX * (sideSign * 26) + sinY * 14, y: kaiju.y + 118, z: kaiju.z + rZ * (sideSign * 26) + cosY * 14 };
          const originArr = isGuns ? kaiju.handPositions : kaiju.podPositions;
          const orig = (originArr && originArr[sIdx]) ? originArr[sIdx] : fallbackOrigin;

          // Aim target along cursor clamped to range (with light realistic spread)
          const maxR = ab.range ?? 640;
          const adx = world.aim.x - orig.x;
          const ady = Math.max(8, world.aim.y) - orig.y;
          const adz = world.aim.z - orig.z;
          const aLen = Math.hypot(adx, ady, adz) || 1;
          let hitDist = Math.min(maxR, Math.max(85, aLen));
          const ndx = adx / aLen, ndy = ady / aLen, ndz = adz / aLen;
          if (world.city && typeof world.city.raycastBuildings === 'function') {
            const rayT = world.city.raycastBuildings(orig.x, orig.y, orig.z, ndx, ndy, ndz, hitDist);
            if (rayT > 18 && rayT < hitDist) hitDist = rayT;
          }
          const spread = isGuns ? 18 : 26;
          const tx = orig.x + ndx * hitDist + (Math.random() - 0.5) * spread;
          const ty = Math.max(6, orig.y + ndy * hitDist + (Math.random() - 0.5) * (spread * 0.6));
          const tz = orig.z + ndz * hitDist + (Math.random() - 0.5) * spread;

          if (!Array.isArray(kaiju.activeMechaProjectiles)) kaiju.activeMechaProjectiles = [];
          if (kaiju.activeMechaProjectiles.length >= 42) kaiju.activeMechaProjectiles.shift();
          kaiju.activeMechaProjectiles.push({
            kind: isGuns ? 'bullet' : 'rocket',
            sx: orig.x, sy: orig.y, sz: orig.z,
            tx, ty, tz,
            elapsed: 0,
            flightDur: isGuns ? Math.max(0.08, Math.min(0.18, hitDist / 2600)) : Math.max(0.18, Math.min(0.42, hitDist / 1350)),
            arcHeight: isGuns ? 0 : (18 + Math.random() * 26),
            damage: isGuns ? ((ab.gunDps ?? 265) * 0.082) : (ab.rocketDamage ?? 145),
            blastRadius: isGuns ? 34 : (ab.rocketRadius ?? 96)
          });

          if (world.vfx) {
            world.vfx.addShake(isGuns ? 1.8 : 3.2, isGuns ? 0.07 : 0.12);
            world.vfx.spawnParticle({
              x: orig.x, y: orig.y, z: orig.z,
              vx: ndx * 95 + (Math.random() - 0.5) * 35,
              vy: 18 + Math.random() * 28,
              vz: ndz * 95 + (Math.random() - 0.5) * 35,
              size: isGuns ? 8 : 12, endSize: isGuns ? 2 : 24,
              r: 1.0, g: isGuns ? 0.86 : 0.60, b: isGuns ? 0.34 : 0.18,
              a: isGuns ? 0.92 : 0.72, emissive: 1.0, life: isGuns ? 0.12 : 0.24
            });
          }
          if (world.sfx) {
            if (isGuns && typeof world.sfx.playAutocannonShot === 'function') world.sfx.playAutocannonShot();
            else if (!isGuns && typeof world.sfx.playRocketLaunch === 'function') world.sfx.playRocketLaunch();
          }
        }
      }
    }

    // Update in-flight Mechagodzilla hand machine-gun tracers & shoulder rockets
    if (Array.isArray(kaiju.activeMechaProjectiles) && kaiju.activeMechaProjectiles.length > 0) {
      for (let i = kaiju.activeMechaProjectiles.length - 1; i >= 0; i--) {
        const pr = kaiju.activeMechaProjectiles[i];
        pr.elapsed += dt;
        const u = Math.min(1, pr.elapsed / pr.flightDur);
        if (pr.kind === 'rocket' && u < 1 && Math.random() < 0.72 && world.vfx) {
          const rx = MathUtil.lerp(pr.sx, pr.tx, u);
          const ry = MathUtil.lerp(pr.sy, pr.ty, u) + Math.sin(u * Math.PI) * pr.arcHeight;
          const rz = MathUtil.lerp(pr.sz, pr.tz, u);
          world.vfx.spawnParticle({
            x: rx, y: ry, z: rz,
            vx: (Math.random() - 0.5) * 20, vy: 12, vz: (Math.random() - 0.5) * 20,
            size: 6, endSize: 16, r: 0.86, g: 0.84, b: 0.82, a: 0.44, emissive: 0.15, life: 0.34
          });
        }
        if (u >= 1) {
          if (pr.kind === 'rocket') {
            if (world.city) {
              world.city.damageInCone3D(pr.tx, Math.max(0, pr.ty - 24), pr.tz, 0, Math.PI, pr.blastRadius, 155, pr.damage, world.vfx);
            }
            if (world.military) {
              world.military.destroyInRadius3D(pr.tx, pr.ty, pr.tz, pr.blastRadius + 14, 150, world);
            }
            if (world.vfx) {
              world.vfx.spawnExplosion(pr.tx, Math.max(12, pr.ty), pr.tz, 0.92);
              world.vfx.spawnShockwave(pr.tx, Math.max(8, pr.ty), pr.tz, pr.blastRadius * 0.95, 1.0, 0.56, 0.14, 0.30);
            }
          } else {
            if (world.city) {
              world.city.damageInCone3D(pr.tx, Math.max(0, pr.ty - 14), pr.tz, 0, Math.PI, pr.blastRadius, 95, pr.damage, world.vfx);
            }
            if (world.military) {
              world.military.destroyInRadius3D(pr.tx, pr.ty, pr.tz, pr.blastRadius + 10, 85, world);
            }
            if (world.vfx) {
              for (let sp = 0; sp < 3; sp++) {
                world.vfx.spawnParticle({
                  x: pr.tx + (Math.random() - 0.5) * 8,
                  y: pr.ty + (Math.random() - 0.5) * 8,
                  z: pr.tz + (Math.random() - 0.5) * 8,
                  vx: (Math.random() - 0.5) * 140,
                  vy: 45 + Math.random() * 95,
                  vz: (Math.random() - 0.5) * 140,
                  gravity: 220,
                  size: 5.5, endSize: 1.0,
                  r: 1.0, g: 0.78, b: 0.24, a: 0.94, emissive: 1.0, life: 0.22
                });
              }
            }
          }
          kaiju.activeMechaProjectiles.splice(i, 1);
        }
      }
    }

    if (kaiju.activeDorsalRays) {
      const dr = kaiju.activeDorsalRays;
      dr.elapsed += dt;
      if (dr.elapsed >= dr.duration) {
        kaiju.activeDorsalRays = null;
      }
    }

    if (kaiju.activeWeaponsSalvo) {
      const sv = kaiju.activeWeaponsSalvo;
      sv.elapsed += dt;
      for (let i = 0; i < sv.missiles.length; i++) {
        const m = sv.missiles[i];
        const age = sv.elapsed - m.launchAt;
        if (age < 0 || m.detonated) continue;
        const u = Math.min(1, age / m.flightDur);
        const pod = (kaiju.podPositions && kaiju.podPositions[m.podIdx]) || {
          x: kaiju.x + (m.podIdx === 0 ? -24 : 24),
          y: kaiju.y + 118,
          z: kaiju.z
        };
        const mx = MathUtil.lerp(pod.x, m.tx, u);
        const my = MathUtil.lerp(pod.y, m.ty, u) + Math.sin(u * Math.PI) * m.arcHeight;
        const mz = MathUtil.lerp(pod.z, m.tz, u);

        if (u < 1 && Math.random() < 0.75) {
          world.vfx.spawnParticle({
            x: mx, y: my, z: mz,
            vx: (Math.random() - 0.5) * 32,
            vy: 15 + Math.random() * 25,
            vz: (Math.random() - 0.5) * 32,
            gravity: -15, size: 7.5, endSize: 14,
            r: 1.0, g: 0.62, b: 0.18, a: 0.85, emissive: 1.0, life: 0.22
          });
        }
        if (u >= 1) {
          m.detonated = true;
          world.vfx.spawnExplosion(m.tx, m.ty, m.tz, 0.85);
          world.vfx.addShake(4.2, 0.14);
          world.city.damageInCone3D(m.tx, m.ty, m.tz, 0, Math.PI, 82, 160, m.dmg, world.vfx);
          if (world.military) world.military.destroyInRadius3D(m.tx, m.ty, m.tz, 95, 160, world);
        }
      }
      for (let i = 0; i < sv.bolts.length; i++) {
        const b = sv.bolts[i];
        if (!b.hitDone && sv.elapsed >= b.endAt) {
          b.hitDone = true;
          world.city.damageInCone3D(b.tx, b.ty, b.tz, 0, Math.PI, 55, 120, 26, world.vfx);
          world.vfx.spawnExplosion(b.tx, b.ty, b.tz, 0.42);
        }
      }
      if (sv.elapsed >= sv.duration) {
        kaiju.activeWeaponsSalvo = null;
      }
    }

    if (kaiju.activeCrystalEruption) {
      const ce = kaiju.activeCrystalEruption;
      ce.elapsed += dt;
      if (!ce.outerDone && ce.elapsed >= 0.15) {
        ce.outerDone = true;
        world.vfx.spawnShockwave(ce.ox, 14, ce.oz, ce.range, 0.36, 0.88, 1.0, 0.54);
        world.city.damageInCone3D(ce.ox, 0, ce.oz, 0, Math.PI, ce.range, ce.verticalReach, ce.damage * 0.65, world.vfx);
        if (world.junior) {
          world.junior.applyConeAttack(ce.ox, 0, ce.oz, 0, Math.PI, ce.range, ce.verticalReach, ce.damage * 0.65, 560, 195, 1.0, world);
        }
        if (world.military) {
          world.military.destroyInRadius3D(ce.ox, 45, ce.oz, ce.range, ce.verticalReach, world);
        }
      }
      if (ce.elapsed >= ce.duration) {
        kaiju.activeCrystalEruption = null;
      }
    }

    if (kaiju.activeWingGale) {
      const wg = kaiju.activeWingGale;
      wg.elapsed += dt;
      if (!wg.slammed && wg.elapsed >= 0.17) {
        wg.slammed = true;
        const fx = Math.sin(kaiju.yaw);
        const fz = Math.cos(kaiju.yaw);
        const cx = kaiju.x + fx * 54;
        const cz = kaiju.z + fz * 54;
        world.vfx.addShake(8.5, 0.28);
        world.vfx.spawnShockwave(cx, kaiju.y + 38, cz, wg.range * 1.05, wg.gc[0], wg.gc[1], wg.gc[2], 0.48);
        world.vfx.spawnShockwave(kaiju.x, kaiju.y + 12, kaiju.z, wg.range * 0.92, 0.96, 0.92, 0.72, 0.36);
        world.city.damageInCone3D(kaiju.x, kaiju.y, kaiju.z, kaiju.yaw, wg.halfArc, wg.range, wg.verticalReach, wg.damage * 0.50, world.vfx);
        if (world.military) {
          world.military.destroyInCone3D(kaiju.x, kaiju.y + 46, kaiju.z, kaiju.yaw, wg.halfArc, wg.range + 45, wg.verticalReach, world);
        }
        for (let i = 0; i < 20; i++) {
          const ang = kaiju.yaw + (Math.random() - 0.5) * wg.halfArc * 1.5;
          const spd = 290 + Math.random() * 240;
          world.vfx.spawnParticle({
            x: cx + (Math.random() - 0.5) * 70,
            y: kaiju.y + 14 + Math.random() * 48,
            z: cz + (Math.random() - 0.5) * 70,
            vx: Math.sin(ang) * spd,
            vy: 15 + Math.random() * 65,
            vz: Math.cos(ang) * spd,
            gravity: -12,
            size: 13 + Math.random() * 10,
            endSize: 34,
            r: wg.gc[0], g: wg.gc[1], b: 0.75,
            a: 0.62,
            emissive: 0.35,
            life: 0.46 + Math.random() * 0.22
          });
        }
      }
      if (wg.elapsed >= wg.duration) {
        kaiju.activeWingGale = null;
      }
    }

    if (kaiju.activeSilkShot) {
      const ss = kaiju.activeSilkShot;
      ss.elapsed += dt;
      if (!ss.hitDone && ss.elapsed >= ss.flightDur) {
        ss.hitDone = true;
        const origin = kaiju.mouthPos || { x: kaiju.x, y: kaiju.y + 68, z: kaiju.z };
        const beamHits = world.city.damageInBeam3D(origin.x, origin.y, origin.z, ss.tx, ss.ty, ss.tz, 24, ss.damage * 0.45, world.vfx);
        const coneHits = world.city.damageInCone3D(ss.tx, Math.max(0, ss.ty - 20), ss.tz, 0, Math.PI, ss.impactRadius, 155, ss.damage * 0.85, world.vfx);
        if (world.junior) {
          world.junior.applyBeamSegment(origin.x, origin.y, origin.z, ss.tx, ss.ty, ss.tz, 32, ss.damage * 0.85, ss.dx, ss.dz, world);
        }
        if (world.military) {
          world.military.destroyInBeam3D(origin.x, origin.y, origin.z, ss.tx, ss.ty, ss.tz, 32, world);
          world.military.destroyInRadius3D(ss.tx, ss.ty, ss.tz, ss.impactRadius + 15, 145, world);
        }
        if (ss.ty < 36) {
          world.vfx.spawnScorch(ss.tx, ss.tz, 26, 0.86, 0.88, 0.92);
        }
        world.vfx.spawnShockwave(ss.tx, Math.max(8, ss.ty), ss.tz, ss.impactRadius * 0.85, 0.94, 0.96, 1.0, 0.28);
        if (beamHits > 0 || coneHits > 0) {
          world.vfx.addShake(5.0, 0.18);
        }
        // Sticky white silk web splatter burst at impact
        for (let p = 0; p < 14; p++) {
          const ang = (p / 14) * Math.PI * 2 + Math.random() * 0.35;
          const spd = 85 + Math.random() * 165;
          world.vfx.spawnParticle({
            x: ss.tx + (Math.random() - 0.5) * 14,
            y: Math.max(6, ss.ty + (Math.random() - 0.5) * 12),
            z: ss.tz + (Math.random() - 0.5) * 14,
            vx: Math.cos(ang) * spd,
            vy: 45 + Math.random() * 115,
            vz: Math.sin(ang) * spd,
            gravity: 220,
            size: 5.5 + Math.random() * 5.0,
            endSize: 2.0,
            r: 0.96, g: 0.97, b: 1.0,
            a: 0.92,
            emissive: 0.42,
            life: 0.36 + Math.random() * 0.22
          });
        }
      }
      if (ss.elapsed >= ss.duration) {
        kaiju.activeSilkShot = null;
      }
    }

    // Godzilla Minus One persistent 3D nuclear mushroom blasts
    if (Array.isArray(kaiju.activeNuclearBlasts) && kaiju.activeNuclearBlasts.length > 0) {
      for (let i = kaiju.activeNuclearBlasts.length - 1; i >= 0; i--) {
        const nb = kaiju.activeNuclearBlasts[i];
        nb.elapsed += dt;
        if (nb.elapsed >= nb.duration) {
          kaiju.activeNuclearBlasts.splice(i, 1);
        }
      }
    }

    // Biollante Left Click: Ground-Sprouting Vines damage & lifecycle
    if (Array.isArray(kaiju.activeVineSprouts) && kaiju.activeVineSprouts.length > 0) {
      for (let i = kaiju.activeVineSprouts.length - 1; i >= 0; i--) {
        const vs = kaiju.activeVineSprouts[i];
        vs.elapsed += dt;
        if (!vs.hitDone && vs.elapsed >= 0.14) {
          vs.hitDone = true;
          world.city.damageInCone3D(vs.tx, 0, vs.tz, 0, Math.PI, vs.impactRadius, 185, vs.damage, world.vfx);
          world.city.crushTreesCircle(vs.tx, 0, vs.tz, vs.impactRadius * 0.85, world.vfx);
          if (world.military) world.military.destroyInRadius3D(vs.tx, 28, vs.tz, vs.impactRadius + 24, 165, world);
          world.vfx.spawnShockwave(vs.tx, 14, vs.tz, vs.impactRadius * 1.15, 0.24, 0.90, 0.30, 0.36);
          world.vfx.spawnScorch(vs.tx, vs.tz, 36, 0.12, 0.16, 0.08);
          world.vfx.spawnRubbleBurst(vs.tx, 18, vs.tz, 12, 0.30, 0.24, 0.16);
          for (let p = 0; p < 10; p++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 75 + Math.random() * 145;
            world.vfx.spawnParticle({
              x: vs.tx + Math.cos(ang) * 18, y: 24 + Math.random() * 55, z: vs.tz + Math.sin(ang) * 18,
              vx: Math.cos(ang) * spd, vy: 70 + Math.random() * 120, vz: Math.sin(ang) * spd,
              gravity: 210, size: 6 + Math.random() * 5, endSize: 2,
              r: p % 3 === 0 ? 0.90 : 0.20, g: p % 3 === 0 ? 0.18 : 0.72, b: p % 3 === 0 ? 0.28 : 0.18,
              a: 0.92, emissive: 0.25, life: 0.44 + Math.random() * 0.22
            });
          }
        }
        if (vs.elapsed >= vs.duration) {
          kaiju.activeVineSprouts.splice(i, 1);
        }
      }
    }

    // Jet Jaguar T: Jumping somersault flip + superhero ground-punch landing directly at mouse cursor!
    if (kaiju.activeSomersault) {
      const sp = kaiju.activeSomersault;
      sp.elapsed += dt;
      if (!sp.landed) {
        const u = Math.min(1, sp.elapsed / sp.flightDur);
        const easeU = u * (2 - u * 0.15) / 1.85 * 1.85;
        const t = Math.min(1, u);
        kaiju.x = MathUtil.lerp(sp.sx, sp.tx, t);
        kaiju.z = MathUtil.lerp(sp.sz, sp.tz, t);
        kaiju.y = sp.sy * (1 - t) + Math.sin(t * Math.PI) * 150;
        kaiju.vx = 0;
        kaiju.vz = 0;
        kaiju.vy = 0;
        kaiju.yaw = sp.yaw;
        if (Math.random() < 0.72) {
          world.vfx.spawnParticle({
            x: kaiju.x + (Math.random() - 0.5) * 28,
            y: kaiju.y + 42 + (Math.random() - 0.5) * 32,
            z: kaiju.z + (Math.random() - 0.5) * 28,
            vx: (Math.random() - 0.5) * 45,
            vy: -35 + Math.random() * 45,
            vz: (Math.random() - 0.5) * 45,
            size: 8.5,
            endSize: 1.5,
            r: 0.34, g: 0.90, b: 1.0,
            a: 0.84,
            emissive: 0.92,
            life: 0.26
          });
        }
        if (sp.elapsed >= sp.flightDur) {
          sp.landed = true;
          kaiju.x = sp.tx;
          kaiju.z = sp.tz;
          kaiju.y = 0;
          kaiju.isFlying = false;
          kaiju.targetAltitude = 0;
          world.city.damageInCone3D(sp.tx, 0, sp.tz, 0, Math.PI, sp.impactRadius, 210, sp.damage, world.vfx);
          world.city.crushTreesCircle(sp.tx, 0, sp.tz, sp.impactRadius * 0.85, world.vfx);
          if (world.junior) {
            world.junior.applyConeAttack(sp.tx, 0, sp.tz, 0, Math.PI, sp.impactRadius, 200, sp.damage * 0.9, 580, 210, 1.0, world);
          }
          if (world.military) {
            world.military.destroyInRadius3D(sp.tx, 34, sp.tz, sp.impactRadius + 24, 210, world);
          }
          world.vfx.spawnShockwave(sp.tx, 10, sp.tz, sp.impactRadius * 1.15, 0.28, 0.90, 1.0, 0.44);
          world.vfx.spawnShockwave(sp.tx, 22, sp.tz, sp.impactRadius * 0.78, 0.96, 0.20, 0.22, 0.36);
          world.vfx.spawnScorch(sp.tx, sp.tz, sp.impactRadius * 0.45, 0.08, 0.10, 0.14);
          world.vfx.spawnRubbleBurst(sp.tx, 14, sp.tz, 16, 0.56, 0.54, 0.52);
          world.vfx.addShake(12.0, 0.38);
          if (world.sfx) {
            if (typeof world.sfx.playPistonSlam === 'function') world.sfx.playPistonSlam();
            world.sfx.playExplosion();
          }
        }
      }
      if (sp.elapsed >= sp.duration) {
        kaiju.activeSomersault = null;
      }
    }

    // Showa Godzilla T: 1973 Godzilla vs. Megalon gravity-defying flying tail-slide dropkick!
    if (kaiju.activeDropkick) {
      const dk = kaiju.activeDropkick;
      dk.elapsed += dt;
      const u = dk.elapsed / dk.duration;
      const fx = Math.sin(dk.yaw);
      const fz = Math.cos(dk.yaw);

      if (u >= 0.08 && u <= 0.90) {
        dk.dustTimer -= dt;
        if (dk.dustTimer <= 0) {
          dk.dustTimer = 0.036;
          // Tail-drag skid dust & friction sparks on the ground behind his hovering body
          for (let d = 0; d < 2; d++) {
            const tailDist = 28 + Math.random() * 68;
            world.vfx.spawnParticle({
              x: kaiju.x - fx * tailDist + (Math.random() - 0.5) * 18,
              y: 4 + Math.random() * 6,
              z: kaiju.z - fz * tailDist + (Math.random() - 0.5) * 18,
              vx: -fx * (85 + Math.random() * 90) + (Math.random() - 0.5) * 55,
              vy: 28 + Math.random() * 55,
              vz: -fz * (85 + Math.random() * 90) + (Math.random() - 0.5) * 55,
              gravity: -12,
              size: d === 0 ? 12 : 6,
              endSize: d === 0 ? 30 : 2,
              r: d === 0 ? 0.68 : 1.0,
              g: d === 0 ? 0.64 : 0.72,
              b: d === 0 ? 0.58 : 0.24,
              a: d === 0 ? 0.52 : 0.90,
              emissive: d === 0 ? 0 : 0.95,
              life: d === 0 ? 0.45 : 0.22,
              drag: 0.94
            });
          }
        }

        dk.hitTick -= dt;
        if (dk.hitTick <= 0) {
          dk.hitTick = 0.085;
          const feetX = kaiju.x + fx * 64;
          const feetZ = kaiju.z + fz * 64;
          world.city.damageInCone3D(feetX, 0, feetZ, dk.yaw, 1.35, dk.range, 165, dk.damage * 0.48, world.vfx);
          world.city.crushTreesCircle(feetX, 0, feetZ, dk.range * 0.68, world.vfx);
          if (world.military) {
            world.military.destroyInRadius3D(feetX, Math.max(24, kaiju.y + 32), feetZ, dk.range * 0.85, 165, world);
          }
        }
      }

      if (dk.elapsed >= dk.duration) {
        kaiju.activeDropkick = null;
        world.vfx.spawnShockwave(kaiju.x, Math.max(6, kaiju.y + 6), kaiju.z, kaiju.radius * 2.0, 0.78, 0.80, 0.84, 0.34);
        if (world.sfx) world.sfx.playFootstep();
      }
    }

    // Biollante T: 360° Whipping Vine Cyclone multi-lash damage & lifecycle
    if (kaiju.activeVineWhip) {
      const vw = kaiju.activeVineWhip;
      vw.elapsed += dt;
      if (!vw.hit1Done && vw.elapsed >= 0.16) {
        vw.hit1Done = true;
        world.city.damageInCone3D(kaiju.x, 0, kaiju.z, 0, Math.PI, vw.range, vw.verticalReach, vw.damage * 0.65, world.vfx);
        world.city.crushTreesCircle(kaiju.x, 0, kaiju.z, vw.range * 0.85, world.vfx);
        if (world.military) world.military.destroyInRadius3D(kaiju.x, 38, kaiju.z, vw.range + 24, vw.verticalReach, world);
        world.vfx.spawnShockwave(kaiju.x, 32, kaiju.z, vw.range * 1.05, 0.26, 0.92, 0.30, 0.40);
        world.vfx.addShake(9.5, 0.28);
      }
      if (!vw.hit2Done && vw.elapsed >= 0.52) {
        vw.hit2Done = true;
        world.city.damageInCone3D(kaiju.x, 0, kaiju.z, 0, Math.PI, vw.range, vw.verticalReach, vw.damage * 0.55, world.vfx);
        if (world.military) world.military.destroyInRadius3D(kaiju.x, 38, kaiju.z, vw.range + 24, vw.verticalReach, world);
        world.vfx.spawnShockwave(kaiju.x, 48, kaiju.z, vw.range * 1.12, 0.88, 0.20, 0.34, 0.38);
        world.vfx.addShake(8.0, 0.24);
      }
      if (vw.elapsed >= vw.duration) {
        kaiju.activeVineWhip = null;
      }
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

    // Mechagodzilla Click Assault: Hand Machine-Gun Tracer Streaks & Streaking Shoulder Pod Rockets!
    if (Array.isArray(kaiju.activeMechaProjectiles) && kaiju.activeMechaProjectiles.length > 0) {
      for (let i = 0; i < kaiju.activeMechaProjectiles.length; i++) {
        const pr = kaiju.activeMechaProjectiles[i];
        const u = Math.min(1, pr.elapsed / pr.flightDur);
        if (pr.kind === 'bullet') {
          const t0 = Math.max(0, u - 0.34);
          const t1 = Math.min(1, u + 0.08);
          const ax = MathUtil.lerp(pr.sx, pr.tx, t0), ay = MathUtil.lerp(pr.sy, pr.ty, t0), az = MathUtil.lerp(pr.sz, pr.tz, t0);
          const bx = MathUtil.lerp(pr.sx, pr.tx, t1), by = MathUtil.lerp(pr.sy, pr.ty, t1), bz = MathUtil.lerp(pr.sz, pr.tz, t1);
          const bdx = bx - ax, bdy = by - ay, bdz = bz - az;
          const bLen = Math.hypot(bdx, bdy, bdz) || 1;
          const bYaw = Math.atan2(bdx, bdz), bPitch = Math.atan2(Math.hypot(bdx, bdz), bdy);
          pushSolidCyl((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5, bYaw, bPitch, 0, 2.5, bLen, 2.5, 1.0, 0.96, 0.58, 1.0, 1.0);
          pushGlowCyl((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5, bYaw, bPitch, 0, 6.2, bLen * 1.05, 6.2, 1.0, 0.58, 0.12, 0.58, 2.0);
        } else {
          const rx = MathUtil.lerp(pr.sx, pr.tx, u);
          const ry = MathUtil.lerp(pr.sy, pr.ty, u) + Math.sin(u * Math.PI) * pr.arcHeight;
          const rz = MathUtil.lerp(pr.sz, pr.tz, u);
          const nu = Math.min(1, u + 0.06);
          const nx = MathUtil.lerp(pr.sx, pr.tx, nu);
          const ny = MathUtil.lerp(pr.sy, pr.ty, nu) + Math.sin(nu * Math.PI) * pr.arcHeight;
          const nz = MathUtil.lerp(pr.sz, pr.tz, nu);
          const mdx = nx - rx, mdy = ny - ry, mdz = nz - rz;
          const mYaw = Math.atan2(mdx, mdz), mPitch = Math.atan2(Math.hypot(mdx, mdz), mdy);
          pushSolidCyl(rx, ry, rz, mYaw, mPitch, 0, 3.8, 18, 3.8, 0.88, 0.91, 0.96, 1.0, 0.38);
          pushGlowSph(rx - mdx * 0.35, ry - mdy * 0.35, rz - mdz * 0.35, 7.2, 7.2, 7.2, 1.0, 0.56, 0.12, 0.94, 2.0);
        }
      }
    }

    // Burning Godzilla Zero-Energy Meltdown: Colossal Omnidirectional Radiating Nuclear Pulse Explosion!
    if (kaiju.activeMeltdownPulse) {
      const mp = kaiju.activeMeltdownPulse;
      const p = Math.min(1, mp.elapsed / mp.duration);
      const expand = 1 - Math.pow(1 - Math.min(1, p / 0.72), 2.4);
      const fade = p > 0.42 ? Math.max(0, 1 - (p - 0.42) / 0.58) : 1;
      const domeR = 48 + expand * mp.radius;

      // 1) Blinding white-hot nuclear core eruption right around Godzilla (0..0.48s)
      if (p < 0.48) {
        const coreF = Math.max(0, 1 - p / 0.48);
        const cR = 62 + (1 - coreF) * 145;
        pushGlowSph(mp.x, 78, mp.z, cR, cR * 1.05, cR, 1.0, 0.92, 0.56, 0.86 * coreF, 2.0);
      }

      // 2) Giant radiating molten crimson-orange Nuclear Pulse Dome expanding outward!
      pushGlowSph(mp.x, 42, mp.z, domeR, domeR * 0.72, domeR, 1.0, 0.22, 0.04, 0.46 * fade, 2.0);
      pushGlowSph(mp.x, 48, mp.z, domeR * 0.76, domeR * 0.58, domeR * 0.76, 1.0, 0.62, 0.14, 0.42 * fade, 2.0);

      // 3) 4 Concentric superheated radiating pulse shock-rings sweeping through the city!
      for (let r = 0; r < 4; r++) {
        const rDelay = r * 0.06;
        const rp = Math.max(0, Math.min(1, (p - rDelay) / (1 - rDelay)));
        const rExp = 1 - Math.pow(1 - rp, 2.1);
        const rFade = Math.max(0, 1 - rp);
        const rRad = 36 + rExp * (mp.radius * (1.14 - r * 0.08));
        const rY = 14 + r * 38;
        const isGold = r % 2 === 1;
        pushGlowCyl(mp.x, rY, mp.z, 0, 0, 0, rRad, 16 * rFade + 4, rRad,
          1.0, isGold ? 0.74 : 0.24, isGold ? 0.18 : 0.04, 0.64 * rFade, 2.0);
      }

      // 4) 12 Radiating molten plasma corona tendrils lancing 360° outward from Godzilla!
      if (p < 0.75) {
        const rayF = Math.max(0, 1 - p / 0.75);
        const rayLen = 65 + expand * (mp.radius * 0.92);
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + p * 0.55;
          const elev = 0.24 + (i % 3) * 0.22;
          const sx = mp.x + Math.sin(ang) * 26;
          const sy = 62 + (i % 2) * 24;
          const sz = mp.z + Math.cos(ang) * 26;
          const ex = mp.x + Math.sin(ang) * rayLen;
          const ey = Math.max(10, sy + Math.sin(elev) * rayLen * 0.45);
          const ez = mp.z + Math.cos(ang) * rayLen;
          const dx = ex - sx, dy = ey - sy, dz = ez - sz;
          const len = Math.hypot(dx, dy, dz) || 1;
          const bYaw = Math.atan2(dx, dz), bPitch = Math.atan2(Math.hypot(dx, dz), dy);
          pushGlowCyl((sx + ex) * 0.5, (sy + ey) * 0.5, (sz + ez) * 0.5, bYaw, bPitch, 0,
            13 * rayF, len, 13 * rayF, 1.0, i % 2 === 0 ? 0.34 : 0.76, 0.08, 0.56 * rayF, 2.0);
        }
      }
    }

    // Godzilla Minus One: Colossal 3D Thermonuclear Mushroom Cloud & Shockwave Dome at Impact!
    if (Array.isArray(kaiju.activeNuclearBlasts) && kaiju.activeNuclearBlasts.length > 0) {
      for (let i = 0; i < kaiju.activeNuclearBlasts.length; i++) {
        const nb = kaiju.activeNuclearBlasts[i];
        const p = Math.min(1, nb.elapsed / nb.duration);
        const fade = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
        const rise = Math.pow(Math.min(1, p / 0.55), 0.62);

        // 1) Blinding Cherenkov cyan-white nuclear flash sphere on detonation (0..0.38s)
        if (nb.elapsed < 0.38) {
          const fl = Math.max(0, 1 - nb.elapsed / 0.38);
          const flR = 65 + (1 - fl) * (nb.radius * 0.85);
          pushGlowSph(nb.x, nb.y + 38, nb.z, flR, flR * 0.92, flR, 0.72, 0.96, 1.0, 0.88 * fl, 2.0);
        }

        // 2) Expanding supersonic blast shockwave dome & rushing ground Mach ring
        if (p < 0.46) {
          const sw = p / 0.46;
          const swFade = Math.max(0, 1 - sw);
          const domeR = 45 + sw * (nb.radius * 1.18);
          pushGlowSph(nb.x, 22, nb.z, domeR, domeR * 0.62, domeR, 1.0, 0.78, 0.42, 0.32 * swFade, 2.0);
          pushGlowCyl(nb.x, 12, nb.z, 0, 0, 0, domeR * 1.12, 14 * swFade + 4, domeR * 1.12, 1.0, 0.62, 0.20, 0.56 * swFade, 2.0);
        }

        // 3) Towering incandescent mushroom stem + billowing nuclear fireball cap!
        const stemH = 55 + rise * 235;
        const stemR = (28 + rise * 30) * (0.75 + 0.25 * fade);
        pushGlowCyl(nb.x, stemH * 0.5, nb.z, 0, 0, 0, stemR * 1.35, stemH, stemR * 1.35, 1.0, 0.30, 0.06, 0.52 * fade, 2.0);
        pushGlowCyl(nb.x, stemH * 0.5, nb.z, 0, 0, 0, stemR * 0.68, stemH, stemR * 0.68, 1.0, 0.80, 0.36, 0.72 * fade, 2.0);

        // Billowing mushroom cloud cap (hot fiery core + crimson rim + glowing dark-ash toroidal halo)
        const capY = stemH + 14;
        const capR = (58 + rise * 126) * (0.78 + 0.22 * fade);
        pushSolidSph(nb.x, capY + capR * 0.22, nb.z, capR * 1.55, capR * 0.88, capR * 1.55, 0.24, 0.14, 0.11, fade * 0.82, 0.18 * fade);
        pushGlowSph(nb.x, capY, nb.z, capR * 1.25, capR * 0.72, capR * 1.25, 1.0, 0.28, 0.05, 0.68 * fade, 2.0);
        pushGlowSph(nb.x, capY - capR * 0.08, nb.z, capR * 0.78, capR * 0.48, capR * 0.78, 1.0, 0.82, 0.34, 0.84 * fade, 2.0);
        // Mid-stem condensation collar ring (classic 2023 Ginza nuclear blast visual!)
        pushGlowCyl(nb.x, stemH * 0.56, nb.z, 0, 0, 0, capR * 0.92, 12, capR * 0.92, 0.96, 0.88, 0.78, 0.36 * fade, 2.0);
      }
    }

    // Biollante Left Click: Ground-Sprouting Thorny Flytrap Vines erupting from the pavement
    if (Array.isArray(kaiju.activeVineSprouts) && kaiju.activeVineSprouts.length > 0) {
      for (let i = 0; i < kaiju.activeVineSprouts.length; i++) {
        const vs = kaiju.activeVineSprouts[i];
        const retractStart = vs.duration - 0.26;
        const fade = vs.elapsed > retractStart ? Math.max(0, 1 - (vs.elapsed - retractStart) / 0.26) : 1;
        // Cracked soil & mossy root eruption collar on ground
        pushSolidSph(vs.tx, 2.5, vs.tz, 42 * fade, 8.5 * fade, 42 * fade, 0.18, 0.14, 0.10, 1, 0);
        for (let tIdx = 0; tIdx < vs.tendrils.length; tIdx++) {
          const td = vs.tendrils[tIdx];
          const age = vs.elapsed - td.delay;
          if (age <= 0) continue;
          const riseT = Math.min(1, age / 0.18);
          const grow = riseT * riseT * (3 - 2 * riseT) * fade;
          if (grow <= 0.03) continue;

          const rx = vs.tx + td.ox;
          const rz = vs.tz + td.oz;
          const segs = 5;
          let px = rx, py = 0, pz = rz;
          let tipYaw = td.az;
          for (let s = 1; s <= segs; s++) {
            const u = s / segs;
            const whip = Math.sin(time * 10.5 + td.phase - u * 2.6) * (16 * u) * grow;
            const reach = td.lean * Math.pow(u, 1.25) * grow;
            const nx = rx + Math.cos(td.az) * reach - Math.sin(td.az) * whip;
            const ny = td.height * u * grow;
            const nz = rz + Math.sin(td.az) * reach + Math.cos(td.az) * whip;
            const sdx = nx - px, sdy = ny - py, sdz = nz - pz;
            const sLen = Math.hypot(sdx, sdy, sdz) || 1;
            const sYaw = Math.atan2(sdx, sdz);
            const sPitch = Math.atan2(Math.hypot(sdx, sdz), sdy);
            const thick = (9.5 - u * 4.2) * grow;
            pushSolidCyl((px + nx) * 0.5, (py + ny) * 0.5, (pz + nz) * 0.5, sYaw, sPitch, 0,
              thick, sLen * 1.12, thick, 0.12, 0.34, 0.12, 1, 0.06);
            if (pushSolidWedge && s % 2 === 0) {
              pushSolidWedge(nx, ny, nz, sYaw + 1.5, 0.85, 0, thick * 0.65, thick * 2.2, thick * 0.7, 0.72, 0.16, 0.24, 1, 0.12);
            }
            tipYaw = sYaw;
            px = nx; py = ny; pz = nz;
          }
          // Snapping toothy Venus-flytrap vine mouth chomping at the tip!
          const snap = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(time * 16 + td.phase));
          pushSolidSph(px, py, pz, 11 * grow, 9 * grow, 14 * grow, 0.14, 0.36, 0.13, 1, 0.10);
          if (pushSolidWedge) {
            pushSolidWedge(px, py + 3 * grow, pz, tipYaw, 1.2 - snap * 0.5, 0, 9.5 * grow, 18 * grow, 5.5 * grow, 0.16, 0.42, 0.15, 1, 0.10);
            pushSolidWedge(px, py - 2 * grow, pz, tipYaw, 1.9 + snap * 0.5, 0, 8.8 * grow, 17 * grow, 4.8 * grow, 0.88, 0.14, 0.26, 1, 0.35);
          }
          pushGlowSph(px, py, pz, 14 * grow, 14 * grow, 14 * grow, 0.28, 0.90, 0.32, 0.35 * grow, 2.0);
        }
      }
    }

    // Biollante T: 6 Colossal Thorny Vines Whipping 360° around her body!
    if (kaiju.activeVineWhip) {
      const vw = kaiju.activeVineWhip;
      const u = Math.min(1, vw.elapsed / vw.duration);
      const extend = u < 0.20 ? (u / 0.20) : (u > 0.74 ? Math.max(0, 1 - (u - 0.74) / 0.26) : 1);
      const spinAng = u * Math.PI * 2.6 + vw.seed;
      const vineCount = 6;
      const segs = 6;
      for (let v = 0; v < vineCount; v++) {
        const baseAng = spinAng + (v / vineCount) * Math.PI * 2;
        const vH = 38 + (v % 3) * 24;
        let px = kaiju.x + Math.sin(baseAng) * 32;
        let py = vH;
        let pz = kaiju.z + Math.cos(baseAng) * 32;
        let tipYaw = baseAng;
        for (let s = 1; s <= segs; s++) {
          const f = s / segs;
          const lagAng = baseAng - f * 0.72 * (1 - u * 0.3) + Math.sin(time * 14 + v + f * 3) * 0.14;
          const rad = 32 + f * (vw.range - 32) * extend;
          const nx = kaiju.x + Math.sin(lagAng) * rad;
          const ny = Math.max(12, vH + Math.sin(f * Math.PI + v) * 34);
          const nz = kaiju.z + Math.cos(lagAng) * rad;
          const sdx = nx - px, sdy = ny - py, sdz = nz - pz;
          const sLen = Math.hypot(sdx, sdy, sdz) || 1;
          const sYaw = Math.atan2(sdx, sdz);
          const sPitch = Math.atan2(Math.hypot(sdx, sdz), sdy);
          const thick = (10.5 - f * 4.8) * extend;
          pushSolidCyl((px + nx) * 0.5, (py + ny) * 0.5, (pz + nz) * 0.5, sYaw, sPitch, 0,
            thick, sLen * 1.12, thick, 0.13, 0.36, 0.13, 1, 0.08);
          pushGlowCyl((px + nx) * 0.5, (py + ny) * 0.5, (pz + nz) * 0.5, sYaw, sPitch, 0,
            thick * 1.55, sLen * 1.05, thick * 1.55, 0.24, 0.90, 0.30, 0.26 * extend, 2.0);
          tipYaw = sYaw;
          px = nx; py = ny; pz = nz;
        }
        // Snapping Venus-flytrap vine head slashing through buildings at outer tip
        pushSolidSph(px, py, pz, 12 * extend, 10 * extend, 16 * extend, 0.14, 0.38, 0.14, 1, 0.12);
        if (pushSolidWedge) {
          pushSolidWedge(px, py + 3 * extend, pz, tipYaw, 1.15, 0, 10 * extend, 20 * extend, 6 * extend, 0.88, 0.16, 0.28, 1, 0.35);
        }
        pushGlowSph(px, py, pz, 16 * extend, 16 * extend, 16 * extend, 0.92, 0.22, 0.34, 0.45 * extend, 2.0);
      }
    }

    // Gigan Spacebar: Cyber-Warp Teleportation (Departure Vortex -> Quantum Streak -> Arrival Plasma Explosion)
    if (kaiju.activeTeleport) {
      const tp = kaiju.activeTeleport;
      const el = tp.elapsed;
      const warpAt = tp.warpAt || 0.14;

      // 1) Departure alien energy vortex column & collapsing transporter rings at (sx, sz)
      const depEnd = warpAt + 0.22;
      if (el < depEnd) {
        const depU = Math.min(1, el / warpAt);
        const depFade = el <= warpAt ? (0.35 + 0.65 * depU) : Math.max(0, 1 - (el - warpAt) / 0.22);
        const colR = (el <= warpAt ? (48 - depU * 30) : (18 * depFade));
        const colH = 265 * (0.45 + 0.55 * Math.min(1, depU * 1.4));
        // Outer electric-cyan & inner ruby-crimson teleportation shafts
        pushGlowCyl(tp.sx, colH * 0.5, tp.sz, 0, 0, 0, colR * 1.35, colH, colR * 1.35, 0.20, 0.90, 1.0, 0.42 * depFade, 2.0);
        pushGlowCyl(tp.sx, colH * 0.46, tp.sz, 0, 0, 0, colR * 0.72, colH * 0.92, colR * 0.72, 1.0, 0.14, 0.30, 0.72 * depFade, 2.0);

        // 3 sweeping cyber-scan rings tightening vertically around Gigan
        for (let r = 0; r < 3; r++) {
          const ringY = ((r / 3 + el * 4.6) % 1) * 165;
          const ringR = Math.max(10, (66 - depU * 34) * (0.82 + 0.18 * Math.sin(r * 2.1 + time * 18)));
          const isCyan = r === 1;
          pushGlowCyl(tp.sx, ringY, tp.sz, 0, 0, 0, ringR, 7.5, ringR,
            isCyan ? 0.28 : 1.0, isCyan ? 0.95 : 0.18, isCyan ? 1.0 : 0.34, 0.64 * depFade, 2.0);
        }
        // Bright dematerialization flash core right at warp handoff
        const flashAmt = Math.max(0, 1 - Math.abs(el - warpAt) / 0.11);
        if (flashAmt > 0.02) {
          pushGlowSph(tp.sx, 74, tp.sz, 58 * flashAmt, 88 * flashAmt, 58 * flashAmt, 1.0, 0.52, 0.66, 0.85 * flashAmt, 2.0);
        }
      }

      // 2) Quantum energy streak & holographic afterimages linking departure -> arrival
      const streakStart = warpAt - 0.02;
      const streakDur = 0.26;
      if (el >= streakStart && el < streakStart + streakDur) {
        const stFade = Math.max(0, 1 - (el - streakStart) / streakDur);
        const sdx = tp.dx - tp.sx;
        const sdz = tp.dz - tp.sz;
        const sLen = Math.hypot(sdx, sdz);
        if (sLen > 6) {
          const sYaw = Math.atan2(sdx, sdz);
          const midX = (tp.sx + tp.dx) * 0.5;
          const midZ = (tp.sz + tp.dz) * 0.5;
          // Horizontal twin plasma warp ribbons at chest height
          pushGlowCyl(midX, 74, midZ, sYaw, Math.PI * 0.5, 0, 18 * stFade, sLen, 18 * stFade, 0.22, 0.92, 1.0, 0.52 * stFade, 2.0);
          pushGlowCyl(midX, 74, midZ, sYaw, Math.PI * 0.5, 0, 7.5 * stFade, sLen, 7.5 * stFade, 1.0, 0.32, 0.44, 0.88 * stFade, 2.0);
          // 2 fading holographic energy afterimage flashes along the warp path
          for (let g = 1; g <= 2; g++) {
            const frac = g / 3;
            const gx = tp.sx + sdx * frac;
            const gz = tp.sz + sdz * frac;
            const gf = stFade * (0.45 + 0.35 * frac);
            pushGlowSph(gx, 72, gz, 26 * gf, 58 * gf, 26 * gf, g === 1 ? 0.22 : 1.0, g === 1 ? 0.92 : 0.20, g === 1 ? 1.0 : 0.36, 0.48 * gf, 2.0);
          }
        }
      }

      // 3) Arrival plasma detonation fireball, towering energy pillar & expanding shockwave rings at (dx, dz)
      if (el >= warpAt) {
        const post = el - warpAt;
        const postDur = Math.max(0.01, tp.duration - warpAt);
        const p = Math.min(1, post / postDur);
        const fade = Math.max(0, 1 - p);
        const burst = Math.sin(Math.min(1, post / 0.14) * Math.PI * 0.5);

        // Blazing multi-layered arrival explosion fireball (fiery crimson-orange core + bright white-cyan heart)
        if (p < 0.78) {
          const fbFade = Math.max(0, 1 - p / 0.78);
          const fbRad = (48 + burst * 98) * (0.65 + 0.35 * fbFade);
          pushGlowSph(tp.dx, 48, tp.dz, fbRad, fbRad * 0.82, fbRad, 1.0, 0.26, 0.16, 0.64 * fbFade, 2.0);
          pushGlowSph(tp.dx, 56, tp.dz, fbRad * 0.62, fbRad * 0.68, fbRad * 0.62, 1.0, 0.76, 0.42, 0.82 * fbFade, 2.0);
          pushGlowSph(tp.dx, 64, tp.dz, fbRad * 0.36, fbRad * 0.44, fbRad * 0.36, 0.72, 0.96, 1.0, 0.90 * fbFade * fbFade, 2.0);
        }

        // Tall rematerialization plasma column shooting into the sky
        const arrH = 310 * (0.55 + 0.45 * burst);
        const arrR = (46 * (1 - p * 0.65) + 8) * fade;
        pushGlowCyl(tp.dx, arrH * 0.5, tp.dz, 0, 0, 0, arrR * 1.45, arrH, arrR * 1.45, 0.22, 0.92, 1.0, 0.40 * fade, 2.0);
        pushGlowCyl(tp.dx, arrH * 0.44, tp.dz, 0, 0, 0, arrR * 0.76, arrH * 0.88, arrR * 0.76, 1.0, 0.18, 0.30, 0.68 * fade, 2.0);

        // 3 concentric expanding cyber-warp rings climbing upward from ground blast
        for (let r = 0; r < 3; r++) {
          const rp = Math.min(1, p * (1.15 + r * 0.22));
          const rf = Math.max(0, 1 - rp);
          const ringR = 32 + rp * (tp.blastRadius * (0.95 - r * 0.14));
          const ringY = 12 + r * 32 + rp * 82;
          const isCyan = r === 1;
          pushGlowCyl(tp.dx, ringY, tp.dz, 0, 0, 0, ringR, 8.5 * rf + 2.5, ringR,
            isCyan ? 0.28 : 1.0, isCyan ? 0.94 : 0.22, isCyan ? 1.0 : 0.28, 0.58 * rf, 2.0);
        }
      }
    }

    // Mothra Left Click: Pressurized Multi-Strand Silk String Shot from Mouth + Impact Web Snare
    if (kaiju.activeSilkShot) {
      const ss = kaiju.activeSilkShot;
      const origin = kaiju.mouthPos || { x: kaiju.x, y: kaiju.y + 68, z: kaiju.z };
      const reach = Math.min(1, ss.elapsed / ss.flightDur);
      const fadeOut = ss.elapsed > ss.duration * 0.58
        ? Math.max(0, 1 - (ss.elapsed - ss.duration * 0.58) / (ss.duration * 0.42))
        : 1;
      const detachHead = ss.elapsed > ss.duration * 0.46
        ? Math.min(0.82, (ss.elapsed - ss.duration * 0.46) / (ss.duration * 0.54))
        : 0;

      const curEx = origin.x + (ss.tx - origin.x) * reach;
      const curEy = origin.y + (ss.ty - origin.y) * reach;
      const curEz = origin.z + (ss.tz - origin.z) * reach;
      const dx = curEx - origin.x, dy = curEy - origin.y, dz = curEz - origin.z;
      const len = Math.hypot(dx, dy, dz);

      if (len > 2 && fadeOut > 0.02) {
        const bYaw = Math.atan2(dx, dz);
        const rX = Math.cos(bYaw), rZ = -Math.sin(bYaw);
        const segs = 10;

        // 3 intertwined gleaming ivory-white silk strands (1 primary cord + 2 helical whipping ribbons)
        for (let st = 0; st < 3; st++) {
          const isMain = st === 0;
          const phaseOff = ss.seed + st * 2.15;
          const swirlAmp = isMain ? 3.2 : 6.4;
          const baseW = (isMain ? 3.8 : 2.1) * (0.35 + 0.65 * fadeOut);
          let prevX = 0, prevY = 0, prevZ = 0, hasPrev = false;

          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            if (u < detachHead) continue;
            const env = Math.sin(u * Math.PI);
            const whipWave = Math.sin(u * Math.PI * 3.0 - time * 26 + phaseOff) * swirlAmp * env;
            const whipUp = Math.cos(u * Math.PI * 2.5 - time * 22 + phaseOff) * (swirlAmp * 0.68) * env;
            // Subtle natural silk rope catenary droop
            const sag = -Math.sin(u * Math.PI) * Math.min(22, len * 0.055) * (0.45 + 0.55 * reach);

            const px = origin.x + dx * u + rX * whipWave;
            const py = Math.max(3, origin.y + dy * u + whipUp + sag);
            const pz = origin.z + dz * u + rZ * whipWave;

            if (hasPrev) {
              const sdx = px - prevX, sdy = py - prevY, sdz = pz - prevZ;
              const sLen = Math.hypot(sdx, sdy, sdz) || 1;
              const sYaw = Math.atan2(sdx, sdz);
              const sPitch = Math.atan2(Math.hypot(sdx, sdz), sdy);
              const mx = (prevX + px) * 0.5, my = (prevY + py) * 0.5, mz = (prevZ + pz) * 0.5;
              const taper = baseW * (0.55 + 0.55 * Math.min(1, u * 3.2));
              pushSolidCyl(
                mx, my, mz, sYaw, sPitch, 0,
                taper, sLen * 1.08, taper,
                isMain ? 0.97 : 0.92, isMain ? 0.98 : 0.94, 1.0,
                fadeOut, isMain ? 0.52 : 0.42
              );
            }
            prevX = px; prevY = py; prevZ = pz;
            hasPrev = true;
          }
        }

        // Leading liquid-silk glob at mouth & shot tip
        if (detachHead < 0.05) {
          pushSolidSph(origin.x, origin.y, origin.z, 5.2 * fadeOut, 5.2 * fadeOut, 5.2 * fadeOut, 0.98, 0.99, 1.0, fadeOut, 0.58);
        }
        pushSolidSph(curEx, curEy, curEz, (reach < 1 ? 8.5 : 13.5) * fadeOut, (reach < 1 ? 8.5 : 11.5) * fadeOut, (reach < 1 ? 8.5 : 13.5) * fadeOut, 0.96, 0.97, 1.0, fadeOut * 0.92, 0.50);

        // Crisscrossing sticky silk web-snare strands wrapping the impact site on contact
        if (ss.hitDone) {
          const webPop = Math.min(1, (ss.elapsed - ss.flightDur) / 0.08);
          const webRad = 28 * webPop * (0.55 + 0.45 * fadeOut);
          for (let w = 0; w < 6; w++) {
            const wAng = ss.seed + (w / 6) * Math.PI;
            const wTilt = 0.55 + (w % 3) * 0.34;
            pushSolidCyl(
              ss.tx + Math.cos(wAng) * (webRad * 0.28),
              Math.max(5, ss.ty + (w % 2 === 0 ? 4 : -2)),
              ss.tz + Math.sin(wAng) * (webRad * 0.28),
              wAng, wTilt, 0,
              2.4 * fadeOut, webRad * 2.1, 2.4 * fadeOut,
              0.96, 0.97, 1.0, fadeOut * 0.94, 0.46
            );
          }
          pushGlowSph(ss.tx, Math.max(6, ss.ty), ss.tz, 22 * fadeOut, 16 * fadeOut, 22 * fadeOut, 0.92, 0.96, 1.0, 0.36 * fadeOut, 2.0);
        }
      }
    }

    // Destoroyah glowing Variable Slicer Laser Horn energy saber sweep (Left Click)
    if (kaiju.activeHornSlash) {
      const hs = kaiju.activeHornSlash;
      const t = Math.min(1, hs.elapsed / hs.duration);
      const fade = Math.sin(t * Math.PI);
      const origin = kaiju.hornPos || kaiju.mouthPos || { x: kaiju.x, y: kaiju.y + 150, z: kaiju.z };
      const sweepYaw = hs.aimYaw + (t - 0.5) * 1.56 * (hs.sideSign || 1);
      const bLen = hs.range * (0.68 + 0.38 * fade);
      const tipX = origin.x + Math.sin(sweepYaw) * bLen;
      const tipY = Math.max(8, origin.y - 38);
      const tipZ = origin.z + Math.cos(sweepYaw) * bLen;
      const dx = tipX - origin.x, dy = tipY - origin.y, dz = tipZ - origin.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      const bYaw = Math.atan2(dx, dz);
      const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
      const gc = hs.glowRgb, cc = hs.coreRgb;
      const mx = (origin.x + tipX) * 0.5, my = (origin.y + tipY) * 0.5, mz = (origin.z + tipZ) * 0.5;
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, 22 * fade, len, 22 * fade, gc[0], gc[1], gc[2], 0.36 * fade, 2.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, 12 * fade, len, 12 * fade, gc[0], gc[1] * 1.05, gc[2], 0.60 * fade, 2.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, 5.2 * fade, len, 5.2 * fade, cc[0], cc[1], cc[2], 0.98 * fade, 2.0);
      pushGlowSph(origin.x, origin.y, origin.z, 16 * fade, 16 * fade, 16 * fade, cc[0], cc[1], cc[2], 0.96 * fade, 2.0);
      pushGlowSph(tipX, tipY, tipZ, 18 * fade, 18 * fade, 18 * fade, gc[0], gc[1], gc[2], 0.72 * fade, 2.0);
    }

    // Shin Godzilla T: Dorsal Spine Photon Rays arcing across sky & body
    if (kaiju.activeDorsalRays) {
      const dr = kaiju.activeDorsalRays;
      const u = Math.min(1, dr.elapsed / dr.duration);
      const fade = Math.sin(u * Math.PI);
      const spines = kaiju.dorsalPositions;
      const fallbackOrigin = { x: kaiju.x, y: kaiju.y + 92, z: kaiju.z };
      for (let i = 0; i < dr.rays.length; i++) {
        const ray = dr.rays[i];
        const origin = (spines && spines.length > 0) ? spines[ray.spineIdx % spines.length] : fallbackOrigin;
        let ex, ey, ez;
        if (ray.targetPos) {
          const sweep = (u - 0.35) * 42;
          ex = ray.targetPos.x + Math.cos(ray.az) * sweep;
          ey = ray.targetPos.y + Math.sin(u * Math.PI) * 18;
          ez = ray.targetPos.z - Math.sin(ray.az) * sweep;
        } else {
          const elev = ray.elevStart + (u - 0.5) * ray.elevSweep;
          const az = ray.az + u * 0.45 * (i % 2 === 0 ? 1 : -1);
          const cosE = Math.cos(elev);
          ex = origin.x + Math.sin(az) * cosE * ray.len;
          ey = origin.y + Math.sin(elev) * ray.len;
          ez = origin.z + Math.cos(az) * cosE * ray.len;
        }
        const dx = ex - origin.x, dy = ey - origin.y, dz = ez - origin.z;
        const rLen = Math.hypot(dx, dy, dz) || 1;
        const bYaw = Math.atan2(dx, dz);
        const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
        const mx = (origin.x + ex) * 0.5, my = (origin.y + ey) * 0.5, mz = (origin.z + ez) * 0.5;
        const rad = 5.2 * (0.45 + 0.55 * fade);
        pushSolidCyl(mx, my, mz, bYaw, bPitch, 0, rad * 0.42, rLen, rad * 0.42, 0.96, 0.78, 1.0, 1.0, 1.0);
        pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, rad * 1.15, rLen, rad * 1.15, 0.52, 0.04, 1.0, 0.58 * fade, 2.0);
      }
    }

    // Mechagodzilla T: Multi-Weapon All-Weapons Salvo (Twin Eye Lasers + 3D Homing Missiles + Plasma Bolts)
    if (kaiju.activeWeaponsSalvo) {
      const sv = kaiju.activeWeaponsSalvo;
      const u = Math.min(1, sv.elapsed / sv.duration);

      // 1) Twin sweeping golden-crimson Eye Optic Lasers from visor
      if (u < 0.65) {
        const lFade = Math.sin((u / 0.65) * Math.PI);
        const visor = kaiju.visorPos || { x: kaiju.x + Math.sin(kaiju.yaw) * 28, y: kaiju.y + 132, z: kaiju.z + Math.cos(kaiju.yaw) * 28 };
        const rightX = Math.cos(kaiju.yaw), rightZ = -Math.sin(kaiju.yaw);
        for (const side of [-1, 1]) {
          const ox = visor.x + rightX * (side * 8);
          const oy = visor.y;
          const oz = visor.z + rightZ * (side * 8);
          const sweepYaw = sv.aimYaw + side * 0.16 + Math.sin(u * Math.PI * 2.2) * 0.68;
          const lLen = 460;
          const ex = ox + Math.sin(sweepYaw) * lLen;
          const ey = Math.max(8, oy - 95);
          const ez = oz + Math.cos(sweepYaw) * lLen;
          const dx = ex - ox, dy = ey - oy, dz = ez - oz;
          const dist = Math.hypot(dx, dy, dz) || 1;
          const bYaw = Math.atan2(dx, dz), bPitch = Math.atan2(Math.hypot(dx, dz), dy);
          const rad = 6.2 * (0.5 + 0.5 * lFade);
          pushSolidCyl((ox + ex) * 0.5, (oy + ey) * 0.5, (oz + ez) * 0.5, bYaw, bPitch, 0, rad * 0.42, dist, rad * 0.42, 1.0, 0.25, 0.12, 1.0, 1.0);
          pushGlowCyl((ox + ex) * 0.5, (oy + ey) * 0.5, (oz + ez) * 0.5, bYaw, bPitch, 0, rad * 1.05, dist, rad * 1.05, 1.0, 0.45, 0.08, 0.56 * lFade, 2.0);
        }
      }

      // 2) Streaking 3D Shoulder-Pod Missiles
      for (let i = 0; i < sv.missiles.length; i++) {
        const m = sv.missiles[i];
        const age = sv.elapsed - m.launchAt;
        if (age < 0 || m.detonated) continue;
        const mu = Math.min(1, age / m.flightDur);
        const pod = (kaiju.podPositions && kaiju.podPositions[m.podIdx]) || {
          x: kaiju.x + (m.podIdx === 0 ? -24 : 24),
          y: kaiju.y + 118,
          z: kaiju.z
        };
        const mx = MathUtil.lerp(pod.x, m.tx, mu);
        const my = MathUtil.lerp(pod.y, m.ty, mu) + Math.sin(mu * Math.PI) * m.arcHeight;
        const mz = MathUtil.lerp(pod.z, m.tz, mu);
        const nextMu = Math.min(1, mu + 0.05);
        const nx = MathUtil.lerp(pod.x, m.tx, nextMu);
        const ny = MathUtil.lerp(pod.y, m.ty, nextMu) + Math.sin(nextMu * Math.PI) * m.arcHeight;
        const nz = MathUtil.lerp(pod.z, m.tz, nextMu);
        const mdx = nx - mx, mdy = ny - my, mdz = nz - mz;
        const mYaw = Math.atan2(mdx, mdz), mPitch = Math.atan2(Math.hypot(mdx, mdz), mdy);
        pushSolidCyl(mx, my, mz, mYaw, mPitch, 0, 3.6, 16, 3.6, 0.88, 0.90, 0.95, 1.0, 0.4);
        pushGlowSph(mx, my, mz, 5.5, 5.5, 5.5, 1.0, 0.56, 0.12, 0.92, 2.0);
      }

      // 3) Rapid Chest/Finger Rotary Plasma Tracer Bolts
      for (let i = 0; i < sv.bolts.length; i++) {
        const b = sv.bolts[i];
        if (sv.elapsed < b.startAt || sv.elapsed > b.endAt) continue;
        const bu = (sv.elapsed - b.startAt) / (b.endAt - b.startAt);
        const hand = (kaiju.handPositions && kaiju.handPositions[b.handIdx]) || {
          x: kaiju.x + Math.sin(kaiju.yaw) * 32,
          y: kaiju.y + 82,
          z: kaiju.z + Math.cos(kaiju.yaw) * 32
        };
        const t0 = Math.max(0, bu - 0.25), t1 = Math.min(1, bu + 0.15);
        const ax = MathUtil.lerp(hand.x, b.tx, t0), ay = MathUtil.lerp(hand.y, b.ty, t0), az = MathUtil.lerp(hand.z, b.tz, t0);
        const bx = MathUtil.lerp(hand.x, b.tx, t1), by = MathUtil.lerp(hand.y, b.ty, t1), bz = MathUtil.lerp(hand.z, b.tz, t1);
        const bdx = bx - ax, bdy = by - ay, bdz = bz - az;
        const bLen = Math.hypot(bdx, bdy, bdz) || 1;
        const bYaw = Math.atan2(bdx, bdz), bPitch = Math.atan2(Math.hypot(bdx, bdz), bdy);
        pushSolidCyl((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5, bYaw, bPitch, 0, 2.6, bLen, 2.6, 1.0, 0.92, 0.35, 1.0, 1.0);
        pushGlowCyl((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5, bYaw, bPitch, 0, 6.0, bLen, 6.0, 1.0, 0.55, 0.10, 0.52, 2.0);
      }
    }

    // SpaceGodzilla T: Destructive Crystal Spires erupting from the ground around him
    if (kaiju.activeCrystalEruption) {
      const ce = kaiju.activeCrystalEruption;
      const retractStart = ce.duration - 0.45;
      const fade = ce.elapsed > retractStart ? Math.max(0, 1 - (ce.elapsed - retractStart) / 0.45) : 1;
      for (let i = 0; i < ce.crystals.length; i++) {
        const c = ce.crystals[i];
        const age = ce.elapsed - c.delay;
        if (age <= 0) continue;
        const thrustT = Math.min(1, age / 0.20);
        const rise = thrustT * thrustT * (3 - 2 * thrustT) * fade;
        if (rise <= 0.02) continue;
        const curH = c.h * rise;
        const curW = c.w * (0.65 + 0.35 * rise);
        // Cracked ground collar around spire base
        pushSolidSph(c.x, 1.5, c.z, curW * 0.95, 5.5, curW * 0.95, 0.18, 0.22, 0.28, 1, 0);
        if (pushSolidWedge) {
          // Main jutting translucent white-cyan crystal monolith leaning outward radially
          pushSolidWedge(c.x, 0, c.z, c.az, c.tilt, 0, curW, curH, curW * 1.08, 0.86, 0.96, 1.0, 1, 0.82);
          // Secondary flanking crystal shards at base
          pushSolidWedge(
            c.x + Math.cos(c.az) * (curW * 0.35), 0, c.z - Math.sin(c.az) * (curW * 0.35),
            c.az + 0.55, c.tilt + 0.16, 0.22,
            curW * 0.62, curH * 0.64, curW * 0.68, 0.62, 0.90, 1.0, 1, 0.72
          );
          pushSolidWedge(
            c.x - Math.cos(c.az) * (curW * 0.32), 0, c.z + Math.sin(c.az) * (curW * 0.32),
            c.az - 0.55, c.tilt + 0.12, -0.24,
            curW * 0.54, curH * 0.52, curW * 0.58, 0.74, 0.94, 1.0, 1, 0.75
          );
        }
        pushGlowSph(c.x, curH * 0.32, c.z, curW * 0.85, curH * 0.45, curW * 0.85, 0.40, 0.90, 1.0, 0.46 * fade, 2.0);
      }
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
    if (ability.beamStyle === 'bioLaser' && isBloomBeam) {
      const origin = kaiju.budPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x, dy = beam.ey - origin.y, dz = beam.ez - origin.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return;
      const bYaw = Math.atan2(dx, dz);
      const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
      const pulse = 1 + Math.sin(time * 38) * 0.10;
      const rad = (ability.bloomBeamRadius ?? 38) * pulse;
      const mx = (origin.x + beam.ex) * 0.5, my = (origin.y + beam.ey) * 0.5, mz = (origin.z + beam.ez) * 0.5;
      pushSolidCyl(mx, my, mz, bYaw, bPitch, 0, rad * 0.44, len, rad * 0.44, cc[0], cc[1], cc[2], 1.0, 1.0);
      pushSolidSph(origin.x, origin.y, origin.z, rad * 0.62, rad * 0.62, rad * 0.62, cc[0], cc[1], cc[2], 1.0, 1.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, rad * 0.96, len, rad * 0.96, gc[0], gc[1], gc[2], 0.68, 2.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, rad * 1.55, len, rad * 1.55, 0.34, 0.96, 0.36, 0.34, 2.0);
      // Swirling rose-petal energy focus rings racing down the Bud Hyper-Laser!
      const ringCount = 7;
      for (let r = 0; r < ringCount; r++) {
        const ru = ((time * 3.6 + r / ringCount) % 1);
        const rx = origin.x + dx * ru, ry = origin.y + dy * ru, rz = origin.z + dz * ru;
        const rr = rad * (1.2 + Math.sin(ru * Math.PI) * 0.65);
        pushGlowCyl(rx, ry, rz, bYaw, bPitch, 0, rr, 10, rr, r % 2 === 0 ? gc[0] : 0.98, r % 2 === 0 ? gc[1] : 0.84, r % 2 === 0 ? gc[2] : 0.32, 0.55 * Math.sin(ru * Math.PI), 2.0);
      }
      pushGlowSph(beam.ex, beam.ey, beam.ez, rad * 2.8, rad * 2.8, rad * 2.8, gc[0], gc[1], gc[2], 0.68, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, rad * 1.35, rad * 1.35, rad * 1.35, cc[0], cc[1], cc[2], 0.95, 2.0);
      return;
    }

    // Biollante Beast Form: Short-Range Parabolic Liquid Arc of Bubbling Radioactive Toxic Sap!
    if (ability.beamStyle === 'bioLaser' && !isBloomBeam) {
      const origin = kaiju.mouthPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x;
      const dy = beam.ey - origin.y;
      const dz = beam.ez - origin.z;
      const arcPeak = beam.arcPeak || 42;
      const baseRad = ability.beamRadius ?? 26;
      const segs = 14;
      let prevX = origin.x, prevY = origin.y, prevZ = origin.z;

      for (let i = 1; i <= segs; i++) {
        const u = i / segs;
        const nx = origin.x + dx * u;
        const ny = Math.max(2, origin.y + dy * u + Math.sin(u * Math.PI) * arcPeak);
        const nz = origin.z + dz * u;
        const sdx = nx - prevX, sdy = ny - prevY, sdz = nz - prevZ;
        const sLen = Math.hypot(sdx, sdy, sdz) || 1;
        const sYaw = Math.atan2(sdx, sdz);
        const sPitch = Math.atan2(Math.hypot(sdx, sdz), sdy);
        const mx = (prevX + nx) * 0.5, my = (prevY + ny) * 0.5, mz = (prevZ + nz) * 0.5;
        // Liquid stream starts tight out of jaws and widens into heavy sputtering spray before splashdown
        const streamW = baseRad * (0.28 + Math.pow(u, 0.85) * 0.92) * (0.90 + 0.14 * Math.sin(time * 32 - u * 12));
        pushSolidCyl(mx, my, mz, sYaw, sPitch, 0, streamW * 0.44, sLen * 1.14, streamW * 0.44, cc[0], cc[1], cc[2], 0.94, 0.92);
        pushGlowCyl(mx, my, mz, sYaw, sPitch, 0, streamW * 0.95, sLen * 1.10, streamW * 0.95, gc[0], gc[1], gc[2], 0.52, 2.0);
        prevX = nx; prevY = ny; prevZ = nz;
      }

      // Pulsing liquid sap globs hurtling down the parabolic arc
      const globPhase = (time * 5.2) % 1;
      for (let g = 0; g < 6; g++) {
        const gu = (g / 6 + globPhase) % 1;
        const gx = origin.x + dx * gu;
        const gy = Math.max(3, origin.y + dy * gu + Math.sin(gu * Math.PI) * arcPeak);
        const gz = origin.z + dz * gu;
        const gr = baseRad * (0.45 + gu * 0.65);
        pushSolidSph(gx, gy, gz, gr * 0.68, gr * 0.62, gr * 0.68, cc[0], cc[1], cc[2], 0.92, 0.95);
        pushGlowSph(gx, gy, gz, gr * 1.25, gr * 1.15, gr * 1.25, gc[0], gc[1], gc[2], 0.42, 2.0);
      }

      // Foaming acid splash crown right where the liquid arc hits the street!
      const spPulse = 1 + Math.sin(time * 28) * 0.16;
      pushGlowSph(beam.ex, 8, beam.ez, baseRad * 2.2 * spPulse, baseRad * 0.95 * spPulse, baseRad * 2.2 * spPulse, gc[0], gc[1], gc[2], 0.60, 2.0);
      pushSolidSph(beam.ex, 6, beam.ez, baseRad * 1.25 * spPulse, baseRad * 0.55 * spPulse, baseRad * 1.25 * spPulse, cc[0], cc[1], cc[2], 0.92, 0.94);
      return;
    }

    // Godzilla Minus One: Razor-Focused Blinding Cherenkov Blue Heat Ray with Mach Shock Rings!
    if (ability.beamStyle === 'minusOne') {
      const origin = kaiju.mouthPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x, dy = beam.ey - origin.y, dz = beam.ez - origin.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return;
      const bYaw = Math.atan2(dx, dz);
      const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
      const pulse = 1 + Math.sin(time * 52) * 0.12;
      const rad = (ability.beamRadius ?? 24) * pulse;
      const mx = (origin.x + beam.ex) * 0.5, my = (origin.y + beam.ey) * 0.5, mz = (origin.z + beam.ez) * 0.5;
      pushSolidCyl(mx, my, mz, bYaw, bPitch, 0, rad * 0.46, len, rad * 0.46, cc[0], cc[1], cc[2], 1.0, 1.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, rad * 1.02, len, rad * 1.02, gc[0], gc[1], gc[2], 0.72, 2.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, rad * 1.72, len, rad * 1.72, 0.08, 0.52, 1.0, 0.36, 2.0);
      // High-velocity Cherenkov compression rings pulsing down the Minus One beam
      for (let r = 0; r < 8; r++) {
        const ru = ((time * 4.8 + r / 8) % 1);
        const rx = origin.x + dx * ru, ry = origin.y + dy * ru, rz = origin.z + dz * ru;
        const rr = rad * (1.35 + ru * 0.85);
        pushGlowCyl(rx, ry, rz, bYaw, bPitch, 0, rr, 9, rr, 0.48, 0.94, 1.0, 0.52 * Math.sin(ru * Math.PI), 2.0);
      }
      pushGlowSph(origin.x, origin.y, origin.z, rad * 0.58, rad * 0.58, rad * 0.58, cc[0], cc[1], cc[2], 0.98, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, rad * 3.2, rad * 3.2, rad * 3.2, gc[0], gc[1], gc[2], 0.72, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, rad * 1.5, rad * 1.5, rad * 1.5, cc[0], cc[1], cc[2], 0.96, 2.0);
      return;
    }

    if (ability.beamStyle === 'shinLaser') {
      const origin = kaiju.mouthPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x, dy = beam.ey - origin.y, dz = beam.ez - origin.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return;
      const horiz = Math.hypot(dx, dz);
      const bYaw = Math.atan2(dx, dz);
      const bPitch = Math.atan2(horiz, dy);
      const stage = beam.shinStage || 'laser';

      if (stage === 'smoke') {
        // Thick belching smoke cone with ember glow deep in throat
        pushGlowSph(origin.x, origin.y, origin.z, 12, 12, 12, 1.0, 0.38, 0.08, 0.65, 2.0);
        return;
      }

      if (stage === 'fire') {
        // Blazing downward/forward flame gout cone & ground fire carpet
        const segs = 10;
        for (let i = 0; i < segs; i++) {
          const t = (i + 0.5) / segs;
          const rad = (10 + t * (beam.isEscalating ? 42 : 28));
          pushGlowSph(origin.x + dx * t, origin.y + dy * t, origin.z + dz * t, rad, rad * 1.4, rad, 1.0, 0.42 - t * 0.14, 0.06, 0.52, 2.0, bYaw, bPitch, 0);
        }
        pushGlowSph(beam.ex, beam.ey, beam.ez, 56, 28, 56, 1.0, 0.38, 0.06, 0.55, 2.0);
        return;
      }

      // Stage 3: Unwavering, solid razor-sharp DEEP PURPLE particle-accelerator photon laser!
      const fireElapsed = beam.elapsed - beam.chargeDuration;
      const compress = Math.max(0, 1 - (fireElapsed - beam.laserStart) / 0.14);
      const rad = (ability.beamRadius ?? 15) * (0.92 + compress * 1.15);
      const mx = (origin.x + beam.ex) * 0.5, my = (origin.y + beam.ey) * 0.5, mz = (origin.z + beam.ez) * 0.5;
      pushSolidCyl(mx, my, mz, bYaw, bPitch, 0, rad * 0.44, len, rad * 0.44, cc[0], cc[1], cc[2], 1.0, 1.0);
      pushSolidSph(origin.x, origin.y, origin.z, rad * 0.46, rad * 0.46, rad * 0.46, cc[0], cc[1], cc[2], 1.0, 1.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, rad * 0.90, len, rad * 0.90, gc[0], gc[1], gc[2], 0.72, 2.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, rad * 1.50, len, rad * 1.50, 0.40, 0.01, 0.92, 0.36, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, rad * 2.5, rad * 2.5, rad * 2.5, gc[0], gc[1], gc[2], 0.62, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, rad * 1.1, rad * 1.1, rad * 1.1, cc[0], cc[1], cc[2], 0.96, 2.0);
      return;
    }

    if (ability.beamStyle === 'showaVapor') {
      // Classic 1960s/70s Showa compressed-air / misty white-pale-blue radioactive vapor ray
      const dx = beam.ex - beam.sx;
      const dy = beam.ey - beam.sy;
      const dz = beam.ez - beam.sz;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return;
      const bYaw = Math.atan2(dx, dz);
      const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
      const baseRad = ability.beamRadius ?? 34;

      const segs = 16;
      for (let i = 0; i < segs; i++) {
        const u0 = i / segs;
        const u1 = (i + 1) / segs;
        const t0 = Math.pow(u0, 1.35);
        const t1 = Math.pow(u1, 1.35);
        const tm = (t0 + t1) * 0.5;
        const capLen = Math.max(14, len * (t1 - t0) * 2.25);
        const distOut = len * tm;
        const taper = 0.12 + 0.88 * Math.min(1, Math.pow(distOut / 68, 0.82));
        const expand = taper * (1.0 + tm * 1.45);
        const fade = 1 - tm * 0.42;

        const sx = beam.sx + dx * tm;
        const sy = beam.sy + dy * tm;
        const sz = beam.sz + dz * tm;

        // Billowing wide misty compressed-air outer cloud + faint pale-blue pressurized inner mist
        pushGlowSph(sx, sy, sz, baseRad * 2.15 * expand, capLen * 1.25, baseRad * 2.15 * expand, 0.84, 0.92, 0.99, 0.16 * fade, 2.0, bYaw, bPitch, 0);
        pushGlowSph(sx, sy, sz, baseRad * 1.15 * expand, capLen * 1.15, baseRad * 1.15 * expand, 0.92, 0.97, 1.0, 0.26 * fade, 2.0, bYaw, bPitch, 0);
        pushGlowSph(sx, sy, sz, baseRad * 0.48 * (0.25 + 0.75 * taper) * (1 + tm * 0.45), capLen * 1.08, baseRad * 0.48 * (0.25 + 0.75 * taper) * (1 + tm * 0.45), 0.96, 0.99, 1.0, 0.42 * fade, 2.0, bYaw, bPitch, 0);
      }

      // Turbulent churning vapor clouds racing outward from mouth nozzle
      const phase = (time * 9.0) % 1;
      const rightX = Math.cos(bYaw), rightZ = -Math.sin(bYaw);
      for (let k = 0; k < 12; k++) {
        const kt = 0.05 + ((k / 12 + phase) % 1) * 0.93;
        const wob = Math.sin(time * 22 + k * 2.1) * baseRad * (0.25 + kt * 0.95);
        const lift = Math.cos(time * 18 + k * 1.6) * baseRad * (0.18 + kt * 0.65);
        const kr = baseRad * (0.35 + kt * 1.85);
        pushGlowSph(
          beam.sx + dx * kt + rightX * wob,
          beam.sy + dy * kt + lift,
          beam.sz + dz * kt + rightZ * wob,
          kr * 1.25, kr * 1.45, kr * 1.25,
          0.88, 0.95, 1.0, 0.22 * (1 - kt * 0.45), 2.0, bYaw, bPitch, 0
        );
      }
      // Misty compressed-air blast cloud at impact
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 2.8, baseRad * 1.9, baseRad * 2.8, 0.86, 0.94, 1.0, 0.28, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 1.45, baseRad * 1.15, baseRad * 1.45, 0.96, 0.99, 1.0, 0.36, 2.0);
      return;
    }

    if (ability.beamStyle === 'sonic') {
      // Expanding supersonic pressure wave rings & Mach compression cone rushing from Rodan's beak
      const origin = kaiju.mouthPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x, dy = beam.ey - origin.y, dz = beam.ez - origin.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return;
      const bYaw = Math.atan2(dx, dz);
      const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
      const baseRad = ability.beamRadius ?? 52;
      const waveCount = 9;
      for (let i = 0; i < waveCount; i++) {
        const u = ((time * 3.1 + i / waveCount) % 1);
        const cx = origin.x + dx * u;
        const cy = origin.y + dy * u;
        const cz = origin.z + dz * u;
        const coneR = baseRad * (0.28 + Math.pow(u, 0.85) * 1.95);
        const alpha = Math.sin(u * Math.PI) * 0.62;
        const ringThick = 6.5 + u * 11.0;
        pushGlowCyl(cx, cy, cz, bYaw, bPitch, 0, coneR, ringThick, coneR, gc[0], gc[1], gc[2], alpha * 0.68, 2.0);
        pushGlowCyl(cx, cy, cz, bYaw, bPitch, 0, coneR * 0.68, ringThick * 0.6, coneR * 0.68, cc[0], cc[1], cc[2], alpha * 0.85, 2.0);
      }
      // Faint acoustic distortion haze through center + booming sonic front at target end
      const mx = (origin.x + beam.ex) * 0.5, my = (origin.y + beam.ey) * 0.5, mz = (origin.z + beam.ez) * 0.5;
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, baseRad * 0.52, len, baseRad * 0.52, gc[0], gc[1], gc[2], 0.16, 2.0);
      const impactPulse = 1 + Math.sin(time * 28) * 0.18;
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 1.65 * impactPulse, baseRad * 0.85 * impactPulse, baseRad * 1.65 * impactPulse, gc[0], gc[1], gc[2], 0.42, 2.0);
      pushGlowSph(origin.x, origin.y, origin.z, 9, 9, 9, cc[0], cc[1], cc[2], 0.65, 2.0);
      return;
    }

    if (ability.beamStyle === 'laser') {
      // Solid razor laser beam(s) — Gigan visor eye-laser, Mothra dual antennae lasers, Mechagodzilla mega-buster
      const count = ability.beamCount || 1;
      const origins = (count > 1 && kaiju.mouthPositions) ? kaiju.mouthPositions : [kaiju.mouthPos || { x: kaiju.x, y: kaiju.y + 100, z: kaiju.z }];
      const baseRad = ability.beamRadius ?? 14;
      for (let m = 0; m < count; m++) {
        const origin = origins[m] || origins[0];
        const dx = beam.ex - origin.x;
        const dy = beam.ey - origin.y;
        const dz = beam.ez - origin.z;
        const len = Math.hypot(dx, dy, dz);
        if (len < 1) continue;
        const bYaw = Math.atan2(dx, dz);
        const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
        const mx = (origin.x + beam.ex) * 0.5;
        const my = (origin.y + beam.ey) * 0.5;
        const mz = (origin.z + beam.ez) * 0.5;
        pushSolidCyl(mx, my, mz, bYaw, bPitch, 0, baseRad * 0.44, len, baseRad * 0.44, cc[0], cc[1], cc[2], 1.0, 1.0);
        pushSolidSph(origin.x, origin.y, origin.z, baseRad * 0.46, baseRad * 0.46, baseRad * 0.46, cc[0], cc[1], cc[2], 1.0, 1.0);
        pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, baseRad * 0.98, len, baseRad * 0.98, gc[0], gc[1], gc[2], 0.56, 2.0);
      }
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 2.4, baseRad * 2.4, baseRad * 2.4, gc[0], gc[1], gc[2], 0.54, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 1.15, baseRad * 1.15, baseRad * 1.15, cc[0], cc[1], cc[2], 0.90, 2.0);
      return;
    }

    if (ability.beamStyle === 'auroraCorona') {
      // SpaceGodzilla: Shimmering, undulating Aurora Borealis Corona Beam curtains & prismatic ribbons!
      const dx = beam.ex - beam.sx;
      const dy = beam.ey - beam.sy;
      const dz = beam.ez - beam.sz;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return;

      const fwdX = dx / len, fwdY = dy / len, fwdZ = dz / len;
      const beamYaw = Math.atan2(dx, dz);
      const beamPitch = Math.atan2(Math.hypot(dx, dz), dy);
      const rightX = Math.cos(beamYaw);
      const rightZ = -Math.sin(beamYaw);
      const baseRad = ability.beamRadius ?? 24;

      // 1. Flowing sinuous aurora-mint core stream (smooth wave, no jagged lightning elbows!)
      const coreSegs = 20;
      for (let i = 0; i < coreSegs; i++) {
        const t0 = i / coreSegs;
        const t1 = (i + 1) / coreSegs;
        const tm = (t0 + t1) * 0.5;
        const segLen = Math.max(14, len * (t1 - t0) * 1.9);
        const distOut = len * tm;
        const mouthTaper = 0.14 + 0.86 * Math.min(1, Math.pow(distOut / 58, 0.85));
        const env = Math.sin(tm * Math.PI);
        const waveArg = tm * 7.8 - time * 8.4;
        const latOff = Math.sin(waveArg) * baseRad * 0.36 * env * mouthTaper;
        const upOff = Math.cos(waveArg * 0.78) * baseRad * 0.22 * env * mouthTaper;

        const cx = beam.sx + dx * tm + rightX * latOff;
        const cy = beam.sy + dy * tm + upOff;
        const cz = beam.sz + dz * tm + rightZ * latOff;

        // Luminous emerald-cyan glow shell + mint-white shimmering center core
        pushGlowSph(cx, cy, cz, baseRad * 0.92 * mouthTaper, segLen, baseRad * 0.92 * mouthTaper,
          0.18, 0.95, 0.74, 0.42, 2.0, beamYaw, beamPitch, 0);
        pushGlowSph(cx, cy, cz, baseRad * 0.36 * mouthTaper, segLen * 0.96, baseRad * 0.36 * mouthTaper,
          0.90, 1.0, 0.97, 0.86, 2.0, beamYaw, beamPitch, 0);
      }

      // 2. Three intertwined undulating Aurora Borealis vertical-curtain veils (Emerald, Violet-Magenta, Cyan/Corona-Gold)
      const veilSegs = 18;
      for (let c = 0; c < 3; c++) {
        for (let i = 0; i < veilSegs; i++) {
          const t0 = i / veilSegs;
          const t1 = (i + 1) / veilSegs;
          const tm = (t0 + t1) * 0.5;
          const segLen = Math.max(18, len * (t1 - t0) * 1.95);
          const distOut = len * tm;
          const mouthTaper = 0.16 + 0.84 * Math.min(1, Math.pow(distOut / 64, 0.85));
          const wavePhase = tm * 6.8 - time * 6.4 + c * 2.094;
          const ripple = Math.sin(wavePhase);
          const shimmer = 0.5 + 0.5 * Math.cos(tm * 9.5 - time * 10.2 + c * 1.7);

          const latOff = ripple * baseRad * (0.78 + c * 0.16) * mouthTaper;
          const vertShift = (0.32 + 0.28 * shimmer) * baseRad * mouthTaper * (c === 1 ? 0.65 : 1.0);
          const rx = beam.sx + dx * tm + rightX * latOff;
          const ry = beam.sy + dy * tm + vertShift;
          const rz = beam.sz + dz * tm + rightZ * latOff;

          // Prismatic color transition along the curtain: Emerald-Teal / Violet-Magenta / Cyan->Solar-Corona Gold
          let vr, vg, vb;
          if (c === 0) {
            vr = 0.12 + 0.10 * shimmer;
            vg = 0.94 + 0.06 * shimmer;
            vb = 0.56 + 0.28 * (1 - shimmer);
          } else if (c === 1) {
            vr = 0.66 + 0.28 * shimmer;
            vg = 0.20 + 0.18 * (1 - shimmer);
            vb = 0.98;
          } else {
            // Cyan shimmering into warm cosmic Corona-Gold crests
            vr = 0.22 + 0.78 * shimmer;
            vg = 0.82 - 0.22 * shimmer;
            vb = 1.0 - 0.76 * shimmer;
          }

          // Tall vertically-stretched silky ribbon pleats aligned softly along the ray
          const curYaw = beamYaw + Math.cos(wavePhase) * 0.22;
          const veilW = baseRad * 0.42 * mouthTaper;
          const veilH = baseRad * (1.55 + 0.65 * shimmer) * mouthTaper;
          pushGlowSph(rx, ry, rz, veilW, segLen * 1.15, veilH,
            vr, vg, vb, 0.28 + 0.14 * shimmer, 2.0, curYaw, beamPitch, 0);
        }
      }

      // 3. Soft aurora core inside jaws & layered emerald/violet/mint-white impact aurora bloom
      pushGlowSph(beam.sx + fwdX * 2, beam.sy + fwdY * 2, beam.sz + fwdZ * 2,
        baseRad * 0.22, baseRad * 0.28, baseRad * 0.22, 0.86, 1.0, 0.94, 0.92, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 2.5, baseRad * 2.1, baseRad * 2.5, 0.16, 0.96, 0.68, 0.42, 2.0);
      pushGlowSph(beam.ex, beam.ey + baseRad * 0.45, beam.ez, baseRad * 1.75, baseRad * 2.4, baseRad * 1.75, 0.76, 0.28, 1.0, 0.36, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 1.05, baseRad * 1.05, baseRad * 1.05, 0.92, 1.0, 0.96, 0.84, 2.0);
      return;
    }

    if (ability.beamStyle === 'lightning' && (kaiju.mouthPos || kaiju.mouthPositions || kaiju.hornPos)) {
      // Razor-sharp straight zigzagging Tesla/Corona/Horn Lightning arcs converging from 1 or 3 origins
      const count = ability.beamCount || 3;
      const boltTick = Math.floor(time * 28);
      const boltHash = (seed) => {
        const v = Math.sin(seed) * 43758.5453;
        return (v - Math.floor(v)) * 2 - 1;
      };
      const baseRad = ability.beamRadius ?? 20;
      const segs = 14;
      const primaryOrigin = (ability.originFromHorn && kaiju.hornPos) ? kaiju.hornPos : kaiju.mouthPos;

      for (let h = 0; h < count; h++) {
        const origin = (count > 1 && kaiju.mouthPositions && kaiju.mouthPositions[h])
          ? kaiju.mouthPositions[h]
          : (primaryOrigin || { x: beam.sx, y: beam.sy, z: beam.sz });
        const dx = beam.ex - origin.x;
        const dy = beam.ey - origin.y;
        const dz = beam.ez - origin.z;
        const len = Math.hypot(dx, dy, dz);
        if (len < 1) continue;

        const mainYaw = Math.atan2(dx, dz);
        const rightX = Math.cos(mainYaw);
        const rightZ = -Math.sin(mainYaw);

        let prevX = origin.x, prevY = origin.y, prevZ = origin.z;
        for (let i = 0; i < segs; i++) {
          const u1 = (i + 1) / segs;
          const t1 = Math.pow(u1, 1.18);
          const env = i === segs - 1 ? 0 : Math.sin(t1 * Math.PI); // tight inside mouth & converges cleanly at impact
          const jagLat = boltHash(boltTick * 17.3 + i * 31.7 + h * 19.1) * (baseRad * 1.55) * env;
          const jagUp = boltHash(boltTick * 23.1 + i * 47.9 + h * 13.7) * (baseRad * 1.10) * env;

          const nx = origin.x + dx * t1 + rightX * jagLat;
          const ny = origin.y + dy * t1 + jagUp;
          const nz = origin.z + dz * t1 + rightZ * jagLat;

          const sx = (prevX + nx) * 0.5;
          const sy = (prevY + ny) * 0.5;
          const sz = (prevZ + nz) * 0.5;
          const sdx = nx - prevX, sdy = ny - prevY, sdz = nz - prevZ;
          const sLen = Math.hypot(sdx, sdy, sdz) || 1;
          const segYaw = Math.atan2(sdx, sdz);
          const segPitch = Math.atan2(Math.hypot(sdx, sdz), sdy);

          const distOut = len * t1;
          const mouthTaper = 0.14 + 0.86 * Math.min(1, Math.pow(distOut / 36, 0.85));
          // Straight uniform-width electric arc cylinders keep sharp angular lightning elbows without oval bead bulges
          const coronaW = baseRad * 0.44 * mouthTaper;
          const coreW = baseRad * 0.17 * (0.35 + 0.65 * mouthTaper);
          pushGlowCyl(sx, sy, sz, segYaw, segPitch, 0, coronaW, sLen * 1.05, coronaW, gc[0], gc[1] * 0.86, 0.06, 0.38, 2.0);
          pushGlowCyl(sx, sy, sz, segYaw, segPitch, 0, coreW, sLen * 1.04, coreW, cc[0], cc[1], cc[2], 0.98, 2.0);

          // Sharp forked side lightning branches snapping off zigzag elbows
          if (i === 4 || i === 8 || i === 11) {
            const sideSign = ((i + h + boltTick) & 1) === 0 ? 1 : -1;
            const fkLen = baseRad * (1.4 + 0.9 * Math.abs(boltHash(boltTick * 7.1 + i * 11.3 + h)));
            const fx = nx + rightX * (sideSign * fkLen * 0.85) + (dx / len) * fkLen * 0.6;
            const fy = ny + boltHash(boltTick * 5.3 + i) * fkLen * 0.6;
            const fz = nz + rightZ * (sideSign * fkLen * 0.85) + (dz / len) * fkLen * 0.6;
            const fdx = fx - nx, fdy = fy - ny, fdz = fz - nz;
            const fSegLen = Math.hypot(fdx, fdy, fdz) || 1;
            const fYaw = Math.atan2(fdx, fdz);
            const fPitch = Math.atan2(Math.hypot(fdx, fdz), fdy);
            pushGlowCyl((nx + fx) * 0.5, (ny + fy) * 0.5, (nz + fz) * 0.5, fYaw, fPitch, 0, baseRad * 0.22, fSegLen, baseRad * 0.22, gc[0], gc[1] * 0.86, 0.08, 0.36, 2.0);
            pushGlowCyl((nx + fx) * 0.5, (ny + fy) * 0.5, (nz + fz) * 0.5, fYaw, fPitch, 0, baseRad * 0.09, fSegLen, baseRad * 0.09, cc[0], cc[1], cc[2], 0.92, 2.0);
          }

          prevX = nx; prevY = ny; prevZ = nz;
        }
        // Compact electric spark strictly inside each open dragon mouth
        pushGlowSph(origin.x, origin.y, origin.z, baseRad * 0.16, baseRad * 0.18, baseRad * 0.16, cc[0], cc[1], cc[2], 0.96, 2.0);
      }
      // Snapping golden lightning discharge burst at target impact
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 2.1, baseRad * 2.1, baseRad * 2.1, gc[0], gc[1], gc[2], 0.52, 2.0);
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 0.95, baseRad * 0.95, baseRad * 0.95, cc[0], cc[1], cc[2], 0.88, 2.0);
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

  return { triggerAbility, runAbility, updateSpecialAbilities3D, executeMeleeBash, executeTailSweep, renderActiveBeam3D };
})();
