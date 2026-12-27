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

  // Authentic 1973 Jet Jaguar matte silver, crimson red, cobalt blue, and golden yellow palette
  const SILVER_R = 0.83, SILVER_G = 0.85, SILVER_B = 0.88;
  const DARK_SIL_R = 0.44, DARK_SIL_G = 0.48, DARK_SIL_B = 0.54;
  const RED_R = 0.84, RED_G = 0.14, RED_B = 0.14;
  const BLUE_R = 0.15, BLUE_G = 0.27, BLUE_B = 0.64;
  const GOLD_R = 0.97, GOLD_G = 0.73, GOLD_B = 0.12;
  const EYE_R = 0.05, EYE_G = 0.09, EYE_B = 0.22;
  const SOLE_R = 0.56, SOLE_G = 0.58, SOLE_B = 0.62;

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
      flySpeedMultiplier: 2.48,
      flySprintMultiplier: 1.25
    },
    stats: {
      weightClass: 'heavy',
      speed: 68,
      sprintSpeedMultiplier: 2.48,
      sprintCadenceMultiplier: 2.35,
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
        lungeSpeed: 52,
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
      const bm = Math.max(beamGather * 0.85, beamBrace);

      // Melee 4-move Martial Arts Combo state
      const meleeActive = Boolean(!ss && kaiju.clawTimer > 0);
      const meleeP = meleeActive ? Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.48))) : 0;
      const mStyle = meleeActive ? (kaiju.activeMeleeStyle || 'punchRight') : null;
      const isKickAttack = meleeActive && (mStyle === 'kickSide' || mStyle === 'kickSpin');
      const isPunchAttack = meleeActive && (mStyle === 'punchRight' || mStyle === 'punchLeftUpper');
      const meleeWave = meleeActive ? Math.pow(Math.sin(meleeP * Math.PI), 0.60) : 0;
      // Smoothly chamber into kicks and blend back cleanly into walk stride
      const kickEnv = isKickAttack
        ? (meleeP < 0.22 ? (meleeP / 0.22) * (meleeP / 0.22) * (3 - 2 * (meleeP / 0.22))
          : meleeP > 0.76 ? Math.max(0, (1 - meleeP) / 0.24) * Math.max(0, (1 - meleeP) / 0.24) * (3 - 2 * Math.max(0, (1 - meleeP) / 0.24))
          : 1.0)
        : 0;
      const spinKickJump = (mStyle === 'kickSpin') ? Math.sin(meleeP * Math.PI) * 18.5 * JSY : 0;
      const spinKickYaw = (mStyle === 'kickSpin') ? (meleeP * Math.PI * 2.0) : 0;

      const flyBlend = Math.min(1, kaiju.y / 38) * (1 - ssBlend);
      const flySprint = (kaiju.sprintIntensity || 0) * flyBlend;
      const grounded = 1 - Math.min(1, kaiju.y / 38);
      const rawWalkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded * (1 - ssBlend);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const sprintInt = (kaiju.sprintIntensity || 0) * grounded * (1 - ssBlend) * (1 - bm * 0.9);

      // Keep full walking/running gait through punches; smoothly transition out of walk during airborne/planted kicks
      const legWalkInt = mStyle === 'kickSpin'
        ? rawWalkInt * (1 - kickEnv * 0.85)
        : mStyle === 'kickSide'
          ? rawWalkInt * (1 - kickEnv * 0.62)
          : rawWalkInt;
      const stride = rawStride * legWalkInt;

      // Moving side kick gets an athletic skip-hop arc so the plant leg never glides stiffly over the street
      const sideKickHop = (mStyle === 'kickSide') ? Math.sin(meleeP * Math.PI) * rawWalkInt * 9.0 * JSY : 0;

      // Stationary beam firing drops into a heroic wide-planted stance; walking keeps dynamic locomotion
      const beamPlant = bm * Math.max(0, 1 - rawWalkInt * 1.35) * grounded * (1 - ssBlend) * (1 - flyBlend);

      // Stationary punches take a grounded karate step forward instead of sliding flat-footed on lunge impulse
      const stationaryPunchStep = isPunchAttack ? meleeWave * Math.max(0, 1 - rawWalkInt * 2.5) * grounded * (1 - flyBlend) : 0;

      // Project actual XZ ground velocity onto kaiju-local forward/lateral axes so legs match travel direction when strafing/attacking
      const kSin = Math.sin(kaiju.yaw), kCos = Math.cos(kaiju.yaw);
      const kRightX = kCos, kRightZ = -kSin;
      const speed2d = Math.hypot(kaiju.vx, kaiju.vz);
      let velF = 1, velL = 0;
      if (speed2d > 6) {
        const invSpd = 1 / speed2d;
        const dirX = kaiju.vx * invSpd, dirZ = kaiju.vz * invSpd;
        velF = dirX * kSin + dirZ * kCos;
        velL = dirX * kRightX + dirZ * kRightZ;
      }

      const lateralSway = -stride * (2.6 + sprintInt * 0.9) * JS * (1 - beamPlant * 0.8 - flyBlend * 0.85);
      const idleBlend = Math.max(0, 1 - rawWalkInt * 1.35) * Math.max(0, 1 - flyBlend - bm - (meleeActive ? 0.85 : 0) - heroPoseBlend - (ss ? 1 : 0));
      const breathIn = (Math.sin(time * 2.1) * 0.5 + 0.5) * idleBlend;
      const breathRise = breathIn * 0.95 * JSY;
      const chestExpand = 1 + breathIn * 0.036;
      const walkBounce = ((1 - Math.pow(Math.abs(rawStride), 1.6) * 2.0) * 1.5 - 0.2) * legWalkInt;
      const sprintBound = (Math.pow(1 - Math.abs(rawStride), 0.85) * 6.4 - 1.3) * sprintInt * (legWalkInt > 0.1 ? 1 : 0);
      const verticalHeave = (walkBounce + sprintBound - beamPlant * 3.4 - stationaryPunchStep * 2.0) * JSY
        + spinKickJump + sideKickHop
        - (ssLanded ? 16.5 * JSY * ssBlend : 0);
      // Clean athletic sprinter forward drive (~10 deg from hips) rather than heavy kaiju hunch
      const basePitch = 0.04 * legWalkInt + sprintInt * 0.17 + bm * 0.10 + flyBlend * (1.24 + flySprint * 0.14) - heroPoseBlend * 0.08 + stationaryPunchStep * 0.08;
      const somersaultPitch = ss ? (ssLanded ? 0.56 * ssBlend : ssFlightU * Math.PI * 2.18) : 0;
      const kickSideTilt = (mStyle === 'kickSide') ? (-0.34 * meleeWave) : 0;
      const bodyPitch = ss ? somersaultPitch : basePitch;
      const bodyRoll = (stride * (0.04 + sprintInt * 0.06) * (1 - flyBlend) * (1 - beamPlant) + kickSideTilt);

      // Separate pelvic/leg orientation from upper-torso punch & sprint twist so feet track the ground cleanly!
      const legTwistYaw = (mStyle === 'kickSide') ? (-0.72 * kickEnv * (1 - rawWalkInt * 0.35))
        : (mStyle === 'kickSpin') ? spinKickYaw
        : (-stride * (0.05 + sprintInt * 0.08) * (1 - flyBlend) * (1 - beamPlant));
      const upperTwistYaw = (mStyle === 'punchRight') ? (-0.46 * meleeWave)
        : (mStyle === 'punchLeftUpper') ? (0.46 * meleeWave)
        : (mStyle === 'kickSide') ? (-0.18 * meleeWave)
        : (sprintInt * stride * 0.22 * (1 - flyBlend) * (1 - bm));

      const bodyYaw = kaiju.yaw + legTwistYaw;
      const upperYaw = bodyYaw + upperTwistYaw;
      const headYaw = bodyYaw + upperTwistYaw * 0.35;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;
      const uSinY = Math.sin(headYaw), uCosY = Math.cos(headYaw);
      const uRightX = uCosY, uRightZ = -uSinY;

      // Body-local (fwd, up, lat) -> 3D world around pelvic hip pivot (rotates seamlessly for flight, 360 somersault & kicks!)
      const pivotY = baseY + (34.0 + flyBlend * 6.0) * JSY;
      const cp = Math.cos(bodyPitch), sp = Math.sin(bodyPitch);
      const cr = Math.cos(bodyRoll), sr = Math.sin(bodyRoll);
      const cUp = Math.cos(upperTwistYaw), sUp = Math.sin(upperTwistYaw);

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
      // Upper-torso local coordinates twist cleanly above waist without twisting planted/walking legs
      const upX = (f, u, l) => bpX(f * cUp - l * sUp, u, l * cUp + f * sUp);
      const upY = (f, u, l) => bpY(f * cUp - l * sUp, u, l * cUp + f * sUp);
      const upZ = (f, u, l) => bpZ(f * cUp - l * sUp, u, l * cUp + f * sUp);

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

      // 1. Sleek Silver-armored Legs + Ribbed Cobalt Boots (athletic sprinter drive, grounded melee integration, wide beam plant, flight & somersault)
      const leftSwingFrac = Math.pow(Math.max(0, swingVel), 0.78) * legWalkInt;
      const rightSwingFrac = Math.pow(Math.max(0, -swingVel), 0.78) * legWalkInt;
      const leadPunchSide = mStyle === 'punchRight' ? -1 : 1; // Step opposite lead foot forward into cross/uppercut

      for (const side of SIDE_PAIR) {
        const lStride = side === -1 ? stride : -stride;
        const legSwingVel = side === -1 ? swingVel : -swingVel;
        const swingFrac = side === -1 ? leftSwingFrac : rightSwingFrac;
        const hipL = side * (8.4 - flyBlend * 1.4) * JS;
        const hipU = 0.0 * JSY;
        const hipF = 0.0 * JS;

        // Athletic walking & Shift sprinter leg kinematics synced 1:1 with travel speed & projected along (velF, velL)
        const kneeReach = 7.4 + sprintInt * 8.6;
        const ankleReach = 10.6 + sprintInt * 9.55; // 20.15 * 2 * S = 71.73 px per step vs (68 * 2.48 / 2.35) = 71.76 px!
        const strafeKneeReach = 4.6 + sprintInt * 4.8;
        const strafeAnkleReach = 7.2 + sprintInt * 6.5;
        const trailTuck = Math.max(0, -lStride) * (0.32 + 0.68 * Math.max(0, legSwingVel)) * sprintInt * (legWalkInt > 0.1 ? 1 : 0);
        const stanceContact = Math.max(0, 1 - swingFrac) * Math.max(0, Math.min(1, (lStride + 0.65) * 1.4)) * sprintInt;
        const sprintKneeDrive = swingFrac * (5.8 + sprintInt * 9.6);

        let kneeF = (1.6 + sprintInt * 2.8 + lStride * kneeReach * velF) * JS;
        let kneeU = (-15.5 + sprintKneeDrive) * JSY;
        let kneeL = hipL + (side * 0.4 + lStride * strafeKneeReach * velL) * JS;

        let ankleF = (-0.4 + lStride * ankleReach * velF - trailTuck * 5.8 * velF) * JS;
        let ankleU = (-30.0 + swingFrac * (6.2 + sprintInt * 10.8) + trailTuck * 12.2 - (walkBounce + sprintBound) * 0.68 * stanceContact) * JSY;
        let ankleL = hipL + (lStride * strafeAnkleReach * velL - trailTuck * 2.8 * velL) * JS;
        let footYawOffset = 0;

        // Grounded karate step forward when throwing punches from a standstill
        if (stationaryPunchStep > 0.02) {
          const stepSign = side === leadPunchSide ? 1 : -1;
          kneeF += stepSign * 6.5 * JS * stationaryPunchStep;
          kneeU += 1.4 * JSY * stationaryPunchStep;
          ankleF += stepSign * 8.2 * JS * stationaryPunchStep;
          ankleU += 2.0 * JSY * stationaryPunchStep;
        }

        // Dramatic wide, planted beam-firing stance when stationary ("arms facing forward, legs spread and planted unless walking")
        if (beamPlant > 0.02) {
          const staggerF = side === -1 ? 3.2 : -2.6;
          const beamKneeF = (5.4 + staggerF * 0.55) * JS;
          const beamKneeU = -12.6 * JSY;
          const beamKneeL = side * 13.8 * JS;
          const beamAnkleF = staggerF * JS;
          const beamAnkleU = -26.6 * JSY; // offsets -3.4 heave so hero boots stay locked flat on the ground
          const beamAnkleL = side * 15.0 * JS;

          kneeF = kneeF * (1 - beamPlant) + beamKneeF * beamPlant;
          kneeU = kneeU * (1 - beamPlant) + beamKneeU * beamPlant;
          kneeL = kneeL * (1 - beamPlant) + beamKneeL * beamPlant;
          ankleF = ankleF * (1 - beamPlant) + beamAnkleF * beamPlant;
          ankleU = ankleU * (1 - beamPlant) + beamAnkleU * beamPlant;
          ankleL = ankleL * (1 - beamPlant) + beamAnkleL * beamPlant;
          footYawOffset = side * 0.22 * beamPlant;
        }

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
        } else if (mStyle === 'kickSide') {
          if (side === 1) {
            // Chamber knee first, then snap side kick high toward cursor, then smoothly blend back into walk stride
            const k = meleeWave;
            const c = kickEnv;
            kneeF = kneeF * (1 - c) + (11.5 * JS) * c;
            kneeU = kneeU * (1 - c) + (5.5 * JSY) * c;
            kneeL = kneeL * (1 - c) + (hipL + 2.5 * JS) * c;
            ankleF = ankleF * (1 - k) + (24.5 * JS) * k;
            ankleU = ankleU * (1 - k) + (9.5 * JSY) * k;
            ankleL = ankleL * (1 - k) + (hipL + 4.0 * JS) * k;
          } else {
            // Support leg: grounded braced pivot when still, or dynamic bent hop-tuck when moving into the kick
            const c = kickEnv;
            const moveKick = c * rawWalkInt;
            kneeF = kneeF * (1 - moveKick * 0.45) + 4.2 * JS * c;
            kneeU += 4.5 * JSY * moveKick;
            ankleU += 5.5 * JSY * moveKick;
            footYawOffset = -0.35 * c * (1 - rawWalkInt * 0.5);
          }
        } else if (mStyle === 'kickSpin') {
          const k = meleeWave;
          const c = kickEnv;
          if (side === 1) {
            // Spinning jumping roundhouse kick!
            kneeF = kneeF * (1 - c) + (10.5 * JS) * c;
            kneeU = kneeU * (1 - c) + (4.0 * JSY) * c;
            ankleF = ankleF * (1 - k) + (23.0 * JS) * k;
            ankleU = ankleU * (1 - k) + (6.5 * JSY) * k;
            ankleL = ankleL * (1 - k) + (hipL + 5.5 * JS) * k;
          } else {
            // Airborne chambered jump leg so he launches cleanly off the ground without skating
            kneeF = kneeF * (1 - c) + (8.5 * JS) * c;
            kneeU = kneeU * (1 - c) + (-9.5 * JSY) * c;
            ankleF = ankleF * (1 - c) + (-3.5 * JS) * c;
            ankleU = ankleU * (1 - c) + (-21.5 * JSY) * c;
          }
        }

        const hx = bpX(hipF, hipU, hipL), hy = bpY(hipF, hipU, hipL), hz = bpZ(hipF, hipU, hipL);
        const kx = bpX(kneeF, kneeU, kneeL), ky = bpY(kneeF, kneeU, kneeL), kz = bpZ(kneeF, kneeU, kneeL);
        const ax = bpX(ankleF, ankleU, ankleL), ay = bpY(ankleF, ankleU, ankleL), az = bpZ(ankleF, ankleU, ankleL);

        // Silver thighs, rounded golden-yellow kneecaps, silver upper shin cuff, ribbed cobalt-blue shinguards & silver/blue shoes!
        renderer.pushHiSphere(hx, hy, hz, 8.6 * JS, 8.6 * JSY, 8.6 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, bodyYaw);
        Wings.drawBone(renderer, hx, hy, hz, kx, ky, kz, 4.7 * JS, SILVER_R, SILVER_G, SILVER_B, 0);

        const legDx = ax - kx, legDy = ay - ky, legDz = az - kz;
        const legYaw = Math.atan2(legDx, legDz);
        const legPitch = Math.atan2(Math.hypot(legDx, legDz), legDy);
        // Rounded golden-yellow kneepad over front of knee
        renderer.pushSphere(kx, ky, kz, 7.6 * JS, 7.0 * JSY, 7.8 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, bodyYaw);
        renderer.pushSphere(kx + sinY * (2.2 * JS), ky + 0.6 * JSY, kz + cosY * (2.2 * JS),
          7.4 * JS, 6.6 * JSY, 6.6 * JS, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);

        // 2 short silver upper-shin cuff rings below knee + 5 cobalt-blue accordion-ribbed boot coils down to ankle
        Wings.drawBone(renderer, kx, ky, kz, ax, ay, az, 4.0 * JS, BLUE_R, BLUE_G, BLUE_B, 0);
        for (let sr = 0; sr < 2; sr++) {
          const t = 0.13 + sr * 0.10;
          renderer.pushCylinder(kx + legDx * t, ky + legDy * t, kz + legDz * t, legYaw, legPitch, 0,
            7.6 * JS, 1.8 * JSY, 7.6 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0);
        }
        for (let br = 0; br < 5; br++) {
          const t = 0.34 + br * 0.14;
          renderer.pushCylinder(kx + legDx * t, ky + legDy * t, kz + legDz * t, legYaw, legPitch, 0,
            (8.0 - br * 0.22) * JS, 2.2 * JSY, (8.0 - br * 0.22) * JS, BLUE_R, BLUE_G, BLUE_B, 1, 0);
        }

        // Silver hero shoe with cobalt-blue front instep wedge & silver/grey sole
        const footYaw = bodyYaw + footYawOffset;
        const footF = ankleF + (mStyle && side === 1 && (mStyle === 'kickSide' || mStyle === 'kickSpin') ? 2.5 * JS * meleeWave : 3.2 * JS * (1 - flyBlend));
        const footU = ankleU - 2.0 * JSY * (1 - flyBlend * 0.6);
        const fx = bpX(footF, footU, ankleL), fy = bpY(footF, footU, ankleL), fz = bpZ(footF, footU, ankleL);
        renderer.pushSphere(fx, fy, fz, 8.4 * JS, 5.0 * JSY, 13.0 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, footYaw, bodyPitch, bodyRoll);
        renderer.pushWedge(bpX(footF + 1.4 * JS, footU + 1.8 * JSY, ankleL), bpY(footF + 1.4 * JS, footU + 1.8 * JSY, ankleL), bpZ(footF + 1.4 * JS, footU + 1.8 * JSY, ankleL),
          footYaw, 0.55 + bodyPitch, bodyRoll, 4.4 * JS, 5.2 * JSY, 4.6 * JS, BLUE_R, BLUE_G, BLUE_B, 1, 0);
        renderer.pushSphere(bpX(footF, footU - 1.2 * JSY, ankleL), bpY(footF, footU - 1.2 * JSY, ankleL), bpZ(footF, footU - 1.2 * JSY, ankleL),
          8.6 * JS, 2.0 * JSY, 13.2 * JS, SOLE_R, SOLE_G, SOLE_B, 1, 0, footYaw, bodyPitch, bodyRoll);
      }

      // 2. Authentic 1973 Torso: Golden-Yellow V-Trunks, Red Ribbed Waist Coils + Hip Flaps, Silver Wing Buckle, Silver Mid-Chest & Red Chest Bib!
      const pelvisX = bpX(0, 1.5 * JSY, 0), pelvisY = bpY(0, 1.5 * JSY, 0), pelvisZ = bpZ(0, 1.5 * JSY, 0);
      renderer.pushHiSphere(pelvisX, pelvisY, pelvisZ, 19.0 * JS, 14.5 * JSY, 17.0 * JS, GOLD_R, GOLD_G, GOLD_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);

      // 3 stacked crimson-red ribbed waist/belt coils wrapping abdomen + red outer hip flaps
      for (let wr = 0; wr < 3; wr++) {
        const wu = (6.2 + wr * 2.5) * JSY;
        renderer.pushSphere(bpX(0.2 * JS, wu, 0), bpY(0.2 * JS, wu, 0), bpZ(0.2 * JS, wu, 0),
          (18.6 - wr * 0.4) * JS, 3.0 * JSY, (16.8 - wr * 0.3) * JS, RED_R, RED_G, RED_B, 1, 0, bodyYaw, bodyPitch, bodyRoll);
      }
      // Golden center solar-plexus panel + silver winged V-buckle at front of waist
      renderer.pushSphere(upX(4.8 * JS, 11.4 * JSY, 0), upY(4.8 * JS, 11.4 * JSY, 0), upZ(4.8 * JS, 11.4 * JSY, 0),
        10.2 * JS, 8.2 * JSY, 10.6 * JS, GOLD_R, GOLD_G, GOLD_B, 1, 0, upperYaw, bodyPitch, bodyRoll);
      renderer.pushWedge(bpX(9.4 * JS, 7.6 * JSY, 0), bpY(9.4 * JS, 7.6 * JSY, 0), bpZ(9.4 * JS, 7.6 * JSY, 0),
        bodyYaw, 0.28 + bodyPitch, bodyRoll, 6.2 * JS, 4.4 * JSY, 2.2 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0);

      // Sleek silver chest armor + bold crimson-red upper chest bib dipping into sternum point (twists with upper body)
      renderer.pushHiSphere(upX(1.0 * JS, 18.8 * JSY + breathRise * 0.6, 0), upY(1.0 * JS, 18.8 * JSY + breathRise * 0.6, 0), upZ(1.0 * JS, 18.8 * JSY + breathRise * 0.6, 0),
        22.2 * JS * chestExpand, 13.8 * JSY, 18.8 * JS * chestExpand, SILVER_R, SILVER_G, SILVER_B, 1, 0, upperYaw, bodyPitch, bodyRoll);
      renderer.pushHiSphere(upX(1.0 * JS, 24.4 * JSY + breathRise, 0), upY(1.0 * JS, 24.4 * JSY + breathRise, 0), upZ(1.0 * JS, 24.4 * JSY + breathRise, 0),
        23.0 * JS * chestExpand, 10.2 * JSY * (1 + breathIn * 0.025), 19.2 * JS * chestExpand, RED_R, RED_G, RED_B, 1, 0, upperYaw, bodyPitch, bodyRoll);
      // Central scalloped red chest-bib diamond point dropping seamlessly from upper red yoke over silver sternum
      renderer.pushWedge(upX((9.6 + breathIn * 0.35) * JS, 23.2 * JSY + breathRise, 0), upY((9.6 + breathIn * 0.35) * JS, 23.2 * JSY + breathRise, 0), upZ((9.6 + breathIn * 0.35) * JS, 23.2 * JSY + breathRise, 0),
        upperYaw, Math.PI + bodyPitch, bodyRoll, 7.2 * JS, 5.4 * JSY, 2.8 * JS, RED_R, RED_G, RED_B, 1, 0);

      for (const side of SIDE_PAIR) {
        // Tapered red hip side-plates flanking golden V-trunks
        renderer.pushWedge(bpX(0, 3.2 * JSY, side * 8.4 * JS), bpY(0, 3.2 * JSY, side * 8.4 * JS), bpZ(0, 3.2 * JSY, side * 8.4 * JS),
          bodyYaw, Math.PI + bodyPitch, bodyRoll + side * 0.14, 4.6 * JS, 10.5 * JSY, 9.6 * JS, RED_R, RED_G, RED_B, 1, 0);
      }

      // 3. Articulated Hero Arms & Gauntlets (Athletic Sprinter Pump / Flight Stretch / 4-Move Martial Combo / Forward Twin-Wrist Beams / Somersault Punch / Salute!)
      const leftWristPos = { x: bodyX, y: baseY + 90 * shrinkScale, z: bodyZ };
      const rightWristPos = { x: bodyX, y: baseY + 90 * shrinkScale, z: bodyZ };

      for (const side of SIDE_PAIR) {
        const shF = (1.4 + bm * 1.4) * JS, shU = 25.0 * JSY + breathRise, shL = side * (12.2 + breathIn * 0.35) * JS;
        const aStride = -side * stride;

        // Smooth walk fists blending into explosive cheek-to-hip 90-deg sprinter arm drive under Shift
        let elF = (0.4 + aStride * (4.5 + sprintInt * 5.0) - sprintInt * 1.7) * JS;
        let elU = (13.8 + sprintInt * (4.2 + Math.max(0, -aStride) * 3.0)) * JSY;
        let elL = side * (14.5 - sprintInt * 2.2) * JS;
        let wrF = elF + (6.8 + sprintInt * (2.6 - aStride * 1.2)) * JS;
        let wrU = elU + (-0.6 + sprintInt * (1.2 + aStride * 8.2)) * JSY;
        let wrL = side * (12.8 - sprintInt * (3.2 + Math.max(0, aStride) * 1.2)) * JS;

        if (flyBlend > 0.04) {
          // Spacebar Superhero Flight: arms stretched heroically forward ahead of head (tightens when Shift-boosting!)
          const fb = flyBlend;
          elF = elF * (1 - fb) + (3.0 * JS) * fb;
          elU = elU * (1 - fb) + (35.5 * JSY) * fb;
          elL = elL * (1 - fb) + (side * (10.5 - flySprint * 1.2) * JS) * fb;
          wrF = wrF * (1 - fb) + (4.5 * JS) * fb;
          wrU = wrU * (1 - fb) + ((47.0 + flySprint * 3.0) * JSY) * fb;
          wrL = wrL * (1 - fb) + (side * (7.8 - flySprint * 2.2) * JS) * fb;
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
          // Dramatic dual-wrist beam stance: arms thrust squarely forward aiming straight at target!
          const gatherPull = beamGather * (1 - beamBrace);
          const fireRecoil = beamFiring ? Math.sin(time * 42) * 0.35 * JS : 0;
          elF = elF * (1 - bm) + (13.8 - 3.6 * gatherPull) * JS * bm;
          elU = elU * (1 - bm) + (22.8 * JSY) * bm;
          elL = elL * (1 - bm) + (side * 10.6 * JS) * bm;
          wrF = wrF * (1 - bm) + (26.8 - 10.2 * gatherPull + fireRecoil) * JS * bm;
          wrU = wrU * (1 - bm) + (23.6 * JSY) * bm;
          wrL = wrL * (1 - bm) + (side * 9.0 * JS) * bm;
        } else if (meleeActive) {
          const k = meleeWave;
          if (mStyle === 'punchRight') {
            if (side === 1) {
              elF = 11.0 * JS * k + elF * (1 - k); elU = 24.5 * JSY * k + elU * (1 - k); elL = 9.5 * JS * k + elL * (1 - k);
              wrF = 24.5 * JS * k + wrF * (1 - k); wrU = 24.8 * JSY * k + wrU * (1 - k); wrL = 4.2 * JS * k + wrL * (1 - k);
            } else {
              elF = -2.5 * JS * k + elF * (1 - k); elU = 17.5 * JSY * k + elU * (1 - k); elL = -13.5 * JS * k + elL * (1 - k);
              wrF = 7.5 * JS * k + wrF * (1 - k); wrU = 23.5 * JSY * k + wrU * (1 - k); wrL = -7.5 * JS * k + wrL * (1 - k);
            }
          } else if (mStyle === 'punchLeftUpper') {
            if (side === -1) {
              elF = 10.5 * JS * k + elF * (1 - k); elU = 26.5 * JSY * k + elU * (1 - k); elL = -8.5 * JS * k + elL * (1 - k);
              wrF = 17.5 * JS * k + wrF * (1 - k); wrU = 38.5 * JSY * k + wrU * (1 - k); wrL = -3.8 * JS * k + wrL * (1 - k);
            } else {
              elF = -2.0 * JS * k + elF * (1 - k); elU = 17.0 * JSY * k + elU * (1 - k); elL = 13.5 * JS * k + elL * (1 - k);
              wrF = 8.0 * JS * k + wrF * (1 - k); wrU = 22.0 * JSY * k + wrU * (1 - k); wrL = 7.0 * JS * k + wrL * (1 - k);
            }
          } else if (mStyle === 'kickSide') {
            // Crisp martial-arts guard arms tucked tight during high side kick
            elF = 4.5 * JS * k + elF * (1 - k); elU = 19.5 * JSY * k + elU * (1 - k); elL = side * 12.5 * JS * k + elL * (1 - k);
            wrF = 11.5 * JS * k + wrF * (1 - k); wrU = 26.5 * JSY * k + wrU * (1 - k); wrL = side * 6.5 * JS * k + wrL * (1 - k);
          } else if (mStyle === 'kickSpin') {
            // Sweeping double knife-hand / balance strike with spinning roundhouse kick!
            elF = 6.5 * JS * k + elF * (1 - k); elU = 24.5 * JSY * k + elU * (1 - k); elL = side * 14.5 * JS * k + elL * (1 - k);
            wrF = 18.0 * JS * k + wrF * (1 - k); wrU = 25.5 * JSY * k + wrU * (1 - k); wrL = side * (16.5 * JS * k + 12.8 * JS * (1 - k));
          }
        }

        const sx = upX(shF, shU, shL), sy = upY(shF, shU, shL), sz = upZ(shF, shU, shL);
        const ex = upX(elF, elU, elL), ey = upY(elF, elU, elL), ez = upZ(elF, elU, elL);
        const wx = upX(wrF, wrU, wrL), wy = upY(wrF, wrU, wrL), wz = upZ(wrF, wrU, wrL);

        // Golden-yellow rounded shoulder cap + 3 silver bicep rings + cobalt-blue elbow + 4 silver gauntlet rings + silver hand!
        renderer.pushSphere(sx, sy, sz, 9.0 * JS, 8.2 * JSY, 9.0 * JS, GOLD_R, GOLD_G, GOLD_B, 1, 0, upperYaw, bodyPitch, bodyRoll);

        const uDx = ex - sx, uDy = ey - sy, uDz = ez - sz;
        const uYaw = Math.atan2(uDx, uDz);
        const uPitch = Math.atan2(Math.hypot(uDx, uDz), uDy);
        Wings.drawBone(renderer, sx, sy, sz, ex, ey, ez, 3.3 * JS, SILVER_R, SILVER_G, SILVER_B, 0);
        for (let ar = 0; ar < 3; ar++) {
          const t = 0.28 + ar * 0.24;
          renderer.pushCylinder(sx + uDx * t, sy + uDy * t, sz + uDz * t, uYaw, uPitch, 0,
            7.2 * JS, 2.0 * JSY, 7.2 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0);
        }

        // Dark cobalt-blue inner elbow sleeve
        renderer.pushSphere(ex, ey, ez, 6.4 * JS, 6.4 * JSY, 6.4 * JS, BLUE_R, BLUE_G, BLUE_B, 1, 0, upperYaw);

        const wDirX = wx - ex, wDirY = wy - ey, wDirZ = wz - ez;
        const wLen = Math.hypot(wDirX, wDirY, wDirZ) || 1;
        const wrYaw = Math.atan2(wDirX, wDirZ);
        const wrPitch = Math.atan2(Math.hypot(wDirX, wDirZ), wDirY);
        Wings.drawBone(renderer, ex, ey, ez, wx, wy, wz, 3.4 * JS, BLUE_R, BLUE_G, BLUE_B, 0);
        // 4 stacked silver accordion-ribbed forearm gauntlets
        for (let fr = 0; fr < 4; fr++) {
          const t = 0.22 + fr * 0.22;
          const rad = (7.2 - fr * 0.28) * JS;
          renderer.pushCylinder(ex + wDirX * t, ey + wDirY * t, ez + wDirZ * t, wrYaw, wrPitch, 0,
            rad, 2.2 * JSY, rad, SILVER_R, SILVER_G, SILVER_B, 1, 0);
        }

        const cuffX = ex + wDirX * 0.88, cuffY = ey + wDirY * 0.88, cuffZ = ez + wDirZ * 0.88;
        const wristGlow = beamRatio > 0.05 ? Math.min(1, beamRatio * 1.2) : 0;
        if (wristGlow > 0.05) {
          renderer.pushCylinder(cuffX, cuffY, cuffZ, wrYaw, wrPitch, 0,
            7.6 * JS, 2.0 * JS, 7.6 * JS, 0.35, 0.90, 1.0, 1, wristGlow);
        }

        // Matte silver gloved hand + upright fingers / karate chop + heroic Thumbs-Up finger on R Pose!
        const handX = wx + (wDirX / wLen) * (2.6 * JS);
        const handY = wy + (wDirY / wLen) * (2.6 * JS);
        const handZ = wz + (wDirZ / wLen) * (2.6 * JS);
        renderer.pushSphere(handX, handY, handZ, 5.4 * JS, 5.2 * JSY, 6.0 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, wrYaw);

        if (heroPoseBlend > 0.35 && side === 1) {
          renderer.pushCylinder(
            handX + rightX * (1.2 * JS), handY + 4.4 * JSY * heroPoseBlend, handZ + rightZ * (1.2 * JS),
            bodyYaw, 0.12, -0.18, 1.8 * JS, 5.0 * JSY, 1.8 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0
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

      // 4. Classic 1973 Jet Jaguar Head (Ribbed Blue Neck Collar, All-Silver Crest & Wing Ears, Dark Eye Visors & Grin Grille!)
      const hF = (1.6 + heroPoseBlend * 0.6) * JS;
      const hU = 35.8 * JSY;
      const headX = upX(hF, hU, 0), headY = upY(hF, hU, 0), headZ = upZ(hF, hU, 0);
      Wings.drawBone(renderer, upX(1.2 * JS, 26.5 * JSY, 0), upY(1.2 * JS, 26.5 * JSY, 0), upZ(1.2 * JS, 26.5 * JSY, 0),
        headX, headY, headZ, 4.0 * JS, BLUE_R, BLUE_G, BLUE_B, 0);
      for (let nr = 0; nr < 3; nr++) {
        const nu = (28.2 + nr * 1.8) * JSY;
        renderer.pushCylinder(upX(1.2 * JS, nu, 0), upY(1.2 * JS, nu, 0), upZ(1.2 * JS, nu, 0),
          headYaw, bodyPitch, bodyRoll, (9.4 - nr * 0.55) * JS, 1.7 * JSY, (9.4 - nr * 0.55) * JS, BLUE_R, BLUE_G, BLUE_B, 1, 0);
      }

      const headPitch = bodyPitch - sprintInt * 0.15 - heroPoseBlend * 0.14 - (ssLanded ? 0.52 * ssBlend : 0) - flyBlend * 0.92;
      const hpC = Math.cos(headPitch), hpS = Math.sin(headPitch);
      const hFwdX = uSinY * hpC, hFwdY = -hpS, hFwdZ = uCosY * hpC;
      const hUpX = uSinY * hpS, hUpY = hpC, hUpZ = uCosY * hpS;

      // Sculpted silver helmet mask & strong squared robotic chin/jaw
      renderer.pushHiSphere(headX, headY, headZ, 11.4 * JS, 13.8 * JS, 12.6 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, headYaw, headPitch, bodyRoll);
      renderer.pushBox(headX + hFwdX * (1.2 * JS) + hUpX * (-2.6 * JS), headY + hFwdY * (1.2 * JS) + hUpY * (-2.6 * JS), headZ + hFwdZ * (1.2 * JS) + hUpZ * (-2.6 * JS),
        7.8 * JS, 5.4 * JS, 8.6 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, headYaw, headPitch, bodyRoll);

      // Tall swept-back SILVER central shark-fin crest + thin red back-seam stripe
      renderer.pushWedge(headX + hUpX * (5.2 * JS) - hFwdX * (1.6 * JS), headY + hUpY * (5.2 * JS) - hFwdY * (1.6 * JS), headZ + hUpZ * (5.2 * JS) - hFwdZ * (1.6 * JS),
        headYaw, -0.44 + headPitch, bodyRoll, 2.2 * JS, 11.8 * JS, 12.8 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0);
      renderer.pushBox(headX - hFwdX * (5.4 * JS) + hUpX * (1.2 * JS), headY - hFwdY * (5.4 * JS) + hUpY * (1.2 * JS), headZ - hFwdZ * (5.4 * JS) + hUpZ * (1.2 * JS),
        1.4 * JS, 8.6 * JS, 2.0 * JS, RED_R, RED_G, RED_B, 1, 0, headYaw, -0.22 + headPitch, bodyRoll);

      // Pointed swept-back SILVER ear-wing fins, brow ridge & dark recessed eye visor sockets!
      for (const side of SIDE_PAIR) {
        renderer.pushWedge(
          headX + uRightX * (side * 5.4 * JS) - hFwdX * (1.2 * JS) + hUpX * (2.2 * JS),
          headY - hFwdY * (1.2 * JS) + hUpY * (2.2 * JS),
          headZ + uRightZ * (side * 5.4 * JS) - hFwdZ * (1.2 * JS) + hUpZ * (2.2 * JS),
          headYaw, -0.48 + headPitch, -side * 0.22 + bodyRoll,
          1.6 * JS, 9.6 * JS, 5.2 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0
        );
        // Dark cobalt/black recessed eye socket lens + sculpted silver brow overhang
        const ex = headX + hFwdX * (5.4 * JS) + uRightX * (side * 2.5 * JS) + hUpX * (1.2 * JS);
        const ey = headY + hFwdY * (5.4 * JS) + hUpY * (1.2 * JS);
        const ez = headZ + hFwdZ * (5.4 * JS) + uRightZ * (side * 2.5 * JS) + hUpZ * (1.2 * JS);
        renderer.pushBox(ex, ey, ez, 3.0 * JS, 2.1 * JS, 1.4 * JS, EYE_R, EYE_G, EYE_B, 1, 0, headYaw - side * 0.14, headPitch, bodyRoll);
        renderer.pushBox(ex + hUpX * (1.3 * JS), ey + hUpY * (1.3 * JS), ez + hUpZ * (1.3 * JS),
          3.3 * JS, 1.0 * JS, 1.8 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, headYaw - side * 0.10, headPitch, bodyRoll - side * 0.14);
      }

      // Crisp silver nose ridge & metallic toothed mouth grille
      renderer.pushWedge(headX + hFwdX * (6.4 * JS) + hUpX * (-0.2 * JS), headY + hFwdY * (6.4 * JS) + hUpY * (-0.2 * JS), headZ + hFwdZ * (6.4 * JS) + hUpZ * (-0.2 * JS),
        headYaw, 1.15 + headPitch, bodyRoll, 1.6 * JS, 3.2 * JS, 1.8 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0);
      renderer.pushBox(headX + hFwdX * (5.7 * JS) + hUpX * (-2.6 * JS), headY + hFwdY * (5.7 * JS) + hUpY * (-2.6 * JS), headZ + hFwdZ * (5.7 * JS) + hUpZ * (-2.6 * JS),
        5.0 * JS, 1.3 * JS, 1.4 * JS, 0.16, 0.18, 0.22, 1, 0, headYaw, headPitch, bodyRoll);
      for (let tg = -2; tg <= 2; tg++) {
        renderer.pushBox(
          headX + hFwdX * (5.9 * JS) + uRightX * (tg * 0.9 * JS) + hUpX * (-2.6 * JS),
          headY + hFwdY * (5.9 * JS) + hUpY * (-2.6 * JS),
          headZ + hFwdZ * (5.9 * JS) + uRightZ * (tg * 0.9 * JS) + hUpZ * (-2.6 * JS),
          0.42 * JS, 1.1 * JS, 1.3 * JS, SILVER_R, SILVER_G, SILVER_B, 1, 0, headYaw, headPitch, bodyRoll
        );
      }
    }
  });
})();
