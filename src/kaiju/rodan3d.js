window.Kaiju3D = window.Kaiju3D || {};

/**
 * Rodan (The Fire Demon) — Sleek obsidian-crimson armored pterosaur with huge winged membrane span
 * using King Ghidorah's rotational wingbeat logic, volcanic magma chest armor,
 * spiked double-horned skull crest, supersonic dive speed, and Uranium Heat Beam.
 */
(function () {
  const S = 1.72;
  const V = 1.18;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  const BODY_R = 0.34, BODY_G = 0.14, BODY_B = 0.12;
  const WING_R = 0.56, WING_G = 0.19, WING_B = 0.10;
  const CHEST_R = 0.82, CHEST_G = 0.32, CHEST_B = 0.11;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'rodan',
    name: 'Rodan',
    title: 'The Fire Demon',
    description: 'High-speed volcanic pterosaur with twin swept skull crests, Spacebar flapping flight using Ghidorah wingbeat kinematics, Sonic Wing-Clap, and Uranium Heat Beam.',
    capabilities: {
      canFly: true,
      maxAltitude: 235,
      cruiseAltitude: 175,
      ascendSpeed: 158,
      flySpeedMultiplier: 1.72
    },
    stats: {
      weightClass: 'light',
      speed: 66,
      sprintSpeedMultiplier: 1.88,
      sprintCadenceMultiplier: 1.50,
      sprintStompDpsMultiplier: 1.8,
      ramImpactDamage: 42,
      ramImpactCooldown: 0.36,
      ramShake: 2.8,
      walkCadence: Math.PI,
      radius: 52,
      height: 152,
      mouthHeight: 124,
      sweepHeight: 54,
      meleeHeight: 105,
      maxEnergy: 200,
      energyRegen: 17,
      stompDps: 18,
      footstepShake: 3.8,
      footstepShakeDuration: 0.22,
      tailSegments: 10,
      tailSegmentLength: 12.0,
      tailBaseY: 32,
      cameraDistanceY: 455,
      cameraDistanceZ: 405,
      cameraTargetY: 54
    },
    theme: {
      primaryColor: '#7c2d12',
      accentColor: '#f97316'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'sonic',
        beamCount: 1,
        key: 'B',
        id: 'sonic-scream-blast',
        name: 'Sonic Scream Blast',
        description: 'Unleash a devastating supersonic pterosaur scream wave forward from Rodan’s beak, shattering buildings and blasting aircraft out of the sky.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 12,
        chargeDuration: 0.36,
        fireDuration: 2.50,
        range: 740,
        beamRadius: 52,
        dps: 315,
        coreRgb: [1.0, 0.94, 0.72],
        glowRgb: [1.0, 0.56, 0.16]
      },
      sweep: {
        kind: 'sweep',
        key: 'T',
        id: 'sonic-wing-clap',
        name: 'Sonic Shockwave',
        description: 'Snap the giant wings together to blast a supersonic fiery shockwave across blocks.',
        cooldown: 1.65,
        energyCost: 18,
        animDuration: 0.46,
        arcRadians: Math.PI * 1.75,
        range: 305,
        verticalReach: 230,
        damage: 155,
        shake: 10.5,
        glowRgb: [1.0, 0.46, 0.12]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'talon-dive-strike',
        name: 'Talon Dive Strike',
        description: 'Sweep clawed wings and hooked beak forward in a devastating aerial lunge.',
        cooldown: 0.72,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.30,
        arcRadians: 1.48,
        range: 205,
        verticalReach: 165,
        damage: 165,
        lungeSpeed: 165,
        clawMarks: 3,
        shake: 6.5,
        glowRgb: [1.0, 0.48, 0.12]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'volcanic-screech',
        name: 'Volcanic Screech',
        description: 'Spread crimson wings wide and loose a supersonic pterosaur shriek.',
        cooldown: 2.5,
        energyCost: 0,
        animDuration: 1.65,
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
      const beamGather = (beamRatio > 0.005 && !beamFiring && !beamRecovering) ? Math.sin(Math.min(1, beamRatio / 0.6) * Math.PI) : 0;
      const beamBrace = beamFiring ? 1.0 : beamRecovering ? beamRatio : Math.min(1, beamRatio * 1.4);
      const sweepAmt = kaiju.tailWhipTimer > 0
        ? Math.sin((1 - kaiju.tailWhipTimer / (kaiju.def.abilities.sweep?.animDuration || 0.46)) * Math.PI)
        : 0;

      const flyBlend = kaiju.perchedBuilding ? (kaiju.wingFlapIntensity || 0) : Math.min(1, kaiju.y / 42);
      const grounded = 1 - flyBlend;
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded;
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const lateralSway = -stride * 3.8 * S;
      const flightBob = flyBlend * (-Math.cos(kaiju.wingPhase - 0.35)) * 2.2 * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt - beamBrace * 1.6) * S + flightBob;
      const walkRoll = stride * 0.05 + kaiju.roll;
      const walkPitch = 0.04 * walkInt + sprintInt * 0.22 + flyBlend * 0.34;
      const bodyYaw = kaiju.yaw - stride * 0.06;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const shadowScale = kaiju.perchedBuilding ? 0.92 : Math.max(0.38, 1 - kaiju.y / 380);
      const shadowY = (kaiju.perchedBuilding && !kaiju.isFlying ? kaiju.y : 0) + 0.45;
      renderer.pushCylinder(bodyX, shadowY, bodyZ, 0, 0, 0, 50 * S * shadowScale, 0.3, 50 * S * shadowScale, 0.03, 0.04, 0.06, 0.42 * shadowScale, 0);

      // 1. Rudder tail anchored seamlessly into pelvis (uses seg.y + heave, never double kaiju.y!)
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (7.5 * S),
        anchorY: baseY + 22.0 * SY,
        anchorZ: bodyZ - cosY * (7.5 * S),
        heaveY: verticalHeave,
        baseR: 4.5 * S,
        tipR: 1.4 * S,
        r: BODY_R, g: BODY_G, b: BODY_B,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i === len - 1) {
            renderer.pushWedge(nx, ny, nz, sYaw + Math.PI, Math.PI * 0.5, 0, 12.5 * S, 10.5 * S, 2.2 * S, WING_R, WING_G, WING_B, 1, 0.15);
          }
        }
      });

      // 2. Hooked volcanic legs & talons connected via muscular shins
      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S + flyBlend * 8.0 * S;
        const sweepBack = flyBlend * -12.0 * S;
        const hipX = bodyX + rightX * (side * 8.5 * S);
        const hipZ = bodyZ + rightZ * (side * 8.5 * S);
        const thighX = hipX + sinY * (lStride * 4 * S + sweepBack * 0.35);
        const thighY = baseY + 18.5 * SY + liftY * 0.3;
        const thighZ = hipZ + cosY * (lStride * 4 * S + sweepBack * 0.35);
        renderer.pushHiSphere(thighX, thighY, thighZ,
          11.2 * S, 18.5 * SY, 14.0 * S, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, -lStride * 0.25 + flyBlend * 0.75, 0);
        const footX = hipX + sinY * (lStride * 6.5 * S + 3.2 * S + sweepBack);
        const footY = baseY + 3.2 * SY + liftY;
        const footZ = hipZ + cosY * (lStride * 6.5 * S + 3.2 * S + sweepBack);
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 3.6 * S, BODY_R, BODY_G, BODY_B, SKIN);
        renderer.pushSphere(footX, footY, footZ, 8.8 * S, 5.8 * SY, 12.0 * S, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, flyBlend * 0.4, 0);
        for (let toe = -1; toe <= 1; toe++) {
          const tYaw = bodyYaw + toe * 0.24;
          renderer.pushClaw(footX + Math.sin(tYaw) * (5.2 * S), footY - 1.0 * SY, footZ + Math.cos(tYaw) * (5.2 * S),
            tYaw, 1.55 + flyBlend * 0.3, 0, 1.35 * S, 4.2 * S, 1.35 * S, 0.92, 0.76, 0.34, 1, 0);
        }
      }

      // 3. Compact muscular armored volcanic thorax & magma sternum plates
      const upperFwd = (sprintInt * 4.5 + flyBlend * 9.5) * S;
      const uOffX = sinY * upperFwd;
      const uOffZ = cosY * upperFwd;
      renderer.pushHiSphere(bodyX, baseY + 22.0 * SY, bodyZ, 17.5 * S, 21.0 * SY, 22.5 * S, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + uOffX, baseY + 36.5 * SY, bodyZ + uOffZ, 21.5 * S, 16.5 * SY, 23.5 * S, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      for (let st = 0; st < 4; st++) {
        const ft = st / 3;
        renderer.pushSphere(bodyX + uOffX * ft + sinY * ((10.5 - ft * 1.5) * S), baseY + (22 + ft * 17) * SY, bodyZ + uOffZ * ft + cosY * ((10.5 - ft * 1.5) * S),
          (9.5 + ft * 1.5) * S, 4.5 * SY, 7.5 * S, CHEST_R, CHEST_G, CHEST_B, 1, 0.25 + beamRatio * 0.65, bodyYaw, walkPitch, walkRoll);
      }

      // 4. Giant Pterosaur Bat Wings (reusing Ghidorah rotational wingbeat kinematics)
      const wingRaise = Math.max(roarAmt * 0.9, beamBrace * 0.65, flyBlend * 0.45);
      const wingSweepYaw = sweepAmt * 0.78 + beamBrace * 0.22 + roarAmt * 0.32;
      for (const side of SIDE_PAIR) {
        Wings.drawDragonBatWing(renderer, {
          shoulderX: bodyX + uOffX + rightX * (side * 10.2 * S) - sinY * (1.8 * S),
          shoulderY: baseY + 38.5 * SY + side * walkRoll * 6 * SY,
          shoulderZ: bodyZ + uOffZ + rightZ * (side * 10.2 * S) - cosY * (1.8 * S),
          hipX: bodyX + rightX * (side * 7.5 * S) - sinY * (4.0 * S),
          hipY: baseY + 18.5 * SY,
          hipZ: bodyZ + rightZ * (side * 7.5 * S) - cosY * (4.0 * S),
          bodyYaw, side, wingPhase: kaiju.wingPhase, flyBlend, wingSweepYaw, wingRaise, time,
          S, SY,
          boneRgb: [BODY_R * 1.15, BODY_G * 1.15, BODY_B * 1.15],
          wingRgb: [WING_R, WING_G, WING_B],
          boneEmissive: SKIN,
          wingEmissive: 0.14 + beamRatio * 0.35,
          spanScaleMul: 1.14,
          clawRgb: [0.92, 0.62, 0.24]
        });
      }

      // 5. Sleek muscular pterosaur neck bridged cleanly into twin-horned armored skull + hooked beak
      const hPitch = -roarAmt * 0.34 + walkPitch * 0.35;
      const chestTopX = bodyX + uOffX + sinY * (4.0 * S);
      const chestTopY = baseY + 41.5 * SY;
      const chestTopZ = bodyZ + uOffZ + cosY * (4.0 * S);
      const hx = bodyX + uOffX + sinY * (12.2 * S);
      const hy = baseY + 48.5 * SY;
      const hz = bodyZ + uOffZ + cosY * (12.2 * S);
      Wings.drawBone(renderer, chestTopX, chestTopY, chestTopZ, hx, hy, hz, 6.2 * S, BODY_R, BODY_G, BODY_B, SKIN);

      const HS = S * 0.85;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

      renderer.pushHiSphere(hx, hy, hz, 9.2 * HS, 6.8 * HS, 14.5 * HS, BODY_R, BODY_G, BODY_B, 1, SKIN, bodyYaw, hPitch, 0);
      // Tapered armored beak seated inside snout face (no gap)
      renderer.pushWedge(hx + hFwdX * (5.2 * HS) - hUpX * (0.2 * HS), hy + hFwdY * (5.2 * HS) - hUpY * (0.2 * HS), hz + hFwdZ * (5.2 * HS) - hUpZ * (0.2 * HS),
        bodyYaw, hPitch + Math.PI * 0.5, 0, 6.2 * HS, 13.5 * HS, 5.2 * HS, 0.48, 0.24, 0.14, 1, 0);
      // Signature swept twin Rodan head crests embedded cleanly in skull
      for (const side of SIDE_PAIR) {
        renderer.pushClaw(hx - hFwdX * (1.5 * HS) + rightX * (side * 2.4 * HS) + hUpX * (1.8 * HS),
          hy - hFwdY * (1.5 * HS) + hUpY * (1.8 * HS),
          hz - hFwdZ * (1.5 * HS) + rightZ * (side * 2.4 * HS) + hUpZ * (1.8 * HS),
          bodyYaw - side * 0.16, -0.98 + hPitch, side * 0.18, 2.5 * HS, 15.0 * HS, 2.5 * HS, 0.26, 0.12, 0.12, 1, 0);
        // Glowing fiery eyes
        renderer.pushSphere(hx + hFwdX * (5.8 * HS) + rightX * (side * 3.0 * HS) + hUpX * (1.6 * HS),
          hy + hFwdY * (5.8 * HS) + hUpY * (1.6 * HS),
          hz + hFwdZ * (5.8 * HS) + rightZ * (side * 3.0 * HS) + hUpZ * (1.6 * HS),
          1.45 * HS, 1.1 * HS, 1.55 * HS, 1.0, 0.56, 0.12, 1, 0.85, bodyYaw, hPitch, 0);
      }
      // Lower beak hinged inside cranium bottom
      const jawOpen = Math.max(0.24, beamRatio * 1.15, roarAmt * 1.2);
      const jawPitch = hPitch + jawOpen * 0.45;
      renderer.pushSphere(hx + hFwdX * (7.2 * HS), hy - (2.2 + jawOpen * 2.4) * HS, hz + hFwdZ * (7.2 * HS),
        5.2 * HS, 2.2 * HS, 12.2 * HS, 0.42, 0.20, 0.12, 1, 0, bodyYaw, jawPitch, 0);

      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = hx + hFwdX * (11.5 * HS);
        kaiju.mouthPos.y = hy - 1.2 * HS + hFwdY * (11.5 * HS);
        kaiju.mouthPos.z = hz + hFwdZ * (11.5 * HS);
      }
    }
  });
})();
