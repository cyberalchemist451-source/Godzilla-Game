window.Kaiju3D = window.Kaiju3D || {};

/**
 * Godzilla Minus One (2023) — Movie-faithful scarred charcoal-obsidian predator with massive
 * thunder-thighs, jagged asymmetric ice-shard coral dorsal fins that mechanically extend
 * outward like hydraulic pistons from tail tip to neck during his slower vacuum-inhale windup,
 * unleashing a blinding Cherenkov Heat Ray that detonates in a colossal nuclear mushroom
 * explosion at the point of impact.
 */
(function () {
  const S = 1.98;   // Wider, thicker-bodied 2023 Minus One horizontal bulk
  const V = 1.06;   // Squatter, lower-slung predator stance compared to standard Godzilla
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  // 2023 Minus One scarred charcoal-basalt hide & jagged slate armor
  const HIDE_R = 0.135, HIDE_G = 0.148, HIDE_B = 0.142;
  const DARK_R = 0.095, DARK_G = 0.105, DARK_B = 0.102;
  const SCUTE_R = 0.180, SCUTE_G = 0.192, SCUTE_B = 0.184;

  // Compute hydraulic piston extrusion (sequential tail->neck pop-out during buildup,
  // then ALL spikes slam back down into his back simultaneously the instant he fires!)
  function calcPistonState(orderFrac, beamRatio, beamFiring, fireElapsed, beamRecovering, roarAmt, time) {
    if (beamFiring) {
      // Simultaneous forceful 0.13s hydraulic slam-down of EVERY spike back into his back upon firing!
      const slamU = Math.max(0, Math.min(1, (fireElapsed >= 0 ? fireElapsed : 0) / 0.13));
      const ext = Math.pow(1 - slamU, 2.2);
      const vib = 0.04 * Math.sin((time || 0) * 32 - orderFrac * 12);
      const postGlow = Math.max(0.42, 1.0 - Math.min(1, Math.max(0, fireElapsed) / 2.2) * 0.45);
      return { ext, glow: Math.max(0, Math.min(1, postGlow + vib)) };
    }
    if (beamRecovering && beamRatio > 0.005) {
      // Spikes remain retracted flush inside his back while Cherenkov glow cools down
      return { ext: 0, glow: beamRatio * 0.65 };
    }
    if (beamRatio > 0.005) {
      // Slow 2x sequential tail-to-neck mechanical hydraulic pop-out over 3.10s inhale buildup
      const triggerAt = orderFrac * 0.90;
      const u = Math.max(0, Math.min(1, (beamRatio - triggerAt) / 0.055));
      const smooth = u * u * (3 - 2 * u);
      const clickBounce = u > 0.65 && u < 1.0 ? Math.sin(((u - 0.65) / 0.35) * Math.PI) * 0.14 : 0;
      const ext = Math.min(1.12, smooth + clickBounce);
      const glow = Math.min(1.0, smooth * 1.15);
      return { ext, glow };
    }
    return { ext: 0, glow: roarAmt * 0.22 };
  }

  // Compact, sharp 2023 Minus One jagged coral dorsal plate with hydraulic piston shaft base
  function drawMinusOneFin(renderer, x, y, z, nx, ny, nz, yaw, pitch, roll, size, ext, glow) {
    const extDist = ext * size * 0.56;
    const px = x + nx * extDist;
    const py = y + ny * extDist;
    const pz = z + nz * extDist;

    const isLit = glow > 0.06;
    const r = isLit ? 0.16 + glow * 0.24 : 0.24;
    const g = isLit ? 0.44 + glow * 0.50 : 0.26;
    const b = isLit ? 0.62 + glow * 0.38 : 0.27;
    const em = glow > 0.05 ? Math.min(1, glow * 1.08) : 0;

    // Visible glowing hydraulic bony piston root stem when extruded outward!
    if (ext > 0.06 && size > 8) {
      const mx = (x + px) * 0.5;
      const my = (y + py) * 0.5;
      const mz = (z + pz) * 0.5;
      const stemLen = Math.max(3, extDist * 1.25);
      const sYaw = Math.atan2(nx, nz);
      const sPitch = Math.atan2(Math.hypot(nx, nz), ny);
      renderer.pushCylinder(
        mx, my, mz, sYaw, sPitch, 0,
        size * 0.14, stemLen, size * 0.24,
        0.16 + glow * 0.35, 0.56 + glow * 0.40, 0.78 + glow * 0.22, 1, Math.min(1, glow * 0.95)
      );
    }

    // Compact jagged coral-shard outer fin
    renderer.pushTohoFin(px, py, pz, yaw, pitch, roll, size * 0.20, size * 1.04, size * 0.68, r, g, b, 1, em);

    // Blinding white-cyan Cherenkov inner crystal ridge
    if (glow > 0.12) {
      renderer.pushTohoFin(px + nx * 1.0, py + ny * 1.0 + 1.2, pz + nz * 1.0, yaw, pitch, roll,
        size * 0.10, size * 0.84, size * 0.42, 0.84, 0.98, 1.0, 1, 1.0);
    } else if (size > 16) {
      // Pale weathered bone-white jagged coral tips (classic 2023 silhouette)
      renderer.pushTohoFin(px, py + 1.2, pz, yaw, pitch, roll,
        size * 0.11, size * 0.90, size * 0.44, 0.40, 0.42, 0.41, 1, 0);
    }
  }

  function computeArmPose(kaiju, side, roarAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, breathIn) {
    let lungeAmt = -side * stride * 0.22 * walkInt + sprintInt * 0.16 + breathIn * 0.04;
    let raiseAmt = roarAmt * 9.5 + Math.abs(stride) * 1.2 * walkInt + beamInhale * 6.4 + beamBrace * 3.2 + sprintInt * 1.6 + breathIn * 1.4;
    let swingYaw = side * (0.55 * roarAmt + beamInhale * 0.52 + beamBrace * 0.94 - sprintInt * 0.12 + breathIn * 0.04);
    if (beamInhale > 0 || beamBrace > 0) {
      lungeAmt += beamBrace * 0.18 - beamInhale * 0.36;
    }
    if (kaiju.clawTimer > 0 && kaiju.clawSide === side) {
      const dur = kaiju.clawDuration || 0.44;
      const progress = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / dur));
      const split = kaiju.def.abilities.melee?.windUpRatio ?? 0.36;
      if (progress < split) {
        const ease = Math.sin((progress / split) * Math.PI * 0.5);
        lungeAmt = -0.82 * ease;
        raiseAmt += 10.5 * ease;
        swingYaw += side * 0.48 * ease;
      } else {
        const t = (progress - split) / (1 - split);
        if (t < 0.28) {
          const k = t / 0.28;
          lungeAmt = -0.82 + 2.17 * k;
          raiseAmt += 10.5 - 15.5 * k;
          swingYaw += side * (0.48 - 1.05 * k);
        } else {
          const k = (t - 0.28) / 0.72;
          lungeAmt = 1.35 * (1 - k);
          raiseAmt += -5.0 * (1 - k);
          swingYaw += -side * 0.57 * (1 - k);
        }
      }
    } else if (roarAmt > 0) {
      lungeAmt = 0.25 * roarAmt;
    }
    return { lungeAmt, raiseAmt, swingYaw };
  }

  function drawArm(renderer, shoulderX, shoulderY, shoulderZ, bodyYaw, side, pose) {
    const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
    const rightX = cosY, rightZ = -sinY;
    const { lungeAmt, raiseAmt, swingYaw } = pose;

    renderer.pushSphere(shoulderX, shoulderY, shoulderZ, 9.6 * S, 9.8 * S, 10.2 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw);

    const armDirYaw = bodyYaw + swingYaw;
    const aSin = Math.sin(armDirYaw), aCos = Math.cos(armDirYaw);
    const aRightX = aCos, aRightZ = -aSin;

    const elbowX = shoulderX + rightX * (side * 1.6 * S) + aSin * ((3.8 + lungeAmt * 5.2) * S);
    const elbowY = shoulderY - (5.8 - raiseAmt * 0.50) * S;
    const elbowZ = shoulderZ + rightZ * (side * 1.6 * S) + aCos * ((3.8 + lungeAmt * 5.2) * S);
    renderer.pushSphere((shoulderX + elbowX) * 0.5, (shoulderY + elbowY) * 0.5, (shoulderZ + elbowZ) * 0.5,
      8.0 * S, 9.8 * S, 8.8 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, armDirYaw);

    const handX = elbowX - aRightX * (side * 1.1 * S) + aSin * ((7.4 + lungeAmt * 11.4) * S);
    const handY = elbowY - (1.0 - raiseAmt * 0.45) * S;
    const handZ = elbowZ - aRightZ * (side * 1.1 * S) + aCos * ((7.4 + lungeAmt * 11.4) * S);
    const forearmYaw = armDirYaw - side * 0.16;

    renderer.pushSphere(elbowX, elbowY, elbowZ, 7.4 * S, 7.4 * S, 7.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, forearmYaw);
    renderer.pushSphere((elbowX + handX) * 0.5, (elbowY + handY) * 0.5, (elbowZ + handZ) * 0.5,
      6.8 * S, 6.6 * S, 10.8 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, forearmYaw);
    renderer.pushSphere(handX, handY, handZ, 5.8 * S, 5.2 * S, 6.4 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, forearmYaw);

    const fSin = Math.sin(forearmYaw), fCos = Math.cos(forearmYaw);
    const fRightX = fCos, fRightZ = -fSin;
    for (let c = -1.5; c <= 1.5; c += 1) {
      const spreadYaw = forearmYaw + c * 0.14;
      const kx = handX + fSin * (2.4 * S) + fRightX * (c * 1.44 * S);
      const kz = handZ + fCos * (2.4 * S) + fRightZ * (c * 1.44 * S);
      renderer.pushSphere(kx, handY - 0.25 * S, kz, 1.95 * S, 1.85 * S, 2.4 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, spreadYaw);
      renderer.pushClaw(kx + fSin * (0.8 * S), handY - 0.25 * SY, kz + fCos * (0.8 * S),
        spreadYaw, 1.72, 0, 1.08 * S, 3.0 * S, 1.08 * S, 0.72, 0.73, 0.67, 1, 0);
    }
  }

  function drawHeavyLeg(renderer, kaiju, side, legStride, swingFrac, hipShiftX, hipShiftZ, hipDropY, walkYaw) {
    const sinY = Math.sin(walkYaw), cosY = Math.cos(walkYaw);
    const rightX = cosY, rightZ = -sinY;
    const baseY = kaiju.y;

    const swingArc = Math.sin(swingFrac * Math.PI * 0.5);
    const liftY = swingFrac * 6.4 * S;
    const toePitch = -swingArc * 0.18;
    const thighPitch = -legStride * 0.24;
    const outYaw = walkYaw + side * 0.09;

    // Massive 2023 Minus One thunder-thighs and heavy lower-gravity pillar stance
    const hipX = kaiju.x + hipShiftX * 0.85 + rightX * (side * 12.2 * S) - sinY * (1.2 * S);
    const hipZ = kaiju.z + hipShiftZ * 0.85 + rightZ * (side * 12.2 * S) - cosY * (1.2 * S);

    const thighX = hipX + sinY * ((legStride * 4.2 + swingArc * 0.7 + 0.8) * S);
    const thighY = baseY + 21.8 * SY + hipDropY * 0.65 + liftY * 0.30;
    const thighZ = hipZ + cosY * ((legStride * 4.2 + swingArc * 0.7 + 0.8) * S);
    renderer.pushHiSphere(thighX, thighY, thighZ, 16.0 * S, 25.8 * SY, 22.2 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw, thighPitch, 0);

    const kneeX = hipX + sinY * ((legStride * 7.0 + swingArc * 2.1 + 3.8) * S);
    const kneeY = baseY + 13.4 * SY + hipDropY * 0.35 + liftY * 0.82;
    const kneeZ = hipZ + cosY * ((legStride * 7.0 + swingArc * 2.1 + 3.8) * S);
    renderer.pushHiSphere(kneeX, kneeY, kneeZ, 13.0 * S, 15.2 * SY, 15.8 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw);

    const calfX = hipX + sinY * ((legStride * 7.0 - swingArc * 0.8 + 3.2) * S);
    const calfY = baseY + 6.4 * SY + liftY * 0.90;
    const calfZ = hipZ + cosY * ((legStride * 7.0 - swingArc * 0.8 + 3.2) * S);
    renderer.pushHiSphere(calfX, calfY, calfZ, 12.8 * S, 15.2 * SY, 15.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw, toePitch * 0.4, 0);

    const footX = hipX + sinY * ((legStride * 7.6 - swingArc * 0.5 + 4.4) * S);
    const footY = baseY + 2.5 * SY + liftY;
    const footZ = hipZ + cosY * ((legStride * 7.6 - swingArc * 0.5 + 4.4) * S);
    renderer.pushSphere(footX, footY, footZ, 13.4 * S, 9.0 * SY, 17.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, toePitch, 0);
    renderer.pushSphere(footX + sinY * (3.6 * S), baseY + 1.75 * SY + liftY * 0.94, footZ + cosY * (3.6 * S),
      12.8 * S, 7.5 * SY, 12.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, toePitch, 0);

    for (let toe = -1.5; toe <= 1.5; toe += 1) {
      const toeYaw = outYaw + toe * 0.21;
      const tSin = Math.sin(toeYaw), tCos = Math.cos(toeYaw);
      const tx = footX + sinY * (6.4 * S) + rightX * (toe * 2.75 * S);
      const tz = footZ + cosY * (6.4 * S) + rightZ * (toe * 2.75 * S);
      const toeLift = liftY * 0.88 - swingArc * 1.1 * S;
      renderer.pushSphere(tx, baseY + 1.4 * SY + toeLift, tz, 4.2 * S, 4.2 * SY, 6.8 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, toeYaw, toePitch, 0);
      renderer.pushClaw(tx + tSin * (2.8 * S), baseY + 1.4 * SY + toeLift, tz + tCos * (2.8 * S),
        toeYaw, 1.54 + toePitch, 0, 1.85 * S, 4.3 * S, 1.85 * S, 0.74, 0.74, 0.68, 1, 0);
    }
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'minusone',
    name: 'Godzilla Minus One',
    title: '2023 Nuclear Nightmare',
    description: 'Scarred 2023 colossus with hydraulic piston dorsal plates and a deep vacuum-inhale windup that fires a blinding Cherenkov Heat Ray, detonating in a massive nuclear mushroom explosion on impact.',
    capabilities: {
      canFly: false,
      maxAltitude: 0,
      ascendSpeed: 0,
      flySpeedMultiplier: 1
    },
    stats: {
      speed: 58,
      sprintSpeedMultiplier: 1.72,
      sprintCadenceMultiplier: 1.52,
      sprintStompDpsMultiplier: 3.5,
      ramImpactDamage: 200,
      ramImpactCooldown: 0.34,
      ramShake: 7.2,
      walkCadence: 2.75,
      radius: 60,
      height: 150,
      mouthHeight: 112,
      sweepHeight: 35,
      meleeHeight: 78,
      maxEnergy: 200,
      energyRegen: 15,
      stompDps: 120,
      footstepShake: 4.4,
      footstepShakeDuration: 0.25,
      tailSegments: 16,
      tailSegmentLength: 15.8,
      tailBaseY: 35.5,
      cameraDistanceY: 455,
      cameraDistanceZ: 405,
      cameraTargetY: 56
    },
    theme: {
      primaryColor: '#1f2937',
      accentColor: '#38e8ff'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'minusOne',
        nuclearImpact: true,
        impactExplosionRadius: 310,
        impactExplosionDamage: 460,
        key: 'B',
        id: 'minus-one-heat-ray',
        name: 'Nuclear Heat Ray',
        description: 'Extend jagged dorsal plates like hydraulic pistons while inhaling violently, then unleash a blinding Heat Ray that detonates in a colossal nuclear explosion at the point of impact.',
        cooldown: 1.6,
        energyCost: 18,
        energyDrain: 18,
        chargeDuration: 3.10,
        fireDuration: 2.35,
        range: 960,
        beamRadius: 24,
        dps: 440,
        coreRgb: [0.95, 0.99, 1.0],
        glowRgb: [0.16, 0.84, 1.0]
      },
      sweep: {
        kind: 'sweep',
        spinSweep: true,
        key: 'T',
        id: 'tail-swipe-2023',
        name: 'Crushing Tail Whip',
        description: 'Pivot low and whip the massive spiked tail 360° to demolish surrounding city blocks.',
        cooldown: 2.0,
        energyCost: 18,
        animDuration: 1.42,
        arcRadians: Math.PI * 1.48,
        range: 278,
        verticalReach: 112,
        damage: 180,
        shake: 12.0,
        glowRgb: [0.28, 0.88, 1.0]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'claw-rend-2023',
        name: 'Savage Claw Rend',
        description: 'Alternate heavy predator claw slams that rip straight through structures ahead.',
        cooldown: 0.75,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.36,
        arcRadians: 1.42,
        range: 200,
        verticalReach: 118,
        damage: 175,
        lungeSpeed: 98,
        clawMarks: 3,
        shake: 7.0,
        glowRgb: [0.35, 0.86, 1.0]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'minus-one-roar',
        name: 'Apocalyptic Roar',
        description: 'Throw back the scarred jaws and let loose a deafening 2023 Minus One roar.',
        cooldown: 2.8,
        energyCost: 0,
        animDuration: 2.25,
        shake: 5.8
      }
    },

    render3D(renderer, kaiju, time) {
      // Self-blast burns, raw wounds & regenerating keloid scars (heals slowly via G-cells!)
      const dmg = Math.max(0, Math.min(1, kaiju.blastDamage || 0));
      const rawWound = Math.max(0, Math.min(1, (dmg - 0.24) / 0.76));
      const scarAmt = Math.min(1, dmg * 1.38);
      const woundPulse = 0.5 + 0.5 * Math.sin(time * 6.5);
      const scMul = 1 - scarAmt * 0.26;
      const bHR = HIDE_R * scMul, bHG = HIDE_G * scMul, bHB = HIDE_B * scMul;

      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const fireElapsed = (beamFiring && kaiju.activeBeam)
        ? Math.max(0, kaiju.activeBeam.elapsed - kaiju.activeBeam.chargeDuration)
        : -1;
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const isCharging = beamRatio > 0.005 && !beamFiring && !beamRecovering;

      // Deep inhale gathers slowly over the full 1.55s piston charge windup, peaking right before firing!
      const beamInhale = isCharging ? Math.sin(Math.min(1, beamRatio / 0.92) * Math.PI * 0.85) : 0;
      const beamBraceRaw = beamFiring
        ? 1.0
        : beamRecovering
          ? beamRatio
          : (beamRatio > 0.84 ? Math.min(1, (beamRatio - 0.84) / 0.15) : 0);
      const beamBrace = beamBraceRaw * beamBraceRaw * (3 - 2 * beamBraceRaw);
      const mouthCharge = beamFiring
        ? 1.0
        : beamRecovering
          ? Math.max(0, (beamRatio - 0.12) / 0.88)
          : (beamRatio > 0.40 ? Math.min(1, (beamRatio - 0.40) / 0.56) : 0);

      const walkInt = kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const spinYaw = kaiju.tailSpinActive ? (kaiju.tailSpinOffset || 0) : 0;
      const spinProg = (kaiju.tailSpinActive && kaiju.tailWhipTimer > 0)
        ? 1 - kaiju.tailWhipTimer / (kaiju.tailWhipDuration || 1.42)
        : 0;
      const spinAmt = spinProg > 0 ? Math.sin(spinProg * Math.PI) : 0;

      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - beamBrace - beamInhale - roarAmt - spinAmt - (kaiju.clawTimer > 0 ? 0.85 : 0));
      const breathWave = Math.sin(time * 1.65) * 0.82 + Math.sin(time * 3.3 - 0.7) * 0.18;
      const breathIn = (breathWave * 0.5 + 0.5) * idleBlend;
      const chestInhale = breathIn + beamInhale * 2.1;
      const breathRise = chestInhale * 1.35 * SY;
      const chestExpand = 1 + chestInhale * 0.052;

      const lateralSway = -stride * 4.4 * S * (1 - beamBrace * 0.55 - spinAmt * 0.65);
      const strikeSettle = Math.pow(Math.abs(rawStride), 1.6);
      const verticalHeave = (((1 - strikeSettle * 2.0) * 2.1 - 0.3) * walkInt - beamBrace * 2.6 - sprintInt * 1.6 - spinAmt * 2.6) * S;
      const walkRoll = stride * 0.056 * (1 - beamBrace * 0.4) - (kaiju.tailSide || 1) * spinAmt * 0.07;
      const walkPitch = strikeSettle * 0.042 * walkInt + sprintInt * 0.26 - beamInhale * 0.14 + beamBrace * 0.18 + spinAmt * 0.12 - breathIn * 0.025;
      const walkTwist = -stride * 0.085 * (1 - beamBrace * 0.5);

      const leftPose = computeArmPose(kaiju, -1, roarAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, breathIn);
      const rightPose = computeArmPose(kaiju, 1, roarAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, breathIn);
      const activeArmLunge = kaiju.clawTimer > 0
        ? (kaiju.clawSide === -1 ? leftPose.lungeAmt : rightPose.lungeAmt) * (-kaiju.clawSide * 0.24)
        : 0;
      const visualYaw = kaiju.yaw + spinYaw;
      const bodyYaw = visualYaw + activeArmLunge + walkTwist;

      const kSin = Math.sin(visualYaw), kCos = Math.cos(visualYaw);
      const kRightX = kCos, kRightZ = -kSin;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 52 * S, 0.3, 52 * S, 0.03, 0.04, 0.06, 0.45, 0);

      // 1. Long muscular whip-like tail with hydraulic piston jagged dorsal fins extending sequentially from tip!
      const tailLen = kaiju.tail.length;
      const tailBaseY = kaiju.def.stats.tailBaseY ?? 39.5;
      for (let i = tailLen - 1; i >= 0; i--) {
        const seg = kaiju.tail[i];
        const prev = i === 0 ? { x: bodyX, y: baseY + tailBaseY, z: bodyZ } : kaiju.tail[i - 1];
        const t = i / tailLen;
        const r = 19.0 * S * (1 - t * 0.80);
        const segYaw = Math.atan2(prev.x - seg.x, prev.z - seg.z);
        const segLenZ = Math.max(r * 2.1, 21.0 * S);

        if (i < 5) {
          renderer.pushHiSphere(seg.x, seg.y, seg.z, r * 1.34, r * 1.28, segLenZ, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, segYaw);
        } else {
          renderer.pushSphere(seg.x, seg.y, seg.z, r * 1.34, r * 1.28, segLenZ, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, segYaw);
        }

        if (i < tailLen - 1) {
          const tailOrder = (1 - t) * 0.48;
          const ps = calcPistonState(tailOrder, beamRatio, beamFiring, fireElapsed, beamRecovering, roarAmt, time);
          const finSize = 11.8 * S * (1 - t * 0.72);
          const tSin = Math.sin(segYaw), tCos = Math.cos(segYaw);
          drawMinusOneFin(
            renderer, seg.x, seg.y + r * 0.44, seg.z,
            -tSin * 0.28, 0.96, -tCos * 0.28,
            segYaw, -0.34, 0, finSize, ps.ext, ps.glow
          );
        }
      }

      // 2. Massive Minus One Thunder-Thighs & Pillar Legs
      const leftSwingFrac = Math.pow(Math.max(0, swingVel), 0.78) * walkInt;
      const rightSwingFrac = Math.pow(Math.max(0, -swingVel), 0.78) * walkInt;
      drawHeavyLeg(renderer, kaiju, -1, stride, leftSwingFrac, kRightX * lateralSway, kRightZ * lateralSway, verticalHeave, visualYaw + walkTwist * 0.22);
      drawHeavyLeg(renderer, kaiju, 1, -stride, rightSwingFrac, kRightX * lateralSway, kRightZ * lateralSway, verticalHeave, visualYaw + walkTwist * 0.22);

      // 3. Heavy scarred charcoal-basalt torso (expands dramatically during inhale!)
      renderer.pushHiSphere(bodyX - sinY * (2.0 * S), baseY + 21.8 * SY, bodyZ - cosY * (2.0 * S), 29.0 * S, 31.5 * SY, 33.8 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.55);
      renderer.pushHiSphere(bodyX - sinY * (0.4 * S), baseY + 28.8 * SY + breathRise * 0.35, bodyZ - cosY * (0.4 * S), 28.8 * S * (1 + chestInhale * 0.025), 30.8 * SY, 32.2 * S * (1 + chestInhale * 0.032), HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.80);
      renderer.pushHiSphere(bodyX + sinY * (1.8 * S), baseY + 35.8 * SY + breathRise * 0.72, bodyZ + cosY * (1.8 * S), 25.4 * S * chestExpand, 29.2 * SY * (1 + chestInhale * 0.02), 29.0 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + sinY * (4.8 * S) + rightX * (walkRoll * 14 * S), baseY + 44.8 * SY + breathRise, bodyZ + cosY * (4.8 * S) + rightZ * (walkRoll * 14 * S), 22.4 * S * chestExpand, 22.8 * SY * (1 + chestInhale * 0.025), 24.4 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 1.15);

      const upperFwdShift = (beamBrace * 4.5 - beamInhale * 2.8 + sprintInt * 4.6 + breathIn * 0.45) * S;
      const upperOffX = rightX * (walkRoll * 15 * S) + sinY * upperFwdShift;
      const upperOffZ = rightZ * (walkRoll * 15 * S) + cosY * upperFwdShift;

      for (const side of SIDE_PAIR) {
        const rollY = side * walkRoll * 9 * SY + breathRise;
        renderer.pushSphere(
          bodyX + upperOffX + rightX * (side * (5.4 + chestInhale * 0.35) * S) + sinY * ((8.8 + chestInhale * 0.55) * S),
          baseY + 42.2 * SY + rollY,
          bodyZ + upperOffZ + rightZ * (side * (5.4 + chestInhale * 0.35) * S) + cosY * ((8.8 + chestInhale * 0.55) * S),
          11.4 * S * chestExpand, 10.4 * SY, 11.6 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll
        );
        renderer.pushHiSphere(
          bodyX + upperOffX + rightX * (side * 6.5 * S) + sinY * (5.2 * S),
          baseY + 48.4 * SY + rollY,
          bodyZ + upperOffZ + rightZ * (side * 6.5 * S) + cosY * (5.2 * S),
          12.2 * S, 12.0 * SY, 13.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll
        );
      }

      for (let s = 0; s < 6; s++) {
        const t = s / 5;
        const sy = baseY + (16.5 + t * 28.0) * SY + breathRise * t;
        const fwd = (13.8 - Math.abs(t * 5.2 - 1.9) * 1.1 + chestInhale * Math.sin(t * Math.PI * 0.85) * 1.15) * S;
        const sw = (16.6 - t * 6.2) * S * (1 + chestInhale * 0.032 * t);
        renderer.pushSphere(bodyX + upperOffX * t + sinY * fwd, sy, bodyZ + upperOffZ * t + cosY * fwd,
          sw, 5.6 * SY, 9.8 * S, SCUTE_R * scMul, SCUTE_G * scMul, SCUTE_B * scMul, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      // 2023 MINUS ONE BLAST BURNS, RAW RADIATION WOUNDS & REGENERATING SCARS ON TORSO, SHOULDER & THIGH!
      if (dmg > 0.03) {
        // Soot-blackened blast-burn crusts & pale knitting scar ridges that linger until fully healed
        const charR = 0.055, charG = 0.052, charB = 0.055;
        const healScarR = 0.42 + rawWound * 0.36;
        const healScarG = 0.22 - rawWound * 0.12;
        const healScarB = 0.20 - rawWound * 0.11;
        const woundEm = rawWound * (0.58 + woundPulse * 0.34);

        // 1) Broad scorched chest & right-pectoral blast wound (glowing raw crimson-orange -> scarred crust)
        const chX = bodyX + upperOffX * 0.82 + rightX * (5.2 * S) + sinY * (11.2 * S);
        const chY = baseY + 40.5 * SY + breathRise * 0.8;
        const chZ = bodyZ + upperOffZ * 0.82 + rightZ * (5.2 * S) + cosY * (11.2 * S);
        renderer.pushSphere(chX, chY, chZ, 11.4 * S * scarAmt, 10.6 * SY * scarAmt, 8.6 * S * scarAmt, charR, charG, charB, 1, SKIN, bodyYaw, walkPitch, walkRoll);
        renderer.pushSphere(chX + sinY * (1.2 * S), chY + 0.5 * SY, chZ + cosY * (1.2 * S), 7.6 * S * scarAmt, 6.8 * SY * scarAmt, 6.4 * S * scarAmt, healScarR, healScarG, healScarB, 1, woundEm * 0.45, bodyYaw, walkPitch, walkRoll);
        if (rawWound > 0.05) {
          renderer.pushSphere(chX + sinY * (2.0 * S), chY + 0.8 * SY, chZ + cosY * (2.0 * S), 4.8 * S * rawWound, 4.2 * SY * rawWound, 4.4 * S * rawWound, 0.98, 0.24 + woundPulse * 0.22, 0.06, 1, woundEm, bodyYaw, walkPitch, walkRoll);
        }

        // 2) Charred right-shoulder & upper-flank blast gash
        const shX = bodyX + upperOffX + rightX * (9.6 * S) + sinY * (7.2 * S);
        const shY = baseY + 45.0 * SY + breathRise;
        const shZ = bodyZ + upperOffZ + rightZ * (9.6 * S) + cosY * (7.2 * S);
        renderer.pushSphere(shX, shY, shZ, 8.6 * S * scarAmt, 8.4 * SY * scarAmt, 8.4 * S * scarAmt, charR, charG, charB, 1, SKIN, bodyYaw);
        renderer.pushSphere(shX + rightX * (1.2 * S) + sinY * (1.4 * S), shY, shZ + rightZ * (1.2 * S) + cosY * (1.4 * S),
          5.6 * S * scarAmt, 5.2 * SY * scarAmt, 5.8 * S * scarAmt, healScarR, healScarG, healScarB, 1, woundEm * 0.4, bodyYaw);

        // 3) Lower belly & left-rib blast burns + forward right-thigh wound
        const flX = bodyX + upperOffX * 0.45 - rightX * (7.4 * S) + sinY * (10.2 * S);
        const flY = baseY + 29.5 * SY + breathRise * 0.4;
        const flZ = bodyZ + upperOffZ * 0.45 - rightZ * (7.4 * S) + cosY * (10.2 * S);
        renderer.pushSphere(flX, flY, flZ, 8.8 * S * scarAmt, 9.6 * SY * scarAmt, 7.6 * S * scarAmt, charR, charG, charB, 1, SKIN, bodyYaw, walkPitch, walkRoll);
        renderer.pushSphere(flX + sinY * (1.4 * S), flY, flZ + cosY * (1.4 * S), 5.2 * S * scarAmt, 5.8 * SY * scarAmt, 5.2 * S * scarAmt, healScarR, healScarG, healScarB, 1, woundEm * 0.5, bodyYaw, walkPitch, walkRoll);

        const thX = bodyX + rightX * (12.8 * S) + sinY * (7.5 * S);
        const thY = baseY + 23.0 * SY;
        const thZ = bodyZ + rightZ * (12.8 * S) + cosY * (7.5 * S);
        renderer.pushSphere(thX, thY, thZ, 7.6 * S * scarAmt, 10.2 * SY * scarAmt, 8.4 * S * scarAmt, charR, charG, charB, 1, SKIN, bodyYaw);
        if (rawWound > 0.05) {
          renderer.pushSphere(thX + sinY * (1.4 * S), thY, thZ + cosY * (1.4 * S), 4.6 * S * rawWound, 6.2 * SY * rawWound, 5.4 * S * rawWound, 0.92, 0.18 + woundPulse * 0.18, 0.06, 1, woundEm * 0.85, bodyYaw);
        }
      }

      // 4. Muscular scarred arms
      drawArm(renderer, bodyX + upperOffX - rightX * ((9.0 + chestInhale * 0.3) * S) + sinY * (6.2 * S), baseY + 42.4 * SY + breathRise - walkRoll * 11 * SY, bodyZ + upperOffZ - rightZ * ((9.0 + chestInhale * 0.3) * S) + cosY * (6.2 * S), bodyYaw, -1, leftPose);
      drawArm(renderer, bodyX + upperOffX + rightX * ((9.0 + chestInhale * 0.3) * S) + sinY * (6.2 * S), baseY + 42.4 * SY + breathRise + walkRoll * 11 * SY, bodyZ + upperOffZ + rightZ * ((9.0 + chestInhale * 0.3) * S) + cosY * (6.2 * S), bodyYaw, 1, rightPose);

      // 5. SIGNATURE 2023 MINUS ONE HYDRAULIC PISTON CORAL DORSAL PLATES (Compact jagged fins that pop out on charge & slam down all at once on fire!)
      const spineLayout = [
        { backZ: -15.2, yOff: 26.5, size: 17.5 },
        { backZ: -9.8,  yOff: 35.5, size: 23.5 },
        { backZ: -4.0,  yOff: 43.8, size: 27.5 },
        { backZ:  1.6,  yOff: 50.2, size: 21.0 },
        { backZ:  6.4,  yOff: 55.4, size: 14.5 },
        { backZ: 10.8,  yOff: 59.5, size: 9.8 }
      ];
      for (let idx = 0; idx < spineLayout.length; idx++) {
        const sp = spineLayout[idx];
        const spineT = idx / 5;
        const backOrder = 0.50 + spineT * 0.48;
        const ps = calcPistonState(backOrder, beamRatio, beamFiring, fireElapsed, beamRecovering, roarAmt, time);
        const px = bodyX + upperOffX * spineT + sinY * (sp.backZ * S);
        const pz = bodyZ + upperOffZ * spineT + cosY * (sp.backZ * S);
        const py = baseY + sp.yOff * SY + breathRise * (0.25 + 0.75 * spineT);

        // Outward back-normal direction along which each hydraulic spine extends
        const nOutX = -sinY * 0.78;
        const nOutY = 0.62;
        const nOutZ = -cosY * 0.78;

        drawMinusOneFin(renderer, px, py, pz, nOutX, nOutY, nOutZ, bodyYaw, -0.58 + walkPitch, walkRoll, sp.size * S, ps.ext, ps.glow);

        if (idx < 5) {
          const sideDist = (5.4 + (idx === 2 ? 1.6 : 0)) * S;
          drawMinusOneFin(
            renderer, px - rightX * sideDist, py - 2.4 * SY - walkRoll * 5 * SY, pz - rightZ * sideDist,
            nOutX * 0.85 - rightX * 0.45, nOutY, nOutZ * 0.85 - rightZ * 0.45,
            bodyYaw, -0.52 + walkPitch, 0.36 + walkRoll, sp.size * 0.66 * S, ps.ext * 0.92, ps.glow * 0.92
          );
          drawMinusOneFin(
            renderer, px + rightX * sideDist, py - 2.4 * SY + walkRoll * 5 * SY, pz + rightZ * sideDist,
            nOutX * 0.85 + rightX * 0.45, nOutY, nOutZ * 0.85 + rightZ * 0.45,
            bodyYaw, -0.52 + walkPitch, -0.36 + walkRoll, sp.size * 0.66 * S, ps.ext * 0.92, ps.glow * 0.92
          );
        }
        // Electric Cherenkov glow bloom around dorsal pistons
        if (ps.glow > 0.35 && renderer.pushGlowSphere) {
          renderer.pushGlowSphere(
            px + nOutX * (ps.ext * sp.size * 0.62 * S),
            py + nOutY * (ps.ext * sp.size * 0.62 * S) + 3 * S,
            pz + nOutZ * (ps.ext * sp.size * 0.62 * S),
            sp.size * 0.56 * S * ps.glow, sp.size * 0.68 * S * ps.glow, sp.size * 0.56 * S * ps.glow,
            0.16, 0.84, 1.0, 0.28 * ps.glow, 2.0
          );
        }
      }

      // 6. Thick scarred predatory neck + Cherenkov jugular glow veins during inhale!
      for (let n = 0; n < 7; n++) {
        const t = n / 6;
        const neckReachFwd = (5.6 + t * (10.2 - roarAmt * 1.8 + beamBrace * 4.2 - beamInhale * 2.6 + sprintInt * 6.0 - breathIn * 0.35)) * S;
        const neckReachY = (46.2 + t * (13.8 + roarAmt * 3.0 - beamBrace * 2.0 + beamInhale * 2.8 - sprintInt * 4.8)) * SY + breathRise;
        const nx = bodyX + upperOffX * (0.4 + 0.6 * t) + sinY * neckReachFwd;
        const ny = baseY + neckReachY;
        const nz = bodyZ + upperOffZ * (0.4 + 0.6 * t) + cosY * neckReachFwd;
        const nr = (18.4 - t * 7.8) * S;
        const nh = (12.6 - t * 2.6) * SY;
        renderer.pushSphere(nx, ny, nz, nr, nh, nr * 1.12, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw);
      }

      // 7. Fierce 2023 Minus One Predator Head (sharper jaws, sunken golden-amber eyes, extra-wide inhale maw!)
      const HS = S * 0.78;
      const idleLookYaw = Math.sin(time * 0.62) * 0.032 * idleBlend;
      const headYaw = visualYaw + activeArmLunge * 0.6 + walkTwist * 0.35 + idleLookYaw;
      const headPitch = -roarAmt * 0.36 - beamInhale * 0.28 + beamBrace * 0.04 + walkPitch * 0.25 + sprintInt * 0.14 - breathIn * 0.024;
      const headRoll = walkRoll * 0.35;
      const hSin = Math.sin(headYaw), hCos = Math.cos(headYaw);
      const hRightX = hCos, hRightZ = -hSin;
      const hpCos = Math.cos(headPitch), hpSin = Math.sin(headPitch);
      const hFwdX = hSin * hpCos, hFwdY = -hpSin, hFwdZ = hCos * hpCos;
      const hUpX = hSin * hpSin, hUpY = hpCos, hUpZ = hCos * hpSin;

      const headX = bodyX + upperOffX + sinY * ((17.8 - roarAmt * 2.2 + beamBrace * 4.4 - beamInhale * 2.6 + sprintInt * 6.4 - breathIn * 0.40) * S);
      const headY = baseY + (61.8 + roarAmt * 4.4 - beamBrace * 2.2 + beamInhale * 3.0 - sprintInt * 4.8) * SY + breathRise * 1.05;
      const headZ = bodyZ + upperOffZ + cosY * ((17.8 - roarAmt * 2.2 + beamBrace * 4.4 - beamInhale * 2.6 + sprintInt * 6.4 - breathIn * 0.40) * S);

      renderer.pushHiSphere(headX - hFwdX * (2.2 * HS) + hUpX * (0.3 * HS), headY - hFwdY * (2.2 * HS) + hUpY * (0.3 * HS), headZ - hFwdZ * (2.2 * HS) + hUpZ * (0.3 * HS),
        13.0 * HS, 8.4 * HS, 15.8 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw, headPitch, headRoll);
      renderer.pushSphere(headX + hFwdX * (0.2 * HS) + hUpX * (2.4 * HS), headY + hFwdY * (0.2 * HS) + hUpY * (2.4 * HS), headZ + hFwdZ * (0.2 * HS) + hUpZ * (2.4 * HS),
        10.8 * HS, 5.2 * HS, 11.2 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw, headPitch, headRoll);

      for (const side of SIDE_PAIR) {
        renderer.pushSphere(
          headX + hRightX * (side * 5.2 * HS) - hFwdX * (2.0 * HS) - hUpX * (1.2 * HS),
          headY - hFwdY * (2.0 * HS) - hUpY * (1.2 * HS),
          headZ + hRightZ * (side * 5.2 * HS) - hFwdZ * (2.0 * HS) - hUpZ * (1.2 * HS),
          7.0 * HS, 5.4 * HS, 11.6 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw - side * 0.16, headPitch, headRoll
        );
        renderer.pushTohoFin(
          headX + hRightX * (side * 6.0 * HS) - hFwdX * (4.0 * HS) + hUpX * (2.6 * HS),
          headY - hFwdY * (4.0 * HS) + hUpY * (2.6 * HS),
          headZ + hRightZ * (side * 6.0 * HS) - hFwdZ * (4.0 * HS) + hUpZ * (2.6 * HS),
          headYaw + side * 0.34, -0.68 + headPitch, side * 0.30 + headRoll,
          2.2 * HS, 6.2 * HS, 4.8 * HS, DARK_R, DARK_G, DARK_B, 1, 0
        );
      }

      // Fierce angular 2023 crocodilian snout
      const snoutX = headX + hFwdX * (8.8 * HS) - hUpX * (0.8 * HS);
      const snoutY = headY + hFwdY * (8.8 * HS) - hUpY * (0.8 * HS);
      const snoutZ = headZ + hFwdZ * (8.8 * HS) - hUpZ * (0.8 * HS);
      renderer.pushHiSphere(snoutX, snoutY, snoutZ, 8.6 * HS, 5.0 * HS, 13.0 * HS, bHR, bHG, bHB, 1, SKIN, headYaw, headPitch, headRoll);
      renderer.pushSphere(snoutX + hFwdX * (1.4 * HS) + hUpX * (1.5 * HS), snoutY + hFwdY * (1.4 * HS) + hUpY * (1.5 * HS), snoutZ + hFwdZ * (1.4 * HS) + hUpZ * (1.5 * HS),
        3.1 * HS, 2.9 * HS, 10.4 * HS, SCUTE_R * scMul, SCUTE_G * scMul, SCUTE_B * scMul, 1, SKIN, headYaw, headPitch, headRoll);
      for (const side of SIDE_PAIR) {
        renderer.pushSphere(snoutX + hRightX * (side * 3.3 * HS) - hUpX * (0.9 * HS), snoutY - hUpY * (0.9 * HS), snoutZ + hRightZ * (side * 3.3 * HS) - hUpZ * (0.9 * HS),
          3.2 * HS, 2.2 * HS, 11.2 * HS, bHR, bHG, bHB, 1, SKIN, headYaw - side * 0.10, headPitch, headRoll);
        renderer.pushSphere(snoutX + hFwdX * (5.4 * HS) + hRightX * (side * 1.75 * HS) + hUpX * (1.5 * HS), snoutY + hFwdY * (5.4 * HS) + hUpY * (1.5 * HS), snoutZ + hFwdZ * (5.4 * HS) + hRightZ * (side * 1.75 * HS) + hUpZ * (1.5 * HS),
          1.6 * HS, 1.15 * HS, 1.6 * HS, 0.04, 0.05, 0.05, 1, 0, headYaw, headPitch, headRoll);
      }

      // ICONIC 2023 MINUS ONE SCORCHED RIGHT CHEEK, BURNED BROW & EXPOSED REGENERATING JAW WOUND!
      if (dmg > 0.03) {
        const wEm = rawWound * (0.64 + woundPulse * 0.30);
        const fScarR = 0.48 + rawWound * 0.38;
        const fScarG = 0.22 - rawWound * 0.12;
        const fScarB = 0.20 - rawWound * 0.11;
        // Charred blackened blast crust across right cheek & muzzle
        const rcX = headX + hRightX * (4.4 * HS) + hFwdX * (4.6 * HS) - hUpX * (0.6 * HS);
        const rcY = headY + hFwdY * (4.6 * HS) - hUpY * (0.6 * HS);
        const rcZ = headZ + hRightZ * (4.4 * HS) + hFwdZ * (4.6 * HS) - hUpZ * (0.6 * HS);
        renderer.pushSphere(rcX, rcY, rcZ, 4.6 * HS * scarAmt, 4.0 * HS * scarAmt, 9.6 * HS * scarAmt, 0.05, 0.045, 0.05, 1, SKIN, headYaw - 0.12, headPitch, headRoll);
        // Raw crimson-pink torn flesh & pale regenerating keloid scar knitting across right cheek
        renderer.pushSphere(rcX + hRightX * (0.8 * HS) + hFwdX * (0.6 * HS), rcY + hFwdY * (0.6 * HS), rcZ + hRightZ * (0.8 * HS) + hFwdZ * (0.6 * HS),
          3.4 * HS * scarAmt, 2.8 * HS * scarAmt, 7.2 * HS * scarAmt, fScarR, fScarG, fScarB, 1, wEm * 0.45, headYaw - 0.12, headPitch, headRoll);
        if (rawWound > 0.05) {
          renderer.pushSphere(rcX + hRightX * (1.2 * HS) + hFwdX * (0.8 * HS), rcY + hFwdY * (0.8 * HS), rcZ + hRightZ * (1.2 * HS) + hFwdZ * (0.8 * HS),
            2.2 * HS * rawWound, 1.7 * HS * rawWound, 4.6 * HS * rawWound, 1.0, 0.26 + woundPulse * 0.22, 0.06, 1, wEm, headYaw - 0.12, headPitch, headRoll);
        }
        // Scorched burn scar across right forehead & neck-jaw junction
        const fbX = headX + hRightX * (2.6 * HS) + hFwdX * (3.2 * HS) + hUpX * (3.0 * HS);
        const fbY = headY + hFwdY * (3.2 * HS) + hUpY * (3.0 * HS);
        const fbZ = headZ + hRightZ * (2.6 * HS) + hFwdZ * (3.2 * HS) + hUpZ * (3.0 * HS);
        renderer.pushSphere(fbX, fbY, fbZ, 4.2 * HS * scarAmt, 1.8 * HS * scarAmt, 5.8 * HS * scarAmt, 0.055, 0.05, 0.055, 1, SKIN, headYaw, headPitch, headRoll);
      }

      // Fierce sunken 2023 golden-amber eyes (flash blinding Cherenkov blue during Heat Ray!)
      const beamGlow = beamRatio > 0.005 ? mouthCharge : 0;
      const eyeR = beamGlow > 0.15 ? 0.35 : 0.92;
      const eyeG = beamGlow > 0.15 ? 0.92 : 0.62;
      const eyeB = beamGlow > 0.15 ? 1.0 : 0.10;
      const eyeEm = beamGlow > 0.15 ? 0.95 : 0.42;
      const browUp = (2.85 + roarAmt * 0.35) * HS;
      const eyeUp = (1.82 + roarAmt * 0.25) * HS;
      const rimUp = (0.92 + roarAmt * 0.20) * HS;
      for (const side of SIDE_PAIR) {
        renderer.pushSphere(headX + hFwdX * (5.9 * HS) + hRightX * (side * 3.25 * HS) + hUpX * browUp, headY + hFwdY * (5.9 * HS) + hUpY * browUp, headZ + hFwdZ * (5.9 * HS) + hRightZ * (side * 3.25 * HS) + hUpZ * browUp,
          3.7 * HS, 1.55 * HS, 5.4 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw - side * 0.20, 0.14 + headPitch, side * 0.38 + headRoll);
        renderer.pushSphere(headX + hFwdX * (6.1 * HS) + hRightX * (side * 3.4 * HS) + hUpX * rimUp, headY + hFwdY * (6.1 * HS) + hUpY * rimUp, headZ + hFwdZ * (6.1 * HS) + hRightZ * (side * 3.4 * HS) + hUpZ * rimUp,
          2.7 * HS, 0.95 * HS, 3.4 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw - side * 0.16, headPitch, headRoll);
        renderer.pushSphere(headX + hFwdX * (6.65 * HS) + hRightX * (side * 3.28 * HS) + hUpX * eyeUp, headY + hFwdY * (6.65 * HS) + hUpY * eyeUp, headZ + hFwdZ * (6.65 * HS) + hRightZ * (side * 3.28 * HS) + hUpZ * eyeUp,
          1.68 * HS, 1.02 * HS, 1.80 * HS, eyeR, eyeG, eyeB, 1, eyeEm, headYaw - side * 0.14, headPitch);
        renderer.pushSphere(headX + hFwdX * (7.38 * HS) + hRightX * (side * 3.26 * HS) + hUpX * eyeUp, headY + hFwdY * (7.38 * HS) + hUpY * eyeUp, headZ + hFwdZ * (7.38 * HS) + hRightZ * (side * 3.26 * HS) + hUpZ * eyeUp,
          0.56 * HS, 1.02 * HS, 0.74 * HS, 0.02, 0.03, 0.03, 1, 0, headYaw - side * 0.14, headPitch);
      }

      // 12 jagged uneven 2023 upper fangs
      for (let t = 0; t < 6; t++) {
        const fwd = (2.4 + t * 2.25) * HS;
        const wOff = (4.1 - t * 0.48) * HS;
        const fLen = (t % 2 === 0 ? 2.55 : 1.95) * HS;
        for (const side of SIDE_PAIR) {
          renderer.pushClaw(headX + hFwdX * fwd + hRightX * (side * wOff) + hUpX * (-2.85 * HS), headY + hFwdY * fwd + hUpY * (-2.85 * HS), headZ + hFwdZ * fwd + hRightZ * (side * wOff) + hUpZ * (-2.85 * HS),
            headYaw, Math.PI + headPitch, 0, 0.78 * HS, fLen, 0.78 * HS, 0.92, 0.91, 0.84, 1, 0);
        }
      }

      // Lower jaw opens extra-wide during slow inhale & Heat Ray blast!
      const jawOpenAmt = Math.max(0.38 + breathIn * 0.08, beamInhale * 1.18, mouthCharge * 1.15, roarAmt * 1.2, beamBrace * 1.15);
      const jawDrop = jawOpenAmt * 6.4 * HS;
      const jawPitch = headPitch - 0.08 + jawOpenAmt * 0.46;
      const jawUp = -3.3 * HS - jawDrop * 0.56;
      const jawX = headX + hFwdX * (5.2 * HS) + hUpX * jawUp;
      const jawY = headY + hFwdY * (5.2 * HS) + hUpY * jawUp;
      const jawZ = headZ + hFwdZ * (5.2 * HS) + hUpZ * jawUp;
      renderer.pushSphere(jawX, jawY, jawZ, 8.0 * HS, 3.0 * HS, 15.8 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw, jawPitch, headRoll);
      renderer.pushSphere(jawX + hFwdX * (6.0 * HS) + hUpX * (0.28 * HS - jawOpenAmt * 0.55 * HS), jawY + hFwdY * (6.0 * HS) + hUpY * (0.28 * HS - jawOpenAmt * 0.55 * HS), jawZ + hFwdZ * (6.0 * HS) + hUpZ * (0.28 * HS - jawOpenAmt * 0.55 * HS),
        4.6 * HS, 2.3 * HS, 7.8 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw, jawPitch - 0.10, headRoll);

      // Blinding Cherenkov throat cavity glow during inhale & firing
      renderer.pushSphere(
        headX + hFwdX * (6.8 * HS) + hUpX * (jawUp + 1.0 * HS),
        headY + hFwdY * (6.8 * HS) + hUpY * (jawUp + 1.0 * HS),
        headZ + hFwdZ * (6.8 * HS) + hUpZ * (jawUp + 1.0 * HS),
        4.6 * HS, 1.6 * HS, 8.8 * HS,
        beamGlow > 0.04 ? 0.30 : 0.30, beamGlow > 0.04 ? 0.90 : 0.10, beamGlow > 0.04 ? 1.0 : 0.12,
        1, Math.min(1, beamGlow * 0.95), headYaw, jawPitch, headRoll
      );

      for (let t = 0; t < 5; t++) {
        const fwd = (3.0 + t * 2.25) * HS;
        const wOff = (3.7 - t * 0.44) * HS;
        const fangUp = jawUp + (1.06 + t * 0.15) * HS;
        for (const side of SIDE_PAIR) {
          renderer.pushClaw(headX + hFwdX * fwd + hRightX * (side * wOff) + hUpX * fangUp, headY + hFwdY * fwd + hUpY * fangUp, headZ + hFwdZ * fwd + hRightZ * (side * wOff) + hUpZ * fangUp,
            headYaw, jawPitch * 0.45, 0, 0.78 * HS, 2.35 * HS, 0.78 * HS, 0.92, 0.91, 0.84, 1, 0);
        }
      }

      const mouthFwd = 7.0 * HS;
      const mouthUp = -1.55 * HS - jawDrop * 0.25;
      const mouthX = headX + hFwdX * mouthFwd + hUpX * mouthUp;
      const mouthY = headY + hFwdY * mouthFwd + hUpY * mouthUp;
      const mouthZ = headZ + hFwdZ * mouthFwd + hUpZ * mouthUp;
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = mouthX;
        kaiju.mouthPos.y = mouthY;
        kaiju.mouthPos.z = mouthZ;
      }

      // Intense concentrated Cherenkov plasma core condensing inside jaws during inhale & firing
      if (beamGlow > 0.05) {
        renderer.pushSphere(
          mouthX - hFwdX * (1.0 * HS), mouthY - hFwdY * (1.0 * HS), mouthZ - hFwdZ * (1.0 * HS),
          (3.4 + beamGlow * 1.8) * HS, (2.2 + beamGlow * 1.2) * HS, (5.0 + beamGlow * 1.8) * HS,
          0.35, 0.95, 1.0, 0.95 * beamGlow, 1.0, headYaw, headPitch
        );
        if (renderer.pushGlowSphere) {
          renderer.pushGlowSphere(mouthX, mouthY, mouthZ, (6.5 + beamGlow * 5.0) * HS, (5.5 + beamGlow * 4.0) * HS, (6.5 + beamGlow * 5.0) * HS, 0.22, 0.88, 1.0, 0.45 * beamGlow, 2.0);
        }
      }
    }
  });
})();
