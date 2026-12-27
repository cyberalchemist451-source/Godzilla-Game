window.Kaiju3D = window.Kaiju3D || {};

/**
 * Anguirus — Relentless Armored Brawler & Rolling Siege Tank.
 * Low-slung quadrupedal ankylosaurid kaiju with a spike-bristling dorsal carapace,
 * curved nasal horn, swept crown horns, spiked tail mace, Sonic Spine Quake (B),
 * Carapace Ball Charge (T), Horned Gore & Tail Club (Click), and Earth-Shaker Bellow (R).
 */
(function () {
  const MathUtil = window.Kaiju3D.Math;
  const S = 1.65;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  // Earthy slate-olive hide, dark carapace armor & ivory-bone horns/spikes
  const HIDE_R = 0.25, HIDE_G = 0.24, HIDE_B = 0.19;
  const SHELL_R = 0.16, SHELL_G = 0.15, SHELL_B = 0.12;
  const BELLY_R = 0.34, BELLY_G = 0.30, BELLY_B = 0.22;
  const HORN_R = 0.72, HORN_G = 0.64, HORN_B = 0.46;
  const EYE_R = 0.96, EYE_G = 0.58, EYE_B = 0.12;

  const Abilities = window.Kaiju3D.Abilities;
  const SFXProto = window.Kaiju3D.SFX && window.Kaiju3D.SFX.SoundEngine
    ? window.Kaiju3D.SFX.SoundEngine.prototype
    : null;

  // --- Custom Ability Kind: Carapace Ball Charge (T) ---
  if (Abilities && typeof Abilities.registerKind === 'function') {
    Abilities.registerKind('carapaceRoll', {
      trigger(kaiju, slotKey, ability, world) {
        const { vfx } = world;
        const adx = world.aim.x - kaiju.x;
        const adz = world.aim.z - kaiju.z;
        const rollYaw = Math.hypot(adx, adz) > 8 ? Math.atan2(adx, adz) : kaiju.yaw;
        kaiju.yaw = rollYaw;
        kaiju.roarTimer = 0;
        kaiju.activeRollCharge = {
          elapsed: 0,
          duration: ability.duration ?? 1.25,
          yaw: rollYaw,
          speed: ability.speed ?? 540,
          damage: ability.damage ?? 260,
          range: ability.range ?? 145,
          dustTimer: 0,
          hitTick: 0
        };
        vfx.addShake(7.5, 0.28);
        vfx.spawnShockwave(kaiju.x, 10, kaiju.z, kaiju.radius * 2.2, 0.88, 0.62, 0.26, 0.38);
        if (world.sfx) {
          if (typeof world.sfx.playRoar === 'function') world.sfx.playRoar('anguirus');
          if (typeof world.sfx.playTailSwipe === 'function') world.sfx.playTailSwipe();
        }
      },

      update(kaiju, world, dt) {
        const rc = kaiju.activeRollCharge;
        if (!rc) {
          if (kaiju._rollOverrideOwned) {
            kaiju.movementOverride = null;
            kaiju._rollOverrideOwned = false;
          }
          return;
        }
        rc.elapsed += dt;
        const u = rc.elapsed / rc.duration;
        if (u >= 1) {
          kaiju.activeRollCharge = null;
          kaiju.movementOverride = null;
          kaiju._rollOverrideOwned = false;
          world.vfx.addShake(8.0, 0.32);
          world.vfx.spawnShockwave(kaiju.x, 10, kaiju.z, 195, 0.92, 0.64, 0.24, 0.40);
          world.vfx.spawnRubbleBurst(kaiju.x, 14, kaiju.z, 14, 0.46, 0.38, 0.28);
          return;
        }

        const rampUp = u < 0.12 ? Math.sin((u / 0.12) * Math.PI * 0.5) : 1;
        const rampDown = u > 0.86 ? Math.max(0.25, (1 - u) / 0.14) : 1;
        const spd = rc.speed * rampUp * rampDown;
        const fx = Math.sin(rc.yaw);
        const fz = Math.cos(rc.yaw);

        kaiju._rollOverrideOwned = true;
        if (!kaiju.movementOverride) kaiju.movementOverride = { vx: 0, vz: 0, yaw: rc.yaw };
        kaiju.movementOverride.vx = fx * spd;
        kaiju.movementOverride.vz = fz * spd;
        kaiju.movementOverride.yaw = rc.yaw;

        // Skid dust & friction sparks behind the rolling spiked ball
        rc.dustTimer -= dt;
        if (rc.dustTimer <= 0) {
          rc.dustTimer = 0.032;
          for (let d = 0; d < 2; d++) {
            world.vfx.spawnParticle({
              x: kaiju.x - fx * 34 + (Math.random() - 0.5) * 30,
              y: 5 + Math.random() * 8,
              z: kaiju.z - fz * 34 + (Math.random() - 0.5) * 30,
              vx: -fx * (90 + Math.random() * 90) + (Math.random() - 0.5) * 65,
              vy: 38 + Math.random() * 65,
              vz: -fz * (90 + Math.random() * 90) + (Math.random() - 0.5) * 65,
              gravity: 160,
              size: d === 0 ? 13 : 5.5,
              endSize: d === 0 ? 32 : 1.5,
              r: d === 0 ? 0.58 : 1.0,
              g: d === 0 ? 0.50 : 0.72,
              b: d === 0 ? 0.38 : 0.22,
              a: d === 0 ? 0.58 : 0.92,
              emissive: d === 0 ? 0 : 1.0,
              life: d === 0 ? 0.44 : 0.22,
              drag: 0.93
            });
          }
        }

        // Crush buildings, military units & Junior along the roll path
        rc.hitTick -= dt;
        if (rc.hitTick <= 0) {
          rc.hitTick = 0.08;
          const hitX = kaiju.x + fx * 28;
          const hitZ = kaiju.z + fz * 28;
          const hits = world.city.damageInCone3D(hitX, 0, hitZ, rc.yaw, Math.PI, rc.range, 160, rc.damage * 0.42, world.vfx);
          if (hits > 0) {
            world.vfx.addShake(6.2, 0.18);
            world.vfx.spawnRubbleBurst(hitX, 18, hitZ, 9, 0.48, 0.42, 0.34);
            if (world.sfx) world.sfx.playBuildingHit();
          }
          if (world.military) {
            world.military.destroyInRadius3D(hitX, 32, hitZ, rc.range + 22, 130, world);
          }
          if (world.junior) {
            world.junior.applyConeAttack(hitX, 0, hitZ, rc.yaw, Math.PI, rc.range, 140, rc.damage * 0.45, 560, 180, 0.9, world);
          }
        }
      }
    });

    // --- Custom Beam Style: Sonic Spine Quake (B) ---
    Abilities.registerBeamStyle('sonicQuake', (renderer, kaiju, beam, time, ctx) => {
      const { gc, cc, pushGlowSph, pushGlowCyl } = ctx;
      const dx = beam.ex - beam.sx;
      const dy = beam.ey - beam.sy;
      const dz = beam.ez - beam.sz;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1) return true;

      const horiz = Math.hypot(dx, dz);
      const beamYaw = Math.atan2(dx, dz);
      const beamPitch = Math.atan2(horiz, dy);
      const baseRad = beam.ability.beamRadius ?? 56;

      // Mouth ultrasonic emitter glow
      pushGlowSph(beam.sx, beam.sy, beam.sz, 11, 13, 11, cc[0], cc[1], cc[2], 0.95, 2.0);

      // Expanding concentric ultrasonic pressure rings hurtling forward
      const ringCount = 9;
      for (let i = 0; i < ringCount; i++) {
        const u = (time * 3.8 + i / ringCount) % 1;
        const rx = beam.sx + dx * u;
        const ry = beam.sy + dy * u;
        const rz = beam.sz + dz * u;
        const rad = baseRad * (0.34 + u * 1.35);
        const fade = Math.sin(u * Math.PI);
        pushGlowCyl(rx, ry, rz, beamYaw, beamPitch, 0, rad, 11, rad, gc[0], gc[1], gc[2], 0.48 * fade, 2.0);
        pushGlowCyl(rx, ry, rz, beamYaw, beamPitch, 0, rad * 0.62, 7, rad * 0.62, cc[0], cc[1], cc[2], 0.72 * fade, 2.0);
      }

      // Ground-hugging shockwave core
      pushGlowCyl(
        beam.sx + dx * 0.5, beam.sy + dy * 0.5, beam.sz + dz * 0.5,
        beamYaw, beamPitch, 0,
        baseRad * 0.28, len, baseRad * 0.28,
        cc[0], cc[1], cc[2], 0.32, 2.0
      );

      // Impact quake burst
      pushGlowSph(beam.ex, beam.ey, beam.ez, baseRad * 1.3, baseRad * 1.1, baseRad * 1.3, gc[0], gc[1], gc[2], 0.48, 2.0);
      return true;
    });
  }

  // --- Custom Gravelly Ankylosaur Roar ---
  if (SFXProto && typeof SFXProto.registerRoar === 'function') {
    SFXProto.registerRoar('anguirus', function () {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxBus || this.masterGain;
      const dur = 1.75;
      this._duckMusic(0.42, dur * 0.8, 0.55);

      const bus = ctx.createGain();
      bus.gain.value = 1.0;
      bus.connect(out);
      if (this.sfxHallSend) bus.connect(this.sfxHallSend);
      if (this.roarEchoIn) bus.connect(this.roarEchoIn);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(240, now + dur);
      bp.Q.value = 1.4;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.42, now + 0.08);
      env.gain.setValueAtTime(0.36, now + dur * 0.55);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);
      bp.connect(env);
      env.connect(bus);

      // Raspy guttural dual-oscillator growl + flutter LFO
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(26, now);
      lfoGain.gain.value = 38;
      lfo.connect(lfoGain);
      lfo.start(now);
      lfo.stop(now + dur);

      for (const [fStart, fEnd, gVal] of [[112, 68, 0.55], [168, 96, 0.40], [58, 42, 0.50]]) {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(fStart, now);
        osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
        lfoGain.connect(osc.frequency);
        og.gain.value = gVal;
        osc.connect(og);
        og.connect(bp);
        osc.start(now);
        osc.stop(now + dur);
      }
    });
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'anguirus',
    name: 'Anguirus',
    title: 'Armored Siege Juggernaut',
    description: 'Low-slung quadrupedal ankylosaurid kaiju with a spike-bristling carapace, nasal & crown horns, spiked tail mace, Sonic Spine Quake, and Carapace Ball Charge.',
    capabilities: {
      canFly: false,
      maxAltitude: 0,
      ascendSpeed: 0,
      flySpeedMultiplier: 1
    },
    stats: {
      weightClass: 'heavy',
      speed: 68,
      sprintSpeedMultiplier: 1.92,
      sprintCadenceMultiplier: 1.60,
      sprintStompDpsMultiplier: 3.6,
      ramImpactDamage: 260,
      ramImpactCooldown: 0.28,
      ramShake: 8.2,
      walkCadence: Math.PI,
      radius: 62,
      height: 118,
      mouthHeight: 54,
      sweepHeight: 34,
      meleeHeight: 58,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 125,
      footstepShake: 4.4,
      footstepShakeDuration: 0.24,
      tailSegments: 12,
      tailSegmentLength: 10.5,
      tailBaseY: 42,
      cameraDistanceY: 430,
      cameraDistanceZ: 385,
      cameraTargetY: 42
    },
    theme: {
      primaryColor: '#44403c',
      accentColor: '#f59e0b'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'sonicQuake',
        beamAudioStyle: 'sonic',
        key: 'B',
        id: 'sonic-spine-quake',
        name: 'Sonic Spine Quake',
        description: 'Unleash a ground-hugging ultrasonic shock cone from Anguirus’s jaws, crumbling building foundations ahead.',
        cooldown: 1.1,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.34,
        fireDuration: 2.35,
        range: 540,
        beamRadius: 56,
        dps: 340,
        coreRgb: [1.0, 0.96, 0.80],
        glowRgb: [0.96, 0.62, 0.14]
      },
      sweep: {
        kind: 'carapaceRoll',
        key: 'T',
        id: 'carapace-ball-charge',
        name: 'Carapace Ball Charge',
        description: 'Curl into an armored, spike-bristling sphere and hurtle across city blocks, smashing everything in your path.',
        cooldown: 2.4,
        energyCost: 22,
        duration: 1.25,
        speed: 540,
        range: 145,
        damage: 260,
        shake: 9.0,
        glowRgb: [0.96, 0.62, 0.14]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'horned-lunge-tail-club',
        name: 'Horn Gore & Tail Club',
        description: 'Alternate fierce nasal-horn gores forward with heavy spiked tail-club slams.',
        cooldown: 0.68,
        energyCost: 10,
        animDuration: 0.42,
        windUpRatio: 0.32,
        arcRadians: 1.52,
        range: 205,
        verticalReach: 115,
        damage: 185,
        lungeSpeed: 135,
        clawMarks: 3,
        shake: 7.4,
        glowRgb: [0.96, 0.62, 0.14]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'earth-shaker-bellow',
        name: 'Earth-Shaker Bellow',
        description: 'Plant all four clawed limbs and unleash a gravelly ankylosaur bellow that rattles nearby blocks.',
        cooldown: 2.6,
        energyCost: 0,
        animDuration: 1.85,
        shake: 5.8,
        glowRgb: [0.96, 0.62, 0.14]
      }
    },

    render3D(renderer, kaiju, time) {
      const yaw = kaiju.yaw;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const rightX = cosY;
      const rightZ = -sinY;

      const toWorldX = (lx, lz) => kaiju.x + rightX * lx + sinY * lz;
      const toWorldZ = (lx, lz) => kaiju.z + rightZ * lx + cosY * lz;

      // --- Carapace Ball Charge Mode (Curled Spinning Spiked Sphere) ---
      if (kaiju.activeRollCharge) {
        const rc = kaiju.activeRollCharge;
        const spinPitch = rc.elapsed * 16.5;
        const ballY = kaiju.y + 32 * S;
        const ballR = 23 * S;
        const ballD = ballR * 2;

        // Core armored sphere (pushHiSphere takes diameter)
        renderer.pushHiSphere(
          kaiju.x, ballY, kaiju.z,
          ballD * 0.96, ballD, ballD,
          SHELL_R, SHELL_G, SHELL_B, 1, SKIN, yaw, spinPitch, 0
        );
        // 3 rings of long spikes rooted 3.2*S deep inside the spinning sphere surface
        const sp = Math.sin(spinPitch);
        const cp = Math.cos(spinPitch);
        for (let row = -1; row <= 1; row++) {
          const lx = row * 10.5 * S;
          const ringR = Math.sqrt(Math.max(16, ballR * ballR - lx * lx)) - 3.2 * S;
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + (row === 0 ? 0 : 0.16);
            const localZ = Math.sin(ang) * ringR;
            const localY = Math.cos(ang) * ringR;
            const rY = localY * cp - localZ * sp;
            const rZ = localY * sp + localZ * cp;
            const sx = toWorldX(lx, rZ);
            const sz = toWorldZ(lx, rZ);
            const sy = ballY + rY;
            renderer.pushClaw(
              sx, sy, sz,
              yaw, spinPitch + ang, -row * 0.34,
              4.2 * S, 17.5 * S, 4.2 * S,
              HORN_R, HORN_G, HORN_B, 1, 0
            );
          }
        }
        if (!kaiju.mouthPos) kaiju.mouthPos = { x: kaiju.x, y: ballY, z: kaiju.z };
        else { kaiju.mouthPos.x = kaiju.x; kaiju.mouthPos.y = ballY; kaiju.mouthPos.z = kaiju.z; }
        return;
      }

      // --- Standard Quadrupedal Pose ---
      const walkInt = kaiju.walkIntensity || 0;
      const sprintInt = kaiju.sprintIntensity || 0;
      const phase = kaiju.walkPhase || 0;
      const idleBlend = Math.max(0, 1 - walkInt * 1.35);
      const breathIn = (Math.sin(time * 1.85) * 0.5 + 0.5) * idleBlend;
      const breathe = breathIn * 1.55 * S;
      const chestExpand = 1 + breathIn * 0.044;

      const roarAmp = kaiju.roarTimer > 0
        ? Math.sin(Math.min(1, 1 - kaiju.roarTimer / (kaiju.roarDuration || 1.85)) * Math.PI)
        : 0;

      const meleeTotal = kaiju.clawDuration || 0.42;
      const meleeProg = kaiju.clawTimer > 0 ? 1 - kaiju.clawTimer / meleeTotal : 0;
      const goreAttack = kaiju.clawTimer > 0 && kaiju.clawSide > 0;
      const clubAttack = kaiju.clawTimer > 0 && kaiju.clawSide < 0;
      const lungeWave = meleeProg > 0 ? Math.sin(meleeProg * Math.PI) : 0;

      const beamCharge = kaiju.beamChargeRatio || 0;
      const beamFire = kaiju.beamFiring ? 1 : 0;
      const jawOpen = Math.max(roarAmp * 0.85, beamCharge * 0.45 + beamFire * 0.92);

      // Torso bob & sprint lean
      const heave = Math.abs(Math.sin(phase)) * 2.8 * S * walkInt + breathe;
      const bodyPitch = sprintInt * 0.10 + (goreAttack ? lungeWave * 0.16 : 0) - roarAmp * 0.24;
      const bodyYaw = yaw + (clubAttack ? lungeWave * 0.42 : 0);

      const bSin = Math.sin(bodyYaw);
      const bCos = Math.cos(bodyYaw);
      const bRX = bCos;
      const bRZ = -bSin;
      const bWorldX = (lx, lz) => kaiju.x + bRX * lx + bSin * lz;
      const bWorldZ = (lx, lz) => kaiju.z + bRZ * lx + bCos * lz;

      const torsoY = kaiju.y + 30 * S + heave;

      // Wide low-slung armored ribcage, pelvis & belly (pushSphere/HiSphere take DIAMETER, so radius = 0.5 * size)
      renderer.pushHiSphere(
        bWorldX(0, 2 * S), torsoY, bWorldZ(0, 2 * S),
        40 * S * chestExpand, 28 * S * (1 + breathIn * 0.03), 50 * S * chestExpand,
        HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, bodyPitch, 0
      );
      renderer.pushHiSphere(
        bWorldX(0, -14 * S), torsoY - 1.5 * S, bWorldZ(0, -14 * S),
        35 * S * (1 + breathIn * 0.024), 24 * S, 34 * S,
        HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, bodyPitch, 0
      );
      renderer.pushSphere(
        bWorldX(0, 4 * S), torsoY - 8 * S, bWorldZ(0, 4 * S),
        32 * S * chestExpand, 18 * S, 42 * S,
        BELLY_R, BELLY_G, BELLY_B, 1, SKIN, bodyYaw, bodyPitch, 0
      );

      // Expanded Heavy Armored Carapace Shell + Jagged Dorsal Spike Rows
      const shellCenterY = torsoY + 7.5 * S;
      const shellCenterZ = -1 * S;
      const shellDX = 44 * S * chestExpand;
      const shellDY = 24 * S * (1 + breathIn * 0.032);
      const shellDZ = 54 * S;
      const shellRX = shellDX * 0.5;
      const shellRY = shellDY * 0.5;
      const shellRZ = shellDZ * 0.5;
      renderer.pushHiSphere(
        bWorldX(0, shellCenterZ), shellCenterY, bWorldZ(0, shellCenterZ),
        shellDX, shellDY, shellDZ,
        SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, bodyPitch - 0.04, 0
      );

      // 5 longitudinal rows of jagged ankylosaur carapace spikes rooted 3.2*S deep inside the backshell
      const spineRows = [-14.5, -7.25, 0, 7.25, 14.5];
      const spineZSlots = [-21, -11.5, -2, 7.5, 17];
      for (let r = 0; r < spineRows.length; r++) {
        const rawX = spineRows[r];
        const lx = rawX * S;
        const edgeFrac = Math.abs(rawX) / 14.5;
        for (let z = 0; z < spineZSlots.length; z++) {
          const rawZ = spineZSlots[z];
          const lz = rawZ * S;
          const u2 = (lx / shellRX) * (lx / shellRX) + ((lz - shellCenterZ) / shellRZ) * ((lz - shellCenterZ) / shellRZ);
          const domeH = shellRY * Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, u2)));
          // pushClaw origin is at its base (t=0), so embed base 3.2*S below the shell surface
          const baseY = shellCenterY + domeH - 3.2 * S;
          const spikeLen = (17.5 - edgeFrac * 3.0 - (z === 0 || z === 4 ? 2.5 : 0)) * S;
          const rollOut = -(rawX / 14.5) * 0.58;
          const pitchTilt = 0.24 - (z - 2) * 0.08 + bodyPitch;
          const glow = beamCharge > 0.05 ? beamCharge * 0.65 : 0;
          renderer.pushClaw(
            bWorldX(lx, lz), baseY, bWorldZ(lx, lz),
            bodyYaw, pitchTilt, rollOut,
            3.6 * S, spikeLen, 4.0 * S,
            HORN_R + glow * 0.25, HORN_G + glow * 0.15, HORN_B - glow * 0.15, 1, glow
          );
        }
      }

      // --- 4 Sturdy Clawed Limbs (World-space Cylinder Bridges, deeply seated hips/shoulders) ---
      const legs = [
        { side: -1, zOff: 16, phaseOff: 0 },
        { side: 1, zOff: 16, phaseOff: Math.PI },
        { side: -1, zOff: -15, phaseOff: Math.PI },
        { side: 1, zOff: -15, phaseOff: 0 }
      ];
      for (let i = 0; i < legs.length; i++) {
        const lg = legs[i];
        const lPhase = phase + lg.phaseOff;
        const strideZ = Math.sin(lPhase) * 9.5 * S * walkInt * (1 + sprintInt * 0.45);
        const liftY = Math.max(0, Math.cos(lPhase)) * 6.5 * S * walkInt;

        const hipLX = lg.side * 13.5 * S;
        const hipY = torsoY - 5.0 * S;
        const hipLZ = lg.zOff * S;
        const footLX = lg.side * 20.0 * S;
        const footY = kaiju.y + 4.5 * S + liftY;
        const footLZ = (lg.zOff + 1.5) * S + strideZ;
        const kneeLX = (hipLX + footLX) * 0.5 + lg.side * 2.2 * S;
        const kneeY = (hipY + footY) * 0.5 + 1.2 * S;
        const kneeLZ = (hipLZ + footLZ) * 0.5 + (lg.zOff > 0 ? -1.8 : 2.2) * S;

        const hipWX = bWorldX(hipLX, hipLZ), hipWZ = bWorldZ(hipLX, hipLZ);
        const kneeWX = bWorldX(kneeLX, kneeLZ), kneeWZ = bWorldZ(kneeLX, kneeLZ);
        const footWX = bWorldX(footLX, footLZ), footWZ = bWorldZ(footLX, footLZ);

        // Shoulder/hip mass buried inside torso/pelvis
        renderer.pushSphere(
          hipWX, hipY, hipWZ,
          16 * S, 16 * S, 16 * S,
          HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, 0, 0
        );

        // Upper limb bridge (hip -> knee) in world space
        const udx = kneeWX - hipWX, udy = kneeY - hipY, udz = kneeWZ - hipWZ;
        const uLen = Math.hypot(udx, udy, udz) || 1;
        renderer.pushCylinder(
          (hipWX + kneeWX) * 0.5, (hipY + kneeY) * 0.5, (hipWZ + kneeWZ) * 0.5,
          Math.atan2(udx, udz), Math.atan2(Math.hypot(udx, udz), udy), 0,
          10.5 * S, uLen + 4 * S, 10.5 * S,
          HIDE_R, HIDE_G, HIDE_B, 1, SKIN
        );

        // Knee/elbow joint + Final Wars limb spike
        renderer.pushSphere(
          kneeWX, kneeY, kneeWZ,
          12.5 * S, 12.0 * S, 12.5 * S,
          SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, 0, 0
        );
        renderer.pushClaw(
          bWorldX(kneeLX + lg.side * 4 * S, kneeLZ), kneeY, bWorldZ(kneeLX + lg.side * 4 * S, kneeLZ),
          bodyYaw, 0.25, -lg.side * 1.15,
          2.2 * S, 6.8 * S, 2.2 * S,
          HORN_R, HORN_G, HORN_B, 1, 0
        );

        // Lower limb bridge (knee -> foot) in world space
        const ldx = footWX - kneeWX, ldy = footY - kneeY, ldz = footWZ - kneeWZ;
        const lLen = Math.hypot(ldx, ldy, ldz) || 1;
        renderer.pushCylinder(
          (kneeWX + footWX) * 0.5, (kneeY + footY) * 0.5, (kneeWZ + footWZ) * 0.5,
          Math.atan2(ldx, ldz), Math.atan2(Math.hypot(ldx, ldz), ldy), 0,
          9.2 * S, lLen + 3.5 * S, 9.2 * S,
          HIDE_R * 0.92, HIDE_G * 0.92, HIDE_B * 0.92, 1, SKIN
        );

        // Foot pad + 3 front claws
        renderer.pushSphere(
          bWorldX(footLX, footLZ + 2 * S), footY, bWorldZ(footLX, footLZ + 2 * S),
          12.5 * S, 7.5 * S, 14.5 * S,
          SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, 0, 0
        );
        for (let c = -1; c <= 1; c++) {
          renderer.pushClaw(
            bWorldX(footLX + c * 3.0 * S, footLZ + 7.5 * S), footY - 1.0 * S, bWorldZ(footLX + c * 3.0 * S, footLZ + 7.5 * S),
            bodyYaw, Math.PI * 0.42, 0,
            1.7 * S, 5.2 * S, 1.7 * S,
            HORN_R, HORN_G, HORN_B, 1, 0
          );
        }
      }

      // --- 3-Ring Tapered Armored Neck & Unified Rigid Horned Skull ---
      const headPitch = bodyPitch - roarAmp * 0.40 + (goreAttack ? lungeWave * 0.22 : 0);
      const goreReach = goreAttack ? lungeWave * 9 * S : 0;
      for (let n = 0; n < 3; n++) {
        const nt = n / 2;
        const nz = (25 + n * 7.5) * S + goreReach * nt;
        const ny = torsoY + (1.5 + n * 2.2) * S + roarAmp * (2.5 + n * 2.2) * S;
        const nr = MathUtil.lerp(14.5, 11.2, nt) * S;
        renderer.pushSphere(
          bWorldX(0, nz), ny, bWorldZ(0, nz),
          nr, nr * 0.92, nr * 1.15,
          HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, headPitch * 0.5, 0
        );
        renderer.pushClaw(
          bWorldX(0, nz), ny + nr * 0.72, bWorldZ(0, nz),
          bodyYaw, headPitch * 0.5 - 0.28, 0,
          2.1 * S, 6.2 * S, 2.2 * S,
          HORN_R, HORN_G, HORN_B, 1, 0
        );
      }

      // Unified orthogonal head basis so snout, jaw, horns & eyes never drift apart
      const cp = Math.cos(headPitch), sp = Math.sin(headPitch);
      const hFwdX = bSin * cp, hFwdY = -sp, hFwdZ = bCos * cp;
      const hUpX = bSin * sp, hUpY = cp, hUpZ = bCos * sp;
      const headX = bWorldX(0, 44 * S + goreReach);
      const headY = torsoY + 6.5 * S + roarAmp * 7.5 * S;
      const headZ = bWorldZ(0, 44 * S + goreReach);
      const hPos = (rx, uy, fz) => [
        headX + bRX * rx + hUpX * uy + hFwdX * fz,
        headY + hUpY * uy + hFwdY * fz,
        headZ + bRZ * rx + hUpZ * uy + hFwdZ * fz
      ];

      // Broad armored cranium & cheek plates (pushHiSphere/Sphere take diameter)
      renderer.pushHiSphere(
        headX, headY, headZ,
        22 * S, 17 * S, 24 * S,
        HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, headPitch, 0
      );
      for (let si = 0; si < 2; si++) {
        const s = SIDE_PAIR[si];
        const [ckX, ckY, ckZ] = hPos(s * 7.5 * S, -1.5 * S, 1.0 * S);
        renderer.pushSphere(ckX, ckY, ckZ, 11 * S, 10 * S, 13 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, headPitch, 0);
        // Swept cheek-frill spikes (2 per side)
        for (let cs = 0; cs < 2; cs++) {
          const [csX, csY, csZ] = hPos(s * (9.5 + cs * 0.8) * S, (-0.5 - cs * 2.2) * S, (-1.5 - cs * 2.5) * S);
          renderer.pushClaw(
            csX, csY, csZ,
            bodyYaw, headPitch - 1.18, -s * (0.65 + cs * 0.15),
            2.1 * S, (8.2 - cs * 1.4) * S, 2.2 * S,
            HORN_R, HORN_G, HORN_B, 1, 0
          );
        }
      }

      // Tapered crocodile-ankylosaur upper snout & nose bridge
      const [snX, snY, snZ] = hPos(0, -0.8 * S, 11.5 * S);
      renderer.pushBox(
        snX, snY, snZ,
        13.2 * S, 7.2 * S, 12.5 * S,
        SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, headPitch, 0
      );
      const [tipX, tipY, tipZ] = hPos(0, -1.4 * S, 19.5 * S);
      renderer.pushWedge(
        tipX, tipY, tipZ,
        bodyYaw, headPitch + Math.PI * 0.5, 0,
        10.2 * S, 9.5 * S, 6.2 * S,
        SHELL_R, SHELL_G, SHELL_B, 1, SKIN
      );

      // Hinged lower jaw & serrated fangs
      const jawPitch = headPitch + jawOpen * 0.45;
      const [jwX, jwY, jwZ] = hPos(0, -5.6 * S - jawOpen * 4.8 * S, 12.0 * S);
      renderer.pushBox(
        jwX, jwY, jwZ,
        11.2 * S, 4.2 * S, 16.5 * S,
        BELLY_R * 0.85, BELLY_G * 0.85, BELLY_B * 0.85, 1, SKIN, bodyYaw, jawPitch, 0
      );
      for (let f = 0; f < 3; f++) {
        const fz = (9.0 + f * 3.8) * S;
        for (let si = 0; si < 2; si++) {
          const s = SIDE_PAIR[si];
          const [fx, fy, fzW] = hPos(s * 4.6 * S, -3.6 * S, fz);
          renderer.pushClaw(fx, fy, fzW, bodyYaw, headPitch + Math.PI, 0, 1.0 * S, 2.8 * S, 1.0 * S, HORN_R, HORN_G, HORN_B, 1, 0);
        }
      }

      // Prominent Curved Nasal Horn rooted on nose bridge
      const [nhX, nhY, nhZ] = hPos(0, 2.2 * S, 16.8 * S);
      renderer.pushClaw(
        nhX, nhY, nhZ,
        bodyYaw, headPitch + 0.36, 0,
        3.5 * S, 13.5 * S, 3.8 * S,
        HORN_R, HORN_G, HORN_B, 1, 0
      );

      // 7-Horn Showa/Final Wars Crown (shorter center horn, sweeping outer horns)
      for (let h = -3; h <= 3; h++) {
        const hSide = h === 0 ? 0 : (h < 0 ? -1 : 1);
        const hMag = Math.abs(h);
        const hLen = h === 0 ? 8.2 : (13.8 - hMag * 1.4);
        const [hx, hy, hz] = hPos(h * 3.2 * S, (6.5 - hMag * 0.85) * S, -4.5 * S);
        renderer.pushClaw(
          hx, hy, hz,
          bodyYaw, headPitch - 0.90, -hSide * (0.24 * hMag),
          2.5 * S, hLen * S, 2.7 * S,
          HORN_R, HORN_G, HORN_B, 1, 0
        );
      }

      // Armored Brow Ridges & Fierce Amber Eyes
      for (let si = 0; si < 2; si++) {
        const s = SIDE_PAIR[si];
        const [brX, brY, brZ] = hPos(s * 7.6 * S, 4.4 * S, 6.2 * S);
        renderer.pushBox(brX, brY, brZ, 4.2 * S, 2.2 * S, 6.5 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, headPitch + 0.14, -s * 0.18);
        const [ex, ey, ez] = hPos(s * 8.2 * S, 2.2 * S, 6.5 * S);
        renderer.pushGlowSphere(ex, ey, ez, 3.4 * S, 2.8 * S, 3.4 * S, EYE_R, EYE_G, EYE_B, 1, 0.72);
      }

      // Mutate mouthPos in place for Sonic Spine Quake origin
      const [mX, mY, mZ] = hPos(0, -2.5 * S - jawOpen * 2.2 * S, 16.5 * S);
      if (!kaiju.mouthPos) kaiju.mouthPos = { x: mX, y: mY, z: mZ };
      else { kaiju.mouthPos.x = mX; kaiju.mouthPos.y = mY; kaiju.mouthPos.z = mZ; }

      // --- Continuous Bridged Armored Tail & Spiked Mace Club ---
      const segs = kaiju.tail;
      const clubSwing = clubAttack ? Math.sin(meleeProg * Math.PI) * 1.25 : 0;
      let prevX = bWorldX(0, -24 * S);
      let prevY = torsoY - 2 * S;
      let prevZ = bWorldZ(0, -24 * S);
      for (let i = 0; i < segs.length; i++) {
        const t = i / (segs.length - 1);
        const tp = segs[i];
        const rad = MathUtil.lerp(13.5, 5.5, t) * S;
        const sway = Math.sin(time * 2.6 - i * 0.45) * 3.5 * t + clubSwing * (i * 4.5);
        const tx = tp.x + bRX * sway;
        const tz = tp.z + bRZ * sway;
        const ty = kaiju.y + MathUtil.lerp(27, 17, t) * S;

        // Cylindrical bridge from previous segment so tail never breaks apart
        const bdx = tx - prevX, bdy = ty - prevY, bdz = tz - prevZ;
        const bLen = Math.hypot(bdx, bdy, bdz) || 1;
        renderer.pushCylinder(
          (prevX + tx) * 0.5, (prevY + ty) * 0.5, (prevZ + tz) * 0.5,
          Math.atan2(bdx, bdz), Math.atan2(Math.hypot(bdx, bdz), bdy), 0,
          rad * 0.88, bLen + rad * 0.6, rad * 0.88,
          HIDE_R, HIDE_G, HIDE_B, 1, SKIN
        );
        renderer.pushSphere(tx, ty, tz, rad, rad * 0.86, rad * 1.05, HIDE_R, HIDE_G, HIDE_B, 1, SKIN, bodyYaw, 0, 0);
        if (i % 2 === 0 && i < segs.length - 2) {
          renderer.pushClaw(tx, ty + rad * 0.72, tz, bodyYaw, -0.45, 0, 2.2 * S, 6.8 * S, 2.2 * S, HORN_R, HORN_G, HORN_B, 1, 0);
        }

        // Spiked Mace Club at tail tip
        if (i === segs.length - 1) {
          renderer.pushHiSphere(tx, ty + 1.5 * S, tz, 11.5 * S, 10 * S, 12.5 * S, SHELL_R, SHELL_G, SHELL_B, 1, SKIN, bodyYaw, 0, 0);
          for (let k = 0; k < 6; k++) {
            const ka = (k / 6) * Math.PI * 2;
            renderer.pushClaw(
              tx + Math.sin(ka) * 7.5 * S,
              ty + 1.5 * S + Math.cos(ka) * 3.5 * S,
              tz + Math.cos(ka) * 7.5 * S,
              bodyYaw + ka, 0.95, 0,
              2.6 * S, 8.5 * S, 2.6 * S,
              HORN_R, HORN_G, HORN_B, 1, 0
            );
          }
        }
        prevX = tx; prevY = ty; prevZ = tz;
      }
    }
  });
})();
