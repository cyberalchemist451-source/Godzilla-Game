window.Kaiju3D = window.Kaiju3D || {};

/**
 * Evangelion Unit-01 (EVA-01) — Neon Genesis Evangelion Test Type-01
 * Authentic lanky biomechanic silhouette: wide forward-hunched thorax, towering swept shoulder pylons,
 * wasp waist with segmented ribs, elongated legs (1:1.29 thigh-to-shin ratio), forehead horn,
 * unhinging jaw restraint revealing toothed crimson maw, aggressive squat-tuck leap (Space),
 * armor-splitting Berserk awakening (T, 2x sprint + feral roar), and hypersonic Spear of Longinus throw (B).
 */
(function () {
  const Wings = window.Kaiju3D.Wings;
  const SIDE_PAIR = [-1, 1];

  // Classic EVA-01 Purple, Neon Lime Green, Signal Orange, Charcoal Frame, Crimson Flesh Palette
  const PURP_R = 0.30, PURP_G = 0.13, PURP_B = 0.56;
  const PURP_LIT_R = 0.43, PURP_LIT_G = 0.22, PURP_LIT_B = 0.72;
  const PURP_DK_R = 0.16, PURP_DK_G = 0.07, PURP_DK_B = 0.33;
  const GREEN_R = 0.22, GREEN_G = 0.96, GREEN_B = 0.32;
  const ORANGE_R = 0.97, ORANGE_G = 0.44, ORANGE_B = 0.07;
  const CHAR_R = 0.10, CHAR_G = 0.10, CHAR_B = 0.14;
  const STEEL_R = 0.62, STEEL_G = 0.66, STEEL_B = 0.72;
  const WHITE_R = 0.90, WHITE_G = 0.91, WHITE_B = 0.94;
  const FLESH_R = 0.62, FLESH_G = 0.06, FLESH_B = 0.11;

  function drawLimbBox(renderer, ax, ay, az, bx, by, bz, sx, sz, r, g, b, emissive = 0, roll = 0, pad = 1.06) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(Math.hypot(dx, dz), dy);
    renderer.pushBox((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5, sx, len * pad, sz, r, g, b, 1, emissive, yaw, pitch, roll);
  }

  function drawLimbCap(renderer, ax, ay, az, bx, by, bz, sx, sz, r, g, b, emissive = 0, pad = 1.18) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(Math.hypot(dx, dz), dy);
    const fn = typeof renderer.pushCapsule === 'function' ? renderer.pushCapsule.bind(renderer) : renderer.pushCylinder.bind(renderer);
    fn((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5, yaw, pitch, 0, sx, len * pad, sz, r, g, b, 1, emissive);
  }

  function drawPlateAngled(renderer, px, py, pz, yaw, pitch, roll, sx, sy, sz, r, g, b, emissive = 0) {
    renderer.pushBox(px, py, pz, sx, sy, sz, r, g, b, 1, emissive, yaw, pitch, roll);
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'eva01',
    name: 'EVA-01',
    title: 'Test Type-01 · Berserk',
    description: 'Lanky biomechanical Evangelion with squat-tuck leap (Space, sprint multiplies distance), armor-splitting Berserk awakening (T, doubles sprint & forced-open roar), feral slashes (Click), and Spear of Longinus map-erasing lance throw (B).',
    capabilities: {
      canLeap: true
    },
    stats: {
      weightClass: 'heavy',
      speed: 78,
      sprintSpeedMultiplier: 2.05,
      berserkSprintMultiplier: 2.0,
      sprintCadenceMultiplier: 2.1,
      sprintStompDpsMultiplier: 3.5,
      ramImpactDamage: 225,
      ramImpactCooldown: 0.28,
      ramShake: 7.4,
      walkCadence: Math.PI * 1.05,
      radius: 44,
      height: 190,
      mouthHeight: 162,
      sweepHeight: 112,
      meleeHeight: 110,
      maxEnergy: 220,
      energyRegen: 19,
      stompDps: 120,
      footstepShake: 4.0,
      footstepShakeDuration: 0.22,
      tailSegments: 0,
      tailSegmentLength: 0,
      tailBaseY: 88,
      cameraDistanceY: 465,
      cameraDistanceZ: 410,
      cameraTargetY: 74
    },
    theme: {
      primaryColor: '#7c3aed',
      accentColor: '#22c55e'
    },
    abilities: {
      beam: {
        kind: 'longinusSpear',
        key: 'B',
        id: 'spear-of-longinus',
        name: 'Spear of Longinus',
        description: 'Manifest two braiding red coils into the Spear of Longinus, wind back like a javelin, and fling it across the entire map—obliterating every building in its blazing path.',
        cooldown: 3.4,
        energyCost: 48
      },
      sweep: {
        kind: 'evaBerserk',
        key: 'T',
        id: 'eva-berserk',
        name: 'Berserk',
        description: 'Crack open restraint armor with an insane forced-open roar, doubling sprint speed and flooding weapons with savage fury.',
        cooldown: 2.0,
        energyCost: 26,
        duration: 20.0
      },
      melee: {
        kind: 'melee',
        meleeStyle: 'evaClaw',
        key: 'Left Click',
        id: 'eva-feral-slash',
        name: 'Progressive Slash',
        description: 'Tear through targets with sweeping biomechanical claws and berserk multi-rends.',
        cooldown: 0.42,
        energyCost: 6,
        animDuration: 0.46,
        windUpRatio: 0.28,
        arcRadians: 1.56,
        range: 220,
        verticalReach: 165,
        damage: 195,
        lungeSpeed: 64,
        clawMarks: 3,
        shake: 6.8
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'eva-howl',
        name: 'Berserk Howl',
        description: 'Unlatch the lower jaw lock and release Unit-01’s terrifying howling roar.',
        cooldown: 2.6,
        energyCost: 0,
        animDuration: 1.90,
        shake: 6.2
      }
    },

    render3D(renderer, kaiju, time) {
      const berserk = kaiju.berserkBlend || 0;
      const transLeft = kaiju.berserkTransformTimer || 0;
      const transBurst = transLeft > 0 ? Math.sin(Math.min(1, transLeft / 1.65) * Math.PI) : 0;
      const armorSplit = Math.min(1.28, berserk * 0.85 + transBurst * 0.48);

      const roaring = kaiju.roarTimer > 0 && kaiju.roarDuration > 0
        ? Math.sin(Math.min(1, kaiju.roarTimer / (kaiju.roarDuration * 0.35)) * Math.PI * 0.5)
        : 0;
      const jawOpen = Math.min(1.0, Math.max(roaring, berserk * 0.72 + transBurst * 0.45));

      const melee = kaiju.clawTimer > 0
        ? Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.46)))
        : 0;
      const meleeSide = kaiju.clawSide || 1;
      const meleeWave = melee > 0 ? Math.pow(Math.sin(melee * Math.PI), 0.65) : 0;

      // Spear of Longinus throw animation timeline
      const lg = kaiju.activeLonginus;
      const lgT = lg ? lg.elapsed : -1;
      let spearCoil = 0, spearWind = 0, spearThrow = 0, spearFollow = 0;
      if (lg) {
        if (lgT < lg.coilEnd) {
          spearCoil = Math.min(1, lgT / lg.coilEnd);
        } else if (lgT < lg.windupEnd) {
          const u = (lgT - lg.coilEnd) / Math.max(0.01, lg.windupEnd - lg.coilEnd);
          spearWind = u * u * (3 - 2 * u);
        } else if (lgT < lg.releaseAt) {
          const u = (lgT - lg.windupEnd) / Math.max(0.01, lg.releaseAt - lg.windupEnd);
          spearThrow = u * u;
        } else {
          const u = Math.min(1, (lgT - lg.releaseAt) / 0.38);
          spearFollow = 1 - u * u;
        }
      }

      // Aggressive squat-leap air pose blend
      const airB = kaiju.isLeaping || kaiju.y > 4 ? Math.min(1, Math.max(0.15, (kaiju.y || 0) / 36)) : 0;
      const grounded = 1 - airB;
      const rawWalkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx || 0, kaiju.vz || 0) > 4 ? 1 : 0)) * grounded;
      const sprintInt = (kaiju.sprintIntensity || 0) * grounded;
      const walkCycle = kaiju.walkPhase || 0;
      const stride = Math.sin(walkCycle) * rawWalkInt;
      const strideOpp = -stride;

      const breathIdle = (0.5 + 0.5 * Math.sin(time * (2.2 + berserk * 2.2))) * Math.max(0.18, 1 - rawWalkInt * 0.65) * grounded;
      const breathRise = breathIdle * (1.2 + berserk * 0.9);
      const feralShake = berserk > 0.15 ? Math.sin(time * 44) * 0.012 * berserk : 0;

      const walkBounce = -Math.abs(Math.cos(walkCycle)) * (2.4 + sprintInt * 2.6) * rawWalkInt;
      const leapSquatPitch = airB * 0.32;
      const spearPitchMod = lg ? (-0.34 * spearWind + 0.94 * spearThrow + 0.72 * spearFollow) : 0;
      const roarPitch = roaring * (-0.28 + transBurst * 0.12);
      const feralLean = 0.22 + walkAmtLean(rawWalkInt, sprintInt, berserk);

      function walkAmtLean(w, sp, bz) {
        return w * (0.08 + sp * 0.24) + bz * (0.14 + sp * 0.14);
      }

      const bodyPitch = feralLean + leapSquatPitch + roarPitch + spearPitchMod;
      const bodyRoll = (stride * (0.045 + sprintInt * 0.055) * (1 - airB)) + (meleeSide * meleeWave * 0.10) + feralShake;
      const bodyYaw = kaiju.yaw - stride * (0.04 + sprintInt * 0.06) * (1 - airB);

      const upperTwistYaw = lg
        ? (-0.64 * spearWind + 0.58 * spearThrow + 0.44 * spearFollow)
        : melee > 0
          ? (-meleeSide * 0.52 * meleeWave)
          : (stride * (0.11 + sprintInt * 0.16 + berserk * 0.08) * (1 - airB));

      const pivotY = (kaiju.y || 0) + 102 + walkBounce - airB * 18;
      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const cp = Math.cos(bodyPitch), sp = Math.sin(bodyPitch);
      const cr = Math.cos(bodyRoll), sr = Math.sin(bodyRoll);
      const cUp = Math.cos(upperTwistYaw), sUp = Math.sin(upperTwistYaw);

      const bpX = (f, u, l) => {
        const lr = l * cr - u * sr;
        const ur = u * cr + l * sr;
        const fp = f * cp + ur * sp;
        return kaiju.x + sinY * fp + rightX * lr;
      };
      const bpY = (f, u, l) => {
        const ur = u * cr + l * sr;
        return pivotY + (-f * sp + ur * cp);
      };
      const bpZ = (f, u, l) => {
        const lr = l * cr - u * sr;
        const ur = u * cr + l * sr;
        const fp = f * cp + ur * sp;
        return kaiju.z + cosY * fp + rightZ * lr;
      };

      const upX = (f, u, l) => bpX(f * cUp - l * sUp, u, l * cUp + f * sUp);
      const upY = (f, u, l) => bpY(f * cUp - l * sUp, u, l * cUp + f * sUp);
      const upZ = (f, u, l) => bpZ(f * cUp - l * sUp, u, l * cUp + f * sUp);

      const purpR = Math.min(1, PURP_R + berserk * 0.08);
      const purpG = Math.max(0.06, PURP_G - berserk * 0.04);
      const purpB = Math.min(1, PURP_B + berserk * 0.06);
      const greenEm = 0.55 + berserk * 1.45;
      const eyeR = berserk > 0.4 ? 1.0 : GREEN_R;
      const eyeG = berserk > 0.4 ? 0.92 : GREEN_G;
      const eyeB = berserk > 0.4 ? 0.25 : GREEN_B;

      // Ground shadow under feet
      const shadowScale = Math.max(0.24, 1 - (kaiju.y || 0) / 360);
      renderer.pushCylinder(kaiju.x, 0.45, kaiju.z, 0, 0, 0, 42 * shadowScale, 0.35, 42 * shadowScale, 0.03, 0.02, 0.06, 0.44, 0);

      // 1. NARROW V-SHAPED PELVIS & SIDE HIP PYLONS
      renderer.pushHiSphere(bpX(0, 0, 0), bpY(0, 0, 0), bpZ(0, 0, 0), 19.2, 13.5, 15.5, CHAR_R, CHAR_G, CHAR_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
      drawPlateAngled(renderer, bpX(5.5, -2.5, 0), bpY(5.5, -2.5, 0), bpZ(5.5, -2.5, 0), bodyYaw, bodyPitch + 0.14, bodyRoll, 7.8, 12.2, 13.5, purpR, purpG, purpB, 0);
      for (const side of SIDE_PAIR) {
        renderer.pushWedge(
          bpX(-0.5, -5.5, side * (10.0 + armorSplit * 1.8)),
          bpY(-0.5, -5.5, side * (10.0 + armorSplit * 1.8)),
          bpZ(-0.5, -5.5, side * (10.0 + armorSplit * 1.8)),
          bodyYaw - side * 0.22, bodyPitch, bodyRoll - side * (0.28 + armorSplit * 0.22),
          4.8, 13.5, 12.2, purpR, purpG, purpB, 1, 0
        );
        // Orange hip vent trim
        drawPlateAngled(renderer, bpX(2.5, 2.5, side * (9.5 + armorSplit * 1.5)), bpY(2.5, 2.5, side * (9.5 + armorSplit * 1.5)), bpZ(2.5, 2.5, side * (9.5 + armorSplit * 1.5)), bodyYaw, bodyPitch, bodyRoll, 3.2, 5.2, 7.5, ORANGE_R, ORANGE_G, ORANGE_B, 0.25);
      }

      // 2. ELONGATED LANKY LEGS (Thigh 42 + Shin 54, aggressive high-knee squat leap when airborne!)
      for (const side of SIDE_PAIR) {
        const legSin = Math.sin(walkCycle + (side > 0 ? 0 : Math.PI));
        const legCos = Math.cos(walkCycle + (side > 0 ? 0 : Math.PI));
        const kneeLift = Math.max(0, legSin);
        const plantThrust = lg ? (side < 0 ? 1 : -1) * (0.58 * Math.max(spearWind, spearThrow)) : 0;

        // Ground stride (forward knee drive, long trailing shin flex) vs Air Squat Leap (feet tucked HIGH beneath knees!)
        const thighFwdWalk = (legSin * 21.0 + kneeLift * 14.5) * rawWalkInt + plantThrust * 22;
        const thighUpWalk = (-42 + kneeLift * 15.5) * rawWalkInt + (-42) * (1 - rawWalkInt);
        const ankleFwdWalk = (legSin * 24.0 - Math.max(0, legCos) * (16 + sprintInt * 12)) * rawWalkInt + plantThrust * 34;
        const ankleUpWalk = (-96 + kneeLift * 22.0 + Math.max(0, -legCos) * 9.0) * rawWalkInt + (-96) * (1 - rawWalkInt);

        // Aggressive anime Eva airborne squat pose: knees raised high toward chest, feet tucked tightly up under knees!
        const sqKneeF = 30.0;
        const sqKneeU = -10.0;
        const sqAnkleF = 11.0;
        const sqAnkleU = -44.0;

        const hipF = 0, hipU = -1, hipL = side * 8.6;
        const kneeF = thighFwdWalk * (1 - airB) + sqKneeF * airB;
        const kneeU = thighUpWalk * (1 - airB) + sqKneeU * airB;
        const kneeL = side * (9.2 + airB * 3.8);

        const ankleF = ankleFwdWalk * (1 - airB) + sqAnkleF * airB;
        const ankleU = ankleUpWalk * (1 - airB) + sqAnkleU * airB;
        const ankleL = side * (9.6 + airB * 3.4);

        const hx = bpX(hipF, hipU, hipL), hy = bpY(hipF, hipU, hipL), hz = bpZ(hipF, hipU, hipL);
        const kx = bpX(kneeF, kneeU, kneeL), ky = bpY(kneeF, kneeU, kneeL), kz = bpZ(kneeF, kneeU, kneeL);
        const ax = bpX(ankleF, ankleU, ankleL), ay = bpY(ankleF, ankleU, ankleL), az = bpZ(ankleF, ankleU, ankleL);

        // Hip & Knee dark biomechanical spheres
        renderer.pushSphere(hx, hy, hz, 10.6, 10.6, 10.6, CHAR_R, CHAR_G, CHAR_B, 1, 0, bodyYaw);
        renderer.pushSphere(kx, ky, kz, 9.2, 9.4, 9.6, CHAR_R, CHAR_G, CHAR_B, 1, 0, bodyYaw);

        // Lanky purple thigh + glowing green crack-seam when Berserk
        drawLimbCap(renderer, hx, hy, hz, kx, ky, kz, 9.8, 10.8, CHAR_R, CHAR_G, CHAR_B, 0);
        drawLimbBox(renderer, hx, hy, hz, kx, ky, kz, 10.4 + armorSplit * 1.6, 11.4, purpR, purpG, purpB, 0, 0, 0.88);
        if (berserk > 0.12) {
          drawLimbCap(renderer, hx, hy, hz, kx, ky, kz, 6.2, 6.2, FLESH_R, GREEN_G * 0.4, 0.14, 0.65 * berserk, 0.84);
        }

        // Extra-long slender Eva shin + signature forward-angled triangular knee fin!
        drawLimbCap(renderer, kx, ky, kz, ax, ay, az, 7.6, 8.2, CHAR_R, CHAR_G, CHAR_B, 0);
        drawLimbBox(renderer, kx, ky, kz, ax, ay, az, 8.6 + armorSplit * 1.2, 9.6, purpR, purpG, purpB, 0, 0, 0.90);
        drawLimbBox(renderer, kx, ky, kz, ax, ay, az, 3.2, 10.2, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.45, 0, 0.56);
        renderer.pushWedge(kx, ky + 3, kz, bodyYaw, bodyPitch + 0.24, bodyRoll, 6.4, 15.0, 9.8, purpLitR(purpR, berserk), PURP_LIT_G, PURP_LIT_B, 1, 0);

        // Pointed Evangelion 3-part cybernetic boot & armored instep
        const toePitch = bodyPitch + (airB > 0.2 ? 0.55 * airB : 0);
        const soleX = bpX(ankleF + 5.5, ankleU - 4.0, ankleL);
        const soleY = bpY(ankleF + 5.5, ankleU - 4.0, ankleL);
        const soleZ = bpZ(ankleF + 5.5, ankleU - 4.0, ankleL);
        drawPlateAngled(renderer, soleX, soleY, soleZ, bodyYaw, toePitch, bodyRoll, 8.2, 4.2, 18.5, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0);
        renderer.pushWedge(bpX(ankleF + 1.5, ankleU - 2.5, ankleL), bpY(ankleF + 1.5, ankleU - 2.5, ankleL), bpZ(ankleF + 1.5, ankleU - 2.5, ankleL), bodyYaw, toePitch + 1.15, bodyRoll, 7.2, 14.5, 8.2, WHITE_R, WHITE_G, WHITE_B, 1, 0);
      }

      // 3. WASP WAIST / SEGMENTED BIOMECHANICAL ABDOMEN (4 arched charcoal rib segments)
      for (let r = 0; r < 4; r++) {
        const u = 6.5 + r * 5.6;
        const w = 15.8 - r * 0.35 + (r === 3 ? 1.2 : 0);
        const fShift = r * 0.9;
        const rwFrac = r / 3;
        const sx = upX(fShift * rwFrac + (1 - rwFrac) * 0.5, u, 0);
        const sy = upY(fShift * rwFrac + (1 - rwFrac) * 0.5, u, 0);
        const sz = upZ(fShift * rwFrac + (1 - rwFrac) * 0.5, u, 0);
        renderer.pushHiSphere(sx, sy, sz, w, 6.2, 14.0, r % 2 === 0 ? CHAR_R : PURP_DK_R, r % 2 === 0 ? CHAR_G : PURP_DK_G, r % 2 === 0 ? CHAR_B : PURP_DK_B, 1, 0, bodyYaw + upperTwistYaw * rwFrac, bodyPitch + 0.10, bodyRoll);
        if (berserk > 0.15) {
          renderer.pushGlowSphere(sx, sy, sz, w * 0.85, 3.2, 12.2, GREEN_R, GREEN_G, GREEN_B, 0.32 * berserk, 1.8);
        }
      }

      // 4. HUNCHED EVANGELION THORAX, S2 CORE, SPLITTING PEC PLATES & DORSAL ENTRY PLUG
      const chestY = 38.0 + breathRise;
      const twistYaw = bodyYaw + upperTwistYaw;
      // Muscular crimson inner core revealed when chest plates crack open during Berserk!
      renderer.pushHiSphere(upX(2.5, chestY, 0), upY(2.5, chestY, 0), upZ(2.5, chestY, 0), 27.0, 22.5, 21.5, berserk > 0.2 ? FLESH_R : CHAR_R, berserk > 0.2 ? FLESH_G : CHAR_G, berserk > 0.2 ? FLESH_B : CHAR_B, 1, berserk * 0.35, twistYaw, bodyPitch, bodyRoll);
      // Exposed Glowing Red-Orange S2 Core inside sternum cavity
      const coreR = 9.2 + armorSplit * 2.8 + breathIdle * 0.8;
      const coreX = upX(11.5, chestY - 1.0, 0), coreY = upY(11.5, chestY - 1.0, 0), coreZ = upZ(11.5, chestY - 1.0, 0);
      renderer.pushGlowSphere(coreX, coreY, coreZ, coreR, coreR, coreR, 1.0, 0.24 + berserk * 0.14, 0.08, 0.92, 2.2);
      renderer.pushSphere(coreX, coreY, coreZ, coreR * 0.62, coreR * 0.62, coreR * 0.62, 1.0, 0.12, 0.06, 1, 1.4);

      // Twin Purple + Neon Green Breastplate Restraint Armor (cracks & wings outward violently on T Berserk!)
      for (const side of SIDE_PAIR) {
        const splitL = side * (8.4 + armorSplit * 6.8);
        const splitF = 9.6 + armorSplit * 3.8;
        const splitU = chestY + 1.0 + armorSplit * 3.2;
        const pYaw = twistYaw - side * (0.20 + armorSplit * 0.42);
        const pRoll = bodyRoll - side * (0.12 + armorSplit * 0.28);
        drawPlateAngled(renderer, upX(splitF, splitU, splitL), upY(splitF, splitU, splitL), upZ(splitF, splitU, splitL), pYaw, bodyPitch + 0.16, pRoll, 13.0, 15.8, 10.6, purpR, purpG, purpB, 0);
        // Diagonal EVA green sternum-to-shoulder stripe
        drawPlateAngled(renderer, upX(splitF + 1.2, splitU + 2.2, splitL + side * 0.8), upY(splitF + 1.2, splitU + 2.2, splitL + side * 0.8), upZ(splitF + 1.2, splitU + 2.2, splitL + side * 0.8), pYaw, bodyPitch + 0.16, pRoll - side * 0.48, 3.8, 13.6, 8.6, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.55);
      }

      // Dorsal Entry Plug Housing & Restraint Vertebrae Spine Fins (crack backward during Berserk!)
      const spinePull = armorSplit * 4.8;
      renderer.pushCapsule(upX(-10.5 - spinePull * 0.5, chestY + 4.5, 0), upY(-10.5 - spinePull * 0.5, chestY + 4.5, 0), upZ(-10.5 - spinePull * 0.5, chestY + 4.5, 0), twistYaw, bodyPitch - 0.36 - armorSplit * 0.28, bodyRoll, 8.2, 23.0, 9.2, WHITE_R, WHITE_G, WHITE_B, 1, 0);
      for (let d = 0; d < 5; d++) {
        const du = chestY + 12.0 - d * 7.8;
        const df = -11.5 - spinePull - d * 0.5;
        renderer.pushWedge(upX(df, du, 0), upY(df, du, 0), upZ(df, du, 0), twistYaw, bodyPitch - 0.85 - armorSplit * 0.25, bodyRoll, 3.8, 9.5 + (d === 0 ? 3.5 : 0), 7.5, d === 0 ? ORANGE_R : purpR, d === 0 ? ORANGE_G : purpG, d === 0 ? ORANGE_B : purpB, 1, 0);
      }
      if (armorSplit > 0.15) {
        renderer.pushGlowCylinder(upX(-8.5, chestY + 4.0, 0), upY(-8.5, chestY + 4.0, 0), upZ(-8.5, chestY + 4.0, 0), twistYaw, bodyPitch - 0.4, bodyRoll, 4.5, 22.0, 4.5, GREEN_R, GREEN_G, GREEN_B, 0.55 * Math.min(1, armorSplit), 2.0);
      }

      // Flared Collar Gorget (Orange/Green neck rim)
      drawPlateAngled(renderer, upX(4.8, chestY + 11.2, 0), upY(4.8, chestY + 11.2, 0), upZ(4.8, chestY + 11.2, 0), twistYaw, bodyPitch + 0.34, bodyRoll, 16.5, 5.4, 15.0, ORANGE_R, ORANGE_G, ORANGE_B, 0.22);

      // 5. ICONIC TOWERING SHOULDER PYLONS (cracking outward on T Berserk!) & LANKY ARMS
      let rHandWorld = null;
      for (const side of SIDE_PAIR) {
        const shF = 2.8, shU = chestY + 7.5, shL = side * 19.0;
        const sx = upX(shF, shU, shL), sy = upY(shF, shU, shL), sz = upZ(shF, shU, shL);
        renderer.pushSphere(sx, sy, sz, 11.2, 11.2, 11.2, CHAR_R, CHAR_G, CHAR_B, 1, 0, twistYaw);

        // Towering Wing-like Shoulder Pylon with green stripe + top orange restraint vent + Berserk outward split!
        const pyRoll = bodyRoll - side * (0.14 + armorSplit * 0.34);
        const pyPitch = bodyPitch - 0.12 - armorSplit * 0.18;
        const pyU = chestY + 25.0 + armorSplit * 4.5;
        const pyL = side * (24.5 + armorSplit * 6.5);
        const pyF = 1.5 - armorSplit * 2.5;
        const px = upX(pyF, pyU, pyL), py = upY(pyF, pyU, pyL), pz = upZ(pyF, pyU, pyL);
        drawPlateAngled(renderer, px, py, pz, twistYaw, pyPitch, pyRoll, 6.8, 41.0, 14.0, purpR, purpG, purpB, 0);
        // White & neon-green pylon upper stripe & glowing signal-orange top cap blade
        drawPlateAngled(renderer, upX(pyF + 0.5, pyU + 9.0, pyL + side * 1.4), upY(pyF + 0.5, pyU + 9.0, pyL + side * 1.4), upZ(pyF + 0.5, pyU + 9.0, pyL + side * 1.4), twistYaw, pyPitch, pyRoll, 3.2, 17.5, 11.5, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.65);
        renderer.pushWedge(upX(pyF - 1.0, pyU + 19.0, pyL - side * 1.8), upY(pyF - 1.0, pyU + 19.0, pyL - side * 1.8), upZ(pyF - 1.0, pyU + 19.0, pyL - side * 1.8), twistYaw, pyPitch, pyRoll, 6.2, 13.5, 12.6, ORANGE_R, ORANGE_G, ORANGE_B, 1, 0.25);
        if (armorSplit > 0.15) {
          renderer.pushGlowCylinder(upX(pyF, pyU + 10.0, pyL - side * 3.5), upY(pyF, pyU + 10.0, pyL - side * 3.5), upZ(pyF, pyU + 10.0, pyL - side * 3.5), twistYaw, pyPitch, pyRoll, 2.8, 28.0, 2.8, 1.0, 0.28, 0.22, 0.65 * Math.min(1, armorSplit), 2.0);
        }

        // Lanky Arm Articulation (Walk counter-swing, Squat-leap flare, Claw Slash, or Spear of Longinus Windup/Throw!)
        const armSin = Math.sin(walkCycle + (side > 0 ? Math.PI : 0));
        let elbF = 2.0 + armSin * (14.0 + sprintInt * 9.0) * rawWalkInt + airB * 8.0 + berserk * 6.0;
        let elbU = chestY - 19.0 + Math.abs(armSin) * 5.0 * rawWalkInt + airB * 10.0;
        let elbL = side * (22.0 + airB * 8.0 + berserk * 4.0);
        let wrF = 14.0 + armSin * (22.0 + sprintInt * 14.0) * rawWalkInt + airB * 20.0 + berserk * 10.0;
        let wrU = chestY - 36.0 + armSin * 11.0 * rawWalkInt + airB * 22.0;
        let wrL = side * (19.0 + airB * 6.0 + berserk * 4.0);

        if (lg && side > 0) {
          // Right arm manifests Spear coils -> winds WAY back overhead javelin style -> whips wildly forward on release!
          if (lgT < lg.coilEnd) {
            elbF = 12.0; elbU = chestY + 2.0; elbL = 26.0;
            wrF = 24.0; wrU = chestY + 20.0; wrL = 28.0;
          } else if (lgT < lg.windupEnd) {
            elbF = -14.0 * spearWind + 12.0 * (1 - spearWind);
            elbU = chestY + 22.0 * spearWind + 2.0 * (1 - spearWind);
            elbL = 24.0;
            wrF = -30.0 * spearWind + 24.0 * (1 - spearWind);
            wrU = chestY + 34.0 * spearWind + 20.0 * (1 - spearWind);
            wrL = 21.0;
          } else {
            const pF = spearThrow > 0 ? spearThrow : (1 - spearFollow);
            elbF = -14.0 + 38.0 * pF;
            elbU = chestY + 22.0 - 10.0 * pF;
            elbL = 24.0 - 6.0 * pF;
            wrF = -30.0 + 74.0 * pF;
            wrU = chestY + 34.0 - 30.0 * pF;
            wrL = 21.0 - 8.0 * pF;
          }
        } else if (lg && side < 0) {
          // Left arm aims aggressively forward as counterbalance during Spear windup & throw!
          const aimB = Math.max(spearCoil * 0.6, spearWind, spearThrow);
          elbF = 20.0 * aimB; elbU = chestY - 4.0 * aimB; elbL = -16.0;
          wrF = 42.0 * aimB; wrU = chestY + 6.0 * aimB; wrL = -9.0;
        } else if (melee > 0 && side === meleeSide) {
          const swingArc = Math.sin(melee * Math.PI);
          elbF = 22.0 * swingArc; elbU = chestY - 6.0; elbL = side * 24.0 * (1 - swingArc * 0.45);
          wrF = 48.0 * swingArc; wrU = chestY - 2.0; wrL = side * (22.0 - swingArc * 24.0);
        } else if (roaring > 0.1) {
          elbF = 8.0; elbU = chestY - 12.0; elbL = side * 28.0;
          wrF = 20.0; wrU = chestY - 22.0 + transBurst * 12.0; wrL = side * 32.0;
        }

        const ex = upX(elbF, elbU, elbL), ey = upY(elbF, elbU, elbL), ez = upZ(elbF, elbU, elbL);
        const wx = upX(wrF, wrU, wrL), wy = upY(wrF, wrU, wrL), wz = upZ(wrF, wrU, wrL);
        if (side > 0) rHandWorld = { x: wx, y: wy, z: wz };

        // Upper arm (signal orange upper cuff + charcoal joint + purple bicep)
        drawLimbCap(renderer, sx, sy, sz, ex, ey, ez, 6.8, 7.2, CHAR_R, CHAR_G, CHAR_B, 0);
        drawLimbBox(renderer, sx, sy, sz, ex, ey, ez, 7.4, 7.8, purpR, purpG, purpB, 0, 0, 0.72);
        drawPlateAngled(renderer, (sx + ex) * 0.5, (sy + ey) * 0.5, (sz + ez) * 0.5, twistYaw, bodyPitch, bodyRoll, 7.8, 5.2, 8.2, ORANGE_R, ORANGE_G, ORANGE_B, 0.15);
        renderer.pushSphere(ex, ey, ez, 7.4, 7.4, 7.4, CHAR_R, CHAR_G, CHAR_B, 1, 0, twistYaw);

        // Long forearm gauntlet + green stripe + flared elbow blade fin
        drawLimbCap(renderer, ex, ey, ez, wx, wy, wz, 7.4, 8.0, purpR, purpG, purpB, 0);
        drawLimbBox(renderer, ex, ey, ez, wx, wy, wz, 3.2, 8.6, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.45, 0, 0.64);
        renderer.pushWedge(ex, ey + 2, ez, twistYaw, bodyPitch - 0.55, bodyRoll, 4.2, 9.5, 6.2, WHITE_R, WHITE_G, WHITE_B, 1, 0);

        // Reaching feral 4-claw predator hand
        renderer.pushSphere(wx, wy, wz, 6.0, 6.0, 6.4, PURP_DK_R, PURP_DK_G, PURP_DK_B, 1, 0, twistYaw);
        for (let cl = -1; cl <= 1; cl++) {
          const cfX = upX(wrF + 6.5, wrU - 2.0, wrL + cl * 2.2);
          const cfY = upY(wrF + 6.5, wrU - 2.0, wrL + cl * 2.2);
          const cfZ = upZ(wrF + 6.5, wrU - 2.0, wrL + cl * 2.2);
          drawLimbCap(renderer, wx, wy, wz, cfX, cfY, cfZ, 1.8, 1.8, STEEL_R, STEEL_G, STEEL_B, berserk * 0.35, 1.15);
        }
      }
      if (rHandWorld) kaiju.spearHandPos = rHandWorld;

      // 6. FORWARD-THRUST NECK CABLES & ANGULAR UNIT-01 DEMON HEAD WITH HORN & UNHINGING BERSERK JAW
      const neckU = chestY + 11.5;
      const headF = 11.5, headU = neckU + 13.0;
      const nx0 = upX(4.5, neckU, 0), ny0 = upY(4.5, neckU, 0), nz0 = upZ(4.5, neckU, 0);
      const hx0 = upX(headF, headU, 0), hy0 = upY(headF, headU, 0), hz0 = upZ(headF, headU, 0);
      drawLimbCap(renderer, nx0, ny0, nz0, hx0, hy0, hz0, 7.8, 8.6, CHAR_R, CHAR_G, CHAR_B, 0);
      for (const side of SIDE_PAIR) {
        drawLimbCap(
          renderer,
          upX(3.5, neckU - 1.5, side * 4.4), upY(3.5, neckU - 1.5, side * 4.4), upZ(3.5, neckU - 1.5, side * 4.4),
          upX(headF - 2.5, headU - 3.0, side * 4.2), upY(headF - 2.5, headU - 3.0, side * 4.2), upZ(headF - 2.5, headU - 3.0, side * 4.2),
          2.4, 2.4, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0
        );
      }

      const headPitch = bodyPitch + 0.14 - roaring * 0.42;
      const craniumF = headF + 2.5, craniumU = headU + 2.5;
      // Narrow Elongated Helmet Cranium + Forward Snout + Ear Cheek Fins
      drawPlateAngled(renderer, upX(craniumF, craniumU, 0), upY(craniumF, craniumU, 0), upZ(craniumF, craniumU, 0), twistYaw, headPitch, bodyRoll, 11.0, 11.8, 20.5, purpR, purpG, purpB, 0);
      renderer.pushWedge(upX(craniumF + 5.5, craniumU - 1.0, 0), upY(craniumF + 5.5, craniumU - 1.0, 0), upZ(craniumF + 5.5, craniumU - 1.0, 0), twistYaw, headPitch + 1.25, bodyRoll, 7.8, 16.5, 9.0, purpLitR(purpR, berserk), PURP_LIT_G, PURP_LIT_B, 1, 0);
      for (const side of SIDE_PAIR) {
        // Slanted lateral helmet cheek blades & white/purple ear vents
        drawPlateAngled(renderer, upX(craniumF - 3.5, craniumU + 1.5, side * 5.8), upY(craniumF - 3.5, craniumU + 1.5, side * 5.8), upZ(craniumF - 3.5, craniumU + 1.5, side * 5.8), twistYaw - side * 0.25, headPitch - 0.18, bodyRoll - side * 0.18, 2.6, 10.5, 13.5, WHITE_R, WHITE_G, WHITE_B, 0);
        // Glowing menacing Unit-01 slit eyes under fierce brow crest
        drawPlateAngled(renderer, upX(craniumF + 7.2, craniumU + 1.2, side * 3.1), upY(craniumF + 7.2, craniumU + 1.2, side * 3.1), upZ(craniumF + 7.2, craniumU + 1.2, side * 3.1), twistYaw - side * 0.28, headPitch + 0.10, bodyRoll + side * 0.22, 3.6, 2.2, 4.2, eyeR, eyeG, eyeB, 2.8);
      }

      // SIGNATURE SWEPT FOREHEAD HORN + Sagittal Neon-Green Crown Crest
      renderer.pushWedge(upX(craniumF + 7.8, craniumU + 5.5, 0), upY(craniumF + 7.8, craniumU + 5.5, 0), upZ(craniumF + 7.8, craniumU + 5.5, 0), twistYaw, headPitch + 0.34, bodyRoll, 2.5, 24.5, 6.8, purpLitR(purpR, berserk), PURP_LIT_G, PURP_LIT_B, 1, 0);
      drawPlateAngled(renderer, upX(craniumF + 2.5, craniumU + 6.5, 0), upY(craniumF + 2.5, craniumU + 6.5, 0), upZ(craniumF + 2.5, craniumU + 6.5, 0), twistYaw, headPitch, bodyRoll, 2.0, 5.8, 15.5, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.85);

      // UNHINGING RESTRAINT MANDIBLE & FORCED-OPEN BERSERK JAW WITH FANGS + CRIMSON TENDONS
      const jawAngle = 0.05 + jawOpen * 0.68;
      const jawPivotF = headF + 1.0, jawPivotU = headU - 3.0;
      const jawCenterF = jawPivotF + Math.cos(jawAngle) * 5.8;
      const jawCenterU = jawPivotU - Math.sin(jawAngle) * 5.8 - 1.5;
      drawPlateAngled(renderer, upX(jawCenterF, jawCenterU, 0), upY(jawCenterF, jawCenterU, 0), upZ(jawCenterF, jawCenterU, 0), twistYaw, headPitch + jawAngle, bodyRoll, 8.2, 4.6, 14.8, WHITE_R, WHITE_G, WHITE_B, 0);
      // Neon-green iconic EVA chin block!
      drawPlateAngled(renderer, upX(jawCenterF + Math.cos(jawAngle) * 6.2, jawCenterU - Math.sin(jawAngle) * 5.5, 0), upY(jawCenterF + Math.cos(jawAngle) * 6.2, jawCenterU - Math.sin(jawAngle) * 5.5, 0), upZ(jawCenterF + Math.cos(jawAngle) * 6.2, jawCenterU - Math.sin(jawAngle) * 5.5, 0), twistYaw, headPitch + jawAngle, bodyRoll, 5.2, 3.6, 4.4, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.65);

      if (jawOpen > 0.14) {
        // Upper & lower teeth rows + crimson-flesh inner throat glow + snapped jaw muscle tendons!
        drawPlateAngled(renderer, upX(jawPivotF + 6.5, jawPivotU - 0.5, 0), upY(jawPivotF + 6.5, jawPivotU - 0.5, 0), upZ(jawPivotF + 6.5, jawPivotU - 0.5, 0), twistYaw, headPitch, bodyRoll, 6.2, 2.0, 9.2, WHITE_R, WHITE_G, WHITE_B, 0.25);
        drawPlateAngled(renderer, upX(jawCenterF + 1.8, jawCenterU + 2.2, 0), upY(jawCenterF + 1.8, jawCenterU + 2.2, 0), upZ(jawCenterF + 1.8, jawCenterU + 2.2, 0), twistYaw, headPitch + jawAngle, bodyRoll, 5.8, 2.0, 9.2, WHITE_R, WHITE_G, WHITE_B, 0.25);
        renderer.pushGlowSphere(upX(jawPivotF + 4.0, jawPivotU - 2.0, 0), upY(jawPivotF + 4.0, jawPivotU - 2.0, 0), upZ(jawPivotF + 4.0, jawPivotU - 2.0, 0), 4.6 * jawOpen, 4.6 * jawOpen, 5.2 * jawOpen, 1.0, 0.14, 0.22, 0.85 * jawOpen, 2.0);
        for (const side of SIDE_PAIR) {
          drawLimbCap(
            renderer,
            upX(jawPivotF, jawPivotU, side * 3.6), upY(jawPivotF, jawPivotU, side * 3.6), upZ(jawPivotF, jawPivotU, side * 3.6),
            upX(jawCenterF, jawCenterU + 1.5, side * 3.4), upY(jawCenterF, jawCenterU + 1.5, side * 3.4), upZ(jawCenterF, jawCenterU + 1.5, side * 3.4),
            1.6, 1.6, FLESH_R, FLESH_G, FLESH_B, 0.35
          );
        }
      }

      // Render active Spear of Longinus (twin spiraling coils -> wound-back straight red spear -> map-crossing streak!)
      if (lg) {
        const handler = window.Kaiju3D.Abilities;
        if (handler) {
          // Handled automatically by specialAbilities3d renderSpecialEffects via gameLoop/KaijuInstance3D, keeping fallback clean
        }
      }
    }
  });

  function purpLitR(pR, bz) {
    return Math.min(1, pR + 0.12 + bz * 0.08);
  }
})();
