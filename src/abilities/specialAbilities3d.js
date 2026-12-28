window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const MathUtil = window.Kaiju3D.Math;
  const Abilities = window.Kaiju3D.Abilities;

  // --- Custom Ability Kinds ---

  Abilities.registerKind('vineSprout', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
  });

  Abilities.registerKind('vineWhip', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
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
    },
    render3D(renderer, kaiju, time, { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge }) {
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
    }
  });

  Abilities.registerKind('mechaAssault', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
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

    },
    render3D(renderer, kaiju, time, { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge }) {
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
    }
  });

  Abilities.registerKind('somersaultPunch', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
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
    }
  });

  Abilities.registerKind('dropkick', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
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
    }
  });

  Abilities.registerKind('dorsalRays', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
    if (kaiju.activeDorsalRays) {
      const dr = kaiju.activeDorsalRays;
      dr.elapsed += dt;
      if (dr.elapsed >= dr.duration) {
        kaiju.activeDorsalRays = null;
      }
    }

    },
    render3D(renderer, kaiju, time, { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge }) {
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
    }
  });

  Abilities.registerKind('weaponsSalvo', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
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

    },
    render3D(renderer, kaiju, time, { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge }) {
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
    }
  });

  Abilities.registerKind('crystalEruption', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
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

    },
    render3D(renderer, kaiju, time, { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge, pushSolidCrystal }) {
    if (kaiju.activeCrystalEruption) {
      const ce = kaiju.activeCrystalEruption;
      const retractStart = ce.duration - 0.45;
      const fade = ce.elapsed > retractStart ? Math.max(0, 1 - (ce.elapsed - retractStart) / 0.45) : 1;
      const pushCry = pushSolidCrystal || pushSolidWedge;
      for (let i = 0; i < ce.crystals.length; i++) {
        const c = ce.crystals[i];
        const age = ce.elapsed - c.delay;
        if (age <= 0) continue;
        const thrustT = Math.min(1, age / 0.20);
        const rise = thrustT * thrustT * (3 - 2 * thrustT) * fade;
        if (rise <= 0.02) continue;
        const curH = c.h * rise;
        const curW = c.w * (0.65 + 0.35 * rise);
        // Dark fractured earth & crystalline root collar around spire base
        pushSolidSph(c.x, 1.5, c.z, curW * 1.15, 6.0, curW * 1.15, 0.14, 0.18, 0.26, 1, 0);
        if (pushCry) {
          // Main jutting glassy hexagonal crystal monolith leaning outward radially
          pushCry(c.x, 0, c.z, c.az, c.tilt, 0, curW, curH, curW * 1.06, 0.78, 0.95, 1.0, 1, 0.86);
          // Secondary flanking faceted crystal shards at base
          pushCry(
            c.x + Math.cos(c.az) * (curW * 0.38), 0, c.z - Math.sin(c.az) * (curW * 0.38),
            c.az + 0.65, c.tilt + 0.18, 0.24,
            curW * 0.58, curH * 0.62, curW * 0.62, 0.56, 0.88, 1.0, 1, 0.76
          );
          pushCry(
            c.x - Math.cos(c.az) * (curW * 0.34), 0, c.z + Math.sin(c.az) * (curW * 0.34),
            c.az - 0.65, c.tilt + 0.14, -0.26,
            curW * 0.50, curH * 0.50, curW * 0.54, 0.68, 0.92, 1.0, 1, 0.78
          );
        }
        pushGlowSph(c.x, curH * 0.34, c.z, curW * 0.88, curH * 0.45, curW * 0.88, 0.40, 0.90, 1.0, 0.44 * fade, 2.0);
      }
    }
    }
  });

  // SpaceGodzilla F: Permanent Growing Crystal Monolith planted at cursor
  Abilities.registerKind('crystalMonolith', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
      const landDepth = (city.depth || 2400) - (city.bayDepth || 0);
      const pad = 54;
      const adx = (world.aim ? world.aim.x : kaiju.x + Math.sin(kaiju.yaw) * 240) - kaiju.x;
      const adz = (world.aim ? world.aim.z : kaiju.z + Math.cos(kaiju.yaw) * 240) - kaiju.z;
      const aDist = Math.hypot(adx, adz) || 1;
      const clampDist = MathUtil.clamp(aDist, 64, ability.range ?? 780);
      const aimYaw = Math.atan2(adx, adz);
      kaiju.yaw = MathUtil.turnTowards(kaiju.yaw, aimYaw, 2.0, 14, 0.14);
      const tx = MathUtil.clamp(kaiju.x + (adx / aDist) * clampDist, pad, (city.width || 2400) - pad);
      const tz = MathUtil.clamp(kaiju.z + (adz / aDist) * clampDist, pad, landDepth - pad);

      const baseHeight = ability.baseHeight ?? 155;
      const baseWidth = ability.baseWidth ?? 52;
      const baseRadius = ability.baseRadius ?? 32;
      const spawnRadius = ability.spawnRadius ?? 68;
      const spawnDamage = ability.spawnDamage ?? 240;

      const shards = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        shards.push({
          ang,
          distFrac: 0.30 + (i % 2) * 0.12,
          pitch: 0.28 + Math.random() * 0.20,
          roll: (i % 2 === 0 ? 1 : -1) * (0.14 + Math.random() * 0.12),
          hFrac: 0.34 + Math.random() * 0.20,
          wFrac: 0.36 + Math.random() * 0.14,
          shade: i % 2 === 0 ? 0.84 : 0.96
        });
      }

      const crystal = {
        x: tx,
        z: tz,
        yaw: aimYaw + (Math.random() - 0.5) * 0.65,
        tilt: 0.18 + Math.random() * 0.08, // slight natural crystal cant (~10-15 deg)
        roll: (Math.random() - 0.5) * 0.10,
        baseHeight,
        baseWidth,
        baseRadius,
        curScale: 0.18,
        curHeight: baseHeight * 0.18,
        curWidth: baseWidth * 0.18,
        curRadius: baseRadius * 0.18,
        age: 0,
        eruptDuration: 0.28,
        growthDuration: ability.growthDuration ?? 60.0,
        maxScale: ability.maxScale ?? 1.5,
        hp: ability.maxHp ?? 380,
        maxHp: ability.maxHp ?? 380,
        hitFlash: 0,
        growTick: 0.25,
        moteTick: 0.20,
        shards
      };

      if (!Array.isArray(city.spawnedCrystals)) city.spawnedCrystals = [];
      if (city.spawnedCrystals.length >= 32) {
        const oldest = city.spawnedCrystals.shift();
        if (oldest && vfx) vfx.spawnShockwave(oldest.x, 12, oldest.z, 64, 0.45, 0.92, 1.0, 0.32);
      }
      city.spawnedCrystals.push(crystal);

      // Eruption damage & seismic burst where crystal juts out of the earth
      kaiju.roarTimer = Math.max(kaiju.roarTimer || 0, 0.42);
      kaiju.roarDuration = Math.max(kaiju.roarDuration || 1.0, 0.65);
      vfx.spawnScorch(tx, tz, baseWidth * 1.1, 0.08, 0.16, 0.26);
      vfx.spawnShockwave(tx, 10, tz, spawnRadius * 1.25, 0.44, 0.94, 1.0, 0.44);
      vfx.spawnShockwave(tx, 26, tz, spawnRadius * 0.85, 0.82, 0.98, 1.0, 0.34);
      vfx.addShake(ability.shake ?? 9.5, 0.34);
      for (let p = 0; p < 10; p++) {
        const ang = (p / 10) * Math.PI * 2 + Math.random() * 0.25;
        vfx.spawnParticle({
          x: tx + Math.cos(ang) * 16, y: 8, z: tz + Math.sin(ang) * 16,
          vx: Math.cos(ang) * (95 + Math.random() * 90),
          vy: 110 + Math.random() * 140,
          vz: Math.sin(ang) * (95 + Math.random() * 90),
          gravity: 320,
          size: p % 2 === 0 ? 9.5 : 7.0, endSize: 2.0,
          r: p % 2 === 0 ? 0.78 : 0.42, g: p % 2 === 0 ? 0.96 : 0.88, b: 1.0,
          a: 0.94, emissive: 0.88, life: 0.56, shape: 'box'
        });
      }
      city.damageInCone3D(tx, 0, tz, 0, Math.PI, spawnRadius, baseHeight + 45, spawnDamage, vfx);
      city.crushTreesCircle(tx, 0, tz, spawnRadius * 0.9, vfx);
      city.damageCarsInArc(tx, tz, 0, spawnRadius, Math.PI * 2, 85, vfx);
      if (world.junior) {
        world.junior.applyConeAttack(tx, 0, tz, 0, Math.PI, spawnRadius + 12, baseHeight + 45, spawnDamage * 0.48, 480, 175, 0.85, world);
      }
      if (world.military) {
        world.military.destroyInRadius3D(tx, 42, tz, spawnRadius + 24, baseHeight + 45, world);
      }
      if (world.sfx && typeof world.sfx.playCrystalEruption === 'function') {
        world.sfx.playCrystalEruption();
      } else if (world.sfx) {
        world.sfx.playTailSwipe();
      }
    }
  });

  Abilities.registerKind('seismicQuake', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
  });

  Abilities.registerKind('wingGale', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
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

    }
  });

  Abilities.registerKind('silkShot', {
    trigger(kaiju, slotKey, ability, world) {
      const { city, vfx } = world;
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
    },
    update(kaiju, world, dt, input) {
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
    },
    render3D(renderer, kaiju, time, { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge }) {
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
    }
  });

  // --- Shared Special Effect Renderers (Meltdown, Teleport, Horn Slash) ---

  Abilities.registerSpecialEffect({
    render3D(renderer, kaiju, time, { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge }) {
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
    }
  });

  Abilities.registerKind('evaBerserk', {
    trigger(kaiju, slotKey, ability, world) {
      kaiju.isBerserk = !kaiju.isBerserk;
      if (kaiju.isBerserk) {
        kaiju.berserkTimer = ability.duration ?? 20.0;
        kaiju.berserkTransformTimer = 1.65;
        kaiju.roarTimer = 1.85;
        kaiju.roarDuration = 1.85;
        kaiju.roarWaveTimer = 0.08;
        if (world.sfx) {
          if (typeof world.sfx.playEvaArmorSplit === 'function') world.sfx.playEvaArmorSplit();
          if (typeof world.sfx.playEvaRoar === 'function') world.sfx.playEvaRoar();
        }
        if (world.vfx) {
          const baseY = kaiju.y || 0;
          world.vfx.spawnShockwave(kaiju.x, baseY + 52, kaiju.z, kaiju.radius * 3.2, 0.32, 0.98, 0.36, 0.48);
          world.vfx.spawnShockwave(kaiju.x, baseY + 96, kaiju.z, kaiju.radius * 2.5, 0.98, 0.22, 0.22, 0.42);
          const sparkCols = [
            [0.29, 0.87, 0.50], // #4ade80
            [0.98, 0.57, 0.24], // #fb923c
            [0.94, 0.27, 0.27]  // #ef4444
          ];
          for (let i = 0; i < 22; i++) {
            const ang = (i / 22) * Math.PI * 2 + Math.random() * 0.28;
            const spd = 115 + Math.random() * 195;
            const col = sparkCols[i % sparkCols.length];
            world.vfx.spawnParticle({
              x: kaiju.x + Math.cos(ang) * (16 + Math.random() * 20),
              y: baseY + 48 + Math.random() * 88,
              z: kaiju.z + Math.sin(ang) * (16 + Math.random() * 20),
              vx: Math.cos(ang) * spd,
              vy: 90 + Math.random() * 145,
              vz: Math.sin(ang) * spd,
              gravity: 140,
              size: 7.5 + Math.random() * 5.5,
              endSize: 1.2,
              r: col[0], g: col[1], b: col[2],
              a: 0.95, emissive: 1.0,
              life: 0.45 + Math.random() * 0.25,
              drag: 0.94
            });
          }
          world.vfx.addShake(11.5, 0.45);
        }
      } else {
        kaiju.berserkTimer = 0;
        kaiju.berserkTransformTimer = 0;
        if (world.vfx) {
          world.vfx.spawnShockwave(kaiju.x, (kaiju.y || 0) + 52, kaiju.z, kaiju.radius * 1.8, 0.48, 0.34, 0.88, 0.30);
          world.vfx.addShake(3.2, 0.16);
        }
      }
    },
    update(kaiju, world, dt, input) {
      if (!kaiju.isBerserk || !world || !world.vfx) return;
      kaiju._evaVentTimer = (kaiju._evaVentTimer || 0) - dt;
      if (kaiju._evaVentTimer <= 0) {
        kaiju._evaVentTimer = kaiju.isSprinting ? 0.055 : 0.095;
        const sinY = Math.sin(kaiju.yaw);
        const cosY = Math.cos(kaiju.yaw);
        const rightX = cosY;
        const rightZ = -sinY;
        const side = Math.random() < 0.5 ? -1 : 1;
        const ventX = kaiju.x + rightX * (side * (16 + Math.random() * 14)) - sinY * (8 + Math.random() * 10);
        const ventY = (kaiju.y || 0) + 74 + Math.random() * 44;
        const ventZ = kaiju.z + rightZ * (side * (16 + Math.random() * 14)) - cosY * (8 + Math.random() * 10);
        const roll = Math.random();
        if (roll < 0.36) {
          world.vfx.spawnParticle({
            x: ventX, y: ventY, z: ventZ,
            vx: rightX * side * (45 + Math.random() * 45) + (Math.random() - 0.5) * 24,
            vy: 65 + Math.random() * 65,
            vz: rightZ * side * (45 + Math.random() * 45) + (Math.random() - 0.5) * 24,
            gravity: -15,
            size: 12 + Math.random() * 6,
            endSize: 32,
            r: 0.86, g: 0.94, b: 0.88,
            a: 0.34, emissive: 0.25,
            life: 0.48 + Math.random() * 0.20,
            drag: 0.95
          });
        } else {
          const isGreen = roll < 0.68;
          world.vfx.spawnParticle({
            x: ventX, y: ventY, z: ventZ,
            vx: rightX * side * (75 + Math.random() * 75) + (Math.random() - 0.5) * 40,
            vy: 85 + Math.random() * 95,
            vz: rightZ * side * (75 + Math.random() * 75) + (Math.random() - 0.5) * 40,
            gravity: 110,
            size: 5.5 + Math.random() * 4.5,
            endSize: 1.0,
            r: isGreen ? 0.28 : 0.98,
            g: isGreen ? 0.98 : 0.20,
            b: isGreen ? 0.44 : 0.24,
            a: 0.94, emissive: 1.0,
            life: 0.34 + Math.random() * 0.22,
            drag: 0.94
          });
        }
      }
    }
  });

  Abilities.registerKind('longinusSpear', {
    trigger(kaiju, slotKey, ability, world) {
      const aimYaw = Math.atan2(world.aim.x - kaiju.x, world.aim.z - kaiju.z);
      kaiju.yaw = aimYaw;
      kaiju.activeLonginus = {
        elapsed: 0,
        coilEnd: 0.62,
        windupEnd: 1.05,
        releaseAt: 1.18,
        duration: 1.75,
        fired: false,
        sx: kaiju.x,
        sy: (kaiju.y || 0) + 120,
        sz: kaiju.z,
        yaw: aimYaw,
        dirX: Math.sin(aimYaw),
        dirZ: Math.cos(aimYaw),
        beamMaxDist: 4200
      };
      if (world.sfx && typeof world.sfx.playLonginusCharge === 'function') {
        world.sfx.playLonginusCharge();
      }
    },
    update(kaiju, world, dt, input) {
      if (!kaiju.activeLonginus) return;
      const lg = kaiju.activeLonginus;
      lg.elapsed += dt;

      if (lg.elapsed < lg.releaseAt) {
        if (world && world.aim) {
          const adx = world.aim.x - kaiju.x;
          const adz = world.aim.z - kaiju.z;
          if (Math.hypot(adx, adz) > 1) {
            lg.yaw = Math.atan2(adx, adz);
            lg.dirX = Math.sin(lg.yaw);
            lg.dirZ = Math.cos(lg.yaw);
          }
        }
        kaiju.yaw = lg.yaw;
        lg.sx = kaiju.x;
        lg.sy = (kaiju.y || 0) + 120;
        lg.sz = kaiju.z;
      }

      if (lg.elapsed >= lg.releaseAt && !lg.fired) {
        lg.fired = true;
        lg.rx = kaiju.x + lg.dirX * 42;
        lg.ry = (kaiju.y || 0) + 122;
        lg.rz = kaiju.z + lg.dirZ * 42;
        lg.beamMaxDist = Math.hypot((world.city && world.city.width) || 3000, (world.city && world.city.depth) || 3000) + 200;

        if (world.sfx && typeof world.sfx.playLonginusThrow === 'function') {
          world.sfx.playLonginusThrow();
        }
        if (world.vfx) {
          world.vfx.addShake(15.5, 0.46);
        }
        if (world.city && typeof world.city.damageAlongRay3D === 'function') {
          world.city.damageAlongRay3D(lg.rx, lg.rz, lg.dirX, lg.dirZ, lg.beamMaxDist, 148, 99999, world.vfx);
        }
        if (world.military) {
          for (let d = 0; d <= lg.beamMaxDist; d += 140) {
            world.military.destroyInRadius3D(lg.rx + lg.dirX * d, 65, lg.rz + lg.dirZ * d, 165, 190, world);
          }
        }
        if (world.soldiers && typeof world.soldiers.damageInRadius === 'function') {
          for (let d = 0; d <= lg.beamMaxDist; d += 140) {
            world.soldiers.damageInRadius(lg.rx + lg.dirX * d, 2, lg.rz + lg.dirZ * d, 155, 9999, world, 18);
          }
        }
        if (world.junior && typeof world.junior.applyBeamSegment === 'function') {
          world.junior.applyBeamSegment(
            lg.rx, lg.ry, lg.rz,
            lg.rx + lg.dirX * lg.beamMaxDist, 36, lg.rz + lg.dirZ * lg.beamMaxDist,
            148, 9999, lg.dirX, lg.dirZ, world
          );
        }

        if (world.vfx) {
          for (let r = 0; r < 4; r++) {
            const isWhite = r % 2 === 1;
            world.vfx.spawnShockwave(
              lg.rx + lg.dirX * (r * 24),
              Math.max(18, lg.ry - r * 14),
              lg.rz + lg.dirZ * (r * 24),
              190 + r * 65,
              isWhite ? 1.0 : 0.96,
              isWhite ? 0.92 : 0.12,
              isWhite ? 0.92 : 0.16,
              0.38 + r * 0.06
            );
          }
          const rightX = Math.cos(lg.yaw);
          const rightZ = -Math.sin(lg.yaw);
          for (let p = 0; p < 40; p++) {
            const ang = (p / 40) * Math.PI * 2 + Math.random() * 0.25;
            const distAlong = 20 + ((p % 10) / 10) * 520;
            const radSpd = 190 + Math.random() * 260;
            const fwdSpd = 320 + Math.random() * 480;
            const isWhite = p % 4 === 0;
            world.vfx.spawnParticle({
              x: lg.rx + lg.dirX * distAlong + rightX * Math.cos(ang) * 18,
              y: lg.ry + Math.sin(ang) * 18,
              z: lg.rz + lg.dirZ * distAlong + rightZ * Math.cos(ang) * 18,
              vx: lg.dirX * fwdSpd + rightX * Math.cos(ang) * radSpd,
              vy: Math.sin(ang) * radSpd,
              vz: lg.dirZ * fwdSpd + rightZ * Math.cos(ang) * radSpd,
              gravity: 0,
              size: isWhite ? 8.5 : 10.5,
              endSize: 1.0,
              r: isWhite ? 1.0 : 0.98,
              g: isWhite ? 0.94 : 0.12,
              b: isWhite ? 0.94 : 0.18,
              a: 0.96,
              emissive: 1.0,
              life: 0.34 + Math.random() * 0.22,
              drag: 0.94
            });
          }
          for (let s = 0; s < 10; s++) {
            const d = 120 + (s / 9) * (1800 - 120);
            const isBright = s % 2 === 0;
            world.vfx.spawnShockwave(
              lg.rx + lg.dirX * d,
              Math.max(24, lg.ry * (1 - s * 0.04)),
              lg.rz + lg.dirZ * d,
              145 + s * 16,
              isBright ? 1.0 : 0.95,
              isBright ? 0.36 : 0.08,
              isBright ? 0.38 : 0.14,
              0.42
            );
          }
        }
      }

      if (lg.elapsed >= lg.duration) {
        kaiju.activeLonginus = null;
      }
    },
    render3D(renderer, kaiju, time, { pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge }) {
      const lg = kaiju.activeLonginus;
      if (!lg) return;
      const t = lg.elapsed;

      const rightX = Math.cos(kaiju.yaw);
      const rightZ = -Math.sin(kaiju.yaw);
      const fwdX = Math.sin(kaiju.yaw);
      const fwdZ = Math.cos(kaiju.yaw);
      const hand = kaiju.spearHandPos || {
        x: kaiju.x + rightX * 34 + fwdX * 18,
        y: (kaiju.y || 0) + 122,
        z: kaiju.z + rightZ * 34 + fwdZ * 18
      };

      const drawSeg = (ax, ay, az, bx, by, bz, rad, r, g, b, emissive, glowRad, glowA) => {
        const dx = bx - ax, dy = by - ay, dz = bz - az;
        const len = Math.hypot(dx, dy, dz) || 0.001;
        const sYaw = Math.atan2(dx, dz);
        const sPitch = Math.atan2(Math.hypot(dx, dz), dy);
        const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
        pushSolidCyl(mx, my, mz, sYaw, sPitch, 0, rad, len * 1.06, rad, r, g, b, 1.0, emissive);
        if (glowRad > 0 && glowA > 0) {
          pushGlowCyl(mx, my, mz, sYaw, sPitch, 0, glowRad, len * 1.06, glowRad, 1.0, 0.14, 0.18, glowA, 2.0);
        }
      };

      const buildBasis = (dx, dy, dz) => {
        const len = Math.hypot(dx, dy, dz) || 1;
        const fx = dx / len, fy = dy / len, fz = dz / len;
        let rx = fz, ry = 0, rz = -fx;
        const rLen = Math.hypot(rx, rz);
        if (rLen < 0.001) { rx = 1; ry = 0; rz = 0; }
        else { rx /= rLen; rz /= rLen; }
        const ux = fy * rz - fz * ry;
        const uy = fz * rx - fx * rz;
        const uz = fx * ry - fy * rx;
        return { fx, fy, fz, rx, ry, rz, ux, uy, uz };
      };

      const drawLonginusSpear = (cx, cy, cz, dirX, dirY, dirZ, length, scaleR, glowAlpha) => {
        const B = buildBasis(dirX, dirY, dirZ);
        const shaftStart = -0.50 * length;
        const forkAt = 0.12 * length;
        const tipAt = 0.54 * length;
        const braidSegs = 14;
        const helixR = 4.4 * scaleR;

        // Slender inner crimson core along the braided shaft
        const c0x = cx + B.fx * shaftStart, c0y = cy + B.fy * shaftStart, c0z = cz + B.fz * shaftStart;
        const c1x = cx + B.fx * forkAt, c1y = cy + B.fy * forkAt, c1z = cz + B.fz * forkAt;
        drawSeg(c0x, c0y, c0z, c1x, c1y, c1z, 2.2 * scaleR, 0.94, 0.08, 0.12, 1.4, 5.2 * scaleR, 0.36 * glowAlpha);

        // Twin double-helix braided shaft strands
        for (let h = 0; h < 2; h++) {
          const phaseOff = h * Math.PI;
          let px = 0, py = 0, pz = 0;
          for (let i = 0; i <= braidSegs; i++) {
            const u = i / braidSegs;
            const along = MathUtil.lerp(shaftStart, forkAt, u);
            const env = Math.min(1, u * 4.5) * (0.45 + 0.55 * (1 - u * 0.35));
            const rCur = helixR * env;
            const ang = u * Math.PI * 6.5 + phaseOff;
            const offR = Math.cos(ang) * rCur;
            const offU = Math.sin(ang) * rCur;
            const nx = cx + B.fx * along + B.rx * offR + B.ux * offU;
            const ny = cy + B.fy * along + B.ry * offR + B.uy * offU;
            const nz = cz + B.fz * along + B.rz * offR + B.uz * offU;
            if (i > 0) {
              const rad = (2.3 + 0.6 * u) * scaleR;
              drawSeg(px, py, pz, nx, ny, nz, rad, 0.94, 0.08, 0.12, 1.4, rad * 2.1, 0.34 * glowAlpha);
            }
            px = nx; py = ny; pz = nz;
          }
        }

        // Diverging twin bident prongs
        const prongSegs = 8;
        for (const side of [-1, 1]) {
          let px = c1x, py = c1y, pz = c1z;
          for (let i = 1; i <= prongSegs; i++) {
            const u = i / prongSegs;
            const along = MathUtil.lerp(forkAt, tipAt, u);
            // Smooth S-bow outward then converging slightly toward twin razor tines
            const spread = side * scaleR * (16.5 * Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.68) + 2.5 * u);
            const nx = cx + B.fx * along + B.rx * spread;
            const ny = cy + B.fy * along + B.ry * spread;
            const nz = cz + B.fz * along + B.rz * spread;
            const rad = (3.4 * (1 - u * 0.68) + 0.85) * scaleR;
            drawSeg(px, py, pz, nx, ny, nz, rad, 0.94, 0.08, 0.12, 1.4, rad * 2.3, 0.45 * glowAlpha);
            px = nx; py = ny; pz = nz;
          }
          pushGlowSph(px, py, pz, 5.5 * scaleR, 5.5 * scaleR, 5.5 * scaleR, 1.0, 0.25, 0.28, 0.85 * glowAlpha, 2.0);
        }
      };

      // Phase 1: 0 .. coilEnd — TWO spiraling red helices winding out of nothing around EVA-01's lifted right hand
      if (t < lg.coilEnd) {
        const coilU = Math.min(1, t / lg.coilEnd);
        const smoothU = coilU * coilU * (3 - 2 * coilU);
        const B = buildBasis(lg.dirX, 0.24, lg.dirZ);
        const curR = MathUtil.lerp(56, 5.2, smoothU);
        const halfSpan = MathUtil.lerp(22, 128, smoothU);
        const segs = 20;
        const spin = time * 11.5;

        pushGlowSph(hand.x, hand.y, hand.z, 10 + 14 * smoothU, 10 + 14 * smoothU, 10 + 14 * smoothU, 1.0, 0.16, 0.22, 0.68 * smoothU, 2.0);

        for (let h = 0; h < 2; h++) {
          const phaseOff = h * Math.PI;
          let px = 0, py = 0, pz = 0;
          for (let i = 0; i <= segs; i++) {
            const s = i / segs;
            const along = (s - 0.5) * 2 * halfSpan;
            const taper = Math.sin(s * Math.PI);
            const rCur = curR * (0.35 + 0.65 * taper);
            const ang = s * Math.PI * 7.0 + spin + phaseOff;
            const offR = Math.cos(ang) * rCur;
            const offU = Math.sin(ang) * rCur;
            const nx = hand.x + B.fx * along + B.rx * offR + B.ux * offU;
            const ny = hand.y + B.fy * along + B.ry * offR + B.uy * offU;
            const nz = hand.z + B.fz * along + B.rz * offR + B.uz * offU;
            if (i > 0) {
              const rad = (1.6 + 1.8 * smoothU) * (0.45 + 0.55 * taper);
              drawSeg(px, py, pz, nx, ny, nz, rad, 0.94, 0.08, 0.12, 1.4, rad * 2.6, 0.62 * smoothU);
            }
            px = nx; py = ny; pz = nz;
          }
        }
        return;
      }

      // Phase 2: coilEnd .. releaseAt — Solidified Spear anchored in EVA-01's wound-back right hand, tilting into throw
      if (t < lg.releaseAt) {
        let elev = 0.24;
        let pullShift = 10;
        if (t < lg.windupEnd) {
          const wU = (t - lg.coilEnd) / Math.max(0.01, lg.windupEnd - lg.coilEnd);
          const s = wU * wU * (3 - 2 * wU);
          elev = MathUtil.lerp(0.24, 0.56, s);
          pullShift = MathUtil.lerp(10, -8, s);
        } else {
          const thU = (t - lg.windupEnd) / Math.max(0.01, lg.releaseAt - lg.windupEnd);
          const snap = thU * thU;
          elev = MathUtil.lerp(0.56, -0.05, snap);
          pullShift = MathUtil.lerp(-8, 22, snap);
        }
        const cx = hand.x + lg.dirX * pullShift;
        const cy = hand.y + elev * 10;
        const cz = hand.z + lg.dirZ * pullShift;
        drawLonginusSpear(cx, cy, cz, lg.dirX, elev, lg.dirZ, 265, 1.0, 1.0);
        pushGlowSph(hand.x, hand.y, hand.z, 20, 20, 20, 1.0, 0.22, 0.24, 0.65, 2.0);
        return;
      }

      // Phase 3: releaseAt .. duration — Hypersonic Spear streak, blinding red/white lance-beam, AT shockwave rings & helical wake
      const flyT = t - lg.releaseAt;
      const flyDur = Math.max(0.01, lg.duration - lg.releaseAt);
      const uFly = Math.min(1, flyT / 0.16);
      const fadeOut = Math.max(0, 1 - flyT / flyDur);
      const maxD = lg.beamMaxDist || 4200;
      const d = Math.min(maxD, uFly * maxD);
      const rx = lg.rx ?? lg.sx;
      const ry = lg.ry ?? lg.sy;
      const rz = lg.rz ?? lg.sz;
      const sx = rx + lg.dirX * d;
      const sy = Math.max(24, ry - (d / maxD) * 70);
      const sz = rz + lg.dirZ * d;

      if (flyT < 0.24) {
        drawLonginusSpear(sx, sy, sz, lg.dirX, -0.02, lg.dirZ, 265, 1.15, 1.0);
      }

      const bdx = sx - rx, bdy = sy - ry, bdz = sz - rz;
      const trailLen = Math.hypot(bdx, bdy, bdz) || 1;
      const bYaw = Math.atan2(bdx, bdz);
      const bPitch = Math.atan2(Math.hypot(bdx, bdz), bdy);
      const mx = (rx + sx) * 0.5, my = (ry + sy) * 0.5, mz = (rz + sz) * 0.5;

      const outerR = MathUtil.lerp(22, 6, Math.min(1, flyT / flyDur));
      const innerR = outerR * 0.44;
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, outerR, trailLen, outerR, 0.98, 0.10, 0.16, 0.72 * fadeOut, 2.0);
      pushGlowCyl(mx, my, mz, bYaw, bPitch, 0, innerR, trailLen, innerR, 1.0, 0.92, 0.92, 0.96 * fadeOut, 2.0);
      if (flyT < 0.18) {
        const coreF = 1 - flyT / 0.18;
        pushSolidCyl(mx, my, mz, bYaw, bPitch, 0, innerR * 0.55, trailLen, innerR * 0.55, 1.0, 0.96, 0.96, coreF, 2.0);
        pushGlowSph(rx, ry, rz, 68 * coreF + 24, 68 * coreF + 24, 68 * coreF + 24, 1.0, 0.34, 0.36, 0.86 * coreF, 2.0);
      }

      // Concentric red AT-Field shockwave rings perpendicular to travel direction
      const ux = bdx / trailLen, uy = bdy / trailLen, uz = bdz / trailLen;
      const ringCount = 8;
      for (let k = 0; k < ringCount; k++) {
        const rd = 85 + k * Math.min(260, trailLen / (ringCount + 0.5));
        if (rd > trailLen) break;
        const kx = rx + ux * rd, ky = ry + uy * rd, kz = rz + uz * rd;
        const ringR = (34 + k * 12) * (0.8 + 0.5 * (1 - fadeOut));
        pushGlowCyl(kx, ky, kz, bYaw, bPitch, 0, ringR, 6.0, ringR, 1.0, 0.14, 0.18, 0.58 * fadeOut, 2.0);
        pushGlowCyl(kx, ky, kz, bYaw, bPitch, 0, ringR * 0.70, 3.0, ringR * 0.70, 1.0, 0.82, 0.82, 0.44 * fadeOut, 2.0);
      }

      // Gleaming helical wake twisting down the lance trajectory
      const B = buildBasis(ux, uy, uz);
      const wakeSegs = 18;
      const wakeLen = Math.min(trailLen, 1600);
      const wakeR = outerR * (1.25 + 0.5 * fadeOut);
      for (let h = 0; h < 2; h++) {
        const phaseOff = h * Math.PI + time * 14;
        let px = 0, py = 0, pz = 0;
        for (let i = 0; i <= wakeSegs; i++) {
          const s = i / wakeSegs;
          const distAlong = s * wakeLen;
          const ang = s * Math.PI * 8 + phaseOff;
          const rCur = wakeR * (0.35 + 0.65 * Math.sin(s * Math.PI));
          const offR = Math.cos(ang) * rCur;
          const offU = Math.sin(ang) * rCur;
          const nx = rx + ux * distAlong + B.rx * offR + B.ux * offU;
          const ny = ry + uy * distAlong + B.ry * offR + B.uy * offU;
          const nz = rz + uz * distAlong + B.rz * offR + B.uz * offU;
          if (i > 0) {
            const sdx = nx - px, sdy = ny - py, sdz = nz - pz;
            const sLen = Math.hypot(sdx, sdy, sdz) || 1;
            const wYaw = Math.atan2(sdx, sdz);
            const wPitch = Math.atan2(Math.hypot(sdx, sdz), sdy);
            pushGlowCyl((px + nx) * 0.5, (py + ny) * 0.5, (pz + nz) * 0.5, wYaw, wPitch, 0,
              3.2 * fadeOut + 1.0, sLen * 1.04, 3.2 * fadeOut + 1.0, 1.0, 0.22, 0.26, 0.68 * fadeOut, 2.0);
          }
          px = nx; py = ny; pz = nz;
        }
      }
    }
  });

  // --- Custom Beam Styles ---

  Abilities.registerBeamStyle('bioLaser', (renderer, kaiju, beam, time, ctx) => {
    const { isBloomBeam, gc, cc, pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph, pushSolidWedge } = ctx;
    const ability = beam.ability;
    if (ability.beamStyle === 'bioLaser' && isBloomBeam) {
      const origin = kaiju.budPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x, dy = beam.ey - origin.y, dz = beam.ez - origin.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return true;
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
      return true;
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
      return true;
    }

    // Godzilla Minus One: Razor-Focused Blinding Cherenkov Blue Heat Ray with Mach Shock Rings!
    return false;
  });

  Abilities.registerBeamStyle('minusOne', (renderer, kaiju, beam, time, ctx) => {
    const { gc, cc, pushGlowSph, pushGlowCyl, pushSolidCyl } = ctx;
    const ability = beam.ability;
    if (ability.beamStyle === 'minusOne') {
      const origin = kaiju.mouthPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x, dy = beam.ey - origin.y, dz = beam.ez - origin.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return true;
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
      return true;
    }

    return false;
  });

  Abilities.registerBeamStyle('shinLaser', (renderer, kaiju, beam, time, ctx) => {
    const { gc, cc, pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph } = ctx;
    const ability = beam.ability;
    if (ability.beamStyle === 'shinLaser') {
      const origin = kaiju.mouthPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x, dy = beam.ey - origin.y, dz = beam.ez - origin.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return true;
      const horiz = Math.hypot(dx, dz);
      const bYaw = Math.atan2(dx, dz);
      const bPitch = Math.atan2(horiz, dy);
      const stage = beam.shinStage || 'laser';

      if (stage === 'smoke') {
        // Thick belching smoke cone with ember glow deep in throat
        pushGlowSph(origin.x, origin.y, origin.z, 12, 12, 12, 1.0, 0.38, 0.08, 0.65, 2.0);
        return true;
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
        return true;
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
      return true;
    }

    return false;
  });

  Abilities.registerBeamStyle('showaVapor', (renderer, kaiju, beam, time, ctx) => {
    const { gc, cc, pushGlowSph, pushGlowCyl } = ctx;
    const ability = beam.ability;
    if (ability.beamStyle === 'showaVapor') {
      // Classic 1960s/70s Showa compressed-air / misty white-pale-blue radioactive vapor ray
      const dx = beam.ex - beam.sx;
      const dy = beam.ey - beam.sy;
      const dz = beam.ez - beam.sz;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return true;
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
      return true;
    }

    return false;
  });

  Abilities.registerBeamStyle('sonic', (renderer, kaiju, beam, time, ctx) => {
    const { gc, cc, pushGlowSph, pushGlowCyl } = ctx;
    const ability = beam.ability;
    if (ability.beamStyle === 'sonic') {
      // Expanding supersonic pressure wave rings & Mach compression cone rushing from Rodan's beak
      const origin = kaiju.mouthPos || { x: beam.sx, y: beam.sy, z: beam.sz };
      const dx = beam.ex - origin.x, dy = beam.ey - origin.y, dz = beam.ez - origin.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return true;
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
      return true;
    }

    return false;
  });

  Abilities.registerBeamStyle('laser', (renderer, kaiju, beam, time, ctx) => {
    const { gc, cc, pushGlowSph, pushGlowCyl, pushSolidCyl, pushSolidSph } = ctx;
    const ability = beam.ability;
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
      return true;
    }

    return false;
  });

  Abilities.registerBeamStyle('auroraCorona', (renderer, kaiju, beam, time, ctx) => {
    const { gc, cc, pushGlowSph, pushGlowCyl } = ctx;
    const ability = beam.ability;
    if (ability.beamStyle === 'auroraCorona') {
      // SpaceGodzilla: Shimmering, undulating Aurora Borealis Corona Beam curtains & prismatic ribbons!
      const dx = beam.ex - beam.sx;
      const dy = beam.ey - beam.sy;
      const dz = beam.ez - beam.sz;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return true;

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
      return true;
    }

    return false;
  });

  Abilities.registerBeamStyle('lightning', (renderer, kaiju, beam, time, ctx) => {
    const { gc, cc, pushGlowSph, pushGlowCyl } = ctx;
    const ability = beam.ability;
    if (kaiju.mouthPos || kaiju.mouthPositions || kaiju.hornPos) {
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
      return true;
    }
    return false;
  });
})();
