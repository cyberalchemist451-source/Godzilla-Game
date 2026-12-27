window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const HumanRegistry = window.Kaiju3D.HumanRegistry;
  const Rig = window.Kaiju3D.HumanRig;

  const SKIN = [0.79, 0.58, 0.46];
  const SKIN_LIT = [0.85, 0.65, 0.53];
  const SKIN_BRUISE = [0.65, 0.42, 0.35];
  const HAIR = [0.15, 0.095, 0.068];
  const HAIR_LIT = [0.24, 0.16, 0.11];
  const SHIRT = [0.17, 0.39, 0.70];
  const SHIRT_DARK = [0.11, 0.26, 0.49];
  const SHIRT_TORN = [0.22, 0.47, 0.78];
  const PANTS = [0.24, 0.18, 0.14];
  const PANTS_DARK = [0.17, 0.125, 0.095];
  const BOOT = [0.11, 0.08, 0.06];
  const BOOT_SOLE = [0.06, 0.05, 0.04];
  const HARNESS = [0.26, 0.15, 0.08];
  const BRASS = [0.76, 0.59, 0.24];
  const STEEL = [0.60, 0.64, 0.69];
  const STEEL_DARK = [0.28, 0.31, 0.36];
  const GUNMETAL = [0.17, 0.18, 0.21];
  const WOOD = [0.37, 0.20, 0.10];
  const SAW_RED = [0.79, 0.12, 0.10];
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
    // Sawed-off walnut stock & pistol grip
    Rig.drawHi(renderer, p(-0.065, -0.025, 0), orient.yaw, orient.pitch, orient.roll, 0.046, 0.062, 0.18, WOOD);
    Rig.drawBox(renderer, p(0.08, 0.008, 0), orient.yaw, orient.pitch, orient.roll, 0.048, 0.056, 0.16, STEEL_DARK);
    // Twin parallel 12-gauge barrels (angled open slightly on R cock)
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
    Rig.drawCyl(renderer, bp(0.24, 0.006, -0.014), bOri.yaw, bOri.pitch + Math.PI * 0.5, bOri.roll, 0.015, 0.50, 0.015, GUNMETAL);
    Rig.drawCyl(renderer, bp(0.24, 0.006, 0.014), bOri.yaw, bOri.pitch + Math.PI * 0.5, bOri.roll, 0.015, 0.50, 0.015, GUNMETAL);
    Rig.drawHi(renderer, bp(0.15, -0.016, 0), bOri.yaw, bOri.pitch, bOri.roll, 0.048, 0.036, 0.22, WOOD);
  }

  function drawChainsawProp(renderer, mountPos, dir, upDir, sideDir, spinning = 0, covered = false, time = 0) {
    const orient = Rig.basisYXZ(sideDir, upDir, dir);
    const p = (f, u, s) => ({
      x: mountPos.x + dir.x * f + upDir.x * u + sideDir.x * s,
      y: mountPos.y + dir.y * f + upDir.y * u + sideDir.y * s,
      z: mountPos.z + dir.z * f + upDir.z * u + sideDir.z * s
    });
    // Steel wrist-socket cuff attaching seamlessly onto right forearm stump
    Rig.drawCyl(renderer, p(-0.045, 0, 0), orient.yaw, orient.pitch + Math.PI * 0.5, orient.roll, 0.095, 0.13, 0.095, STEEL_DARK);
    Rig.drawSph(renderer, p(0.02, 0, 0), orient.yaw, orient.pitch, orient.roll, 0.115, 0.115, 0.115, STEEL);
    // Red Homelite XL-12 body
    Rig.drawBox(renderer, p(0.12, 0.01, 0), orient.yaw, orient.pitch, orient.roll, 0.16, 0.145, 0.24, SAW_RED);
    Rig.drawHi(renderer, p(0.12, 0.082, 0), orient.yaw, orient.pitch, orient.roll, 0.14, 0.045, 0.18, SAW_DARK);
    Rig.drawBox(renderer, p(0.12, 0.01, 0.086), orient.yaw, orient.pitch, orient.roll, 0.024, 0.10, 0.13, GUNMETAL);
    Rig.drawCapSeg(renderer, p(0.04, 0.115, -0.06), p(0.09, 0.115, 0.06), 0.028, 0.028, STEEL_DARK, 1, 0, 1.2);
    if (covered) {
      Rig.drawHi(renderer, p(0.42, 0.005, 0), orient.yaw, orient.pitch, orient.roll, 0.046, 0.12, 0.44, SHEATH);
      Rig.drawBox(renderer, p(0.31, 0.005, 0), orient.yaw, orient.pitch, orient.roll, 0.052, 0.128, 0.038, HARNESS);
    } else {
      Rig.drawBox(renderer, p(0.44, 0.005, 0), orient.yaw, orient.pitch, orient.roll, 0.018, 0.096, 0.48, STEEL_DARK);
      Rig.drawSph(renderer, p(0.68, 0.005, 0), orient.yaw, orient.pitch, orient.roll, 0.022, 0.092, 0.092, STEEL_DARK);
      const jitter = spinning > 0.1 ? Math.sin(time * 88) * 0.016 : 0;
      const chainCol = spinning > 0.2 ? [0.88, 0.91, 0.95] : STEEL;
      Rig.drawBox(renderer, p(0.45 + jitter, 0.056, 0), orient.yaw, orient.pitch, orient.roll, 0.024, 0.018, 0.46, chainCol, 1, spinning * 0.35);
      Rig.drawBox(renderer, p(0.45 - jitter, -0.046, 0), orient.yaw, orient.pitch, orient.roll, 0.024, 0.018, 0.46, chainCol, 1, spinning * 0.35);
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
    Rig.drawBox(renderer, p(-0.11, -0.01, 0), yaw, pitch, -0.26, 0.21, 0.024, 0.28, BOOK_FLESH);
    Rig.drawBox(renderer, p(0.11, -0.01, 0), yaw, pitch, 0.26, 0.21, 0.024, 0.28, BOOK_FLESH);
    Rig.drawBox(renderer, p(0, -0.02, 0), yaw, pitch, 0, 0.05, 0.032, 0.28, [0.28, 0.16, 0.11]);
    Rig.drawBox(renderer, p(-0.10, 0.01, 0), yaw, pitch, -0.20, 0.18, 0.02, 0.25, BOOK_PAGE);
    Rig.drawBox(renderer, p(0.10, 0.01, 0), yaw, pitch, 0.20, 0.18, 0.02, 0.25, BOOK_PAGE);
    const pageTilt = -1.2 + flipPhase * 2.4;
    Rig.drawBox(renderer, p(Math.sin(pageTilt) * 0.08, 0.08 * Math.cos(pageTilt * 0.6), 0), yaw, pitch, pageTilt, 0.17, 0.008, 0.24, BOOK_PAGE);
    Rig.drawGlow(renderer, p(0, 0.12, 0), 0.16, 0.12, 0.16, [0.42, 0.92, 0.62], 0.42, 1.8);
  }

  function renderOverheadPortal3D(renderer, portal, time) {
    if (!portal || portal.timer <= 0) return;
    const t = Math.min(1, portal.timer / 0.55);
    const px = portal.x, py = portal.y, pz = portal.z;
    const rOuter = (portal.radius || 3.4) * (0.72 + 0.28 * Math.sin(time * 8));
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
    const bodyPitch = (car.pitch || 0) - 0.12;
    const headBase = toW(-0.42, 1.50, -0.04);
    const neckBase = toW(-0.42, 1.38, -0.06);
    const torso = toW(-0.42, 1.14, -0.08);
    // Seated sculpted torso + seamless neck & defined head over steering wheel
    Rig.drawHi(renderer, torso, car.yaw, bodyPitch, car.roll || 0, 0.44, 0.50, 0.25, SHIRT);
    Rig.drawHi(renderer, toW(-0.42, 1.24, -0.06), car.yaw, bodyPitch, car.roll || 0, 0.46, 0.30, 0.26, SHIRT_DARK);
    Rig.drawCapSeg(renderer, toW(-0.56, 1.34, 0.04), toW(-0.28, 0.96, 0.05), 0.055, 0.045, HARNESS, 1, 0, 1.18);
    Rig.drawCapSeg(renderer, neckBase, headBase, 0.11, 0.11, SKIN, 1, 0, 1.28);
    Rig.drawHi(renderer, headBase, car.yaw, car.pitch || 0, car.roll || 0, 0.22, 0.25, 0.23, SKIN);
    Rig.drawHi(renderer, toW(-0.42, 1.42, 0.02), car.yaw, car.pitch || 0, car.roll || 0, 0.17, 0.12, 0.16, SKIN_LIT);
    Rig.drawHi(renderer, toW(-0.42, 1.39, 0.06), car.yaw, car.pitch || 0, car.roll || 0, 0.105, 0.072, 0.095, SKIN_LIT);
    Rig.drawHi(renderer, toW(-0.42, 1.59, -0.05), car.yaw, car.pitch || 0, car.roll || 0, 0.23, 0.13, 0.24, HAIR);
    Rig.drawHi(renderer, toW(-0.42, 1.62, 0.03), car.yaw, car.pitch || 0, car.roll || 0, 0.18, 0.075, 0.13, HAIR_LIT);

    const wheelOff = (car.steerAngle || 0) * 0.22;
    const shL = toW(-0.62, 1.28, -0.04);
    const shR = toW(-0.22, 1.28, -0.04);
    const handL = toW(-0.56, 1.22 + wheelOff, 0.34);
    const handR = toW(-0.28, 1.22 - wheelOff, 0.34);
    Rig.drawSph(renderer, shL, car.yaw, 0, 0, 0.145, 0.145, 0.145, SHIRT_TORN);
    Rig.drawSph(renderer, shR, car.yaw, 0, 0, 0.145, 0.145, 0.145, SHIRT_TORN);
    Rig.drawCapSeg(renderer, shL, handL, 0.105, 0.105, SHIRT, 1, 0, 1.22);
    Rig.drawCapSeg(renderer, shR, handR, 0.105, 0.105, human.ashWeapon === 'chainsaw' ? SKIN : SHIRT, 1, 0, 1.22);
    Rig.drawHi(renderer, handL, car.yaw, 0, 0, 0.088, 0.078, 0.095, SKIN);
    Rig.drawHi(renderer, handR, car.yaw, 0, 0, 0.095, 0.085, 0.105, human.ashWeapon === 'chainsaw' ? SAW_RED : STEEL);
    void time;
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
      const sawBuzzing = (human.sawBuzzTimer || 0) > 0.25 || (human.sawRevTimer || 0) > 0.08 || slashT > 0 || cockAmt > 0.05;

      const sprint = Math.min(1, Math.max(0, human.sprintIntensity || (speed > 8 ? 1 : 0)));
      const moveNorm = Math.min(1, speed / 7.5);
      const pitch = human.visualPitch !== undefined ? human.visualPitch : (sprint * 0.14);
      const roll = human.visualRoll || 0;
      const xform = Rig.makeXform(human, pitch, roll);
      const dirX = (lx, ly, lz) => Rig.localDir(human, pitch, roll, lx, ly, lz);

      const walk = Math.sin(human.walkPhase || 0) * moveNorm;
      const breath = Math.sin(time * 2.8) * 0.011;
      const airborne = (human.y - (human.groundY || 0)) > 0.18;
      const yawWalk = human.yaw + walk * 0.05;

      const pelvisP = xform(0, 0.93, 0);
      const waistP = xform(0, 1.07 + breath * 0.3, 0.005);
      const chestP = xform(0, 1.29 + breath, 0.015);
      const upperChestP = xform(0, 1.41 + breath, 0.018);
      const neckBotP = xform(0, 1.46 + breath, 0.01);
      const headP = xform(0, 1.665 + breath, 0.032);
      const shL = xform(-0.215, 1.405 + breath, 0.005);
      const shR = xform(0.215, 1.405 + breath, 0.005);

      // 1. Sculpted Organic Pelvis, Waist & Athletic Chest in Blue Work Shirt (zero boxy seams!)
      Rig.drawHi(renderer, pelvisP, human.yaw, pitch, roll, 0.34, 0.22, 0.23, PANTS);
      Rig.drawHi(renderer, xform(0, 1.005, 0.004), human.yaw, pitch, roll, 0.348, 0.068, 0.238, HARNESS);
      Rig.drawHi(renderer, xform(0, 1.005, 0.118), human.yaw, pitch, roll, 0.072, 0.060, 0.032, BRASS);
      Rig.drawHi(renderer, waistP, yawWalk, pitch, roll, 0.335, 0.25, 0.22, SHIRT_DARK);
      Rig.drawHi(renderer, chestP, yawWalk, pitch, roll, 0.425, 0.34, 0.255, SHIRT);
      Rig.drawHi(renderer, upperChestP, yawWalk, pitch, roll, 0.405, 0.22, 0.23, SHIRT);
      // Sculpted pectoral & upper back lat fullness + open unbuttoned shirt collar & skin V
      Rig.drawHi(renderer, xform(-0.095, 1.325 + breath, 0.068), yawWalk, pitch + 0.08, roll, 0.19, 0.17, 0.16, SHIRT_TORN);
      Rig.drawHi(renderer, xform(0.095, 1.325 + breath, 0.068), yawWalk, pitch + 0.08, roll, 0.19, 0.17, 0.16, SHIRT_TORN);
      Rig.drawHi(renderer, xform(0, 1.425 + breath, 0.088), yawWalk, pitch - 0.12, roll, 0.12, 0.14, 0.10, SKIN);
      Rig.drawCapSeg(renderer, xform(-0.055, 1.47 + breath, 0.075), xform(0, 1.33 + breath, 0.125), 0.044, 0.040, SHIRT_DARK, 1, 0, 1.18);
      Rig.drawCapSeg(renderer, xform(0.055, 1.47 + breath, 0.075), xform(0, 1.33 + breath, 0.125), 0.044, 0.040, SHIRT_DARK, 1, 0, 1.18);
      // Wraparound leather harness strap hugging both front & back organically
      Rig.drawCapSeg(renderer, xform(-0.12, 1.44 + breath, 0.095), xform(0.14, 1.05, 0.108), 0.048, 0.036, HARNESS, 1, 0, 1.18);
      Rig.drawCapSeg(renderer, xform(-0.12, 1.44 + breath, -0.095), xform(0.14, 1.05, -0.105), 0.048, 0.036, HARNESS, 1, 0, 1.18);

      // Shoulders + trapezius muscle slopes joining neck & arms seamlessly
      Rig.drawHi(renderer, shL, human.yaw, pitch, roll, 0.175, 0.175, 0.175, SHIRT_TORN);
      Rig.drawHi(renderer, shR, human.yaw, pitch, roll, 0.175, 0.175, 0.175, SHIRT_TORN);
      Rig.drawCapSeg(renderer, neckBotP, shL, 0.108, 0.096, SHIRT, 1, 0, 1.24);
      Rig.drawCapSeg(renderer, neckBotP, shR, 0.108, 0.096, SHIRT, 1, 0, 1.24);

      // 2. Seamless Neck & Sculpted Bruce Campbell Face, Defined Jaw/Chin & Coiffed Hair
      Rig.drawCapSeg(renderer, neckBotP, headP, 0.112, 0.112, SKIN, 1, 0, 1.26);
      Rig.drawHi(renderer, headP, human.yaw, pitch + 0.03, roll, 0.215, 0.245, 0.228, SKIN);
      // Rounded hero cheekbone jaw + prominent cleft chin integrated smoothly onto lower face
      Rig.drawHi(renderer, xform(0, 1.595 + breath, 0.052), human.yaw, pitch + 0.05, roll, 0.176, 0.128, 0.168, SKIN_LIT);
      Rig.drawHi(renderer, xform(0, 1.568 + breath, 0.092), human.yaw, pitch + 0.05, roll, 0.112, 0.078, 0.102, SKIN_LIT);
      // Nose bridge + sculpted brow + determined eyes & grime cut
      Rig.drawHi(renderer, xform(0, 1.662 + breath, 0.125), human.yaw, pitch, roll, 0.034, 0.048, 0.048, SKIN_LIT);
      Rig.drawHi(renderer, xform(0, 1.712 + breath, 0.110), human.yaw, pitch, roll, 0.158, 0.036, 0.056, SKIN_BRUISE);
      Rig.drawSph(renderer, xform(-0.045, 1.685 + breath, 0.124), human.yaw, pitch, roll, 0.028, 0.022, 0.022, [0.95, 0.95, 0.95]);
      Rig.drawSph(renderer, xform(0.045, 1.685 + breath, 0.124), human.yaw, pitch, roll, 0.028, 0.022, 0.022, [0.95, 0.95, 0.95]);
      Rig.drawSph(renderer, xform(-0.045, 1.685 + breath, 0.132), human.yaw, pitch, roll, 0.015, 0.015, 0.015, HAIR);
      Rig.drawSph(renderer, xform(0.045, 1.685 + breath, 0.132), human.yaw, pitch, roll, 0.015, 0.015, 0.015, HAIR);
      Rig.drawHi(renderer, xform(-0.068, 1.636 + breath, 0.108), human.yaw, pitch, roll + 0.2, 0.042, 0.016, 0.022, BLOOD);
      Rig.drawHi(renderer, xform(0.008, 1.612 + breath, 0.126), human.yaw, pitch, roll - 0.06, 0.058, 0.016, 0.022, [0.42, 0.20, 0.18]);
      // Organic sculpted hair cap, crown wave & temple sideburns tucked cleanly onto head contour
      Rig.drawHi(renderer, xform(0, 1.748 + breath, 0.012), human.yaw, pitch - 0.08, roll, 0.228, 0.138, 0.236, HAIR);
      Rig.drawHi(renderer, xform(0, 1.785 + breath, 0.068), human.yaw, pitch - 0.18, roll, 0.175, 0.078, 0.135, HAIR_LIT);
      Rig.drawCapSeg(renderer, xform(-0.088, 1.74 + breath, 0.02), xform(-0.084, 1.635 + breath, 0.032), 0.044, 0.062, HAIR, 1, 0, 1.24);
      Rig.drawCapSeg(renderer, xform(0.088, 1.74 + breath, 0.02), xform(0.084, 1.635 + breath, 0.032), 0.044, 0.062, HAIR, 1, 0, 1.24);

      // 3. Organic Muscular Trousers, Knee & Ankle Ball Bridges + Work Boots (transformed properly in body frame!)
      for (let side = -1; side <= 1; side += 2) {
        const sTag = side === -1 ? walk : -walk;
        const legSwing = airborne ? (side < 0 ? 0.42 : -0.25) : sTag * (0.48 + sprint * 0.28);
        const kneeBend = airborne ? (side < 0 ? 0.72 : 0.36) : Math.max(0.08, -sTag * 0.45 + Math.abs(moveNorm) * 0.32);
        const hipL = { x: side * 0.105, y: 0.90, z: 0 };
        const kneeL = {
          x: hipL.x,
          y: hipL.y - Math.cos(legSwing) * 0.42,
          z: hipL.z + Math.sin(legSwing) * 0.42
        };
        const footSwing = legSwing - kneeBend;
        const ankleL = {
          x: kneeL.x,
          y: kneeL.y - Math.cos(footSwing) * 0.42,
          z: kneeL.z + Math.sin(footSwing) * 0.42
        };
        const hipW = xform(hipL.x, hipL.y, hipL.z);
        const kneeW = xform(kneeL.x, kneeL.y, kneeL.z);
        const ankleW = xform(ankleL.x, ankleL.y, ankleL.z);
        Rig.drawSph(renderer, hipW, human.yaw, pitch, roll, 0.162, 0.158, 0.162, PANTS);
        Rig.drawCapSeg(renderer, hipW, kneeW, 0.156, 0.154, PANTS, 1, 0, 1.24);
        Rig.drawSph(renderer, kneeW, human.yaw, pitch, roll, 0.132, 0.128, 0.132, PANTS_DARK);
        Rig.drawCapSeg(renderer, kneeW, ankleW, 0.128, 0.126, PANTS_DARK, 1, 0, 1.24);
        Rig.drawSph(renderer, ankleW, human.yaw, pitch, roll, 0.108, 0.100, 0.108, PANTS_DARK);
        const bootW = xform(ankleL.x, ankleL.y - 0.032, ankleL.z + 0.048);
        Rig.drawHi(renderer, bootW, human.yaw, pitch, roll, 0.132, 0.098, 0.245, BOOT);
        Rig.drawBox(renderer, xform(ankleL.x, ankleL.y - 0.068, ankleL.z + 0.052), human.yaw, pitch, roll, 0.128, 0.028, 0.242, BOOT_SOLE);
      }

      // 4. Arms, Rolled Sleeves + Active Weapon / Necronomicon / Flush Back-Holstered Inactive Weapon
      const fw = dirX(0, 0, 1);
      const up = dirX(0, 1, 0);
      const rt = dirX(1, 0, 0);

      if (necroAmt > 0.08) {
        const elL = xform(-0.26, 1.22, 0.12);
        const elR = xform(0.26, 1.22, 0.12);
        const handL = xform(-0.14, 1.32 + necroAmt * 0.06, 0.34);
        const handR = xform(0.14, 1.32 + necroAmt * 0.06, 0.34);
        Rig.drawCapSeg(renderer, shL, elL, 0.118, 0.115, SHIRT_TORN, 1, 0, 1.24);
        Rig.drawSph(renderer, elL, human.yaw, 0, 0, 0.108, 0.108, 0.108, SKIN);
        Rig.drawCapSeg(renderer, elL, handL, 0.094, 0.092, SKIN, 1, 0, 1.24);
        Rig.drawCapSeg(renderer, shR, elR, 0.118, 0.115, SHIRT_TORN, 1, 0, 1.24);
        Rig.drawSph(renderer, elR, human.yaw, 0, 0, 0.108, 0.108, 0.108, SKIN_BRUISE);
        Rig.drawCapSeg(renderer, elR, handR, 0.094, 0.092, SKIN_BRUISE, 1, 0, 1.24);
        Rig.drawHi(renderer, handL, human.yaw, 0, 0, 0.086, 0.078, 0.094, SKIN);
        Rig.drawHi(renderer, handR, human.yaw, 0, 0, 0.092, 0.084, 0.098, STEEL);
        const bookPos = xform(0, 1.35 + necroAmt * 0.08, 0.42);
        drawNecronomiconProp(renderer, bookPos, human.yaw, -0.45, (time * 3.8) % 1);
      } else if (isChainsaw) {
        const slashSweep = slashT > 0 ? Math.sin(slashT * Math.PI) * 1.45 * slashSide : 0;
        const rPitch = (slashT > 0 ? 1.15 : (isAiming ? 1.20 : 0.72)) + swapAmt * 0.8 + cockAmt * 0.65;
        const rSpread = slashSweep - walk * 0.18;
        const rElbow = xform(0.255 + Math.sin(rSpread) * 0.12, 1.21 + cockAmt * 0.16, 0.12 + Math.sin(rPitch) * 0.11);
        const rWrist = xform(0.215 + Math.sin(slashSweep) * 0.34, 1.16 + (slashT > 0 ? 0.18 : 0) + cockAmt * 0.24, 0.38 + Math.cos(slashSweep) * 0.18);
        Rig.drawCapSeg(renderer, shR, rElbow, 0.118, 0.115, SHIRT_TORN, 1, 0, 1.24);
        Rig.drawSph(renderer, rElbow, human.yaw, 0, 0, 0.108, 0.108, 0.108, SKIN_BRUISE);
        Rig.drawCapSeg(renderer, rElbow, rWrist, 0.094, 0.092, SKIN_BRUISE, 1, 0, 1.24);
        const sawRawDir = {
          x: rWrist.x - rElbow.x,
          y: rWrist.y - rElbow.y + 0.04,
          z: rWrist.z - rElbow.z
        };
        const sLen = Math.hypot(sawRawDir.x, sawRawDir.y, sawRawDir.z) || 1;
        const sawDir = { x: sawRawDir.x / sLen, y: sawRawDir.y / sLen, z: sawRawDir.z / sLen };
        drawChainsawProp(renderer, rWrist, sawDir, up, { x: sawDir.y * up.z - sawDir.z * up.y, y: sawDir.z * up.x - sawDir.x * up.z, z: sawDir.x * up.y - sawDir.y * up.x }, sawBuzzing ? 1 : 0.22, false, time);

        const lPitch = (slashT > 0 ? 0.5 : -walk * 0.35);
        const lEl = xform(-0.245, 1.19 - Math.abs(walk) * 0.04, -walk * 0.10);
        const lWrist = cockAmt > 0.1
          ? xform(0.06, 1.30, 0.36 - Math.sin(time * 26) * 0.08)
          : xform(-0.265, 0.99 + lPitch * 0.15, 0.08 - walk * 0.22);
        Rig.drawCapSeg(renderer, shL, lEl, 0.118, 0.115, SHIRT_TORN, 1, 0, 1.24);
        Rig.drawSph(renderer, lEl, human.yaw, 0, 0, 0.108, 0.108, 0.108, SKIN);
        Rig.drawCapSeg(renderer, lEl, lWrist, 0.094, 0.092, SKIN, 1, 0, 1.24);
        Rig.drawHi(renderer, lWrist, human.yaw, 0, 0, 0.084, 0.076, 0.092, SKIN);

        // Inactive SHOTGUN snugly strapped flush diagonally on back (barrel aimed DOWN in leather holster)
        const holsterCenter = xform(-0.02, 1.28, -0.132);
        Rig.drawHi(renderer, holsterCenter, human.yaw, pitch, roll + 0.55, 0.096, 0.40, 0.074, HARNESS);
        const gunBackDir = dirX(0.46, -0.88, -0.06);
        const gunBackSide = dirX(0.88, 0.46, 0);
        const gunBackUp = dirX(0, 0.06, -0.99);
        drawShotgunProp(renderer, xform(-0.11, 1.44, -0.145), gunBackDir, gunBackUp, gunBackSide, 0);
      } else {
        // SHOTGUN WIELDED: Left flesh hand pumps/cradles barrel; Right METAL HAND grips stock seamlessly
        const recoil = human.beamRecoil ? Math.min(1, human.beamRecoil) : 0;
        const aimRaise = isAiming || recoil > 0.05 ? 1 : 0;
        const lEl = xform(-0.22, 1.20, 0.14);
        const rEl = xform(0.23, 1.19 + cockAmt * 0.12, 0.07 - recoil * 0.06);
        const handR = xform(0.11, 1.27 - recoil * 0.03 + swapAmt * 0.14, 0.24 - recoil * 0.08);
        const handL = xform(0.02, 1.31 + aimRaise * 0.06 - recoil * 0.02, 0.48 - recoil * 0.08);

        Rig.drawCapSeg(renderer, shL, lEl, 0.118, 0.115, SHIRT_TORN, 1, 0, 1.24);
        Rig.drawSph(renderer, lEl, human.yaw, 0, 0, 0.108, 0.108, 0.108, SKIN);
        Rig.drawCapSeg(renderer, lEl, handL, 0.094, 0.092, SKIN, 1, 0, 1.24);
        Rig.drawCapSeg(renderer, shR, rEl, 0.118, 0.115, SHIRT_TORN, 1, 0, 1.24);
        Rig.drawSph(renderer, rEl, human.yaw, 0, 0, 0.108, 0.108, 0.108, SKIN_BRUISE);
        Rig.drawCapSeg(renderer, rEl, handR, 0.094, 0.092, SKIN_BRUISE, 1, 0, 1.24);

        // Articulated Army of Darkness silver steel prosthetic right hand + cuff
        Rig.drawCyl(renderer, xform(0.125, 1.26 - recoil * 0.03 + swapAmt * 0.14, 0.205 - recoil * 0.08), human.yaw, pitch + Math.PI * 0.46, roll, 0.094, 0.065, 0.094, STEEL_DARK);
        Rig.drawHi(renderer, handR, human.yaw, pitch, roll, 0.092, 0.086, 0.102, STEEL);
        Rig.drawBox(renderer, { x: handR.x + fw.x * 0.04, y: handR.y + 0.02, z: handR.z + fw.z * 0.04 }, human.yaw, pitch, roll, 0.076, 0.026, 0.048, STEEL_DARK);
        Rig.drawHi(renderer, handL, human.yaw, 0, 0, 0.084, 0.076, 0.092, SKIN);

        const gunRaw = {
          x: (handL.x - handR.x) + fw.x * 0.14,
          y: (handL.y - handR.y) + cockAmt * 0.22 + recoil * 0.09,
          z: (handL.z - handR.z) + fw.z * 0.14
        };
        const gLen = Math.hypot(gunRaw.x, gunRaw.y, gunRaw.z) || 1;
        const gunDir = { x: gunRaw.x / gLen, y: gunRaw.y / gLen, z: gunRaw.z / gLen };
        drawShotgunProp(renderer, handR, gunDir, up, rt, cockAmt);

        // Inactive CHAINSAW strapped flush across back (blade pointing DOWN inside blade cover)
        const sawBackPos = xform(0.105, 1.42, -0.148);
        const sawBackDir = dirX(-0.48, -0.87, -0.05);
        const sawBackSide = dirX(-0.87, 0.48, 0);
        const sawBackUp = dirX(0, 0.05, -0.99);
        drawChainsawProp(renderer, sawBackPos, sawBackDir, sawBackUp, sawBackSide, 0, true, time);
      }
    }
  });
})();
