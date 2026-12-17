window.Kaiju3D = window.Kaiju3D || {};

/**
 * Mechagodzilla (Kiryu / Heisei Heavy Artillery Unit)
 * Flat-panelled silver-titanium & gunmetal mech with glowing crimson optic visor,
 * articulated hydraulic arms, metallic dorsal fins, twin shoulder rocket pods,
 * and hinged chest Plasma Mega-Buster cannon.
 */
(function () {
  const S = 1.88;
  const V = 1.24;
  const SY = S * V;
  const ARMOR_L = [0.68, 0.74, 0.80];
  const ARMOR_D = [0.24, 0.28, 0.34];
  const JOINT_C = [0.16, 0.19, 0.23];

  window.Kaiju3D.KaijuRegistry.register({
    id: 'mechagodzilla',
    name: 'Mechagodzilla',
    title: 'Titanium Cybernetic Titan',
    description: 'Armored silver-titanium anti-Kaiju mech equipped with a hinged chest Plasma Mega-Buster, Titanium Gauntlets, and All-Weapons Missile Barrage.',
    capabilities: {
      canFly: false,
      maxAltitude: 0,
      ascendSpeed: 0,
      flySpeedMultiplier: 1
    },
    stats: {
      speed: 64,
      sprintSpeedMultiplier: 1.82,
      sprintCadenceMultiplier: 1.55,
      sprintStompDpsMultiplier: 3.3,
      ramImpactDamage: 195,
      ramImpactCooldown: 0.34,
      ramShake: 6.8,
      walkCadence: 3.1,
      radius: 56,
      height: 168,
      mouthHeight: 112,
      sweepHeight: 68,
      meleeHeight: 88,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 115,
      footstepShake: 4.4,
      footstepShakeDuration: 0.24,
      tailSegments: 14,
      tailSegmentLength: 14.5,
      tailBaseY: 38,
      cameraDistanceY: 445,
      cameraDistanceZ: 395,
      cameraTargetY: 56
    },
    theme: {
      primaryColor: '#64748b',
      accentColor: '#fb923c'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'laser',
        beamCount: 1,
        key: 'B',
        id: 'plasma-mega-buster',
        name: 'Chest Plasma Cannon',
        description: 'Open the armored chest hatches and fire a high-energy gold-amber Plasma Mega-Buster.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.56,
        fireDuration: 2.50,
        range: 860,
        beamRadius: 21,
        dps: 345,
        coreRgb: [1.0, 0.98, 0.86],
        glowRgb: [1.0, 0.52, 0.10]
      },
      sweep: {
        kind: 'weaponsSalvo',
        key: 'T',
        id: 'all-weapons-salvo',
        name: 'All-Weapons Salvo',
        description: 'Fire twin visor optic lasers, shoulder pod missile volleys, and rotary plasma cannon bursts simultaneously across surrounding targets.',
        cooldown: 2.6,
        energyCost: 22,
        duration: 0.95,
        range: 420,
        verticalReach: 220,
        damage: 195,
        shake: 11,
        glowRgb: [1.0, 0.58, 0.16]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'titanium-gauntlet',
        name: 'Piston Smash',
        description: 'Drive hydraulic titanium fists straight into structures on alternating arms.',
        cooldown: 0.72,
        energyCost: 10,
        animDuration: 0.42,
        windUpRatio: 0.34,
        arcRadians: 1.38,
        range: 195,
        verticalReach: 115,
        damage: 170,
        lungeSpeed: 100,
        clawMarks: 3,
        shake: 6.8,
        glowRgb: [1.0, 0.68, 0.18]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'targeting-siren',
        name: 'Targeting Override',
        description: 'Blast cybernetic siren horns, flare crimson optics, and vent jet thrusters.',
        cooldown: 2.6,
        energyCost: 0,
        animDuration: 1.85,
        shake: 4.8
      }
    },

    render3D(renderer, kaiju, time) {
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const salvoAmt = kaiju.activeWeaponsSalvo
        ? Math.sin(Math.min(1, kaiju.activeWeaponsSalvo.elapsed / kaiju.activeWeaponsSalvo.duration) * Math.PI)
        : 0;
      const hatchOpen = (beamFiring || salvoAmt > 0.15) ? 1.0 : Math.min(1, beamRatio * 1.4);

      const walkInt = kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const lateralSway = -stride * 3.6 * S * (1 - hatchOpen * 0.5);
      const verticalHeave = ((Math.abs(rawStride) * 1.8) * walkInt - hatchOpen * 1.5) * S;
      const walkRoll = stride * 0.042;
      const walkPitch = 0.02 * walkInt + sprintInt * 0.15;
      const walkTwist = -stride * 0.065;

      const bodyYaw = kaiju.yaw + walkTwist;
      const kSin = Math.sin(kaiju.yaw), kCos = Math.cos(kaiju.yaw);
      const kRightX = kCos, kRightZ = -kSin;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 56 * S, 0.3, 56 * S, 0.03, 0.04, 0.06, 0.46, 0);

      // 1. Articulated segmented steel tail anchored cleanly into armored pelvis
      window.Kaiju3D.Wings.drawTailChain(renderer, kaiju, {
        anchorX: bodyX - sinY * (7.5 * S),
        anchorY: baseY + 23.0 * SY,
        anchorZ: bodyZ - cosY * (7.5 * S),
        heaveY: verticalHeave,
        baseR: 7.2 * S,
        tipR: 2.4 * S,
        r: ARMOR_D[0], g: ARMOR_D[1], b: ARMOR_D[2],
        emissive: 0,
        onSegment: (nx, ny, nz, sYaw, rad, i) => {
          renderer.pushBox(nx, ny, nz, rad * 2.1, rad * 1.7, 15.5 * S,
            i % 2 === 0 ? ARMOR_L[0] : ARMOR_D[0], i % 2 === 0 ? ARMOR_L[1] : ARMOR_D[1], i % 2 === 0 ? ARMOR_L[2] : ARMOR_D[2], 1, 0, sYaw);
        }
      });

      // 2. Angular piston legs & heavy steel boots
      for (const side of [-1, 1]) {
        const lStride = side === -1 ? stride : -stride;
        const swingFrac = Math.pow(Math.max(0, side === -1 ? swingVel : -swingVel), 0.78) * walkInt;
        const liftY = swingFrac * 6.2 * S;
        const hipX = bodyX + rightX * (side * 12.0 * S);
        const hipZ = bodyZ + rightZ * (side * 12.0 * S);

        renderer.pushCylinder(hipX, baseY + 28 * SY, hipZ, bodyYaw, 0, Math.PI * 0.5, 6.2 * S, 10 * S, 6.2 * S, JOINT_C[0], JOINT_C[1], JOINT_C[2], 1, 0);
        renderer.pushBox(hipX + sinY * (lStride * 4.5 * S), baseY + 21.5 * SY + liftY * 0.35, hipZ + cosY * (lStride * 4.5 * S),
          14.5 * S, 19.0 * SY, 16.5 * S, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0, bodyYaw, -lStride * 0.24, 0);
        renderer.pushCylinder(hipX + sinY * (lStride * 6.2 + 2.5) * S, baseY + 13.5 * SY + liftY * 0.7, hipZ + cosY * (lStride * 6.2 + 2.5) * S,
          bodyYaw, 0, 0, 6.4 * S, 8 * S, 6.4 * S, JOINT_C[0], JOINT_C[1], JOINT_C[2], 1, 0);
        renderer.pushBox(hipX + sinY * (lStride * 6.8 + 3.2) * S, baseY + 8.5 * SY + liftY * 0.85, hipZ + cosY * (lStride * 6.8 + 3.2) * S,
          13.0 * S, 13.0 * SY, 14.5 * S, ARMOR_D[0], ARMOR_D[1], ARMOR_D[2], 1, 0, bodyYaw);
        renderer.pushBox(hipX + sinY * (lStride * 7.2 + 5.2) * S, baseY + 2.6 * SY + liftY, hipZ + cosY * (lStride * 7.2 + 5.2) * S,
          14.2 * S, 5.2 * SY, 20.5 * S, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0, bodyYaw);
      }

      // 3. Armored angular pelvis, torso & hinged chest Mega-Buster doors
      const upperFwd = sprintInt * 4.0 * S;
      const uOffX = rightX * (walkRoll * 10 * S) + sinY * upperFwd;
      const uOffZ = rightZ * (walkRoll * 10 * S) + cosY * upperFwd;

      renderer.pushBox(bodyX, baseY + 24.5 * SY, bodyZ, 28 * S, 15 * SY, 22 * S, ARMOR_D[0], ARMOR_D[1], ARMOR_D[2], 1, 0, bodyYaw, walkPitch, walkRoll);
      renderer.pushBox(bodyX + uOffX, baseY + 38.5 * SY, bodyZ + uOffZ, 33 * S, 19 * SY, 25 * S, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0, bodyYaw, walkPitch, walkRoll);

      // Shoulder missile/laser weapon pods & jetpack thrusters seated directly onto torso frame
      if (!kaiju.podPositions) kaiju.podPositions = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
      for (const side of [-1, 1]) {
        const px = bodyX + uOffX + rightX * (side * 14.5 * S) - sinY * (1.2 * S);
        const py = baseY + 45.8 * SY;
        const pz = bodyZ + uOffZ + rightZ * (side * 14.5 * S) - cosY * (1.2 * S);
        kaiju.podPositions[side < 0 ? 0 : 1].x = px;
        kaiju.podPositions[side < 0 ? 0 : 1].y = py + 3.0 * SY;
        kaiju.podPositions[side < 0 ? 0 : 1].z = pz;
        renderer.pushBox(px, py, pz,
          9.5 * S, 7.2 * SY, 14.5 * S, ARMOR_D[0], ARMOR_D[1], ARMOR_D[2], 1, 0, bodyYaw, walkPitch, walkRoll);
        const jetEm = Math.max(sprintInt * 0.9, roarAmt * 0.85, 0.2);
        renderer.pushCylinder(bodyX + uOffX + rightX * (side * 7.2 * S) - sinY * (12.2 * S), baseY + 40.0 * SY, bodyZ + uOffZ + rightZ * (side * 7.2 * S) - cosY * (12.2 * S),
          bodyYaw, 0.45, 0, 4.8 * S, 10.5 * S, 4.8 * S, 0.28, 0.30, 0.36, 1, 0);
        renderer.pushSphere(bodyX + uOffX + rightX * (side * 7.2 * S) - sinY * (14.2 * S), baseY + 35.8 * SY, bodyZ + uOffZ + rightZ * (side * 7.2 * S) - cosY * (14.2 * S),
          3.4 * S, 3.4 * S, 3.4 * S, 1.0, 0.56, 0.14, 1, jetEm);
      }

      // Hinged armored chest plasma hatches sliding outward when Plasma Mega-Buster fires!
      const hatchSplit = hatchOpen * 6.5 * S;
      for (const side of [-1, 1]) {
        renderer.pushBox(
          bodyX + uOffX + rightX * (side * (5.6 * S + hatchSplit)) + sinY * (13.2 * S),
          baseY + 39.2 * SY,
          bodyZ + uOffZ + rightZ * (side * (5.6 * S + hatchSplit)) + cosY * (13.2 * S),
          10.2 * S, 10.6 * SY, 3.2 * S,
          ARMOR_L[0] * 1.06, ARMOR_L[1] * 1.06, ARMOR_L[2] * 1.06, 1, 0,
          bodyYaw - side * hatchOpen * 0.65, walkPitch, walkRoll
        );
      }
      // Glowing gold-orange chest Plasma Reactor core inside aperture
      const chestX = bodyX + uOffX + sinY * (13.2 * S);
      const chestY = baseY + 39.2 * SY;
      const chestZ = bodyZ + uOffZ + cosY * (13.2 * S);
      renderer.pushCylinder(chestX, chestY, chestZ, bodyYaw, Math.PI * 0.5, 0, 5.2 * S, 4.0 * S, 5.2 * S,
        1.0, 0.58 + hatchOpen * 0.35, 0.16, 1, 0.35 + hatchOpen * 0.65);

      // Titanium dorsal fin array
      for (let d = 0; d < 8; d++) {
        const dt = d / 7;
        renderer.pushTohoFin(bodyX + uOffX * dt - sinY * (14.0 * S), baseY + (26 + dt * 26) * SY, bodyZ + uOffZ * dt - cosY * (14.0 * S),
          bodyYaw, -0.30, 0, 1.8 * S, (9.5 + Math.sin(dt * Math.PI) * 8.5) * S, 5.5 * S, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0);
      }

      // 4. Hydraulic titanium arms with alternating claw/piston smash
      if (!kaiju.handPositions) kaiju.handPositions = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
      for (const side of [-1, 1]) {
        let armExt = -side * stride * 0.25 * walkInt;
        let armRaise = roarAmt * 7.5 + hatchOpen * 5.0;
        let armSwing = side * (roarAmt * 0.4 + hatchOpen * 0.55);
        if (kaiju.clawTimer > 0 && kaiju.clawSide === side) {
          const p = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / (kaiju.clawDuration || 0.42)));
          armExt = p < 0.34 ? -0.8 * (p / 0.34) : 1.75 * Math.sin(((p - 0.34) / 0.66) * Math.PI);
          armRaise += p < 0.34 ? 8.0 : 2.0;
          armSwing = -side * 0.22;
        }
        const ay = bodyYaw + armSwing;
        const aSin = Math.sin(ay), aCos = Math.cos(ay);
        const sx = bodyX + uOffX + rightX * (side * 15.6 * S) + sinY * (2.5 * S);
        const sy = baseY + 42.5 * SY;
        const sz = bodyZ + uOffZ + rightZ * (side * 15.6 * S) + cosY * (2.5 * S);
        renderer.pushSphere(sx, sy, sz, 7.6 * S, 7.6 * SY, 7.6 * S, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0, ay);
        const ex = sx + rightX * (side * 2.8 * S) + aSin * ((5.5 + armExt * 5.5) * S);
        const ey = sy - (6.0 - armRaise * 0.45) * SY;
        const ez = sz + rightZ * (side * 2.8 * S) + aCos * ((5.5 + armExt * 5.5) * S);
        renderer.pushCylinder((sx + ex) * 0.5, (sy + ey) * 0.5, (sz + ez) * 0.5, ay, 0.25, 0, 5.4 * S, 12.5 * S, 5.4 * S, ARMOR_D[0], ARMOR_D[1], ARMOR_D[2], 1, 0);
        const hx = ex + aSin * ((10.5 + armExt * 12.0) * S);
        const hy = ey + armRaise * 0.35 * SY;
        const hz = ez + aCos * ((10.5 + armExt * 12.0) * S);
        kaiju.handPositions[side < 0 ? 0 : 1].x = hx;
        kaiju.handPositions[side < 0 ? 0 : 1].y = hy;
        kaiju.handPositions[side < 0 ? 0 : 1].z = hz;
        renderer.pushBox((ex + hx) * 0.5, (ey + hy) * 0.5, (ez + hz) * 0.5, 7.2 * S, 6.8 * SY, 14.5 * S, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0, ay);
        for (let f = -1; f <= 1; f += 1) {
          renderer.pushClaw(hx + aCos * (f * 1.8 * S) + aSin * (2.5 * S), hy, hz - aSin * (f * 1.8 * S) + aCos * (2.5 * S),
            ay, 1.5, 0, 1.15 * S, 3.8 * S, 1.15 * S, 0.92, 0.94, 0.98, 1, 0.15);
        }
      }

      // 5. Angular steel skull, Kiryu crown horns, glowing crimson/gold optic visor
      const hPitch = -roarAmt * 0.28 + walkPitch * 0.25;
      const nx = bodyX + uOffX + sinY * (5.2 * S);
      const ny = baseY + 51.0 * SY;
      const nz = bodyZ + uOffZ + cosY * (5.2 * S);
      renderer.pushCylinder(nx, ny, nz, bodyYaw, 0.2, 0, 9.2 * S, 12.5 * SY, 9.2 * S, JOINT_C[0], JOINT_C[1], JOINT_C[2], 1, 0);

      const HS = S * 0.80;
      const hx = nx + sinY * (4.5 * HS), hy = ny + 5.8 * HS, hz = nz + cosY * (4.5 * HS);
      renderer.pushBox(hx, hy, hz, 12.5 * HS, 9.2 * HS, 15.8 * HS, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0, bodyYaw, hPitch, 0);
      renderer.pushBox(hx + sinY * (7.2 * HS), hy + 0.5 * HS, hz + cosY * (7.2 * HS), 9.4 * HS, 5.2 * HS, 10.8 * HS, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0, bodyYaw, hPitch, 0);
      renderer.pushWedge(hx, hy + 3.8 * HS, hz, bodyYaw, hPitch, 0, 2.2 * HS, 6.2 * HS, 9.2 * HS, ARMOR_L[0], ARMOR_L[1], ARMOR_L[2], 1, 0);
      for (const side of [-1, 1]) {
        renderer.pushClaw(hx + rightX * (side * 4.5 * HS) - sinY * (2.5 * HS), hy + 3.5 * HS, hz + rightZ * (side * 4.5 * HS) - cosY * (2.5 * HS),
          bodyYaw, -0.35, -side * 0.25, 1.1 * HS, 6.2 * HS, 1.1 * HS, 0.85, 0.88, 0.94, 1, 0);
      }
      // Glowing crimson-gold visor strip
      const eyeEm = Math.min(1, 0.72 + roarAmt * 0.3 + beamRatio * 0.3 + salvoAmt * 0.35);
      const vx = hx + sinY * (8.2 * HS), vy = hy + 2.2 * HS, vz = hz + cosY * (8.2 * HS);
      if (!kaiju.visorPos) kaiju.visorPos = { x: vx, y: vy, z: vz };
      kaiju.visorPos.x = vx; kaiju.visorPos.y = vy; kaiju.visorPos.z = vz;
      renderer.pushBox(vx, vy, vz,
        9.8 * HS, 2.1 * HS, 3.6 * HS, 1.0, 0.24 + hatchOpen * 0.5, 0.12, 1, eyeEm, bodyYaw, hPitch, 0);
      // Hinged steel lower jaw seated solidly into skull cheeks
      const jawDrop = (0.14 + roarAmt * 0.55 + hatchOpen * 0.35) * 4.0 * HS;
      renderer.pushBox(hx + sinY * (5.6 * HS), hy - 2.6 * HS - jawDrop * 0.5, hz + cosY * (5.6 * HS),
        9.2 * HS, 4.2 * HS, 13.8 * HS, ARMOR_D[0], ARMOR_D[1], ARMOR_D[2], 1, 0, bodyYaw, hPitch + jawDrop * 0.06, 0);

      // Anchor Chest Plasma Cannon beam cleanly at opened chest aperture
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = chestX + sinY * (2.5 * S);
        kaiju.mouthPos.y = chestY;
        kaiju.mouthPos.z = chestZ + cosY * (2.5 * S);
      }
    }
  });
})();
