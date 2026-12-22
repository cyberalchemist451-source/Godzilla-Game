window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const HumanRegistry = window.Kaiju3D.HumanRegistry;

  const RED = [0.70, 0.08, 0.09];
  const RED_DEEP = [0.42, 0.04, 0.05];
  const RED_LIT = [0.84, 0.16, 0.14];
  const GOLD = [0.86, 0.66, 0.22];
  const GOLD_DEEP = [0.58, 0.40, 0.12];
  const GOLD_LIT = [0.96, 0.80, 0.36];
  const FACE = [0.90, 0.72, 0.28];
  const SILVER = [0.62, 0.64, 0.68];
  const DARK = [0.07, 0.07, 0.09];
  const EYE = [0.82, 0.96, 1.0];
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
    const speed = Math.hypot(human.vx || 0, human.vz || 0);
    const flySpeed = Math.min(1, speed / 22);
    const sprint = human.sprintIntensity || 0;
    let pitch = 0;
    let roll = 0;
    if (landPose) {
      pitch = 0.42;
    } else if (slamDive) {
      pitch = human.slamState === 'rise' ? -0.18 : 0.86;
    } else if (flying) {
      pitch = flySpeed < 0.18 && !human.landing
        ? 0.16
        : 1.08 + flySpeed * 0.28 + sprint * 0.16;
      if (human.landing) pitch *= 0.38;
      roll = Math.max(-0.28, Math.min(0.28, (human.vx * Math.cos(human.yaw) - human.vz * Math.sin(human.yaw)) * 0.012));
    } else if (human.walkIntensity > 0.1) {
      pitch = 0.04 + human.walkIntensity * 0.03 + sprint * 0.05;
    }
    if (human.activeChest) pitch *= 0.32;
    return { flying, slamDive, landPose, flySpeed, sprint, pitch, roll };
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
      let torsoTwist = 0;
      if (human.activeChest && human.chestAimYaw != null) {
        let delta = human.chestAimYaw - yaw;
        delta = Math.atan2(Math.sin(delta), Math.cos(delta));
        torsoTwist = Math.max(-1.15, Math.min(1.15, delta));
      }
      const xf = makeXform(human, pose.pitch, pose.roll);
      const torsoHuman = torsoTwist ? { x: human.x, y: human.y, z: human.z, yaw: yaw + torsoTwist } : human;
      const torsoXf = torsoTwist ? makeXform(torsoHuman, pose.pitch, pose.roll) : xf;
      const torsoYaw = yaw + torsoTwist;
      const stride = Math.sin(human.walkPhase) * 0.42 * human.walkIntensity * (pose.flying || pose.landPose ? 0.06 : 1);
      const punch = human.clawTimer > 0 ? (1 - human.clawTimer / (human.clawDuration || 0.24)) : 0;
      const punchReach = punch > 0 ? Math.sin(punch * Math.PI) * 0.34 : 0;
      const charge = Math.max(human.beamChargeRatio || 0, human.chestChargeRatio || 0);
      const hoverBob = pose.flying ? Math.sin(time * 5.2) * 0.018 : 0;
      const red = tint(RED, flash);
      const redDeep = tint(RED_DEEP, flash);
      const redLit = tint(RED_LIT, flash);
      const gold = tint(GOLD, flash);
      const goldDeep = tint(GOLD_DEEP, flash);
      const goldLit = tint(GOLD_LIT, flash);
      const face = tint(FACE, flash);
      const chargeSide = human.fireArmSide || 0;
      const blastSide = human.blastArmSide || 0;
      const blastLift = human.beamFiring ? 1 : ((human.fireArmTimer || 0) / 0.42);
      const chargeLift = human.activeBeam && !human.beamFiring ? (human.beamChargeRatio || 0) : 0;

      const hipDrop = pose.landPose ? -0.36 : 0;
      const torsoY = 1.30 + hipDrop + hoverBob;
      const pelvisY = 0.98 + hipDrop + hoverBob;

      const soles = [];
      for (const side of [-1, 1]) {
        const landKnee = pose.landPose && side < 0;
        let thighPitch = pose.flying ? 0.02 : stride * side;
        let shinPitch = pose.flying ? 0.01 : Math.max(0, -stride * side) * 0.38;
        if (landKnee) {
          thighPitch = 1.08;
          shinPitch = 1.32;
        } else if (pose.landPose) {
          thighPitch = 0.14;
          shinPitch = 0.05;
        } else if (pose.slamDive) {
          thighPitch = 0.04;
          shinPitch = 0.02;
        }

        const hip = { x: side * 0.105, y: pelvisY - 0.02, z: 0.0 };
        const knee = chainPoint(hip, thighPitch, 0.44);
        const ankle = chainPoint(knee, shinPitch, 0.43);
        const boot = chainPoint(ankle, shinPitch * 0.15, 0.06);
        const hipW = xf(hip.x, hip.y, hip.z);
        const kneeW = xf(knee.x, knee.y, knee.z);
        const ankleW = xf(ankle.x, ankle.y, ankle.z);
        const thighMid = xf((hip.x + knee.x) * 0.5, (hip.y + knee.y) * 0.5, (hip.z + knee.z) * 0.5);
        const shinMid = xf((knee.x + ankle.x) * 0.5, (knee.y + ankle.y) * 0.5, (knee.z + ankle.z) * 0.5);
        const bootW = xf(boot.x, boot.y, boot.z + 0.055);
        const thighCyl = limbPitch(bodyPitch, thighPitch);
        const shinCyl = limbPitch(bodyPitch, shinPitch);

        drawSph(renderer, hipW, yaw, thighCyl, bodyRoll, 0.16, 0.15, 0.16, goldDeep, 1, 0);
        drawCyl(renderer, thighMid, yaw, thighCyl, bodyRoll, 0.155, 0.46, 0.15, gold, 1, 0);
        drawHi(renderer, xf(thighMid.x, thighMid.y, thighMid.z + 0.045), yaw, thighCyl, bodyRoll, 0.11, 0.30, 0.07, goldLit, 1, 0);
        drawBox(renderer, xf(thighMid.x + side * 0.07, thighMid.y, thighMid.z), yaw, thighCyl, bodyRoll, 0.03, 0.28, 0.08, goldDeep, 1, 0);
        drawSph(renderer, kneeW, yaw, bodyPitch, bodyRoll, 0.14, 0.13, 0.14, red, 1, 0.02);
        drawHi(renderer, xf(knee.x, knee.y, knee.z + 0.045), yaw, bodyPitch, bodyRoll, 0.11, 0.09, 0.08, goldLit, 1, 0);
        drawCyl(renderer, shinMid, yaw, shinCyl, bodyRoll, 0.138, 0.45, 0.132, red, 1, 0);
        drawHi(renderer, xf(shinMid.x, shinMid.y, shinMid.z + 0.05), yaw, shinCyl, bodyRoll, 0.10, 0.32, 0.06, redLit, 1, 0);
        drawBox(renderer, xf(shinMid.x + side * 0.062, shinMid.y, shinMid.z), yaw, shinCyl, bodyRoll, 0.028, 0.30, 0.07, gold, 1, 0);
        drawSph(renderer, ankleW, yaw, bodyPitch, bodyRoll, 0.12, 0.10, 0.12, goldDeep, 1, 0);
        drawHi(renderer, bootW, yaw, bodyPitch, bodyRoll, 0.155, 0.10, 0.26, red, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.040, boot.z + 0.02), yaw, bodyPitch, bodyRoll, 0.13, 0.048, 0.17, gold, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.01, boot.z + 0.12), yaw, bodyPitch, bodyRoll, 0.11, 0.05, 0.06, redLit, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.038, boot.z), yaw, bodyPitch + Math.PI, bodyRoll, 0.10, 0.028, 0.10, DARK, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.048, boot.z), yaw, bodyPitch + Math.PI, bodyRoll, 0.055, 0.016, 0.055, pose.flying ? LASER_MID : SILVER, 1, pose.flying ? 1.1 : 0.08);
        soles.push(xf(boot.x, boot.y - 0.055, boot.z - (pose.flying ? 0.01 : 0)));
      }

      drawHi(renderer, torsoXf(0, pelvisY + 0.01, 0.01), torsoYaw, bodyPitch, bodyRoll, 0.30, 0.16, 0.20, redDeep, 1, 0);
      drawBox(renderer, torsoXf(0, pelvisY + 0.02, 0.10), torsoYaw, bodyPitch, bodyRoll, 0.15, 0.09, 0.05, gold, 1, 0);
      drawHi(renderer, torsoXf(-0.13, pelvisY - 0.01, 0.02), torsoYaw, bodyPitch, bodyRoll, 0.10, 0.13, 0.13, gold, 1, 0);
      drawHi(renderer, torsoXf(0.13, pelvisY - 0.01, 0.02), torsoYaw, bodyPitch, bodyRoll, 0.10, 0.13, 0.13, gold, 1, 0);
      for (let i = 0; i < 5; i++) {
        const ay = pelvisY + 0.11 + i * 0.042;
        const w = 0.25 - i * 0.006;
        drawBox(renderer, torsoXf(0, ay, 0.03), torsoYaw, bodyPitch, bodyRoll, w, 0.034, 0.15, i % 2 ? goldDeep : gold, 1, 0);
        drawBox(renderer, torsoXf(0, ay, 0.105), torsoYaw, bodyPitch, bodyRoll, w * 0.72, 0.018, 0.02, goldLit, 1, 0);
      }

      drawHi(renderer, torsoXf(0, torsoY + 0.01, 0.01), torsoYaw, bodyPitch, bodyRoll, 0.42, 0.35, 0.27, red, 1, 0);
      drawHi(renderer, torsoXf(-0.09, torsoY + 0.08, 0.08), torsoYaw, bodyPitch, bodyRoll, 0.18, 0.14, 0.12, redLit, 1, 0);
      drawHi(renderer, torsoXf(0.09, torsoY + 0.08, 0.08), torsoYaw, bodyPitch, bodyRoll, 0.18, 0.14, 0.12, redLit, 1, 0);
      drawHi(renderer, torsoXf(-0.13, torsoY + 0.02, 0.11), torsoYaw, bodyPitch, bodyRoll, 0.08, 0.16, 0.06, gold, 1, 0);
      drawHi(renderer, torsoXf(0.13, torsoY + 0.02, 0.11), torsoYaw, bodyPitch, bodyRoll, 0.08, 0.16, 0.06, gold, 1, 0);
      drawBox(renderer, torsoXf(0, torsoY - 0.12, 0.11), torsoYaw, bodyPitch, bodyRoll, 0.20, 0.07, 0.04, goldDeep, 1, 0);
      const reactor = torsoXf(0, torsoY + 0.04, 0.145);
      human.chestWorld = { x: reactor.x, y: reactor.y, z: reactor.z };
      drawCyl(renderer, reactor, torsoYaw, bodyPitch + Math.PI / 2, bodyRoll, 0.125, 0.03, 0.125, SILVER, 1, 0.14);
      drawCyl(renderer, reactor, torsoYaw, bodyPitch + Math.PI / 2, bodyRoll, 0.092, 0.036, 0.092, CORE, 1, 0.55);
      drawGlow(renderer, reactor, 0.078, 0.078, 0.04, CORE, 1, 1.8 + charge * 1.6 + (human.activeChest ? 1.3 : 0));
      drawHi(renderer, torsoXf(0, torsoY + 0.20, 0.02), torsoYaw, bodyPitch, bodyRoll, 0.20, 0.08, 0.16, gold, 1, 0);
      drawHi(renderer, torsoXf(0, torsoY + 0.02, -0.12), torsoYaw, bodyPitch, bodyRoll, 0.34, 0.30, 0.12, redDeep, 1, 0);
      drawBox(renderer, torsoXf(0, torsoY + 0.10, -0.16), torsoYaw, bodyPitch, bodyRoll, 0.14, 0.12, 0.04, goldDeep, 1, 0);
      drawCyl(renderer, torsoXf(0, torsoY + 0.02, -0.17), torsoYaw, bodyPitch, bodyRoll, 0.05, 0.18, 0.04, SILVER, 1, 0.05);

      const shoulders = [];
      for (const side of [-1, 1]) {
        const sh = torsoXf(side * 0.24, torsoY + 0.13, 0.01);
        drawHi(renderer, torsoXf(side * 0.16, torsoY + 0.12, 0.01), torsoYaw, bodyPitch, bodyRoll, 0.12, 0.11, 0.13, redDeep, 1, 0);
        drawHi(renderer, sh, torsoYaw, bodyPitch, bodyRoll, 0.18, 0.16, 0.18, red, 1, 0);
        drawHi(renderer, torsoXf(side * 0.26, torsoY + 0.20, 0.02), torsoYaw, bodyPitch, bodyRoll, 0.14, 0.07, 0.14, gold, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.18, torsoY + 0.13, 0), torsoYaw, bodyPitch, bodyRoll + side * 0.18, 0.07, 0.10, 0.07, SILVER, 1, 0);
        shoulders.push({ x: side * 0.24, y: torsoY + 0.10, z: 0.01 });
      }

      const palms = [];
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const punchSide = (human.clawSide || 1) === side ? punchReach : 0;
        const chargingThis = chargeSide === side && chargeLift > 0.04;
        const blastingThis = (human.beamFiring && chargeSide === side) || (blastSide === side && blastLift > 0.04);
        const firingThis = chargingThis || blastingThis;
        const fireLift = blastingThis ? Math.max(chargeLift, blastLift) : chargeLift;
        let armPitch = 0.10;
        if (pose.landPose) {
          armPitch = side < 0 ? 1.24 : 0.26;
        } else if (pose.slamDive) {
          armPitch = 1.16;
        } else if (firingThis) {
          armPitch = 1.48 + fireLift * 0.10;
        } else if (human.activeChest) {
          armPitch = 0.46;
        } else if (pose.flying) {
          armPitch = pose.flySpeed < 0.18 && !human.landing ? 0.18 : 0.06;
        } else {
          armPitch = 0.10 + stride * side * 0.62 + punchSide;
        }

        const shoulder = shoulders[i];
        const elbow = chainPoint(shoulder, armPitch, 0.31);
        const wrist = chainPoint(elbow, armPitch + 0.03, 0.29);
        const palm = chainPoint(wrist, armPitch + 0.06, 0.07);
        const shW = torsoXf(shoulder.x, shoulder.y, shoulder.z);
        const elW = torsoXf(elbow.x, elbow.y, elbow.z);
        const wrW = torsoXf(wrist.x, wrist.y, wrist.z);
        const palmW = torsoXf(palm.x, palm.y, palm.z);
        const upperLocal = { x: (shoulder.x + elbow.x) * 0.5, y: (shoulder.y + elbow.y) * 0.5, z: (shoulder.z + elbow.z) * 0.5 };
        const foreLocal = { x: (elbow.x + wrist.x) * 0.5, y: (elbow.y + wrist.y) * 0.5, z: (elbow.z + wrist.z) * 0.5 };
        const upperMid = torsoXf(upperLocal.x, upperLocal.y, upperLocal.z);
        const foreMid = torsoXf(foreLocal.x, foreLocal.y, foreLocal.z);
        const armCyl = limbPitch(bodyPitch, armPitch);
        const foreCyl = limbPitch(bodyPitch, armPitch + 0.03);

        drawSph(renderer, shW, torsoYaw, armCyl, bodyRoll, 0.13, 0.12, 0.13, goldDeep, 1, 0);
        drawCyl(renderer, upperMid, torsoYaw, armCyl, bodyRoll, 0.112, 0.33, 0.108, gold, 1, 0);
        drawHi(renderer, torsoXf(upperLocal.x, upperLocal.y, upperLocal.z + 0.04), torsoYaw, armCyl, bodyRoll, 0.08, 0.22, 0.05, goldLit, 1, 0);
        drawSph(renderer, elW, torsoYaw, armCyl, bodyRoll, 0.11, 0.10, 0.11, gold, 1, 0);
        drawCyl(renderer, foreMid, torsoYaw, foreCyl, bodyRoll, 0.118, 0.31, 0.112, red, 1, 0);
        drawHi(renderer, torsoXf(foreLocal.x, foreLocal.y, foreLocal.z + 0.042), torsoYaw, foreCyl, bodyRoll, 0.08, 0.20, 0.05, redLit, 1, 0);
        drawBox(renderer, torsoXf(foreLocal.x + side * 0.05, foreLocal.y, foreLocal.z), torsoYaw, foreCyl, bodyRoll, 0.024, 0.18, 0.06, goldDeep, 1, 0);
        drawSph(renderer, wrW, torsoYaw, foreCyl, bodyRoll, 0.12, 0.10, 0.12, goldDeep, 1, 0);
        drawHi(renderer, palmW, torsoYaw, limbPitch(bodyPitch, armPitch + 0.06), bodyRoll, 0.12, 0.07, 0.14, red, 1, 0);
        drawBox(renderer, torsoXf(palm.x, palm.y, palm.z + 0.02), torsoYaw, limbPitch(bodyPitch, armPitch + 0.06), bodyRoll, 0.08, 0.04, 0.08, redLit, 1, 0);
        const palmGlow = 0.28 + (firingThis ? 0.7 + fireLift * 1.3 : 0) + (pose.flying ? 0.75 : 0);
        drawCyl(renderer, palmW, torsoYaw, bodyPitch + Math.PI / 2, bodyRoll, 0.058, 0.018, 0.058, LASER_MID, 1, 0.55 + palmGlow * 0.35);
        drawGlow(renderer, palmW, 0.048 + fireLift * 0.03, 0.028, 0.048 + fireLift * 0.03, firingThis || pose.flying ? LASER_CORE : LASER_MID, 0.95, palmGlow);
        if (chargingThis) {
          const orb = 0.03 + chargeLift * 0.055;
          drawGlow(renderer, palmW, orb, orb, orb, LASER_CORE, 0.9, 1.6 + chargeLift * 1.8);
        }
        palms.push({ world: palmW, side, pitch: armPitch, firing: blastingThis, charging: chargingThis });
      }
      human.palmWorld = palms.map((p) => ({ side: p.side, x: p.world.x, y: p.world.y, z: p.world.z }));

      const headY = torsoY + 0.36 + (human.roarTimer > 0 ? 0.03 : 0);
      drawCyl(renderer, torsoXf(0, torsoY + 0.24, 0.00), torsoYaw, bodyPitch, bodyRoll, 0.11, 0.08, 0.11, gold, 1, 0);
      drawHi(renderer, torsoXf(0, torsoY + 0.28, 0.00), torsoYaw, bodyPitch, bodyRoll, 0.14, 0.06, 0.14, goldDeep, 1, 0);
      drawHi(renderer, torsoXf(0, headY + 0.02, -0.02), torsoYaw, bodyPitch, bodyRoll, 0.20, 0.215, 0.205, red, 1, 0);
      drawHi(renderer, torsoXf(0, headY + 0.10, -0.035), torsoYaw, bodyPitch, bodyRoll, 0.175, 0.09, 0.165, redDeep, 1, 0);
      drawHi(renderer, torsoXf(-0.072, headY + 0.00, 0.02), torsoYaw, bodyPitch, bodyRoll, 0.07, 0.14, 0.10, red, 1, 0);
      drawHi(renderer, torsoXf(0.072, headY + 0.00, 0.02), torsoYaw, bodyPitch, bodyRoll, 0.07, 0.14, 0.10, red, 1, 0);
      drawHi(renderer, torsoXf(0, headY + 0.005, 0.062), torsoYaw, bodyPitch, bodyRoll, 0.128, 0.158, 0.09, face, 1, 0);
      drawBox(renderer, torsoXf(0, headY + 0.078, 0.100), torsoYaw, bodyPitch, bodyRoll, 0.11, 0.028, 0.035, goldLit, 1, 0);
      drawBox(renderer, torsoXf(0, headY + 0.048, 0.108), torsoYaw, bodyPitch, bodyRoll, 0.12, 0.018, 0.02, goldDeep, 1, 0);
      drawHi(renderer, torsoXf(0, headY - 0.068, 0.078), torsoYaw, bodyPitch, bodyRoll, 0.10, 0.06, 0.08, goldDeep, 1, 0);
      drawBox(renderer, torsoXf(-0.058, headY - 0.008, 0.078), torsoYaw, bodyPitch, bodyRoll, 0.026, 0.10, 0.04, gold, 1, 0);
      drawBox(renderer, torsoXf(0.058, headY - 0.008, 0.078), torsoYaw, bodyPitch, bodyRoll, 0.026, 0.10, 0.04, gold, 1, 0);
      drawBox(renderer, torsoXf(-0.032, headY + 0.030, 0.112), torsoYaw, bodyPitch, bodyRoll, 0.042, 0.010, 0.012, EYE, 1, 2.4);
      drawBox(renderer, torsoXf(0.032, headY + 0.030, 0.112), torsoYaw, bodyPitch, bodyRoll, 0.042, 0.010, 0.012, EYE, 1, 2.4);
      drawBox(renderer, torsoXf(0, headY - 0.036, 0.108), torsoYaw, bodyPitch, bodyRoll, 0.038, 0.009, 0.014, DARK, 1, 0);
      drawCyl(renderer, torsoXf(-0.100, headY + 0.01, 0.00), torsoYaw, bodyPitch, bodyRoll + Math.PI / 2, 0.050, 0.030, 0.050, goldDeep, 1, 0);
      drawCyl(renderer, torsoXf(0.100, headY + 0.01, 0.00), torsoYaw, bodyPitch, bodyRoll + Math.PI / 2, 0.050, 0.030, 0.050, goldDeep, 1, 0);

      const thrusting = pose.flying || pose.slamDive;
      if (thrusting) {
        const sprintBoost = pose.sprint;
        const power = pose.slamDive ? 1 : (0.50 + pose.flySpeed * 0.32 + sprintBoost * 0.82 + (human.vy > 1 ? 0.16 : 0));
        const size = 1 + sprintBoost * 0.55;
        const jetDir = localDir(human, bodyPitch, bodyRoll, 0, -1, 0);
        for (let i = 0; i < 2; i++) {
          drawTaperedBeam(
            renderer,
            soles[i],
            jetDir.x,
            jetDir.y,
            jetDir.z,
            0.34 * size * (0.78 + power * 0.28),
            0.034 * size,
            power
          );
          if (!palms[i].firing) {
            drawTaperedBeam(
              renderer,
              palms[i].world,
              jetDir.x,
              jetDir.y,
              jetDir.z,
              0.24 * size * (0.78 + power * 0.26),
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
