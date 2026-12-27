window.Kaiju3D = window.Kaiju3D || {};

/**
 * Mothra (Queen of the Monsters) — Classic Showa/Heisei Toho film design featuring
 * deeply curved, vaulted 3D four-wing stained-glass silkmoth wings (10-bay curved forewings
 * & 7-bay rounded hindwings with silky aerodynamic trailing-edge wave, black margins & veins,
 * organic vermilion-orange & sunburst-yellow mosaic bands, white apical spots, and giant
 * black-ringed circular eyespots), fluffy snowy-white pronotum fur collar, plush striped
 * abdomen, clearly sculpted insect mouthparts (mandibles, fuzzy labial palps & coiled proboscis),
 * sapphire compound eyes, broad golden-amber curved fern-plume antennae, and six jointed legs.
 */
(function () {
  const S = 1.65;
  const V = 1.14;
  const SY = S * V;
  const SIDE_PAIR = [-1, 1];

  // 11-rib deeply curved classic silkmoth forewing contour: [spanU, fwdV, medScale, basScale]
  // Sweeps convexly forward from the shoulder into a lush rounded falcate apex & full outer curve
  const FORE_RIBS = [
    [24,  21, 0.86, 0.56], // R0: convex leading shoulder curve
    [49,  31, 0.85, 0.56], // R1: arched mid-costa
    [74,  34, 0.83, 0.54], // R2: high forward costal sweep
    [95,  29, 0.79, 0.50], // R3: pre-apical black hood curve
    [106, 17, 0.78, 0.49], // R4: broad rounded falcate forewing apex
    [104,  2, 0.84, 0.55], // R5: upper convex outer margin
    [95, -11, 0.89, 0.59], // R6: mid outer curve
    [80, -21, 0.90, 0.60], // R7: lower outer curve
    [59, -26, 0.90, 0.59], // R8: full rounded tornus
    [34, -24, 0.89, 0.58], // R9: inner trailing lobe
    [10, -15, 0.88, 0.58]  // R10: axillary trailing root
  ];

  // Vibrant classic Toho stained-glass mosaic colors across the 10 forewing bays
  const FORE_MEDIAL_RGB = [
    [0.95, 0.44, 0.09], // Bay 0: inner costal amber-orange
    [0.94, 0.36, 0.08], // Bay 1: mid costal flame-orange
    [0.88, 0.20, 0.07], // Bay 2: pre-apical deep vermilion
    [0.86, 0.17, 0.07], // Bay 3: apical crimson-vermilion
    [0.95, 0.32, 0.08], // Bay 4: upper outer flame-vermilion
    [0.98, 0.48, 0.10], // Bay 5: central marigold-orange
    [0.93, 0.26, 0.07], // Bay 6: mid-lower vermilion
    [0.88, 0.19, 0.07], // Bay 7: lower crimson-vermilion
    [0.96, 0.42, 0.09], // Bay 8: tornus flame-orange
    [0.92, 0.34, 0.08]  // Bay 9: trailing warm vermilion
  ];

  const FORE_BASAL_RGB = [
    [0.99, 0.82, 0.18],
    [0.98, 0.78, 0.16],
    [0.99, 0.80, 0.17],
    [0.97, 0.74, 0.15],
    [0.99, 0.82, 0.18],
    [0.98, 0.76, 0.16],
    [0.99, 0.80, 0.17],
    [0.97, 0.72, 0.14],
    [0.98, 0.76, 0.16],
    [0.94, 0.66, 0.14]
  ];

  // Classic snowy-white sub-apical wingtip spots nested cleanly inside bays [bayIdx, radFrac, angFrac, sizeU, sizeV]
  const FORE_WHITE_SPOTS = [
    [2, 0.86, 0.62, 6.2, 3.8],
    [3, 0.85, 0.55, 7.6, 4.4],
    [4, 0.87, 0.45, 6.8, 4.0],
    [5, 0.89, 0.38, 5.2, 3.2]
  ];

  // 8-rib deeply rounded hindwing contour: [spanU, fwdV, medScale, basScale]
  const HIND_RIBS = [
    [48,  -3, 0.88, 0.55], // H0: leading hindwing costa tucked smoothly under forewing
    [66, -11, 0.87, 0.55], // H1: upper rounded shoulder curve
    [72, -23, 0.85, 0.53], // H2: rounded outer hindwing crest
    [66, -35, 0.86, 0.54], // H3: outer-posterior convex curve
    [53, -44, 0.87, 0.55], // H4: deep rounded posterior lobe
    [36, -48, 0.88, 0.55], // H5: inner-posterior silkmoth curve
    [20, -43, 0.88, 0.55], // H6: lower anal lobe
    [8,  -31, 0.88, 0.54]  // H7: inner anal margin beside abdomen
  ];

  const HIND_MEDIAL_RGB = [
    [0.96, 0.45, 0.09],
    [0.90, 0.21, 0.07],
    [0.96, 0.36, 0.08],
    [0.88, 0.19, 0.07],
    [0.95, 0.38, 0.08],
    [0.91, 0.24, 0.07],
    [0.94, 0.40, 0.09]
  ];

  const HIND_BASAL_RGB = [
    [0.98, 0.78, 0.17],
    [0.99, 0.82, 0.18],
    [0.97, 0.74, 0.15],
    [0.99, 0.80, 0.17],
    [0.98, 0.76, 0.16],
    [0.96, 0.70, 0.14],
    [0.94, 0.66, 0.14]
  ];

  // Pre-allocated scratch buffers for zero per-frame heap allocations in render3D
  const fOuterX = new Float32Array(11), fOuterY = new Float32Array(11), fOuterZ = new Float32Array(11);
  const fMedX = new Float32Array(11),   fMedY = new Float32Array(11),   fMedZ = new Float32Array(11);
  const fBasX = new Float32Array(11),   fBasY = new Float32Array(11),   fBasZ = new Float32Array(11);

  const hOuterX = new Float32Array(8),  hOuterY = new Float32Array(8),  hOuterZ = new Float32Array(8);
  const hMedX = new Float32Array(8),    hMedY = new Float32Array(8),    hMedZ = new Float32Array(8);
  const hBasX = new Float32Array(8),    hBasY = new Float32Array(8),    hBasZ = new Float32Array(8);

  const antX = new Float32Array(5), antY = new Float32Array(5), antZ = new Float32Array(5);
  const bayNormalOut = { yaw: 0, pitch: 0, nx: 0, ny: 1, nz: 0 };

  function computeBayNormal(rx, ry, rz, ax, ay, az, bx, by, bz, side) {
    // Orient edges so cross product always points dorsally upward on both left & right wings
    let e1x, e1y, e1z, e2x, e2y, e2z;
    if (side === 1) {
      e1x = ax - rx; e1y = ay - ry; e1z = az - rz;
      e2x = bx - rx; e2y = by - ry; e2z = bz - rz;
    } else {
      e1x = bx - rx; e1y = by - ry; e1z = bz - rz;
      e2x = ax - rx; e2y = ay - ry; e2z = az - rz;
    }
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    bayNormalOut.nx = nx;
    bayNormalOut.ny = ny;
    bayNormalOut.nz = nz;
    bayNormalOut.yaw = Math.atan2(nx, nz);
    bayNormalOut.pitch = Math.atan2(Math.hypot(nx, nz), ny);
    return bayNormalOut;
  }

  function drawDorsalTri(Wings, renderer, side, rx, ry, rz, ax, ay, az, bx, by, bz, thick, r, g, b, em) {
    if (side === 1) {
      Wings.drawMembrane(renderer, rx, ry, rz, ax, ay, az, bx, by, bz, thick, r, g, b, em);
    } else {
      Wings.drawMembrane(renderer, rx, ry, rz, bx, by, bz, ax, ay, az, thick, r, g, b, em);
    }
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'mothra',
    name: 'Mothra',
    title: 'Queen of the Monsters',
    description: 'Classic Toho guardian moth with curved stained-glass vermilion & gold wings, fluffy white fur collar, feathered golden antennae, Silk String Shot, and Antennae Laser Beams.',
    capabilities: {
      canFly: true,
      maxAltitude: 245,
      cruiseAltitude: 182,
      ascendSpeed: 152,
      flySpeedMultiplier: 1.65
    },
    stats: {
      weightClass: 'light',
      speed: 62,
      sprintSpeedMultiplier: 1.85,
      sprintCadenceMultiplier: 1.45,
      sprintStompDpsMultiplier: 1.7,
      ramImpactDamage: 35,
      ramImpactCooldown: 0.38,
      ramShake: 2.4,
      walkCadence: Math.PI,
      radius: 50,
      height: 146,
      mouthHeight: 68,
      sweepHeight: 54,
      meleeHeight: 84,
      maxEnergy: 200,
      energyRegen: 18,
      stompDps: 14,
      footstepShake: 3.0,
      footstepShakeDuration: 0.20,
      tailSegments: 6,
      tailSegmentLength: 10.5,
      tailBaseY: 36,
      cameraDistanceY: 455,
      cameraDistanceZ: 405,
      cameraTargetY: 54
    },
    theme: {
      primaryColor: '#ea580c',
      accentColor: '#facc15'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'laser',
        beamCount: 2,
        key: 'B',
        id: 'prism-antennae-lasers',
        name: 'Prism Antennae Lasers',
        description: 'Project twin converging radiant golden-amber Toho laser beams from Mothra’s feathered antennae.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 12,
        chargeDuration: 0.42,
        fireDuration: 2.45,
        range: 860,
        beamRadius: 12,
        dps: 335,
        coreRgb: [1.0, 0.99, 0.86],
        glowRgb: [1.0, 0.76, 0.18]
      },
      sweep: {
        kind: 'sweep',
        key: 'T',
        id: 'golden-powder-cyclone',
        name: 'Golden Scale Cyclone',
        description: 'Release dazzling reflective golden wing-scales in a massive destructive cyclone.',
        cooldown: 1.7,
        energyCost: 18,
        animDuration: 0.50,
        arcRadians: Math.PI * 1.9,
        range: 295,
        verticalReach: 235,
        damage: 155,
        shake: 9.5,
        glowRgb: [1.0, 0.86, 0.24]
      },
      melee: {
        kind: 'silkShot',
        key: 'Left Click',
        id: 'silk-string-shot',
        name: 'Silk String Shot',
        description: 'Spit a high-pressure multi-strand silk string volley directly from Mothra’s mouth, ensnaring buildings and military units in sticky web.',
        cooldown: 0.58,
        energyCost: 8,
        animDuration: 0.56,
        range: 460,
        impactRadius: 92,
        damage: 150,
        shake: 3.6,
        glowRgb: [0.96, 0.97, 1.0]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'luminous-chorus',
        name: 'Luminous Chorus',
        description: 'Spread curved stained-glass wings wide in radiant golden glow and sing the sacred Mothra chorus.',
        cooldown: 2.5,
        energyCost: 0,
        animDuration: 1.70,
        shake: 4.0
      }
    },

    render3D(renderer, kaiju, time) {
      const Wings = window.Kaiju3D.Wings;
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.7)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const sweepAmt = kaiju.tailWhipTimer > 0
        ? Math.sin((1 - kaiju.tailWhipTimer / (kaiju.def.abilities.sweep?.animDuration || 0.50)) * Math.PI)
        : 0;
      const meleeAmt = kaiju.clawTimer > 0
        ? Math.sin((1 - kaiju.clawTimer / (kaiju.clawDuration || 0.44)) * Math.PI)
        : 0;

      const flyBlend = kaiju.perchedBuilding ? (kaiju.wingFlapIntensity || 0) : Math.min(1, kaiju.y / 40);
      const grounded = 1 - flyBlend;
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded;
      const rawStride = Math.sin(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const surfaceFloorY = (kaiju.perchedBuilding && !kaiju.isFlying) ? kaiju.y : 0;
      const flightBob = flyBlend * (-Math.cos(kaiju.wingPhase - 0.35)) * 2.6 * S;
      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * grounded * Math.max(0, 1 - roarAmt - sweepAmt - meleeAmt);
      const breathIn = (Math.sin(time * 2.2) * 0.5 + 0.5) * idleBlend;
      const chestExpand = 1 + breathIn * 0.042;
      const idleBreath = breathIn * 1.35 * S;
      const baseY = kaiju.y + flightBob + idleBreath * 0.72;

      const bodyPitch = 0.16 * flyBlend + 0.14 * sprintInt + 0.05 * walkInt - roarAmt * 0.24 + meleeAmt * 0.14;
      const bodyRoll = (kaiju.roll || 0) + stride * 0.035;
      const bodyYaw = kaiju.yaw - stride * 0.045;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bpCos = Math.cos(bodyPitch), bpSin = Math.sin(bodyPitch);
      const bFwdX = sinY * bpCos, bFwdY = -bpSin, bFwdZ = cosY * bpCos;
      const bUpX = sinY * bpSin, bUpY = bpCos, bUpZ = cosY * bpSin;

      const bodyX = kaiju.x;
      const bodyZ = kaiju.z;
      const thoraxY = baseY + (18.5 + flyBlend * 14.5) * SY;

      // Ground / rooftop shadow
      const shadowScale = kaiju.perchedBuilding ? 0.96 : Math.max(0.36, 1 - kaiju.y / 390);
      renderer.pushCylinder(
        bodyX, surfaceFloorY + 0.45, bodyZ,
        0, 0, 0,
        62 * S * shadowScale, 0.3, 54 * S * shadowScale,
        0.03, 0.04, 0.06, 0.38 * shadowScale, 0
      );

      const glowBoost = Math.min(1, roarAmt * 0.85 + beamRatio * 0.65 + sweepAmt * 0.90);

      // =========================================================================
      // 1. PLUMP SEGMENTED FUZZY ABDOMEN (Classic dark-chocolate & tawny-gold bands)
      // =========================================================================
      const abWave = Math.sin(kaiju.wingPhase - 0.85) * 1.6 * flyBlend;
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const aftDist = (4.5 + t * 35.5) * S;
        const droop = (-1.4 - Math.pow(t, 1.35) * (5.2 + grounded * 2.2) + abWave * t) * SY;
        const ax = bodyX - bFwdX * aftDist + bUpX * droop;
        const ay = Math.max(surfaceFloorY + 4.2 * S, thoraxY - bFwdY * aftDist + bUpY * droop);
        const az = bodyZ - bFwdZ * aftDist + bUpZ * droop;

        const profile = Math.sin(t * Math.PI * 0.76 + 0.46);
        const rx = (15.4 * profile + 1.8) * S;
        const ry = (13.6 * profile + 1.6) * SY;
        const rz = (13.8 * profile + 2.2) * S;

        const isGoldBand = (i % 2 === 1);
        const segR = isGoldBand ? 0.88 : 0.23;
        const segG = isGoldBand ? 0.63 : 0.12;
        const segB = isGoldBand ? 0.25 : 0.07;
        const segEm = (isGoldBand ? 0.08 : 0.02) + glowBoost * 0.22;

        renderer.pushHiSphere(ax, ay, az, rx * 2.0, ry * 1.9, rz * 2.05, segR, segG, segB, 1, segEm, bodyYaw, bodyPitch + 0.10 * t, bodyRoll);

        if (i < 6) {
          renderer.pushSphere(
            ax - bUpX * (ry * 0.36), Math.max(surfaceFloorY + 2.8 * S, ay - bUpY * (ry * 0.36)), az - bUpZ * (ry * 0.36),
            rx * 1.68, ry * 1.18, rz * 1.72,
            0.90, 0.84, 0.70, 1, 0.05, bodyYaw, bodyPitch + 0.10 * t, bodyRoll
          );
          for (const side of SIDE_PAIR) {
            renderer.pushSphere(
              ax + rightX * (side * rx * 0.76), ay - bUpY * (ry * 0.06), az + rightZ * (side * rx * 0.76),
              rx * 0.68, ry * 0.72, rz * 0.86,
              isGoldBand ? 0.92 : 0.34, isGoldBand ? 0.72 : 0.19, isGoldBand ? 0.36 : 0.10,
              1, segEm, bodyYaw, bodyPitch, bodyRoll
            );
          }
        }
      }

      // =========================================================================
      // 2. VELVETY CHESTNUT THORAX & SNOWY-WHITE PRONOTUM FUR RUFF COLLAR
      // =========================================================================
      const txMidX = bodyX + bFwdX * (3.8 * S);
      const txMidY = thoraxY + bFwdY * (3.8 * S);
      const txMidZ = bodyZ + bFwdZ * (3.8 * S);

      renderer.pushHiSphere(
        txMidX, txMidY, txMidZ,
        29.5 * S * chestExpand, 24.5 * SY * (1 + breathIn * 0.03), 32.0 * S * chestExpand,
        0.38, 0.19, 0.09, 1, 0.05 + glowBoost * 0.14, bodyYaw, bodyPitch, bodyRoll
      );
      renderer.pushHiSphere(
        txMidX + bUpX * (3.2 * SY) - bFwdX * (1.2 * S),
        txMidY + bUpY * (3.2 * SY) - bFwdY * (1.2 * S),
        txMidZ + bUpZ * (3.2 * SY) - bFwdZ * (1.2 * S),
        24.0 * S, 19.5 * SY, 25.5 * S,
        0.78, 0.52, 0.18, 1, 0.08 + glowBoost * 0.18, bodyYaw, bodyPitch, bodyRoll
      );

      // Plush creamy-white ventral sternum fur cushion
      renderer.pushSphere(
        txMidX - bUpX * (5.6 * SY) + bFwdX * (2.5 * S),
        txMidY - bUpY * (5.6 * SY) + bFwdY * (2.5 * S),
        txMidZ - bUpZ * (5.6 * SY) + bFwdZ * (2.5 * S),
        23.5 * S, 14.5 * SY, 26.5 * S,
        0.93, 0.90, 0.83, 1, 0.08, bodyYaw, bodyPitch, bodyRoll
      );

      // Iconic fluffy snowy-white pronotum fur collar encircling neck & shoulders
      const collarBaseX = bodyX + bFwdX * (11.5 * S) + bUpX * (1.6 * SY);
      const collarBaseY = thoraxY + bFwdY * (11.5 * S) + bUpY * (1.6 * SY);
      const collarBaseZ = bodyZ + bFwdZ * (11.5 * S) + bUpZ * (1.6 * SY);
      renderer.pushSphere(
        collarBaseX, collarBaseY, collarBaseZ,
        24.8 * S, 21.0 * SY, 14.2 * S,
        0.95, 0.93, 0.87, 1, 0.12 + glowBoost * 0.14, bodyYaw, bodyPitch, bodyRoll
      );
      for (let c = -3; c <= 3; c++) {
        const ang = (c / 3) * 1.28;
        const cLat = Math.sin(ang) * 10.6 * S;
        const cUp = Math.cos(ang) * 7.8 * SY - 0.6 * SY;
        const cFwd = -Math.abs(c) * 0.75 * S;
        renderer.pushSphere(
          collarBaseX + rightX * cLat + bUpX * cUp + bFwdX * cFwd,
          collarBaseY + bUpY * cUp + bFwdY * cFwd,
          collarBaseZ + rightZ * cLat + bUpZ * cUp + bFwdZ * cFwd,
          10.6 * S, 9.6 * SY, 9.8 * S,
          0.96, 0.94, 0.89, 1, 0.12 + glowBoost * 0.15, bodyYaw, bodyPitch, bodyRoll
        );
      }

      // =========================================================================
      // 3. SIX ARTICULATED JOINTED MOTH LEGS (Perch/walk on ground, tuck in flight)
      // =========================================================================
      for (const side of SIDE_PAIR) {
        for (let l = 0; l < 3; l++) {
          const legFwdOff = (9.2 - l * 6.4) * S;
          const legStep = ((l === 1) ? -stride : stride) * (side === 1 ? 1 : -1);
          const swingLift = Math.max(0, ((l === 1) ? -Math.cos(kaiju.walkPhase) : Math.cos(kaiju.walkPhase)) * side) * walkInt * 2.4 * SY;

          const coxaX = bodyX + bFwdX * legFwdOff + rightX * (side * (6.2 + l * 0.5) * S) - bUpX * (7.2 * SY);
          const coxaY = thoraxY + bFwdY * legFwdOff - bUpY * (7.2 * SY);
          const coxaZ = bodyZ + bFwdZ * legFwdOff + rightZ * (side * (6.2 + l * 0.5) * S) - bUpZ * (7.2 * SY);

          renderer.pushSphere(coxaX, coxaY, coxaZ, 5.4 * S, 4.8 * SY, 5.6 * S, 0.93, 0.89, 0.80, 1, 0.06, bodyYaw);

          const femLat = side * ((12.5 + l * 1.2) * grounded + (5.2 + l * 0.4) * flyBlend) * S;
          const femFwd = ((3.4 - l * 3.0 + legStep * 2.8) * grounded + (-4.2 - l * 2.2) * flyBlend) * S;
          const femUp = ((-3.8 * grounded + 1.2 * flyBlend) * SY) + swingLift * 0.5;

          const kneeX = coxaX + rightX * femLat + bFwdX * femFwd + bUpX * femUp;
          const kneeY = Math.max(surfaceFloorY + 3.2 * S, coxaY + bFwdY * femFwd + bUpY * femUp);
          const kneeZ = coxaZ + rightZ * femLat + bFwdZ * femFwd + bUpZ * femUp;

          const footLat = side * ((15.8 + l * 1.6) * grounded + (3.8 + l * 0.5) * flyBlend) * S;
          const footFwd = ((5.0 - l * 4.4 + legStep * 4.6) * grounded + (-11.5 - l * 3.0) * flyBlend) * S;
          const groundFootY = surfaceFloorY + 1.1 * SY + swingLift;
          const tuckedFootY = coxaY + bFwdY * footFwd - bUpY * (1.8 * SY);

          const footX = coxaX + rightX * footLat + bFwdX * footFwd;
          const footY = groundFootY * grounded + tuckedFootY * flyBlend;
          const footZ = coxaZ + rightZ * footLat + bFwdZ * footFwd;

          Wings.drawBone(renderer, coxaX, coxaY, coxaZ, kneeX, kneeY, kneeZ, 1.35 * S, 0.24, 0.13, 0.08, 0.02);
          renderer.pushSphere(kneeX, kneeY, kneeZ, 3.3 * S, 3.3 * S, 3.3 * S, 0.28, 0.15, 0.09, 1, 0.02, bodyYaw);
          Wings.drawBone(renderer, kneeX, kneeY, kneeZ, footX, footY, footZ, 1.05 * S, 0.20, 0.10, 0.06, 0.02);

          const clawYaw = bodyYaw + side * (0.55 * grounded + 0.12 * flyBlend);
          const clawPitch = 1.62 * grounded + 2.55 * flyBlend;
          renderer.pushClaw(
            footX, footY, footZ,
            clawYaw, clawPitch, 0,
            1.15 * S, 3.8 * S, 1.15 * S,
            0.14, 0.08, 0.06, 1, 0
          );
        }
      }

      // =========================================================================
      // 4. CURVED 3D VAULTED SILKMOTH WINGS (10-bay Forewings + 7-bay Hindwings)
      //    Features smooth convex costal curves, vaulted airfoil dome camber,
      //    continuous aerodynamic phase wave, and flush bay-aligned eyespots.
      // =========================================================================
      const phase = kaiju.wingPhase;
      const stroke = Math.max(flyBlend, sweepAmt * 0.95, roarAmt * 0.45);
      const idleWingBreath = (1 - stroke) * Math.sin(time * 2.2) * 0.055;
      const wingFloorY = surfaceFloorY + 4.0;
      const medEm = 0.18 + glowBoost * 0.56;
      const basEm = 0.24 + glowBoost * 0.58;

      for (const side of SIDE_PAIR) {
        // --- A. ROUNDED 7-BAY HINDWING (trailing silky wave tucked under forewing) ---
        const hRootX = bodyX + rightX * (side * 7.2 * S) - bFwdX * (3.6 * S) + bUpX * (3.0 * SY);
        const hRootY = thoraxY - bFwdY * (3.6 * S) + bUpY * (3.0 * SY);
        const hRootZ = bodyZ + rightZ * (side * 7.2 * S) - bFwdZ * (3.6 * S) + bUpZ * (3.0 * SY);

        for (let r = 0; r < 8; r++) {
          const rf = r / 7;
          // Continuous aerodynamic trailing wave flowing seamlessly from forewing trailing edge
          const rPhase = phase - (0.48 + rf * 0.42);
          const rBeat = Math.sin(rPhase);
          const rVel = Math.cos(rPhase);
          const domeCamber = Math.sin(rf * Math.PI) * (0.11 + 0.03 * grounded);
          const rElv = Math.max(-0.54, Math.min(0.84,
            (0.18 + roarAmt * 0.18) * (1 - stroke * 0.55)
            + idleWingBreath * (0.85 - rf * 0.2)
            + stroke * (0.04 + rBeat * 0.48)
            + domeCamber
          )) - side * bodyRoll;
          const rSweep = -0.04 + roarAmt * 0.06 - stroke * rVel * 0.07;
          const rTwist = bodyPitch - stroke * rVel * 0.11;

          const hHorizX = rightX * side * Math.cos(rSweep) + sinY * Math.sin(rSweep);
          const hHorizZ = rightZ * side * Math.cos(rSweep) + cosY * Math.sin(rSweep);
          const huX = hHorizX * Math.cos(rElv), huY = Math.sin(rElv), huZ = hHorizZ * Math.cos(rElv);

          const hf0X = sinY * Math.cos(rTwist), hf0Y = -Math.sin(rTwist), hf0Z = cosY * Math.cos(rTwist);
          const hDot = huX * hf0X + huY * hf0Y + huZ * hf0Z;
          let hvX = hf0X - huX * hDot, hvY = hf0Y - huY * hDot, hvZ = hf0Z - huZ * hDot;
          const hvLen = Math.hypot(hvX, hvY, hvZ) || 1;
          hvX /= hvLen; hvY /= hvLen; hvZ /= hvLen;

          const rib = HIND_RIBS[r];
          const uS = rib[0] * S, vS = rib[1] * S;
          const dx = huX * uS + hvX * vS;
          const dy = huY * uS + hvY * vS;
          const dz = huZ * uS + hvZ * vS;

          hOuterX[r] = hRootX + dx;
          hOuterY[r] = Math.max(wingFloorY, hRootY + dy);
          hOuterZ[r] = hRootZ + dz;

          const ms = rib[2], bs = rib[3];
          hMedX[r] = hRootX + dx * ms;
          hMedY[r] = Math.max(wingFloorY, hRootY + dy * ms);
          hMedZ[r] = hRootZ + dz * ms;

          hBasX[r] = hRootX + dx * bs;
          hBasY[r] = Math.max(wingFloorY, hRootY + dy * bs);
          hBasZ[r] = hRootZ + dz * bs;
        }

        for (let b = 0; b < 7; b++) {
          const mc = HIND_MEDIAL_RGB[b];
          const bc = HIND_BASAL_RGB[b];
          drawDorsalTri(Wings, renderer, side, hRootX, hRootY, hRootZ, hOuterX[b], hOuterY[b], hOuterZ[b], hOuterX[b + 1], hOuterY[b + 1], hOuterZ[b + 1],
            0.96 * S, 0.08, 0.06, 0.07, 0.03);
          drawDorsalTri(Wings, renderer, side, hRootX, hRootY, hRootZ, hMedX[b], hMedY[b], hMedZ[b], hMedX[b + 1], hMedY[b + 1], hMedZ[b + 1],
            1.30 * S, mc[0], mc[1], mc[2], medEm);
          drawDorsalTri(Wings, renderer, side, hRootX, hRootY, hRootZ, hBasX[b], hBasY[b], hBasZ[b], hBasX[b + 1], hBasY[b + 1], hBasZ[b + 1],
            1.60 * S, bc[0], bc[1], bc[2], basEm);
          // Curved stained-glass discal cross-vein
          Wings.drawBone(renderer, hBasX[b], hBasY[b], hBasZ[b], hBasX[b + 1], hBasY[b + 1], hBasZ[b + 1], 0.46 * S, 0.09, 0.07, 0.07, 0.03);
        }
        for (let r = 0; r < 7; r += 2) {
          Wings.drawBone(renderer, hRootX, hRootY, hRootZ, hOuterX[r], hOuterY[r], hOuterZ[r], r === 0 ? 0.64 * S : 0.46 * S, 0.09, 0.07, 0.07, 0.03);
        }

        // Hindwing circular eyespot aligned strictly to local curved bay 2 normal
        const hBay = 2;
        const hNorm = computeBayNormal(hRootX, hRootY, hRootZ, hOuterX[hBay], hOuterY[hBay], hOuterZ[hBay], hOuterX[hBay + 1], hOuterY[hBay + 1], hOuterZ[hBay + 1], side);
        const hSpotX = hRootX + ((hOuterX[hBay] - hRootX) * 0.48 + (hOuterX[hBay + 1] - hRootX) * 0.52) * 0.56;
        const hSpotY = hRootY + ((hOuterY[hBay] - hRootY) * 0.48 + (hOuterY[hBay + 1] - hRootY) * 0.52) * 0.56;
        const hSpotZ = hRootZ + ((hOuterZ[hBay] - hRootZ) * 0.48 + (hOuterZ[hBay + 1] - hRootZ) * 0.52) * 0.56;
        renderer.pushCylinder(hSpotX, hSpotY, hSpotZ, hNorm.yaw, hNorm.pitch, 0, 13.0 * S, 1.74 * S, 13.0 * S, 0.07, 0.05, 0.06, 1, 0.03);
        renderer.pushCylinder(hSpotX, hSpotY, hSpotZ, hNorm.yaw, hNorm.pitch, 0, 9.2 * S, 1.86 * S, 9.2 * S, 0.90, 0.19, 0.07, 1, medEm);
        renderer.pushCylinder(hSpotX, hSpotY, hSpotZ, hNorm.yaw, hNorm.pitch, 0, 5.2 * S, 1.98 * S, 5.2 * S, 0.99, 0.80, 0.18, 1, basEm);
        renderer.pushCylinder(hSpotX, hSpotY, hSpotZ, hNorm.yaw, hNorm.pitch, 0, 2.5 * S, 2.08 * S, 2.5 * S, 0.08, 0.06, 0.07, 1, 0.03);

        // --- B. GIANT CURVED 10-BAY FOREWING (Vaulted 3D Dome + Swept Silkmoth Curve) ---
        const fRootX = bodyX + rightX * (side * 8.0 * S) + bFwdX * (5.2 * S) + bUpX * (5.8 * SY);
        const fRootY = thoraxY + bFwdY * (5.2 * S) + bUpY * (5.8 * SY);
        const fRootZ = bodyZ + rightZ * (side * 8.0 * S) + bFwdZ * (5.2 * S) + bUpZ * (5.8 * SY);

        // Fluffy golden-tawny tegula shoulder tuft covering wing hinge
        renderer.pushSphere(fRootX, fRootY, fRootZ, 8.8 * S, 7.6 * SY, 11.2 * S, 0.86, 0.60, 0.22, 1, 0.10 + glowBoost * 0.16, bodyYaw, bodyPitch, bodyRoll);

        for (let r = 0; r < 11; r++) {
          const rf = r / 10;
          // Leading costa drives the stroke; mid-wing vaults smoothly; trailing edge flows in a silk wave
          const rPhase = phase - rf * 0.48;
          const rBeat = Math.sin(rPhase);
          const rVel = Math.cos(rPhase);
          const domeCamber = Math.sin(rf * Math.PI) * (0.14 + 0.04 * grounded);
          const tipArchDrop = (rf > 0.25 && rf < 0.72) ? Math.sin(((rf - 0.25) / 0.47) * Math.PI) * (-0.05 * grounded - 0.03 * Math.max(0, rVel) * stroke) : 0;
          const rElv = Math.max(-0.48, Math.min(0.94,
            (0.28 + roarAmt * 0.22) * (1 - stroke * 0.58)
            + idleWingBreath * (1.0 - rf * 0.22)
            + stroke * (0.12 + rBeat * 0.55)
            + domeCamber + tipArchDrop
          )) - side * bodyRoll;
          const rSweep = 0.05 + roarAmt * 0.10 + sweepAmt * 0.14 - stroke * rVel * 0.10 + Math.sin(rf * Math.PI) * 0.04;
          const rTwist = bodyPitch - stroke * rVel * 0.14;

          const fHorizX = rightX * side * Math.cos(rSweep) + sinY * Math.sin(rSweep);
          const fHorizZ = rightZ * side * Math.cos(rSweep) + cosY * Math.sin(rSweep);
          const fuX = fHorizX * Math.cos(rElv), fuY = Math.sin(rElv), fuZ = fHorizZ * Math.cos(rElv);

          const ff0X = sinY * Math.cos(rTwist), ff0Y = -Math.sin(rTwist), ff0Z = cosY * Math.cos(rTwist);
          const fDot = fuX * ff0X + fuY * ff0Y + fuZ * ff0Z;
          let fvX = ff0X - fuX * fDot, fvY = ff0Y - fuY * fDot, fvZ = ff0Z - fuZ * fDot;
          const fvLen = Math.hypot(fvX, fvY, fvZ) || 1;
          fvX /= fvLen; fvY /= fvLen; fvZ /= fvLen;

          const rib = FORE_RIBS[r];
          const uS = rib[0] * S, vS = rib[1] * S;
          const dx = fuX * uS + fvX * vS;
          const dy = fuY * uS + fvY * vS;
          const dz = fuZ * uS + fvZ * vS;

          fOuterX[r] = fRootX + dx;
          fOuterY[r] = Math.max(wingFloorY, fRootY + dy);
          fOuterZ[r] = fRootZ + dz;

          const ms = rib[2], bs = rib[3];
          fMedX[r] = fRootX + dx * ms;
          fMedY[r] = Math.max(wingFloorY, fRootY + dy * ms);
          fMedZ[r] = fRootZ + dz * ms;

          fBasX[r] = fRootX + dx * bs;
          fBasY[r] = Math.max(wingFloorY, fRootY + dy * bs);
          fBasZ[r] = fRootZ + dz * bs;
        }

        for (let b = 0; b < 10; b++) {
          const mc = FORE_MEDIAL_RGB[b];
          const bc = FORE_BASAL_RGB[b];
          // Tier 1: Curved jet-black outer margin
          drawDorsalTri(Wings, renderer, side, fRootX, fRootY, fRootZ, fOuterX[b], fOuterY[b], fOuterZ[b], fOuterX[b + 1], fOuterY[b + 1], fOuterZ[b + 1],
            1.04 * S, 0.08, 0.06, 0.07, 0.03);
          // Tier 2: Curved vermilion & flame-orange stained-glass bays
          drawDorsalTri(Wings, renderer, side, fRootX, fRootY, fRootZ, fMedX[b], fMedY[b], fMedZ[b], fMedX[b + 1], fMedY[b + 1], fMedZ[b + 1],
            1.38 * S, mc[0], mc[1], mc[2], medEm);
          // Tier 3: Curved sunburst golden-yellow inner wing field
          drawDorsalTri(Wings, renderer, side, fRootX, fRootY, fRootZ, fBasX[b], fBasY[b], fBasZ[b], fBasX[b + 1], fBasY[b + 1], fBasZ[b + 1],
            1.70 * S, bc[0], bc[1], bc[2], basEm);
          // Smooth curved black stained-glass cross-veins tracing the discal & outer bands
          Wings.drawBone(renderer, fBasX[b], fBasY[b], fBasZ[b], fBasX[b + 1], fBasY[b + 1], fBasZ[b + 1], 0.52 * S, 0.09, 0.07, 0.07, 0.03);
          Wings.drawBone(renderer, fMedX[b], fMedY[b], fMedZ[b], fMedX[b + 1], fMedY[b + 1], fMedZ[b + 1], 0.42 * S, 0.08, 0.06, 0.07, 0.03);
        }

        // Smoothly curved arched leading costal spar (Root -> R0 -> R1 -> R2 -> R3 -> R4) + radiating stained-glass veins
        Wings.drawBone(renderer, fRootX, fRootY, fRootZ, fOuterX[0], fOuterY[0], fOuterZ[0], 1.18 * S, 0.15, 0.10, 0.07, 0.04);
        Wings.drawBone(renderer, fOuterX[0], fOuterY[0], fOuterZ[0], fOuterX[1], fOuterY[1], fOuterZ[1], 1.06 * S, 0.13, 0.09, 0.07, 0.04);
        Wings.drawBone(renderer, fOuterX[1], fOuterY[1], fOuterZ[1], fOuterX[2], fOuterY[2], fOuterZ[2], 0.94 * S, 0.12, 0.08, 0.07, 0.04);
        Wings.drawBone(renderer, fOuterX[2], fOuterY[2], fOuterZ[2], fOuterX[3], fOuterY[3], fOuterZ[3], 0.80 * S, 0.11, 0.07, 0.07, 0.03);
        Wings.drawBone(renderer, fOuterX[3], fOuterY[3], fOuterZ[3], fOuterX[4], fOuterY[4], fOuterZ[4], 0.66 * S, 0.10, 0.07, 0.07, 0.03);
        for (let r = 2; r < 10; r += 2) {
          Wings.drawBone(renderer, fRootX, fRootY, fRootZ, fOuterX[r], fOuterY[r], fOuterZ[r], 0.52 * S, 0.09, 0.07, 0.07, 0.03);
        }

        // Classic snowy-white sub-apical spots aligned strictly to each local curved wingtip bay
        for (let ws = 0; ws < FORE_WHITE_SPOTS.length; ws++) {
          const sp = FORE_WHITE_SPOTS[ws];
          const bIdx = sp[0], rFrac = sp[1], aFrac = sp[2];
          const wNorm = computeBayNormal(fRootX, fRootY, fRootZ, fOuterX[bIdx], fOuterY[bIdx], fOuterZ[bIdx], fOuterX[bIdx + 1], fOuterY[bIdx + 1], fOuterZ[bIdx + 1], side);
          const wx = fRootX + ((fOuterX[bIdx] - fRootX) * (1 - aFrac) + (fOuterX[bIdx + 1] - fRootX) * aFrac) * rFrac;
          const wy = fRootY + ((fOuterY[bIdx] - fRootY) * (1 - aFrac) + (fOuterY[bIdx + 1] - fRootY) * aFrac) * rFrac;
          const wz = fRootZ + ((fOuterZ[bIdx] - fRootZ) * (1 - aFrac) + (fOuterZ[bIdx + 1] - fRootZ) * aFrac) * rFrac;
          renderer.pushCylinder(wx, wy, wz, wNorm.yaw, wNorm.pitch, 0, sp[3] * S, 1.54 * S, sp[4] * S, 0.97, 0.96, 0.91, 1, 0.25 + glowBoost * 0.45);
        }

        // Iconic giant circular black-ringed Forewing Eyespot locked flush onto curved mid-disc bay 5
        const oBay = 5;
        const oNorm = computeBayNormal(fRootX, fRootY, fRootZ, fOuterX[oBay], fOuterY[oBay], fOuterZ[oBay], fOuterX[oBay + 1], fOuterY[oBay + 1], fOuterZ[oBay + 1], side);
        const ocX = fRootX + ((fOuterX[oBay] - fRootX) * 0.55 + (fOuterX[oBay + 1] - fRootX) * 0.45) * 0.48;
        const ocY = fRootY + ((fOuterY[oBay] - fRootY) * 0.55 + (fOuterY[oBay + 1] - fRootY) * 0.45) * 0.48;
        const ocZ = fRootZ + ((fOuterZ[oBay] - fRootZ) * 0.55 + (fOuterZ[oBay + 1] - fRootZ) * 0.45) * 0.48;
        renderer.pushCylinder(ocX, ocY, ocZ, oNorm.yaw, oNorm.pitch, 0, 21.5 * S, 1.84 * S, 21.5 * S, 0.07, 0.05, 0.06, 1, 0.03);
        renderer.pushCylinder(ocX, ocY, ocZ, oNorm.yaw, oNorm.pitch, 0, 16.0 * S, 1.96 * S, 16.0 * S, 0.90, 0.18, 0.07, 1, medEm);
        renderer.pushCylinder(ocX, ocY, ocZ, oNorm.yaw, oNorm.pitch, 0, 10.6 * S, 2.08 * S, 10.6 * S, 0.99, 0.82, 0.18, 1, basEm);
        renderer.pushCylinder(ocX, ocY, ocZ, oNorm.yaw, oNorm.pitch, 0, 5.8 * S, 2.20 * S, 5.8 * S, 0.08, 0.06, 0.07, 1, 0.03);

        // Crisp white eyespot pupil crescent highlight shifted slightly outward along bay 5
        const hiX = fRootX + ((fOuterX[oBay] - fRootX) * 0.58 + (fOuterX[oBay + 1] - fRootX) * 0.42) * 0.50;
        const hiY = fRootY + ((fOuterY[oBay] - fRootY) * 0.58 + (fOuterY[oBay + 1] - fRootY) * 0.42) * 0.50;
        const hiZ = fRootZ + ((fOuterZ[oBay] - fRootZ) * 0.58 + (fOuterZ[oBay + 1] - fRootZ) * 0.42) * 0.50;
        renderer.pushCylinder(hiX, hiY, hiZ, oNorm.yaw, oNorm.pitch, 0, 2.4 * S, 2.30 * S, 2.4 * S, 0.98, 0.97, 0.94, 1, 0.42 + glowBoost * 0.45);
      }

      // =========================================================================
      // 5. CLASSIC FILM HEAD, CLEAR MOUTHPARTS, SAPPHIRE EYES & GOLDEN PLUME ANTENNAE
      // =========================================================================
      const headPitch = bodyPitch - roarAmt * 0.14 - beamRatio * 0.08;
      const hpCos = Math.cos(headPitch), hpSin = Math.sin(headPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

      const hx = bodyX + bFwdX * (17.2 * S) + bUpX * (2.2 * SY);
      const hy = thoraxY + bFwdY * (17.2 * S) + bUpY * (2.2 * SY);
      const hz = bodyZ + bFwdZ * (17.2 * S) + bUpZ * (2.2 * SY);

      // Dark umber chitin head capsule & snowy-white fluffy forehead brow crest
      renderer.pushHiSphere(hx, hy, hz, 16.0 * S, 13.8 * SY, 15.8 * S, 0.25, 0.14, 0.08, 1, 0.04, bodyYaw, headPitch, bodyRoll);
      renderer.pushSphere(
        hx + hUpX * (4.8 * SY) + hFwdX * (1.0 * S),
        hy + hUpY * (4.8 * SY) + hFwdY * (1.0 * S),
        hz + hUpZ * (4.8 * SY) + hFwdZ * (1.0 * S),
        12.4 * S, 7.2 * SY, 11.4 * S,
        0.96, 0.94, 0.89, 1, 0.12 + glowBoost * 0.15, bodyYaw, headPitch, bodyRoll
      );

      // --- CLEAR CLASSIC MOTHRA MOUTHPARTS (Unobstructed below eyes & white brow!) ---
      const silkAmt = kaiju.activeSilkShot
        ? Math.sin(Math.min(1, kaiju.activeSilkShot.elapsed / (kaiju.activeSilkShot.duration || 0.56)) * Math.PI)
        : meleeAmt;
      const jawFlex = Math.max(roarAmt * 0.95, silkAmt * 1.18) + Math.sin(time * 3.2) * 0.08;

      // 5a. Sculpted bronze-amber upper clypeus/labrum lip shield & recessed dark oral cavity
      const labX = hx + hFwdX * (7.2 * S) - hUpX * (1.6 * SY);
      const labY = hy + hFwdY * (7.2 * S) - hUpY * (1.6 * SY);
      const labZ = hz + hFwdZ * (7.2 * S) - hUpZ * (1.6 * SY);
      renderer.pushSphere(labX, labY, labZ, 7.4 * S, 3.6 * SY, 5.0 * S, 0.42, 0.23, 0.11, 1, 0.06, bodyYaw, headPitch, bodyRoll);

      const mouthCavX = hx + hFwdX * (6.6 * S) - hUpX * (4.2 * SY);
      const mouthCavY = hy + hFwdY * (6.6 * S) - hUpY * (4.2 * SY);
      const mouthCavZ = hz + hFwdZ * (6.6 * S) - hUpZ * (4.2 * SY);
      renderer.pushSphere(mouthCavX, mouthCavY, mouthCavZ, 5.6 * S, 4.4 * SY, 4.6 * S, 0.09, 0.04, 0.03, 1, 0, bodyYaw, headPitch, bodyRoll);

      // 5b. Central coiled golden-bronze silkmoth proboscis (haustellum) — Silk String Shot emitter!
      const probDrop = (5.0 + jawFlex * 1.2) * SY;
      const probFwd = (8.2 + jawFlex * 1.3 + silkAmt * 2.2) * S;
      const p1X = hx + hFwdX * probFwd - hUpX * probDrop;
      const p1Y = hy + hFwdY * probFwd - hUpY * probDrop;
      const p1Z = hz + hFwdZ * probFwd - hUpZ * probDrop;
      renderer.pushSphere(p1X, p1Y, p1Z, 2.8 * S, 3.2 * SY, 3.2 * S, 0.56 + silkAmt * 0.36, 0.34 + silkAmt * 0.56, 0.14 + silkAmt * 0.78, 1, 0.08 + roarAmt * 0.16 + silkAmt * 0.45, bodyYaw, headPitch, bodyRoll);
      renderer.pushSphere(
        p1X + hFwdX * (0.9 * S) - hUpX * (1.3 * SY),
        p1Y + hFwdY * (0.9 * S) - hUpY * (1.3 * SY),
        p1Z + hFwdZ * (0.9 * S) - hUpZ * (1.3 * SY),
        1.9 * S, 2.2 * SY, 2.3 * S,
        0.74 + silkAmt * 0.24, 0.50 + silkAmt * 0.46, 0.22 + silkAmt * 0.74, 1, 0.10 + roarAmt * 0.20 + silkAmt * 0.52, bodyYaw, headPitch, bodyRoll
      );

      for (let sIdx = 0; sIdx < 2; sIdx++) {
        const side = sIdx === 0 ? -1 : 1;

        // Fluffy white side cheek ruff placed behind/beside eyes so lower mouthparts stay 100% clear
        renderer.pushSphere(
          hx + rightX * (side * 6.4 * S) - hUpX * (1.2 * SY) + hFwdX * (0.4 * S),
          hy - hUpY * (1.2 * SY) + hFwdY * (0.4 * S),
          hz + rightZ * (side * 6.4 * S) - hUpZ * (1.2 * SY) + hFwdZ * (0.4 * S),
          5.8 * S, 5.4 * SY, 5.8 * S,
          0.94, 0.91, 0.85, 1, 0.10, bodyYaw, headPitch, bodyRoll
        );

        // 5c. Prominent paired curved chitinous mandibles with warm ivory-gold inner biting tips
        const mandLat = side * (2.6 + jawFlex * 1.45) * S;
        const mandBaseX = hx + rightX * mandLat + hFwdX * (7.2 * S) - hUpX * (3.8 * SY);
        const mandBaseY = hy + hFwdY * (7.2 * S) - hUpY * (3.8 * SY);
        const mandBaseZ = hz + rightZ * mandLat + hFwdZ * (7.2 * S) - hUpZ * (3.8 * SY);
        renderer.pushSphere(mandBaseX, mandBaseY, mandBaseZ, 2.9 * S, 2.6 * SY, 3.2 * S, 0.42, 0.23, 0.10, 1, 0.06, bodyYaw, headPitch, 0);
        renderer.pushClaw(
          mandBaseX + hFwdX * (1.2 * S) - hUpX * (0.6 * SY),
          mandBaseY + hFwdY * (1.2 * S) - hUpY * (0.6 * SY),
          mandBaseZ + hFwdZ * (1.2 * S) - hUpZ * (0.6 * SY),
          bodyYaw - side * (0.48 - jawFlex * 0.28), 1.62 + headPitch + jawFlex * 0.14, side * 0.22,
          1.45 * S, 4.4 * S, 1.45 * S,
          0.74, 0.54, 0.26, 1, 0.08
        );

        // 5d. Paired 2-segment fuzzy tawny-gold labial palps flanking the mandibles (classic Toho detail!)
        const palp0X = hx + rightX * (side * 4.4 * S) + hFwdX * (5.6 * S) - hUpX * (4.0 * SY);
        const palp0Y = hy + hFwdY * (5.6 * S) - hUpY * (4.0 * SY);
        const palp0Z = hz + rightZ * (side * 4.4 * S) + hFwdZ * (5.6 * S) - hUpZ * (4.0 * SY);

        const palp1X = palp0X + rightX * (side * (1.4 + jawFlex * 0.8) * S) + hFwdX * (3.6 * S) - hUpX * (2.6 * SY);
        const palp1Y = palp0Y + hFwdY * (3.6 * S) - hUpY * (2.6 * SY);
        const palp1Z = palp0Z + rightZ * (side * (1.4 + jawFlex * 0.8) * S) + hFwdZ * (3.6 * S) - hUpZ * (2.6 * SY);

        const palp2X = palp1X + rightX * (side * (0.2 + jawFlex * 0.6) * S) + hFwdX * (2.8 * S) - hUpX * (1.2 * SY);
        const palp2Y = palp1Y + hFwdY * (2.8 * S) - hUpY * (1.2 * SY);
        const palp2Z = palp1Z + rightZ * (side * (0.2 + jawFlex * 0.6) * S) + hFwdZ * (2.8 * S) - hUpZ * (1.2 * SY);

        Wings.drawBone(renderer, palp0X, palp0Y, palp0Z, palp1X, palp1Y, palp1Z, 1.15 * S, 0.54, 0.32, 0.14, 0.06);
        Wings.drawBone(renderer, palp1X, palp1Y, palp1Z, palp2X, palp2Y, palp2Z, 0.88 * S, 0.78, 0.56, 0.24, 0.08);
        renderer.pushSphere(palp2X, palp2Y, palp2Z, 2.0 * S, 1.9 * SY, 2.2 * S, 0.88, 0.68, 0.34, 1, 0.10, bodyYaw);

        // Large glossy sapphire-cerulean compound eye domes + bright sky-blue facet sheen
        const eyeX = hx + rightX * (side * 5.8 * S) + hFwdX * (3.8 * S) + hUpX * (1.2 * SY);
        const eyeY = hy + hFwdY * (3.8 * S) + hUpY * (1.2 * SY);
        const eyeZ = hz + rightZ * (side * 5.8 * S) + hFwdZ * (3.8 * S) + hUpZ * (1.2 * SY);
        const eyeEm = Math.min(1, 0.48 + beamRatio * 0.36 + roarAmt * 0.32);
        renderer.pushSphere(eyeX, eyeY, eyeZ, 7.6 * S, 8.2 * SY, 8.6 * S, 0.10, 0.50, 0.96, 1, eyeEm, bodyYaw, headPitch, 0);
        renderer.pushSphere(
          eyeX + rightX * (side * 1.2 * S) + hUpX * (1.4 * SY) + hFwdX * (1.3 * S),
          eyeY + hUpY * (1.4 * SY) + hFwdY * (1.3 * S),
          eyeZ + rightZ * (side * 1.2 * S) + hUpZ * (1.4 * SY) + hFwdZ * (1.3 * S),
          3.4 * S, 3.6 * SY, 3.8 * S,
          0.54, 0.88, 1.0, 1, Math.min(1, 0.72 + beamRatio * 0.28), bodyYaw, headPitch, 0
        );

        // --- MOVIE-ACCURATE GOLDEN-AMBER CURVED FERN-PLUME SILKMOTH ANTENNAE ---
        // Sweeping 4-segment S-arched golden-ochre rachis + 11 dense pairs of broad leaf-feather pinnae
        const antSway = Math.sin(time * 4.0 + side * 0.9) * 0.65 * S;
        const flightLay = flyBlend * -2.2 * S;

        // Raised fuzzy brow scape socket
        const s0X = hx + rightX * (side * 2.8 * S) + hFwdX * (3.4 * S) + hUpX * (4.6 * SY);
        const s0Y = hy + hFwdY * (3.4 * S) + hUpY * (4.6 * SY);
        const s0Z = hz + rightZ * (side * 2.8 * S) + hFwdZ * (3.4 * S) + hUpZ * (4.6 * SY);
        renderer.pushSphere(s0X, s0Y, s0Z, 2.4 * S, 2.2 * SY, 2.4 * S, 0.58, 0.36, 0.14, 1, 0.08, bodyYaw);

        antX[0] = s0X; antY[0] = s0Y; antZ[0] = s0Z;
        // Arch 1: rises proudly upward & forward from brow
        antX[1] = s0X + rightX * (side * 3.8 * S) + hFwdX * (4.6 * S + flightLay * 0.25) + hUpX * (6.2 * SY);
        antY[1] = s0Y + hFwdY * (4.6 * S + flightLay * 0.25) + hUpY * (6.2 * SY);
        antZ[1] = s0Z + rightZ * (side * 3.8 * S) + hFwdZ * (4.6 * S + flightLay * 0.25) + hUpZ * (6.2 * SY);
        // Arch 2: sweeps boldly outward & gracefully high
        antX[2] = antX[1] + rightX * (side * 5.8 * S) + hFwdX * (5.2 * S + flightLay * 0.35) + hUpX * (5.2 * SY);
        antY[2] = antY[1] + hFwdY * (5.2 * S + flightLay * 0.35) + hUpY * (5.2 * SY);
        antZ[2] = antZ[1] + rightZ * (side * 5.8 * S) + hFwdZ * (5.2 * S + flightLay * 0.35) + hUpZ * (5.2 * SY);
        // Arch 3: curves smoothly outward & slightly forward (classic silkmoth lyre sweep)
        antX[3] = antX[2] + rightX * (side * 6.4 * S + antSway * 0.5) + hFwdX * (4.4 * S + flightLay * 0.4) + hUpX * (2.4 * SY);
        antY[3] = antY[2] + hFwdY * (4.4 * S + flightLay * 0.4) + hUpY * (2.4 * SY);
        antZ[3] = antZ[2] + rightZ * (side * 6.4 * S + antSway * 0.5) + hFwdZ * (4.4 * S + flightLay * 0.4) + hUpZ * (2.4 * SY);
        // Arch 4: curled delicate feathered tip
        const antTipX = antX[3] + rightX * (side * 5.2 * S + antSway) + hFwdX * (3.2 * S) + hUpX * (0.2 * SY);
        const antTipY = antY[3] + hFwdY * (3.2 * S) + hUpY * (0.2 * SY);
        const antTipZ = antZ[3] + rightZ * (side * 5.2 * S + antSway) + hFwdZ * (3.2 * S) + hUpZ * (0.2 * SY);
        antX[4] = antTipX; antY[4] = antTipY; antZ[4] = antTipZ;

        // Warm golden-chestnut central rachis glowing brighter golden-white during Prism Lasers
        const rachR = 0.62 + beamRatio * 0.38;
        const rachG = 0.38 + beamRatio * 0.56;
        const rachB = 0.14 + beamRatio * 0.42;
        const rachEm = 0.12 + glowBoost * 0.24 + beamRatio * 0.68;

        for (let seg = 0; seg < 4; seg++) {
          const segRad = (0.96 - seg * 0.18) * S;
          Wings.drawBone(renderer, antX[seg], antY[seg], antZ[seg], antX[seg + 1], antY[seg + 1], antZ[seg + 1], segRad, rachR, rachG, rachB, rachEm);
        }

        // 11 dense pairs of lush golden-amber bipectinate fern-plume vanes (classic leaf-shaped Toho silhouette)
        const plumeCount = 11;
        for (let p = 1; p <= plumeCount; p++) {
          const pt = p / (plumeCount + 0.8);
          const fSeg = pt * 4;
          const sIdxA = Math.min(3, Math.floor(fSeg));
          const uSeg = fSeg - sIdxA;

          const px = antX[sIdxA] + (antX[sIdxA + 1] - antX[sIdxA]) * uSeg;
          const py = antY[sIdxA] + (antY[sIdxA + 1] - antY[sIdxA]) * uSeg;
          const pz = antZ[sIdxA] + (antZ[sIdxA + 1] - antZ[sIdxA]) * uSeg;

          // Tangent along the curved antenna shaft so feather vanes sweep organically along the curve
          let tx = antX[sIdxA + 1] - antX[sIdxA];
          let ty = antY[sIdxA + 1] - antY[sIdxA];
          let tz = antZ[sIdxA + 1] - antZ[sIdxA];
          const tLen = Math.hypot(tx, ty, tz) || 1;
          tx /= tLen; ty /= tLen; tz /= tLen;

          // Broad leaf-shaped width envelope (widest across middle of antenna, tapering gracefully to tip)
          const env = Math.pow(Math.sin(pt * Math.PI), 0.72);
          const plumeLen = (1.1 + env * 5.2) * S;
          const isAlt = (p % 2 === 0);
          const plR = (isAlt ? 0.92 : 0.78) + beamRatio * 0.08;
          const plG = (isAlt ? 0.68 : 0.50) + beamRatio * 0.28;
          const plB = (isAlt ? 0.22 : 0.14) + beamRatio * 0.36;
          const plEm = 0.18 + glowBoost * 0.28 + beamRatio * 0.60;

          // Lateral feather vanes fanning roughly in the forward-upward plane perpendicular to shaft
          // Compute vane direction perpendicular to tangent & head-right (creates broad flat fern frond!)
          let vx = ty * rightZ;
          let vy = tz * rightX - tx * rightZ;
          let vz = -ty * rightX;
          const vLen = Math.hypot(vx, vy, vz) || 1;
          vx /= vLen; vy /= vLen; vz /= vLen;

          for (const pSide of SIDE_PAIR) {
            // Angle each barb forward along the shaft tangent (real silkmoth chevron feather look)
            const tipPX = px + (vx * pSide * 0.86 + tx * 0.48) * plumeLen;
            const tipPY = py + (vy * pSide * 0.86 + ty * 0.48) * plumeLen;
            const tipPZ = pz + (vz * pSide * 0.86 + tz * 0.48) * plumeLen;
            Wings.drawBone(renderer, px, py, pz, tipPX, tipPY, tipPZ, (0.34 + env * 0.22) * S, plR, plG, plB, plEm);
          }
        }

        // Tapered golden feather tip (flares into radiant beam node when firing Prism Antennae Lasers)
        const tipScale = (1.0 + beamRatio * 1.5) * S;
        renderer.pushSphere(
          antTipX, antTipY, antTipZ,
          tipScale, tipScale, tipScale,
          0.92 + beamRatio * 0.08, 0.68 + beamRatio * 0.30, 0.22 + beamRatio * 0.60,
          1, 0.18 + beamRatio * 0.82
        );

        if (kaiju.mouthPositions && kaiju.mouthPositions[sIdx]) {
          kaiju.mouthPositions[sIdx].x = antTipX;
          kaiju.mouthPositions[sIdx].y = antTipY;
          kaiju.mouthPositions[sIdx].z = antTipZ;
        }
      }

      // Anchor mouthPos directly at Mothra's mouth / proboscis so Silk String Shot fires cleanly from her mouth!
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = p1X + hFwdX * (1.4 * S);
        kaiju.mouthPos.y = p1Y + hFwdY * (1.4 * S);
        kaiju.mouthPos.z = p1Z + hFwdZ * (1.4 * S);
      }
      if (kaiju.mouthPositions && kaiju.mouthPositions[2]) {
        kaiju.mouthPositions[2].x = kaiju.mouthPos.x;
        kaiju.mouthPositions[2].y = kaiju.mouthPos.y;
        kaiju.mouthPositions[2].z = kaiju.mouthPos.z;
      }
    }
  });
})();
