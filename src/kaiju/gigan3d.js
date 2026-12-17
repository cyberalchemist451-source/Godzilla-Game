window.Kaiju3D = window.Kaiju3D || {};

/**
 * Gigan — Cybernetic alien scythe-blade assassin with a gleaming crimson cyclops optic
 * firing Cluster Laser Vision (instead of mouth breath), spinning golden chest buzzsaw,
 * curved silver-red scythe blades, and swept dorsal blade sails.
 */
(function () {
  const S = 1.84;
  const V = 1.24;
  const SY = S * V;
  const BODY_R = 0.08, BODY_G = 0.17, BODY_B = 0.24;
  const GOLD_R = 0.84, GOLD_G = 0.64, GOLD_B = 0.16;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'gigan',
    name: 'Gigan',
    title: 'Cybernetic Scythe Stalker',
    description: 'Sleek alien cyborg kaiju armed with crimson Cyclops Laser Vision (instead of breath), twin curved hook-scythe arms, and a spinning chest buzzsaw.',
    capabilities: {
      canFly: false,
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
      walkCadence: 3.4,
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
        description: 'Fire a razor-sharp crimson optic laser directly from Gigan’s glowing cybernetic visor eye.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 12,
        chargeDuration: 0.32,
        fireDuration: 2.40,
        range: 900,
        beamRadius: 15,
        dps: 350,
        coreRgb: [0.72, 0.04, 0.05],
        glowRgb: [0.80, 0.01, 0.04]
      },
      sweep: {
        kind: 'sweep',
        key: 'T',
        id: 'buzzsaw-cyclone',
        name: 'Buzzsaw Cyclone',
        description: 'Spin the serrated chest buzzsaw and scythes 360° to shred buildings around you.',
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
        key: 'Left Click',
        id: 'scythe-hook-slash',
        name: 'Twin Scythe Slash',
        description: 'Alternate rapid wide-arc sweeps with massive hooked titanium scythe blades.',
        cooldown: 0.65,
        energyCost: 9,
        animDuration: 0.40,
        windUpRatio: 0.30,
        arcRadians: 1.48,
        range: 210,
        verticalReach: 125,
        damage: 175,
        lungeSpeed: 120,
        clawMarks: 3,
        shake: 6.5,
        glowRgb: [1.0, 0.18, 0.28]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'cyborg-warble',
        name: 'Cyberscythe Signal',
        description: 'Rev the chest buzzsaw and release a shrieking metallic alien warble.',
        cooldown: 2.5,
        energyCost: 0,
        animDuration: 1.75,
        shake: 4.5
      }
    },

    render3D(renderer, kaiju, time) {
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const opticFocus = beamFiring ? 1.0 : Math.min(1, beamRatio * 1.6);

      const walkInt = kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;
      const sweepSpin = kaiju.tailWhipTimer > 0
        ? (1 - kaiju.tailWhipTimer / (kaiju.def.abilities.sweep?.animDuration || 0.44)) * Math.PI * 2
        : 0;

      const lateralSway = -stride * 3.8 * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt) * S;
      const walkRoll = stride * 0.055;
      const walkPitch = 0.04 * walkInt + sprintInt * 0.24;
      const bodyYaw = kaiju.yaw - stride * 0.08 + sweepSpin;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 52 * S, 0.3, 52 * S, 0.03, 0.04, 0.06, 0.45, 0);

      // 1. Sleek metallic scaly tail bridged cleanly into pelvis
      const Wings = window.Kaiju3D.Wings;
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (7.5 * S),
        anchorY: baseY + 24.0 * SY,
        anchorZ: bodyZ - cosY * (7.5 * S),
        heaveY: verticalHeave,
        baseR: 7.0 * S,
        tipR: 2.2 * S,
        r: BODY_R, g: BODY_G, b: BODY_B,
        emissive: -1,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i === len - 1) {
            renderer.pushClaw(nx, ny, nz, sYaw + Math.PI, 1.4, 0, 2.5 * S, 10.5 * S, 2.5 * S, 0.85, 0.86, 0.92, 1, 0.15);
          }
        }
      });

      // 2. Angular armored cyborg legs connected via solid shins to dual-hook talons
      for (const side of [-1, 1]) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S;
        const hipX = bodyX + rightX * (side * 9.8 * S);
        const hipZ = bodyZ + rightZ * (side * 9.8 * S);
        const thighX = hipX + sinY * (lStride * 4.5 * S), thighY = baseY + 21.5 * SY + liftY * 0.35, thighZ = hipZ + cosY * (lStride * 4.5 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 12.2 * S, 22.0 * SY, 16.5 * S, BODY_R, BODY_G, BODY_B, 1, -1, bodyYaw, -lStride * 0.25, 0);
        const footX = hipX + sinY * (lStride * 7.2 + 4.0) * S, footY = baseY + 2.8 * SY + liftY, footZ = hipZ + cosY * (lStride * 7.2 + 4.0) * S;
        Wings.drawBone(renderer, thighX, thighY, thighZ, footX, footY, footZ, 4.0 * S, BODY_R, BODY_G, BODY_B, -1);
        renderer.pushSphere(footX, footY, footZ, 10.5 * S, 6.8 * SY, 14.2 * S, BODY_R, BODY_G, BODY_B, 1, -1, bodyYaw);
        for (const tSide of [-1, 1]) {
          renderer.pushClaw(footX + rightX * (tSide * 2.8 * S) + sinY * (5.2 * S), footY - 0.8 * SY, footZ + rightZ * (tSide * 2.8 * S) + cosY * (5.2 * S),
            bodyYaw + tSide * 0.16, 1.54, 0, 1.75 * S, 5.2 * S, 1.75 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0);
        }
      }

      // 3. Lean predatory armored torso & iconic SPINNING chest buzzsaw
      const uFwd = sprintInt * 4.5 * S;
      const uOffX = rightX * (walkRoll * 10 * S) + sinY * uFwd;
      const uOffZ = rightZ * (walkRoll * 10 * S) + cosY * uFwd;
      renderer.pushHiSphere(bodyX, baseY + 23.0 * SY, bodyZ, 17.5 * S, 22.5 * SY, 21.0 * S, BODY_R, BODY_G, BODY_B, 1, -1, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + uOffX, baseY + 38.5 * SY, bodyZ + uOffZ, 20.0 * S, 19.5 * SY, 22.5 * S, BODY_R, BODY_G, BODY_B, 1, -1, bodyYaw, walkPitch, walkRoll);

      // Golden armor chest casing seated flush into sternum + spinning serrated buzzsaw rotor
      const sawX = bodyX + uOffX + sinY * (10.2 * S);
      const sawY = baseY + 35.5 * SY;
      const sawZ = bodyZ + uOffZ + cosY * (10.2 * S);
      renderer.pushBox(sawX - sinY * (1.2 * S), sawY, sawZ - cosY * (1.2 * S), 11.2 * S, 17.5 * SY, 4.5 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.15, bodyYaw, walkPitch, walkRoll);
      const sawSpin = time * (10 + roarAmt * 18 + (kaiju.tailWhipTimer > 0 ? 28 : 0));
      for (let b = 0; b < 6; b++) {
        const ang = sawSpin + (b * Math.PI) / 3;
        renderer.pushClaw(sawX + sinY * (0.8 * S), sawY + Math.cos(ang) * 3.8 * S, sawZ + cosY * (0.8 * S),
          bodyYaw, ang, 0, 1.4 * S, 7.5 * S, 1.4 * S, 0.88, 0.92, 0.96, 1, 0.35);
      }

      // 4. Swept triple back cyber-sail fins rooted inside upper back (-8.2*S)
      for (const side of [-1, 0, 1]) {
        const fYaw = bodyYaw + side * 0.38;
        renderer.pushWedge(bodyX + uOffX - sinY * (8.2 * S) + rightX * (side * 5.2 * S), baseY + 41.0 * SY, bodyZ + uOffZ - cosY * (8.2 * S) + rightZ * (side * 5.2 * S),
          fYaw, -0.58, side * 0.25, 2.2 * S, 24.0 * SY, 14.0 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0.15);
      }

      // 5. Twin Giant Hooked Scythe Blade Forearms rooted inside shoulders (side * 9.5*S)
      for (const side of [-1, 1]) {
        let armExt = -side * stride * 0.25 * walkInt;
        let swingYaw = side * (0.28 + roarAmt * 0.5);
        if (kaiju.clawTimer > 0 && kaiju.clawSide === side) {
          const p = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.40)));
          armExt = p < 0.30 ? -0.8 * (p / 0.30) : 1.75 * Math.sin(((p - 0.30) / 0.70) * Math.PI);
          swingYaw += side * (p < 0.30 ? 0.55 : -0.65 * Math.sin(((p - 0.30) / 0.70) * Math.PI));
        }
        const ay = bodyYaw + swingYaw;
        const aSin = Math.sin(ay), aCos = Math.cos(ay);
        const sx = bodyX + uOffX + rightX * (side * 9.5 * S) + sinY * (2.5 * S);
        const sy = baseY + 42.5 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 9.5 * S) + cosY * (2.5 * S);
        renderer.pushSphere(sx, sy, sz, 7.6 * S, 7.6 * SY, 7.6 * S, BODY_R, BODY_G, BODY_B, 1, -1, ay);
        const ex = sx + rightX * (side * 4.0 * S) + aSin * ((5.0 + armExt * 5.0) * S);
        const ey = sy - 4.2 * SY;
        const ez = sz + rightZ * (side * 4.0 * S) + aCos * ((5.0 + armExt * 5.0) * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.6 * S, BODY_R, BODY_G, BODY_B, -1);
        const hx = ex + aSin * ((9.5 + armExt * 9.5) * S);
        const hy = ey - 1.5 * SY;
        const hz = ez + aCos * ((9.5 + armExt * 9.5) * S);
        Wings.drawBone(renderer, ex, ey, ez, hx, hy, hz, 3.2 * S, BODY_R, BODY_G, BODY_B, -1);
        renderer.pushSphere(hx, hy, hz, 4.6 * S, 4.6 * SY, 4.6 * S, GOLD_R, GOLD_G, GOLD_B, 1, 0, ay);
        renderer.pushClaw(hx - aSin * (1.2 * S), hy, hz - aCos * (1.2 * S), ay, 1.38, -side * 0.12, 2.8 * S, 24.0 * S, 2.8 * S, 0.90, 0.92, 0.96, 1, 0.25);
        renderer.pushClaw(hx + aSin * (2.2 * S), hy - 1.0 * S, hz + aCos * (2.2 * S), ay, 1.55, 0, 1.6 * S, 14.0 * S, 1.6 * S, 0.95, 0.18, 0.26, 1, 0.45);
      }

      // 6. Muscular cyborg neck collar bridging torso cleanly into armored Cyclops skull!
      const hPitch = -roarAmt * 0.32 + walkPitch * 0.25;
      const chestTopX = bodyX + uOffX + sinY * (2.5 * S), chestTopY = baseY + 45.5 * SY, chestTopZ = bodyZ + uOffZ + cosY * (2.5 * S);
      const hx = bodyX + uOffX + sinY * (6.2 * S), hy = baseY + 54.0 * SY, hz = bodyZ + uOffZ + cosY * (6.2 * S);
      Wings.drawBone(renderer, chestTopX, chestTopY, chestTopZ, hx, hy - 2.0 * SY, hz, 6.0 * S, BODY_R, BODY_G, BODY_B, -1);

      const HS = S * 0.80;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

      renderer.pushHiSphere(hx, hy, hz, 9.6 * HS, 8.4 * HS, 13.8 * HS, BODY_R, BODY_G, BODY_B, 1, -1, bodyYaw, hPitch, 0);
      // Curved golden bird-like beak seated cleanly inside face (5.2*HS) + forehead crest (2.5*HS)
      renderer.pushWedge(hx + hFwdX * (5.2 * HS) - hUpX * (1.2 * HS), hy + hFwdY * (5.2 * HS) - hUpY * (1.2 * HS), hz + hFwdZ * (5.2 * HS) - hUpZ * (1.2 * HS),
        bodyYaw, hPitch + Math.PI * 0.5, 0, 5.2 * HS, 11.2 * HS, 4.6 * HS, GOLD_R, GOLD_G, GOLD_B, 1, 0.15);
      renderer.pushClaw(hx + hUpX * (2.6 * HS), hy + hUpY * (2.6 * HS), hz + hUpZ * (2.6 * HS),
        bodyYaw, -0.45 + hPitch, 0, 2.2 * HS, 11.0 * HS, 2.2 * HS, GOLD_R, GOLD_G, GOLD_B, 1, 0.2);

      // Single bright crimson-red Cyclops Visor Eye embedded cleanly in brow
      const visorX = hx + hFwdX * (6.2 * HS) + hUpX * (1.8 * HS);
      const visorY = hy + hFwdY * (6.2 * HS) + hUpY * (1.8 * HS);
      const visorZ = hz + hFwdZ * (6.2 * HS) + hUpZ * (1.8 * HS);
      renderer.pushSphere(visorX, visorY, visorZ, 4.8 * HS, 2.2 * HS, 3.2 * HS, 1.0, 0.12 + opticFocus * 0.55, 0.18 + opticFocus * 0.55, 1, 0.78 + opticFocus * 0.22, bodyYaw, hPitch, 0);

      // Anchor Gigan's beam strictly inside his glowing crimson Cyclops Visor Eye (laser vision, no mouth breath!)
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = visorX + hFwdX * (1.4 * HS);
        kaiju.mouthPos.y = visorY + hFwdY * (1.4 * HS);
        kaiju.mouthPos.z = visorZ + hFwdZ * (1.4 * HS);
      }
    }
  });
})();
