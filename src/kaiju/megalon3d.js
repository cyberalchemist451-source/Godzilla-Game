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
    description: 'Armored subterranean beetle kaiju that dives underground with Spacebar to tunnel under buildings, unleashes Napalm Horn Streams, and shatters blocks with spinning Twin Drills.',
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
      walkCadence: 2.95,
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
      tailSegments: 5,
      tailSegmentLength: 11.0,
      tailBaseY: 32,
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
        beamStyle: 'atomic',
        beamCount: 1,
        key: 'B',
        id: 'napalm-horn-stream',
        name: 'Napalm Bomb & Horn Blast',
        description: 'Hold B to channel superheated Seatopian napalm fire and horn lightning toward the cursor.',
        cooldown: 1.1,
        energyCost: 0,
        energyPerSec: 18,
        chargeTime: 0.65,
        duration: 4.5,
        range: 640,
        width: 24,
        dps: 225,
        shake: 4.8,
        glowRgb: [1.0, 0.56, 0.12]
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
      const beamGather = (beamRatio > 0.005 && !beamFiring) ? Math.sin(Math.min(1, beamRatio / 0.68) * Math.PI) : 0;
      const beamBrace = beamFiring ? 1.0 : (beamRatio > 0.58 ? Math.min(1, (beamRatio - 0.58) / 0.36) : 0);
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

      // 1. Short armored beetle abdomen/tail shell extending from rear pelvis
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (9.0 * S),
        anchorY: baseY + 23.0 * SY,
        anchorZ: bodyZ - cosY * (9.0 * S),
        heaveY: verticalHeave,
        baseR: 9.8 * S,
        tipR: 3.4 * S,
        r: SHELL_R, g: SHELL_G, b: SHELL_B,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          renderer.pushSphere(nx, ny - rad * 0.15, nz, rad * 1.12, rad * 0.78, rad * 1.05, GOLD_R, GOLD_G, GOLD_B, 1, 0, sYaw);
          if (i === len - 1) {
            renderer.pushWedge(nx, ny + 1.5 * SY, nz, sYaw + Math.PI, 1.32, 0, 4.2 * S, 9.5 * S, 4.2 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, 0);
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

      // 3. Broad olive-green carapace torso + 4 golden horizontal sternum ribs + folded back Wing Elytra
      const upperFwd = (sprintInt * 4.5 + quakeAmt * 4.2 + burrowDepthFrac * 8.0) * S;
      const uOffX = rightX * (walkRoll * 10 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 10 * S) + cosY * upperFwd;
      renderer.pushHiSphere(bodyX, baseY + 21.8 * SY, bodyZ, 22.8 * S, 23.0 * SY, 25.0 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + uOffX, baseY + 37.5 * SY, bodyZ + uOffZ, 25.2 * S, 21.0 * SY, 24.5 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);

      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const t = rIdx / 3;
        const ry = baseY + (20.5 + rIdx * 6.8) * SY;
        const rFwd = (12.8 - Math.abs(t - 0.5) * 1.4) * S + upperFwd * (0.2 + t * 0.65);
        renderer.pushSphere(bodyX + uOffX * (0.2 + t * 0.65) + sinY * rFwd, ry, bodyZ + uOffZ * (0.2 + t * 0.65) + cosY * rFwd,
          (11.8 + Math.sin(t * Math.PI) * 2.6) * S, 3.3 * SY, 5.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw, walkPitch, walkRoll);
      }

      // Paired dorsal beetle wing-case elytra arching up & back + fluttering inner amber wings on roar/beam
      const wingBuzz = roarAmt * 0.42 + beamBrace * 0.28 + Math.sin(time * 28) * 0.14 * Math.max(roarAmt, beamBrace);
      for (const side of SIDE_PAIR) {
        const elytraYaw = bodyYaw - side * (0.26 + wingBuzz * 0.55);
        const exBase = bodyX + uOffX + rightX * (side * 6.8 * S) - sinY * (8.5 * S);
        const eyBase = baseY + 42.0 * SY + side * walkRoll * 5 * SY;
        const ezBase = bodyZ + uOffZ + rightZ * (side * 6.8 * S) - cosY * (8.5 * S);
        // Dark metallic-green outer wing shell
        renderer.pushWedge(exBase, eyBase, ezBase,
          elytraYaw, -0.82 - wingBuzz * 0.25, -side * 0.34,
          11.2 * S, 28.0 * SY, 9.2 * S, SHELL_R * 0.92, SHELL_G * 1.04, SHELL_B * 0.92, 1, SKIN);
        // Inner translucent amber buzzing insect wing peeking below open elytra
        if (wingBuzz > 0.04) {
          renderer.pushWedge(exBase + rightX * (side * 4.5 * S), eyBase - 2.0 * SY, ezBase + rightZ * (side * 4.5 * S),
            bodyYaw - side * (0.55 + wingBuzz * 0.72), -0.62, -side * 0.65,
            8.2 * S, 24.0 * SY, 2.2 * S, WING_R, WING_G, WING_B, 0.86, 0.35);
        }
      }

      // 4. Twin Spinning Spiral Steel Forearm Drills & Armored Beetle Shoulders
      const drillRpm = time * (5.5 + (kaiju.clawTimer > 0 ? 22 : 0) + (kaiju.quakeTimer > 0 ? 20 : 0) + burrowDepthFrac * 24 + beamBrace * 8);
      for (const side of SIDE_PAIR) {
        const isStriker = kaiju.clawTimer > 0 && side === clawSide;
        const isOffHand = kaiju.clawTimer > 0 && side !== clawSide;
        const swing = isStriker ? armSwing : (isOffHand ? -armSwing * 0.32 : 0);
        const sx = bodyX + uOffX + rightX * (side * 12.6 * S) + sinY * (2.6 * S);
        const sy = baseY + 40.5 * SY + side * walkRoll * 5 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 12.6 * S) + cosY * (2.6 * S);

        // Armored shoulder cap
        renderer.pushWedge(sx, sy + 2.5 * SY, sz, bodyYaw, 0.15, -side * 0.42, 10.5 * S, 12.5 * SY, 12.2 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN);
        renderer.pushSphere(sx, sy, sz, 8.2 * S, 8.2 * SY, 8.6 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw);

        const reachFwd = (9.5 + Math.max(0, swing) * 14.5 + Math.min(0, swing) * 4.5 + burrowDepthFrac * 9.0 + beamBrace * 3.0) * S;
        const reachY = (-6.5 - quakeAmt * 18.0 + roarAmt * 10.0 + Math.max(0, swing) * 2.5 + burrowDepthFrac * 4.0) * SY;
        const wx = sx + rightX * (side * 3.8 * S) + sinY * (reachFwd * 0.55);
        const wy = sy + reachY * 0.55;
        const wz = sz + rightZ * (side * 3.8 * S) + cosY * (reachFwd * 0.55);
        Wings.drawBone(renderer, sx, sy, sz, wx, wy, wz, 3.8 * S, CHITIN_R, CHITIN_G, CHITIN_B, SKIN);

        // Drill Wrist Collar + Giant Tapered Steel Auger Cone!
        const dx = wx + sinY * (reachFwd * 0.52);
        const dy = wy + reachY * 0.45 - 1.5 * SY;
        const dz = wz + cosY * (reachFwd * 0.52);
        const drillPitch = 1.48 + quakeAmt * 0.62 - roarAmt * 0.42 - burrowDepthFrac * 0.15;
        const drillYaw = bodyYaw - side * (0.10 - Math.max(0, swing) * 0.08);
        renderer.pushSphere(wx, wy, wz, 5.8 * S, 5.8 * SY, 6.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw);
        renderer.pushClaw(dx, dy, dz,
          drillYaw, drillPitch, drillRpm * side,
          5.6 * S, 20.5 * S, 5.6 * S, STEEL_R, STEEL_G, STEEL_B, 1, 0);
        // Rotating fluted auger fins along each steel drill
        for (let f = 0; f < 3; f++) {
          const rot = drillRpm * side + f * ((Math.PI * 2) / 3);
          const finR = 2.6 * S;
          const offR = Math.cos(rot) * finR;
          renderer.pushWedge(
            dx + Math.cos(drillYaw) * offR + Math.sin(drillYaw) * (2.5 * S),
            dy + Math.sin(rot) * finR - quakeAmt * 2.5 * SY,
            dz - Math.sin(drillYaw) * offR + Math.cos(drillYaw) * (2.5 * S),
            drillYaw, drillPitch, rot,
            2.4 * S, 13.5 * S, 1.4 * S, CHITIN_R * 1.4, CHITIN_G * 1.4, CHITIN_B * 1.4, 1, 0
          );
        }
      }

      // 5. Armored Beetle Neck, Compound Crimson Eyes & Twin-Pronged Forehead Rhinoceros Horn
      const hPitch = -roarAmt * 0.28 + walkPitch * 0.40 + beamGather * 0.18 + burrowDepthFrac * 0.22;
      const chestTopX = bodyX + uOffX + sinY * (3.2 * S), chestTopY = baseY + 45.2 * SY, chestTopZ = bodyZ + uOffZ + cosY * (3.2 * S);
      const hx = bodyX + uOffX + sinY * (8.0 * S);
      const hy = baseY + 54.5 * SY;
      const hz = bodyZ + uOffZ + cosY * (8.0 * S);
      Wings.drawBone(renderer, chestTopX, chestTopY, chestTopZ, hx, hy - 2.0 * SY, hz, 6.8 * S, CHITIN_R, CHITIN_G, CHITIN_B, SKIN);
      renderer.pushSphere((chestTopX + hx) * 0.5, (chestTopY + hy) * 0.5, (chestTopZ + hz) * 0.5,
        11.8 * S, 9.2 * SY, 12.2 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw);

      const HS = S * 0.85;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

      // Armored head carapace + lower jaw + lateral mandibles
      renderer.pushHiSphere(hx, hy, hz, 10.6 * HS, 8.8 * HS, 14.0 * HS, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, hPitch, 0);
      renderer.pushSphere(hx + hFwdX * (7.0 * HS), hy + hFwdY * (7.0 * HS), hz + hFwdZ * (7.0 * HS),
        6.8 * HS, 5.2 * HS, 9.5 * HS, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, bodyYaw, hPitch, 0);

      for (const side of SIDE_PAIR) {
        // Big crimson-orange faceted compound eyes
        renderer.pushSphere(
          hx + hFwdX * (5.8 * HS) + rightX * (side * 4.4 * HS) + hUpX * (1.8 * HS),
          hy + hFwdY * (5.8 * HS) + hUpY * (1.8 * HS),
          hz + hFwdZ * (5.8 * HS) + rightZ * (side * 4.4 * HS) + hUpZ * (1.8 * HS),
          2.2 * HS, 1.9 * HS, 2.8 * HS, 1.0, 0.24, 0.08, 1, 0.90, bodyYaw - side * 0.22, hPitch, 0
        );
        // Side insectoid ear-fins & sharp gold jaw mandibles
        renderer.pushWedge(hx + rightX * (side * 4.8 * HS) + hUpX * (1.2 * HS),
          hy + hUpY * (1.2 * HS),
          hz + rightZ * (side * 4.8 * HS) + hUpZ * (1.2 * HS),
          bodyYaw - side * 0.35, -0.45 + hPitch, -side * 0.65, 2.4 * HS, 9.5 * HS, 4.8 * HS, GOLD_R, GOLD_G, GOLD_B, 1, 0);
        renderer.pushClaw(hx + hFwdX * (9.2 * HS) + rightX * (side * 3.2 * HS) - hUpX * (1.6 * HS),
          hy + hFwdY * (9.2 * HS) - hUpY * (1.6 * HS),
          hz + hFwdZ * (9.2 * HS) + rightZ * (side * 3.2 * HS) - hUpZ * (1.6 * HS),
          bodyYaw + side * 0.34, 1.56 + hPitch, 0, 1.2 * HS, 4.2 * HS, 1.2 * HS, 0.88, 0.84, 0.65, 1, 0);
      }

      // Iconic Y-Pronged / Star-Crested Golden Rhinoceros Beetle Forehead Horn!
      const hornEmissive = Math.min(1, beamRatio * 0.85 + roarAmt * 0.45 + quakeAmt * 0.55);
      const hbX = hx + hFwdX * (2.6 * HS) + hUpX * (3.6 * HS);
      const hbY = hy + hFwdY * (2.6 * HS) + hUpY * (3.6 * HS);
      const hbZ = hz + hFwdZ * (2.6 * HS) + hUpZ * (3.6 * HS);
      renderer.pushWedge(hbX, hbY, hbZ, bodyYaw, 0.52 + hPitch, 0, 3.6 * HS, 18.0 * HS, 6.2 * HS, GOLD_R, GOLD_G, GOLD_B, 1, hornEmissive);
      for (const side of SIDE_PAIR) {
        renderer.pushClaw(
          hbX + rightX * (side * 2.2 * HS) + hFwdX * (5.2 * HS) + hUpX * (8.5 * HS),
          hbY + hFwdY * (5.2 * HS) + hUpY * (8.5 * HS),
          hbZ + rightZ * (side * 2.2 * HS) + hFwdZ * (5.2 * HS) + hUpZ * (8.5 * HS),
          bodyYaw - side * 0.25, 0.42 + hPitch, -side * 0.38, 1.5 * HS, 8.8 * HS, 1.5 * HS, 1.0, 0.84, 0.22, 1, Math.max(0.25, hornEmissive)
        );
      }

      // Hinged jaw & glowing Napalm mouth port
      const jawOpen = Math.max(0.20, beamRatio * 1.05, roarAmt * 0.95);
      renderer.pushSphere(hx + hFwdX * (5.8 * HS), hy - (2.1 + jawOpen * 2.2) * HS, hz + hFwdZ * (5.8 * HS),
        5.8 * HS, 2.4 * HS, 11.2 * HS, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, bodyYaw, hPitch + jawOpen * 0.42, 0);

      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = hx + hFwdX * (8.2 * HS);
        kaiju.mouthPos.y = hy - 1.2 * HS + hFwdY * (8.2 * HS);
        kaiju.mouthPos.z = hz + hFwdZ * (8.2 * HS);
      }
      if (kaiju.hornPos) {
        kaiju.hornPos.x = hbX + hFwdX * (9.5 * HS) + hUpX * (10.5 * HS);
        kaiju.hornPos.y = hbY + hFwdY * (9.5 * HS) + hUpY * (10.5 * HS);
        kaiju.hornPos.z = hbZ + hFwdZ * (9.5 * HS) + hUpZ * (10.5 * HS);
      }
    }
  });
})();
