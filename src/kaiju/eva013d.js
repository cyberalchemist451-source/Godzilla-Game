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
        cooldown: 0.45,
        energyCost: 6,
        animDuration: 0.56,
        windUpRatio: 0.30,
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
      const transActive = transLeft > 0;
      const transProg = transActive ? Math.max(0, Math.min(1, 1 - transLeft / 1.65)) : 0;
      const transClutch = transActive ? Math.sin(Math.min(1, transProg / 0.22) * Math.PI) : 0;
      const transErupt = transActive && transProg >= 0.16
        ? Math.sin(Math.min(1, (transProg - 0.16) / 0.66) * Math.PI)
        : 0;
      const transBurst = Math.max(transClutch * 0.45, transErupt);
      const armorSplit = Math.min(1.38, berserk * 0.88 + transErupt * 0.55 - transClutch * 0.25);

      const roaring = kaiju.roarTimer > 0 && kaiju.roarDuration > 0
        ? Math.sin(Math.min(1, (1 - kaiju.roarTimer / kaiju.roarDuration) / 0.28) * Math.PI * 0.5)
          * Math.min(1, (kaiju.roarTimer / kaiju.roarDuration) * 2.2)
        : 0;
      const jawOpen = Math.min(1.0, Math.max(roaring, transErupt, berserk * 0.55));
      const rageShake = Math.max(transErupt, roaring * 0.7, berserk * 0.22);

      // Overacted Punch / Haymaker Slash Curves (0..0.30 windup back, 0.30..0.58 whip-strike across, 0.58..1.0 follow-through)
      const melee = kaiju.clawTimer > 0
        ? Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.56)))
        : 0;
      const meleeSide = kaiju.clawSide || 1;
      let meleeWind = 0, meleeStrike = 0, meleeAcross = 0, meleeFollow = 0;
      if (melee > 0) {
        if (melee < 0.30) {
          const u = melee / 0.30;
          meleeWind = u * u * (3 - 2 * u);
        } else if (melee < 0.58) {
          const u = (melee - 0.30) / 0.28;
          const snap = 1 - Math.pow(1 - u, 3);
          meleeWind = 1 - snap;
          meleeStrike = Math.sin(u * Math.PI * 0.5);
          meleeAcross = -1 + 2 * snap; // -1 coiled back -> +1 whipped across centerline
        } else {
          const u = (melee - 0.58) / 0.42;
          const fade = 1 - u * u;
          meleeStrike = fade;
          meleeAcross = 1 * fade;
          meleeFollow = Math.sin(u * Math.PI) * 0.6;
        }
      }

      // Spear of Longinus (0..0.62 coil summon, 0.62..1.05 deep javelin arch windup, 1.05..1.18 whip throw, 1.18..1.75 plunge follow-through)
      const lg = kaiju.activeLonginus;
      const lgT = lg ? lg.elapsed : -1;
      let spearCoil = 0, spearWind = 0, spearThrow = 0, spearFollow = 0;
      if (lg) {
        if (lgT < lg.coilEnd) {
          const u = Math.min(1, lgT / lg.coilEnd);
          spearCoil = u * u * (3 - 2 * u);
        } else if (lgT < lg.windupEnd) {
          const u = (lgT - lg.coilEnd) / Math.max(0.01, lg.windupEnd - lg.coilEnd);
          spearWind = u * u * (3 - 2 * u);
        } else if (lgT < lg.releaseAt) {
          const u = (lgT - lg.windupEnd) / Math.max(0.01, lg.releaseAt - lg.windupEnd);
          spearThrow = Math.pow(u, 1.5);
        } else {
          const u = Math.min(1, (lgT - lg.releaseAt) / 0.52);
          spearFollow = Math.pow(1 - u, 1.6);
        }
      }

      const airB = kaiju.isLeaping || kaiju.y > 4 ? Math.min(1, Math.max(0.15, (kaiju.y || 0) / 34)) : 0;
      const grounded = 1 - airB;
      const rawWalkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx || 0, kaiju.vz || 0) > 4 ? 1 : 0)) * grounded;
      const sprintInt = (kaiju.sprintIntensity || 0) * grounded;
      const walkCycle = kaiju.walkPhase || 0;
      const stride = Math.sin(walkCycle) * rawWalkInt;
      const idleAmt = Math.max(0, 1 - rawWalkInt * 1.25) * grounded * (lg ? 0.15 : 1) * (melee > 0 ? 0.25 : 1);

      const heaveWave = Math.sin(time * (2.3 + berserk * 3.1));
      const breathIdle = (0.5 + 0.5 * heaveWave) * Math.max(0.28, 1 - rawWalkInt * 0.55) * grounded;
      const breathRise = breathIdle * (1.45 + berserk * 4.4);
      const feralShake = rageShake > 0.05 ? Math.sin(time * 46) * 0.022 * rageShake : 0;

      // Wide athletic stance -> low heaving animalistic crouch in Berserk
      const berserkCrouch = berserk * grounded * (1 - sprintInt * 0.55) * (lg ? 0.25 : 1) * (transActive ? 0.35 : 1);
      const sprintHop = Math.pow(Math.max(0, Math.sin(walkCycle * 2 + 0.35)), 2) * sprintInt * 5.2;
      const walkBounce = (-Math.abs(Math.cos(walkCycle)) * (2.6 + sprintInt * 7.8) + sprintHop) * rawWalkInt;
      const leapSquatPitch = airB * 0.38;
      const spearPitchMod = lg ? (0.18 * spearCoil * (1 - spearWind) - 0.46 * spearWind * (1 - spearThrow) + 1.04 * spearThrow + 0.84 * spearFollow) : 0;
      const punchPitchMod = melee > 0 ? (-0.22 * meleeWind + 0.46 * meleeStrike) : 0;
      const roarPitch = (transClutch * 0.44 - transErupt * 0.46) - (transActive ? 0 : roaring * 0.34);
      const idlePoisePitch = 0.065 * idleAmt + breathIdle * 0.022 + berserkCrouch * (0.50 + heaveWave * 0.075);
      const feralDrive = rawWalkInt * (0.18 + sprintInt * 0.40) + berserk * rawWalkInt * (0.14 + sprintInt * 0.16);

      const bodyPitch = idlePoisePitch + feralDrive + leapSquatPitch + roarPitch + spearPitchMod + punchPitchMod;
      const punchRoll = melee > 0 ? (-meleeSide * 0.20 * meleeWind + meleeSide * 0.30 * meleeStrike) : 0;
      const spearRoll = lg ? (0.24 * spearWind * (1 - spearThrow) - 0.26 * (spearThrow + spearFollow)) : 0;
      const bodyRoll = (stride * (0.045 + sprintInt * 0.095) * (1 - airB)) + punchRoll + spearRoll + feralShake;
      const bodyYaw = kaiju.yaw - stride * (0.05 + sprintInt * 0.10) * (1 - airB);

      // Note: positive upperTwistYaw swings side=+1 shoulder BACKWARD and side=-1 shoulder FORWARD
      let upperTwistYaw = 0.12 * idleAmt + stride * (0.14 + sprintInt * 0.30 + berserk * 0.12) * (1 - airB);
      if (lg) {
        const spWindRot = spearWind * (1 - spearThrow);
        const spFwdRot = spearThrow + spearFollow * 0.85;
        upperTwistYaw = 0.94 * spWindRot - 0.98 * spFwdRot + 0.18 * spearCoil * (1 - spearWind);
      } else if (melee > 0) {
        // Pull meleeSide arm BACK on windup (+meleeSide), whip it VIOLENTLY across on strike (-meleeSide)!
        upperTwistYaw = meleeSide * (0.86 * meleeWind - 0.95 * meleeStrike - 0.25 * meleeFollow);
      } else if (transErupt > 0.1 || roaring > 0.1) {
        upperTwistYaw = Math.sin(time * 16) * 0.18 * Math.max(transErupt, roaring * 0.7);
      }

      const idleSink = (6.0 + (0.5 - 0.5 * heaveWave) * berserk * 5.2) * idleAmt + berserkCrouch * 35.0;
      const punchSink = melee > 0 ? (6.5 * meleeStrike + 3.0 * meleeWind) : 0;
      const roarSink = transClutch * 14.0 - transErupt * 4.5;
      const sprintSink = rawWalkInt * sprintInt * 7.5;
      const pivotY = (kaiju.y || 0) + 104 + walkBounce - airB * 18 - idleSink - punchSink - roarSink - sprintSink;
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

      // 2. HIGH-DETAIL SCULPTED LEGS — Wide Athletic Stance, Berserk Animal Crouch, & 2-Bone Forward-Knee IK (Zero Backward Knees!)
      const THIGH_LEN = 45.0;
      const SHIN_LEN = 56.0;
      const kSinY = Math.sin(kaiju.yaw), kCosY = Math.cos(kaiju.yaw);
      const kFwdX = kSinY, kFwdZ = kCosY;
      const kRightX = kCosY, kRightZ = -kSinY;
      for (const side of SIDE_PAIR) {
        const phase = walkCycle + (side > 0 ? 0 : Math.PI);
        const legSin = Math.sin(phase);
        const legCos = Math.cos(phase);
        const swingLiftPhase = Math.max(0, legCos); // >0 during forward recovery swing (3pi/2 -> 2pi -> pi/2); <=0 during ground contact!

        const hipF = 0, hipU = -1, hipL = side * (9.8 + berserkCrouch * 2.2);
        const hx = bpX(hipF, hipU, hipL), hy = bpY(hipF, hipU, hipL), hz = bpZ(hipF, hipU, hipL);

        // Ground-vertical foot target oriented cleanly along kaiju.yaw (prevents sprint leg-crossing!)
        const stanceWideBase = 19.2 + berserkCrouch * 7.8 + (lg ? 3.5 : 0) + (melee > 0 ? 2.5 : 0) + (roaring + transBurst) * 4.0;
        const idleAnkF = side < 0 ? (12.0 + berserkCrouch * 4.5) : (-15.0 - berserkCrouch * 5.0);

        const walkReach = 30.0 + sprintInt * 32.0 + berserk * 6.0;
        const walkLift = 21.0 + sprintInt * 25.0 + berserk * 5.0;
        const walkAnkF = legSin * walkReach;
        const walkAnkLift = swingLiftPhase * walkLift;

        const spearLegF = lg ? (side < 0 ? 1 : -1) * (36 * Math.max(spearWind, spearThrow, spearFollow) + 14 * spearCoil) : 0;
        const punchLegF = melee > 0 ? (side !== meleeSide ? 1 : -0.85) * (28 * meleeStrike + 10 * meleeWind) : 0;

        const groundFootF = walkAnkF * rawWalkInt + idleAnkF * (1 - rawWalkInt) + spearLegF + punchLegF;
        const groundFootL = side * (rawWalkInt * (12.6 + berserk * 3.5) + stanceWideBase * (1 - rawWalkInt));
        const groundAnkY = (kaiju.y || 0) + 6.0 + walkAnkLift * rawWalkInt;
        const groundAx = kaiju.x + kFwdX * groundFootF + kRightX * groundFootL;
        const groundAz = kaiju.z + kFwdZ * groundFootF + kRightZ * groundFootL;

        // Air squat tuck blends cleanly into world jump position
        const airAx = bpX(10.0, -42.0, side * 14.5);
        const airAy = Math.max((kaiju.y || 0) + 8.0, bpY(10.0, -42.0, side * 14.5));
        const airAz = bpZ(10.0, -42.0, side * 14.5);

        const ax = groundAx * (1 - airB) + airAx * airB;
        const ay = groundAnkY * (1 - airB) + airAy * airB;
        const az = groundAz * (1 - airB) + airAz * airB;

        // Analytic 2-Bone IK guarantees knees ALWAYS bow forward & outward (mathematically eliminates backward-knee bending!)
        const dx = ax - hx, dy = ay - hy, dz = az - hz;
        const rawDist = Math.hypot(dx, dy, dz) || 0.001;
        const maxReach = (THIGH_LEN + SHIN_LEN) * 0.992;
        const minReach = Math.abs(SHIN_LEN - THIGH_LEN) + 6.0;
        const d = Math.max(minReach, Math.min(maxReach, rawDist));
        const ux = dx / rawDist, uy = dy / rawDist, uz = dz / rawDist;
        const cosA = Math.max(-1, Math.min(1, (THIGH_LEN * THIGH_LEN + d * d - SHIN_LEN * SHIN_LEN) / (2 * THIGH_LEN * d)));
        const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

        // Knee pole direction: forward along EVA facing + outward hip splay + upward bias in crouch/leap
        const outSplay = 0.36 + berserkCrouch * 0.64 + airB * 0.38;
        const upBias = 0.16 + berserkCrouch * 0.30 + swingLiftPhase * rawWalkInt * 0.22 + airB * 0.32;
        const pxRaw = kFwdX + kRightX * (side * outSplay);
        const pyRaw = upBias;
        const pzRaw = kFwdZ + kRightZ * (side * outSplay);
        const dotP = pxRaw * ux + pyRaw * uy + pzRaw * uz;
        let qx = pxRaw - dotP * ux, qy = pyRaw - dotP * uy, qz = pzRaw - dotP * uz;
        const qLen = Math.hypot(qx, qy, qz) || 0.001;
        qx /= qLen; qy /= qLen; qz /= qLen;

        const kx = hx + ux * (THIGH_LEN * cosA) + qx * (THIGH_LEN * sinA);
        const ky = hy + uy * (THIGH_LEN * cosA) + qy * (THIGH_LEN * sinA);
        const kz = hz + uz * (THIGH_LEN * cosA) + qz * (THIGH_LEN * sinA);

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

        // Triple-Tiered Triangular EVA Knee Crest aligned along shin-to-knee angle
        const shinPitch = Math.atan2((kx - ax) * kFwdX + (kz - az) * kFwdZ, ky - ay);
        renderer.pushWedge(kx, ky + 3, kz, kaiju.yaw, shinPitch * 0.45 + 0.16, bodyRoll * 0.5, 6.2, 16.0, 9.4, purpLit, PURP_LIT_G, PURP_LIT_B, 1, 0);
        renderer.pushWedge(kx, ky + 7.5, kz, kaiju.yaw, shinPitch * 0.45 + 0.10, bodyRoll * 0.5, 3.6, 8.8, 6.2, WHITE_R, WHITE_G, WHITE_B, 1, 0);
        renderer.pushBox(kx, ky + 1.5, kz, 8.2, 5.2, 5.6, CHAR_R, CHAR_G, CHAR_B, 1, 0, kaiju.yaw, shinPitch * 0.4, bodyRoll * 0.5);

        // Tapered Calf Swell + Greave Armor + Neon-Green Shin Inlay + Twin Ankle Hydraulic Piston Rods
        const cx = kx * 0.65 + ax * 0.35 - kFwdX * 1.5;
        const cy = ky * 0.65 + ay * 0.35;
        const cz = kz * 0.65 + az * 0.35 - kFwdZ * 1.5;
        drawLimbCap(renderer, kx, ky, kz, ax, ay, az, 6.8, 7.4, CHAR_R, CHAR_G, CHAR_B, 0);
        drawLimbHi(renderer, kx, ky, kz, cx, cy, cz, 9.4 + armorSplit * 1.1, 10.6, purpR, purpG, purpB, 0, 1.08);
        drawLimbBox(renderer, kx, ky, kz, ax, ay, az, 7.6 + armorSplit * 1.1, 8.8, purpR, purpG, purpB, 0, 0, 0.88);
        drawLimbBox(renderer, kx, ky, kz, ax, ay, az, 1.8, 9.4, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.50, 0, 0.62);
        // Posterior ankle metallic hydraulic cylinder rod
        drawLimbCap(renderer, ax - kFwdX * 4.2, ay + 14.0, az - kFwdZ * 4.2, ax - kFwdX * 3.6, ay - 1.5, az - kFwdZ * 3.6, 1.8, 1.8, STEEL_R, STEEL_G, STEEL_B, 0);

        // Multi-Segment Pointed Cybernetic Eva Boot (grounded flat on street or tilted softly during swing/air)
        const toePitch = airB > 0.2 ? (bodyPitch + 0.55 * airB) : (swingLiftPhase * rawWalkInt * 0.22 - Math.max(0, -legSin) * rawWalkInt * sprintInt * 0.22);
        const fYaw = kaiju.yaw;
        drawPlateAngled(renderer, ax + kFwdX * 5.2, ay - 4.0, az + kFwdZ * 5.2, fYaw, toePitch, 0, 7.8, 3.8, 18.2, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0);
        renderer.pushWedge(ax + kFwdX * 1.5, ay - 2.4, az + kFwdZ * 1.5, fYaw, toePitch + 1.15, 0, 6.8, 14.2, 7.8, WHITE_R, WHITE_G, WHITE_B, 1, 0);
        renderer.pushWedge(ax - kFwdX * 2.2, ay - 1.8, az - kFwdZ * 2.2, fYaw, toePitch - 0.65, 0, 5.2, 8.2, 5.8, purpR, purpG, purpB, 1, 0);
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

        // Lanky Articulated Arms + Explosive Sprint Pumping + Overacted Combat/Berserk Breadth
        const armSin = Math.sin(walkCycle + (side > 0 ? Math.PI : 0));
        const armFwdReach = 15.0 + sprintInt * 24.0 + berserk * 7.0;
        const armBackPull = armSin < 0 ? (1.0 + sprintInt * 0.45) : (1.0 + sprintInt * 0.25);

        // Coiled athletic ready idle arm posture -> low heaving beast crouch arms in Berserk!
        const idleDropB = berserkCrouch * (1 - rawWalkInt);
        let elbF = (-7.5 + breathIdle * 1.4) * (1 - rawWalkInt) + armSin * armFwdReach * 0.85 * armBackPull * rawWalkInt + airB * 12.0 + idleDropB * 16.0;
        let elbU = chestY - 19.0 + breathRise * 0.75 + Math.abs(armSin) * (6.0 + sprintInt * 9.0) * rawWalkInt + airB * 12.0 + idleDropB * 4.0;
        let elbL = side * (25.5 + (1 - rawWalkInt) * 3.0 + sprintInt * 5.5 + airB * 11.0 + idleDropB * 9.5);
        let wrF = (16.5 + breathIdle * 2.2) * (1 - rawWalkInt) + armSin * (armFwdReach * 1.52) * armBackPull * rawWalkInt + airB * 24.0 + idleDropB * 14.0;
        let wrU = chestY - 32.0 + breathRise * 0.9 + armSin * (12.0 + sprintInt * 19.0) * rawWalkInt + airB * 28.0 - idleDropB * 16.0;
        let wrL = side * (22.5 + (1 - rawWalkInt) * 2.5 + sprintInt * 4.0 + airB * 9.0 + idleDropB * 10.5);

        if (lg && side > 0) {
          if (lgT < lg.coilEnd) {
            // Reach throwing arm high forward while channeling twin red helices
            elbF = 24.0 * spearCoil; elbU = chestY + 6.0 * spearCoil; elbL = 26.0 + 4.0 * spearCoil;
            wrF = 48.0 * spearCoil; wrU = chestY + 24.0 * spearCoil; wrL = 22.0 + 4.0 * spearCoil;
          } else if (lgT < lg.windupEnd) {
            // Hyper-arched javelin cock-back far behind shoulder pylon
            elbF = 24.0 * (1 - spearWind) - 30.0 * spearWind;
            elbU = chestY + 6.0 + 22.0 * spearWind;
            elbL = 30.0 + 2.0 * spearWind;
            wrF = 48.0 * (1 - spearWind) - 62.0 * spearWind;
            wrU = chestY + 24.0 + 30.0 * spearWind;
            wrL = 26.0 + 2.0 * spearWind;
          } else {
            // Catapult whip overhead and violently far forward into follow-through plunge
            const thP = spearThrow > 0 ? spearThrow : (1 - spearFollow);
            const arcLift = Math.sin(Math.min(1, thP) * Math.PI) * 32.0;
            elbF = -30.0 + 68.0 * thP;
            elbU = chestY + 28.0 - 30.0 * thP + arcLift * 0.45;
            elbL = 32.0 - 16.0 * thP;
            wrF = -62.0 + 148.0 * thP;
            wrU = chestY + 54.0 - 80.0 * thP + arcLift;
            wrL = 28.0 - 46.0 * thP;
          }
        } else if (lg && side < 0) {
          if (lgT < lg.coilEnd) {
            elbF = 12.0 * spearCoil; elbU = chestY + 4.0 * spearCoil; elbL = -30.0 - 8.0 * spearCoil;
            wrF = 24.0 * spearCoil; wrU = chestY + 14.0 * spearCoil; wrL = -42.0 - 8.0 * spearCoil;
          } else if (lgT < lg.windupEnd) {
            // Left sighting arm points aggressively straight at target like an archer's guide
            elbF = 12.0 + 24.0 * spearWind; elbU = chestY + 4.0; elbL = -38.0 + 24.0 * spearWind;
            wrF = 24.0 + 50.0 * spearWind; wrU = chestY + 14.0; wrL = -50.0 + 44.0 * spearWind;
          } else {
            // Whip left counter-arm wildly back behind torso for full-body throw torque
            const thP = spearThrow > 0 ? spearThrow : (1 - spearFollow);
            elbF = 36.0 - 68.0 * thP; elbU = chestY + 4.0 - 14.0 * thP; elbL = -14.0 - 24.0 * thP;
            wrF = 74.0 - 130.0 * thP; wrU = chestY + 14.0 - 24.0 * thP; wrL = -6.0 - 34.0 * thP;
          }
        } else if (melee > 0 && side === meleeSide) {
          // Overacted wild haymaker / feral claw rend across chest
          elbF = -30.0 * meleeWind + 38.0 * meleeStrike;
          elbU = chestY + 8.0 * meleeWind - 4.0 * meleeStrike;
          elbL = side * (34.0 * meleeWind + (24.0 - 30.0 * Math.max(0, meleeAcross)) * meleeStrike + 16.0 * (1 - meleeWind - meleeStrike));
          wrF = -50.0 * meleeWind + 82.0 * meleeStrike;
          wrU = chestY + 26.0 * meleeWind - 8.0 * meleeStrike - 14.0 * meleeFollow;
          wrL = side * (42.0 * meleeWind + (38.0 - 72.0 * ((meleeAcross + 1) * 0.5)) * meleeStrike + 18.0 * (1 - meleeWind - meleeStrike));
        } else if (melee > 0 && side !== meleeSide) {
          // Guard off-arm lunges slightly forward on windup, then rips wide back for dramatic torque
          elbF = 16.0 * meleeWind - 26.0 * meleeStrike;
          elbU = chestY - 8.0 * meleeWind - 14.0 * meleeStrike;
          elbL = side * (18.0 + 18.0 * meleeStrike);
          wrF = 34.0 * meleeWind - 48.0 * meleeStrike;
          wrU = chestY - 4.0 * meleeWind - 18.0 * meleeStrike;
          wrL = side * (12.0 + 26.0 * meleeStrike);
        } else if (transActive) {
          // Berserk transformation: clutch tightly inward in shock -> EXPLODE arms wide & high skyward!
          const clutchAmt = transClutch;
          const eruptAmt = transErupt;
          const shakeA = Math.sin(time * 32 + side) * 10.0 * eruptAmt;
          const shakeB = Math.cos(time * 28 + side * 2) * 9.0 * eruptAmt;
          elbF = elbF * (1 - Math.max(clutchAmt, eruptAmt)) + 16.0 * clutchAmt - 20.0 * eruptAmt;
          elbU = elbU * (1 - Math.max(clutchAmt, eruptAmt)) + (chestY - 2.0) * clutchAmt + (chestY + 12.0 + shakeA * 0.4) * eruptAmt;
          elbL = elbL * (1 - Math.max(clutchAmt, eruptAmt)) + side * 14.0 * clutchAmt + side * (48.0 + shakeB * 0.5) * eruptAmt;
          wrF = wrF * (1 - Math.max(clutchAmt, eruptAmt)) + 26.0 * clutchAmt + (-14.0 + shakeA) * eruptAmt;
          wrU = wrU * (1 - Math.max(clutchAmt, eruptAmt)) + (chestY + 12.0) * clutchAmt + (chestY + 28.0 + shakeB) * eruptAmt;
          wrL = wrL * (1 - Math.max(clutchAmt, eruptAmt)) + side * 8.0 * clutchAmt + side * (64.0 + shakeA * 0.5) * eruptAmt;
        } else if (roaring > 0.1) {
          // Stand-alone R Berserk Howl: fling both arms violently wide out & upward shaking in fury
          const shakeR = Math.sin(time * 28 + side) * 6.5 * roaring;
          elbF = elbF * (1 - roaring) - 16.0 * roaring;
          elbU = elbU * (1 - roaring) + (chestY + 4.0) * roaring;
          elbL = elbL * (1 - roaring) + side * 42.0 * roaring;
          wrF = wrF * (1 - roaring) + (-6.0 + shakeR) * roaring;
          wrU = wrU * (1 - roaring) + (chestY + 18.0 + shakeR * 0.6) * roaring;
          wrL = wrL * (1 - roaring) + side * 56.0 * roaring;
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

        // Articulated Palm + 4 Splayed Multi-Phalanx Claw Fingers oriented naturally along forearm axis!
        renderer.pushHiSphere(wx, wy, wz, 5.8, 5.8, 6.4, PURP_DK_R, PURP_DK_G, PURP_DK_B, 1, 0, twistYaw);
        const fDirF = wrF - elbF, fDirU = wrU - elbU, fDirL = wrL - elbL;
        const fLen = Math.hypot(fDirF, fDirU, fDirL) || 1;
        const nF = fDirF / fLen, nU = fDirU / fLen, nL = fDirL / fLen;
        const clawSplay = 1.65 + berserk * 0.85 + meleeStrike * 1.15 + transErupt * 1.35 + roaring * 0.75;
        for (let cl = 0; cl < 4; cl++) {
          const spreadL = (cl - 1.5) * clawSplay;
          const kF = wrF + nF * 4.4, kU = wrU + nU * 4.4, kL = wrL + nL * 4.4 + spreadL;
          const tF = wrF + nF * 8.4, tU = wrU + nU * 8.4 - 1.4, tL = wrL + nL * 8.4 + spreadL * 1.28;
          const kxF = upX(kF, kU, kL), kyF = upY(kF, kU, kL), kzF = upZ(kF, kU, kL);
          const txF = upX(tF, tU, tL), tyF = upY(tF, tU, tL), tzF = upZ(tF, tU, tL);
          drawLimbCap(renderer, wx, wy, wz, kxF, kyF, kzF, 1.5, 1.5, PURP_R, PURP_G, PURP_B, 0, 1.15);
          drawLimbCap(renderer, kxF, kyF, kzF, txF, tyF, tzF, 1.2, 1.2, STEEL_R, STEEL_G, STEEL_B, berserk * 0.4, 1.15);
        }
        // Thumb
        drawLimbCap(renderer, wx, wy, wz, upX(wrF + nF * 4.8, wrU + nU * 4.8, wrL + nL * 4.8 - side * (3.6 + clawSplay * 0.5)), upY(wrF + nF * 4.8, wrU + nU * 4.8, wrL + nL * 4.8 - side * (3.6 + clawSplay * 0.5)), upZ(wrF + nF * 4.8, wrU + nU * 4.8, wrL + nL * 4.8 - side * (3.6 + clawSplay * 0.5)), 1.5, 1.5, PURP_R, PURP_G, PURP_B, 0, 1.15);
      }
      if (rHandWorld) kaiju.spearHandPos = rHandWorld;

      // 6. DETAILED EVANGELION UNIT-01 DEMON HEAD (Thrashing Berserk Head Tilt, Brow Ridges, Visor Sockets, Swept Horn, Fanged Jaw!)
      const neckU = chestY + 11.0;
      const headF = 5.5 + (rawWalkInt + sprintInt * 1.4 + berserk) * 3.8 + punchPitchMod * 4.0 + spearPitchMod * 3.5;
      const headU = neckU + 14.0 - transClutch * 2.0 + transErupt * 2.5;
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

      const headThrashYaw = Math.sin(time * 22) * (transErupt * 0.34 + roaring * 0.14);
      const headThrashRoll = Math.cos(time * 18) * (transErupt * 0.24 + roaring * 0.10);
      const headYaw = twistYaw + headThrashYaw;
      const headRoll = bodyRoll + headThrashRoll;
      const headPitch = bodyPitch * 0.36 + 0.05 - berserkCrouch * 0.14 + transClutch * 0.35 - transErupt * 0.85 - (transActive ? 0 : roaring * 0.68);
      const headDeltaPitch = headPitch - bodyPitch;
      const cHY = Math.cos(headThrashYaw), sHY = Math.sin(headThrashYaw);
      const cHP = Math.cos(headDeltaPitch), sHP = Math.sin(headDeltaPitch);
      const cHR = Math.cos(headThrashRoll), sHR = Math.sin(headThrashRoll);
      const hdTrans = (df, du, dl) => {
        const lr = dl * cHR - du * sHR;
        const ur = du * cHR + dl * sHR;
        const fp = df * cHP + ur * sHP;
        const up = -df * sHP + ur * cHP;
        const fy = fp * cHY - lr * sHY;
        const ly = lr * cHY + fp * sHY;
        return [headF + fy, headU + up, ly];
      };
      const hdX = (df, du, dl) => { const p = hdTrans(df, du, dl); return upX(p[0], p[1], p[2]); };
      const hdY = (df, du, dl) => { const p = hdTrans(df, du, dl); return upY(p[0], p[1], p[2]); };
      const hdZ = (df, du, dl) => { const p = hdTrans(df, du, dl); return upZ(p[0], p[1], p[2]); };

      // Sculpted cranium helmet shell + upper nose bevel + white forehead stripe + occiput crest (in local head space around pivot)
      renderer.pushHiSphere(hdX(2.5, 2.5, 0), hdY(2.5, 2.5, 0), hdZ(2.5, 2.5, 0), 11.2, 12.2, 22.0, purpR, purpG, purpB, 1, 0, headYaw, headPitch, headRoll);
      renderer.pushWedge(hdX(8.3, 1.7, 0), hdY(8.3, 1.7, 0), hdZ(8.3, 1.7, 0), headYaw, headPitch + 1.24, headRoll, 7.0, 15.8, 8.2, purpLit, PURP_LIT_G, PURP_LIT_B, 1, 0);
      drawPlateAngled(renderer, hdX(9.0, 5.3, 0), hdY(9.0, 5.3, 0), hdZ(9.0, 5.3, 0), headYaw, headPitch + 0.14, headRoll, 8.6, 2.8, 9.2, purpLit, PURP_LIT_G, PURP_LIT_B, 0);
      drawPlateAngled(renderer, hdX(-6.0, 5.7, 0), hdY(-6.0, 5.7, 0), hdZ(-6.0, 5.7, 0), headYaw, headPitch - 0.36, headRoll, 7.8, 8.5, 9.2, PURP_DK_R, PURP_DK_G, PURP_DK_B, 0);
      for (const side of SIDE_PAIR) {
        // Multi-tiered lateral temple ear fins (purple gill backing + sharp white stabilizer crest)
        drawPlateAngled(renderer, hdX(-1.7, 4.7, side * 5.6), hdY(-1.7, 4.7, side * 5.6), hdZ(-1.7, 4.7, side * 5.6), headYaw - side * 0.24, headPitch - 0.26, headRoll - side * 0.16, 2.2, 11.4, 14.4, WHITE_R, WHITE_G, WHITE_B, 0);
        drawPlateAngled(renderer, hdX(-2.7, 3.0, side * 5.1), hdY(-2.7, 3.0, side * 5.1), hdZ(-2.7, 3.0, side * 5.1), headYaw - side * 0.22, headPitch - 0.22, headRoll - side * 0.14, 1.8, 8.2, 10.6, CHAR_R, CHAR_G, CHAR_B, 0);
        // Sculpted purple cheek plates & recessed dark visor socket + piercing slanted slit eye!
        drawPlateAngled(renderer, hdX(5.0, 0.3, side * 4.8), hdY(5.0, 0.3, side * 4.8), hdZ(5.0, 0.3, side * 4.8), headYaw - side * 0.18, headPitch + 0.12, headRoll, 2.8, 5.2, 11.8, purpR, purpG, purpB, 0);
        drawPlateAngled(renderer, hdX(8.9, 3.5, side * 3.1), hdY(8.9, 3.5, side * 3.1), hdZ(8.9, 3.5, side * 3.1), headYaw - side * 0.26, headPitch + 0.08, headRoll + side * 0.24, 3.2, 3.0, 5.2, CHAR_R, CHAR_G, CHAR_B, 0);
        drawPlateAngled(renderer, hdX(9.7, 3.5, side * 3.2), hdY(9.7, 3.5, side * 3.2), hdZ(9.7, 3.5, side * 3.2), headYaw - side * 0.28, headPitch + 0.08, headRoll + side * 0.28, 3.0, 1.5, 4.4, eyeR, eyeG, eyeB, 3.0);
      }

      // MULTI-BEVEL SWEPT FOREHEAD HORN + Crown Fin & Green Optical Sensor Dot
      renderer.pushWedge(hdX(8.1, 7.3, 0), hdY(8.1, 7.3, 0), hdZ(8.1, 7.3, 0), headYaw, headPitch + 0.20, headRoll, 2.2, 28.0, 7.4, purpLit, PURP_LIT_G, PURP_LIT_B, 1, 0);
      renderer.pushWedge(hdX(7.3, 8.5, 0), hdY(7.3, 8.5, 0), hdZ(7.3, 8.5, 0), headYaw, headPitch + 0.20, headRoll, 2.5, 16.0, 4.2, purpR, purpG, purpB, 1, 0);
      drawPlateAngled(renderer, hdX(8.7, 11.9, 0), hdY(8.7, 11.9, 0), hdZ(8.7, 11.9, 0), headYaw, headPitch + 0.20, headRoll, 2.4, 6.4, 3.2, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.9);
      drawPlateAngled(renderer, hdX(3.7, 8.7, 0), hdY(3.7, 8.7, 0), hdZ(3.7, 8.7, 0), headYaw, headPitch, headRoll, 1.8, 5.2, 16.0, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.75);

      // UNHINGING MANDIBLE + INDIVIDUAL JAGGED FANGS & STRETCHED CRIMSON TENDONS IN BERSERK / ROAR
      const jawAngle = 0.05 + jawOpen * 0.78 + Math.sin(time * 50) * 0.06 * rageShake;
      const jpF = 1.0, jpU = -3.0;
      const jcF = jpF + Math.cos(jawAngle) * 5.8;
      const jcU = jpU - Math.sin(jawAngle) * 5.8 - 1.5;
      renderer.pushHiSphere(hdX(jcF, jcU, 0), hdY(jcF, jcU, 0), hdZ(jcF, jcU, 0), 7.8, 4.8, 15.0, WHITE_R, WHITE_G, WHITE_B, 1, 0, headYaw, headPitch + jawAngle, headRoll);
      drawPlateAngled(renderer, hdX(jcF + Math.cos(jawAngle) * 6.0, jcU - Math.sin(jawAngle) * 5.4, 0), hdY(jcF + Math.cos(jawAngle) * 6.0, jcU - Math.sin(jawAngle) * 5.4, 0), hdZ(jcF + Math.cos(jawAngle) * 6.0, jcU - Math.sin(jawAngle) * 5.4, 0), headYaw, headPitch + jawAngle, headRoll, 3.8, 3.4, 3.8, GREEN_R, GREEN_G, GREEN_B, greenEm * 0.7);

      if (jawOpen > 0.14) {
        // Individual jagged teeth along upper & lower jaw arc + scarlet glowing gullet & stretched tendons!
        for (let t = -2; t <= 2; t++) {
          const latT = t * 1.35;
          const zOff = 6.8 - Math.abs(t) * 1.1;
          renderer.pushWedge(hdX(jpF + zOff, jpU - 1.4, latT), hdY(jpF + zOff, jpU - 1.4, latT), hdZ(jpF + zOff, jpU - 1.4, latT), headYaw, headPitch + Math.PI, headRoll, 1.1, 2.4, 1.2, WHITE_R, WHITE_G, WHITE_B, 1, 0.25);
          renderer.pushWedge(hdX(jcF + (zOff - 4.0) * Math.cos(jawAngle), jcU - (zOff - 4.0) * Math.sin(jawAngle) + 1.8, latT), hdY(jcF + (zOff - 4.0) * Math.cos(jawAngle), jcU - (zOff - 4.0) * Math.sin(jawAngle) + 1.8, latT), hdZ(jcF + (zOff - 4.0) * Math.cos(jawAngle), jcU - (zOff - 4.0) * Math.sin(jawAngle) + 1.8, latT), headYaw, headPitch + jawAngle, headRoll, 1.1, 2.3, 1.2, WHITE_R, WHITE_G, WHITE_B, 1, 0.25);
        }
        renderer.pushGlowSphere(hdX(jpF + 4.0, jpU - 2.0, 0), hdY(jpF + 4.0, jpU - 2.0, 0), hdZ(jpF + 4.0, jpU - 2.0, 0), 4.6 * jawOpen, 4.6 * jawOpen, 5.2 * jawOpen, 1.0, 0.14, 0.22, 0.85 * jawOpen, 2.0);
        for (const side of SIDE_PAIR) {
          drawLimbCap(
            renderer,
            hdX(jpF, jpU, side * 3.6), hdY(jpF, jpU, side * 3.6), hdZ(jpF, jpU, side * 3.6),
            hdX(jcF, jcU + 1.5, side * 3.4), hdY(jcF, jcU + 1.5, side * 3.4), hdZ(jcF, jcU + 1.5, side * 3.4),
            1.6, 1.6, FLESH_R, FLESH_G, FLESH_B, 0.35
          );
        }
      }
    }
  });
})();
