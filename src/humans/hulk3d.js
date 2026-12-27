window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const HumanRegistry = window.Kaiju3D.HumanRegistry;
  const Rig = window.Kaiju3D.HumanRig;

  // 2008 Incredible Hulk organic olive/jade musculature, tattered purple shorts & radioactive gamma veins
  const SKIN = [0.22, 0.46, 0.18];
  const SKIN_LIT = [0.29, 0.56, 0.23];
  const SKIN_DARK = [0.14, 0.31, 0.12];
  const HAIR = [0.06, 0.08, 0.06];
  const SHORTS = [0.34, 0.18, 0.44];
  const SHORTS_DARK = [0.22, 0.11, 0.30];
  const TEETH = [0.92, 0.91, 0.84];
  const EYE_CALM = [0.80, 0.96, 0.72];
  const EYE_GAMMA = [0.42, 1.0, 0.34];

  function mixRgb(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    ];
  }

  HumanRegistry.register({
    id: 'hulk',
    name: 'The Hulk',
    title: 'The Incredible Hulk',
    capabilities: {
      canGrab: true,
      canGrabCars: true,
      canDamageBuildings: true,
      canFly: false,
      chargeJump: true,
      gammaHulk: true
    },
    stats: {
      speed: 7.4,
      sprintSpeedMultiplier: 2.05,
      turnSpeed: 2.7,
      radius: 0.70,
      height: 2.95,
      maxEnergy: 160,
      energyRegen: 20,
      maxHp: 340,
      hpRegen: 10,
      jumpSpeed: 9.8,
      maxChargeJumpSpeed: 40.0,
      jumpChargeSpeed: 1.05,
      jumpSprintDistanceMult: 1.78,
      gravity: 22,
      grabRange: 3.4,
      carGrabRange: 5.0,
      throwSpeed: 36,
      cameraDistanceY: 3.4,
      cameraDistanceZ: 7.5,
      cameraTargetY: 2.15
    },
    theme: {
      primaryColor: '#3a8c2f',
      accentColor: '#66ff44'
    },
    abilities: {
      beam: {
        kind: 'punch',
        key: 'Click',
        id: 'hulk-heavy-swing',
        name: 'Heavy Smash',
        description: 'Alternating bone-crushing left & right swings that shred enemies and buildings.',
        cooldown: 0.38,
        energyCost: 2,
        animDuration: 0.40,
        range: 5.2,
        radius: 1.8,
        arcRadians: 1.55,
        damage: 118,
        knock: 22,
        buildingDamage: 48
      },
      chest: {
        kind: 'gammaSmash',
        key: 'B',
        id: 'gamma-smash',
        name: 'Gamma Clap',
        description: 'Hold B to charge veins & gamma fury through 4 tiers (3x, 5x, 10x + Green Cracks, Nuclear Gamma Crater).',
        cooldown: 1.25,
        energyCost: 6,
        energyDrain: 9,
        maxChargeTime: 2.6,
        tier4Radius: 310,
        tier4BuildingDamage: 720
      },
      sweep: {
        kind: 'groundSlam',
        key: 'T',
        id: 'seismic-slam',
        name: 'Seismic Slam',
        description: 'Leap and smash the street with devastating brute force.',
        cooldown: 1.4,
        energyCost: 8,
        animDuration: 0.9,
        radius: 6.8,
        damage: 110,
        knock: 20,
        buildingDamage: 46
      },
      melee: {
        kind: 'punch',
        key: 'F',
        id: 'hulk-punch',
        name: 'Heavy Punch',
        description: 'Alternating ferocious heavyweight fists into soldiers, cars, and buildings.',
        cooldown: 0.36,
        energyCost: 2,
        animDuration: 0.38,
        range: 4.5,
        radius: 1.6,
        arcRadians: 1.45,
        damage: 98,
        knock: 18,
        buildingDamage: 40
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'hulk-smash-roar',
        name: 'Hulk Smash',
        description: 'Throw arms wide and roar "HULK SMASH!!!!" to the sky.',
        cooldown: 1.8,
        voiceProfile: 'hulk',
        energyCost: 0,
        animDuration: 1.65,
        line: 'HULK SMASH!!!!'
      },
      grab: {
        kind: 'grab',
        key: 'G',
        id: 'grab-car-throw',
        name: 'Grab Car / Throw',
        description: 'Pick up nearby cars (or enemies) and hurl them explosively.',
        cooldown: 0.22,
        energyCost: 0
      }
    },

    render3D(renderer, human, time) {
      const {
        tint, makeXform, localDir, poseOf,
        drawBox, drawCyl, drawSph, drawHi, drawGlow,
        drawBoneSeg, basisYXZ, drawPlateOnBone, limbStep
      } = Rig;

      const flash = human.hurtFlash > 0 ? 0.5 : 0;
      const pose = poseOf(human);
      const yaw = human.yaw;
      const walkAmt = pose.landPose ? 0 : human.walkIntensity;
      const sprintAmt = pose.sprint;
      const jumpCharge = human.jumpCharge || 0;
      const squashAmt = !pose.landPose && (human.landSquashTimer || 0) > 0
        ? Math.sin(Math.min(1, human.landSquashTimer / 0.22) * Math.PI)
        : 0;
      const airborneJump = !pose.landPose && !pose.slamDive && ((human.y - (human.groundY || 0)) > 0.22);

      // Escalating B-charge gamma state (0 -> 1)
      const gammaFrac = (human.activeChest && human.activeChest.ability && human.activeChest.ability.kind === 'gammaSmash')
        ? Math.min(1, human.chestChargeRatio || 0)
        : 0;
      const isPeakGamma = gammaFrac >= 0.92;
      const gammaTier = gammaFrac >= 0.94 ? 4 : gammaFrac >= 0.65 ? 3 : gammaFrac >= 0.34 ? 2 : (gammaFrac > 0.02 ? 1 : 0);
      const veinRgb = mixRgb([0.11, 0.27, 0.11], [0.42, 1.0, 0.38], Math.min(1, gammaFrac * 1.15));
      const veinEm = gammaFrac > 0.02 ? (0.35 + gammaFrac * 2.45 + Math.sin(time * 18) * 0.15 * gammaFrac) : 0;
      const eyeRgb = mixRgb(EYE_CALM, EYE_GAMMA, Math.min(1, gammaFrac * 1.4));
      const eyeEm = isPeakGamma ? 3.5 : gammaFrac > 0.25 ? (0.8 + gammaFrac * 2.0) : 0.28;

      const punch = human.clawTimer > 0
        ? Math.max(0, Math.min(1, 1 - human.clawTimer / (human.clawDuration || 0.38)))
        : 0;
      const isClap = human.clawKind === 'clap';
      const isThrow = human.clawKind === 'throw';
      const punchEnv = punch <= 0 ? 0 : punch < 0.12 ? Math.sin((punch / 0.12) * Math.PI * 0.5) : punch < 0.58 ? 1 : 0.5 + 0.5 * Math.cos(((punch - 0.58) / 0.42) * Math.PI);
      const punchDrive = punch <= 0.12 ? 0 : punch < 0.36 ? Math.sin(((punch - 0.12) / 0.24) * Math.PI * 0.5) : punch < 0.62 ? 1 : 0.5 + 0.5 * Math.cos(((punch - 0.62) / 0.38) * Math.PI);
      const punchChamber = punchEnv * (1 - punchDrive);
      const punchStep = punch <= 0 ? 0 : punch < 0.20 ? Math.sin((punch / 0.20) * Math.PI * 0.5) : punch < 0.60 ? 1 : 0.5 + 0.5 * Math.cos(((punch - 0.60) / 0.40) * Math.PI);
      const punchSide = human.clawSide || 1;
      const punchHipDrop = punchStep > 0.01 ? -0.18 * punchStep : 0;
      const punchHipZ = 0.11 * punchStep;

      const roarAmt = (human.roarTimer || 0) > 0 ? Math.sin(Math.min(1, (human.roarTimer / 1.65)) * Math.PI) : 0;
      const roarLift = (human.roarTimer || 0) > 0 ? Math.min(1, Math.min(1, human.roarTimer / 0.22) * Math.min(1, (1.65 - Math.max(0, 1.65 - human.roarTimer)) > 0 ? 1 : 1)) : 0;
      const roaring = (human.roarTimer || 0) > 0 ? Math.min(1, Math.sin(Math.min(1, (1.65 - human.roarTimer) / 0.20) * Math.PI * 0.5), Math.min(1, human.roarTimer / 0.28)) : 0;
      const smashSlam = (human.gammaSmashTimer || 0) > 0 ? Math.min(1, human.gammaSmashTimer / 0.22) : 0;
      const liftP = (human.liftTimer || 0) > 0
        ? Math.max(0, Math.min(1, 1 - human.liftTimer / (human.liftDuration || 0.38)))
        : 0;
      const lifting = liftP > 0;
      const liftDown = lifting ? Math.sin(Math.min(1, liftP / 0.45) * Math.PI) : 0;
      const liftHoist = lifting ? Math.max(0, (liftP - 0.30) / 0.70) : 0;

      // Enraged breathing & huffing shoulders at rest + upgraded 2008 heavy running physics
      const walkCycle = human.walkPhase;
      const huffCycle = 0.5 + 0.5 * Math.sin(time * 3.4);
      const enragedHuff = Math.pow(huffCycle, 1.4) * (1 - walkAmt) * (pose.landPose ? 0 : 1);
      const runBound = -Math.cos(walkCycle * 2) * (0.045 + sprintAmt * 0.085) * walkAmt;
      const walkBob = -Math.abs(Math.sin(walkCycle)) * (0.06 + sprintAmt * 0.08) * walkAmt + runBound;
      const idleBreath = enragedHuff * 0.028;
      const hipRollWalk = -Math.cos(walkCycle) * (0.08 + sprintAmt * 0.075) * walkAmt * (1 - punchStep * 0.75);
      const sprintLean = sprintAmt * 0.44 * walkAmt;
      const chargeSquat = jumpCharge * 0.54;
      const bodyPitch = pose.pitch + squashAmt * 0.20 + (gammaFrac > 0 ? Math.sin(time * 42) * 0.012 * gammaFrac : 0);
      const bodyRoll = pose.roll + hipRollWalk + (punch > 0 && !isClap ? punchSide * (0.05 * punchChamber - 0.09 * punchDrive) : 0);

      const hipDrop = pose.landPose
        ? -0.62 * pose.landAmt
        : (squashAmt * -0.22 - chargeSquat - liftDown * 0.36 + walkBob * (1 - punchStep) + punchHipDrop - smashSlam * 0.34);
      const pelvisY = Math.max(0.56, 1.24 + hipDrop);
      const torsoY = pelvisY + 0.54 + idleBreath;

      const hulkHunch = lifting
        ? (0.72 * liftDown - 0.14 * liftHoist)
        : (roaring > 0.05 || human.heldCar)
          ? -0.18 * roaring
          : (0.12 + walkAmt * 0.10 + sprintLean + jumpCharge * 0.34 + smashSlam * 0.46 + enragedHuff * 0.045);
      const punchTorsoLean = !pose.landPose && punch > 0 && !isClap ? (-0.12 * punchChamber + 0.36 * punchDrive) : 0;
      const landTorsoPitch = (pose.landPose ? 0.85 * pose.landAmt : squashAmt * 0.20) + punchTorsoLean + hulkHunch;

      let torsoTwist = human.visualTorsoTwist || 0;
      if (isClap || roaring > 0.05 || human.heldCar) torsoTwist *= 0.15;

      const xf = makeXform(human, bodyPitch, bodyRoll);
      const clp = Math.cos(landTorsoPitch), slp = Math.sin(landTorsoPitch);
      const ct = Math.cos(torsoTwist), st = Math.sin(torsoTwist);
      const torsoXf = (lx, ly, lz) => {
        const dy = ly - pelvisY;
        const lzp = lz + punchHipZ;
        const y1 = pelvisY + dy * clp - lzp * slp;
        const z1 = dy * slp + lzp * clp;
        const x2 = lx * ct + z1 * st;
        const z2 = -lx * st + z1 * ct;
        return xf(x2, y1, z2);
      };
      const rotDir = (vx, vy, vz, dy, dp, dr) => {
        const cy = Math.cos(dy), sy = Math.sin(dy), cp = Math.cos(dp), sp = Math.sin(dp), cr = Math.cos(dr), sr = Math.sin(dr);
        const x1 = vx * cr - vy * sr;
        const y1 = vx * sr + vy * cr;
        const y2 = y1 * cp - vz * sp;
        const z2 = y1 * sp + vz * cp;
        return { x: x1 * cy + z2 * sy, y: y2, z: -x1 * sy + z2 * cy };
      };
      const torsoWorldDir = (vx, vy, vz) => {
        const vy1 = vy * clp - vz * slp;
        const vz1 = vy * slp + vz * clp;
        const vx2 = vx * ct + vz1 * st;
        const vz2 = -vx * st + vz1 * ct;
        return localDir(human, bodyPitch, bodyRoll, vx2, vy1, vz2);
      };
      const torsoOri = (dy = 0, dp = 0, dr = 0) => {
        if (!dy && !dp && !dr && !torsoTwist && !landTorsoPitch) {
          return { yaw, pitch: bodyPitch, roll: bodyRoll };
        }
        const rx = rotDir(1, 0, 0, dy, dp, dr);
        const ry = rotDir(0, 1, 0, dy, dp, dr);
        const rz = rotDir(0, 0, 1, dy, dp, dr);
        return basisYXZ(
          torsoWorldDir(rx.x, rx.y, rx.z),
          torsoWorldDir(ry.x, ry.y, ry.z),
          torsoWorldDir(rz.x, rz.y, rz.z)
        );
      };
      const bodyRightW = localDir(human, bodyPitch, bodyRoll, 1, 0, 0);
      const bodyFwdW = localDir(human, bodyPitch, bodyRoll, 0, 0, 1);
      const torsoRightW = torsoWorldDir(1, 0, 0);
      const torsoFwdW = torsoWorldDir(0, 0, 1);
      const oTorso = torsoOri();

      const skin = tint(SKIN, flash);
      const skinLit = tint(SKIN_LIT, flash);
      const skinDark = tint(SKIN_DARK, flash);
      const shorts = tint(SHORTS, flash);
      const shortsDark = tint(SHORTS_DARK, flash);

      // 1. Massive Sculpted Hulk Thighs, Tattered Purple Shorts Legs, Calves & Bare Feet
      for (const side of [-1, 1]) {
        const isFrontLandLeg = pose.landPose && side > 0;
        const isBackLandLeg = pose.landPose && side < 0;
        const legPhase = walkCycle + (side > 0 ? 0 : Math.PI);
        const legSin = Math.sin(legPhase);
        const legCos = Math.cos(legPhase);

        const idleThigh = side > 0 ? 0.14 : -0.10;
        const idleFlex = side > 0 ? 0.24 : 0.18;
        const amp = 0.52 + sprintAmt * 0.46;
        const walkThigh = (legSin * amp + 0.08 * Math.sin(2 * legPhase)) * walkAmt + idleThigh * (1 - walkAmt);
        const swingFlex = Math.max(0, legCos) * (0.80 + sprintAmt * 0.46);
        const stanceFlex = (0.24 + sprintAmt * 0.14) + squashAmt * 0.45;
        const walkFlex = Math.max(0.10, (swingFlex + stanceFlex * (1 - Math.max(0, legCos))) * walkAmt + idleFlex * (1 - walkAmt) + squashAmt * 0.45);

        let thighPitch = walkThigh;
        let kneeFlex = walkFlex;
        let legSpread = side * (0.09 + walkAmt * 0.02 + sprintAmt * 0.05);

        if (lifting) {
          thighPitch = 0.72 * liftDown;
          kneeFlex = 0.96 * liftDown + 0.20;
          legSpread = side * 0.22;
        } else if (jumpCharge > 0.04) {
          // Deep coiled frog/predator squat ready to explode skyward
          thighPitch = 1.05 * jumpCharge;
          kneeFlex = 1.68 * jumpCharge;
          legSpread = side * (0.14 + 0.14 * jumpCharge);
        } else if (isFrontLandLeg || smashSlam > 0.1) {
          const amt = Math.max(pose.landAmt, smashSlam);
          thighPitch = 1.52 * amt;
          kneeFlex = 1.54 * amt;
          legSpread = side * 0.24;
        } else if (isBackLandLeg) {
          thighPitch = -0.28 * pose.landAmt;
          kneeFlex = 1.28 * pose.landAmt;
          legSpread = side * 0.18;
        } else if (pose.slamDive) {
          thighPitch = 0.36;
          kneeFlex = 0.72;
        } else if (airborneJump) {
          const climb = (human.vy || 0) > 2;
          thighPitch = climb ? (side > 0 ? 0.62 : 0.15) : (side > 0 ? 0.50 : -0.18);
          kneeFlex = climb ? (side > 0 ? 1.15 : 0.55) : (side > 0 ? 0.92 : 0.44);
          legSpread = side * 0.14;
        } else if (gammaFrac > 0.05) {
          // Wide braced seismic smash stance
          thighPitch = side > 0 ? 0.32 : -0.22;
          kneeFlex = 0.48 + gammaFrac * 0.26;
          legSpread = side * (0.22 + gammaFrac * 0.10);
        }

        if (punchStep > 0.01 && !pose.landPose && !pose.slamDive && jumpCharge <= 0.04) {
          const isLeadFoot = side === -punchSide;
          const targetThigh = isLeadFoot ? 0.70 : -0.44;
          const targetFlex = isLeadFoot ? 0.90 : 0.24;
          const targetSpread = side * (isLeadFoot ? 0.18 : 0.14);
          thighPitch = thighPitch + (targetThigh - thighPitch) * punchStep;
          kneeFlex = kneeFlex + (targetFlex - kneeFlex) * punchStep;
          legSpread = legSpread + (targetSpread - legSpread) * punchStep;
        }

        const shinPitch = thighPitch - Math.max(0.02, kneeFlex);
        const ankleFlexPitch = pose.landPose
          ? bodyPitch
          : bodyPitch + Math.max(-0.35, Math.min(0.45, (shinPitch - bodyPitch) * 0.45));

        const hip = { x: side * 0.245, y: pelvisY - 0.02, z: punchHipZ };
        const knee = limbStep(hip, thighPitch, legSpread, 0.56);
        const ankle = limbStep(knee, shinPitch, legSpread * 0.30, 0.55);
        const foot = limbStep(ankle, ankleFlexPitch - bodyPitch, 0, 0.08);

        const hipW = xf(hip.x, hip.y, hip.z);
        const kneeW = xf(knee.x, knee.y, knee.z);
        const ankleW = xf(ankle.x, ankle.y, ankle.z);
        const footW = xf(foot.x, foot.y, foot.z + 0.10);

        // Muscular thigh covered half-way in shredded purple pants + ragged cloth hem teeth
        drawSph(renderer, hipW, yaw, bodyPitch, bodyRoll, 0.27, 0.25, 0.27, shorts, 1, 0);
        drawBoneSeg(renderer, hipW, kneeW, 0.265, 0.255, skin, 1, 0);
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.01, 0, 0.12, 0.30, 0.34, 0.29, shorts, 'hi');
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.04, side * 0.05, -0.02, 0.12, 0.14, 0.16, shortsDark, 'box');
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.075, 0, -0.08, 0.19, 0.26, 0.10, skinLit, 'hi');

        // Sculpted muscular knee & monstrous bulging calf + glowing calf vein on B charge
        drawSph(renderer, kneeW, yaw, bodyPitch, bodyRoll, 0.20, 0.19, 0.20, skinDark, 1, 0);
        drawBoneSeg(renderer, kneeW, ankleW, 0.225, 0.215, skin, 1, 0);
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, -0.045, 0, 0.04, 0.21, 0.34, 0.16, skinLit, 'hi');
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, 0.045, side * 0.055, 0, 0.032, 0.32, 0.026, veinRgb, 'box', veinEm);

        // Huge bare green muscular Hulk feet & heavy wide toes
        drawSph(renderer, ankleW, yaw, ankleFlexPitch, bodyRoll, 0.165, 0.13, 0.165, skinDark, 1, 0);
        drawHi(renderer, footW, yaw, ankleFlexPitch, bodyRoll, 0.25, 0.13, 0.42, skin, 1, 0);
        for (const toe of [-0.07, 0, 0.07]) {
          drawHi(renderer, xf(foot.x + toe, foot.y - 0.02, foot.z + 0.27), yaw, ankleFlexPitch, bodyRoll, 0.068, 0.065, 0.12, skinLit, 1, 0);
        }
      }

      // 2. Massive 2008 Muscular Torso, Tattered Purple Shorts Pelvis, Striated Pecs & Glowing Veins
      drawHi(renderer, torsoXf(0, pelvisY + 0.04, 0.01), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.62, 0.28, 0.44, shorts, 1, 0);
      drawBox(renderer, torsoXf(0, pelvisY + 0.13, 0.02), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.56, 0.10, 0.40, shortsDark, 1, 0);
      for (const side of [-1, 1]) {
        drawBox(renderer, torsoXf(side * 0.22, pelvisY - 0.02, 0.16), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.16, 0.12, 0.10, shortsDark, 1, 0);
      }

      // Core abdominal six-pack & flaring muscular lats
      drawHi(renderer, torsoXf(0, pelvisY + 0.29, 0.02), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.66, 0.34, 0.44, skinDark, 1, 0);
      for (let i = 0; i < 3; i++) {
        const ay = pelvisY + 0.18 + i * 0.08;
        for (const side of [-1, 1]) {
          drawHi(renderer, torsoXf(side * 0.095, ay, 0.205), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.17, 0.078, 0.09, skinLit, 1, 0);
        }
      }

      // Colossal broad chest & mountainous trapezius yoke (2008 feral silhouette!)
      const shHuffY = enragedHuff * 0.054;
      drawHi(renderer, torsoXf(0, torsoY + 0.06 + enragedHuff * 0.014, 0.04 + enragedHuff * 0.022), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.96 + enragedHuff * 0.03, 0.56 + enragedHuff * 0.02, 0.62 + enragedHuff * 0.03, skin, 1, 0);
      for (const side of [-1, 1]) {
        const oPec = torsoOri(side * 0.12, -0.04, side * 0.06);
        const oTrap = torsoOri(0, -0.22, side * 0.28);
        drawBox(renderer, torsoXf(side * 0.20, torsoY + 0.08 + shHuffY * 0.35, 0.26 + enragedHuff * 0.026), oPec.yaw, oPec.pitch, oPec.roll, 0.36, 0.23, 0.13, skinLit, 1, 0);
        drawHi(renderer, torsoXf(side * 0.22, torsoY + 0.29 + shHuffY, -0.02), oTrap.yaw, oTrap.pitch, oTrap.roll, 0.38, 0.22, 0.34, skin, 1, 0);
        drawHi(renderer, torsoXf(side * 0.30, torsoY - 0.02, -0.08), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.32, 0.38, 0.30, skinDark, 1, 0);

        // Bulging chest & shoulder gamma veins seated flush across upper chest
        const oVeinChest = torsoOri(side * 0.16, 0.05, side * 0.35);
        drawBox(renderer, torsoXf(side * 0.18, torsoY + 0.13, 0.325), oVeinChest.yaw, oVeinChest.pitch, oVeinChest.roll, 0.022, 0.20, 0.016, veinRgb, 1, veinEm);
        drawBox(renderer, torsoXf(side * 0.30, torsoY + 0.18, 0.235), oVeinChest.yaw, oVeinChest.pitch, oVeinChest.roll, 0.024, 0.16, 0.016, veinRgb, 1, veinEm);
      }
      // Muscular dorsal spine ridge
      drawHi(renderer, torsoXf(0, torsoY + 0.12, -0.25), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.34, 0.46, 0.22, skinDark, 1, 0);

      // 3. Colossal Gorilla-Fury Arms, Clenched Fists, Gamma Veins & Tier-4 Crackling Energy Arcs
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const isPunchArm = punch > 0 && !isClap && !isThrow && (human.clawSide || 1) === side;
        const isGuardArm = punch > 0 && !isClap && !isThrow && (human.clawSide || 1) !== side;

        // Upgraded running swinging arms + natural angry flexed resting arms with huffing shoulders
        const armSin = Math.sin(walkCycle + (side > 0 ? Math.PI : 0));
        const idlePitch = 0.12 + enragedHuff * 0.07;
        const idleElbow = 0.62 + enragedHuff * 0.11;
        const swingAmp = 0.72 + sprintAmt * 0.56;
        const walkArmPitch = idlePitch * (1 - walkAmt) + (armSin * swingAmp + 0.18 + sprintAmt * 0.16) * walkAmt;
        const walkElbow = idleElbow * (1 - walkAmt) + (0.38 + Math.max(0, armSin) * 0.52 + sprintAmt * 0.24) * walkAmt;

        let armPitch = walkArmPitch;
        let armSpread = side * (0.065 + enragedHuff * 0.022 + walkAmt * (0.06 + sprintAmt * 0.05));
        let elbowBend = walkElbow;

        if (lifting) {
          // Sweep hands down under chassis then hoist car smoothly overhead!
          armPitch = 0.95 * (1 - liftHoist) + 2.65 * liftHoist;
          armSpread = side * 0.32;
          elbowBend = 0.24;
        } else if (human.heldCar) {
          // Raise both huge fists overhead gripping lifted car!
          armPitch = 2.65;
          armSpread = side * 0.34;
          elbowBend = 0.24;
        } else if (roaring > 0.04) {
          // "HULK SMASH!!!!" iconic outstretched arms flung wide & roaring to the sky
          armPitch = walkArmPitch + (0.65 - walkArmPitch) * roaring;
          armSpread = side * (0.18 + 0.76 * roaring);
          elbowBend = 0.32;
        } else if (isClap) {
          // Explosive seismic clap / slam on B release!
          const clapAmt = Math.sin(punch * Math.PI);
          armPitch = 1.48;
          armSpread = side * (0.82 - clapAmt * 0.78);
          elbowBend = 0.18;
        } else if (isThrow) {
          const thr = Math.sin(punch * Math.PI);
          armPitch = 2.6 - thr * 1.4;
          armSpread = side * 0.26;
          elbowBend = 0.20;
        } else if (gammaFrac > 0.02) {
          // Charging B: fists drawn back/wide trembling with rising gamma energy before the clap!
          const vib = Math.sin(time * (24 + gammaTier * 12) + side) * 0.05 * gammaFrac;
          armPitch = 1.45 + gammaFrac * 0.32 + vib;
          armSpread = side * (0.48 + gammaFrac * 0.36);
          elbowBend = 0.34 - gammaFrac * 0.14;
        } else if (smashSlam > 0.04) {
          armPitch = 1.42 * smashSlam;
          armSpread = side * 0.22;
          elbowBend = 0.12;
        } else if (jumpCharge > 0.04) {
          armPitch = -0.38 * jumpCharge;
          armSpread = side * (0.16 + 0.24 * jumpCharge);
          elbowBend = 0.45 * jumpCharge;
        } else if (pose.landPose) {
          armPitch = (side > 0 ? 1.05 : -0.42) * pose.landAmt;
          armSpread = side * (side > 0 ? 0.22 : 0.44);
          elbowBend = 0.16;
        } else if (pose.slamDive) {
          armPitch = 1.28;
          armSpread = side * 0.22;
          elbowBend = 0.10;
        } else if (isPunchArm) {
          const coilW = 1 - punchDrive;
          armPitch = walkArmPitch + ((0.22 * coilW + 1.82 * punchDrive) - walkArmPitch) * punchEnv;
          armSpread = armSpread + (side * (0.28 * coilW - 0.18 * punchDrive) - armSpread) * punchEnv;
          elbowBend = walkElbow + ((1.42 * coilW + 0.08 * punchDrive) - walkElbow) * punchEnv;
        } else if (isGuardArm) {
          const coilW = 1 - punchDrive;
          armPitch = walkArmPitch + ((0.46 * coilW + 0.12 * punchDrive) - walkArmPitch) * punchEnv;
          armSpread = armSpread + (side * (0.20 + 0.12 * punchDrive) - armSpread) * punchEnv;
          elbowBend = walkElbow + ((0.92 * coilW + 1.08 * punchDrive) - walkElbow) * punchEnv;
        } else if (airborneJump) {
          armPitch = (human.vy || 0) > 0 ? 2.15 : 1.05;
          armSpread = side * 0.42;
          elbowBend = 0.35;
        }

        const shLocal = { x: side * 0.485, y: torsoY + 0.16 + shHuffY, z: 0.02 + enragedHuff * 0.015 };
        // Colossal bulging shoulder deltoids
        drawHi(renderer, torsoXf(shLocal.x, shLocal.y + 0.03, shLocal.z), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.38, 0.34, 0.36, skin, 1, 0);
        drawHi(renderer, torsoXf(side * 0.52, shLocal.y + 0.05, shLocal.z + 0.04), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.28, 0.26, 0.28, skinLit, 1, 0);

        const shoulder = { x: shLocal.x, y: shLocal.y - 0.02, z: shLocal.z };
        const elbow = limbStep(shoulder, armPitch, armSpread, 0.44);
        const wrist = limbStep(elbow, armPitch + elbowBend, armSpread * 0.32, 0.46);
        const fist = limbStep(wrist, armPitch + elbowBend + 0.06, armSpread * 0.14, 0.14);

        const shW = torsoXf(shoulder.x, shoulder.y, shoulder.z);
        const elW = torsoXf(elbow.x, elbow.y, elbow.z);
        const wrW = torsoXf(wrist.x, wrist.y, wrist.z);
        const fistW = torsoXf(fist.x, fist.y, fist.z);

        // Huge biceps & gamma veins seated flush across muscle surface
        drawBoneSeg(renderer, shW, elW, 0.20, 0.195, skin, 1, 0);
        drawPlateOnBone(renderer, shW, elW, torsoRightW, torsoFwdW, 0.055, 0, 0, 0.17, 0.32, 0.11, skinLit, 'hi');
        drawPlateOnBone(renderer, shW, elW, torsoRightW, torsoFwdW, 0.098, side * 0.015, 0, 0.020, 0.26, 0.016, veinRgb, 'box', veinEm);

        // Massive thick forearms + branching glowing gamma veins
        drawSph(renderer, elW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.195, 0.185, 0.195, skinDark, 1, 0);
        drawBoneSeg(renderer, elW, wrW, 0.235, 0.225, skin, 1, 0);
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.065, 0, 0, 0.20, 0.36, 0.12, skinLit, 'hi');
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.110, side * 0.022, 0, 0.022, 0.32, 0.016, veinRgb, 'box', veinEm);
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.078, -side * 0.065, 0.02, 0.018, 0.28, 0.016, veinRgb, 'box', veinEm);

        // Titanic Hulk fists
        drawSph(renderer, wrW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.175, 0.16, 0.175, skinDark, 1, 0);
        const fOrient = drawBoneSeg(renderer, wrW, fistW, 0.19, 0.16, skin, 1, 0);
        drawHi(renderer, fistW, fOrient.yaw, fOrient.pitch, 0, 0.24, 0.22, 0.22, skinLit, 1, 0);

        // Escalating green gamma aura + highest-charge crackling green energy arcs!
        if (gammaFrac > 0.08) {
          drawGlow(renderer, fistW, 0.14 + gammaFrac * 0.24, 0.14 + gammaFrac * 0.24, 0.14 + gammaFrac * 0.24, EYE_GAMMA, 0.45 + gammaFrac * 0.50, 1.4 + gammaFrac * 2.4);
        }
        if (isPeakGamma) {
          for (let k = 0; k < 4; k++) {
            const ang = time * 19 + k * 1.57 + side * 0.9;
            const rArc = 0.24 + 0.14 * Math.sin(time * 37 + k);
            const ax = fistW.x + Math.cos(ang) * rArc;
            const ay = fistW.y + Math.sin(ang * 1.7) * rArc;
            const az = fistW.z + Math.sin(ang) * rArc;
            renderer.pushGlowCylinder(
              ax, ay, az,
              ang, ang * 0.7, time * 11,
              0.022, 0.42 + (k % 2) * 0.16, 0.022,
              0.52, 1.0, 0.44, 0.95, 3.6
            );
            renderer.pushGlowSphere(ax, ay, az, 0.06, 0.06, 0.06, 0.78, 1.0, 0.62, 0.96, 3.8);
          }
          // Crackling gamma bolts arching across shoulder traps
          const sAng = time * 23 + side * 2.1;
          renderer.pushGlowCylinder(
            shW.x + Math.cos(sAng) * 0.22, shW.y + 0.18 + Math.sin(sAng) * 0.10, shW.z + Math.sin(sAng) * 0.20,
            sAng, sAng * 0.5, 0.4,
            0.020, 0.46, 0.020,
            0.46, 1.0, 0.38, 0.92, 3.5
          );
        }
      }

      if (isPeakGamma) {
        drawGlow(renderer, torsoXf(0, torsoY + 0.10, 0.06), 0.72, 0.85, 0.72, EYE_GAMMA, 0.24, 1.8);
      }

      // 4. 2008 Head: Heavy Brow, Wild Mop Hair, Snarling Jaw & Gamma-Glowing Eyes
      const roarPitch = roaring > 0.04 ? -0.68 * roaring : 0; // Roar skyward!
      const headPitchDelta = roarPitch + (jumpCharge * -0.22) + (human.heldCar ? -0.24 : 0);
      const oHead = torsoOri(0, headPitchDelta, 0);
      const headY = torsoY + 0.46 + (roaring > 0.04 ? 0.06 * roaring : 0);

      // Massive bull neck buried inside Hulk traps + neck gamma veins
      drawCyl(renderer, torsoXf(0, torsoY + 0.32, 0.02), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.23, 0.16, 0.23, skinDark, 1, 0);
      for (const side of [-1, 1]) {
        drawBox(renderer, torsoXf(side * 0.10, torsoY + 0.33, 0.12), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.022, 0.14, 0.022, veinRgb, 1, veinEm);
      }

      // Cranium & squared rugged 2008 jaw
      drawHi(renderer, torsoXf(0, headY + 0.02, 0.00), oHead.yaw, oHead.pitch, oHead.roll, 0.26, 0.28, 0.27, skin, 1, 0);
      drawBox(renderer, torsoXf(0, headY - 0.065, 0.055), oHead.yaw, oHead.pitch, oHead.roll, 0.21, 0.12, 0.18, skinLit, 1, 0);

      // Wild dark shaggy 2008 Hulk hair mop
      drawHi(renderer, torsoXf(0, headY + 0.12, -0.02), oHead.yaw, oHead.pitch, oHead.roll, 0.27, 0.12, 0.28, HAIR, 1, 0);
      drawHi(renderer, torsoXf(0, headY + 0.03, -0.10), oHead.yaw, oHead.pitch, oHead.roll, 0.25, 0.20, 0.14, HAIR, 1, 0);
      drawBox(renderer, torsoXf(0, headY + 0.11, 0.08), oHead.yaw, oHead.pitch + 0.22, oHead.roll, 0.22, 0.06, 0.10, HAIR, 1, 0);

      // Pronounced heavy brow ridge + glowing green eyes on high gamma charge
      drawBox(renderer, torsoXf(0, headY + 0.062, 0.125), oHead.yaw, oHead.pitch + 0.12, oHead.roll, 0.20, 0.044, 0.06, skinDark, 1, 0);
      for (const side of [-1, 1]) {
        const oEye = torsoOri(0, headPitchDelta, side * 0.16);
        drawBox(renderer, torsoXf(side * 0.052, headY + 0.038, 0.132), oEye.yaw, oEye.pitch, oEye.roll, 0.048, 0.018, 0.024, HAIR, 1, 0);
        drawBox(renderer, torsoXf(side * 0.052, headY + 0.038, 0.139), oEye.yaw, oEye.pitch, oEye.roll, 0.036, 0.012, 0.018, eyeRgb, 1, eyeEm);
        if (isPeakGamma) {
          drawGlow(renderer, torsoXf(side * 0.052, headY + 0.038, 0.150), 0.042, 0.032, 0.042, EYE_GAMMA, 0.92, 3.2);
        }
      }

      // Snarling roaring open mouth & teeth (widens dramatically on R "HULK SMASH!!!!")
      const jawDrop = (roaring > 0.04 || gammaFrac > 0.35) ? (0.045 * Math.max(roaring, gammaFrac * 0.6)) : 0;
      drawBox(renderer, torsoXf(0, headY - 0.045 - jawDrop * 0.4, 0.128), oHead.yaw, oHead.pitch, oHead.roll, 0.11, 0.022 + jawDrop * 1.1, 0.034, HAIR, 1, 0);
      drawBox(renderer, torsoXf(0, headY - 0.036, 0.135), oHead.yaw, oHead.pitch, oHead.roll, 0.088, 0.012, 0.022, TEETH, 1, 0);
      if (jawDrop > 0.015) {
        drawBox(renderer, torsoXf(0, headY - 0.062 - jawDrop * 0.7, 0.132), oHead.yaw, oHead.pitch, oHead.roll, 0.080, 0.012, 0.022, TEETH, 1, 0);
      }
    }
  });
})();
