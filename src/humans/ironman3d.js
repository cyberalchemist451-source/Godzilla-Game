window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const HumanRegistry = window.Kaiju3D.HumanRegistry;

  const RED = [0.74, 0.07, 0.08];
  const RED_DEEP = [0.36, 0.03, 0.04];
  const RED_LIT = [0.88, 0.16, 0.13];
  const GOLD = [0.88, 0.67, 0.21];
  const GOLD_DEEP = [0.56, 0.38, 0.11];
  const GOLD_LIT = [0.98, 0.82, 0.36];
  const FACE = [0.92, 0.74, 0.26];
  const SILVER = [0.64, 0.66, 0.70];
  const TITANIUM = [0.22, 0.24, 0.28];
  const DARK = [0.07, 0.07, 0.09];
  const EYE = [0.84, 0.97, 1.0];
  const CORE = [0.90, 0.97, 1.0];
  const LASER_CORE = [1.0, 0.98, 0.86];
  const LASER_MID = [1.0, 0.84, 0.24];
  const LASER_GLOW = [1.0, 0.58, 0.08];

  function tint(rgb, flash) {
    return [
      Math.min(1, rgb[0] + flash * 0.18),
      Math.min(1, rgb[1] + flash * 0.12),
      Math.min(1, rgb[2] + flash * 0.10)
    ];
  }

  function makeXform(human, pitch, roll) {
    const yaw = human.yaw;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    return function (lx, ly, lz) {
      const x1 = lx * cr - ly * sr;
      const y1 = lx * sr + ly * cr;
      const y2 = y1 * cp - lz * sp;
      const z2 = y1 * sp + lz * cp;
      return {
        x: human.x + x1 * cy + z2 * sy,
        y: human.y + y2,
        z: human.z - x1 * sy + z2 * cy
      };
    };
  }

  function localDir(human, pitch, roll, lx, ly, lz) {
    const yaw = human.yaw;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const x1 = lx * cr - ly * sr;
    const y1 = lx * sr + ly * cr;
    const y2 = y1 * cp - lz * sp;
    const z2 = y1 * sp + lz * cp;
    return {
      x: x1 * cy + z2 * sy,
      y: y2,
      z: -x1 * sy + z2 * cy
    };
  }

  function poseOf(human) {
    const flying = Boolean(human.isFlying);
    const slamDive = human.slamState === 'dive' || human.slamState === 'rise';
    const landPose = (human.landPoseTimer || 0) > 0;
    const landAmt = landPose ? Math.min(1, human.landPoseTimer / 0.48) : 0;
    const speed = Math.hypot(human.vx || 0, human.vz || 0);
    const flySpeed = Math.min(1, speed / 20);
    const sprint = human.sprintIntensity || 0;
    const fallbackPitch = flying ? (flySpeed < 0.18 && !human.landing ? 0.14 : 1.08 + flySpeed * 0.24) : 0;
    const pitch = human.visualPitch !== undefined ? human.visualPitch : fallbackPitch;
    const roll = human.visualRoll !== undefined ? human.visualRoll : 0;
    const flapOpen = human.flapOpen !== undefined ? human.flapOpen : (flying ? 0.35 : 0.04);
    const hoverBlend = human.hoverBlend !== undefined ? human.hoverBlend : (flying && flySpeed < 0.18 ? 1 : 0);
    return { flying, slamDive, landPose, landAmt, flySpeed, sprint, pitch, roll, flapOpen, hoverBlend };
  }

  function drawBox(renderer, p, yaw, pitch, roll, sx, sy, sz, rgb, a, em) {
    renderer.pushBox(p.x, p.y, p.z, sx, sy, sz, rgb[0], rgb[1], rgb[2], a ?? 1, em ?? 0, yaw, pitch, roll);
  }

  function drawCyl(renderer, p, yaw, pitch, roll, sx, sy, sz, rgb, a, em) {
    renderer.pushCylinder(p.x, p.y, p.z, yaw, pitch, roll, sx, sy, sz, rgb[0], rgb[1], rgb[2], a ?? 1, em ?? 0);
  }

  function drawSph(renderer, p, yaw, pitch, roll, sx, sy, sz, rgb, a, em) {
    renderer.pushSphere(p.x, p.y, p.z, sx, sy, sz, rgb[0], rgb[1], rgb[2], a ?? 1, em ?? 0, yaw, pitch || 0, roll || 0);
  }

  function drawHi(renderer, p, yaw, pitch, roll, sx, sy, sz, rgb, a, em) {
    renderer.pushHiSphere(p.x, p.y, p.z, sx, sy, sz, rgb[0], rgb[1], rgb[2], a ?? 1, em ?? 0, yaw, pitch || 0, roll || 0);
  }

  function drawGlow(renderer, p, sx, sy, sz, rgb, a, em) {
    renderer.pushGlowSphere(p.x, p.y, p.z, sx, sy, sz, rgb[0], rgb[1], rgb[2], a ?? 1, em ?? 2.0);
  }

  function beamBasis(dirX, dirY, dirZ) {
    const n = Math.hypot(dirX, dirY, dirZ) || 1;
    dirX /= n; dirY /= n; dirZ /= n;
    return {
      dirX, dirY, dirZ,
      yaw: Math.atan2(dirX, dirZ),
      pitch: Math.acos(Math.max(-1, Math.min(1, dirY)))
    };
  }

  function drawLaserBeam(renderer, origin, dirX, dirY, dirZ, length, radius, power) {
    if (power <= 0.04 || length <= 0.04) return;
    const b = beamBasis(dirX, dirY, dirZ);
    const mx = origin.x + b.dirX * length * 0.5;
    const my = origin.y + b.dirY * length * 0.5;
    const mz = origin.z + b.dirZ * length * 0.5;
    const outer = radius * (2.15 + power * 0.85);
    const mid = radius * (1.28 + power * 0.42);
    const core = radius * (0.62 + power * 0.22);
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, outer, length, outer, LASER_GLOW[0], LASER_GLOW[1], LASER_GLOW[2], 0.34 + power * 0.16, 2.2);
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, mid, length, mid, LASER_MID[0], LASER_MID[1], LASER_MID[2], 0.70 + power * 0.18, 2.6);
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, core, length, core, LASER_CORE[0], LASER_CORE[1], LASER_CORE[2], 0.96, 3.0);
    drawGlow(renderer, origin, core * 2.4, core * 2.4, core * 2.4, LASER_CORE, 0.95, 2.6 + power * 0.5);
    drawGlow(
      renderer,
      {
        x: origin.x + b.dirX * length,
        y: origin.y + b.dirY * length,
        z: origin.z + b.dirZ * length
      },
      core * 2.1,
      core * 2.1,
      core * 2.1,
      LASER_MID,
      0.82,
      2.4 + power * 0.4
    );
  }

  function drawTaperedBeam(renderer, origin, dirX, dirY, dirZ, length, radius, power) {
    if (power <= 0.04 || length <= 0.04) return;
    const b = beamBasis(dirX, dirY, dirZ);
    const segs = 6;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const fade = 1 - t;
      const r = Math.max(0.004, radius * (0.12 + fade * 0.88) * (0.9 + power * 0.22));
      const segLen = length / segs + 0.012;
      const mx = origin.x + b.dirX * length * t;
      const my = origin.y + b.dirY * length * t;
      const mz = origin.z + b.dirZ * length * t;
      renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, r * 2.05, segLen, r * 2.05, LASER_GLOW[0], LASER_GLOW[1], LASER_GLOW[2], 0.28 + fade * 0.18, 2.1);
      renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, r, segLen, r, LASER_CORE[0], LASER_CORE[1], LASER_CORE[2], 0.78 + fade * 0.16, 2.8);
    }
    drawGlow(renderer, origin, radius * 1.7, radius * 1.7, radius * 1.7, LASER_CORE, 0.92, 2.5 + power * 0.4);
  }

  function drawBoneSeg(renderer, aW, bW, radX, radZ, rgb, a, em) {
    const dx = bW.x - aW.x;
    const dy = bW.y - aW.y;
    const dz = bW.z - aW.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.002) return { yaw: 0, pitch: 0 };
    const bYaw = Math.atan2(dx, dz);
    const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
    renderer.pushCylinder(
      (aW.x + bW.x) * 0.5,
      (aW.y + bW.y) * 0.5,
      (aW.z + bW.z) * 0.5,
      bYaw, bPitch, 0,
      radX, len, radZ,
      rgb[0], rgb[1], rgb[2], a ?? 1, em ?? 0
    );
    return { yaw: bYaw, pitch: bPitch };
  }

  function limbStep(origin, pitch, spreadSigned, dist) {
    const cs = Math.cos(spreadSigned);
    return {
      x: origin.x + Math.sin(spreadSigned) * dist,
      y: origin.y - Math.cos(pitch) * cs * dist,
      z: origin.z + Math.sin(pitch) * cs * dist
    };
  }

  function chainPoint(origin, pitch, dist) {
    return {
      x: origin.x,
      y: origin.y - Math.cos(pitch) * dist,
      z: origin.z + Math.sin(pitch) * dist
    };
  }

  function limbPitch(bodyPitch, jointPitch) {
    return bodyPitch + Math.PI - jointPitch;
  }

  HumanRegistry.register({
    id: 'ironman',
    name: 'Iron Man',
    title: 'Mark III Armor',
    capabilities: {
      canGrab: true,
      canDamageBuildings: true
    },
    stats: {
      speed: 6.4,
      sprintSpeedMultiplier: 1.72,
      flySpeedMultiplier: 2,
      flySprintMultiplier: 2,
      turnSpeed: 2.8,
      projectileSpeed: 118,
      radius: 0.40,
      height: 1.90,
      maxEnergy: 120,
      energyRegen: 16,
      maxHp: 140,
      hpRegen: 5,
      jumpSpeed: 7.8,
      gravity: 20,
      flyAscendSpeed: 12.5,
      flyDescendSpeed: 11.5,
      maxAltitude: 260,
      grabRange: 2.4,
      throwSpeed: 16,
      cameraDistanceY: 2.45,
      cameraDistanceZ: 5.3,
      cameraTargetY: 1.48
    },
    theme: {
      primaryColor: '#c81e1e',
      accentColor: '#f5c542'
    },
    abilities: {
      beam: {
        kind: 'repulsor',
        key: 'Click',
        id: 'repulsor-blast',
        name: 'Repulsors',
        description: 'Hold click for a two-second charge, then fire a cursor-aimed palm laser. The next click swaps arms.',
        cooldown: 0.12,
        energyCost: 2,
        energyDrain: 11,
        windup: 2.0,
        fireInterval: 0.08,
        range: 170,
        damage: 16,
        buildingDamage: 2.4
      },
      chest: {
        kind: 'unibeam',
        key: 'B',
        id: 'chest-unibeam',
        name: 'Unibeam',
        description: 'Hold B to fire the chest arc-reactor cannon.',
        cooldown: 1.1,
        energyCost: 10,
        energyDrain: 24,
        windup: 0.28,
        fireInterval: 0.07,
        range: 96,
        damage: 18,
        buildingDamage: 7
      },
      sweep: {
        kind: 'groundSlam',
        key: 'T',
        id: 'ground-slam',
        name: 'Ground Slam',
        description: 'Dive or hop into a superhero landing that cracks the pavement.',
        cooldown: 1.5,
        energyCost: 10,
        animDuration: 0.9,
        radius: 4.4,
        damage: 30,
        knock: 11,
        buildingDamage: 5
      },
      melee: {
        kind: 'punch',
        key: 'F',
        id: 'armor-punch',
        name: 'Punch',
        description: 'A powered armor punch.',
        cooldown: 0.30,
        energyCost: 3,
        animDuration: 0.24,
        range: 1.7,
        radius: 0.85,
        arcRadians: 1.1,
        damage: 18,
        knock: 6,
        buildingDamage: 4
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'i-am-iron-man',
        name: 'I Am Iron Man',
        description: 'I am... Iron man.',
        cooldown: 2.4,
        energyCost: 0,
        animDuration: 1.8,
        line: 'I am... Iron man'
      },
      grab: {
        kind: 'grab',
        key: 'G',
        id: 'grab-throw',
        name: 'Grab / Throw',
        description: 'Grab a nearby soldier, then press again to throw.',
        cooldown: 0.18,
        energyCost: 0
      }
    },

    render3D(renderer, human, time) {
      const flash = human.hurtFlash > 0 ? 0.5 : 0;
      const pose = poseOf(human);
      const yaw = human.yaw;
      const bodyPitch = pose.pitch;
      const bodyRoll = pose.roll;
      let torsoTwist = human.visualTorsoTwist || 0;
      if (!torsoTwist && human.activeChest && human.chestAimYaw != null) {
        let delta = human.chestAimYaw - yaw;
        delta = Math.atan2(Math.sin(delta), Math.cos(delta));
        torsoTwist = Math.max(-1.15, Math.min(1.15, delta));
      }
      const xf = makeXform(human, bodyPitch, bodyRoll);
      const torsoHuman = torsoTwist ? { x: human.x, y: human.y, z: human.z, yaw: yaw + torsoTwist } : human;
      const torsoXf = torsoTwist ? makeXform(torsoHuman, bodyPitch, bodyRoll) : xf;
      const torsoYaw = yaw + torsoTwist;

      const stride = Math.sin(human.walkPhase) * 0.44 * human.walkIntensity * (pose.flying || pose.landPose ? 0.05 : 1);
      const punch = human.clawTimer > 0 ? (1 - human.clawTimer / (human.clawDuration || 0.24)) : 0;
      const punchReach = punch > 0 ? Math.sin(punch * Math.PI) * 0.46 : 0;
      const recoverFrac = Math.min(1, (human.beamRecoverTimer || 0) / 0.42);
      const charge = Math.max(human.beamChargeRatio || 0, human.chestChargeRatio || 0);
      const hoverBob = pose.flying ? Math.sin(time * 4.6) * (0.024 * pose.hoverBlend + 0.010) : 0;

      const red = tint(RED, flash);
      const redDeep = tint(RED_DEEP, flash);
      const redLit = tint(RED_LIT, flash);
      const gold = tint(GOLD, flash);
      const goldDeep = tint(GOLD_DEEP, flash);
      const goldLit = tint(GOLD_LIT, flash);
      const face = tint(FACE, flash);
      const titanium = tint(TITANIUM, flash);

      const chargeSide = human.fireArmSide || 0;
      const blastSide = human.blastArmSide || 0;
      const blastLift = human.beamFiring ? 1 : ((human.fireArmTimer || 0) / 0.42);
      const chargeLift = human.activeBeam && !human.beamFiring ? (human.beamChargeRatio || 0) : 0;

      const hipDrop = pose.landPose ? -0.44 * pose.landAmt : (pose.flying ? 0.03 * pose.hoverBlend : 0);
      const torsoY = 1.30 + hipDrop + hoverBob;
      const pelvisY = 0.98 + hipDrop + hoverBob;

      // 1. Sculpted Mark III Legs, Exposed Titanium Knee/Ankle Hinges, Calf Air-Brakes & Boot Thrusters
      const soles = [];
      for (const side of [-1, 1]) {
        const isFrontLandLeg = pose.landPose && side > 0;
        const isBackLandLeg = pose.landPose && side < 0;
        let thighPitch = pose.flying ? (-0.06 + pose.hoverBlend * (side > 0 ? 0.14 : -0.04)) : stride * side;
        let shinPitch = pose.flying ? (-0.04 - pose.hoverBlend * (side > 0 ? 0.24 : 0.06)) : Math.max(0, -stride * side) * 0.42;
        let legSpread = pose.flying ? side * (0.04 + pose.hoverBlend * 0.07) : side * 0.02;

        if (isFrontLandLeg) {
          // 2008 3-Point Hero Landing: right foot planted forward with bent ~95 deg knee
          thighPitch = 1.24 * pose.landAmt;
          shinPitch = -0.18 * pose.landAmt;
          legSpread = side * 0.14;
        } else if (isBackLandLeg) {
          // Left knee dropped back close to pavement
          thighPitch = -0.58 * pose.landAmt;
          shinPitch = -1.34 * pose.landAmt;
          legSpread = side * 0.11;
        } else if (pose.slamDive) {
          thighPitch = -0.12;
          shinPitch = -0.22;
        } else if (human.activeChest) {
          thighPitch = 0.12;
          shinPitch = -0.10;
          legSpread = side * 0.14;
        }

        const hip = { x: side * 0.105, y: pelvisY - 0.01, z: 0.0 };
        const knee = limbStep(hip, thighPitch, legSpread, 0.44);
        const ankle = limbStep(knee, shinPitch, legSpread * 0.35, 0.43);
        const boot = limbStep(ankle, 0, 0, 0.055);

        const hipW = xf(hip.x, hip.y, hip.z);
        const kneeW = xf(knee.x, knee.y, knee.z);
        const ankleW = xf(ankle.x, ankle.y, ankle.z);
        const bootW = xf(boot.x, boot.y, boot.z + 0.065);
        const thMid = { x: (hip.x + knee.x) * 0.5, y: (hip.y + knee.y) * 0.5, z: (hip.z + knee.z) * 0.5 };
        const shMid = { x: (knee.x + ankle.x) * 0.5, y: (knee.y + ankle.y) * 0.5, z: (knee.z + ankle.z) * 0.5 };

        // Hip titanium ball joint & sculpted gold thigh greaves
        drawSph(renderer, hipW, yaw, bodyPitch, bodyRoll, 0.145, 0.14, 0.145, titanium, 1, 0);
        const thOrient = drawBoneSeg(renderer, hipW, kneeW, 0.148, 0.142, gold, 1, 0);
        drawHi(renderer, xf(thMid.x, thMid.y, thMid.z + 0.044), thOrient.yaw, thOrient.pitch, 0, 0.105, 0.28, 0.068, goldLit, 1, 0);
        drawBox(renderer, xf(thMid.x + side * 0.064, thMid.y, thMid.z), thOrient.yaw, thOrient.pitch, 0, 0.026, 0.28, 0.085, redDeep, 1, 0);

        // Exposed dark-titanium knee actuator + crimson angled knee cap
        drawSph(renderer, kneeW, yaw, bodyPitch, bodyRoll, 0.125, 0.12, 0.125, titanium, 1, 0);
        drawHi(renderer, xf(knee.x, knee.y + 0.02, knee.z + 0.052), thOrient.yaw, bodyPitch + thighPitch * 0.35, bodyRoll, 0.108, 0.115, 0.075, redLit, 1, 0);

        // Sculpted crimson shin armor + deployable calf air-brake spoilers!
        const shOrient = drawBoneSeg(renderer, kneeW, ankleW, 0.132, 0.128, red, 1, 0);
        drawHi(renderer, xf(shMid.x, shMid.y, shMid.z + 0.048), shOrient.yaw, shOrient.pitch, 0, 0.095, 0.30, 0.060, redLit, 1, 0);
        drawBox(renderer, xf(shMid.x + side * 0.058, shMid.y, shMid.z), shOrient.yaw, shOrient.pitch, 0, 0.026, 0.26, 0.068, gold, 1, 0);

        const calfFlapAngle = 0.08 + pose.flapOpen * 0.58;
        drawBox(
          renderer,
          xf(shMid.x, shMid.y + 0.04, shMid.z - 0.068 - pose.flapOpen * 0.03),
          yaw, bodyPitch - calfFlapAngle, bodyRoll,
          0.075, 0.18, 0.022, redDeep, 1, 0
        );
        drawSph(renderer, xf(shMid.x, shMid.y + 0.02, shMid.z - 0.055), yaw, bodyPitch, bodyRoll, 0.055, 0.055, 0.045, titanium, 1, 0);

        // Ankle guard + Mark III Boot + Sole Flight Thruster Nozzle
        drawSph(renderer, ankleW, yaw, bodyPitch, bodyRoll, 0.112, 0.098, 0.112, titanium, 1, 0);
        drawHi(renderer, bootW, yaw, bodyPitch, bodyRoll, 0.150, 0.098, 0.265, red, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.038, boot.z + 0.03), yaw, bodyPitch, bodyRoll, 0.124, 0.044, 0.165, gold, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.012, boot.z + 0.132), yaw, bodyPitch, bodyRoll, 0.105, 0.045, 0.065, redLit, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.040, boot.z), yaw, bodyPitch + Math.PI, bodyRoll, 0.102, 0.028, 0.102, DARK, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.050, boot.z), yaw, bodyPitch + Math.PI, bodyRoll, 0.058, 0.016, 0.058, pose.flying ? LASER_MID : SILVER, 1, pose.flying ? 1.25 : 0.08);
        soles.push(xf(boot.x, boot.y - 0.058, boot.z));
      }

      // 2. Athletic V-Taper Mark III Pelvis, Chevron Gold Obliques & Chiseled Pectoral Armor
      drawHi(renderer, torsoXf(0, pelvisY + 0.01, 0.01), torsoYaw, bodyPitch, bodyRoll, 0.265, 0.145, 0.19, redDeep, 1, 0);
      drawBox(renderer, torsoXf(0, pelvisY + 0.025, 0.096), torsoYaw, bodyPitch, bodyRoll, 0.12, 0.085, 0.04, gold, 1, 0);
      for (const side of [-1, 1]) {
        drawHi(renderer, torsoXf(side * 0.118, pelvisY + 0.005, 0.02), torsoYaw, bodyPitch, bodyRoll, 0.088, 0.12, 0.125, gold, 1, 0);
      }

      // Recessed dark titanium waist + chevron golden abdominal segments (slimmer waist into broad chest!)
      drawCyl(renderer, torsoXf(0, pelvisY + 0.14, 0.01), torsoYaw, bodyPitch, bodyRoll, 0.22, 0.20, 0.16, titanium, 1, 0);
      for (let i = 0; i < 4; i++) {
        const ay = pelvisY + 0.088 + i * 0.042;
        const w = 0.095 + i * 0.012;
        for (const side of [-1, 1]) {
          drawBox(
            renderer,
            torsoXf(side * (0.062 + i * 0.004), ay, 0.082),
            torsoYaw, bodyPitch, bodyRoll - side * 0.24,
            w, 0.030, 0.052, i % 2 === 0 ? gold : goldLit, 1, 0
          );
        }
        drawBox(renderer, torsoXf(0, ay - 0.006, 0.092), torsoYaw, bodyPitch, bodyRoll, 0.055, 0.026, 0.042, red, 1, 0);
      }

      // Sculpted Upper Chest & Shoulder Yoke + Titanium Clavicles
      drawHi(renderer, torsoXf(0, torsoY + 0.025, 0.01), torsoYaw, bodyPitch, bodyRoll, 0.43, 0.34, 0.255, red, 1, 0);
      for (const side of [-1, 1]) {
        // Broad pectoral breastplates framing Arc Reactor
        drawHi(renderer, torsoXf(side * 0.105, torsoY + 0.075, 0.088), torsoYaw, bodyPitch, bodyRoll - side * 0.14, 0.185, 0.145, 0.115, redLit, 1, 0);
        // Signature golden clavicle / collarbone trim panels
        drawBox(renderer, torsoXf(side * 0.102, torsoY + 0.175, 0.052), torsoYaw, bodyPitch - 0.28, bodyRoll - side * 0.22, 0.135, 0.048, 0.11, goldLit, 1, 0);
        // Side ribcage gold plates
        drawBox(renderer, torsoXf(side * 0.175, torsoY + 0.005, 0.055), torsoYaw, bodyPitch, bodyRoll - side * 0.12, 0.055, 0.175, 0.095, gold, 1, 0);
      }
      drawBox(renderer, torsoXf(0, torsoY - 0.11, 0.115), torsoYaw, bodyPitch, bodyRoll, 0.16, 0.06, 0.036, goldDeep, 1, 0);

      // Detailed 2008 Mark III Circular Arc Reactor
      const reactor = torsoXf(0, torsoY + 0.048, 0.144);
      human.chestWorld = { x: reactor.x, y: reactor.y, z: reactor.z };
      const reactorBoost = charge * 1.65 + (human.activeChest ? 1.55 : 0) + (pose.flying ? 0.35 : 0);
      drawCyl(renderer, reactor, torsoYaw, bodyPitch + Math.PI / 2, bodyRoll, 0.132, 0.026, 0.132, SILVER, 1, 0.18);
      drawCyl(renderer, reactor, torsoYaw, bodyPitch + Math.PI / 2, bodyRoll, 0.105, 0.030, 0.105, titanium, 1, 0.12);
      drawCyl(renderer, reactor, torsoYaw, bodyPitch + Math.PI / 2, bodyRoll, 0.092, 0.036, 0.092, CORE, 1, 0.65 + reactorBoost * 0.35);
      drawGlow(renderer, reactor, 0.072, 0.072, 0.042, CORE, 1, 1.9 + reactorBoost);

      // 3. Articulated 2008 Mark III Back Assembly + 4 Deployable Flight Control Spoilers (Air-Brakes!)
      drawHi(renderer, torsoXf(0, torsoY + 0.02, -0.115), torsoYaw, bodyPitch, bodyRoll, 0.34, 0.30, 0.12, redDeep, 1, 0);
      drawBox(renderer, torsoXf(0, torsoY + 0.04, -0.155), torsoYaw, bodyPitch, bodyRoll, 0.12, 0.24, 0.045, titanium, 1, 0);
      for (const side of [-1, 1]) {
        const diffBank = Math.max(0, side * bodyRoll * 0.9);
        const flap = Math.min(1.05, pose.flapOpen + diffBank);
        // Upper shoulder blade flight control spoilers (crimson outer + glowing gold/silver hydraulic bay!)
        const fUp = torsoXf(side * 0.11, torsoY + 0.12 + flap * 0.045, -0.148 - flap * 0.065);
        drawBox(renderer, torsoXf(side * 0.105, torsoY + 0.10, -0.145), torsoYaw, bodyPitch, bodyRoll, 0.08, 0.11, 0.03, titanium, 1, 0.06);
        if (flap > 0.18) {
          drawGlow(renderer, torsoXf(side * 0.105, torsoY + 0.10, -0.158), 0.024, 0.038, 0.024, CORE, 0.65 * flap, 1.2 * flap);
        }
        drawBox(renderer, fUp, torsoYaw - side * (0.14 + flap * 0.22), bodyPitch - (0.18 + flap * 0.72), bodyRoll - side * 0.15, 0.135, 0.175, 0.022, red, 1, 0);
        // Lower waist air-brake flaps
        const fLow = torsoXf(side * 0.092, torsoY - 0.06 + flap * 0.025, -0.142 - flap * 0.048);
        drawBox(renderer, fLow, torsoYaw - side * (0.10 + flap * 0.18), bodyPitch - (0.14 + flap * 0.62), bodyRoll - side * 0.12, 0.105, 0.135, 0.020, goldDeep, 1, 0);
      }

      // 4. Hinged Crimson Shoulder Pauldrons & Articulated Arms (Hover Stabilizers, Supersonic Sweep, 3-Point Landing, Aimed Repulsors)
      const aimPitchOffset = (human.aimElev || 0);
      const palms = [];
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const punchSide = (human.clawSide || 1) === side ? punchReach : 0;
        const chargingThis = chargeSide === side && chargeLift > 0.04;
        const blastingThis = (human.beamFiring && chargeSide === side) || (blastSide === side && blastLift > 0.04);
        const firingThis = chargingThis || blastingThis;
        const fireLift = blastingThis ? Math.max(chargeLift, blastLift) : chargeLift;
        const smoothRecover = !firingThis && chargeSide === side ? recoverFrac : 0;

        let armPitch = 0.08;
        let armSpread = side * 0.08;
        let elbowBend = 0.08;
        if (pose.landPose) {
          if (side > 0) {
            // 2008 Hero Landing: Right fist slammed straight down onto pavement!
            armPitch = 1.18 * pose.landAmt;
            armSpread = side * 0.16;
            elbowBend = 0.06;
          } else {
            // Left arm swept dramatically upward & behind for dynamic balance!
            armPitch = -0.82 * pose.landAmt;
            armSpread = side * 0.56 * pose.landAmt;
            elbowBend = 0.28;
          }
        } else if (pose.slamDive) {
          armPitch = 1.14;
          armSpread = side * 0.18;
          elbowBend = 0.12;
        } else if (firingThis) {
          // Point arm directly along cursor aim elevation + add off-hand chest/hip brace!
          armPitch = 1.54 + aimPitchOffset + (blastingThis ? -0.06 : 0.04 * fireLift);
          armSpread = side * 0.05;
          elbowBend = blastingThis ? 0.02 : 0.10;
        } else if (smoothRecover > 0.02) {
          armPitch = 0.08 + (1.46 + aimPitchOffset) * smoothRecover;
          armSpread = side * 0.07;
        } else if (chargeSide !== 0 && chargeSide !== side && (human.activeBeam || recoverFrac > 0.05)) {
          // Counter-brace opposite arm near ribcage when firing single palm repulsor
          armPitch = 0.22;
          armSpread = side * 0.24;
          elbowBend = 0.65;
        } else if (human.activeChest) {
          // Unibeam: flare shoulders & elbows cleanly back to open the chest reactor!
          armPitch = -0.28;
          armSpread = side * 0.44;
          elbowBend = 0.42;
        } else if (pose.flying) {
          // Hover stance flares hands outward with downward stabilizers; fast flight sweeps arms cleanly back!
          const hb = pose.hoverBlend;
          armPitch = -0.16 * (1 - hb) + 0.08 * hb;
          armSpread = side * (0.08 + hb * 0.30 + Math.abs(bodyRoll) * 0.15);
          elbowBend = hb * 0.14;
        } else {
          armPitch = 0.08 + stride * side * 0.58 + punchSide;
          armSpread = side * 0.06;
          elbowBend = 0.14 + punchSide * 0.4;
        }

        // Articulated shoulder pauldron follows arm elevation so it never clips into neck
        const shRaise = Math.max(0, Math.min(0.65, armPitch * 0.32));
        const shLocal = { x: side * 0.238, y: torsoY + 0.115, z: 0.006 };
        drawHi(renderer, torsoXf(side * 0.165, torsoY + 0.115, 0.008), torsoYaw, bodyPitch, bodyRoll, 0.11, 0.10, 0.12, titanium, 1, 0);
        drawHi(renderer, torsoXf(shLocal.x, shLocal.y + 0.025, shLocal.z), torsoYaw, bodyPitch + shRaise, bodyRoll - side * (0.12 + shRaise * 0.5), 0.175, 0.155, 0.175, red, 1, 0);
        drawHi(renderer, torsoXf(side * 0.258, shLocal.y + 0.075, shLocal.z + 0.015), torsoYaw, bodyPitch + shRaise, bodyRoll - side * (0.25 + shRaise * 0.6), 0.135, 0.065, 0.140, goldLit, 1, 0);

        const shoulder = { x: shLocal.x, y: shLocal.y - 0.01, z: shLocal.z };
        const elbow = limbStep(shoulder, armPitch, armSpread, 0.30);
        const wrist = limbStep(elbow, armPitch + elbowBend, armSpread * 0.5, 0.28);
        const palm = limbStep(wrist, armPitch + elbowBend + 0.04, armSpread * 0.25, 0.075);

        const shW = torsoXf(shoulder.x, shoulder.y, shoulder.z);
        const elW = torsoXf(elbow.x, elbow.y, elbow.z);
        const wrW = torsoXf(wrist.x, wrist.y, wrist.z);
        const palmW = torsoXf(palm.x, palm.y, palm.z);

        const upMid = { x: (shoulder.x + elbow.x) * 0.5, y: (shoulder.y + elbow.y) * 0.5, z: (shoulder.z + elbow.z) * 0.5 };
        const foMid = { x: (elbow.x + wrist.x) * 0.5, y: (elbow.y + wrist.y) * 0.5, z: (elbow.z + wrist.z) * 0.5 };

        drawSph(renderer, shW, torsoYaw, bodyPitch, bodyRoll, 0.115, 0.11, 0.115, titanium, 1, 0);
        const uOrient = drawBoneSeg(renderer, shW, elW, 0.106, 0.102, gold, 1, 0);
        drawHi(renderer, torsoXf(upMid.x, upMid.y, upMid.z + 0.036), uOrient.yaw, uOrient.pitch, 0, 0.075, 0.20, 0.046, goldLit, 1, 0);
        drawSph(renderer, elW, torsoYaw, bodyPitch, bodyRoll, 0.102, 0.095, 0.102, titanium, 1, 0);
        const fOrient = drawBoneSeg(renderer, elW, wrW, 0.114, 0.108, red, 1, 0);
        drawHi(renderer, torsoXf(foMid.x, foMid.y, foMid.z + 0.040), fOrient.yaw, fOrient.pitch, 0, 0.078, 0.19, 0.048, redLit, 1, 0);
        drawBox(renderer, torsoXf(foMid.x + side * 0.046, foMid.y, foMid.z), fOrient.yaw, fOrient.pitch, 0, 0.022, 0.17, 0.054, goldDeep, 1, 0);
        drawSph(renderer, wrW, torsoYaw, bodyPitch, bodyRoll, 0.104, 0.090, 0.104, goldDeep, 1, 0);

        const pOrient = drawBoneSeg(renderer, wrW, palmW, 0.095, 0.070, red, 1, 0);
        drawBox(renderer, palmW, pOrient.yaw, pOrient.pitch, 0, 0.088, 0.075, 0.052, redLit, 1, 0);

        const palmGlow = 0.28 + (firingThis ? 0.72 + fireLift * 1.45 : 0) + (pose.flying ? 0.85 : 0);
        drawCyl(renderer, palmW, pOrient.yaw, pOrient.pitch, 0, 0.056, 0.018, 0.056, LASER_MID, 1, 0.55 + palmGlow * 0.35);
        drawGlow(renderer, palmW, 0.046 + fireLift * 0.032, 0.032, 0.046 + fireLift * 0.032, firingThis || pose.flying ? LASER_CORE : LASER_MID, 0.95, palmGlow);
        if (chargingThis) {
          const orb = 0.032 + chargeLift * 0.062;
          drawGlow(renderer, palmW, orb, orb, orb, LASER_CORE, 0.92, 1.7 + chargeLift * 1.9);
        }
        palms.push({ world: palmW, side, pitch: armPitch, firing: blastingThis, charging: chargingThis });
      }
      human.palmWorld = palms.map((p) => ({ side: p.side, x: p.world.x, y: p.world.y, z: p.world.z }));

      // 5. Sleek 2008 Mark III Helmet, Angular Gold Faceplate, Fierce Squint Eyes & Crimson Lower Jaw
      const headLookPitch = pose.landPose
        ? bodyPitch - 0.38 * pose.landAmt
        : (human.roarTimer > 0 ? bodyPitch - 0.16 : bodyPitch * 0.86);
      const headY = torsoY + 0.365 + (human.roarTimer > 0 ? 0.025 : 0);
      drawCyl(renderer, torsoXf(0, torsoY + 0.23, 0.00), torsoYaw, bodyPitch, bodyRoll, 0.105, 0.085, 0.105, titanium, 1, 0);
      drawHi(renderer, torsoXf(0, torsoY + 0.265, 0.00), torsoYaw, bodyPitch, bodyRoll, 0.135, 0.055, 0.135, goldDeep, 1, 0);

      // Swept crimson helmet dome + angular temple side shells
      drawHi(renderer, torsoXf(0, headY + 0.02, -0.022), torsoYaw, headLookPitch, bodyRoll, 0.192, 0.215, 0.205, red, 1, 0);
      drawHi(renderer, torsoXf(0, headY + 0.10, -0.042), torsoYaw, headLookPitch - 0.12, bodyRoll, 0.165, 0.085, 0.168, redDeep, 1, 0);
      for (const side of [-1, 1]) {
        drawHi(renderer, torsoXf(side * 0.072, headY + 0.00, 0.015), torsoYaw, headLookPitch, bodyRoll, 0.068, 0.145, 0.105, red, 1, 0);
        // Brushed titanium-gold ear rotary hinge discs
        drawCyl(renderer, torsoXf(side * 0.098, headY + 0.008, 0.0), torsoYaw, headLookPitch, bodyRoll + Math.PI / 2, 0.052, 0.026, 0.052, goldDeep, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.104, headY + 0.008, 0.0), torsoYaw, headLookPitch, bodyRoll + Math.PI / 2, 0.032, 0.016, 0.032, SILVER, 1, 0.08);
      }

      // Sculpted Mark III metallic-gold faceplate + sharp brow + downward-angled squint eyes + red chin guard!
      drawHi(renderer, torsoXf(0, headY + 0.008, 0.062), torsoYaw, headLookPitch, bodyRoll, 0.124, 0.156, 0.088, face, 1, 0);
      drawBox(renderer, torsoXf(0, headY + 0.078, 0.096), torsoYaw, headLookPitch + 0.14, bodyRoll, 0.096, 0.026, 0.034, goldLit, 1, 0);
      for (const side of [-1, 1]) {
        // Cheek ridges + brow overhang
        drawBox(renderer, torsoXf(side * 0.052, headY - 0.006, 0.076), torsoYaw, headLookPitch, bodyRoll - side * 0.14, 0.026, 0.095, 0.042, gold, 1, 0);
        // Signature fierce angled Mark III cyan-white eyes!
        drawBox(renderer, torsoXf(side * 0.032, headY + 0.032, 0.108), torsoYaw, headLookPitch, bodyRoll - side * 0.16, 0.044, 0.011, 0.014, EYE, 1, 2.5);
      }
      // Mouth vent & Mark III red lower chin strip
      drawBox(renderer, torsoXf(0, headY - 0.036, 0.105), torsoYaw, headLookPitch, bodyRoll, 0.036, 0.008, 0.014, DARK, 1, 0);
      drawHi(renderer, torsoXf(0, headY - 0.062, 0.078), torsoYaw, headLookPitch, bodyRoll, 0.096, 0.050, 0.074, goldDeep, 1, 0);
      drawBox(renderer, torsoXf(0, headY - 0.078, 0.086), torsoYaw, headLookPitch, bodyRoll, 0.068, 0.024, 0.048, red, 1, 0);

      // 6. Boot & Palm Afterburner / Stabilizer Plumes + Palm Repulsor Laser
      const thrusting = pose.flying || pose.slamDive;
      if (thrusting) {
        const sprintBoost = pose.sprint;
        const power = pose.slamDive ? 1 : (0.50 + pose.flySpeed * 0.34 + sprintBoost * 0.85 + (human.vy > 1 ? 0.16 : 0));
        const size = 1 + sprintBoost * 0.58;
        const bootJetDir = localDir(human, bodyPitch, bodyRoll, 0, -1, 0);
        for (let i = 0; i < 2; i++) {
          drawTaperedBeam(
            renderer,
            soles[i],
            bootJetDir.x,
            bootJetDir.y,
            bootJetDir.z,
            0.38 * size * (0.78 + power * 0.30),
            0.036 * size,
            power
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
              (0.24 + pose.hoverBlend * 0.08) * size * (0.78 + power * 0.26),
              0.026 * size,
              power * 0.92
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
        drawLaserBeam(renderer, origin, b.dx, b.dy, b.dz, b.hitT ?? b.range ?? 40, 0.038, 1);
      }
    }
  });
})();
