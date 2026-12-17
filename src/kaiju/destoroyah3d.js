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

  const CRIMSON_R = 0.44, CRIMSON_G = 0.06, CRIMSON_B = 0.10;
  const DARK_R = 0.19, DARK_G = 0.04, DARK_B = 0.07;
  const BELLY_R = 0.58, BELLY_G = 0.09, BELLY_B = 0.12;
  const WING_R = 0.56, WING_G = 0.10, WING_B = 0.14;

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

      // 1. Heavy demonic armored tail with dorsal carapace ridges & crustacean pincer tip
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (8.5 * S),
        anchorY: baseY + 23.5 * SY,
        anchorZ: bodyZ - cosY * (8.5 * S),
        heaveY: verticalHeave,
        baseR: 9.2 * S,
        tipR: 2.8 * S,
        r: CRIMSON_R, g: CRIMSON_G, b: CRIMSON_B,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i >= 1 && i < len - 1) {
            const dorsalSize = rad * 1.15;
            renderer.pushWedge(nx, ny + rad * 0.72, nz, sYaw, -0.42, 0,
              dorsalSize * 0.75, dorsalSize * 1.75, dorsalSize * 1.25, DARK_R, DARK_G, DARK_B, 1, 0);
            if (i % 2 === 0 && i < len - 2) {
              for (const side of SIDE_PAIR) {
                renderer.pushClaw(nx + Math.cos(sYaw) * (side * rad * 0.72), ny + rad * 0.15, nz - Math.sin(sYaw) * (side * rad * 0.72),
                  sYaw - side * 0.85, 1.35, side * 0.35, rad * 0.42, rad * 1.25, rad * 0.42, DARK_R, DARK_G, DARK_B, 1, 0);
              }
            }
          }
          if (i === len - 1) {
            // Iconic crustacean scissor-pincer tail claw anchored smoothly at the tip bulb
            renderer.pushSphere(nx, ny, nz, 4.4 * S, 3.6 * S, 5.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, sYaw);
            const tipBackYaw = sYaw + Math.PI;
            for (const side of SIDE_PAIR) {
              const pYaw = tipBackYaw - side * 0.42;
              renderer.pushWedge(
                nx + Math.cos(sYaw) * (side * 2.2 * S) - Math.sin(sYaw) * (2.6 * S),
                ny + 0.6 * S,
                nz - Math.sin(sYaw) * (side * 2.2 * S) - Math.cos(sYaw) * (2.6 * S),
                pYaw, 1.12, side * 0.25, 2.8 * S, 13.5 * S, 5.2 * S, DARK_R, DARK_G, DARK_B, 1, 0
              );
              renderer.pushClaw(
                nx + Math.cos(sYaw) * (side * 2.6 * S) - Math.sin(sYaw) * (6.2 * S),
                ny + 0.5 * S,
                nz - Math.sin(sYaw) * (side * 2.6 * S) - Math.cos(sYaw) * (6.2 * S),
                tipBackYaw + side * 0.22, 1.48, 0, 1.8 * S, 7.2 * S, 1.8 * S, 0.85, 0.76, 0.62, 1, 0
              );
            }
            renderer.pushClaw(nx - Math.sin(sYaw) * (2.8 * S), ny + 2.4 * S, nz - Math.cos(sYaw) * (2.8 * S),
              tipBackYaw, 0.92, 0, 2.0 * S, 8.8 * S, 2.4 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, 0);
          }
        }
      });

      // 2. Spiked armored demon thighs, shins & clawed feet (tucked cleanly in aerial flight)
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S + flyBlend * 8.0 * S;
        const hipX = bodyX + rightX * (side * 12.6 * S);
        const hipZ = bodyZ + rightZ * (side * 12.6 * S);
        const outYaw = bodyYaw + side * 0.08;
        const thighX = hipX + sinY * (lStride * 4.2 * S), thighY = baseY + 21.5 * SY + liftY * 0.3, thighZ = hipZ + cosY * (lStride * 4.2 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 15.0 * S, 24.5 * SY, 20.8 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, outYaw, -lStride * 0.24 + flyBlend * 0.45, 0);
        // Lateral dark maroon thigh armor plate
        renderer.pushWedge(thighX + rightX * (side * 5.8 * S), thighY + 2.0 * SY, thighZ + rightZ * (side * 5.8 * S),
          outYaw, -0.18, -side * 0.36, 7.2 * S, 16.5 * SY, 12.0 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        const footX = hipX + sinY * (lStride * 7.2 + 4.2) * S, footY = baseY + 2.8 * SY + liftY, footZ = hipZ + cosY * (lStride * 7.2 + 4.2) * S;
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 5.1 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        // Dual spiked knee armor spur + patella guard
        const kneeX = (thighX + footX) * 0.5 + sinY * (4.4 * S);
        const kneeY = (thighY + footY) * 0.5 + 2.2 * SY;
        const kneeZ = (thighZ + footZ) * 0.5 + cosY * (4.4 * S);
        renderer.pushWedge(kneeX, kneeY, kneeZ, outYaw, 0.55, 0, 5.8 * S, 7.5 * SY, 6.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        renderer.pushClaw(kneeX + sinY * (1.8 * S), kneeY + 1.2 * SY, kneeZ + cosY * (1.8 * S),
          outYaw, 0.85, 0, 2.1 * S, 6.8 * S, 2.1 * S, DARK_R, DARK_G, DARK_B, 1, 0);
        renderer.pushSphere(footX, footY, footZ, 12.8 * S, 8.6 * SY, 16.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = outYaw + toe * 0.22;
          renderer.pushClaw(footX + Math.sin(tYaw) * (6.2 * S), footY - 1.2 * SY, footZ + Math.cos(tYaw) * (6.2 * S),
            tYaw, 1.55, 0, 1.8 * S, 4.6 * S, 1.8 * S, 0.85, 0.78, 0.64, 1, 0);
        }
      }

      // 3. Segmented crustacean torso, ridged blood-red belly, armored chest carapace & spiked aggregate shoulders
      const upperFwd = (sprintInt * 4.5 + flyBlend * 6.5 + hornSlashAmt * 3.5) * S;
      const uOffX = rightX * (walkRoll * 12 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 12 * S) + cosY * upperFwd;
      renderer.pushHiSphere(bodyX, baseY + 22.5 * SY, bodyZ, 23.0 * S, 24.5 * SY, 26.2 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + uOffX, baseY + 39.0 * SY, bodyZ + uOffZ, 26.6 * S, 22.2 * SY, 25.2 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      // Segmented blood-red abdominal armor plates
      for (let ab = 0; ab < 3; ab++) {
        const tAb = ab / 2;
        const abY = baseY + (20.5 + ab * 6.2) * SY;
        const abFwd = (12.8 - ab * 0.6) * S + upperFwd * (0.25 + tAb * 0.45);
        renderer.pushSphere(bodyX + uOffX * (0.25 + tAb * 0.45) + sinY * abFwd, abY, bodyZ + uOffZ * (0.25 + tAb * 0.45) + cosY * abFwd,
          (12.2 + ab * 1.4) * S, 3.8 * SY, 5.2 * S, BELLY_R, BELLY_G, BELLY_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }
      // Sculpted dark maroon pectoral shield plates + glowing central Micro-Oxygen sternum fissure
      for (const side of SIDE_PAIR) {
        renderer.pushWedge(
          bodyX + uOffX + rightX * (side * 9.2 * S) + sinY * (10.5 * S),
          baseY + 41.2 * SY + side * walkRoll * 4 * SY,
          bodyZ + uOffZ + rightZ * (side * 9.2 * S) + cosY * (10.5 * S),
          bodyYaw - side * 0.24, 0.28, -side * 0.28, 12.2 * S, 13.5 * SY, 9.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN
        );
      }
      const coreGlow = 0.45 + beamRatio * 0.55;
      renderer.pushSphere(bodyX + uOffX + sinY * (13.6 * S), baseY + 39.2 * SY, bodyZ + uOffZ + cosY * (13.6 * S),
        5.8 * S, 8.2 * SY, 4.4 * S, 1.0, 0.36 + beamRatio * 0.45, 0.52, 1, coreGlow, bodyYaw, walkPitch, walkRoll);

      for (const side of SIDE_PAIR) {
        const sx = bodyX + uOffX + rightX * (side * 13.2 * S) + sinY * (2.6 * S);
        const sy = baseY + 42.2 * SY + side * walkRoll * 6 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 13.2 * S) + cosY * (2.6 * S);
        // Heavy crustacean shoulder carapace flared outward + 3-spike aggregate cluster
        renderer.pushWedge(sx + rightX * (side * 2.5 * S), sy + 3.0 * SY, sz + rightZ * (side * 2.5 * S),
          bodyYaw - side * 0.25, -0.18, -side * 0.62, 12.0 * S, 15.0 * SY, 14.8 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        for (let sp = 0; sp < 3; sp++) {
          renderer.pushClaw(
            sx + rightX * (side * (4.8 + sp * 1.4) * S) - sinY * ((sp - 1) * 3.0 * S),
            sy + (6.8 - sp * 1.6) * SY,
            sz + rightZ * (side * (4.8 + sp * 1.4) * S) - cosY * ((sp - 1) * 3.0 * S),
            bodyYaw - side * (0.55 + sp * 0.22), 0.32 - sp * 0.16, -side * 0.72,
            2.1 * S, (9.2 - sp * 1.4) * S, 2.1 * S, DARK_R, DARK_G, DARK_B, 1, 0
          );
        }
        renderer.pushSphere(sx, sy, sz, 9.0 * S, 8.8 * SY, 9.4 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw);
        const ex = sx + rightX * (side * 3.8 * S) + sinY * (4.8 * S), ey = sy - 5.4 * SY, ez = sz + rightZ * (side * 3.8 * S) + cosY * (4.8 * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.8 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        const hxA = ex + sinY * (8.8 * S), hyA = ey - 1.6 * SY, hzA = ez + cosY * (8.8 * S);
        Wings.drawBone(renderer, ex, ey, ez, hxA, hyA, hzA, 3.4 * S, DARK_R, DARK_G, DARK_B, SKIN);
        for (let c = -1; c <= 1; c++) {
          renderer.pushClaw(hxA + rightX * (c * 1.5 * S) + sinY * (2.2 * S), hyA, hzA + rightZ * (c * 1.5 * S) + cosY * (2.2 * S),
            bodyYaw + c * 0.14, 1.48, 0, 1.2 * S, 4.2 * S, 1.2 * S, 0.88, 0.82, 0.72, 1, 0);
        }
      }

      // 4. Four Movie-Accurate Crimson Devil Bat Wings (Giant upper pair + Secondary lower devil wings)
      const wingRaise = Math.max(roarAmt * 0.9, beamBrace * 0.7, flyBlend * 0.45);
      const wingSweepYaw = sweepAmt * 0.75 + roarAmt * 0.35;
      for (const side of SIDE_PAIR) {
        // Upper colossal primary wings
        Wings.drawDragonBatWing(renderer, {
          shoulderX: bodyX + uOffX + rightX * (side * 11.8 * S) - sinY * (2.8 * S),
          shoulderY: baseY + 46.2 * SY + side * walkRoll * 7 * SY,
          shoulderZ: bodyZ + uOffZ + rightZ * (side * 11.8 * S) - cosY * (2.8 * S),
          hipX: bodyX + rightX * (side * 9.0 * S) - sinY * (3.5 * S),
          hipY: baseY + 22.0 * SY,
          hipZ: bodyZ + rightZ * (side * 9.0 * S) - cosY * (3.5 * S),
          bodyYaw, side, wingPhase: kaiju.wingPhase, flyBlend, wingSweepYaw, wingRaise, time,
          S, SY,
          boneRgb: [DARK_R, DARK_G, DARK_B],
          wingRgb: [WING_R, WING_G, WING_B],
          boneEmissive: SKIN,
          wingEmissive: SKIN,
          spanScaleMul: 1.08,
          clawRgb: [0.92, 0.76, 0.24]
        });
        // Lower secondary devil wings (1995 Perfect Form 4-wing silhouette)
        Wings.drawDragonBatWing(renderer, {
          shoulderX: bodyX + uOffX * 0.65 + rightX * (side * 9.8 * S) - sinY * (6.2 * S),
          shoulderY: baseY + 34.5 * SY + side * walkRoll * 5 * SY,
          shoulderZ: bodyZ + uOffZ * 0.65 + rightZ * (side * 9.8 * S) - cosY * (6.2 * S),
          hipX: bodyX + rightX * (side * 7.8 * S) - sinY * (5.5 * S),
          hipY: baseY + 17.5 * SY,
          hipZ: bodyZ + rightZ * (side * 7.8 * S) - cosY * (5.5 * S),
          bodyYaw, side, wingPhase: kaiju.wingPhase, flyBlend,
          wingSweepYaw: wingSweepYaw - 0.14,
          wingRaise: wingRaise * 0.75,
          time, S, SY,
          boneRgb: [DARK_R, DARK_G, DARK_B],
          wingRgb: [WING_R * 0.90, WING_G * 0.90, WING_B * 0.90],
          boneEmissive: SKIN,
          wingEmissive: SKIN,
          spanScaleMul: 0.72,
          phaseOffset: -0.45,
          drawClawCrest: false
        });
      }

      // 5. Armored neck bridge leading to 1995 Demonic Head, Swept-Back Devil Frills & LASER HORN
      const hPitch = -roarAmt * 0.30 + walkPitch * 0.35 + hornSlashAmt * 0.38;
      const chestTopX = bodyX + uOffX + sinY * (3.2 * S), chestTopY = baseY + 46.8 * SY, chestTopZ = bodyZ + uOffZ + cosY * (3.2 * S);
      const midNx = bodyX + uOffX + sinY * (5.8 * S), midNy = baseY + 52.2 * SY, midNz = bodyZ + uOffZ + cosY * (5.8 * S);
      const hx = bodyX + uOffX + sinY * (9.2 * S);
      const hy = baseY + 57.5 * SY;
      const hz = bodyZ + uOffZ + cosY * (9.2 * S);
      Wings.drawBone(renderer, chestTopX, chestTopY, chestTopZ, hx, hy - 2.0 * SY, hz, 7.6 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
      renderer.pushHiSphere(midNx, midNy, midNz, 13.0 * S, 10.2 * SY, 13.4 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw);
      // Dorsal neck armor crests
      renderer.pushWedge(midNx - sinY * (4.2 * S), midNy + 4.5 * SY, midNz - cosY * (4.2 * S),
        bodyYaw, -0.35, 0, 5.2 * S, 9.5 * SY, 8.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);

      const HS = S * 0.84;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

      renderer.pushHiSphere(hx, hy, hz, 11.4 * HS, 8.8 * HS, 15.2 * HS, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, hPitch, 0);
      renderer.pushSphere(hx + hFwdX * (8.2 * HS), headY_off(hy, hFwdY, 8.2 * HS), hz + hFwdZ * (8.2 * HS),
        6.8 * HS, 5.0 * HS, 10.4 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, bodyYaw, hPitch, 0);
      // Sharp nasal crustacean horn spur on tip of snout
      renderer.pushClaw(hx + hFwdX * (13.4 * HS) + hUpX * (2.6 * HS),
        hy + hFwdY * (13.4 * HS) + hUpY * (2.6 * HS),
        hz + hFwdZ * (13.4 * HS) + hUpZ * (2.6 * HS),
        bodyYaw, 0.25 + hPitch, 0, 1.5 * HS, 5.2 * HS, 1.6 * HS, DARK_R, DARK_G, DARK_B, 1, 0);

      // Sweeping 1995 devil cheek frills, upper backward-swept brow horns & glowing yellow-orange eyes
      for (const side of SIDE_PAIR) {
        // Wide lower backward-swept lateral winged frill
        renderer.pushWedge(hx + rightX * (side * 5.2 * HS) - hFwdX * (1.8 * HS) + hUpX * (0.4 * HS),
          hy - hFwdY * (1.8 * HS) + hUpY * (0.4 * HS),
          hz + rightZ * (side * 5.2 * HS) - hFwdZ * (1.8 * HS) + hUpZ * (0.4 * HS),
          bodyYaw - side * 0.28, -0.56 + hPitch, -side * 0.78, 3.8 * HS, 18.5 * HS, 10.5 * HS, DARK_R, DARK_G, DARK_B, 1, 0);
        // Upper swept-back demon brow horn flanking the central Laser Horn
        renderer.pushWedge(hx + rightX * (side * 3.8 * HS) - hFwdX * (0.4 * HS) + hUpX * (3.6 * HS),
          hy - hFwdY * (0.4 * HS) + hUpY * (3.6 * HS),
          hz + rightZ * (side * 3.8 * HS) - hFwdZ * (0.4 * HS) + hUpZ * (3.6 * HS),
          bodyYaw - side * 0.22, -0.68 + hPitch, -side * 0.42, 2.6 * HS, 14.2 * HS, 6.2 * HS, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, 0);
        // Fierce golden-orange devil eyes
        renderer.pushSphere(hx + hFwdX * (6.8 * HS) + rightX * (side * 3.5 * HS) + hUpX * (1.8 * HS),
          hy + hFwdY * (6.8 * HS) + hUpY * (1.8 * HS),
          hz + hFwdZ * (6.8 * HS) + rightZ * (side * 3.5 * HS) + hUpZ * (1.8 * HS),
          1.65 * HS, 1.15 * HS, 1.8 * HS, 1.0, 0.84, 0.14, 1, 0.95, bodyYaw, hPitch, 0);
        // Twin crustacean side mandibles + fang tips flanking jaw
        renderer.pushClaw(hx + hFwdX * (9.2 * HS) + rightX * (side * 3.6 * HS) - hUpX * (1.6 * HS),
          hy + hFwdY * (9.2 * HS) - hUpY * (1.6 * HS),
          hz + hFwdZ * (9.2 * HS) + rightZ * (side * 3.6 * HS) - hUpZ * (1.6 * HS),
          bodyYaw - side * 0.35, 1.72 + hPitch, side * 0.25, 1.2 * HS, 4.4 * HS, 1.2 * HS, 0.88, 0.82, 0.68, 1, 0);
      }

      // SIGNATURE LUMINOUS AMBER-GOLD HORN KATANA (Variable Slicer) embedded in brow cranium
      const hornGlow = Math.min(1, 0.72 + hornSlashAmt * 0.28);
      const hornBaseX = hx + hFwdX * (3.2 * HS) + hUpX * (3.4 * HS);
      const hornBaseY = hy + hFwdY * (3.2 * HS) + hUpY * (3.4 * HS);
      const hornBaseZ = hz + hFwdZ * (3.2 * HS) + hUpZ * (3.4 * HS);
      // Dark armored forehead socket Collar gripping the golden horn
      renderer.pushWedge(hornBaseX - hFwdX * (0.6 * HS), hornBaseY - hFwdY * (0.6 * HS) - 1.0 * HS, hornBaseZ - hFwdZ * (0.6 * HS),
        bodyYaw, 0.35 + hPitch, 0, 4.2 * HS, 6.2 * HS, 5.2 * HS, DARK_R, DARK_G, DARK_B, 1, 0);
      renderer.pushWedge(hornBaseX, hornBaseY, hornBaseZ,
        bodyYaw, 0.42 + hPitch, 0, 2.6 * HS, 21.5 * HS, 6.8 * HS, 1.0, 0.80 + hornSlashAmt * 0.2, 0.14, 1, hornGlow);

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
