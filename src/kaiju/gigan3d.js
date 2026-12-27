window.Kaiju3D = window.Kaiju3D || {};

/**
 * Gigan — Movie-faithful alien cyborg assassin combining classic 1972 emerald-teal & gilded
 * scale armor with razor-sharp cybernetic detail: wrap-around recessed crimson Cyclops visor
 * under an armored V-brow hood, prominent chrome forehead antenna horn, hooked metallic beak
 * flanked by twin curved cheek mandibles, contoured golden chest housing with a 10-tooth
 * spinning vertical buzzsaw, triple swept ribbed dorsal wing-sails, spiked shoulder pauldrons,
 * and massive 2-segment curved chrome hook-scythe blades.
 */
(function () {
  const S = 1.84;
  const V = 1.24;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  const BODY_R = 0.07, BODY_G = 0.22, BODY_B = 0.23;   // Iridescent dark emerald-teal alien hide
  const DARK_R = 0.05, DARK_G = 0.11, DARK_B = 0.14;   // Armored gunmetal-teal trim & visor housing
  const GOLD_R = 0.88, GOLD_G = 0.66, GOLD_B = 0.16;   // Classic Gigan gilded scale & chest plates
  const SAIL_R = 0.82, SAIL_G = 0.56, SAIL_B = 0.14;   // Ribbed golden dorsal wing-sail membranes
  const CHROME = [0.85, 0.89, 0.95];                   // Razor chrome-silver scythes, mandibles & saw
  const CRIMSON = [0.98, 0.10, 0.18];                  // Glowing ruby Cyclops optic & plasma trim

  // Triple dorsal sail configurations [latSign, spreadYaw, heightMul, sweepBack]
  const SAIL_CFGS = [
    { side: -1, yawOff: -0.46, hMul: 0.90, latBase: 5.4, backOff: 7.4 },
    { side:  0, yawOff:  0.00, hMul: 1.08, latBase: 0.0, backOff: 8.6 },
    { side:  1, yawOff:  0.46, hMul: 0.90, latBase: 5.4, backOff: 7.4 }
  ];

  window.Kaiju3D.KaijuRegistry.register({
    id: 'gigan',
    name: 'Gigan',
    title: 'Cybernetic Scythe Stalker',
    description: 'Movie-faithful alien cyborg kaiju armed with Spacebar Cyber-Warp Teleportation, recessed crimson Cyclops Laser Vision, twin cheek mandibles, triple ribbed dorsal wing-sails, a 10-tooth chest buzzsaw, and curved chrome hook-scythes.',
    capabilities: {
      canFly: false,
      canTeleport: true,
      teleportDistance: 270,
      teleportCooldown: 1.35,
      teleportEnergyCost: 12,
      teleportBlastRadius: 162,
      teleportDamage: 220,
      maxAltitude: 0,
      ascendSpeed: 0,
      flySpeedMultiplier: 1
    },
    stats: {
      speed: 74,
      sprintSpeedMultiplier: 1.92,
      sprintCadenceMultiplier: 1.62,
      sprintStompDpsMultiplier: 3.4,
      ramImpactDamage: 205,
      ramImpactCooldown: 0.30,
      ramShake: 6.5,
      walkCadence: Math.PI,
      radius: 52,
      height: 168,
      mouthHeight: 138,
      sweepHeight: 54,
      meleeHeight: 92,
      maxEnergy: 200,
      energyRegen: 17,
      stompDps: 110,
      footstepShake: 3.8,
      footstepShakeDuration: 0.22,
      tailSegments: 14,
      tailSegmentLength: 14.5,
      tailBaseY: 38,
      cameraDistanceY: 445,
      cameraDistanceZ: 395,
      cameraTargetY: 56
    },
    theme: {
      primaryColor: '#0f293a',
      accentColor: '#f43f5e'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'laser',
        beamCount: 1,
        key: 'B',
        id: 'cluster-laser-vision',
        name: 'Cyclops Laser Vision',
        description: 'Fire a razor-sharp crimson optic laser directly from Gigan’s armored Cyclops visor eye.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 12,
        chargeDuration: 0.32,
        fireDuration: 2.40,
        range: 900,
        beamRadius: 15,
        dps: 350,
        coreRgb: [0.88, 0.14, 0.16],
        glowRgb: [0.95, 0.04, 0.10]
      },
      sweep: {
        kind: 'sweep',
        key: 'T',
        id: 'buzzsaw-cyclone',
        name: 'Buzzsaw Cyclone',
        description: 'Spin the serrated chest buzzsaw and curved hook-scythes 360° to shred buildings around you.',
        cooldown: 1.65,
        energyCost: 18,
        animDuration: 0.44,
        arcRadians: Math.PI * 1.9,
        range: 245,
        verticalReach: 130,
        damage: 165,
        shake: 10,
        glowRgb: [1.0, 0.22, 0.34]
      },
      melee: {
        kind: 'melee',
        meleeStyle: 'scytheSlash',
        key: 'Left Click',
        id: 'scythe-hook-slash',
        name: 'Twin Scythe Slash',
        description: 'Alternate massive wide-arc reaping sweeps with giant curved chrome hook-scythe blades.',
        cooldown: 0.65,
        energyCost: 9,
        animDuration: 0.50,
        windUpRatio: 0.28,
        arcRadians: 1.98,
        range: 225,
        verticalReach: 132,
        damage: 175,
        lungeSpeed: 125,
        clawMarks: 2,
        shake: 6.8,
        glowRgb: [1.0, 0.16, 0.28]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'cyborg-warble',
        name: 'Cyberscythe Signal',
        description: 'Rev the chest buzzsaw, flare the crimson Cyclops eye, and loose a shrieking metallic alien warble.',
        cooldown: 2.5,
        energyCost: 0,
        animDuration: 1.75,
        shake: 4.5
      }
    },

    render3D(renderer, kaiju, time) {
      const Wings = window.Kaiju3D.Wings;
      const tp = kaiju.activeTeleport;
      let warpOut = 0;
      let warpIn = 0;
      if (tp) {
        if (!tp.warped) {
          warpOut = Math.max(0, Math.min(1, tp.elapsed / Math.max(0.01, tp.warpAt)));
          // Dematerialize into pure cyber-warp energy right as Gigan blinks out
          if (warpOut > 0.80) return;
        } else {
          const post = tp.elapsed - tp.warpAt;
          if (post < 0.03) return;
          warpIn = Math.max(0, 1 - post / 0.30);
        }
      }
      const warpEnergy = Math.max(warpOut, warpIn);

      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const opticFocus = Math.max(warpEnergy, beamFiring ? 1.0 : beamRecovering ? beamRatio : Math.min(1, beamRatio * 1.6));

      const walkInt = kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;
      const sweepSpin = kaiju.tailWhipTimer > 0
        ? (1 - kaiju.tailWhipTimer / (kaiju.def.abilities.sweep?.animDuration || 0.44)) * Math.PI * 2
        : 0;

      // Wide continuous 3-phase reaping scythe arc envelope (coiled wide windup -> 140° cross-body reap -> weighty return)
      let slashWind = 0;
      let slashSweep = 0;
      let slashActive = 0;
      let torsoSlashTwist = 0;
      let torsoSlashPitch = 0;
      let torsoSlashRoll = 0;
      const slashSide = kaiju.clawSide || 1;
      if (kaiju.clawTimer > 0) {
        const dur = kaiju.clawDuration || 0.50;
        const p = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / dur));
        const smooth = (t) => t * t * (3 - 2 * t);
        if (p < 0.28) {
          const u = smooth(p / 0.28);
          slashWind = u;
          torsoSlashTwist = slashSide * 0.36 * u;
          torsoSlashPitch = -0.10 * u;
          torsoSlashRoll = slashSide * 0.08 * u;
        } else if (p < 0.66) {
          const k = smooth((p - 0.28) / 0.38);
          slashWind = 1 - k;
          slashSweep = k;
          slashActive = Math.sin(k * Math.PI);
          torsoSlashTwist = slashSide * (0.36 - 0.84 * k);
          torsoSlashPitch = -0.10 * (1 - k) + 0.24 * slashActive;
          torsoSlashRoll = slashSide * (0.08 - 0.20 * k);
        } else {
          const r = smooth((p - 0.66) / 0.34);
          slashSweep = 1 - r;
          torsoSlashTwist = slashSide * (-0.48 * (1 - r));
          torsoSlashRoll = slashSide * (-0.12 * (1 - r));
        }
      }

      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - roarAmt - opticFocus - slashActive - warpEnergy);
      const breathIn = (Math.sin(time * 1.85) * 0.5 + 0.5) * idleBlend;
      const breathRise = breathIn * 1.25 * SY;
      const chestExpand = 1 + breathIn * 0.045;

      const lateralSway = -stride * 3.8 * S;
      const warpCrouch = (warpOut * 5.8 + warpIn * 7.2) * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt - slashActive * 2.2) * S - warpCrouch;
      const walkRoll = stride * 0.055 + torsoSlashRoll;
      const walkPitch = 0.05 * walkInt + sprintInt * 0.26 + torsoSlashPitch + warpOut * 0.16 + warpIn * 0.20 - breathIn * 0.025;
      const bodyYaw = kaiju.yaw - stride * 0.08 + sweepSpin + torsoSlashTwist;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 52 * S, 0.3, 52 * S, 0.03, 0.04, 0.06, 0.45, 0);

      // =========================================================================
      // 1. SLEEK EMERALD-TEAL SCALED TAIL WITH GOLDEN DORSAL SPIKES & HOOKED BLADE TIP
      // =========================================================================
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (7.2 * S),
        anchorY: baseY + 23.5 * SY,
        anchorZ: bodyZ - cosY * (7.2 * S),
        heaveY: verticalHeave,
        baseR: 7.2 * S,
        tipR: 2.0 * S,
        r: BODY_R, g: BODY_G, b: BODY_B,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          // Small gilded cyborg dorsal spikes running down Gigan's tail
          if (i >= 1 && i < len - 1 && i % 2 === 1) {
            renderer.pushWedge(nx, ny + rad * 0.72, nz, sYaw, -0.45, 0,
              rad * 0.45, rad * 1.45, rad * 0.95, GOLD_R, GOLD_G, GOLD_B, 1, 0.08);
          }
          if (i === len - 1) {
            // Iconic chrome-steel tail mace-hook tip
            renderer.pushSphere(nx, ny, nz, 4.4 * S, 4.2 * S, 5.4 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.08, sYaw);
            renderer.pushClaw(nx, ny + 0.5 * S, nz, sYaw + Math.PI, 1.38, 0, 2.4 * S, 11.8 * S, 2.6 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.16);
          }
        }
      });

      // =========================================================================
      // 2. PREDATORY ARMORED CYBORG LEGS (Golden thigh fins, knee spurs & dual chrome talons)
      // =========================================================================
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S;
        const hipX = bodyX + rightX * (side * 10.2 * S);
        const hipZ = bodyZ + rightZ * (side * 10.2 * S);
        const outYaw = bodyYaw + side * 0.08;

        const thighX = hipX + sinY * (lStride * 4.5 * S);
        const thighY = baseY + 21.6 * SY + liftY * 0.35;
        const thighZ = hipZ + cosY * (lStride * 4.5 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 12.6 * S, 22.5 * SY, 17.0 * S, BODY_R, BODY_G, BODY_B, 1, SKIN, outYaw, -lStride * 0.25, 0);
        // Classic gilded lateral thigh armor fin
        renderer.pushWedge(
          thighX + rightX * (side * 5.2 * S) - sinY * (1.2 * S), thighY + 1.8 * SY, thighZ + rightZ * (side * 5.2 * S) - cosY * (1.2 * S),
          outYaw, -0.22 - lStride * 0.2, -side * 0.38, 4.4 * S, 14.2 * SY, 9.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.08
        );

        const footX = hipX + sinY * ((lStride * 7.2 + 4.2) * S);
        const footY = baseY + 2.8 * SY + liftY;
        const footZ = hipZ + cosY * ((lStride * 7.2 + 4.2) * S);
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY + 1.5 * SY, footZ, 4.2 * S, BODY_R, BODY_G, BODY_B, SKIN);

        // Armored golden knee-guard spur & cybernetic shin trim
        const kneeX = (thighX + footX) * 0.5 + sinY * (3.6 * S);
        const kneeY = (thighY + footY) * 0.5 + 1.8 * SY;
        const kneeZ = (thighZ + footZ) * 0.5 + cosY * (3.6 * S);
        renderer.pushWedge(kneeX, kneeY, kneeZ, outYaw, 0.58, 0, 4.8 * S, 7.6 * SY, 5.4 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.10);
        renderer.pushSphere(footX, footY, footZ, 10.6 * S, 6.8 * SY, 14.5 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw);

        // Twin wicked curved metallic front hook-talons + rear heel spur (signature Gigan feet!)
        for (const tSide of SIDE_PAIR) {
          renderer.pushClaw(
            footX + rightX * (tSide * 3.0 * S) + sinY * (5.4 * S), footY - 0.8 * SY, footZ + rightZ * (tSide * 3.0 * S) + cosY * (5.4 * S),
            outYaw + tSide * 0.18, 1.54, 0, 1.85 * S, 6.4 * S, 1.85 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.12
          );
        }
        renderer.pushClaw(
          footX - sinY * (6.2 * S), footY - 0.5 * SY, footZ - cosY * (6.2 * S),
          outYaw + Math.PI, 1.48, 0, 1.45 * S, 5.0 * S, 1.45 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.10
        );
      }

      // =========================================================================
      // 3. PREDATORY CYBORG TORSO, GILDED SCALE BELT & RECESSED 10-TOOTH CHEST BUZZSAW
      // =========================================================================
      const uFwd = sprintInt * 4.5 * S;
      const uOffX = rightX * (walkRoll * 10 * S) + sinY * uFwd;
      const uOffZ = rightZ * (walkRoll * 10 * S) + cosY * uFwd;

      renderer.pushHiSphere(bodyX, baseY + 23.0 * SY, bodyZ, 18.2 * S, 22.8 * SY, 21.5 * S, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + uOffX, baseY + 38.8 * SY + breathRise, bodyZ + uOffZ, 21.2 * S * chestExpand, 20.0 * SY * (1 + breathIn * 0.025), 23.2 * S * chestExpand, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);

      // Ornate gilded golden armor framing the recessed vertical chest buzzsaw slot (NO flat box!)
      const sawX = bodyX + uOffX + sinY * ((10.6 + breathIn * 0.45) * S);
      const sawY = baseY + 34.8 * SY + breathRise * 0.85;
      const sawZ = bodyZ + uOffZ + cosY * ((10.6 + breathIn * 0.45) * S);

      // Dark recessed steel buzzsaw bay housing
      renderer.pushCylinder(sawX - sinY * (1.2 * S), sawY, sawZ - cosY * (1.2 * S), bodyYaw, 0, 0,
        4.4 * S, 18.8 * SY, 5.2 * S, DARK_R, DARK_G, DARK_B, 1, 0);
      // Twin sculpted curved golden chest armor ribs & abdominal cyber-scales flanking the saw slot
      for (const side of SIDE_PAIR) {
        renderer.pushHiSphere(
          sawX + rightX * (side * 5.0 * S) - sinY * (1.8 * S), sawY + 2.2 * SY, sawZ + rightZ * (side * 5.0 * S) - cosY * (1.8 * S),
          6.2 * S, 15.8 * SY, 7.6 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.12, bodyYaw - side * 0.22, walkPitch, walkRoll
        );
        // Sculpted golden armored abdominal rib louvers flanking lower saw
        for (let r = 0; r < 3; r++) {
          renderer.pushSphere(
            bodyX + uOffX * (0.3 + r * 0.22) + rightX * (side * (6.2 + r * 0.8) * S) + sinY * (8.2 * S),
            baseY + (22.5 + r * 4.4) * SY,
            bodyZ + uOffZ * (0.3 + r * 0.22) + rightZ * (side * (6.2 + r * 0.8) * S) + cosY * (8.2 * S),
            5.2 * S, 2.4 * SY, 5.0 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.08, bodyYaw - side * 0.35, walkPitch, walkRoll
          );
        }
      }
      // Glowing crimson cyber-collar vents right above the buzzsaw slot
      renderer.pushSphere(sawX - sinY * (0.4 * S), sawY + 10.0 * SY, sawZ - cosY * (0.4 * S),
        8.6 * S, 2.4 * SY, 4.4 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.12, bodyYaw, walkPitch, walkRoll);

      // True 10-Tooth Spinning Vertical Chrome-Steel Chest Buzzsaw Disc!
      const sawSpin = time * (11 + roarAmt * 20 + (kaiju.tailWhipTimer > 0 ? 32 : 0) + warpEnergy * 28);
      const sawEm = 0.22 + (kaiju.tailWhipTimer > 0 ? 0.55 : 0) + roarAmt * 0.25 + warpEnergy * 0.55;
      renderer.pushCylinder(sawX + sinY * (0.6 * S), sawY, sawZ + cosY * (0.6 * S), bodyYaw, 0, Math.PI * 0.5,
        11.2 * S, 1.5 * S, 11.2 * S, CHROME[0], CHROME[1], CHROME[2], 1, sawEm * 0.6);
      for (let b = 0; b < 10; b++) {
        const ang = sawSpin + (b * Math.PI * 2) / 10;
        const cA = Math.cos(ang), sA = Math.sin(ang);
        renderer.pushClaw(
          sawX + sinY * (0.6 * S + sA * 4.4 * S),
          sawY + cA * 4.8 * S,
          sawZ + cosY * (0.6 * S + sA * 4.4 * S),
          bodyYaw, ang, 0,
          1.25 * S, 5.8 * S, 1.45 * S,
          CHROME[0], CHROME[1], CHROME[2], 1, sawEm
        );
      }

      // =========================================================================
      // 4. ICONIC TRIPLE SWEPT-BACK RIBBED GOLDEN DORSAL WING-SAILS
      // =========================================================================
      const sailFlare = roarAmt * 0.22 + sprintInt * 0.12 + warpEnergy * 0.34;
      for (let sIdx = 0; sIdx < SAIL_CFGS.length; sIdx++) {
        const sc = SAIL_CFGS[sIdx];
        const sYaw = bodyYaw + sc.yawOff * (1 + sailFlare);
        const sSin = Math.sin(sYaw), sCos = Math.cos(sYaw);
        const baseX = bodyX + uOffX - sinY * (sc.backOff * S) + rightX * (sc.side * sc.latBase * S);
        const baseYTop = baseY + 44.5 * SY;
        const baseYBot = baseY + 25.5 * SY;
        const baseZ = bodyZ + uOffZ - cosY * (sc.backOff * S) + rightZ * (sc.side * sc.latBase * S);

        const lenUpper = 29.0 * S * sc.hMul;
        const lenMid = 26.5 * S * sc.hMul;
        const lenLow = 19.0 * S * sc.hMul;

        // Sweeping upper arched sail tip, mid scalloped rib tip, and lower trailing tip
        const t0X = baseX - sSin * (lenUpper * 0.82) + rightX * (sc.side * 9.5 * S);
        const t0Y = baseYTop + lenUpper * 0.56 * V;
        const t0Z = baseZ - sCos * (lenUpper * 0.82) + rightZ * (sc.side * 9.5 * S);

        const t1X = baseX - sSin * (lenMid * 0.94) + rightX * (sc.side * 10.5 * S);
        const t1Y = baseYTop + lenMid * 0.14 * V;
        const t1Z = baseZ - sCos * (lenMid * 0.94) + rightZ * (sc.side * 10.5 * S);

        const t2X = baseX - sSin * (lenLow * 0.85) + rightX * (sc.side * 6.5 * S);
        const t2Y = baseYBot + 3.5 * SY;
        const t2Z = baseZ - sCos * (lenLow * 0.85) + rightZ * (sc.side * 6.5 * S);

        // Ribbed translucent-golden wing-sail membranes
        Wings.drawMembrane(renderer, baseX, baseYTop, baseZ, t0X, t0Y, t0Z, t1X, t1Y, t1Z, 1.15 * S, SAIL_R, SAIL_G, SAIL_B, 0.14 + roarAmt * 0.2);
        Wings.drawMembrane(renderer, baseX, baseYTop, baseZ, t1X, t1Y, t1Z, t2X, t2Y, t2Z, 1.10 * S, SAIL_R * 0.92, SAIL_G * 0.92, SAIL_B * 0.92, 0.12 + roarAmt * 0.18);
        Wings.drawMembrane(renderer, baseX, baseYTop, baseZ, t2X, t2Y, t2Z, baseX, baseYBot, baseZ, 1.05 * S, SAIL_R * 0.84, SAIL_G * 0.84, SAIL_B * 0.84, 0.10);

        // Swept dark-teal leading sail spar & golden radiating fin ribs
        Wings.drawBone(renderer, baseX, baseYTop, baseZ, t0X, t0Y, t0Z, 1.25 * S, DARK_R, DARK_G, DARK_B, 0);
        Wings.drawBone(renderer, baseX, baseYTop - 3.5 * SY, baseZ, t1X, t1Y, t1Z, 0.85 * S, GOLD_R, GOLD_G, GOLD_B, 0.10);
        Wings.drawBone(renderer, baseX, baseYBot + 4.0 * SY, baseZ, t2X, t2Y, t2Z, 0.78 * S, GOLD_R, GOLD_G, GOLD_B, 0.10);
      }

      // =========================================================================
      // 5. SPIKED GOLDEN SHOULDERS & MASSIVE 2-SEGMENT CURVED CHROME HOOK-SCYTHE ARMS
      // =========================================================================
      for (const side of SIDE_PAIR) {
        let armExt = -side * stride * 0.25 * walkInt + warpIn * 0.45 - warpOut * 0.25;
        let armRaise = roarAmt * 6.5 + warpIn * 5.2 - warpOut * 2.4;
        let swingYaw = side * (0.28 + roarAmt * 0.52 + warpIn * 0.68 - warpOut * 0.22);
        let bladeWhip = 0;
        let bladeFlare = warpEnergy * 0.85;

        if (kaiju.clawTimer > 0) {
          if (side === slashSide) {
            // Sweeping 140° wide reaping scythe arc: wide outside coil (+1.48) -> ripping cross-chest follow-through (-0.98)
            swingYaw = side * (0.28 + slashWind * 1.20 - slashSweep * 1.26);
            armExt = -0.58 * slashWind + 2.05 * slashActive + 0.35 * slashSweep * (1 - slashActive);
            armRaise += 10.5 * slashWind - 5.2 * slashActive - 2.4 * slashSweep * (1 - slashActive);
            bladeWhip = side * (0.36 * slashWind - 0.58 * slashSweep);
            bladeFlare = slashActive;
          } else {
            // Off-hand scythe pulls wide back to counterbalance & clear the massive reaping sweep
            swingYaw = side * (0.28 + (slashWind * 0.35 + slashSweep * 0.65));
            armExt = -0.45 * (slashWind + slashActive * 0.7);
            armRaise += 3.5 * slashActive;
          }
        }
        const ay = bodyYaw + swingYaw;
        const aSin = Math.sin(ay), aCos = Math.cos(ay);
        const aRightX = aCos, aRightZ = -aSin;

        const sx = bodyX + uOffX + rightX * (side * 10.6 * S) + sinY * (2.6 * S);
        const sy = baseY + 42.8 * SY + side * walkRoll * 5 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 10.6 * S) + cosY * (2.6 * S);
        // Sculpted golden shoulder pauldron + signature Gigan spiked shoulder crests!
        renderer.pushHiSphere(sx, sy, sz, 8.2 * S, 7.8 * SY, 8.6 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.10, ay);
        renderer.pushWedge(sx + rightX * (side * 3.2 * S), sy + 4.0 * SY, sz + rightZ * (side * 3.2 * S),
          ay - side * 0.22, -0.25, -side * 0.65, 4.6 * S, 11.2 * SY, 8.2 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.14);

        const ex = sx + rightX * (side * (3.8 + bladeFlare * 2.6) * S) + aSin * ((5.6 + armExt * 5.8) * S);
        const ey = sy - (4.6 - armRaise * 0.48) * SY;
        const ez = sz + rightZ * (side * (3.8 + bladeFlare * 2.6) * S) + aCos * ((5.6 + armExt * 5.8) * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.6 * S, BODY_R, BODY_G, BODY_B, SKIN);

        const foreYaw = ay + bladeWhip * 0.45;
        const fSin = Math.sin(foreYaw), fCos = Math.cos(foreYaw);
        const fRightX = fCos, fRightZ = -fSin;

        const hxA = ex + fSin * ((10.2 + armExt * 10.8) * S);
        const hyA = ey + (armRaise * 0.36 - 1.4) * SY;
        const hzA = ez + fCos * ((10.2 + armExt * 10.8) * S);
        Wings.drawBone(renderer, ex, ey, ez, hxA, hyA, hzA, 3.3 * S, BODY_R, BODY_G, BODY_B, SKIN);

        // Ornate gilded forearm cuff + crimson cybernetic ring anchoring the giant Hook-Scythe
        renderer.pushCylinder(hxA - fSin * (1.8 * S), hyA, hzA - fCos * (1.8 * S), foreYaw, Math.PI * 0.5, 0,
          5.6 * S, 6.2 * S, 5.6 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.12);
        renderer.pushSphere(hxA, hyA, hzA, 4.4 * S, 4.4 * SY, 4.4 * S, DARK_R, DARK_G, DARK_B, 1, 0, foreYaw);

        // Massive 2-Segment Curved Chrome Hook-Scythe Blade whipping cleanly through the wide arc
        const bladeYaw = foreYaw + bladeWhip * 0.55;
        const bSin = Math.sin(bladeYaw), bCos = Math.cos(bladeYaw);
        const bRightX = bCos, bRightZ = -bSin;
        const scMidX = hxA + bSin * ((13.4 + bladeFlare * 2.2) * S) - bRightX * (side * 1.4 * S);
        const scMidY = hyA + (1.8 - bladeFlare * 1.2) * SY;
        const scMidZ = hzA + bCos * ((13.4 + bladeFlare * 2.2) * S) - bRightZ * (side * 1.4 * S);
        const scTipX = scMidX + bSin * (12.4 * S) - bRightX * (side * (6.2 + bladeFlare * 2.4) * S);
        const scTipY = scMidY - (8.0 - bladeFlare * 2.5) * SY;
        const scTipZ = scMidZ + bCos * (12.4 * S) - bRightZ * (side * (6.2 + bladeFlare * 2.4) * S);

        // Broad heavy chrome inner scythe shank
        Wings.drawBone(renderer, hxA, hyA, hzA, scMidX, scMidY, scMidZ, 2.4 * S, CHROME[0], CHROME[1], CHROME[2], 0.18 + bladeFlare * 0.35);
        // Razor hooked outer scythe tip curving inward & down like classic Gigan's giant sickles
        const hookDx = scTipX - scMidX, hookDy = scTipY - scMidY, hookDz = scTipZ - scMidZ;
        const hookLen = Math.hypot(hookDx, hookDy, hookDz) || 1;
        renderer.pushWedge(
          scMidX, scMidY, scMidZ,
          Math.atan2(hookDx, hookDz), Math.atan2(Math.hypot(hookDx, hookDz), hookDy), 0,
          2.6 * S, hookLen * 1.18, 5.0 * S, CHROME[0], CHROME[1], CHROME[2], 1, 0.22 + bladeFlare * 0.45
        );
        // Glowing crimson inner cutting edge along scythe crook (blazes hot during reaping slash!)
        Wings.drawBone(renderer, hxA + bSin * (2.5 * S), hyA - 1.2 * SY, hzA + bCos * (2.5 * S),
          scMidX - bRightX * (side * 0.8 * S), scMidY - 1.4 * SY, scMidZ - bRightZ * (side * 0.8 * S),
          (0.95 + bladeFlare * 0.65) * S, CRIMSON[0], CRIMSON[1], CRIMSON[2], 0.45 + opticFocus * 0.4 + bladeFlare * 0.55);
        if (bladeFlare > 0.15 && renderer.pushGlowSphere) {
          renderer.pushGlowSphere(scTipX, scTipY, scTipZ, 7.5 * S * bladeFlare, 7.5 * S * bladeFlare, 7.5 * S * bladeFlare, CRIMSON[0], 0.22, 0.30, 0.58 * bladeFlare, 2.0);
        }
      }

      // =========================================================================
      // 6. MOVIE-FAITHFUL GIGAN HEAD (Golden-Scaled Neck, Recessed Crimson Cyclops Visor
      //    under V-Brow Hood, Chrome Forehead Horn, Hooked Beak & Twin Cheek Mandibles!)
      // =========================================================================
      const hPitch = -roarAmt * 0.32 + walkPitch * 0.28;
      let nx = bodyX + uOffX + sinY * (2.6 * S);
      let ny = baseY + 45.2 * SY;
      let nz = bodyZ + uOffZ + cosY * (2.6 * S);
      for (let n = 0; n < 5; n++) {
        const nt = n / 4;
        nx += sinY * (1.2 * S);
        ny += 2.25 * SY;
        nz += cosY * (1.2 * S);
        const nr = (11.6 - nt * 3.8) * S;
        renderer.pushSphere(nx, ny, nz, nr, 4.8 * SY, nr * 1.06, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw);
        // Classic gilded Gigan throat & collar scale rings
        renderer.pushSphere(nx + sinY * (nr * 0.38), ny - 0.3 * SY, nz + cosY * (nr * 0.38),
          nr * 0.72, 2.3 * SY, nr * 0.56, GOLD_R, GOLD_G, GOLD_B, 1, 0.10, bodyYaw);
      }

      const HS = S * 0.80;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;
      const hx = nx + hFwdX * (3.2 * HS), hy = ny + 2.8 * HS + hFwdY * (3.2 * HS), hz = nz + hFwdZ * (3.2 * HS);

      // Predatory cyborg cranium + sleek golden helmet crown + backward-swept occipital crest
      renderer.pushHiSphere(hx, hy, hz, 9.0 * HS, 7.8 * HS, 13.0 * HS, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, hPitch, 0);
      renderer.pushSphere(
        hx - hFwdX * (0.4 * HS) + hUpX * (3.15 * HS),
        hy - hFwdY * (0.4 * HS) + hUpY * (3.15 * HS),
        hz - hFwdZ * (0.4 * HS) + hUpZ * (3.15 * HS),
        8.6 * HS, 3.3 * HS, 12.6 * HS, GOLD_R, GOLD_G, GOLD_B, 1, 0.10, bodyYaw, hPitch, 0
      );
      // Swept-back golden crest fin behind skull
      renderer.pushWedge(
        hx - hFwdX * (3.6 * HS) + hUpX * (2.6 * HS),
        hy - hFwdY * (3.6 * HS) + hUpY * (2.6 * HS),
        hz - hFwdZ * (3.6 * HS) + hUpZ * (2.6 * HS),
        bodyYaw, -0.78 + hPitch, 0, 3.4 * HS, 11.8 * HS, 7.6 * HS, GOLD_R, GOLD_G, GOLD_B, 1, 0.12
      );

      // Prominent Chrome-Silver Forward-Swept Forehead Antenna Horn perched cleanly above the visor crown
      renderer.pushClaw(
        hx + hFwdX * (3.4 * HS) + hUpX * (4.4 * HS),
        hy + hFwdY * (3.4 * HS) + hUpY * (4.4 * HS),
        hz + hFwdZ * (3.4 * HS) + hUpZ * (4.4 * HS),
        bodyYaw, 0.44 + hPitch, 0, 1.85 * HS, 12.6 * HS, 2.15 * HS, CHROME[0], CHROME[1], CHROME[2], 1, 0.18
      );

      // =========================================================================
      // ICONIC SINGULAR WRAP-AROUND CRIMSON CYCLOPS VISOR (Unbroken 120° Ruby Lens Band)
      // Built as a continuous forward-curved visor arc completely proud of the skull
      // with zero center obstruction, framed above & below by dark armored bezels.
      // =========================================================================
      const vBaseX = hx + hFwdX * (2.6 * HS) + hUpX * (1.15 * HS);
      const vBaseY = hy + hFwdY * (2.6 * HS) + hUpY * (1.15 * HS);
      const vBaseZ = hz + hFwdZ * (2.6 * HS) + hUpZ * (1.15 * HS);
      const vRadFwd = 5.35 * HS;
      const vRadLat = 5.10 * HS;

      // Single continuous golden visor hood brow curving cleanly ABOVE the entire visor arc
      renderer.pushSphere(
        vBaseX + hFwdX * (2.6 * HS) + hUpX * (1.85 * HS),
        vBaseY + hFwdY * (2.6 * HS) + hUpY * (1.85 * HS),
        vBaseZ + hFwdZ * (2.6 * HS) + hUpZ * (1.85 * HS),
        9.4 * HS, 1.55 * HS, 7.4 * HS, GOLD_R, GOLD_G, GOLD_B, 1, 0.12, bodyYaw, hPitch + 0.08, 0
      );

      // 5 tightly-overlapped curved visor segments forming ONE seamless wrap-around ruby glass band
      for (let vi = -2; vi <= 2; vi++) {
        const ang = vi * 0.48;
        const cA = Math.cos(ang);
        const sA = Math.sin(ang);
        const segYaw = bodyYaw + ang;
        const isEdge = Math.abs(vi) === 2;
        const segW = (isEdge ? 3.8 : 4.4) * HS;

        // Recessed dark armored visor frame/bezel framing cleanly above & below the red glass
        const bx = vBaseX + hFwdX * (cA * (vRadFwd - 0.35 * HS)) + rightX * (sA * (vRadLat - 0.25 * HS));
        const by = vBaseY + hFwdY * (cA * (vRadFwd - 0.35 * HS));
        const bz = vBaseZ + hFwdZ * (cA * (vRadFwd - 0.35 * HS)) + rightZ * (sA * (vRadLat - 0.25 * HS));
        renderer.pushSphere(bx, by, bz, segW * 1.08, 2.75 * HS, 2.25 * HS, DARK_R, DARK_G, DARK_B, 1, 0, segYaw, hPitch, 0);

        // Continuous unbroken glowing crimson Cyclops visor glass proud of the bezel
        const gx = vBaseX + hFwdX * (cA * vRadFwd) + rightX * (sA * vRadLat);
        const gy = vBaseY + hFwdY * (cA * vRadFwd);
        const gz = vBaseZ + hFwdZ * (cA * vRadFwd) + rightZ * (sA * vRadLat);
        const centerBoost = 1.0 - Math.abs(vi) * 0.08;
        renderer.pushSphere(
          gx, gy, gz,
          segW, 1.72 * HS, 1.90 * HS,
          CRIMSON[0], (0.04 + opticFocus * 0.32) * centerBoost, (0.08 + opticFocus * 0.22) * centerBoost,
          1, 0.88 + opticFocus * 0.12, segYaw, hPitch, 0
        );
      }

      // Sleek horizontal crimson-white laser-optic glint strip across the center of the singular visor
      const visorX = vBaseX + hFwdX * (vRadFwd + 0.45 * HS);
      const visorY = vBaseY + hFwdY * (vRadFwd + 0.45 * HS);
      const visorZ = vBaseZ + hFwdZ * (vRadFwd + 0.45 * HS);
      renderer.pushSphere(
        visorX, visorY, visorZ,
        4.4 * HS, 0.72 * HS, 1.45 * HS,
        1.0, 0.44 + opticFocus * 0.50, 0.40 + opticFocus * 0.52, 1, 0.98, bodyYaw, hPitch, 0
      );
      if (renderer.pushGlowSphere) {
        renderer.pushGlowSphere(
          visorX + hFwdX * (0.3 * HS), visorY + hFwdY * (0.3 * HS), visorZ + hFwdZ * (0.3 * HS),
          (7.6 + opticFocus * 2.4) * HS, (2.2 + opticFocus * 0.9) * HS, (2.8 + opticFocus * 1.2) * HS,
          CRIMSON[0], 0.10 + opticFocus * 0.30, 0.16 + opticFocus * 0.24, 0.42 + opticFocus * 0.36, 2.0,
          bodyYaw, hPitch, 0
        );
      }

      // Iconic Hooked Metallic Raptor Upper Beak (cleanly BELOW the visor rim) + Lower Beak + Twin Cheek Mandibles!
      renderer.pushWedge(
        hx + hFwdX * (6.4 * HS) - hUpX * (1.85 * HS),
        hy + hFwdY * (6.4 * HS) - hUpY * (1.85 * HS),
        hz + hFwdZ * (6.4 * HS) - hUpZ * (1.85 * HS),
        bodyYaw, hPitch + 1.72, 0, 5.0 * HS, 9.4 * HS, 3.8 * HS, CHROME[0], CHROME[1], CHROME[2], 1, 0.12
      );
      // Hooked downward raptor beak tip
      renderer.pushClaw(
        hx + hFwdX * (12.8 * HS) - hUpX * (2.5 * HS),
        hy + hFwdY * (12.8 * HS) - hUpY * (2.5 * HS),
        hz + hFwdZ * (12.8 * HS) - hUpZ * (2.5 * HS),
        bodyYaw, hPitch + 2.38, 0, 1.8 * HS, 4.6 * HS, 2.0 * HS, GOLD_R, GOLD_G, GOLD_B, 1, 0.12
      );
      // Articulated hinged metallic lower beak opening on roar
      const beakOpen = 0.12 + roarAmt * 0.65;
      renderer.pushWedge(
        hx + hFwdX * (5.8 * HS) - hUpX * ((3.2 + beakOpen * 2.2) * HS),
        hy + hFwdY * (5.8 * HS) - hUpY * ((3.2 + beakOpen * 2.2) * HS),
        hz + hFwdZ * (5.8 * HS) - hUpZ * ((3.2 + beakOpen * 2.2) * HS),
        bodyYaw, hPitch + 1.56 + beakOpen * 0.45, 0, 4.4 * HS, 8.6 * HS, 3.0 * HS, DARK_R, DARK_G, DARK_B, 1, 0.04
      );
      // Signature Twin Curved Metallic Chrome Cheek Mandibles (Pincers) flanking Gigan's beak!
      for (const side of SIDE_PAIR) {
        const mBaseX = hx + rightX * (side * 4.4 * HS) + hFwdX * (4.0 * HS) - hUpX * (2.4 * HS);
        const mBaseY = hy + hFwdY * (4.0 * HS) - hUpY * (2.4 * HS);
        const mBaseZ = hz + rightZ * (side * 4.4 * HS) + hFwdZ * (4.0 * HS) - hUpZ * (2.4 * HS);
        renderer.pushSphere(mBaseX, mBaseY, mBaseZ, 2.2 * HS, 2.2 * HS, 2.6 * HS, GOLD_R, GOLD_G, GOLD_B, 1, 0.10, bodyYaw, hPitch, 0);
        renderer.pushClaw(
          mBaseX + hFwdX * (1.2 * HS), mBaseY + hFwdY * (1.2 * HS), mBaseZ + hFwdZ * (1.2 * HS),
          bodyYaw - side * (0.28 - roarAmt * 0.22), 1.62 + hPitch + roarAmt * 0.18, side * 0.28,
          1.35 * HS, 7.6 * HS, 1.35 * HS, CHROME[0], CHROME[1], CHROME[2], 1, 0.16
        );
      }

      // Anchor Gigan's Cyclops Laser Vision strictly inside his glowing crimson visor optic!
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = visorX + hFwdX * (0.8 * HS);
        kaiju.mouthPos.y = visorY + hFwdY * (0.8 * HS);
        kaiju.mouthPos.z = visorZ + hFwdZ * (0.8 * HS);
      }
    }
  });
})();
