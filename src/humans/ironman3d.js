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
  const LASER_CORE = [1.0, 0.99, 0.92];
  const LASER_CYAN = [0.76, 0.95, 1.0];
  const LASER_MID = [1.0, 0.86, 0.32];
  const LASER_GLOW = [1.0, 0.60, 0.10];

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

  function drawLaserBeam(renderer, origin, dirX, dirY, dirZ, length, radius, power, time = 0) {
    if (power <= 0.04 || length <= 0.04) return;
    const b = beamBasis(dirX, dirY, dirZ);
    const tNow = time || 0;
    const shimmer = 1 + 0.09 * Math.sin(tNow * 48) + 0.04 * Math.cos(tNow * 77);
    const mx = origin.x + b.dirX * length * 0.5;
    const my = origin.y + b.dirY * length * 0.5;
    const mz = origin.z + b.dirZ * length * 0.5;
    const outer = radius * (2.45 + power * 0.95) * shimmer;
    const mid = radius * (1.42 + power * 0.48) * shimmer;
    const core = radius * (0.68 + power * 0.24) * shimmer;
    // Outer warm plasma scatter + iconic Mark III ionic cyan-white sheath + blinding white core
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, outer, length, outer, LASER_GLOW[0], LASER_GLOW[1], LASER_GLOW[2], 0.30 + power * 0.16, 2.2);
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, mid, length, mid, LASER_CYAN[0], LASER_CYAN[1], LASER_CYAN[2], 0.68 + power * 0.20, 2.7);
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, core, length, core, LASER_CORE[0], LASER_CORE[1], LASER_CORE[2], 0.98, 3.0);

    // Muzzle flash disc + horizontal optical flare right off the palm
    renderer.pushGlowCylinder(
      origin.x + b.dirX * 0.05, origin.y + b.dirY * 0.05, origin.z + b.dirZ * 0.05,
      b.yaw, b.pitch, 0, core * 4.4, 0.018, core * 4.4, LASER_CYAN[0], LASER_CYAN[1], LASER_CYAN[2], 0.78, 2.9
    );
    drawGlow(renderer, origin, core * 2.9 * shimmer, core * 2.9 * shimmer, core * 2.9 * shimmer, LASER_CORE, 0.98, 2.8 + power * 0.5);
    renderer.pushGlowSphere(origin.x, origin.y, origin.z, 0.26 * shimmer, 0.022, 0.022, LASER_CYAN[0], LASER_CYAN[1], LASER_CYAN[2], 0.72, 2.7);

    // 3 rapid plasma concussion shockwave rings zooming down the beam
    for (let k = 0; k < 3; k++) {
      const ph = ((tNow * 6.8 + k * 0.33) % 1);
      const d = 0.08 + ph * Math.max(0.15, length - 0.12);
      const rw = core * (3.1 - ph * 1.1);
      renderer.pushGlowCylinder(
        origin.x + b.dirX * d, origin.y + b.dirY * d, origin.z + b.dirZ * d,
        b.yaw, b.pitch, 0, rw, 0.018, rw, LASER_CORE[0], LASER_CORE[1], LASER_CORE[2], 0.62 * (1 - ph * 0.45), 2.8
      );
    }

    // Impact plasma starburst & shock disc
    const endP = { x: origin.x + b.dirX * length, y: origin.y + b.dirY * length, z: origin.z + b.dirZ * length };
    renderer.pushGlowCylinder(endP.x, endP.y, endP.z, b.yaw, b.pitch, 0, core * 4.2 * shimmer, 0.020, core * 4.2 * shimmer, LASER_MID[0], LASER_MID[1], LASER_MID[2], 0.70, 2.6);
    drawGlow(renderer, endP, core * 2.8 * shimmer, core * 2.8 * shimmer, core * 2.8 * shimmer, LASER_CORE, 0.94, 2.8 + power * 0.4);
  }

  function drawTaperedBeam(renderer, origin, dirX, dirY, dirZ, length, radius, power, time = 0) {
    if (power <= 0.04 || length <= 0.04) return;
    const b = beamBasis(dirX, dirY, dirZ);
    const tNow = time || 0;
    const flicker = 0.92 + 0.12 * Math.sin(tNow * 44 + origin.x * 2);
    const segs = 6;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const fade = 1 - t;
      const r = Math.max(0.004, radius * (0.12 + fade * 0.88) * (0.9 + power * 0.22) * flicker);
      const segLen = length / segs + 0.012;
      const mx = origin.x + b.dirX * length * t;
      const my = origin.y + b.dirY * length * t;
      const mz = origin.z + b.dirZ * length * t;
      renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, r * 2.1, segLen, r * 2.1, LASER_GLOW[0], LASER_GLOW[1], LASER_GLOW[2], 0.26 + fade * 0.18, 2.1);
      renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, r, segLen, r, LASER_CORE[0], LASER_CORE[1], LASER_CORE[2], 0.80 + fade * 0.16, 2.8);
    }
    if (power > 0.65) {
      for (let m = 0; m < 2; m++) {
        const md = length * (0.24 + m * 0.28);
        const mr = radius * (0.72 - m * 0.18) * flicker;
        renderer.pushGlowSphere(origin.x + b.dirX * md, origin.y + b.dirY * md, origin.z + b.dirZ * md, mr * 1.4, mr * 1.8, mr * 1.4, LASER_CYAN[0], LASER_CYAN[1], LASER_CYAN[2], 0.72, 2.7);
      }
    }
    drawGlow(renderer, origin, radius * 1.8 * flicker, radius * 1.8 * flicker, radius * 1.8 * flicker, LASER_CORE, 0.94, 2.6 + power * 0.4);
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

  function basisYXZ(sW, uW, fW) {
    const pitch = Math.asin(Math.max(-1, Math.min(1, -fW.y)));
    let yaw = 0;
    let roll = 0;
    if (Math.abs(fW.y) < 0.998) {
      yaw = Math.atan2(fW.x, fW.z);
      roll = Math.atan2(sW.y, uW.y);
    } else {
      yaw = Math.atan2(sW.x, sW.z);
      roll = fW.y > 0 ? Math.atan2(-uW.x, -uW.z) : Math.atan2(-uW.x, uW.z);
    }
    return { yaw, pitch, roll };
  }

  function norm3(x, y, z) {
    const n = Math.hypot(x, y, z);
    return n > 1e-5 ? { x: x / n, y: y / n, z: z / n } : { x: 0, y: 1, z: 0 };
  }

  function cross3(a, b) {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x
    };
  }

  // Places an armor plate flush in bone-local frame (uW = bottom->top along bone, fW = front/dorsal normal, sW = right)
  function drawPlateOnBone(renderer, topW, botW, rightHintW, frontHintW, offFwd, offSide, offAlong, sx, sy, sz, rgb, kind, em, flapTilt) {
    const uW = norm3(topW.x - botW.x, topW.y - botW.y, topW.z - botW.z);
    let fRaw = cross3(rightHintW, uW);
    if (Math.hypot(fRaw.x, fRaw.y, fRaw.z) < 0.08) {
      const d = frontHintW.x * uW.x + frontHintW.y * uW.y + frontHintW.z * uW.z;
      fRaw = { x: frontHintW.x - uW.x * d, y: frontHintW.y - uW.y * d, z: frontHintW.z - uW.z * d };
    }
    let fW = norm3(fRaw.x, fRaw.y, fRaw.z);
    let uUse = uW;
    if (flapTilt) {
      const c = Math.cos(flapTilt), s = Math.sin(flapTilt);
      uUse = norm3(uW.x * c - fW.x * s, uW.y * c - fW.y * s, uW.z * c - fW.z * s);
      fW = norm3(uW.x * s + fW.x * c, uW.y * s + fW.y * c, uW.z * s + fW.z * c);
    }
    const cs = cross3(uUse, fW);
    const sW = norm3(cs.x, cs.y, cs.z);
    const orient = basisYXZ(sW, uUse, fW);
    const p = {
      x: (topW.x + botW.x) * 0.5 + fW.x * offFwd + sW.x * offSide + uUse.x * offAlong,
      y: (topW.y + botW.y) * 0.5 + fW.y * offFwd + sW.y * offSide + uUse.y * offAlong,
      z: (topW.z + botW.z) * 0.5 + fW.z * offFwd + sW.z * offSide + uUse.z * offAlong
    };
    if (kind === 'box') {
      drawBox(renderer, p, orient.yaw, orient.pitch, orient.roll, sx, sy, sz, rgb, 1, em || 0);
    } else {
      drawHi(renderer, p, orient.yaw, orient.pitch, orient.roll, sx, sy, sz, rgb, 1, em || 0);
    }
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
        description: 'Hold click to charge (~0.55s) and fire a cursor-aimed palm laser. The next click swaps arms.',
        cooldown: 0.12,
        energyCost: 2,
        energyDrain: 11,
        windup: 0.55,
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
      const hoverBob = pose.flying ? Math.sin(time * 4.6) * (0.024 * pose.hoverBlend + 0.010) : 0;
      const hipDrop = pose.landPose ? -0.46 * pose.landAmt : (pose.flying ? 0.03 * pose.hoverBlend : 0);
      const torsoY = 1.30 + hipDrop + hoverBob;
      const pelvisY = 0.98 + hipDrop + hoverBob;
      const landTorsoPitch = pose.landPose ? 0.92 * pose.landAmt : 0;
      const torsoPitch = bodyPitch + landTorsoPitch;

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
        const y1 = pelvisY + dy * clp - lz * slp;
        const z1 = dy * slp + lz * clp;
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

      const stride = Math.sin(human.walkPhase) * 0.44 * human.walkIntensity * (pose.flying || pose.landPose ? 0.05 : 1);
      const punch = human.clawTimer > 0 ? (1 - human.clawTimer / (human.clawDuration || 0.24)) : 0;
      const punchReach = punch > 0 ? Math.sin(punch * Math.PI) * 0.46 : 0;
      const recoverFrac = Math.min(1, (human.beamRecoverTimer || 0) / 0.42);
      const charge = Math.max(human.beamChargeRatio || 0, human.chestChargeRatio || 0);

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

      // 1. Sculpted Mark III Legs, Flush Armor Plates, Calf Air-Brakes & Boot Thrusters
      const soles = [];
      for (const side of [-1, 1]) {
        const isFrontLandLeg = pose.landPose && side > 0;
        const isBackLandLeg = pose.landPose && side < 0;
        let thighPitch = pose.flying ? (-0.06 + pose.hoverBlend * (side > 0 ? 0.14 : -0.04)) : stride * side;
        let shinPitch = pose.flying ? (-0.04 - pose.hoverBlend * (side > 0 ? 0.24 : 0.06)) : Math.max(0, -stride * side) * 0.42;
        let legSpread = pose.flying ? side * (0.04 + pose.hoverBlend * 0.07) : side * 0.02;

        if (isFrontLandLeg) {
          // 2008 3-Point Hero Landing: right foot planted forward with deep ~90 deg bent knee
          thighPitch = 1.62 * pose.landAmt;
          shinPitch = 0.04 * pose.landAmt;
          legSpread = side * 0.15;
        } else if (isBackLandLeg) {
          // Left knee dropped right onto asphalt behind with shin swept back
          thighPitch = -0.26 * pose.landAmt;
          shinPitch = -1.56 * pose.landAmt;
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

        // Hip titanium ball joint & flush gold thigh greaves
        drawSph(renderer, hipW, yaw, bodyPitch, bodyRoll, 0.145, 0.14, 0.145, titanium, 1, 0);
        drawBoneSeg(renderer, hipW, kneeW, 0.150, 0.144, gold, 1, 0);
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.036, 0, 0, 0.108, 0.29, 0.068, goldLit, 'hi');
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0, side * 0.056, 0, 0.030, 0.28, 0.088, redDeep, 'box');

        // Titanium knee actuator + flush crimson knee cap aligned to knee bisector
        drawSph(renderer, kneeW, yaw, bodyPitch, bodyRoll, 0.126, 0.122, 0.126, titanium, 1, 0);
        const kneeCapOrigin = xf(knee.x, knee.y + 0.012, knee.z);
        const kneeBias = { x: kneeCapOrigin.x, y: kneeCapOrigin.y + 0.08, z: kneeCapOrigin.z };
        drawPlateOnBone(renderer, kneeBias, { x: kneeW.x, y: kneeW.y - 0.08, z: kneeW.z }, bodyRightW, bodyFwdW, 0.048, 0, 0, 0.112, 0.118, 0.072, redLit, 'hi', 0, (thighPitch + shinPitch) * -0.45);

        // Flush crimson shin armor + hinged calf air-brake spoilers!
        drawBoneSeg(renderer, kneeW, ankleW, 0.136, 0.130, red, 1, 0);
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, 0.038, 0, 0, 0.098, 0.30, 0.062, redLit, 'hi');
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, 0, side * 0.050, 0, 0.028, 0.26, 0.072, gold, 'box');

        const calfFlapAngle = 0.08 + pose.flapOpen * 0.56;
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, -0.056 - pose.flapOpen * 0.030, 0, -0.01, 0.078, 0.18, 0.024, redDeep, 'box', 0, -calfFlapAngle);

        // Ankle guard + Mark III Boot + Sole Flight Thruster Nozzle
        drawSph(renderer, ankleW, yaw, bodyPitch, bodyRoll, 0.114, 0.100, 0.114, titanium, 1, 0);
        drawHi(renderer, bootW, yaw, bodyPitch, bodyRoll, 0.152, 0.100, 0.265, red, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.038, boot.z + 0.03), yaw, bodyPitch, bodyRoll, 0.124, 0.044, 0.165, gold, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.012, boot.z + 0.132), yaw, bodyPitch, bodyRoll, 0.105, 0.045, 0.065, redLit, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.040, boot.z), yaw, bodyPitch + Math.PI, bodyRoll, 0.102, 0.028, 0.102, DARK, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.050, boot.z), yaw, bodyPitch + Math.PI, bodyRoll, 0.058, 0.016, 0.058, pose.flying ? LASER_MID : SILVER, 1, pose.flying ? 1.25 : 0.08);
        soles.push(xf(boot.x, boot.y - 0.058, boot.z));
      }

      // 2. Athletic V-Taper Mark III Pelvis, Filled Crimson-Titanium Midriff, Chevron Obliques & Pectoral Armor
      drawHi(renderer, torsoXf(0, pelvisY + 0.01, 0.01), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.275, 0.148, 0.195, redDeep, 1, 0);
      drawBox(renderer, torsoXf(0, pelvisY + 0.025, 0.098), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.124, 0.088, 0.042, gold, 1, 0);
      for (const side of [-1, 1]) {
        drawHi(renderer, torsoXf(side * 0.122, pelvisY + 0.005, 0.02), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.092, 0.124, 0.128, gold, 1, 0);
      }

      // Full sculpted waist core (no pinched dark gap) + chevron golden abdominal segments
      drawHi(renderer, torsoXf(0, pelvisY + 0.145, 0.005), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.295, 0.22, 0.195, redDeep, 1, 0);
      for (const side of [-1, 1]) {
        drawBox(renderer, torsoXf(side * 0.132, pelvisY + 0.145, 0.015), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.068, 0.16, 0.115, titanium, 1, 0);
      }
      for (let i = 0; i < 4; i++) {
        const ay = pelvisY + 0.088 + i * 0.042;
        const w = 0.098 + i * 0.012;
        for (const side of [-1, 1]) {
          const oAb = torsoOri(0, 0, -side * 0.24);
          drawBox(
            renderer,
            torsoXf(side * (0.064 + i * 0.004), ay, 0.084),
            oAb.yaw, oAb.pitch, oAb.roll,
            w, 0.032, 0.052, i % 2 === 0 ? gold : goldLit, 1, 0
          );
        }
        drawBox(renderer, torsoXf(0, ay - 0.006, 0.094), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.058, 0.028, 0.044, red, 1, 0);
      }

      // Sculpted Upper Chest & Shoulder Yoke + Titanium Clavicles
      drawHi(renderer, torsoXf(0, torsoY + 0.025, 0.01), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.43, 0.34, 0.255, red, 1, 0);
      for (const side of [-1, 1]) {
        const oPec = torsoOri(0, 0, -side * 0.14);
        const oClav = torsoOri(0, -0.28, -side * 0.22);
        const oRib = torsoOri(0, 0, -side * 0.12);
        drawHi(renderer, torsoXf(side * 0.105, torsoY + 0.075, 0.088), oPec.yaw, oPec.pitch, oPec.roll, 0.185, 0.145, 0.115, redLit, 1, 0);
        drawBox(renderer, torsoXf(side * 0.102, torsoY + 0.175, 0.052), oClav.yaw, oClav.pitch, oClav.roll, 0.135, 0.048, 0.11, goldLit, 1, 0);
        drawBox(renderer, torsoXf(side * 0.175, torsoY + 0.005, 0.055), oRib.yaw, oRib.pitch, oRib.roll, 0.055, 0.175, 0.095, gold, 1, 0);
      }
      drawBox(renderer, torsoXf(0, torsoY - 0.11, 0.115), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.16, 0.06, 0.036, goldDeep, 1, 0);

      // Detailed 2008 Mark III Circular Arc Reactor
      const reactor = torsoXf(0, torsoY + 0.048, 0.144);
      human.chestWorld = { x: reactor.x, y: reactor.y, z: reactor.z };
      const reactorBoost = charge * 1.65 + (human.activeChest ? 1.55 : 0) + (pose.flying ? 0.35 : 0);
      const oReact = torsoOri(0, Math.PI / 2, 0);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.132, 0.026, 0.132, SILVER, 1, 0.18);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.105, 0.030, 0.105, titanium, 1, 0.12);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.092, 0.036, 0.092, CORE, 1, 0.65 + reactorBoost * 0.35);
      drawGlow(renderer, reactor, 0.072, 0.072, 0.042, CORE, 1, 1.9 + reactorBoost);

      // 3. Articulated 2008 Mark III Back Assembly + 4 Deployable Flight Control Spoilers (Air-Brakes!)
      drawHi(renderer, torsoXf(0, torsoY + 0.02, -0.115), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.34, 0.30, 0.12, redDeep, 1, 0);
      drawBox(renderer, torsoXf(0, torsoY + 0.04, -0.155), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.12, 0.24, 0.045, titanium, 1, 0);
      for (const side of [-1, 1]) {
        const diffBank = Math.max(0, side * bodyRoll * 0.9);
        const flap = Math.min(1.05, pose.flapOpen + diffBank);
        const fUp = torsoXf(side * 0.11, torsoY + 0.12 + flap * 0.045, -0.148 - flap * 0.065);
        drawBox(renderer, torsoXf(side * 0.105, torsoY + 0.10, -0.145), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.08, 0.11, 0.03, titanium, 1, 0.06);
        if (flap > 0.18) {
          drawGlow(renderer, torsoXf(side * 0.105, torsoY + 0.10, -0.158), 0.024, 0.038, 0.024, CORE, 0.65 * flap, 1.2 * flap);
        }
        const oFlapUp = torsoOri(-side * (0.14 + flap * 0.22), -(0.18 + flap * 0.72), -side * 0.15);
        drawBox(renderer, fUp, oFlapUp.yaw, oFlapUp.pitch, oFlapUp.roll, 0.135, 0.175, 0.022, red, 1, 0);
        const fLow = torsoXf(side * 0.092, torsoY - 0.06 + flap * 0.025, -0.142 - flap * 0.048);
        const oFlapLow = torsoOri(-side * (0.10 + flap * 0.18), -(0.14 + flap * 0.62), -side * 0.12);
        drawBox(renderer, fLow, oFlapLow.yaw, oFlapLow.pitch, oFlapLow.roll, 0.105, 0.135, 0.020, goldDeep, 1, 0);
      }

      // 4. Hinged Crimson Shoulder Pauldrons & Articulated Arms (Flush Segments)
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
            // 2008 Hero Landing: Right fist slammed straight down onto pavement relative to leaned torso
            armPitch = (0.92 + 0.18) * pose.landAmt;
            armSpread = side * 0.10;
            elbowBend = 0.04;
          } else {
            // Left arm swept dramatically backward & up for dynamic counterbalance
            armPitch = -0.68 * pose.landAmt;
            armSpread = side * 0.48 * pose.landAmt;
            elbowBend = 0.34;
          }
        } else if (pose.slamDive) {
          armPitch = 1.14;
          armSpread = side * 0.18;
          elbowBend = 0.12;
        } else if (firingThis) {
          armPitch = 1.54 + aimPitchOffset + (blastingThis ? -0.06 : 0.04 * fireLift);
          armSpread = side * 0.05;
          elbowBend = blastingThis ? 0.02 : 0.10;
        } else if (smoothRecover > 0.02) {
          armPitch = 0.08 + (1.46 + aimPitchOffset) * smoothRecover;
          armSpread = side * 0.07;
        } else if (chargeSide !== 0 && chargeSide !== side && (human.activeBeam || recoverFrac > 0.05)) {
          armPitch = 0.22;
          armSpread = side * 0.24;
          elbowBend = 0.65;
        } else if (human.activeChest) {
          armPitch = -0.28;
          armSpread = side * 0.44;
          elbowBend = 0.42;
        } else if (pose.flying) {
          const hb = pose.hoverBlend;
          armPitch = -0.16 * (1 - hb) + 0.08 * hb;
          armSpread = side * (0.08 + hb * 0.30 + Math.abs(bodyRoll) * 0.15);
          elbowBend = hb * 0.14;
        } else {
          armPitch = 0.08 + stride * side * 0.58 + punchSide;
          armSpread = side * 0.06;
          elbowBend = 0.14 + punchSide * 0.4;
        }

        // Articulated shoulder pauldron sits cleanly over upper humerus without floating
        const shRaise = Math.max(0, Math.min(0.65, armPitch * 0.32));
        const shLocal = { x: side * 0.236, y: torsoY + 0.115, z: 0.006 };
        const oPauldron = torsoOri(0, shRaise, -side * (0.12 + shRaise * 0.5));
        const oPTrim = torsoOri(0, shRaise, -side * (0.25 + shRaise * 0.6));
        drawHi(renderer, torsoXf(side * 0.168, torsoY + 0.115, 0.008), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.11, 0.10, 0.12, titanium, 1, 0);
        drawHi(renderer, torsoXf(shLocal.x, shLocal.y + 0.022, shLocal.z), oPauldron.yaw, oPauldron.pitch, oPauldron.roll, 0.175, 0.155, 0.175, red, 1, 0);
        drawHi(renderer, torsoXf(side * 0.244, shLocal.y + 0.056, shLocal.z + 0.012), oPTrim.yaw, oPTrim.pitch, oPTrim.roll, 0.128, 0.056, 0.134, goldLit, 1, 0);

        const shoulder = { x: shLocal.x, y: shLocal.y - 0.01, z: shLocal.z };
        const elbow = limbStep(shoulder, armPitch, armSpread, 0.30);
        const wrist = limbStep(elbow, armPitch + elbowBend, armSpread * 0.5, 0.28);
        const palm = limbStep(wrist, armPitch + elbowBend + 0.04, armSpread * 0.25, 0.075);

        const shW = torsoXf(shoulder.x, shoulder.y, shoulder.z);
        const elW = torsoXf(elbow.x, elbow.y, elbow.z);
        const wrW = torsoXf(wrist.x, wrist.y, wrist.z);
        const palmW = torsoXf(palm.x, palm.y, palm.z);

        drawSph(renderer, shW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.115, 0.11, 0.115, titanium, 1, 0);
        drawBoneSeg(renderer, shW, elW, 0.108, 0.104, gold, 1, 0);
        drawPlateOnBone(renderer, shW, elW, torsoRightW, torsoFwdW, 0.028, 0, 0, 0.078, 0.20, 0.046, goldLit, 'hi');
        drawSph(renderer, elW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.102, 0.095, 0.102, titanium, 1, 0);
        drawBoneSeg(renderer, elW, wrW, 0.116, 0.110, red, 1, 0);
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.030, 0, 0, 0.080, 0.20, 0.048, redLit, 'hi');
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0, side * 0.042, 0, 0.024, 0.18, 0.056, goldDeep, 'box');
        drawSph(renderer, wrW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.104, 0.090, 0.104, goldDeep, 1, 0);

        const pOrient = drawBoneSeg(renderer, wrW, palmW, 0.095, 0.070, red, 1, 0);
        drawBox(renderer, palmW, pOrient.yaw, pOrient.pitch, 0, 0.088, 0.075, 0.052, redLit, 1, 0);

        const palmGlow = 0.28 + (firingThis ? 0.72 + fireLift * 1.45 : 0) + (pose.flying ? 0.85 : 0);
        drawCyl(renderer, palmW, pOrient.yaw, pOrient.pitch, 0, 0.056, 0.018, 0.056, LASER_MID, 1, 0.55 + palmGlow * 0.35);
        drawGlow(renderer, palmW, 0.046 + fireLift * 0.032, 0.032, 0.046 + fireLift * 0.032, firingThis || pose.flying ? LASER_CORE : LASER_MID, 0.95, palmGlow);
        if (chargingThis) {
          const vib = chargeLift > 0.7 ? Math.sin(time * 54) * 0.012 : 0;
          const orb = 0.030 + chargeLift * 0.072 + vib;
          const ringR = 0.068 + (1 - chargeLift) * 0.085;
          drawGlow(renderer, palmW, orb, orb, orb, LASER_CORE, 0.98, 2.1 + chargeLift * 2.1);
          renderer.pushGlowCylinder(palmW.x, palmW.y, palmW.z, pOrient.yaw, pOrient.pitch, 0, ringR, 0.012, ringR, LASER_CYAN[0], LASER_CYAN[1], LASER_CYAN[2], 0.36 + chargeLift * 0.48, 2.6);
          renderer.pushGlowSphere(palmW.x, palmW.y, palmW.z, 0.14 + chargeLift * 0.16, 0.016, 0.016, LASER_CYAN[0], LASER_CYAN[1], LASER_CYAN[2], 0.65 * chargeLift, 2.8);
          renderer.pushGlowSphere(palmW.x, palmW.y, palmW.z, 0.016, 0.14 + chargeLift * 0.16, 0.016, LASER_CORE[0], LASER_CORE[1], LASER_CORE[2], 0.62 * chargeLift, 2.8);
        }
        palms.push({ world: palmW, side, pitch: armPitch, firing: blastingThis, charging: chargingThis });
      }
      human.palmWorld = palms.map((p) => ({ side: p.side, x: p.world.x, y: p.world.y, z: p.world.z }));

      // 5. Unified 2008 Mark III Helmet Dome, Chamfered Gold Faceplate & Squint Eyes (No Crown Bump)
      const headPitchDelta = pose.landPose
        ? -0.92 * pose.landAmt
        : (human.roarTimer > 0 ? -0.16 : -torsoPitch * 0.14);
      const oHead = torsoOri(0, headPitchDelta, 0);
      const oHeadDome = torsoOri(0, headPitchDelta - 0.05, 0);
      const oHeadRidge = torsoOri(0, headPitchDelta - 0.08, 0);
      const oHeadBrow = torsoOri(0, headPitchDelta + 0.22, 0);
      const oEar = torsoOri(0, headPitchDelta, Math.PI / 2);
      const headY = torsoY + 0.362 + (human.roarTimer > 0 ? 0.025 : 0);
      drawCyl(renderer, torsoXf(0, torsoY + 0.23, 0.00), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.105, 0.085, 0.105, titanium, 1, 0);
      drawHi(renderer, torsoXf(0, torsoY + 0.265, 0.00), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.135, 0.055, 0.135, goldDeep, 1, 0);

      // Single streamlined crimson dome + subtle flush crown ridge + rotary ear discs
      drawHi(renderer, torsoXf(0, headY + 0.015, -0.020), oHeadDome.yaw, oHeadDome.pitch, oHeadDome.roll, 0.190, 0.222, 0.214, red, 1, 0);
      drawHi(renderer, torsoXf(0, headY + 0.082, -0.028), oHeadRidge.yaw, oHeadRidge.pitch, oHeadRidge.roll, 0.092, 0.036, 0.145, redDeep, 1, 0);
      for (const side of [-1, 1]) {
        drawHi(renderer, torsoXf(side * 0.072, headY + 0.00, 0.015), oHead.yaw, oHead.pitch, oHead.roll, 0.068, 0.145, 0.105, red, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.096, headY + 0.008, 0.0), oEar.yaw, oEar.pitch, oEar.roll, 0.052, 0.026, 0.052, goldDeep, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.102, headY + 0.008, 0.0), oEar.yaw, oEar.pitch, oEar.roll, 0.032, 0.016, 0.032, SILVER, 1, 0.08);
      }

      // Flush Mark III metallic-gold faceplate + recessed upper forehead crest + fierce angled eyes
      drawHi(renderer, torsoXf(0, headY + 0.008, 0.058), oHead.yaw, oHead.pitch, oHead.roll, 0.126, 0.160, 0.082, face, 1, 0);
      drawBox(renderer, torsoXf(0, headY + 0.068, 0.078), oHeadBrow.yaw, oHeadBrow.pitch, oHeadBrow.roll, 0.086, 0.032, 0.034, goldLit, 1, 0);
      for (const side of [-1, 1]) {
        const oCheek = torsoOri(0, headPitchDelta, -side * 0.14);
        const oEye = torsoOri(0, headPitchDelta, -side * 0.18);
        drawBox(renderer, torsoXf(side * 0.050, headY - 0.006, 0.072), oCheek.yaw, oCheek.pitch, oCheek.roll, 0.026, 0.095, 0.042, gold, 1, 0);
        drawBox(renderer, torsoXf(side * 0.031, headY + 0.028, 0.096), oEye.yaw, oEye.pitch, oEye.roll, 0.044, 0.011, 0.014, EYE, 1, 2.6);
      }
      // Mouth vent & Mark III red lower chin guard
      drawBox(renderer, torsoXf(0, headY - 0.036, 0.096), oHead.yaw, oHead.pitch, oHead.roll, 0.036, 0.008, 0.014, DARK, 1, 0);
      drawHi(renderer, torsoXf(0, headY - 0.060, 0.072), oHead.yaw, oHead.pitch, oHead.roll, 0.096, 0.050, 0.072, goldDeep, 1, 0);
      drawBox(renderer, torsoXf(0, headY - 0.074, 0.078), oHead.yaw, oHead.pitch, oHead.roll, 0.068, 0.024, 0.046, red, 1, 0);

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
            power,
            time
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
              power * 0.92,
              time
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
        drawLaserBeam(renderer, origin, b.dx, b.dy, b.dz, b.hitT ?? b.range ?? 40, 0.042, 1, time);
      }
    }
  });
})();
