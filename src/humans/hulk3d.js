window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const HumanRegistry = window.Kaiju3D.HumanRegistry;
  const Rig = window.Kaiju3D.HumanRig;

  // Avengers 2012 organic muscle skin, torn purple shorts, & pure shader-driven 2D vascularity
  const SKIN = [0.22, 0.44, 0.18];
  const SKIN_LIT = [0.28, 0.53, 0.23];
  const SKIN_DARK = [0.15, 0.31, 0.13];
  const HAIR = [0.06, 0.07, 0.06];
  const SHORTS = [0.33, 0.18, 0.42];
  const SHORTS_DARK = [0.21, 0.11, 0.29];
  const TEETH = [0.92, 0.90, 0.83];
  const EYE_CALM = [0.76, 0.94, 0.68];
  const EYE_GAMMA = [0.40, 1.0, 0.32];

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
      speed: 7.6,
      sprintSpeedMultiplier: 2.08,
      turnSpeed: 2.7,
      radius: 0.72,
      height: 2.68,
      maxEnergy: 160,
      energyRegen: 20,
      maxHp: 340,
      hpRegen: 10,
      jumpSpeed: 11.6,
      minChargeJumpSpeed: 15.0,
      maxChargeJumpSpeed: 40.0,
      jumpChargeDelay: 0.5,
      jumpChargeSpeed: 1.05,
      jumpSprintDistanceMult: 1.78,
      gravity: 22,
      grabRange: 3.5,
      carGrabRange: 5.0,
      throwSpeed: 36,
      cameraDistanceY: 3.15,
      cameraDistanceZ: 7.1,
      cameraTargetY: 1.85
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
        description: 'Wind up behind and unleash alternating overhead smashing haymakers.',
        cooldown: 0.52,
        energyCost: 2,
        animDuration: 0.54,
        range: 5.4,
        radius: 1.85,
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
        name: 'Overhead Slam',
        description: 'Wind up wide and hammer enemies, cars, and buildings with alternating fists.',
        cooldown: 0.50,
        energyCost: 2,
        animDuration: 0.52,
        range: 4.8,
        radius: 1.7,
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
        drawHi, drawGlow, drawCapSeg,
        basisYXZ, drawPlateOnBone, limbStep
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

      // Pure 2D shaded vascular veins baked directly into skin shader (-4.0 at calm rest -> -5.35 max green glow)
      const gammaFrac = human.pendingGammaBlast
        ? 1.0
        : (human.activeChest && human.activeChest.ability && human.activeChest.ability.kind === 'gammaSmash')
          ? Math.min(1, human.chestChargeRatio || 0)
          : 0;
      const isPeakGamma = gammaFrac >= 0.92;
      const gammaTier = gammaFrac >= 0.94 ? 4 : gammaFrac >= 0.65 ? 3 : gammaFrac >= 0.34 ? 2 : (gammaFrac > 0.02 ? 1 : 0);
      const hulkEm = flash > 0 ? 0 : (-4.0 - gammaFrac * 1.35);
      const eyeRgb = mixRgb(EYE_CALM, EYE_GAMMA, Math.min(1, gammaFrac * 1.4));
      const eyeEm = isPeakGamma ? 3.5 : gammaFrac > 0.25 ? (0.8 + gammaFrac * 2.0) : 0.22;

      const punch = human.clawTimer > 0
        ? Math.max(0, Math.min(1, 1 - human.clawTimer / (human.clawDuration || 0.52)))
        : 0;
      const isClap = punch > 0 && human.clawKind === 'clap';
      const isThrow = punch > 0 && human.clawKind === 'throw';
      const isThrowHeld = punch > 0 && human.clawKind === 'throwHeld';
      const isPunchSwing = punch > 0 && !isClap && !isThrow && !isThrowHeld;
      const holdingEnemy = Boolean(!human.heldCar && human.heldEnemy && human.heldEnemy.active && human.heldEnemy.state === 'held');
      // 3-stage Avengers 2012 haymaker: deep windup behind him (0..0.38) -> high overhead arc (0.38..0.62) -> crushing smash down + recover (0.62..1.0)
      const punchWind = !isPunchSwing ? 0
        : punch < 0.38 ? Math.sin((punch / 0.38) * Math.PI * 0.5)
          : punch < 0.58 ? Math.cos(((punch - 0.38) / 0.20) * Math.PI * 0.5)
            : 0;
      const punchArc = !isPunchSwing ? 0
        : punch < 0.72 ? (punch <= 0.30 ? 0 : Math.sin(((punch - 0.30) / 0.42) * Math.PI * 0.5))
          : Math.cos(((punch - 0.72) / 0.28) * Math.PI * 0.5);
      const punchEnv = !isPunchSwing ? 0
        : punch < 0.14 ? Math.sin((punch / 0.14) * Math.PI * 0.5)
          : punch < 0.74 ? 1
            : 0.5 + 0.5 * Math.cos(((punch - 0.74) / 0.26) * Math.PI);
      const punchOverPeak = (isPunchSwing && punch > 0.26 && punch < 0.66) ? Math.sin(((punch - 0.26) / 0.40) * Math.PI) : 0;
      const punchStep = !isPunchSwing ? 0
        : punch < 0.36 ? (punch / 0.36) * 0.45
          : punch < 0.68 ? 0.45 + Math.sin(((punch - 0.36) / 0.32) * Math.PI * 0.5) * 0.55
            : Math.cos(((punch - 0.68) / 0.32) * Math.PI * 0.5);
      const throwFwd = isThrow ? Math.sin(Math.min(1, punch / 0.42) * Math.PI * 0.5) : 0;
      const throwReturnT = isThrow && punch > 0.42 ? (punch - 0.42) / 0.58 : 0;
      const throwSmoothRet = throwReturnT * throwReturnT * (3 - 2 * throwReturnT);
      const punchSide = human.clawSide || 1;
      const punchHipDrop = punchStep > 0.01 ? -0.18 * punchStep : 0;
      const punchHipZ = 0.12 * punchStep;

      const roarDur = human.roarDuration || 1.65;
      const roaring = (human.roarTimer || 0) > 0 ? Math.min(1, Math.sin(Math.min(1, (roarDur - human.roarTimer) / Math.min(0.20, roarDur * 0.30)) * Math.PI * 0.5), Math.min(1, human.roarTimer / Math.min(0.28, roarDur * 0.30))) : 0;
      const smashSlam = (human.gammaSmashTimer || 0) > 0 ? Math.min(1, human.gammaSmashTimer / 0.22) : 0;
      const liftP = (human.liftTimer || 0) > 0
        ? Math.max(0, Math.min(1, 1 - human.liftTimer / (human.liftDuration || 0.38)))
        : 0;
      const lifting = liftP > 0;
      const liftDown = lifting ? Math.sin(Math.min(1, liftP / 0.45) * Math.PI) : 0;
      const liftHoist = lifting ? Math.max(0, (liftP - 0.30) / 0.70) : 0;

      // Avengers 2012 lower crouched ape posture + enraged huffing breathing + bounding run physics
      const walkCycle = human.walkPhase;
      const huffCycle = 0.5 + 0.5 * Math.sin(time * 3.4);
      const enragedHuff = Math.pow(huffCycle, 1.45) * (1 - walkAmt) * (pose.landPose ? 0 : 1);
      const runBound = (1 - Math.abs(Math.cos(walkCycle))) * (0.095 * sprintAmt) * walkAmt;
      const walkBob = -Math.abs(Math.cos(walkCycle)) * (0.042 + sprintAmt * 0.018) * walkAmt + runBound;
      const idleBreath = enragedHuff * 0.026;
      const hipRollWalk = -Math.cos(walkCycle) * (0.085 + sprintAmt * 0.075) * walkAmt * (1 - punchStep * 0.75) * (gammaFrac > 0.05 ? 0.40 : 1);
      const sprintLean = sprintAmt * 0.40 * walkAmt;
      const chargeSquat = jumpCharge * 0.48;
      const bodyPitch = pose.pitch + squashAmt * 0.18 + (gammaFrac > 0 ? Math.sin(time * 42) * 0.012 * gammaFrac : 0);
      const bodyRoll = pose.roll + hipRollWalk + (punch > 0 && !isClap ? punchSide * (0.08 * punchWind - 0.12 * punchArc) : 0);

      // Lower pelvis height (0.98m) creates Avengers 2012 shorter crouched gorilla build
      const hipDrop = pose.landPose
        ? -0.48 * pose.landAmt
        : (squashAmt * -0.18 - chargeSquat - liftDown * 0.32 + walkBob * (1 - punchStep) + punchHipDrop - smashSlam * 0.30);
      const pelvisY = Math.max(0.50, 0.99 + hipDrop);
      const torsoY = pelvisY + 0.52 + idleBreath;

      const hulkHunch = lifting
        ? (0.68 * liftDown - 0.14 * liftHoist)
        : (roaring > 0.05 || human.heldCar)
          ? -0.16 * roaring
          : (0.24 + walkAmt * 0.10 + sprintLean + jumpCharge * 0.30 + smashSlam * 0.42 + enragedHuff * 0.045);
      const punchTorsoLean = !pose.landPose && isPunchSwing
        ? (-0.16 * punchWind + 0.38 * punchArc)
        : (!pose.landPose && isThrow ? 0.24 * throwFwd * (1 - throwSmoothRet) : 0);
      const landTorsoPitch = (pose.landPose ? 0.80 * pose.landAmt : squashAmt * 0.18) + punchTorsoLean + hulkHunch;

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

      // 1. Shorter, Massively Muscular Avengers 2012 Legs with Crouched Ape Flex & Seamless Hip/Knee Bridges
      for (const side of [-1, 1]) {
        const isFrontLandLeg = pose.landPose && side > 0;
        const isBackLandLeg = pose.landPose && side < 0;
        const legPhase = walkCycle + (side > 0 ? 0 : Math.PI);
        const legSin = Math.sin(legPhase);
        const legCos = Math.cos(legPhase);

        // Deep crouched gorilla/ape ready leg flex -> powerful high-knee bounding sprint drive
        const idleThigh = side > 0 ? 0.28 : 0.14;
        const idleFlex = side > 0 ? 0.48 : 0.42;
        const swingDrive = Math.max(0, legSin);
        const rawWalkThigh = legSin * 0.52 + 0.18 + 0.08 * Math.sin(2 * legPhase);
        const rawSprintThigh = legSin * 0.88 + swingDrive * 0.42 + 0.16 + 0.09 * Math.sin(2 * legPhase);
        const walkThigh = (rawWalkThigh * (1 - sprintAmt) + rawSprintThigh * sprintAmt) * walkAmt + idleThigh * (1 - walkAmt);
        const kneeLiftPhase = Math.max(0, legSin);
        const heelKick = Math.max(0, legCos) * (0.82 + sprintAmt * 0.64);
        const kneeTuck = kneeLiftPhase * (1.24 * sprintAmt);
        const swingFlex = Math.max(heelKick, kneeTuck);
        const swingBlend = Math.min(1, Math.max(Math.max(0, legCos), kneeLiftPhase * sprintAmt));
        const stanceFlex = (0.36 + sprintAmt * 0.08 * Math.max(0, -legCos)) + squashAmt * 0.42;
        const walkFlex = Math.max(0.18, (swingFlex + stanceFlex * (1 - swingBlend)) * walkAmt + idleFlex * (1 - walkAmt) + squashAmt * 0.42);

        let thighPitch = walkThigh;
        let kneeFlex = walkFlex;
        let legSpread = side * (0.11 + walkAmt * 0.02 + sprintAmt * 0.05);

        if (lifting) {
          thighPitch = 0.72 * liftDown + 0.22;
          kneeFlex = 0.96 * liftDown + 0.42;
          legSpread = side * 0.24;
        } else if (jumpCharge > 0.04) {
          thighPitch = 0.28 + 0.85 * jumpCharge;
          kneeFlex = 0.46 + 1.32 * jumpCharge;
          legSpread = side * (0.14 + 0.14 * jumpCharge);
        } else if (isFrontLandLeg || smashSlam > 0.1) {
          const amt = Math.max(pose.landAmt, smashSlam);
          thighPitch = 1.48 * amt;
          kneeFlex = 1.54 * amt;
          legSpread = side * 0.24;
        } else if (isBackLandLeg) {
          thighPitch = -0.22 * pose.landAmt;
          kneeFlex = 1.24 * pose.landAmt;
          legSpread = side * 0.18;
        } else if (pose.slamDive) {
          thighPitch = 0.42;
          kneeFlex = 0.78;
        } else if (airborneJump) {
          const climb = (human.vy || 0) > 2;
          thighPitch = climb ? (side > 0 ? 0.68 : 0.24) : (side > 0 ? 0.56 : -0.10);
          kneeFlex = climb ? (side > 0 ? 1.18 : 0.62) : (side > 0 ? 0.96 : 0.52);
          legSpread = side * 0.16;
        } else if (gammaFrac > 0.05) {
          const braceBlend = Math.max(0, 1 - walkAmt * 2.5);
          const braceThigh = side > 0 ? 0.42 : 0.12;
          const braceFlex = 0.64 + gammaFrac * 0.24;
          thighPitch = walkThigh + (braceThigh - walkThigh) * braceBlend;
          kneeFlex = walkFlex + (braceFlex - walkFlex) * braceBlend;
          legSpread = side * (0.09 + (0.15 + gammaFrac * 0.08) * braceBlend);
        }

        if (punchStep > 0.01 && !pose.landPose && !pose.slamDive && jumpCharge <= 0.04) {
          const isLeadFoot = side === -punchSide;
          const targetThigh = isLeadFoot ? 0.76 : -0.34;
          const targetFlex = isLeadFoot ? 0.96 : 0.36;
          const targetSpread = side * (isLeadFoot ? 0.20 : 0.16);
          thighPitch = thighPitch + (targetThigh - thighPitch) * punchStep;
          kneeFlex = kneeFlex + (targetFlex - kneeFlex) * punchStep;
          legSpread = legSpread + (targetSpread - legSpread) * punchStep;
        }

        const shinPitch = thighPitch - Math.max(0.06, kneeFlex);
        const ankleFlexPitch = pose.landPose
          ? bodyPitch
          : bodyPitch + Math.max(-0.35, Math.min(0.45, (shinPitch - bodyPitch) * 0.45));

        const hip = { x: side * 0.255, y: pelvisY - 0.01, z: punchHipZ };
        const knee = limbStep(hip, thighPitch, legSpread, 0.45);
        const ankle = limbStep(knee, shinPitch, legSpread * 0.28, 0.45);
        const foot = limbStep(ankle, ankleFlexPitch - bodyPitch, 0, 0.075);

        const hipW = xf(hip.x, hip.y, hip.z);
        const kneeW = xf(knee.x, knee.y, knee.z);
        const ankleW = xf(ankle.x, ankle.y, ankle.z);
        const footW = xf(foot.x, foot.y, foot.z + 0.11);

        // Seamless hip/glute bridge embedded smoothly inside pelvis shorts + thick capsule thighs
        drawHi(renderer, hipW, yaw, bodyPitch, bodyRoll, 0.38, 0.34, 0.36, shorts, 1, 0);
        drawHi(renderer, xf(side * 0.22, hip.y + 0.04, hip.z - 0.12), yaw, bodyPitch, bodyRoll, 0.34, 0.30, 0.30, shortsDark, 1, 0);
        drawCapSeg(renderer, hipW, kneeW, 0.35, 0.34, skin, 1, hulkEm, 1.24);
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.00, 0, 0.11, 0.37, 0.36, 0.36, shorts, 'hi', 0);
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.03, side * 0.06, -0.02, 0.16, 0.16, 0.18, shortsDark, 'hi', 0);
        // Sculpted vastus lateralis & medialis teardrop quad sweeps
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.085, side * 0.04, -0.04, 0.24, 0.34, 0.16, skinLit, 'hi', hulkEm);
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.075, -side * 0.05, -0.09, 0.19, 0.26, 0.14, skin, 'hi', hulkEm);

        // Large seamless knee ball + massive protruding diamond gastrocnemius calves (2012 build)
        drawHi(renderer, kneeW, yaw, bodyPitch, bodyRoll, 0.27, 0.26, 0.27, skin, 1, hulkEm);
        drawCapSeg(renderer, kneeW, ankleW, 0.285, 0.275, skin, 1, hulkEm, 1.24);
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, -0.065, side * 0.03, 0.06, 0.25, 0.34, 0.20, skinLit, 'hi', hulkEm);
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, 0.045, 0, 0.02, 0.19, 0.32, 0.14, skin, 'hi', hulkEm);

        // Seamless thick ankle bridge + broad sculpted muscular bare feet
        drawHi(renderer, ankleW, yaw, ankleFlexPitch, bodyRoll, 0.20, 0.16, 0.20, skinDark, 1, hulkEm);
        drawHi(renderer, footW, yaw, ankleFlexPitch, bodyRoll, 0.29, 0.14, 0.44, skin, 1, hulkEm);
        drawHi(renderer, xf(foot.x, foot.y + 0.04, foot.z + 0.07), yaw, ankleFlexPitch, bodyRoll, 0.22, 0.12, 0.26, skinLit, 1, hulkEm);
        for (const toe of [-0.078, 0, 0.078]) {
          drawHi(renderer, xf(foot.x + toe, foot.y - 0.02, foot.z + 0.29), yaw, ankleFlexPitch, bodyRoll, 0.076, 0.070, 0.13, skinLit, 1, hulkEm);
        }
      }

      // 2. Smooth High-Poly Inverted-Triangle 2012 Torso, Organic Torn Shorts, Traps & Lats
      drawHi(renderer, torsoXf(0, pelvisY + 0.05, 0.01), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.66, 0.32, 0.48, shorts, 1, 0);
      drawHi(renderer, torsoXf(0, pelvisY + 0.14, 0.02), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.62, 0.16, 0.44, shortsDark, 1, 0);

      // Core abdominal six-pack & flaring lower lats (high-poly rounded musculature)
      drawHi(renderer, torsoXf(0, pelvisY + 0.31, 0.03), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.72, 0.38, 0.48, skinDark, 1, hulkEm);
      for (let i = 0; i < 3; i++) {
        const ay = pelvisY + 0.20 + i * 0.085;
        for (const side of [-1, 1]) {
          drawHi(renderer, torsoXf(side * 0.10, ay, 0.225), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.19, 0.095, 0.12, skinLit, 1, hulkEm);
        }
      }

      // Colossal broad Avengers 2012 chest, rounded pec slabs, lat-to-armpit wings & mountainous trapezius yoke
      const shHuffY = enragedHuff * 0.056;
      drawHi(renderer, torsoXf(0, torsoY + 0.06 + enragedHuff * 0.014, 0.05 + enragedHuff * 0.022), oTorso.yaw, oTorso.pitch, oTorso.roll, 1.06 + enragedHuff * 0.03, 0.56 + enragedHuff * 0.02, 0.68 + enragedHuff * 0.03, skin, 1, hulkEm);
      for (const side of [-1, 1]) {
        const oPec = torsoOri(side * 0.16, -0.05, side * 0.08);
        const oTrap = torsoOri(0, -0.20, side * 0.26);
        const oLat = torsoOri(-side * 0.18, 0.05, side * 0.22);
        // Smooth organic rounded pectoral lobes bridging smoothly into deltoid
        drawHi(renderer, torsoXf(side * 0.23, torsoY + 0.09 + shHuffY * 0.35, 0.26 + enragedHuff * 0.024), oPec.yaw, oPec.pitch, oPec.roll, 0.44, 0.26, 0.22, skinLit, 1, hulkEm);
        // Seamless pectoral-to-shoulder bridge muscle
        drawHi(renderer, torsoXf(side * 0.38, torsoY + 0.13 + shHuffY * 0.65, 0.14), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.28, 0.24, 0.28, skin, 1, hulkEm);
        // Mountainous rounded trapezius slope
        drawHi(renderer, torsoXf(side * 0.24, torsoY + 0.30 + shHuffY, -0.01), oTrap.yaw, oTrap.pitch, oTrap.roll, 0.44, 0.25, 0.38, skin, 1, hulkEm);
        // Flaring latissimus wing bridging armpit seamlessly to shoulder socket
        drawHi(renderer, torsoXf(side * 0.36, torsoY - 0.02, -0.06), oLat.yaw, oLat.pitch, oLat.roll, 0.36, 0.42, 0.34, skinDark, 1, hulkEm);
      }
      // Thick rounded dorsal spine bulge
      drawHi(renderer, torsoXf(0, torsoY + 0.14, -0.26), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.40, 0.50, 0.28, skinDark, 1, hulkEm);

      // 3. Long Ape-Like High-Poly Arms, Zero-Gap Shoulder Bridges, Behind-Back -> Overhead Punch Windup
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const isPunchArm = punch > 0 && !isClap && !isThrow && (human.clawSide || 1) === side;
        const isGuardArm = punch > 0 && !isClap && !isThrow && (human.clawSide || 1) !== side;

        const armSin = Math.sin(walkCycle + (side > 0 ? Math.PI : 0));
        // Natural enraged resting pose: arms hanging down by sides with elbows flexed & fists ready
        const idlePitch = 0.14 + enragedHuff * 0.07;
        const idleElbow = 0.64 + enragedHuff * 0.11;
        const swingAmp = 0.74 + sprintAmt * 0.70;
        const walkArmPitch = idlePitch * (1 - walkAmt) + (armSin * swingAmp + 0.20 + sprintAmt * 0.26) * walkAmt;
        const walkElbow = idleElbow * (1 - walkAmt) + (0.38 + Math.max(0, armSin) * (0.52 + sprintAmt * 0.42) + sprintAmt * 0.30) * walkAmt;

        let armPitch = walkArmPitch;
        let armSpread = side * (0.08 + enragedHuff * 0.022 + walkAmt * (0.06 + sprintAmt * 0.05));
        let elbowBend = walkElbow;

        if (lifting) {
          armPitch = 0.95 * (1 - liftHoist) + 2.65 * liftHoist;
          armSpread = side * 0.34;
          elbowBend = 0.24;
        } else if (human.heldCar) {
          armPitch = 2.65;
          armSpread = side * 0.34;
          elbowBend = 0.24;
        } else if (holdingEnemy && side === (human.grabArmSide || 1)) {
          armPitch = 2.14 + Math.sin(time * 3.4) * 0.04;
          armSpread = side * 0.18;
          elbowBend = 0.06;
        } else if (isThrowHeld && side === (human.clawSide || 1)) {
          const ease = Math.sin((punch < 0.45 ? punch / 0.45 : 1 - (punch - 0.45) / 0.55) * Math.PI * 0.5);
          armPitch = 2.14 * (1 - ease) + 1.00 * ease;
          armSpread = side * (0.18 * (1 - ease) + 0.08 * ease);
          elbowBend = 0.06;
        } else if (roaring > 0.04) {
          armPitch = walkArmPitch + (0.65 - walkArmPitch) * roaring;
          armSpread = side * (0.18 + 0.76 * roaring);
          elbowBend = 0.32;
        } else if (isClap) {
          const clapAmt = Math.sin(punch * Math.PI);
          armPitch = 1.48;
          armSpread = side * (0.82 - clapAmt * 0.78);
          elbowBend = 0.18;
        } else if (isThrow) {
          // Sweep both arms symmetrically from overhead grip (2.6) forward-down to release (0.48), then smoothly lower to resting sides
          const releasePitch = 2.6 * (1 - throwFwd) + 0.48 * throwFwd;
          armPitch = releasePitch * (1 - throwSmoothRet) + walkArmPitch * throwSmoothRet;
          armSpread = side * (0.28 * (1 - throwSmoothRet)) + armSpread * throwSmoothRet;
          elbowBend = 0.22 * (1 - throwSmoothRet) + walkElbow * throwSmoothRet;
        } else if (gammaFrac > 0.02) {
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
          // Huge behind-the-back windup (-0.82) -> whipping overhead haymaker arc (2.82 -> 1.15 smash!)
          const windPitch = -0.82 * punchWind;
          const overArcPitch = 2.95 * punchOverPeak + 1.18 * (1 - punchOverPeak) * punchArc;
          const targetPitch = punch < 0.38
            ? windPitch
            : (windPitch * (1 - Math.min(1, (punch - 0.30) / 0.22)) + overArcPitch * Math.min(1, (punch - 0.30) / 0.22));
          const targetSpread = side * (0.42 * punchWind + 0.28 * punchOverPeak - 0.16 * punchArc * (1 - punchOverPeak));
          const targetElbow = 0.62 * punchWind + 0.22 * punchArc;
          armPitch = walkArmPitch + (targetPitch - walkArmPitch) * punchEnv;
          armSpread = armSpread + (targetSpread - armSpread) * punchEnv;
          elbowBend = walkElbow + (targetElbow - walkElbow) * punchEnv;
        } else if (isGuardArm) {
          const targetPitch = 0.62 * punchWind - 0.28 * punchArc;
          const targetSpread = side * (0.28 + 0.22 * punchWind + 0.18 * punchArc);
          const targetElbow = 0.78 * punchWind + 0.92 * punchArc;
          armPitch = walkArmPitch + (targetPitch - walkArmPitch) * punchEnv;
          armSpread = armSpread + (targetSpread - armSpread) * punchEnv;
          elbowBend = walkElbow + (targetElbow - walkElbow) * punchEnv;
        } else if (airborneJump) {
          const superAir = Boolean(human.isChargedJumping);
          armPitch = (human.vy || 0) > 0 ? (superAir ? 2.15 : 1.05) : (superAir ? 1.05 : 0.62);
          armSpread = side * (superAir ? 0.44 : 0.24);
          elbowBend = superAir ? 0.35 : 0.48;
        }

        const shLocal = { x: side * 0.47, y: torsoY + 0.15 + shHuffY, z: 0.02 + enragedHuff * 0.015 };
        const shoulder = { x: shLocal.x, y: shLocal.y - 0.01, z: shLocal.z };
        const elbow = limbStep(shoulder, armPitch, armSpread, 0.44);
        const wrist = limbStep(elbow, armPitch + elbowBend, armSpread * 0.32, 0.46);
        const fist = limbStep(wrist, armPitch + elbowBend + 0.06, armSpread * 0.14, 0.14);

        const shW = torsoXf(shoulder.x, shoulder.y, shoulder.z);
        const elW = torsoXf(elbow.x, elbow.y, elbow.z);
        const wrW = torsoXf(wrist.x, wrist.y, wrist.z);
        const fistW = torsoXf(fist.x, fist.y, fist.z);
        if (holdingEnemy && side === (human.grabArmSide || 1)) {
          const dxH = fistW.x - human.x;
          const dyH = fistW.y - human.y;
          const dzH = fistW.z - human.z;
          const cyY = Math.cos(yaw), syY = Math.sin(yaw);
          human.grabHandLocal = {
            fwd: dxH * syY + dzH * cyY,
            lat: dxH * cyY - dzH * syY,
            up: dyH
          };
        }

        // Multi-lobe colossal shoulder deltoid socket (anterior, lateral, posterior heads eliminate ALL rotation gaps)
        drawHi(renderer, shW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.36, 0.34, 0.36, skin, 1, hulkEm);
        drawHi(renderer, torsoXf(shLocal.x + side * 0.03, shLocal.y + 0.04, shLocal.z + 0.03), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.34, 0.32, 0.34, skinLit, 1, hulkEm);
        drawHi(renderer, torsoXf(shLocal.x - side * 0.04, shLocal.y + 0.02, shLocal.z - 0.04), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.32, 0.30, 0.32, skinDark, 1, hulkEm);

        // High-poly overlapping organic upper arm capsule + bulging bicep peak & tricep horseshoe
        drawCapSeg(renderer, shW, elW, 0.245, 0.240, skin, 1, hulkEm, 1.24);
        drawPlateOnBone(renderer, shW, elW, torsoRightW, torsoFwdW, 0.052, 0, 0, 0.21, 0.34, 0.14, skinLit, 'hi', hulkEm);
        drawPlateOnBone(renderer, shW, elW, torsoRightW, torsoFwdW, -0.045, 0, 0.02, 0.19, 0.30, 0.13, skinDark, 'hi', hulkEm);

        // Seamless high-poly elbow ball + massive muscular ape forearm capsule
        drawHi(renderer, elW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.23, 0.22, 0.23, skin, 1, hulkEm);
        drawCapSeg(renderer, elW, wrW, 0.270, 0.260, skin, 1, hulkEm, 1.24);
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.062, 0, 0.02, 0.23, 0.38, 0.15, skinLit, 'hi', hulkEm);

        // Seamless wrist & sculpted titanic knuckles/fists (all smooth hiSpheres/capsules, zero flat cubes!)
        drawHi(renderer, wrW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.20, 0.18, 0.20, skinDark, 1, hulkEm);
        const fOrient = drawCapSeg(renderer, wrW, fistW, 0.22, 0.18, skin, 1, hulkEm, 1.24);
        drawHi(renderer, fistW, fOrient.yaw, fOrient.pitch, 0, 0.27, 0.25, 0.25, skinLit, 1, hulkEm);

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

      // 4. Organic Sculpted 2012 Hulk Head: Ape-Forward Carriage, Curved Brow, Sculpted Jaw & Hair Locks
      const roarPitch = roaring > 0.04 ? -0.68 * roaring : 0;
      const headPitchDelta = roarPitch + (jumpCharge * -0.22) + (human.heldCar ? -0.24 : 0) + enragedHuff * 0.04;
      const oHead = torsoOri(0, headPitchDelta, 0);
      // Forward ape-like head position recessed smoothly into massive trap dome (zero neck gap on sky roar!)
      const headY = torsoY + 0.41 + (roaring > 0.04 ? 0.04 * roaring : 0);
      const headZ = 0.095;

      // Seamless rounded bull-neck connecting upper spine directly into skull base
      drawHi(renderer, torsoXf(0, torsoY + 0.30, 0.055), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.32, 0.26, 0.30, skinDark, 1, hulkEm);
      drawHi(renderer, torsoXf(0, torsoY + 0.36, 0.075), oHead.yaw, oHead.pitch, oHead.roll, 0.27, 0.20, 0.26, skin, 1, hulkEm);

      // Organic high-poly cranium, broad cheekbones & sculpted heavy jaw
      drawHi(renderer, torsoXf(0, headY + 0.02, headZ - 0.01), oHead.yaw, oHead.pitch, oHead.roll, 0.275, 0.29, 0.29, skin, 1, hulkEm);
      drawHi(renderer, torsoXf(0, headY - 0.065, headZ + 0.048), oHead.yaw, oHead.pitch, oHead.roll, 0.23, 0.145, 0.20, skinLit, 1, hulkEm);
      drawHi(renderer, torsoXf(0, headY + 0.00, headZ + 0.088), oHead.yaw, oHead.pitch, oHead.roll, 0.075, 0.065, 0.085, skinLit, 1, hulkEm);

      // Flowing dark 2012 shaggy mop hair (rounded locks hugging skull)
      drawHi(renderer, torsoXf(0, headY + 0.125, headZ - 0.025), oHead.yaw, oHead.pitch, oHead.roll, 0.285, 0.13, 0.30, HAIR, 1, 0);
      drawHi(renderer, torsoXf(0, headY + 0.035, headZ - 0.105), oHead.yaw, oHead.pitch, oHead.roll, 0.26, 0.21, 0.15, HAIR, 1, 0);
      for (const side of [-1, 1]) {
        drawHi(renderer, torsoXf(side * 0.065, headY + 0.11, headZ + 0.055), oHead.yaw, oHead.pitch + 0.18, oHead.roll + side * 0.12, 0.15, 0.085, 0.14, HAIR, 1, 0);
      }

      // Heavy organic arched Neanderthal brow + deep recessed eye sockets & gamma-glowing eyes
      for (const side of [-1, 1]) {
        const oBrow = torsoOri(0, headPitchDelta + 0.12, side * 0.16);
        const oEye = torsoOri(0, headPitchDelta, side * 0.16);
        drawHi(renderer, torsoXf(side * 0.054, headY + 0.062, headZ + 0.102), oBrow.yaw, oBrow.pitch, oBrow.roll, 0.115, 0.048, 0.070, skinDark, 1, hulkEm);
        drawHi(renderer, torsoXf(side * 0.052, headY + 0.036, headZ + 0.115), oEye.yaw, oEye.pitch, oEye.roll, 0.052, 0.022, 0.030, HAIR, 1, 0);
        drawHi(renderer, torsoXf(side * 0.052, headY + 0.036, headZ + 0.122), oEye.yaw, oEye.pitch, oEye.roll, 0.038, 0.015, 0.022, eyeRgb, 1, eyeEm);
        if (isPeakGamma) {
          drawGlow(renderer, torsoXf(side * 0.052, headY + 0.036, headZ + 0.135), 0.044, 0.034, 0.044, EYE_GAMMA, 0.92, 3.2);
        }
      }

      // Snarling organic mouth & curved teeth arch
      const jawDrop = (roaring > 0.04 || gammaFrac > 0.35 || punchWind > 0.3) ? (0.048 * Math.max(roaring, gammaFrac * 0.6, punchWind * 0.4)) : 0;
      drawHi(renderer, torsoXf(0, headY - 0.045 - jawDrop * 0.4, headZ + 0.112), oHead.yaw, oHead.pitch, oHead.roll, 0.115, 0.028 + jawDrop * 1.1, 0.042, HAIR, 1, 0);
      drawHi(renderer, torsoXf(0, headY - 0.036, headZ + 0.120), oHead.yaw, oHead.pitch, oHead.roll, 0.092, 0.016, 0.028, TEETH, 1, 0);
      if (jawDrop > 0.015) {
        drawHi(renderer, torsoXf(0, headY - 0.064 - jawDrop * 0.7, headZ + 0.116), oHead.yaw, oHead.pitch, oHead.roll, 0.084, 0.016, 0.026, TEETH, 1, 0);
      }
    }
  });
})();
