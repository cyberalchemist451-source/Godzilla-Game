window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const HumanRegistry = window.Kaiju3D.HumanRegistry;
  const Rig = window.Kaiju3D.HumanRig;

  const SKIN = [0.78, 0.57, 0.45];
  const SKIN_LIT = [0.84, 0.64, 0.52];
  const SKIN_BRUISE = [0.64, 0.41, 0.34];
  const HAIR = [0.16, 0.10, 0.07];
  const HAIR_LIT = [0.24, 0.16, 0.11];
  const SHIRT = [0.17, 0.38, 0.68];
  const SHIRT_DARK = [0.11, 0.25, 0.48];
  const SHIRT_TORN = [0.22, 0.46, 0.77];
  const PANTS = [0.24, 0.18, 0.14];
  const PANTS_DARK = [0.16, 0.12, 0.09];
  const BOOT = [0.11, 0.08, 0.06];
  const HARNESS = [0.26, 0.15, 0.08];
  const BRASS = [0.74, 0.58, 0.24];
  const STEEL = [0.58, 0.62, 0.67];
  const STEEL_DARK = [0.28, 0.31, 0.35];
  const GUNMETAL = [0.17, 0.18, 0.20];
  const WOOD = [0.36, 0.19, 0.09];
  const SAW_RED = [0.78, 0.12, 0.10];
  const SAW_DARK = [0.46, 0.07, 0.06];
  const SHEATH = [0.29, 0.24, 0.16];
  const BOOK_FLESH = [0.44, 0.30, 0.21];
  const BOOK_PAGE = [0.82, 0.76, 0.60];
  const BLOOD = [0.48, 0.06, 0.06];

  function drawShotgunProp(renderer, gripPos, dir, upDir, sideDir, cockAmt = 0) {
    const orient = Rig.basisYXZ(sideDir, upDir, dir);
    const p = (f, u, s) => ({
      x: gripPos.x + dir.x * f + upDir.x * u + sideDir.x * s,
      y: gripPos.y + dir.y * f + upDir.y * u + sideDir.y * s,
      z: gripPos.z + dir.z * f + upDir.z * u + sideDir.z * s
    });
    // Sawed-off walnut stock / pistol grip
    Rig.drawBox(renderer, p(-0.06, -0.025, 0), orient.yaw, orient.pitch, orient.roll, 0.044, 0.058, 0.17, WOOD);
    // Steel receiver & break hinge
    Rig.drawBox(renderer, p(0.08, 0.008, 0), orient.yaw, orient.pitch, orient.roll, 0.048, 0.056, 0.16, STEEL_DARK);
    // Twin side-by-side 12-gauge barrels (angled slightly during R cock/break)
    const brk = cockAmt * 0.28;
    const bDir = {
      x: dir.x * Math.cos(brk) - upDir.x * Math.sin(brk),
      y: dir.y * Math.cos(brk) - upDir.y * Math.sin(brk),
      z: dir.z * Math.cos(brk) - upDir.z * Math.sin(brk)
    };
    const bUp = {
      x: upDir.x * Math.cos(brk) + dir.x * Math.sin(brk),
      y: upDir.y * Math.cos(brk) + dir.y * Math.sin(brk),
      z: upDir.z * Math.cos(brk) + dir.z * Math.sin(brk)
    };
    const bOri = Rig.basisYXZ(sideDir, bUp, bDir);
    const bBase = p(0.14, 0.018, 0);
    const bp = (f, u, s) => ({
      x: bBase.x + bDir.x * f + bUp.x * u + sideDir.x * s,
      y: bBase.y + bDir.y * f + bUp.y * u + sideDir.y * s,
      z: bBase.z + bDir.z * f + bUp.z * u + sideDir.z * s
    });
    Rig.drawCyl(renderer, bp(0.24, 0.006, -0.014), bOri.yaw, bOri.pitch + Math.PI * 0.5, bOri.roll, 0.014, 0.50, 0.014, GUNMETAL);
    Rig.drawCyl(renderer, bp(0.24, 0.006, 0.014), bOri.yaw, bOri.pitch + Math.PI * 0.5, bOri.roll, 0.014, 0.50, 0.014, GUNMETAL);
    // Walnut forend under barrels
    Rig.drawBox(renderer, bp(0.15, -0.016, 0), bOri.yaw, bOri.pitch, bOri.roll, 0.046, 0.032, 0.22, WOOD);
  }

  function drawChainsawProp(renderer, mountPos, dir, upDir, sideDir, spinning = 0, covered = false, time = 0) {
    const orient = Rig.basisYXZ(sideDir, upDir, dir);
    const p = (f, u, s) => ({
      x: mountPos.x + dir.x * f + upDir.x * u + sideDir.x * s,
      y: mountPos.y + dir.y * f + upDir.y * u + sideDir.y * s,
      z: mountPos.z + dir.z * f + upDir.z * u + sideDir.z * s
    });
    // Steel wrist-socket cuff attaching chainsaw in place of Ash's right hand
    Rig.drawCyl(renderer, p(-0.04, 0, 0), orient.yaw, orient.pitch + Math.PI * 0.5, orient.roll, 0.048, 0.11, 0.048, STEEL_DARK);
    // Red Homelite XL-12 body
    Rig.drawBox(renderer, p(0.11, 0.01, 0), orient.yaw, orient.pitch, orient.roll, 0.16, 0.145, 0.24, SAW_RED);
    Rig.drawBox(renderer, p(0.12, 0.085, 0), orient.yaw, orient.pitch, orient.roll, 0.13, 0.032, 0.17, SAW_DARK);
    // Exhaust grate & pull-cord starter housing
    Rig.drawBox(renderer, p(0.11, 0.01, 0.086), orient.yaw, orient.pitch, orient.roll, 0.02, 0.10, 0.13, GUNMETAL);
    Rig.drawBox(renderer, p(0.06, 0.12, 0), orient.yaw, orient.pitch, orient.roll, 0.14, 0.024, 0.024, STEEL_DARK);
    if (covered) {
      // Protective canvas/leather blade cover strapped onto his back (blade down)
      Rig.drawBox(renderer, p(0.42, 0.005, 0), orient.yaw, orient.pitch, orient.roll, 0.036, 0.115, 0.44, SHEATH);
      Rig.drawBox(renderer, p(0.31, 0.005, 0), orient.yaw, orient.pitch, orient.roll, 0.044, 0.124, 0.036, HARNESS);
    } else {
      // Exposed blade bar + serrated chain teeth
      Rig.drawBox(renderer, p(0.44, 0.005, 0), orient.yaw, orient.pitch, orient.roll, 0.016, 0.095, 0.48, STEEL_DARK);
      Rig.drawSph(renderer, p(0.68, 0.005, 0), orient.yaw, orient.pitch, orient.roll, 0.016, 0.052, 0.048, STEEL_DARK);
      const jitter = spinning > 0.1 ? Math.sin(time * 88) * 0.016 : 0;
      const chainCol = spinning > 0.2 ? [0.85, 0.88, 0.92] : STEEL;
      Rig.drawBox(renderer, p(0.45 + jitter, 0.056, 0), orient.yaw, orient.pitch, orient.roll, 0.022, 0.016, 0.46, chainCol, 1, spinning * 0.35);
      Rig.drawBox(renderer, p(0.45 - jitter, -0.046, 0), orient.yaw, orient.pitch, orient.roll, 0.022, 0.016, 0.46, chainCol, 1, spinning * 0.35);
    }
  }

  function drawNecronomiconProp(renderer, pos, yaw, pitch, flipPhase) {
    const cY = Math.cos(yaw), sY = Math.sin(yaw);
    const cP = Math.cos(pitch), sP = Math.sin(pitch);
    const p = (lx, ly, lz) => {
      const y1 = ly * cP - lz * sP;
      const z1 = ly * sP + lz * cP;
      return {
        x: pos.x + lx * cY + z1 * sY,
        y: pos.y + y1,
        z: pos.z - lx * sY + z1 * cY
      };
    };
    // Open flesh-bound covers angled outward + blood-inked parchment pages
    Rig.drawBox(renderer, p(-0.11, -0.01, 0), yaw, pitch, -0.26, 0.21, 0.024, 0.28, BOOK_FLESH);
    Rig.drawBox(renderer, p(0.11, -0.01, 0), yaw, pitch, 0.26, 0.21, 0.024, 0.28, BOOK_FLESH);
    Rig.drawBox(renderer, p(0, -0.02, 0), yaw, pitch, 0, 0.05, 0.032, 0.28, [0.28, 0.16, 0.11]);
    Rig.drawBox(renderer, p(-0.10, 0.01, 0), yaw, pitch, -0.20, 0.18, 0.02, 0.25, BOOK_PAGE);
    Rig.drawBox(renderer, p(0.10, 0.01, 0), yaw, pitch, 0.20, 0.18, 0.02, 0.25, BOOK_PAGE);
    // Turning page mid-flip
    const pageTilt = -1.2 + flipPhase * 2.4;
    Rig.drawBox(renderer, p(Math.sin(pageTilt) * 0.08, 0.08 * Math.cos(pageTilt * 0.6), 0), yaw, pitch, pageTilt, 0.17, 0.008, 0.24, BOOK_PAGE);
    // Eerie necromantic vortex rune glow above the pages
    Rig.drawGlow(renderer, p(0, 0.12, 0), 0.16, 0.12, 0.16, [0.42, 0.92, 0.62], 0.42, 1.8);
  }

  function renderOverheadPortal3D(renderer, portal, time) {
    if (!portal || portal.timer <= 0) return;
    const t = Math.min(1, portal.timer / 0.55);
    const px = portal.x, py = portal.y, pz = portal.z;
    const rOuter = (portal.radius || 3.4) * (0.72 + 0.28 * Math.sin(time * 8));
    // Swirling blue-violet Army of Darkness sky vortex
    Rig.drawGlow(renderer, { x: px, y: py, z: pz }, rOuter * 1.15, 0.42, rOuter * 1.15, [0.28, 0.46, 0.98], 0.62 * t, 2.4);
    Rig.drawGlow(renderer, { x: px, y: py - 0.18, z: pz }, rOuter * 0.68, 0.34, rOuter * 0.68, [0.76, 0.90, 1.0], 0.78 * t, 2.8);
    for (let k = 0; k < 8; k++) {
      const a = time * 4.4 + (k / 8) * Math.PI * 2;
      const rr = rOuter * (0.48 + 0.36 * ((k % 2) ? 1 : 0.7));
      Rig.drawGlow(
        renderer,
        { x: px + Math.cos(a) * rr, y: py - 0.12 + Math.sin(a * 2) * 0.22, z: pz + Math.sin(a) * rr },
        0.58, 0.28, 0.58,
        k % 2 === 0 ? [0.44, 0.68, 1.0] : [0.72, 0.38, 0.98],
        0.72 * t, 2.4
      );
    }
    // Downward funnel rays from 50ft portal
    renderer.pushGlowCylinder(px, py - 4.2, pz, 0, 0, 0, rOuter * 0.42, 8.2, rOuter * 0.42, 0.44, 0.68, 1.0, 0.18 * t, 1.8);
  }

  function renderAshDriving(renderer, human, time) {
    const car = human.drivingCar;
    if (!car) return;
    const cy = Math.cos(car.yaw), sy = Math.sin(car.yaw);
    const cp = Math.cos(car.pitch || 0), sp = Math.sin(car.pitch || 0);
    const cr = Math.cos(car.roll || 0), sr = Math.sin(car.roll || 0);
    const toW = (lx, ly, lz) => {
      const y1 = ly * cp - lz * sp;
      const z1 = ly * sp + lz * cp;
      const x2 = lx * cr - y1 * sr;
      const y2 = lx * sr + y1 * cr;
      return {
        x: car.x + x2 * cy + z1 * sy,
        y: car.y + (car.suspY || 0) + y2,
        z: car.z - x2 * sy + z1 * cy
      };
    };
    const headBase = toW(-0.42, 1.50, -0.04);
    const torso = toW(-0.42, 1.12, -0.08);
    // Seated torso in blue shirt, buckled over driver side of cabin
    Rig.drawBox(renderer, torso, car.yaw, (car.pitch || 0) - 0.14, car.roll || 0, 0.42, 0.48, 0.24, SHIRT);
    Rig.drawBox(renderer, toW(-0.42, 1.14, -0.06), car.yaw, (car.pitch || 0) - 0.14, car.roll || 0, 0.08, 0.46, 0.25, HARNESS);
    // Head + chiseled chin facing forward over windshield
    Rig.drawSph(renderer, headBase, car.yaw, car.pitch || 0, car.roll || 0, 0.21, 0.24, 0.22, SKIN);
    Rig.drawBox(renderer, toW(-0.42, 1.40, 0.03), car.yaw, car.pitch || 0, car.roll || 0, 0.16, 0.10, 0.14, SKIN_LIT);
    Rig.drawSph(renderer, toW(-0.42, 1.59, -0.05), car.yaw, car.pitch || 0, car.roll || 0, 0.22, 0.12, 0.23, HAIR);
    Rig.drawBox(renderer, toW(-0.42, 1.62, 0.03), car.yaw, car.pitch || 0, car.roll || 0, 0.17, 0.065, 0.12, HAIR_LIT);
    // Arms gripping steering wheel (turns visually with car.steerAngle)
    const wheelOff = (car.steerAngle || 0) * 0.22;
    const shL = toW(-0.62, 1.28, -0.05);
    const shR = toW(-0.22, 1.28, -0.05);
    const handL = toW(-0.56, 1.22 + wheelOff, 0.34);
    const handR = toW(-0.28, 1.22 - wheelOff, 0.34);
    Rig.drawCapSeg(renderer, shL, handL, 0.095, 0.095, SHIRT, 1, 0, 1.12);
    Rig.drawCapSeg(renderer, shR, handR, 0.095, 0.095, human.ashWeapon === 'chainsaw' ? SKIN : SHIRT, 1, 0, 1.12);
    Rig.drawSph(renderer, handL, car.yaw, 0, 0, 0.082, 0.082, 0.088, SKIN);
    Rig.drawSph(renderer, handR, car.yaw, 0, 0, 0.092, 0.092, 0.096, human.ashWeapon === 'chainsaw' ? SAW_RED : STEEL);
  }

  HumanRegistry.register({
    id: 'ash',
    name: 'Ash Williams',
    title: 'The Chosen One',
    capabilities: {
      canGrab: false,
      canDamageBuildings: true,
      canFly: false,
      chargeJump: false,
      drivingCapable: true,
      normalHuman: true,
      spawnsUndead: true
    },
    stats: {
      speed: 6.8,
      sprintSpeedMultiplier: 1.54,
      turnSpeed: 2.9,
      radius: 0.40,
      height: 1.84,
      maxEnergy: 120,
      energyRegen: 20,
      maxHp: 240,
      hpRegen: 5,
      jumpSpeed: 8.8,
      gravity: 23,
      cameraDistanceY: 2.52,
      cameraDistanceZ: 5.5,
      cameraTargetY: 1.40
    },
    theme: {
      primaryColor: '#24589c',
      accentColor: '#d92626'
    },
    abilities: {
      beam: {
        kind: 'ashAttack',
        key: 'Click',
        id: 'boomstick-chainsaw',
        name: 'Boomstick / Chainsaw',
        description: 'Blast wide buckshot cones with your shotgun or cleave undead with alternating chainsaw slashes.',
        cooldown: 0.36,
        energyCost: 2,
        range: 14.5,
        coneHalfAngle: 0.44,
        damage: 96,
        slashRange: 4.1,
        slashConeHalfAngle: 1.08,
        slashDamage: 125
      },
      sweep: {
        kind: 'weaponSwap',
        key: 'T',
        id: 'weapon-swap',
        name: 'Swap Weapon',
        description: 'Swap between the double-barreled Boomstick and the red Chainsaw hand (stowing the other across your back).',
        cooldown: 0.38,
        energyCost: 0
      },
      melee: {
        kind: 'necronomicon',
        key: 'F',
        id: 'necronomicon-summon',
        name: 'Necronomicon Drop',
        description: 'Recite from the Necronomicon to drop your Army of Darkness Deathcoaster from a 50ft sky portal.',
        cooldown: 7.5,
        energyCost: 22
      },
      roar: {
        kind: 'groovy',
        key: 'R',
        id: 'ash-groovy',
        name: 'Groovy',
        description: 'Deliver a classic one-liner while cocking the Boomstick or revving the chainsaw.',
        cooldown: 1.35,
        energyCost: 0
      },
      grab: {
        kind: 'driveVehicle',
        key: 'G',
        id: 'drive-vehicle',
        name: 'Drive / Exit Car',
        description: 'Climb in or out of your Deathcoaster or city sedans (W gas, S brake/reverse, A/D steer, Space drift).',
        cooldown: 0.32,
        energyCost: 0
      }
    },

    render3D(renderer, human, time) {
      if (human.portalEffect && human.portalEffect.timer > 0) {
        renderOverheadPortal3D(renderer, human.portalEffect, time);
      }
      if (human.drivingCar) {
        renderAshDriving(renderer, human, time);
        return;
      }

      const speed = Math.hypot(human.vx || 0, human.vz || 0);
      const isChainsaw = (human.ashWeapon || 'shotgun') === 'chainsaw';
      const isAiming = Boolean(human.beamFiring);
      const cockAmt = human.groovyTimer > 0 ? Math.sin(Math.min(1, human.groovyTimer / 0.55) * Math.PI) : 0;
      const swapAmt = human.swapTimer > 0 ? Math.sin(Math.min(1, human.swapTimer / 0.34) * Math.PI) : 0;
      const necroAmt = human.necroTimer > 0 ? Math.sin(Math.min(1, human.necroTimer / 1.45) * Math.PI) : 0;
      const slashT = human.meleeTimer > 0 ? 1 - Math.min(1, human.meleeTimer / 0.34) : 0;
      const slashSide = human.clawSide || 1;

      const sprint = Math.min(1, Math.max(0, human.sprintIntensity || (speed > 8 ? 1 : 0)));
      const moveNorm = Math.min(1, speed / 7.5);
      const pitch = human.visualPitch !== undefined ? human.visualPitch : (sprint * 0.14);
      const roll = human.visualRoll || 0;
      const xform = Rig.makeXform(human, pitch, roll);
      const dirX = (lx, ly, lz) => Rig.localDir(human, pitch, roll, lx, ly, lz);

      const walk = Math.sin(human.walkPhase || 0) * moveNorm;
      const walkOpp = Math.cos(human.walkPhase || 0) * moveNorm;
      const breath = Math.sin(time * 2.8) * 0.012;
      const airborne = (human.y - (human.groundY || 0)) > 0.18;

      // Pelvis & torso
      const pelvis = xform(0, 0.94 + Math.abs(walk) * 0.02, 0);
      const chest = xform(0, 1.30 + breath + Math.abs(walk) * 0.025, 0.02);
      const neck = xform(0, 1.54 + breath, 0.025);
      const head = xform(0, 1.67 + breath, 0.04);

      const yawWalk = human.yaw + walk * 0.05;
      // Muscular human-proportioned torso in iconic blue work shirt (rolled/torn sleeves)
      Rig.drawBox(renderer, xform(0, 0.94, 0), human.yaw, pitch, roll, 0.33, 0.16, 0.21, PANTS);
      Rig.drawBox(renderer, xform(0, 1.03, 0.005), human.yaw, pitch, roll, 0.345, 0.055, 0.225, HARNESS);
      Rig.drawBox(renderer, xform(0, 1.03, 0.115), human.yaw, pitch, roll, 0.065, 0.058, 0.025, BRASS);
      Rig.drawBox(renderer, xform(0, 1.26 + breath, 0.01), yawWalk, pitch, roll, 0.39, 0.42, 0.23, SHIRT);
      // Darker shirt shadow creases & open chest collar V
      Rig.drawBox(renderer, xform(0, 1.25 + breath, 0.12), yawWalk, pitch, roll, 0.075, 0.32, 0.024, SHIRT_DARK);
      Rig.drawBox(renderer, xform(0, 1.44 + breath, 0.115), yawWalk, pitch, roll, 0.10, 0.12, 0.024, SKIN);
      // Diagonal brown leather shoulder holster / chainsaw harness strap across torso
      Rig.drawBox(renderer, xform(-0.02, 1.27 + breath, 0.125), yawWalk, pitch, roll + 0.62, 0.062, 0.50, 0.02, HARNESS);
      Rig.drawBox(renderer, xform(-0.02, 1.27 + breath, -0.105), yawWalk, pitch, roll - 0.62, 0.062, 0.50, 0.02, HARNESS);

      // Shoulders in torn blue chambray caps
      const shL = xform(-0.24, 1.43 + breath, 0.01);
      const shR = xform(0.24, 1.43 + breath, 0.01);
      Rig.drawSph(renderer, shL, human.yaw, pitch, roll, 0.148, 0.148, 0.148, SHIRT_TORN);
      Rig.drawSph(renderer, shR, human.yaw, pitch, roll, 0.148, 0.148, 0.148, SHIRT_TORN);

      // Neck & Head with defined Bruce Campbell jaw / chin & coiffed pompadour hair (scaled properly to diameter)
      Rig.drawCyl(renderer, neck, human.yaw, pitch, roll, 0.098, 0.13, 0.098, SKIN);
      Rig.drawSph(renderer, head, human.yaw, pitch + 0.04, roll, 0.215, 0.245, 0.225, SKIN);
      // Strong sculpted square jawline + prominent chin
      Rig.drawBox(renderer, xform(0, 1.592 + breath, 0.055), human.yaw, pitch + 0.06, roll, 0.165, 0.105, 0.155, SKIN_LIT);
      Rig.drawBox(renderer, xform(0, 1.568 + breath, 0.098), human.yaw, pitch + 0.06, roll, 0.105, 0.068, 0.092, SKIN_LIT);
      // Brow ridge & serious eyes
      Rig.drawBox(renderer, xform(0, 1.715 + breath, 0.115), human.yaw, pitch, roll, 0.158, 0.032, 0.046, SKIN_BRUISE);
      Rig.drawSph(renderer, xform(-0.046, 1.688 + breath, 0.125), human.yaw, pitch, roll, 0.030, 0.024, 0.024, [0.95, 0.95, 0.95]);
      Rig.drawSph(renderer, xform(0.046, 1.688 + breath, 0.125), human.yaw, pitch, roll, 0.030, 0.024, 0.024, [0.95, 0.95, 0.95]);
      Rig.drawSph(renderer, xform(-0.046, 1.688 + breath, 0.134), human.yaw, pitch, roll, 0.016, 0.016, 0.016, HAIR);
      Rig.drawSph(renderer, xform(0.046, 1.688 + breath, 0.134), human.yaw, pitch, roll, 0.016, 0.016, 0.016, HAIR);
      // Battle grime streak on left cheek + determined smirk
      Rig.drawBox(renderer, xform(-0.072, 1.635 + breath, 0.108), human.yaw, pitch, roll + 0.2, 0.042, 0.016, 0.022, BLOOD);
      Rig.drawBox(renderer, xform(0.01, 1.615 + breath, 0.128), human.yaw, pitch, roll - 0.06, 0.064, 0.016, 0.022, [0.42, 0.20, 0.18]);
      // Thick dark brown coiffed hair & flush sideburns (attached cleanly onto temple Sides)
      Rig.drawSph(renderer, xform(0, 1.765 + breath, 0.025), human.yaw, pitch, roll, 0.228, 0.125, 0.236, HAIR);
      Rig.drawBox(renderer, xform(0, 1.792 + breath, 0.078), human.yaw, pitch - 0.18, roll, 0.182, 0.072, 0.135, HAIR_LIT);
      Rig.drawBox(renderer, xform(-0.095, 1.685 + breath, 0.02), human.yaw, pitch, roll, 0.032, 0.095, 0.088, HAIR);
      Rig.drawBox(renderer, xform(0.095, 1.685 + breath, 0.02), human.yaw, pitch, roll, 0.032, 0.095, 0.088, HAIR);

      // Legs with dynamic knee lift stride or jump pose (full human thigh/calf volume!)
      for (let side = -1; side <= 1; side += 2) {
        const sTag = side === -1 ? walk : -walk;
        const hip = xform(side * 0.105, 0.90, 0);
        const legSwing = airborne ? (side < 0 ? 0.42 : -0.25) : sTag * (0.48 + sprint * 0.28);
        const kneeBend = airborne ? (side < 0 ? 0.72 : 0.36) : Math.max(0.08, -sTag * 0.45 + Math.abs(moveNorm) * 0.32);
        const knee = {
          x: hip.x + Math.sin(human.yaw) * Math.sin(legSwing) * 0.42,
          y: hip.y - Math.cos(legSwing) * 0.42,
          z: hip.z + Math.cos(human.yaw) * Math.sin(legSwing) * 0.42
        };
        const footSwing = legSwing - kneeBend;
        const ankle = {
          x: knee.x + Math.sin(human.yaw) * Math.sin(footSwing) * 0.42,
          y: knee.y - Math.cos(footSwing) * 0.42,
          z: knee.z + Math.cos(human.yaw) * Math.sin(footSwing) * 0.42
        };
        Rig.drawCapSeg(renderer, hip, knee, 0.145, 0.142, PANTS, 1, 0, 1.18);
        Rig.drawCapSeg(renderer, knee, ankle, 0.118, 0.116, PANTS_DARK, 1, 0, 1.16);
        Rig.drawBox(renderer, { x: ankle.x + Math.sin(human.yaw) * 0.04, y: ankle.y - 0.04, z: ankle.z + Math.cos(human.yaw) * 0.04 }, human.yaw, pitch, roll, 0.125, 0.095, 0.235, BOOT);
      }

      // Arms + Active Weapon vs Necronomicon vs Inactive Back-Holstered Weapon
      const fw = dirX(0, 0, 1);
      const up = dirX(0, 1, 0);
      const rt = dirX(1, 0, 0);

      if (necroAmt > 0.08) {
        // Ash raises the flesh-bound Necronomicon in front of his chest and flips pages!
        const elL = xform(-0.26, 1.24, 0.14);
        const elR = xform(0.26, 1.24, 0.14);
        const handL = xform(-0.14, 1.32 + necroAmt * 0.06, 0.34);
        const handR = xform(0.14, 1.32 + necroAmt * 0.06, 0.34);
        Rig.drawCapSeg(renderer, shL, elL, 0.105, 0.105, SHIRT_TORN);
        Rig.drawCapSeg(renderer, elL, handL, 0.088, 0.088, SKIN);
        Rig.drawCapSeg(renderer, shR, elR, 0.105, 0.105, SHIRT_TORN);
        Rig.drawCapSeg(renderer, elR, handR, 0.088, 0.088, SKIN_BRUISE);
        Rig.drawSph(renderer, handL, human.yaw, 0, 0, 0.082, 0.082, 0.088, SKIN);
        Rig.drawSph(renderer, handR, human.yaw, 0, 0, 0.088, 0.088, 0.092, STEEL);
        const bookPos = xform(0, 1.35 + necroAmt * 0.08, 0.42);
        drawNecronomiconProp(renderer, bookPos, human.yaw, -0.45, (time * 3.8) % 1);
      } else if (isChainsaw) {
        // Right arm wears the chainsaw hand directly! Left arm balances or grips upper loop during slashes
        const slashSweep = slashT > 0 ? Math.sin(slashT * Math.PI) * 1.45 * slashSide : 0;
        const rPitch = (slashT > 0 ? 1.15 : (isAiming ? 1.20 : 0.72)) + swapAmt * 0.8 + cockAmt * 0.65;
        const rSpread = slashSweep - walk * 0.18;
        const elR = Rig.limbStep(shR, rPitch * 0.65, rSpread * 0.5 + 0.12, 0.25);
        const handR = {
          x: shR.x + dirX(Math.sin(rSpread) * 0.44, -Math.cos(rPitch) * 0.42, Math.sin(rPitch) * 0.46).x,
          y: shR.y + dirX(Math.sin(rSpread) * 0.44, -Math.cos(rPitch) * 0.42, Math.sin(rPitch) * 0.46).y,
          z: shR.z + dirX(Math.sin(rSpread) * 0.44, -Math.cos(rPitch) * 0.42, Math.sin(rPitch) * 0.46).z
        };
        const rElbow = xform(0.27 + Math.sin(rSpread) * 0.12, 1.22 + cockAmt * 0.16, 0.14 + Math.sin(rPitch) * 0.12);
        const rWrist = xform(0.22 + Math.sin(slashSweep) * 0.34, 1.16 + (slashT > 0 ? 0.18 : 0) + cockAmt * 0.24, 0.38 + Math.cos(slashSweep) * 0.18);
        Rig.drawCapSeg(renderer, shR, rElbow, 0.105, 0.105, SHIRT_TORN);
        Rig.drawCapSeg(renderer, rElbow, rWrist, 0.088, 0.088, SKIN_BRUISE);
        const sawRawDir = {
          x: rWrist.x - rElbow.x,
          y: rWrist.y - rElbow.y + 0.04,
          z: rWrist.z - rElbow.z
        };
        const sLen = Math.hypot(sawRawDir.x, sawRawDir.y, sawRawDir.z) || 1;
        const sawDir = { x: sawRawDir.x / sLen, y: sawRawDir.y / sLen, z: sawRawDir.z / sLen };
        drawChainsawProp(renderer, rWrist, sawDir, up, { x: sawDir.y * up.z - sawDir.z * up.y, y: sawDir.z * up.x - sawDir.x * up.z, z: sawDir.x * up.y - sawDir.y * up.x }, (slashT > 0 || cockAmt > 0.05) ? 1 : 0.25, false, time);

        // Left arm swings naturally or reaches to pull saw / counter-balance slash
        const lPitch = (slashT > 0 ? 0.5 : -walk * 0.35);
        const lEl = xform(-0.26, 1.20 - Math.abs(walk) * 0.04, -walk * 0.10);
        const lWrist = cockAmt > 0.1
          ? xform(0.06, 1.30, 0.36 - Math.sin(time * 26) * 0.08)
          : xform(-0.28, 1.00 + lPitch * 0.15, 0.08 - walk * 0.22);
        Rig.drawCapSeg(renderer, shL, lEl, 0.105, 0.105, SHIRT_TORN);
        Rig.drawCapSeg(renderer, lEl, lWrist, 0.088, 0.088, SKIN);
        Rig.drawSph(renderer, lWrist, human.yaw, 0, 0, 0.082, 0.082, 0.088, SKIN);

        // Inactive SHOTGUN strapped diagonally on his back (barrel aimed DOWN in leather shoulder holster)
        const holsterCenter = xform(-0.02, 1.28, -0.155);
        Rig.drawBox(renderer, holsterCenter, human.yaw, pitch, roll + 0.55, 0.088, 0.38, 0.068, HARNESS);
        const gunBackDir = dirX(0.46, -0.88, -0.08);
        const gunBackSide = dirX(0.88, 0.46, 0);
        const gunBackUp = dirX(0, 0.08, -0.99);
        drawShotgunProp(renderer, xform(-0.11, 1.44, -0.165), gunBackDir, gunBackUp, gunBackSide, 0);
      } else {
        // SHOTGUN WIELDED: Left flesh hand pumps/cradles barrel; Right ARMY OF DARKNESS METAL HAND grips trigger stock
        const recoil = human.beamRecoil ? Math.min(1, human.beamRecoil) : 0;
        const aimRaise = isAiming || recoil > 0.05 ? 1 : 0;
        const lEl = xform(-0.22, 1.21, 0.16);
        const rEl = xform(0.24, 1.20 + cockAmt * 0.12, 0.08 - recoil * 0.06);
        const handR = xform(0.11, 1.27 - recoil * 0.03 + swapAmt * 0.14, 0.24 - recoil * 0.08);
        const handL = xform(0.02, 1.31 + aimRaise * 0.06 - recoil * 0.02, 0.48 - recoil * 0.08);

        Rig.drawCapSeg(renderer, shL, lEl, 0.105, 0.105, SHIRT_TORN);
        Rig.drawCapSeg(renderer, lEl, handL, 0.088, 0.088, SKIN);
        Rig.drawCapSeg(renderer, shR, rEl, 0.105, 0.105, SHIRT_TORN);
        Rig.drawCapSeg(renderer, rEl, handR, 0.088, 0.088, SKIN_BRUISE);

        // Iconic articulated Army of Darkness silver steel prosthetic right hand
        Rig.drawBox(renderer, handR, human.yaw, pitch, roll, 0.072, 0.076, 0.084, STEEL);
        Rig.drawBox(renderer, { x: handR.x + fw.x * 0.04, y: handR.y + 0.02, z: handR.z + fw.z * 0.04 }, human.yaw, pitch, roll, 0.074, 0.024, 0.046, STEEL_DARK);
        Rig.drawSph(renderer, handL, human.yaw, 0, 0, 0.082, 0.082, 0.088, SKIN);

        const gunRaw = {
          x: (handL.x - handR.x) + fw.x * 0.14,
          y: (handL.y - handR.y) + cockAmt * 0.22 + recoil * 0.09,
          z: (handL.z - handR.z) + fw.z * 0.14
        };
        const gLen = Math.hypot(gunRaw.x, gunRaw.y, gunRaw.z) || 1;
        const gunDir = { x: gunRaw.x / gLen, y: gunRaw.y / gLen, z: gunRaw.z / gLen };
        drawShotgunProp(renderer, handR, gunDir, up, rt, cockAmt);

        // Inactive CHAINSAW strapped diagonally across his back (blade pointing DOWN with blade cover)
        const sawBackPos = xform(0.11, 1.44, -0.175);
        const sawBackDir = dirX(-0.48, -0.87, -0.05);
        const sawBackSide = dirX(-0.87, 0.48, 0);
        const sawBackUp = dirX(0, 0.05, -0.99);
        drawChainsawProp(renderer, sawBackPos, sawBackDir, sawBackUp, sawBackSide, 0, true, time);
      }
    }
  });
})();
