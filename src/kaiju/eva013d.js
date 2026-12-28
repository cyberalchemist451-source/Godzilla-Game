window.Kaiju3D = window.Kaiju3D || {};

/**
 * Evangelion Unit-01 (EVA-01) — Neon Genesis Evangelion Test Type-01
 * High-polygon anime-authentic sculpted armor build (~220+ primitives per frame):
 * - Upright poised neutral stance (no excessive forward hunch until stride/sprint/berserk)
 * - 6-segment tapered biomechanical wasp-waist & layered V-chest armor with recessed Core & collar chevrons
 * - Compound sculpted purple shoulder pylons (blade-tapered crests, dark vents, green & orange inlay strips, progressive-knife hatch)
 * - Multi-plate thigh/calf/knee armor with ankle hydraulic pistons & pointed 3-part Evangelion boots
 * - Detailed demon head with brow plates, recessed eye sockets, slanted visor slits, swept-upward beveled horn, ear fins & articulated individual fangs during Berserk jaw unhinge
 * - Multi-phalanx 5-finger clawed hands, Spacebar squat-tuck leap, T armor-splitting Berserk (2x sprint), and B Spear of Longinus throw.
 */
(function () {
  const SIDE_PAIR = [-1, 1];

  const PURP_R = 0.29, PURP_G = 0.12, PURP_B = 0.56;
  const PURP_LIT_R = 0.43, PURP_LIT_G = 0.22, PURP_LIT_B = 0.72;
  const PURP_DK_R = 0.15, PURP_DK_G = 0.065, PURP_DK_B = 0.32;
  const GREEN_R = 0.20, GREEN_G = 0.96, GREEN_B = 0.30;
  const ORANGE_R = 0.96, ORANGE_G = 0.44, ORANGE_B = 0.08;
  const CHAR_R = 0.095, CHAR_G = 0.095, CHAR_B = 0.135;
  const STEEL_R = 0.64, STEEL_G = 0.68, STEEL_B = 0.74;
  const WHITE_R = 0.91, WHITE_G = 0.92, WHITE_B = 0.95;
  const FLESH_R = 0.64, FLESH_G = 0.06, FLESH_B = 0.12;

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

  function drawLimbHi(renderer, ax, ay, az, bx, by, bz, sx, sz, r, g, b, emissive = 0, pad = 1.08) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(Math.hypot(dx, dz), dy);
    renderer.pushHiSphere((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5, sx, len * pad, sz, r, g, b, 1, emissive, yaw, pitch, 0);
  }

  function drawPlateAngled(renderer, px, py, pz, yaw, pitch, roll, sx, sy, sz, r, g, b, emissive = 0) {
    renderer.pushBox(px, py, pz, sx, sy, sz, r, g, b, 1, emissive, yaw, pitch, roll);
  }

  function purpLitR(pR, bz) {
    return Math.min(1, pR + 0.13 + bz * 0.08);
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'eva01',
    name: 'EVA-01',
    title: 'Test Type-01 · Berserk',
    description: 'High-detail Evangelion Unit-01 with upright poised stance, squat-tuck leap (Space, sprint multiplies distance), armor-splitting Berserk awakening (T, doubles sprint & forced-open roar), feral slashes (Click), and Spear of Longinus map-erasing lance throw (B).',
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
      height: 194,
      mouthHeight: 164,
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
      cameraTargetY: 78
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

      const airB = kaiju.isLeaping || kaiju.y > 4 ? Math.min(1, Math.max(0.15, (kaiju.y || 0) / 36)) : 0;
      const grounded = 1 - airB;
      const rawWalkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx || 0, kaiju.vz || 0) > 4 ? 1 : 0)) * grounded;
      const sprintInt = (kaiju.sprintIntensity || 0) * grounded;
      const walkCycle = kaiju.walkPhase || 0;
      const stride = Math.sin(walkCycle) * rawWalkInt;

      const breathIdle = (0.5 + 0.5 * Math.sin(time * (2.1 + berserk * 2.3))) * Math.max(0.18, 1 - rawWalkInt * 0.65) * grounded;
      const breathRise = breathIdle * (1.1 + berserk * 0.85);
      const feralShake = berserk > 0.15 ? Math.sin(time * 44) * 0.010 * berserk : 0;

      // Upright poised neutral stance (~2 deg); aggressive forward lean triggers strictly during stride/sprint/berserk/leap/throw
      const walkBounce = -Math.abs(Math.cos(walkCycle)) * (2.2 + sprintInt * 2.6) * rawWalkInt;
      const leapSquatPitch = airB * 0.34;
      const spearPitchMod = lg ? (-0.32 * spearWind + 0.88 * spearThrow + 0.66 * spearFollow) : 0;
      const roarPitch = roaring * (-0.28 + transBurst * 0.12);
      const idlePoisePitch = 0.03 + breathIdle * 0.012;
      const feralDrive = rawWalkInt * (0.14 + sprintInt * 0.22) + berserk * (0.10 + sprintInt * 0.14);

      const bodyPitch = idlePoisePitch + feralDrive + leapSquatPitch + roarPitch + spearPitchMod;
      const bodyRoll = (stride * (0.042 + sprintInt * 0.055) * (1 - airB)) + (meleeSide * meleeWave * 0.09) + feralShake;
      const bodyYaw = kaiju.yaw - stride * (0.04 + sprintInt * 0.06) * (1 - airB);

      const upperTwistYaw = lg
        ? (-0.64 * spearWind + 0.58 * spearThrow + 0.44 * spearFollow)
        : melee > 0
          ? (-meleeSide * 0.52 * meleeWave)
          : (stride * (0.11 + sprintInt * 0.16 + berserk * 0.08) * (1 - airB));

      const pivotY = (kaiju.y || 0) + 104 + walkBounce - airB * 18;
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
      const purpLit = purpLitR(purpR, berserk);
      const greenEm = 0.62 + berserk * 1.45;
      const eyeR = berserk > 0.4 ? 1.0 : GREEN_R;
      const eyeG = berserk > 0.4 ? 0.94 : GREEN_G;
      const eyeB = berserk > 0.4 ? 0.28 : GREEN_B;

      // Ground shadow
      const shadowScale = Math.max(0.24, 1 - (kaiju.y || 0) / 360);
      renderer.pushCylinder(kaiju.x, 0.45, kaiju.z, 0, 0, 0, 42 * shadowScale, 0.35, 42 * shadowScale, 0.03, 0.02, 0.06, 0.44, 0);

      // 1. MULTI-PLATE SCULPTED PELVIS, CODPIECE & HIP RESTRAINT SKIRTS
      renderer.pushHiSphere(bpX(0, 0, 0), bpY(0, 0, 0), bpZ(0, 0, 0), 18.0, 12.8, 14.6, CHAR_R, CHAR_G, CHAR_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
      renderer.pushHiSphere(bpX(3.8, -1.8, 0), bpY(3.8, -1.8, 0), bpZ(3.8, -1.8, 0), 7.8, 13.0, 12.4, purpR, purpG, purpB, 1, 0, bodyYaw, bodyPitch + 0.14, bodyRoll);
      drawPlateAngled(renderer, bpX(6.4, 2.5, 0), bpY(6.4, 2.5, 0), bpZ(6.4, 2.5, 0), bodyYaw, bodyPitch, bodyRoll, 5.2, 2.2, 11.2, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.48);
      drawPlateAngled(renderer, bpX(-5.2, -1.2, 0), bpY(-5.2, -1.2, 0), bpZ(-5.2, -1.2, 0), bodyYaw, bodyPitch - 0.15, bodyRoll, 9.2, 9.5, 6.2, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0);
      for (const side of SIDE_PAIR) {
        renderer.pushWedge(
          bpX(-0.5, -5.5, side * (9.5 + armorSplit * 1.8)),
          bpY(-0.5, -5.5, side * (9.5 + armorSplit * 1.8)),
          bpZ(-0.5, -5.5, side * (9.5 + armorSplit * 1.8)),
          bodyYaw - side * 0.22, bodyPitch, bodyRoll - side * (0.26 + armorSplit * 0.22),
          4.4, 13.5, 11.8, purpR, purpG, purpB, 1, 0
        );
        drawPlateAngled(renderer, bpX(2.0, 2.0, side * (9.0 + armorSplit * 1.4)), bpY(2.0, 2.0, side * (9.0 + armorSplit * 1.4)), bpZ(2.0, 2.0, side * (9.0 + armorSplit * 1.4)), bodyYaw, bodyPitch, bodyRoll, 2.0, 3.4, 7.2, ORANGE_R, ORANGE_G, ORANGE_B, 0.22);
      }

      // 2. HIGH-DETAIL SCULPTED LEGS (Multi-Plate Thighs, Triple Knee Crest, Tapered Calf Swell, Hydraulic Pistons, 3-Part Boots)
      for (const side of SIDE_PAIR) {
        const legSin = Math.sin(walkCycle + (side > 0 ? 0 : Math.PI));
        const legCos = Math.cos(walkCycle + (side > 0 ? 0 : Math.PI));
        const kneeLift = Math.max(0, legSin);
        const plantThrust = lg ? (side < 0 ? 1 : -1) * (0.58 * Math.max(spearWind, spearThrow)) : 0;

        const thighFwdWalk = (legSin * 21.0 + kneeLift * 14.5) * rawWalkInt + plantThrust * 22 + 2.0 * (1 - rawWalkInt);
        const thighUpWalk = (-42 + kneeLift * 15.5) * rawWalkInt + (-42) * (1 - rawWalkInt);
        const ankleFwdWalk = (legSin * 24.0 - Math.max(0, legCos) * (16 + sprintInt * 12)) * rawWalkInt + plantThrust * 34;
        const ankleUpWalk = (-98 + kneeLift * 22.0 + Math.max(0, -legCos) * 9.0) * rawWalkInt + (-98) * (1 - rawWalkInt);

        const sqKneeF = 31.0, sqKneeU = -10.0, sqAnkleF = 11.0, sqAnkleU = -46.0;
        const hipF = 0, hipU = -1, hipL = side * 8.4;
        const kneeF = thighFwdWalk * (1 - airB) + sqKneeF * airB;
        const kneeU = thighUpWalk * (1 - airB) + sqKneeU * airB;
        const kneeL = side * (8.9 + airB * 3.8);
        const ankleF = ankleFwdWalk * (1 - airB) + sqAnkleF * airB;
        const ankleU = ankleUpWalk * (1 - airB) + sqAnkleU * airB;
        const ankleL = side * (9.3 + airB * 3.4);

        const hx = bpX(hipF, hipU, hipL), hy = bpY(hipF, hipU, hipL), hz = bpZ(hipF, hipU, hipL);
        const kx = bpX(kneeF, kneeU, kneeL), ky = bpY(kneeF, kneeU, kneeL), kz = bpZ(kneeF, kneeU, kneeL);
        const ax = bpX(ankleF, ankleU, ankleL), ay = bpY(ankleF, ankleU, ankleL), az = bpZ(ankleF, ankleU, ankleL);

        // Charcoal ball joints & inner biomechanical tendons
        renderer.pushSphere(hx, hy, hz, 10.2, 10.2, 10.2, CHAR_R, CHAR_G, CHAR_B, 1, 0, bodyYaw);
        renderer.pushSphere(kx, ky, kz, 8.8, 9.0, 9.2, CHAR_R, CHAR_G, CHAR_B, 1, 0, bodyYaw);
        renderer.pushSphere(ax, ay, az, 6.2, 6.2, 6.6, CHAR_R, CHAR_G, CHAR_B, 1, 0, bodyYaw);

        // Curved Organic Thigh Musculature + Outer/Front Armored Bevel Plates + Inlay Trim
        drawLimbCap(renderer, hx, hy, hz, kx, ky, kz, 9.2, 10.2, CHAR_R, CHAR_G, CHAR_B, 0);
        drawLimbHi(renderer, hx, hy, hz, kx, ky, kz, 10.4 + armorSplit * 1.5, 11.4, purpR, purpG, purpB, 0, 0.90);
        drawLimbBox(renderer, hx, hy, hz, kx, ky, kz, 7.6, 11.6, purpLit, PURP_LIT_G, PURP_LIT_B, 0, 0, 0.68);
        drawLimbBox(renderer, hx, hy, hz, kx, ky, kz, 2.0, 12.0, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.42, 0, 0.48);
        if (berserk > 0.12) {
          drawLimbCap(renderer, hx, hy, hz, kx, ky, kz, 6.2, 6.2, FLESH_R, GREEN_G * 0.35, 0.14, 0.65 * berserk, 0.84);
        }

        // Triple-Tiered Triangular EVA Knee Crest (Main purple blade + lateral wing guards + white tip crest!)
        renderer.pushWedge(kx, ky + 3, kz, bodyYaw, bodyPitch + 0.24, bodyRoll, 6.2, 16.0, 9.4, purpLit, PURP_LIT_G, PURP_LIT_B, 1, 0);
        renderer.pushWedge(kx, ky + 7.5, kz, bodyYaw, bodyPitch + 0.18, bodyRoll, 3.6, 8.8, 6.2, WHITE_R, WHITE_G, WHITE_B, 1, 0);
        renderer.pushBox(kx, ky + 1.5, kz, 8.2, 5.2, 5.6, CHAR_R, CHAR_G, CHAR_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);

        // Tapered Calf Swell + Greave Armor + Neon-Green Shin Inlay + Twin Ankle Hydraulic Piston Rods
        const calfF = (kneeF * 0.65 + ankleF * 0.35) - 1.5;
        const calfU = kneeU * 0.65 + ankleU * 0.35;
        const cx = bpX(calfF, calfU, kneeL), cy = bpY(calfF, calfU, kneeL), cz = bpZ(calfF, calfU, kneeL);
        drawLimbCap(renderer, kx, ky, kz, ax, ay, az, 6.8, 7.4, CHAR_R, CHAR_G, CHAR_B, 0);
        drawLimbHi(renderer, kx, ky, kz, cx, cy, cz, 9.4 + armorSplit * 1.1, 10.6, purpR, purpG, purpB, 0, 1.08);
        drawLimbBox(renderer, kx, ky, kz, ax, ay, az, 7.6 + armorSplit * 1.1, 8.8, purpR, purpG, purpB, 0, 0, 0.88);
        drawLimbBox(renderer, kx, ky, kz, ax, ay, az, 1.8, 9.4, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.50, 0, 0.62);
        // Posterior ankle metallic hydraulic cylinder rod
        drawLimbCap(renderer, bpX(ankleF - 4.2, ankleU + 14.0, ankleL), bpY(ankleF - 4.2, ankleU + 14.0, ankleL), bpZ(ankleF - 4.2, ankleU + 14.0, ankleL), bpX(ankleF - 3.6, ankleU - 1.5, ankleL), bpY(ankleF - 3.6, ankleU - 1.5, ankleL), bpZ(ankleF - 3.6, ankleU - 1.5, ankleL), 1.8, 1.8, STEEL_R, STEEL_G, STEEL_B, 0);

        // Multi-Segment Pointed Cybernetic Eva Boot (purple heel spar, white instep bridge, beveled obsidian toe)
        const toePitch = bodyPitch + (airB > 0.2 ? 0.55 * airB : 0);
        drawPlateAngled(renderer, bpX(ankleF + 5.2, ankleU - 4.0, ankleL), bpY(ankleF + 5.2, ankleU - 4.0, ankleL), bpZ(ankleF + 5.2, ankleU - 4.0, ankleL), bodyYaw, toePitch, bodyRoll, 7.8, 3.8, 18.2, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0);
        renderer.pushWedge(bpX(ankleF + 1.5, ankleU - 2.4, ankleL), bpY(ankleF + 1.5, ankleU - 2.4, ankleL), bpZ(ankleF + 1.5, ankleU - 2.4, ankleL), bodyYaw, toePitch + 1.15, bodyRoll, 6.8, 14.2, 7.8, WHITE_R, WHITE_G, WHITE_B, 1, 0);
        renderer.pushWedge(bpX(ankleF - 2.2, ankleU - 1.8, ankleL), bpY(ankleF - 2.2, ankleU - 1.8, ankleL), bpZ(ankleF - 2.2, ankleU - 1.8, ankleL), bodyYaw, toePitch - 0.65, bodyRoll, 5.2, 8.2, 5.8, purpR, purpG, purpB, 1, 0);
      }

      // 3. 6-SEGMENT TAPERED BIOMECHANICAL WASP WAIST WITH GREEN VENTRAL RIBS
      for (let r = 0; r < 6; r++) {
        const u = 5.4 + r * 4.2;
        const w = 14.8 - Math.sin((r / 5) * Math.PI) * 1.6 + (r === 5 ? 2.0 : 0);
        const rwFrac = r / 5;
        const fShift = r * 0.55;
        const sx = upX(fShift, u, 0);
        const sy = upY(fShift, u, 0);
        const sz = upZ(fShift, u, 0);
        renderer.pushHiSphere(sx, sy, sz, w, 4.6, 12.8, r % 2 === 0 ? CHAR_R : PURP_DK_R, r % 2 === 0 ? CHAR_G : PURP_DK_G, r % 2 === 0 ? CHAR_B : PURP_DK_B, 1, 0, bodyYaw + upperTwistYaw * rwFrac, bodyPitch + 0.05, bodyRoll);
        if (r > 0 && r < 5) {
          drawPlateAngled(renderer, upX(fShift + 5.8, u, 0), upY(fShift + 5.8, u, 0), upZ(fShift + 5.8, u, 0), bodyYaw + upperTwistYaw * rwFrac, bodyPitch + 0.08, bodyRoll, 4.6, 1.5, 2.2, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.35);
        }
        if (berserk > 0.15) {
          renderer.pushGlowSphere(sx, sy, sz, w * 0.85, 2.4, 11.4, GREEN_R, GREEN_G, GREEN_B, 0.34 * berserk, 1.8);
        }
      }

      // 4. LAYERED V-THORAX, RECESSED OCTAGONAL S2 CORE, BEVELED PEC PLATES, DORSAL ENTRY PLUG & SPINE RIBS
      const chestY = 39.5 + breathRise;
      const twistYaw = bodyYaw + upperTwistYaw;
      renderer.pushHiSphere(upX(2.0, chestY, 0), upY(2.0, chestY, 0), upZ(2.0, chestY, 0), 25.8, 22.4, 20.8, berserk > 0.2 ? FLESH_R : CHAR_R, berserk > 0.2 ? FLESH_G : CHAR_G, berserk > 0.2 ? FLESH_B : CHAR_B, 1, berserk * 0.35, twistYaw, bodyPitch, bodyRoll);

      // Recessed Core Chamber + Glowing Crimson-Orange S2 Core + Steel Ring Bezel
      drawPlateAngled(renderer, upX(10.8, chestY - 0.5, 0), upY(10.8, chestY - 0.5, 0), upZ(10.8, chestY - 0.5, 0), twistYaw, bodyPitch + 0.12, bodyRoll, 8.0, 12.6, 4.8, CHAR_R, CHAR_G, CHAR_B, 0);
      const coreR = 7.0 + armorSplit * 2.8 + breathIdle * 0.7;
      const coreX = upX(11.6, chestY - 1.2, 0), coreY = upY(11.6, chestY - 1.2, 0), coreZ = upZ(11.6, chestY - 1.2, 0);
      renderer.pushGlowSphere(coreX, coreY, coreZ, coreR, coreR, coreR, 1.0, 0.22 + berserk * 0.14, 0.08, 0.88, 2.2);
      renderer.pushSphere(coreX, coreY, coreZ, coreR * 0.58, coreR * 0.58, coreR * 0.58, 1.0, 0.14, 0.06, 1, 1.4);

      // Multi-Strata Pectoral Breastplates (split wildly on T Berserk!)
      for (const side of SIDE_PAIR) {
        const splitL = side * (8.8 + armorSplit * 7.2);
        const splitF = 9.0 + armorSplit * 3.8;
        const splitU = chestY + 1.2 + armorSplit * 3.4;
        const pYaw = twistYaw - side * (0.24 + armorSplit * 0.44);
        const pRoll = bodyRoll - side * (0.14 + armorSplit * 0.28);
        // Sculpted main pec plate + bevel inner plate + lateral rib guard + green/orange inlay lines!
        renderer.pushHiSphere(upX(splitF, splitU, splitL), upY(splitF, splitU, splitL), upZ(splitF, splitU, splitL), 14.5, 16.5, 10.6, purpR, purpG, purpB, 1, 0, pYaw, bodyPitch + 0.14, pRoll);
        drawPlateAngled(renderer, upX(splitF + 1.2, splitU + 0.4, splitL - side * 1.4), upY(splitF + 1.2, splitU + 0.4, splitL - side * 1.4), upZ(splitF + 1.2, splitU + 0.4, splitL - side * 1.4), pYaw, bodyPitch + 0.16, pRoll, 9.2, 12.6, 8.2, purpLit, PURP_LIT_G, PURP_LIT_B, 0);
        drawPlateAngled(renderer, upX(splitF - 4.0, chestY - 2.0, side * (12.8 + armorSplit * 3.2)), upY(splitF - 4.0, chestY - 2.0, side * (12.8 + armorSplit * 3.2)), upZ(splitF - 4.0, chestY - 2.0, side * (12.8 + armorSplit * 3.2)), pYaw - side * 0.4, bodyPitch + 0.1, pRoll, 6.2, 13.5, 9.2, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0);
        drawPlateAngled(renderer, upX(splitF + 2.0, splitU + 2.2, splitL + side * 0.2), upY(splitF + 2.0, splitU + 2.2, splitL + side * 0.2), upZ(splitF + 2.0, splitU + 2.2, splitL + side * 0.2), pYaw, bodyPitch + 0.14, pRoll - side * 0.52, 1.8, 13.8, 7.6, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.65);
        // Sleek signal-orange clavicle trim
        drawPlateAngled(renderer, upX(splitF - 1.4, chestY + 10.6, side * (8.6 + armorSplit * 2.5)), upY(splitF - 1.4, chestY + 10.6, side * (8.6 + armorSplit * 2.5)), upZ(splitF - 1.4, chestY + 10.6, side * (8.6 + armorSplit * 2.5)), twistYaw - side * 0.35, bodyPitch + 0.22, bodyRoll - side * 0.38, 6.4, 3.0, 7.2, ORANGE_R, ORANGE_G, ORANGE_B, 0.22);
      }

      drawPlateAngled(renderer, upX(4.4, chestY + 11.2, 0), upY(4.4, chestY + 11.2, 0), upZ(4.4, chestY + 11.2, 0), twistYaw, bodyPitch + 0.22, bodyRoll, 13.8, 4.2, 13.2, CHAR_R, CHAR_G, CHAR_B, 0);

      // Dorsal Entry Plug Hatch, 8-Segment Spine Crest Fins & Umbilical Cable Socket
      const spinePull = armorSplit * 4.8;
      renderer.pushCapsule(upX(-10.2 - spinePull * 0.5, chestY + 5.0, 0), upY(-10.2 - spinePull * 0.5, chestY + 5.0, 0), upZ(-10.2 - spinePull * 0.5, chestY + 5.0, 0), twistYaw, bodyPitch - 0.34 - armorSplit * 0.28, bodyRoll, 7.6, 22.0, 8.6, WHITE_R, WHITE_G, WHITE_B, 1, 0);
      renderer.pushCylinder(upX(-10.8, chestY - 9.0, 0), upY(-10.8, chestY - 9.0, 0), upZ(-10.8, chestY - 9.0, 0), twistYaw, bodyPitch + Math.PI * 0.5, bodyRoll, 6.8, 4.2, 6.8, STEEL_R, STEEL_G, STEEL_B, 1, 0);
      renderer.pushCylinder(upX(-11.4, chestY - 9.0, 0), upY(-11.4, chestY - 9.0, 0), upZ(-11.4, chestY - 9.0, 0), twistYaw, bodyPitch + Math.PI * 0.5, bodyRoll, 4.4, 4.6, 4.4, CHAR_R, CHAR_G, CHAR_B, 1, 0);
      for (let d = 0; d < 7; d++) {
        const du = chestY + 13.5 - d * 5.8;
        const df = -11.0 - spinePull - d * 0.35;
        renderer.pushWedge(upX(df, du, 0), upY(df, du, 0), upZ(df, du, 0), twistYaw, bodyPitch - 0.85 - armorSplit * 0.25, bodyRoll, 3.2, 8.8 + (d === 0 ? 3.2 : 0), 6.8, d === 0 ? ORANGE_R : purpR, d === 0 ? ORANGE_G : purpG, d === 0 ? ORANGE_B : purpB, 1, 0);
      }
      if (armorSplit > 0.15) {
        renderer.pushGlowCylinder(upX(-8.5, chestY + 4.0, 0), upY(-8.5, chestY + 4.0, 0), upZ(-8.5, chestY + 4.0, 0), twistYaw, bodyPitch - 0.4, bodyRoll, 4.2, 22.0, 4.2, GREEN_R, GREEN_G, GREEN_B, 0.55 * Math.min(1, armorSplit), 2.0);
      }

      // 5. COMPOUND EVANGELION SHOULDER PYLONS (9 Primitives Per Pylon!) & MULTI-PHALANX 5-FINGER CLAWS
      let rHandWorld = null;
      for (const side of SIDE_PAIR) {
        const shF = 2.4, shU = chestY + 7.5, shL = side * 18.6;
        const sx = upX(shF, shU, shL), sy = upY(shF, shU, shL), sz = upZ(shF, shU, shL);
        renderer.pushSphere(sx, sy, sz, 10.6, 10.6, 10.6, CHAR_R, CHAR_G, CHAR_B, 1, 0, twistYaw);

        // Compound Swept Purple Pylon Blade Monolith
        const pyRoll = bodyRoll - side * (0.11 + armorSplit * 0.34);
        const pyPitch = bodyPitch - 0.10 - armorSplit * 0.18;
        const pyU = chestY + 26.5 + armorSplit * 4.5;
        const pyL = side * (23.5 + armorSplit * 6.5);
        const pyF = 1.2 - armorSplit * 2.5;
        // Core monolith + outer beveled armor shield + inner progressive-knife dark vent + purple blade peak + vertical inlays
        drawPlateAngled(renderer, upX(pyF, pyU, pyL), upY(pyF, pyU, pyL), upZ(pyF, pyU, pyL), twistYaw, pyPitch, pyRoll, 6.2, 43.0, 14.5, purpR, purpG, purpB, 0);
        drawPlateAngled(renderer, upX(pyF + 1.0, pyU + 2.0, pyL + side * 1.4), upY(pyF + 1.0, pyU + 2.0, pyL + side * 1.4), upZ(pyF + 1.0, pyU + 2.0, pyL + side * 1.4), twistYaw, pyPitch, pyRoll, 4.4, 34.0, 10.8, purpLit, PURP_LIT_G, PURP_LIT_B, 0);
        drawPlateAngled(renderer, upX(pyF - 1.2, pyU + 14.0, pyL - side * 1.6), upY(pyF - 1.2, pyU + 14.0, pyL - side * 1.6), upZ(pyF - 1.2, pyU + 14.0, pyL - side * 1.6), twistYaw, pyPitch, pyRoll, 3.8, 12.0, 8.2, CHAR_R, CHAR_G, CHAR_B, 0);
        renderer.pushWedge(upX(pyF - 0.8, pyU + 20.5, pyL - side * 1.4), upY(pyF - 0.8, pyU + 20.5, pyL - side * 1.4), upZ(pyF - 0.8, pyU + 20.5, pyL - side * 1.4), twistYaw, pyPitch - 0.08, pyRoll, 5.8, 15.5, 13.5, purpLit, PURP_LIT_G, PURP_LIT_B, 1, 0);
        renderer.pushWedge(upX(pyF - 2.6, pyU + 20.5, pyL - side * 1.4), upY(pyF - 2.6, pyU + 20.5, pyL - side * 1.4), upZ(pyF - 2.6, pyU + 20.5, pyL - side * 1.4), twistYaw, pyPitch - 0.35, pyRoll, 4.2, 11.5, 8.5, PURP_DK_R, PURP_DK_G, PURP_DK_B, 1, 0);
        drawPlateAngled(renderer, upX(pyF + 2.2, pyU + 8.0, pyL + side * 2.6), upY(pyF + 2.2, pyU + 8.0, pyL + side * 2.6), upZ(pyF + 2.2, pyU + 8.0, pyL + side * 2.6), twistYaw, pyPitch, pyRoll, 1.8, 26.0, 5.2, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.65);
        drawPlateAngled(renderer, upX(pyF + 0.4, pyU - 7.5, pyL + side * 2.4), upY(pyF + 0.4, pyU - 7.5, pyL + side * 2.4), upZ(pyF + 0.4, pyU - 7.5, pyL + side * 2.4), twistYaw, pyPitch, pyRoll, 2.2, 6.2, 11.8, ORANGE_R, ORANGE_G, ORANGE_B, 0.25);
        drawPlateAngled(renderer, upX(pyF - 0.2, pyU + 14.0, pyL + side * 2.6), upY(pyF - 0.2, pyU + 14.0, pyL + side * 2.6), upZ(pyF - 0.2, pyU + 14.0, pyL + side * 2.6), twistYaw, pyPitch, pyRoll, 1.8, 4.0, 8.8, WHITE_R, WHITE_G, WHITE_B, 0.12);
        // Anchoring shoulder pylon mount strut
        drawLimbBox(renderer, sx, sy, sz, upX(pyF, pyU - 14.0, pyL - side * 2.0), upY(pyF, pyU - 14.0, pyL - side * 2.0), upZ(pyF, pyU - 14.0, pyL - side * 2.0), 5.8, 8.2, CHAR_R, CHAR_G, CHAR_B, 0, pyRoll, 1.1);
        if (armorSplit > 0.15) {
          renderer.pushGlowCylinder(upX(pyF, pyU + 10.0, pyL - side * 3.5), upY(pyF, pyU + 10.0, pyL - side * 3.5), upZ(pyF, pyU + 10.0, pyL - side * 3.5), twistYaw, pyPitch, pyRoll, 2.8, 30.0, 2.8, 1.0, 0.28, 0.22, 0.68 * Math.min(1, armorSplit), 2.0);
        }

        // Lanky Articulated Arms + Sculpted Cuffs & Fingers
        const armSin = Math.sin(walkCycle + (side > 0 ? Math.PI : 0));
        let elbF = 1.5 + armSin * (14.0 + sprintInt * 9.0) * rawWalkInt + airB * 8.0 + berserk * 6.0;
        let elbU = chestY - 19.5 + Math.abs(armSin) * 5.0 * rawWalkInt + airB * 10.0;
        let elbL = side * (21.5 + airB * 8.0 + berserk * 4.0);
        let wrF = 11.0 + armSin * (22.0 + sprintInt * 14.0) * rawWalkInt + airB * 20.0 + berserk * 10.0;
        let wrU = chestY - 38.0 + armSin * 11.0 * rawWalkInt + airB * 22.0;
        let wrL = side * (18.5 + airB * 6.0 + berserk * 4.0);

        if (lg && side > 0) {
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

        drawLimbCap(renderer, sx, sy, sz, ex, ey, ez, 6.2, 6.8, CHAR_R, CHAR_G, CHAR_B, 0);
        drawLimbHi(renderer, sx, sy, sz, ex, ey, ez, 7.2, 7.6, purpR, purpG, purpB, 0, 0.78);
        drawPlateAngled(renderer, (sx + ex) * 0.5, (sy + ey) * 0.5, (sz + ez) * 0.5, twistYaw, bodyPitch, bodyRoll, 7.6, 3.6, 7.8, ORANGE_R, ORANGE_G, ORANGE_B, 0.18);
        renderer.pushSphere(ex, ey, ez, 6.8, 6.8, 6.8, CHAR_R, CHAR_G, CHAR_B, 1, 0, twistYaw);

        // Long forearm gauntlet + green seam + wrist cuff collar + elbow stabilizer blade
        drawLimbHi(renderer, ex, ey, ez, wx, wy, wz, 7.2 + armorSplit * 0.9, 8.0, purpR, purpG, purpB, 0, 0.96);
        drawLimbBox(renderer, ex, ey, ez, wx, wy, wz, 2.0, 8.4, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.48, 0, 0.68);
        drawPlateAngled(renderer, wx, wy, wz, twistYaw, bodyPitch, bodyRoll, 6.4, 3.0, 6.8, WHITE_R, WHITE_G, WHITE_B, 0.08);
        renderer.pushWedge(ex, ey + 2, ez, twistYaw, bodyPitch - 0.55, bodyRoll, 3.8, 9.8, 5.8, WHITE_R, WHITE_G, WHITE_B, 1, 0);

        // Articulated Palm + 4 Splayed Multi-Phalanx Claw Fingers + Opposable Thumb!
        renderer.pushHiSphere(wx, wy, wz, 5.8, 5.8, 6.4, PURP_DK_R, PURP_DK_G, PURP_DK_B, 1, 0, twistYaw);
        for (let cl = 0; cl < 4; cl++) {
          const spreadL = (cl - 1.5) * 1.65;
          const kF = wrF + 3.8, kU = wrU - 2.6, kL = wrL + spreadL;
          const tF = wrF + 7.4, tU = wrU - 5.2, tL = wrL + spreadL * 1.25;
          const kxF = upX(kF, kU, kL), kyF = upY(kF, kU, kL), kzF = upZ(kF, kU, kL);
          const txF = upX(tF, tU, tL), tyF = upY(tF, tU, tL), tzF = upZ(tF, tU, tL);
          drawLimbCap(renderer, wx, wy, wz, kxF, kyF, kzF, 1.5, 1.5, PURP_R, PURP_G, PURP_B, 0, 1.15);
          drawLimbCap(renderer, kxF, kyF, kzF, txF, tyF, tzF, 1.2, 1.2, STEEL_R, STEEL_G, STEEL_B, berserk * 0.4, 1.15);
        }
        // Thumb
        drawLimbCap(renderer, wx, wy, wz, upX(wrF + 4.4, wrU - 1.6, wrL - side * 3.8), upY(wrF + 4.4, wrU - 1.6, wrL - side * 3.8), upZ(wrF + 4.4, wrU - 1.6, wrL - side * 3.8), 1.5, 1.5, PURP_R, PURP_G, PURP_B, 0, 1.15);
      }
      if (rHandWorld) kaiju.spearHandPos = rHandWorld;

      // 6. DETAILED EVANGELION UNIT-01 DEMON HEAD (Brow Ridges, Shadowed Visor Sockets, Cheek Vanes, Swept Horn, Unhinging Fanged Jaw!)
      const neckU = chestY + 11.0;
      const headF = 5.5 + (rawWalkInt + berserk) * 3.5, headU = neckU + 14.0;
      const nx0 = upX(2.0, neckU, 0), ny0 = upY(2.0, neckU, 0), nz0 = upZ(2.0, neckU, 0);
      const hx0 = upX(headF, headU, 0), hy0 = upY(headF, headU, 0), hz0 = upZ(headF, headU, 0);
      drawLimbCap(renderer, nx0, ny0, nz0, hx0, hy0, hz0, 7.6, 8.4, CHAR_R, CHAR_G, CHAR_B, 0);
      for (const side of SIDE_PAIR) {
        drawLimbCap(
          renderer,
          upX(1.2, neckU - 1.0, side * 4.2), upY(1.2, neckU - 1.0, side * 4.2), upZ(1.2, neckU - 1.0, side * 4.2),
          upX(headF - 2.0, headU - 3.0, side * 4.0), upY(headF - 2.0, headU - 3.0, side * 4.0), upZ(headF - 2.0, headU - 3.0, side * 4.0),
          2.2, 2.2, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0
        );
      }

      const headPitch = bodyPitch * 0.48 + 0.04 - roaring * 0.44;
      const craniumF = headF + 2.5, craniumU = headU + 2.5;
      // Sculpted cranium helmet shell + upper nose bevel + white forehead stripe + occiput crest
      renderer.pushHiSphere(upX(craniumF, craniumU, 0), upY(craniumF, craniumU, 0), upZ(craniumF, craniumU, 0), 11.2, 12.2, 22.0, purpR, purpG, purpB, 1, 0, twistYaw, headPitch, bodyRoll);
      renderer.pushWedge(upX(craniumF + 5.8, craniumU - 0.8, 0), upY(craniumF + 5.8, craniumU - 0.8, 0), upZ(craniumF + 5.8, craniumU - 0.8, 0), twistYaw, headPitch + 1.24, bodyRoll, 7.0, 15.8, 8.2, purpLit, PURP_LIT_G, PURP_LIT_B, 1, 0);
      drawPlateAngled(renderer, upX(craniumF + 6.5, craniumU + 2.8, 0), upY(craniumF + 6.5, craniumU + 2.8, 0), upZ(craniumF + 6.5, craniumU + 2.8, 0), twistYaw, headPitch + 0.14, bodyRoll, 8.6, 2.8, 9.2, purpLit, PURP_LIT_G, PURP_LIT_B, 0);
      drawPlateAngled(renderer, upX(craniumF - 8.5, craniumU + 3.2, 0), upY(craniumF - 8.5, craniumU + 3.2, 0), upZ(craniumF - 8.5, craniumU + 3.2, 0), twistYaw, headPitch - 0.36, bodyRoll, 7.8, 8.5, 9.2, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0);
      for (const side of SIDE_PAIR) {
        // Multi-tiered lateral temple ear fins (purple gill backing + sharp white stabilizer crest)
        drawPlateAngled(renderer, upX(craniumF - 4.2, craniumU + 2.2, side * 5.6), upY(craniumF - 4.2, craniumU + 2.2, side * 5.6), upZ(craniumF - 4.2, craniumU + 2.2, side * 5.6), twistYaw - side * 0.24, headPitch - 0.26, bodyRoll - side * 0.16, 2.2, 11.4, 14.4, WHITE_R, WHITE_G, WHITE_B, 0);
        drawPlateAngled(renderer, upX(craniumF - 5.2, craniumU + 0.5, side * 5.1), upY(craniumF - 5.2, craniumU + 0.5, side * 5.1), upZ(craniumF - 5.2, craniumU + 0.5, side * 5.1), twistYaw - side * 0.22, headPitch - 0.22, bodyRoll - side * 0.14, 1.8, 8.2, 10.6, CHAR_R, CHAR_G, CHAR_B, 0);
        // Sculpted purple cheek plates & recessed dark visor socket + piercing slanted slit eye!
        drawPlateAngled(renderer, upX(craniumF + 2.5, craniumU - 2.2, side * 4.8), upY(craniumF + 2.5, craniumU - 2.2, side * 4.8), upZ(craniumF + 2.5, craniumU - 2.2, side * 4.8), twistYaw - side * 0.18, headPitch + 0.12, bodyRoll, 2.8, 5.2, 11.8, purpR, purpG, purpB, 0);
        drawPlateAngled(renderer, upX(craniumF + 6.4, craniumU + 1.0, side * 3.1), upY(craniumF + 6.4, craniumU + 1.0, side * 3.1), upZ(craniumF + 6.4, craniumU + 1.0, side * 3.1), twistYaw - side * 0.26, headPitch + 0.08, bodyRoll + side * 0.24, 3.2, 3.0, 5.2, CHAR_R, CHAR_G, CHAR_B, 0);
        drawPlateAngled(renderer, upX(craniumF + 7.2, craniumU + 1.0, side * 3.2), upY(craniumF + 7.2, craniumU + 1.0, side * 3.2), upZ(craniumF + 7.2, craniumU + 1.0, side * 3.2), twistYaw - side * 0.28, headPitch + 0.08, bodyRoll + side * 0.28, 3.0, 1.5, 4.4, eyeR, eyeG, eyeB, 3.0);
      }

      // MULTI-BEVEL SWEPT FOREHEAD HORN + Crown Fin & Green Optical Sensor Dot
      renderer.pushWedge(upX(craniumF + 5.6, craniumU + 4.8, 0), upY(craniumF + 5.6, craniumU + 4.8, 0), upZ(craniumF + 5.6, craniumU + 4.8, 0), twistYaw, headPitch + 0.20, bodyRoll, 2.2, 28.0, 7.4, purpLit, PURP_LIT_G, PURP_LIT_B, 1, 0);
      renderer.pushWedge(upX(craniumF + 4.8, craniumU + 6.0, 0), upY(craniumF + 4.8, craniumU + 6.0, 0), upZ(craniumF + 4.8, craniumU + 6.0, 0), twistYaw, headPitch + 0.20, bodyRoll, 2.5, 16.0, 4.2, purpR, purpG, purpB, 1, 0);
      drawPlateAngled(renderer, upX(craniumF + 6.2, craniumU + 9.4, 0), upY(craniumF + 6.2, craniumU + 9.4, 0), upZ(craniumF + 6.2, craniumU + 9.4, 0), twistYaw, headPitch + 0.20, bodyRoll, 2.4, 6.4, 3.2, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.9);
      drawPlateAngled(renderer, upX(craniumF + 1.2, craniumU + 6.2, 0), upY(craniumF + 1.2, craniumU + 6.2, 0), upZ(craniumF + 1.2, craniumU + 6.2, 0), twistYaw, headPitch, bodyRoll, 1.8, 5.2, 16.0, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.75);

      // UNHINGING MANDIBLE + INDIVIDUAL JAGGED FANGS & STRETCHED CRIMSON TENDONS IN BERSERK / ROAR
      const jawAngle = 0.05 + jawOpen * 0.72;
      const jawPivotF = headF + 1.0, jawPivotU = headU - 3.0;
      const jawCenterF = jawPivotF + Math.cos(jawAngle) * 5.8;
      const jawCenterU = jawPivotU - Math.sin(jawAngle) * 5.8 - 1.5;
      renderer.pushHiSphere(upX(jawCenterF, jawCenterU, 0), upY(jawCenterF, jawCenterU, 0), upZ(jawCenterF, jawCenterU, 0), 7.8, 4.8, 15.0, WHITE_R, WHITE_G, WHITE_B, 1, 0, twistYaw, headPitch + jawAngle, bodyRoll);
      drawPlateAngled(renderer, upX(jawCenterF + Math.cos(jawAngle) * 6.0, jawCenterU - Math.sin(jawAngle) * 5.4, 0), upY(jawCenterF + Math.cos(jawAngle) * 6.0, jawCenterU - Math.sin(jawAngle) * 5.4, 0), upZ(jawCenterF + Math.cos(jawAngle) * 6.0, jawCenterU - Math.sin(jawAngle) * 5.4, 0), twistYaw, headPitch + jawAngle, bodyRoll, 3.8, 3.4, 3.8, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.7);

      if (jawOpen > 0.14) {
        // Individual jagged teeth along upper & lower jaw arc + scarlet glowing gullet & stretched tendons!
        for (let t = -2; t <= 2; t++) {
          const latT = t * 1.35;
          const zOff = 6.8 - Math.abs(t) * 1.1;
          renderer.pushWedge(upX(jawPivotF + zOff, jawPivotU - 1.4, latT), upY(jawPivotF + zOff, jawPivotU - 1.4, latT), upZ(jawPivotF + zOff, jawPivotU - 1.4, latT), twistYaw, headPitch + Math.PI, bodyRoll, 1.1, 2.4, 1.2, WHITE_R, WHITE_G, WHITE_B, 1, 0.25);
          renderer.pushWedge(upX(jawCenterF + (zOff - 4.0) * Math.cos(jawAngle), jawCenterU - (zOff - 4.0) * Math.sin(jawAngle) + 1.8, latT), upY(jawCenterF + (zOff - 4.0) * Math.cos(jawAngle), jawCenterU - (zOff - 4.0) * Math.sin(jawAngle) + 1.8, latT), upZ(jawCenterF + (zOff - 4.0) * Math.cos(jawAngle), jawCenterU - (zOff - 4.0) * Math.sin(jawAngle) + 1.8, latT), twistYaw, headPitch + jawAngle, bodyRoll, 1.1, 2.3, 1.2, WHITE_R, WHITE_G, WHITE_B, 1, 0.25);
        }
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
    }
  });
})();
