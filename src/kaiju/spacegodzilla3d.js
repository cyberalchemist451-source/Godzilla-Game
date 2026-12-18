window.Kaiju3D = window.Kaiju3D || {};

/**
 * SpaceGodzilla — Towering cosmic crystal titan with colossal glowing cyan-white
 * shoulder crystal spires, golden crescent crown horn, Spacebar wingless telekinetic
 * levitation with anti-gravity halo beneath feet, and Corona Beam.
 */
(function () {
  const S = 1.92;
  const V = 1.24;
  const SY = S * V;
  const SKIN = -1.0;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'spacegodzilla',
    name: 'SpaceGodzilla',
    title: 'Cosmic Crystal Destroyer',
    description: 'Wingless crystalline colossus capable of Spacebar telekinetic levitation, Corona Beam arcs, and Photon Gravity Quakes.',
    capabilities: {
      canFly: true,
      levitates: true,
      maxAltitude: 215,
      cruiseAltitude: 155,
      ascendSpeed: 132,
      flySpeedMultiplier: 1.48
    },
    stats: {
      speed: 59,
      sprintSpeedMultiplier: 1.75,
      sprintCadenceMultiplier: 1.50,
      sprintStompDpsMultiplier: 3.3,
      ramImpactDamage: 190,
      ramImpactCooldown: 0.34,
      ramShake: 6.5,
      walkCadence: Math.PI,
      radius: 58,
      height: 174,
      mouthHeight: 130,
      sweepHeight: 42,
      meleeHeight: 88,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 112,
      footstepShake: 4.2,
      footstepShakeDuration: 0.24,
      tailSegments: 16,
      tailSegmentLength: 15.0,
      tailBaseY: 40,
      cameraDistanceY: 465,
      cameraDistanceZ: 410,
      cameraTargetY: 58
    },
    theme: {
      primaryColor: '#1e3a5f',
      accentColor: '#38bdf8'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'auroraCorona',
        beamAudioStyle: 'lightning',
        beamCount: 1,
        key: 'B',
        id: 'corona-beam',
        name: 'Corona Beam',
        description: 'Focus cosmic shoulder-crystal energy into an undulating, shimmering Aurora Borealis Corona Beam from his jaws.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.65,
        fireDuration: 2.55,
        range: 860,
        beamRadius: 24,
        dps: 350,
        coreRgb: [0.92, 1.0, 0.96],
        glowRgb: [0.20, 0.94, 0.72]
      },
      sweep: {
        kind: 'crystalEruption',
        key: 'T',
        id: 'crystal-fortress-eruption',
        name: 'Crystal Eruption',
        description: 'Jut towering cosmic crystal spires out of the ground around SpaceGodzilla in a devastating 360° radius.',
        cooldown: 2.8,
        energyCost: 22,
        duration: 2.60,
        range: 335,
        verticalReach: 240,
        damage: 195,
        shake: 11.5,
        glowRgb: [0.46, 0.90, 1.0]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'crystal-talon-crush',
        name: 'Crystal Claw Smash',
        description: 'Alternate devastating cosmic-powered claw slams at close targets.',
        cooldown: 0.74,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.35,
        arcRadians: 1.42,
        range: 198,
        verticalReach: 135,
        damage: 170,
        lungeSpeed: 100,
        clawMarks: 3,
        shake: 6.5,
        glowRgb: [0.38, 0.88, 1.0]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'cosmic-resonance',
        name: 'Crystal Resonance',
        description: 'Ignite the massive shoulder crystal monoliths and unleash a cosmic SpaceGodzilla roar.',
        cooldown: 2.7,
        energyCost: 0,
        animDuration: 2.15,
        shake: 5.2
      }
    },

    render3D(renderer, kaiju, time) {
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const crystalBurstAmt = kaiju.activeCrystalEruption
        ? Math.sin(Math.min(1, kaiju.activeCrystalEruption.elapsed / 0.65) * Math.PI)
        : 0;
      const crystalGlow = Math.min(1, 0.34 + beamRatio * 0.65 + roarAmt * 0.5 + crystalBurstAmt * 0.65 + (kaiju.isAirborne() ? 0.22 : 0));

      const flyBlend = Math.min(1, kaiju.y / 38);
      const grounded = 1 - flyBlend;
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded;
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const hoverBob = flyBlend * Math.sin(time * 2.8) * 3.8 * S;
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 2.0 - 0.2) * walkInt) * S + hoverBob;
      const lateralSway = -stride * 4.2 * S;
      const walkRoll = stride * 0.048 + kaiju.roll;
      const walkPitch = 0.02 * walkInt + sprintInt * 0.14 - flyBlend * 0.06;
      const bodyYaw = kaiju.yaw - stride * 0.06;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const bodyX = kaiju.x + rightX * lateralSway;
      const bodyZ = kaiju.z + rightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      // Ground shadow & wingless telekinetic levitation aura beneath SpaceGodzilla
      const shadowScale = Math.max(0.42, 1 - kaiju.y / 380);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 58 * S * shadowScale, 0.3, 58 * S * shadowScale, 0.03, 0.05, 0.10, 0.46 * shadowScale, 0);
      if (flyBlend > 0.04) {
        const pushGlowCyl = renderer.pushGlowCylinder ? renderer.pushGlowCylinder.bind(renderer) : renderer.pushCylinder.bind(renderer);
        const pulse = 1 + Math.sin(time * 5.2) * 0.10;
        pushGlowCyl(bodyX, baseY - 2 * S, bodyZ, 0, 0, 0, 44 * S * pulse, 2.2, 44 * S * pulse, 0.28, 0.86, 1.0, 0.34 * flyBlend, 2.0);
        pushGlowCyl(bodyX, baseY - 8 * S, bodyZ, 0, 0, 0, 28 * S * pulse, 2.0, 28 * S * pulse, 0.82, 0.32, 1.0, 0.40 * flyBlend, 2.0);
        for (let orb = 0; orb < 4; orb++) {
          const oa = time * 2.4 + (orb * Math.PI) * 0.5;
          renderer.pushWedge(bodyX + Math.cos(oa) * (42 * S), baseY + Math.sin(time * 3 + orb) * 6 * S, bodyZ + Math.sin(oa) * (42 * S),
            oa, 0, 0, 4.5 * S, 11.0 * S, 4.5 * S, 0.52, 0.94, 1.0, flyBlend * 0.9, 1.0);
        }
      }

      // 1. Heavy armored dark cosmic indigo tail bridged cleanly from pelvis
      const Wings = window.Kaiju3D.Wings;
      Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (8.5 * S),
        anchorY: baseY + 24.0 * SY,
        anchorZ: bodyZ - cosY * (8.5 * S),
        heaveY: verticalHeave,
        baseR: 9.0 * S,
        tipR: 2.8 * S,
        r: 0.12, g: 0.18, b: 0.28,
        emissive: SKIN,
        onSegment: (nx, ny, nz, sYaw, rad, i, t, len) => {
          if (i % 2 === 1 && i < len - 2) {
            const h = (10.5 - t * 4.5) * S;
            renderer.pushWedge(nx, ny + rad * 0.55, nz, sYaw, -0.42, 0, 2.6 * S, h, 4.2 * S,
              0.84, 0.94, 1.0, 1, crystalGlow * 0.85);
          }
          if (i === len - 1) {
            for (const cSide of [-1, 0, 1]) {
              renderer.pushWedge(nx, ny + 1.2 * S, nz, sYaw + Math.PI + cSide * 0.35, -0.82, cSide * 0.28,
                (cSide === 0 ? 4.8 : 3.4) * S, (cSide === 0 ? 15.5 : 11.0) * S, 4.8 * S, 0.86, 0.95, 1.0, 1, crystalGlow);
            }
          }
        }
      });

      // 2. Massive Heisei thighs, shins & clawed feet (poised quietly when levitating!)
      for (const side of [-1, 1]) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.5 * S + flyBlend * 4.5 * S;
        const hipX = bodyX + rightX * (side * 12.0 * S);
        const hipZ = bodyZ + rightZ * (side * 12.0 * S);
        const outYaw = bodyYaw + side * 0.08;
        const thighX = hipX + sinY * (lStride * 4.2 * S), thighY = baseY + 21.5 * SY + liftY * 0.3, thighZ = hipZ + cosY * (lStride * 4.2 * S);
        renderer.pushHiSphere(thighX, thighY, thighZ, 14.5 * S, 24.5 * SY, 20.5 * S, 0.12, 0.19, 0.28, 1, SKIN, outYaw, -lStride * 0.24 + flyBlend * 0.18, 0);
        const footX = hipX + sinY * (lStride * 7.2 * S + 4.2 * S), footY = baseY + 3.0 * SY + liftY, footZ = hipZ + cosY * (lStride * 7.2 * S + 4.2 * S);
        renderer.pushHiSphere((thighX + footX) * 0.5, (thighY + footY) * 0.5 - 1.0 * SY, (thighZ + footZ) * 0.5,
          11.2 * S, 15.0 * SY, 13.0 * S, 0.12, 0.19, 0.28, 1, SKIN, outYaw);
        renderer.pushSphere(footX, footY, footZ, 12.6 * S, 8.6 * SY, 16.4 * S, 0.11, 0.17, 0.25, 1, SKIN, outYaw);
        for (let toe = -1.5; toe <= 1.5; toe++) {
          const tYaw = outYaw + toe * 0.20;
          renderer.pushClaw(footX + Math.sin(tYaw) * (6.2 * S), footY - 1.4 * SY, footZ + Math.cos(tYaw) * (6.2 * S),
            tYaw, 1.55, 0, 1.7 * S, 4.0 * S, 1.7 * S, 0.78, 0.86, 0.92, 1, 0);
        }
      }

      // 3. Broad deep-blue Heisei torso curving forward into chest & dark reddish-purple abdominal scutes
      const upperFwd = sprintInt * 4.0 * S;
      const uOffX = rightX * (walkRoll * 12 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 12 * S) + cosY * upperFwd;
      renderer.pushHiSphere(bodyX - sinY * (3.2 * S), baseY + 22.0 * SY, bodyZ - cosY * (3.2 * S), 22.5 * S, 24.5 * SY, 27.5 * S, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.6);
      renderer.pushHiSphere(bodyX + uOffX * 0.6 + sinY * (0.2 * S), baseY + 32.5 * SY, bodyZ + uOffZ * 0.6 + cosY * (0.2 * S), 22.8 * S, 22.5 * SY, 25.5 * S, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.75);
      renderer.pushHiSphere(bodyX + uOffX + sinY * (3.0 * S), baseY + 41.5 * SY, bodyZ + uOffZ + cosY * (3.0 * S), 21.5 * S, 21.0 * SY, 23.5 * S, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.9);
      for (let st = 0; st < 5; st++) {
        const ft = st / 4;
        renderer.pushSphere(bodyX + uOffX * ft + sinY * ((11.2 + ft * 2.4) * S), baseY + (19 + ft * 23) * SY, bodyZ + uOffZ * ft + cosY * ((11.2 + ft * 2.4) * S),
          (11.6 - ft * 1.8) * S, 5.2 * SY, 8.2 * S, 0.34, 0.12, 0.22, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      // 4. SIGNATURE 1994 TWIN SHOULDER CRYSTAL MONOLITHS angled cleanly outward from broad sloped shoulders
      for (const side of [-1, 1]) {
        const cx = bodyX + uOffX + rightX * (side * 12.2 * S) + sinY * (0.4 * S);
        const cy = baseY + 40.5 * SY;
        const cz = bodyZ + uOffZ + rightZ * (side * 12.2 * S) + cosY * (0.4 * S);
        renderer.pushSphere(cx, cy + 1.2 * SY, cz, 13.4 * S, 11.8 * SY, 13.8 * S, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw);
        renderer.pushSphere(cx, cy + 4.8 * SY, cz, 9.4 * S, 5.8 * SY, 9.8 * S, 0.20, 0.30, 0.44, 1, SKIN, bodyYaw);
        renderer.pushWedge(cx + rightX * (side * 1.4 * S), cy + 3.8 * SY, cz + rightZ * (side * 1.4 * S),
          bodyYaw, -0.14, -side * 0.36, 10.2 * S, 35.5 * SY, 11.0 * S, 0.86, 0.96, 1.0, 1, crystalGlow);
        renderer.pushWedge(cx - rightX * (side * 1.4 * S) + sinY * (1.8 * S), cy + 2.8 * SY, cz - rightZ * (side * 1.4 * S) + cosY * (1.8 * S),
          bodyYaw, -0.10, -side * 0.20, 7.2 * S, 23.0 * SY, 7.8 * S, 0.72, 0.92, 1.0, 1, crystalGlow * 0.92);
        renderer.pushWedge(cx + rightX * (side * 3.8 * S) - sinY * (1.5 * S), cy + 2.0 * SY, cz + rightZ * (side * 3.8 * S) - cosY * (1.5 * S),
          bodyYaw, -0.20, -side * 0.56, 7.6 * S, 24.5 * SY, 8.4 * S, 0.78, 0.94, 1.0, 1, crystalGlow * 0.95);
      }

      // 5. CURVED 1994 CRYSTALLINE DORSAL RIDGE hugging spine curve (lower pelvis -> arched back -> neck, zero vertical stack!)
      const sgSpine = [
        { backZ: -14.2, yOff: 22.0, h: 12.5, w: 4.8, pitch: -0.72, sideScale: 0.55 },
        { backZ: -11.6, yOff: 27.5, h: 16.5, w: 5.4, pitch: -0.66, sideScale: 0.62 },
        { backZ: -8.8,  yOff: 33.2, h: 20.5, w: 6.0, pitch: -0.60, sideScale: 0.64 },
        { backZ: -5.8,  yOff: 39.0, h: 22.0, w: 6.2, pitch: -0.56, sideScale: 0.62 },
        { backZ: -2.6,  yOff: 44.2, h: 17.5, w: 5.2, pitch: -0.54, sideScale: 0.56 },
        { backZ: 0.6,   yOff: 48.6, h: 13.0, w: 4.4, pitch: -0.56, sideScale: 0.48 },
        { backZ: 3.4,   yOff: 52.8, h: 9.2,  w: 3.6, pitch: -0.62, sideScale: 0 },
        { backZ: 5.8,   yOff: 56.5, h: 6.6,  w: 3.0, pitch: -0.68, sideScale: 0 }
      ];
      for (let d = 0; d < sgSpine.length; d++) {
        const sp = sgSpine[d];
        const dt = d / (sgSpine.length - 1);
        const bx = bodyX + uOffX * dt + sinY * (sp.backZ * S);
        const by = baseY + sp.yOff * SY;
        const bz = bodyZ + uOffZ * dt + cosY * (sp.backZ * S);
        renderer.pushWedge(bx, by, bz, bodyYaw, sp.pitch + walkPitch, walkRoll * 0.6,
          sp.w * S, sp.h * SY, sp.w * 1.45 * S, 0.88, 0.96, 1.0, 1, crystalGlow * 0.96);
        if (sp.sideScale > 0) {
          for (const side of [-1, 1]) {
            renderer.pushWedge(
              bx + rightX * (side * 4.4 * S) + sinY * (1.2 * S), by - 1.5 * SY, bz + rightZ * (side * 4.4 * S) + cosY * (1.2 * S),
              bodyYaw + side * 0.10, sp.pitch + 0.06 + walkPitch, -side * 0.36,
              sp.w * 0.72 * S, sp.h * sp.sideScale * SY, sp.w * 1.05 * S,
              0.68, 0.90, 1.0, 1, crystalGlow * 0.85
            );
          }
        }
      }

      // 6. Muscular clawed arms rooted firmly inside pectoral chest
      for (const side of [-1, 1]) {
        let armExt = -side * stride * 0.22 * walkInt;
        if (kaiju.clawTimer > 0 && kaiju.clawSide === side) {
          const p = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.44)));
          armExt = p < 0.35 ? -0.75 * (p / 0.35) : 1.55 * Math.sin(((p - 0.35) / 0.65) * Math.PI);
        }
        const sx = bodyX + uOffX + rightX * (side * 11.2 * S) + sinY * (4.0 * S);
        const sy = baseY + 37.5 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 11.2 * S) + cosY * (4.0 * S);
        renderer.pushSphere(sx, sy, sz, 8.8 * S, 8.8 * SY, 9.2 * S, 0.12, 0.19, 0.28, 1, SKIN, bodyYaw);
        const ex = sx + rightX * (side * 3.8 * S) + sinY * ((4.8 + armExt * 5.2) * S);
        const ey = sy - 5.2 * SY;
        const ez = sz + rightZ * (side * 3.8 * S) + cosY * ((4.8 + armExt * 5.2) * S);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.8 * S, 0.12, 0.19, 0.28, SKIN);
        const hx = ex + sinY * ((8.2 + armExt * 9.5) * S);
        const hy = ey + 0.5 * SY;
        const hz = ez + cosY * ((8.2 + armExt * 9.5) * S);
        Wings.drawBone(renderer, ex, ey, ez, hx, hy, hz, 3.4 * S, 0.12, 0.19, 0.28, SKIN);
        renderer.pushSphere(hx, hy, hz, 5.4 * S, 5.0 * SY, 5.8 * S, 0.12, 0.19, 0.28, 1, SKIN, bodyYaw);
        for (let c = -1; c <= 1; c++) {
          renderer.pushClaw(hx + rightX * (c * 1.6 * S) + sinY * (2.5 * S), hy, hz + rightZ * (c * 1.6 * S) + cosY * (2.5 * S),
            bodyYaw + c * 0.14, 1.48, 0, 1.2 * S, 4.2 * S, 1.2 * S, 0.88, 0.92, 0.96, 1, 0);
        }
      }

      // 7. Heisei dragon skull pitched cleanly forward at top of neck with swept-back golden star crest
      const hPitch = -roarAmt * 0.32 + walkPitch * 0.25;
      const nx = bodyX + uOffX + sinY * (7.2 * S), ny = baseY + 51.5 * SY, nz = bodyZ + uOffZ + cosY * (7.2 * S);
      renderer.pushHiSphere(nx, ny, nz, 12.6 * S, 11.2 * SY, 13.0 * S, 0.11, 0.17, 0.28, 1, SKIN, bodyYaw);
      const HS = S * 0.80;
      const hpCos = Math.cos(hPitch), hpSin = Math.sin(hPitch);
      const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
      const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;
      const headX = nx + hFwdX * (4.2 * HS), headY = ny + 5.8 * HS, headZ = nz + hFwdZ * (4.2 * HS);

      renderer.pushHiSphere(headX, headY, headZ, 10.2 * HS, 7.6 * HS, 14.5 * HS, 0.12, 0.18, 0.29, 1, SKIN, bodyYaw, hPitch, 0);
      renderer.pushSphere(headX + hFwdX * (8.0 * HS), headY + hFwdY * (8.0 * HS), headZ + hFwdZ * (8.0 * HS),
        6.8 * HS, 4.8 * HS, 9.8 * HS, 0.12, 0.18, 0.29, 1, SKIN, bodyYaw, hPitch, 0);

      // Iconic 1994 Back-Pointing Golden-Yellow Star Crest anchored at brow ridge and swept sharply backward over skull
      const crownEm = Math.min(1, 0.62 + crystalGlow * 0.35);
      const browX = headX + hFwdX * (3.8 * HS) + hUpX * (2.4 * HS);
      const browY = headY + hFwdY * (3.8 * HS) + hUpY * (2.4 * HS);
      const browZ = headZ + hFwdZ * (3.8 * HS) + hUpZ * (2.4 * HS);
      // Tapered warm orange-gold star apex anchored neatly onto forehead bridge
      renderer.pushWedge(browX, browY - 0.3 * HS, browZ, bodyYaw, hPitch + 1.28, 0,
        3.8 * HS, 5.2 * HS, 2.2 * HS, 0.98, 0.64, 0.08, 1, crownEm * 0.9);
      const starBlades = [
        { dYaw: 0,     pitch: -1.02, w: 2.8, h: 12.2, d: 3.4, col: [1.0, 0.86, 0.14] }, // central backpointing spine
        { dYaw: -0.30, pitch: -0.88, w: 2.2, h: 15.8, d: 3.6, col: [1.0, 0.88, 0.16] }, // long swept-back upper-left star horn
        { dYaw: 0.30,  pitch: -0.88, w: 2.2, h: 15.8, d: 3.6, col: [1.0, 0.88, 0.16] }, // long swept-back upper-right star horn
        { dYaw: -0.52, pitch: -1.16, w: 1.8, h: 9.8,  d: 2.8, col: [1.0, 0.68, 0.10] }, // lower back-swept left star spur
        { dYaw: 0.52,  pitch: -1.16, w: 1.8, h: 9.8,  d: 2.8, col: [1.0, 0.68, 0.10] }  // lower back-swept right star spur
      ];
      for (const sb of starBlades) {
        renderer.pushWedge(
          browX, browY, browZ,
          bodyYaw + sb.dYaw, hPitch + sb.pitch, 0,
          sb.w * HS, sb.h * HS, sb.d * HS,
          sb.col[0], sb.col[1], sb.col[2], 1, crownEm
        );
      }

      // Piercing fiery orange eyes, sharp Biollante-style jaw tusks & pointed Heisei skull ears
      for (const side of [-1, 1]) {
        renderer.pushSphere(headX + hFwdX * (6.2 * HS) + rightX * (side * 3.1 * HS) + hUpX * (1.5 * HS),
          headY + hFwdY * (6.2 * HS) + hUpY * (1.5 * HS),
          headZ + hFwdZ * (6.2 * HS) + rightZ * (side * 3.1 * HS) + hUpZ * (1.5 * HS),
          1.5 * HS, 1.05 * HS, 1.6 * HS, 1.0, 0.36, 0.08, 1, 0.88, bodyYaw, hPitch, 0);
        renderer.pushClaw(headX + hFwdX * (7.2 * HS) + rightX * (side * 3.4 * HS) - hUpX * (1.8 * HS),
          headY + hFwdY * (7.2 * HS) - hUpY * (1.8 * HS),
          headZ + hFwdZ * (7.2 * HS) + rightZ * (side * 3.4 * HS) - hUpZ * (1.8 * HS),
          bodyYaw + side * 0.18, 0.25 + hPitch, -side * 0.22, 0.9 * HS, 3.2 * HS, 0.9 * HS, 0.92, 0.90, 0.82, 1, 0);
        renderer.pushWedge(headX - hFwdX * (4.2 * HS) + rightX * (side * 4.2 * HS) + hUpX * (2.6 * HS),
          headY - hFwdY * (4.2 * HS) + hUpY * (2.6 * HS),
          headZ - hFwdZ * (4.2 * HS) + rightZ * (side * 4.2 * HS) + hUpZ * (2.6 * HS),
          bodyYaw, hPitch - 0.35, -side * 0.32, 1.4 * HS, 4.0 * HS, 2.0 * HS, 0.12, 0.18, 0.29, 1, SKIN);
      }
      const jawOpen = Math.max(0.24, beamRatio * 1.10, roarAmt * 1.05);
      renderer.pushSphere(headX + hFwdX * (5.8 * HS), headY - (2.4 + jawOpen * 2.8) * HS, headZ + hFwdZ * (5.8 * HS),
        6.2 * HS, 2.8 * HS, 12.6 * HS, 0.12, 0.18, 0.27, 1, SKIN, bodyYaw, hPitch + jawOpen * 0.45, 0);

      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = headX + hFwdX * (7.8 * HS);
        kaiju.mouthPos.y = headY - 1.5 * HS + hFwdY * (7.8 * HS);
        kaiju.mouthPos.z = headZ + hFwdZ * (7.8 * HS);
      }
    }
  });
})();
