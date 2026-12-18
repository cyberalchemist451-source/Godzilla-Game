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
      walkCadence: Math.PI,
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
      const moveFactor = Math.min(1, Math.max(kaiju.walkIntensity || 0, Math.hypot(kaiju.vx, kaiju.vz) / 55));
      const flyMoveRaw = flyBlend * moveFactor * (1 - roarAmt * 0.45);
      const horizFly = flyMoveRaw * flyMoveRaw * (3 - 2 * flyMoveRaw);
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded;
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const lateralSway = -stride * 4.2 * S;
      const flightBob = flyBlend * (-Math.cos(kaiju.wingPhase - 0.35)) * 2.2 * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt) * S + flightBob;
      const walkRoll = stride * 0.052 + kaiju.roll;
      const aeroPitch = horizFly * (1.14 + sprintInt * 0.14);
      const walkPitch = 0.03 * walkInt + sprintInt * 0.20 * (1 - horizFly * 0.65) + flyBlend * 0.20 * (1 - horizFly) + hornSlashAmt * 0.24;
      const torsoPitch = walkPitch + aeroPitch;
      const bodyYaw = kaiju.yaw - stride * 0.06;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      // Rigid torso-pitch helper rotating Destoroyah smoothly around mid-torso into horizontal demon flight
      const pivotY = baseY + 28.0 * SY;
      const pCos = Math.cos(aeroPitch);
      const pSin = Math.sin(aeroPitch);
      const tpX = (f, u, l) => bodyX + sinY * (f * pCos + u * pSin) + rightX * l;
      const tpY = (f, u) => pivotY + (-f * pSin + u * pCos);
      const tpZ = (f, u, l) => bodyZ + cosY * (f * pCos + u * pSin) + rightZ * l;

      const shadowScale = Math.max(0.40, 1 - kaiju.y / 380);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 58 * S * shadowScale, 0.3, 58 * S * shadowScale, 0.04, 0.02, 0.03, 0.46 * shadowScale, 0);

      // 1. Heavy demonic armored tail with dorsal carapace ridges & crustacean pincer tip
      const tailAnchorY = tpY(-8.5 * S, -4.5 * SY);
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: tpX(-8.5 * S, -4.5 * SY, 0),
        anchorY: tailAnchorY,
        anchorZ: tpZ(-8.5 * S, -4.5 * SY, 0),
        heaveY: verticalHeave,
        baseR: 9.2 * S,
        tipR: 2.8 * S,
        r: CRIMSON_R, g: CRIMSON_G, b: CRIMSON_B,
        emissive: SKIN,
        extraLiftFn: horizFly > 0.01 ? (seg, i, t) => {
          const streamY = (tailAnchorY - verticalHeave) + t * (2.5 * SY);
          return seg.y * (1 - horizFly) + streamY * horizFly;
        } : null,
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

      // 2. Spiked armored demon thighs, shins & clawed feet (streamline backward cleanly in horizontal flight)
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S + flyBlend * 8.0 * S;
        const hipLat = side * (12.6 - horizFly * 1.2) * S;
        const hipX = tpX(0, -6.5 * SY, hipLat);
        const hipY = tpY(0, -6.5 * SY);
        const hipZ = tpZ(0, -6.5 * SY, hipLat);
        const outYaw = bodyYaw + side * (0.08 * (1 - horizFly * 0.5));
        const thighPitch = -lStride * 0.24 + flyBlend * 0.45 + horizFly * 0.84;
        const thighX = hipX + sinY * ((lStride * 4.2 - horizFly * 4.5) * S);
        const thighY = hipY + liftY * 0.3;
        const thighZ = hipZ + cosY * ((lStride * 4.2 - horizFly * 4.5) * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 15.0 * S, 24.5 * SY, 20.8 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, outYaw, thighPitch, 0);
        // Lateral dark maroon thigh armor plate
        renderer.pushWedge(thighX + rightX * (side * 5.8 * S), thighY + 2.0 * SY, thighZ + rightZ * (side * 5.8 * S),
          outYaw, -0.18 + horizFly * 0.88, -side * 0.36, 7.2 * S, 16.5 * SY, 12.0 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        const footX = hipX + sinY * ((lStride * 7.2 + 4.2 - horizFly * 28.0) * S);
        const footY = (baseY + 2.8 * SY + liftY) * (1 - horizFly) + (hipY - 3.0 * SY) * horizFly;
        const footZ = hipZ + cosY * ((lStride * 7.2 + 4.2 - horizFly * 28.0) * S);
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 5.1 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        // Dual spiked knee armor spur + patella guard
        const kneeX = (thighX + footX) * 0.5 + sinY * ((4.4 * (1 - horizFly * 1.1)) * S);
        const kneeY = (thighY + footY) * 0.5 + (2.2 - horizFly * 3.5) * SY;
        const kneeZ = (thighZ + footZ) * 0.5 + cosY * ((4.4 * (1 - horizFly * 1.1)) * S);
        renderer.pushWedge(kneeX, kneeY, kneeZ, outYaw, 0.55 + horizFly * 1.10, 0, 5.8 * S, 7.5 * SY, 6.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        renderer.pushClaw(kneeX + sinY * (1.8 * S * (1 - horizFly)), kneeY + (1.2 - horizFly * 2.2) * SY, kneeZ + cosY * (1.8 * S * (1 - horizFly)),
          outYaw, 0.85 + horizFly * 1.35, 0, 2.1 * S, 6.8 * S, 2.1 * S, DARK_R, DARK_G, DARK_B, 1, 0);
        const footPitch = flyBlend * 0.45 + horizFly * 1.50;
        const toeClawPitch = 1.55 + flyBlend * 0.55 + horizFly * 1.95;
        const toeDir = 1 - horizFly * 1.85;
        renderer.pushSphere(footX, footY, footZ, 12.8 * S, 8.6 * SY, 16.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, footPitch, 0);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = outYaw + toe * 0.22;
          renderer.pushClaw(footX + Math.sin(tYaw) * (6.2 * S * toeDir), footY - 1.2 * SY * (1 - horizFly * 0.6), footZ + Math.cos(tYaw) * (6.2 * S * toeDir),
            tYaw, toeClawPitch, 0, 1.8 * S, 4.6 * S, 1.8 * S, 0.85, 0.78, 0.64, 1, 0);
        }
      }

      // 3. Segmented crustacean torso, ridged blood-red belly, armored chest carapace & spiked aggregate shoulders
      const upperFwd = (sprintInt * 4.5 * (1 - horizFly * 0.6) + flyBlend * 6.5 * (1 - horizFly * 0.75) + hornSlashAmt * 3.5) * S;
      const upperLat = walkRoll * 12 * S;
      renderer.pushHiSphere(tpX(0, -5.5 * SY, 0), tpY(0, -5.5 * SY), tpZ(0, -5.5 * SY, 0), 23.0 * S, 24.5 * SY, 26.2 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, torsoPitch, walkRoll);
      renderer.pushHiSphere(tpX(upperFwd, 11.0 * SY, upperLat), tpY(upperFwd, 11.0 * SY), tpZ(upperFwd, 11.0 * SY, upperLat), 26.6 * S, 22.2 * SY, 25.2 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, torsoPitch, walkRoll);
      // Segmented blood-red abdominal armor plates
      for (let ab = 0; ab < 3; ab++) {
        const tAb = ab / 2;
        const abU = (-7.5 + ab * 6.2) * SY;
        const abF = (12.8 - ab * 0.6) * S + upperFwd * (0.25 + tAb * 0.45);
        const abL = upperLat * (0.25 + tAb * 0.45);
        renderer.pushSphere(tpX(abF, abU, abL), tpY(abF, abU), tpZ(abF, abU, abL),
          (12.2 + ab * 1.4) * S, 3.8 * SY, 5.2 * S, BELLY_R, BELLY_G, BELLY_B, 1, SKIN, bodyYaw, torsoPitch, walkRoll);
      }
      // Sculpted dark maroon pectoral shield plates + glowing central Micro-Oxygen sternum fissure
      for (const side of SIDE_PAIR) {
        const pF = upperFwd + 10.5 * S;
        const pU = 13.2 * SY + side * walkRoll * 4 * SY;
        const pL = upperLat + side * 9.2 * S;
        renderer.pushWedge(
          tpX(pF, pU, pL), tpY(pF, pU), tpZ(pF, pU, pL),
          bodyYaw - side * 0.24, 0.28 + aeroPitch, -side * 0.28, 12.2 * S, 13.5 * SY, 9.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN
        );
      }
      const coreGlow = 0.45 + beamRatio * 0.55;
      renderer.pushSphere(tpX(upperFwd + 13.6 * S, 11.2 * SY, upperLat), tpY(upperFwd + 13.6 * S, 11.2 * SY), tpZ(upperFwd + 13.6 * S, 11.2 * SY, upperLat),
        5.8 * S, 8.2 * SY, 4.4 * S, 1.0, 0.36 + beamRatio * 0.45, 0.52, 1, coreGlow, bodyYaw, torsoPitch, walkRoll);

      for (const side of SIDE_PAIR) {
        const sF = upperFwd + 2.6 * S;
        const sU = 14.2 * SY + side * walkRoll * 6 * SY;
        const sL = upperLat + side * 13.2 * S;
        const sx = tpX(sF, sU, sL);
        const sy = tpY(sF, sU);
        const sz = tpZ(sF, sU, sL);
        // Heavy crustacean shoulder carapace flared outward + 3-spike aggregate cluster
        renderer.pushWedge(tpX(sF, sU + 3.0 * SY, sL + side * 2.5 * S), tpY(sF, sU + 3.0 * SY), tpZ(sF, sU + 3.0 * SY, sL + side * 2.5 * S),
          bodyYaw - side * 0.25, -0.18 + aeroPitch * 0.85, -side * 0.62, 12.0 * S, 15.0 * SY, 14.8 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        for (let sp = 0; sp < 3; sp++) {
          const spF = sF - (sp - 1) * 3.0 * S;
          const spU = sU + (6.8 - sp * 1.6) * SY;
          const spL = sL + side * (4.8 + sp * 1.4) * S;
          renderer.pushClaw(
            tpX(spF, spU, spL), tpY(spF, spU), tpZ(spF, spU, spL),
            bodyYaw - side * (0.55 + sp * 0.22), 0.32 - sp * 0.16 + aeroPitch * 0.8, -side * 0.72,
            2.1 * S, (9.2 - sp * 1.4) * S, 2.1 * S, DARK_R, DARK_G, DARK_B, 1, 0
          );
        }
        renderer.pushSphere(sx, sy, sz, 9.0 * S, 8.8 * SY, 9.4 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw);
        // Forearms tuck sleekly under horizontal chest when flying forward
        const ex = sx + rightX * (side * (3.8 - horizFly * 1.2) * S) + sinY * ((4.8 - horizFly * 5.2) * S);
        const ey = sy - (5.4 + horizFly * 2.6) * SY;
        const ez = sz + rightZ * (side * (3.8 - horizFly * 1.2) * S) + cosY * ((4.8 - horizFly * 5.2) * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.8 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        const hxA = ex + sinY * ((8.8 - horizFly * 2.0) * S);
        const hyA = ey - (1.6 + horizFly * 1.5) * SY;
        const hzA = ez + cosY * ((8.8 - horizFly * 2.0) * S);
        Wings.drawBone(renderer, ex, ey, ez, hxA, hyA, hzA, 3.4 * S, DARK_R, DARK_G, DARK_B, SKIN);
        for (let c = -1; c <= 1; c++) {
          renderer.pushClaw(hxA + rightX * (c * 1.5 * S) + sinY * (2.2 * S), hyA, hzA + rightZ * (c * 1.5 * S) + cosY * (2.2 * S),
            bodyYaw + c * 0.14, 1.48 + horizFly * 0.35, 0, 1.2 * S, 4.2 * S, 1.2 * S, 0.88, 0.82, 0.72, 1, 0);
        }
      }

      // 4. Four Movie-Accurate Crimson Devil Bat Wings locked seamlessly onto horizontal torso
      const wingRaise = Math.max(roarAmt * 0.9, beamBrace * 0.7, flyBlend * 0.45);
      const wingSweepYaw = sweepAmt * 0.75 + roarAmt * 0.35 - horizFly * 0.16;
      for (const side of SIDE_PAIR) {
        const uShF = upperFwd - 2.8 * S;
        const uShU = 18.2 * SY + side * walkRoll * 7 * SY;
        const uShL = upperLat + side * 11.8 * S;
        const uHpF = -3.5 * S;
        const uHpU = -6.0 * SY;
        const uHpL = side * 9.0 * S;
        // Upper colossal primary wings
        Wings.drawDragonBatWing(renderer, {
          shoulderX: tpX(uShF, uShU, uShL),
          shoulderY: tpY(uShF, uShU),
          shoulderZ: tpZ(uShF, uShU, uShL),
          hipX: tpX(uHpF, uHpU, uHpL),
          hipY: tpY(uHpF, uHpU),
          hipZ: tpZ(uHpF, uHpU, uHpL),
          bodyYaw, side, wingPhase: kaiju.wingPhase, flyBlend, wingSweepYaw, wingRaise, time,
          S, SY,
          boneRgb: [DARK_R, DARK_G, DARK_B],
          wingRgb: [WING_R, WING_G, WING_B],
          boneEmissive: SKIN,
          wingEmissive: SKIN,
          spanScaleMul: 1.08,
          clawRgb: [0.92, 0.76, 0.24]
        });
        const lShF = upperFwd * 0.65 - 6.2 * S;
        const lShU = 6.5 * SY + side * walkRoll * 5 * SY;
        const lShL = upperLat * 0.65 + side * 9.8 * S;
        const lHpF = -5.5 * S;
        const lHpU = -10.5 * SY;
        const lHpL = side * 7.8 * S;
        // Lower secondary devil wings (1995 Perfect Form 4-wing silhouette)
        Wings.drawDragonBatWing(renderer, {
          shoulderX: tpX(lShF, lShU, lShL),
          shoulderY: tpY(lShF, lShU),
          shoulderZ: tpZ(lShF, lShU, lShL),
          hipX: tpX(lHpF, lHpU, lHpL),
          hipY: tpY(lHpF, lHpU),
          hipZ: tpZ(lHpF, lHpU, lHpL),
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
      // Head stays aimed fiercely straight ahead along flight path even while torso flies horizontally!
      const hPitch = -roarAmt * 0.30 + walkPitch * 0.35 + hornSlashAmt * 0.38;
      const chestTopX = tpX(upperFwd + 3.2 * S, 18.8 * SY, upperLat);
      const chestTopY = tpY(upperFwd + 3.2 * S, 18.8 * SY);
      const chestTopZ = tpZ(upperFwd + 3.2 * S, 18.8 * SY, upperLat);
      const midNx = tpX(upperFwd + 5.8 * S, 24.2 * SY, upperLat) + sinY * (horizFly * 3.5 * S);
      const midNy = tpY(upperFwd + 5.8 * S, 24.2 * SY) + horizFly * 2.5 * SY;
      const midNz = tpZ(upperFwd + 5.8 * S, 24.2 * SY, upperLat) + cosY * (horizFly * 3.5 * S);
      const hx = tpX(upperFwd + 9.2 * S, 29.5 * SY, upperLat) + sinY * (horizFly * 7.0 * S);
      const hy = tpY(upperFwd + 9.2 * S, 29.5 * SY) + horizFly * 5.2 * SY;
      const hz = tpZ(upperFwd + 9.2 * S, 29.5 * SY, upperLat) + cosY * (horizFly * 7.0 * S);
      Wings.drawBone(renderer, chestTopX, chestTopY, chestTopZ, hx, hy - 2.0 * SY * (1 - horizFly * 0.65), hz, 7.6 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
      renderer.pushHiSphere(midNx, midNy, midNz, 13.0 * S, 10.2 * SY, 13.4 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, aeroPitch * 0.55, 0);
      // Dorsal neck armor crests
      renderer.pushWedge(midNx - sinY * (4.2 * S), midNy + 4.5 * SY, midNz - cosY * (4.2 * S),
        bodyYaw, -0.35 + aeroPitch * 0.35, 0, 5.2 * S, 9.5 * SY, 8.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);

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
