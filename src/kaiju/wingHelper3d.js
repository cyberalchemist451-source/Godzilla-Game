window.Kaiju3D = window.Kaiju3D || {};

/**
 * Shared articulated dragon/moth/pterosaur flapping wing renderer reusing
 * Ghidorah's rotational wingbeat kinematics and smooth `wingTri` membranes.
 */
window.Kaiju3D.Wings = (function () {
  function drawBone(renderer, ax, ay, az, bx, by, bz, radius, r, g, b, emissive = -1) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.2) return;
    renderer.pushCylinder(
      (ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5,
      Math.atan2(dx, dz), Math.atan2(Math.hypot(dx, dz), dy), 0,
      radius * 1.7, len, radius * 1.7, r, g, b, 1, emissive
    );
  }

  function drawMembrane(renderer, ax, ay, az, bx, by, bz, cx, cy, cz, thickness, r, g, b, emissive = -1) {
    if (typeof renderer.pushWingTri === 'function') {
      renderer.pushWingTri(ax, ay, az, bx, by, bz, cx, cy, cz, thickness, r, g, b, 1, emissive);
    }
  }

  /**
   * Draw a continuous seamless cylinder chain along `kaiju.tail`, anchored inside
   * the pelvis at `anchorY` and using `seg.y + heaveY` (never double-adding `kaiju.y`).
   */
  function drawTailChain(renderer, kaiju, opts) {
    const {
      anchorX, anchorY, anchorZ, heaveY = 0,
      baseR, tipR, r, g, b, emissive = -1,
      extraLiftFn = null, onSegment = null
    } = opts;
    const len = kaiju.tail.length;
    let px = anchorX, py = anchorY, pz = anchorZ;
    for (let i = 0; i < len; i++) {
      const t = i / Math.max(1, len - 1);
      const seg = kaiju.tail[i];
      const nx = seg.x;
      const ny = (extraLiftFn ? extraLiftFn(seg, i, t) : seg.y) + heaveY;
      const nz = seg.z;
      const rad = baseR + (tipR - baseR) * t;
      const dx = nx - px, dy = ny - py, dz = nz - pz;
      const segLen = Math.hypot(dx, dy, dz);
      const segYaw = Math.atan2(dx, dz);
      if (segLen > 0.05) {
        renderer.pushCylinder(
          (px + nx) * 0.5, (py + ny) * 0.5, (pz + nz) * 0.5,
          segYaw, Math.atan2(Math.hypot(dx, dz), dy), 0,
          rad * 2.0, segLen * 1.24, rad * 2.0, r, g, b, 1, emissive
        );
      }
      renderer.pushSphere(nx, ny, nz, rad * 1.92, rad * 1.88, rad * 1.92, r, g, b, 1, emissive, segYaw);
      if (onSegment) onSegment(nx, ny, nz, segYaw, rad, i, t, len);
      px = nx; py = ny; pz = nz;
    }
  }

  /**
   * Draw an articulated articulated bat/pterosaur wing (used by Rodan & Destoroyah)
   * matching King Ghidorah's rotational shoulder/elbow/wrist/fingertip wingbeat wave.
   */
  function drawDragonBatWing(renderer, opts) {
    const {
      shoulderX, shoulderY, shoulderZ,
      hipX, hipY, hipZ,
      bodyYaw, side,
      wingPhase, flyBlend, wingSweepYaw, wingRaise, time,
      S, SY,
      boneRgb, wingRgb,
      boneEmissive = -1, wingEmissive = -1,
      spanScaleMul = 1.0,
      phaseOffset = 0,
      drawClawCrest = true,
      clawRgb = [0.22, 0.20, 0.22]
    } = opts;

    const sinY = Math.sin(bodyYaw);
    const cosY = Math.cos(bodyYaw);
    const rightX = cosY;
    const rightZ = -sinY;

    const phase = wingPhase + phaseOffset;
    const stroke = flyBlend;
    const armBeat = Math.sin(phase);
    const wristBeat = Math.sin(phase - 0.52);
    const tipBeat = Math.sin(phase - 0.96);

    const foldAmt = stroke * Math.max(0, Math.cos(phase - 0.25));
    const thrustAmt = stroke * Math.max(0, -Math.cos(phase - 0.25));
    const spanScale = (1.0 - 0.16 * foldAmt + 0.08 * thrustAmt) * spanScaleMul;
    const forwardBias = wingSweepYaw * 14 * S + (foldAmt * 7.5 - thrustAmt * 8.5) * S;

    const idleBreath = (1 - stroke) * Math.sin(time * 2.2) * 0.045;
    const rawElv1 = (0.34 + wingRaise * 0.42) * (1 - stroke * 0.48) + idleBreath + stroke * (0.20 + armBeat * 0.56);
    const elv1 = Math.max(-0.36, Math.min(0.92, rawElv1));
    const elv2 = Math.max(-0.56, Math.min(1.14, elv1 + 0.16 * (1 - stroke) + stroke * (0.04 + wristBeat * 0.38)));
    const elv3 = Math.max(-0.74, Math.min(1.22, elv2 - 0.12 + stroke * (-0.04 + tipBeat * 0.42)));

    const len1 = (20.5 + wingRaise * 3.5) * S * spanScale;
    const ex = shoulderX + rightX * (side * len1 * Math.cos(elv1)) - sinY * (5.0 * S) + sinY * forwardBias * 0.45;
    const ey = shoulderY + len1 * Math.sin(elv1) * 1.06;
    const ez = shoulderZ + rightZ * (side * len1 * Math.cos(elv1)) - cosY * (5.0 * S) + cosY * forwardBias * 0.45;

    const len2 = (23.5 + wingRaise * 3.8) * S * spanScale;
    const wx = ex + rightX * (side * len2 * Math.cos(elv2)) + sinY * (3.2 * S + forwardBias * 0.85);
    const wy = ey + len2 * Math.sin(elv2) * 1.06;
    const wz = ez + rightZ * (side * len2 * Math.cos(elv2)) + cosY * (3.2 * S + forwardBias * 0.85);

    const [br, bg, bb] = boneRgb;
    const [wr, wg, wb] = wingRgb;

    renderer.pushSphere(shoulderX, shoulderY, shoulderZ, 7.6 * S, 7.8 * SY, 8.2 * S, br, bg, bb, 1, boneEmissive, bodyYaw);
    drawBone(renderer, shoulderX, shoulderY, shoulderZ, ex, ey, ez, 1.9 * S, br, bg, bb, boneEmissive);
    renderer.pushSphere(ex, ey, ez, 4.4 * S, 4.4 * SY, 4.4 * S, br, bg, bb, 1, boneEmissive, bodyYaw);
    drawBone(renderer, ex, ey, ez, wx, wy, wz, 1.55 * S, br, bg, bb, boneEmissive);
    renderer.pushSphere(wx, wy, wz, 3.9 * S, 3.9 * SY, 3.9 * S, br, bg, bb, 1, boneEmissive, bodyYaw);

    if (drawClawCrest) {
      renderer.pushClaw(
        wx + sinY * (2.0 * S), wy + 2.0 * SY, wz + cosY * (2.0 * S),
        bodyYaw + side * 0.15, 0.45 - wristBeat * stroke * 0.35, side * 0.35,
        1.25 * S, 4.5 * S, 1.25 * S, clawRgb[0], clawRgb[1], clawRgb[2], 1, 0
      );
    }

    const sweepFwd0 = (-8.5 * S) + forwardBias * 0.55 - thrustAmt * 6.5 * S;
    const sweepFwd1 = (-20.5 * S) + forwardBias * 0.35 - thrustAmt * 5.0 * S;
    const sweepFwd2 = (-25.0 * S) - thrustAmt * 3.5 * S;

    const span0 = (32.5 + wingRaise * 4.5) * S * spanScale;
    const span1 = (28.5 + wingRaise * 4.0) * S * spanScale;
    const span2 = (18.5 + wingRaise * 3.0) * S * spanScale;

    const clampTipY = (yVal) => Math.max(4.5, yVal);
    const t0x = wx + rightX * (side * span0 * Math.cos(elv3 + 0.12)) + sinY * sweepFwd0;
    const t0y = clampTipY(wy + span0 * Math.sin(elv3 + 0.16) + 4.5 * SY * (1 - stroke));
    const t0z = wz + rightZ * (side * span0 * Math.cos(elv3 + 0.12)) + cosY * sweepFwd0;

    const t1x = wx + rightX * (side * span1 * Math.cos(elv3 - 0.08)) + sinY * sweepFwd1;
    const t1y = clampTipY(wy + span1 * Math.sin(elv3 - 0.18) - 4.0 * SY * (1 - stroke));
    const t1z = wz + rightZ * (side * span1 * Math.cos(elv3 - 0.08)) + cosY * sweepFwd1;

    const t2x = wx + rightX * (side * span2 * Math.cos(elv3 - 0.32)) + sinY * sweepFwd2;
    const t2y = clampTipY(wy + span2 * Math.sin(elv3 - 0.52) - 11.5 * SY * (1 - stroke));
    const t2z = wz + rightZ * (side * span2 * Math.cos(elv3 - 0.32)) + cosY * sweepFwd2;

    const t3x = hipX + rightX * (side * 5 * S) - sinY * (8 * S);
    const t3y = Math.max(4.5, hipY + 3 * SY);
    const t3z = hipZ + rightZ * (side * 5 * S) - cosY * (8 * S);

    drawBone(renderer, wx, wy, wz, t0x, t0y, t0z, 0.90 * S, br, bg, bb, boneEmissive);
    drawBone(renderer, wx, wy, wz, t1x, t1y, t1z, 0.84 * S, br, bg, bb, boneEmissive);
    drawBone(renderer, wx, wy, wz, t2x, t2y, t2z, 0.80 * S, br, bg, bb, boneEmissive);
    drawBone(renderer, wx, wy, wz, t3x, t3y, t3z, 0.76 * S, br, bg, bb, boneEmissive);

    renderer.pushSphere(t0x, t0y, t0z, 1.8 * S, 1.8 * S, 1.8 * S, br, bg, bb, 1, boneEmissive, bodyYaw);
    renderer.pushSphere(t1x, t1y, t1z, 1.7 * S, 1.7 * S, 1.7 * S, br, bg, bb, 1, boneEmissive, bodyYaw);
    renderer.pushSphere(t2x, t2y, t2z, 1.6 * S, 1.6 * S, 1.6 * S, br, bg, bb, 1, boneEmissive, bodyYaw);

    const thick = 1.32 * S;
    drawMembrane(renderer, shoulderX, shoulderY, shoulderZ, ex, ey, ez, t3x, t3y, t3z, thick, wr, wg, wb, wingEmissive);
    drawMembrane(renderer, ex, ey, ez, wx, wy, wz, t3x, t3y, t3z, thick, wr, wg, wb, wingEmissive);
    drawMembrane(renderer, wx, wy, wz, t0x, t0y, t0z, t1x, t1y, t1z, thick, wr, wg, wb, wingEmissive);
    drawMembrane(renderer, wx, wy, wz, t1x, t1y, t1z, t2x, t2y, t2z, thick, wr, wg, wb, wingEmissive);
    drawMembrane(renderer, wx, wy, wz, t2x, t2y, t2z, t3x, t3y, t3z, thick, wr, wg, wb, wingEmissive);

    return { wx, wy, wz, t0x, t0y, t0z, t1x, t1y, t1z };
  }

  return { drawDragonBatWing, drawBone, drawMembrane, drawTailChain };
})();
