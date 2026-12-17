window.Kaiju3D = window.Kaiju3D || {};

/**
 * Destoroyah (Perfect Form) — Towering crimson devil colossus featuring colossal devil
 * bat wings animated with King Ghidorah's wingbeat kinematics, glowing golden crescent
 * Laser Horn attack on Left Click (instead of claw bash), crab-armored torso,
 * pincer tail, and magenta Micro-Oxygen Ray.
 */
(function () {
  const S = 1.92;
  const V = 1.24;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  const CRIMSON_R = 0.48, CRIMSON_G = 0.08, CRIMSON_B = 0.12;
  const DARK_R = 0.22, DARK_G = 0.05, DARK_B = 0.08;
  const WING_R = 0.62, WING_G = 0.11, WING_B = 0.15;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'destoroyah',
    name: 'Destoroyah',
    title: 'Micro-Oxygen Devil Demon',
    description: 'Nightmare devil kaiju with Spacebar demon-wing flight, Micro-Oxygen Ray, and a glowing golden Laser Horn beam-slicer replacing claw bash.',
    capabilities: {
      canFly: true,
      maxAltitude: 225,
      cruiseAltitude: 165,
      ascendSpeed: 142,
      flySpeedMultiplier: 1.54
    },
    stats: {
      speed: 60,
      sprintSpeedMultiplier: 1.78,
      sprintCadenceMultiplier: 1.50,
      sprintStompDpsMultiplier: 3.4,
      ramImpactDamage: 195,
      ramImpactCooldown: 0.34,
      ramShake: 6.8,
      walkCadence: 2.85,
      radius: 58,
      height: 184,
      mouthHeight: 138,
      sweepHeight: 46,
      meleeHeight: 120,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 115,
      footstepShake: 4.5,
      footstepShakeDuration: 0.25,
      tailSegments: 14,
      tailSegmentLength: 15.5,
      tailBaseY: 40,
      cameraDistanceY: 475,
      cameraDistanceZ: 425,
      cameraTargetY: 60
    },
    theme: {
      primaryColor: '#7f1d1d',
      accentColor: '#f43f5e'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'atomic',
        beamCount: 1,
        key: 'B',
        id: 'micro-oxygen-ray',
        name: 'Micro-Oxygen Ray',
        description: 'Fire a devastating magenta-crimson Micro-Oxygen beam from Destoroyah’s horned jaws.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.65,
        fireDuration: 2.60,
        range: 860,
        beamRadius: 30,
        dps: 360,
        coreRgb: [1.0, 0.92, 0.98],
        glowRgb: [0.95, 0.14, 0.58]
      },
      sweep: {
        kind: 'sweep',
        key: 'T',
        id: 'oxygen-pincer-lash',
        name: 'Tail Pincer Sweep',
        description: 'Whip the spiked pincer tail and beat the devil wings to shatter surrounding buildings.',
        cooldown: 1.75,
        energyCost: 18,
        animDuration: 0.50,
        arcRadians: Math.PI * 1.68,
        range: 265,
        verticalReach: 210,
        damage: 165,
        shake: 10.5,
        glowRgb: [0.95, 0.18, 0.54]
      },
      melee: {
        kind: 'melee',
        meleeStyle: 'laserHorn',
        key: 'Left Click',
        id: 'laser-horn-slicer',
        name: 'Laser Horn',
        description: 'Project a blazing golden Variable Slicer beam straight from the forehead horn instead of a claw swipe.',
        cooldown: 0.78,
        energyCost: 12,
        animDuration: 0.44,
        windUpRatio: 0.24,
        arcRadians: 1.48,
        range: 235,
        verticalReach: 170,
        damage: 190,
        lungeSpeed: 105,
        clawMarks: 1,
        shake: 7.2,
        coreRgb: [1.0, 0.98, 0.85],
        glowRgb: [1.0, 0.76, 0.16]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'hell-bellow',
        name: 'Devil Bellow',
        description: 'Flare the massive demon wings and loose a booming subterranean bellow.',
        cooldown: 2.7,
        energyCost: 0,
        animDuration: 2.1,
        shake: 5.5
      }
    },

    render3D(renderer, kaiju, time) {
      const Wings = window.Kaiju3D.Wings;
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamBrace = beamFiring ? 1.0 : Math.min(1, beamRatio * 1.4);
      const sweepAmt = kaiju.tailWhipTimer > 0
        ? Math.sin((1 - kaiju.tailWhipTimer / (kaiju.def.abilities.sweep?.animDuration || 0.50)) * Math.PI)
        : 0;

      // Forward neck/head lunge pitch during Laser Horn slash!
      let hornSlashAmt = 0;
      if (kaiju.clawTimer > 0) {
        const p = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.44)));
        hornSlashAmt = Math.sin(p * Math.PI);
      }

      const flyBlend = Math.min(1, kaiju.y / 44);
      const grounded = 1 - flyBlend;
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded;
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const lateralSway = -stride * 4.2 * S;
      const flightBob = flyBlend * (-Math.cos(kaiju.wingPhase - 0.35)) * 2.2 * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt) * S + flightBob;
      const walkRoll = stride * 0.052 + kaiju.roll;
      const walkPitch = 0.03 * walkInt + sprintInt * 0.20 + flyBlend * 0.24 + hornSlashAmt * 0.24;
      const bodyYaw = kaiju.yaw - stride * 0.06;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const shadowScale = Math.max(0.40, 1 - kaiju.y / 380);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 58 * S * shadowScale, 0.3, 58 * S * shadowScale, 0.04, 0.02, 0.03, 0.46 * shadowScale, 0);

      // 1. Heavy demonic spiked tail bridged cleanly from pelvis (seg.y + heave, zero double kaiju.y!)
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (8.0 * S),
        anchorY: baseY + 24.0 * SY,
        anchorZ: bodyZ - cosY * (8.0 * S),
        heaveY: verticalHeave,
        baseR: 8.6 * S,
        tipR: 2.6 * S,
        r: CRIMSON_R, g: CRIMSON_G, b: CRIMSON_B,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i === len - 1) {
            for (const side of SIDE_PAIR) {
              renderer.pushClaw(nx + Math.cos(sYaw) * (side * 2.5 * S), ny, nz - Math.sin(sYaw) * (side * 2.5 * S),
                sYaw + Math.PI - side * 0.32, 1.5, 0, 2.2 * S, 9.5 * S, 2.2 * S, DARK_R, DARK_G, DARK_B, 1, 0);
            }
          }
        }
      });

      // 2. Spiked armored demon thighs, shins & feet (tucked cleanly in aerial flight)
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S + flyBlend * 8.0 * S;
        const hipX = bodyX + rightX * (side * 12.2 * S);
        const hipZ = bodyZ + rightZ * (side * 12.2 * S);
        const outYaw = bodyYaw + side * 0.08;
        const thighX = hipX + sinY * (lStride * 4.2 * S), thighY = baseY + 21.5 * SY + liftY * 0.3, thighZ = hipZ + cosY * (lStride * 4.2 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 14.8 * S, 24.5 * SY, 20.5 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, outYaw, -lStride * 0.24 + flyBlend * 0.45, 0);
        const footX = hipX + sinY * (lStride * 7.2 + 4.2) * S, footY = baseY + 2.8 * SY + liftY, footZ = hipZ + cosY * (lStride * 7.2 + 4.2) * S;
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 4.8 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        // Spiked knee armor guard seated squarely on knee front
        renderer.pushClaw((thighX + footX) * 0.5 + sinY * (4.0 * S), (thighY + footY) * 0.5 + 2.0 * SY, (thighZ + footZ) * 0.5 + cosY * (4.0 * S),
          outYaw, 0.75, 0, 2.2 * S, 6.2 * S, 2.2 * S, DARK_R, DARK_G, DARK_B, 1, 0);
        renderer.pushSphere(footX, footY, footZ, 12.6 * S, 8.6 * SY, 16.0 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = outYaw + toe * 0.22;
          renderer.pushClaw(footX + Math.sin(tYaw) * (6.2 * S), footY - 1.2 * SY, footZ + Math.cos(tYaw) * (6.2 * S),
            tYaw, 1.55, 0, 1.8 * S, 4.4 * S, 1.8 * S, 0.85, 0.78, 0.64, 1, 0);
        }
      }

      // 3. Broad demonic armored torso, glowing chest reactor flower, shoulder carapace & muscular clawed arms
      const upperFwd = (sprintInt * 4.5 + flyBlend * 6.5 + hornSlashAmt * 3.5) * S;
      const uOffX = rightX * (walkRoll * 12 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 12 * S) + cosY * upperFwd;
      renderer.pushHiSphere(bodyX, baseY + 22.5 * SY, bodyZ, 22.5 * S, 24.5 * SY, 26.0 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + uOffX, baseY + 39.0 * SY, bodyZ + uOffZ, 26.0 * S, 22.0 * SY, 25.0 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      // Glowing magenta/orange chest Micro-Oxygen sternum vents
      renderer.pushSphere(bodyX + uOffX + sinY * (13.2 * S), baseY + 39.0 * SY, bodyZ + uOffZ + cosY * (13.2 * S),
        8.2 * S, 7.2 * SY, 4.2 * S, 1.0, 0.34 + beamRatio * 0.4, 0.56, 1, 0.45 + beamRatio * 0.55, bodyYaw, walkPitch, walkRoll);

      for (const side of SIDE_PAIR) {
        const sx = bodyX + uOffX + rightX * (side * 12.4 * S) + sinY * (2.5 * S);
        const sy = baseY + 42.0 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 12.4 * S) + cosY * (2.5 * S);
        // Spiked demon shoulder pauldron seated onto chest + full connected upper arm, forearm & claws
        renderer.pushWedge(sx, sy + 2.5 * SY, sz, bodyYaw, 0, -side * 0.45, 11.5 * S, 13.5 * SY, 14.0 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        renderer.pushSphere(sx, sy, sz, 8.8 * S, 8.8 * SY, 9.2 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw);
        const ex = sx + rightX * (side * 3.5 * S) + sinY * (4.5 * S), ey = sy - 5.2 * SY, ez = sz + rightZ * (side * 3.5 * S) + cosY * (4.5 * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.6 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        const hxA = ex + sinY * (8.5 * S), hyA = ey - 1.5 * SY, hzA = ez + cosY * (8.5 * S);
        Wings.drawBone(renderer, ex, ey, ez, hxA, hyA, hzA, 3.2 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        for (let c = -1; c <= 1; c++) {
          renderer.pushClaw(hxA + rightX * (c * 1.5 * S) + sinY * (2.0 * S), hyA, hzA + rightZ * (c * 1.5 * S) + cosY * (2.0 * S),
            bodyYaw + c * 0.14, 1.48, 0, 1.15 * S, 3.8 * S, 1.15 * S, 0.88, 0.82, 0.72, 1, 0);
        }
      }

      // 4. Giant Crimson Devil Bat Wings (using Ghidorah's wingbeat kinematics)
      const wingRaise = Math.max(roarAmt * 0.9, beamBrace * 0.7, flyBlend * 0.45);
      const wingSweepYaw = sweepAmt * 0.75 + roarAmt * 0.35;
      for (const side of SIDE_PAIR) {
        Wings.drawDragonBatWing(renderer, {
          shoulderX: bodyX + uOffX + rightX * (side * 11.5 * S) - sinY * (2.8 * S),
          shoulderY: baseY + 44.5 * SY + side * walkRoll * 7 * SY,
          shoulderZ: bodyZ + uOffZ + rightZ * (side * 11.5 * S) - cosY * (2.8 * S),
          hipX: bodyX + rightX * (side * 9.0 * S) - sinY * (3.5 * S),
          hipY: baseY + 21.5 * SY,
          hipZ: bodyZ + rightZ * (side * 9.0 * S) - cosY * (3.5 * S),
          bodyYaw, side, wingPhase: kaiju.wingPhase, flyBlend, wingSweepYaw, wingRaise, time,
          S, SY,
          boneRgb: [DARK_R, DARK_G, DARK_B],
          wingRgb: [WING_R, WING_G, WING_B],
          boneEmissive: SKIN,
          wingEmissive: SKIN,
          spanScaleMul: 1.06,
          clawRgb: [0.92, 0.76, 0.24]
        });
      }

      // 5. Muscular neck collar bridging chest into Demonic Horned Head & Forehead LASER HORN
      const hPitch = -roarAmt * 0.30 + walkPitch * 0.35 + hornSlashAmt * 0.38;
      const chestTopX = bodyX + uOffX + sinY * (2.5 * S), chestTopY = baseY + 45.5 * SY, chestTopZ = bodyZ + uOffZ + cosY * (2.5 * S);
      const hx = bodyX + uOffX + sinY * (6.8 * S);
      const hy = baseY + 54.5 * SY;
      const hz = bodyZ + uOffZ + cosY * (6.8 * S);
      Wings.drawBone(renderer, chestTopX, chestTopY, chestTopZ, hx, hy - 2.0 * SY, hz, 7.2 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
      renderer.pushHiSphere((chestTopX + hx) * 0.5, (chestTopY + hy) * 0.5, (chestTopZ + hz) * 0.5,
        13.5 * S, 10.5 * SY, 13.5 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw);

      const HS = S * 0.82;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

      renderer.pushHiSphere(hx, hy, hz, 11.2 * HS, 8.8 * HS, 15.0 * HS, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, hPitch, 0);
      renderer.pushSphere(hx + hFwdX * (8.0 * HS), headY_off(hy, hFwdY, 8.0 * HS), hz + hFwdZ * (8.0 * HS),
        7.0 * HS, 5.2 * HS, 10.2 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, bodyYaw, hPitch, 0);

      // Flared demonic cheek crests rooted directly into skull temples + glowing golden eyes
      for (const side of SIDE_PAIR) {
        renderer.pushWedge(hx + rightX * (side * 4.8 * HS) - hFwdX * (1.2 * HS) + hUpX * (1.6 * HS),
          hy - hFwdY * (1.2 * HS) + hUpY * (1.6 * HS),
          hz + rightZ * (side * 4.8 * HS) - hFwdZ * (1.2 * HS) + hUpZ * (1.6 * HS),
          bodyYaw - side * 0.35, -0.35 + hPitch, -side * 0.72, 3.2 * HS, 12.5 * HS, 8.5 * HS, DARK_R, DARK_G, DARK_B, 1, 0);
        renderer.pushSphere(hx + hFwdX * (6.6 * HS) + rightX * (side * 3.4 * HS) + hUpX * (1.6 * HS),
          hy + hFwdY * (6.6 * HS) + hUpY * (1.6 * HS),
          hz + hFwdZ * (6.6 * HS) + rightZ * (side * 3.4 * HS) + hUpZ * (1.6 * HS),
          1.6 * HS, 1.15 * HS, 1.7 * HS, 1.0, 0.82, 0.18, 1, 0.90, bodyYaw, hPitch, 0);
      }

      // SIGNATURE LUMINOUS GOLDEN LASER HORN embedded deeply inside brow cranium
      const hornGlow = Math.min(1, 0.65 + hornSlashAmt * 0.35);
      const hornBaseX = hx + hFwdX * (3.6 * HS) + hUpX * (2.6 * HS);
      const hornBaseY = hy + hFwdY * (3.6 * HS) + hUpY * (2.6 * HS);
      const hornBaseZ = hz + hFwdZ * (3.6 * HS) + hUpZ * (2.6 * HS);
      renderer.pushWedge(hornBaseX, hornBaseY, hornBaseZ,
        bodyYaw, 0.68 + hPitch, 0, 3.6 * HS, 17.5 * HS, 6.2 * HS, 1.0, 0.78 + hornSlashAmt * 0.2, 0.16, 1, hornGlow);

      if (kaiju.hornPos) {
        kaiju.hornPos.x = hornBaseX + hFwdX * (10.5 * HS) + hUpX * (9.5 * HS);
        kaiju.hornPos.y = hornBaseY + hFwdY * (10.5 * HS) + hUpY * (9.5 * HS);
        kaiju.hornPos.z = hornBaseZ + hFwdZ * (10.5 * HS) + hUpZ * (9.5 * HS);
      }

      const jawOpen = Math.max(0.24, beamRatio * 1.10, roarAmt * 1.05);
      renderer.pushSphere(hx + hFwdX * (5.6 * HS), hy - (2.2 + jawOpen * 2.6) * HS, hz + hFwdZ * (5.6 * HS),
        6.4 * HS, 2.8 * HS, 12.6 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, bodyYaw, hPitch + jawOpen * 0.45, 0);

      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = hx + hFwdX * (8.0 * HS);
        kaiju.mouthPos.y = hy - 1.4 * HS + hFwdY * (8.0 * HS);
        kaiju.mouthPos.z = hz + hFwdZ * (8.0 * HS);
      }
    }
  });

  function headY_off(hy, hFwdY, f) {
    return hy + hFwdY * f;
  }
})();
