window.Kaiju3D = window.Kaiju3D || {};

/**
 * Jet Jaguar (1973 Size-Shifting Hero Robot) — Classic silver/red/navy/yellow Toho mecha hero
 * featuring a 4-move rotating Martial Arts Combo (Left Click), Outstretched-Arms Rocket Flight (Spacebar),
 * Ant-Man style Shrink & Grow into Classic Movie Thumbs-Up Pose (R), Target-Seeking Somersault Ground Punch (T),
 * and Godzilla: Unleashed Twin Wrist Plasma Beams (B).
 */
(function () {
  const S = 1.78;
  const V = 1.24;
  const SY = S * V;
  const SIDE_PAIR = [-1, 1];

  // Authentic 1973 Jet Jaguar vibrant silver, crimson red, ultramarine navy, and golden yellow palette
  const SILVER_R = 0.78, SILVER_G = 0.81, SILVER_B = 0.87;
  const DARK_SIL_R = 0.56, DARK_SIL_G = 0.60, DARK_SIL_B = 0.68;
  const RED_R = 0.86, RED_G = 0.13, RED_B = 0.12;
  const NAVY_R = 0.10, NAVY_G = 0.20, NAVY_B = 0.58;
  const GOLD_R = 0.98, GOLD_G = 0.82, GOLD_B = 0.14;
  const SOLE_R = 0.16, SOLE_G = 0.17, SOLE_B = 0.20;

  window.Kaiju3D.KaijuRegistry.register({
    id: 'jetjaguar',
    name: 'Jet Jaguar',
    title: '1973 Size-Shifting Hero Robot',
    description: 'Size-changing robotic martial artist with rotating karate combos (Click), Ant-Man style shrink-and-grow salute (R), outstretched superhero flight (Space), somersault cursor ground-punch (T), and twin Unleashed wrist beams (B).',
    capabilities: {
      canFly: true,
      jetFlight: true,
      maxAltitude: 230,
      cruiseAltitude: 168,
      ascendSpeed: 165,
      flySpeedMultiplier: 1.85
    },
    stats: {
      weightClass: 'heavy',
      speed: 68,
      sprintSpeedMultiplier: 1.82,
      sprintCadenceMultiplier: 1.55,
      sprintStompDpsMultiplier: 3.4,
      ramImpactDamage: 195,
      ramImpactCooldown: 0.30,
      ramShake: 6.8,
      walkCadence: Math.PI,
      radius: 52,
      height: 166,
      mouthHeight: 118,
      sweepHeight: 36,
      meleeHeight: 90,
      maxEnergy: 200,
      energyRegen: 17,
      stompDps: 114,
      footstepShake: 3.6,
      footstepShakeDuration: 0.22,
      tailSegments: 0,
      tailSegmentLength: 0,
      tailBaseY: 30,
      cameraDistanceY: 445,
      cameraDistanceZ: 395,
      cameraTargetY: 54
    },
    theme: {
      primaryColor: '#dc2626',
      accentColor: '#38bdf8'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'laser',
        beamCount: 2,
        key: 'B',
        id: 'jj-wrist-beams',
        name: 'Wrist Plasma Beams',
        description: 'Cross both gauntlets forward in Godzilla: Unleashed style and fire twin converging blue-white plasma beams from both wrists!',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.44,
        fireDuration: 2.50,
        range: 820,
        beamRadius: 11,
        dps: 330,
        coreRgb: [0.95, 0.99, 1.0],
        glowRgb: [0.22, 0.72, 1.0]
      },
      sweep: {
        kind: 'somersaultPunch',
        key: 'T',
        id: 'jj-somersault-smash',
        name: 'Somersault Smash',
        description: 'Launch into a front-flipping somersault over city blocks and slam down with a seismic superhero ground punch at the cursor!',
        cooldown: 2.1,
        energyCost: 20,
        duration: 0.92,
        maxRange: 390,
        damage: 245,
        impactRadius: 185,
        shake: 12.0,
        glowRgb: [0.28, 0.88, 1.0]
      },
      melee: {
        kind: 'melee',
        meleeStyle: 'martialArts',
        comboStyles: ['punchRight', 'punchLeftUpper', 'kickSide', 'kickSpin'],
        key: 'Left Click',
        id: 'jj-martial-combo',
        name: 'Martial Arts Combo',
        description: 'Cycle through karate jabs, rising uppercuts, high side kicks, and jumping spinning roundhouse kicks!',
        cooldown: 0.46,
        energyCost: 8,
        animDuration: 0.48,
        windUpRatio: 0.30,
        arcRadians: 1.48,
        range: 205,
        verticalReach: 135,
        damage: 175,
        lungeSpeed: 112,
        clawMarks: 2,
        shake: 6.4,
        glowRgb: [0.34, 0.88, 1.0]
      },
      roar: {
        kind: 'roar',
        isShrinkEmote: true,
        key: 'R',
        id: 'jj-size-shift',
        name: 'Size Shift & Pose',
        description: 'Shrink to human size with Ant-Man quantum rings, surge back to giant scale, and strike Jet Jaguar’s iconic 1973 hero salute!',
        cooldown: 3.8,
        energyCost: 0,
        animDuration: 3.20,
        shake: 4.5
      }
    },

    render3D(renderer, kaiju, time) {
      const Wings = window.Kaiju3D.Wings;
      const ss = kaiju.activeSomersault;
      const ssLanded = Boolean(ss && ss.landed);
      const ssFlightU = ss ? Math.min(1, ss.elapsed / ss.flightDur) : 0;
      const ssHoldT = ssLanded ? Math.max(0, 1 - (ss.elapsed - ss.flightDur) / Math.max(0.05, ss.duration - ss.flightDur)) : 0;
      const ssBlend = ss ? (ssLanded ? Math.sin(ssHoldT * Math.PI * 0.5) : 1.0) : 0;

      // R Emote: Ant-Man style shrink (0..0.20) -> tiny hold (0.20..0.44) -> giant growth surge (0.44..0.62) -> classic hero pose (0.62..1.00)
      const emoteActive = Boolean(!ss && kaiju.roarTimer > 0 && kaiju.roarDuration > 0);
      const emoteProg = emoteActive ? Math.max(0, Math.min(1, 1 - kaiju.roarTimer / kaiju.roarDuration)) : 0;
      let shrinkScale = 1.0;
      let heroPoseBlend = 0;
      let shrinkFlux = 0;
      if (emoteActive) {
        if (emoteProg < 0.20) {
          const t = emoteProg / 0.20;
          const ease = t * t * (3 - 2 * t);
          shrinkScale = 1.0 - 0.84 * ease;
          shrinkFlux = Math.sin(t * Math.PI);
        } else if (emoteProg < 0.44) {
          shrinkScale = 0.16;
        } else if (emoteProg < 0.62) {
          const t = (emoteProg - 0.44) / 0.18;
          const ease = t * t * (3 - 2 * t);
          const overshoot = Math.sin(t * Math.PI) * 0.08;
          shrinkScale = 0.16 + 0.84 * ease + overshoot;
          shrinkFlux = Math.sin(t * Math.PI);
        } else {
          shrinkScale = 1.0;
          const t = (emoteProg - 0.62) / 0.38;
          heroPoseBlend = t < 0.18 ? (t / 0.18) : t > 0.85 ? (1 - t) / 0.15 : 1.0;
        }
      }

      const JS = S * shrinkScale;
      const JSY = SY * shrinkScale;

      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const beamGather = (beamRatio > 0.005 && !beamFiring && !beamRecovering) ? Math.sin(Math.min(1, beamRatio / 0.72) * Math.PI) : 0;
      const beamBrace = beamFiring ? 1.0 : beamRecovering ? beamRatio : (beamRatio > 0.56 ? Math.min(1, (beamRatio - 0.56) / 0.38) : 0);

      // Melee 4-move Martial Arts Combo state
      const meleeActive = Boolean(!ss && kaiju.clawTimer > 0);
      const meleeP = meleeActive ? Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.48))) : 0;
      const mStyle = meleeActive ? (kaiju.activeMeleeStyle || 'punchRight') : null;
      const meleeWave = meleeActive ? Math.pow(Math.sin(meleeP * Math.PI), 0.60) : 0;
      const spinKickJump = (mStyle === 'kickSpin') ? Math.sin(meleeP * Math.PI) * 16.0 * JSY : 0;
      const spinKickYaw = (mStyle === 'kickSpin') ? (meleeP * Math.PI * 2.0) : 0;

      const flyBlend = Math.min(1, kaiju.y / 38) * (1 - ssBlend);
      const grounded = 1 - Math.min(1, kaiju.y / 38);
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded * (1 - ssBlend) * (1 - meleeWave * 0.7);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = (kaiju.sprintIntensity || 0) * grounded * (1 - ssBlend);

      const lateralSway = -stride * 2.8 * JS * (1 - beamBrace * 0.6 - flyBlend * 0.8);
      const verticalHeave = (((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 1.5 - 0.2) * walkInt - sprintInt * 0.8) * JS
        + spinKickJump
        - (ssLanded ? 16.5 * JSY * ssBlend : 0);
      const basePitch = 0.04 * walkInt + sprintInt * 0.16 + beamBrace * 0.08 + flyBlend * 1.24 - heroPoseBlend * 0.08;
      const somersaultPitch = ss ? (ssLanded ? 0.56 * ssBlend : ssFlightU * Math.PI * 2.18) : 0;
      const kickSideTilt = (mStyle === 'kickSide') ? (-0.34 * meleeWave) : 0;
      const bodyPitch = ss ? somersaultPitch : basePitch;
      const bodyRoll = (stride * 0.04 * (1 - flyBlend) + kickSideTilt);
      const twistYaw = (mStyle === 'punchRight') ? (-0.42 * meleeWave)
        : (mStyle === 'punchLeftUpper') ? (0.44 * meleeWave)
        : (mStyle === 'kickSide') ? (-0.75 * meleeWave)
        : (mStyle === 'kickSpin') ? spinKickYaw
        : (-stride * 0.06 * (1 - flyBlend));

      const bodyYaw = kaiju.yaw + twistYaw;
      const kSin = Math.sin(kaiju.yaw), kCos = Math.cos(kaiju.yaw);
      const kRightX = kCos, kRightZ = -kSin;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      // Body-local (fwd, up, lat) -> 3D world around pelvic hip pivot (rotates seamlessly for flight, 360 somersault & kicks!)
      const pivotY = baseY + (34.0 + flyBlend * 6.0) * JSY;
      const cp = Math.cos(bodyPitch), sp = Math.sin(bodyPitch);
      const cr = Math.cos(bodyRoll), sr = Math.sin(bodyRoll);

      const bpX = (f, u, l) => {
        const lr = l * cr - u * sr;
        const ur = u * cr + l * sr;
        const fp = f * cp + ur * sp;
        return bodyX + sinY * fp + rightX * lr;
      };
      const bpY = (f, u, l) => {
        const ur = u * cr + l * sr;
        return pivotY + (-f * sp + ur * cp);
      };
      const bpZ = (f, u, l) => {
        const lr = l * cr - u * sr;
        const ur = u * cr + l * sr;
        const fp = f * cp + ur * sp;
        return bodyZ + cosY * fp + rightZ * lr;
      };

      const shadowScale = Math.max(0.22, (1 - kaiju.y / 380) * shrinkScale);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 44 * S * shadowScale, 0.3, 44 * S * shadowScale, 0.03, 0.04, 0.06, 0.42, 0);

      // Ant-Man quantum shrink/grow vertical shimmer rings around body during size shift
      if (shrinkFlux > 0.06 && renderer.pushGlowCylinder) {
        for (let r = 0; r < 2; r++) {
          const isRed = r === 0;
          const ringR = (26 + (1 - shrinkScale) * 28 + r * 14) * S * shrinkFlux;
          renderer.pushGlowCylinder(bodyX, baseY + (14 + r * 36) * shrinkScale * S, bodyZ, 0, 0, 0,
            ringR, 3.2 * S, ringR, isRed ? 1.0 : 0.24, isRed ? 0.16 : 0.88, isRed ? 0.26 : 1.0, 0.65 * shrinkFlux, 2.0);
        }
      }

      // 1. Sleek Silver-armored Legs + Red Superhero Boots (martial-arts kicks, flight tuck, somersault tuck, landing crouch)
      const leftSwingFrac = Math.pow(Math.max(0, swingVel), 0.78) * walkInt;
      const rightSwingFrac = Math.pow(Math.max(0, -swingVel), 0.78) * walkInt;

      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = side === -1 ? leftSwingFrac : rightSwingFrac;
        const hipL = side * (8.4 - flyBlend * 1.4) * JS;
        const hipU = 0.0 * JSY;
        const hipF = 0.0 * JS;

        let kneeF = (1.6 + lStride * 5.2) * JS;
        let kneeU = (-15.5 + swingFrac * 5.5) * JSY;
        let kneeL = hipL + side * 0.4 * JS;

        let ankleF = (-0.4 + lStride * 6.4) * JS;
        let ankleU = (-30.0 + swingFrac * 6.0) * JSY;
        let ankleL = hipL;

        if (flyBlend > 0.05) {
          // Streamlined straight superhero rocket legs in flight
          const ft = flyBlend;
          kneeF = kneeF * (1 - ft) + (0.4 * JS) * ft;
          kneeU = kneeU * (1 - ft) + (-16.2 * JSY) * ft;
          ankleF = ankleF * (1 - ft) + (-1.0 * JS) * ft;
          ankleU = ankleU * (1 - ft) + (-31.5 * JSY) * ft;
          kneeL = hipL * (1 - ft * 0.25);
          ankleL = hipL * (1 - ft * 0.35);
        } else if (ss) {
          if (!ssLanded) {
            // Tucked tightly into front-flip somersault cannonball!
            const tuck = Math.sin(ssFlightU * Math.PI);
            kneeF = 11.5 * JS * tuck;
            kneeU = (-13.0 + 7.5 * tuck) * JSY;
            ankleF = -2.5 * JS * tuck;
            ankleU = (-27.0 + 11.5 * tuck) * JSY;
          } else {
            // Classic three-point superhero crouch landing
            if (side === -1) {
              kneeF = 13.5 * JS; kneeU = -4.5 * JSY;
              ankleF = 9.0 * JS; ankleU = -16.5 * JSY;
            } else {
              kneeF = -9.5 * JS; kneeU = -11.5 * JSY;
              ankleF = -16.5 * JS; ankleU = -16.8 * JSY;
            }
          }
        } else if (mStyle === 'kickSide' && side === 1) {
          // Snappy martial-arts side kick high right toward cursor!
          const k = meleeWave;
          kneeF = kneeF * (1 - k) + (11.0 * JS) * k;
          kneeU = kneeU * (1 - k) + (5.5 * JSY) * k;
          kneeL = hipL + 2.5 * JS * k;
          ankleF = ankleF * (1 - k) + (24.5 * JS) * k;
          ankleU = ankleU * (1 - k) + (9.5 * JSY) * k;
          ankleL = hipL + 4.0 * JS * k;
        } else if (mStyle === 'kickSpin' && side === 1) {
          // Spinning jumping roundhouse kick!
          const k = meleeWave;
          kneeF = kneeF * (1 - k) + (10.5 * JS) * k;
          kneeU = kneeU * (1 - k) + (4.0 * JSY) * k;
          ankleF = ankleF * (1 - k) + (23.0 * JS) * k;
          ankleU = ankleU * (1 - k) + (6.5 * JSY) * k;
          ankleL = hipL + 5.5 * JS * k;
        }

        const hx = bpX(hipF, hipU, hipL), hy = bpY(hipF, hipU, hipL), hz = bpZ(hipF, hipU, hipL);
        const kx = bpX(kneeF, kneeU, kneeL), ky = bpY(kneeF, kneeU, kneeL), kz = bpZ(kneeF, kneeU, kneeL);
        const ax = bpX(ankleF, ankleU, ankleL), ay = bpY(ankleF, ankleU, ankleL), az = bpZ(ankleF, ankleU, ankleL);

        // Silver thigh & navy knee cuff
        renderer.pushHiSphere(hx, hy, hz, 8.6 * JS, 8.6 * JSY, 8.6 * JS, NAVY_R, NAVY_G, NAVY_B, 1, 0, bodyYaw);
        Wings.drawBone(renderer, hx, hy, hz, kx, ky, kz, 4.6 * JS, SILVER_R, SILVER_G, SILVER_B, 0);
        renderer.pushSphere(kx, ky, kz, 7.6 * JS, 7.4 * JSY, 8.0 * JS, NAVY_R, NAVY_G, NAVY_B, 1, 0, bodyYaw);

        // Silver shin upper + bold red Jet Jaguar boot cuff & boot foot
        const midLegX = (kx + ax) * 0.5, midLegY = (ky + ay) * 0.5, midLegZ = (kz + az) * 0.5;
        Wings.drawBone(renderer, kx, ky, kz, midLegX, midLegY, midLegZ, 4.2 * JS, SILVER_R, SILVER_G, SILVER_B, 0);
        Wings.drawBone(renderer, midLegX, midLegY, midLegZ, ax, ay, az, 4.5 * JS, RED_R, RED_G, RED_B, 0);
        renderer.pushSphere(midLegX, midLegY, midLegZ, 7.4 * JS, 3.2 * JSY, 7.6 * JS, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw);

        const footF = ankleF + (mStyle && side === 1 && (mStyle === 'kickSide' || mStyle === 'kickSpin') ? 2.5 * JS * meleeWave : 3.2 * JS * (1 - flyBlend));
        const footU = ankleU - 2.0 * JSY * (1 - flyBlend * 0.6);
        const fx = bpX(footF, footU, ankleL), fy = bpY(footF, footU, ankleL), fz = bpZ(footF, footU, ankleL);
        renderer.pushSphere(fx, fy, fz, 8.4 * JS, 5.2 * JSY, 13.0 * JS, RED_R, RED_G, RED_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
        renderer.pushSphere(bpX(footF, footU - 1.2 * JSY, ankleL), bpY(footF, footU - 1.2 * JSY, ankleL), bpZ(footF, footU - 1.2 * JSY, ankleL),
          8.6 * JS, 2.2 * JSY, 13.2 * JS, SOLE_R, SOLE_G, SOLE_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
      }

      // 2. Classic 1973 Jet Jaguar Heroic Robot Torso (Navy Trunks, Red Belt, Gold Emblem, Silver Midriff & Red/Navy Chest V!)
      const pelvisX = bpX(0, 1.5 * JSY, 0), pelvisY = bpY(0, 1.5 * JSY, 0), pelvisZ = bpZ(0, 1.5 * JSY, 0);
      renderer.pushHiSphere(pelvisX, pelvisY, pelvisZ, 19.6 * JS, 14.5 * JSY, 17.5 * JS, NAVY_R, NAVY_G, NAVY_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
      // Red belt & gold hexagonal belt buckle
      renderer.pushSphere(bpX(0.4 * JS, 5.2 * JSY, 0), bpY(0.4 * JS, 5.2 * JSY, 0), bpZ(0.4 * JS, 5.2 * JSY, 0),
        19.8 * JS, 4.6 * JSY, 18.0 * JS, RED_R, RED_G, RED_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
      renderer.pushBox(bpX(9.2 * JS, 5.2 * JSY, 0), bpY(9.2 * JS, 5.2 * JSY, 0), bpZ(9.2 * JS, 5.2 * JSY, 0),
        4.6 * JS, 3.8 * JSY, 2.2 * JS, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);

      // Tapered athletic silver abdomen & upper chest ribcage
      renderer.pushHiSphere(bpX(0.6 * JS, 13.0 * JSY, 0), bpY(0.6 * JS, 13.0 * JSY, 0), bpZ(0.6 * JS, 13.0 * JSY, 0),
        19.2 * JS, 16.5 * JSY, 17.4 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
      renderer.pushHiSphere(bpX(1.2 * JS, 22.8 * JSY, 0), bpY(1.2 * JS, 22.8 * JSY, 0), bpZ(1.2 * JS, 22.8 * JSY, 0),
        23.2 * JS, 16.8 * JSY, 19.6 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);

      // Bold Red/Navy/Gold V-Shaped Toho Superhero Chest Armor & Dorsal Armor Fin
      renderer.pushSphere(bpX(2.4 * JS, 23.2 * JSY, 0), bpY(2.4 * JS, 23.2 * JSY, 0), bpZ(2.4 * JS, 23.2 * JSY, 0),
        21.8 * JS, 13.0 * JSY, 17.2 * JS, RED_R, RED_G, RED_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
      for (const side of SIDE_PAIR) {
        // Navy chest flank plates & bright yellow collar V-stripes
        renderer.pushSphere(bpX(5.2 * JS, 22.4 * JSY, side * 5.6 * JS), bpY(5.2 * JS, 22.4 * JSY, side * 5.6 * JS), bpZ(5.2 * JS, 22.4 * JSY, side * 5.6 * JS),
          8.6 * JS, 9.8 * JSY, 9.2 * JS, NAVY_R, NAVY_G, NAVY_B, 1, 0, bodyYaw - side * 0.18, bodyPitch, bodyRoll);
        renderer.pushBox(bpX(9.4 * JS, 22.5 * JSY, side * 3.8 * JS), bpY(9.4 * JS, 22.5 * JSY, side * 3.8 * JS), bpZ(9.4 * JS, 22.5 * JSY, side * 3.8 * JS),
          2.2 * JS, 9.5 * JSY, 2.2 * JS, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw, bodyPitch, bodyRoll - side * 0.36);
      }
      // Center yellow chest emblem triangle
      renderer.pushWedge(bpX(9.8 * JS, 19.8 * JSY, 0), bpY(9.8 * JS, 19.8 * JSY, 0), bpZ(9.8 * JS, 19.8 * JSY, 0),
        bodyYaw, 0.35 + bodyPitch, bodyRoll, 4.8 * JS, 6.2 * JSY, 2.4 * JS, GOLD_R, GOLD_G, GOLD_B, 1, 0.15);

      // 3. Articulated Hero Arms & Red Gauntlets (Flight Stretch / 4-Move Martial Combo / Wrist Beams / Somersault Punch / Salute!)
      const leftWristPos = { x: bodyX, y: baseY + 90 * shrinkScale, z: bodyZ };
      const rightWristPos = { x: bodyX, y: baseY + 90 * shrinkScale, z: bodyZ };

      for (const side of SIDE_PAIR) {
        const shF = 1.4 * JS, shU = 25.0 * JSY, shL = side * 12.2 * JS;
        const aStride = -side * stride;

        // Default confident martial-arts idle/walk fist pose
        let elF = (0.4 + aStride * 4.5) * JS, elU = 13.8 * JSY, elL = side * 14.5 * JS;
        let wrF = (7.2 + aStride * 7.8) * JS, wrU = 13.2 * JSY, wrL = side * 12.8 * JS;

        if (flyBlend > 0.04) {
          // Spacebar Superhero Flight: arms stretched heroically forward ahead of head!
          const fb = flyBlend;
          elF = elF * (1 - fb) + (3.0 * JS) * fb;
          elU = elU * (1 - fb) + (35.5 * JSY) * fb;
          elL = elL * (1 - fb) + (side * 10.5 * JS) * fb;
          wrF = wrF * (1 - fb) + (4.5 * JS) * fb;
          wrU = wrU * (1 - fb) + (47.0 * JSY) * fb;
          wrL = wrL * (1 - fb) + (side * 7.8 * JS) * fb;
        } else if (ss) {
          if (!ssLanded) {
            // Mid-somersault: right arm cocked overhead ready to ground-punch, left arm tucked across chest
            if (side === 1) {
              elF = 2.0 * JS; elU = 33.5 * JSY; elL = 11.5 * JS;
              wrF = 8.5 * JS; wrU = 41.5 * JSY; wrL = 8.0 * JS;
            } else {
              elF = 4.5 * JS; elU = 18.0 * JSY; elL = -11.5 * JS;
              wrF = 11.0 * JS; wrU = 20.5 * JSY; wrL = -4.5 * JS;
            }
          } else {
            // Iconic Three-Point Superhero Landing Ground Punch!
            if (side === 1) {
              elF = 8.5 * JS; elU = 8.0 * JSY; elL = 10.5 * JS;
              wrF = 14.5 * JS; wrU = -14.5 * JSY; wrL = 6.5 * JS;
            } else {
              elF = -9.5 * JS; elU = 22.0 * JSY; elL = -14.0 * JS;
              wrF = -16.5 * JS; wrU = 19.5 * JSY; wrL = -15.5 * JS;
            }
          }
        } else if (heroPoseBlend > 0.04) {
          // Classic 1973 Movie Thumbs-Up / Victory Pose (left fist on hip, right arm raised in confident salute!)
          const hp = heroPoseBlend;
          if (side === 1) {
            elF = elF * (1 - hp) + (6.8 * JS) * hp;
            elU = elU * (1 - hp) + (28.5 * JSY) * hp;
            elL = elL * (1 - hp) + (14.2 * JS) * hp;
            wrF = wrF * (1 - hp) + (12.8 * JS) * hp;
            wrU = wrU * (1 - hp) + (38.8 * JSY) * hp;
            wrL = wrL * (1 - hp) + (8.2 * JS) * hp;
          } else {
            elF = elF * (1 - hp) + (-1.2 * JS) * hp;
            elU = elU * (1 - hp) + (15.5 * JSY) * hp;
            elL = elL * (1 - hp) + (-16.8 * JS) * hp;
            wrF = wrF * (1 - hp) + (3.8 * JS) * hp;
            wrU = wrU * (1 - hp) + (7.0 * JSY) * hp;
            wrL = wrL * (1 - hp) + (-10.8 * JS) * hp;
          }
        } else if (beamGather > 0.04 || beamBrace > 0.04) {
          // Godzilla: Unleashed dual-wrist beam stance with both gauntlets aimed forward firing twin beams!
          const bm = Math.max(beamGather * 0.85, beamBrace);
          elF = elF * (1 - bm) + (10.5 * JS) * bm;
          elU = elU * (1 - bm) + (20.0 * JSY) * bm;
          elL = elL * (1 - bm) + (side * 11.2 * JS) * bm;
          wrF = wrF * (1 - bm) + (21.5 * JS) * bm;
          wrU = wrU * (1 - bm) + (22.0 * JSY) * bm;
          wrL = wrL * (1 - bm) + (side * 6.4 * JS) * bm;
        } else if (meleeActive) {
          const k = meleeWave;
          if (mStyle === 'punchRight') {
            if (side === 1) {
              elF = 11.0 * JS * k + elF * (1 - k); elU = 24.5 * JSY * k + elU * (1 - k); elL = 9.5 * JS * k + elL * (1 - k);
              wrF = 24.5 * JS * k + wrF * (1 - k); wrU = 24.8 * JSY * k + wrU * (1 - k); wrL = 4.2 * JS * k + wrL * (1 - k);
            } else {
              elF = -2.5 * JS; elU = 17.5 * JSY; elL = -13.5 * JS;
              wrF = 7.5 * JS; wrU = 23.5 * JSY; wrL = -7.5 * JS;
            }
          } else if (mStyle === 'punchLeftUpper') {
            if (side === -1) {
              elF = 10.5 * JS * k + elF * (1 - k); elU = 26.5 * JSY * k + elU * (1 - k); elL = -8.5 * JS * k + elL * (1 - k);
              wrF = 17.5 * JS * k + wrF * (1 - k); wrU = 38.5 * JSY * k + wrU * (1 - k); wrL = -3.8 * JS * k + wrL * (1 - k);
            } else {
              elF = -2.0 * JS; elU = 17.0 * JSY; elL = 13.5 * JS;
              wrF = 8.0 * JS; wrU = 22.0 * JSY; wrL = 7.0 * JS;
            }
          } else if (mStyle === 'kickSide') {
            // Crisp martial-arts guard arms tucked tight during high side kick
            elF = 4.5 * JS; elU = 19.5 * JSY; elL = side * 12.5 * JS;
            wrF = 11.5 * JS; wrU = 26.5 * JSY; wrL = side * 6.5 * JS;
          } else if (mStyle === 'kickSpin') {
            // Sweeping double knife-hand / balance strike with spinning roundhouse kick!
            elF = 6.5 * JS; elU = 24.5 * JSY; elL = side * 14.5 * JS;
            wrF = 18.0 * JS * k + wrF * (1 - k); wrU = 25.5 * JSY; wrL = side * (16.5 * JS * k + 12.8 * JS * (1 - k));
          }
        }

        const sx = bpX(shF, shU, shL), sy = bpY(shF, shU, shL), sz = bpZ(shF, shU, shL);
        const ex = bpX(elF, elU, elL), ey = bpY(elF, elU, elL), ez = bpZ(elF, elU, elL);
        const wx = bpX(wrF, wrU, wrL), wy = bpY(wrF, wrU, wrL), wz = bpZ(wrF, wrU, wrL);

        // Red armored shoulder cap + trim ring + silver bicep + red hero forearm gauntlet + fist
        renderer.pushSphere(sx, sy, sz, 8.6 * JS, 8.2 * JSY, 8.6 * JS, RED_R, RED_G, RED_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.8 * JS, SILVER_R, SILVER_G, SILVER_B, 0);
        renderer.pushSphere(ex, ey, ez, 6.2 * JS, 6.2 * JSY, 6.2 * JS, DARK_SIL_R, DARK_SIL_G, DARK_SIL_B, 1, 0, bodyYaw);
        Wings.drawBone(renderer, ex, ey, ez, wx, wy, wz, 4.0 * JS, RED_R, RED_G, RED_B, 0);

        // Glowing cyan-blue Unleashed wrist beam ring around forearm gauntlet when charging/firing B!
        const wDirX = wx - ex, wDirY = wy - ey, wDirZ = wz - ez;
        const wLen = Math.hypot(wDirX, wDirY, wDirZ) || 1;
        const wrYaw = Math.atan2(wDirX, wDirZ);
        const wrPitch = Math.atan2(Math.hypot(wDirX, wDirZ), wDirY);
        const cuffX = ex + wDirX * 0.78, cuffY = ey + wDirY * 0.78, cuffZ = ez + wDirZ * 0.78;
        const wristGlow = beamRatio > 0.05 ? Math.min(1, beamRatio * 1.2) : 0;
        renderer.pushCylinder(cuffX, cuffY, cuffZ, wrYaw, wrPitch, 0,
          7.6 * JS, 2.2 * JS, 7.6 * JS,
          wristGlow > 0.05 ? 0.35 : GOLD_R, wristGlow > 0.05 ? 0.90 : GOLD_G, wristGlow > 0.05 ? 1.0 : GOLD_B,
          1, wristGlow);

        // Fist + Heroic Thumbs-Up finger on right hand during R Hero Pose!
        const handX = wx + (wDirX / wLen) * (2.6 * JS);
        const handY = wy + (wDirY / wLen) * (2.6 * JS);
        const handZ = wz + (wDirZ / wLen) * (2.6 * JS);
        renderer.pushSphere(handX, handY, handZ, 6.0 * JS, 5.8 * JSY, 6.4 * JS, RED_R, RED_G, RED_B, 1, 0, wrYaw);

        if (heroPoseBlend > 0.35 && side === 1) {
          renderer.pushCylinder(
            handX + rightX * (1.2 * JS), handY + 4.4 * JSY * heroPoseBlend, handZ + rightZ * (1.2 * JS),
            bodyYaw, 0.12, -0.18, 2.0 * JS, 5.2 * JSY, 2.0 * JS, RED_R, RED_G, RED_B, 1, 0
          );
        }

        if (wristGlow > 0.08 && renderer.pushGlowSphere) {
          renderer.pushGlowSphere(handX, handY, handZ, (5.5 + wristGlow * 3.5) * JS, (5.5 + wristGlow * 3.5) * JS, (5.5 + wristGlow * 3.5) * JS,
            0.38, 0.92, 1.0, 0.85 * wristGlow, 2.0);
        }

        if (side === -1) {
          leftWristPos.x = handX; leftWristPos.y = handY; leftWristPos.z = handZ;
        } else {
          rightWristPos.x = handX; rightWristPos.y = handY; rightWristPos.z = handZ;
        }
      }

      if (kaiju.mouthPositions) {
        kaiju.mouthPositions[0].x = leftWristPos.x;
        kaiju.mouthPositions[0].y = leftWristPos.y;
        kaiju.mouthPositions[0].z = leftWristPos.z;
        kaiju.mouthPositions[1].x = rightWristPos.x;
        kaiju.mouthPositions[1].y = rightWristPos.y;
        kaiju.mouthPositions[1].z = rightWristPos.z;
      }
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = (leftWristPos.x + rightWristPos.x) * 0.5;
        kaiju.mouthPos.y = (leftWristPos.y + rightWristPos.y) * 0.5;
        kaiju.mouthPos.z = (leftWristPos.z + rightWristPos.z) * 0.5;
      }

      // 4. Classic 1973 Jet Jaguar Head (Silver Mask Dome, Crimson Crest Fin, Extended Antennas, Glowing Round Eyes & Iconic Grin!)
      const hF = (1.6 + heroPoseBlend * 0.6) * JS;
      const hU = 35.6 * JSY;
      const headX = bpX(hF, hU, 0), headY = bpY(hF, hU, 0), headZ = bpZ(hF, hU, 0);
      const neckX = bpX(1.2 * JS, 30.8 * JSY, 0), neckY = bpY(1.2 * JS, 30.8 * JSY, 0), neckZ = bpZ(1.2 * JS, 30.8 * JSY, 0);
      Wings.drawBone(renderer, bpX(1.2 * JS, 26.5 * JSY, 0), bpY(1.2 * JS, 26.5 * JSY, 0), bpZ(1.2 * JS, 26.5 * JSY, 0),
        headX, headY, headZ, 4.2 * JS, SILVER_R * 0.9, SILVER_G * 0.9, SILVER_B * 0.9, 0);
      renderer.pushSphere(neckX, neckY, neckZ, 8.2 * JS, 4.4 * JSY, 8.2 * JS, NAVY_R, NAVY_G, NAVY_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);

      const headPitch = bodyPitch - heroPoseBlend * 0.14 - (ssLanded ? 0.52 * ssBlend : 0) - flyBlend * 0.92;
      const hpC = Math.cos(headPitch), hpS = Math.sin(headPitch);
      const hFwdX = sinY * hpC, hFwdY = -hpS, hFwdZ = cosY * hpC;
      const hUpX = sinY * hpS, hUpY = hpC, hUpZ = cosY * hpS;

      // Brushed-silver skull & slightly pointed chin/cheek contours
      renderer.pushHiSphere(headX, headY, headZ, 12.2 * JS, 14.2 * JS, 13.4 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, bodyYaw, headPitch, bodyRoll);
      // Crimson central Toho hero head fin running front-to-back over crown
      renderer.pushWedge(headX + hUpX * (4.8 * JS) - hFwdX * (0.4 * JS), headY + hUpY * (4.8 * JS) - hFwdY * (0.4 * JS), headZ + hUpZ * (4.8 * JS) - hFwdZ * (0.4 * JS),
        bodyYaw, -0.18 + headPitch, bodyRoll, 2.4 * JS, 7.6 * JS, 10.8 * JS, RED_R, RED_G, RED_B, 1, 0);

      // Navy-blue side ear pods + telescoping antennae (pop tall upward on flight & R hero pose!)
      const antExtend = 1.0 + flyBlend * 1.15 + heroPoseBlend * 0.85 + beamBrace * 0.55;
      for (const side of SIDE_PAIR) {
        const ex = headX + rightX * (side * 6.4 * JS);
        const ey = headY;
        const ez = headZ + rightZ * (side * 6.4 * JS);
        renderer.pushCylinder(ex, ey, ez, bodyYaw, headPitch, side * 1.57 + bodyRoll, 3.6 * JS, 3.8 * JS, 3.6 * JS, NAVY_R, NAVY_G, NAVY_B, 1, 0);
        const antTipX = ex + rightX * (side * 1.4 * JS) + hUpX * (8.4 * JS * antExtend);
        const antTipY = ey + hUpY * (8.4 * JS * antExtend);
        const antTipZ = ez + rightZ * (side * 1.4 * JS) + hUpZ * (8.4 * JS * antExtend);
        Wings.drawBone(renderer, ex + rightX * (side * 0.8 * JS), ey, ez + rightZ * (side * 0.8 * JS), antTipX, antTipY, antTipZ, 0.72 * JS, SILVER_R, SILVER_G, SILVER_B, 0);
        renderer.pushSphere(antTipX, antTipY, antTipZ, 1.8 * JS, 1.8 * JS, 1.8 * JS, RED_R, RED_G, RED_B, 1, 0.35);

        // Big glowing pale-yellow / icy-cream round robot eye lenses framed in navy orbital trim!
        const eyeBase = {
          x: headX + hFwdX * (5.8 * JS) + rightX * (side * 2.8 * JS) + hUpX * (1.2 * JS),
          y: headY + hFwdY * (5.8 * JS) + hUpY * (1.2 * JS),
          z: headZ + hFwdZ * (5.8 * JS) + rightZ * (side * 2.8 * JS) + hUpZ * (1.2 * JS)
        };
        renderer.pushSphere(eyeBase.x, eyeBase.y, eyeBase.z, 3.2 * JS, 3.2 * JS, 1.8 * JS, NAVY_R, NAVY_G, NAVY_B, 1, 0, bodyYaw, headPitch, bodyRoll);
        renderer.pushSphere(eyeBase.x + hFwdX * (0.4 * JS), eyeBase.y + hFwdY * (0.4 * JS), eyeBase.z + hFwdZ * (0.4 * JS),
          2.65 * JS, 2.65 * JS, 1.6 * JS, 1.0, 0.96, 0.64, 1, 0.94, bodyYaw, headPitch, bodyRoll);
      }

      // Crisp sculpted nose ridge & friendly iconic wide Jet Jaguar silver-tooth grin!
      renderer.pushWedge(headX + hFwdX * (6.6 * JS) + hUpX * (-0.2 * JS), headY + hFwdY * (6.6 * JS) + hUpY * (-0.2 * JS), headZ + hFwdZ * (6.6 * JS) + hUpZ * (-0.2 * JS),
        bodyYaw, 1.25 + headPitch, bodyRoll, 1.6 * JS, 3.2 * JS, 1.8 * JS, DARK_SIL_R, DARK_SIL_G, DARK_SIL_B, 1, 0);
      renderer.pushSphere(headX + hFwdX * (6.2 * JS) + hUpX * (-2.8 * JS), headY + hFwdY * (6.2 * JS) + hUpY * (-2.8 * JS), headZ + hFwdZ * (6.2 * JS) + hUpZ * (-2.8 * JS),
        5.8 * JS, 1.2 * JS, 1.8 * JS, 0.16, 0.18, 0.24, 1, 0, bodyYaw, headPitch, bodyRoll);
      renderer.pushSphere(headX + hFwdX * (6.4 * JS) + hUpX * (-2.8 * JS), headY + hFwdY * (6.4 * JS) + hUpY * (-2.8 * JS), headZ + hFwdZ * (6.4 * JS) + hUpZ * (-2.8 * JS),
        4.6 * JS, 0.72 * JS, 1.6 * JS, 0.96, 0.97, 0.99, 1, 0.15, bodyYaw, headPitch, bodyRoll);
    }
  });
})();
