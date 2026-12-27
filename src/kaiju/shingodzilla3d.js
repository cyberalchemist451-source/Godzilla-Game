window.Kaiju3D = window.Kaiju3D || {};

/**
 * Shin Godzilla (2016 Fourth Form) — Towering blackened keloid silhouette with recessed,
 * organically blended smoldering crimson ribcage & neck-gill fissures, tiny upturned vestigial
 * arms, gaunt eel-like skull with lidless staring eyes & protective beam nictitating membranes,
 * lipless crooked needle-fang mouthparts with unhinging bilateral split lower jaw & torn-flesh
 * cheek tendons, massive over-arched skeletal tail, and searing Purple Photon Laser breath.
 */
(function () {
  const S = 1.92;
  const V = 1.28;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  // Pre-allocated dorsal mountain-range spine descriptors (zero per-frame heap allocations)
  const SHIN_SPINE = [
    { backZ: -13.6, yOff: 22.0, s: 18.5, pitch: -0.68, side: 0.62 },
    { backZ: -11.2, yOff: 27.6, s: 25.0, pitch: -0.62, side: 0.68 },
    { backZ: -8.4,  yOff: 33.4, s: 28.5, pitch: -0.58, side: 0.70 },
    { backZ: -5.2,  yOff: 39.2, s: 24.0, pitch: -0.56, side: 0.66 },
    { backZ: -1.8,  yOff: 44.6, s: 19.5, pitch: -0.55, side: 0.58 },
    { backZ: 1.6,   yOff: 49.5, s: 14.5, pitch: -0.58, side: 0.50 },
    { backZ: 5.1,   yOff: 54.0, s: 11.2, pitch: -0.64, side: 0 },
    { backZ: 8.6,   yOff: 58.2, s: 8.8,  pitch: -0.70, side: 0 },
    { backZ: 11.8,  yOff: 62.2, s: 6.8,  pitch: -0.76, side: 0 }
  ];

  // Crooked, irregular needle-tooth profiles [fwdHS, latHS, lenHS, pitchCrook, rollCrook]
  const UPPER_TEETH = [
    [3.8,  3.25, 2.25,  0.14,  0.18],
    [5.7,  3.05, 1.85, -0.08, -0.10],
    [7.5,  2.75, 2.45,  0.10,  0.15],
    [9.3,  2.35, 1.90, -0.12,  0.08],
    [11.0, 1.85, 2.30,  0.16, -0.14],
    [12.5, 1.15, 1.95,  0.08,  0.12]
  ];

  const LOWER_TEETH = [
    [3.2, 2.05, -0.12,  0.14],
    [5.1, 2.40,  0.10, -0.10],
    [7.0, 1.85, -0.08,  0.16],
    [8.9, 2.30,  0.14, -0.12],
    [10.7, 1.95, -0.06, 0.08]
  ];

  window.Kaiju3D.KaijuRegistry.register({
    id: 'shingodzilla',
    name: 'Shin Godzilla',
    title: 'The Incarnation of Terror',
    description: 'Gaunt blackened 2016 Toho form with smoldering recessed crimson fissures, crooked needle-toothed unhinging split jaw, towering skeletal tail, tiny upturned arms, and Purple Photon Laser.',
    capabilities: {
      canFly: false,
      maxAltitude: 0,
      ascendSpeed: 0,
      flySpeedMultiplier: 1
    },
    stats: {
      speed: 58,
      sprintSpeedMultiplier: 1.72,
      sprintCadenceMultiplier: 1.48,
      sprintStompDpsMultiplier: 3.5,
      ramImpactDamage: 190,
      ramImpactCooldown: 0.34,
      ramShake: 6.5,
      walkCadence: Math.PI,
      radius: 56,
      height: 176,
      mouthHeight: 132,
      sweepHeight: 42,
      meleeHeight: 86,
      maxEnergy: 200,
      energyRegen: 15,
      stompDps: 115,
      footstepShake: 4.2,
      footstepShakeDuration: 0.24,
      tailSegments: 18,
      tailSegmentLength: 15.6,
      tailBaseY: 42,
      cameraDistanceY: 455,
      cameraDistanceZ: 405,
      cameraTargetY: 58
    },
    theme: {
      primaryColor: '#251a24',
      accentColor: '#c084fc'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'shinLaser',
        escalatingCooldown: 10.0,
        beamCount: 1,
        key: 'B',
        id: 'photon-laser',
        name: 'Photon Thermal Ray',
        description: 'Belch black smoke and scorching fire before focusing into a searing deep-purple laser. Waiting >10s unleashes a radiating downward inferno first!',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.72,
        fireDuration: 2.85,
        escalateFireDuration: 4.35,
        range: 960,
        beamRadius: 15,
        dps: 410,
        coreRgb: [0.92, 0.72, 1.0],
        glowRgb: [0.46, 0.02, 0.96]
      },
      sweep: {
        kind: 'dorsalRays',
        key: 'T',
        id: 'dorsal-spine-rays',
        name: 'Dorsal Spine Rays',
        description: 'Unleash dozens of sweeping purple dorsal spine lasers that vaporize every aircraft in the sky and radiate photon shockwaves from Shin’s body.',
        cooldown: 3.2,
        energyCost: 24,
        duration: 1.20,
        range: 360,
        verticalReach: 260,
        damage: 185,
        shake: 11.5,
        coreRgb: [0.95, 0.78, 1.0],
        glowRgb: [0.56, 0.04, 1.0]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'jaw-body-ram',
        name: 'Unhinged Crush',
        description: 'Lunge forward with blackened mass and glowing tail-lash follow-through.',
        cooldown: 0.78,
        energyCost: 10,
        animDuration: 0.46,
        windUpRatio: 0.34,
        arcRadians: 1.42,
        range: 195,
        verticalReach: 118,
        damage: 170,
        lungeSpeed: 105,
        clawMarks: 3,
        shake: 6.5,
        glowRgb: [0.85, 0.24, 1.0]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'shin-awakening',
        name: 'Agonized Howl',
        description: 'Lift the scarred neck skyward, part the split jaws, and unleash Shin Godzilla’s haunting pained 2016 howl.',
        cooldown: 3.0,
        energyCost: 0,
        animDuration: 2.65,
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
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const dorsalAmt = kaiju.activeDorsalRays
        ? Math.sin(Math.min(1, kaiju.activeDorsalRays.elapsed / kaiju.activeDorsalRays.duration) * Math.PI)
        : 0;
      const beamGather = (beamRatio > 0.005 && !beamFiring && !beamRecovering) ? Math.sin(Math.min(1, beamRatio / 0.65) * Math.PI) : 0;
      const beamBrace = (beamFiring || dorsalAmt > 0.1) ? 1.0 : beamRecovering ? beamRatio : (beamRatio > 0.56 ? Math.min(1, (beamRatio - 0.56) / 0.38) : 0);
      const glowBlend = Math.min(1, Math.max(beamRatio, dorsalAmt, roarAmt * 0.65));

      const walkInt = kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      // Subtle eerie nuclear ember pulse & heavy haunting 2016 idle breathing
      const emberPulse = 0.5 + 0.5 * Math.sin(time * 2.1);
      const idleBlend = Math.max(0, 1 - walkInt * 1.3) * Math.max(0, 1 - beamBrace - roarAmt);
      const idleBreath = (0.5 + 0.5 * Math.sin(time * 1.48)) * idleBlend;
      const idleRise = idleBreath * 1.22 * SY;
      const chestExpand = 1 + idleBreath * 0.044;

      const lateralSway = -stride * 4.4 * S * (1 - beamBrace * 0.6);
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt - beamBrace * 1.8) * S;
      const walkRoll = stride * 0.055 * (1 - beamBrace * 0.45);
      const walkPitch = 0.03 * walkInt + sprintInt * 0.16 - beamGather * 0.14 + beamBrace * 0.12;
      const walkTwist = -stride * 0.07 * (1 - beamBrace * 0.5);

      const bodyYaw = kaiju.yaw + walkTwist;
      const kSin = Math.sin(kaiju.yaw), kCos = Math.cos(kaiju.yaw);
      const kRightX = kCos, kRightZ = -kSin;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      // Ground shadow
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 56 * S, 0.3, 56 * S, 0.03, 0.03, 0.05, 0.48, 0);

      const beam = kaiju.activeBeam;
      const shinDownTilt = beam?.shinDownTilt || 0;
      const shinStage = beam?.shinStage || null;
      const stageFireBias = (shinStage === 'smoke' || shinStage === 'fire') ? 1 : 0;

      // Blended charred-hide & smoldering crimson-magma under-flesh palette (deepens into royal violet during beam)
      const hideR = 0.085, hideG = 0.078, hideB = 0.095;
      // Dark charred-maroon transitional flesh surrounding fissures (eliminates harsh red-on-black contrast edges!)
      const charR = 0.22 - glowBlend * 0.06;
      const charG = 0.045 - glowBlend * 0.02;
      const charB = 0.055 + glowBlend * 0.24;
      // Deep recessed smoldering crimson magma core -> surges into saturated violet-purple on breath/dorsal rays
      const fissR = (0.58 + emberPulse * 0.10) * (1 - glowBlend) + 0.54 * glowBlend;
      const fissG = (0.065 + emberPulse * 0.025) * (1 - glowBlend) + 0.05 * glowBlend;
      const fissB = 0.055 * (1 - glowBlend) + 0.98 * glowBlend;
      const fissEm = (0.20 + emberPulse * 0.10) * (1 - glowBlend) + 0.94 * glowBlend;

      // =========================================================================
      // 1. MASSIVE OVER-ARCHING SKELETAL SHIN TAIL (Recessed vertebral fissures + bone tip)
      // =========================================================================
      const archRatio = Math.max(0.2, 1 - (kaiju.tailWhipTimer > 0 ? 0.5 : 0));
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (7.5 * S),
        anchorY: baseY + 26.0 * SY,
        anchorZ: bodyZ - cosY * (7.5 * S),
        heaveY: verticalHeave,
        baseR: 9.2 * S,
        tipR: 2.5 * S,
        r: hideR, g: hideG, b: hideB,
        emissive: SKIN,
        extraLiftFn: (seg, i, t) => {
          const segLift = kaiju.y + (16 + Math.pow(t, 1.45) * 82 * archRatio + Math.sin(t * Math.PI) * 14) * SY;
          return t < 0.25 ? seg.y : Math.max(seg.y, segLift);
        },
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          // Recessed smoldering crimson-charred seams nestled tightly between charred vertebrae (no bulging red balls)
          if (i % 2 === 0 && i < len - 2) {
            renderer.pushSphere(nx, ny - rad * 0.12, nz, rad * 1.62, rad * 0.62, rad * 1.48, charR, charG, charB, 1, SKIN, sYaw);
            renderer.pushSphere(nx, ny - rad * 0.18, nz, rad * 1.24, rad * 0.34, rad * 1.10, fissR, fissG, fissB, 1, fissEm * 0.85, sYaw);
          }
          if (i < len - 2 && i % 2 === 1) {
            const finSz = (16.5 - t * 6.5) * S;
            renderer.pushTohoFin(nx, ny + rad * 0.68, nz, sYaw, -0.34, 0, finSz * 0.18, finSz * 1.15, finSz * 0.68,
              glowBlend > 0.12 ? 0.48 : 0.12, glowBlend > 0.12 ? 0.05 : 0.09, glowBlend > 0.12 ? 0.96 : 0.14, 1, glowBlend * 0.95);
          }
          if (i === len - 1) {
            // Grotesque pale-bone skeletal fifth-form tail tip with recessed crimson glow inside jaw-like ribs
            renderer.pushSphere(nx, ny + 1.4 * S, nz, 5.2 * S, 4.4 * S, 7.6 * S, 0.38, 0.28, 0.28, 1, SKIN, sYaw);
            renderer.pushSphere(nx, ny + 1.8 * S, nz, 2.4 * S, 1.9 * S, 3.6 * S, fissR, fissG, fissB, 1, fissEm * 0.95, sYaw);
            for (const tSide of SIDE_PAIR) {
              renderer.pushClaw(
                nx + Math.cos(sYaw) * (tSide * 2.0 * S), ny + 2.2 * S, nz - Math.sin(sYaw) * (tSide * 2.0 * S),
                sYaw + Math.PI - tSide * 0.35, 1.15, tSide * 0.2,
                0.9 * S, 3.8 * S, 0.9 * S, 0.64, 0.58, 0.52, 1, 0
              );
            }
          }
        }
      });

      // =========================================================================
      // 2. MASSIVE TREE-TRUNK BLACKENED THIGHS & HEAVY CLAWED STILT FEET
      // =========================================================================
      for (const side of SIDE_PAIR) {
        const legStride = side === -1 ? stride : -stride;
        const swingVelSide = side === -1 ? swingVel : -swingVel;
        const swingFrac = Math.pow(Math.max(0, swingVelSide), 0.75) * walkInt;
        const liftY = swingFrac * 6.0 * S;
        const hipX = bodyX + rightX * (side * 12.2 * S) - sinY * (1.2 * S);
        const hipZ = bodyZ + rightZ * (side * 12.2 * S) - cosY * (1.2 * S);
        const outYaw = bodyYaw + side * 0.08;

        const thighX = hipX + sinY * (legStride * 4.5 * S);
        const thighY = baseY + 21.5 * SY + liftY * 0.3;
        const thighZ = hipZ + cosY * (legStride * 4.5 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 14.8 * S, 25.2 * SY, 20.8 * S, hideR, hideG, hideB, 1, SKIN, outYaw, -legStride * 0.25, 0);
        // Subtle recessed smoldering thigh-muscle fissure peeking out of outer scarred hide
        renderer.pushSphere(
          thighX + rightX * (side * 5.2 * S) + sinY * (4.2 * S), thighY - 1.2 * SY, thighZ + rightZ * (side * 5.2 * S) + cosY * (4.2 * S),
          3.4 * S, 9.5 * SY, 5.2 * S, charR, charG, charB, 1, SKIN, outYaw, -legStride * 0.25, 0
        );
        renderer.pushSphere(
          thighX + rightX * (side * 5.8 * S) + sinY * (4.8 * S), thighY - 1.4 * SY, thighZ + rightZ * (side * 5.8 * S) + cosY * (4.8 * S),
          1.4 * S, 5.6 * SY, 2.4 * S, fissR, fissG, fissB, 1, fissEm * 0.65, outYaw, -legStride * 0.25, 0
        );

        renderer.pushSphere(hipX + sinY * (legStride * 6.5 + 3.2) * S, baseY + 11.5 * SY + liftY * 0.8, hipZ + cosY * (legStride * 6.5 + 3.2) * S,
          10.8 * S, 15.0 * SY, 12.8 * S, hideR, hideG, hideB, 1, SKIN, outYaw);
        const footX = hipX + sinY * (legStride * 7.2 + 4.4) * S;
        const footZ = hipZ + cosY * (legStride * 7.2 + 4.4) * S;
        renderer.pushSphere(footX, baseY + 2.4 * SY + liftY, footZ, 12.0 * S, 8.2 * SY, 15.8 * S, hideR, hideG, hideB, 1, SKIN, outYaw);
        for (let toe = -1.5; toe <= 1.5; toe += 1) {
          const tYaw = outYaw + toe * 0.18;
          const tx = footX + Math.sin(tYaw) * (7.2 * S);
          const tz = footZ + Math.cos(tYaw) * (7.2 * S);
          renderer.pushClaw(tx, baseY + 1.4 * SY + liftY * 0.9, tz, tYaw, 1.55, 0, 1.6 * S, 3.8 * S, 1.6 * S, 0.58, 0.54, 0.48, 1, 0);
        }
      }

      // =========================================================================
      // 3. TOWERING HUNCHED TORSO WITH BLENDED RECESSED CRIMSON CHEST FISSURES
      //    (Charred keloid armor ribs framing a recessed smoldering magma-crimson core)
      // =========================================================================
      const upperFwd = (beamBrace * 4.0 - beamGather * 3.2 - roarAmt * 4.2 + sprintInt * 4.5) * S;
      const uOffX = rightX * (walkRoll * 14 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 14 * S) + cosY * upperFwd;

      // Primary blackened scarred pelvis, waist & hunched upper chest volumes
      renderer.pushHiSphere(bodyX - sinY * (3.2 * S), baseY + 22.0 * SY, bodyZ - cosY * (3.2 * S), 21.4 * S, 24.8 * SY, 26.8 * S, hideR, hideG, hideB, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.5);
      renderer.pushHiSphere(bodyX + sinY * (0.4 * S), baseY + 32.5 * SY + idleRise * 0.5, bodyZ + cosY * (0.4 * S), 19.2 * S * (1 + idleBreath * 0.03), 25.0 * SY, 24.6 * S * (1 + idleBreath * 0.036), hideR, hideG, hideB, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.7);
      renderer.pushHiSphere(bodyX + sinY * (4.2 * S) + uOffX * 0.6, baseY + 42.5 * SY + idleRise, bodyZ + cosY * (4.2 * S) + uOffZ * 0.6, 17.0 * S * chestExpand, 22.2 * SY * (1 + idleBreath * 0.025), 21.6 * S * chestExpand, hideR, hideG, hideB, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.9);

      // Continuous recessed dark-maroon under-flesh sternum bed blended smoothly INTO the chest contour
      renderer.pushHiSphere(
        bodyX + uOffX * 0.45 + sinY * (7.4 * S),
        baseY + 33.8 * SY + idleRise * 0.75,
        bodyZ + uOffZ * 0.45 + cosY * (7.4 * S),
        12.4 * S, 22.4 * SY, 14.2 * S,
        charR, charG, charB, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.8
      );
      // Inner smoldering crimson-magma core nestled deep inside the scarred sternum bed (never poking out as red ovals!)
      renderer.pushSphere(
        bodyX + uOffX * 0.5 + sinY * (8.6 * S),
        baseY + 34.4 * SY + idleRise * 0.8,
        bodyZ + uOffZ * 0.5 + cosY * (8.6 * S),
        9.4 * S, 18.8 * SY, 11.4 * S,
        fissR, fissG, fissB, 1, fissEm, bodyYaw, walkPitch, walkRoll * 0.8
      );

      // Sculpted blackened charred-keloid ribcage bars & vertical sternum scar ridges overlaying the glowing core
      // so the crimson glow blends naturally out of narrow organic fissures between dark scorched ribs!
      for (let r = 0; r < 6; r++) {
        const ft = r / 5;
        const ry = baseY + (23.0 + ft * 21.5) * SY + idleRise * (0.3 + 0.7 * ft);
        const rf = (10.4 + Math.sin(ft * Math.PI) * 1.9 + ft * 1.4) * S;
        const ribW = (14.2 - Math.abs(ft - 0.55) * 4.8) * S;
        // Charred blackened rib-bar arching across the recessed crimson chest bed
        renderer.pushSphere(
          bodyX + uOffX * (0.2 + ft * 0.55) + sinY * rf,
          ry,
          bodyZ + uOffZ * (0.2 + ft * 0.55) + cosY * rf,
          ribW, 2.55 * SY, 6.2 * S,
          hideR + 0.015, hideG + 0.008, hideB + 0.01, 1, SKIN, bodyYaw, walkPitch + 0.08, walkRoll
        );
        // Subtle lateral charred-crimson transition ribs wrapping smoothly into the flanks
        for (const side of SIDE_PAIR) {
          renderer.pushSphere(
            bodyX + uOffX * (0.2 + ft * 0.55) + rightX * (side * ribW * 0.44) + sinY * (rf - 2.2 * S),
            ry - 0.6 * SY,
            bodyZ + uOffZ * (0.2 + ft * 0.55) + rightZ * (side * ribW * 0.44) + cosY * (rf - 2.2 * S),
            4.8 * S, 3.2 * SY, 5.8 * S,
            hideR, hideG, hideB, 1, SKIN, bodyYaw - side * 0.25, walkPitch, walkRoll
          );
        }
      }
      // Central charred-bone vertical sternum ridge splitting the glowing chest core into twin organic rib halves
      renderer.pushSphere(
        bodyX + uOffX * 0.52 + sinY * (11.6 * S),
        baseY + 35.8 * SY + idleRise * 0.8,
        bodyZ + uOffZ * 0.52 + cosY * (11.6 * S),
        3.2 * S, 19.5 * SY, 5.4 * S,
        hideR + 0.01, hideG + 0.006, hideB + 0.01, 1, SKIN, bodyYaw, walkPitch, walkRoll
      );

      // Tiny signature vestigial 2016 Shin upper arms held stiffly forward with upturned 3-clawed hands
      for (const side of SIDE_PAIR) {
        const sx = bodyX + uOffX * 0.6 + rightX * (side * 7.8 * S) + sinY * (6.8 * S);
        const sy = baseY + 41.8 * SY + idleRise + side * walkRoll * 5 * SY;
        const sz = bodyZ + uOffZ * 0.6 + rightZ * (side * 7.8 * S) + cosY * (6.8 * S);
        renderer.pushSphere(sx, sy, sz, 4.4 * S, 4.4 * SY, 5.0 * S, hideR, hideG, hideB, 1, SKIN, bodyYaw);
        const ex = sx + rightX * (side * 0.8 * S) + sinY * (3.2 * S);
        const ey = sy - 2.6 * SY;
        const ez = sz + rightZ * (side * 0.8 * S) + cosY * (3.2 * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 1.45 * S, hideR, hideG, hideB, SKIN);
        const handX = ex + sinY * (4.4 * S) - rightX * (side * 0.6 * S);
        const handY = ey + 0.8 * SY;
        const handZ = ez + cosY * (4.4 * S) - rightZ * (side * 0.6 * S);
        Wings.drawBone(renderer, ex, ey, ez, handX, handY, handZ, 1.15 * S, hideR, hideG, hideB, SKIN);
        renderer.pushSphere(handX, handY, handZ, 2.1 * S, 1.8 * SY, 2.4 * S, charR, charG, charB, 1, SKIN, bodyYaw);
        // 3 tiny upturned pale skeletal Shin claws
        for (let c = -1; c <= 1; c++) {
          renderer.pushClaw(
            handX + rightX * (c * 0.85 * S) + sinY * (1.2 * S), handY + 0.4 * SY, handZ + rightZ * (c * 0.85 * S) + cosY * (1.2 * S),
            bodyYaw + c * 0.24, 0.92, 0, 0.46 * S, 1.9 * S, 0.46 * S, 0.68, 0.64, 0.58, 1, 0
          );
        }
      }

      // =========================================================================
      // 4. CRAGGY ASYMMETRICAL 3-ROW SHIN DORSAL PLATES
      // =========================================================================
      if (!kaiju.dorsalPositions) kaiju.dorsalPositions = [];
      kaiju.dorsalPositions.length = 0;
      for (let d = 0; d < SHIN_SPINE.length; d++) {
        const sp = SHIN_SPINE[d];
        const ft = d / (SHIN_SPINE.length - 1);
        const fx = bodyX + uOffX * ft + sinY * (sp.backZ * S);
        const fy = baseY + sp.yOff * SY + idleRise * ft;
        const fz = bodyZ + uOffZ * ft + cosY * (sp.backZ * S);
        const finS = sp.s * S * (1 + ((d % 3 === 1) ? 0.14 : -0.05));
        kaiju.dorsalPositions.push({ x: fx, y: fy + finS * 0.35, z: fz });
        const finGlow = Math.min(1, Math.max(dorsalAmt, beamRatio > 0.01 ? Math.max(0, Math.min(1, beamRatio * 1.4 - ft * 0.35)) : roarAmt * 0.5));
        const fR = finGlow > 0.1 ? 0.48 : 0.12;
        const fG = finGlow > 0.1 ? 0.05 : 0.09;
        const fB = finGlow > 0.1 ? 0.98 : 0.14;
        renderer.pushTohoFin(fx, fy, fz, bodyYaw + (d % 2 === 0 ? 0.05 : -0.06), sp.pitch + walkPitch, walkRoll * 0.6,
          finS * 0.22, finS, finS * 0.72, fR, fG, fB, 1, finGlow);
        if (sp.side > 0) {
          for (const side of SIDE_PAIR) {
            const lat = (4.2 + (side > 0 ? 0.4 : 0)) * S;
            const sFin = finS * sp.side * (side > 0 && d % 2 === 0 ? 1.12 : 0.92);
            renderer.pushTohoFin(fx + rightX * (side * lat) + sinY * (1.2 * S), fy - 1.8 * SY, fz + rightZ * (side * lat) + cosY * (1.2 * S),
              bodyYaw + side * 0.14, sp.pitch + 0.06 + walkPitch, -side * 0.34,
              sFin * 0.20, sFin, sFin * 0.65, fR, fG, fB, 1, finGlow * 0.9);
          }
        }
      }

      // =========================================================================
      // 5. GAUNT NECK WITH BLENDED GILL-SLITS (Lifts skyward into an agonized howl on Roar!)
      // =========================================================================
      const howlLift = Math.pow(roarAmt, 0.82);
      const howlTremor = Math.sin(time * 28) * 0.032 * roarAmt;
      const headPitch = -howlLift * 0.98 - beamGather * 0.24 + beamBrace * 0.04 + shinDownTilt * 0.66 + walkPitch * 0.35;
      const headYaw = bodyYaw + howlTremor;
      let nx = bodyX + uOffX + sinY * ((6.0 - howlLift * 2.2) * S);
      let ny = baseY + (46.8 + howlLift * 1.8) * SY + idleRise;
      let nz = bodyZ + uOffZ + cosY * ((6.0 - howlLift * 2.2) * S);

      const neckStepFwd = (1.85 - howlLift * 1.65) * S;
      const neckStepY = (2.75 + howlLift * 1.08) * SY;
      for (let n = 0; n < 7; n++) {
        const nt = n / 6;
        const nr = (12.4 - nt * 4.8) * S;
        nx += sinY * neckStepFwd;
        ny += neckStepY;
        nz += cosY * neckStepFwd;

        // Overlapping charred-black keloid neck rings
        renderer.pushHiSphere(nx, ny, nz, nr, 6.0 * SY, nr * 1.10, hideR, hideG, hideB, 1, SKIN, headYaw);

        // Deeply recessed smoldering throat seam & scarred lateral gill-clefts (never bulky floating red discs!)
        if (n >= 1 && n <= 5) {
          // Thin recessed crimson throat-fold tucked cleanly beneath charred neck skin
          renderer.pushSphere(
            nx + sinY * (nr * 0.36), ny - 0.65 * SY, nz + cosY * (nr * 0.36),
            nr * 0.44, 1.05 * SY, nr * 0.42,
            fissR, fissG, fissB, 1, fissEm * 0.78, headYaw
          );
          // Charred dark-maroon throat bar right above the fissure to blend it organically
          renderer.pushSphere(
            nx + sinY * (nr * 0.40), ny + 0.45 * SY, nz + cosY * (nr * 0.40),
            nr * 0.58, 1.65 * SY, nr * 0.48,
            hideR + 0.015, hideG + 0.008, hideB + 0.01, 1, SKIN, headYaw
          );
        }
        // Signature scarred 2016 Shin lateral neck gill-slits on lower-mid neck
        if (n >= 1 && n <= 4) {
          for (const side of SIDE_PAIR) {
            const gx = nx + rightX * (side * nr * 0.42) + sinY * (nr * 0.12);
            const gz = nz + rightZ * (side * nr * 0.42) + cosY * (nr * 0.12);
            renderer.pushSphere(gx, ny - 0.3 * SY, gz, 2.0 * S, 0.85 * SY, 3.8 * S, fissR, fissG, fissB, 1, fissEm * 0.72, headYaw + side * 0.25, 0.18, 0);
            renderer.pushSphere(gx + rightX * (side * 0.25 * S), ny + 0.55 * SY, gz + rightZ * (side * 0.25 * S), 2.2 * S, 1.15 * SY, 4.4 * S, hideR, hideG, hideB, 1, SKIN, headYaw + side * 0.25, 0.18, 0);
          }
        }
      }

      // =========================================================================
      // 6. MOVIE-ACCURATE 2016 SHIN SKULL, LIPLESS CROOKED NEEDLE FANGS &
      //    UNHINGING BILATERAL SPLIT LOWER JAW WITH TORN-FLESH TENDONS
      // =========================================================================
      const HS = S * 0.76;
      const hpCos = Math.cos(headPitch), hpSin = Math.sin(headPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;
      const headX = nx + hFwdX * (3.6 * HS);
      const headY = ny + 2.6 * HS + hFwdY * (3.6 * HS);
      const headZ = nz + hFwdZ * (3.6 * HS);

      // Gaunt scarred cranium, narrow stepped upper snout & pronounced nasal bone ridge
      renderer.pushHiSphere(headX, headY, headZ, 9.0 * HS, 7.0 * HS, 14.6 * HS, hideR + 0.01, hideG + 0.005, hideB + 0.01, 1, SKIN, headYaw, headPitch, 0);
      renderer.pushSphere(
        headX + hFwdX * (8.4 * HS) - hUpX * (0.2 * HS),
        headY + hFwdY * (8.4 * HS) - hUpY * (0.2 * HS),
        headZ + hFwdZ * (8.4 * HS) - hUpZ * (0.2 * HS),
        6.2 * HS, 4.1 * HS, 10.6 * HS,
        hideR + 0.01, hideG + 0.005, hideB + 0.01, 1, SKIN, headYaw, headPitch, 0
      );
      // Narrow protruding nasal bridge & scarred upper lip-less gumline (maxilla rim)
      renderer.pushSphere(
        headX + hFwdX * (9.2 * HS) + hUpX * (1.3 * HS),
        headY + hFwdY * (9.2 * HS) + hUpY * (1.3 * HS),
        headZ + hFwdZ * (9.2 * HS) + hUpZ * (1.3 * HS),
        3.2 * HS, 2.2 * HS, 9.2 * HS,
        hideR + 0.015, hideG + 0.008, hideB + 0.012, 1, SKIN, headYaw, headPitch, 0
      );
      // Raw exposed dark-crimson upper gumline along the lipless snout margin
      const gumR = stageFireBias ? 0.85 : (0.34 + glowBlend * 0.16);
      const gumG = stageFireBias ? 0.24 : 0.05;
      const gumB = stageFireBias ? 0.06 : (0.06 + glowBlend * 0.45);
      renderer.pushSphere(
        headX + hFwdX * (8.0 * HS) - hUpX * (1.55 * HS),
        headY + hFwdY * (8.0 * HS) - hUpY * (1.55 * HS),
        headZ + hFwdZ * (8.0 * HS) - hUpZ * (1.55 * HS),
        5.8 * HS, 1.45 * HS, 10.0 * HS,
        gumR, gumG, gumB, 1, 0.12 + glowBlend * 0.35 + stageFireBias * 0.45, headYaw, headPitch, 0
      );

      // Eerie small lidless silver-white staring eyes, bony orbital brow ridges, nostrils & protective beam shield membrane
      const shieldAmt = Math.min(1, Math.max(beamRatio * 1.4, beamFiring ? 1 : 0));
      for (const side of SIDE_PAIR) {
        // Scarred bony orbital ridge framing the unblinking fish-like eye
        renderer.pushSphere(
          headX + hFwdX * (5.8 * HS) + rightX * (side * 3.2 * HS) + hUpX * (2.65 * HS),
          headY + hFwdY * (5.8 * HS) + hUpY * (2.65 * HS),
          headZ + hFwdZ * (5.8 * HS) + rightZ * (side * 3.2 * HS) + hUpZ * (2.65 * HS),
          2.6 * HS, 1.15 * HS, 4.2 * HS,
          hideR, hideG, hideB, 1, SKIN, headYaw - side * 0.16, headPitch + 0.10, side * 0.22
        );
        // Hollow scarred cheekbone ridge running back to jaw hinge
        renderer.pushSphere(
          headX + hFwdX * (1.6 * HS) + rightX * (side * 4.2 * HS) - hUpX * (0.4 * HS),
          headY + hFwdY * (1.6 * HS) - hUpY * (0.4 * HS),
          headZ + hFwdZ * (1.6 * HS) + rightZ * (side * 4.2 * HS) - hUpZ * (0.4 * HS),
          2.6 * HS, 2.2 * HS, 6.4 * HS,
          hideR, hideG, hideB, 1, SKIN, headYaw - side * 0.14, headPitch, 0
        );
        // Dark slit nostrils near gaunt muzzle tip
        renderer.pushSphere(
          headX + hFwdX * (12.8 * HS) + rightX * (side * 1.45 * HS) + hUpX * (0.9 * HS),
          headY + hFwdY * (12.8 * HS) + hUpY * (0.9 * HS),
          headZ + hFwdZ * (12.8 * HS) + rightZ * (side * 1.45 * HS) + hUpZ * (0.9 * HS),
          0.95 * HS, 0.75 * HS, 1.3 * HS,
          0.03, 0.03, 0.04, 1, 0, headYaw, headPitch, 0
        );
        // Unblinking staring pale-silver eye (metallic protective nictitating membrane slides pale-silver over eye on breath!)
        const eyeR = 0.90 - shieldAmt * 0.12;
        const eyeG = 0.89 - shieldAmt * 0.12;
        const eyeB = 0.84 + shieldAmt * 0.06;
        renderer.pushSphere(
          headX + hFwdX * (6.1 * HS) + rightX * (side * 3.4 * HS) + hUpX * (1.75 * HS),
          headY + hFwdY * (6.1 * HS) + hUpY * (1.75 * HS),
          headZ + hFwdZ * (6.1 * HS) + rightZ * (side * 3.4 * HS) + hUpZ * (1.75 * HS),
          1.45 * HS, 1.35 * HS, 1.50 * HS,
          eyeR, eyeG, eyeB, 1, 0.36 + shieldAmt * 0.25, headYaw, headPitch, 0
        );
        // Tiny eerie pinprick pupil (veiled beneath silver nictitating membrane while firing beam)
        if (shieldAmt < 0.85) {
          const pScale = 0.52 * (1 - shieldAmt * 0.55) * HS;
          renderer.pushSphere(
            headX + hFwdX * (6.85 * HS) + rightX * (side * 3.45 * HS) + hUpX * (1.75 * HS),
            headY + hFwdY * (6.85 * HS) + hUpY * (1.75 * HS),
            headZ + hFwdZ * (6.85 * HS) + rightZ * (side * 3.45 * HS) + hUpZ * (1.75 * HS),
            pScale, pScale, pScale,
            0.03, 0.03, 0.04, 1, 0, headYaw, headPitch, 0
          );
        }

        // 6 Irregular, Crooked Upper Needle Fangs erupting directly from lipless upper gumline
        for (let t = 0; t < UPPER_TEETH.length; t++) {
          const ut = UPPER_TEETH[t];
          renderer.pushClaw(
            headX + hFwdX * (ut[0] * HS) + rightX * (side * ut[1] * HS) - hUpX * (1.85 * HS),
            headY + hFwdY * (ut[0] * HS) - hUpY * (1.85 * HS),
            headZ + hFwdZ * (ut[0] * HS) + rightZ * (side * ut[1] * HS) - hUpZ * (1.85 * HS),
            headYaw - side * 0.10, Math.PI + headPitch + ut[3], side * ut[4],
            0.48 * HS, ut[2] * HS, 0.48 * HS,
            0.84, 0.80, 0.72, 1, 0
          );
        }
      }

      // Dramatic 2016 unhinging + bilateral midline-splitting lower jaw!
      const jawOpen = Math.max(0.24, beamRatio * 1.48, roarAmt * 1.32, beamBrace * 1.42);
      const splitRaw = beamFiring ? 1.0 : Math.max(0, (beamRatio - 0.30) / 0.70, roarAmt * 0.52);
      const jawSplit = splitRaw * splitRaw * (3 - 2 * splitRaw);
      const jawPitch = headPitch + 0.04 + jawOpen * 0.62;

      const hingeX = headX + hFwdX * (1.4 * HS) - hUpX * (2.2 * HS);
      const hingeY = headY + hFwdY * (1.4 * HS) - hUpY * (2.2 * HS);
      const hingeZ = headZ + hFwdZ * (1.4 * HS) - hUpZ * (2.2 * HS);

      // Glowing raw-crimson (or blazing fire-orange / searing deep-violet) inner oral cavity & palate
      const mawR = stageFireBias ? 1.0 : (0.58 * (1 - glowBlend) + 0.62 * glowBlend);
      const mawG = stageFireBias ? 0.38 : (0.06 * (1 - glowBlend) + 0.06 * glowBlend);
      const mawB = stageFireBias ? 0.06 : (0.08 * (1 - glowBlend) + 1.00 * glowBlend);
      const mawEm = Math.max(0.24 + glowBlend * 0.76, stageFireBias);

      const jpCos = Math.cos(jawPitch), jpSin = Math.sin(jawPitch);
      let leftMidX = 0, leftMidY = 0, leftMidZ = 0;
      let rightMidX = 0, rightMidY = 0, rightMidZ = 0;
      let leftTipX = 0, leftTipY = 0, leftTipZ = 0;
      let rightTipX = 0, rightTipY = 0, rightTipZ = 0;

      for (const side of SIDE_PAIR) {
        // Left & right mandible halves meet tightly at chin when closed, then split dramatically wide apart on Breath!
        const halfYaw = headYaw - side * (-0.08 * (1 - jawSplit) + jawSplit * 0.44);
        const mSin = Math.sin(halfYaw), mCos = Math.cos(halfYaw);
        const mFwdX = mSin * jpCos, mFwdY = -jpSin, mFwdZ = mCos * jpCos;
        const mUpX = mSin * jpSin, mUpY = jpCos, mUpZ = mCos * jpSin;

        const mRootX = hingeX + rightX * (side * (2.65 + jawSplit * 1.1) * HS);
        const mRootY = hingeY;
        const mRootZ = hingeZ + rightZ * (side * (2.65 + jawSplit * 1.1) * HS);

        const mMidX = mRootX + mFwdX * (5.6 * HS);
        const mMidY = mRootY + mFwdY * (5.6 * HS);
        const mMidZ = mRootZ + mFwdZ * (5.6 * HS);

        const mTipX = mRootX + mFwdX * (11.2 * HS);
        const mTipY = mRootY + mFwdY * (11.2 * HS);
        const mTipZ = mRootZ + mFwdZ * (11.2 * HS);

        if (side === -1) {
          leftMidX = mMidX; leftMidY = mMidY; leftMidZ = mMidZ;
          leftTipX = mTipX; leftTipY = mTipY; leftTipZ = mTipZ;
        } else {
          rightMidX = mMidX; rightMidY = mMidY; rightMidZ = mMidZ;
          rightTipX = mTipX; rightTipY = mTipY; rightTipZ = mTipZ;
        }

        // Charred gaunt lower mandible bone + exposed inner crimson gum ridge
        renderer.pushSphere(
          mMidX, mMidY, mMidZ,
          (2.6 + jawSplit * 0.25) * HS, 2.2 * HS, 12.6 * HS,
          hideR + 0.01, hideG + 0.005, hideB + 0.01, 1, SKIN, halfYaw, jawPitch, side * jawSplit * 0.34
        );
        renderer.pushSphere(
          mMidX + mUpX * (0.95 * HS), mMidY + mUpY * (0.95 * HS), mMidZ + mUpZ * (0.95 * HS),
          1.65 * HS, 1.05 * HS, 10.6 * HS,
          gumR, gumG, gumB, 1, 0.14 + glowBlend * 0.38 + stageFireBias * 0.45, halfYaw, jawPitch, side * jawSplit * 0.34
        );

        // 5 Irregular Crooked Needle Fangs locked strictly to each unhinging & splitting mandible rim!
        for (let f = 0; f < LOWER_TEETH.length; f++) {
          const lt = LOWER_TEETH[f];
          const d = lt[0] * HS;
          const fx = mRootX + mFwdX * d + mUpX * (1.05 * HS);
          const fy = mRootY + mFwdY * d + mUpY * (1.05 * HS);
          const fz = mRootZ + mFwdZ * d + mUpZ * (1.05 * HS);
          renderer.pushClaw(
            fx, fy, fz,
            halfYaw, jawPitch + lt[2], side * (jawSplit * 0.34 + lt[3]),
            0.46 * HS, lt[1] * HS, 0.46 * HS,
            0.84, 0.80, 0.72, 1, 0
          );
        }

        // Iconic 2016 stretched raw-flesh lateral jaw-hinge tendons spanning open cheek corners!
        if (jawOpen > 0.35) {
          const upCheekX = headX + hFwdX * (5.2 * HS) + rightX * (side * 3.1 * HS) - hUpX * (1.3 * HS);
          const upCheekY = headY + hFwdY * (5.2 * HS) - hUpY * (1.3 * HS);
          const upCheekZ = headZ + hFwdZ * (5.2 * HS) + rightZ * (side * 3.1 * HS) - hUpZ * (1.3 * HS);
          const tendR = (0.72 - Math.min(0.24, jawOpen * 0.14)) * HS;
          Wings.drawBone(renderer, upCheekX, upCheekY, upCheekZ, mMidX + mUpX * (0.4 * HS), mMidY + mUpY * (0.4 * HS), mMidZ + mUpZ * (0.4 * HS), tendR, mawR, mawG, mawB, mawEm * 0.85);
          // Secondary inner cheek tendon near rear jaw angle
          const rearUpX = headX + hFwdX * (3.2 * HS) + rightX * (side * 3.4 * HS) - hUpX * (1.4 * HS);
          const rearUpY = headY + hFwdY * (3.2 * HS) - hUpY * (1.4 * HS);
          const rearUpZ = headZ + hFwdZ * (3.2 * HS) + rightZ * (side * 3.4 * HS) - hUpZ * (1.4 * HS);
          const rearLoX = mRootX + mFwdX * (3.2 * HS) + mUpX * (0.3 * HS);
          const rearLoY = mRootY + mFwdY * (3.2 * HS) + mUpY * (0.3 * HS);
          const rearLoZ = mRootZ + mFwdZ * (3.2 * HS) + mUpZ * (0.3 * HS);
          Wings.drawBone(renderer, rearUpX, rearUpY, rearUpZ, rearLoX, rearLoY, rearLoZ, tendR * 0.85, charR, charG, charB, mawEm * 0.55);
        }
      }

      // Exposed glowing pharyngeal throat core & stretched split-chin mucosal floor between separated mandibles
      const jawCenterX = (leftMidX + rightMidX) * 0.5;
      const jawCenterY = (leftMidY + rightMidY) * 0.5;
      const jawCenterZ = (leftMidZ + rightMidZ) * 0.5;
      renderer.pushSphere(
        (headX + jawCenterX) * 0.5 + hFwdX * (2.6 * HS),
        (headY + jawCenterY) * 0.5 + hFwdY * (2.6 * HS) - hUpY * (0.6 * HS),
        (headZ + jawCenterZ) * 0.5 + hFwdZ * (2.6 * HS),
        (3.2 + jawSplit * 2.4) * HS, (2.2 + jawOpen * 1.1) * HS, 6.4 * HS,
        mawR, mawG, mawB, 1, mawEm, headYaw, (headPitch + jawPitch) * 0.5, 0
      );
      if (jawSplit > 0.12) {
        // Stretched glowing mucosal tissue band spanning across the split lower jaw symphysis
        Wings.drawBone(renderer, leftMidX, leftMidY, leftMidZ, rightMidX, rightMidY, rightMidZ, (0.85 + jawSplit * 0.45) * HS, mawR, mawG, mawB, mawEm * 0.9);
        Wings.drawBone(renderer, leftTipX, leftTipY, leftTipZ, rightTipX, rightTipY, rightTipZ, (0.48 * (1 - jawSplit * 0.35)) * HS, mawR, mawG, mawB, mawEm * 0.78);
      }

      // Anchor Photon Thermal Ray cleanly deep inside the unhinged split mouth cavity
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = (headX + hFwdX * (8.2 * HS) + jawCenterX) * 0.5;
        kaiju.mouthPos.y = (headY + hFwdY * (8.2 * HS) + jawCenterY) * 0.5;
        kaiju.mouthPos.z = (headZ + hFwdZ * (8.2 * HS) + jawCenterZ) * 0.5;
      }
    }
  });
})();
