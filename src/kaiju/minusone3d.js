window.Kaiju3D = window.Kaiju3D || {};

/**
 * Godzilla Minus One (2023) — Movie-faithful scarred charcoal-obsidian predator with massive
 * thunder-thighs, jagged asymmetric ice-shard coral dorsal fins that mechanically extend
 * outward like hydraulic pistons from tail tip to neck during his slower vacuum-inhale windup,
 * unleashing a blinding Cherenkov Heat Ray that detonates in a colossal nuclear mushroom
 * explosion at the point of impact.
 */
(function () {
  const S = 1.98;   // Wider, thicker-bodied 2023 Minus One horizontal bulk
  const V = 1.06;   // Squatter, lower-slung predator stance compared to standard Godzilla
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  // 2023 Minus One scarred charcoal-basalt hide & jagged slate armor
  const HIDE_R = 0.135, HIDE_G = 0.148, HIDE_B = 0.142;
  const DARK_R = 0.095, DARK_G = 0.105, DARK_B = 0.102;
  const SCUTE_R = 0.180, SCUTE_G = 0.192, SCUTE_B = 0.184;

  // Compute hydraulic piston extrusion (sequential tail->neck pop-out during buildup,
  // then ALL spikes slam back down into his back simultaneously the instant he fires!)
  function calcPistonState(orderFrac, beamRatio, beamFiring, fireElapsed, beamRecovering, roarAmt, time) {
    if (beamFiring) {
      // Simultaneous forceful 0.13s hydraulic slam-down of EVERY spike back into his back upon firing!
      const slamU = Math.max(0, Math.min(1, (fireElapsed >= 0 ? fireElapsed : 0) / 0.13));
      const ext = Math.pow(1 - slamU, 2.2);
      const vib = 0.04 * Math.sin((time || 0) * 32 - orderFrac * 12);
      const postGlow = Math.max(0.42, 1.0 - Math.min(1, Math.max(0, fireElapsed) / 2.2) * 0.45);
      return { ext, glow: Math.max(0, Math.min(1, postGlow + vib)) };
    }
    if (beamRecovering && beamRatio > 0.005) {
      // Spikes remain retracted flush inside his back while Cherenkov glow cools down
      return { ext: 0, glow: beamRatio * 0.65 };
    }
    if (beamRatio > 0.005) {
      // Accelerating tail-to-neck hydraulic pop-out: starts slow & suspenseful at tail tip, then races up his back!
      const clappedFrac = Math.max(0, Math.min(1, orderFrac));
      const triggerAt = 0.02 + 0.76 * (1 - Math.pow(1 - clappedFrac, 2.2));
      const popDur = 0.085 - clappedFrac * 0.050; // Deliberate slow mechanical pop at tail tip -> crisp snap up the back!
      const u = Math.max(0, Math.min(1, (beamRatio - triggerAt) / popDur));
      const smooth = u * u * (3 - 2 * u);
      const clickBounce = u > 0.65 && u < 1.0 ? Math.sin(((u - 0.65) / 0.35) * Math.PI) * 0.14 : 0;
      const ext = Math.min(1.12, smooth + clickBounce);
      const glow = Math.min(1.0, smooth * 1.15);
      return { ext, glow };
    }
    return { ext: 0, glow: roarAmt * 0.22 };
  }

  // Compact, sharp 2023 Minus One jagged coral dorsal plate with hydraulic piston shaft base
  function drawMinusOneFin(renderer, x, y, z, nx, ny, nz, yaw, pitch, roll, size, ext, glow) {
    const extDist = ext * size * 0.56;
    const px = x + nx * extDist;
    const py = y + ny * extDist;
    const pz = z + nz * extDist;

    const isLit = glow > 0.06;
    const r = isLit ? 0.16 + glow * 0.24 : 0.24;
    const g = isLit ? 0.44 + glow * 0.50 : 0.26;
    const b = isLit ? 0.62 + glow * 0.38 : 0.27;
    const em = glow > 0.05 ? Math.min(1, glow * 1.08) : 0;

    // Visible glowing hydraulic bony piston root stem when extruded outward!
    if (ext > 0.06 && size > 8) {
      const mx = (x + px) * 0.5;
      const my = (y + py) * 0.5;
      const mz = (z + pz) * 0.5;
      const stemLen = Math.max(3, extDist * 1.25);
      const sYaw = Math.atan2(nx, nz);
      const sPitch = Math.atan2(Math.hypot(nx, nz), ny);
      renderer.pushCylinder(
        mx, my, mz, sYaw, sPitch, 0,
        size * 0.14, stemLen, size * 0.24,
        0.16 + glow * 0.35, 0.56 + glow * 0.40, 0.78 + glow * 0.22, 1, Math.min(1, glow * 0.95)
      );
    }

    // Compact jagged coral-shard outer fin
    renderer.pushTohoFin(px, py, pz, yaw, pitch, roll, size * 0.20, size * 1.04, size * 0.68, r, g, b, 1, em);

    // Blinding white-cyan Cherenkov inner crystal ridge
    if (glow > 0.12) {
      renderer.pushTohoFin(px + nx * 1.0, py + ny * 1.0 + 1.2, pz + nz * 1.0, yaw, pitch, roll,
        size * 0.10, size * 0.84, size * 0.42, 0.84, 0.98, 1.0, 1, 1.0);
    } else if (size > 16) {
      // Pale weathered bone-white jagged coral tips (classic 2023 silhouette)
      renderer.pushTohoFin(px, py + 1.2, pz, yaw, pitch, roll,
        size * 0.11, size * 0.90, size * 0.44, 0.40, 0.42, 0.41, 1, 0);
    }
  }

  function computeArmPose(kaiju, side, roarAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, breathIn, headLiftSnap = 0) {
    let lungeAmt = -side * stride * 0.22 * walkInt + sprintInt * 0.16 + breathIn * 0.04;
    let raiseAmt = roarAmt * 9.5 + Math.abs(stride) * 1.2 * walkInt + beamInhale * 6.8 + headLiftSnap * 7.8 + beamBrace * 4.8 + sprintInt * 1.6 + breathIn * 1.4;
    let swingYaw = side * (0.55 * roarAmt + beamInhale * 0.48 + headLiftSnap * 0.42 + beamBrace * 0.74 - sprintInt * 0.12 + breathIn * 0.04);
    if (beamInhale > 0 || beamBrace > 0 || headLiftSnap > 0) {
      lungeAmt += beamBrace * 0.62 - beamInhale * 0.38 - headLiftSnap * 0.42;
    }
    if (kaiju.clawTimer > 0 && kaiju.clawSide === side) {
      const dur = kaiju.clawDuration || 0.44;
      const progress = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / dur));
      const split = kaiju.def.abilities.melee?.windUpRatio ?? 0.36;
      if (progress < split) {
        const ease = Math.sin((progress / split) * Math.PI * 0.5);
        lungeAmt = -0.82 * ease;
        raiseAmt += 10.5 * ease;
        swingYaw += side * 0.48 * ease;
      } else {
        const t = (progress - split) / (1 - split);
        if (t < 0.28) {
          const k = t / 0.28;
          lungeAmt = -0.82 + 2.17 * k;
          raiseAmt += 10.5 - 15.5 * k;
          swingYaw += side * (0.48 - 1.05 * k);
        } else {
          const k = (t - 0.28) / 0.72;
          lungeAmt = 1.35 * (1 - k);
          raiseAmt += -5.0 * (1 - k);
          swingYaw += -side * 0.57 * (1 - k);
        }
      }
    } else if (roarAmt > 0) {
      lungeAmt = 0.25 * roarAmt;
    }
    return { lungeAmt, raiseAmt, swingYaw };
  }

  /**
   * Render a compact, jagged, severe blast wound / radiation laceration flush on a surface.
   * Local +Z is aligned along the outward surface normal (nx, ny, nz) so (slashLen, slashWid)
   * lie in the tangent plane rotated by `slashAngle`.
   */
  function drawWoundPatch(renderer, x, y, z, nx, ny, nz, slashLen, slashWid, slashAngle, scarAmt, rawWound, time, phase, unit = S, minor = false) {
    if (scarAmt <= 0.02) return;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    const ux = nx / nLen, uy = ny / nLen, uz = nz / nLen;
    const wYaw = Math.atan2(ux, uz);
    const wPitch = -Math.asin(Math.max(-0.98, Math.min(0.98, uy)));
    const localPulse = 0.5 + 0.5 * Math.sin(time * 7.8 + phase);
    const sScale = 0.44 + 0.56 * scarAmt;
    const depth = Math.min(slashLen, slashWid) * 0.52 + 0.28 * unit;

    // Tangent basis around normal for off-center jagged satellite tears & blistered chunks
    const refX = Math.abs(uy) < 0.9 ? 0 : 1;
    const refY = Math.abs(uy) < 0.9 ? 1 : 0;
    let tx = refY * uz - 0 * uy;
    let ty = 0 * ux - refX * uz;
    let tz = refX * uy - refY * ux;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen; ty /= tLen; tz /= tLen;
    const bx = uy * tz - uz * ty;
    const by = uz * tx - ux * tz;
    const bz = ux * ty - uy * tx;

    // 1. Scorched soot-black & ash-charred outer blast crater (SKIN shader adds cracked osteoderm texture)
    renderer.pushSphere(
      x, y, z,
      slashLen * 1.12 * sScale, slashWid * 1.24 * sScale, depth * sScale,
      0.032, 0.028, 0.028, 1, SKIN, wYaw, wPitch, slashAngle
    );
    // Blistered ash-brown / necrotic scorched halo rim so the wound breaks sharply out of the dark hide
    renderer.pushSphere(
      x + ux * (0.08 * unit), y + uy * (0.08 * unit), z + uz * (0.08 * unit),
      slashLen * 0.94 * sScale, slashWid * 1.02 * sScale, depth * 0.90 * sScale,
      0.19 + rawWound * 0.14, 0.08 + rawWound * 0.02, 0.07, 1, SKIN, wYaw, wPitch, slashAngle + 0.48
    );

    // 2. Torn dermal lip / mangled crimson-magenta flesh bed
    const ridgeR = 0.52 + rawWound * 0.28;
    const ridgeG = 0.12 - rawWound * 0.06;
    const ridgeB = 0.11 - rawWound * 0.07;
    const rOff = 0.20 * unit;
    renderer.pushSphere(
      x + ux * rOff, y + uy * rOff, z + uz * rOff,
      slashLen * 0.80 * sScale, slashWid * 0.78 * sScale, depth * 0.78 * sScale,
      ridgeR, ridgeG, ridgeB, 1, rawWound * 0.24, wYaw, wPitch, slashAngle - 0.14
    );

    // 3. Exposed deep arterial muscle + branching molten radiation-burn fissures
    if (rawWound > 0.04) {
      const rScale = 0.36 + 0.64 * rawWound;
      const fOff = 0.34 * unit;
      renderer.pushSphere(
        x + ux * fOff, y + uy * fOff, z + uz * fOff,
        slashLen * 0.70 * rScale, slashWid * 0.52 * rScale, depth * 0.66 * rScale,
        0.72, 0.035, 0.03, 1, 0.28 + rawWound * 0.34, wYaw, wPitch, slashAngle + 0.10
      );

      if (rawWound > 0.10) {
        const cOff = 0.46 * unit;
        const cEm = rawWound * (0.76 + localPulse * 0.24);
        // Primary smoldering molten fissure
        renderer.pushSphere(
          x + ux * cOff, y + uy * cOff, z + uz * cOff,
          slashLen * 0.58 * rScale, slashWid * 0.24 * rScale, depth * 0.54 * rScale,
          1.0, 0.24 + localPulse * 0.28, 0.03, 1, cEm, wYaw, wPitch, slashAngle - 0.06
        );

        if (!minor) {
          // Cross-crack branching fissure + jagged satellite blister pockmark for brutal, irregular severity
          const jx = x + (tx * 0.34 + bx * 0.24) * slashLen * 0.5;
          const jy = y + (ty * 0.34 + by * 0.24) * slashLen * 0.5;
          const jz = z + (tz * 0.34 + bz * 0.24) * slashLen * 0.5;
          renderer.pushSphere(
            jx + ux * (0.28 * unit), jy + uy * (0.28 * unit), jz + uz * (0.28 * unit),
            slashLen * 0.46 * rScale, slashWid * 0.28 * rScale, depth * 0.52 * rScale,
            0.88, 0.12, 0.04, 1, cEm * 0.72, wYaw, wPitch, slashAngle + 0.88
          );
          const px2 = x - (tx * 0.42 - bx * 0.36) * slashLen * 0.52;
          const py2 = y - (ty * 0.42 - by * 0.36) * slashLen * 0.52;
          const pz2 = z - (tz * 0.42 - bz * 0.36) * slashLen * 0.52;
          renderer.pushSphere(
            px2 + ux * (0.14 * unit), py2 + uy * (0.14 * unit), pz2 + uz * (0.14 * unit),
            slashWid * 0.62 * sScale, slashWid * 0.54 * sScale, depth * 0.64 * sScale,
            0.04, 0.03, 0.03, 1, SKIN, wYaw, wPitch, slashAngle
          );
          renderer.pushSphere(
            px2 + ux * (0.26 * unit), py2 + uy * (0.26 * unit), pz2 + uz * (0.26 * unit),
            slashWid * 0.34 * rScale, slashWid * 0.28 * rScale, depth * 0.48 * rScale,
            0.96, 0.22 + localPulse * 0.20, 0.04, 1, cEm * 0.82, wYaw, wPitch, slashAngle
          );
        }
      }
    }
  }

  function drawArm(renderer, shoulderX, shoulderY, shoulderZ, bodyYaw, side, pose, scarAmt, rawWound, time, hideR, hideG, hideB) {
    const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
    const rightX = cosY, rightZ = -sinY;
    const { lungeAmt, raiseAmt, swingYaw } = pose;

    renderer.pushSphere(shoulderX, shoulderY, shoulderZ, 9.6 * S, 9.8 * S, 10.2 * S, hideR, hideG, hideB, 1, SKIN, bodyYaw);

    const armDirYaw = bodyYaw + swingYaw;
    const aSin = Math.sin(armDirYaw), aCos = Math.cos(armDirYaw);
    const aRightX = aCos, aRightZ = -aSin;

    const elbowX = shoulderX + rightX * (side * 1.6 * S) + aSin * ((3.8 + lungeAmt * 5.2) * S);
    const elbowY = shoulderY - (5.8 - raiseAmt * 0.50) * S;
    const elbowZ = shoulderZ + rightZ * (side * 1.6 * S) + aCos * ((3.8 + lungeAmt * 5.2) * S);
    const bicepX = (shoulderX + elbowX) * 0.5;
    const bicepY = (shoulderY + elbowY) * 0.5;
    const bicepZ = (shoulderZ + elbowZ) * 0.5;
    renderer.pushSphere(bicepX, bicepY, bicepZ,
      8.0 * S, 9.8 * S, 8.8 * S, hideR, hideG, hideB, 1, SKIN, armDirYaw);

    const handX = elbowX - aRightX * (side * 1.1 * S) + aSin * ((7.4 + lungeAmt * 11.4) * S);
    const handY = elbowY - (1.0 - raiseAmt * 0.45) * S;
    const handZ = elbowZ - aRightZ * (side * 1.1 * S) + aCos * ((7.4 + lungeAmt * 11.4) * S);
    const forearmYaw = armDirYaw - side * 0.16;
    const foreX = (elbowX + handX) * 0.5;
    const foreY = (elbowY + handY) * 0.5;
    const foreZ = (elbowZ + handZ) * 0.5;

    renderer.pushSphere(elbowX, elbowY, elbowZ, 7.4 * S, 7.4 * S, 7.6 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, forearmYaw);
    renderer.pushSphere(foreX, foreY, foreZ,
      6.8 * S, 6.6 * S, 10.8 * S, hideR, hideG, hideB, 1, SKIN, forearmYaw);
    renderer.pushSphere(handX, handY, handZ, 5.8 * S, 5.2 * S, 6.4 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, forearmYaw);

    if (scarAmt > 0.02) {
      const shNX = rightX * side * 0.72 + aSin * 0.68, shNY = 0.16, shNZ = rightZ * side * 0.72 + aCos * 0.68;
      drawWoundPatch(
        renderer,
        shoulderX + shNX * (4.7 * S), shoulderY + shNY * (4.7 * S), shoulderZ + shNZ * (4.7 * S),
        shNX, shNY, shNZ,
        (side > 0 ? 4.0 : 3.1) * S, (side > 0 ? 1.65 : 1.35) * S, side * 0.48,
        scarAmt, rawWound, time, side * 1.7 + 0.4, S, side < 0
      );
      const biNX = aRightX * side * 0.85 + aSin * 0.52, biNZ = aRightZ * side * 0.85 + aCos * 0.52;
      drawWoundPatch(
        renderer,
        bicepX + biNX * (4.0 * S), bicepY + 0.3 * SY, bicepZ + biNZ * (4.0 * S),
        biNX, 0.1, biNZ,
        (side > 0 ? 3.5 : 2.8) * S, 1.35 * S, -side * 0.62,
        scarAmt, rawWound, time, side * 2.5 + 1.1, S, side < 0
      );
      const foNX = aRightX * side * 0.74, foNY = 0.67, foNZ = aRightZ * side * 0.74;
      drawWoundPatch(
        renderer,
        foreX + foNX * (3.2 * S) + aSin * (0.8 * S), foreY + foNY * (3.2 * S), foreZ + foNZ * (3.2 * S) + aCos * (0.8 * S),
        foNX, foNY, foNZ,
        (side > 0 ? 3.2 : 2.6) * S, 1.2 * S, side * 0.35,
        scarAmt, rawWound, time, side * 3.1 + 2.2, S, true
      );
      if (side > 0) {
        drawWoundPatch(
          renderer,
          elbowX + aRightX * (3.4 * S) - aSin * (0.9 * S), elbowY + 0.6 * SY, elbowZ + aRightZ * (3.4 * S) - aCos * (0.9 * S),
          aRightX * 0.9, 0.25, aRightZ * 0.9,
          2.9 * S, 1.3 * S, 0.85,
          scarAmt, rawWound, time, 4.3, S, true
        );
      }
    }

    const fSin = Math.sin(forearmYaw), fCos = Math.cos(forearmYaw);
    const fRightX = fCos, fRightZ = -fSin;
    for (let c = -1.5; c <= 1.5; c += 1) {
      const spreadYaw = forearmYaw + c * 0.14;
      const kx = handX + fSin * (2.4 * S) + fRightX * (c * 1.44 * S);
      const kz = handZ + fCos * (2.4 * S) + fRightZ * (c * 1.44 * S);
      renderer.pushSphere(kx, handY - 0.25 * S, kz, 1.95 * S, 1.85 * S, 2.4 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, spreadYaw);
      renderer.pushClaw(kx + fSin * (0.8 * S), handY - 0.25 * SY, kz + fCos * (0.8 * S),
        spreadYaw, 1.72, 0, 1.08 * S, 3.0 * S, 1.08 * S, 0.72, 0.73, 0.67, 1, 0);
    }
  }

  function drawHeavyLeg(renderer, kaiju, side, legStride, swingFrac, hipShiftX, hipShiftZ, hipDropY, walkYaw, scarAmt, rawWound, time, hideR, hideG, hideB, beamStance = 0) {
    const sinY = Math.sin(walkYaw), cosY = Math.cos(walkYaw);
    const rightX = cosY, rightZ = -sinY;
    const baseY = kaiju.y;

    const swingArc = Math.sin(swingFrac * Math.PI * 0.5);
    const liftY = swingFrac * 6.4 * S;
    const toePitch = -swingArc * 0.18;
    const braceStagger = beamStance * (side === -1 ? 3.4 : -4.2);
    const thighPitch = -legStride * 0.24 + beamStance * (side === -1 ? -0.18 : 0.24);
    const outYaw = walkYaw + side * (0.09 + beamStance * 0.18);

    // Massive 2023 Minus One thunder-thighs and heavy lower-gravity pillar stance (widens & plants aggressively during Heat Ray!)
    const hipX = kaiju.x + hipShiftX * 0.85 + rightX * (side * (12.2 + beamStance * 2.2) * S) - sinY * (1.2 * S);
    const hipZ = kaiju.z + hipShiftZ * 0.85 + rightZ * (side * (12.2 + beamStance * 2.2) * S) - cosY * (1.2 * S);

    const thighX = hipX + sinY * ((legStride * 4.2 + swingArc * 0.7 + 0.8 + braceStagger * 0.45) * S) + rightX * (side * beamStance * 2.2 * S);
    const thighY = baseY + 21.8 * SY + hipDropY * 0.78 + liftY * 0.30;
    const thighZ = hipZ + cosY * ((legStride * 4.2 + swingArc * 0.7 + 0.8 + braceStagger * 0.45) * S) + rightZ * (side * beamStance * 2.2 * S);
    renderer.pushHiSphere(thighX, thighY, thighZ, 16.0 * S, 25.8 * SY, 22.2 * S, hideR, hideG, hideB, 1, SKIN, outYaw, thighPitch, 0);

    const kneeX = hipX + sinY * ((legStride * 7.0 + swingArc * 2.1 + 3.8 + braceStagger * 0.75 + beamStance * 2.4) * S) + rightX * (side * beamStance * 3.4 * S);
    const kneeY = baseY + (13.4 - beamStance * 1.6) * SY + hipDropY * 0.42 + liftY * 0.82;
    const kneeZ = hipZ + cosY * ((legStride * 7.0 + swingArc * 2.1 + 3.8 + braceStagger * 0.75 + beamStance * 2.4) * S) + rightZ * (side * beamStance * 3.4 * S);
    renderer.pushHiSphere(kneeX, kneeY, kneeZ, 13.0 * S, 15.2 * SY, 15.8 * S, hideR, hideG, hideB, 1, SKIN, outYaw);

    const calfX = hipX + sinY * ((legStride * 7.0 - swingArc * 0.8 + 3.2 + braceStagger * 0.90) * S) + rightX * (side * beamStance * 4.0 * S);
    const calfY = baseY + 6.4 * SY + liftY * 0.90;
    const calfZ = hipZ + cosY * ((legStride * 7.0 - swingArc * 0.8 + 3.2 + braceStagger * 0.90) * S) + rightZ * (side * beamStance * 4.0 * S);
    renderer.pushHiSphere(calfX, calfY, calfZ, 12.8 * S, 15.2 * SY, 15.6 * S, hideR, hideG, hideB, 1, SKIN, outYaw, toePitch * 0.4, 0);

    if (scarAmt > 0.02) {
      const oSin = Math.sin(outYaw), oCos = Math.cos(outYaw);
      const oRightX = oCos, oRightZ = -oSin;
      // Front-outer thigh slash
      drawWoundPatch(
        renderer,
        thighX + oRightX * (side * 4.6 * S) + oSin * (8.6 * S), thighY + 1.2 * SY, thighZ + oRightZ * (side * 4.6 * S) + oCos * (8.6 * S),
        oRightX * side * 0.56 + oSin * 0.82, 0.08, oRightZ * side * 0.56 + oCos * 0.82,
        (side > 0 ? 4.4 : 3.4) * S, 1.55 * S, -side * 0.55,
        scarAmt, rawWound, time, side * 1.4 + 0.8, S, false
      );
      // Outer upper-thigh blast crater
      drawWoundPatch(
        renderer,
        thighX + oRightX * (side * 7.4 * S) + oSin * (1.4 * S), thighY + 3.8 * SY, thighZ + oRightZ * (side * 7.4 * S) + oCos * (1.4 * S),
        oRightX * side * 0.94 + oSin * 0.18, 0.22, oRightZ * side * 0.94 + oCos * 0.18,
        (side > 0 ? 3.8 : 3.0) * S, 1.65 * S, side * 0.42,
        scarAmt, rawWound, time, side * 2.1 + 1.9, S, side < 0
      );
      if (side > 0) {
        // Lower-outer right thigh burn + rear-thigh scar
        drawWoundPatch(
          renderer,
          thighX + oRightX * (6.2 * S) + oSin * (5.6 * S), thighY - 4.4 * SY, thighZ + oRightZ * (6.2 * S) + oCos * (5.6 * S),
          oRightX * 0.78 + oSin * 0.58, -0.22, oRightZ * 0.78 + oCos * 0.58,
          3.4 * S, 1.4 * S, 0.72,
          scarAmt, rawWound, time, 3.6, S, true
        );
        drawWoundPatch(
          renderer,
          kneeX + oRightX * (4.0 * S) + oSin * (6.2 * S), kneeY + 0.4 * SY, kneeZ + oRightZ * (4.0 * S) + oCos * (6.2 * S),
          oRightX * 0.58 + oSin * 0.81, 0.05, oRightZ * 0.58 + oCos * 0.81,
          3.2 * S, 1.25 * S, -0.45,
          scarAmt, rawWound, time, 4.9, S, true
        );
      }
      // Outer calf burn
      drawWoundPatch(
        renderer,
        calfX + oRightX * (side * 5.8 * S) + oSin * (2.2 * S), calfY - 0.6 * SY, calfZ + oRightZ * (side * 5.8 * S) + oCos * (2.2 * S),
        oRightX * side * 0.92 + oSin * 0.36, -0.08, oRightZ * side * 0.92 + oCos * 0.36,
        (side > 0 ? 3.2 : 2.6) * S, 1.25 * S, side * 0.58,
        scarAmt, rawWound, time, side * 2.8 + 4.1, S, true
      );
    }

    const fSideShift = side * beamStance * 4.2 * S;
    const fStagger = braceStagger * S;
    const footX = hipX + sinY * ((legStride * 7.6 - swingArc * 0.5 + 4.4) * S + fStagger) + rightX * fSideShift;
    const footY = baseY + 2.5 * SY + liftY;
    const footZ = hipZ + cosY * ((legStride * 7.6 - swingArc * 0.5 + 4.4) * S + fStagger) + rightZ * fSideShift;
    const fSin = Math.sin(outYaw), fCos = Math.cos(outYaw);
    const fRightX = fCos, fRightZ = -fSin;
    renderer.pushSphere(footX, footY, footZ, 13.4 * S, 9.0 * SY, 17.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, toePitch, 0);
    renderer.pushSphere(footX + fSin * (3.6 * S), baseY + 1.75 * SY + liftY * 0.94, footZ + fCos * (3.6 * S),
      12.8 * S, 7.5 * SY, 12.2 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, outYaw, toePitch, 0);

    for (let toe = -1.5; toe <= 1.5; toe += 1) {
      const toeYaw = outYaw + toe * 0.21;
      const tSin = Math.sin(toeYaw), tCos = Math.cos(toeYaw);
      const tx = footX + fSin * (6.4 * S) + fRightX * (toe * 2.75 * S);
      const tz = footZ + fCos * (6.4 * S) + fRightZ * (toe * 2.75 * S);
      const toeLift = liftY * 0.88 - swingArc * 1.1 * S;
      renderer.pushSphere(tx, baseY + 1.4 * SY + toeLift, tz, 4.2 * S, 4.2 * SY, 6.8 * S, DARK_R, DARK_G, DARK_B, 1, SKIN, toeYaw, toePitch, 0);
      renderer.pushClaw(tx + tSin * (2.8 * S), baseY + 1.4 * SY + toeLift, tz + tCos * (2.8 * S),
        toeYaw, 1.54 + toePitch, 0, 1.85 * S, 4.3 * S, 1.85 * S, 0.74, 0.74, 0.68, 1, 0);
    }
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'minusone',
    name: 'Godzilla Minus One',
    title: '2023 Nuclear Nightmare',
    description: 'Scarred 2023 colossus with hydraulic piston dorsal plates and a deep vacuum-inhale windup that fires a blinding Cherenkov Heat Ray, detonating in a massive nuclear mushroom explosion on impact.',
    capabilities: {
      canFly: false,
      maxAltitude: 0,
      ascendSpeed: 0,
      flySpeedMultiplier: 1
    },
    stats: {
      speed: 58,
      sprintSpeedMultiplier: 1.72,
      sprintCadenceMultiplier: 1.52,
      sprintStompDpsMultiplier: 3.5,
      ramImpactDamage: 200,
      ramImpactCooldown: 0.34,
      ramShake: 7.2,
      walkCadence: Math.PI,
      radius: 60,
      height: 150,
      mouthHeight: 112,
      sweepHeight: 35,
      meleeHeight: 78,
      maxEnergy: 200,
      energyRegen: 15,
      stompDps: 120,
      footstepShake: 4.4,
      footstepShakeDuration: 0.25,
      tailSegments: 16,
      tailSegmentLength: 15.8,
      tailBaseY: 35.5,
      cameraDistanceY: 455,
      cameraDistanceZ: 405,
      cameraTargetY: 56
    },
    theme: {
      primaryColor: '#1f2937',
      accentColor: '#38e8ff'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'minusOne',
        nuclearImpact: true,
        impactExplosionRadius: 310,
        impactExplosionDamage: 460,
        key: 'B',
        id: 'minus-one-heat-ray',
        name: 'Nuclear Heat Ray',
        description: 'Extend jagged dorsal plates like hydraulic pistons while inhaling violently, then unleash a blinding Heat Ray that detonates in a colossal nuclear explosion at the point of impact.',
        cooldown: 1.6,
        energyCost: 18,
        energyDrain: 18,
        chargeDuration: 3.45,
        fireDuration: 2.35,
        range: 960,
        beamRadius: 24,
        dps: 440,
        coreRgb: [0.95, 0.99, 1.0],
        glowRgb: [0.16, 0.84, 1.0]
      },
      sweep: {
        kind: 'sweep',
        spinSweep: true,
        key: 'T',
        id: 'tail-swipe-2023',
        name: 'Crushing Tail Whip',
        description: 'Pivot low and whip the massive spiked tail 360° to demolish surrounding city blocks.',
        cooldown: 2.0,
        energyCost: 18,
        animDuration: 1.42,
        arcRadians: Math.PI * 1.48,
        range: 278,
        verticalReach: 112,
        damage: 180,
        shake: 12.0,
        glowRgb: [0.28, 0.88, 1.0]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'claw-rend-2023',
        name: 'Savage Claw Rend',
        description: 'Alternate heavy predator claw slams that rip straight through structures ahead.',
        cooldown: 0.75,
        energyCost: 10,
        animDuration: 0.44,
        windUpRatio: 0.36,
        arcRadians: 1.42,
        range: 200,
        verticalReach: 118,
        damage: 175,
        lungeSpeed: 98,
        clawMarks: 3,
        shake: 7.0,
        glowRgb: [0.35, 0.86, 1.0]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'minus-one-roar',
        name: 'Apocalyptic Roar',
        description: 'Throw back the scarred jaws and let loose a deafening 2023 Minus One roar.',
        cooldown: 2.8,
        energyCost: 0,
        animDuration: 2.25,
        shake: 5.8
      }
    },

    render3D(renderer, kaiju, time) {
      // Self-blast burns, raw wounds & regenerating keloid scars (heals slowly via G-cells!)
      const dmg = Math.max(0, Math.min(1, kaiju.blastDamage || 0));
      const rawWound = Math.max(0, Math.min(1, (dmg - 0.16) / 0.84));
      const scarAmt = Math.min(1, dmg * 1.38);
      const scMul = 1 - scarAmt * 0.24;
      const bHR = HIDE_R * scMul, bHG = HIDE_G * scMul, bHB = HIDE_B * scMul;

      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const fireElapsed = (beamFiring && kaiju.activeBeam)
        ? Math.max(0, kaiju.activeBeam.elapsed - kaiju.activeBeam.chargeDuration)
        : -1;
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const isCharging = beamRatio > 0.005 && !beamFiring && !beamRecovering;

      // Deep vacuum inhale (0..0.82) -> Head lifts & JAW SNAPS SHUT right before release (0.82..0.985) -> Violent aggressive breath lunge on fire!
      const inhalePeak = isCharging ? Math.sin(Math.min(1, beamRatio / 0.84) * Math.PI) : 0;
      const beamInhale = isCharging ? Math.min(1, inhalePeak * 1.15) : 0;
      // Head lifts high & neck arches right before release (ramps up 0.72..0.90, holds coiled through 0.98, snaps down on fire)
      const liftBuild = isCharging
        ? (beamRatio > 0.70 ? Math.min(1, (beamRatio - 0.70) / 0.16) : 0)
        : 0;
      const headLiftSnap = isCharging
        ? liftBuild * (beamRatio > 0.975 ? Math.max(0, (1 - beamRatio) / 0.025) : 1)
        : 0;
      // Lower jaw snaps sharply shut around 0.82..0.89 and holds tight until 0.985 right before Heat Ray detonation!
      const jawSnapShut = isCharging
        ? (beamRatio > 0.82
          ? Math.min(1, (beamRatio - 0.82) / 0.055) * (beamRatio > 0.985 ? Math.max(0, (1 - beamRatio) / 0.015) : 1)
          : 0)
        : 0;
      const beamBraceRaw = beamFiring
        ? 1.0
        : beamRecovering
          ? beamRatio
          : (beamRatio > 0.96 ? Math.min(1, (beamRatio - 0.96) / 0.04) : 0);
      const beamBrace = beamBraceRaw * beamBraceRaw * (3 - 2 * beamBraceRaw);
      const mouthCharge = beamFiring
        ? 1.0
        : beamRecovering
          ? Math.max(0, (beamRatio - 0.12) / 0.88)
          : (beamRatio > 0.36 ? Math.min(1, (beamRatio - 0.36) / 0.50) : 0);

      const walkInt = kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0);
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;
      const sprintInt = kaiju.sprintIntensity || 0;

      const spinYaw = kaiju.tailSpinActive ? (kaiju.tailSpinOffset || 0) : 0;
      const spinProg = (kaiju.tailSpinActive && kaiju.tailWhipTimer > 0)
        ? 1 - kaiju.tailWhipTimer / (kaiju.tailWhipDuration || 1.42)
        : 0;
      const spinAmt = spinProg > 0 ? Math.sin(spinProg * Math.PI) : 0;

      const idleBlend = Math.max(0, 1 - walkInt * 1.35) * Math.max(0, 1 - beamBrace - beamInhale - headLiftSnap - roarAmt - spinAmt - (kaiju.clawTimer > 0 ? 0.85 : 0));
      const breathWave = Math.sin(time * 1.65) * 0.82 + Math.sin(time * 3.3 - 0.7) * 0.18;
      const breathIn = (breathWave * 0.5 + 0.5) * idleBlend;
      const chestInhale = breathIn + beamInhale * 2.1 + headLiftSnap * 1.4;
      const breathRise = chestInhale * 1.35 * SY;
      const chestExpand = 1 + chestInhale * 0.052;

      const fireTremor = beamFiring ? Math.sin(Math.max(0, fireElapsed) * 38) * 0.025 : 0;
      const beamLegStance = beamBrace * Math.max(0, 1 - walkInt * 0.75);
      const lateralSway = -stride * 4.4 * S * (1 - beamBrace * 0.65 - spinAmt * 0.65);
      const strikeSettle = Math.pow(Math.abs(rawStride), 1.6);
      const verticalHeave = (((1 - strikeSettle * 2.0) * 2.1 - 0.3) * walkInt - beamBrace * 6.4 - sprintInt * 1.6 - spinAmt * 2.6) * S;
      const walkRoll = stride * 0.056 * (1 - beamBrace * 0.5) - (kaiju.tailSide || 1) * spinAmt * 0.07;
      const walkPitch = strikeSettle * 0.042 * walkInt + sprintInt * 0.26 - beamInhale * 0.15 - headLiftSnap * 0.14 + beamBrace * 0.36 + fireTremor + spinAmt * 0.12 - breathIn * 0.025;
      const walkTwist = -stride * 0.085 * (1 - beamBrace * 0.6);

      const leftPose = computeArmPose(kaiju, -1, roarAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, breathIn, headLiftSnap);
      const rightPose = computeArmPose(kaiju, 1, roarAmt, stride, walkInt, beamInhale, beamBrace, sprintInt, breathIn, headLiftSnap);
      const activeArmLunge = kaiju.clawTimer > 0
        ? (kaiju.clawSide === -1 ? leftPose.lungeAmt : rightPose.lungeAmt) * (-kaiju.clawSide * 0.24)
        : 0;
      const visualYaw = kaiju.yaw + spinYaw;
      const bodyYaw = visualYaw + activeArmLunge + walkTwist;

      const kSin = Math.sin(visualYaw), kCos = Math.cos(visualYaw);
      const kRightX = kCos, kRightZ = -kSin;
      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 52 * S, 0.3, 52 * S, 0.03, 0.04, 0.06, 0.45, 0);

      // 1. Long muscular whip-like tail with hydraulic piston jagged dorsal fins extending sequentially from tip!
      const tailLen = kaiju.tail.length;
      const tailBaseY = kaiju.def.stats.tailBaseY ?? 39.5;
      for (let i = tailLen - 1; i >= 0; i--) {
        const seg = kaiju.tail[i];
        const prev = i === 0 ? { x: bodyX, y: baseY + tailBaseY, z: bodyZ } : kaiju.tail[i - 1];
        const t = i / tailLen;
        const r = 19.0 * S * (1 - t * 0.80);
        const segYaw = Math.atan2(prev.x - seg.x, prev.z - seg.z);
        const segLenZ = Math.max(r * 2.1, 21.0 * S);

        if (i < 5) {
          renderer.pushHiSphere(seg.x, seg.y, seg.z, r * 1.34, r * 1.28, segLenZ, bHR, bHG, bHB, 1, SKIN, segYaw);
        } else {
          renderer.pushSphere(seg.x, seg.y, seg.z, r * 1.34, r * 1.28, segLenZ, bHR, bHG, bHB, 1, SKIN, segYaw);
        }

        if (scarAmt > 0.02 && (i === 1 || i === 2 || i === 3 || i === 5 || i === 7 || i === 9)) {
          const sideSign = (i === 2 || i === 5 || i === 9) ? -1 : 1;
          const tRightX = Math.cos(segYaw), tRightZ = -Math.sin(segYaw);
          const yTilt = (i % 3 === 0) ? 0.52 : 0.24;
          const nX = tRightX * sideSign * 0.88, nY = yTilt, nZ = tRightZ * sideSign * 0.88;
          drawWoundPatch(
            renderer,
            seg.x + nX * (r * 0.62), seg.y + nY * (r * 0.58), seg.z + nZ * (r * 0.62),
            nX, nY, nZ,
            r * (i <= 3 ? 0.34 : 0.28), r * (i <= 3 ? 0.16 : 0.13), sideSign * (0.42 + (i % 3) * 0.28),
            scarAmt, rawWound, time, 5.2 + i * 1.3, r * 0.09, i >= 5
          );
          if (i <= 3) {
            // Secondary opposite-side shrapnel burn near tail base
            const oX = -tRightX * sideSign * 0.90, oY = 0.22, oZ = -tRightZ * sideSign * 0.90;
            drawWoundPatch(
              renderer,
              seg.x + oX * (r * 0.62), seg.y + oY * (r * 0.58), seg.z + oZ * (r * 0.62),
              oX, oY, oZ,
              r * 0.26, r * 0.13, -sideSign * 0.55,
              scarAmt, rawWound, time, 9.1 + i * 1.1, r * 0.09, true
            );
          }
        }

        const tailNorm = i / Math.max(1, tailLen - 1);
        const tailOrder = (1 - tailNorm) * 0.48;
        const ps = calcPistonState(tailOrder, beamRatio, beamFiring, fireElapsed, beamRecovering, roarAmt, time);
        const isTailTip = i === tailLen - 1;
        // Prominent slightly larger jagged spine at the very end of his tail so initial tail-tip ignition is unmistakable!
        const finSize = isTailTip
          ? 9.6 * S
          : (12.0 * S * (1 - tailNorm * 0.56));
        const tSin = Math.sin(segYaw), tCos = Math.cos(segYaw);
        drawMinusOneFin(
          renderer, seg.x, seg.y + r * (isTailTip ? 0.55 : 0.44), seg.z,
          -tSin * (isTailTip ? 0.36 : 0.28), isTailTip ? 0.93 : 0.96, -tCos * (isTailTip ? 0.36 : 0.28),
          segYaw, isTailTip ? -0.44 : -0.34, 0, finSize, ps.ext, ps.glow
        );
        if (isTailTip && ps.glow > 0.14 && renderer.pushGlowSphere) {
          renderer.pushGlowSphere(
            seg.x - tSin * (ps.ext * 3.5 * S), seg.y + (r * 0.55 + ps.ext * finSize * 0.58), seg.z - tCos * (ps.ext * 3.5 * S),
            finSize * 0.72 * ps.glow, finSize * 0.84 * ps.glow, finSize * 0.72 * ps.glow,
            0.16, 0.86, 1.0, 0.36 * ps.glow, 2.0
          );
        }
      }

      // 2. Massive Minus One Thunder-Thighs & Pillar Legs
      const leftSwingFrac = Math.pow(Math.max(0, swingVel), 0.78) * walkInt;
      const rightSwingFrac = Math.pow(Math.max(0, -swingVel), 0.78) * walkInt;
      drawHeavyLeg(renderer, kaiju, -1, stride, leftSwingFrac, kRightX * lateralSway, kRightZ * lateralSway, verticalHeave, visualYaw + walkTwist * 0.22, scarAmt, rawWound, time, bHR, bHG, bHB, beamLegStance);
      drawHeavyLeg(renderer, kaiju, 1, -stride, rightSwingFrac, kRightX * lateralSway, kRightZ * lateralSway, verticalHeave, visualYaw + walkTwist * 0.22, scarAmt, rawWound, time, bHR, bHG, bHB, beamLegStance);

      // 3. Heavy scarred charcoal-basalt torso (expands dramatically during inhale & lunges low on Heat Ray release!)
      renderer.pushHiSphere(bodyX - sinY * (2.0 * S), baseY + 21.8 * SY, bodyZ - cosY * (2.0 * S), 29.0 * S, 31.5 * SY, 33.8 * S, bHR, bHG, bHB, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.55);
      renderer.pushHiSphere(bodyX - sinY * (0.4 * S), baseY + 28.8 * SY + breathRise * 0.35, bodyZ - cosY * (0.4 * S), 28.8 * S * (1 + chestInhale * 0.025), 30.8 * SY, 32.2 * S * (1 + chestInhale * 0.032), bHR, bHG, bHB, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.80);
      renderer.pushHiSphere(bodyX + sinY * (1.8 * S), baseY + 35.8 * SY + breathRise * 0.72, bodyZ + cosY * (1.8 * S), 25.4 * S * chestExpand, 29.2 * SY * (1 + chestInhale * 0.02), 29.0 * S * chestExpand, bHR, bHG, bHB, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      renderer.pushHiSphere(bodyX + sinY * (4.8 * S) + rightX * (walkRoll * 14 * S), baseY + 44.8 * SY + breathRise, bodyZ + cosY * (4.8 * S) + rightZ * (walkRoll * 14 * S), 22.4 * S * chestExpand, 22.8 * SY * (1 + chestInhale * 0.025), 24.4 * S * chestExpand, bHR, bHG, bHB, 1, SKIN, bodyYaw, walkPitch, walkRoll * 1.15);

      const upperFwdShift = (beamBrace * 10.2 - beamInhale * 2.8 - headLiftSnap * 2.4 + sprintInt * 4.6 + breathIn * 0.45) * S;
      const upperOffX = rightX * (walkRoll * 15 * S) + sinY * upperFwdShift;
      const upperOffZ = rightZ * (walkRoll * 15 * S) + cosY * upperFwdShift;

      for (const side of SIDE_PAIR) {
        const rollY = side * walkRoll * 9 * SY + breathRise;
        renderer.pushSphere(
          bodyX + upperOffX + rightX * (side * (5.4 + chestInhale * 0.35) * S) + sinY * ((8.8 + chestInhale * 0.55) * S),
          baseY + 42.2 * SY + rollY,
          bodyZ + upperOffZ + rightZ * (side * (5.4 + chestInhale * 0.35) * S) + cosY * ((8.8 + chestInhale * 0.55) * S),
          11.4 * S * chestExpand, 10.4 * SY, 11.6 * S * chestExpand, bHR, bHG, bHB, 1, SKIN, bodyYaw, walkPitch, walkRoll
        );
        renderer.pushHiSphere(
          bodyX + upperOffX + rightX * (side * 6.5 * S) + sinY * (5.2 * S),
          baseY + 48.4 * SY + rollY,
          bodyZ + upperOffZ + rightZ * (side * 6.5 * S) + cosY * (5.2 * S),
          12.2 * S, 12.0 * SY, 13.6 * S, bHR, bHG, bHB, 1, SKIN, bodyYaw, walkPitch, walkRoll
        );
      }

      for (let s = 0; s < 6; s++) {
        const t = s / 5;
        const sy = baseY + (16.5 + t * 28.0) * SY + breathRise * t;
        const fwd = (13.8 - Math.abs(t * 5.2 - 1.9) * 1.1 + chestInhale * Math.sin(t * Math.PI * 0.85) * 1.15) * S;
        const sw = (16.6 - t * 6.2) * S * (1 + chestInhale * 0.032 * t);
        renderer.pushSphere(bodyX + upperOffX * t + sinY * fwd, sy, bodyZ + upperOffZ * t + cosY * fwd,
          sw, 5.6 * SY, 9.8 * S, SCUTE_R * scMul, SCUTE_G * scMul, SCUTE_B * scMul, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      // 2023 MINUS ONE WIDESPREAD BLAST LACERATIONS, CHARRED POCKMARKS & RADIATION FISSURES
      if (scarAmt > 0.02) {
        const torsoWounds = [
          // Upper chest, pectorals & clavicles (compact clustered lacerations)
          { r:  6.8, f: 14.2, y: 42.8, up: 0.9, nx:  0.42, ny:  0.14, nz:  0.90, l: 3.4, w: 1.35, a: -0.45, ph: 0.2, min: false },
          { r:  4.4, f: 15.0, y: 44.6, up: 0.9, nx:  0.28, ny:  0.18, nz:  0.94, l: 2.3, w: 1.05, a:  0.72, ph: 0.8, min: true },
          { r: -6.8, f: 14.3, y: 41.6, up: 0.9, nx: -0.44, ny:  0.10, nz:  0.89, l: 3.0, w: 1.25, a:  0.52, ph: 1.4, min: false },
          { r:  9.6, f: 10.6, y: 51.0, up: 1.0, nx:  0.60, ny:  0.42, nz:  0.68, l: 3.4, w: 1.45, a: -0.78, ph: 2.1, min: false },
          { r: -10.0, f: 9.2, y: 52.0, up: 1.0, nx: -0.62, ny:  0.44, nz:  0.65, l: 2.8, w: 1.20, a:  0.68, ph: 3.3, min: true },
          // Sternum & mid-ribcage gashes
          { r:  1.4, f: 16.4, y: 37.6, up: 0.7, nx:  0.12, ny:  0.04, nz:  0.99, l: 3.6, w: 1.30, a:  1.15, ph: 0.9, min: false },
          { r: -2.0, f: 16.2, y: 34.4, up: 0.6, nx: -0.14, ny:  0.02, nz:  0.99, l: 2.5, w: 1.05, a: -0.42, ph: 1.9, min: true },
          { r: 10.2, f: 11.0, y: 30.5, up: 0.4, nx:  0.68, ny:  0.06, nz:  0.73, l: 3.5, w: 1.35, a: -0.35, ph: 2.7, min: false },
          { r:  7.8, f: 13.4, y: 33.8, up: 0.6, nx:  0.50, ny:  0.08, nz:  0.86, l: 2.6, w: 1.10, a:  0.82, ph: 3.1, min: true },
          { r: -8.6, f: 12.8, y: 35.5, up: 0.6, nx: -0.58, ny:  0.10, nz:  0.81, l: 3.2, w: 1.25, a:  0.42, ph: 4.0, min: false },
          { r: -8.8, f: 12.5, y: 28.0, up: 0.3, nx: -0.58, ny: -0.04, nz:  0.81, l: 2.8, w: 1.15, a: -0.58, ph: 5.1, min: true },
          // Lateral flanks & rear hips
          { r: 14.2, f:  1.2, y: 31.0, up: 0.4, nx:  0.96, ny:  0.06, nz:  0.26, l: 3.4, w: 1.35, a:  0.74, ph: 1.8, min: false },
          { r: 13.4, f: -4.2, y: 27.6, up: 0.3, nx:  0.92, ny:  0.04, nz: -0.38, l: 2.6, w: 1.10, a: -0.52, ph: 2.4, min: true },
          { r: -13.2, f: 5.8, y: 29.2, up: 0.3, nx: -0.90, ny:  0.05, nz:  0.43, l: 3.2, w: 1.30, a: -0.48, ph: 3.7, min: false },
          { r: 12.8, f: -7.5, y: 23.0, up: 0.1, nx:  0.86, ny:  0.10, nz: -0.50, l: 3.2, w: 1.35, a:  0.38, ph: 4.6, min: false },
          { r: -12.4, f:-8.2, y: 25.5, up: 0.2, nx: -0.84, ny:  0.12, nz: -0.52, l: 2.9, w: 1.20, a: -0.62, ph: 0.5, min: true },
          // Lower abdomen & belly scutes
          { r:  6.8, f: 12.0, y: 22.0, up: 0.1, nx:  0.46, ny: -0.06, nz:  0.88, l: 3.3, w: 1.30, a: -0.66, ph: 2.9, min: false },
          { r: -3.8, f: 16.6, y: 23.5, up: 0.1, nx: -0.26, ny: -0.04, nz:  0.96, l: 3.0, w: 1.20, a:  0.28, ph: 5.6, min: true },
          { r:  1.8, f: 16.4, y: 27.2, up: 0.3, nx:  0.12, ny: -0.02, nz:  0.99, l: 2.4, w: 1.00, a: -0.85, ph: 6.4, min: true }
        ];
        for (let w = 0; w < torsoWounds.length; w++) {
          const tw = torsoWounds[w];
          const exp = tw.up > 0.5 ? chestExpand : 1 + chestInhale * 0.025;
          const wx = bodyX + upperOffX * tw.up + rightX * (tw.r * S * exp) + sinY * (tw.f * S * exp);
          const wy = baseY + tw.y * SY + breathRise * tw.up + (tw.r > 0 ? 1 : -1) * walkRoll * 6 * SY * tw.up;
          const wz = bodyZ + upperOffZ * tw.up + rightZ * (tw.r * S * exp) + cosY * (tw.f * S * exp);
          const wnx = rightX * tw.nx + sinY * tw.nz;
          const wny = tw.ny;
          const wnz = rightZ * tw.nx + cosY * tw.nz;
          drawWoundPatch(renderer, wx, wy, wz, wnx, wny, wnz, tw.l * S, tw.w * S, tw.a, scarAmt, rawWound, time, tw.ph, S, tw.min);
        }
      }

      // 4. Muscular scarred arms
      drawArm(renderer, bodyX + upperOffX - rightX * ((9.0 + chestInhale * 0.3) * S) + sinY * (6.2 * S), baseY + 42.4 * SY + breathRise - walkRoll * 11 * SY, bodyZ + upperOffZ - rightZ * ((9.0 + chestInhale * 0.3) * S) + cosY * (6.2 * S), bodyYaw, -1, leftPose, scarAmt, rawWound, time, bHR, bHG, bHB);
      drawArm(renderer, bodyX + upperOffX + rightX * ((9.0 + chestInhale * 0.3) * S) + sinY * (6.2 * S), baseY + 42.4 * SY + breathRise + walkRoll * 11 * SY, bodyZ + upperOffZ + rightZ * ((9.0 + chestInhale * 0.3) * S) + cosY * (6.2 * S), bodyYaw, 1, rightPose, scarAmt, rawWound, time, bHR, bHG, bHB);

      // 5. SIGNATURE 2023 MINUS ONE HYDRAULIC PISTON CORAL DORSAL PLATES (Compact jagged fins that pop out on charge & slam down all at once on fire!)
      const spineLayout = [
        { backZ: -15.2, yOff: 26.5, size: 17.5 },
        { backZ: -9.8,  yOff: 35.5, size: 23.5 },
        { backZ: -4.0,  yOff: 43.8, size: 27.5 },
        { backZ:  1.6,  yOff: 50.2, size: 21.0 },
        { backZ:  6.4,  yOff: 55.4, size: 14.5 },
        { backZ: 10.8,  yOff: 59.5, size: 9.8 }
      ];
      for (let idx = 0; idx < spineLayout.length; idx++) {
        const sp = spineLayout[idx];
        const spineT = idx / 5;
        const backOrder = 0.50 + spineT * 0.48;
        const ps = calcPistonState(backOrder, beamRatio, beamFiring, fireElapsed, beamRecovering, roarAmt, time);
        const px = bodyX + upperOffX * spineT + sinY * (sp.backZ * S);
        const pz = bodyZ + upperOffZ * spineT + cosY * (sp.backZ * S);
        const py = baseY + sp.yOff * SY + breathRise * (0.25 + 0.75 * spineT);

        // Outward back-normal direction along which each hydraulic spine extends
        const nOutX = -sinY * 0.78;
        const nOutY = 0.62;
        const nOutZ = -cosY * 0.78;

        drawMinusOneFin(renderer, px, py, pz, nOutX, nOutY, nOutZ, bodyYaw, -0.58 + walkPitch, walkRoll, sp.size * S, ps.ext, ps.glow);

        if (idx < 5) {
          const sideDist = (5.4 + (idx === 2 ? 1.6 : 0)) * S;
          drawMinusOneFin(
            renderer, px - rightX * sideDist, py - 2.4 * SY - walkRoll * 5 * SY, pz - rightZ * sideDist,
            nOutX * 0.85 - rightX * 0.45, nOutY, nOutZ * 0.85 - rightZ * 0.45,
            bodyYaw, -0.52 + walkPitch, 0.36 + walkRoll, sp.size * 0.66 * S, ps.ext * 0.92, ps.glow * 0.92
          );
          drawMinusOneFin(
            renderer, px + rightX * sideDist, py - 2.4 * SY + walkRoll * 5 * SY, pz + rightZ * sideDist,
            nOutX * 0.85 + rightX * 0.45, nOutY, nOutZ * 0.85 + rightZ * 0.45,
            bodyYaw, -0.52 + walkPitch, -0.36 + walkRoll, sp.size * 0.66 * S, ps.ext * 0.92, ps.glow * 0.92
          );
        }
        if (scarAmt > 0.02 && idx >= 1 && idx <= 3) {
          for (const side of SIDE_PAIR) {
            if (idx === 1 && side < 0) continue;
            const bx = px + rightX * (side * 8.4 * S) + sinY * (2.6 * S);
            const by = py - 3.8 * SY + side * walkRoll * 5 * SY;
            const bz = pz + rightZ * (side * 8.4 * S) + cosY * (2.6 * S);
            const bnx = rightX * side * 0.72 - sinY * 0.56;
            const bny = 0.40;
            const bnz = rightZ * side * 0.72 - cosY * 0.56;
            drawWoundPatch(
              renderer, bx, by, bz, bnx, bny, bnz,
              3.5 * S, 1.35 * S, side * 0.52,
              scarAmt, rawWound, time, 6.1 + idx * 1.3 + side, S, side < 0
            );
          }
        }
        // Electric Cherenkov glow bloom around dorsal pistons
        if (ps.glow > 0.35 && renderer.pushGlowSphere) {
          renderer.pushGlowSphere(
            px + nOutX * (ps.ext * sp.size * 0.62 * S),
            py + nOutY * (ps.ext * sp.size * 0.62 * S) + 3 * S,
            pz + nOutZ * (ps.ext * sp.size * 0.62 * S),
            sp.size * 0.56 * S * ps.glow, sp.size * 0.68 * S * ps.glow, sp.size * 0.56 * S * ps.glow,
            0.16, 0.84, 1.0, 0.28 * ps.glow, 2.0
          );
        }
      }

      // 6. Thick scarred predatory neck + scattered blast burns & lacerations
      for (let n = 0; n < 7; n++) {
        const t = n / 6;
        const neckReachFwd = (5.6 + t * (10.2 - roarAmt * 1.8 + beamBrace * 8.4 - beamInhale * 2.6 - headLiftSnap * 2.8 + sprintInt * 6.0 - breathIn * 0.35)) * S;
        const neckReachY = (46.2 + t * (13.8 + roarAmt * 3.0 - beamBrace * 6.2 + beamInhale * 2.8 + headLiftSnap * 4.8 - sprintInt * 4.8)) * SY + breathRise;
        const nx = bodyX + upperOffX * (0.4 + 0.6 * t) + sinY * neckReachFwd;
        const ny = baseY + neckReachY;
        const nz = bodyZ + upperOffZ * (0.4 + 0.6 * t) + cosY * neckReachFwd;
        const nr = (18.4 - t * 7.8) * S;
        const nh = (12.6 - t * 2.6) * SY;
        renderer.pushSphere(nx, ny, nz, nr, nh, nr * 1.12, bHR, bHG, bHB, 1, SKIN, bodyYaw);

        if (scarAmt > 0.02 && n >= 1 && n <= 5) {
          const nSide = n === 3 ? -1 : 1;
          const nFwd = n === 3 || n === 5 ? 0.78 : 0.42;
          const nLat = n === 5 ? 0.48 : 0.88;
          const ux = rightX * nSide * nLat + sinY * nFwd;
          const uz = rightZ * nSide * nLat + cosY * nFwd;
          const radX = nr * 0.49;
          const radZ = nr * 0.55;
          drawWoundPatch(
            renderer,
            nx + rightX * (nSide * nLat * radX) + sinY * (nFwd * radZ),
            ny + (n === 2 ? -1.0 : 0.6) * SY,
            nz + rightZ * (nSide * nLat * radX) + cosY * (nFwd * radZ),
            ux, 0.12, uz,
            (n % 2 === 0 ? 3.2 : 2.6) * S, 1.15 * S, nSide * 0.32,
            scarAmt, rawWound, time, 7.2 + n * 1.1, S, n === 3 || n === 5
          );
        }
      }

      // 7. Fierce 2023 Minus One Predator Head (sharper jaws, head-lifted jaw-snap clench right before firing, violent forward release!)
      const HS = S * 0.78;
      const idleLookYaw = Math.sin(time * 0.62) * 0.032 * idleBlend;
      const headYaw = visualYaw + activeArmLunge * 0.6 + walkTwist * 0.35 + idleLookYaw;
      const headPitch = -roarAmt * 0.36 - beamInhale * 0.28 - headLiftSnap * 0.36 + beamBrace * 0.14 + fireTremor * 1.5 + walkPitch * 0.25 + sprintInt * 0.14 - breathIn * 0.024;
      const headRoll = walkRoll * 0.35;
      const hSin = Math.sin(headYaw), hCos = Math.cos(headYaw);
      const hRightX = hCos, hRightZ = -hSin;
      const hpCos = Math.cos(headPitch), hpSin = Math.sin(headPitch);
      const hFwdX = hSin * hpCos, hFwdY = -hpSin, hFwdZ = hCos * hpCos;
      const hUpX = hSin * hpSin, hUpY = hpCos, hUpZ = hCos * hpSin;

      const headX = bodyX + upperOffX + sinY * ((17.8 - roarAmt * 2.2 + beamBrace * 8.8 - beamInhale * 2.6 - headLiftSnap * 3.2 + sprintInt * 6.4 - breathIn * 0.40) * S);
      const headY = baseY + (61.8 + roarAmt * 4.4 - beamBrace * 6.4 + beamInhale * 3.0 + headLiftSnap * 5.2 - sprintInt * 4.8) * SY + breathRise * 1.05;
      const headZ = bodyZ + upperOffZ + cosY * ((17.8 - roarAmt * 2.2 + beamBrace * 8.8 - beamInhale * 2.6 - headLiftSnap * 3.2 + sprintInt * 6.4 - breathIn * 0.40) * S);

      renderer.pushHiSphere(headX - hFwdX * (2.2 * HS) + hUpX * (0.3 * HS), headY - hFwdY * (2.2 * HS) + hUpY * (0.3 * HS), headZ - hFwdZ * (2.2 * HS) + hUpZ * (0.3 * HS),
        13.0 * HS, 8.4 * HS, 15.8 * HS, bHR, bHG, bHB, 1, SKIN, headYaw, headPitch, headRoll);
      renderer.pushSphere(headX + hFwdX * (0.2 * HS) + hUpX * (2.4 * HS), headY + hFwdY * (0.2 * HS) + hUpY * (2.4 * HS), headZ + hFwdZ * (0.2 * HS) + hUpZ * (2.4 * HS),
        10.8 * HS, 5.2 * HS, 11.2 * HS, bHR, bHG, bHB, 1, SKIN, headYaw, headPitch, headRoll);

      for (const side of SIDE_PAIR) {
        renderer.pushSphere(
          headX + hRightX * (side * 5.2 * HS) - hFwdX * (2.0 * HS) - hUpX * (1.2 * HS),
          headY - hFwdY * (2.0 * HS) - hUpY * (1.2 * HS),
          headZ + hRightZ * (side * 5.2 * HS) - hFwdZ * (2.0 * HS) - hUpZ * (1.2 * HS),
          7.0 * HS, 5.4 * HS, 11.6 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw - side * 0.16, headPitch, headRoll
        );
        renderer.pushTohoFin(
          headX + hRightX * (side * 6.0 * HS) - hFwdX * (4.0 * HS) + hUpX * (2.6 * HS),
          headY - hFwdY * (4.0 * HS) + hUpY * (2.6 * HS),
          headZ + hRightZ * (side * 6.0 * HS) - hFwdZ * (4.0 * HS) + hUpZ * (2.6 * HS),
          headYaw + side * 0.34, -0.68 + headPitch, side * 0.30 + headRoll,
          2.2 * HS, 6.2 * HS, 4.8 * HS, DARK_R, DARK_G, DARK_B, 1, 0
        );
      }

      // Fierce angular 2023 crocodilian snout
      const snoutX = headX + hFwdX * (8.8 * HS) - hUpX * (0.8 * HS);
      const snoutY = headY + hFwdY * (8.8 * HS) - hUpY * (0.8 * HS);
      const snoutZ = headZ + hFwdZ * (8.8 * HS) - hUpZ * (0.8 * HS);
      renderer.pushHiSphere(snoutX, snoutY, snoutZ, 8.6 * HS, 5.0 * HS, 13.0 * HS, bHR, bHG, bHB, 1, SKIN, headYaw, headPitch, headRoll);
      renderer.pushSphere(snoutX + hFwdX * (1.4 * HS) + hUpX * (1.5 * HS), snoutY + hFwdY * (1.4 * HS) + hUpY * (1.5 * HS), snoutZ + hFwdZ * (1.4 * HS) + hUpZ * (1.5 * HS),
        3.1 * HS, 2.9 * HS, 10.4 * HS, SCUTE_R * scMul, SCUTE_G * scMul, SCUTE_B * scMul, 1, SKIN, headYaw, headPitch, headRoll);
      for (const side of SIDE_PAIR) {
        renderer.pushSphere(snoutX + hRightX * (side * 3.3 * HS) - hUpX * (0.9 * HS), snoutY - hUpY * (0.9 * HS), snoutZ + hRightZ * (side * 3.3 * HS) - hUpZ * (0.9 * HS),
          3.2 * HS, 2.2 * HS, 11.2 * HS, bHR, bHG, bHB, 1, SKIN, headYaw - side * 0.10, headPitch, headRoll);
        renderer.pushSphere(snoutX + hFwdX * (5.4 * HS) + hRightX * (side * 1.75 * HS) + hUpX * (1.5 * HS), snoutY + hFwdY * (5.4 * HS) + hUpY * (1.5 * HS), snoutZ + hFwdZ * (5.4 * HS) + hRightZ * (side * 1.75 * HS) + hUpZ * (1.5 * HS),
          1.6 * HS, 1.15 * HS, 1.6 * HS, 0.04, 0.05, 0.05, 1, 0, headYaw, headPitch, headRoll);
      }

      // ICONIC 2023 MINUS ONE SCORCHED CHEEKS, BURNED BROW, MUZZLE & CRANIUM LACERATIONS
      if (scarAmt > 0.02) {
        const faceWounds = [
          // Right cheek, muzzle, brow & temple (signature blast-side scarring)
          { bx: snoutX, by: snoutY, bz: snoutZ, r:  4.4, f: -0.8, u: -0.2, nx:  0.96, nf:  0.22, nu: -0.10, l: 3.6, w: 1.35, a: -0.24, ph: 0.3, min: false },
          { bx: snoutX, by: snoutY, bz: snoutZ, r:  3.9, f:  3.4, u: -0.7, nx:  0.84, nf:  0.54, nu: -0.06, l: 2.9, w: 1.10, a:  0.38, ph: 1.5, min: false },
          { bx: snoutX, by: snoutY, bz: snoutZ, r:  1.8, f:  2.8, u:  2.1, nx:  0.42, nf:  0.18, nu:  0.89, l: 2.7, w: 1.05, a: -0.62, ph: 2.6, min: true },
          { bx: headX,  by: headY,  bz: headZ,  r:  4.4, f:  3.8, u:  2.8, nx:  0.76, nf:  0.24, nu:  0.60, l: 3.1, w: 1.15, a:  0.18, ph: 3.4, min: false },
          { bx: headX,  by: headY,  bz: headZ,  r:  5.9, f: -2.4, u:  1.1, nx:  0.94, nf: -0.24, nu:  0.24, l: 3.4, w: 1.30, a: -0.46, ph: 4.7, min: true },
          // Collateral left-side snout & temple lacerations
          { bx: snoutX, by: snoutY, bz: snoutZ, r: -4.4, f:  1.4, u: -0.4, nx: -0.94, nf:  0.32, nu: -0.08, l: 2.8, w: 1.05, a:  0.32, ph: 5.3, min: true },
          { bx: headX,  by: headY,  bz: headZ,  r: -5.2, f:  1.8, u:  2.2, nx: -0.82, nf:  0.16, nu:  0.55, l: 2.6, w: 1.00, a: -0.35, ph: 6.1, min: true }
        ];
        for (let fw = 0; fw < faceWounds.length; fw++) {
          const w = faceWounds[fw];
          const wx = w.bx + hRightX * (w.r * HS) + hFwdX * (w.f * HS) + hUpX * (w.u * HS);
          const wy = w.by + hFwdY * (w.f * HS) + hUpY * (w.u * HS);
          const wz = w.bz + hRightZ * (w.r * HS) + hFwdZ * (w.f * HS) + hUpZ * (w.u * HS);
          const wnx = hRightX * w.nx + hFwdX * w.nf + hUpX * w.nu;
          const wny = hFwdY * w.nf + hUpY * w.nu;
          const wnz = hRightZ * w.nx + hFwdZ * w.nf + hUpZ * w.nu;
          drawWoundPatch(renderer, wx, wy, wz, wnx, wny, wnz, w.l * HS, w.w * HS, w.a, scarAmt, rawWound, time, w.ph, HS, w.min);
        }
      }

      // Fierce sunken 2023 golden-amber eyes (flash blinding Cherenkov blue during Heat Ray!)
      const beamGlow = beamRatio > 0.005 ? mouthCharge : 0;
      const eyeR = beamGlow > 0.15 ? 0.35 : 0.92;
      const eyeG = beamGlow > 0.15 ? 0.92 : 0.62;
      const eyeB = beamGlow > 0.15 ? 1.0 : 0.10;
      const eyeEm = beamGlow > 0.15 ? 0.95 : 0.42;
      const browUp = (2.85 + roarAmt * 0.35) * HS;
      const eyeUp = (1.82 + roarAmt * 0.25) * HS;
      const rimUp = (0.92 + roarAmt * 0.20) * HS;
      for (const side of SIDE_PAIR) {
        renderer.pushSphere(headX + hFwdX * (5.9 * HS) + hRightX * (side * 3.25 * HS) + hUpX * browUp, headY + hFwdY * (5.9 * HS) + hUpY * browUp, headZ + hFwdZ * (5.9 * HS) + hRightZ * (side * 3.25 * HS) + hUpZ * browUp,
          3.7 * HS, 1.55 * HS, 5.4 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw - side * 0.20, 0.14 + headPitch, side * 0.38 + headRoll);
        renderer.pushSphere(headX + hFwdX * (6.1 * HS) + hRightX * (side * 3.4 * HS) + hUpX * rimUp, headY + hFwdY * (6.1 * HS) + hUpY * rimUp, headZ + hFwdZ * (6.1 * HS) + hRightZ * (side * 3.4 * HS) + hUpZ * rimUp,
          2.7 * HS, 0.95 * HS, 3.4 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw - side * 0.16, headPitch, headRoll);
        renderer.pushSphere(headX + hFwdX * (6.65 * HS) + hRightX * (side * 3.28 * HS) + hUpX * eyeUp, headY + hFwdY * (6.65 * HS) + hUpY * eyeUp, headZ + hFwdZ * (6.65 * HS) + hRightZ * (side * 3.28 * HS) + hUpZ * eyeUp,
          1.68 * HS, 1.02 * HS, 1.80 * HS, eyeR, eyeG, eyeB, 1, eyeEm, headYaw - side * 0.14, headPitch);
        renderer.pushSphere(headX + hFwdX * (7.38 * HS) + hRightX * (side * 3.26 * HS) + hUpX * eyeUp, headY + hFwdY * (7.38 * HS) + hUpY * eyeUp, headZ + hFwdZ * (7.38 * HS) + hRightZ * (side * 3.26 * HS) + hUpZ * eyeUp,
          0.56 * HS, 1.02 * HS, 0.74 * HS, 0.02, 0.03, 0.03, 1, 0, headYaw - side * 0.14, headPitch);
      }

      // 12 jagged uneven 2023 upper fangs
      for (let t = 0; t < 6; t++) {
        const fwd = (2.4 + t * 2.25) * HS;
        const wOff = (4.1 - t * 0.48) * HS;
        const fLen = (t % 2 === 0 ? 2.55 : 1.95) * HS;
        for (const side of SIDE_PAIR) {
          renderer.pushClaw(headX + hFwdX * fwd + hRightX * (side * wOff) + hUpX * (-2.85 * HS), headY + hFwdY * fwd + hUpY * (-2.85 * HS), headZ + hFwdZ * fwd + hRightZ * (side * wOff) + hUpZ * (-2.85 * HS),
            headYaw, Math.PI + headPitch, 0, 0.78 * HS, fLen, 0.78 * HS, 0.92, 0.91, 0.84, 1, 0);
        }
      }

      // Lower jaw inhales wide -> SNAPS SHUT tightly with head lifted right before firing -> rips wide open on Heat Ray release!
      const rawOpen = Math.max(0.38 + breathIn * 0.08, beamInhale * 1.24, mouthCharge * 1.15, roarAmt * 1.2, beamBrace * 1.32);
      const jawOpenAmt = rawOpen * (1 - jawSnapShut) + 0.05 * jawSnapShut;
      const jawDrop = jawOpenAmt * 6.4 * HS;
      const jawPitch = headPitch - 0.08 + jawOpenAmt * 0.46;
      const jawUp = -3.3 * HS - jawDrop * 0.56;
      const jawX = headX + hFwdX * (5.2 * HS) + hUpX * jawUp;
      const jawY = headY + hFwdY * (5.2 * HS) + hUpY * jawUp;
      const jawZ = headZ + hFwdZ * (5.2 * HS) + hUpZ * jawUp;
      renderer.pushSphere(jawX, jawY, jawZ, 8.0 * HS, 3.0 * HS, 15.8 * HS, bHR, bHG, bHB, 1, SKIN, headYaw, jawPitch, headRoll);
      renderer.pushSphere(jawX + hFwdX * (6.0 * HS) + hUpX * (0.28 * HS - jawOpenAmt * 0.55 * HS), jawY + hFwdY * (6.0 * HS) + hUpY * (0.28 * HS - jawOpenAmt * 0.55 * HS), jawZ + hFwdZ * (6.0 * HS) + hUpZ * (0.28 * HS - jawOpenAmt * 0.55 * HS),
        4.6 * HS, 2.3 * HS, 7.8 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw, jawPitch - 0.10, headRoll);

      // Right & left lower jaw blast lacerations (hinged with jaw pitch)
      if (scarAmt > 0.02) {
        const jP = Math.cos(jawPitch), jSp = Math.sin(jawPitch);
        const jFwdX = hSin * jP, jFwdY = -jSp, jFwdZ = hCos * jP;
        const jUpX = hSin * jSp, jUpY = jP, jUpZ = hCos * jSp;
        drawWoundPatch(
          renderer,
          jawX + hRightX * (3.7 * HS) + jFwdX * (2.2 * HS) - jUpX * (0.4 * HS),
          jawY + jFwdY * (2.2 * HS) - jUpY * (0.4 * HS),
          jawZ + hRightZ * (3.7 * HS) + jFwdZ * (2.2 * HS) - jUpZ * (0.4 * HS),
          hRightX * 0.94 - jUpX * 0.30, -jUpY * 0.30, hRightZ * 0.94 - jUpZ * 0.30,
          3.2 * HS, 1.05 * HS, -0.22,
          scarAmt, rawWound, time, 8.4, HS, false
        );
        drawWoundPatch(
          renderer,
          jawX - hRightX * (3.5 * HS) + jFwdX * (4.0 * HS) - jUpX * (0.3 * HS),
          jawY + jFwdY * (4.0 * HS) - jUpY * (0.3 * HS),
          jawZ - hRightZ * (3.5 * HS) + jFwdZ * (4.0 * HS) - jUpZ * (0.3 * HS),
          -hRightX * 0.92 + jFwdX * 0.32, jFwdY * 0.32, -hRightZ * 0.92 + jFwdZ * 0.32,
          2.4 * HS, 0.95 * HS, 0.35,
          scarAmt, rawWound, time, 9.2, HS, true
        );
      }

      // Blinding Cherenkov throat cavity glow during inhale & firing
      renderer.pushSphere(
        headX + hFwdX * (6.8 * HS) + hUpX * (jawUp + 1.0 * HS),
        headY + hFwdY * (6.8 * HS) + hUpY * (jawUp + 1.0 * HS),
        headZ + hFwdZ * (6.8 * HS) + hUpZ * (jawUp + 1.0 * HS),
        4.6 * HS, 1.6 * HS, 8.8 * HS,
        beamGlow > 0.04 ? 0.30 : 0.30, beamGlow > 0.04 ? 0.90 : 0.10, beamGlow > 0.04 ? 1.0 : 0.12,
        1, Math.min(1, beamGlow * 0.95), headYaw, jawPitch, headRoll
      );

      for (let t = 0; t < 5; t++) {
        const fwd = (3.0 + t * 2.25) * HS;
        const wOff = (3.7 - t * 0.44) * HS;
        const fangUp = jawUp + (1.06 + t * 0.15) * HS;
        for (const side of SIDE_PAIR) {
          renderer.pushClaw(headX + hFwdX * fwd + hRightX * (side * wOff) + hUpX * fangUp, headY + hFwdY * fwd + hUpY * fangUp, headZ + hFwdZ * fwd + hRightZ * (side * wOff) + hUpZ * fangUp,
            headYaw, jawPitch * 0.45, 0, 0.78 * HS, 2.35 * HS, 0.78 * HS, 0.92, 0.91, 0.84, 1, 0);
        }
      }

      const mouthFwd = 7.0 * HS;
      const mouthUp = -1.55 * HS - jawDrop * 0.25;
      const mouthX = headX + hFwdX * mouthFwd + hUpX * mouthUp;
      const mouthY = headY + hFwdY * mouthFwd + hUpY * mouthUp;
      const mouthZ = headZ + hFwdZ * mouthFwd + hUpZ * mouthUp;
      if (kaiju.mouthPos) {
        kaiju.mouthPos.x = mouthX;
        kaiju.mouthPos.y = mouthY;
        kaiju.mouthPos.z = mouthZ;
      }

      // Intense concentrated Cherenkov plasma core condensing inside jaws during inhale & firing
      if (beamGlow > 0.05) {
        renderer.pushSphere(
          mouthX - hFwdX * (1.0 * HS), mouthY - hFwdY * (1.0 * HS), mouthZ - hFwdZ * (1.0 * HS),
          (3.4 + beamGlow * 1.8) * HS, (2.2 + beamGlow * 1.2) * HS, (5.0 + beamGlow * 1.8) * HS,
          0.35, 0.95, 1.0, 0.95 * beamGlow, 1.0, headYaw, headPitch
        );
        if (renderer.pushGlowSphere) {
          renderer.pushGlowSphere(mouthX, mouthY, mouthZ, (6.5 + beamGlow * 5.0) * HS, (5.5 + beamGlow * 4.0) * HS, (6.5 + beamGlow * 5.0) * HS, 0.22, 0.88, 1.0, 0.45 * beamGlow, 2.0);
        }
      }
    }
  });
})();
