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
  const LASER_CORE = [1.0, 0.98, 0.84];
  const LASER_MID = [1.0, 0.82, 0.18];
  const LASER_GLOW = [1.0, 0.46, 0.05];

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

  function drawLaserBeam(renderer, origin, dirX, dirY, dirZ, length, radius, power, time = 0, palette = null) {
    if (power <= 0.04 || length <= 0.04) return;
    const cCore = (palette && palette.core) || LASER_CORE;
    const cMid = (palette && palette.mid) || LASER_MID;
    const cGlow = (palette && palette.glow) || LASER_GLOW;
    const b = beamBasis(dirX, dirY, dirZ);
    const tNow = time || 0;
    const shimmer = 1 + 0.09 * Math.sin(tNow * 48) + 0.04 * Math.cos(tNow * 77);
    const mx = origin.x + b.dirX * length * 0.5;
    const my = origin.y + b.dirY * length * 0.5;
    const mz = origin.z + b.dirZ * length * 0.5;
    const outer = radius * (2.65 + power * 0.95) * shimmer;
    const mid = radius * (1.58 + power * 0.50) * shimmer;
    const core = radius * (0.76 + power * 0.25) * shimmer;
    // Opaque self-illuminated white-gold plasma core + axial-compensated yellow/orange outer sheaths so horizontal & vertical shots look equally solid
    const coreLen = Math.max(0.02, length - 0.05);
    renderer.pushCylinder(
      origin.x + b.dirX * (0.05 + coreLen * 0.5),
      origin.y + b.dirY * (0.05 + coreLen * 0.5),
      origin.z + b.dirZ * (0.05 + coreLen * 0.5),
      b.yaw, b.pitch, 0, core * 0.90, coreLen, core * 0.90,
      cCore[0], cCore[1], cCore[2], 1.0, 1.0
    );
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, outer, length, outer, cGlow[0], cGlow[1], cGlow[2], Math.min(0.92, 0.64 + power * 0.18), 3.6);
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, mid, length, mid, cMid[0], cMid[1], cMid[2], Math.min(1.0, 0.92 + power * 0.08), 3.9);
    renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, core, length, core, cCore[0], cCore[1], cCore[2], 1.0, 4.2);

    // Muzzle flash disc + warm yellow-orange optical flare right off the palm
    renderer.pushGlowCylinder(
      origin.x + b.dirX * 0.05, origin.y + b.dirY * 0.05, origin.z + b.dirZ * 0.05,
      b.yaw, b.pitch, 0, core * 3.4, 0.024, core * 3.4, cMid[0], cMid[1], cMid[2], 0.92, 4.0
    );
    drawGlow(renderer, origin, core * 2.5 * shimmer, core * 2.5 * shimmer, core * 2.5 * shimmer, cCore, 1.0, 3.0 + power * 0.5);
    renderer.pushGlowSphere(origin.x, origin.y, origin.z, 0.32 * shimmer, 0.032, 0.032, cMid[0], cMid[1], cMid[2], 0.88, 2.8);

    // 3 rapid yellow-orange plasma concussion shockwave rings zooming down the beam
    for (let k = 0; k < 3; k++) {
      const ph = ((tNow * 6.8 + k * 0.33) % 1);
      const d = 0.08 + ph * Math.max(0.15, length - 0.12);
      const rw = core * (2.65 - ph * 0.85);
      renderer.pushGlowCylinder(
        origin.x + b.dirX * d, origin.y + b.dirY * d, origin.z + b.dirZ * d,
        b.yaw, b.pitch, 0, rw, 0.024, rw, cMid[0], cMid[1], cMid[2], 0.84 * (1 - ph * 0.35), 3.9
      );
    }

    // Impact orange-gold plasma starburst & shock disc
    const endP = { x: origin.x + b.dirX * length, y: origin.y + b.dirY * length, z: origin.z + b.dirZ * length };
    renderer.pushGlowCylinder(endP.x, endP.y, endP.z, b.yaw, b.pitch, 0, core * 3.6 * shimmer, 0.028, core * 3.6 * shimmer, cGlow[0], cGlow[1], cGlow[2], 0.88, 3.8);
    drawGlow(renderer, endP, core * 2.6 * shimmer, core * 2.6 * shimmer, core * 2.6 * shimmer, cCore, 0.98, 3.0 + power * 0.4);
  }

  function drawTaperedBeam(renderer, origin, dirX, dirY, dirZ, length, radius, power, time = 0, palette = null) {
    if (power <= 0.04 || length <= 0.04) return;
    const cCore = (palette && palette.core) || LASER_CORE;
    const cMid = (palette && palette.mid) || LASER_MID;
    const cGlow = (palette && palette.glow) || LASER_GLOW;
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
      renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, r * 2.1, segLen, r * 2.1, cGlow[0], cGlow[1], cGlow[2], 0.44 + fade * 0.24, 3.6);
      renderer.pushGlowCylinder(mx, my, mz, b.yaw, b.pitch, 0, r, segLen, r, cCore[0], cCore[1], cCore[2], 0.88 + fade * 0.12, 3.9);
    }
    if (power > 0.65) {
      for (let m = 0; m < 2; m++) {
        const md = length * (0.24 + m * 0.28);
        const mr = radius * (0.72 - m * 0.18) * flicker;
        renderer.pushGlowSphere(origin.x + b.dirX * md, origin.y + b.dirY * md, origin.z + b.dirZ * md, mr * 1.4, mr * 1.8, mr * 1.4, cMid[0], cMid[1], cMid[2], 0.86, 2.8);
      }
    }
    drawGlow(renderer, origin, radius * 1.8 * flicker, radius * 1.8 * flicker, radius * 1.8 * flicker, cCore, 0.96, 2.7 + power * 0.4);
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

  function drawCapSeg(renderer, aW, bW, radX, radZ, rgb, a, em, overlap = 1.18) {
    const dx = bW.x - aW.x;
    const dy = bW.y - aW.y;
    const dz = bW.z - aW.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.002) return { yaw: 0, pitch: 0 };
    const bYaw = Math.atan2(dx, dz);
    const bPitch = Math.atan2(Math.hypot(dx, dz), dy);
    const fn = typeof renderer.pushCapsule === 'function' ? renderer.pushCapsule.bind(renderer) : renderer.pushCylinder.bind(renderer);
    fn(
      (aW.x + bW.x) * 0.5,
      (aW.y + bW.y) * 0.5,
      (aW.z + bW.z) * 0.5,
      bYaw, bPitch, 0,
      radX, len * overlap, radZ,
      rgb[0], rgb[1], rgb[2], a ?? 1, em ?? 0
    );
    return { yaw: bYaw, pitch: bPitch };
  }

  window.Kaiju3D.HumanRig = {
    tint,
    makeXform,
    localDir,
    poseOf,
    drawBox,
    drawCyl,
    drawSph,
    drawHi,
    drawGlow,
    drawLaserBeam,
    drawTaperedBeam,
    drawBoneSeg,
    drawCapSeg,
    basisYXZ,
    drawPlateOnBone,
    limbStep
  };

  HumanRegistry.register({
    id: 'ironman',
    name: 'Iron Man',
    title: 'Mark III Armor',
    capabilities: {
      canGrab: true,
      canDamageBuildings: true,
      poweredArmor: true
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
        description: 'Step forward and throw armored weight into a heavy punch.',
        cooldown: 0.36,
        energyCost: 3,
        animDuration: 0.36,
        range: 2.0,
        radius: 0.9,
        arcRadians: 1.15,
        damage: 22,
        knock: 8.5,
        buildingDamage: 5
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
      const walkAmt = pose.flying || pose.landPose ? 0 : human.walkIntensity;
      const sprintAmt = pose.sprint;
      const squashAmt = !pose.flying && !pose.landPose && (human.landSquashTimer || 0) > 0
        ? Math.sin(Math.min(1, human.landSquashTimer / 0.22) * Math.PI)
        : 0;
      const airborneJump = !pose.flying && !pose.landPose && !pose.slamDive && ((human.y - (human.groundY || 0)) > 0.18);

      const punch = human.clawTimer > 0
        ? Math.max(0, Math.min(1, 1 - human.clawTimer / (human.clawDuration || 0.36)))
        : 0;
      // 3-phase heavy boxing punch: fast coil (0->0.12), explosive snap (0.12->0.36), heavy follow-through & recovery (0.58->1.0)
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
      // Lead-foot step plants early and holds the wide base through impact & follow-through
      const punchStep = punch <= 0
        ? 0
        : punch < 0.20
          ? Math.sin((punch / 0.20) * Math.PI * 0.5)
          : punch < 0.60
            ? 1
            : 0.5 + 0.5 * Math.cos(((punch - 0.60) / 0.40) * Math.PI);
      const punchSide = human.clawSide || 1;
      const punchHipDrop = punchStep > 0.01 ? (pose.flying ? -0.04 * punchStep : -0.125 * punchStep) : 0;
      const punchHipZ = 0.06 * punchStep;

      const walkCycle = human.walkPhase;
      const walkBob = (-Math.abs(Math.cos(walkCycle)) * 0.042 * (1 + sprintAmt * 0.35) + (1 - Math.abs(Math.cos(walkCycle))) * 0.045 * sprintAmt) * walkAmt;
      const idleBreath = Math.sin(time * 2.2) * 0.009 * (1 - walkAmt) * (pose.flying ? 0.35 : 1);
      const hipRollWalk = -Math.cos(walkCycle) * (0.048 + sprintAmt * 0.025) * walkAmt * (1 - punchStep * 0.75) * (human.activeChest ? 0.45 : 1);
      const bodyPitch = pose.pitch + squashAmt * 0.16;
      const bodyRoll = pose.roll + hipRollWalk + (punch > 0 ? punchSide * (0.04 * punchChamber - 0.08 * punchDrive) : 0);
      const hoverBob = pose.flying ? Math.sin(time * 4.4) * (0.026 * pose.hoverBlend + 0.010) : 0;
      const hipDrop = pose.landPose
        ? -0.46 * pose.landAmt
        : (squashAmt * -0.14 + walkBob * (1 - punchStep) + (pose.flying ? 0.03 * pose.hoverBlend : 0) + punchHipDrop);
      const torsoY = 1.30 + hipDrop + hoverBob + idleBreath * 0.6;
      const pelvisY = 0.98 + hipDrop + hoverBob;
      const punchTorsoLean = !pose.landPose && punch > 0 ? (-0.09 * punchChamber + 0.30 * punchDrive) : 0;
      const sprintTorsoLean = (!pose.landPose && !pose.flying && !human.activeChest && !human.activeBeam) ? sprintAmt * 0.16 * walkAmt : 0;
      const landTorsoPitch = (pose.landPose ? 0.92 * pose.landAmt : squashAmt * 0.18) + punchTorsoLean + sprintTorsoLean;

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

      // 1. Mark III Legs with Biomechanical Gait (STRICT kneeFlex >= 0: knees NEVER bend backwards!)
      const soles = [];
      for (const side of [-1, 1]) {
        const isFrontLandLeg = pose.landPose && side > 0;
        const isBackLandLeg = pose.landPose && side < 0;
        const legPhase = walkCycle + (side > 0 ? 0 : Math.PI);
        const legSin = Math.sin(legPhase);
        const legCos = Math.cos(legPhase);

        // Staggered organic ready stance -> walking stride -> high-knee athletic sprint drive
        const idleThigh = side > 0 ? 0.08 : -0.06;
        const idleFlex = side > 0 ? 0.14 : 0.10;
        const swingDrive = Math.max(0, legSin);
        const rawSprintThigh = legSin * 0.72 + swingDrive * 0.56 - Math.max(0, -legSin) * 0.04 + 0.08 * Math.sin(2 * legPhase);
        const rawWalkThigh = legSin * 0.42 + 0.05 * Math.sin(2 * legPhase);
        const walkThigh = (rawWalkThigh * (1 - sprintAmt) + rawSprintThigh * sprintAmt) * walkAmt + idleThigh * (1 - walkAmt);
        const kneeLiftPhase = Math.max(0, legSin);
        const heelKick = Math.max(0, legCos) * (0.76 + sprintAmt * 0.62);
        const kneeTuck = kneeLiftPhase * (1.14 * sprintAmt);
        const swingFlex = Math.max(heelKick, kneeTuck);
        const swingBlend = Math.min(1, Math.max(Math.max(0, legCos), kneeLiftPhase * sprintAmt));
        const stanceFlex = (0.18 + sprintAmt * 0.06 * Math.max(0, -legCos)) + squashAmt * 0.42;
        const walkFlex = Math.max(0.08, (swingFlex + stanceFlex * (1 - swingBlend)) * walkAmt + idleFlex * (1 - walkAmt) + squashAmt * 0.42);

        let thighPitch = walkThigh;
        let kneeFlex = walkFlex;
        let legSpread = side * (0.025 + walkAmt * 0.01);

        if (isFrontLandLeg) {
          thighPitch = 1.62 * pose.landAmt;
          kneeFlex = 1.58 * pose.landAmt;
          legSpread = side * 0.15;
        } else if (isBackLandLeg) {
          thighPitch = -0.26 * pose.landAmt;
          kneeFlex = 1.30 * pose.landAmt;
          legSpread = side * 0.11;
        } else if (pose.slamDive) {
          thighPitch = -0.06;
          kneeFlex = 0.22;
        } else if (airborneJump) {
          // Natural athletic jump/fall tuck (front knee driven forward, trailing leg flexing behind)
          thighPitch = side > 0 ? 0.54 : -0.22;
          kneeFlex = side > 0 ? 1.05 : 0.42;
          legSpread = side * 0.05;
        } else if (human.activeChest) {
          // Stationary: wide Unibeam bracing stance; walking: full alternating leg stride
          const braceBlend = Math.max(0, 1 - walkAmt * 2.5);
          const braceThigh = side > 0 ? 0.20 : -0.14;
          const braceFlex = 0.26;
          thighPitch = walkThigh + (braceThigh - walkThigh) * braceBlend;
          kneeFlex = walkFlex + (braceFlex - walkFlex) * braceBlend;
          legSpread = side * (0.03 + 0.13 * braceBlend);
        } else if (pose.flying) {
          const hb = pose.hoverBlend;
          thighPitch = -0.04 + hb * (side > 0 ? 0.18 : -0.06);
          kneeFlex = 0.06 + hb * (side > 0 ? 0.42 : 0.14);
          legSpread = side * (0.04 + hb * 0.08);
        }

        // Weighted boxing lunge: opposite foot steps forward & plants while back leg drives off the ground
        if (punchStep > 0.01 && !pose.landPose && !pose.slamDive && !human.activeChest) {
          const isLeadFoot = side === -punchSide;
          const targetThigh = isLeadFoot ? 0.72 : -0.44;
          const targetFlex = isLeadFoot ? 0.90 : 0.22;
          const targetSpread = side * (isLeadFoot ? 0.13 : 0.09);
          thighPitch = thighPitch + (targetThigh - thighPitch) * punchStep;
          kneeFlex = kneeFlex + (targetFlex - kneeFlex) * punchStep;
          legSpread = legSpread + (targetSpread - legSpread) * punchStep;
        }

        // Human knee anatomy invariant: shinPitch = thighPitch - kneeFlex (ALWAYS bends backward, never forward!)
        const shinPitch = thighPitch - Math.max(0.02, kneeFlex);
        const ankleFlexPitch = pose.landPose
          ? bodyPitch
          : bodyPitch + Math.max(-0.35, Math.min(0.45, (shinPitch - bodyPitch) * 0.45));

        const hip = { x: side * 0.105, y: pelvisY - 0.01, z: punchHipZ };
        const knee = limbStep(hip, thighPitch, legSpread, 0.44);
        const ankle = limbStep(knee, shinPitch, legSpread * 0.35, 0.43);
        const boot = limbStep(ankle, ankleFlexPitch - bodyPitch, 0, 0.052);

        const hipW = xf(hip.x, hip.y, hip.z);
        const kneeW = xf(knee.x, knee.y, knee.z);
        const ankleW = xf(ankle.x, ankle.y, ankle.z);
        const bootW = xf(boot.x, boot.y, boot.z + 0.065);

        // Dark titanium hip ball sockets + muscular quad-tapered Mark III gold thigh greaves + outer crimson stripe
        drawSph(renderer, hipW, yaw, bodyPitch, bodyRoll, 0.148, 0.142, 0.148, titanium, 1, 0);
        drawBoneSeg(renderer, hipW, kneeW, 0.156, 0.148, gold, 1, 0);
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.042, 0, 0.01, 0.114, 0.30, 0.062, goldLit, 'hi');
        drawPlateOnBone(renderer, hipW, kneeW, bodyRightW, bodyFwdW, 0.012, side * 0.058, 0.01, 0.026, 0.27, 0.082, redDeep, 'box');

        // Sculpted titanium knee hinge + multi-plate Mark III overlapping crimson-gold knee guard
        drawSph(renderer, kneeW, yaw, bodyPitch, bodyRoll, 0.128, 0.122, 0.128, titanium, 1, 0);
        const kneeBias = { x: kneeW.x, y: kneeW.y + 0.08, z: kneeW.z };
        drawPlateOnBone(renderer, kneeBias, { x: kneeW.x, y: kneeW.y - 0.08, z: kneeW.z }, bodyRightW, bodyFwdW, 0.052, 0, 0.01, 0.110, 0.124, 0.066, redLit, 'hi', 0, (thighPitch + shinPitch) * -0.42);
        drawPlateOnBone(renderer, kneeBias, { x: kneeW.x, y: kneeW.y - 0.08, z: kneeW.z }, bodyRightW, bodyFwdW, 0.060, 0, 0.032, 0.068, 0.045, 0.032, goldLit, 'box', 0, (thighPitch + shinPitch) * -0.42);

        // Tapered Mark III crimson shin armor + gold calf ribs + hinged air-brakes
        drawBoneSeg(renderer, kneeW, ankleW, 0.138, 0.132, red, 1, 0);
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, 0.040, 0, 0.01, 0.098, 0.31, 0.058, redLit, 'hi');
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, 0.008, side * 0.052, 0, 0.024, 0.25, 0.068, gold, 'box');

        const calfFlapAngle = 0.06 + pose.flapOpen * 0.56;
        drawPlateOnBone(renderer, kneeW, ankleW, bodyRightW, bodyFwdW, -0.058 - pose.flapOpen * 0.030, 0, -0.01, 0.076, 0.18, 0.022, redDeep, 'box', 0, -calfFlapAngle);

        // Silver-titanium ankle ring + segmented Mark III sabaton boot + thruster nozzle
        drawSph(renderer, ankleW, yaw, ankleFlexPitch, bodyRoll, 0.116, 0.100, 0.116, titanium, 1, 0);
        drawHi(renderer, bootW, yaw, ankleFlexPitch, bodyRoll, 0.150, 0.098, 0.268, red, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.036, boot.z + 0.025), yaw, ankleFlexPitch, bodyRoll, 0.122, 0.042, 0.155, gold, 1, 0);
        drawBox(renderer, xf(boot.x, boot.y + 0.012, boot.z + 0.134), yaw, ankleFlexPitch, bodyRoll, 0.108, 0.046, 0.068, redLit, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.040, boot.z), yaw, ankleFlexPitch + Math.PI, bodyRoll, 0.102, 0.026, 0.102, DARK, 1, 0);
        drawCyl(renderer, xf(boot.x, boot.y - 0.050, boot.z), yaw, ankleFlexPitch + Math.PI, bodyRoll, 0.058, 0.016, 0.058, pose.flying ? LASER_MID : SILVER, 1, pose.flying ? 1.25 : 0.08);
        soles.push(xf(boot.x, boot.y - 0.058, boot.z));
      }

      // 2. Movie-Accurate 2008 Mark III V-Taper Pelvis, Upward-Swept Gold Abs & Chiseled Beveled Chest
      drawHi(renderer, torsoXf(0, pelvisY + 0.012, 0.008), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.270, 0.145, 0.190, redDeep, 1, 0);
      drawBox(renderer, torsoXf(0, pelvisY + 0.020, 0.096), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.108, 0.086, 0.044, redLit, 1, 0);
      drawBox(renderer, torsoXf(0, pelvisY + 0.050, 0.098), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.130, 0.028, 0.040, gold, 1, 0);
      for (const side of [-1, 1]) {
        const oHip = torsoOri(0, 0, side * 0.16);
        drawBox(renderer, torsoXf(side * 0.118, pelvisY + 0.015, 0.028), oHip.yaw, oHip.pitch, oHip.roll, 0.082, 0.112, 0.125, gold, 1, 0);
      }

      // Tapered athletic torso core + UPWARD-sweeping V-taper gold obliques (\ /) & segmented crimson abs
      drawHi(renderer, torsoXf(0, pelvisY + 0.15, 0.005), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.285, 0.225, 0.190, redDeep, 1, 0);
      for (const side of [-1, 1]) {
        drawBox(renderer, torsoXf(side * 0.130, pelvisY + 0.145, 0.012), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.062, 0.165, 0.110, titanium, 1, 0);
      }
      for (let i = 0; i < 4; i++) {
        const ay = pelvisY + 0.092 + i * 0.042;
        const w = 0.096 + i * 0.013;
        for (const side of [-1, 1]) {
          // +side * 0.22 lifts outer oblique upward cleanly into the ribcage!
          const oAb = torsoOri(0, 0, side * 0.22);
          drawBox(
            renderer,
            torsoXf(side * (0.068 + i * 0.004), ay + 0.008, 0.082),
            oAb.yaw, oAb.pitch, oAb.roll,
            w, 0.028, 0.050, i % 2 === 0 ? gold : goldLit, 1, 0
          );
        }
        drawBox(renderer, torsoXf(0, ay - 0.004, 0.095), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.064, 0.026, 0.044, red, 1, 0);
      }

      // Chiseled Mark III Pectoral Armor, Muscular Trap Yoke & Slim Tucked Gold Collar Trim (NO protruding boxy blocks!)
      drawHi(renderer, torsoXf(0, torsoY + 0.032, 0.008), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.445, 0.325, 0.245, red, 1, 0);
      for (const side of [-1, 1]) {
        const oPec = torsoOri(side * 0.08, -0.06, side * 0.10);
        const oClav = torsoOri(side * 0.12, 0.12, side * 0.26);
        const oTrap = torsoOri(0, -0.18, side * 0.22);
        const oRib = torsoOri(0, 0, side * 0.12);
        // Flat beveled crimson pectoral armor framing sternum (replacing spherical bumps!)
        drawBox(renderer, torsoXf(side * 0.110, torsoY + 0.058, 0.096), oPec.yaw, oPec.pitch, oPec.roll, 0.172, 0.132, 0.066, redLit, 1, 0);
        drawBox(renderer, torsoXf(side * 0.105, torsoY + 0.128, 0.072), oTrap.yaw, oTrap.pitch, oTrap.roll, 0.145, 0.058, 0.085, red, 1, 0);
        // Slim swept gold collarbone accent hugging trap edge cleanly
        drawBox(renderer, torsoXf(side * 0.108, torsoY + 0.156, 0.058), oClav.yaw, oClav.pitch, oClav.roll, 0.112, 0.022, 0.056, goldLit, 1, 0);
        // Side lat gold rib plates
        drawBox(renderer, torsoXf(side * 0.176, torsoY + 0.008, 0.050), oRib.yaw, oRib.pitch, oRib.roll, 0.048, 0.165, 0.092, gold, 1, 0);
      }
      // Sternum solar-plexus dark-gold armor bridge
      drawBox(renderer, torsoXf(0, torsoY - 0.105, 0.112), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.155, 0.052, 0.036, goldDeep, 1, 0);

      // Detailed 2008 Mark III Circular Arc Reactor Housing (Recessed bezel + brushed silver + luminous blue-white core)
      const reactor = torsoXf(0, torsoY + 0.052, 0.134);
      human.chestWorld = { x: reactor.x, y: reactor.y, z: reactor.z };
      const reactorBoost = charge * 1.65 + (human.activeChest ? 1.55 : 0) + (pose.flying ? 0.35 : 0);
      const oReact = torsoOri(0, Math.PI / 2, 0);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.134, 0.022, 0.134, titanium, 1, 0.08);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.114, 0.026, 0.114, SILVER, 1, 0.22);
      drawCyl(renderer, reactor, oReact.yaw, oReact.pitch, oReact.roll, 0.090, 0.032, 0.090, CORE, 1, 0.72 + reactorBoost * 0.35);
      drawGlow(renderer, reactor, 0.068, 0.068, 0.040, CORE, 1, 1.9 + reactorBoost);

      // 3. Articulated 2008 Mark III Spine & 4 Deployable Flight Control Spoilers
      drawHi(renderer, torsoXf(0, torsoY + 0.02, -0.112), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.34, 0.29, 0.115, redDeep, 1, 0);
      drawBox(renderer, torsoXf(0, torsoY + 0.04, -0.152), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.11, 0.24, 0.042, titanium, 1, 0);
      for (const side of [-1, 1]) {
        const diffBank = Math.max(0, side * bodyRoll * 0.9);
        const flap = Math.min(1.05, pose.flapOpen + diffBank);
        const fUp = torsoXf(side * 0.11, torsoY + 0.12 + flap * 0.045, -0.146 - flap * 0.065);
        drawBox(renderer, torsoXf(side * 0.105, torsoY + 0.10, -0.142), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.08, 0.11, 0.03, titanium, 1, 0.06);
        if (flap > 0.18) {
          drawGlow(renderer, torsoXf(side * 0.105, torsoY + 0.10, -0.154), 0.024, 0.038, 0.024, CORE, 0.65 * flap, 1.2 * flap);
        }
        const oFlapUp = torsoOri(-side * (0.14 + flap * 0.22), -(0.18 + flap * 0.72), -side * 0.15);
        drawBox(renderer, fUp, oFlapUp.yaw, oFlapUp.pitch, oFlapUp.roll, 0.132, 0.172, 0.022, red, 1, 0);
        const fLow = torsoXf(side * 0.092, torsoY - 0.06 + flap * 0.025, -0.140 - flap * 0.048);
        const oFlapLow = torsoOri(-side * (0.10 + flap * 0.18), -(0.14 + flap * 0.62), -side * 0.12);
        drawBox(renderer, fLow, oFlapLow.yaw, oFlapLow.pitch, oFlapLow.roll, 0.102, 0.132, 0.020, goldDeep, 1, 0);
      }

      // 4. Wrap-Around Mark III Shoulder Pauldrons & Organic Counter-Swinging Arms + Missile Gauntlets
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

        // Organic opposed walk arm swing -> driving sprinter arm pump matching high knee lift
        const armSin = Math.sin(walkCycle + (side > 0 ? Math.PI : 0));
        const walkArmPitch = (0.06 + idleBreath * 1.4) * (1 - walkAmt) + (armSin * (0.46 + sprintAmt * 0.48) + 0.08 + sprintAmt * 0.22) * walkAmt;
        const walkElbow = (0.24 + (1 - armSin) * 0.12 * walkAmt) + (Math.max(0, armSin) * (0.28 + sprintAmt * 0.56) + sprintAmt * 0.52) * walkAmt;

        let armPitch = walkArmPitch;
        let armSpread = side * (0.085 + sprintAmt * 0.04);
        let elbowBend = walkElbow;
        if (pose.landPose) {
          if (side > 0) {
            armPitch = (0.92 + 0.18) * pose.landAmt;
            armSpread = side * 0.10;
            elbowBend = 0.04;
          } else {
            armPitch = -0.68 * pose.landAmt;
            armSpread = side * 0.48 * pose.landAmt;
            elbowBend = 0.34;
          }
        } else if (pose.slamDive) {
          armPitch = 1.14;
          armSpread = side * 0.18;
          elbowBend = 0.12;
        } else if (isGrabHoldArm) {
          armPitch = 2.12 + Math.sin(time * 3.2) * 0.03;
          armSpread = side * 0.16;
          elbowBend = 0.06;
        } else if (isThrowHeldArm) {
          const tp = Math.max(0, Math.min(1, 1 - human.clawTimer / (human.clawDuration || 0.34)));
          const ease = Math.sin((tp < 0.45 ? tp / 0.45 : 1 - (tp - 0.45) / 0.55) * Math.PI * 0.5);
          armPitch = 2.12 * (1 - ease) + 1.05 * ease;
          armSpread = side * (0.16 * (1 - ease) + 0.06 * ease);
          elbowBend = 0.06;
        } else if (isPunchArm) {
          const coilW = 1 - punchDrive;
          const pArmPitch = 0.22 * coilW + 1.76 * punchDrive;
          const pArmSpread = side * (0.16 * coilW - 0.14 * punchDrive);
          const pElbow = 1.48 * coilW + 0.04 * punchDrive;
          armPitch = walkArmPitch + (pArmPitch - walkArmPitch) * punchEnv;
          armSpread = armSpread + (pArmSpread - armSpread) * punchEnv;
          elbowBend = walkElbow + (pElbow - walkElbow) * punchEnv;
        } else if (isGuardArm) {
          const coilW = 1 - punchDrive;
          const gPitch = 0.52 * coilW + 0.10 * punchDrive;
          const gSpread = side * (0.14 + 0.15 * punchDrive);
          const gElbow = 0.96 * coilW + 1.18 * punchDrive;
          armPitch = walkArmPitch + (gPitch - walkArmPitch) * punchEnv;
          armSpread = armSpread + (gSpread - armSpread) * punchEnv;
          elbowBend = walkElbow + (gElbow - walkElbow) * punchEnv;
        } else if (firingThis) {
          const recoil = blastingThis ? Math.sin(time * 28) * 0.015 - 0.04 : 0.04 * fireLift;
          armPitch = 1.54 + aimPitchOffset + recoil;
          armSpread = side * 0.05;
          elbowBend = blastingThis ? 0.03 : 0.12;
        } else if (smoothRecover > 0.02) {
          armPitch = walkArmPitch + (1.44 + aimPitchOffset - walkArmPitch) * smoothRecover;
          elbowBend = walkElbow * (1 - smoothRecover);
          armSpread = side * 0.07;
        } else if (chargeSide !== 0 && chargeSide !== side && (human.activeBeam || recoverFrac > 0.05)) {
          armPitch = 0.28;
          armSpread = side * 0.22;
          elbowBend = 0.72;
        } else if (human.activeChest) {
          armPitch = -0.24;
          armSpread = side * 0.44;
          elbowBend = 0.42;
        } else if (airborneJump) {
          armPitch = side > 0 ? -0.24 : 0.48;
          armSpread = side * 0.26;
          elbowBend = side > 0 ? 0.45 : 0.62;
        } else if (pose.flying) {
          const hb = pose.hoverBlend;
          armPitch = -0.18 * (1 - hb) + 0.10 * hb;
          armSpread = side * (0.09 + hb * 0.32 + Math.abs(bodyRoll) * 0.14);
          elbowBend = 0.06 + hb * 0.22;
        }

        // Seamless domed wrap-around shoulder pauldron aligned cleanly to humerus angle
        const shRaise = Math.max(-0.15, Math.min(0.68, armPitch * 0.32));
        const shLocal = { x: side * 0.236, y: torsoY + 0.114, z: 0.006 };
        const oPauldron = torsoOri(0, shRaise, side * (0.08 + Math.max(0, shRaise) * 0.25));
        const oPTrim = torsoOri(0, shRaise, side * (0.20 + Math.max(0, shRaise) * 0.35));
        drawHi(renderer, torsoXf(side * 0.172, torsoY + 0.114, 0.008), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.112, 0.102, 0.118, titanium, 1, 0);
        drawHi(renderer, torsoXf(shLocal.x, shLocal.y + 0.014, shLocal.z), oPauldron.yaw, oPauldron.pitch, oPauldron.roll, 0.172, 0.148, 0.170, red, 1, 0);
        drawHi(renderer, torsoXf(side * 0.240, shLocal.y + 0.044, shLocal.z + 0.010), oPTrim.yaw, oPTrim.pitch, oPTrim.roll, 0.122, 0.042, 0.130, goldLit, 1, 0);

        const shoulder = { x: shLocal.x, y: shLocal.y - 0.012, z: shLocal.z };
        const elbow = limbStep(shoulder, armPitch, armSpread, 0.29);
        const wrist = limbStep(elbow, armPitch + elbowBend, armSpread * 0.45, 0.28);
        const palm = limbStep(wrist, armPitch + elbowBend + 0.04, armSpread * 0.20, 0.078);

        const shW = torsoXf(shoulder.x, shoulder.y, shoulder.z);
        const elW = torsoXf(elbow.x, elbow.y, elbow.z);
        const wrW = torsoXf(wrist.x, wrist.y, wrist.z);
        const palmW = torsoXf(palm.x, palm.y, palm.z);

        drawSph(renderer, shW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.115, 0.11, 0.115, titanium, 1, 0);
        drawBoneSeg(renderer, shW, elW, 0.110, 0.106, gold, 1, 0);
        drawPlateOnBone(renderer, shW, elW, torsoRightW, torsoFwdW, 0.028, 0, 0, 0.080, 0.20, 0.046, goldLit, 'hi');
        drawSph(renderer, elW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.104, 0.096, 0.104, titanium, 1, 0);
        drawBoneSeg(renderer, elW, wrW, 0.118, 0.112, red, 1, 0);
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.032, 0, 0, 0.084, 0.21, 0.046, redLit, 'hi');
        // Mark III forearm micro-missile dorsal hatch + gold outer gauntlet blade
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0.040, 0, 0.02, 0.044, 0.12, 0.018, titanium, 'box');
        drawPlateOnBone(renderer, elW, wrW, torsoRightW, torsoFwdW, 0, side * 0.044, 0, 0.024, 0.18, 0.056, goldDeep, 'box');
        drawSph(renderer, wrW, oTorso.yaw, oTorso.pitch, oTorso.roll, 0.102, 0.088, 0.102, SILVER, 1, 0.06);

        const pOrient = drawBoneSeg(renderer, wrW, palmW, 0.094, 0.068, red, 1, 0);
        drawBox(renderer, palmW, pOrient.yaw, pOrient.pitch, 0, 0.090, 0.076, 0.052, redLit, 1, 0);

        const palmGlow = 0.28 + (firingThis ? 0.72 + fireLift * 1.45 : 0) + (pose.flying ? 0.85 : 0);
        drawCyl(renderer, palmW, pOrient.yaw, pOrient.pitch, 0, 0.056, 0.018, 0.056, LASER_MID, 1, 0.55 + palmGlow * 0.35);
        drawGlow(renderer, palmW, 0.046 + fireLift * 0.032, 0.032, 0.046 + fireLift * 0.032, firingThis || pose.flying ? LASER_CORE : LASER_MID, 0.95, palmGlow);
        if (chargingThis) {
          const vib = chargeLift > 0.7 ? Math.sin(time * 54) * 0.012 : 0;
          const orb = 0.030 + chargeLift * 0.072 + vib;
          const ringR = 0.068 + (1 - chargeLift) * 0.085;
          drawGlow(renderer, palmW, orb, orb, orb, LASER_CORE, 1.0, 2.4 + chargeLift * 2.1);
          renderer.pushGlowCylinder(palmW.x, palmW.y, palmW.z, pOrient.yaw, pOrient.pitch, 0, ringR, 0.014, ringR, LASER_MID[0], LASER_MID[1], LASER_MID[2], 0.64 + chargeLift * 0.34, 2.8);
          renderer.pushGlowSphere(palmW.x, palmW.y, palmW.z, 0.14 + chargeLift * 0.16, 0.018, 0.018, LASER_MID[0], LASER_MID[1], LASER_MID[2], 0.85 * chargeLift, 2.9);
          renderer.pushGlowSphere(palmW.x, palmW.y, palmW.z, 0.018, 0.14 + chargeLift * 0.16, 0.018, LASER_CORE[0], LASER_CORE[1], LASER_CORE[2], 0.85 * chargeLift, 2.9);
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

      // 5. Sleek 2008 Mark III Helmet: Horizon-Compensated Gaze, Fierce \ / Eye Slits & Sculpted Cowl
      const torsoPitchWorld = oTorso.pitch;
      const climbLook = pose.flying ? (-Math.min(0.26, Math.max(0, (human.vy || 0) / 14) * 0.26) + Math.min(0.20, Math.max(0, -(human.vy || 0) / 14) * 0.20)) : 0;
      const idleScan = (1 - walkAmt) * !pose.flying * !human.activeBeam * !human.activeChest ? Math.sin(time * 0.85) * 0.045 : 0;
      const punchHeadYaw = punch > 0 ? -torsoTwist * 0.55 : 0;
      const headYawDelta = idleScan * (1 - punchEnv) + punchHeadYaw;
      const headPitchDelta = pose.landPose
        ? -0.92 * pose.landAmt
        : (human.roarTimer > 0 ? -0.18 : (pose.flying ? -torsoPitchWorld * 0.68 + climbLook : -Math.max(0, torsoPitchWorld) * 0.25)) - punchTorsoLean * 0.72;
      const oHead = torsoOri(headYawDelta, headPitchDelta, 0);
      const oHeadDome = torsoOri(headYawDelta, headPitchDelta - 0.06, 0);
      const oHeadRidge = torsoOri(headYawDelta, headPitchDelta - 0.09, 0);
      const oHeadBrowPeak = torsoOri(headYawDelta, headPitchDelta + 0.18, 0);
      const oEar = torsoOri(headYawDelta, headPitchDelta, Math.PI / 2);
      const headY = torsoY + 0.362 + (human.roarTimer > 0 ? 0.025 : 0);

      // Titanium neck rings + crimson collar gorget
      drawCyl(renderer, torsoXf(0, torsoY + 0.228, 0.00), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.104, 0.088, 0.104, titanium, 1, 0);
      drawHi(renderer, torsoXf(0, torsoY + 0.258, 0.00), oTorso.yaw, oTorso.pitch, oTorso.roll, 0.132, 0.048, 0.132, goldDeep, 1, 0);

      // Oval sculpted fighter-pilot Mark III helmet dome + crimson cheek cowls + rotary ear hinges
      drawHi(renderer, torsoXf(0, headY + 0.015, -0.024), oHeadDome.yaw, oHeadDome.pitch, oHeadDome.roll, 0.178, 0.214, 0.222, red, 1, 0);
      drawHi(renderer, torsoXf(0, headY + 0.080, -0.028), oHeadRidge.yaw, oHeadRidge.pitch, oHeadRidge.roll, 0.088, 0.032, 0.150, redDeep, 1, 0);
      // Iconic crimson brow widow's-peak notch coming down toward nose bridge
      drawBox(renderer, torsoXf(0, headY + 0.060, 0.072), oHeadBrowPeak.yaw, oHeadBrowPeak.pitch, oHeadBrowPeak.roll, 0.042, 0.036, 0.042, red, 1, 0);
      for (const side of [-1, 1]) {
        drawHi(renderer, torsoXf(side * 0.068, headY - 0.004, 0.016), oHead.yaw, oHead.pitch, oHead.roll, 0.062, 0.140, 0.108, red, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.090, headY + 0.006, -0.004), oEar.yaw, oEar.pitch, oEar.roll, 0.050, 0.024, 0.050, goldDeep, 1, 0);
        drawCyl(renderer, torsoXf(side * 0.096, headY + 0.006, -0.004), oEar.yaw, oEar.pitch, oEar.roll, 0.030, 0.014, 0.030, SILVER, 1, 0.10);
      }

      // Tapered metallic-gold faceplate + fierce V-scowl (\ /) brow overhangs + narrow luminous eyes
      drawHi(renderer, torsoXf(0, headY + 0.004, 0.058), oHead.yaw, oHead.pitch, oHead.roll, 0.118, 0.156, 0.082, face, 1, 0);
      for (const side of [-1, 1]) {
        // POSITIVE +side * angle tilts OUTER corners UP and INNER nose corners DOWN -> fierce \ / Iron Man eyes!
        const oCheek = torsoOri(headYawDelta, headPitchDelta, side * 0.14);
        const oBrow = torsoOri(headYawDelta, headPitchDelta + 0.14, side * 0.21);
        const oEye = torsoOri(headYawDelta, headPitchDelta, side * 0.20);
        drawBox(renderer, torsoXf(side * 0.046, headY - 0.008, 0.068), oCheek.yaw, oCheek.pitch, oCheek.roll, 0.024, 0.092, 0.044, gold, 1, 0);
        // Dark orbital recess & gold brow plate casting menacing shadow right over each eye slit
        drawBox(renderer, torsoXf(side * 0.032, headY + 0.038, 0.091), oBrow.yaw, oBrow.pitch, oBrow.roll, 0.048, 0.012, 0.020, DARK, 1, 0);
        drawBox(renderer, torsoXf(side * 0.032, headY + 0.048, 0.089), oBrow.yaw, oBrow.pitch, oBrow.roll, 0.048, 0.016, 0.026, goldLit, 1, 0);
        // Sharp predatory glowing Mark III eye slits (\ /)
        drawBox(renderer, torsoXf(side * 0.030, headY + 0.028, 0.094), oEye.yaw, oEye.pitch, oEye.roll, 0.044, 0.008, 0.016, EYE, 1, 2.8);
      }
      // Sculpted nose bridge ridge + crisp mouth slit + crimson jaw/chin plate
      drawBox(renderer, torsoXf(0, headY + 0.012, 0.092), oHead.yaw, oHead.pitch, oHead.roll, 0.014, 0.034, 0.016, goldLit, 1, 0);
      drawBox(renderer, torsoXf(0, headY - 0.036, 0.092), oHead.yaw, oHead.pitch, oHead.roll, 0.034, 0.007, 0.014, DARK, 1, 0);
      drawHi(renderer, torsoXf(0, headY - 0.058, 0.068), oHead.yaw, oHead.pitch, oHead.roll, 0.090, 0.048, 0.070, goldDeep, 1, 0);
      drawBox(renderer, torsoXf(0, headY - 0.072, 0.074), oHead.yaw, oHead.pitch, oHead.roll, 0.062, 0.024, 0.046, red, 1, 0);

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
        drawLaserBeam(renderer, origin, b.dx, b.dy, b.dz, b.hitT ?? b.range ?? 40, 0.095, 1, time);
      }
    }
  });
})();
