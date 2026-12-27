window.Kaiju3D = window.Kaiju3D || {};

/**
 * Destoroyah (Perfect Form) — Movie-faithful 1995 crimson devil colossus featuring
 * 4 colossal devil bat wings, towering spiked crustacean shoulder pauldrons, glowing
 * Micro-Oxygen sternum reactor & vents, armored greave legs, scissor-pincer tail,
 * twin lateral crab mandibles, and the glowing golden crescent Variable Slicer Laser Horn.
 */
(function () {
  const S = 1.92;
  const V = 1.24;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  const CRIMSON_R = 0.42, CRIMSON_G = 0.055, CRIMSON_B = 0.09;
  const DARK_R = 0.145, DARK_G = 0.03, DARK_B = 0.055;
  const BELLY_R = 0.58, BELLY_G = 0.09, BELLY_B = 0.12;
  const WING_R = 0.54, WING_G = 0.08, WING_B = 0.13;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'destoroyah',
    name: 'Destoroyah',
    title: 'Micro-Oxygen Devil Demon',
    description: 'Nightmare 1995 devil kaiju with Spacebar 4-wing demon flight, Micro-Oxygen Ray, pincer tail, and a glowing golden crescent Laser Horn slicer.',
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
        animDuration: 0.52,
        windUpRatio: 0.22,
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

      // Forward neck/head wind-up & wide horizontal head swing tracking the Variable Slicer Laser Horn arc!
      const hs = kaiju.activeHornSlash;
      const hsT = hs ? Math.max(0, Math.min(1, hs.elapsed / hs.duration)) : 0;
      const hsActive = Boolean(hs);
      let hornSlashAmt = hsActive ? Math.sin(hsT * Math.PI) : 0;
      let hornHeadYawOff = 0;
      let hornWindPitch = 0;
      const slashSide = (hs && hs.sideSign) || kaiju.clawSide || 1;
      if (kaiju.clawTimer > 0) {
        const dur = kaiju.clawDuration || 0.52;
        const p = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / dur));
        hornSlashAmt = Math.max(hornSlashAmt, Math.sin(p * Math.PI));
        if (!hsActive) {
          if (p < 0.28) {
            const w = Math.sin((p / 0.28) * Math.PI * 0.5);
            hornHeadYawOff = -slashSide * 0.56 * w;
            hornWindPitch = -0.18 * w;
          } else {
            const sw = (p - 0.28) / 0.72;
            const arcEase = sw * sw * (3 - 2 * sw);
            hornHeadYawOff = slashSide * (-0.56 + 1.24 * arcEase);
            hornWindPitch = 0.28 * Math.sin(sw * Math.PI);
          }
        }
      }
      if (hsActive) {
        const arcEnv = hsT < 0.85 ? 1.0 : Math.max(0, (1 - hsT) / 0.15);
        hornHeadYawOff = slashSide * (-0.64 + 1.36 * hsT) * arcEnv;
        hornWindPitch = 0.30 * Math.sin(hsT * Math.PI);
      }
      const hornMag = Math.min(1, hornSlashAmt * 1.15);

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
      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - flyBlend - roarAmt - beamBrace - hornSlashAmt);
      const breathIn = (Math.sin(time * 1.68) * 0.5 + 0.5) * idleBlend;
      const breathRise = breathIn * 1.40 * SY;
      const chestExpand = 1 + breathIn * 0.048;
      const flightBob = flyBlend * (-Math.cos(kaiju.wingPhase - 0.35)) * 2.2 * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt) * S + flightBob;
      const walkRoll = stride * 0.052 + kaiju.roll;
      const aeroPitch = horizFly * (1.14 + sprintInt * 0.14);
      const walkPitch = 0.03 * walkInt + sprintInt * 0.20 * (1 - horizFly * 0.65) + flyBlend * 0.20 * (1 - horizFly) + hornSlashAmt * 0.24 - breathIn * 0.025;
      const torsoPitch = walkPitch + aeroPitch;
      const bodyYaw = kaiju.yaw - stride * 0.06 + hornHeadYawOff * 0.24;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const oxyPulse = 0.5 + 0.5 * Math.sin(time * 5.2);
      const coreGlow = Math.min(1, 0.36 + oxyPulse * 0.16 + beamRatio * 0.60 + roarAmt * 0.30);

      // Rigid torso-pitch helper rotating Destoroyah smoothly around mid-torso into horizontal demon flight
      const pivotY = baseY + 28.0 * SY;
      const pCos = Math.cos(aeroPitch);
      const pSin = Math.sin(aeroPitch);
      const tpX = (f, u, l) => bodyX + sinY * (f * pCos + u * pSin) + rightX * l;
      const tpY = (f, u) => pivotY + (-f * pSin + u * pCos);
      const tpZ = (f, u, l) => bodyZ + cosY * (f * pCos + u * pSin) + rightZ * l;

      const shadowScale = Math.max(0.40, 1 - kaiju.y / 380);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 58 * S * shadowScale, 0.3, 58 * S * shadowScale, 0.04, 0.02, 0.03, 0.46 * shadowScale, 0);

      // 1. Heavy demonic armored tail with jagged dorsal carapace spines & 1995 scissor-pincer tip
      const tailAnchorY = tpY(-8.5 * S, -4.5 * SY);
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: tpX(-8.5 * S, -4.5 * SY, 0),
        anchorY: tailAnchorY,
        anchorZ: tpZ(-8.5 * S, -4.5 * SY, 0),
        heaveY: verticalHeave,
        baseR: 9.4 * S,
        tipR: 2.9 * S,
        r: CRIMSON_R, g: CRIMSON_G, b: CRIMSON_B,
        emissive: SKIN,
        extraLiftFn: horizFly > 0.01 ? (seg, i, t) => {
          const streamY = (tailAnchorY - verticalHeave) + t * (2.5 * SY);
          return seg.y * (1 - horizFly) + streamY * horizFly;
        } : null,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i >= 1 && i < len - 1) {
            const dorsalSize = rad * 1.25;
            renderer.pushTohoFin(nx, ny + rad * 0.76, nz, sYaw, -0.45, 0,
              dorsalSize * 0.48, dorsalSize * 1.85, dorsalSize * 1.15, DARK_R, DARK_G, DARK_B, 1, 0);
            if (i % 2 === 0 && i < len - 2) {
              for (const side of SIDE_PAIR) {
                renderer.pushClaw(nx + Math.cos(sYaw) * (side * rad * 0.74), ny + rad * 0.16, nz - Math.sin(sYaw) * (side * rad * 0.74),
                  sYaw - side * 0.88, 1.35, side * 0.35, rad * 0.44, rad * 1.35, rad * 0.44, DARK_R, DARK_G, DARK_B, 1, 0);
              }
            }
          }
          if (i === len - 1) {
            // Iconic 1995 crustacean scissor-pincer tail claw with glowing Micro-Oxygen core
            renderer.pushSphere(nx, ny, nz, 5.0 * S, 4.0 * S, 5.8 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, sYaw);
            renderer.pushSphere(nx, ny + 0.6 * S, nz, 2.4 * S, 2.0 * S, 2.6 * S, 1.0, 0.24, 0.56, 1, coreGlow * 0.75, sYaw);
            const tipBackYaw = sYaw + Math.PI;
            const pincerSpread = 0.40 + sweepAmt * 0.32;
            for (const side of SIDE_PAIR) {
              const pYaw = tipBackYaw - side * pincerSpread;
              renderer.pushWedge(
                nx + Math.cos(sYaw) * (side * 2.4 * S) - Math.sin(sYaw) * (3.0 * S),
                ny + 0.6 * S,
                nz - Math.sin(sYaw) * (side * 2.4 * S) - Math.cos(sYaw) * (3.0 * S),
                pYaw, 1.12, side * 0.26, 3.0 * S, 15.2 * S, 5.6 * S, DARK_R, DARK_G, DARK_B, 1, 0
              );
              renderer.pushClaw(
                nx + Math.cos(sYaw) * (side * 2.8 * S) - Math.sin(sYaw) * (7.4 * S),
                ny + 0.5 * S,
                nz - Math.sin(sYaw) * (side * 2.8 * S) - Math.cos(sYaw) * (7.4 * S),
                tipBackYaw + side * 0.24, 1.48, 0, 1.9 * S, 8.2 * S, 1.9 * S, 0.86, 0.76, 0.62, 1, 0
              );
            }
            renderer.pushClaw(nx - Math.sin(sYaw) * (3.0 * S), ny + 2.6 * S, nz - Math.cos(sYaw) * (3.0 * S),
              tipBackYaw, 0.88, 0, 2.2 * S, 9.5 * S, 2.6 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, 0);
          }
        }
      });

      // 2. Massive Armored Demon Thighs, Sculpted Chitin Greave Shins & Clawed Devil Feet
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
        renderer.pushHiSphere(thighX, thighY, thighZ, 15.2 * S, 24.8 * SY, 21.0 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, outYaw, thighPitch, 0);
        // Layered dark-maroon crab-shell thigh armor plate + outer spike spur
        renderer.pushWedge(thighX + rightX * (side * 6.0 * S), thighY + 2.2 * SY, thighZ + rightZ * (side * 6.0 * S),
          outYaw, -0.18 + horizFly * 0.88, -side * 0.36, 7.6 * S, 17.5 * SY, 12.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        renderer.pushClaw(thighX + rightX * (side * 7.8 * S), thighY + 4.8 * SY, thighZ + rightZ * (side * 7.8 * S),
          outYaw - side * 0.55, 0.38 + horizFly * 0.75, -side * 0.55, 1.8 * S, 6.4 * S, 1.8 * S, DARK_R, DARK_G, DARK_B, 1, 0);

        const footX = hipX + sinY * ((lStride * 7.2 + 4.2 - horizFly * 28.0) * S);
        const footY = (baseY + 2.8 * SY + liftY) * (1 - horizFly) + (hipY - 3.0 * SY) * horizFly;
        const footZ = hipZ + cosY * ((lStride * 7.2 + 4.2 - horizFly * 28.0) * S);
        // Muscular armored demon calf + shin greave instead of bare pipe
        const calfX = (thighX + footX) * 0.5 + sinY * (1.2 * S * (1 - horizFly));
        const calfY = (thighY + footY) * 0.5 - 1.2 * SY * (1 - horizFly);
        const calfZ = (thighZ + footZ) * 0.5 + cosY * (1.2 * S * (1 - horizFly));
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 5.2 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        renderer.pushSphere(calfX, calfY, calfZ, 11.4 * S, 14.8 * SY, 13.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, thighPitch * 0.55, 0);

        // Dual spiked knee armor spur + patella guard
        const kneeX = (thighX + footX) * 0.5 + sinY * ((4.8 * (1 - horizFly * 1.1)) * S);
        const kneeY = (thighY + footY) * 0.5 + (2.8 - horizFly * 3.5) * SY;
        const kneeZ = (thighZ + footZ) * 0.5 + cosY * ((4.8 * (1 - horizFly * 1.1)) * S);
        renderer.pushWedge(kneeX, kneeY, kneeZ, outYaw, 0.52 + horizFly * 1.10, 0, 6.2 * S, 8.2 * SY, 6.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        renderer.pushClaw(kneeX + sinY * (2.0 * S * (1 - horizFly)), kneeY + (1.4 - horizFly * 2.2) * SY, kneeZ + cosY * (2.0 * S * (1 - horizFly)),
          outYaw, 0.85 + horizFly * 1.35, 0, 2.2 * S, 7.2 * S, 2.2 * S, DARK_R, DARK_G, DARK_B, 1, 0);

        const footPitch = flyBlend * 0.45 + horizFly * 1.50;
        const toeClawPitch = 1.55 + flyBlend * 0.55 + horizFly * 1.95;
        const toeDir = 1 - horizFly * 1.85;
        renderer.pushSphere(footX, footY, footZ, 13.0 * S, 8.8 * SY, 16.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, footPitch, 0);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = outYaw + toe * 0.22;
          renderer.pushClaw(footX + Math.sin(tYaw) * (6.4 * S * toeDir), footY - 1.2 * SY * (1 - horizFly * 0.6), footZ + Math.cos(tYaw) * (6.4 * S * toeDir),
            tYaw, toeClawPitch, 0, 1.85 * S, 4.8 * S, 1.85 * S, 0.86, 0.78, 0.64, 1, 0);
        }
        // Rear heel spur claw
        renderer.pushClaw(footX - sinY * (5.2 * S * toeDir), footY + 0.5 * SY, footZ - cosY * (5.2 * S * toeDir),
          outYaw + Math.PI, toeClawPitch * 0.9, 0, 1.4 * S, 3.6 * S, 1.4 * S, DARK_R, DARK_G, DARK_B, 1, 0);
      }

      // 3. Segmented Crustacean Exoskeleton Torso, Glowing Micro-Oxygen Core & Towering Spiked Shoulders
      const upperFwd = (sprintInt * 4.5 * (1 - horizFly * 0.6) + flyBlend * 6.5 * (1 - horizFly * 0.75) + hornSlashAmt * 3.5 + breathIn * 0.45) * S;
      const upperLat = walkRoll * 12 * S;
      renderer.pushHiSphere(tpX(0, -5.5 * SY, 0), tpY(0, -5.5 * SY), tpZ(0, -5.5 * SY, 0), 23.2 * S, 24.8 * SY, 26.4 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, torsoPitch, walkRoll);
      renderer.pushHiSphere(tpX(upperFwd, 11.2 * SY + breathRise, upperLat), tpY(upperFwd, 11.2 * SY + breathRise), tpZ(upperFwd, 11.2 * SY + breathRise, upperLat), 26.8 * S * chestExpand, 22.6 * SY * (1 + breathIn * 0.028), 25.4 * S * chestExpand, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw, torsoPitch, walkRoll);

      // Segmented 1995 blood-red crustacean abdominal plates
      for (let ab = 0; ab < 4; ab++) {
        const tAb = ab / 3;
        const abU = (-8.5 + ab * 5.2) * SY;
        const abF = (13.0 - ab * 0.5) * S + upperFwd * (0.20 + tAb * 0.45);
        const abL = upperLat * (0.20 + tAb * 0.45);
        renderer.pushSphere(tpX(abF, abU, abL), tpY(abF, abU), tpZ(abF, abU, abL),
          (12.0 + ab * 1.3) * S, 3.6 * SY, 5.4 * S, BELLY_R, BELLY_G, BELLY_B, 1, SKIN, bodyYaw, torsoPitch, walkRoll);
      }

      // Sculpted dark maroon chest carapace plates + glowing Micro-Oxygen sternum reactor fissure
      for (const side of SIDE_PAIR) {
        const pF = upperFwd + 10.6 * S;
        const pU = 13.4 * SY + breathRise + side * walkRoll * 4 * SY;
        const pL = upperLat + side * 9.4 * S;
        renderer.pushWedge(
          tpX(pF, pU, pL), tpY(pF, pU), tpZ(pF, pU, pL),
          bodyYaw - side * 0.24, 0.28 + aeroPitch, -side * 0.30, 12.6 * S, 14.2 * SY, 9.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN
        );
        // Glowing lateral rib-cage Micro-Oxygen gill slits recessed between plates
        renderer.pushSphere(
          tpX(upperFwd + 10.6 * S, 7.6 * SY, upperLat + side * 7.8 * S),
          tpY(upperFwd + 10.6 * S, 7.6 * SY),
          tpZ(upperFwd + 10.6 * S, 7.6 * SY, upperLat + side * 7.8 * S),
          1.5 * S, 3.6 * SY, 1.8 * S, 0.96, 0.16 + beamRatio * 0.35, 0.44, 1, coreGlow * 0.72, bodyYaw - side * 0.28, torsoPitch, walkRoll
        );
      }
      // Recessed central diamond/Y-shaped Micro-Oxygen chest reactor fissure
      const coreX = tpX(upperFwd + 12.6 * S, 11.4 * SY + breathRise, upperLat);
      const coreY = tpY(upperFwd + 12.6 * S, 11.4 * SY + breathRise);
      const coreZ = tpZ(upperFwd + 12.6 * S, 11.4 * SY + breathRise, upperLat);
      renderer.pushSphere(coreX, coreY, coreZ,
        3.2 * S, 7.4 * SY, 2.8 * S, 0.96, 0.16 + beamRatio * 0.42, 0.46, 1, coreGlow * 0.92, bodyYaw, torsoPitch, walkRoll);
      renderer.pushSphere(coreX, coreY + 1.8 * SY, coreZ,
        5.4 * S, 1.8 * SY, 2.8 * S, 1.0, 0.28 + beamRatio * 0.40, 0.56, 1, coreGlow * 0.85, bodyYaw, torsoPitch, walkRoll);

      // Dorsal spine ridge down Destoroyah's upper back
      for (let db = 0; db < 4; db++) {
        const ft = db / 3;
        const dbF = upperFwd * ft - 10.5 * S;
        const dbU = (-2.0 + ft * 16.5) * SY;
        renderer.pushTohoFin(tpX(dbF, dbU, upperLat * ft), tpY(dbF, dbU), tpZ(dbF, dbU, upperLat * ft),
          bodyYaw, -0.58 + torsoPitch, walkRoll, 2.8 * S, (8.5 + ft * 3.0) * SY, 6.2 * S, DARK_R, DARK_G, DARK_B, 1, 0);
      }

      // Towering winged crustacean shoulder pauldrons, 4-spike clusters & clawed gauntlets
      for (const side of SIDE_PAIR) {
        const sF = upperFwd + 2.6 * S;
        const sU = 14.2 * SY + breathRise + side * walkRoll * 6 * SY;
        const sL = upperLat + side * 13.2 * S;
        const sx = tpX(sF, sU, sL);
        const sy = tpY(sF, sU);
        const sz = tpZ(sF, sU, sL);

        // Two-tiered flared crab-shell shoulder armor
        renderer.pushWedge(tpX(sF, sU + 3.4 * SY, sL + side * 2.8 * S), tpY(sF, sU + 3.4 * SY), tpZ(sF, sU + 3.4 * SY, sL + side * 2.8 * S),
          bodyYaw - side * 0.25, -0.18 + aeroPitch * 0.85, -side * 0.66, 13.0 * S, 16.5 * SY, 15.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN);
        renderer.pushWedge(tpX(sF + 1.4 * S, sU + 6.4 * SY, sL + side * 5.2 * S), tpY(sF + 1.4 * S, sU + 6.4 * SY), tpZ(sF + 1.4 * S, sU + 6.4 * SY, sL + side * 5.2 * S),
          bodyYaw - side * 0.34, -0.26 + aeroPitch * 0.85, -side * 0.82, 8.8 * S, 13.2 * SY, 11.4 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN);

        // 4 curved demonic shoulder spikes per side
        for (let sp = 0; sp < 4; sp++) {
          const spF = sF - (sp - 1.3) * 2.7 * S;
          const spU = sU + (7.6 - sp * 1.4) * SY;
          const spL = sL + side * (5.0 + sp * 1.4) * S;
          renderer.pushClaw(
            tpX(spF, spU, spL), tpY(spF, spU), tpZ(spF, spU, spL),
            bodyYaw - side * (0.52 + sp * 0.20), 0.32 - sp * 0.14 + aeroPitch * 0.8, -side * 0.74,
            2.1 * S, (10.2 - sp * 1.3) * S, 2.1 * S, DARK_R, DARK_G, DARK_B, 1, 0
          );
        }

        renderer.pushSphere(sx, sy, sz, 9.2 * S, 9.0 * SY, 9.6 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, bodyYaw);
        const ex = sx + rightX * (side * (3.8 - horizFly * 1.2) * S) + sinY * ((4.8 - horizFly * 5.2) * S);
        const ey = sy - (5.4 + horizFly * 2.6) * SY;
        const ez = sz + rightZ * (side * (3.8 - horizFly * 1.2) * S) + cosY * ((4.8 - horizFly * 5.2) * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 4.0 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
        // Spiked elbow spur
        renderer.pushClaw(ex - sinY * (1.8 * S) + rightX * (side * 1.2 * S), ey + 1.0 * SY, ez - cosY * (1.8 * S) + rightZ * (side * 1.2 * S),
          bodyYaw + side * 0.3, -1.1, -side * 0.4, 1.5 * S, 4.8 * S, 1.5 * S, DARK_R, DARK_G, DARK_B, 1, 0);

        const hxA = ex + sinY * ((8.8 - horizFly * 2.0) * S);
        const hyA = ey - (1.6 + horizFly * 1.5) * SY;
        const hzA = ez + cosY * ((8.8 - horizFly * 2.0) * S);
        Wings.drawBone(renderer, ex, ey, ez, hxA, hyA, hzA, 3.6 * S, DARK_R, DARK_G, DARK_B, SKIN);
        renderer.pushSphere((ex + hxA) * 0.5, (ey + hyA) * 0.5, (ez + hzA) * 0.5, 6.2 * S, 5.8 * SY, 9.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, bodyYaw);
        for (let c = -1; c <= 1; c++) {
          renderer.pushClaw(hxA + rightX * (c * 1.5 * S) + sinY * (2.2 * S), hyA, hzA + rightZ * (c * 1.5 * S) + cosY * (2.2 * S),
            bodyYaw + c * 0.14, 1.48 + horizFly * 0.35, 0, 1.25 * S, 4.5 * S, 1.25 * S, 0.88, 0.82, 0.72, 1, 0);
        }
        // Inner thumb spur claw
        renderer.pushClaw(hxA - rightX * (side * 2.2 * S) + sinY * (1.2 * S), hyA - 0.5 * SY, hzA - rightZ * (side * 2.2 * S) + cosY * (1.2 * S),
          bodyYaw - side * 0.55, 1.35 + horizFly * 0.35, 0, 1.05 * S, 3.4 * S, 1.05 * S, 0.88, 0.82, 0.72, 1, 0);
      }

      // 4. Four Movie-Accurate Crimson Devil Bat Wings + Micro-Oxygen Energy Glow
      const wingRaise = Math.max(roarAmt * 0.9, beamBrace * 0.7, flyBlend * 0.45);
      const wingSweepYaw = sweepAmt * 0.75 + roarAmt * 0.35 - horizFly * 0.16;
      const wingGlow = beamRatio * 0.30 + roarAmt * 0.16;
      for (const side of SIDE_PAIR) {
        const uShF = upperFwd - 2.8 * S;
        const uShU = 18.2 * SY + side * walkRoll * 7 * SY;
        const uShL = upperLat + side * 11.8 * S;
        const uHpF = -3.5 * S;
        const uHpU = -6.0 * SY;
        const uHpL = side * 9.0 * S;
        const upperWing = Wings.drawDragonBatWing(renderer, {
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
          wingEmissive: wingGlow > 0.05 ? wingGlow : SKIN,
          spanScaleMul: 1.10,
          clawRgb: [0.92, 0.76, 0.24]
        });
        if (upperWing && renderer.pushGlowSphere && coreGlow > 0.42) {
          renderer.pushGlowSphere(upperWing.wx, upperWing.wy, upperWing.wz, 3.8 * S, 3.8 * S, 3.8 * S, 1.0, 0.22, 0.56, 0.22 * coreGlow, 1.6);
        }

        const lShF = upperFwd * 0.65 - 6.2 * S;
        const lShU = 6.5 * SY + side * walkRoll * 5 * SY;
        const lShL = upperLat * 0.65 + side * 9.8 * S;
        const lHpF = -5.5 * S;
        const lHpU = -10.5 * SY;
        const lHpL = side * 7.8 * S;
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
          wingEmissive: wingGlow > 0.05 ? wingGlow * 0.8 : SKIN,
          spanScaleMul: 0.74,
          phaseOffset: -0.45,
          drawClawCrest: false
        });
      }

      // 5. Armored Neck Bridge + 1995 Devil Head (swings cleanly with Variable Slicer arc!) + Energetically Magnified Horn
      const headYaw = bodyYaw + hornHeadYawOff * 0.86;
      const headRoll = walkRoll * 0.35 - hornHeadYawOff * 0.38;
      const hPitch = -roarAmt * 0.30 + walkPitch * 0.35 + hornSlashAmt * 0.26 + hornWindPitch;
      const hSinY = Math.sin(headYaw), hCosY = Math.cos(headYaw);
      const hRightX = hCosY, hRightZ = -hSinY;
      const headLatBend = hornHeadYawOff * 5.2 * S;
      const chestTopX = tpX(upperFwd + 3.2 * S, 18.8 * SY, upperLat);
      const chestTopY = tpY(upperFwd + 3.2 * S, 18.8 * SY);
      const chestTopZ = tpZ(upperFwd + 3.2 * S, 18.8 * SY, upperLat);
      const midNx = tpX(upperFwd + 5.8 * S, 24.2 * SY, upperLat + headLatBend * 0.45) + sinY * (horizFly * 3.5 * S);
      const midNy = tpY(upperFwd + 5.8 * S, 24.2 * SY) + horizFly * 2.5 * SY;
      const midNz = tpZ(upperFwd + 5.8 * S, 24.2 * SY, upperLat + headLatBend * 0.45) + cosY * (horizFly * 3.5 * S);
      const hx = tpX(upperFwd + 9.2 * S, 29.5 * SY, upperLat + headLatBend) + hSinY * (horizFly * 7.0 * S);
      const hy = tpY(upperFwd + 9.2 * S, 29.5 * SY) + horizFly * 5.2 * SY - hornSlashAmt * 2.5 * SY;
      const hz = tpZ(upperFwd + 9.2 * S, 29.5 * SY, upperLat + headLatBend) + hCosY * (horizFly * 7.0 * S);
      Wings.drawBone(renderer, chestTopX, chestTopY, chestTopZ, hx, hy - 2.0 * SY * (1 - horizFly * 0.65), hz, 7.8 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, SKIN);
      renderer.pushHiSphere(midNx, midNy, midNz, 13.4 * S, 10.6 * SY, 13.8 * S, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, (bodyYaw + headYaw) * 0.5, aeroPitch * 0.55, headRoll * 0.4);
      // Segmented throat carapace ring + dorsal neck spines
      renderer.pushSphere(midNx + hSinY * (3.2 * S), midNy - 1.5 * SY, midNz + hCosY * (3.2 * S),
        10.2 * S, 4.6 * SY, 8.6 * S, BELLY_R, BELLY_G, BELLY_B, 1, SKIN, (bodyYaw + headYaw) * 0.5, aeroPitch * 0.55, headRoll * 0.4);
      renderer.pushTohoFin(midNx - hSinY * (4.2 * S), midNy + 4.8 * SY, midNz - hCosY * (4.2 * S),
        (bodyYaw + headYaw) * 0.5, -0.38 + aeroPitch * 0.35, headRoll * 0.4, 3.2 * S, 10.5 * SY, 7.5 * S, DARK_R, DARK_G, DARK_B, 1, 0);

      const HS = S * 0.84;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = hSinY * hpCos, hFwdY = -hpSin, hFwdZ = hCosY * hpCos;
      const hUpX = hSinY * hpSin, hUpY = hpCos, hUpZ = hCosY * hpSin;

      // Sculpted demonic cranium + dark chitin armored snout
      renderer.pushHiSphere(hx, hy, hz, 11.4 * HS, 8.8 * HS, 15.2 * HS, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, SKIN, headYaw, hPitch, headRoll);
      renderer.pushSphere(hx + hFwdX * (8.2 * HS), hy + hFwdY * (8.2 * HS), hz + hFwdZ * (8.2 * HS),
        7.0 * HS, 5.2 * HS, 10.6 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw, hPitch, headRoll);
      // Sharp nasal crustacean horn spur on tip of snout
      renderer.pushClaw(hx + hFwdX * (13.4 * HS) + hUpX * (2.6 * HS),
        hy + hFwdY * (13.4 * HS) + hUpY * (2.6 * HS),
        hz + hFwdZ * (13.4 * HS) + hUpZ * (2.6 * HS),
        headYaw, 0.25 + hPitch, headRoll, 1.5 * HS, 5.4 * HS, 1.6 * HS, DARK_R, DARK_G, DARK_B, 1, 0);

      // Sweeping 1995 devil ear-frills, multi-horn crown, fierce brow armor & crustacean pincer mandibles
      for (const side of SIDE_PAIR) {
        // Wide flared lateral bat-winged devil ear-frill + secondary upper frill rib
        renderer.pushWedge(hx + hRightX * (side * 5.2 * HS) - hFwdX * (1.8 * HS) + hUpX * (0.4 * HS),
          hy - hFwdY * (1.8 * HS) + hUpY * (0.4 * HS),
          hz + hRightZ * (side * 5.2 * HS) - hFwdZ * (1.8 * HS) + hUpZ * (0.4 * HS),
          headYaw - side * 0.28, -0.56 + hPitch, -side * 0.78 + headRoll, 3.8 * HS, 19.5 * HS, 11.2 * HS, DARK_R, DARK_G, DARK_B, 1, 0);
        renderer.pushClaw(hx + hRightX * (side * 6.4 * HS) - hFwdX * (2.4 * HS) + hUpX * (2.0 * HS),
          hy - hFwdY * (2.4 * HS) + hUpY * (2.0 * HS),
          hz + hRightZ * (side * 6.4 * HS) - hFwdZ * (2.4 * HS) + hUpZ * (2.0 * HS),
          headYaw - side * 0.42, -0.68 + hPitch, -side * 0.72 + headRoll, 1.6 * HS, 13.5 * HS, 1.8 * HS, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, 0);

        // Upper swept-back curved demon brow horn flanking the Variable Slicer Laser Horn
        renderer.pushWedge(hx + hRightX * (side * 3.8 * HS) - hFwdX * (0.4 * HS) + hUpX * (3.6 * HS),
          hy - hFwdY * (0.4 * HS) + hUpY * (3.6 * HS),
          hz + hRightZ * (side * 3.8 * HS) - hFwdZ * (0.4 * HS) + hUpZ * (3.6 * HS),
          headYaw - side * 0.22, -0.68 + hPitch, -side * 0.42 + headRoll, 2.8 * HS, 15.2 * HS, 6.4 * HS, CRIMSON_R, CRIMSON_G, CRIMSON_B, 1, 0);

        // Overhanging armored brow ridge framing blazing golden-orange devil eyes
        renderer.pushSphere(hx + hFwdX * (6.2 * HS) + hRightX * (side * 3.4 * HS) + hUpX * (2.7 * HS),
          hy + hFwdY * (6.2 * HS) + hUpY * (2.7 * HS),
          hz + hFwdZ * (6.2 * HS) + hRightZ * (side * 3.4 * HS) + hUpZ * (2.7 * HS),
          3.1 * HS, 1.3 * HS, 4.8 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw - side * 0.22, 0.16 + hPitch, side * 0.35 + headRoll);
        renderer.pushSphere(hx + hFwdX * (6.8 * HS) + hRightX * (side * 3.45 * HS) + hUpX * (1.8 * HS),
          hy + hFwdY * (6.8 * HS) + hUpY * (1.8 * HS),
          hz + hFwdZ * (6.8 * HS) + hRightZ * (side * 3.45 * HS) + hUpZ * (1.8 * HS),
          1.75 * HS, 1.15 * HS, 1.9 * HS, 1.0, 0.84 + hornMag * 0.14, 0.12 + hornMag * 0.2, 1, 0.96, headYaw - side * 0.14, hPitch, headRoll);

        // Iconic wide inward-curving crab-pincer cheek mandibles + jagged fangs
        renderer.pushClaw(hx + hFwdX * (6.8 * HS) + hRightX * (side * 4.8 * HS) - hUpX * (1.4 * HS),
          hy + hFwdY * (6.8 * HS) + hUpY * (-1.4 * HS),
          hz + hFwdZ * (6.8 * HS) + hRightZ * (side * 4.8 * HS) - hUpZ * (1.4 * HS),
          headYaw + side * 0.38, 1.48 + hPitch, -side * 0.35 + headRoll, 1.45 * HS, 6.4 * HS, 1.55 * HS, DARK_R, DARK_G, DARK_B, 1, 0);
        renderer.pushClaw(hx + hFwdX * (9.2 * HS) + hRightX * (side * 3.5 * HS) - hUpX * (1.6 * HS),
          hy + hFwdY * (9.2 * HS) - hUpY * (1.6 * HS),
          hz + hFwdZ * (9.2 * HS) + hRightZ * (side * 3.5 * HS) - hUpZ * (1.6 * HS),
          headYaw - side * 0.32, 1.72 + hPitch, side * 0.24 + headRoll, 1.2 * HS, 4.6 * HS, 1.2 * HS, 0.88, 0.82, 0.68, 1, 0);
      }

      // SIGNATURE 1995 LUMINOUS AMBER-GOLD CRESCENT LASER HORN (Energetically Magnified Variable Slicer!)
      const hornGlow = Math.min(1, 0.74 + hornMag * 0.26);
      const magLen = 1.0 + hornMag * 0.68;
      const magWidth = 1.0 + hornMag * 0.48;
      const hornBaseX = hx + hFwdX * (3.2 * HS) + hUpX * (3.4 * HS);
      const hornBaseY = hy + hFwdY * (3.2 * HS) + hUpY * (3.4 * HS);
      const hornBaseZ = hz + hFwdZ * (3.2 * HS) + hUpZ * (3.4 * HS);
      // Dark armored forehead socket collar gripping the crescent horn
      renderer.pushWedge(hornBaseX - hFwdX * (0.6 * HS), hornBaseY - hFwdY * (0.6 * HS) - 1.0 * HS, hornBaseZ - hFwdZ * (0.6 * HS),
        headYaw, 0.35 + hPitch, headRoll, 4.4 * HS, 6.6 * HS, 5.4 * HS, DARK_R, DARK_G, DARK_B, 1, 0);
      // Lower stalk + magnified forward-swept upper Variable Slicer crescent blade
      renderer.pushWedge(hornBaseX, hornBaseY, hornBaseZ,
        headYaw, 0.30 + hPitch, headRoll,
        2.6 * HS * magWidth, 14.2 * HS * magLen, 6.4 * HS * magWidth,
        1.0, 0.80 + hornMag * 0.18, 0.14 + hornMag * 0.42, 1, hornGlow);
      const upperHornX = hornBaseX + hFwdX * (2.2 * HS * magLen) + hUpX * (10.4 * HS * magLen);
      const upperHornY = hornBaseY + hFwdY * (2.2 * HS * magLen) + hUpY * (10.4 * HS * magLen);
      const upperHornZ = hornBaseZ + hFwdZ * (2.2 * HS * magLen) + hUpZ * (10.4 * HS * magLen);
      renderer.pushWedge(upperHornX, upperHornY, upperHornZ,
        headYaw, 0.50 + hPitch, headRoll,
        2.0 * HS * magWidth, 12.6 * HS * magLen, 5.2 * HS * magWidth,
        1.0, 0.90 + hornMag * 0.10, 0.24 + hornMag * 0.56, 1, 1.0);

      // Blinding Volumetric Golden Plasma Magnification Aura enveloping the Variable Slicer Horn during attack!
      if (hornMag > 0.04 && renderer.pushGlowSphere) {
        const pulse = 1.0 + Math.sin(time * 42) * 0.12;
        renderer.pushGlowSphere(
          hornBaseX + hFwdX * (1.8 * HS) + hUpX * (3.2 * HS),
          hornBaseY + hFwdY * (1.8 * HS) + hUpY * (3.2 * HS),
          hornBaseZ + hFwdZ * (1.8 * HS) + hUpZ * (3.2 * HS),
          (7.5 + hornMag * 6.5) * HS * pulse, (7.5 + hornMag * 6.5) * HS * pulse, (7.5 + hornMag * 6.5) * HS * pulse,
          1.0, 0.86, 0.26, 0.78 * hornMag, 2.0
        );
        renderer.pushGlowSphere(
          hornBaseX + hFwdX * (3.8 * HS * magLen) + hUpX * (9.5 * HS * magLen),
          hornBaseY + hFwdY * (3.8 * HS * magLen) + hUpY * (9.5 * HS * magLen),
          hornBaseZ + hFwdZ * (3.8 * HS * magLen) + hUpZ * (9.5 * HS * magLen),
          (6.5 + hornMag * 5.5) * HS * pulse, (24.0 + hornMag * 20.0) * HS * pulse, (11.0 + hornMag * 8.5) * HS * pulse,
          1.0, 0.82, 0.16, 0.58 * hornMag, 2.0, headYaw, 0.42 + hPitch, headRoll
        );
        renderer.pushGlowSphere(
          hornBaseX + hFwdX * (5.2 * HS * magLen) + hUpX * (11.0 * HS * magLen),
          hornBaseY + hFwdY * (5.2 * HS * magLen) + hUpY * (11.0 * HS * magLen),
          hornBaseZ + hFwdZ * (5.2 * HS * magLen) + hUpZ * (11.0 * HS * magLen),
          (3.6 + hornMag * 2.8) * HS, (18.5 + hornMag * 18.0) * HS * pulse, (6.8 + hornMag * 5.2) * HS,
          1.0, 0.97, 0.76, 0.86 * hornMag, 2.0, headYaw, 0.45 + hPitch, headRoll
        );
      }

      if (kaiju.hornPos) {
        kaiju.hornPos.x = hornBaseX + hFwdX * (10.5 * HS * magLen) + hUpX * (9.5 * HS * magLen);
        kaiju.hornPos.y = hornBaseY + hFwdY * (10.5 * HS * magLen) + hUpY * (9.5 * HS * magLen);
        kaiju.hornPos.z = hornBaseZ + hFwdZ * (10.5 * HS * magLen) + hUpZ * (9.5 * HS * magLen);
      }

      // Hinged armored lower jaw + glowing magenta Micro-Oxygen throat gullet
      const jawOpen = Math.max(0.24, beamRatio * 1.10, roarAmt * 1.05);
      const jawPitch = hPitch + jawOpen * 0.45;
      renderer.pushSphere(hx + hFwdX * (5.6 * HS), hy - (2.2 + jawOpen * 2.6) * HS, hz + hFwdZ * (5.6 * HS),
        6.4 * HS, 2.8 * HS, 12.6 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw, jawPitch, headRoll);
      if (beamRatio > 0.05 || roarAmt > 0.12) {
        renderer.pushSphere(hx + hFwdX * (5.2 * HS), hy - (1.2 + jawOpen * 1.2) * HS, hz + hFwdZ * (5.2 * HS),
          3.6 * HS, 1.8 * HS, 6.2 * HS, 1.0, 0.22, 0.62, 1, Math.min(1, 0.35 + beamRatio * 0.65 + roarAmt * 0.35), headYaw, jawPitch, headRoll);
      }

      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = hx + hFwdX * (8.0 * HS);
        kaiju.mouthPos.y = hy - 1.4 * HS + hFwdY * (8.0 * HS);
        kaiju.mouthPos.z = hz + hFwdZ * (8.0 * HS);
      }
    }
  });
})();
