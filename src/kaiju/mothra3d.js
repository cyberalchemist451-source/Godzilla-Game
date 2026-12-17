window.Kaiju3D = window.Kaiju3D || {};

/**
 * Mothra (Queen of the Monsters) — Bioluminescent silkmoth colossus featuring segmented
 * golden thorax/abdomen, emerald compound eyes, dual antennae Prism Lasers, and four
 * giant ornate wings animated with Ghidorah's rotational wingbeat kinematics.
 */
(function () {
  const S = 1.65;
  const V = 1.14;
  const SY = S * V;
  const SIDE_PAIR = [-1, 1];

  window.Kaiju3D.KaijuRegistry.register({
    id: 'mothra',
    name: 'Mothra',
    title: 'Queen of the Monsters',
    description: 'Luminous guardian moth featuring twin giant ornate wing pairs driven by Ghidorah wingbeat logic, Prism Antennae Lasers, and Golden Poison Powder cyclones.',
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
      walkCadence: 3.4,
      radius: 50,
      height: 146,
      mouthHeight: 118,
      sweepHeight: 54,
      meleeHeight: 100,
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
      primaryColor: '#d97706',
      accentColor: '#22d3ee'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'laser',
        beamCount: 2,
        key: 'B',
        id: 'prism-antennae-lasers',
        name: 'Prism Antennae Lasers',
        description: 'Project twin converging radiant cyan-gold laser beams from Mothra’s antennae.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 12,
        chargeDuration: 0.42,
        fireDuration: 2.45,
        range: 860,
        beamRadius: 12,
        dps: 335,
        coreRgb: [1.0, 0.99, 0.88],
        glowRgb: [0.24, 0.94, 1.0]
      },
      sweep: {
        kind: 'sweep',
        key: 'T',
        id: 'golden-powder-cyclone',
        name: 'God-Ray Cyclone',
        description: 'Release dazzling bioluminescent golden wing-scales in a massive destructive cyclone.',
        cooldown: 1.7,
        energyCost: 18,
        animDuration: 0.50,
        arcRadians: Math.PI * 1.9,
        range: 295,
        verticalReach: 235,
        damage: 155,
        shake: 9.5,
        glowRgb: [1.0, 0.88, 0.26]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'silk-gale-dash',
        name: 'Wing Gale Dash',
        description: 'Surge forward with concentrated luminous shockwaves from the four wings.',
        cooldown: 0.72,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.30,
        arcRadians: 1.52,
        range: 205,
        verticalReach: 165,
        damage: 160,
        lungeSpeed: 175,
        clawMarks: 3,
        shake: 6.0,
        glowRgb: [0.32, 0.94, 1.0]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'luminous-chorus',
        name: 'Luminous Chorus',
        description: 'Pulse radiant cyan-gold bioluminescence across all four wings and sing the sacred moth trill.',
        cooldown: 2.5,
        energyCost: 0,
        animDuration: 1.70,
        shake: 4.0
      }
    },

    render3D(renderer, kaiju, time) {
      const Wings = window.Kaiju3D.Wings;
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const sweepAmt = kaiju.tailWhipTimer > 0
        ? Math.sin((1 - kaiju.tailWhipTimer / (kaiju.def.abilities.sweep?.animDuration || 0.50)) * Math.PI)
        : 0;

      const flyBlend = kaiju.perchedBuilding ? (kaiju.wingFlapIntensity || 0) : Math.min(1, kaiju.y / 40);
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * (1 - flyBlend);
      const rawStride = Math.sin(kaiju.walkPhase);
      const sprintInt = kaiju.sprintIntensity || 0;

      const flightBob = flyBlend * (-Math.cos(kaiju.wingPhase - 0.35)) * 2.4 * S;
      const verticalHeave = ((Math.sin(time * 2.5) * 1.4) + flyBlend * 8.0 * S) + flightBob;
      const bodyPitch = 0.25 * flyBlend + 0.14 * sprintInt + walkInt * 0.08 - roarAmt * 0.22;
      const bodyYaw = kaiju.yaw - rawStride * 0.05 * walkInt;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x;
      const bodyZ = kaiju.z;
      const baseY = kaiju.y + verticalHeave;

      const shadowScale = kaiju.perchedBuilding ? 0.92 : Math.max(0.36, 1 - kaiju.y / 380);
      const shadowY = (kaiju.perchedBuilding && !kaiju.isFlying ? kaiju.y : 0) + 0.45;
      renderer.pushCylinder(bodyX, shadowY, bodyZ, 0, 0, 0, 46 * S * shadowScale, 0.3, 46 * S * shadowScale, 0.03, 0.04, 0.06, 0.38 * shadowScale, 0);

      // 1. Segmented fluffy golden-amber moth abdomen overlapping seamlessly into thorax
      let prevAbX = bodyX + sinY * (2.0 * S), prevAbY = baseY + 46.0 * SY, prevAbZ = bodyZ + cosY * (2.0 * S);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const ax = bodyX - sinY * ((4 + t * 28) * S);
        const ay = baseY + (44.5 - t * 12) * SY;
        const az = bodyZ - cosY * ((4 + t * 28) * S);
        const r = (16.5 * Math.sin(t * Math.PI * 0.78 + 0.35)) * S;
        const isStripe = i % 2 === 0;
        Wings.drawBone(renderer, prevAbX, prevAbY, prevAbZ, ax, ay, az, r * 0.48, 0.54, 0.34, 0.14, 0.08);
        renderer.pushHiSphere(ax, ay, az, r * 1.12, r * 0.96, r * 1.40,
          isStripe ? 0.82 : 0.38, isStripe ? 0.56 : 0.22, isStripe ? 0.20 : 0.10, 1, 0.08 + roarAmt * 0.3, bodyYaw, bodyPitch, kaiju.roll);
        prevAbX = ax; prevAbY = ay; prevAbZ = az;
      }

      // 2. Fuzzy golden thorax & 6 slender folded legs seated directly into underside of thorax
      renderer.pushHiSphere(bodyX + sinY * (4.0 * S), baseY + 46.5 * SY, bodyZ + cosY * (4.0 * S),
        18.0 * S, 16.5 * SY, 22.0 * S, 0.88, 0.68, 0.34, 1, 0.12, bodyYaw, bodyPitch, kaiju.roll);
      for (const side of SIDE_PAIR) {
        for (let l = 0; l < 3; l++) {
          const lx = bodyX + rightX * (side * (6.2 + l * 0.6) * S) + sinY * ((8 - l * 6) * S);
          const ly = baseY + (41.0 - l * 1.5) * SY;
          const lz = bodyZ + rightZ * (side * (6.2 + l * 0.6) * S) + cosY * ((8 - l * 6) * S);
          renderer.pushClaw(lx, ly, lz, bodyYaw + side * 0.4, 2.35, side * 0.25, 1.15 * S, 7.2 * S, 1.15 * S, 0.34, 0.20, 0.12, 1, 0);
        }
      }

      // 3. Giant ornate forewings & trailing hindwings driven cleanly by Ghidorah's rotational wingbeat logic
      const lum = Math.min(1, 0.32 + roarAmt * 0.68 + beamRatio * 0.5 + sweepAmt * 0.6);
      const phase = kaiju.wingPhase;
      const stroke = Math.max(flyBlend, 0.22); // even when grounded Mothra keeps wings poised/breathing cleanly
      const armBeat = Math.sin(phase);
      const wristBeat = Math.sin(phase - 0.48);
      const tipBeat = Math.sin(phase - 0.90);

      for (const side of SIDE_PAIR) {
        const fold = stroke * Math.max(0, Math.cos(phase - 0.25));
        const elv1 = Math.max(-0.34, Math.min(0.88, 0.32 + stroke * (0.14 + armBeat * 0.54)));
        const elv2 = Math.max(-0.56, Math.min(1.10, elv1 + stroke * (0.04 + wristBeat * 0.40)));
        const elv3 = Math.max(-0.68, Math.min(1.18, elv2 - 0.08 + stroke * (tipBeat * 0.38)));

        const sx = bodyX + rightX * (side * 7.8 * S) + sinY * (3.5 * S);
        const sy = baseY + 49.0 * SY;
        const sz = bodyZ + rightZ * (side * 7.8 * S) + cosY * (3.5 * S);

        const len1 = 26 * S * (1 - 0.12 * fold);
        const mx = sx + rightX * (side * len1 * Math.cos(elv1)) + sinY * (14 * S);
        const my = sy + len1 * Math.sin(elv1);
        const mz = sz + rightZ * (side * len1 * Math.cos(elv1)) + cosY * (14 * S);

        const len2 = 40 * S * (1 - 0.10 * fold);
        const tipX = mx + rightX * (side * len2 * Math.cos(elv2)) + sinY * (8 * S);
        const tipY = Math.max(6, my + len2 * Math.sin(elv2));
        const tipZ = mz + rightZ * (side * len2 * Math.cos(elv2)) + cosY * (8 * S);

        const hindOuterX = mx + rightX * (side * 34 * S * Math.cos(elv3 - 0.18)) - sinY * (26 * S);
        const hindOuterY = Math.max(6, my + 34 * S * Math.sin(elv3 - 0.18));
        const hindOuterZ = mz + rightZ * (side * 34 * S * Math.cos(elv3 - 0.18)) - cosY * (26 * S);

        const backBodyX = bodyX + rightX * (side * 6.5 * S) - sinY * (24 * S);
        const backBodyY = baseY + 35.0 * SY;
        const backBodyZ = bodyZ + rightZ * (side * 6.5 * S) - cosY * (24 * S);

        // Glowing golden-amber inner forewings & deep slate-cyan hindwings via seamless wingTri
        Wings.drawMembrane(renderer, sx, sy, sz, mx, my, mz, tipX, tipY, tipZ, 1.45 * S, 0.94, 0.72, 0.22, lum * 0.55);
        Wings.drawMembrane(renderer, sx, sy, sz, tipX, tipY, tipZ, hindOuterX, hindOuterY, hindOuterZ, 1.35 * S, 0.84, 0.44, 0.16, lum * 0.48);
        Wings.drawMembrane(renderer, sx, sy, sz, hindOuterX, hindOuterY, hindOuterZ, backBodyX, backBodyY, backBodyZ, 1.30 * S, 0.24, 0.22, 0.28, lum * 0.35);

        // Leading golden wing vein spar
        Wings.drawBone(renderer, sx, sy, sz, mx, my, mz, 1.4 * S, 0.96, 0.84, 0.44, lum * 0.4);
        Wings.drawBone(renderer, mx, my, mz, tipX, tipY, tipZ, 1.15 * S, 0.32, 0.24, 0.18, 0.1);

        // Iconic bioluminescent moth eyespots on both forewings & hindwings
        const spotX = (sx + tipX + hindOuterX) / 3;
        const spotY = (sy + tipY + hindOuterY) / 3;
        const spotZ = (sz + tipZ + hindOuterZ) / 3;
        renderer.pushSphere(spotX, spotY, spotZ, 7.2 * S, 3.2 * S, 7.2 * S, 0.22, 0.94, 1.0, 1, lum, bodyYaw);
        renderer.pushSphere(spotX, spotY + 0.6 * S, spotZ, 3.8 * S, 3.4 * S, 3.8 * S, 1.0, 0.62, 0.14, 1, 0.9, bodyYaw);
      }

      // 4. Rounded Mothra head seated into thorax, emerald-cyan eyes & rooted antennae (Beam emitters!)
      const hx = bodyX + sinY * (15.5 * S);
      const hy = baseY + 49.0 * SY;
      const hz = bodyZ + cosY * (15.5 * S);
      renderer.pushHiSphere(hx, hy, hz, 11.2 * S, 9.8 * SY, 11.8 * S, 0.92, 0.78, 0.44, 1, 0.15, bodyYaw, bodyPitch, 0);

      for (let sIdx = 0; sIdx < 2; sIdx++) {
        const side = sIdx === 0 ? -1 : 1;
        // Large luminous blue-cyan compound eyes embedded in cheeks
        renderer.pushSphere(hx + rightX * (side * 4.5 * S) + sinY * (4.2 * S), hy + 0.8 * SY, hz + rightZ * (side * 4.5 * S) + cosY * (4.2 * S),
          4.2 * S, 4.4 * SY, 4.6 * S, 0.24, 0.92, 1.0, 1, 0.75 + beamRatio * 0.25, bodyYaw);

        // Feathered antennae rooted solidly inside upper brow
        const antBaseX = hx + rightX * (side * 2.8 * S) + sinY * (3.2 * S);
        const antBaseY = hy + 3.2 * SY;
        const antBaseZ = hz + rightZ * (side * 2.8 * S) + cosY * (3.2 * S);
        const antTipX = antBaseX + rightX * (side * 8.5 * S) + sinY * (14.5 * S);
        const antTipY = antBaseY + 11.5 * SY;
        const antTipZ = antBaseZ + rightZ * (side * 8.5 * S) + cosY * (14.5 * S);
        Wings.drawBone(renderer, antBaseX, antBaseY, antBaseZ, antTipX, antTipY, antTipZ, 0.9 * S, 0.96, 0.84, 0.42, 0.35 + beamRatio * 0.65);
        renderer.pushSphere(antTipX, antTipY, antTipZ, 2.2 * S, 2.2 * S, 2.2 * S, 0.32, 0.96, 1.0, 1, 0.6 + beamRatio * 0.4);

        if (kaiju.mouthPositions && kaiju.mouthPositions[sIdx]) {
          kaiju.mouthPositions[sIdx].x = antTipX;
          kaiju.mouthPositions[sIdx].y = antTipY;
          kaiju.mouthPositions[sIdx].z = antTipZ;
        }
      }
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = hx + sinY * (12 * S);
        kaiju.mouthPos.y = hy + 8 * SY;
        kaiju.mouthPos.z = hz + cosY * (12 * S);
      }
      if (kaiju.mouthPositions && kaiju.mouthPositions[2]) {
        kaiju.mouthPositions[2].x = kaiju.mouthPos.x;
        kaiju.mouthPositions[2].y = kaiju.mouthPos.y;
        kaiju.mouthPositions[2].z = kaiju.mouthPos.z;
      }
    }
  });
})();
