window.Kaiju3D = window.Kaiju3D || {};

/**
 * Megalon (Seatopian Beetle Guardian) — Metallic olive-green cyborg-beetle kaiju featuring
 * stacked golden chest ribs, shimmering wing elytra covers, crimson faceted compound eyes,
 * a twin-pronged golden forehead horn firing Geothermal Napalm / Horn Lightning, spinning
 * Twin Arm Drills, Seismic Quake tremor slams, and Spacebar Subterranean Burrowing.
 */
(function () {
  const S = 1.84;
  const V = 1.18;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  const SHELL_R = 0.24, SHELL_G = 0.31, SHELL_B = 0.22;
  const CHITIN_R = 0.14, CHITIN_G = 0.18, CHITIN_B = 0.15;
  const GOLD_R = 0.94, GOLD_G = 0.66, GOLD_B = 0.14;
  const STEEL_R = 0.62, STEEL_G = 0.66, STEEL_B = 0.72;
  const WING_R = 0.88, WING_G = 0.56, WING_B = 0.16;
  const DIRT_R = 0.42, DIRT_G = 0.28, DIRT_B = 0.16;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'megalon',
    name: 'Megalon',
    title: 'Seatopian Drill Colossus',
    description: 'Armored subterranean beetle kaiju that dives underground with Spacebar to tunnel under buildings, unleashes crackling Star-Horn Lightning, and shatters blocks with spinning Twin Drills.',
    capabilities: {
      canFly: false,
      canBurrow: true,
      burrowDepth: -112,
      burrowSpeedMultiplier: 1.62,
      ascendSpeed: 215
    },
    stats: {
      weightClass: 'heavy',
      speed: 60,
      sprintSpeedMultiplier: 1.78,
      sprintCadenceMultiplier: 1.50,
      sprintStompDpsMultiplier: 3.4,
      ramImpactDamage: 205,
      ramImpactCooldown: 0.32,
      ramShake: 7.2,
      walkCadence: Math.PI,
      radius: 56,
      height: 162,
      mouthHeight: 118,
      sweepHeight: 34,
      meleeHeight: 92,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 116,
      footstepShake: 4.4,
      footstepShakeDuration: 0.24,
      tailSegments: 3,
      tailSegmentLength: 7.0,
      tailBaseY: 28,
      cameraDistanceY: 445,
      cameraDistanceZ: 395,
      cameraTargetY: 54
    },
    theme: {
      primaryColor: '#365314',
      accentColor: '#f59e0b'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'lightning',
        originFromHorn: true,
        beamCount: 1,
        key: 'B',
        id: 'horn-lightning',
        name: 'Horn Lightning',
        description: 'Channel crackling Seatopian golden lightning directly from Megalon’s twin-pronged forehead horn toward the cursor.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.48,
        fireDuration: 2.65,
        range: 840,
        beamRadius: 22,
        dps: 335,
        shake: 4.8,
        coreRgb: [1.0, 0.99, 0.88],
        glowRgb: [1.0, 0.82, 0.16]
      },
      sweep: {
        kind: 'seismicQuake',
        key: 'T',
        id: 'seatopian-quake',
        name: 'Seismic Quake',
        description: 'Plunge both spinning drills into the earth to unleash a building-shattering subterranean shockwave.',
        cooldown: 2.0,
        energyCost: 22,
        animDuration: 0.58,
        range: 285,
        verticalReach: 220,
        damage: 190,
        shake: 11.8,
        glowRgb: [1.0, 0.55, 0.12]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'twin-drill-gore',
        name: 'Twin Drill Gore',
        description: 'Alternate high-speed spinning steel arm-drill thrusts to bore straight through skyscrapers.',
        cooldown: 0.42,
        energyCost: 9,
        animDuration: 0.46,
        arcRadians: Math.PI * 0.68,
        range: 198,
        verticalReach: 165,
        damage: 195,
        lungeSpeed: 108,
        clawMarks: 3,
        shake: 7.4,
        glowRgb: [1.0, 0.72, 0.22]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'seatopian-screech',
        name: 'Beetle Resonance',
        description: 'Vibrate wing elytra shells and ignite the Seatopian forehead horn with a metallic screech.',
        cooldown: 2.5,
        energyCost: 0,
        animDuration: 1.55,
        shake: 4.8
      }
    },

    render3D(renderer, kaiju, time) {
      const Wings = window.Kaiju3D.Wings;
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const beamGather = (beamRatio > 0.005 && !beamFiring && !beamRecovering) ? Math.sin(Math.min(1, beamRatio / 0.68) * Math.PI) : 0;
      const beamBrace = beamFiring ? 1.0 : beamRecovering ? beamRatio : (beamRatio > 0.58 ? Math.min(1, (beamRatio - 0.58) / 0.36) : 0);
      const quakeAmt = kaiju.quakeTimer > 0
        ? Math.sin((1 - kaiju.quakeTimer / 0.58) * Math.PI)
        : 0;

      let armSwing = 0;
      if (kaiju.clawTimer > 0) {
        const dur = kaiju.clawDuration || 0.46;
        const p = 1 - kaiju.clawTimer / dur;
        armSwing = p < 0.32 ? -0.58 * (p / 0.32) : 1.38 * Math.sin(((p - 0.32) / 0.68) * Math.PI);
      }
      const clawSide = kaiju.clawSide || 1;

      const burrowDepthFrac = kaiju.y < 0 ? Math.min(1, -kaiju.y / 85) : 0;
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * (1 - burrowDepthFrac * 0.65);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const lateralSway = -stride * 3.8 * S * (1 - burrowDepthFrac * 0.7);
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 1.9 - 0.2) * walkInt - quakeAmt * 3.2 - beamBrace * 1.4) * S;
      const walkRoll = stride * 0.048 * (1 - burrowDepthFrac * 0.7);
      const walkPitch = 0.04 * walkInt + sprintInt * 0.20 + quakeAmt * 0.28 + burrowDepthFrac * 0.42 - roarAmt * 0.14;
      const bodyYaw = kaiju.yaw - stride * 0.06;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      if (kaiju.y >= -18) {
        const groundFade = Math.max(0.25, 1 + Math.min(0, kaiju.y) / 24);
        renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 52 * S, 0.3, 52 * S, 0.04, 0.05, 0.04, 0.44 * groundFade, 0);
      }

      // Surface churning earth mound & spinning rock clods while burrowing beneath streets!
      if (kaiju.y < -4) {
        const surfAmt = Math.min(1, (-kaiju.y) / 22);
        const moundR = (28 + 18 * surfAmt) * S;
        renderer.pushCylinder(bodyX, 1.2, bodyZ, 0, 0, 0, moundR * 2.0, 2.2 * surfAmt, moundR * 2.0, DIRT_R * 0.72, DIRT_G * 0.72, DIRT_B * 0.72, 0.92, 0);
        for (let d = 0; d < 8; d++) {
          const ang = (d / 8) * Math.PI * 2 + time * 4.2;
          const dist = moundR * (0.58 + (d % 2) * 0.32);
          const clodScale = (4.5 + (d % 3) * 2.1) * S * surfAmt;
          renderer.pushWedge(
            bodyX + Math.sin(ang) * dist,
            3.2 * S * surfAmt + Math.abs(Math.sin(time * 9 + d)) * 4.0 * surfAmt,
            bodyZ + Math.cos(ang) * dist,
            ang, 0.4 + (d % 2) * 0.3, 0,
            clodScale, clodScale * 1.4, clodScale * 1.2,
            d % 3 === 0 ? DIRT_R * 1.15 : DIRT_R * 0.85, DIRT_G, DIRT_B, 1, 0
          );
        }
      }

      // 1. Compact tucked segmented beetle abdomen behind thorax (no lizard tail)
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (6.5 * S),
        anchorY: baseY + 23.0 * SY,
        anchorZ: bodyZ - cosY * (6.5 * S),
        heaveY: verticalHeave,
        baseR: 10.5 * S,
        tipR: 5.2 * S,
        r: SHELL_R * 0.92, g: SHELL_G * 0.92, b: SHELL_B * 0.92,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          renderer.pushSphere(nx, ny - rad * 0.10, nz, rad * 1.15, rad * 0.72, rad * 1.05, CHITIN_R, CHITIN_G, CHITIN_B, 1, 0, sYaw);
          if (i === len - 1) {
            renderer.pushHiSphere(nx, ny, nz, 8.2 * S, 7.6 * SY, 9.2 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, sYaw);
          }
        }
      });

      // 2. Heavy armored beetle legs, knee plates & 3-toed metal claws
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.0 * S;
        const hipX = bodyX + rightX * (side * 12.2 * S);
        const hipZ = bodyZ + rightZ * (side * 12.2 * S);
        const outYaw = bodyYaw + side * 0.08;
        const thighX = hipX + sinY * (lStride * 4.2 * S), thighY = baseY + 20.5 * SY + liftY * 0.3, thighZ = hipZ + cosY * (lStride * 4.2 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 14.5 * S, 23.0 * SY, 19.5 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, outYaw, -lStride * 0.24, 0);
        const footX = hipX + sinY * (lStride * 7.0 + 4.2) * S, footY = baseY + 2.8 * SY + liftY, footZ = hipZ + cosY * (lStride * 7.0 + 4.2) * S;
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 4.8 * S, CHITIN_R, CHITIN_G, CHITIN_B, SKIN);
        // Golden beetle knee crest
        renderer.pushWedge((thighX + footX) * 0.5 + sinY * (4.0 * S), (thighY + footY) * 0.5 + 1.8 * SY, (thighZ + footZ) * 0.5 + cosY * (4.0 * S),
          outYaw, 0.52, 0, 4.8 * S, 6.2 * SY, 5.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0);
        renderer.pushSphere(footX, footY, footZ, 12.4 * S, 8.2 * SY, 15.6 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, outYaw);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = outYaw + toe * 0.22;
          renderer.pushClaw(footX + Math.sin(tYaw) * (6.2 * S), footY - 1.2 * SY, footZ + Math.cos(tYaw) * (6.2 * S),
            tYaw, 1.55, 0, 1.75 * S, 4.6 * S, 1.75 * S, STEEL_R, STEEL_G, STEEL_B, 1, 0);
        }
      }

      // 3. Broad olive-green beetle carapace, layered gold armor sternum bands & striped Elytra wing covers
      const upperFwd = (sprintInt * 4.5 + quakeAmt * 4.2 + burrowDepthFrac * 8.0) * S;
      const uOffX = rightX * (walkRoll * 10 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 10 * S) + cosY * upperFwd;
      renderer.pushHiSphere(bodyX, baseY + 22.0 * SY, bodyZ, 23.2 * S, 23.2 * SY, 24.8 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + uOffX, baseY + 37.8 * SY, bodyZ + uOffZ, 25.8 * S, 20.6 * SY, 24.6 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      // Heavy beetle pronotum upper thorax collar framing neck
      renderer.pushHiSphere(bodyX + uOffX - sinY * (1.2 * S), baseY + 44.8 * SY, bodyZ + uOffZ - cosY * (1.2 * S),
        22.5 * S, 11.2 * SY, 20.2 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);

      // 4 crisp segmented golden ventral chitin plates with dark inter-segment seams
      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const t = rIdx / 3;
        const ry = baseY + (20.2 + rIdx * 6.5) * SY;
        const rFwd = (12.4 - Math.abs(t - 0.5) * 1.1) * S + upperFwd * (0.2 + t * 0.65);
        const rw = (14.4 + Math.sin(t * Math.PI) * 3.0) * S;
        renderer.pushSphere(bodyX + uOffX * (0.2 + t * 0.65) + sinY * rFwd, ry, bodyZ + uOffZ * (0.2 + t * 0.65) + cosY * rFwd,
          rw, 2.7 * SY, 4.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw, walkPitch, walkRoll);
        if (rIdx < 3) {
          renderer.pushSphere(bodyX + uOffX * (0.2 + t * 0.65) + sinY * (rFwd - 0.4 * S), ry + 3.2 * SY, bodyZ + uOffZ * (0.2 + t * 0.65) + cosY * (rFwd - 0.4 * S),
            rw * 0.96, 1.3 * SY, 4.0 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, 0, bodyYaw, walkPitch, walkRoll);
        }
      }

      // Glossy domed striped beetle wing covers (Elytra) curving neatly down back (split slightly on roar/beam)
      const wingBuzz = roarAmt * 0.45 + beamBrace * 0.25 + Math.sin(time * 28) * 0.14 * Math.max(roarAmt, beamBrace);
      for (const side of SIDE_PAIR) {
        const sOpen = wingBuzz * 0.42;
        const exBase = bodyX + uOffX * 0.65 + rightX * (side * (6.8 + sOpen * 12.0) * S) - sinY * (10.5 * S);
        const eyBase = baseY + 34.5 * SY + side * walkRoll * 4 * SY;
        const ezBase = bodyZ + uOffZ * 0.65 + rightZ * (side * (6.8 + sOpen * 12.0) * S) - cosY * (10.5 * S);
        const elYaw = bodyYaw - side * (0.16 + sOpen * 0.52);
        // Curved domed carapace elytra shell hugging spine
        renderer.pushHiSphere(exBase, eyBase, ezBase,
          12.8 * S, 24.5 * SY, 9.2 * S, SHELL_R * 0.88, SHELL_G * 0.98, SHELL_B * 0.86, 1, SKIN, elYaw, -0.22 + walkPitch, -side * (0.22 + sOpen * 0.4));
        // Beetle stripe bands down each wing shell
        for (let st = -1; st <= 1; st += 2) {
          renderer.pushSphere(
            exBase + rightX * (side * st * 2.2 * S) - sinY * (1.4 * S),
            eyBase + st * 2.4 * SY,
            ezBase + rightZ * (side * st * 2.2 * S) - cosY * (1.4 * S),
            4.2 * S, 18.0 * SY, 5.2 * S, CHITIN_R * 0.85, CHITIN_G * 0.85, CHITIN_B * 0.85, 1, 0,
            elYaw, -0.22 + walkPitch, -side * (0.22 + sOpen * 0.4)
          );
        }
        // Translucent amber beetle hindwings buzzing smoothly beneath open elytra
        if (wingBuzz > 0.05) {
          renderer.pushWedge(exBase + rightX * (side * 5.2 * S), eyBase + 1.0 * SY, ezBase + rightZ * (side * 5.2 * S),
            bodyYaw - side * (0.58 + wingBuzz * 0.72), -0.68, -side * 0.68,
            8.5 * S, 23.0 * SY, 2.0 * S, WING_R, WING_G, WING_B, 0.86, 0.35);
        }
      }

      // 4. Heavy Pointed Spiral Steel Drill-Claw Forearms & Armored Beetle Shoulders
      const drillRpm = time * (6.2 + (kaiju.clawTimer > 0 ? 24 : 0) + (kaiju.quakeTimer > 0 ? 22 : 0) + burrowDepthFrac * 26 + beamBrace * 8);
      for (const side of SIDE_PAIR) {
        const isStriker = kaiju.clawTimer > 0 && side === clawSide;
        const isOffHand = kaiju.clawTimer > 0 && side !== clawSide;
        const swing = isStriker ? armSwing : (isOffHand ? -armSwing * 0.32 : 0);
        const sx = bodyX + uOffX + rightX * (side * 13.8 * S) + sinY * (2.2 * S);
        const sy = baseY + 41.0 * SY + side * walkRoll * 5 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 13.8 * S) + cosY * (2.2 * S);

        // Heavy spiked beetle shoulder carapace cap + joint sphere
        renderer.pushWedge(sx + rightX * (side * 2.2 * S), sy + 3.0 * SY, sz + rightZ * (side * 2.2 * S),
          bodyYaw - side * 0.2, 0.12, -side * 0.52, 11.8 * S, 13.5 * SY, 12.8 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN);
        renderer.pushSphere(sx, sy, sz, 9.2 * S, 8.8 * SY, 9.2 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw);

        const reachFwd = (11.5 + Math.max(0, swing) * 16.5 + Math.min(0, swing) * 4.5 + burrowDepthFrac * 10.5 + beamBrace * 3.5) * S;
        const reachY = (-4.2 - quakeAmt * 18.5 + roarAmt * 9.5 + Math.max(0, swing) * 3.0 + burrowDepthFrac * 3.5) * SY;
        const wx = sx + rightX * (side * 4.2 * S) + sinY * (reachFwd * 0.58);
        const wy = sy + reachY * 0.58;
        const wz = sz + rightZ * (side * 4.2 * S) + cosY * (reachFwd * 0.58);
        Wings.drawBone(renderer, sx, sy, sz, wx, wy, wz, 4.4 * S, SHELL_R, SHELL_G, SHELL_B, SKIN);
        renderer.pushSphere(wx, wy, wz, 7.2 * S, 7.0 * SY, 7.4 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, bodyYaw);

        // Giant Forward-Pointed Spiral Mechanical Steel Drill Head anchored cleanly to forearm wrist!
        const drillYaw = bodyYaw + side * (0.16 - Math.max(0, swing) * 0.08);
        const drillPitch = 1.44 + quakeAmt * 0.68 - roarAmt * 0.40 - burrowDepthFrac * 0.12;
        const spSin = Math.sin(drillPitch), spCos = Math.cos(drillPitch);
        const dDirX = Math.sin(drillYaw) * spSin, dDirY = spCos, dDirZ = Math.cos(drillYaw) * spSin;
        const dRightX = Math.cos(drillYaw), dRightZ = -Math.sin(drillYaw);
        const dUpX = dDirY * dRightZ, dUpY = dDirZ * dRightX - dDirX * dRightZ, dUpZ = -dDirY * dRightX;

        // Flared gold mechanical drill socket cuff (roll=0 so axis stays strictly aligned along forearm!)
        renderer.pushCylinder(
          wx + dDirX * (2.6 * S), wy + dDirY * (2.6 * S), wz + dDirZ * (2.6 * S),
          drillYaw, drillPitch, 0,
          12.4 * S, 5.4 * S, 12.4 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0
        );
        // Heavy stepped metallic drill base collar + solid straight pointed steel cone (27.5*S long!)
        renderer.pushCylinder(
          wx + dDirX * (6.2 * S), wy + dDirY * (6.2 * S), wz + dDirZ * (6.2 * S),
          drillYaw, drillPitch, 0,
          13.2 * S, 5.6 * S, 13.2 * S, STEEL_R * 0.92, STEEL_G * 0.92, STEEL_B * 0.92, 1, 0
        );
        const coneBaseX = wx + dDirX * (5.6 * S);
        const coneBaseY = wy + dDirY * (5.6 * S);
        const coneBaseZ = wz + dDirZ * (5.6 * S);
        renderer.pushWedge(
          coneBaseX, coneBaseY, coneBaseZ,
          drillYaw, drillPitch, 0,
          12.6 * S, 28.0 * S, 12.6 * S, STEEL_R * 1.12, STEEL_G * 1.12, STEEL_B * 1.12, 1, 0
        );
        // Stepped concentric dark steel rings + spinning helical auger nodules spiraling down the cone
        for (let ring = 0; ring < 3; ring++) {
          const tRing = 10.2 + ring * 5.6;
          const rSize = (10.4 - ring * 2.5) * S;
          const rX = wx + dDirX * (tRing * S);
          const rY = wy + dDirY * (tRing * S);
          const rZ = wz + dDirZ * (tRing * S);
          renderer.pushCylinder(
            rX, rY, rZ,
            drillYaw, drillPitch, 0,
            rSize, 1.4 * S, rSize, CHITIN_R * 1.6, CHITIN_G * 1.6, CHITIN_B * 1.6, 1, 0
          );
          const helixRad = rSize * 0.50;
          for (let h = 0; h < 2; h++) {
            const ang = drillRpm * side + ring * 1.15 + h * Math.PI;
            const ca = Math.cos(ang) * helixRad;
            const sa = Math.sin(ang) * helixRad;
            renderer.pushSphere(
              rX + dRightX * ca + dUpX * sa,
              rY + dUpY * sa,
              rZ + dRightZ * ca + dUpZ * sa,
              2.6 * S, 2.2 * S, 2.6 * S, STEEL_R * 1.25, STEEL_G * 1.25, STEEL_B * 1.25, 1, 0, drillYaw, drillPitch, 0
            );
          }
        }
      }

      // 5. Insect Beetle Neck, Giant Bulbous Bug Compound Eyes & Bold Curved Rhinocerous-Beetle Horn
      const hPitch = -roarAmt * 0.26 + walkPitch * 0.36 + beamGather * 0.16 + burrowDepthFrac * 0.22;
      const chestTopX = bodyX + uOffX + sinY * (3.6 * S), chestTopY = baseY + 45.8 * SY, chestTopZ = bodyZ + uOffZ + cosY * (3.6 * S);
      const hx = bodyX + uOffX + sinY * (8.8 * S);
      const hy = baseY + 54.5 * SY;
      const hz = bodyZ + uOffZ + cosY * (8.8 * S);
      Wings.drawBone(renderer, chestTopX, chestTopY, chestTopZ, hx, hy - 2.0 * SY, hz, 7.2 * S, CHITIN_R, CHITIN_G, CHITIN_B, SKIN);
      renderer.pushSphere((chestTopX + hx) * 0.5, (chestTopY + hy) * 0.5, (chestTopZ + hz) * 0.5,
        12.4 * S, 9.2 * SY, 12.6 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw);

      const HS = S * 0.88;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

      // Angular beetle head capsule + chitin cheek plates + tapered snout
      renderer.pushHiSphere(hx, hy, hz, 10.4 * HS, 8.6 * HS, 13.8 * HS, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, hPitch, 0);
      renderer.pushSphere(hx + hFwdX * (6.8 * HS), hy + hFwdY * (6.8 * HS), hz + hFwdZ * (6.8 * HS),
        6.4 * HS, 5.2 * HS, 9.4 * HS, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, bodyYaw, hPitch, 0);
      // Dark dorsal helmet ridge behind horn base
      renderer.pushWedge(hx - hFwdX * (1.2 * HS) + hUpX * (3.2 * HS), hy - hFwdY * (1.2 * HS) + hUpY * (3.2 * HS), hz - hFwdZ * (1.2 * HS) + hUpZ * (3.2 * HS),
        bodyYaw, -0.35 + hPitch, 0, 7.5 * HS, 8.5 * HS, 8.5 * HS, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN);

      for (const side of SIDE_PAIR) {
        // Dark chitin orbital eye rims framing the huge insect compound lenses
        renderer.pushSphere(
          hx + hFwdX * (4.2 * HS) + rightX * (side * 4.4 * HS) + hUpX * (1.6 * HS),
          hy + hFwdY * (4.2 * HS) + hUpY * (1.6 * HS),
          hz + hFwdZ * (4.2 * HS) + rightZ * (side * 4.4 * HS) + hUpZ * (1.6 * HS),
          3.4 * HS, 4.4 * HS, 4.4 * HS, CHITIN_R * 0.7, CHITIN_G * 0.7, CHITIN_B * 0.7, 1, 0, bodyYaw - side * 0.18, hPitch, 0
        );
        // HUGE Bulbous Fiery-Amber / Orange Compound Bug Eyes!
        renderer.pushHiSphere(
          hx + hFwdX * (4.9 * HS) + rightX * (side * 4.9 * HS) + hUpX * (1.8 * HS),
          hy + hFwdY * (4.9 * HS) + hUpY * (1.8 * HS),
          hz + hFwdZ * (4.9 * HS) + rightZ * (side * 4.9 * HS) + hUpZ * (1.8 * HS),
          3.2 * HS, 4.0 * HS, 4.1 * HS, 1.0, 0.36, 0.06, 1, 0.88, bodyYaw - side * 0.22, hPitch, 0
        );
        // Faceted specular insect eye highlight lens
        renderer.pushSphere(
          hx + hFwdX * (6.2 * HS) + rightX * (side * 5.6 * HS) + hUpX * (2.6 * HS),
          hy + hFwdY * (6.2 * HS) + hUpY * (2.6 * HS),
          hz + hFwdZ * (6.2 * HS) + rightZ * (side * 5.6 * HS) + hUpZ * (2.6 * HS),
          1.4 * HS, 1.8 * HS, 1.8 * HS, 1.0, 0.76, 0.22, 1, 0.96, bodyYaw - side * 0.22, hPitch, 0
        );
        // Curved inward-pincering beetle mouth mandibles framing oral port
        renderer.pushClaw(
          hx + hFwdX * (8.8 * HS) + rightX * (side * 3.0 * HS) - hUpX * (1.6 * HS),
          hy + hFwdY * (8.8 * HS) - hUpY * (1.6 * HS),
          hz + hFwdZ * (8.8 * HS) + rightZ * (side * 3.0 * HS) - hUpZ * (1.6 * HS),
          bodyYaw - side * 0.55, 1.48 + hPitch, side * 0.35, 1.4 * HS, 5.4 * HS, 1.4 * HS, 0.88, 0.82, 0.58, 1, 0
        );
      }

      // ICONIC CURVED GOLDEN KABUTOMUSHI (RHINOCEROS BEETLE) FOREHEAD HORN!
      const hornEmissive = Math.min(1, 0.28 + beamRatio * 0.72 + roarAmt * 0.45 + quakeAmt * 0.55);
      const hbX = hx + hFwdX * (3.6 * HS) + hUpX * (3.2 * HS);
      const hbY = hy + hFwdY * (3.6 * HS) + hUpY * (3.2 * HS);
      const hbZ = hz + hFwdZ * (3.6 * HS) + hUpZ * (3.2 * HS);
      renderer.pushSphere(hbX, hbY, hbZ, 4.6 * HS, 3.8 * HS, 5.2 * HS, GOLD_R * 0.82, GOLD_G * 0.82, GOLD_B * 0.82, 1, hornEmissive * 0.5, bodyYaw, hPitch, 0);

      // Forward-jutting lower beetle horn segment (solid tapered blade) -> arching smoothly upward into Y-fork!
      const h1Pitch = 0.68 + hPitch;
      const h1Sin = Math.sin(h1Pitch), h1Cos = Math.cos(h1Pitch);
      const h1Len = 10.5 * HS;
      renderer.pushWedge(hbX, hbY, hbZ, bodyYaw, h1Pitch, 0, 4.2 * HS, h1Len * 1.15, 4.8 * HS, 1.0, 0.76, 0.14, 1, hornEmissive);

      const midX = hbX + sinY * h1Sin * h1Len;
      const midY = hbY + h1Cos * h1Len;
      const midZ = hbZ + cosY * h1Sin * h1Len;
      const h2Pitch = 0.16 + hPitch;
      const h2Sin = Math.sin(h2Pitch), h2Cos = Math.cos(h2Pitch);
      const h2Len = 9.2 * HS;
      renderer.pushSphere(midX, midY, midZ, 3.4 * HS, 3.4 * HS, 3.4 * HS, 1.0, 0.78, 0.16, 1, hornEmissive, bodyYaw);
      renderer.pushWedge(midX, midY, midZ, bodyYaw, h2Pitch, 0, 3.2 * HS, h2Len * 1.1, 3.6 * HS, 1.0, 0.82, 0.18, 1, hornEmissive);

      // Seamless V-fork crown prongs anchored squarely into the top of the second horn shaft
      const hTipX = midX + sinY * h2Sin * (h2Len * 0.82);
      const hTipY = midY + h2Cos * (h2Len * 0.82);
      const hTipZ = midZ + cosY * h2Sin * (h2Len * 0.82);
      let leftProngX = hTipX, leftProngY = hTipY, leftProngZ = hTipZ;
      let rightProngX = hTipX, rightProngY = hTipY, rightProngZ = hTipZ;
      for (const side of SIDE_PAIR) {
        const fx = hFwdX * 0.18 + hUpX * 0.88 + rightX * (side * 0.45);
        const fy = hFwdY * 0.18 + hUpY * 0.88;
        const fz = hFwdZ * 0.18 + hUpZ * 0.88 + rightZ * (side * 0.45);
        const fLen = Math.hypot(fx, fy, fz) || 1;
        const px = hTipX + (fx / fLen) * (6.2 * HS);
        const py = hTipY + (fy / fLen) * (6.2 * HS);
        const pz = hTipZ + (fz / fLen) * (6.2 * HS);
        if (side === -1) { leftProngX = px; leftProngY = py; leftProngZ = pz; }
        else { rightProngX = px; rightProngY = py; rightProngZ = pz; }
        renderer.pushWedge(
          hTipX, hTipY, hTipZ,
          Math.atan2(fx, fz), Math.atan2(Math.hypot(fx, fz), fy), 0,
          2.1 * HS, 7.6 * HS, 2.5 * HS, 1.0, 0.88, 0.24, 1, hornEmissive
        );
      }

      // Exact center cradle between the twin V-fork horn prongs (Horn Lightning emitter!)
      const forkMidX = (leftProngX + rightProngX) * 0.5;
      const forkMidY = (leftProngY + rightProngY) * 0.5;
      const forkMidZ = (leftProngZ + rightProngZ) * 0.5;

      // Crackling golden-white electric plasma arc dancing between the two horn prongs during B charge/fire
      if (beamRatio > 0.05 || beamFiring) {
        const arcGlow = beamFiring ? 1.0 : Math.min(1, beamRatio * 1.4);
        const pulse = 1 + Math.sin(time * 36) * 0.22;
        Wings.drawBone(renderer, leftProngX, leftProngY, leftProngZ, rightProngX, rightProngY, rightProngZ, 0.95 * HS * arcGlow, 1.0, 0.96, 0.72, 1.0);
        renderer.pushSphere(forkMidX, forkMidY, forkMidZ, 3.8 * HS * arcGlow * pulse, 3.8 * HS * arcGlow * pulse, 3.8 * HS * arcGlow * pulse, 1.0, 0.94, 0.58, 0.95, 1.0);
      }

      // Hinged jaw & oral port
      const jawOpen = Math.max(0.20, roarAmt * 0.95);
      renderer.pushSphere(hx + hFwdX * (5.8 * HS), hy - (2.1 + jawOpen * 2.2) * HS, hz + hFwdZ * (5.8 * HS),
        5.8 * HS, 2.4 * HS, 11.2 * HS, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, bodyYaw, hPitch + jawOpen * 0.42, 0);

      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = hx + hFwdX * (8.2 * HS);
        kaiju.mouthPos.y = hy - 1.2 * HS + hFwdY * (8.2 * HS);
        kaiju.mouthPos.z = hz + hFwdZ * (8.2 * HS);
      }
      if (kaiju.hornPos) {
        kaiju.hornPos.x = forkMidX;
        kaiju.hornPos.y = forkMidY;
        kaiju.hornPos.z = forkMidZ;
      }
    }
  });
})();
