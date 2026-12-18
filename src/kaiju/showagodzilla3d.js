window.Kaiju3D = window.Kaiju3D || {};

/**
 * Showa Godzilla (1964–1975) — Classic 1960s/70s Toho rubber-suit colossus with rounded
 * expressive brows & large white-sclera eyes, charcoal-moss hide, bone-tipped 3-row coral
 * dorsal plates, the 1965 Monster Zero jumping "Shie!" Victory Dance (R), and 1971
 * Godzilla vs. Hedorah Spacebar flight (turning around 180° to fire continuous Atomic Breath).
 */
(function () {
  const S = 1.94;
  const V = 1.10;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  // Classic 1960s/70s Showa charcoal-moss olive hide & bone-pale maple coral fins
  const HIDE_R = 0.20, HIDE_G = 0.23, HIDE_B = 0.19;
  const DARK_R = 0.13, DARK_G = 0.15, DARK_B = 0.13;
  const SCUTE_R = 0.25, SCUTE_G = 0.27, SCUTE_B = 0.22;

  function drawShowaFin(renderer, x, y, z, yaw, pitch, roll, size) {
    // Classic 1960s/70s Showa dorsal plates never glow — solid weathered stone-grey with bone-white ridges
    renderer.pushTohoFin(x, y, z, yaw, pitch, roll, size * 0.22, size, size * 0.78, 0.44, 0.46, 0.43, 1, 0);
    if (size > 14) {
      renderer.pushTohoFin(x, y + 1.2, z, yaw, pitch, roll, size * 0.11, size * 0.84, size * 0.46, 0.78, 0.80, 0.74, 1, 0);
    }
  }

  function computeArmPose(kaiju, side, danceActive, danceDir, hopArc, stride, walkInt, beamInhale, beamBrace, sprintInt, flyBlend) {
    let lungeAmt = -side * stride * 0.24 * walkInt + sprintInt * 0.18;
    let raiseAmt = Math.abs(stride) * 1.4 * walkInt + beamInhale * 5.5 + beamBrace * 2.8 + sprintInt * 1.8;
    let swingYaw = side * (beamInhale * 0.45 + beamBrace * 0.88 - sprintInt * 0.12);

    if (danceActive) {
      // Iconic 1965 Monster Zero "Shie!" Victory Dance: one arm raised high by brow, other pumping!
      const isSaluteSide = side === danceDir;
      lungeAmt = isSaluteSide ? 0.28 : -0.25;
      raiseAmt = isSaluteSide ? (13.8 + hopArc * 3.8) : (4.2 + hopArc * 4.6);
      swingYaw = isSaluteSide ? (side * 0.22) : (-side * (0.68 + hopArc * 0.24));
    } else if (flyBlend > 0.05) {
      // Arms tucked tightly against chest in 1971 Hedorah rocket-flight pose
      lungeAmt = lungeAmt * (1 - flyBlend) + (-0.52) * flyBlend;
      raiseAmt = raiseAmt * (1 - flyBlend) + (3.2) * flyBlend;
      swingYaw = swingYaw * (1 - flyBlend) + (-side * 0.26) * flyBlend;
    } else if (beamInhale > 0 || beamBrace > 0) {
      lungeAmt += beamBrace * 0.20 - beamInhale * 0.34;
    }

    if (kaiju.clawTimer > 0 && kaiju.clawSide === side) {
      const dur = kaiju.clawDuration || 0.44;
      const progress = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / dur));
      const split = kaiju.def.abilities.melee?.windUpRatio ?? 0.36;
      if (progress < split) {
        const ease = Math.sin((progress / split) * Math.PI * 0.5);
        lungeAmt = -0.80 * ease;
        raiseAmt += 10.5 * ease;
        swingYaw += side * 0.45 * ease;
      } else {
        const t = (progress - split) / (1 - split);
        if (t < 0.28) {
          const k = t / 0.28;
          lungeAmt = -0.80 + 2.15 * k;
          raiseAmt += 10.5 - 15.0 * k;
          swingYaw += side * (0.45 - 1.0 * k);
        } else {
          const k = (t - 0.28) / 0.72;
          lungeAmt = 1.35 * (1 - k);
          raiseAmt += -4.5 * (1 - k);
          swingYaw += -side * 0.55 * (1 - k);
        }
      }
    }
    return { lungeAmt, raiseAmt, swingYaw };
  }

  function drawArm(renderer, shoulderX, shoulderY, shoulderZ, bodyYaw, side, pose) {
    const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
    const rightX = cosY, rightZ = -sinY;
    const { lungeAmt, raiseAmt, swingYaw } = pose;

    renderer.pushSphere(shoulderX, shoulderY, shoulderZ, 9.2 * S, 9.4 * S, 9.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw);

    const armDirYaw = bodyYaw + swingYaw;
    const aSin = Math.sin(armDirYaw), aCos = Math.cos(armDirYaw);
    const aRightX = aCos, aRightZ = -aSin;

    const elbowX = shoulderX + rightX * (side * 1.5 * S) + aSin * ((3.8 + lungeAmt * 5.0) * S);
    const elbowY = shoulderY - (5.6 - raiseAmt * 0.52) * S;
    const elbowZ = shoulderZ + rightZ * (side * 1.5 * S) + aCos * ((3.8 + lungeAmt * 5.0) * S);
    renderer.pushSphere((shoulderX + elbowX) * 0.5, (shoulderY + elbowY) * 0.5, (shoulderZ + elbowZ) * 0.5,
      7.6 * S, 9.2 * S, 8.2 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, armDirYaw);

    const handX = elbowX - aRightX * (side * 1.0 * S) + aSin * ((6.8 + lungeAmt * 10.6) * S);
    const handY = elbowY - (0.6 - raiseAmt * 0.48) * S;
    const handZ = elbowZ - aRightZ * (side * 1.0 * S) + aCos * ((6.8 + lungeAmt * 10.6) * S);
    const forearmYaw = armDirYaw - side * 0.14;

    renderer.pushSphere(elbowX, elbowY, elbowZ, 7.2 * S, 7.2 * S, 7.4 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, forearmYaw);
    renderer.pushSphere((elbowX + handX) * 0.5, (elbowY + handY) * 0.5, (elbowZ + handZ) * 0.5,
      6.8 * S, 6.6 * S, 10.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, forearmYaw);
    renderer.pushSphere(handX, handY, handZ, 5.8 * S, 5.2 * S, 6.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, forearmYaw);

    const fSin = Math.sin(forearmYaw), fCos = Math.cos(forearmYaw);
    const fRightX = fCos, fRightZ = -fSin;
    for (let c = -1.5; c <= 1.5; c += 1) {
      const spreadYaw = forearmYaw + c * 0.14;
      const kx = handX + fSin * (2.4 * S) + fRightX * (c * 1.42 * S);
      const kz = handZ + fCos * (2.4 * S) + fRightZ * (c * 1.42 * S);
      renderer.pushSphere(kx, handY - 0.2 * S, kz, 1.9 * S, 1.8 * S, 2.3 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, spreadYaw);
      renderer.pushClaw(kx + fSin * (0.8 * S), handY - 0.2 * SY, kz + fCos * (0.8 * S),
        spreadYaw, 1.68, 0, 1.05 * S, 2.8 * S, 1.05 * S, 0.84, 0.82, 0.72, 1, 0);
    }
  }

  function drawShowaLeg(renderer, bodyX, baseY, bodyZ, side, legStride, swingFrac, danceLegLift, flyBlend, walkYaw) {
    const sinY = Math.sin(walkYaw), cosY = Math.cos(walkYaw);
    const rightX = cosY, rightZ = -sinY;

    const swingArc = Math.sin(swingFrac * Math.PI * 0.5);
    const liftY = swingFrac * 6.5 * S + danceLegLift + flyBlend * 3.5 * S;
    const toePitch = -swingArc * 0.18 + flyBlend * 0.55;
    const thighPitch = -legStride * 0.24 - (danceLegLift > 1 ? 0.28 : 0) - flyBlend * 0.42;
    const outYaw = walkYaw + side * (0.08 * (1 - flyBlend * 0.6));

    const hipX = bodyX + rightX * (side * (11.2 - flyBlend * 1.8) * S) - sinY * (1.0 * S);
    const hipZ = bodyZ + rightZ * (side * (11.2 - flyBlend * 1.8) * S) - cosY * (1.0 * S);

    const thighX = hipX + sinY * ((legStride * 4.2 + swingArc * 0.7 + 0.8 + flyBlend * 3.5) * S);
    const thighY = baseY + 23.0 * SY + liftY * 0.35;
    const thighZ = hipZ + cosY * ((legStride * 4.2 + swingArc * 0.7 + 0.8 + flyBlend * 3.5) * S);
    renderer.pushHiSphere(thighX, thighY, thighZ, 14.4 * S, 24.5 * SY, 19.8 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw, thighPitch, 0);

    const kneeX = hipX + sinY * ((legStride * 7.0 + swingArc * 2.1 + 3.6 + flyBlend * 7.5) * S);
    const kneeY = baseY + 14.4 * SY + liftY * 0.82;
    const kneeZ = hipZ + cosY * ((legStride * 7.0 + swingArc * 2.1 + 3.6 + flyBlend * 7.5) * S);
    renderer.pushHiSphere(kneeX, kneeY, kneeZ, 12.2 * S, 14.8 * SY, 14.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw);

    const calfX = hipX + sinY * ((legStride * 7.0 - swingArc * 0.8 + 3.0 + flyBlend * 8.5) * S);
    const calfY = baseY + 7.2 * SY + liftY * 0.90;
    const calfZ = hipZ + cosY * ((legStride * 7.0 - swingArc * 0.8 + 3.0 + flyBlend * 8.5) * S);
    renderer.pushHiSphere(calfX, calfY, calfZ, 12.0 * S, 15.2 * SY, 14.8 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw, toePitch * 0.4, 0);

    const footX = hipX + sinY * ((legStride * 7.6 - swingArc * 0.5 + 4.2 + flyBlend * 9.5) * S);
    const footY = baseY + 2.6 * SY + liftY;
    const footZ = hipZ + cosY * ((legStride * 7.6 - swingArc * 0.5 + 4.2 + flyBlend * 9.5) * S);
    renderer.pushSphere(footX, footY, footZ, 12.6 * S, 9.0 * SY, 16.4 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, toePitch, 0);

    for (let toe = -1.5; toe <= 1.5; toe += 1) {
      const toeYaw = outYaw + toe * 0.20;
      const tSin = Math.sin(toeYaw), tCos = Math.cos(toeYaw);
      const tx = footX + sinY * (6.2 * S) + rightX * (toe * 2.6 * S);
      const tz = footZ + cosY * (6.2 * S) + rightZ * (toe * 2.6 * S);
      const toeLift = liftY * 0.88 - swingArc * 1.1 * S;
      renderer.pushSphere(tx, baseY + 1.4 * SY + toeLift, tz, 4.0 * S, 4.0 * SY, 6.4 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, toeYaw, toePitch, 0);
      renderer.pushClaw(tx + tSin * (2.6 * S), baseY + 1.4 * SY + toeLift, tz + tCos * (2.6 * S),
        toeYaw, 1.54 + toePitch, 0, 1.75 * S, 4.0 * S, 1.75 * S, 0.84, 0.82, 0.72, 1, 0);
    }
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'showagodzilla',
    name: 'Showa Godzilla',
    title: '1965–1975 Showa Icon',
    description: 'Classic Showa-era Godzilla featuring the 1965 jumping "Shie!" Victory Dance (R) and 1971 Godzilla vs. Hedorah Spacebar flight—turning around to fire continuous Atomic Breath propulsion!',
    capabilities: {
      canFly: true,
      breathFlight: true,
      maxAltitude: 225,
      cruiseAltitude: 165,
      ascendSpeed: 150,
      flySpeedMultiplier: 1.72
    },
    stats: {
      speed: 62,
      sprintSpeedMultiplier: 1.78,
      sprintCadenceMultiplier: 1.55,
      sprintStompDpsMultiplier: 3.4,
      ramImpactDamage: 185,
      ramImpactCooldown: 0.34,
      ramShake: 6.5,
      walkCadence: Math.PI,
      radius: 56,
      height: 162,
      mouthHeight: 122,
      sweepHeight: 38,
      meleeHeight: 88,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 110,
      footstepShake: 4.0,
      footstepShakeDuration: 0.24,
      tailSegments: 15,
      tailSegmentLength: 14.8,
      tailBaseY: 38.0,
      cameraDistanceY: 445,
      cameraDistanceZ: 395,
      cameraTargetY: 56
    },
    theme: {
      primaryColor: '#364538',
      accentColor: '#38d9ff'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'showaVapor',
        key: 'B',
        id: 'showa-atomic-breath',
        name: 'Atomic Ray',
        description: 'Fire Showa Godzilla’s classic misty compressed-air radioactive vapor ray at the cursor.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.62,
        fireDuration: 2.50,
        range: 820,
        beamRadius: 34,
        dps: 320,
        coreRgb: [0.96, 0.99, 1.0],
        glowRgb: [0.84, 0.93, 1.0]
      },
      sweep: {
        kind: 'sweep',
        spinSweep: true,
        key: 'T',
        id: 'showa-tail-slide',
        name: 'Tail Swipe',
        description: 'Whip the long Showa rubber-suit tail in a full 360° demolition sweep.',
        cooldown: 1.9,
        energyCost: 18,
        animDuration: 1.35,
        arcRadians: Math.PI * 1.45,
        range: 265,
        verticalReach: 110,
        damage: 170,
        shake: 11.0,
        glowRgb: [0.34, 0.82, 0.92]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'showa-drop-chop',
        name: 'Titan Claw Smash',
        description: 'Alternating brawler haymakers that smash right through city blocks.',
        cooldown: 0.72,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.36,
        arcRadians: 1.38,
        range: 195,
        verticalReach: 115,
        damage: 165,
        lungeSpeed: 98,
        clawMarks: 3,
        shake: 6.8,
        glowRgb: [0.38, 0.84, 1.0]
      },
      roar: {
        kind: 'roar',
        isDanceEmote: true,
        key: 'R',
        id: 'showa-victory-dance',
        name: 'Victory Dance',
        description: 'Perform Godzilla’s iconic 1965 Monster Zero jumping "Shie!" victory dance!',
        cooldown: 2.6,
        energyCost: 0,
        animDuration: 2.40,
        shake: 3.4
      }
    },

    render3D(renderer, kaiju, time) {
      const danceActive = Boolean(kaiju.roarTimer > 0 && kaiju.roarDuration > 0);
      const danceProg = danceActive ? Math.max(0, Math.min(1, 1 - kaiju.roarTimer / kaiju.roarDuration)) : 0;
      const hopPhase = danceProg * 3.0;
      const hopIdx = Math.min(2, Math.floor(hopPhase));
      const hopU = hopPhase - hopIdx;
      const hopArc = danceActive ? Math.sin(hopU * Math.PI) : 0;
      const danceDir = (hopIdx % 2 === 0) ? 1 : -1;
      const danceJumpY = hopArc * 26.0 * S;
      const danceLegLift = hopArc * 8.5 * S;
      const roarAmt = danceActive ? Math.sin(danceProg * Math.PI) : 0;

      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const beamInhale = (beamRatio > 0.005 && !beamFiring && !beamRecovering) ? Math.sin(Math.min(1, beamRatio / 0.85) * Math.PI) : 0;
      const beamBrace = beamFiring ? 1.0 : beamRecovering ? beamRatio : Math.max(0, (beamRatio - 0.65) / 0.35);

      const flyBlend = Math.min(1, kaiju.y / 38);
      const grounded = 1 - flyBlend;
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded * (danceActive ? 0.15 : 1);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = (kaiju.sprintIntensity || 0) * grounded;

      const spinYaw = kaiju.tailSpinActive ? (kaiju.tailSpinOffset || 0) : 0;
      const spinProg = (kaiju.tailSpinActive && kaiju.tailWhipTimer > 0)
        ? 1 - kaiju.tailWhipTimer / (kaiju.tailWhipDuration || 1.35)
        : 0;
      const spinAmt = spinProg > 0 ? Math.sin(spinProg * Math.PI) : 0;

      // In Spacebar breath-flight, turn 180° around so Godzilla faces backward firing Atomic Breath to fly!
      const flightTurnBlend = flyBlend * (beamFiring ? 0 : 1);
      const visualYaw = kaiju.yaw + spinYaw + Math.PI * flightTurnBlend;

      const leftPose = computeArmPose(kaiju, -1, danceActive, danceDir, hopArc, stride, walkInt, beamInhale, beamBrace, sprintInt, flyBlend);
      const rightPose = computeArmPose(kaiju, 1, danceActive, danceDir, hopArc, stride, walkInt, beamInhale, beamBrace, sprintInt, flyBlend);
      const activeArmLunge = kaiju.clawTimer > 0
        ? (kaiju.clawSide === -1 ? leftPose.lungeAmt : rightPose.lungeAmt) * (-kaiju.clawSide * 0.24)
        : 0;

      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - beamBrace - beamInhale - (danceActive ? 1 : 0) - flyBlend - spinAmt - (kaiju.clawTimer > 0 ? 0.85 : 0));
      const breathIn = (Math.sin(time * 1.7) * 0.5 + 0.5) * idleBlend;
      const chestInhale = breathIn + beamInhale * 0.85;
      const breathRise = chestInhale * 1.15 * SY;
      const chestExpand = 1 + chestInhale * 0.036;

      const lateralSway = -stride * 4.5 * S * (1 - beamBrace * 0.5 - spinAmt * 0.65 - flyBlend * 0.8);
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt - beamBrace * 1.6 - sprintInt * 1.2 - spinAmt * 2.2) * S + danceJumpY;
      const walkRoll = stride * 0.055 * (1 - beamBrace * 0.4) + (danceActive ? danceDir * hopArc * 0.14 : 0) - (kaiju.tailSide || 1) * spinAmt * 0.07;
      const walkPitch = 0.03 * walkInt + sprintInt * 0.15 - beamInhale * 0.12 + beamBrace * 0.14 + flyBlend * 0.46;
      const walkTwist = -stride * 0.08 * (1 - beamBrace * 0.5);

      const bodyYaw = visualYaw + activeArmLunge + walkTwist;
      const kSin = Math.sin(visualYaw), kCos = Math.cos(visualYaw);
      const kRightX = kCos, kRightZ = -kSin;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      const shadowScale = Math.max(0.36, 1 - (kaiju.y + danceJumpY) / 380);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 48 * S * shadowScale, 0.3, 48 * S * shadowScale, 0.03, 0.04, 0.06, 0.44 * shadowScale, 0);

      // 1. Long Showa rubber-suit tail (curves down & forward UNDERNEATH him during 1971 Atomic Breath Flight!)
      const tailLen = kaiju.tail.length;
      const tailBaseY = kaiju.def.stats.tailBaseY ?? 38.0;
      let prevTx = bodyX - sinY * (4.0 * S);
      let prevTy = baseY + tailBaseY;
      let prevTz = bodyZ - cosY * (4.0 * S);
      for (let i = 0; i < tailLen; i++) {
        const t = i / (tailLen - 1);
        const r = 16.5 * S * (1 - t * 0.78);
        const seg = kaiju.tail[i];
        let sx, sy, sz;
        if (flyBlend > 0.01) {
          // Iconic 1971 Godzilla vs. Hedorah under-slung sled tail: dips below pelvis & curves forward under tucked feet!
          const underArc = Math.sin(t * Math.PI * 0.88);
          const alongBelly = (-6.0 + Math.pow(t, 1.05) * 44.0) * S;
          const underY = baseY + tailBaseY * (1 - t * 0.95) - underArc * 28.0 * SY;
          const ftx = bodyX + sinY * alongBelly;
          const fty = underY;
          const ftz = bodyZ + cosY * alongBelly;
          const danceWag = danceActive ? Math.sin(danceProg * Math.PI * 6 - i * 0.35) * 4.5 * t * S : 0;
          sx = seg.x * (1 - flyBlend) + ftx * flyBlend + rightX * danceWag;
          sy = (seg.y + verticalHeave) * (1 - flyBlend) + fty * flyBlend;
          sz = seg.z * (1 - flyBlend) + ftz * flyBlend + rightZ * danceWag;
        } else {
          const danceWag = danceActive ? Math.sin(danceProg * Math.PI * 6 - i * 0.35) * 5.2 * t * S : 0;
          sx = seg.x + rightX * danceWag;
          sy = seg.y + verticalHeave + (danceActive ? hopArc * 4.0 * (1 - t) * S : 0);
          sz = seg.z + rightZ * danceWag;
        }
        const segYaw = Math.atan2(prevTx - sx, prevTz - sz);
        const segLenZ = Math.max(r * 2.05, 19.5 * S);
        if (i < 5) {
          renderer.pushHiSphere(sx, sy, sz, r * 1.30, r * 1.24, segLenZ, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, segYaw);
        } else {
          renderer.pushSphere(sx, sy, sz, r * 1.30, r * 1.24, segLenZ, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, segYaw);
        }
        if (i < tailLen - 1) {
          const finPitch = -0.30 + flyBlend * (t < 0.45 ? -1.4 : -2.2);
          drawShowaFin(renderer, sx, sy + r * (0.56 - flyBlend * 0.9), sz, segYaw, finPitch, 0, 12.2 * S * (1 - t * 0.68));
        }
        prevTx = sx; prevTy = sy; prevTz = sz;
      }

      // 2. Sturdy Showa Legs (kicking joyfully on Victory Dance hops, tucked cleanly in breath-flight)
      const leftSwingFrac = Math.pow(Math.max(0, swingVel), 0.78) * walkInt;
      const rightSwingFrac = Math.pow(Math.max(0, -swingVel), 0.78) * walkInt;
      drawShowaLeg(renderer, bodyX, baseY, bodyZ, -1, stride, leftSwingFrac, danceActive && danceDir === 1 ? danceLegLift : danceLegLift * 0.45, flyBlend, visualYaw + walkTwist * 0.2);
      drawShowaLeg(renderer, bodyX, baseY, bodyZ, 1, -stride, rightSwingFrac, danceActive && danceDir === -1 ? danceLegLift : danceLegLift * 0.45, flyBlend, visualYaw + walkTwist * 0.2);

      // 3. Pudgier Barrel-Chested Showa Torso & Olive-Grey Scute Plates
      renderer.pushHiSphere(bodyX - sinY * (1.4 * S), baseY + 23.0 * SY, bodyZ - cosY * (1.4 * S), 28.4 * S, 30.2 * SY, 32.4 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.55);
      renderer.pushHiSphere(bodyX - sinY * (0.2 * S), baseY + 30.2 * SY + breathRise * 0.35, bodyZ - cosY * (0.2 * S), 27.8 * S * (1 + chestInhale * 0.02), 29.4 * SY, 30.8 * S * (1 + chestInhale * 0.025), HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.80);
      renderer.pushHiSphere(bodyX + sinY * (1.8 * S), baseY + 37.8 * SY + breathRise * 0.72, bodyZ + cosY * (1.8 * S), 25.0 * S * chestExpand, 28.0 * SY, 28.2 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + sinY * (4.4 * S) + rightX * (walkRoll * 12 * S), baseY + 46.8 * SY + breathRise, bodyZ + cosY * (4.4 * S) + rightZ * (walkRoll * 12 * S), 22.2 * S * chestExpand, 22.2 * SY, 23.8 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 1.15);

      const upperFwdShift = (beamBrace * 4.0 - beamInhale * 2.2 + sprintInt * 4.0 + breathIn * 0.35) * S;
      const upperOffX = rightX * (walkRoll * 13 * S) + sinY * upperFwdShift;
      const upperOffZ = rightZ * (walkRoll * 13 * S) + cosY * upperFwdShift;

      for (const side of SIDE_PAIR) {
        const rollY = side * walkRoll * 8 * SY + breathRise;
        renderer.pushSphere(
          bodyX + upperOffX + rightX * (side * 5.2 * S) + sinY * (8.2 * S),
          baseY + 44.0 * SY + rollY,
          bodyZ + upperOffZ + rightZ * (side * 5.2 * S) + cosY * (8.2 * S),
          10.8 * S * chestExpand, 10.0 * SY, 11.0 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll
        );
        renderer.pushHiSphere(
          bodyX + upperOffX + rightX * (side * 6.2 * S) + sinY * (4.8 * S),
          baseY + 50.2 * SY + rollY,
          bodyZ + upperOffZ + rightZ * (side * 6.2 * S) + cosY * (4.8 * S),
          11.6 * S, 11.4 * SY, 12.8 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll
        );
      }

      for (let s = 0; s < 6; s++) {
        const t = s / 5;
        const sy = baseY + (17.5 + t * 28.5) * SY + breathRise * t;
        const fwd = (13.4 - Math.abs(t * 5.2 - 1.9) * 1.0 + chestInhale * Math.sin(t * Math.PI * 0.85) * 1.0) * S;
        const sw = (16.4 - t * 5.8) * S * (1 + chestInhale * 0.025 * t);
        renderer.pushSphere(bodyX + upperOffX * t + sinY * fwd, sy, bodyZ + upperOffZ * t + cosY * fwd,
          sw, 5.4 * SY, 9.2 * S, SCUTE_R, SCUTE_G, SCUTE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      // 4. Expressive Showa Arms (performing "Shie!" Victory Dance or tucked back in flight!)
      drawArm(renderer, bodyX + upperOffX - rightX * (8.6 * S) + sinY * (5.6 * S), baseY + 44.2 * SY + breathRise - walkRoll * 10 * SY, bodyZ + upperOffZ - rightZ * (8.6 * S) + cosY * (5.6 * S), bodyYaw, -1, leftPose);
      drawArm(renderer, bodyX + upperOffX + rightX * (8.6 * S) + sinY * (5.6 * S), baseY + 44.2 * SY + breathRise + walkRoll * 10 * SY, bodyZ + upperOffZ + rightZ * (8.6 * S) + cosY * (5.6 * S), bodyYaw, 1, rightPose);

      // 5. Classic Unlit Bone-Tipped Showa 3-Row Maple-Leaf Coral Dorsal Plates (NO glow!)
      const spineLayout = [
        { backZ: -14.2, yOff: 27.5, size: 17.0 },
        { backZ:  -9.2, yOff: 37.5, size: 22.8 },
        { backZ:  -3.8, yOff: 46.8, size: 26.5 },
        { backZ:   1.5, yOff: 53.5, size: 20.5 },
        { backZ:   6.0, yOff: 58.6, size: 14.5 },
        { backZ:  10.2, yOff: 63.0, size: 9.8 }
      ];
      for (let idx = 0; idx < spineLayout.length; idx++) {
        const sp = spineLayout[idx];
        const spineT = idx / 5;
        const px = bodyX + upperOffX * spineT + sinY * (sp.backZ * S);
        const pz = bodyZ + upperOffZ * spineT + cosY * (sp.backZ * S);
        const py = baseY + sp.yOff * SY + breathRise * (0.25 + 0.75 * spineT);
        drawShowaFin(renderer, px, py, pz, bodyYaw, -0.50 + walkPitch, walkRoll, sp.size * S);

        if (idx < 5) {
          const sideDist = (5.0 + (idx === 2 ? 1.5 : 0)) * S;
          drawShowaFin(renderer, px - rightX * sideDist, py - 2.2 * SY - walkRoll * 5 * SY, pz - rightZ * sideDist,
            bodyYaw, -0.46 + walkPitch, 0.34 + walkRoll, sp.size * 0.66 * S);
          drawShowaFin(renderer, px + rightX * sideDist, py - 2.2 * SY + walkRoll * 5 * SY, pz + rightZ * sideDist,
            bodyYaw, -0.46 + walkPitch, -0.34 + walkRoll, sp.size * 0.66 * S);
        }
      }

      // 6. Thick Muscular Showa Neck
      for (let n = 0; n < 7; n++) {
        const t = n / 6;
        const neckReachFwd = (5.4 + t * (9.2 - danceActive * 1.0 + beamBrace * 3.8 - beamInhale * 2.0 + sprintInt * 5.0 - flyBlend * 1.5)) * S;
        const neckReachY = (48.2 + t * (13.6 + (danceActive ? hopArc * 2.0 : 0) - beamBrace * 1.8 - sprintInt * 4.0 - flyBlend * 3.8)) * SY + breathRise;
        const nx = bodyX + upperOffX * (0.4 + 0.6 * t) + sinY * neckReachFwd;
        const ny = baseY + neckReachY;
        const nz = bodyZ + upperOffZ * (0.4 + 0.6 * t) + cosY * neckReachFwd;
        const nr = (17.6 - t * 7.2) * S;
        const nh = (12.2 - t * 2.4) * SY;
        renderer.pushSphere(nx, ny, nz, nr, nh, nr * 1.12, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw);
      }

      // 7. Classic 1965–1975 Showa Head: Rounded Frog-Reptilian Snout, Arched Brows & Big White-Sclera Eyes!
      const HS = S * 0.80;
      const idleLookYaw = Math.sin(time * 0.65) * 0.03 * idleBlend;
      const headYaw = visualYaw + activeArmLunge * 0.6 + walkTwist * 0.35 + idleLookYaw + (danceActive ? danceDir * hopArc * 0.14 : 0);
      const headPitch = -roarAmt * 0.18 - beamInhale * 0.22 + beamBrace * 0.04 + walkPitch * 0.25 + flyBlend * 0.12 - breathIn * 0.02;
      const headRoll = walkRoll * 0.35 + (danceActive ? danceDir * hopArc * 0.16 : 0);
      const hSin = Math.sin(headYaw), hCos = Math.cos(headYaw);
      const hRightX = hCos, hRightZ = -hSin;
      const hpCos = Math.cos(headPitch), hpSin = Math.sin(headPitch);
      const hFwdX = hSin * hpCos, hFwdY = -hpSin, hFwdZ = hCos * hpCos;
      const hUpX = hSin * hpSin, hUpY = hpCos, hUpZ = hCos * hpSin;

      const headX = bodyX + upperOffX + sinY * ((16.8 + beamBrace * 4.0 - beamInhale * 2.2 + sprintInt * 5.2 - flyBlend * 1.5) * S);
      const headY = baseY + (63.4 + (danceActive ? hopArc * 2.5 : 0) - beamBrace * 2.0 - sprintInt * 4.0 - flyBlend * 3.5) * SY + breathRise * 1.05;
      const headZ = bodyZ + upperOffZ + cosY * ((16.8 + beamBrace * 4.0 - beamInhale * 2.2 + sprintInt * 5.2 - flyBlend * 1.5) * S);

      // Rounder Showa cranium & shorter broader snout
      renderer.pushHiSphere(headX - hFwdX * (1.8 * HS) + hUpX * (0.4 * HS), headY - hFwdY * (1.8 * HS) + hUpY * (0.4 * HS), headZ - hFwdZ * (1.8 * HS) + hUpZ * (0.4 * HS),
        13.2 * HS, 9.2 * HS, 15.0 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw, headPitch, headRoll);
      renderer.pushSphere(headX + hFwdX * (0.2 * HS) + hUpX * (2.6 * HS), headY + hFwdY * (0.2 * HS) + hUpY * (2.6 * HS), headZ + hFwdZ * (0.2 * HS) + hUpZ * (2.6 * HS),
        11.2 * HS, 5.4 * HS, 11.4 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw, headPitch, headRoll);

      // Goofy chubby cheeks, rounded frog-snout & puffy jowls
      for (const side of SIDE_PAIR) {
        renderer.pushSphere(
          headX + hRightX * (side * 5.8 * HS) - hFwdX * (1.0 * HS) - hUpX * (1.0 * HS),
          headY - hFwdY * (1.0 * HS) - hUpY * (1.0 * HS),
          headZ + hRightZ * (side * 5.8 * HS) - hFwdZ * (1.0 * HS) - hUpZ * (1.0 * HS),
          8.4 * HS, 6.2 * HS, 10.6 * HS, HIDE_R * 0.92, HIDE_G * 0.92, HIDE_B * 0.92, 1, SKIN, headYaw - side * 0.14, headPitch, headRoll
        );
      }

      const snoutX = headX + hFwdX * (7.0 * HS) - hUpX * (0.7 * HS);
      const snoutY = headY + hFwdY * (7.0 * HS) - hUpY * (0.7 * HS);
      const snoutZ = headZ + hFwdZ * (7.0 * HS) - hUpZ * (0.7 * HS);
      renderer.pushHiSphere(snoutX, snoutY, snoutZ, 10.2 * HS, 5.4 * HS, 10.4 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw, headPitch, headRoll);
      renderer.pushSphere(snoutX + hFwdX * (0.8 * HS) + hUpX * (1.4 * HS), snoutY + hFwdY * (0.8 * HS) + hUpY * (1.4 * HS), snoutZ + hFwdZ * (0.8 * HS) + hUpZ * (1.4 * HS),
        4.2 * HS, 2.9 * HS, 7.8 * HS, SCUTE_R, SCUTE_G, SCUTE_B, 1, SKIN, headYaw, headPitch, headRoll);
      for (const side of SIDE_PAIR) {
        renderer.pushSphere(snoutX + hFwdX * (4.0 * HS) + hRightX * (side * 2.0 * HS) + hUpX * (1.6 * HS),
          snoutY + hFwdY * (4.0 * HS) + hUpY * (1.6 * HS),
          snoutZ + hFwdZ * (4.0 * HS) + hRightZ * (side * 2.0 * HS) + hUpZ * (1.6 * HS),
          1.75 * HS, 1.25 * HS, 1.75 * HS, 0.05, 0.06, 0.05, 1, 0, headYaw, headPitch, headRoll);
      }

      // Goofy wide-eyed 1965/1970s Showa face: cheerfully arched brows, big round white sclera & slightly cross-eyed pupils!
      const mouthCharge = (beamFiring || flyBlend > 0.1)
        ? 1.0
        : beamRecovering
          ? Math.max(0, (beamRatio - 0.12) / 0.88)
          : (beamRatio > 0.25 ? Math.min(1, (beamRatio - 0.25) / 0.72) : 0);
      const beamGlow = (beamRatio > 0.005 || flyBlend > 0.1) ? mouthCharge : 0;
      const browUp = (3.4 + roarAmt * 0.45) * HS;
      const eyeUp = (2.15 + roarAmt * 0.25) * HS;
      for (const side of SIDE_PAIR) {
        // Cheerfully arched/surprised round brows (tilted upward instead of angry scowl)
        renderer.pushSphere(headX + hFwdX * (5.0 * HS) + hRightX * (side * 3.1 * HS) + hUpX * browUp,
          headY + hFwdY * (5.0 * HS) + hUpY * browUp,
          headZ + hFwdZ * (5.0 * HS) + hRightZ * (side * 3.1 * HS) + hUpZ * browUp,
          4.2 * HS, 1.85 * HS, 4.6 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw - side * 0.12, 0.06 + headPitch, -side * 0.16 + headRoll);
        // Big expressive round white sclera
        renderer.pushSphere(headX + hFwdX * (5.9 * HS) + hRightX * (side * 3.15 * HS) + hUpX * eyeUp,
          headY + hFwdY * (5.9 * HS) + hUpY * eyeUp,
          headZ + hFwdZ * (5.9 * HS) + hRightZ * (side * 3.15 * HS) + hUpZ * eyeUp,
          2.65 * HS, 2.20 * HS, 2.35 * HS, 0.98, 0.98, 0.94, 1, 0.26, headYaw - side * 0.10, headPitch);
        // Big slightly inward-looking goofy Showa pupils
        renderer.pushSphere(headX + hFwdX * (6.9 * HS) + hRightX * (side * 2.82 * HS) + hUpX * eyeUp,
          headY + hFwdY * (6.9 * HS) + hUpY * eyeUp,
          headZ + hFwdZ * (6.9 * HS) + hRightZ * (side * 2.82 * HS) + hUpZ * eyeUp,
          1.15 * HS, 1.30 * HS, 1.10 * HS, 0.02, 0.02, 0.03, 1, 0, headYaw - side * 0.10, headPitch);
      }

      // Upper fangs + hinged rounded lower jaw + glowing throat during Atomic Ray / Hedorah Flight!
      for (let t = 0; t < 5; t++) {
        const fwd = (2.2 + t * 2.1) * HS;
        const wOff = (3.8 - t * 0.48) * HS;
        for (const side of SIDE_PAIR) {
          renderer.pushClaw(headX + hFwdX * fwd + hRightX * (side * wOff) + hUpX * (-2.6 * HS),
            headY + hFwdY * fwd + hUpY * (-2.6 * HS),
            headZ + hFwdZ * fwd + hRightZ * (side * wOff) + hUpZ * (-2.6 * HS),
            headYaw, Math.PI + headPitch, 0, 0.76 * HS, 1.9 * HS, 0.76 * HS, 0.92, 0.91, 0.84, 1, 0);
        }
      }

      const jawOpenAmt = Math.max(0.32 + breathIn * 0.08, mouthCharge * 1.12, roarAmt * 0.92, beamBrace * 1.12, flyBlend * 1.12);
      const jawDrop = jawOpenAmt * 5.8 * HS;
      const jawPitch = headPitch - 0.08 + jawOpenAmt * 0.44;
      const jawUp = -3.2 * HS - jawDrop * 0.56;
      const jawX = headX + hFwdX * (4.8 * HS) + hUpX * jawUp;
      const jawY = headY + hFwdY * (4.8 * HS) + hUpY * jawUp;
      const jawZ = headZ + hFwdZ * (4.8 * HS) + hUpZ * jawUp;
      renderer.pushSphere(jawX, jawY, jawZ, 8.2 * HS, 3.0 * HS, 13.6 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw, jawPitch, headRoll);

      renderer.pushSphere(
        headX + hFwdX * (6.2 * HS) + hUpX * (jawUp + 1.0 * HS),
        headY + hFwdY * (6.2 * HS) + hUpY * (jawUp + 1.0 * HS),
        headZ + hFwdZ * (6.2 * HS) + hUpZ * (jawUp + 1.0 * HS),
        4.4 * HS, 1.6 * HS, 7.8 * HS,
        beamGlow > 0.04 ? 0.30 : 0.34, beamGlow > 0.04 ? 0.90 : 0.12, beamGlow > 0.04 ? 1.0 : 0.14,
        1, Math.min(1, beamGlow * 0.95), headYaw, jawPitch, headRoll
      );

      for (let t = 0; t < 4; t++) {
        const fwd = (2.8 + t * 2.1) * HS;
        const wOff = (3.4 - t * 0.44) * HS;
        const fangUp = jawUp + (1.0 + t * 0.14) * HS;
        for (const side of SIDE_PAIR) {
          renderer.pushClaw(headX + hFwdX * fwd + hRightX * (side * wOff) + hUpX * fangUp,
            headY + hFwdY * fwd + hUpY * fangUp,
            headZ + hFwdZ * fwd + hRightZ * (side * wOff) + hUpZ * fangUp,
            headYaw, jawPitch * 0.45, 0, 0.74 * HS, 1.8 * HS, 0.74 * HS, 0.92, 0.91, 0.84, 1, 0);
        }
      }

      const mouthFwd = 6.2 * HS;
      const mouthUp = -1.5 * HS - jawDrop * 0.25;
      const mouthX = headX + hFwdX * mouthFwd + hUpX * mouthUp;
      const mouthY = headY + hFwdY * mouthFwd + hUpY * mouthUp;
      const mouthZ = headZ + hFwdZ * mouthFwd + hUpZ * mouthUp;
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = mouthX;
        kaiju.mouthPos.y = mouthY;
        kaiju.mouthPos.z = mouthZ;
      }

      if (beamGlow > 0.05) {
        renderer.pushSphere(
          mouthX - hFwdX * (0.8 * HS), mouthY - hFwdY * (0.8 * HS), mouthZ - hFwdZ * (0.8 * HS),
          (3.2 + beamGlow * 1.4) * HS, (2.2 + beamGlow * 1.0) * HS, (4.4 + beamGlow * 1.4) * HS,
          0.35, 0.95, 1.0, 0.92 * beamGlow, 1.0, headYaw, headPitch
        );
      }

      // 8. 1971 GODZILLA VS. HEDORAH CONTINUOUS COMPRESSED-AIR ATOMIC BREATH FLIGHT STREAM!
      if (flyBlend > 0.08 && !beamFiring && renderer.pushGlowSphere) {
        const jetDirX = hFwdX;
        const jetDirY = hFwdY - 0.36;
        const jetDirZ = hFwdZ;
        const jLen = Math.hypot(jetDirX, jetDirY, jetDirZ) || 1;
        const ux = jetDirX / jLen, uy = jetDirY / jLen, uz = jetDirZ / jLen;
        const jetYaw = Math.atan2(ux, uz);
        const jetPitch = Math.atan2(Math.hypot(ux, uz), uy);
        const streamLen = (255 + Math.min(85, Math.hypot(kaiju.vx, kaiju.vz) * 0.7)) * flyBlend;
        const pulse = 1 + Math.sin(time * 40) * 0.12;
        const baseRad = 24 * pulse * flyBlend;

        const segs = 12;
        for (let i = 0; i < segs; i++) {
          const u0 = i / segs;
          const u1 = (i + 1) / segs;
          const t0 = Math.pow(u0, 1.35);
          const t1 = Math.pow(u1, 1.35);
          const tm = (t0 + t1) * 0.5;
          const capLen = Math.max(14, streamLen * (t1 - t0) * 2.2);
          const distOut = streamLen * tm;
          const taper = 0.12 + 0.88 * Math.min(1, Math.pow(distOut / 58, 0.82));
          const expand = taper * (1.0 + tm * 1.45);
          const fade = 1 - tm * 0.45;

          const px = mouthX + ux * distOut;
          const py = mouthY + uy * distOut;
          const pz = mouthZ + uz * distOut;

          // Billowing misty white-pale-blue pressurized compressed-air vapor cone
          renderer.pushGlowSphere(px, py, pz, baseRad * 2.05 * expand, capLen * 1.25, baseRad * 2.05 * expand, 0.84, 0.92, 0.99, 0.16 * fade, 2.0, jetYaw, jetPitch, 0);
          renderer.pushGlowSphere(px, py, pz, baseRad * 1.10 * expand, capLen * 1.15, baseRad * 1.10 * expand, 0.92, 0.97, 1.0, 0.28 * fade, 2.0, jetYaw, jetPitch, 0);
          renderer.pushGlowSphere(px, py, pz, baseRad * 0.44 * (0.28 + 0.72 * taper) * (1 + tm * 0.45), capLen * 1.06, baseRad * 0.44 * (0.28 + 0.72 * taper) * (1 + tm * 0.45), 0.96, 0.99, 1.0, 0.44 * fade, 2.0, jetYaw, jetPitch, 0);
        }

        // Swirling misty compressed-air vapor clouds billowing down the wake
        const phase = (time * 9.0) % 1;
        const jRightX = Math.cos(jetYaw), jRightZ = -Math.sin(jetYaw);
        for (let k = 0; k < 8; k++) {
          const kt = 0.06 + ((k / 8 + phase) % 1) * 0.88;
          const wob = Math.sin(time * 22 + k * 2.3) * baseRad * (0.22 + kt * 0.85);
          const kx = mouthX + ux * (streamLen * kt) + jRightX * wob;
          const ky = mouthY + uy * (streamLen * kt) + Math.cos(time * 18 + k) * baseRad * 0.3;
          const kz = mouthZ + uz * (streamLen * kt) + jRightZ * wob;
          const kr = baseRad * (0.45 + kt * 1.65);
          renderer.pushGlowSphere(kx, ky, kz, kr * 1.2, kr * 1.4, kr * 1.2, 0.88, 0.95, 1.0, 0.22 * (1 - kt * 0.45), 2.0, jetYaw, jetPitch, 0);
        }
      }
    }
  });
})();
