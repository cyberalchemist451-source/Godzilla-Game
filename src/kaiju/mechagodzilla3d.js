window.Kaiju3D = window.Kaiju3D || {};

/**
 * Mechagodzilla — MFS-3 Type-3 Kiryu (2002/2003)
 * Sleek, contoured silver-titanium anti-Kaiju cyborg built over the 1954 Godzilla skeleton.
 * Eliminates boxy brick volumes in favor of sculpted anatomical armor plating, gunmetal
 * hydraulic endoskeleton, cobalt-navy MFS-3 shoulder weapons backpack & forearm Twin Masers,
 * swept chrome dorsal blades, golden cybernetic eyes with crimson tear-tracks, and a
 * 3-petal hinged Absolute Zero / Chest Plasma Cannon.
 */
(function () {
  const S = 1.88;
  const V = 1.24;
  const SY = S * V;
  const SIDE_PAIR = [-1, 1];

  const TITANIUM = [0.73, 0.77, 0.83];
  const CHROME   = [0.86, 0.90, 0.95];
  const GUNMETAL = [0.22, 0.25, 0.31];
  const JOINT    = [0.14, 0.17, 0.22];
  const KIRYU_BL = [0.16, 0.28, 0.54]; // Iconic MFS-3 Type-3 cobalt-navy unit armor
  const CRIMSON  = [0.88, 0.14, 0.18]; // Iconic crimson cybernetic tear-tracks beneath eyes

  // Pre-allocated Kiryu dorsal blade layout (3-row metallic Godzilla spine array)
  const KIRYU_SPINE = [
    { backZ: -12.8, yOff: 24.5, size: 15.5, side: 0.52 },
    { backZ: -11.4, yOff: 30.0, size: 21.0, side: 0.58 },
    { backZ: -9.8,  yOff: 35.8, size: 24.5, side: 0.62 },
    { backZ: -7.8,  yOff: 41.4, size: 21.5, side: 0.58 },
    { backZ: -5.4,  yOff: 46.5, size: 17.0, side: 0.50 },
    { backZ: -2.2,  yOff: 51.0, size: 12.8, side: 0 },
    { backZ:  1.0,  yOff: 55.2, size: 9.6,  side: 0 }
  ];

  window.Kaiju3D.KaijuRegistry.register({
    id: 'mechagodzilla',
    name: 'Mechagodzilla',
    title: 'Type-3 Kiryu Cybernetic Titan',
    description: 'Sleek MFS-3 Kiryu silver-titanium cyborg with Spacebar Jetpack Flight, a 3-petal Chest Plasma / Absolute Zero Cannon, Cobalt Shoulder Missile Pods, Forearm Twin Masers, and Retractable Wrist Blades.',
    capabilities: {
      canFly: true,
      jetpack: true,
      maxAltitude: 235,
      cruiseAltitude: 155,
      ascendSpeed: 155,
      flySpeedMultiplier: 1.72
    },
    stats: {
      speed: 64,
      sprintSpeedMultiplier: 1.82,
      sprintCadenceMultiplier: 1.55,
      sprintStompDpsMultiplier: 3.3,
      ramImpactDamage: 195,
      ramImpactCooldown: 0.34,
      ramShake: 6.8,
      walkCadence: Math.PI,
      radius: 56,
      height: 168,
      mouthHeight: 112,
      sweepHeight: 68,
      meleeHeight: 88,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 115,
      footstepShake: 4.4,
      footstepShakeDuration: 0.24,
      tailSegments: 14,
      tailSegmentLength: 14.5,
      tailBaseY: 38,
      cameraDistanceY: 445,
      cameraDistanceZ: 395,
      cameraTargetY: 56
    },
    theme: {
      primaryColor: '#475569',
      accentColor: '#38bdf8'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'laser',
        beamAudioStyle: 'mechaLaser',
        beamCount: 1,
        key: 'B',
        id: 'plasma-mega-buster',
        name: 'Chest Plasma Cannon',
        description: 'Open Kiryu’s 3-petal armored chest hatches and fire a devastating Plasma / Absolute Zero beam.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 1.0,
        fireDuration: 2.50,
        range: 860,
        beamRadius: 21,
        dps: 345,
        coreRgb: [1.0, 0.98, 0.88],
        glowRgb: [1.0, 0.56, 0.14]
      },
      sweep: {
        kind: 'weaponsSalvo',
        key: 'T',
        id: 'all-weapons-salvo',
        name: 'All-Weapons Salvo',
        description: 'Fire twin optic lasers, Kiryu cobalt shoulder-pod missile volleys, and Twin Wrist Maser bursts simultaneously.',
        cooldown: 2.6,
        energyCost: 22,
        duration: 0.95,
        range: 420,
        verticalReach: 220,
        damage: 195,
        shake: 11,
        glowRgb: [1.0, 0.58, 0.16]
      },
      melee: {
        kind: 'mechaAssault',
        key: 'Left Click',
        id: 'alternating-arsenal',
        name: 'Hand Guns / Rockets',
        description: 'Hold Left Click for continuous Twin Hand Machine Guns or Shoulder Pod Rockets — alternates weapon with each click!',
        cooldown: 0.16,
        energyCost: 4,
        energyDrain: 11,
        range: 640,
        gunDps: 265,
        rocketDamage: 145,
        rocketRadius: 96,
        shake: 3.4,
        glowRgb: [1.0, 0.72, 0.22]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'targeting-siren',
        name: 'Targeting Override',
        description: 'Open steel jaws, flare berserk crimson-gold optics, and vent Kiryu’s backpack jet thrusters.',
        cooldown: 2.6,
        energyCost: 0,
        animDuration: 1.85,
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
      const salvoAmt = Math.max(
        kaiju.activeWeaponsSalvo
          ? Math.sin(Math.min(1, kaiju.activeWeaponsSalvo.elapsed / kaiju.activeWeaponsSalvo.duration) * Math.PI)
          : 0,
        (kaiju.activeMechaFire && kaiju.activeMechaFire.mode === 'rockets') ? 0.92 : 0
      );
      const firingGuns = Boolean(kaiju.activeMechaFire && kaiju.activeMechaFire.mode === 'guns');
      const firingRockets = Boolean(kaiju.activeMechaFire && kaiju.activeMechaFire.mode === 'rockets');
      const hatchOpen = (beamFiring || salvoAmt > 0.15)
        ? 1.0
        : beamRecovering
          ? beamRatio
          : Math.min(1, beamRatio * 1.45);

      const walkInt = kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const sprintInt = kaiju.sprintIntensity || 0;

      // Jetpack flight dynamics: smooth aerial hover & forward rocket-dash lean!
      const flyAmt = Math.max(0, Math.min(1, kaiju.wingFlapIntensity || (kaiju.y > 4 ? 1 : 0)));
      const moveSpeed2d = Math.hypot(kaiju.vx, kaiju.vz);
      const jetDash = flyAmt * Math.min(1, moveSpeed2d / 55);
      const groundWalk = walkInt * (1 - flyAmt);
      const stride = rawStride * groundWalk;

      // Subtle mechanical reactor/chest turbine breathing at idle
      const idleBlend = Math.max(0, 1 - groundWalk * 1.35) * Math.max(0, 1 - hatchOpen - roarAmt - flyAmt);
      const breathIn = (Math.sin(time * 2.0) * 0.5 + 0.5) * idleBlend;
      const breathRise = breathIn * 0.95 * SY;
      const chestExpand = 1 + breathIn * 0.032;

      const lateralSway = -stride * 3.6 * S * (1 - hatchOpen * 0.5);
      const hoverBob = flyAmt * Math.sin(time * 5.2) * 2.2 * S;
      const verticalHeave = ((Math.abs(rawStride) * 1.8) * groundWalk - hatchOpen * 1.4) * S + hoverBob;
      const walkRoll = stride * 0.044;
      const walkPitch = 0.03 * groundWalk + sprintInt * 0.18 + hatchOpen * 0.06 + jetDash * 0.36 - breathIn * 0.02;
      const walkTwist = -stride * 0.068;

      const bodyYaw = kaiju.yaw + walkTwist;
      const kSin = Math.sin(kaiju.yaw), kCos = Math.cos(kaiju.yaw);
      const kRightX = kCos, kRightZ = -kSin;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      const shadowScale = Math.max(0.42, 1 - kaiju.y / 440);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 56 * S * shadowScale, 0.3, 56 * S * shadowScale, 0.03, 0.04, 0.06, 0.46 * shadowScale, 0);

      // =========================================================================
      // 1. SLEEK SEGMENTED KIRYU TAIL (Overlapping tapered titanium rings + steel dorsal blades)
      // =========================================================================
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (7.2 * S),
        anchorY: baseY + 23.0 * SY,
        anchorZ: bodyZ - cosY * (7.2 * S),
        heaveY: verticalHeave,
        baseR: 7.4 * S,
        tipR: 1.8 * S,
        r: JOINT[0], g: JOINT[1], b: JOINT[2],
        emissive: 0,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          // Contoured silver-titanium outer armor collar around dark mechanical tail joint
          const col = i % 2 === 0 ? TITANIUM : GUNMETAL;
          renderer.pushSphere(nx, ny + rad * 0.06, nz, rad * 2.15, rad * 1.78, Math.max(rad * 2.1, 14.5 * S * (1 - t * 0.55)),
            col[0], col[1], col[2], 1, 0, sYaw);
          if (i < len - 1) {
            const finSz = (12.8 - t * 8.2) * S;
            renderer.pushTohoFin(nx, ny + rad * 0.72, nz, sYaw, -0.34, 0, finSz * 0.16, finSz, finSz * 0.62,
              CHROME[0], CHROME[1], CHROME[2], 1, 0.06);
          } else {
            // Pointed metallic Kiryu tail tip blade
            renderer.pushWedge(nx - Math.sin(sYaw) * (3.5 * S), ny, nz - Math.cos(sYaw) * (3.5 * S),
              sYaw + Math.PI, 1.48, 0, 3.2 * S, 11.5 * S, 3.8 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.08);
          }
        }
      });

      // =========================================================================
      // 2. ATHLETIC CONTOURED CYBERNETIC LEGS (Sculpted thighs, knee chevrons & 3-toed steel feet)
      // =========================================================================
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * groundWalk;
        const liftY = swingFrac * 6.4 * S;
        const airSweepBack = flyAmt * (3.4 + jetDash * 9.5);
        const hipX = bodyX + rightX * (side * 11.6 * S) - sinY * (1.0 * S);
        const hipZ = bodyZ + rightZ * (side * 11.6 * S) - cosY * (1.0 * S);
        const outYaw = bodyYaw + side * 0.08;

        // Dark gunmetal mechanical hip axle
        renderer.pushCylinder(hipX - rightX * (side * 2.2 * S), baseY + 25.0 * SY, hipZ - rightZ * (side * 2.2 * S),
          bodyYaw, 0, Math.PI * 0.5, 5.6 * S, 8.5 * S, 5.6 * S, JOINT[0], JOINT[1], JOINT[2], 1, 0);

        // Sculpted athletic Kiryu thigh armor (organic Godzilla contour clad in titanium)
        const thighX = hipX + sinY * ((lStride * 4.4 - airSweepBack * 0.35) * S);
        const thighY = baseY + 21.6 * SY + liftY * 0.35;
        const thighZ = hipZ + cosY * ((lStride * 4.4 - airSweepBack * 0.35) * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 13.8 * S, 22.8 * SY, 18.8 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, outYaw, -lStride * 0.25 + flyAmt * 0.22 + jetDash * 0.28, 0);
        // Sleek swept outer thigh armor fairing & cobalt-navy thruster trim
        renderer.pushWedge(
          thighX + rightX * (side * 5.8 * S) - sinY * (1.5 * S), thighY + 1.4 * SY, thighZ + rightZ * (side * 5.8 * S) - cosY * (1.5 * S),
          outYaw, -0.18 - lStride * 0.2 + flyAmt * 0.22, -side * 0.32, 5.6 * S, 15.5 * SY, 11.8 * S, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 1, 0
        );

        // Articulated dark mechanical knee joint + sharp silver knee armor shield
        const kneeX = hipX + sinY * ((lStride * 6.5 + 3.4 - airSweepBack * 0.72) * S);
        const kneeY = baseY + (13.2 + flyAmt * 1.4) * SY + liftY * 0.78;
        const kneeZ = hipZ + cosY * ((lStride * 6.5 + 3.4 - airSweepBack * 0.72) * S);
        renderer.pushCylinder(kneeX, kneeY, kneeZ, outYaw, 0, Math.PI * 0.5, 5.8 * S, 8.6 * S, 5.8 * S, JOINT[0], JOINT[1], JOINT[2], 1, 0);
        renderer.pushWedge(kneeX + sinY * (4.4 * S), kneeY + 1.0 * SY, kneeZ + cosY * (4.4 * S),
          outYaw, 0.55 + jetDash * 0.25, 0, 7.2 * S, 8.4 * SY, 6.2 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.05);

        // Tapered armored shin greave & rear hydraulic calf piston
        const footX = hipX + sinY * ((lStride * 7.4 + 4.4 - airSweepBack * 1.25) * S);
        const footY = baseY + (2.6 + flyAmt * 2.2) * SY + liftY;
        const footZ = hipZ + cosY * ((lStride * 7.4 + 4.4 - airSweepBack * 1.25) * S);
        Wings.drawBone(renderer, kneeX, kneeY, kneeZ, footX, footY + 1.8 * SY, footZ, 4.4 * S, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 0);
        // Contoured front silver shin armor + rear piston rod
        renderer.pushSphere(
          (kneeX + footX) * 0.5 + sinY * (1.6 * S), (kneeY + footY) * 0.5 + 0.8 * SY, (kneeZ + footZ) * 0.5 + cosY * (1.6 * S),
          10.6 * S, 13.4 * SY, 12.2 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, outYaw
        );
        Wings.drawBone(renderer, kneeX - sinY * (3.6 * S), kneeY - 1.0 * SY, kneeZ - cosY * (3.6 * S),
          footX - sinY * (4.0 * S), footY + 1.6 * SY, footZ - cosY * (4.0 * S), 1.65 * S, CHROME[0], CHROME[1], CHROME[2], 0.08);

        // Predatory sculpted 3-toed Kiryu mechanical foot (zero rectangular shoe-box!)
        renderer.pushSphere(footX, footY + 0.5 * SY, footZ, 12.0 * S, 7.6 * SY, 15.8 * S, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 1, 0, outYaw);
        renderer.pushSphere(footX + sinY * (2.6 * S), footY + 1.6 * SY, footZ + cosY * (2.6 * S), 10.8 * S, 5.2 * SY, 11.4 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, outYaw);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = outYaw + toe * 0.24;
          const tx = footX + Math.sin(tYaw) * (6.6 * S) + rightX * (toe * 1.4 * S);
          const tz = footZ + Math.cos(tYaw) * (6.6 * S) + rightZ * (toe * 1.4 * S);
          renderer.pushSphere(tx, footY - 0.3 * SY, tz, 3.6 * S, 3.4 * SY, 6.0 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, tYaw);
          renderer.pushClaw(tx + Math.sin(tYaw) * (2.6 * S), footY - 0.8 * SY, tz + Math.cos(tYaw) * (2.6 * S),
            tYaw, 1.54, 0, 1.65 * S, 4.4 * S, 1.65 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.06);
        }

        // Blazing foot-sole stabilization thruster jets while airborne in Jetpack Flight!
        if (flyAmt > 0.06 && renderer.pushGlowCylinder) {
          const fFlk = 0.86 + 0.14 * Math.sin(time * 44 + side * 2.1);
          const fLen = (24 + sprintInt * 14 + jetDash * 16) * S * flyAmt * fFlk;
          const fPitch = 0.22 + jetDash * 0.55;
          const fDx = -sinY * Math.sin(fPitch), fDy = -Math.cos(fPitch), fDz = -cosY * Math.sin(fPitch);
          const fMx = footX + fDx * (fLen * 0.5), fMy = footY - 2.0 * SY + fDy * (fLen * 0.5), fMz = footZ + fDz * (fLen * 0.5);
          const fYaw = Math.atan2(fDx, fDz), fTilt = Math.atan2(Math.hypot(fDx, fDz), fDy);
          renderer.pushGlowCylinder(fMx, fMy, fMz, fYaw, fTilt, 0, 6.2 * S * flyAmt, fLen, 6.2 * S * flyAmt, 0.24, 0.82, 1.0, 0.54 * flyAmt, 2.0);
          renderer.pushGlowCylinder(fMx, fMy, fMz, fYaw, fTilt, 0, 3.0 * S * flyAmt, fLen * 0.72, 3.0 * S * flyAmt, 1.0, 0.92, 0.65, 0.88 * flyAmt, 2.0);
        }
      }

      // =========================================================================
      // 3. SCULPTED V-TAPERED KIRYU TORSO, HYDRAULIC WAIST & 3-PETAL CHEST CANNON
      // =========================================================================
      const upperFwd = (sprintInt * 4.4 + hatchOpen * 1.5) * S;
      const uOffX = rightX * (walkRoll * 11 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 11 * S) + cosY * upperFwd;

      // Sculpted silver pelvic codpiece & dark gunmetal articulated hydraulic waist
      renderer.pushHiSphere(bodyX - sinY * (1.2 * S), baseY + 21.8 * SY, bodyZ - cosY * (1.2 * S),
        22.0 * S, 17.5 * SY, 23.5 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, bodyYaw, walkPitch, walkRoll * 0.5);
      renderer.pushHiSphere(bodyX + uOffX * 0.4, baseY + 29.5 * SY, bodyZ + uOffZ * 0.4,
        18.2 * S, 15.5 * SY, 19.6 * S, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 1, 0, bodyYaw, walkPitch, walkRoll * 0.75);
      // Segmented abdominal armor ribs & twin chrome waist pistons
      for (let ab = 0; ab < 3; ab++) {
        const abY = baseY + (25.5 + ab * 4.2) * SY;
        renderer.pushSphere(bodyX + uOffX * (0.25 + ab * 0.2) + sinY * (9.6 * S), abY, bodyZ + uOffZ * (0.25 + ab * 0.2) + cosY * (9.6 * S),
          (12.2 + ab * 1.2) * S, 3.2 * SY, 6.2 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, bodyYaw, walkPitch, walkRoll);
      }

      // Broad, sleek contoured V-tapered Kiryu titanium ribcage (replaces giant rectangle box!)
      renderer.pushHiSphere(bodyX + uOffX + sinY * (1.8 * S), baseY + 40.0 * SY + breathRise, bodyZ + uOffZ + cosY * (1.8 * S),
        27.8 * S * chestExpand, 21.5 * SY, 25.5 * S * chestExpand, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, bodyYaw, walkPitch, walkRoll);
      // Angled silver pectoral carapace cowls framing the chest cannon aperture
      for (const side of SIDE_PAIR) {
        renderer.pushWedge(
          bodyX + uOffX + rightX * (side * 9.8 * S) + sinY * ((8.8 + breathIn * 0.45) * S),
          baseY + 43.2 * SY + breathRise + side * walkRoll * 5 * SY,
          bodyZ + uOffZ + rightZ * (side * 9.8 * S) + cosY * ((8.8 + breathIn * 0.45) * S),
          bodyYaw - side * 0.28, 0.26 + walkPitch, -side * 0.24,
          11.2 * S * chestExpand, 12.0 * SY, 9.8 * S * chestExpand, CHROME[0], CHROME[1], CHROME[2], 1, 0.04
        );
      }

      // Iconic Kiryu 3-Petal Hinged Absolute Zero / Chest Plasma Cannon Doors!
      const chestX = bodyX + uOffX + sinY * ((13.4 + breathIn * 0.45) * S);
      const chestY = baseY + 39.8 * SY + breathRise;
      const chestZ = bodyZ + uOffZ + cosY * ((13.4 + breathIn * 0.45) * S);
      // Dark gunmetal recessed chest cannon collar + glowing reactor lens
      renderer.pushCylinder(chestX - sinY * (0.8 * S), chestY, chestZ - cosY * (0.8 * S), bodyYaw, Math.PI * 0.5, 0,
        9.4 * S, 4.2 * S, 9.4 * S, JOINT[0], JOINT[1], JOINT[2], 1, 0);
      renderer.pushCylinder(chestX, chestY, chestZ, bodyYaw, Math.PI * 0.5, 0,
        5.8 * S, 4.4 * S, 5.8 * S, 1.0, 0.62 + hatchOpen * 0.34, 0.18 + hatchOpen * 0.22, 1, 0.38 + hatchOpen * 0.62);

      // Upper-left & upper-right beveled chest petals swinging outward + lower center petal dropping down
      const petalSpread = hatchOpen * 5.8 * S;
      for (const side of SIDE_PAIR) {
        renderer.pushWedge(
          chestX + rightX * (side * (3.6 * S + petalSpread)) + sinY * (1.2 * S),
          chestY + (1.2 + hatchOpen * 2.2) * SY,
          chestZ + rightZ * (side * (3.6 * S + petalSpread)) + cosY * (1.2 * S),
          bodyYaw - side * (0.18 + hatchOpen * 0.72), 0.14 + walkPitch, -side * (0.35 + hatchOpen * 0.45),
          8.6 * S, 9.2 * SY, 4.2 * S, TITANIUM[0] * 1.04, TITANIUM[1] * 1.04, TITANIUM[2] * 1.04, 1, 0
        );
      }
      renderer.pushWedge(
        chestX + sinY * (1.0 * S),
        chestY - (3.8 + hatchOpen * 3.8) * SY,
        chestZ + cosY * (1.0 * S),
        bodyYaw, Math.PI - 0.25 - hatchOpen * 0.75 + walkPitch, 0,
        9.2 * S, 6.8 * SY, 3.8 * S, KIRYU_BL[0], KIRYU_BL[1], KIRYU_BL[2], 1, 0.06
      );

      // Iconic Kiryu MFS-3 Cobalt-Blue & Gunmetal Shoulder Weapons Backpack & Twin Jetpack Thrusters
      if (!kaiju.podPositions) kaiju.podPositions = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
      const jetPower = Math.max(flyAmt * (0.85 + sprintInt * 0.45 + (kaiju.vy > 10 ? 0.35 : 0)), sprintInt * 0.65, roarAmt * 0.55);
      const jetEm = Math.max(0.24, Math.min(1, jetPower));
      for (const side of SIDE_PAIR) {
        const px = bodyX + uOffX + rightX * (side * 14.2 * S) - sinY * (2.6 * S);
        const py = baseY + 47.4 * SY + breathRise + side * walkRoll * 6 * SY;
        const pz = bodyZ + uOffZ + rightZ * (side * 14.2 * S) - cosY * (2.6 * S);
        kaiju.podPositions[side < 0 ? 0 : 1].x = px + sinY * (7.5 * S);
        kaiju.podPositions[side < 0 ? 0 : 1].y = py + 1.5 * SY;
        kaiju.podPositions[side < 0 ? 0 : 1].z = pz + cosY * (7.5 * S);

        // Sleek sculpted cobalt-blue MFS-3 over-shoulder missile/cannon housing (cylindrical + angled wedge fairing)
        renderer.pushCylinder(px, py, pz, bodyYaw, Math.PI * 0.5 + walkPitch, 0,
          7.6 * S, 15.2 * S, 7.0 * SY, KIRYU_BL[0], KIRYU_BL[1], KIRYU_BL[2], 1, 0.04);
        renderer.pushWedge(px - sinY * (2.2 * S), py + 3.2 * SY, pz - cosY * (2.2 * S),
          bodyYaw, -0.35 + walkPitch, -side * 0.14, 7.2 * S, 6.5 * SY, 14.0 * S, KIRYU_BL[0] * 1.15, KIRYU_BL[1] * 1.15, KIRYU_BL[2] * 1.15, 1, 0.05);
        // Forward rocket launcher tubes & chrome barrel tips
        const podIdx = side < 0 ? 0 : 1;
        const podKick = firingRockets && kaiju.activeMechaFire.gunRecoil ? (kaiju.activeMechaFire.gunRecoil[podIdx] || 0) : 0;
        renderer.pushCylinder(px + sinY * ((7.6 - podKick * 1.6) * S), py + 0.6 * SY, pz + cosY * ((7.6 - podKick * 1.6) * S), bodyYaw, Math.PI * 0.5 + walkPitch, 0,
          3.4 * S, 5.2 * S, 3.4 * S, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 1, 0);
        renderer.pushCylinder(px + sinY * ((9.5 - podKick * 1.6) * S), py + 0.6 * SY, pz + cosY * ((9.5 - podKick * 1.6) * S), bodyYaw, Math.PI * 0.5 + walkPitch, 0,
          2.2 * S, 2.2 * S, 2.2 * S, 1.0, 0.52 + podKick * 0.42, 0.16, 1, 0.2 + salvoAmt * 0.8);
        if (podKick > 0.15 && renderer.pushGlowSphere) {
          renderer.pushGlowSphere(px + sinY * (10.8 * S), py + 0.6 * SY, pz + cosY * (10.8 * S), 8.5 * S * podKick, 8.5 * S * podKick, 8.5 * S * podKick, 1.0, 0.64, 0.16, 0.82 * podKick, 2.0);
        }

        // Twin angled cobalt-framed Kiryu Jetpack Booster Bells with roaring blue-gold afterburner plumes!
        const bx = bodyX + uOffX + rightX * (side * 8.4 * S) - sinY * (12.2 * S);
        const by = baseY + 40.2 * SY;
        const bz = bodyZ + uOffZ + rightZ * (side * 8.4 * S) - cosY * (12.2 * S);
        const nozzleTilt = 0.46 + jetDash * 0.48;
        renderer.pushCylinder(bx, by, bz, bodyYaw, nozzleTilt, 0, 5.8 * S, 12.6 * S, 5.8 * S, KIRYU_BL[0], KIRYU_BL[1], KIRYU_BL[2], 1, 0.05);
        renderer.pushCylinder(bx - sinY * (2.4 * S), by - 4.4 * SY, bz - cosY * (2.4 * S), bodyYaw, nozzleTilt, 0, 6.4 * S, 3.8 * S, 6.4 * S, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 1, 0);
        const nozX = bx - sinY * (3.2 * S);
        const nozY = by - 5.4 * SY;
        const nozZ = bz - cosY * (3.2 * S);
        renderer.pushSphere(nozX, nozY, nozZ, 3.8 * S, 3.8 * S, 3.8 * S, 0.42, 0.90, 1.0, 1, jetEm);

        // Blazing rocket-jetpack afterburner cones & shock diamonds roaring from dorsal thrusters during flight!
        if (flyAmt > 0.05 && renderer.pushGlowCylinder) {
          const flk = 0.86 + 0.14 * Math.sin(time * 52 + side * 1.7);
          const plumeLen = (48 + jetDash * 36 + sprintInt * 26 + (kaiju.vy > 10 ? 18 : 0)) * S * flyAmt * flk;
          const pDx = -sinY * Math.sin(nozzleTilt), pDy = -Math.cos(nozzleTilt), pDz = -cosY * Math.sin(nozzleTilt);
          const pYaw = Math.atan2(pDx, pDz), pPitch = Math.atan2(Math.hypot(pDx, pDz), pDy);
          const pmX = nozX + pDx * (plumeLen * 0.5);
          const pmY = nozY + pDy * (plumeLen * 0.5);
          const pmZ = nozZ + pDz * (plumeLen * 0.5);
          // Outer fiery amber-cyan afterburner sheath + inner incandescent white-blue plasma core
          renderer.pushGlowCylinder(pmX, pmY, pmZ, pYaw, pPitch, 0, 8.8 * S * flyAmt, plumeLen, 8.8 * S * flyAmt, 0.24, 0.78, 1.0, 0.56 * flyAmt, 2.0);
          renderer.pushGlowCylinder(
            nozX + pDx * (plumeLen * 0.36), nozY + pDy * (plumeLen * 0.36), nozZ + pDz * (plumeLen * 0.36),
            pYaw, pPitch, 0, 5.2 * S * flyAmt, plumeLen * 0.72, 5.2 * S * flyAmt, 1.0, 0.68, 0.22, 0.76 * flyAmt, 2.0
          );
          renderer.pushGlowCylinder(
            nozX + pDx * (plumeLen * 0.22), nozY + pDy * (plumeLen * 0.22), nozZ + pDz * (plumeLen * 0.22),
            pYaw, pPitch, 0, 3.0 * S * flyAmt, plumeLen * 0.44, 3.0 * S * flyAmt, 0.94, 0.99, 1.0, 0.94 * flyAmt, 2.0
          );
          if (renderer.pushGlowSphere) {
            renderer.pushGlowSphere(nozX, nozY, nozZ, 9.5 * S * flyAmt, 9.5 * S * flyAmt, 9.5 * S * flyAmt, 0.45, 0.92, 1.0, 0.68 * flyAmt, 2.0);
          }
        }
      }

      // 3-Row Swept Angular Silver-Chrome Kiryu Dorsal Fin Array
      for (let d = 0; d < KIRYU_SPINE.length; d++) {
        const sp = KIRYU_SPINE[d];
        const dt = d / (KIRYU_SPINE.length - 1);
        const fx = bodyX + uOffX * dt + sinY * (sp.backZ * S);
        const fy = baseY + sp.yOff * SY;
        const fz = bodyZ + uOffZ * dt + cosY * (sp.backZ * S);
        const finEm = Math.max(0.05, beamRatio * 0.45);
        renderer.pushTohoFin(fx, fy, fz, bodyYaw, -0.46 + walkPitch, walkRoll * 0.5,
          sp.size * 0.18 * S, sp.size * S, sp.size * 0.66 * S, CHROME[0], CHROME[1], CHROME[2], 1, finEm);
        if (sp.side > 0) {
          for (const side of SIDE_PAIR) {
            renderer.pushTohoFin(
              fx + rightX * (side * 4.4 * S) + sinY * (1.2 * S), fy - 1.8 * SY, fz + rightZ * (side * 4.4 * S) + cosY * (1.2 * S),
              bodyYaw + side * 0.12, -0.44 + walkPitch, -side * 0.32,
              sp.size * sp.side * 0.17 * S, sp.size * sp.side * S, sp.size * sp.side * 0.60 * S,
              TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, finEm * 0.8
            );
          }
        }
      }

      // =========================================================================
      // 4. CONTOURED HYDRAULIC ARMS, COBALT WRIST TWIN-MASERS & WRIST BLADE
      // =========================================================================
      if (!kaiju.handPositions) kaiju.handPositions = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
      for (const side of SIDE_PAIR) {
        const armIdx = side < 0 ? 0 : 1;
        const gunKick = firingGuns && kaiju.activeMechaFire.gunRecoil ? (kaiju.activeMechaFire.gunRecoil[armIdx] || 0) : 0;
        let armExt = -side * stride * 0.25 * groundWalk - jetDash * 0.35;
        let armRaise = roarAmt * 7.5 + hatchOpen * 5.0 + flyAmt * 2.5;
        let armSwing = side * (roarAmt * 0.42 + hatchOpen * 0.58 + jetDash * 0.45);
        let bladeOut = 0;
        if (firingGuns) {
          // Level both Twin Wrist/Hand Machine Guns straight at the target with rapid recoil kick!
          armExt = 0.78 - gunKick * 0.36;
          armRaise = 6.2 + gunKick * 1.4;
          armSwing = -side * 0.08;
        } else if (kaiju.clawTimer > 0 && kaiju.clawSide === side) {
          const p = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.42)));
          armExt = p < 0.34 ? -0.8 * (p / 0.34) : 1.78 * Math.sin(((p - 0.34) / 0.66) * Math.PI);
          armRaise += p < 0.34 ? 8.0 : 2.0;
          armSwing = -side * 0.22;
          bladeOut = Math.sin(p * Math.PI);
        }
        const ay = bodyYaw + armSwing;
        const aSin = Math.sin(ay), aCos = Math.cos(ay);
        const aRightX = aCos, aRightZ = -aSin;

        const sx = bodyX + uOffX + rightX * (side * 14.8 * S) + sinY * (2.8 * S);
        const sy = baseY + 42.2 * SY + side * walkRoll * 6 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 14.8 * S) + cosY * (2.8 * S);
        // Sculpted layered titanium shoulder pauldron + swept shoulder armor fin
        renderer.pushHiSphere(sx, sy, sz, 8.8 * S, 8.4 * SY, 9.6 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, ay);
        renderer.pushWedge(sx + rightX * (side * 2.8 * S), sy + 2.8 * SY, sz + rightZ * (side * 2.8 * S),
          ay, -0.15, -side * 0.55, 6.2 * S, 8.5 * SY, 9.8 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.04);

        const ex = sx + rightX * (side * 2.6 * S) + aSin * ((5.4 + armExt * 5.2) * S);
        const ey = sy - (6.4 - armRaise * 0.45) * SY;
        const ez = sz + rightZ * (side * 2.6 * S) + aCos * ((5.4 + armExt * 5.2) * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.0 * S, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 0);
        renderer.pushSphere((sx + ex) * 0.5, (sy + ey) * 0.5, (sz + ez) * 0.5, 6.6 * S, 7.6 * SY, 6.8 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, ay);
        renderer.pushSphere(ex, ey, ez, 5.4 * S, 5.2 * SY, 5.4 * S, JOINT[0], JOINT[1], JOINT[2], 1, 0, ay);

        const hxA = ex + aSin * ((11.2 + armExt * 11.8) * S);
        const hyA = ey + (armRaise * 0.35 - 0.8) * SY;
        const hzA = ez + aCos * ((11.2 + armExt * 11.8) * S);
        kaiju.handPositions[side < 0 ? 0 : 1].x = hxA;
        kaiju.handPositions[side < 0 ? 0 : 1].y = hyA;
        kaiju.handPositions[side < 0 ? 0 : 1].z = hzA;

        // Tapered contoured forearm vambrace (cylindrical/sculpted, zero boxy slab!)
        Wings.drawBone(renderer, ex, ey, ez, hxA, hyA, hzA, 3.6 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 0);
        renderer.pushSphere((ex + hxA) * 0.5, (ey + hyA) * 0.5, (ez + hzA) * 0.5, 6.4 * S, 6.2 * SY, 12.2 * S, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, ay);
        // Cobalt-navy Kiryu Twin Wrist Maser Cannon housing mounted along outer forearm
        const mMidX = (ex + hxA) * 0.5 + aRightX * (side * 3.0 * S);
        const mMidY = (ey + hyA) * 0.5 + 1.2 * SY;
        const mMidZ = (ez + hzA) * 0.5 + aRightZ * (side * 3.0 * S);
        renderer.pushCylinder(mMidX, mMidY, mMidZ, ay, Math.PI * 0.5, 0, 3.2 * S, 10.6 * S, 3.0 * S, KIRYU_BL[0], KIRYU_BL[1], KIRYU_BL[2], 1, 0.05);
        renderer.pushCylinder(mMidX + aSin * (5.6 * S), mMidY, mMidZ + aCos * (5.6 * S), ay, Math.PI * 0.5, 0, 1.8 * S, 3.6 * S, 1.8 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.1 + salvoAmt * 0.7 + (firingGuns ? 0.85 : 0));
        // Blazing rotary machine gun muzzle flash right at hand/wrist barrels when firing!
        if (firingGuns && gunKick > 0.15 && renderer.pushGlowSphere) {
          renderer.pushGlowSphere(hxA + aSin * (4.2 * S), hyA + 0.5 * SY, hzA + aCos * (4.2 * S), 7.8 * S * gunKick, 7.8 * S * gunKick, 7.8 * S * gunKick, 1.0, 0.84, 0.32, 0.90 * gunKick, 2.0);
        }

        // Retractable glowing energy Wrist Blade (Kiryu Type-3 Maser Blade!) flashing out on melee smash
        if (bladeOut > 0.08) {
          renderer.pushWedge(
            hxA + aRightX * (side * 2.8 * S) + aSin * (3.0 * S), hyA + 0.6 * SY, hzA + aRightZ * (side * 2.8 * S) + aCos * (3.0 * S),
            ay, Math.PI * 0.5, 0, 1.4 * S, (16.5 * bladeOut) * S, 3.2 * S, 0.56, 0.94, 1.0, 1, 0.95
          );
        }

        // Articulated 4-fingered cybernetic hand claws
        renderer.pushSphere(hxA, hyA, hzA, 5.2 * S, 4.6 * SY, 5.8 * S, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 1, 0, ay);
        for (let f = -1.5; f <= 1.5; f += 1) {
          renderer.pushClaw(hxA + aRightX * (f * 1.45 * S) + aSin * (2.6 * S), hyA, hzA + aRightZ * (f * 1.45 * S) + aCos * (2.6 * S),
            ay + f * 0.12, 1.52, 0, 0.98 * S, 3.8 * S, 0.98 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.12);
        }
      }

      // =========================================================================
      // 5. SLEEK SCULPTED KIRYU HEAD (Zero Stacked Cubes! Swept Horns, Golden Eyes & Crimson Tear-Tracks)
      // =========================================================================
      const hPitch = -roarAmt * 0.28 + walkPitch * 0.25;
      let nx = bodyX + uOffX + sinY * (3.6 * S);
      let ny = baseY + 46.8 * SY;
      let nz = bodyZ + uOffZ + cosY * (3.6 * S);
      // 4 overlapping articulated dark mechanical neck rings with silver throat armor plates
      for (let n = 0; n < 4; n++) {
        const nt = n / 3;
        nx += sinY * (1.8 * S);
        ny += 2.65 * SY;
        nz += cosY * (1.8 * S);
        const nr = (12.8 - nt * 3.4) * S;
        renderer.pushSphere(nx, ny, nz, nr, 5.6 * SY, nr * 1.05, JOINT[0], JOINT[1], JOINT[2], 1, 0, bodyYaw);
        renderer.pushSphere(nx + sinY * (nr * 0.36), ny, nz + cosY * (nr * 0.36), nr * 0.82, 3.6 * SY, nr * 0.62, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, bodyYaw);
      }

      const HS = S * 0.80;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;
      const hx = nx + hFwdX * (4.2 * HS), hy = ny + 3.4 * HS + hFwdY * (4.2 * HS), hz = nz + hFwdZ * (4.2 * HS);

      // Sleek sculpted dinosaur-mech cranium & pointed beveled Kiryu muzzle
      renderer.pushHiSphere(hx, hy, hz, 11.4 * HS, 8.2 * HS, 15.2 * HS, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, bodyYaw, hPitch, 0);
      renderer.pushHiSphere(
        hx + hFwdX * (8.4 * HS) - hUpX * (0.4 * HS),
        hy + hFwdY * (8.4 * HS) - hUpY * (0.4 * HS),
        hz + hFwdZ * (8.4 * HS) - hUpZ * (0.4 * HS),
        7.6 * HS, 4.6 * HS, 12.2 * HS, TITANIUM[0], TITANIUM[1], TITANIUM[2], 1, 0, bodyYaw, hPitch, 0
      );
      // Angular swept chrome head crest & nasal bridge fin
      renderer.pushWedge(
        hx + hFwdX * (1.2 * HS) + hUpX * (3.6 * HS),
        hy + hFwdY * (1.2 * HS) + hUpY * (3.6 * HS),
        hz + hFwdZ * (1.2 * HS) + hUpZ * (3.6 * HS),
        bodyYaw, -0.32 + hPitch, 0, 2.4 * HS, 6.8 * HS, 11.0 * HS, CHROME[0], CHROME[1], CHROME[2], 1, 0.06
      );
      renderer.pushWedge(
        hx + hFwdX * (8.6 * HS) + hUpX * (1.4 * HS),
        hy + hFwdY * (8.6 * HS) + hUpY * (1.4 * HS),
        hz + hFwdZ * (8.6 * HS) + hUpZ * (1.4 * HS),
        bodyYaw, 0.45 + hPitch, 0, 3.0 * HS, 4.2 * HS, 8.2 * HS, CHROME[0], CHROME[1], CHROME[2], 1, 0.05
      );

      // Swept Kiryu temple horn-antennas, overhanging armored brow hoods, golden eyes & signature crimson tear-tracks
      const berserk = Math.min(1, roarAmt * 0.9 + salvoAmt * 0.85);
      const eyeR = 1.0;
      const eyeG = 0.84 - berserk * 0.62;
      const eyeB = 0.14 - berserk * 0.06;
      const eyeEm = Math.min(1, 0.78 + berserk * 0.22 + beamRatio * 0.22);

      for (const side of SIDE_PAIR) {
        // Swept-back metallic Kiryu ear-crest blade fins
        renderer.pushWedge(
          hx + rightX * (side * 5.0 * HS) - hFwdX * (2.6 * HS) + hUpX * (2.6 * HS),
          hy - hFwdY * (2.6 * HS) + hUpY * (2.6 * HS),
          hz + rightZ * (side * 5.0 * HS) - hFwdZ * (2.6 * HS) + hUpZ * (2.6 * HS),
          bodyYaw - side * 0.20, -0.78 + hPitch, -side * 0.34,
          1.8 * HS, 10.2 * HS, 4.6 * HS, CHROME[0], CHROME[1], CHROME[2], 1, 0.06
        );
        // Sculpted fierce overhanging titanium brow hood
        renderer.pushSphere(
          hx + hFwdX * (5.6 * HS) + rightX * (side * 3.4 * HS) + hUpX * (2.4 * HS),
          hy + hFwdY * (5.6 * HS) + hUpY * (2.4 * HS),
          hz + hFwdZ * (5.6 * HS) + rightZ * (side * 3.4 * HS) + hUpZ * (2.4 * HS),
          3.4 * HS, 1.35 * HS, 5.2 * HS, CHROME[0], CHROME[1], CHROME[2], 1, 0.04,
          bodyYaw - side * 0.22, 0.14 + hPitch, side * 0.32
        );
        // Recessed glowing Kiryu amber-gold cybernetic optic eye (turns berserk crimson on roar/salvo!)
        renderer.pushSphere(
          hx + hFwdX * (6.4 * HS) + rightX * (side * 3.4 * HS) + hUpX * (1.45 * HS),
          hy + hFwdY * (6.4 * HS) + hUpY * (1.45 * HS),
          hz + hFwdZ * (6.4 * HS) + rightZ * (side * 3.4 * HS) + hUpZ * (1.45 * HS),
          2.2 * HS, 1.25 * HS, 2.6 * HS, eyeR, eyeG, eyeB, 1, eyeEm, bodyYaw - side * 0.16, hPitch, 0
        );
        // Iconic 2002/2003 Kiryu vertical crimson tear-track accent beneath each eye!
        renderer.pushSphere(
          hx + hFwdX * (5.8 * HS) + rightX * (side * 4.0 * HS) + hUpX * (-0.35 * HS),
          hy + hFwdY * (5.8 * HS) + hUpY * (-0.35 * HS),
          hz + hFwdZ * (5.8 * HS) + rightZ * (side * 4.0 * HS) + hUpZ * (-0.35 * HS),
          1.2 * HS, 2.6 * HS, 1.6 * HS, CRIMSON[0], CRIMSON[1], CRIMSON[2], 1, 0.35, bodyYaw - side * 0.14, hPitch, 0
        );
        // Gleaming steel upper teeth along sculpted muzzle
        for (let t = 0; t < 3; t++) {
          const td = (4.6 + t * 2.6) * HS;
          const tw = (3.4 - t * 0.6) * HS;
          renderer.pushClaw(
            hx + hFwdX * td + rightX * (side * tw) - hUpX * (2.0 * HS),
            hy + hFwdY * td - hUpY * (2.0 * HS),
            hz + hFwdZ * td + rightZ * (side * tw) - hUpZ * (2.0 * HS),
            bodyYaw, Math.PI + hPitch, 0, 0.58 * HS, 1.6 * HS, 0.58 * HS, CHROME[0], CHROME[1], CHROME[2], 1, 0.1
          );
        }
      }

      // Record visor origin cleanly between eyes for All-Weapons Salvo (T) twin optic lasers
      const vx = hx + hFwdX * (7.2 * HS) + hUpX * (1.45 * HS);
      const vy = hy + hFwdY * (7.2 * HS) + hUpY * (1.45 * HS);
      const vz = hz + hFwdZ * (7.2 * HS) + hUpZ * (1.45 * HS);
      if (!kaiju.visorPos) kaiju.visorPos = { x: vx, y: vy, z: vz };
      kaiju.visorPos.x = vx; kaiju.visorPos.y = vy; kaiju.visorPos.z = vz;

      // Sculpted articulated mechanical lower jaw + inner glowing Oral Maser Cannon port
      const jawOpen = 0.16 + roarAmt * 0.72 + hatchOpen * 0.36;
      const jawPitch = hPitch + jawOpen * 0.45;
      const jawUp = (-2.6 - jawOpen * 2.4) * HS;
      renderer.pushHiSphere(
        hx + hFwdX * (5.6 * HS) + hUpX * jawUp,
        hy + hFwdY * (5.6 * HS) + hUpY * jawUp,
        hz + hFwdZ * (5.6 * HS) + hUpZ * jawUp,
        7.4 * HS, 3.0 * HS, 13.6 * HS, GUNMETAL[0], GUNMETAL[1], GUNMETAL[2], 1, 0, bodyYaw, jawPitch, 0
      );
      if (roarAmt > 0.1 || salvoAmt > 0.1) {
        renderer.pushSphere(
          hx + hFwdX * (7.2 * HS) + hUpX * (jawUp + 1.2 * HS),
          hy + hFwdY * (7.2 * HS) + hUpY * (jawUp + 1.2 * HS),
          hz + hFwdZ * (7.2 * HS) + hUpZ * (jawUp + 1.2 * HS),
          2.6 * HS, 2.0 * HS, 3.6 * HS, 1.0, 0.82, 0.24, 1, 0.9, bodyYaw, hPitch, 0
        );
      }

      // Anchor Chest Plasma Cannon beam cleanly at opened 3-petal chest aperture
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = chestX + sinY * (2.6 * S);
        kaiju.mouthPos.y = chestY;
        kaiju.mouthPos.z = chestZ + cosY * (2.6 * S);
      }
    }
  });
})();
