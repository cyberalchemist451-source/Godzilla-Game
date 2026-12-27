window.Kaiju3D = window.Kaiju3D || {};

/**
 * Rodan (The Fire Demon) — Movie-faithful volcanic obsidian-crimson armored pterosaur with
 * spiked magma chest keel, sinuous S-curved neck, swept multi-pronged cranial crest,
 * hooked raptor beak, horizontal supersonic flight posture, and Sonic Scream Blast.
 */
(function () {
  const S = 1.72;
  const V = 1.18;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  // Volcanic obsidian-crimson hide, charred basalt armor & molten magma accents
  const BODY_R = 0.28, BODY_G = 0.11, BODY_B = 0.10;
  const ARMOR_R = 0.16, ARMOR_G = 0.08, ARMOR_B = 0.08;
  const WING_R = 0.58, WING_G = 0.16, WING_B = 0.08;
  const CHEST_R = 0.94, CHEST_G = 0.34, CHEST_B = 0.08;
  const BEAK_R = 0.36, BEAK_G = 0.16, BEAK_B = 0.10;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'rodan',
    name: 'Rodan',
    title: 'The Fire Demon',
    description: 'High-speed volcanic pterosaur with swept multi-horned skull crests, spiked magma keel, Spacebar supersonic flight, Sonic Shockwave, and Sonic Scream Blast.',
    capabilities: {
      canFly: true,
      maxAltitude: 235,
      cruiseAltitude: 175,
      ascendSpeed: 158,
      flySpeedMultiplier: 1.72
    },
    stats: {
      weightClass: 'light',
      speed: 66,
      sprintSpeedMultiplier: 1.88,
      sprintCadenceMultiplier: 1.50,
      sprintStompDpsMultiplier: 1.8,
      ramImpactDamage: 42,
      ramImpactCooldown: 0.36,
      ramShake: 2.8,
      walkCadence: Math.PI,
      radius: 52,
      height: 152,
      mouthHeight: 124,
      sweepHeight: 54,
      meleeHeight: 105,
      maxEnergy: 200,
      energyRegen: 17,
      stompDps: 18,
      footstepShake: 3.8,
      footstepShakeDuration: 0.22,
      tailSegments: 10,
      tailSegmentLength: 12.0,
      tailBaseY: 32,
      cameraDistanceY: 455,
      cameraDistanceZ: 405,
      cameraTargetY: 54
    },
    theme: {
      primaryColor: '#7c2d12',
      accentColor: '#f97316'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'sonic',
        beamCount: 1,
        key: 'B',
        id: 'sonic-scream-blast',
        name: 'Sonic Scream Blast',
        description: 'Unleash a devastating supersonic pterosaur scream wave forward from Rodan’s beak, shattering buildings and blasting aircraft out of the sky.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 12,
        chargeDuration: 0.36,
        fireDuration: 2.50,
        range: 740,
        beamRadius: 52,
        dps: 315,
        coreRgb: [1.0, 0.94, 0.72],
        glowRgb: [1.0, 0.56, 0.16]
      },
      sweep: {
        kind: 'sweep',
        key: 'T',
        id: 'sonic-wing-clap',
        name: 'Sonic Shockwave',
        description: 'Snap the giant wings together to blast a supersonic fiery shockwave across blocks.',
        cooldown: 1.65,
        energyCost: 18,
        animDuration: 0.46,
        arcRadians: Math.PI * 1.75,
        range: 305,
        verticalReach: 230,
        damage: 155,
        shake: 10.5,
        glowRgb: [1.0, 0.46, 0.12]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'talon-dive-strike',
        name: 'Talon Dive Strike',
        description: 'Sweep clawed wings and hooked beak forward in a devastating aerial lunge.',
        cooldown: 0.72,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.30,
        arcRadians: 1.48,
        range: 205,
        verticalReach: 165,
        damage: 165,
        lungeSpeed: 165,
        clawMarks: 3,
        shake: 6.5,
        glowRgb: [1.0, 0.48, 0.12]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'volcanic-screech',
        name: 'Volcanic Screech',
        description: 'Spread crimson wings wide and loose a supersonic pterosaur shriek.',
        cooldown: 2.5,
        energyCost: 0,
        animDuration: 1.65,
        shake: 4.8
      }
    },

    render3D(renderer, kaiju, time) {
      const Wings = window.Kaiju3D.Wings;
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const beamBrace = beamFiring ? 1.0 : beamRecovering ? beamRatio : Math.min(1, beamRatio * 1.4);
      const sweepAmt = kaiju.tailWhipTimer > 0
        ? Math.sin((1 - kaiju.tailWhipTimer / (kaiju.def.abilities.sweep?.animDuration || 0.46)) * Math.PI)
        : 0;
      let meleeAmt = 0;
      if (kaiju.clawTimer > 0) {
        const p = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.44)));
        meleeAmt = Math.sin(p * Math.PI);
      }

      const flyBlend = kaiju.perchedBuilding ? (kaiju.wingFlapIntensity || 0) : Math.min(1, kaiju.y / 42);
      const grounded = 1 - flyBlend;
      const moveFactor = Math.min(1, Math.max(kaiju.walkIntensity || 0, Math.hypot(kaiju.vx, kaiju.vz) / 55));
      const flyMoveRaw = flyBlend * moveFactor * (1 - roarAmt * 0.45);
      const horizFly = flyMoveRaw * flyMoveRaw * (3 - 2 * flyMoveRaw);
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded;
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const lateralSway = -stride * 3.6 * S;
      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - flyBlend - roarAmt - beamBrace - meleeAmt);
      const breathIn = (Math.sin(time * 2.0) * 0.5 + 0.5) * idleBlend;
      const breathRise = breathIn * 1.15 * SY;
      const chestExpand = 1 + breathIn * 0.045;
      const flightBob = flyBlend * (-Math.cos(kaiju.wingPhase - 0.35)) * 2.2 * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt - beamBrace * 1.6) * S + flightBob;
      const walkRoll = stride * 0.05 + kaiju.roll;
      const aeroPitch = horizFly * (0.86 + sprintInt * 0.16);
      const walkPitch = 0.04 * walkInt + sprintInt * 0.22 * (1 - horizFly * 0.6) + flyBlend * 0.24 * (1 - horizFly) + meleeAmt * 0.22 - breathIn * 0.025;
      const torsoPitch = walkPitch + aeroPitch;
      const bodyYaw = kaiju.yaw - stride * 0.06;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      // Rigid pitch pivot around mid-thorax for supersonic horizontal pterosaur flight
      const pivotY = baseY + 26.5 * SY;
      const pCos = Math.cos(aeroPitch);
      const pSin = Math.sin(aeroPitch);
      const tpX = (f, u, l) => bodyX + sinY * (f * pCos + u * pSin) + rightX * l;
      const tpY = (f, u) => pivotY + (-f * pSin + u * pCos);
      const tpZ = (f, u, l) => bodyZ + cosY * (f * pCos + u * pSin) + rightZ * l;

      const magmaPulse = 0.5 + 0.5 * Math.sin(time * 4.8);
      const magmaGlow = Math.min(1, 0.22 + magmaPulse * 0.14 + beamRatio * 0.58 + roarAmt * 0.35 + horizFly * 0.16);

      const shadowScale = kaiju.perchedBuilding ? 0.92 : Math.max(0.38, 1 - kaiju.y / 380);
      const shadowY = (kaiju.perchedBuilding && !kaiju.isFlying ? kaiju.y : 0) + 0.45;
      renderer.pushCylinder(bodyX, shadowY, bodyZ, 0, 0, 0, 50 * S * shadowScale, 0.3, 50 * S * shadowScale, 0.03, 0.04, 0.06, 0.42 * shadowScale, 0);

      // 1. Armored volcanic rudder tail with dorsal spine ridges & sculpted diamond tail fan
      const tailAnchorY = tpY(-7.2 * S, -4.5 * SY);
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: tpX(-7.2 * S, -4.5 * SY, 0),
        anchorY: tailAnchorY,
        anchorZ: tpZ(-7.2 * S, -4.5 * SY, 0),
        heaveY: verticalHeave,
        baseR: 5.0 * S,
        tipR: 1.5 * S,
        r: BODY_R, g: BODY_G, b: BODY_B,
        emissive: SKIN,
        extraLiftFn: horizFly > 0.01 ? (seg, i, t) => {
          const streamY = (tailAnchorY - verticalHeave) + t * (2.2 * SY);
          return seg.y * (1 - horizFly) + streamY * horizFly;
        } : null,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i >= 1 && i < len - 1) {
            renderer.pushTohoFin(
              nx, ny + rad * 0.66, nz, sYaw, -0.42, 0,
              rad * 0.36, rad * 1.45, rad * 1.05, ARMOR_R, ARMOR_G, ARMOR_B, 1, 0
            );
          }
          if (i === len - 1) {
            // Iconic flared diamond volcanic tail vane with central spine keel
            renderer.pushWedge(nx, ny + 0.4 * S, nz, sYaw + Math.PI, Math.PI * 0.5, 0, 14.5 * S, 13.0 * S, 2.2 * S, WING_R, WING_G, WING_B, 1, 0.16 + magmaGlow * 0.25);
            renderer.pushWedge(nx - Math.sin(sYaw) * (2.0 * S), ny + 0.8 * S, nz - Math.cos(sYaw) * (2.0 * S),
              sYaw + Math.PI, Math.PI * 0.5, 0, 6.2 * S, 13.8 * S, 2.8 * S, ARMOR_R, ARMOR_G, ARMOR_B, 1, 0);
          }
        }
      });

      // 2. Muscular volcanic raptor legs, armored shins, ankle spurs & 4 curved talons
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S + flyBlend * 8.0 * S;
        const hipLat = side * (8.6 - horizFly * 0.8) * S;
        const hipX = tpX(-0.5 * S, -6.5 * SY, hipLat);
        const hipY = tpY(-0.5 * S, -6.5 * SY);
        const hipZ = tpZ(-0.5 * S, -6.5 * SY, hipLat);
        const outYaw = bodyYaw + side * 0.10 * (1 - horizFly * 0.5);
        const thighPitch = -lStride * 0.25 + flyBlend * 0.52 + horizFly * 0.76;

        const thighX = hipX + sinY * ((lStride * 4.0 - horizFly * 4.5) * S);
        const thighY = hipY + liftY * 0.3;
        const thighZ = hipZ + cosY * ((lStride * 4.0 - horizFly * 4.5) * S);
        renderer.pushHiSphere(thighX, thighY, thighZ,
          11.4 * S, 18.8 * SY, 14.4 * S, BODY_R, BODY_G, BODY_B, 1, SKIN, outYaw, thighPitch, 0);
        // Sculpted obsidian outer thigh armor plate
        renderer.pushWedge(thighX + rightX * (side * 3.8 * S), thighY + 1.5 * SY, thighZ + rightZ * (side * 3.8 * S),
          outYaw, -0.22 + horizFly * 0.82, -side * 0.34, 4.8 * S, 12.2 * SY, 8.2 * S, ARMOR_R, ARMOR_G, ARMOR_B, 1, SKIN);

        const footX = hipX + sinY * ((lStride * 6.5 + 3.2 - horizFly * 25.0) * S);
        const footY = (baseY + 3.2 * SY + liftY) * (1 - horizFly) + (hipY - 3.4 * SY) * horizFly;
        const footZ = hipZ + cosY * ((lStride * 6.5 + 3.2 - horizFly * 25.0) * S);

        // Muscular tapered shin + armored knee/shin scute instead of a plain pipe
        const midLegX = (thighX + footX) * 0.5 + sinY * (1.2 * S * (1 - horizFly));
        const midLegY = (thighY + footY) * 0.5;
        const midLegZ = (thighZ + footZ) * 0.5 + cosY * (1.2 * S * (1 - horizFly));
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 3.6 * S, BODY_R, BODY_G, BODY_B, SKIN);
        renderer.pushSphere(midLegX, midLegY, midLegZ, 7.6 * S, 12.4 * SY, 8.6 * S, ARMOR_R, ARMOR_G, ARMOR_B, 1, SKIN, outYaw, thighPitch * 0.65, 0);

        const footPitch = flyBlend * 0.42 + horizFly * 1.48;
        const clawPitch = 1.55 + flyBlend * 0.45 + horizFly * 1.85;
        const clawDir = 1 - horizFly * 1.80;
        renderer.pushSphere(footX, footY, footZ, 8.8 * S, 5.8 * SY, 12.2 * S, ARMOR_R, ARMOR_G, ARMOR_B, 1, SKIN, outYaw, footPitch, 0);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = outYaw + toe * 0.25;
          renderer.pushClaw(footX + Math.sin(tYaw) * (5.2 * S * clawDir), footY - 1.0 * SY * (1 - horizFly * 0.6), footZ + Math.cos(tYaw) * (5.2 * S * clawDir),
            tYaw, clawPitch, 0, 1.35 * S, 4.4 * S, 1.35 * S, 0.88, 0.68, 0.28, 1, 0);
        }
        // Rear ankle talon spur
        renderer.pushClaw(footX - sinY * (4.2 * S * clawDir), footY + 0.4 * SY, footZ - cosY * (4.2 * S * clawDir),
          outYaw + Math.PI, clawPitch * 0.9, 0, 1.15 * S, 3.4 * S, 1.15 * S, 0.88, 0.68, 0.28, 1, 0);
      }

      // 3. Armored volcanic thorax, glowing magma fissures & spiked obsidian keel plates
      const upperFwd = (sprintInt * 4.2 * (1 - horizFly * 0.6) + flyBlend * 6.5 * (1 - horizFly * 0.7) + meleeAmt * 4.5) * S;
      const upperLat = walkRoll * 8 * S;
      renderer.pushHiSphere(tpX(0, -4.5 * SY, 0), tpY(0, -4.5 * SY), tpZ(0, -4.5 * SY, 0),
        17.8 * S, 21.2 * SY, 22.8 * S, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, torsoPitch, walkRoll);
      renderer.pushHiSphere(tpX(upperFwd, 10.2 * SY + breathRise, upperLat), tpY(upperFwd, 10.2 * SY + breathRise), tpZ(upperFwd, 10.2 * SY + breathRise, upperLat),
        22.0 * S * chestExpand, 17.2 * SY * (1 + breathIn * 0.028), 24.2 * S * chestExpand, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, torsoPitch, walkRoll);

      // Glowing molten chest magma bed + overlapping spiked basalt keel armor plates
      for (let st = 0; st < 5; st++) {
        const ft = st / 4;
        const stU = (-5.0 + ft * 18.2) * SY + breathRise * ft;
        const stF = (10.8 - Math.abs(ft - 0.55) * 2.2 + breathIn * Math.sin(ft * Math.PI * 0.85) * 0.8) * S + upperFwd * ft;
        const stL = upperLat * ft;
        // Glowing molten volcanic magma slit beneath each armor rib
        renderer.pushSphere(tpX(stF + 0.8 * S, stU - 0.4 * SY, stL), tpY(stF + 0.8 * S, stU - 0.4 * SY), tpZ(stF + 0.8 * S, stU - 0.4 * SY, stL),
          (8.8 + ft * 2.0) * S, 2.8 * SY, 6.4 * S, CHEST_R, CHEST_G + magmaGlow * 0.16, CHEST_B, 1, magmaGlow, bodyYaw, torsoPitch, walkRoll);
        // Overlapping dark spiked obsidian chest plate
        renderer.pushWedge(tpX(stF + 1.6 * S, stU + 1.0 * SY, stL), tpY(stF + 1.6 * S, stU + 1.0 * SY), tpZ(stF + 1.6 * S, stU + 1.0 * SY, stL),
          bodyYaw, 0.38 + torsoPitch, 0, (9.4 + ft * 2.2) * S, 4.4 * SY, 5.2 * S, ARMOR_R, ARMOR_G, ARMOR_B, 1, SKIN);
      }

      // Dorsal volcanic spine crest down upper back
      for (let sp = 0; sp < 4; sp++) {
        const ft = sp / 3;
        const spF = -7.2 * S + upperFwd * ft;
        const spU = (-1.5 + ft * 15.0) * SY;
        renderer.pushTohoFin(tpX(spF, spU, upperLat * ft), tpY(spF, spU), tpZ(spF, spU, upperLat * ft),
          bodyYaw, -0.52 + torsoPitch, walkRoll, 2.2 * S, (7.5 + ft * 2.5) * SY, 5.8 * S, ARMOR_R, ARMOR_G, ARMOR_B, 1, 0);
      }

      // 4. Giant Pterosaur Bat Wings (Ghidorah wingbeat kinematics + volcanic magma trailing glow)
      const wingRaise = Math.max(roarAmt * 0.9, beamBrace * 0.65, flyBlend * 0.45);
      const wingSweepYaw = sweepAmt * 0.78 + beamBrace * 0.22 + roarAmt * 0.32 - horizFly * 0.14;
      for (const side of SIDE_PAIR) {
        const shF = upperFwd - 1.8 * S;
        const shU = 12.2 * SY + side * walkRoll * 6 * SY;
        const shL = upperLat + side * 10.2 * S;
        const hpF = -4.2 * S;
        const hpU = -7.8 * SY;
        const hpL = side * 7.6 * S;
        const wingOut = Wings.drawDragonBatWing(renderer, {
          shoulderX: tpX(shF, shU, shL),
          shoulderY: tpY(shF, shU),
          shoulderZ: tpZ(shF, shU, shL),
          hipX: tpX(hpF, hpU, hpL),
          hipY: tpY(hpF, hpU),
          hipZ: tpZ(hpF, hpU, hpL),
          bodyYaw, side, wingPhase: kaiju.wingPhase, flyBlend, wingSweepYaw, wingRaise, time,
          S, SY,
          boneRgb: [ARMOR_R * 1.15, ARMOR_G * 1.15, ARMOR_B * 1.15],
          wingRgb: [WING_R, WING_G, WING_B],
          boneEmissive: SKIN,
          wingEmissive: 0.16 + magmaGlow * 0.38,
          spanScaleMul: 1.18,
          clawRgb: [0.92, 0.56, 0.18]
        });
        // Subtle molten volcanic ember glow at wrist joint during flight/roar/beam
        if (wingOut && renderer.pushGlowSphere && (magmaGlow > 0.32 || horizFly > 0.25)) {
          const tipGlow = Math.min(0.32, 0.10 + magmaGlow * 0.22);
          renderer.pushGlowSphere(wingOut.wx, wingOut.wy, wingOut.wz, 3.2 * S, 3.2 * S, 3.2 * S, 1.0, 0.36, 0.06, tipGlow, 0.85);
        }
      }

      // 5. Sinuous S-Curved Volcanic Pterosaur Neck + Glowing Throat Veins
      const hPitch = -roarAmt * 0.32 + walkPitch * 0.32 + meleeAmt * 0.26 - breathIn * 0.04;
      const chestTopX = tpX(upperFwd + 3.6 * S, 15.8 * SY + breathRise, upperLat);
      const chestTopY = tpY(upperFwd + 3.6 * S, 15.8 * SY + breathRise);
      const chestTopZ = tpZ(upperFwd + 3.6 * S, 15.8 * SY + breathRise, upperLat);
      const hx = tpX(upperFwd + 11.4 * S, 24.5 * SY + breathRise * 1.1, upperLat) + sinY * (horizFly * 7.5 * S);
      const hy = tpY(upperFwd + 11.4 * S, 24.5 * SY + breathRise * 1.1) + horizFly * 4.5 * SY;
      const hz = tpZ(upperFwd + 11.4 * S, 24.5 * SY + breathRise * 1.1, upperLat) + cosY * (horizFly * 7.5 * S);

      for (let n = 0; n < 5; n++) {
        const nt = n / 4;
        const arc = Math.sin(nt * Math.PI) * 2.4 * S;
        const nx = chestTopX + (hx - chestTopX) * nt + sinY * arc;
        const ny = chestTopY + (hy - chestTopY) * nt - Math.sin(nt * Math.PI) * 1.2 * SY;
        const nz = chestTopZ + (hz - chestTopZ) * nt + cosY * arc;
        const nr = (8.8 - nt * 2.6) * S;
        renderer.pushSphere(nx, ny, nz, nr * 1.25, nr * 1.05, nr * 1.45, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, hPitch * nt, 0);
        // Dorsal neck spine crest + glowing volcanic jugular seam
        renderer.pushTohoFin(nx - sinY * (nr * 0.55), ny + nr * 0.55, nz - cosY * (nr * 0.55),
          bodyYaw, -0.45 + hPitch * nt, 0, 1.4 * S, 4.6 * SY, 3.6 * S, ARMOR_R, ARMOR_G, ARMOR_B, 1, 0);
        if (magmaGlow > 0.25) {
          renderer.pushSphere(nx + sinY * (nr * 0.48), ny - nr * 0.15, nz + cosY * (nr * 0.48),
            nr * 0.48, nr * 0.55, nr * 0.48, CHEST_R, CHEST_G, CHEST_B, 1, magmaGlow * 0.8, bodyYaw, hPitch * nt, 0);
        }
      }

      // 6. Iconic Fire Rodan Armored Skull, Swept Multi-Pronged Crest & Hooked Raptor Beak
      const HS = S * 0.86;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

      // Narrow sculpted armored cranium + raised nasal keel crest
      renderer.pushHiSphere(hx, hy, hz, 8.8 * HS, 6.8 * HS, 14.2 * HS, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, hPitch, 0);
      renderer.pushWedge(hx + hFwdX * (2.5 * HS) + hUpX * (2.8 * HS), hy + hFwdY * (2.5 * HS) + hUpY * (2.8 * HS), hz + hFwdZ * (2.5 * HS) + hUpZ * (2.8 * HS),
        bodyYaw, -0.25 + hPitch, 0, 2.2 * HS, 4.2 * HS, 8.6 * HS, ARMOR_R, ARMOR_G, ARMOR_B, 1, 0);

      // Tapered armored upper beak + hooked raptor tip
      renderer.pushWedge(hx + hFwdX * (6.2 * HS) - hUpX * (0.2 * HS), hy + hFwdY * (6.2 * HS) - hUpY * (0.2 * HS), hz + hFwdZ * (6.2 * HS) - hUpZ * (0.2 * HS),
        bodyYaw, hPitch + Math.PI * 0.5, 0, 5.6 * HS, 14.2 * HS, 4.8 * HS, BEAK_R, BEAK_G, BEAK_B, 1, 0);
      renderer.pushClaw(hx + hFwdX * (12.6 * HS) - hUpX * (1.2 * HS), hy + hFwdY * (12.6 * HS) - hUpY * (1.2 * HS), hz + hFwdZ * (12.6 * HS) - hUpZ * (1.2 * HS),
        bodyYaw, Math.PI * 0.78 + hPitch, 0, 1.3 * HS, 3.8 * HS, 1.4 * HS, ARMOR_R, ARMOR_G, ARMOR_B, 1, 0);

      // Swept multi-pronged Rodan cranial crests, brow armor & fiery eyes
      for (const side of SIDE_PAIR) {
        // Primary long swept-back curved pterosaur crest horn
        renderer.pushWedge(hx - hFwdX * (2.0 * HS) + rightX * (side * 2.2 * HS) + hUpX * (2.2 * HS),
          hy - hFwdY * (2.0 * HS) + hUpY * (2.2 * HS),
          hz - hFwdZ * (2.0 * HS) + rightZ * (side * 2.2 * HS) + hUpZ * (2.2 * HS),
          bodyYaw - side * 0.16, -0.96 + hPitch, -side * 0.18, 2.2 * HS, 17.5 * HS, 4.4 * HS, ARMOR_R, ARMOR_G, ARMOR_B, 1, 0);
        // Secondary lower cheek-spike crest spur (1993/2019 armored silhouette)
        renderer.pushClaw(hx - hFwdX * (1.2 * HS) + rightX * (side * 3.8 * HS) + hUpX * (0.2 * HS),
          hy - hFwdY * (1.2 * HS) + hUpY * (0.2 * HS),
          hz - hFwdZ * (1.2 * HS) + rightZ * (side * 3.8 * HS) + hUpZ * (0.2 * HS),
          bodyYaw - side * 0.34, -0.82 + hPitch, -side * 0.42, 1.6 * HS, 9.5 * HS, 1.8 * HS, BODY_R, BODY_G, BODY_B, 1, 0);
        // Armored brow ridge framing fiery amber eyes
        renderer.pushSphere(hx + hFwdX * (5.0 * HS) + rightX * (side * 2.9 * HS) + hUpX * (2.2 * HS),
          hy + hFwdY * (5.0 * HS) + hUpY * (2.2 * HS),
          hz + hFwdZ * (5.0 * HS) + rightZ * (side * 2.9 * HS) + hUpZ * (2.2 * HS),
          2.6 * HS, 1.2 * HS, 4.2 * HS, ARMOR_R, ARMOR_G, ARMOR_B, 1, SKIN, bodyYaw - side * 0.22, 0.15 + hPitch, side * 0.32);
        renderer.pushSphere(hx + hFwdX * (5.6 * HS) + rightX * (side * 2.85 * HS) + hUpX * (1.45 * HS),
          hy + hFwdY * (5.6 * HS) + hUpY * (1.45 * HS),
          hz + hFwdZ * (5.6 * HS) + rightZ * (side * 2.85 * HS) + hUpZ * (1.45 * HS),
          1.45 * HS, 1.05 * HS, 1.65 * HS, 1.0, 0.62, 0.12, 1, 0.92, bodyYaw - side * 0.15, hPitch, 0);
        // Serrated beak fangs
        for (let t = 0; t < 3; t++) {
          const td = (5.0 + t * 2.4) * HS;
          const tw = (2.4 - t * 0.5) * HS;
          renderer.pushClaw(hx + hFwdX * td + rightX * (side * tw) - hUpX * (1.3 * HS),
            hy + hFwdY * td - hUpY * (1.3 * HS),
            hz + hFwdZ * td + rightZ * (side * tw) - hUpZ * (1.3 * HS),
            bodyYaw, Math.PI + hPitch, 0, 0.45 * HS, 1.45 * HS, 0.45 * HS, 0.92, 0.88, 0.78, 1, 0);
        }
      }

      // Hinged lower beak + glowing volcanic throat cavity
      const jawOpen = Math.max(0.24, beamRatio * 1.15, roarAmt * 1.2);
      const jawPitch = hPitch + jawOpen * 0.45;
      renderer.pushSphere(hx + hFwdX * (6.8 * HS), hy - (2.1 + jawOpen * 2.4) * HS, hz + hFwdZ * (6.8 * HS),
        4.8 * HS, 2.0 * HS, 12.0 * HS, BEAK_R, BEAK_G, BEAK_B, 1, 0, bodyYaw, jawPitch, 0);
      if (beamRatio > 0.05 || roarAmt > 0.15) {
        const mawEm = Math.min(1, 0.35 + beamRatio * 0.65 + roarAmt * 0.4);
        renderer.pushSphere(hx + hFwdX * (5.6 * HS), hy - (1.2 + jawOpen * 1.1) * HS, hz + hFwdZ * (5.6 * HS),
          3.0 * HS, 1.5 * HS, 5.6 * HS, 1.0, 0.48, 0.10, 1, mawEm, bodyYaw, jawPitch, 0);
      }

      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = hx + hFwdX * (11.5 * HS);
        kaiju.mouthPos.y = hy - 1.2 * HS + hFwdY * (11.5 * HS);
        kaiju.mouthPos.z = hz + hFwdZ * (11.5 * HS);
      }
    }
  });
})();
