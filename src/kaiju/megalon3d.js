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

  const SHELL_R = 0.23, SHELL_G = 0.33, SHELL_B = 0.19;
  const CHITIN_R = 0.12, CHITIN_G = 0.14, CHITIN_B = 0.12;
  const ELYTRA_R = 0.25, ELYTRA_G = 0.12, ELYTRA_B = 0.05;
  const STRIPE_R = 0.86, STRIPE_G = 0.39, STRIPE_B = 0.08;
  const GOLD_R = 0.94, GOLD_G = 0.68, GOLD_B = 0.14;
  const STEEL_R = 0.62, STEEL_G = 0.66, STEEL_B = 0.72;
  const WING_R = 0.96, WING_G = 0.74, WING_B = 0.24;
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
      tailSegmentLength: 2.8,
      tailBaseY: 16,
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
      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - roarAmt - beamBrace - quakeAmt - burrowDepthFrac);
      const breathIn = (Math.sin(time * 2.1) * 0.5 + 0.5) * idleBlend;
      const breathRise = breathIn * 1.25 * SY;
      const chestExpand = 1 + breathIn * 0.044;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 1.9 - 0.2) * walkInt - quakeAmt * 3.2 - beamBrace * 1.4) * S;
      const walkRoll = stride * 0.048 * (1 - burrowDepthFrac * 0.7);
      const walkPitch = 0.04 * walkInt + sprintInt * 0.20 + quakeAmt * 0.28 + burrowDepthFrac * 0.42 - roarAmt * 0.14 - breathIn * 0.025;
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

      // 1. Compact tucked segmented beetle abdomen nested beneath closed elytra
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX + sinY * (1.8 * S),
        anchorY: baseY + 16.5 * SY,
        anchorZ: bodyZ + cosY * (1.8 * S),
        heaveY: verticalHeave,
        baseR: 7.0 * S,
        tipR: 3.2 * S,
        r: CHITIN_R, g: CHITIN_G, b: CHITIN_B,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          renderer.pushSphere(nx, ny - rad * 0.1, nz, rad * 1.10, rad * 0.72, rad * 0.96, ELYTRA_R, ELYTRA_G, ELYTRA_B, 1, 0, sYaw);
        }
      });

      // 2. Slimmer-hipped armored 1973 beetle legs, knee plates & 3-toed metal claws
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.0 * S;
        const hipX = bodyX + rightX * (side * 10.6 * S);
        const hipZ = bodyZ + rightZ * (side * 10.6 * S);
        const outYaw = bodyYaw + side * 0.08;
        const thighX = hipX + sinY * (lStride * 4.2 * S), thighY = baseY + 20.5 * SY + liftY * 0.3, thighZ = hipZ + cosY * (lStride * 4.2 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 12.8 * S, 21.8 * SY, 16.4 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, outYaw, -lStride * 0.24, 0);
        const footX = hipX + sinY * (lStride * 7.0 + 4.2) * S, footY = baseY + 2.8 * SY + liftY, footZ = hipZ + cosY * (lStride * 7.0 + 4.2) * S;
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 4.6 * S, CHITIN_R, CHITIN_G, CHITIN_B, SKIN);
        // Golden beetle knee crest
        renderer.pushWedge((thighX + footX) * 0.5 + sinY * (3.8 * S), (thighY + footY) * 0.5 + 1.8 * SY, (thighZ + footZ) * 0.5 + cosY * (3.8 * S),
          outYaw, 0.52, 0, 4.4 * S, 5.8 * SY, 4.8 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0);
        renderer.pushSphere(footX, footY, footZ, 11.4 * S, 7.8 * SY, 14.8 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, outYaw);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = outYaw + toe * 0.22;
          renderer.pushClaw(footX + Math.sin(tYaw) * (5.8 * S), footY - 1.2 * SY, footZ + Math.cos(tYaw) * (5.8 * S),
            tYaw, 1.55, 0, 1.65 * S, 4.4 * S, 1.65 * S, STEEL_R, STEEL_G, STEEL_B, 1, 0);
        }
      }

      // 3. Slimmer-Waisted Beetle Thorax/Abdomen, V-Tapered Gold Sternum Plates, Neck Fur Ruff & Striped Hinged Elytra Wing Carapace!
      const upperFwd = (sprintInt * 4.5 + quakeAmt * 4.2 + burrowDepthFrac * 8.0) * S;
      const uOffX = rightX * (walkRoll * 10 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 10 * S) + cosY * upperFwd;
      renderer.pushHiSphere(bodyX, baseY + 21.8 * SY, bodyZ, 20.4 * S, 22.8 * SY, 21.6 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + uOffX, baseY + 36.6 * SY + breathRise * 0.85, bodyZ + uOffZ, 27.0 * S * chestExpand, 21.0 * SY * (1 + breathIn * 0.025), 24.4 * S * chestExpand, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      // Heavy beetle pronotum upper thorax shell & dark neck-fur collar
      renderer.pushHiSphere(bodyX + uOffX - sinY * (1.4 * S), baseY + 43.8 * SY + breathRise, bodyZ + uOffZ - cosY * (1.4 * S),
        24.6 * S * (1 + breathIn * 0.03), 11.0 * SY, 21.8 * S * (1 + breathIn * 0.03), CHITIN_R, CHITIN_G, CHITIN_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);

      // Segmented inner dark beetle tergite plates visible across his spine when elytra swing open
      for (let tg = 0; tg < 3; tg++) {
        const ty = baseY + (23.0 + tg * 7.2) * SY;
        const tbX = bodyX + uOffX * (0.3 + tg * 0.28) - sinY * ((10.2 - tg * 0.8) * S);
        const tbZ = bodyZ + uOffZ * (0.3 + tg * 0.28) - cosY * ((10.2 - tg * 0.8) * S);
        renderer.pushSphere(tbX, ty, tbZ, (15.5 - tg * 1.2) * S, 5.2 * SY, 7.6 * S, CHITIN_R * 0.85, CHITIN_G * 0.85, CHITIN_B * 0.85, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      // Coarse black-brown neck fur ruff around top pronotum collar (1973 suit detail)
      for (let f = 0; f < 7; f++) {
        const fang = ((f / 6) - 0.5) * Math.PI * 1.25 + Math.PI; // wraps sides & back of neck
        const fx = bodyX + uOffX + rightX * (Math.sin(fang) * 9.5 * S) + sinY * (Math.cos(fang) * 7.8 * S + 1.0 * S);
        const fz = bodyZ + uOffZ + rightZ * (Math.sin(fang) * 9.5 * S) + cosY * (Math.cos(fang) * 7.8 * S + 1.0 * S);
        renderer.pushWedge(fx, baseY + 46.8 * SY, fz, bodyYaw + fang * 0.4, -0.35, 0,
          4.8 * S, 6.2 * SY, 4.6 * S, 0.08, 0.08, 0.07, 1, SKIN);
      }

      // 5 crisp V-tapered segmented golden ventral chitin plates with dark inter-segment seams
      for (let rIdx = 0; rIdx < 5; rIdx++) {
        const t = rIdx / 4;
        const ry = baseY + (18.4 + rIdx * 5.6) * SY + breathRise * t;
        const rFwd = (10.8 + t * 2.4 + breathIn * Math.sin(t * Math.PI * 0.85) * 0.85) * S + upperFwd * (0.2 + t * 0.65);
        const rw = (11.2 + Math.sin(t * Math.PI * 0.72) * 5.4) * S * (1 + breathIn * 0.03 * t);
        renderer.pushSphere(bodyX + uOffX * (0.2 + t * 0.65) + sinY * rFwd, ry, bodyZ + uOffZ * (0.2 + t * 0.65) + cosY * rFwd,
          rw, 2.5 * SY, 4.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw, walkPitch, walkRoll);
        if (rIdx < 4) {
          renderer.pushSphere(bodyX + uOffX * (0.2 + t * 0.65) + sinY * (rFwd - 0.4 * S), ry + 2.8 * SY, bodyZ + uOffZ * (0.2 + t * 0.65) + cosY * (rFwd - 0.4 * S),
            rw * 0.96, 1.2 * SY, 4.0 * S, CHITIN_R, CHITIN_G, CHITIN_B, 1, 0, bodyYaw, walkPitch, walkRoll);
        }
      }

      // MOVIE-ACCURATE HINGED BEETLE CARAPACE ELYTRA (dark glossy chestnut-brown shells + vivid burnt-orange bands)
      // + TRANSLUCENT VEINED AMBER INSECT HINDWINGS UNFURLING WHEN FIRING HORN LIGHTNING (B) OR ROARING (R)!
      const wingOpen = Math.min(1, Math.max(roarAmt, beamGather * 0.68, beamBrace, sprintInt * 0.22));
      const wingFlap = wingOpen > 0.04 ? Math.sin(time * 42) * 0.16 * wingOpen : 0;
      const eScaleW = 16.8 * S;
      const eScaleH = 39.5 * SY;
      const eScaleD = 16.4 * S;

      for (const side of SIDE_PAIR) {
        // Shoulder hinge on upper-back edge of thorax carapace
        const hX = bodyX + uOffX * 0.85 + rightX * (side * (6.8 + wingOpen * 4.2) * S) - sinY * ((7.0 - wingOpen * 1.4) * S);
        const hY = baseY + (44.2 + wingOpen * 2.2) * SY + side * walkRoll * 4 * SY;
        const hZ = bodyZ + uOffZ * 0.85 + rightZ * (side * (7.4 + wingOpen * 4.2) * S) - cosY * ((7.4 - wingOpen * 1.4) * S);

        const elYaw = bodyYaw - side * (0.08 - wingOpen * 0.44);
        const elPitch = 0.14 + walkPitch * 0.85 + wingOpen * 0.46 + wingFlap * 0.35;
        const elRoll = side * (0.06 + wingOpen * 1.46 + wingFlap * 0.25);

        if (renderer.pushElytron) {
          // Outer domed chestnut-brown beetle carapace wing cover + flush burnt-orange chevron stripes
          renderer.pushElytron(hX, hY, hZ, elYaw, elPitch, elRoll, eScaleW, eScaleH, eScaleD, ELYTRA_R, ELYTRA_G, ELYTRA_B, 1, 0);
          if (renderer.pushElytronStripes) {
            renderer.pushElytronStripes(hX, hY, hZ, elYaw, elPitch, elRoll, eScaleW, eScaleH, eScaleD, STRIPE_R, STRIPE_G, STRIPE_B, 1, 0);
          }
        } else {
          renderer.pushHiSphere(hX, hY - 14 * SY, hZ, 12.8 * S, 24.5 * SY, 9.2 * S, ELYTRA_R, ELYTRA_G, ELYTRA_B, 1, 0, elYaw, elPitch, elRoll);
        }

        // Translucent amber webbed insect flying wings unfolding & buzzing rapidly under the open beetle carapace!
        if (wingOpen > 0.04) {
          const wBuzz = Math.sin(time * 44 + side * 0.4) * 0.22 * wingOpen;
          const wSpan = (32.0 + wingOpen * 12.0) * S;
          const wYaw = bodyYaw - side * (0.28 + wingOpen * 0.56);
          const wSin = Math.sin(wYaw), wCos = Math.cos(wYaw);
          const wRightX = wCos, wRightZ = -wSin;
          const wingElev = 0.20 + wingOpen * 0.52 + wBuzz;
          const wingDrop = -0.35 + wingOpen * 0.38 + wBuzz * 0.6;

          const rootX = hX + rightX * (side * 1.4 * S) + sinY * (1.0 * S);
          const rootY = hY - 2.2 * SY;
          const rootZ = hZ + rightZ * (side * 1.4 * S) + cosY * (1.0 * S);

          const tipX = rootX + wRightX * (side * wSpan * Math.cos(wingElev)) - wSin * (12.0 * S);
          const tipY = rootY + wSpan * Math.sin(wingElev) + 6.0 * SY;
          const tipZ = rootZ + wRightZ * (side * wSpan * Math.cos(wingElev)) - wCos * (12.0 * S);

          const midX = rootX + wRightX * (side * wSpan * 0.84) - wSin * (24.0 * S);
          const midY = rootY + wSpan * Math.sin(wingDrop) - 6.0 * SY;
          const midZ = rootZ + wRightZ * (side * wSpan * 0.84) - wCos * (24.0 * S);

          const trailX = rootX + wRightX * (side * wSpan * 0.42) - wSin * (28.5 * S);
          const trailY = rootY - 20.5 * SY + wingOpen * 6.0 * SY;
          const trailZ = rootZ + wRightZ * (side * wSpan * 0.42) - wCos * (28.5 * S);

          const lowerX = rootX + rightX * (side * 3.5 * S) - sinY * (14.0 * S);
          const lowerY = rootY - 19.0 * SY;
          const lowerZ = rootZ + rightZ * (side * 3.5 * S) - cosY * (14.0 * S);

          // Chitinous leading spar & branching amber wing venation ribs
          Wings.drawBone(renderer, rootX, rootY, rootZ, tipX, tipY, tipZ, 1.35 * S, ELYTRA_R * 1.3, ELYTRA_G * 1.3, ELYTRA_B * 1.3, 0);
          Wings.drawBone(renderer, rootX, rootY, rootZ, midX, midY, midZ, 0.82 * S, GOLD_R, GOLD_G * 0.9, GOLD_B, 0.15);
          Wings.drawBone(renderer, rootX, rootY, rootZ, trailX, trailY, trailZ, 0.70 * S, GOLD_R, GOLD_G * 0.85, GOLD_B, 0.15);
          Wings.drawBone(renderer, (rootX + tipX) * 0.5, (rootY + tipY) * 0.5, (rootZ + tipZ) * 0.5, midX, midY, midZ, 0.55 * S, GOLD_R, GOLD_G * 0.85, GOLD_B, 0.15);

          // Translucent amber membranous beetle hindwing fan
          if (renderer.pushWingTri) {
            const wAlpha = 0.54 * Math.min(1, wingOpen * 1.35);
            const wEm = 0.18 * wingOpen;
            renderer.pushWingTri(rootX, rootY, rootZ, tipX, tipY, tipZ, midX, midY, midZ, 0.42 * S, WING_R, WING_G, WING_B, wAlpha, wEm);
            renderer.pushWingTri(rootX, rootY, rootZ, midX, midY, midZ, trailX, trailY, trailZ, 0.40 * S, WING_R, WING_G * 0.94, WING_B * 0.85, wAlpha, wEm);
            renderer.pushWingTri(rootX, rootY, rootZ, trailX, trailY, trailZ, lowerX, lowerY, lowerZ, 0.36 * S, WING_R * 0.94, WING_G * 0.86, WING_B * 0.8, wAlpha * 0.92, wEm);
          }
        }
      }

      // 4. Heavy Pointed Spiral Steel Drill-Claw Forearms & Armored Beetle Shoulders
      const drillRpm = time * (6.2 + (kaiju.clawTimer > 0 ? 24 : 0) + (kaiju.quakeTimer > 0 ? 22 : 0) + burrowDepthFrac * 26 + beamBrace * 8);
      for (const side of SIDE_PAIR) {
        const isStriker = kaiju.clawTimer > 0 && side === clawSide;
        const isOffHand = kaiju.clawTimer > 0 && side !== clawSide;
        const swing = isStriker ? armSwing : (isOffHand ? -armSwing * 0.32 : 0);
        const sx = bodyX + uOffX + rightX * (side * 15.2 * S) + sinY * (2.2 * S);
        const sy = baseY + 40.2 * SY + side * walkRoll * 5 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 15.2 * S) + cosY * (2.2 * S);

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

        // Flared gold mechanical drill socket cuff (slimmer 1973 suit hand-drill proportions)
        renderer.pushCylinder(
          wx + dDirX * (2.2 * S), wy + dDirY * (2.2 * S), wz + dDirZ * (2.2 * S),
          drillYaw, drillPitch, 0,
          9.2 * S, 4.6 * S, 9.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0
        );
        // Sleek stepped metallic drill base collar + thinner tapered steel cone (28.5*S long!)
        renderer.pushCylinder(
          wx + dDirX * (5.2 * S), wy + dDirY * (5.2 * S), wz + dDirZ * (5.2 * S),
          drillYaw, drillPitch, 0,
          9.6 * S, 4.6 * S, 9.6 * S, STEEL_R * 0.92, STEEL_G * 0.92, STEEL_B * 0.92, 1, 0
        );
        const coneBaseX = wx + dDirX * (4.8 * S);
        const coneBaseY = wy + dDirY * (4.8 * S);
        const coneBaseZ = wz + dDirZ * (4.8 * S);
        renderer.pushWedge(
          coneBaseX, coneBaseY, coneBaseZ,
          drillYaw, drillPitch, 0,
          9.0 * S, 28.5 * S, 9.0 * S, STEEL_R * 1.12, STEEL_G * 1.12, STEEL_B * 1.12, 1, 0
        );
        // Stepped concentric dark steel rings + spinning helical auger nodules spiraling down the thinner cone
        for (let ring = 0; ring < 3; ring++) {
          const tRing = 9.4 + ring * 5.8;
          const rSize = (7.4 - ring * 1.8) * S;
          const rX = wx + dDirX * (tRing * S);
          const rY = wy + dDirY * (tRing * S);
          const rZ = wz + dDirZ * (tRing * S);
          renderer.pushCylinder(
            rX, rY, rZ,
            drillYaw, drillPitch, 0,
            rSize, 1.2 * S, rSize, CHITIN_R * 1.6, CHITIN_G * 1.6, CHITIN_B * 1.6, 1, 0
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
              2.0 * S, 1.8 * S, 2.0 * S, STEEL_R * 1.25, STEEL_G * 1.25, STEEL_B * 1.25, 1, 0, drillYaw, drillPitch, 0
            );
          }
        }
      }

      // 5. Insect Beetle Neck, Giant Bulbous Bug Compound Eyes, Swept Antennae & Bold Curved Rhinocerous-Beetle Horn
      const hPitch = -roarAmt * 0.26 + walkPitch * 0.36 + beamGather * 0.16 + burrowDepthFrac * 0.22;
      const chestTopX = bodyX + uOffX + sinY * (3.6 * S), chestTopY = baseY + 44.5 * SY, chestTopZ = bodyZ + uOffZ + cosY * (3.6 * S);
      const hx = bodyX + uOffX + sinY * (8.4 * S);
      const hy = baseY + 52.0 * SY;
      const hz = bodyZ + uOffZ + cosY * (8.4 * S);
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
        // Sensitive insectoid beetle antenna sprouting above each compound eye (1973 suit crest)
        const antBaseX = hx + hFwdX * (3.4 * HS) + rightX * (side * 3.8 * HS) + hUpX * (4.2 * HS);
        const antBaseY = hy + hFwdY * (3.4 * HS) + hUpY * (4.2 * HS);
        const antBaseZ = hz + hFwdZ * (3.4 * HS) + rightZ * (side * 3.8 * HS) + hUpZ * (4.2 * HS);
        const antTipX = antBaseX - hFwdX * (3.2 * HS) + rightX * (side * 5.2 * HS) + hUpX * (6.2 * HS);
        const antTipY = antBaseY - hFwdY * (3.2 * HS) + hUpY * (6.2 * HS);
        const antTipZ = antBaseZ - hFwdZ * (3.2 * HS) + rightZ * (side * 5.2 * HS) + hUpZ * (6.2 * HS);
        Wings.drawBone(renderer, antBaseX, antBaseY, antBaseZ, antTipX, antTipY, antTipZ, 0.55 * HS, GOLD_R, GOLD_G * 0.9, GOLD_B, 0);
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
