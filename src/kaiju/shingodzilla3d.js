window.Kaiju3D = window.Kaiju3D || {};

/**
 * Shin Godzilla (Fourth Form) — Towering blackened silhouette with glowing crimson fissures,
 * tiny vestigial arms, gaping needle-toothed unhinging jaw, massive over-arched skeletal tail,
 * and searing razor-thin Purple Photon Laser breath.
 */
(function () {
  const S = 1.92;
  const V = 1.28;
  const SY = S * V;
  const SKIN = -1.0;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'shingodzilla',
    name: 'Shin Godzilla',
    title: 'The Incarnation of Terror',
    description: 'Gaunt blackened Toho form glowing with crimson fissures, towering skeletal tail, tiny stiff arms, and a searing Purple Photon Laser.',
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
      walkCadence: 2.75,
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
        description: 'Belch black smoke and scorching fire before focusing into a screaming deep-purple laser. Waiting >10s unleashes a radiating downward inferno first!',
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
        name: 'Dorsal Awakening',
        description: 'Part the unhinged jaws and surge purple-crimson radiation along all jagged spines.',
        cooldown: 2.8,
        energyCost: 0,
        animDuration: 2.2,
        shake: 5.5
      }
    },

    render3D(renderer, kaiju, time) {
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

      // Crimson bio-fissures deepen into saturated royal violet-purple during breath charge & laser
      const fissR = 0.85 - glowBlend * 0.34;
      const fissG = 0.12 - glowBlend * 0.08;
      const fissB = 0.08 + glowBlend * 0.90;
      const fissEm = 0.42 + glowBlend * 0.58;

      // 1. Massive over-arching skeletal crimson-veined Shin tail anchored seamlessly into pelvis
      const archRatio = Math.max(0.2, 1 - (kaiju.tailWhipTimer > 0 ? 0.5 : 0));
      window.Kaiju3D.Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (7.5 * S),
        anchorY: baseY + 26.0 * SY,
        anchorZ: bodyZ - cosY * (7.5 * S),
        heaveY: verticalHeave,
        baseR: 9.2 * S,
        tipR: 2.6 * S,
        r: 0.09, g: 0.09, b: 0.11,
        emissive: SKIN,
        extraLiftFn: (seg, i, t) => {
          const segLift = kaiju.y + (16 + Math.pow(t, 1.45) * 82 * archRatio + Math.sin(t * Math.PI) * 14) * SY;
          return t < 0.25 ? seg.y : Math.max(seg.y, segLift);
        },
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i % 2 === 0) {
            renderer.pushSphere(nx, ny + rad * 0.15, nz, rad * 1.4, rad * 0.7, rad * 1.4, fissR, fissG, fissB, 1, fissEm, sYaw);
          }
          if (i < len - 2 && i % 2 === 1) {
            const finSz = (16.5 - t * 6.5) * S;
            renderer.pushTohoFin(nx, ny + rad * 0.68, nz, sYaw, -0.34, 0, finSz * 0.18, finSz * 1.15, finSz * 0.68,
              glowBlend > 0.12 ? 0.48 : 0.13, glowBlend > 0.12 ? 0.05 : 0.10, glowBlend > 0.12 ? 0.96 : 0.15, 1, glowBlend * 0.95);
          }
          if (i === len - 1) {
            renderer.pushSphere(nx, ny + 1.5 * S, nz, 5.4 * S, 4.4 * S, 7.6 * S, 0.46, 0.34, 0.34, 1, fissEm * 0.7, sYaw);
            renderer.pushSphere(nx, ny + 2.5 * S, nz, 2.2 * S, 2.2 * S, 2.2 * S, fissR, fissG, fissB, 1, 0.9);
          }
        }
      });

      // 2. Massive tree-trunk blackened thighs & clawed stilt feet
      for (const side of [-1, 1]) {
        const legStride = side === -1 ? stride : -stride;
        const swingVelSide = side === -1 ? swingVel : -swingVel;
        const swingFrac = Math.pow(Math.max(0, swingVelSide), 0.75) * walkInt;
        const liftY = swingFrac * 6.0 * S;
        const hipX = bodyX + rightX * (side * 12.2 * S) - sinY * (1.2 * S);
        const hipZ = bodyZ + rightZ * (side * 12.2 * S) - cosY * (1.2 * S);
        const outYaw = bodyYaw + side * 0.08;

        renderer.pushHiSphere(hipX + sinY * (legStride * 4.5 * S), baseY + 21.5 * SY + liftY * 0.3, hipZ + cosY * (legStride * 4.5 * S),
          14.5 * S, 25.0 * SY, 20.5 * S, 0.09, 0.09, 0.11, 1, SKIN, outYaw, -legStride * 0.25, 0);
        renderer.pushSphere(hipX + sinY * (legStride * 6.5 + 3.2) * S, baseY + 11.5 * SY + liftY * 0.8, hipZ + cosY * (legStride * 6.5 + 3.2) * S,
          10.8 * S, 15.0 * SY, 12.8 * S, 0.08, 0.08, 0.10, 1, SKIN, outYaw);
        const footX = hipX + sinY * (legStride * 7.2 + 4.4) * S;
        const footZ = hipZ + cosY * (legStride * 7.2 + 4.4) * S;
        renderer.pushSphere(footX, baseY + 2.4 * SY + liftY, footZ, 12.0 * S, 8.2 * SY, 15.8 * S, 0.08, 0.08, 0.10, 1, SKIN, outYaw);
        for (let toe = -1.5; toe <= 1.5; toe += 1) {
          const tYaw = outYaw + toe * 0.18;
          const tx = footX + Math.sin(tYaw) * (7.2 * S);
          const tz = footZ + Math.cos(tYaw) * (7.2 * S);
          renderer.pushClaw(tx, baseY + 1.4 * SY + liftY * 0.9, tz, tYaw, 1.55, 0, 1.6 * S, 3.8 * S, 1.6 * S, 0.65, 0.62, 0.56, 1, 0);
        }
      }

      // 3. Towering hunched 2016 ShinGoji torso leaning organically forward from massive pelvis into neck
      const upperFwd = (beamBrace * 4.0 - beamGather * 3.2 + sprintInt * 4.5) * S;
      const uOffX = rightX * (walkRoll * 14 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 14 * S) + cosY * upperFwd;

      renderer.pushHiSphere(bodyX - sinY * (3.2 * S), baseY + 22.0 * SY, bodyZ - cosY * (3.2 * S), 21.0 * S, 24.5 * SY, 26.5 * S, 0.09, 0.09, 0.11, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.5);
      renderer.pushHiSphere(bodyX + sinY * (0.6 * S), baseY + 32.5 * SY, bodyZ + cosY * (0.6 * S), 18.8 * S, 25.0 * SY, 24.2 * S, 0.09, 0.09, 0.11, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.7);
      renderer.pushHiSphere(bodyX + sinY * (4.4 * S) + uOffX * 0.6, baseY + 42.5 * SY, bodyZ + cosY * (4.4 * S) + uOffZ * 0.6, 16.5 * S, 22.0 * SY, 21.0 * S, 0.09, 0.09, 0.11, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.9);
      // Glowing rib/chest bio-fissure plates
      for (let r = 0; r < 5; r++) {
        const ft = r / 4;
        const fy = baseY + (22 + ft * 22) * SY;
        const ff = (10.5 + ft * 2.2) * S;
        renderer.pushSphere(bodyX + uOffX * ft + sinY * ff, fy, bodyZ + uOffZ * ft + cosY * ff,
          (9.8 - ft * 2.4) * S, 2.2 * SY, 6.2 * S, fissR, fissG, fissB, 1, fissEm, bodyYaw, walkPitch, walkRoll);
      }

      // Tiny signature vestigial Shin upper arms seated firmly inside upper chest
      for (const side of [-1, 1]) {
        const sx = bodyX + uOffX * 0.6 + rightX * (side * 7.6 * S) + sinY * (7.0 * S);
        const sy = baseY + 41.5 * SY;
        const sz = bodyZ + uOffZ * 0.6 + rightZ * (side * 7.6 * S) + cosY * (7.0 * S);
        renderer.pushSphere(sx, sy, sz, 4.6 * S, 4.6 * S, 5.2 * S, 0.09, 0.09, 0.11, 1, SKIN, bodyYaw);
        renderer.pushSphere(sx + sinY * (3.6 * S), sy - 2.2 * SY, sz + cosY * (3.6 * S), 3.0 * S, 2.8 * S, 6.8 * S, 0.09, 0.09, 0.11, 1, SKIN, bodyYaw);
        renderer.pushClaw(sx + sinY * (6.8 * S), sy - 2.0 * SY, sz + cosY * (6.8 * S), bodyYaw, 1.35, 0, 0.85 * S, 2.6 * S, 0.85 * S, 0.72, 0.68, 0.62, 1, 0);
      }

      // 4. Curved 2016 ShinGoji mountain-range dorsal plates following hunched spine from lower back up the neck (asymmetrical craggy 3-row fins)
      if (!kaiju.dorsalPositions) kaiju.dorsalPositions = [];
      kaiju.dorsalPositions.length = 0;
      const shinSpine = [
        { backZ: -13.8, yOff: 22.0, s: 18.5, pitch: -0.68, side: 0.62 },
        { backZ: -11.4, yOff: 27.5, s: 25.0, pitch: -0.62, side: 0.68 },
        { backZ: -8.6,  yOff: 33.2, s: 28.5, pitch: -0.58, side: 0.70 },
        { backZ: -5.4,  yOff: 39.0, s: 24.0, pitch: -0.56, side: 0.66 },
        { backZ: -2.0,  yOff: 44.5, s: 19.5, pitch: -0.55, side: 0.58 },
        { backZ: 1.4,   yOff: 49.5, s: 14.5, pitch: -0.58, side: 0.50 },
        { backZ: 5.0,   yOff: 54.0, s: 11.2, pitch: -0.64, side: 0 },
        { backZ: 8.6,   yOff: 58.2, s: 8.8,  pitch: -0.70, side: 0 },
        { backZ: 11.8,  yOff: 62.2, s: 6.8,  pitch: -0.76, side: 0 }
      ];
      for (let d = 0; d < shinSpine.length; d++) {
        const sp = shinSpine[d];
        const ft = d / (shinSpine.length - 1);
        const fx = bodyX + uOffX * ft + sinY * (sp.backZ * S);
        const fy = baseY + sp.yOff * SY;
        const fz = bodyZ + uOffZ * ft + cosY * (sp.backZ * S);
        const finS = sp.s * S * (1 + ((d % 3 === 1) ? 0.14 : -0.05));
        kaiju.dorsalPositions.push({ x: fx, y: fy + finS * 0.35, z: fz });
        const finGlow = Math.min(1, Math.max(dorsalAmt, beamRatio > 0.01 ? Math.max(0, Math.min(1, beamRatio * 1.4 - ft * 0.35)) : roarAmt * 0.5));
        const fR = finGlow > 0.1 ? 0.48 : 0.13;
        const fG = finGlow > 0.1 ? 0.05 : 0.10;
        const fB = finGlow > 0.1 ? 0.98 : 0.15;
        renderer.pushTohoFin(fx, fy, fz, bodyYaw + (d % 2 === 0 ? 0.05 : -0.06), sp.pitch + walkPitch, walkRoll * 0.6,
          finS * 0.22, finS, finS * 0.72, fR, fG, fB, 1, finGlow);
        if (sp.side > 0) {
          for (const side of [-1, 1]) {
            const lat = (4.2 + (side > 0 ? 0.4 : 0)) * S;
            const sFin = finS * sp.side * (side > 0 && d % 2 === 0 ? 1.12 : 0.92);
            renderer.pushTohoFin(fx + rightX * (side * lat) + sinY * (1.2 * S), fy - 1.8 * SY, fz + rightZ * (side * lat) + cosY * (1.2 * S),
              bodyYaw + side * 0.14, sp.pitch + 0.06 + walkPitch, -side * 0.34,
              sFin * 0.20, sFin, sFin * 0.65, fR, fG, fB, 1, finGlow * 0.9);
          }
        }
      }

      // 5. Long forward-pitched neck collar + unhinging Shin skull (tilts downward steeply during 10s radiating fire gout)
      const headPitch = -roarAmt * 0.28 - beamGather * 0.24 + beamBrace * 0.04 + shinDownTilt * 0.66 + walkPitch * 0.35;
      const headYaw = bodyYaw;
      let nx = bodyX + uOffX + sinY * (6.2 * S), ny = baseY + 47.0 * SY, nz = bodyZ + uOffZ + cosY * (6.2 * S);
      for (let n = 0; n < 5; n++) {
        const nt = n / 4;
        const nr = (12.2 - nt * 4.4) * S;
        nx += sinY * (2.6 * S); ny += 3.8 * SY; nz += cosY * (2.6 * S);
        renderer.pushHiSphere(nx, ny, nz, nr, 7.2 * SY, nr * 1.08, 0.09, 0.09, 0.11, 1, SKIN, headYaw);
        renderer.pushSphere(nx + sinY * (nr * 0.42), ny, nz + cosY * (nr * 0.42), nr * 0.68, 2.2 * SY, nr * 0.55, fissR, fissG, fissB, 1, fissEm, headYaw);
      }

      const HS = S * 0.76;
      const hpCos = Math.cos(headPitch), hpSin = Math.sin(headPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;
      const headX = nx + hFwdX * (3.5 * HS), headY = ny + 2.8 * HS + hFwdY * (3.5 * HS), headZ = nz + hFwdZ * (3.5 * HS);

      renderer.pushHiSphere(headX, headY, headZ, 9.2 * HS, 7.2 * HS, 14.5 * HS, 0.10, 0.09, 0.11, 1, SKIN, headYaw, headPitch, 0);
      renderer.pushSphere(headX + hFwdX * (8.4 * HS) - hUpX * (0.4 * HS), headY + hFwdY * (8.4 * HS) - hUpY * (0.4 * HS), headZ + hFwdZ * (8.4 * HS) - hUpZ * (0.4 * HS),
        6.4 * HS, 4.4 * HS, 10.2 * HS, 0.10, 0.09, 0.11, 1, SKIN, headYaw, headPitch, 0);

      // Eerie small silver-white staring eyes with tiny pinprick pupils
      for (const side of [-1, 1]) {
        renderer.pushSphere(headX + hFwdX * (6.2 * HS) + rightX * (side * 3.5 * HS) + hUpX * (1.8 * HS),
          headY + hFwdY * (6.2 * HS) + hUpY * (1.8 * HS),
          headZ + hFwdZ * (6.2 * HS) + rightZ * (side * 3.5 * HS) + hUpZ * (1.8 * HS),
          1.45 * HS, 1.35 * HS, 1.45 * HS, 0.92, 0.92, 0.88, 1, 0.4, headYaw, headPitch, 0);
        renderer.pushSphere(headX + hFwdX * (7.0 * HS) + rightX * (side * 3.5 * HS) + hUpX * (1.8 * HS),
          headY + hFwdY * (7.0 * HS) + hUpY * (1.8 * HS),
          headZ + hFwdZ * (7.0 * HS) + rightZ * (side * 3.5 * HS) + hUpZ * (1.8 * HS),
          0.55 * HS, 0.55 * HS, 0.55 * HS, 0.04, 0.04, 0.05, 1, 0, headYaw, headPitch, 0);
      }

      // Dramatic splitting & unhinging lower jaw: left/right mandible halves hinge wide apart on Breath!
      const jawOpen = Math.max(0.26, beamRatio * 1.48, roarAmt * 1.35, beamBrace * 1.42);
      const splitRaw = beamFiring ? 1.0 : Math.max(0, (beamRatio - 0.32) / 0.68);
      const jawSplit = splitRaw * splitRaw * (3 - 2 * splitRaw);
      const jawDrop = jawOpen * 6.8 * HS;
      const jawPitch = headPitch + jawOpen * 0.56;
      const jawUp = -2.2 * HS - jawDrop * 0.58;

      for (const side of [-1, 1]) {
        const halfYaw = headYaw - side * (0.04 + jawSplit * 0.42);
        const hSin = Math.sin(halfYaw), hCos = Math.cos(halfYaw);
        const latShift = side * (1.2 + jawSplit * 3.8) * HS;
        const jx = headX + hFwdX * (2.6 * HS) + rightX * (side * 1.4 * HS + latShift * 0.35) + hUpX * jawUp;
        const jy = headY + hFwdY * (2.6 * HS) + hUpY * jawUp;
        const jz = headZ + hFwdZ * (2.6 * HS) + rightZ * (side * 1.4 * HS + latShift * 0.35) + hUpZ * jawUp;
        renderer.pushSphere(
          jx + hSin * (4.2 * HS), jy, jz + hCos * (4.2 * HS),
          (3.4 + jawSplit * 0.4) * HS, 2.5 * HS, 12.6 * HS,
          0.11, 0.09, 0.11, 1, SKIN, halfYaw, jawPitch, side * jawSplit * 0.34
        );
        // Jagged needle fangs along each split mandible rim
        for (let f = 0; f < 3; f++) {
          const d = (2.8 + f * 2.8) * HS;
          renderer.pushClaw(
            jx + hSin * d, jy + 1.4 * HS, jz + hCos * d,
            halfYaw, jawPitch * 0.4, side * jawSplit * 0.34,
            0.65 * HS, 1.85 * HS, 0.65 * HS, 0.88, 0.86, 0.78, 1, 0
          );
        }
      }

      // Glowing deep-violet (or blazing fire-orange during downward fire gout) throat exposed inside split jaw
      const mawR = stageFireBias ? 1.0 : fissR;
      const mawG = stageFireBias ? 0.42 : fissG;
      const mawB = stageFireBias ? 0.08 : fissB;
      renderer.pushSphere(headX + hFwdX * (5.2 * HS) + hUpX * (jawUp * 0.52), headY + hFwdY * (5.2 * HS) + hUpY * (jawUp * 0.52), headZ + hFwdZ * (5.2 * HS) + hUpZ * (jawUp * 0.52),
        (3.4 + jawSplit * 2.6) * HS, (2.2 + jawSplit * 1.2) * HS, 6.8 * HS, mawR, mawG, mawB, 1, Math.max(fissEm, stageFireBias), headYaw, jawPitch, 0);

      // Anchor Photon Laser inside mouth
      if (kaiju.mouthPos) {
        const mf = 7.4 * HS, mu = -1.2 * HS - jawDrop * 0.25;
        kaiju.mouthPos.x = headX + hFwdX * mf + hUpX * mu;
        kaiju.mouthPos.y = headY + hFwdY * mf + hUpY * mu;
        kaiju.mouthPos.z = headZ + hFwdZ * mf + hUpZ * mu;
      }
    }
  });
})();
