window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const HumanRegistry = window.Kaiju3D.HumanRegistry;
  const Rig = window.Kaiju3D.HumanRig;

  // 2008 Iron Monger (Obadiah Stane Armor) strict dark metallic greyscale omnium-steel palette
  const GUNMETAL = [0.20, 0.21, 0.22];
  const STEEL_DARK = [0.12, 0.12, 0.13];
  const STEEL_MID = [0.29, 0.30, 0.32];
  const STEEL_LIGHT = [0.42, 0.43, 0.45];
  const STEEL_RIVET = [0.52, 0.53, 0.55];
  const CHARCOAL = [0.06, 0.06, 0.07];
  const ARC_CORE = [0.88, 0.97, 1.0];
  const ARC_BLUE = [0.52, 0.86, 1.0];
  const BEAM_PALETTE = {
    core: [0.90, 0.97, 1.0],
    mid: [0.56, 0.86, 1.0],
    glow: [0.24, 0.58, 0.98]
  };
  const THRUST_PALETTE = {
    core: [1.0, 0.96, 0.82],
    mid: [1.0, 0.72, 0.22],
    glow: [0.96, 0.36, 0.06]
  };

  HumanRegistry.register({
    id: 'ironmonger',
    name: 'Iron Monger',
    title: 'Obadiah Stane Armor',
    capabilities: {
      canGrab: true,
      canDamageBuildings: true,
      poweredArmor: true
    },
    stats: {
      speed: 5.5,
      sprintSpeedMultiplier: 1.66,
      flySpeedMultiplier: 1.85,
      flySprintMultiplier: 1.9,
      turnSpeed: 2.4,
      projectileSpeed: 118,
      radius: 0.66,
      height: 2.82,
      maxEnergy: 145,
      energyRegen: 17,
      maxHp: 225,
      hpRegen: 6,
      jumpSpeed: 7.4,
      gravity: 21,
      flyAscendSpeed: 11.5,
      flyDescendSpeed: 12.0,
      maxAltitude: 250,
      grabRange: 3.1,
      throwSpeed: 19,
      cameraDistanceY: 3.25,
      cameraDistanceZ: 7.1,
      cameraTargetY: 2.08
    },
    theme: {
      primaryColor: '#565a62',
      accentColor: '#7fd4ff'
    },
    abilities: {
      beam: {
        kind: 'repulsor',
        key: 'Click',
        id: 'monger-gauntlet-cannon',
        name: 'Heavy Repulsors',
        description: 'Hold click to charge (~0.48s) and fire heavy steel-cyan gauntlet blasts. Alternates arms.',
        cooldown: 0.14,
        energyCost: 2,
        energyDrain: 12,
        windup: 0.48,
        fireInterval: 0.08,
        range: 172,
        damage: 21,
        buildingDamage: 3.4
      },
      chest: {
        kind: 'unibeam',
        key: 'B',
        id: 'monger-arc-cannon',
        name: 'Stolen Reactor Blast',
        description: 'Hold B to unleash an overloaded beam from the massive barrel-chest arc reactor.',
        cooldown: 1.2,
        energyCost: 11,
        energyDrain: 25,
        windup: 0.28,
        fireInterval: 0.07,
        range: 100,
        damage: 22,
        buildingDamage: 8.5
      },
      sweep: {
        kind: 'groundSlam',
        key: 'T',
        id: 'monger-ground-slam',
        name: 'Hydraulic Slam',
        description: 'Smash down with multi-ton industrial armor weight.',
        cooldown: 1.5,
        energyCost: 10,
        animDuration: 0.95,
        radius: 5.4,
        damage: 42,
        knock: 14,
        buildingDamage: 7
      },
      melee: {
        kind: 'punch',
        key: 'F',
        id: 'gorilla-smash',
        name: 'Gorilla Smash',
        description: 'Step into an earth-shaking heavyweight gorilla punch.',
        cooldown: 0.42,
        energyCost: 3,
        animDuration: 0.42,
        range: 2.55,
        radius: 1.15,
        arcRadians: 1.22,
        damage: 30,
        knock: 11.5,
        buildingDamage: 7
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'box-of-scraps',
        name: 'Box Of Scraps',
        description: 'Bark Obadiah Stane’s cave rant — tap repeatedly to restart cleanly.',
        cooldown: 0,
        restartable: true,
        voiceProfile: 'stane',
        energyCost: 0,
        animDuration: 1.6,
        line: 'Tony Stark built this in a cave! With a box of scraps!'
      },
      grab: {
        kind: 'grab',
        key: 'G',
        id: 'grab-throw',
        name: 'Grab / Throw',
        description: 'Grab a nearby soldier, then press again to hurl them.',
        cooldown: 0.18,
        energyCost: 0
      }
    },

    render3D(renderer, human, time) {
      const {
        tint, makeXform, localDir, poseOf,
        drawBox, drawCyl, drawSph, drawHi, drawGlow,
        drawLaserBeam, drawTaperedBeam, drawBoneSeg,
        basisYXZ, drawPlateOnBone, limbStep
      } = Rig;

      const flash = human.hurtFlash > 0 ? 0.5 : 0;
      const pose = poseOf(human);
      const yaw = human.yaw;
      const walkAmt = pose.flying || pose.landPose ? 0 : human.walkIntensity;
      const sprintAmt = pose.sprint;
      const squashAmt = !pose.flying && !pose.landPose && (human.landSquashTimer || 0) > 0
        ? Math.sin(Math.min(1, human.landSquashTimer / 0.22) * Math.PI)
        : 0;
      const airborneJump = !pose.flying && !pose.landPose && !pose.slamDive && ((human.y - (human.groundY || 0)) > 0.18);

      const punch = human.clawTimer > 0
        ? Math.max(0, Math.min(1, 1 - human.clawTimer / (human.clawDuration || 0.42)))
        : 0;
      const punchEnv = punch <= 0
        ? 0
        : punch < 0.10
          ? Math.sin((punch / 0.10) * Math.PI * 0.5)
          : punch < 0.58
            ? 1
            : 0.5 + 0.5 * Math.cos(((punch - 0.58) / 0.42) * Math.PI);
      const punchDrive = punch <= 0.12
        ? 0
        : punch < 0.36
          ? Math.sin(((punch - 0.12) / 0.24) * Math.PI * 0.5)
          : punch < 0.62
            ? 1
            : 0.5 + 0.5 * Math.cos(((punch - 0.62) / 0.38) * Math.PI);
      const punchChamber = punchEnv * (1 - punchDrive);
      const punchStep = punch <= 0
        ? 0
        : punch < 0.20
          ? Math.sin((punch / 0.20) * Math.PI * 0.5)
          : punch < 0.60
            ? 1
            : 0.5 + 0.5 * Math.cos(((punch - 0.60) / 0.40) * Math.PI);
      const punchSide = human.clawSide || 1;
      const punchHipDrop = punchStep > 0.01 ? (pose.flying ? -0.05 * punchStep : -0.17 * punchStep) : 0;
      const punchHipZ = 0.09 * punchStep;

      const walkCycle = human.walkPhase;
      const walkBob = (-Math.abs(Math.cos(walkCycle)) * 0.052 * (1 + sprintAmt * 0.30) + (1 - Math.abs(Math.cos(walkCycle))) * 0.050 * sprintAmt) * walkAmt;
      const idleBreath = Math.sin(time * 2.0) * 0.012 * (1 - walkAmt) * (pose.flying ? 0.3 : 1);
      const hipRollWalk = -Math.cos(walkCycle) * (0.062 + sprintAmt * 0.032) * walkAmt * (1 - punchStep * 0.75) * (human.activeChest ? 0.45 : 1);
      const bodyPitch = pose.pitch + squashAmt * 0.18;
      const bodyRoll = pose.roll + hipRollWalk + (punch > 0 ? punchSide * (0.05 * punchChamber - 0.09 * punchDrive) : 0);
      const hoverBob = pose.flying ? Math.sin(time * 3.8) * (0.028 * pose.hoverBlend + 0.012) : 0;
      const hipDrop = pose.landPose
        ? -0.58 * pose.landAmt
        : (squashAmt * -0.18 + walkBob * (1 - punchStep) + (pose.flying ? 0.04 * pose.hoverBlend : 0) + punchHipDrop);
      const pelvisY = 1.24 + hipDrop + hoverBob;
      const torsoY = pelvisY + 0.50 + idleBreath * 0.6;
      const punchTorsoLean = !pose.landPose && punch > 0 ? (-0.09 * punchChamber + 0.30 * punchDrive) : 0;
      const gorillaIdleHunch = (pose.flying || pose.landPose) ? 0 : (0.09 + walkAmt * (0.06 + sprintAmt * 0.15));
      const landTorsoPitch = (pose.landPose ? 0.88 * pose.landAmt : squashAmt * 0.18) + punchTorsoLean + gorillaIdleHunch;

      let torsoTwist = human.visualTorsoTwist || 0;
      if (!torsoTwist && human.activeChest && human.chestAimYaw != null) {
        let delta = human.chestAimYaw - yaw;
        delta = Math.atan2(Math.sin(delta), Math.cos(delta));
        torsoTwist = Math.max(-1.15, Math.min(1.15, delta));
      }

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

      const recoverFrac = Math.min(1, (human.beamRecoverTimer || 0) / 0.42);
      const charge = Math.max(human.beamChargeRatio || 0, human.chestChargeRatio || 0);

      // Strict greyscale armor colors (no red or gold anywhere)
      const gunmetal = tint(GUNMETAL, flash);
      const darkSteel = tint(STEEL_DARK, flash);
      const midSteel = tint(STEEL_MID, flash);
      const lightSteel = tint(STEEL_LIGHT, flash);
      const rivetSteel = tint(STEEL_RIVET, flash);

      const chargeSide = human.fireArmSide || 0;
      const blastSide = human.blastArmSide || 0;
      const blastLift = human.beamFiring ? 1 : ((human.fireArmTimer || 0) / 0.42);
      const chargeLift = human.activeBeam && !human.beamFiring ? (human.beamChargeRatio || 0) : 0;

      // 1. Massive Gorilla-Proportioned Piston Legs & Heavy Turbine Sabaton Boots
      const soles = [];
      for (const side of [-1, 1]) {
        const isFrontLandLeg = pose.landPose && side > 0;
        const isBackLandLeg = pose.landPose && side < 0;
        const legPhase = walkCycle + (side > 0 ? 0 : Math.PI);
        const legSin = Math.sin(legPhase);
        const legCos = Math.cos(legPhase);

        const idleThigh = side > 0 ? 0.10 : -0.06;
        const idleFlex = side > 0 ? 0.20 : 0.14;
        const swingDrive = Math.max(0, legSin);
        const rawSprintThigh = legSin * 0.68 + swingDrive * 0.52 - Math.max(0, -legSin) * 0.04 + 0.07 * Math.sin(2 * legPhase);
        const rawWalkThigh = legSin * 0.38 + 0.04 * Math.sin(2 * legPhase);
        const walkThigh = (rawWalkThigh * (1 - sprintAmt) + rawSprintThigh * sprintAmt) * walkAmt + idleThigh * (1 - walkAmt);
        const kneeLiftPhase = Math.max(0, legSin);
        const heelKick = Math.max(0, legCos) * (0.72 + sprintAmt * 0.58);
        const kneeTuck = kneeLiftPhase * (1.10 * sprintAmt);
        const swingFlex = Math.max(heelKick, kneeTuck);
        const swingBlend = Math.min(1, Math.max(Math.max(0, legCos), kneeLiftPhase * sprintAmt));
        const stanceFlex = (0.20 + sprintAmt * 0.06 * Math.max(0, -legCos)) + squashAmt * 0.42;
        const walkFlex = Math.max(0.08, (swingFlex + stanceFlex * (1 - swingBlend)) * walkAmt + idleFlex * (1 - walkAmt) + squashAmt * 0.42);

        let thighPitch = walkThigh;
        let kneeFlex = walkFlex;
        let legSpread = side * (0.065 + walkAmt * 0.015);

        if (isFrontLandLeg) {
          thighPitch = 1.56 * pose.landAmt;
          kneeFlex = 1.54 * pose.landAmt;
          legSpread = side * 0.20;
        } else if (isBackLandLeg) {
          thighPitch = -0.26 * pose.landAmt;
          kneeFlex = 1.28 * pose.landAmt;
          legSpread = side * 0.16;
        } else if (pose.slamDive) {
          thighPitch = -0.08;
          kneeFlex = 0.24;
        } else if (airborneJump) {
          thighPitch = side > 0 ? 0.50 : -0.20;
          kneeFlex = side > 0 ? 1.00 : 0.40;
          legSpread = side * 0.09;
        } else if (human.activeChest) {
          const braceBlend = Math.max(0, 1 - walkAmt * 2.5);
          const braceThigh = side > 0 ? 0.22 : -0.14;
          const braceFlex = 0.30;
          thighPitch = walkThigh + (braceThigh - walkThigh) * braceBlend;
          kneeFlex = walkFlex + (braceFlex - walkFlex) * braceBlend;
          legSpread = side * (0.065 + 0.155 * braceBlend);
        } else if (pose.flying) {
          const hb = pose.hoverBlend;
          thighPitch = -0.04 + hb * (side > 0 ? 0.18 : -0.06);
          kneeFlex = 0.08 + hb * (side > 0 ? 0.40 : 0.14);
          legSpread = side * (0.07 + hb * 0.10);
        }

        if (punchStep > 0.01 && !pose.landPose && !pose.slamDive && !human.activeChest) {
          const isLeadFoot = side === -punchSide;
          const targetThigh = isLeadFoot ? 0.68 : -0.42;
          const targetFlex = isLeadFoot ? 0.88 : 0.24;
          const targetSpread = side * (isLeadFoot ? 0.17 : 0.13);
          thighPitch = thighPitch + (targetThigh - thighPitch) * punchStep;
          kneeFlex = kneeFlex + (targetFlex - kneeFlex) * punchStep;
          legSpread = legSpread + (targetSpread - legSpread) * punchStep;
        }

        const shinPitch = thighPitch - Math.max(0.02, kneeFlex);
        const ankleFlexPitch = pose.landPose
          ? bodyPitch
          : bodyPitch + Math.max(-0.35, Math.min(0.45, (shinPitch - bodyPitch) * 0.45));

        // Wider stance hips & hefty gorilla-proportioned thighs/shins
        const hip = { x: side * 0.215, y: pelvisY - 0.02, z: punchHipZ };
        const knee = limbStep(hip, thighPitch, legSpread, 0.54);
        const ankle = limbStep(knee, shinPitch, legSpread * 0.35, 0.53);
        const boot = limbStep(ankle, ankleFlexPitch - bodyPitch, 0, 0.080);

        const hipW = xf(hip.x, hip.y, hip.z);
        const kneeW = xf(knee.x, knee.y, knee.z);
        const ankleW = xf(ankle.x, ankle.y, ankle.z);
        const bootW = xf(boot.x, boot.y, boot.z + 0.09);

        // Industrial thigh cylinder + armor drum + exposed chrome hydraulic actuator rod
        drawSph(renderer, hipW, yaw, bodyPitch, bodyRoll, 0.24, 0.22, 0.24, darkSteel, 1, 0);
        drawBoneSeg(renderer, hipW, kneeW, 0.255, 0.248, gunmetal, 1, 0);
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.068, 0, 0, 0.19, 0.38, 0.10, midSteel, 'hi');
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.01, side * 0.115, 0, 0.056, 0.38, 0.068, lightSteel, 'box');
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, -0.02, side * 0.128, 0.04, 0.028, 0.34, 0.028, rivetSteel, 'box');

        // Heavy riveted mechanical knee drum & bumper plate
        drawSph(renderer, kneeW, yaw, bodyPitch, bodyRoll, 0.215, 0.195, 0.215, darkSteel, 1, 0);
        const kneeBias = { x: kneeW.x, y: kneeW.y + 0.10, z: kneeW.z };
        drawPlateOnBone(renderer, kneeBias, { x: kneeW.x, y: kneeW.y - 0.10, z: kneeW.z }, bodyRightW, bodyFwdW, 0.088, 0, 0.01, 0.195, 0.195, 0.11, midSteel, 'hi', 0, (thighPitch + shinPitch) * -0.40);
        drawPlateOnBone(renderer, kneeBias, { x: kneeW.x, y: kneeW.y - 0.10, z: kneeW.z }, bodyRightW, bodyFwdW, 0.115, 0, 0.03, 0.145, 0.08, 0.045, lightSteel, 'box', 0, (thighPitch + shinPitch) * -0.40);

        // Oversized cylindrical steel lower leg + side pneumatic piston + calf thruster housing
        drawBoneSeg(renderer, kneeW, ankleW, 0.242, 0.238, gunmetal, 1, 0);
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, 0.066, 0, 0, 0.185, 0.38, 0.105, midSteel, 'hi');
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, 0.01, side * 0.110, 0, 0.042, 0.34, 0.095, darkSteel, 'box');
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, -0.055, side * 0.092, 0.02, 0.032, 0.36, 0.032, rivetSteel, 'box');
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, -0.095 - pose.flapOpen * 0.045, 0, 0, 0.145, 0.26, 0.055, darkSteel, 'box', 0, -(0.08 + pose.flapOpen * 0.50));

        // Heavy industrial armored ankle collar & massive flat stomping sabaton boots + turbine jets
        drawSph(renderer, ankleW, yaw, ankleFlexPitch, bodyRoll, 0.195, 0.155, 0.195, darkSteel, 1, 0);
        drawHi(renderer, bootW, yaw, ankleFlexPitch, bodyRoll, 0.255, 0.155, 0.405, gunmetal, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.055, boot.z + 0.04), yaw, ankleFlexPitch, bodyRoll, 0.220, 0.068, 0.24, midSteel, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.016, boot.z + 0.188), yaw, ankleFlexPitch, bodyRoll, 0.205, 0.080, 0.115, lightSteel, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.065, boot.z), yaw, ankleFlexPitch + Math.PI, bodyRoll, 0.165, 0.042, 0.165, CHARCOAL, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.082, boot.z), yaw, ankleFlexPitch + Math.PI, bodyRoll, 0.095, 0.024, 0.095, pose.flying ? THRUST_PALETTE.mid : rivetSteel, 1, pose.flying ? 1.4 : 0.08);
        soles.push(xf(boot.x, boot.y - 0.095, boot.z));
      }

      // 2. Massive Barrel-Shaped Ribbed Iron Monger Torso, Boiler Chest Armor & Stolen Blue Arc Reactor
      // Heavy industrial waist drum & thick armored pelvis apron
      drawHi(renderer, torsoXf(0, pelvisY + 0.03, 0.01), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.56, 0.24, 0.42, darkSteel, 1, 0);
      drawBox(renderer, torsoXf(0, pelvisY + 0.035, 0.195), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.24, 0.15, 0.09, gunmetal, 1, 0);
      drawBox(renderer, torsoXf(0, pelvisY + 0.090, 0.202), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.29, 0.048, 0.08, lightSteel, 1, 0);
      for (const side of [-1, 1]) {
        const oHip = torsoOri(0, 0, side * 0.12);
        drawBox(renderer, torsoXf(side * 0.245, pelvisY + 0.03, 0.035), oHip.yaw, oHip.pitch, oHip.roll, 0.14, 0.17, 0.24, midSteel, 1, 0);
        // Exposed waist hydraulic pistons connecting hip to barrel ribs
        drawCyl(renderer, torsoXf(side * 0.255, pelvisY + 0.18, 0.125), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.048, 0.24, 0.048, rivetSteel, 1, 0);
      }

      // Round barrel abdominal core with curved horizontal riveted boiler plates
      drawHi(renderer, torsoXf(0, pelvisY + 0.26, 0.02), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.66, 0.34, 0.52, darkSteel, 1, 0);
      for (let i = 0; i < 3; i++) {
        const ay = pelvisY + 0.165 + i * 0.072;
        const w = 0.46 + i * 0.05;
        drawHi(renderer, torsoXf(0, ay, 0.065), oTorso.yaw, oTorso.pitch, oTorso.roll, w, 0.076, 0.42, i % 2 === 0 ? gunmetal : midSteel, 1, 0);
        // Welded front seam ribs & bolts
        drawBox(renderer, torsoXf(0, ay, 0.268), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.14, 0.042, 0.045, lightSteel, 1, 0);
      }

      // Broad Round BARRELLED CHEST ARMOR (deep circular/ovoid omnium steel drum, thick hunched upper yoke)
      drawHi(renderer, torsoXf(0, torsoY + 0.05, 0.035), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.88, 0.58, 0.64, midSteel, 1, 0);
      drawHi(renderer, torsoXf(0, torsoY + 0.06, 0.075), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.78, 0.48, 0.58, gunmetal, 1, 0);
      // Curved layered chest armor bibs & heavy weld-seam shoulder straps
      for (const side of [-1, 1]) {
        const oChestSide = torsoOri(side * 0.24, -0.05, side * 0.12);
        const oStrap = torsoOri(side * 0.10, -0.22, side * 0.16);
        drawHi(renderer, torsoXf(side * 0.195, torsoY + 0.055, 0.195), oChestSide.yaw, oChestSide.pitch, oChestSide.roll, 0.30, 0.28, 0.18, lightSteel, 1, 0);
        drawBox(renderer, torsoXf(side * 0.185, torsoY + 0.235, 0.165), oStrap.yaw, oStrap.pitch, oStrap.roll, 0.18, 0.095, 0.24, midSteel, 1, 0);
        // Chunky machined shoulder collar rivets
        drawCyl(renderer, torsoXf(side * 0.18, torsoY + 0.255, 0.24), oTorso.yaw, oTorso.pitch + Math.PI / 2, oTorso.roll, 0.034, 0.036, 0.034, rivetSteel, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.26, torsoY + 0.185, 0.275), oTorso.yaw, oTorso.pitch + Math.PI / 2, oTorso.roll, 0.032, 0.036, 0.032, rivetSteel, 1, 0);
      }
      // Hunched rear armored trap hump surrounding the sunk welding-mask collar
      drawHi(renderer, torsoXf(0, torsoY + 0.27, -0.065), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.72, 0.28, 0.44, gunmetal, 1, 0);

      // Oversized Stolen Stark Blue Arc Reactor recessed into the barrel chestplate
      const reactor = torsoXf(0, torsoY + 0.06, 0.348);
      human.chestWorld = { x: reactor.x, y: reactor.y, z: reactor.z };
      const reactorBoost = charge * 1.65 + (human.activeChest ? 1.55 : 0) + (pose.flying ? 0.35 : 0);
      const oReact = torsoOri(0, Math.PI / 2, 0);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.215, 0.042, 0.215, darkSteel, 1, 0.06);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.178, 0.046, 0.178, lightSteel, 1, 0.18);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.140, 0.052, 0.140, ARC_CORE, 1, 0.85 + reactorBoost * 0.45);
      drawGlow(renderer, reactor, 0.115, 0.115, 0.062, ARC_BLUE, 1, 2.0 + reactorBoost);

      // 3. Heavy Industrial Twin-Turbine Backpack Housing + Exposed Pistons & Dark Exhaust Stacks
      drawHi(renderer, torsoXf(0, torsoY + 0.06, -0.255), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.62, 0.48, 0.26, darkSteel, 1, 0);
      drawBox(renderer, torsoXf(0, torsoY + 0.08, -0.355), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.20, 0.38, 0.09, gunmetal, 1, 0);
      for (const side of [-1, 1]) {
        const diffBank = Math.max(0, side * bodyRoll * 0.9);
        const flap = Math.min(1.05, pose.flapOpen + diffBank);
        // Cylindrical rear turbine thrusters & dorsal exhaust stacks
        drawCyl(renderer, torsoXf(side * 0.17, torsoY + 0.12, -0.34), oTorso.yaw, oTorso.pitch - 0.15, oTorso.roll, 0.145, 0.38, 0.145, CHARCOAL, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.17, torsoY + 0.31, -0.31), oTorso.yaw, oTorso.pitch - 0.15, oTorso.roll, 0.105, 0.14, 0.105, rivetSteel, 1, 0);
        if (pose.flying || flap > 0.22) {
          drawGlow(renderer, torsoXf(side * 0.17, torsoY - 0.08, -0.37), 0.075, 0.095, 0.075, THRUST_PALETTE.mid, 0.88, 1.8 + flap);
        }
        const fUp = torsoXf(side * 0.22, torsoY + 0.18 + flap * 0.06, -0.32 - flap * 0.09);
        const oFlapUp = torsoOri(-side * (0.14 + flap * 0.22), -(0.18 + flap * 0.72), -side * 0.14);
        drawBox(renderer, fUp, oFlapUp.yaw, oFlapUp.pitch, oFlapUp.roll, 0.22, 0.24, 0.036, midSteel, 1, 0);
      }

      // 4. Blown-Up Gorilla Arms, Massive Dome Pauldrons, Hydraulic Pistons & Right Minigun / Left Rocket Pod
      const aimPitchOffset = (human.aimElev || 0);
      const palms = [];
      const holdingEnemy = Boolean(human.heldEnemy && human.heldEnemy.active && human.heldEnemy.state === 'held');
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const isThrowHeldArm = human.clawTimer > 0 && human.clawKind === 'throwHeld' && (human.clawSide || 1) === side;
        const isPunchArm = human.clawTimer > 0 && !isThrowHeldArm && (human.clawSide || 1) === side;
        const isGuardArm = human.clawTimer > 0 && !isThrowHeldArm && (human.clawSide || 1) !== side;
        const isGrabHoldArm = holdingEnemy && side === (human.grabArmSide || 1);
        const chargingThis = chargeSide === side && chargeLift > 0.04;
        const blastingThis = (human.beamFiring && chargeSide === side) || (blastSide === side && blastLift > 0.04);
        const firingThis = chargingThis || blastingThis;
        const fireLift = blastingThis ? Math.max(chargeLift, blastLift) : chargeLift;
        const smoothRecover = !firingThis && chargeSide === side ? recoverFrac : 0;

        // Gorilla knuckle-dragger ready stance: arms swing wide and curl slightly inward when idle
        const armSin = Math.sin(walkCycle + (side > 0 ? Math.PI : 0));
        const walkArmPitch = (0.24 + idleBreath * 1.4) * (1 - walkAmt) + (armSin * (0.44 + sprintAmt * 0.44) + 0.18 + sprintAmt * 0.22) * walkAmt;
        const walkElbow = (0.42 + (1 - armSin) * 0.12 * walkAmt) + (Math.max(0, armSin) * (0.26 + sprintAmt * 0.52) + sprintAmt * 0.44) * walkAmt;

        let armPitch = walkArmPitch;
        let armSpread = side * (0.16 + sprintAmt * 0.05);
        let elbowBend = walkElbow;
        if (pose.landPose) {
          if (side > 0) {
            armPitch = (0.94 + 0.16) * pose.landAmt;
            armSpread = side * 0.18;
            elbowBend = 0.06;
          } else {
            armPitch = -0.64 * pose.landAmt;
            armSpread = side * 0.50 * pose.landAmt;
            elbowBend = 0.36;
          }
        } else if (pose.slamDive) {
          armPitch = 1.18;
          armSpread = side * 0.22;
          elbowBend = 0.14;
        } else if (isGrabHoldArm) {
          armPitch = 2.10 + Math.sin(time * 2.8) * 0.03;
          armSpread = side * 0.20;
          elbowBend = 0.07;
        } else if (isThrowHeldArm) {
          const tp = Math.max(0, Math.min(1, 1 - human.clawTimer / (human.clawDuration || 0.34)));
          const ease = Math.sin((tp < 0.45 ? tp / 0.45 : 1 - (tp - 0.45) / 0.55) * Math.PI * 0.5);
          armPitch = 2.10 * (1 - ease) + 1.02 * ease;
          armSpread = side * (0.20 * (1 - ease) + 0.08 * ease);
          elbowBend = 0.07;
        } else if (isPunchArm) {
          const coilW = 1 - punchDrive;
          const pArmPitch = 0.24 * coilW + 1.72 * punchDrive;
          const pArmSpread = side * (0.20 * coilW - 0.14 * punchDrive);
          const pElbow = 1.42 * coilW + 0.06 * punchDrive;
          armPitch = walkArmPitch + (pArmPitch - walkArmPitch) * punchEnv;
          armSpread = armSpread + (pArmSpread - armSpread) * punchEnv;
          elbowBend = walkElbow + (pElbow - walkElbow) * punchEnv;
        } else if (isGuardArm) {
          const coilW = 1 - punchDrive;
          const gPitch = 0.50 * coilW + 0.14 * punchDrive;
          const gSpread = side * (0.20 + 0.14 * punchDrive);
          const gElbow = 0.94 * coilW + 1.12 * punchDrive;
          armPitch = walkArmPitch + (gPitch - walkArmPitch) * punchEnv;
          armSpread = armSpread + (gSpread - armSpread) * punchEnv;
          elbowBend = walkElbow + (gElbow - walkElbow) * punchEnv;
        } else if (firingThis) {
          const recoil = blastingThis ? Math.sin(time * 28) * 0.015 - 0.04 : 0.04 * fireLift;
          armPitch = 1.54 + aimPitchOffset + recoil;
          armSpread = side * 0.08;
          elbowBend = blastingThis ? 0.04 : 0.12;
        } else if (smoothRecover > 0.02) {
          armPitch = walkArmPitch + (1.44 + aimPitchOffset - walkArmPitch) * smoothRecover;
          elbowBend = walkElbow * (1 - smoothRecover);
          armSpread = side * 0.12;
        } else if (chargeSide !== 0 && chargeSide !== side && (human.activeBeam || recoverFrac > 0.05)) {
          armPitch = 0.34;
          armSpread = side * 0.24;
          elbowBend = 0.72;
        } else if (human.activeChest) {
          armPitch = -0.26;
          armSpread = side * 0.52;
          elbowBend = 0.44;
        } else if (airborneJump) {
          armPitch = side > 0 ? -0.24 : 0.48;
          armSpread = side * 0.30;
          elbowBend = side > 0 ? 0.45 : 0.62;
        } else if (pose.flying) {
          const hb = pose.hoverBlend;
          armPitch = -0.16 * (1 - hb) + 0.12 * hb;
          armSpread = side * (0.14 + hb * 0.34 + Math.abs(bodyRoll) * 0.14);
          elbowBend = 0.08 + hb * 0.24;
        }

        // Broad domed riveted shoulder pauldrons & outer hydraulic pistons
        const shRaise = Math.max(-0.15, Math.min(0.68, armPitch * 0.32));
        const shLocal = { x: side * 0.435, y: torsoY + 0.175, z: 0.02 };
        const oPauldron = torsoOri(0, shRaise, side * (0.06 + Math.max(0, shRaise) * 0.22));
        drawHi(renderer, torsoXf(side * 0.33, torsoY + 0.175, 0.02), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.22, 0.20, 0.22, darkSteel, 1, 0);
        drawHi(renderer, torsoXf(shLocal.x, shLocal.y + 0.035, shLocal.z), oPauldron.yaw, oPauldron.pitch, oPauldron.roll, 0.34, 0.28, 0.35, midSteel, 1, 0);
        drawBox(renderer, torsoXf(side * 0.46, shLocal.y + 0.095, shLocal.z), oPauldron.yaw, oPauldron.pitch, oPauldron.roll, 0.22, 0.065, 0.24, lightSteel, 1, 0);

        // Gorilla-scaled arm chain: huge long thick humerus + massive extra-long ape forearm & fist
        const shoulder = { x: shLocal.x, y: shLocal.y - 0.03, z: shLocal.z };
        const elbow = limbStep(shoulder, armPitch, armSpread, 0.44);
        const wrist = limbStep(elbow, armPitch + elbowBend, armSpread * 0.35, 0.48);
        const palm = limbStep(wrist, armPitch + elbowBend + 0.06, armSpread * 0.15, 0.128);

        const shW = torsoXf(shoulder.x, shoulder.y, shoulder.z);
        const elW = torsoXf(elbow.x, elbow.y, elbow.z);
        const wrW = torsoXf(wrist.x, wrist.y, wrist.z);
        const palmW = torsoXf(palm.x, palm.y, palm.z);

        drawSph(renderer, shW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.20, 0.19, 0.20, darkSteel, 1, 0);
        drawBoneSeg(renderer, shW, elW, 0.19, 0.185, gunmetal, 1, 0);
        drawPlateOnBone(renderer, shW, elW, torsoRightW, torsoFwdW, 0.045, 0, 0, 0.14, 0.31, 0.08, midSteel, 'hi');
        drawPlateOnBone(renderer, shW, elW, torsoRightW, torsoFwdW, 0.01, side * 0.105, 0, 0.034, 0.32, 0.034, rivetSteel, 'box');

        drawSph(renderer, elW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.195, 0.18, 0.195, darkSteel, 1, 0);
        drawBoneSeg(renderer, elW, wrW, 0.228, 0.220, gunmetal, 1, 0);
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.062, 0, 0, 0.175, 0.36, 0.095, midSteel, 'hi');
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.045, side * 0.085, 0, 0.065, 0.33, 0.085, lightSteel, 'box');

        // Movie 2008 signature arm weaponry: Minigun cluster on right arm (side < 0), Rocket Pod on left arm (side > 0)
        if (side < 0) {
          drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.02, -0.145, 0.06, 0.088, 0.19, 0.088, CHARCOAL, 'box');
          for (let b = 0; b < 3; b++) {
            const ang = (b / 3) * Math.PI * 2 + time * 4;
            drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.02 + Math.cos(ang) * 0.026, -0.145 + Math.sin(ang) * 0.026, -0.14, 0.022, 0.24, 0.022, rivetSteel, 'box');
          }
        } else {
          drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.065, 0.125, -0.02, 0.095, 0.26, 0.082, darkSteel, 'box');
          drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.095, 0.125, -0.12, 0.072, 0.055, 0.062, CHARCOAL, 'box');
        }

        drawSph(renderer, wrW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.18, 0.155, 0.18, lightSteel, 1, 0.04);

        // Huge gorilla armored crusher fists + steel-cyan repulsor emitters
        const pOrient = drawBoneSeg(renderer, wrW, palmW, 0.17, 0.13, gunmetal, 1, 0);
        drawBox(renderer, palmW, pOrient.yaw, pOrient.pitch, 0, 0.175, 0.145, 0.125, midSteel, 1, 0);

        const palmGlow = 0.25 + (firingThis ? 0.78 + fireLift * 1.45 : 0) + (pose.flying ? 0.85 : 0);
        drawCyl(renderer, palmW, pOrient.yaw, pOrient.pitch, 0, 0.092, 0.028, 0.092, ARC_BLUE, 1, 0.55 + palmGlow * 0.35);
        drawGlow(renderer, palmW, 0.076 + fireLift * 0.042, 0.045, 0.076 + fireLift * 0.042, firingThis ? ARC_CORE : ARC_BLUE, 0.95, palmGlow);
        if (chargingThis) {
          const vib = chargeLift > 0.7 ? Math.sin(time * 54) * 0.016 : 0;
          const orb = 0.046 + chargeLift * 0.095 + vib;
          const ringR = 0.105 + (1 - chargeLift) * 0.11;
          drawGlow(renderer, palmW, orb, orb, orb, BEAM_PALETTE.core, 1.0, 2.4 + chargeLift * 2.1);
          renderer.pushGlowCylinder(palmW.x, palmW.y, palmW.z, pOrient.yaw, pOrient.pitch, 0, ringR, 0.018, ringR, BEAM_PALETTE.mid[0], BEAM_PALETTE.mid[1], BEAM_PALETTE.mid[2], 0.64 + chargeLift * 0.34, 2.8);
          renderer.pushGlowSphere(palmW.x, palmW.y, palmW.z, 0.18 + chargeLift * 0.20, 0.024, 0.024, BEAM_PALETTE.mid[0], BEAM_PALETTE.mid[1], BEAM_PALETTE.mid[2], 0.85 * chargeLift, 2.9);
          renderer.pushGlowSphere(palmW.x, palmW.y, palmW.z, 0.024, 0.18 + chargeLift * 0.20, 0.024, BEAM_PALETTE.core[0], BEAM_PALETTE.core[1], BEAM_PALETTE.core[2], 0.85 * chargeLift, 2.9);
        }
        palms.push({ world: palmW, side, pitch: armPitch, firing: blastingThis, charging: chargingThis });
        if (isGrabHoldArm) {
          const dxH = palmW.x - human.x;
          const dyH = palmW.y - human.y;
          const dzH = palmW.z - human.z;
          const cyY = Math.cos(yaw), syY = Math.sin(yaw);
          human.grabHandLocal = {
            fwd: dxH * syY + dzH * cyY,
            lat: dxH * cyY - dzH * syY,
            up: dyH
          };
        }
      }
      human.palmWorld = palms.map((p) => ({ side: p.side, x: p.world.x, y: p.world.y, z: p.world.z }));

      // 5. Mark I Welding-Mask Style Helmet Seated Deep in Armored Hydraulic Collar
      const torsoPitchWorld = oTorso.pitch;
      const climbLook = pose.flying ? (-Math.min(0.24, Math.max(0, (human.vy || 0) / 14) * 0.24) + Math.min(0.18, Math.max(0, -(human.vy || 0) / 14) * 0.18)) : 0;
      const idleScan = (1 - walkAmt) * !pose.flying * !human.activeBeam * !human.activeChest ? Math.sin(time * 0.72) * 0.04 : 0;
      const punchHeadYaw = punch > 0 ? -torsoTwist * 0.50 : 0;
      const headYawDelta = idleScan * (1 - punchEnv) + punchHeadYaw;
      const headPitchDelta = pose.landPose
        ? -0.82 * pose.landAmt
        : (human.roarTimer > 0 ? -0.14 : (pose.flying ? -torsoPitchWorld * 0.68 + climbLook : -Math.max(0, torsoPitchWorld) * 0.28)) - punchTorsoLean * 0.65;
      const oHead = torsoOri(headYawDelta, headPitchDelta, 0);
      const oHeadDome = torsoOri(headYawDelta, headPitchDelta - 0.04, 0);
      const oMask = torsoOri(headYawDelta, headPitchDelta + 0.06, 0);
      const oEar = torsoOri(headYawDelta, headPitchDelta, Math.PI / 2);
      // Hunkered low into the giant barrel traps/collar (Mark I industrial bucket proportion)
      const headY = torsoY + 0.425 + (human.roarTimer > 0 ? 0.028 : 0);

      // Massive thick hydraulic steel collar cowl (zero thin neck!)
      drawCyl(renderer, torsoXf(0, torsoY + 0.285, 0.02), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.235, 0.135, 0.235, darkSteel, 1, 0);
      drawHi(renderer, torsoXf(0, torsoY + 0.325, 0.025), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.31, 0.10, 0.31, gunmetal, 1, 0);

      // Heavy hammered Mark I rounded kettle-dome cranium + top vertical weld seam + bolted hinge ears
      drawHi(renderer, torsoXf(0, headY + 0.02, -0.015), oHeadDome.yaw, oHeadDome.pitch, oHeadDome.roll, 0.265, 0.275, 0.295, gunmetal, 1, 0);
      drawBox(renderer, torsoXf(0, headY + 0.125, -0.015), oHeadDome.yaw, oHeadDome.pitch, oHeadDome.roll, 0.046, 0.055, 0.235, lightSteel, 1, 0);
      for (const side of [-1, 1]) {
        drawCyl(renderer, torsoXf(side * 0.138, headY + 0.012, 0.00), oEar.yaw, oEar.pitch, oEar.roll, 0.072, 0.036, 0.072, darkSteel, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.150, headY + 0.012, 0.00), oEar.yaw, oEar.pitch, oEar.roll, 0.040, 0.018, 0.040, rivetSteel, 1, 0);
      }

      // Utility Welding-Mask Faceplate Shield: thick flat/curved grey iron visor apron, recessed slit viewport & jaw vents
      drawBox(renderer, torsoXf(0, headY + 0.072, 0.112), oMask.yaw, oMask.pitch - 0.10, oMask.roll, 0.195, 0.076, 0.072, midSteel, 1, 0);
      drawBox(renderer, torsoXf(0, headY - 0.046, 0.118), oMask.yaw, oMask.pitch, oMask.roll, 0.188, 0.112, 0.072, midSteel, 1, 0);
      for (const side of [-1, 1]) {
        drawBox(renderer, torsoXf(side * 0.088, headY + 0.006, 0.098), oMask.yaw, oMask.pitch, oMask.roll, 0.048, 0.175, 0.075, darkSteel, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.072, headY - 0.064, 0.152), oMask.yaw, oMask.pitch + Math.PI / 2, oMask.roll, 0.016, 0.016, 0.016, rivetSteel, 1, 0);
      }
      // Deep shadow eye-slit trough + narrow glowing tank-like Mark I horizontal visor slits
      drawBox(renderer, torsoXf(0, headY + 0.022, 0.134), oMask.yaw, oMask.pitch, oMask.roll, 0.172, 0.028, 0.036, CHARCOAL, 1, 0);
      for (const side of [-1, 1]) {
        drawBox(renderer, torsoXf(side * 0.044, headY + 0.022, 0.144), oMask.yaw, oMask.pitch, oMask.roll, 0.058, 0.011, 0.016, ARC_BLUE, 1, 2.5);
      }
      // Vertical lower welding-mask breather slots & heavy iron chin bumper
      for (const vx of [-0.038, 0, 0.038]) {
        drawBox(renderer, torsoXf(vx, headY - 0.052, 0.152), oMask.yaw, oMask.pitch, oMask.roll, 0.013, 0.048, 0.014, CHARCOAL, 1, 0);
      }
      drawBox(renderer, torsoXf(0, headY - 0.096, 0.105), oMask.yaw, oMask.pitch, oMask.roll, 0.145, 0.042, 0.068, darkSteel, 1, 0);

      // 6. Heavy Orange Industrial Turbine Flight Plumes & Steel-Cyan Palm Repulsor Laser
      const thrusting = pose.flying || pose.slamDive;
      if (thrusting) {
        const sprintBoost = pose.sprint;
        const power = pose.slamDive ? 1 : (0.55 + pose.flySpeed * 0.34 + sprintBoost * 0.85 + (human.vy > 1 ? 0.18 : 0));
        const size = 1.45 * (1 + sprintBoost * 0.52);
        const bootJetDir = localDir(human, bodyPitch, bodyRoll, 0, -1, 0);
        for (let i = 0; i < 2; i++) {
          drawTaperedBeam(
            renderer,
            soles[i],
            bootJetDir.x,
            bootJetDir.y,
            bootJetDir.z,
            0.46 * size * (0.78 + power * 0.30),
            0.052 * size,
            power,
            time,
            THRUST_PALETTE
          );
          if (!palms[i].firing && !palms[i].charging) {
            const pJetDir = pose.hoverBlend > 0.35
              ? localDir(human, bodyPitch * 0.4, bodyRoll, palms[i].side * 0.25, -1, -0.1)
              : bootJetDir;
            drawTaperedBeam(
              renderer,
              palms[i].world,
              pJetDir.x,
              pJetDir.y,
              pJetDir.z,
              (0.28 + pose.hoverBlend * 0.08) * size * (0.78 + power * 0.26),
              0.036 * size,
              power * 0.92,
              time,
              THRUST_PALETTE
            );
          }
        }
      }

      if (human.palmBeam && human.beamFiring) {
        const b = human.palmBeam;
        const palm = Array.isArray(human.palmWorld)
          ? human.palmWorld.find((p) => p.side === (human.blastArmSide || human.fireArmSide))
          : null;
        const origin = palm ? { x: palm.x, y: palm.y, z: palm.z } : { x: b.ox, y: b.oy, z: b.oz };
        drawLaserBeam(renderer, origin, b.dx, b.dy, b.dz, b.hitT ?? b.range ?? 40, 0.135, 1, time, BEAM_PALETTE);
      }
    }
  });
})();
