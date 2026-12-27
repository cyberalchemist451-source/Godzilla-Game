window.Kaiju3D = window.Kaiju3D || {};

/**
 * SpaceGodzilla — Towering cosmic crystal titan with colossal glowing cyan-white
 * shoulder crystal spires, golden crescent crown horn, Spacebar wingless telekinetic
 * levitation with anti-gravity halo beneath feet, and Corona Beam.
 */
(function () {
  const S = 1.92;
  const V = 1.24;
  const SY = S * V;
  const SKIN = -1.0;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'spacegodzilla',
    name: 'SpaceGodzilla',
    title: 'Cosmic Crystal Destroyer',
    description: 'Wingless crystalline colossus capable of Spacebar telekinetic levitation, Corona Beam arcs, and Photon Gravity Quakes.',
    capabilities: {
      canFly: true,
      levitates: true,
      maxAltitude: 215,
      cruiseAltitude: 155,
      ascendSpeed: 132,
      flySpeedMultiplier: 1.48
    },
    stats: {
      speed: 59,
      sprintSpeedMultiplier: 1.75,
      sprintCadenceMultiplier: 1.50,
      sprintStompDpsMultiplier: 3.3,
      ramImpactDamage: 190,
      ramImpactCooldown: 0.34,
      ramShake: 6.5,
      walkCadence: Math.PI,
      radius: 58,
      height: 174,
      mouthHeight: 130,
      sweepHeight: 42,
      meleeHeight: 88,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 112,
      footstepShake: 4.2,
      footstepShakeDuration: 0.24,
      tailSegments: 16,
      tailSegmentLength: 15.0,
      tailBaseY: 40,
      cameraDistanceY: 465,
      cameraDistanceZ: 410,
      cameraTargetY: 58
    },
    theme: {
      primaryColor: '#1e3a5f',
      accentColor: '#38bdf8'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'auroraCorona',
        beamAudioStyle: 'lightning',
        beamCount: 1,
        key: 'B',
        id: 'corona-beam',
        name: 'Corona Beam',
        description: 'Focus cosmic shoulder-crystal energy into an undulating, shimmering Aurora Borealis Corona Beam from his jaws.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.65,
        fireDuration: 2.55,
        range: 860,
        beamRadius: 24,
        dps: 350,
        coreRgb: [0.92, 1.0, 0.96],
        glowRgb: [0.20, 0.94, 0.72]
      },
      sweep: {
        kind: 'crystalEruption',
        key: 'T',
        id: 'crystal-fortress-eruption',
        name: 'Crystal Eruption',
        description: 'Jut towering cosmic crystal spires out of the ground around SpaceGodzilla in a devastating 360° radius.',
        cooldown: 2.8,
        energyCost: 22,
        duration: 2.60,
        range: 335,
        verticalReach: 240,
        damage: 195,
        shake: 11.5,
        glowRgb: [0.46, 0.90, 1.0]
      },
      special: {
        kind: 'crystalMonolith',
        key: 'F',
        id: 'crystal-monolith-seed',
        name: 'Crystal Monolith',
        description: 'Jut a towering crystal monolith from the earth at the cursor, growing 1.5x over 60 seconds while crushing obstacles.',
        cooldown: 2.2,
        energyCost: 18,
        range: 780,
        spawnRadius: 72,
        spawnDamage: 240,
        growthDuration: 60.0,
        maxScale: 1.5,
        baseHeight: 155,
        baseWidth: 52,
        baseRadius: 32,
        maxHp: 380,
        shake: 9.5
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'crystal-talon-crush',
        name: 'Crystal Claw Smash',
        description: 'Alternate devastating cosmic-powered claw slams at close targets.',
        cooldown: 0.74,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.35,
        arcRadians: 1.42,
        range: 198,
        verticalReach: 135,
        damage: 170,
        lungeSpeed: 100,
        clawMarks: 3,
        shake: 6.5,
        glowRgb: [0.38, 0.88, 1.0]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'cosmic-resonance',
        name: 'Crystal Resonance',
        description: 'Ignite the massive shoulder crystal monoliths and unleash a cosmic SpaceGodzilla roar.',
        cooldown: 2.7,
        energyCost: 0,
        animDuration: 2.15,
        shake: 5.2
      }
    },

    render3D(renderer, kaiju, time) {
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const crystalBurstAmt = kaiju.activeCrystalEruption
        ? Math.sin(Math.min(1, kaiju.activeCrystalEruption.elapsed / 0.65) * Math.PI)
        : 0;
      const crystalGlow = Math.min(1, 0.38 + beamRatio * 0.62 + roarAmt * 0.48 + crystalBurstAmt * 0.60 + (kaiju.isAirborne() ? 0.22 : 0));
      const pushCry = renderer.pushCrystal ? renderer.pushCrystal.bind(renderer) : renderer.pushWedge.bind(renderer);

      const flyBlend = Math.min(1, kaiju.y / 38);
      const grounded = 1 - flyBlend;
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded;
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - roarAmt - Math.min(1, beamRatio * 1.5) - (kaiju.clawTimer > 0 ? 0.85 : 0));
      const breathIn = (Math.sin(time * 1.62) * 0.5 + 0.5) * idleBlend;
      const breathRise = breathIn * 1.35 * SY;
      const chestExpand = 1 + breathIn * 0.046;

      const hoverBob = flyBlend * Math.sin(time * 2.8) * 3.8 * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt) * S + hoverBob;
      const lateralSway = -stride * 4.2 * S;
      const walkRoll = stride * 0.048 + kaiju.roll;
      const walkPitch = 0.02 * walkInt + sprintInt * 0.14 - flyBlend * 0.06 - breathIn * 0.024;
      let clawProg = 0;
      let swatTorsoYaw = 0;
      if (kaiju.clawTimer > 0) {
        clawProg = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.44)));
        const activeSide = kaiju.clawSide || 1;
        if (clawProg < 0.34) {
          const k = Math.sin((clawProg / 0.34) * Math.PI * 0.5);
          swatTorsoYaw = activeSide * 0.14 * k;
        } else if (clawProg < 0.66) {
          const k = Math.sin(((clawProg - 0.34) / 0.32) * Math.PI * 0.5);
          swatTorsoYaw = activeSide * (0.14 - 0.34 * k);
        } else {
          const k = (clawProg - 0.66) / 0.34;
          const ease = k * k * (3 - 2 * k);
          swatTorsoYaw = activeSide * -0.20 * (1 - ease);
        }
      }
      const bodyYaw = kaiju.yaw - stride * 0.06 + swatTorsoYaw;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      // Ground shadow & wingless telekinetic levitation aura beneath SpaceGodzilla
      const shadowScale = Math.max(0.42, 1 - kaiju.y / 380);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 58 * S * shadowScale, 0.3, 58 * S * shadowScale, 0.03, 0.05, 0.10, 0.46 * shadowScale, 0);
      if (flyBlend > 0.04) {
        const pushGlowCyl = renderer.pushGlowCylinder ? renderer.pushGlowCylinder.bind(renderer) : renderer.pushCylinder.bind(renderer);
        const pulse = 1 + Math.sin(time * 5.2) * 0.10;
        pushGlowCyl(bodyX, baseY - 2 * S, bodyZ, 0, 0, 0, 44 * S * pulse, 2.2, 44 * S * pulse, 0.28, 0.86, 1.0, 0.34 * flyBlend, 2.0);
        pushGlowCyl(bodyX, baseY - 8 * S, bodyZ, 0, 0, 0, 28 * S * pulse, 2.0, 28 * S * pulse, 0.82, 0.32, 1.0, 0.40 * flyBlend, 2.0);
        for (let orb = 0; orb < 4; orb++) {
          const oa = time * 2.4 + (orb * Math.PI) * 0.5;
          pushCry(bodyX + Math.cos(oa) * (42 * S), baseY + Math.sin(time * 3 + orb) * 6 * S, bodyZ + Math.sin(oa) * (42 * S),
            oa, 0.14, 0, 5.2 * S, 13.5 * S, 5.2 * S, 0.58, 0.94, 1.0, flyBlend * 0.95, 0.95);
        }
      }

      // 1. Heavy armored dark cosmic indigo tail bridged cleanly from pelvis
      const Wings = window.Kaiju3D.Wings;
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (8.5 * S),
        anchorY: baseY + 24.0 * SY,
        anchorZ: bodyZ - cosY * (8.5 * S),
        heaveY: verticalHeave,
        baseR: 9.0 * S,
        tipR: 2.8 * S,
        r: 0.12, g: 0.18, b: 0.28,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i % 2 === 1 && i < len - 2) {
            const h = (11.5 - t * 4.5) * S;
            pushCry(nx, ny + rad * 0.45, nz, sYaw, -0.48, 0, 3.2 * S, h, 4.4 * S,
              0.80, 0.94, 1.0, 1, crystalGlow * 0.85);
          }
          if (i === len - 1) {
            for (const cSide of [-1, 0, 1]) {
              pushCry(nx, ny + 1.0 * S, nz, sYaw + Math.PI + cSide * 0.34, -0.84, cSide * 0.26,
                (cSide === 0 ? 5.6 : 3.8) * S, (cSide === 0 ? 17.0 : 12.0) * S, 5.4 * S, 0.84, 0.95, 1.0, 1, crystalGlow);
            }
          }
        }
      });

      // 2. Massive Heisei thighs, shins & clawed feet (poised quietly when levitating!)
      for (const side of [-1, 1]) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S + flyBlend * 4.5 * S;
        const hipX = bodyX + rightX * (side * 12.0 * S);
        const hipZ = bodyZ + rightZ * (side * 12.0 * S);
        const outYaw = bodyYaw + side * 0.08;
        const thighX = hipX + sinY * (lStride * 4.2 * S), thighY = baseY + 21.5 * SY + liftY * 0.3, thighZ = hipZ + cosY * (lStride * 4.2 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 14.5 * S, 24.5 * SY, 20.5 * S, 0.12, 0.19, 0.28, 1, SKIN, outYaw, -lStride * 0.24 + flyBlend * 0.18, 0);
        const footX = hipX + sinY * (lStride * 7.2 * S + 4.2 * S), footY = baseY + 3.0 * SY + liftY, footZ = hipZ + cosY * (lStride * 7.2 * S + 4.2 * S);
        renderer.pushHiSphere((thighX + footX) * 0.5, (thighY + footY) * 0.5 - 1.0 * SY, (thighZ + footZ) * 0.5,
          11.2 * S, 15.0 * SY, 13.0 * S, 0.12, 0.19, 0.28, 1, SKIN, outYaw);
        renderer.pushSphere(footX, footY, footZ, 12.6 * S, 8.6 * SY, 16.4 * S, 0.11, 0.17, 0.25, 1, SKIN, outYaw);
        for (let toe = -1.5; toe <= 1.5; toe++) {
          const tYaw = outYaw + toe * 0.20;
          renderer.pushClaw(footX + Math.sin(tYaw) * (6.2 * S), footY - 1.4 * SY, footZ + Math.cos(tYaw) * (6.2 * S),
            tYaw, 1.55, 0, 1.7 * S, 4.0 * S, 1.7 * S, 0.78, 0.86, 0.92, 1, 0);
        }
      }

      // 3. Broad deep-blue Heisei torso curving forward into chest & dark reddish-purple abdominal scutes
      const upperFwd = (sprintInt * 4.0 + breathIn * 0.45) * S;
      const uOffX = rightX * (walkRoll * 12 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 12 * S) + cosY * upperFwd;
      renderer.pushHiSphere(bodyX - sinY * (3.2 * S), baseY + 22.0 * SY, bodyZ - cosY * (3.2 * S), 22.5 * S, 24.5 * SY, 27.5 * S, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.6);
      renderer.pushHiSphere(bodyX + uOffX * 0.6 + sinY * (0.2 * S), baseY + 32.5 * SY + breathRise * 0.45, bodyZ + uOffZ * 0.6 + cosY * (0.2 * S), 22.8 * S * (1 + breathIn * 0.028), 22.5 * SY, 25.5 * S * (1 + breathIn * 0.034), 0.11, 0.17, 0.28, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.75);
      renderer.pushHiSphere(bodyX + uOffX + sinY * (3.0 * S), baseY + 41.5 * SY + breathRise, bodyZ + uOffZ + cosY * (3.0 * S), 21.5 * S * chestExpand, 21.0 * SY * (1 + breathIn * 0.025), 23.5 * S * chestExpand, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.9);
      for (let st = 0; st < 5; st++) {
        const ft = st / 4;
        renderer.pushSphere(bodyX + uOffX * ft + sinY * ((11.2 + ft * 2.4 + breathIn * Math.sin(ft * Math.PI * 0.85) * 0.9) * S), baseY + (19 + ft * 23) * SY + breathRise * ft, bodyZ + uOffZ * ft + cosY * ((11.2 + ft * 2.4 + breathIn * Math.sin(ft * Math.PI * 0.85) * 0.9) * S),
          (11.6 - ft * 1.8) * S * (1 + breathIn * 0.03 * ft), 5.2 * SY, 8.2 * S, 0.34, 0.12, 0.22, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      // 4. SIGNATURE 1994 MOVIE-PROPORTIONED SINGLE-POINT SHOULDER CRYSTALS (compact spires peaking near crown level)
      const pushGlowCyl = renderer.pushGlowCylinder ? renderer.pushGlowCylinder.bind(renderer) : renderer.pushCylinder.bind(renderer);
      for (const side of [-1, 1]) {
        const cx = bodyX + uOffX + rightX * (side * (12.2 + breathIn * 0.35) * S) + sinY * (0.4 * S);
        const cy = baseY + 40.0 * SY + breathRise;
        const cz = bodyZ + uOffZ + rightZ * (side * 12.2 * S) + cosY * (0.4 * S);
        // Dark organic shoulder base + compact rocky crystalline socket rim
        renderer.pushHiSphere(cx, cy + 0.6 * SY, cz, 10.6 * S, 9.4 * SY, 11.0 * S, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw);
        renderer.pushHiSphere(cx + rightX * (side * 0.8 * S), cy + 3.2 * SY, cz + rightZ * (side * 0.8 * S), 7.2 * S, 4.0 * SY, 7.6 * S, 0.18, 0.28, 0.42, 1, SKIN, bodyYaw, -0.12, -side * 0.42);
        // Compact 1994 faceted shoulder crystal rising roughly to crown/head-top height
        const mx = cx + rightX * (side * 0.8 * S);
        const my = cy + 2.0 * SY;
        const mz = cz + rightZ * (side * 0.8 * S);
        const mYaw = bodyYaw + side * 0.08;
        const mPitch = -0.12;
        const mRoll = -side * 0.42;
        pushCry(mx, my, mz, mYaw, mPitch, mRoll,
          8.6 * S, 17.5 * SY, 9.2 * S, 0.80, 0.95, 1.0, 1, crystalGlow);
        // Compact basal mineral collar spurs hugging lower root
        pushCry(mx + sinY * (2.2 * S), my + 0.4 * SY, mz + cosY * (2.2 * S),
          mYaw + side * 0.34, -0.06, -side * 0.30, 4.0 * S, 6.8 * SY, 4.4 * S, 0.60, 0.88, 1.0, 1, crystalGlow * 0.86);
        pushCry(mx - sinY * (2.2 * S) + rightX * (side * 1.1 * S), my + 0.2 * SY, mz - cosY * (2.2 * S) + rightZ * (side * 1.1 * S),
          mYaw - side * 0.38, -0.20, -side * 0.56, 3.8 * S, 6.2 * SY, 4.2 * S, 0.64, 0.90, 1.0, 1, crystalGlow * 0.88);
        // Internal translucent luminosity shaft scaled neatly inside the monolith
        pushGlowCyl(
          mx + rightX * (-Math.sin(mRoll) * 6.8 * SY), my + Math.cos(mRoll) * 6.8 * SY, mz + rightZ * (-Math.sin(mRoll) * 6.8 * SY),
          mYaw, mPitch, mRoll, 2.5 * S, 9.6 * SY, 2.5 * S, 0.45, 0.94, 1.0, 0.36 + beamRatio * 0.35, 2.2
        );
      }

      // 5. CURVED 1994 CRYSTALLINE DORSAL RIDGE hugging spine curve with crisp glassy facets
      const sgSpine = [
        { backZ: -14.2, yOff: 22.0, h: 12.8, w: 5.4, pitch: -0.74, sideScale: 0.56 },
        { backZ: -11.6, yOff: 27.5, h: 17.0, w: 6.0, pitch: -0.68, sideScale: 0.62 },
        { backZ: -8.8,  yOff: 33.2, h: 21.0, w: 6.6, pitch: -0.62, sideScale: 0.64 },
        { backZ: -5.8,  yOff: 39.0, h: 22.5, w: 6.8, pitch: -0.58, sideScale: 0.62 },
        { backZ: -2.6,  yOff: 44.2, h: 18.0, w: 5.8, pitch: -0.56, sideScale: 0.56 },
        { backZ: 0.6,   yOff: 48.6, h: 13.5, w: 4.8, pitch: -0.58, sideScale: 0.48 },
        { backZ: 3.4,   yOff: 52.8, h: 9.6,  w: 4.0, pitch: -0.64, sideScale: 0 },
        { backZ: 5.8,   yOff: 56.5, h: 7.0,  w: 3.2, pitch: -0.70, sideScale: 0 }
      ];
      for (let d = 0; d < sgSpine.length; d++) {
        const sp = sgSpine[d];
        const dt = d / (sgSpine.length - 1);
        const bx = bodyX + uOffX * dt + sinY * (sp.backZ * S);
        const by = baseY + sp.yOff * SY;
        const bz = bodyZ + uOffZ * dt + cosY * (sp.backZ * S);
        pushCry(bx, by, bz, bodyYaw, sp.pitch + walkPitch, walkRoll * 0.6,
          sp.w * S, sp.h * SY, sp.w * 1.48 * S, 0.82, 0.95, 1.0, 1, crystalGlow * 0.94);
        if (sp.sideScale > 0) {
          for (const side of [-1, 1]) {
            pushCry(
              bx + rightX * (side * 4.4 * S) + sinY * (1.2 * S), by - 1.5 * SY, bz + rightZ * (side * 4.4 * S) + cosY * (1.2 * S),
              bodyYaw + side * 0.14, sp.pitch + 0.08 + walkPitch, -side * 0.42,
              sp.w * 0.78 * S, sp.h * sp.sideScale * SY, sp.w * 1.10 * S,
              0.58, 0.88, 1.0, 1, crystalGlow * 0.84
            );
          }
        }
      }

      // 6. Rigid-bone articulated clawed arms (sweeping shoulder-to-elbow clawing swat across body)
      const upperLen = 9.2 * S;
      const foreLen = 10.6 * S;
      const dirVec = (dYaw, elev) => {
        const ce = Math.cos(elev);
        return {
          x: Math.sin(dYaw) * ce,
          y: Math.sin(elev),
          z: Math.cos(dYaw) * ce
        };
      };
      for (const side of [-1, 1]) {
        const swing = -side * stride * 0.18 * walkInt;
        let upYaw = bodyYaw + side * 0.36;
        let upElev = -0.68 + swing * 0.35 + roarAmt * 0.24;
        let foYaw = bodyYaw + side * 0.16;
        let foElev = 0.06 + swing * 0.28 + roarAmt * 0.20;
        let clawSpread = 0.14;

        if (kaiju.clawTimer > 0 && kaiju.clawSide === side) {
          if (clawProg < 0.34) {
            const k = Math.sin((clawProg / 0.34) * Math.PI * 0.5);
            upYaw = bodyYaw + side * (0.36 + 0.52 * k);
            upElev = -0.68 + 0.94 * k;
            foYaw = bodyYaw + side * (0.16 + 0.44 * k);
            foElev = 0.06 + 0.38 * k;
            clawSpread = 0.14 + 0.06 * k;
          } else if (clawProg < 0.66) {
            const k = Math.sin(((clawProg - 0.34) / 0.32) * Math.PI * 0.5);
            upYaw = bodyYaw + side * (0.88 - 1.38 * k);
            upElev = 0.26 - 0.72 * k;
            foYaw = bodyYaw + side * (0.60 - 1.24 * k);
            foElev = 0.44 - 0.66 * k;
            clawSpread = 0.20;
          } else {
            const t = (clawProg - 0.66) / 0.34;
            const k = t * t * (3 - 2 * t);
            upYaw = bodyYaw + side * (-0.50 + 0.86 * k);
            upElev = -0.46 - 0.22 * k;
            foYaw = bodyYaw + side * (-0.64 + 0.80 * k);
            foElev = -0.22 + 0.28 * k;
            clawSpread = 0.20 - 0.06 * k;
          }
        } else if (kaiju.clawTimer > 0 && kaiju.clawSide !== side) {
          const brace = Math.sin(clawProg * Math.PI);
          upYaw += side * 0.18 * brace;
          upElev -= 0.14 * brace;
        }

        const uDir = dirVec(upYaw, upElev);
        const fDir = dirVec(foYaw, foElev);
        const sx = bodyX + uOffX + rightX * (side * 11.2 * S) + sinY * (4.0 * S);
        const sy = baseY + 37.5 * SY + breathRise * 0.85;
        const sz = bodyZ + uOffZ + rightZ * (side * 11.2 * S) + cosY * (4.0 * S);
        renderer.pushHiSphere(sx, sy, sz, 9.0 * S, 9.0 * SY, 9.4 * S, 0.12, 0.19, 0.28, 1, SKIN, bodyYaw);

        const ex = sx + uDir.x * upperLen;
        const ey = sy + uDir.y * upperLen * V * 0.78;
        const ez = sz + uDir.z * upperLen;
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.8 * S, 0.12, 0.19, 0.28, SKIN);
        renderer.pushSphere(ex, ey, ez, 7.6 * S, 7.4 * SY, 7.6 * S, 0.12, 0.19, 0.28, 1, SKIN, foYaw);

        const hx = ex + fDir.x * foreLen;
        const hy = ey + fDir.y * foreLen * V * 0.78;
        const hz = ez + fDir.z * foreLen;
        Wings.drawBone(renderer, ex, ey, ez, hx, hy, hz, 3.4 * S, 0.12, 0.19, 0.28, SKIN);
        renderer.pushSphere(hx, hy, hz, 5.4 * S, 5.0 * SY, 5.8 * S, 0.12, 0.19, 0.28, 1, SKIN, foYaw);
        for (let c = -1; c <= 1; c++) {
          const cYaw = foYaw + c * clawSpread;
          renderer.pushClaw(
            hx + Math.sin(cYaw) * (2.2 * S) + Math.cos(foYaw) * (c * 1.4 * S),
            hy,
            hz + Math.cos(cYaw) * (2.2 * S) - Math.sin(foYaw) * (c * 1.4 * S),
            cYaw, 1.48 - foElev * 0.55, 0,
            1.2 * S, 4.4 * S, 1.2 * S, 0.88, 0.92, 0.96, 1, 0
          );
        }
      }

      // 7. Heisei dragon skull pitched cleanly forward at top of neck with swept-back golden star crest
      const hPitch = -roarAmt * 0.32 + walkPitch * 0.25 - breathIn * 0.04;
      const nx = bodyX + uOffX + sinY * (7.2 * S), ny = baseY + 51.5 * SY + breathRise, nz = bodyZ + uOffZ + cosY * (7.2 * S);
      renderer.pushHiSphere(nx, ny, nz, 12.6 * S, 11.2 * SY, 13.0 * S, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw);
      const HS = S * 0.80;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;
      const headX = nx + hFwdX * (4.2 * HS), headY = ny + 5.8 * HS, headZ = nz + hFwdZ * (4.2 * HS);

      renderer.pushHiSphere(headX, headY, headZ, 10.2 * HS, 7.6 * HS, 14.5 * HS, 0.12, 0.18, 0.29, 1, SKIN, bodyYaw, hPitch, 0);
      renderer.pushSphere(headX + hFwdX * (8.0 * HS), headY + hFwdY * (8.0 * HS), headZ + hFwdZ * (8.0 * HS),
        6.8 * HS, 4.8 * HS, 9.8 * HS, 0.12, 0.18, 0.29, 1, SKIN, bodyYaw, hPitch, 0);

      // Iconic 1994 Back-Pointing Golden-Yellow Star Crest anchored at brow ridge and swept sharply backward over skull
      const crownEm = Math.min(1, 0.62 + crystalGlow * 0.35);
      const browX = headX + hFwdX * (3.8 * HS) + hUpX * (2.4 * HS);
      const browY = headY + hFwdY * (3.8 * HS) + hUpY * (2.4 * HS);
      const browZ = headZ + hFwdZ * (3.8 * HS) + hUpZ * (2.4 * HS);
      // Tapered warm orange-gold star apex anchored neatly onto forehead bridge
      renderer.pushWedge(browX, browY - 0.3 * HS, browZ, bodyYaw, hPitch + 1.28, 0,
        3.8 * HS, 5.2 * HS, 2.2 * HS, 0.98, 0.64, 0.08, 1, crownEm * 0.9);
      const starBlades = [
        { dYaw: 0,     pitch: -1.02, w: 2.8, h: 12.2, d: 3.4, col: [1.0, 0.86, 0.14] }, // central backpointing spine
        { dYaw: -0.30, pitch: -0.88, w: 2.2, h: 15.8, d: 3.6, col: [1.0, 0.88, 0.16] }, // long swept-back upper-left star horn
        { dYaw: 0.30,  pitch: -0.88, w: 2.2, h: 15.8, d: 3.6, col: [1.0, 0.88, 0.16] }, // long swept-back upper-right star horn
        { dYaw: -0.52, pitch: -1.16, w: 1.8, h: 9.8,  d: 2.8, col: [1.0, 0.68, 0.10] }, // lower back-swept left star spur
        { dYaw: 0.52,  pitch: -1.16, w: 1.8, h: 9.8,  d: 2.8, col: [1.0, 0.68, 0.10] }  // lower back-swept right star spur
      ];
      for (const sb of starBlades) {
        renderer.pushWedge(
          browX, browY, browZ,
          bodyYaw + sb.dYaw, hPitch + sb.pitch, 0,
          sb.w * HS, sb.h * HS, sb.d * HS,
          sb.col[0], sb.col[1], sb.col[2], 1, crownEm
        );
      }

      // Piercing fiery orange eyes, sharp Biollante-style jaw tusks & pointed Heisei skull ears
      for (const side of [-1, 1]) {
        renderer.pushSphere(headX + hFwdX * (6.2 * HS) + rightX * (side * 3.1 * HS) + hUpX * (1.5 * HS),
          headY + hFwdY * (6.2 * HS) + hUpY * (1.5 * HS),
          headZ + hFwdZ * (6.2 * HS) + rightZ * (side * 3.1 * HS) + hUpZ * (1.5 * HS),
          1.5 * HS, 1.05 * HS, 1.6 * HS, 1.0, 0.36, 0.08, 1, 0.88, bodyYaw, hPitch, 0);
        renderer.pushClaw(headX + hFwdX * (7.2 * HS) + rightX * (side * 3.4 * HS) - hUpX * (1.8 * HS),
          headY + hFwdY * (7.2 * HS) - hUpY * (1.8 * HS),
          headZ + hFwdZ * (7.2 * HS) + rightZ * (side * 3.4 * HS) - hUpZ * (1.8 * HS),
          bodyYaw + side * 0.18, 0.25 + hPitch, -side * 0.22, 0.9 * HS, 3.2 * HS, 0.9 * HS, 0.92, 0.90, 0.82, 1, 0);
        renderer.pushWedge(headX - hFwdX * (4.2 * HS) + rightX * (side * 4.2 * HS) + hUpX * (2.6 * HS),
          headY - hFwdY * (4.2 * HS) + hUpY * (2.6 * HS),
          headZ - hFwdZ * (4.2 * HS) + rightZ * (side * 4.2 * HS) + hUpZ * (2.6 * HS),
          bodyYaw, hPitch - 0.35, -side * 0.32, 1.4 * HS, 4.0 * HS, 2.0 * HS, 0.12, 0.18, 0.29, 1, SKIN);
      }
      const jawOpen = Math.max(0.24, beamRatio * 1.10, roarAmt * 1.05);
      renderer.pushSphere(headX + hFwdX * (5.8 * HS), headY - (2.4 + jawOpen * 2.8) * HS, headZ + hFwdZ * (5.8 * HS),
        6.2 * HS, 2.8 * HS, 12.6 * HS, 0.12, 0.18, 0.27, 1, SKIN, bodyYaw, hPitch + jawOpen * 0.45, 0);

      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = headX + hFwdX * (7.8 * HS);
        kaiju.mouthPos.y = headY - 1.5 * HS + hFwdY * (7.8 * HS);
        kaiju.mouthPos.z = headZ + hFwdZ * (7.8 * HS);
      }
    }
  });
})();
