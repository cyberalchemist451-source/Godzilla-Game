window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const S = 1.88; // Base horizontal scale
  const V = 1.24; // Vertical stretch so Godzilla stands tall rather than squished under high gravity
  const SY = S * V;
  const SKIN = -1.0; // Signals shader to apply creature-local lumpy keloid/scale skin bump mapping

  function calcSpineGlow(orderFrac, beamRatio, beamFiring, roarAmt, time) {
    if (beamRatio > 0.005) {
      if (beamFiring) {
        const ripple = 0.08 * Math.sin((time || 0) * 18 - orderFrac * 10);
        return Math.max(0, Math.min(1, 0.92 + ripple));
      }
      const waveFront = beamRatio * 1.14;
      return Math.max(0, Math.min(1, (waveFront - orderFrac) * 5.2));
    }
    return roarAmt * 0.28;
  }

  function drawTohoFin(renderer, x, y, z, yaw, pitch, roll, size, glow, burnAmt = 0, flash = 0) {
    const isBurn = burnAmt > 0.05 || flash > 0.04;
    const effBurn = Math.max(burnAmt, flash);
    const effGlow = isBurn ? Math.max(glow, effBurn * 0.72, flash) : glow;
    const isLit = effGlow > 0.06;
    let r, g, b;
    if (isBurn) {
      // 1995 Burning Godzilla superheated volcanic crimson-orange (blinding white-gold during Meltdown Pulse!)
      const bMix = effBurn;
      const bR = isLit ? 0.14 + effGlow * 0.28 : 0.20;
      const bG = isLit ? 0.30 + effGlow * 0.62 : 0.24;
      const bB = isLit ? 0.44 + effGlow * 0.56 : 0.26;
      const fR = 0.92 + effGlow * 0.08;
      const fG = Math.min(1, 0.20 + effGlow * 0.44 + flash * 0.38);
      const fB = Math.min(1, 0.03 + effGlow * 0.08 + flash * 0.52);
      r = bR * (1 - bMix) + fR * bMix;
      g = bG * (1 - bMix) + fG * bMix;
      b = bB * (1 - bMix) + fB * bMix;
    } else {
      r = isLit ? 0.14 + effGlow * 0.28 : 0.20;
      g = isLit ? 0.30 + effGlow * 0.62 : 0.24;
      b = isLit ? 0.44 + effGlow * 0.56 : 0.26;
    }
    const em = effGlow > 0.05 ? Math.min(1, effGlow * 1.05 + flash * 0.4) : 0;

    renderer.pushTohoFin(x, y, z, yaw, pitch, roll, size * 0.22, size, size * 0.74, r, g, b, 1, em);

    if (effGlow > 0.12) {
      const cr = isBurn ? 1.0 : 0.75;
      const cg = isBurn ? Math.min(1, 0.68 + effGlow * 0.26 + flash * 0.15) : 0.96;
      const cb = isBurn ? Math.min(1, 0.16 + effGlow * 0.32 + flash * 0.55) : 1.0;
      renderer.pushTohoFin(x, y + 1.5, z, yaw, pitch, roll, size * 0.11, size * 0.78, size * 0.44, cr, cg, cb, 1, 1.0);
    } else if (size > 24) {
      renderer.pushTohoFin(x, y + 1, z, yaw, pitch, roll, size * 0.11, size * 0.88, size * 0.48, 0.29, 0.33, 0.34, 1, 0);
    }
  }

  function computeArmPose(kaiju, side, roarAmt, stride, walkIntensity, beamGather = 0, beamBrace = 0, sprintInt = 0, breathIn = 0) {
    let lungeAmt = -side * stride * 0.22 * walkIntensity + sprintInt * 0.16 + breathIn * 0.04;
    let raiseAmt = roarAmt * 9.5 + Math.abs(stride) * 1.2 * walkIntensity + beamGather * 4.8 + beamBrace * 2.4 + sprintInt * 1.6 + breathIn * 1.55;
    let swingYaw = side * (0.55 * roarAmt + beamGather * 0.44 + beamBrace * 0.88 - sprintInt * 0.12 + breathIn * 0.045);
    if (beamGather > 0 || beamBrace > 0) {
      lungeAmt += beamBrace * 0.14 - beamGather * 0.28;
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

  function drawMuscularArm(renderer, shoulderX, shoulderY, shoulderZ, bodyYaw, side, pose, burnAmt = 0, burnPulse = 0, flash = 0, burnShaderEm = SKIN) {
    const sinY = Math.sin(bodyYaw);
    const cosY = Math.cos(bodyYaw);
    const rightX = cosY;
    const rightZ = -sinY;
    const { lungeAmt, raiseAmt, swingYaw } = pose;
    const sMul = 1 - burnAmt * 0.32;
    const hasFlash = flash > 0.12;
    const hR = (0.18 * sMul) * (1 - flash) + 1.0 * flash;
    const hG = (0.23 * sMul) * (1 - flash) + (0.30 + flash * 0.42) * flash;
    const hB = (0.20 * sMul) * (1 - flash) + (0.03 + flash * 0.28) * flash;
    const hEm = hasFlash ? Math.min(1.0, 0.40 + flash * 0.65) : (burnAmt > 0.04 ? burnShaderEm : SKIN);

    // Compact sloping shoulder (seated tightly into upper ribcage without giant lateral deltoid spheres)
    renderer.pushSphere(shoulderX, shoulderY, shoulderZ, 9.4 * S, 9.6 * S, 10.0 * S, hR, hG, hB, 1, hEm, bodyYaw);

    const armDirYaw = bodyYaw + swingYaw;
    const aSin = Math.sin(armDirYaw);
    const aCos = Math.cos(armDirYaw);
    const aRightX = aCos;
    const aRightZ = -aSin;

    // Proportional Toho upper arm held naturally close to chest
    const elbowX = shoulderX + rightX * (side * 1.4 * S) + aSin * ((3.6 + lungeAmt * 5.2) * S);
    const elbowY = shoulderY - (6.0 - raiseAmt * 0.50) * S;
    const elbowZ = shoulderZ + rightZ * (side * 1.4 * S) + aCos * ((3.6 + lungeAmt * 5.2) * S);
    renderer.pushSphere(
      (shoulderX + elbowX) * 0.5, (shoulderY + elbowY) * 0.5, (shoulderZ + elbowZ) * 0.5,
      7.8 * S, 9.8 * S, 8.6 * S, hR, hG, hB, 1, hEm, armDirYaw
    );

    // Muscular forearm & wrist tapering to chest-level clawed hands
    const handX = elbowX - aRightX * (side * 1.2 * S) + aSin * ((7.2 + lungeAmt * 11.4) * S);
    const handY = elbowY - (1.0 - raiseAmt * 0.45) * S;
    const handZ = elbowZ - aRightZ * (side * 1.2 * S) + aCos * ((7.2 + lungeAmt * 11.4) * S);
    const forearmYaw = armDirYaw - side * 0.16;

    renderer.pushSphere(elbowX, elbowY, elbowZ, 7.4 * S, 7.4 * S, 7.6 * S, hR * 0.96, hG * 0.96, hB * 0.96, 1, hEm, forearmYaw);
    renderer.pushSphere(
      (elbowX + handX) * 0.5, (elbowY + handY) * 0.5, (elbowZ + handZ) * 0.5,
      6.8 * S, 6.6 * S, 10.6 * S, hR, hG, hB, 1, hEm, forearmYaw
    );
    renderer.pushSphere(handX, handY, handZ, 5.8 * S, 5.2 * S, 6.4 * S, hR * 0.92, hG * 0.92, hB * 0.92, 1, hEm, forearmYaw);

    // Classic 1995 Burning Godzilla glowing molten thermal patches + volumetric furnace halo over shoulders & upper arms
    if (burnAmt > 0.05) {
      const bEm = 0.72 + burnPulse * 0.26;
      renderer.pushSphere(
        shoulderX + rightX * (side * 2.2 * S) + sinY * (2.6 * S), shoulderY + 0.6 * S, shoulderZ + rightZ * (side * 2.2 * S) + cosY * (2.6 * S),
        5.8 * S * burnAmt, 6.2 * S * burnAmt, 6.4 * S * burnAmt,
        1.0, 0.28 + burnPulse * 0.22, 0.04, 1, bEm, bodyYaw
      );
      renderer.pushSphere(
        (shoulderX + elbowX) * 0.5 + aRightX * (side * 1.9 * S) + aSin * (1.2 * S),
        (shoulderY + elbowY) * 0.5,
        (shoulderZ + elbowZ) * 0.5 + aRightZ * (side * 1.9 * S) + aCos * (1.2 * S),
        4.6 * S * burnAmt, 6.0 * S * burnAmt, 5.2 * S * burnAmt,
        1.0, 0.22 + burnPulse * 0.18, 0.03, 1, bEm * 0.92, armDirYaw
      );
      if (renderer.pushGlowSphere) {
        const gAlpha = (0.28 + burnPulse * 0.14) * burnAmt;
        renderer.pushGlowSphere(
          shoulderX + rightX * (side * 2.5 * S) + sinY * (2.6 * S), shoulderY + 0.6 * S, shoulderZ + rightZ * (side * 2.5 * S) + cosY * (2.6 * S),
          8.2 * S * burnAmt, 9.6 * S * burnAmt, 8.6 * S * burnAmt,
          1.0, 0.24 + burnPulse * 0.12, 0.02, gAlpha, 2.0, bodyYaw
        );
        renderer.pushGlowSphere(
          (shoulderX + elbowX) * 0.5 + aRightX * (side * 2.0 * S) + aSin * (1.2 * S),
          (shoulderY + elbowY) * 0.5,
          (shoulderZ + elbowZ) * 0.5 + aRightZ * (side * 2.0 * S) + aCos * (1.2 * S),
          6.4 * S * burnAmt, 7.8 * S * burnAmt, 6.8 * S * burnAmt,
          1.0, 0.20 + burnPulse * 0.10, 0.015, gAlpha * 0.85, 2.0, armDirYaw
        );
      }
    }

    // 4 sculpted fingers + knuckle joints + curved claws
    const fSin = Math.sin(forearmYaw);
    const fCos = Math.cos(forearmYaw);
    const fRightX = fCos;
    const fRightZ = -fSin;
    for (let c = -1.5; c <= 1.5; c += 1) {
      const spreadYaw = forearmYaw + c * 0.14;
      const kx = handX + fSin * (2.4 * S) + fRightX * (c * 1.42 * S);
      const kz = handZ + fCos * (2.4 * S) + fRightZ * (c * 1.42 * S);
      renderer.pushSphere(kx, handY - 0.25 * S, kz, 1.95 * S, 1.85 * S, 2.4 * S, 0.15, 0.19, 0.17, 1, SKIN, spreadYaw);
      renderer.pushClaw(
        kx + fSin * (0.75 * S),
        handY - 0.25 * SY,
        kz + fCos * (0.75 * S),
        spreadYaw, 1.72, 0,
        1.05 * S, 2.75 * S, 1.05 * S,
        0.66, 0.68, 0.62, 1, 0
      );
    }
  }

  function drawTohoLeg(renderer, kaiju, side, legStride, swingFrac, hipShiftX, hipShiftZ, hipDropY, walkYaw, burnAmt = 0, burnPulse = 0, flash = 0, burnShaderEm = SKIN) {
    const legYaw = walkYaw;
    const sinY = Math.sin(legYaw);
    const cosY = Math.cos(legYaw);
    const rightX = cosY;
    const rightZ = -sinY;
    const baseY = kaiju.y;
    const sMul = 1 - burnAmt * 0.32;
    const hasFlash = flash > 0.12;
    const hR = (0.17 * sMul) * (1 - flash) + 1.0 * flash;
    const hG = (0.215 * sMul) * (1 - flash) + (0.30 + flash * 0.42) * flash;
    const hB = (0.19 * sMul) * (1 - flash) + (0.03 + flash * 0.28) * flash;
    const hEm = hasFlash ? Math.min(1.0, 0.40 + flash * 0.65) : (burnAmt > 0.04 ? burnShaderEm : SKIN);

    // Smooth knee-bending swing lift (peaks mid-swing, plants flat at zero on heel strike)
    const swingArc = Math.sin(swingFrac * Math.PI * 0.5);
    const liftY = swingFrac * 6.8 * S;
    const toePitch = -swingArc * 0.20;
    const thighPitch = -legStride * 0.26;
    const outYaw = legYaw + side * 0.08;

    // Couple hip sockets tightly to lower pelvis (0.85 sway) outside the narrower waist to prevent body clipping
    const hipX = kaiju.x + hipShiftX * 0.85 + rightX * (side * 11.4 * S) - sinY * (1.2 * S);
    const hipZ = kaiju.z + hipShiftZ * 0.85 + rightZ * (side * 11.4 * S) - cosY * (1.2 * S);

    // Muscular Heisei thigh pivoting naturally from outer hip socket (stays clear of torso scutes)
    const thighX = hipX + sinY * ((legStride * 4.4 + swingArc * 0.8 + 0.8) * S);
    const thighY = baseY + 21.4 * SY + hipDropY * 0.65 + liftY * 0.32;
    const thighZ = hipZ + cosY * ((legStride * 4.4 + swingArc * 0.8 + 0.8) * S);
    const thighEm = (!hasFlash && burnAmt > 0.04) ? Math.max(-2.78, hEm - 0.28 * burnAmt) : hEm;
    renderer.pushHiSphere(thighX, thighY, thighZ, 13.8 * S, 24.5 * SY, 19.8 * S, hR, hG, hB, 1, thighEm, outYaw, thighPitch, 0);

    // Classic 1995 Burning Godzilla glowing molten thigh patches + volcanic heat aura over outer thighs!
    if (burnAmt > 0.05) {
      const bEm = 0.78 + burnPulse * 0.20;
      renderer.pushSphere(
        thighX + rightX * (side * 4.6 * S) + sinY * (4.4 * S), thighY + 1.8 * SY, thighZ + rightZ * (side * 4.6 * S) + cosY * (4.4 * S),
        7.8 * S * burnAmt, 14.5 * SY * burnAmt, 12.2 * S * burnAmt,
        1.0, 0.26 + burnPulse * 0.22, 0.03, 1, bEm, outYaw, thighPitch, 0
      );
      renderer.pushSphere(
        thighX + rightX * (side * 5.2 * S) + sinY * (5.2 * S), thighY + 2.2 * SY, thighZ + rightZ * (side * 5.2 * S) + cosY * (5.2 * S),
        4.6 * S * burnAmt, 9.2 * SY * burnAmt, 7.6 * S * burnAmt,
        1.0, 0.68 + burnPulse * 0.22, 0.14, 1, 0.96, outYaw, thighPitch, 0
      );
      if (renderer.pushGlowSphere) {
        const thAlpha = (0.30 + burnPulse * 0.14) * burnAmt;
        renderer.pushGlowSphere(
          thighX + rightX * (side * 5.2 * S) + sinY * (4.4 * S), thighY + 1.6 * SY, thighZ + rightZ * (side * 5.2 * S) + cosY * (4.4 * S),
          10.5 * S * burnAmt, 17.5 * SY * burnAmt, 13.5 * S * burnAmt,
          1.0, 0.24 + burnPulse * 0.14, 0.02, thAlpha, 2.0, outYaw, thighPitch, 0
        );
      }
    }

    // Bending knee leading shin forward during swing & flexing softly at footplant weight settle
    const kneeX = hipX + sinY * ((legStride * 7.2 + swingArc * 2.2 + 3.8) * S);
    const kneeY = baseY + 13.4 * SY + hipDropY * 0.35 + liftY * 0.85;
    const kneeZ = hipZ + cosY * ((legStride * 7.2 + swingArc * 2.2 + 3.8) * S);
    renderer.pushHiSphere(kneeX, kneeY, kneeZ, 11.6 * S, 14.5 * SY, 14.2 * S, hR, hG, hB, 1, hEm, outYaw);

    const calfX = hipX + sinY * ((legStride * 7.2 - swingArc * 0.9 + 3.2) * S);
    const calfY = baseY + 6.4 * SY + liftY * 0.92;
    const calfZ = hipZ + cosY * ((legStride * 7.2 - swingArc * 0.9 + 3.2) * S);
    renderer.pushHiSphere(calfX, calfY, calfZ, 11.6 * S, 14.8 * SY, 14.2 * S, hR, hG, hB, 1, hEm, outYaw, toePitch * 0.4, 0);

    // Plantigrade Godzilla foot & forefoot arch (lifts/tilts cleanly on swing, stamps solidly at strike)
    const footX = hipX + sinY * ((legStride * 7.8 - swingArc * 0.6 + 4.2) * S);
    const footY = baseY + 2.5 * SY + liftY;
    const footZ = hipZ + cosY * ((legStride * 7.8 - swingArc * 0.6 + 4.2) * S);
    renderer.pushSphere(footX, footY, footZ, 12.6 * S, 9.0 * SY, 16.4 * S, hR * 0.92, hG * 0.92, hB * 0.92, 1, hEm, outYaw, toePitch, 0);
    renderer.pushSphere(footX + sinY * (3.5 * S), baseY + 1.75 * SY + liftY * 0.94, footZ + cosY * (3.5 * S), 12.2 * S, 7.5 * SY, 11.8 * S, hR * 0.94, hG * 0.94, hB * 0.94, 1, hEm, outYaw, toePitch, 0);

    for (let toe = -1.5; toe <= 1.5; toe += 1) {
      const toeYaw = outYaw + toe * 0.20;
      const tSin = Math.sin(toeYaw);
      const tCos = Math.cos(toeYaw);
      const tx = footX + sinY * (6.1 * S) + rightX * (toe * 2.6 * S);
      const tz = footZ + cosY * (6.1 * S) + rightZ * (toe * 2.6 * S);
      const toeLift = liftY * 0.88 - swingArc * 1.1 * S;
      renderer.pushSphere(tx, baseY + 1.4 * SY + toeLift, tz, 4.0 * S, 4.2 * SY, 6.6 * S, 0.16, 0.20, 0.18, 1, SKIN, toeYaw, toePitch, 0);
      renderer.pushClaw(
        tx + tSin * (2.6 * S),
        baseY + 1.4 * SY + toeLift,
        tz + tCos * (2.6 * S),
        toeYaw, 1.54 + toePitch, 0,
        1.7 * S, 4.0 * S, 1.7 * S,
        0.68, 0.70, 0.63, 1, 0
      );
    }
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'godzilla',
    name: 'Godzilla',
    title: 'King of the Monsters',
    description: 'High-polygon Toho colossus with Spacebar Burning Godzilla Mode (supercharged wide Red Spiral Heat Ray), 3-row coral dorsal plates, Atomic Breath, Tail Swipe, and Claw Slash.',
    capabilities: {
      canFly: false,
      canBurn: true,
      burnAuraRadius: 195,
      burnAuraDps: 150,
      meltdownRadius: 645,
      maxAltitude: 0,
      ascendSpeed: 0,
      flySpeedMultiplier: 1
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
      mouthHeight: 126,
      sweepHeight: 38,
      meleeHeight: 88,
      maxEnergy: 200,
      energyRegen: 15,
      stompDps: 110,
      footstepShake: 4.0,
      footstepShakeDuration: 0.24,
      tailSegments: 16,
      tailSegmentLength: 15.2,
      tailBaseY: 39.5,
      cameraDistanceY: 445,
      cameraDistanceZ: 395,
      cameraTargetY: 56
    },
    theme: {
      primaryColor: '#37473e',
      accentColor: '#38d9ff'
    },
    abilities: {
      beam: {
        kind: 'beam',
        key: 'B',
        id: 'atomic-breath',
        name: 'Atomic Breath',
        description: 'Charge the 3-row dorsal plates from tail to neck and fire a massive 3D Cherenkov beam at the cursor.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.72,
        fireDuration: 2.55,
        range: 820,
        beamRadius: 34,
        dps: 320,
        coreRgb: [0.94, 0.99, 1.0],
        glowRgb: [0.18, 0.77, 1.0],
        burningDpsMultiplier: 2.5,
        burningWidthMultiplier: 1.9,
        burningEnergyDrain: 24,
        burningCoreRgb: [1.0, 0.94, 0.72],
        burningGlowRgb: [1.0, 0.12, 0.04]
      },
      sweep: {
        kind: 'sweep',
        spinSweep: true,
        key: 'T',
        id: 'tail-swipe',
        name: 'Tail Swipe',
        description: 'Coil back and unleash a sweeping 360° pivot spin that whips the colossal tail directly in front of Godzilla.',
        cooldown: 2.0,
        energyCost: 18,
        animDuration: 1.42,
        arcRadians: Math.PI * 1.45,
        range: 270,
        verticalReach: 110,
        damage: 170,
        shake: 11.5,
        glowRgb: [0.34, 0.81, 0.88]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'claw-slash',
        name: 'Claw Bash',
        description: 'Wind up and bash structures ahead, alternating left and right arms on each press.',
        cooldown: 0.75,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.36,
        arcRadians: 1.38,
        range: 195,
        verticalReach: 115,
        damage: 165,
        lungeSpeed: 95,
        clawMarks: 3,
        shake: 6.5,
        glowRgb: [1.0, 0.62, 0.11]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'kaiju-roar',
        name: 'Roar',
        description: 'Throw back the head and unleash a titanic Toho Kaiju roar.',
        cooldown: 2.8,
        energyCost: 0,
        animDuration: 2.2,
        shake: 5.2
      }
    },

    render3D(renderer, kaiju, time) {
      const burnAmt = kaiju.burnBlend || 0;
      const flash = kaiju.meltdownFlash || 0;
      // Progressive meltdown heat: steadily glows hotter & brighter as Burning Godzilla's energy approaches 0!
      const burnHeat = burnAmt > 0.05
        ? Math.max(0, Math.min(1, 1 - (kaiju.energy / (kaiju.maxEnergy || 200)))) * burnAmt
        : 0;
      const meltHeat = Math.pow(burnHeat, 1.35);
      const bodyGlow = flash;
      const burnPulse = 0.5 + 0.5 * Math.sin(time * (7.5 + burnHeat * 14.0));
      const sMul = 1 - burnAmt * 0.32;
      // Encode deep-orange molten vein intensity into SKIN_BURN (-1.5..-2.75) so scales stay sharp while veins blaze; blinding flash overrides at Meltdown!
      const burnShaderEm = -1.5 - Math.min(1.22, burnAmt * (0.62 + meltHeat * 0.48 + burnPulse * 0.10));
      const hR = (0.17 * sMul) * (1 - bodyGlow) + 1.0 * bodyGlow;
      const hG = (0.215 * sMul) * (1 - bodyGlow) + (0.26 + bodyGlow * 0.56) * bodyGlow;
      const hB = (0.19 * sMul) * (1 - bodyGlow) + (0.03 + bodyGlow * 0.36) * bodyGlow;
      const hEm = bodyGlow > 0.12 ? Math.min(1.0, 0.36 + bodyGlow * 0.70) : (burnAmt > 0.04 ? burnShaderEm : SKIN);
      const roarAmt = Math.max(
        flash * 0.92,
        kaiju.roarTimer > 0 ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI) : 0
      );
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const mouthCharge = beamRatio > 0.005
        ? (beamFiring ? 1 : beamRecovering ? Math.max(0, (beamRatio - 0.15) / 0.85) : Math.max(0, Math.min(1, (beamRatio * 1.14 - 0.80) * 5.0)))
        : roarAmt * 0.22;
      const walkInt = kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;

      // Dramatic 2-stage Atomic Breath pose: coiled inhale gather -> leaning forward arms-spread battle stance -> smooth post-breath relax
      const beamGather = (beamRatio > 0.005 && !beamFiring && !beamRecovering)
        ? Math.sin(Math.min(1, beamRatio / 0.72) * Math.PI)
        : 0;
      const beamBraceRaw = beamFiring
        ? 1.0
        : beamRecovering
          ? beamRatio
          : (beamRatio > 0.60 ? Math.min(1, (beamRatio - 0.60) / 0.36) : 0);
      const beamBrace = beamBraceRaw * beamBraceRaw * (3 - 2 * beamBraceRaw);

      // Dynamic 360° tail-spin stance: coil low into a smooth sweeping pivot
      const spinYaw = kaiju.tailSpinActive ? (kaiju.tailSpinOffset || 0) : 0;
      const spinProg = (kaiju.tailSpinActive && kaiju.tailWhipTimer > 0)
        ? 1 - kaiju.tailWhipTimer / (kaiju.tailWhipDuration || 1.42)
        : 0;
      const spinAmt = spinProg > 0 ? Math.sin(spinProg * Math.PI) : 0;

      // Subtle, heavy Toho kaiju idle breathing (feet stay rock-solid planted while chest, shoulders, spines & head breathe)
      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - beamBrace - roarAmt - spinAmt - (kaiju.clawTimer > 0 ? 0.85 : 0));
      const breathWave = Math.sin(time * 1.75) * 0.82 + Math.sin(time * 3.5 - 0.8) * 0.18;
      const breathIn = (breathWave * 0.5 + 0.5) * idleBlend;
      const breathRise = breathIn * 1.30 * SY;
      const chestExpand = 1 + breathIn * 0.048;

      // Whole-body organic weight shift: body settles down onto planted foot at each strike (pi/2, 3pi/2) & sways cleanly over stance leg
      const sprintInt = kaiju.sprintIntensity || 0;
      const lateralSway = -stride * 4.4 * S * (1 - beamBrace * 0.55 - spinAmt * 0.65);
      const strikeSettle = Math.pow(Math.abs(rawStride), 1.6);
      const verticalHeave = (((1 - strikeSettle * 2.0) * 2.1 - 0.3) * walkInt - beamBrace * 2.2 - sprintInt * 1.6 - spinAmt * 2.6) * S;
      const walkRoll = stride * 0.056 * (1 - beamBrace * 0.4) - (kaiju.tailSide || 1) * spinAmt * 0.07;
      const walkPitch = strikeSettle * 0.042 * walkInt + sprintInt * 0.26 - beamGather * 0.08 + beamBrace * 0.16 + spinAmt * 0.12 - breathIn * 0.026;
      const walkTwist = -stride * 0.085 * (1 - beamBrace * 0.5);

      const leftPose = computeArmPose(kaiju, -1, roarAmt, stride, walkInt, beamGather, beamBrace, sprintInt, breathIn);
      const rightPose = computeArmPose(kaiju, 1, roarAmt, stride, walkInt, beamGather, beamBrace, sprintInt, breathIn);
      const activeArmLunge = kaiju.clawTimer > 0
        ? (kaiju.clawSide === -1 ? leftPose.lungeAmt : rightPose.lungeAmt) * (-kaiju.clawSide * 0.24)
        : 0;
      const visualYaw = kaiju.yaw + spinYaw;
      const bodyYaw = visualYaw + activeArmLunge + walkTwist;

      const kSin = Math.sin(visualYaw);
      const kCos = Math.cos(visualYaw);
      const kRightX = kCos;
      const kRightZ = -kSin;

      // Body anchor shifted laterally over the weight-bearing foot & vertically with heavy heave
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw);
      const cosY = Math.cos(bodyYaw);
      const rightX = cosY;
      const rightZ = -sinY;

      // 1. Ground contact shadow (follows body weight shift) + pulsing molten meltdown heat ring in Burning Mode
      const shadowScale = Math.max(0.45, 1 - kaiju.y / 450);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 50 * S * shadowScale, 0.3, 50 * S * shadowScale, 0.03, 0.04, 0.06, 0.45, 0);
      if (burnAmt > 0.05 && renderer.pushGlowCylinder) {
        const auraR = (155 + burnPulse * 35) * burnAmt;
        renderer.pushGlowCylinder(kaiju.x, 2.2, kaiju.z, 0, 0, 0, auraR, 3.6, auraR, 1.0, 0.22, 0.04, (0.16 + burnPulse * 0.10) * burnAmt, 2.0);
      }

      // 2. 16-segment smoothly blended Toho tail with clean central dorsal ridge
      const tailLen = kaiju.tail.length;
      const tailBaseY = kaiju.def.stats.tailBaseY ?? 32;
      for (let i = tailLen - 1; i >= 0; i--) {
        const seg = kaiju.tail[i];
        const prev = i === 0 ? { x: bodyX, y: baseY + tailBaseY, z: bodyZ } : kaiju.tail[i - 1];
        const t = i / tailLen;
        const r = 18.2 * S * (1 - t * 0.80);
        const segYaw = Math.atan2(prev.x - seg.x, prev.z - seg.z);
        const segLenZ = Math.max(r * 2.1, 20.5 * S);

        if (i < 5) {
          renderer.pushHiSphere(seg.x, seg.y, seg.z, r * 1.32, r * 1.26, segLenZ, hR, hG, hB, 1, hEm, segYaw);
        } else {
          renderer.pushSphere(seg.x, seg.y, seg.z, r * 1.32, r * 1.26, segLenZ, hR, hG, hB, 1, hEm, segYaw);
        }

        if (i < tailLen - 1) {
          const tailOrder = (1 - t) * 0.50;
          const plateGlow = calcSpineGlow(tailOrder, beamRatio, beamFiring, roarAmt, time);
          const finSize = 15.5 * S * (1 - t * 0.72);
          drawTohoFin(renderer, seg.x, seg.y + r * 0.44, seg.z, segYaw, -0.30, 0, finSize, plateGlow, burnAmt, bodyGlow);
        }
      }

      // 3. Physically grounded Toho pillar legs: swing arc lifts cleanly and lands flat at exact camera-shake footfalls (pi/2, 3pi/2)
      const leftSwingFrac = Math.pow(Math.max(0, swingVel), 0.78) * walkInt;
      const rightSwingFrac = Math.pow(Math.max(0, -swingVel), 0.78) * walkInt;
      const hipShiftX = kRightX * lateralSway;
      const hipShiftZ = kRightZ * lateralSway;
      drawTohoLeg(renderer, kaiju, -1, stride, leftSwingFrac, hipShiftX, hipShiftZ, verticalHeave, visualYaw + walkTwist * 0.22, burnAmt, burnPulse, bodyGlow, burnShaderEm);
      drawTohoLeg(renderer, kaiju, 1, -stride, rightSwingFrac, hipShiftX, hipShiftZ, verticalHeave, visualYaw + walkTwist * 0.22, burnAmt, burnPulse, bodyGlow, burnShaderEm);

      // 4. Movie-accurate Heisei pear torso (ribcage expands & rises gently on idle inhale)
      renderer.pushHiSphere(bodyX - sinY * (2.0 * S), baseY + 21.5 * SY, bodyZ - cosY * (2.0 * S), 27.5 * S, 31.0 * SY, 32.5 * S, hR, hG, hB, 1, hEm, bodyYaw, walkPitch, walkRoll * 0.55);
      renderer.pushHiSphere(bodyX - sinY * (0.4 * S), baseY + 28.5 * SY + breathRise * 0.35, bodyZ - cosY * (0.4 * S), 28.0 * S * (1 + breathIn * 0.024), 30.5 * SY, 31.5 * S * (1 + breathIn * 0.032), hR, hG, hB, 1, hEm, bodyYaw, walkPitch, walkRoll * 0.80);
      renderer.pushHiSphere(bodyX + sinY * (1.8 * S), baseY + 35.5 * SY + breathRise * 0.72, bodyZ + cosY * (1.8 * S), 25.0 * S * chestExpand, 29.0 * SY * (1 + breathIn * 0.02), 28.5 * S * chestExpand, hR, hG, hB, 1, hEm, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + sinY * (4.8 * S) + rightX * (walkRoll * 14 * S), baseY + 44.5 * SY + breathRise, bodyZ + cosY * (4.8 * S) + rightZ * (walkRoll * 14 * S), 22.0 * S * chestExpand, 22.5 * SY * (1 + breathIn * 0.025), 24.0 * S * chestExpand, hR, hG, hB, 1, hEm, bodyYaw, walkPitch, walkRoll * 1.15);

      const upperFwdShift = (beamBrace * 4.2 - beamGather * 2.0 + sprintInt * 4.6 + breathIn * 0.45) * S;
      const upperOffX = rightX * (walkRoll * 15 * S) + sinY * upperFwdShift;
      const upperOffZ = rightZ * (walkRoll * 15 * S) + cosY * upperFwdShift;

      // Sloping Heisei trapezius collar & sculpted pectoral chest (heaves gently with breathing)
      for (const side of [-1, 1]) {
        const rollY = side * walkRoll * 9 * SY + breathRise;
        renderer.pushSphere(
          bodyX + upperOffX + rightX * (side * (5.2 + breathIn * 0.35) * S) + sinY * ((8.8 + breathIn * 0.55) * S),
          baseY + 42.0 * SY + rollY,
          bodyZ + upperOffZ + rightZ * (side * (5.2 + breathIn * 0.35) * S) + cosY * ((8.8 + breathIn * 0.55) * S),
          11.2 * S * chestExpand, 10.2 * SY, 11.5 * S * chestExpand,
          hR, hG, hB, 1, hEm, bodyYaw, walkPitch, walkRoll
        );
        renderer.pushHiSphere(
          bodyX + upperOffX + rightX * (side * 6.4 * S) + sinY * (5.2 * S),
          baseY + 48.2 * SY + rollY,
          bodyZ + upperOffZ + rightZ * (side * 6.4 * S) + cosY * (5.2 * S),
          12.0 * S, 11.8 * SY, 13.5 * S,
          hR, hG, hB, 1, hEm, bodyYaw, walkPitch, walkRoll
        );
      }

      // 6 Broad ventral chest & belly armored scutes fitted cleanly to the slimmer Heisei silhouette (extra-hot vein crackle in Burning Mode!)
      const chestVeinEm = (bodyGlow <= 0.12 && burnAmt > 0.04) ? Math.max(-2.78, hEm - 0.32 * burnAmt) : hEm;
      for (let s = 0; s < 6; s++) {
        const t = s / 5;
        const sy = baseY + (16.5 + t * 28.0) * SY + breathRise * t;
        const fwd = (13.4 - Math.abs(t * 5.2 - 1.9) * 1.1 + breathIn * Math.sin(t * Math.PI * 0.85) * 1.05) * S;
        const sw = (16.2 - t * 6.2) * S * (1 + breathIn * 0.03 * t);
        renderer.pushSphere(
          bodyX + upperOffX * t + sinY * fwd, sy, bodyZ + upperOffZ * t + cosY * fwd,
          sw, 5.6 * SY, 9.8 * S,
          Math.min(1, hR * 1.08), Math.min(1, hG * 1.08), Math.min(1, hB * 1.06), 1, chestVeinEm, bodyYaw, walkPitch, walkRoll
        );
      }

      // 1995 BURNING GODZILLA GLOWING MOLTEN PATCHES + VOLUMETRIC CHEST/FLANK FURNACE BLOOM
      if (burnAmt > 0.05) {
        const bEm = Math.min(1, 0.84 + burnPulse * 0.14 + burnHeat * 0.16);
        const hGrow = 1 + burnHeat * 0.22;
        const pG = Math.min(1, 0.22 + burnPulse * 0.20 + burnHeat * 0.36);
        const pB = Math.min(1, 0.03 + burnHeat * 0.18);
        const fAlpha = (0.28 + burnPulse * 0.12 + burnHeat * 0.22) * burnAmt;
        for (const side of [-1, 1]) {
          // Iconic glowing molten chest patches across pectorals + volumetric furnace halo
          const px = bodyX + upperOffX + rightX * (side * 6.2 * S) + sinY * (10.4 * S);
          const py = baseY + 41.2 * SY + side * walkRoll * 8 * SY + breathRise;
          const pz = bodyZ + upperOffZ + rightZ * (side * 6.2 * S) + cosY * (10.4 * S);
          renderer.pushSphere(px, py, pz, 10.6 * S * burnAmt * hGrow, 9.4 * SY * burnAmt * hGrow, 8.8 * S * burnAmt * hGrow, 1.0, pG, pB, 1, bEm, bodyYaw, walkPitch, walkRoll);
          renderer.pushSphere(px + sinY * (1.2 * S), py + 0.4 * SY, pz + cosY * (1.2 * S), 6.2 * S * burnAmt * hGrow, 5.6 * SY * burnAmt * hGrow, 5.4 * S * burnAmt * hGrow, 1.0, Math.min(1, 0.72 + burnPulse * 0.18 + burnHeat * 0.22), Math.min(1, 0.16 + burnHeat * 0.42), 1, 1.0, bodyYaw, walkPitch, walkRoll);

          // Blazing molten flank patches on lower ribs/abdomen
          const fx = bodyX + upperOffX * 0.4 + rightX * (side * 10.4 * S) + sinY * (4.2 * S);
          const fy = baseY + 28.5 * SY + breathRise * 0.4;
          const fz = bodyZ + upperOffZ * 0.4 + rightZ * (side * 10.4 * S) + cosY * (4.2 * S);
          renderer.pushSphere(fx, fy, fz, 8.8 * S * burnAmt * hGrow, 12.2 * SY * burnAmt * hGrow, 11.4 * S * burnAmt * hGrow, 1.0, pG, pB, 1, bEm * 0.96, bodyYaw, walkPitch, walkRoll);

          if (renderer.pushGlowSphere) {
            renderer.pushGlowSphere(px + rightX * (side * 0.2 * S) + sinY * (0.8 * S), py, pz + rightZ * (side * 0.2 * S) + cosY * (0.8 * S), 12.0 * S * burnAmt * hGrow, 10.5 * SY * burnAmt * hGrow, 9.5 * S * burnAmt * hGrow, 1.0, Math.min(1, 0.22 + burnPulse * 0.12 + burnHeat * 0.24), Math.min(1, 0.02 + burnHeat * 0.08), fAlpha, 2.0, bodyYaw, walkPitch, walkRoll);
            renderer.pushGlowSphere(fx + rightX * (side * 1.0 * S), fy, fz + rightZ * (side * 1.0 * S), 10.5 * S * burnAmt * hGrow, 15.0 * SY * burnAmt * hGrow, 13.0 * S * burnAmt * hGrow, 1.0, Math.min(1, 0.20 + burnPulse * 0.11 + burnHeat * 0.22), Math.min(1, 0.02 + burnHeat * 0.08), fAlpha * 0.92, 2.0, bodyYaw, walkPitch, walkRoll);
          }
        }
        // Central glowing sternum meltdown core + radiant furnace bloom
        const cx = bodyX + upperOffX * 0.78 + sinY * (12.8 * S);
        const cy = baseY + 36.2 * SY + breathRise * 0.75;
        const cz = bodyZ + upperOffZ * 0.78 + cosY * (12.8 * S);
        renderer.pushSphere(cx, cy, cz, 12.4 * S * burnAmt * hGrow, 11.6 * SY * burnAmt * hGrow, 8.2 * S * burnAmt * hGrow, 1.0, Math.min(1, 0.34 + burnPulse * 0.22 + burnHeat * 0.38), Math.min(1, 0.04 + burnHeat * 0.24), 1, 0.98, bodyYaw, walkPitch, walkRoll);
        renderer.pushSphere(cx + sinY * (1.0 * S), cy + 1.2 * SY, cz + cosY * (1.0 * S), 6.8 * S * burnAmt * hGrow, 6.2 * SY * burnAmt * hGrow, 5.2 * S * burnAmt * hGrow, 1.0, Math.min(1, 0.84 + burnHeat * 0.14), Math.min(1, 0.30 + burnHeat * 0.52), 1, 1.0, bodyYaw, walkPitch, walkRoll);
        if (renderer.pushGlowSphere) {
          renderer.pushGlowSphere(cx + sinY * (0.6 * S), cy - 0.4 * SY, cz + cosY * (0.6 * S), (19 + burnHeat * 14) * S * burnAmt, (20 + burnHeat * 14) * SY * burnAmt, (14 + burnHeat * 12) * S * burnAmt, 1.0, 0.24 + burnHeat * 0.24, 0.02 + burnHeat * 0.06, fAlpha * 1.15, 2.0, bodyYaw, walkPitch, walkRoll);
        }
      }

      // Full-body deep volcanic heat aura escalating near Meltdown & peaking blinding white-gold on detonation!
      if ((bodyGlow > 0.08 || meltHeat > 0.12) && renderer.pushGlowSphere) {
        const auraGlow = Math.max(bodyGlow, meltHeat * 0.52);
        renderer.pushGlowSphere(bodyX, baseY + 38 * SY, bodyZ, 44 * S * (0.55 + 0.55 * auraGlow), 56 * SY * (0.55 + 0.55 * auraGlow), 44 * S * (0.55 + 0.55 * auraGlow), 1.0, 0.26 + bodyGlow * 0.34, 0.02 + bodyGlow * 0.18, 0.48 * auraGlow, 2.0);
      }

      // 5. Compact muscular Kaiju arms seated closely into the sloping upper chest
      drawMuscularArm(renderer, bodyX + upperOffX - rightX * ((8.8 + breathIn * 0.3) * S) + sinY * (6.2 * S), baseY + 42.2 * SY + breathRise - walkRoll * 11 * SY, bodyZ + upperOffZ - rightZ * ((8.8 + breathIn * 0.3) * S) + cosY * (6.2 * S), bodyYaw, -1, leftPose, burnAmt, burnPulse, bodyGlow, burnShaderEm);
      drawMuscularArm(renderer, bodyX + upperOffX + rightX * ((8.8 + breathIn * 0.3) * S) + sinY * (6.2 * S), baseY + 42.2 * SY + breathRise + walkRoll * 11 * SY, bodyZ + upperOffZ + rightZ * ((8.8 + breathIn * 0.3) * S) + cosY * (6.2 * S), bodyYaw, 1, rightPose, burnAmt, burnPulse, bodyGlow, burnShaderEm);

      // 6. Signature 3-row Toho coral dorsal plates moving cleanly along the sculpted back
      const spineLayout = [
        { backZ: -14.5, yOff: 27,   size: 21 },
        { backZ: -9.0,  yOff: 36,   size: 28 },
        { backZ: -3.5,  yOff: 44,   size: 32 },
        { backZ: 2.0,   yOff: 50,   size: 23.5 },
        { backZ: 6.8,   yOff: 55,   size: 16 },
        { backZ: 11.2,  yOff: 59,   size: 10.8 }
      ];
      for (let idx = 0; idx < spineLayout.length; idx++) {
        const sp = spineLayout[idx];
        const spineT = idx / 5;
        const backOrder = 0.54 + spineT * 0.40;
        const glow = calcSpineGlow(backOrder, beamRatio, beamFiring, roarAmt, time);
        const px = bodyX + upperOffX * spineT + sinY * (sp.backZ * S);
        const pz = bodyZ + upperOffZ * spineT + cosY * (sp.backZ * S);
        const py = baseY + sp.yOff * SY + breathRise * (0.25 + 0.75 * spineT);

        drawTohoFin(renderer, px, py, pz, bodyYaw, -0.52 + walkPitch, walkRoll, sp.size * S, glow, burnAmt, bodyGlow);

        if (idx < 5) {
          const sideDist = (5.2 + (idx === 2 ? 1.4 : 0)) * S;
          drawTohoFin(renderer, px - rightX * sideDist, py - 2.5 * SY - walkRoll * 5 * SY, pz - rightZ * sideDist, bodyYaw, -0.48 + walkPitch, 0.34 + walkRoll, sp.size * 0.66 * S, glow * 0.9, burnAmt, bodyGlow);
          drawTohoFin(renderer, px + rightX * sideDist, py - 2.5 * SY + walkRoll * 5 * SY, pz + rightZ * sideDist, bodyYaw, -0.48 + walkPitch, -0.34 + walkRoll, sp.size * 0.66 * S, glow * 0.9, burnAmt, bodyGlow);
        }
      }

      // 7. Sleekly tapered 7-ring Toho Heisei neck curving up from chest/traps (cranes horizontally forward during dinosaur Shift-run)
      for (let n = 0; n < 7; n++) {
        const t = n / 6;
        const neckReachFwd = (5.6 + t * (10.0 - roarAmt * 1.8 + beamBrace * 3.8 - beamGather * 1.8 + sprintInt * 6.0 - breathIn * 0.35)) * S;
        const neckReachY = (46.2 + t * (13.6 + roarAmt * 2.8 - beamBrace * 1.8 + beamGather * 1.5 - sprintInt * 4.8)) * SY + breathRise;
        const nx = bodyX + upperOffX * (0.4 + 0.6 * t) + sinY * neckReachFwd;
        const ny = baseY + neckReachY;
        const nz = bodyZ + upperOffZ * (0.4 + 0.6 * t) + cosY * neckReachFwd;
        const nr = (18.2 - t * 7.8) * S;
        const nh = (12.6 - t * 2.6) * SY;
        renderer.pushSphere(nx, ny, nz, nr, nh, nr * 1.12, hR, hG, hB, 1, hEm, bodyYaw);
      }

      // 8. Compact angular Toho Heisei Godzilla Head with unified pitched basis (calm watchful nod & breath when idle)
      const HS = S * 0.78;
      const idleLookYaw = Math.sin(time * 0.62) * 0.032 * idleBlend;
      const headYaw = visualYaw + activeArmLunge * 0.6 + walkTwist * 0.35 + idleLookYaw;
      const headPitch = -roarAmt * 0.34 - beamGather * 0.20 + beamBrace * 0.04 + walkPitch * 0.25 + sprintInt * 0.14 - breathIn * 0.024 + Math.sin(time * 0.85) * 0.012 * idleBlend;
      const headRoll = walkRoll * 0.35;
      const hSin = Math.sin(headYaw);
      const hCos = Math.cos(headYaw);
      const hRightX = hCos;
      const hRightZ = -hSin;
      const hpCos = Math.cos(headPitch);
      const hpSin = Math.sin(headPitch);
      const hFwdX = hSin * hpCos, hFwdY = -hpSin, hFwdZ = hCos * hpCos;
      const hUpX = hSin * hpSin, hUpY = hpCos, hUpZ = hCos * hpSin;

      const headX = bodyX + upperOffX + sinY * ((17.6 - roarAmt * 2.2 + beamBrace * 4.2 - beamGather * 1.8 + sprintInt * 6.4 - breathIn * 0.40) * S);
      const headY = baseY + (61.6 + roarAmt * 4.2 - beamBrace * 2.2 + beamGather * 1.8 - sprintInt * 4.8) * SY + breathRise * 1.05;
      const headZ = bodyZ + upperOffZ + cosY * ((17.6 - roarAmt * 2.2 + beamBrace * 4.2 - beamGather * 1.8 + sprintInt * 6.4 - breathIn * 0.40) * S);

      // Low-crowned angular reptilian cranium & flat armored brow crest framing close-set sockets
      renderer.pushHiSphere(
        headX - hFwdX * (2.2 * HS) + hUpX * (0.3 * HS),
        headY - hFwdY * (2.2 * HS) + hUpY * (0.3 * HS),
        headZ - hFwdZ * (2.2 * HS) + hUpZ * (0.3 * HS),
        13.2 * HS, 8.6 * HS, 15.6 * HS, hR, hG, hB, 1, hEm, headYaw, headPitch, headRoll
      );
      renderer.pushSphere(
        headX + hFwdX * (0.2 * HS) + hUpX * (2.35 * HS),
        headY + hFwdY * (0.2 * HS) + hUpY * (2.35 * HS),
        headZ + hFwdZ * (0.2 * HS) + hUpZ * (2.35 * HS),
        11.2 * HS, 5.2 * HS, 11.0 * HS, hR, hG, hB, 1, hEm, headYaw, headPitch, headRoll
      );
      for (const side of [-1, 1]) {
        renderer.pushSphere(
          headX + hRightX * (side * 5.2 * HS) - hFwdX * (2.0 * HS) - hUpX * (1.2 * HS),
          headY - hFwdY * (2.0 * HS) - hUpY * (1.2 * HS),
          headZ + hRightZ * (side * 5.2 * HS) - hFwdZ * (2.0 * HS) - hUpZ * (1.2 * HS),
          7.2 * HS, 5.4 * HS, 11.4 * HS, hR, hG, hB, 1, hEm, headYaw - side * 0.16, headPitch, headRoll
        );
        // Prominent jagged Toho temporal ear-horns framing the compact skull
        renderer.pushTohoFin(
          headX + hRightX * (side * 6.0 * HS) - hFwdX * (4.0 * HS) + hUpX * (2.6 * HS),
          headY - hFwdY * (4.0 * HS) + hUpY * (2.6 * HS),
          headZ + hRightZ * (side * 6.0 * HS) - hFwdZ * (4.0 * HS) + hUpZ * (2.6 * HS),
          headYaw + side * 0.34, -0.68 + headPitch, side * 0.30 + headRoll,
          2.4 * HS, 5.8 * HS, 4.8 * HS,
          hR, hG, hB, 1, bodyGlow > 0.04 ? hEm : 0
        );
      }

      // Shorter, stepped-down blunt Heisei snout & narrow central nasal bridge pitched rigidly with skull
      const snoutFwd = 8.4 * HS;
      const snoutUp = -0.8 * HS;
      const snoutX = headX + hFwdX * snoutFwd + hUpX * snoutUp;
      const snoutY = headY + hFwdY * snoutFwd + hUpY * snoutUp;
      const snoutZ = headZ + hFwdZ * snoutFwd + hUpZ * snoutUp;
      renderer.pushHiSphere(snoutX, snoutY, snoutZ, 9.0 * HS, 5.2 * HS, 12.2 * HS, hR, hG, hB, 1, hEm, headYaw, headPitch, headRoll);
      renderer.pushSphere(
        snoutX + hFwdX * (1.2 * HS) + hUpX * (1.5 * HS),
        snoutY + hFwdY * (1.2 * HS) + hUpY * (1.5 * HS),
        snoutZ + hFwdZ * (1.2 * HS) + hUpZ * (1.5 * HS),
        3.3 * HS, 3.0 * HS, 9.8 * HS, hR, hG, hB, 1, hEm, headYaw, headPitch, headRoll
      );
      for (const side of [-1, 1]) {
        renderer.pushSphere(
          snoutX + hRightX * (side * 3.45 * HS) - hUpX * (0.9 * HS),
          snoutY - hUpY * (0.9 * HS),
          snoutZ + hRightZ * (side * 3.45 * HS) - hUpZ * (0.9 * HS),
          3.3 * HS, 2.3 * HS, 10.6 * HS, hR, hG, hB, 1, hEm, headYaw - side * 0.10, headPitch, headRoll
        );
        // Dark flared nostrils on blunt muzzle tip
        renderer.pushSphere(
          snoutX + hFwdX * (5.0 * HS) + hRightX * (side * 1.85 * HS) + hUpX * (1.6 * HS),
          snoutY + hFwdY * (5.0 * HS) + hUpY * (1.6 * HS),
          snoutZ + hFwdZ * (5.0 * HS) + hRightZ * (side * 1.85 * HS) + hUpZ * (1.6 * HS),
          1.7 * HS, 1.2 * HS, 1.7 * HS,
          0.05, 0.07, 0.06, 1, 0, headYaw, headPitch, headRoll
        );
      }

      // Close-set forward-facing muted amber eyes hooded inside heavy Heisei V-brow sockets (glow fiery crimson-amber in Burning Mode!)
      const beamGlow = beamRatio > 0.005 ? mouthCharge : 0;
      const eyeR = burnAmt > 0.15 ? 1.0 : (beamGlow > 0.12 ? 0.38 : 0.80);
      const eyeG = burnAmt > 0.15 ? (0.30 + burnPulse * 0.25) : (beamGlow > 0.12 ? 0.86 : 0.48);
      const eyeB = burnAmt > 0.15 ? 0.04 : (beamGlow > 0.12 ? 0.96 : 0.08);
      const eyeEmissive = burnAmt > 0.15 ? 0.94 : (beamGlow > 0.12 ? 0.85 : 0.34);
      const browUp = (2.92 + roarAmt * 0.35) * HS;
      const eyeUp = (1.88 + roarAmt * 0.25) * HS;
      const rimUp = (0.95 + roarAmt * 0.20) * HS;
      for (const side of [-1, 1]) {
        // Heavy overhanging Heisei brow hood shielding the top of the eye socket
        renderer.pushSphere(
          headX + hFwdX * (5.85 * HS) + hRightX * (side * 3.32 * HS) + hUpX * browUp,
          headY + hFwdY * (5.85 * HS) + hUpY * browUp,
          headZ + hFwdZ * (5.85 * HS) + hRightZ * (side * 3.32 * HS) + hUpZ * browUp,
          3.6 * HS, 1.50 * HS, 5.2 * HS,
          0.16, 0.205, 0.18, 1, SKIN,
          headYaw - side * 0.20, 0.12 + headPitch, side * 0.34 + headRoll
        );
        // Sculpted lower orbital cheek rim cradling the eye cleanly inside the skull
        renderer.pushSphere(
          headX + hFwdX * (6.1 * HS) + hRightX * (side * 3.45 * HS) + hUpX * rimUp,
          headY + hFwdY * (6.1 * HS) + hUpY * rimUp,
          headZ + hFwdZ * (6.1 * HS) + hRightZ * (side * 3.45 * HS) + hUpZ * rimUp,
          2.7 * HS, 0.95 * HS, 3.4 * HS,
          0.15, 0.195, 0.17, 1, SKIN, headYaw - side * 0.16, headPitch, headRoll
        );
        // Recessed close-set, forward-facing muted amber iris tucked beneath brow hood
        renderer.pushSphere(
          headX + hFwdX * (6.65 * HS) + hRightX * (side * 3.35 * HS) + hUpX * eyeUp,
          headY + hFwdY * (6.65 * HS) + hUpY * eyeUp,
          headZ + hFwdZ * (6.65 * HS) + hRightZ * (side * 3.35 * HS) + hUpZ * eyeUp,
          1.72 * HS, 1.08 * HS, 1.85 * HS,
          eyeR, eyeG, eyeB, 1, eyeEmissive, headYaw - side * 0.14, headPitch
        );
        // Forward-facing thin vertical slit pupil
        renderer.pushSphere(
          headX + hFwdX * (7.40 * HS) + hRightX * (side * 3.32 * HS) + hUpX * eyeUp,
          headY + hFwdY * (7.40 * HS) + hUpY * eyeUp,
          headZ + hFwdZ * (7.40 * HS) + hRightZ * (side * 3.32 * HS) + hUpZ * eyeUp,
          0.60 * HS, 1.08 * HS, 0.78 * HS,
          0.03, 0.04, 0.04, 1, 0, headYaw - side * 0.14, headPitch
        );
      }

      // 10 Upper fangs gleaming sharply along upper jaw
      for (let t = 0; t < 5; t++) {
        const fwd = (2.6 + t * 2.45) * HS;
        const wOff = (4.2 - t * 0.56) * HS;
        for (const side of [-1, 1]) {
          renderer.pushClaw(
            headX + hFwdX * fwd + hRightX * (side * wOff) + hUpX * (-2.9 * HS),
            headY + hFwdY * fwd + hUpY * (-2.9 * HS),
            headZ + hFwdZ * fwd + hRightZ * (side * wOff) + hUpZ * (-2.9 * HS),
            headYaw, Math.PI + headPitch, 0,
            0.82 * HS, 2.25 * HS, 0.82 * HS,
            0.93, 0.93, 0.86, 1, 0
          );
        }
      }

      // Sleek tapered dinosaur lower jaw angled cleanly up toward skull (breathes subtly when idle)
      const jawOpenAmt = Math.max(0.36 + breathIn * 0.08, mouthCharge, roarAmt * 1.15, beamBrace * 1.05);
      const jawDrop = jawOpenAmt * 5.8 * HS;
      const jawPitch = headPitch - 0.08 + jawOpenAmt * 0.42;
      const jawFwd = 5.2 * HS;
      const jawUp = -3.3 * HS - jawDrop * 0.56;
      const jawX = headX + hFwdX * jawFwd + hUpX * jawUp;
      const jawY = headY + hFwdY * jawFwd + hUpY * jawUp;
      const jawZ = headZ + hFwdZ * jawFwd + hUpZ * jawUp;
      renderer.pushSphere(jawX, jawY, jawZ, 8.2 * HS, 3.0 * HS, 15.2 * HS, hR, hG, hB, 1, hEm, headYaw, jawPitch, headRoll);
      renderer.pushSphere(
        jawX + hFwdX * (5.8 * HS) + hUpX * (0.30 * HS - jawOpenAmt * 0.55 * HS),
        jawY + hFwdY * (5.8 * HS) + hUpY * (0.30 * HS - jawOpenAmt * 0.55 * HS),
        jawZ + hFwdZ * (5.8 * HS) + hUpZ * (0.30 * HS - jawOpenAmt * 0.55 * HS),
        4.8 * HS, 2.3 * HS, 7.6 * HS, hR, hG, hB, 1, hEm, headYaw, jawPitch - 0.10, headRoll
      );

      // Dark inner maw & muted tongue tucked cleanly behind tooth rows
      renderer.pushSphere(
        headX + hFwdX * (6.8 * HS) + hUpX * (jawUp + 1.0 * HS),
        headY + hFwdY * (6.8 * HS) + hUpY * (jawUp + 1.0 * HS),
        headZ + hFwdZ * (6.8 * HS) + hUpZ * (jawUp + 1.0 * HS),
        4.6 * HS, 1.6 * HS, 8.6 * HS,
        beamGlow > 0.05 ? (burnAmt > 0.2 ? 1.0 : 0.35) : 0.32,
        beamGlow > 0.05 ? (burnAmt > 0.2 ? 0.32 : 0.88) : 0.12,
        beamGlow > 0.05 ? (burnAmt > 0.2 ? 0.06 : 1.0) : 0.14,
        1, Math.max(beamGlow * 0.85, burnAmt * 0.42), headYaw, jawPitch, headRoll
      );

      // 8 Lower fangs rising clearly above the slender mandible rim inside the ajar mouth
      for (let t = 0; t < 4; t++) {
        const fwd = (3.3 + t * 2.55) * HS;
        const wOff = (3.8 - t * 0.52) * HS;
        const fangUp = jawUp + (1.08 + t * 0.16) * HS;
        for (const side of [-1, 1]) {
          renderer.pushClaw(
            headX + hFwdX * fwd + hRightX * (side * wOff) + hUpX * fangUp,
            headY + hFwdY * fwd + hUpY * fangUp,
            headZ + hFwdZ * fwd + hRightZ * (side * wOff) + hUpZ * fangUp,
            headYaw, jawPitch * 0.45, 0,
            0.80 * HS, 2.2 * HS, 0.80 * HS,
            0.93, 0.93, 0.86, 1, 0
          );
        }
      }

      // Record exact open-mouth nozzle position inside jaws so Atomic Breath originates strictly inside mouth
      const mouthFwd = 6.8 * HS;
      const mouthUp = -1.55 * HS - jawDrop * 0.25;
      const mouthX = headX + hFwdX * mouthFwd + hUpX * mouthUp;
      const mouthY = headY + hFwdY * mouthFwd + hUpY * mouthUp;
      const mouthZ = headZ + hFwdZ * mouthFwd + hUpZ * mouthUp;
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = mouthX;
        kaiju.mouthPos.y = mouthY;
        kaiju.mouthPos.z = mouthZ;
      }

      // Contained Cherenkov / Crimson Spiral glow strictly inside the open jaws & throat (scaled with HS)
      if (beamGlow > 0.05) {
        renderer.pushSphere(
          mouthX - hFwdX * (1.1 * HS), mouthY - hFwdY * (1.1 * HS), mouthZ - hFwdZ * (1.1 * HS),
          (3.2 + beamGlow * 1.3 + burnAmt * 0.9) * HS, (2.1 + beamGlow * 1.0 + burnAmt * 0.6) * HS, (4.8 + beamGlow * 1.6) * HS,
          burnAmt > 0.2 ? 1.0 : 0.28,
          burnAmt > 0.2 ? 0.26 : 0.92,
          burnAmt > 0.2 ? 0.05 : 1.0,
          0.92 * beamGlow, 1.0, headYaw, headPitch
        );
      }
    }
  });
})();
