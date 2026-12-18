window.Kaiju3D = window.Kaiju3D || {};

/**
 * Showa Godzilla (1964–1975) — Classic 1960s/70s Toho "guy-in-a-suit" colossus with
 * upright barrel-torso proportions, cylindrical suit-actor pillar legs, goofy wide-eyed
 * arched-brow face, unlit bone-white dorsal fins, compressed-air Atomic Ray, 1965 Monster Zero
 * jumping "Shie!" Victory Dance (R), 1973 Godzilla vs. Megalon tail-slide Flying Dropkick (T),
 * and 1971 Godzilla vs. Hedorah Spacebar backward Atomic Breath flight.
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
    // Classic 1965–1975 Showa individual rounded coral dorsal plates (compact & separated, NO glow)
    if (renderer.pushShowaFin) {
      renderer.pushShowaFin(x, y, z, yaw, pitch, roll, size * 0.22, size * 0.74, size * 0.66, 0.56, 0.59, 0.53, 1, SKIN);
      if (size > 8.5) {
        renderer.pushShowaFin(x, y, z, yaw, pitch, roll, size * 0.30, size * 0.42, size * 0.54, 0.21, 0.24, 0.20, 1, SKIN);
      }
      return;
    }
    renderer.pushTohoFin(x, y, z, yaw, pitch, roll, size * 0.22, size * 0.74, size * 0.66, 0.56, 0.59, 0.53, 1, SKIN);
  }

  function computeArmPose(kaiju, side, danceActive, danceDir, hopArc, kickAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, flyBlend) {
    let lungeAmt = -side * stride * 0.18 * walkInt + sprintInt * 0.14;
    let raiseAmt = Math.abs(stride) * 1.1 * walkInt + beamInhale * 4.5 + beamBrace * 2.2 + sprintInt * 1.2;
    let swingYaw = side * (0.14 + beamInhale * 0.36 + beamBrace * 0.70 - sprintInt * 0.08);
    let upperElev = -1.30 + beamInhale * 0.42 + beamBrace * 0.24 + sprintInt * 0.16 + lungeAmt * 0.48 + Math.abs(stride) * 0.08 * walkInt;
    let foreElev = 0.08 + beamInhale * 0.32 + beamBrace * 0.18 + sprintInt * 0.12 + lungeAmt * 0.34;
    let foreInward = side * 0.24;

    if (kickAmt > 0.05) {
      // Arms splayed out to the sides/upward for balance during 1973 tail-slide dropkick
      lungeAmt = lungeAmt * (1 - kickAmt) + (-0.28) * kickAmt;
      swingYaw = swingYaw * (1 - kickAmt) + (side * 1.05) * kickAmt;
      upperElev = upperElev * (1 - kickAmt) + (0.24) * kickAmt;
      foreElev = foreElev * (1 - kickAmt) + (0.36) * kickAmt;
      foreInward = foreInward * (1 - kickAmt) + (side * 0.08) * kickAmt;
    } else if (danceActive) {
      // Iconic 1965 Monster Zero "Shie!" Victory Dance: arms swing cleanly overhead on each jump without overextending!
      const danceUp = Math.pow(hopArc, 0.78);
      const isLeadSide = side === danceDir;
      const crouchSwing = side * 0.32;
      const peakSwing = isLeadSide ? (side * 0.22) : (side * 0.30);
      swingYaw = crouchSwing * (1 - danceUp) + peakSwing * danceUp;
      upperElev = (-0.58) * (1 - danceUp) + (isLeadSide ? 1.42 : 1.36) * danceUp;
      foreElev = (0.34) * (1 - danceUp) + (isLeadSide ? 1.58 : 1.50) * danceUp;
      foreInward = (side * 0.20) * (1 - danceUp) + (side * 0.46) * danceUp;
      lungeAmt = 0;
    } else if (flyBlend > 0.05) {
      // Arms tucked tightly against chest in 1971 Hedorah rocket-flight pose
      lungeAmt = lungeAmt * (1 - flyBlend) + (-0.42) * flyBlend;
      swingYaw = swingYaw * (1 - flyBlend) + (-side * 0.28) * flyBlend;
      upperElev = upperElev * (1 - flyBlend) + (-0.82) * flyBlend;
      foreElev = foreElev * (1 - flyBlend) + (0.20) * flyBlend;
    } else if (beamInhale > 0 || beamBrace > 0) {
      lungeAmt += beamBrace * 0.18 - beamInhale * 0.28;
    }

    if (kaiju.clawTimer > 0 && kaiju.clawSide === side && kickAmt < 0.1) {
      const dur = kaiju.clawDuration || 0.44;
      const progress = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / dur));
      const split = kaiju.def.abilities.melee?.windUpRatio ?? 0.36;
      if (progress < split) {
        const ease = Math.sin((progress / split) * Math.PI * 0.5);
        lungeAmt = -0.80 * ease;
        raiseAmt += 10.5 * ease;
        swingYaw += side * 0.45 * ease;
        upperElev += 0.85 * ease;
        foreElev += 0.72 * ease;
      } else {
        const t = (progress - split) / (1 - split);
        if (t < 0.28) {
          const k = t / 0.28;
          lungeAmt = -0.80 + 2.15 * k;
          raiseAmt += 10.5 - 15.0 * k;
          swingYaw += side * (0.45 - 1.0 * k);
          upperElev += 0.85 - 1.15 * k;
          foreElev += 0.72 - 1.10 * k;
        } else {
          const k = (t - 0.28) / 0.72;
          lungeAmt = 1.35 * (1 - k);
          raiseAmt += -4.5 * (1 - k);
          swingYaw += -side * 0.55 * (1 - k);
          upperElev += -0.30 * (1 - k);
          foreElev += -0.38 * (1 - k);
        }
      }
    }
    return { lungeAmt, raiseAmt, swingYaw, upperElev, foreElev, foreInward };
  }

  function drawArm(renderer, shoulderX, shoulderY, shoulderZ, bodyYaw, side, pose) {
    const { swingYaw, upperElev, foreElev, foreInward } = pose;

    // Constant-length 2-bone Showa suit arms (lengthened slightly without overextending in overhead hops)
    const upperLen = 11.4 * S;
    const foreLen = 12.6 * S;

    renderer.pushSphere(shoulderX, shoulderY, shoulderZ, 7.6 * S, 7.4 * S, 7.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw);

    const armDirYaw = bodyYaw + swingYaw;
    const uCosE = Math.cos(upperElev), uSinE = Math.sin(upperElev);
    const uSinY = Math.sin(armDirYaw), uCosY = Math.cos(armDirYaw);
    const uFwdX = uSinY * uCosE, uFwdY = uSinE, uFwdZ = uCosY * uCosE;

    const elbowX = shoulderX + uFwdX * upperLen;
    const elbowY = shoulderY + uFwdY * upperLen;
    const elbowZ = shoulderZ + uFwdZ * upperLen;
    renderer.pushSphere((shoulderX + elbowX) * 0.5, (shoulderY + elbowY) * 0.5, (shoulderZ + elbowZ) * 0.5,
      6.8 * S, 6.8 * S, upperLen * 1.14, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, armDirYaw, -upperElev, 0);

    const forearmYaw = armDirYaw - foreInward;
    const fCosE = Math.cos(foreElev), fSinE = Math.sin(foreElev);
    const fSinY = Math.sin(forearmYaw), fCosY = Math.cos(forearmYaw);
    const fFwdX = fSinY * fCosE, fFwdY = fSinE, fFwdZ = fCosY * fCosE;

    const handX = elbowX + fFwdX * foreLen;
    const handY = elbowY + fFwdY * foreLen;
    const handZ = elbowZ + fFwdZ * foreLen;

    renderer.pushSphere(elbowX, elbowY, elbowZ, 7.2 * S, 7.2 * S, 7.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, forearmYaw, -foreElev, 0);
    renderer.pushSphere((elbowX + handX) * 0.5, (elbowY + handY) * 0.5, (elbowZ + handZ) * 0.5,
      6.6 * S, 6.6 * S, foreLen * 1.12, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, forearmYaw, -foreElev, 0);
    renderer.pushSphere(handX, handY, handZ, 5.8 * S, 5.4 * S, 6.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, forearmYaw, -foreElev, 0);

    const fRightX = fCosY, fRightZ = -fSinY;
    const clawPitch = Math.PI * 0.5 - foreElev;
    for (let c = -1.5; c <= 1.5; c += 1) {
      const spreadYaw = forearmYaw + c * 0.15;
      const kx = handX + fFwdX * (2.4 * S) + fRightX * (c * 1.42 * S);
      const ky = handY + fFwdY * (2.4 * S) - 0.15 * S;
      const kz = handZ + fFwdZ * (2.4 * S) + fRightZ * (c * 1.42 * S);
      renderer.pushSphere(kx, ky, kz, 1.95 * S, 1.85 * S, 2.3 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, spreadYaw, -foreElev, 0);
      renderer.pushClaw(kx + fFwdX * (0.8 * S), ky + fFwdY * (0.8 * S), kz + fFwdZ * (0.8 * S),
        spreadYaw, clawPitch, 0, 1.05 * S, 2.6 * S, 1.05 * S, 0.84, 0.82, 0.72, 1, 0);
    }
  }

  function drawShowaLeg(renderer, bodyX, baseY, bodyZ, side, legStride, swingFrac, danceLegLift, flyBlend, kickAmt, pivotY, walkYaw) {
    const sinY = Math.sin(walkYaw), cosY = Math.cos(walkYaw);
    const rightX = cosY, rightZ = -sinY;

    if (kickAmt > 0.01) {
      // Blend smoothly into compact twin forward dropkick legs (matched to true leg length)
      const hipBaseX = bodyX + rightX * (side * 10.2 * S);
      const hipBaseZ = bodyZ + rightZ * (side * 10.2 * S);
      const gHipY = baseY + 21.6 * SY;
      const kHipY = pivotY + 0.8 * SY;

      const uThighX = hipBaseX + sinY * ((legStride * 3.2 + 0.6) * S);
      const uThighY = gHipY;
      const uThighZ = hipBaseZ + cosY * ((legStride * 3.2 + 0.6) * S);
      const kThighX = hipBaseX + sinY * (6.2 * S);
      const kThighY = kHipY + 0.4 * SY;
      const kThighZ = hipBaseZ + cosY * (6.2 * S);

      const thighX = uThighX * (1 - kickAmt) + kThighX * kickAmt;
      const thighY = uThighY * (1 - kickAmt) + kThighY * kickAmt;
      const thighZ = uThighZ * (1 - kickAmt) + kThighZ * kickAmt;
      const thighPitch = (-legStride * 0.20) * (1 - kickAmt) + (-Math.PI * 0.48) * kickAmt;
      renderer.pushHiSphere(thighX, thighY, thighZ, 13.4 * S, 18.0 * SY, 15.2 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, walkYaw, thighPitch, 0);

      const kneeX = (hipBaseX + sinY * (2.4 * S)) * (1 - kickAmt) + (hipBaseX + sinY * (14.5 * S)) * kickAmt;
      const kneeY = (baseY + 13.8 * SY) * (1 - kickAmt) + (kHipY + 0.6 * SY) * kickAmt;
      const kneeZ = (hipBaseZ + cosY * (2.4 * S)) * (1 - kickAmt) + (hipBaseZ + cosY * (14.5 * S)) * kickAmt;
      renderer.pushHiSphere(kneeX, kneeY, kneeZ, 12.2 * S, 13.2 * SY, 13.2 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, walkYaw, thighPitch, 0);

      const calfX = (hipBaseX + sinY * (2.2 * S)) * (1 - kickAmt) + (hipBaseX + sinY * (22.0 * S)) * kickAmt;
      const calfY = (baseY + 7.4 * SY) * (1 - kickAmt) + (kHipY + 1.2 * SY) * kickAmt;
      const calfZ = (hipBaseZ + cosY * (2.2 * S)) * (1 - kickAmt) + (hipBaseZ + cosY * (22.0 * S)) * kickAmt;
      renderer.pushHiSphere(calfX, calfY, calfZ, 12.2 * S, 13.6 * SY, 13.2 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, walkYaw, thighPitch, 0);

      const footX = (hipBaseX + sinY * (3.2 * S)) * (1 - kickAmt) + (hipBaseX + sinY * (28.5 * S)) * kickAmt;
      const footY = (baseY + 2.6 * SY) * (1 - kickAmt) + (kHipY + 1.8 * SY) * kickAmt;
      const footZ = (hipBaseZ + cosY * (3.2 * S)) * (1 - kickAmt) + (hipBaseZ + cosY * (28.5 * S)) * kickAmt;
      const footPitch = (-1.34) * kickAmt;
      renderer.pushSphere(footX, footY, footZ, 12.2 * S, 8.8 * SY, 14.8 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, walkYaw, footPitch, 0);
      for (let toe = -1.5; toe <= 1.5; toe += 1) {
        const toeYaw = walkYaw + toe * 0.16;
        const tx = footX + sinY * (5.2 * S * (1 - kickAmt * 0.35)) + rightX * (toe * 2.4 * S);
        const ty = footY + (kickAmt > 0.2 ? (1.0 * SY) : (-1.2 * SY));
        const tz = footZ + cosY * (5.2 * S * (1 - kickAmt * 0.35)) + rightZ * (toe * 2.4 * S);
        renderer.pushClaw(tx + Math.sin(toeYaw) * (2.2 * S), ty, tz + Math.cos(toeYaw) * (2.2 * S),
          toeYaw, 1.54 - 1.36 * kickAmt, 0, 1.7 * S, 3.8 * S, 1.7 * S, 0.84, 0.82, 0.72, 1, 0);
      }
      return;
    }

    // Thick cylindrical "guy-in-a-suit" pillar legs (tucked cleanly under slimmer pelvis)
    const swingArc = Math.sin(swingFrac * Math.PI * 0.5);
    const liftY = swingFrac * 6.5 * S + danceLegLift + flyBlend * 3.5 * S;
    const toePitch = -swingArc * 0.18 + flyBlend * 0.55;
    const thighPitch = -legStride * 0.22 - (danceLegLift > 1 ? 0.28 : 0) - flyBlend * 0.42;
    const outYaw = walkYaw + side * (0.06 * (1 - flyBlend * 0.6));

    const hipX = bodyX + rightX * (side * (10.4 - flyBlend * 1.4) * S) - sinY * (0.6 * S);
    const hipZ = bodyZ + rightZ * (side * (10.4 - flyBlend * 1.4) * S) - cosY * (0.6 * S);

    const thighX = hipX + sinY * ((legStride * 3.8 + swingArc * 0.6 + 0.6 + flyBlend * 3.5) * S);
    const thighY = baseY + 21.6 * SY + liftY * 0.35;
    const thighZ = hipZ + cosY * ((legStride * 3.8 + swingArc * 0.6 + 0.6 + flyBlend * 3.5) * S);
    renderer.pushHiSphere(thighX, thighY, thighZ, 13.6 * S, 19.8 * SY, 15.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw, thighPitch, 0);

    const kneeX = hipX + sinY * ((legStride * 6.4 + swingArc * 1.8 + 2.6 + flyBlend * 7.5) * S);
    const kneeY = baseY + 14.0 * SY + liftY * 0.82;
    const kneeZ = hipZ + cosY * ((legStride * 6.4 + swingArc * 1.8 + 2.6 + flyBlend * 7.5) * S);
    renderer.pushHiSphere(kneeX, kneeY, kneeZ, 12.4 * S, 14.0 * SY, 13.4 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw);

    const calfX = hipX + sinY * ((legStride * 6.4 - swingArc * 0.7 + 2.2 + flyBlend * 8.5) * S);
    const calfY = baseY + 7.4 * SY + liftY * 0.90;
    const calfZ = hipZ + cosY * ((legStride * 6.4 - swingArc * 0.7 + 2.2 + flyBlend * 8.5) * S);
    renderer.pushHiSphere(calfX, calfY, calfZ, 12.6 * S, 14.8 * SY, 13.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, outYaw, toePitch * 0.4, 0);

    const footX = hipX + sinY * ((legStride * 6.8 - swingArc * 0.5 + 3.2 + flyBlend * 9.5) * S);
    const footY = baseY + 2.6 * SY + liftY;
    const footZ = hipZ + cosY * ((legStride * 6.8 - swingArc * 0.5 + 3.2 + flyBlend * 9.5) * S);
    renderer.pushSphere(footX, footY, footZ, 12.8 * S, 9.2 * SY, 15.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, toePitch, 0);

    for (let toe = -1.5; toe <= 1.5; toe += 1) {
      const toeYaw = outYaw + toe * 0.20;
      const tSin = Math.sin(toeYaw), tCos = Math.cos(toeYaw);
      const tx = footX + sinY * (5.8 * S) + rightX * (toe * 2.6 * S);
      const tz = footZ + cosY * (5.8 * S) + rightZ * (toe * 2.6 * S);
      const toeLift = liftY * 0.88 - swingArc * 1.1 * S;
      renderer.pushSphere(tx, baseY + 1.4 * SY + toeLift, tz, 4.0 * S, 4.0 * SY, 6.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, toeYaw, toePitch, 0);
      renderer.pushClaw(tx + tSin * (2.5 * S), baseY + 1.4 * SY + toeLift, tz + tCos * (2.5 * S),
        toeYaw, 1.54 + toePitch, 0, 1.75 * S, 3.8 * S, 1.75 * S, 0.84, 0.82, 0.72, 1, 0);
    }
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'showagodzilla',
    name: 'Showa Godzilla',
    title: '1965–1975 Showa Icon',
    description: 'Classic Showa "guy-in-a-suit" Godzilla with the 1965 jumping "Shie!" Victory Dance (R), 1973 Godzilla vs. Megalon tail-slide Flying Dropkick (T), and 1971 Hedorah Spacebar Atomic Breath flight!',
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
      height: 168,
      mouthHeight: 128,
      sweepHeight: 38,
      meleeHeight: 88,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 110,
      footstepShake: 4.0,
      footstepShakeDuration: 0.24,
      tailSegments: 12,
      tailSegmentLength: 13.0,
      tailBaseY: 32.0,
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
        kind: 'dropkick',
        key: 'T',
        id: 'showa-flying-dropkick',
        name: 'Flying Dropkick',
        description: 'Defy gravity and slide feet-first toward the cursor on your tail in the 1973 Godzilla vs. Megalon dropkick!',
        cooldown: 1.9,
        energyCost: 18,
        duration: 1.08,
        speed: 560,
        range: 165,
        damage: 230,
        shake: 10.5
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
      const dk = kaiju.activeDropkick;
      const dkProg = dk ? Math.max(0, Math.min(1, dk.elapsed / dk.duration)) : 0;
      const kickAmt = dk
        ? (dkProg < 0.14 ? Math.sin((dkProg / 0.14) * Math.PI * 0.5)
          : dkProg > 0.84 ? Math.sin(((1 - dkProg) / 0.16) * Math.PI * 0.5) : 1.0)
        : 0;

      const danceActive = Boolean(!dk && kaiju.roarTimer > 0 && kaiju.roarDuration > 0);
      const danceProg = danceActive ? Math.max(0, Math.min(1, 1 - kaiju.roarTimer / kaiju.roarDuration)) : 0;
      const hopPhase = danceProg * 3.0;
      const hopIdx = Math.min(2, Math.floor(hopPhase));
      const hopU = hopPhase - hopIdx;
      const hopArc = danceActive ? Math.sin(hopU * Math.PI) : 0;
      const danceDir = (hopIdx % 2 === 0) ? 1 : -1;
      const danceJumpY = hopArc * 26.0 * S;
      const danceLegLift = hopArc * 8.5 * S;
      const roarAmt = danceActive ? Math.sin(danceProg * Math.PI) : (kickAmt * 0.55);

      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const beamInhale = (beamRatio > 0.005 && !beamFiring && !beamRecovering) ? Math.sin(Math.min(1, beamRatio / 0.85) * Math.PI) : 0;
      const beamBrace = beamFiring ? 1.0 : beamRecovering ? beamRatio : Math.max(0, (beamRatio - 0.65) / 0.35);

      const flyBlend = Math.min(1, kaiju.y / 38) * (1 - kickAmt);
      const grounded = 1 - Math.min(1, kaiju.y / 38);
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded * (danceActive ? 0.15 : 1) * (1 - kickAmt);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = (kaiju.sprintIntensity || 0) * grounded * (1 - kickAmt);

      // In Spacebar breath-flight, turn 180° around so Godzilla faces backward firing Atomic Breath to fly!
      const flightTurnBlend = flyBlend * (beamFiring ? 0 : 1);
      const visualYaw = kaiju.yaw + Math.PI * flightTurnBlend;

      const leftPose = computeArmPose(kaiju, -1, danceActive, danceDir, hopArc, kickAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, flyBlend);
      const rightPose = computeArmPose(kaiju, 1, danceActive, danceDir, hopArc, kickAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, flyBlend);
      const activeArmLunge = (kaiju.clawTimer > 0 && kickAmt < 0.1)
        ? (kaiju.clawSide === -1 ? leftPose.lungeAmt : rightPose.lungeAmt) * (-kaiju.clawSide * 0.24)
        : 0;

      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - beamBrace - beamInhale - (danceActive ? 1 : 0) - flyBlend - kickAmt - (kaiju.clawTimer > 0 ? 0.85 : 0));
      const breathIn = (Math.sin(time * 1.7) * 0.5 + 0.5) * idleBlend;
      const chestInhale = breathIn + beamInhale * 0.85;
      const breathRise = chestInhale * 1.05 * SY;
      const chestExpand = 1 + chestInhale * 0.032;

      const lateralSway = -stride * 4.2 * S * (1 - beamBrace * 0.5 - flyBlend * 0.8 - kickAmt);
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt - beamBrace * 1.4 - sprintInt * 1.0) * S + danceJumpY;
      const walkRoll = stride * 0.05 * (1 - beamBrace * 0.4) * (1 - kickAmt) + (danceActive ? danceDir * hopArc * 0.14 : 0);
      const basePitch = 0.02 * walkInt + sprintInt * 0.12 - beamInhale * 0.10 + beamBrace * 0.12 + flyBlend * 0.44;
      const kickPitch = -1.28 * kickAmt;
      const walkPitch = basePitch * (1 - kickAmt) + kickPitch;
      const walkTwist = -stride * 0.07 * (1 - beamBrace * 0.5) * (1 - kickAmt);

      const bodyYaw = visualYaw + activeArmLunge + walkTwist;
      const kSin = Math.sin(visualYaw), kCos = Math.cos(visualYaw);
      const kRightX = kCos, kRightZ = -kSin;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      // Rigid hip-pivot transform rotating upper suit smoothly backward during the 1973 Flying Dropkick!
      const pivotY = baseY + (20.0 + kickAmt * 15.5) * SY;
      const kpCos = Math.cos(kickPitch), kpSin = Math.sin(kickPitch);
      const dpX = (f, u, l) => bodyX + sinY * (f * kpCos + u * kpSin) + rightX * l;
      const dpY = (f, u) => pivotY + (-f * kpSin + u * kpCos);
      const dpZ = (f, u, l) => bodyZ + cosY * (f * kpCos + u * kpSin) + rightZ * l;

      const shadowScale = Math.max(0.36, 1 - (kaiju.y + danceJumpY) / 380);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 48 * S * shadowScale, 0.3, 48 * S * shadowScale, 0.03, 0.04, 0.06, 0.44 * shadowScale, 0);

      // 1. Thinner, Shorter Showa Suit Tail (curves under him in Breath Flight, or drags flat on the ground in Flying Dropkick!)
      const tailLen = kaiju.tail.length;
      const tailBaseY = kaiju.def.stats.tailBaseY ?? 32.0;
      let prevTx = dpX(-3.0 * S, tailBaseY - 20.0 * SY, 0);
      let prevTy = dpY(-3.0 * S, tailBaseY - 20.0 * SY);
      let prevTz = dpZ(-3.0 * S, tailBaseY - 20.0 * SY, 0);
      for (let i = 0; i < tailLen; i++) {
        const t = i / (tailLen - 1);
        const r = 13.4 * S * (1 - t * 0.80);
        const seg = kaiju.tail[i];
        let sx, sy, sz;
        if (kickAmt > 0.01) {
          // 1973 Godzilla vs. Megalon tail-slide: shorter tail drops down to the ground & drags behind his hovering hips!
          const dragBack = (-8.0 - t * 72.0) * S;
          const dragY = (baseY + 13.0 * SY) * Math.max(0, 1 - t * 3.8) + (kaiju.y + 4.5 + (1 - t) * 3.0) * Math.min(1, t * 3.8);
          const dtx = bodyX + sinY * dragBack;
          const dtz = bodyZ + cosY * dragBack;
          sx = seg.x * (1 - kickAmt) + dtx * kickAmt;
          sy = (seg.y + verticalHeave) * (1 - kickAmt) + dragY * kickAmt;
          sz = seg.z * (1 - kickAmt) + dtz * kickAmt;
        } else if (flyBlend > 0.01) {
          // Iconic 1971 Godzilla vs. Hedorah under-slung sled tail: dips below pelvis & curves forward under tucked feet!
          const underArc = Math.sin(t * Math.PI * 0.88);
          const alongBelly = (-5.0 + Math.pow(t, 1.05) * 38.0) * S;
          const underY = baseY + tailBaseY * (1 - t * 0.95) - underArc * 23.0 * SY;
          const ftx = bodyX + sinY * alongBelly;
          const ftz = bodyZ + cosY * alongBelly;
          const danceWag = danceActive ? Math.sin(danceProg * Math.PI * 6 - i * 0.35) * 4.0 * t * S : 0;
          sx = seg.x * (1 - flyBlend) + ftx * flyBlend + rightX * danceWag;
          sy = (seg.y + verticalHeave) * (1 - flyBlend) + underY * flyBlend;
          sz = seg.z * (1 - flyBlend) + ftz * flyBlend + rightZ * danceWag;
        } else {
          const danceWag = danceActive ? Math.sin(danceProg * Math.PI * 6 - i * 0.35) * 4.8 * t * S : 0;
          sx = seg.x + rightX * danceWag;
          sy = seg.y + verticalHeave + (danceActive ? hopArc * 4.0 * (1 - t) * S : 0);
          sz = seg.z + rightZ * danceWag;
        }
        const segYaw = Math.atan2(prevTx - sx, prevTz - sz);
        const segLenZ = Math.max(r * 2.0, 16.5 * S);
        if (i < 5) {
          renderer.pushHiSphere(sx, sy, sz, r * 1.16, r * 1.12, segLenZ, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, segYaw);
        } else {
          renderer.pushSphere(sx, sy, sz, r * 1.16, r * 1.12, segLenZ, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, segYaw);
        }
        if (i < tailLen - 1) {
          const finPitch = -0.18 + flyBlend * (t < 0.45 ? -1.4 : -2.2);
          drawShowaFin(renderer, sx, sy + r * (0.50 - flyBlend * 0.9), sz, segYaw, finPitch, 0, 6.4 * S * (1 - t * 0.66));
        }
        prevTx = sx; prevTy = sy; prevTz = sz;
      }

      // 2. Cylindrical "Guy-in-a-Suit" Pillar Legs (or thrust forward feet-first in Dropkick!)
      const leftSwingFrac = Math.pow(Math.max(0, swingVel), 0.78) * walkInt;
      const rightSwingFrac = Math.pow(Math.max(0, -swingVel), 0.78) * walkInt;
      drawShowaLeg(renderer, bodyX, baseY, bodyZ, -1, stride, leftSwingFrac, danceActive && danceDir === 1 ? danceLegLift : danceLegLift * 0.45, flyBlend, kickAmt, pivotY, visualYaw + walkTwist * 0.2);
      drawShowaLeg(renderer, bodyX, baseY, bodyZ, 1, -stride, rightSwingFrac, danceActive && danceDir === -1 ? danceLegLift : danceLegLift * 0.45, flyBlend, kickAmt, pivotY, visualYaw + walkTwist * 0.2);

      // 3. Slimmer-Hipped Upright "Guy-in-a-Suit" Torso & Olive-Grey Scute Plates (pivots backward on Dropkick)
      renderer.pushHiSphere(dpX(-0.6 * S, 3.0 * SY, 0), dpY(-0.6 * S, 3.0 * SY), dpZ(-0.6 * S, 3.0 * SY, 0), 24.6 * S, 27.6 * SY, 27.4 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.55);
      renderer.pushHiSphere(dpX(0, 10.6 * SY + breathRise * 0.35, 0), dpY(0, 10.6 * SY + breathRise * 0.35), dpZ(0, 10.6 * SY + breathRise * 0.35, 0), 24.6 * S * (1 + chestInhale * 0.02), 27.8 * SY, 26.8 * S * (1 + chestInhale * 0.025), HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.80);
      renderer.pushHiSphere(dpX(1.2 * S, 18.4 * SY + breathRise * 0.72, 0), dpY(1.2 * S, 18.4 * SY + breathRise * 0.72), dpZ(1.2 * S, 18.4 * SY + breathRise * 0.72, 0), 24.2 * S * chestExpand, 26.8 * SY, 25.8 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(dpX(2.4 * S, 26.2 * SY + breathRise, walkRoll * 12 * S), dpY(2.4 * S, 26.2 * SY + breathRise), dpZ(2.4 * S, 26.2 * SY + breathRise, walkRoll * 12 * S), 20.8 * S * chestExpand, 20.0 * SY, 21.2 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 1.15);

      const upperFwdShift = (beamBrace * 3.4 - beamInhale * 1.8 + sprintInt * 3.0 + breathIn * 0.3) * S * (1 - kickAmt);
      const upperLatShift = walkRoll * 12 * S;

      for (const side of SIDE_PAIR) {
        const rollY = side * walkRoll * 7 * SY + breathRise;
        const pU = 23.6 * SY + rollY;
        const pF = 6.8 * S + upperFwdShift;
        const pL = upperLatShift + side * 5.2 * S;
        renderer.pushSphere(dpX(pF, pU, pL), dpY(pF, pU), dpZ(pF, pU, pL),
          9.6 * S * chestExpand, 8.8 * SY, 9.8 * S * chestExpand, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);

        const trU = 28.0 * SY + rollY;
        const trF = 3.2 * S + upperFwdShift;
        const trL = upperLatShift + side * 5.6 * S;
        renderer.pushHiSphere(dpX(trF, trU, trL), dpY(trF, trU), dpZ(trF, trU, trL),
          9.2 * S, 7.6 * SY, 9.6 * S, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      for (let s = 0; s < 6; s++) {
        const t = s / 5;
        const su = (-2.0 + t * 28.0) * SY + breathRise * t;
        const sf = (11.2 - Math.abs(t * 5.0 - 2.0) * 0.8 + chestInhale * Math.sin(t * Math.PI * 0.85) * 0.9) * S + upperFwdShift * t;
        const sl = upperLatShift * t;
        const sw = (14.4 - t * 3.4) * S * (1 + chestInhale * 0.025 * t);
        renderer.pushSphere(dpX(sf, su, sl), dpY(sf, su), dpZ(sf, su, sl),
          sw, 5.2 * SY, 8.6 * S, SCUTE_R, SCUTE_G, SCUTE_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      // 4. Slimmer-Shouldered Showa Suit Arms (shrug naturally up on Victory Dance jumps!)
      for (const side of SIDE_PAIR) {
        const pose = side === -1 ? leftPose : rightPose;
        const danceShrug = danceActive ? (hopArc * 7.8 * SY) : 0;
        const sU = 24.0 * SY + breathRise + side * walkRoll * 9 * SY + danceShrug;
        const sF = 3.8 * S + upperFwdShift;
        const sL = upperLatShift + side * 9.0 * S;
        drawArm(renderer, dpX(sF, sU, sL), dpY(sF, sU), dpZ(sF, sU, sL), bodyYaw, side, pose);
      }

      // 5. Classic 1965–1975 Showa 3-Row Individual Coral Dorsal Plates (fanned radially outward along back curve, NO glow!)
      const spineLayout = [
        { backZ: -12.6, yOff: 5.0,  size: 9.4,  pitch: -1.24 },
        { backZ: -11.6, yOff: 12.2, size: 13.0, pitch: -1.16 },
        { backZ: -10.0, yOff: 19.6, size: 16.0, pitch: -1.06 },
        { backZ:  -7.0, yOff: 27.2, size: 16.6, pitch: -0.94 },
        { backZ:  -3.6, yOff: 33.8, size: 12.4, pitch: -0.82 },
        { backZ:  -1.0, yOff: 39.6, size: 8.8,  pitch: -0.72 },
        { backZ:   1.1, yOff: 44.6, size: 6.0,  pitch: -0.62 }
      ];
      for (let idx = 0; idx < spineLayout.length; idx++) {
        const sp = spineLayout[idx];
        const spineT = idx / (spineLayout.length - 1);
        const spF = sp.backZ * S + upperFwdShift * spineT;
        const spU = sp.yOff * SY + breathRise * (0.25 + 0.75 * spineT);
        const spL = upperLatShift * spineT;
        const px = dpX(spF, spU, spL);
        const py = dpY(spF, spU);
        const pz = dpZ(spF, spU, spL);
        drawShowaFin(renderer, px, py, pz, bodyYaw, sp.pitch + walkPitch, walkRoll, sp.size * S);

        if (idx >= 1 && idx <= 5) {
          const sideDist = (4.2 + (idx === 3 ? 0.8 : 0)) * S;
          drawShowaFin(renderer, dpX(spF + 1.0 * S, spU - 0.8 * SY, spL - sideDist), dpY(spF + 1.0 * S, spU - 0.8 * SY), dpZ(spF + 1.0 * S, spU - 0.8 * SY, spL - sideDist),
            bodyYaw, sp.pitch + 0.04 + walkPitch, 0.28 + walkRoll, sp.size * 0.42 * S);
          drawShowaFin(renderer, dpX(spF + 1.0 * S, spU - 0.8 * SY, spL + sideDist), dpY(spF + 1.0 * S, spU - 0.8 * SY), dpZ(spF + 1.0 * S, spU - 0.8 * SY, spL + sideDist),
            bodyYaw, sp.pitch + 0.04 + walkPitch, -0.28 + walkRoll, sp.size * 0.42 * S);
        }
      }

      // 6. Taller, Slimmer-Shouldered Upright Showa Neck Stack
      for (let n = 0; n < 8; n++) {
        const t = n / 7;
        const neckReachFwd = (2.4 + t * (4.4 - danceActive * 0.6 + beamBrace * 3.0 - beamInhale * 1.4 + sprintInt * 3.4 - flyBlend * 1.2)) * S;
        const neckReachY = (27.5 + t * (19.5 + (danceActive ? hopArc * 2.0 : 0) - beamBrace * 1.4 - sprintInt * 3.0 - flyBlend * 3.2)) * SY + breathRise;
        const nx = dpX(upperFwdShift * (0.4 + 0.6 * t) + neckReachFwd, neckReachY, upperLatShift * (0.4 + 0.6 * t));
        const ny = dpY(upperFwdShift * (0.4 + 0.6 * t) + neckReachFwd, neckReachY);
        const nz = dpZ(upperFwdShift * (0.4 + 0.6 * t) + neckReachFwd, neckReachY, upperLatShift * (0.4 + 0.6 * t));
        const nr = (15.2 - t * 5.4) * S;
        const nh = (11.6 - t * 2.0) * SY;
        renderer.pushSphere(nx, ny, nz, nr, nh, nr * 1.12, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, walkPitch * 0.4, 0);
      }

      // 7. Classic 1965–1975 Showa Suit Head: Upright Placement, Rounded Frog-Snout, Arched Brows & Goofy Big White Eyes!
      const HS = S * 0.82;
      const idleLookYaw = Math.sin(time * 0.65) * 0.03 * idleBlend;
      const headYaw = visualYaw + activeArmLunge * 0.6 + walkTwist * 0.35 + idleLookYaw + (danceActive ? danceDir * hopArc * 0.14 : 0);
      const headPitch = -roarAmt * 0.16 - beamInhale * 0.20 + beamBrace * 0.04 + basePitch * 0.25 + flyBlend * 0.12 - breathIn * 0.02 + (kickPitch + 0.32 * kickAmt);
      const headRoll = walkRoll * 0.35 + (danceActive ? danceDir * hopArc * 0.16 : 0);
      const hSin = Math.sin(headYaw), hCos = Math.cos(headYaw);
      const hRightX = hCos, hRightZ = -hSin;
      const hpCos = Math.cos(headPitch), hpSin = Math.sin(headPitch);
      const hFwdX = hSin * hpCos, hFwdY = -hpSin, hFwdZ = hCos * hpCos;
      const hUpX = hSin * hpSin, hUpY = hpCos, hUpZ = hCos * hpSin;

      const headF = upperFwdShift + (8.8 + beamBrace * 3.2 - beamInhale * 1.6 + sprintInt * 3.6 - flyBlend * 1.2) * S;
      const headU = (48.2 + (danceActive ? hopArc * 2.5 : 0) - beamBrace * 1.6 - sprintInt * 3.0 - flyBlend * 3.0) * SY + breathRise * 1.05;
      const headX = dpX(headF, headU, upperLatShift);
      const headY = dpY(headF, headU);
      const headZ = dpZ(headF, headU, upperLatShift);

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
        renderer.pushSphere(headX + hFwdX * (5.0 * HS) + hRightX * (side * 3.1 * HS) + hUpX * browUp,
          headY + hFwdY * (5.0 * HS) + hUpY * browUp,
          headZ + hFwdZ * (5.0 * HS) + hRightZ * (side * 3.1 * HS) + hUpZ * browUp,
          4.2 * HS, 1.85 * HS, 4.6 * HS, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, headYaw - side * 0.12, 0.06 + headPitch, -side * 0.16 + headRoll);
        renderer.pushSphere(headX + hFwdX * (5.9 * HS) + hRightX * (side * 3.15 * HS) + hUpX * eyeUp,
          headY + hFwdY * (5.9 * HS) + hUpY * eyeUp,
          headZ + hFwdZ * (5.9 * HS) + hRightZ * (side * 3.15 * HS) + hUpZ * eyeUp,
          2.65 * HS, 2.20 * HS, 2.35 * HS, 0.98, 0.98, 0.94, 1, 0.26, headYaw - side * 0.10, headPitch);
        renderer.pushSphere(headX + hFwdX * (6.9 * HS) + hRightX * (side * 2.82 * HS) + hUpX * eyeUp,
          headY + hFwdY * (6.9 * HS) + hUpY * eyeUp,
          headZ + hFwdZ * (6.9 * HS) + hRightZ * (side * 2.82 * HS) + hUpZ * eyeUp,
          1.15 * HS, 1.30 * HS, 1.10 * HS, 0.02, 0.02, 0.03, 1, 0, headYaw - side * 0.10, headPitch);
      }

      // Upper fangs + hinged rounded lower jaw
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
