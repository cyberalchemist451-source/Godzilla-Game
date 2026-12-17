window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const S = 1.92;
  const V = 1.24;
  const SY = S * V;
  const SKIN = -1.0; // Object-space golden dragon scale shader

  const GOLD_R = 0.68, GOLD_G = 0.50, GOLD_B = 0.13;
  const CHEST_R = 0.78, CHEST_G = 0.60, CHEST_B = 0.18;
  const WING_R = 0.50, WING_G = 0.36, WING_B = 0.08;
  const WING_FAN_ANGLES = [-0.15, -0.45, -0.78, -1.12];
  const WING_FAN_LENS = [34 * S, 31 * S, 26 * S, 20 * S];
  const HEAD_CFGS = [
    { side: -1, yawMul: -0.22, archScale: 0.8, extScale: 0.85, pitchOff: 0.02 },
    { side: 0,  yawMul: 0,     archScale: 1.0, extScale: 0.95, pitchOff: -0.04 },
    { side: 1,  yawMul: 0.22,  archScale: 0.8, extScale: 0.85, pitchOff: 0.02 }
  ];
  const SIDE_PAIR = [-1, 1];

  const DARK_GOLD_R = 0.54, DARK_GOLD_G = 0.39, DARK_GOLD_B = 0.09;

  function drawDragonLeg(renderer, kaiju, side, legStride, swingFrac, hipShiftX, hipShiftZ, hipDropY, walkYaw, flyBlend) {
    const legYaw = walkYaw;
    const sinY = Math.sin(legYaw);
    const cosY = Math.cos(legYaw);
    const rightX = cosY;
    const rightZ = -sinY;
    const baseY = kaiju.y;

    const grounded = 1 - flyBlend;
    const swingArc = Math.sin(swingFrac * Math.PI * 0.5) * grounded;
    const liftY = (swingFrac * 6.8 * grounded + flyBlend * 3.5) * S;
    const thighPitch = (-legStride * 0.25 * grounded) + flyBlend * 0.42;
    const toePitch = (-swingArc * 0.20 * grounded) + flyBlend * 0.55;
    const outYaw = legYaw + side * 0.10;

    // Outer hip socket coupled cleanly to pelvic sway (zero clipping through lower belly scutes)
    const hipX = kaiju.x + hipShiftX * 0.85 + rightX * (side * 12.0 * S) - sinY * ((1.2 + flyBlend * 3.5) * S);
    const hipZ = kaiju.z + hipShiftZ * 0.85 + rightZ * (side * 12.0 * S) - cosY * ((1.2 + flyBlend * 3.5) * S);

    const fStride = legStride * grounded - flyBlend * 0.65;

    const thighX = hipX + sinY * ((fStride * 4.4 + swingArc * 0.8 + 0.8) * S);
    const thighY = baseY + 21.8 * SY + hipDropY * 0.65 + liftY * 0.35;
    const thighZ = hipZ + cosY * ((fStride * 4.4 + swingArc * 0.8 + 0.8) * S);
    renderer.pushHiSphere(thighX, thighY, thighZ, 13.6 * S, 24.5 * SY, 19.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, outYaw, thighPitch, 0);

    const kneeX = hipX + sinY * ((fStride * 7.0 + swingArc * 2.1 + 3.6 - flyBlend * 3.5) * S);
    const kneeY = baseY + (13.6 - flyBlend * 1.4) * SY + hipDropY * 0.35 + liftY * 0.85;
    const kneeZ = hipZ + cosY * ((fStride * 7.0 + swingArc * 2.1 + 3.6 - flyBlend * 3.5) * S);
    renderer.pushHiSphere(kneeX, kneeY, kneeZ, 11.2 * S, 14.2 * SY, 13.8 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, outYaw);

    const calfX = hipX + sinY * ((fStride * 7.0 - swingArc * 0.9 + 3.0 - flyBlend * 5.2) * S);
    const calfY = baseY + (6.6 - flyBlend * 1.8) * SY + liftY * 0.92;
    const calfZ = hipZ + cosY * ((fStride * 7.0 - swingArc * 0.9 + 3.0 - flyBlend * 5.2) * S);
    renderer.pushSphere(calfX, calfY, calfZ, 11.0 * S, 14.4 * SY, 13.6 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, outYaw, toePitch * 0.4, 0);

    const footX = hipX + sinY * ((fStride * 7.6 - swingArc * 0.5 + 4.2 - flyBlend * 6.5) * S);
    const footY = baseY + (2.5 - flyBlend * 2.2) * SY + liftY;
    const footZ = hipZ + cosY * ((fStride * 7.6 - swingArc * 0.5 + 4.2 - flyBlend * 6.5) * S);
    renderer.pushSphere(footX, footY, footZ, 12.6 * S, 8.6 * SY, 16.4 * S, DARK_GOLD_R, DARK_GOLD_G, DARK_GOLD_B, 1, SKIN, outYaw, toePitch, 0);

    // 4 sharp golden dragon talons
    for (let toe = -1.5; toe <= 1.5; toe += 1) {
      const toeYaw = outYaw + toe * 0.22;
      const tSin = Math.sin(toeYaw);
      const tCos = Math.cos(toeYaw);
      const tx = footX + sinY * (5.8 * S) + rightX * (toe * 2.7 * S);
      const tz = footZ + cosY * (5.8 * S) + rightZ * (toe * 2.7 * S);
      const toeY = baseY + (1.4 - flyBlend * 2.6) * SY + liftY * 0.88 - swingArc * 1.0 * S;
      renderer.pushSphere(tx, toeY, tz, 3.8 * S, 3.8 * SY, 6.2 * S, DARK_GOLD_R, DARK_GOLD_G, DARK_GOLD_B, 1, SKIN, toeYaw, toePitch, 0);
      renderer.pushClaw(
        tx + tSin * (2.6 * S), toeY, tz + tCos * (2.6 * S),
        toeYaw, 1.56 + toePitch, 0,
        1.65 * S, 4.1 * S, 1.65 * S,
        0.85, 0.78, 0.45, 1, 0
      );
    }
  }

  function drawBoneStrut(renderer, ax, ay, az, bx, by, bz, radius, r, g, b) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return;
    const horiz = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(horiz, dy);
    renderer.pushCylinder(
      (ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5,
      yaw, pitch, 0,
      radius * 1.65, len, radius * 1.65,
      r, g, b, 1, SKIN
    );
  }

  function drawWingWeb(renderer, ax, ay, az, bx, by, bz, cx, cy, cz, r, g, b) {
    if (renderer.pushWingTri) {
      renderer.pushWingTri(ax, ay, az, bx, by, bz, cx, cy, cz, 1.35 * S, r, g, b, 1, SKIN);
      return;
    }
    const edgeLen = Math.hypot(cx - bx, cy - by, cz - bz);
    const bayWidth = Math.max(4 * S, edgeLen * 0.44);
    const px = (bx + cx) * 0.5, py = (by + cy) * 0.5, pz = (bz + cz) * 0.5;
    const dx = px - ax, dy = py - ay, dz = pz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.5) return;
    renderer.pushCylinder(
      (ax + px) * 0.5, (ay + py) * 0.5, (az + pz) * 0.5,
      Math.atan2(dx, dz), Math.atan2(Math.hypot(dx, dz), dy), 0,
      bayWidth, len, 0.9 * S, r, g, b, 1, SKIN
    );
  }

  function drawBatWing(renderer, shoulderX, shoulderY, shoulderZ, hipX, hipY, hipZ, bodyYaw, side, wingPhase, flyBlend, wingSweepYaw, wingRaise, time, galeBeat = 0, galeAmt = 0) {
    // Articulated dragon wing with true rotational shoulder/elbow/wrist flap & traveling wingtip wave
    const sinY = Math.sin(bodyYaw);
    const cosY = Math.cos(bodyYaw);
    const rightX = cosY;
    const rightZ = -sinY;

    const stroke = Math.max(flyBlend, galeAmt);
    const phaseBeat = Math.sin(wingPhase);
    const armBeat = phaseBeat * (1 - galeAmt) + galeBeat * galeAmt;
    const wristBeat = Math.sin(wingPhase - 0.52) * (1 - galeAmt) + galeBeat * galeAmt * 0.92;
    const tipBeat = Math.sin(wingPhase - 0.96) * (1 - galeAmt) + galeBeat * galeAmt * 1.05;

    // Upstroke folds inward & sweeps forward; power downstroke spreads wide & pushes air aft
    const foldAmt = stroke * Math.max(0, Math.cos(wingPhase - 0.25)) * (1 - galeAmt * 0.7);
    const thrustAmt = stroke * (Math.max(0, -Math.cos(wingPhase - 0.25)) * (1 - galeAmt * 0.5) + galeAmt * Math.max(0, -galeBeat));
    const spanScale = 1.0 - 0.16 * foldAmt + 0.10 * thrustAmt + galeAmt * 0.10;
    const forwardBias = wingSweepYaw * 16 * S + (foldAmt * 7.5 - thrustAmt * 8.5) * S;

    const idleBreath = (1 - stroke) * Math.sin(time * 2.2) * 0.045;
    const rawElv1 = (0.34 + wingRaise * 0.42) * (1 - stroke * 0.48) + idleBreath + stroke * (0.20 + armBeat * 0.56);
    const elv1 = Math.max(-0.36, Math.min(0.92, rawElv1));
    const elv2 = Math.max(-0.56, Math.min(1.14, elv1 + 0.16 * (1 - stroke) + stroke * (0.04 + wristBeat * 0.38)));
    const elv3 = Math.max(-0.74, Math.min(1.22, elv2 - 0.12 + stroke * (-0.04 + tipBeat * 0.42)));

    // 1. Elbow joint rotating cleanly around shoulder fulcrum
    const len1 = (20.5 + wingRaise * 3.5) * S * spanScale;
    const ex = shoulderX + rightX * (side * len1 * Math.cos(elv1)) - sinY * (5.2 * S) + sinY * forwardBias * 0.45;
    const ey = shoulderY + len1 * Math.sin(elv1) * 1.06;
    const ez = shoulderZ + rightZ * (side * len1 * Math.cos(elv1)) - cosY * (5.2 * S) + cosY * forwardBias * 0.45;

    // 2. Wrist claw crest extending & pivoting through elbow hinge
    const len2 = (23.5 + wingRaise * 3.8) * S * spanScale;
    const wx = ex + rightX * (side * len2 * Math.cos(elv2)) + sinY * (3.2 * S + forwardBias * 0.85);
    const wy = ey + len2 * Math.sin(elv2) * 1.06;
    const wz = ez + rightZ * (side * len2 * Math.cos(elv2)) + cosY * (3.2 * S + forwardBias * 0.85);

    // Sleek joint caps & thin dragon bone spars
    renderer.pushSphere(shoulderX, shoulderY, shoulderZ, 8.2 * S, 8.4 * SY, 8.8 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw);
    drawBoneStrut(renderer, shoulderX, shoulderY, shoulderZ, ex, ey, ez, 2.0 * S, GOLD_R, GOLD_G, GOLD_B);
    renderer.pushSphere(ex, ey, ez, 4.8 * S, 4.8 * SY, 4.8 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw);
    drawBoneStrut(renderer, ex, ey, ez, wx, wy, wz, 1.65 * S, GOLD_R, GOLD_G, GOLD_B);
    renderer.pushSphere(wx, wy, wz, 4.2 * S, 4.2 * SY, 4.2 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw);
    renderer.pushClaw(wx + sinY * (2.0 * S), wy + 2.0 * SY, wz + cosY * (2.0 * S), bodyYaw + side * 0.15, 0.45 - wristBeat * stroke * 0.35, side * 0.35, 1.25 * S, 4.4 * S, 1.25 * S, 0.85, 0.78, 0.46, 1, 0);

    // 3. 4 connected dragon fingertips fanning from wrist with delayed leather-sail wave whip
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
    const t3y = hipY + 3 * SY;
    const t3z = hipZ + rightZ * (side * 5 * S) - cosY * (8 * S);

    drawBoneStrut(renderer, wx, wy, wz, t0x, t0y, t0z, 0.95 * S, GOLD_R, GOLD_G, GOLD_B);
    drawBoneStrut(renderer, wx, wy, wz, t1x, t1y, t1z, 0.88 * S, GOLD_R, GOLD_G, GOLD_B);
    drawBoneStrut(renderer, wx, wy, wz, t2x, t2y, t2z, 0.84 * S, GOLD_R, GOLD_G, GOLD_B);
    drawBoneStrut(renderer, wx, wy, wz, t3x, t3y, t3z, 0.80 * S, GOLD_R, GOLD_G, GOLD_B);

    // Tapered claw tips on outer wing fingers so ends look sharp instead of chopped cylinders
    renderer.pushSphere(t0x, t0y, t0z, 1.9 * S, 1.9 * S, 1.9 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw);
    renderer.pushSphere(t1x, t1y, t1z, 1.8 * S, 1.8 * S, 1.8 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw);
    renderer.pushSphere(t2x, t2y, t2z, 1.7 * S, 1.7 * S, 1.7 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw);

    // Continuous seamless triangular bat membranes sharing exact bone edges with zero stepped slats
    drawWingWeb(renderer, shoulderX, shoulderY, shoulderZ, ex, ey, ez, t3x, t3y, t3z, WING_R, WING_G, WING_B);
    drawWingWeb(renderer, ex, ey, ez, wx, wy, wz, t3x, t3y, t3z, WING_R, WING_G, WING_B);
    drawWingWeb(renderer, wx, wy, wz, t0x, t0y, t0z, t1x, t1y, t1z, WING_R, WING_G, WING_B);
    drawWingWeb(renderer, wx, wy, wz, t1x, t1y, t1z, t2x, t2y, t2z, WING_R, WING_G, WING_B);
    drawWingWeb(renderer, wx, wy, wz, t2x, t2y, t2z, t3x, t3y, t3z, WING_R, WING_G, WING_B);
  }

  function drawNeckSegment(renderer, ax, ay, az, bx, by, bz, radius, r, g, b) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return;
    const horiz = Math.hypot(dx, dz);
    renderer.pushCylinder(
      (ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5,
      Math.atan2(dx, dz), Math.atan2(horiz, dy), 0,
      radius * 2, len * 1.18, radius * 2,
      r, g, b, 1, SKIN
    );
  }

  function drawDragonNeckAndHead(renderer, kaiju, headIdx, side, rootX, rootY, rootZ, headYaw, headPitch, neckRoll, neckArch, headExtend, mouthIdx, glowAmt, beamFiring, jawExtra, biteLunge, time) {
    const HS = S * 0.74;
    const hSin = Math.sin(headYaw);
    const hCos = Math.cos(headYaw);
    const hRightX = hCos;
    const hRightZ = -hSin;

    const idleSwayX = Math.sin(time * 2.1 + headIdx * 1.9) * (3.0 * S) * (1 - beamFiring * 0.75);
    const idleSwayY = Math.cos(time * 1.8 + headIdx * 1.4) * (2.0 * SY) * (1 - beamFiring * 0.75);

    const spreadLat = side * (16.5 + neckArch * 4.5) * S;
    const reachFwd = (15.0 + headExtend * 12.5 + biteLunge * 21.0) * S;
    const topY = rootY + (headIdx === 1 ? 30.0 : 25.0) * SY + neckArch * 7.5 * SY + idleSwayY - biteLunge * 7.2 * SY;

    const endX = rootX + hRightX * spreadLat + hSin * reachFwd + hRightX * idleSwayX;
    const endY = topY;
    const endZ = rootZ + hRightZ * spreadLat + hCos * reachFwd + hRightZ * idleSwayX;

    // Seamless muscular S-curved serpent neck emerging smoothly from shoulder collar (continuous tapered cylinders, zero beaded balls)
    const segs = 8;
    let prevX = rootX;
    let prevY = rootY;
    let prevZ = rootZ;
    for (let n = 1; n <= segs; n++) {
      const t = n / segs;
      // Graceful draconic S-curve: sweeps slightly forward/out then arches cleanly back under the skull
      const forwardBow = Math.sin(t * Math.PI * 1.15) * (6.2 * S);
      const liftCurve = Math.pow(t, 0.82);
      const latCurve = Math.sin(t * Math.PI * 0.5) * spreadLat + hRightX * 0;
      const nx = rootX + hRightX * (latCurve + idleSwayX * t) + hSin * (reachFwd * t + forwardBow);
      const ny = rootY + (endY - rootY) * liftCurve - Math.sin(t * Math.PI) * (2.5 * SY);
      const nz = rootZ + hRightZ * (latCurve + idleSwayX * t) + hCos * (reachFwd * t + forwardBow);

      const segR = (6.6 - t * 2.7) * S; // merges from 13.2*S shoulder root down to 3.9*S skull base
      drawNeckSegment(renderer, prevX, prevY, prevZ, nx, ny, nz, segR, GOLD_R, GOLD_G, GOLD_B);

      if (n >= 2 && n <= 6) {
        const finEm = glowAmt > 0.08 ? Math.min(1, glowAmt * 0.9) : 0;
        renderer.pushTohoFin(
          nx - hSin * (segR * 0.68), ny + segR * 0.72, nz - hCos * (segR * 0.68),
          headYaw, -0.50 + headPitch * 0.5, neckRoll,
          1.3 * S, (7.0 - t * 2.2) * S, 4.2 * S,
          finEm > 0.1 ? 1.0 : DARK_GOLD_R, finEm > 0.1 ? 0.86 : DARK_GOLD_G, finEm > 0.1 ? 0.25 : DARK_GOLD_B, 1, finEm
        );
      }
      prevX = nx; prevY = ny; prevZ = nz;
    }

    // Unified orthogonal pitched skull basis (keeps horns, eyes, teeth & mouthPos rigid at all pitch angles)
    const hpCos = Math.cos(headPitch);
    const hpSin = Math.sin(headPitch);
    const hFwdX = hSin * hpCos, hFwdY = -hpSin, hFwdZ = hCos * hpCos;
    const hUpX = hSin * hpSin, hUpY = hpCos, hUpZ = hCos * hpSin;

    // Sleek angular MonsterVerse dragon cranium, low brow crest & flared jaw cheeks
    renderer.pushHiSphere(
      endX - hFwdX * (1.8 * HS) + hUpX * (0.4 * HS),
      endY - hFwdY * (1.8 * HS) + hUpY * (0.4 * HS),
      endZ - hFwdZ * (1.8 * HS) + hUpZ * (0.4 * HS),
      10.8 * HS, 6.8 * HS, 14.4 * HS, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, headYaw, headPitch, neckRoll
    );
    renderer.pushSphere(
      endX + hFwdX * (0.5 * HS) + hUpX * (2.0 * HS),
      endY + hFwdY * (0.5 * HS) + hUpY * (2.0 * HS),
      endZ + hFwdZ * (0.5 * HS) + hUpZ * (2.0 * HS),
      8.6 * HS, 3.9 * HS, 9.6 * HS, CHEST_R, CHEST_G, CHEST_B, 1, SKIN, headYaw, headPitch, neckRoll
    );

    // Dramatic swept-back draconic crown horns & cheek spikes
    for (const s of SIDE_PAIR) {
      renderer.pushSphere(
        endX + hRightX * (s * 4.4 * HS) - hFwdX * (2.0 * HS) - hUpX * (0.9 * HS),
        endY - hFwdY * (2.0 * HS) - hUpY * (0.9 * HS),
        endZ + hRightZ * (s * 4.4 * HS) - hFwdZ * (2.0 * HS) - hUpZ * (0.9 * HS),
        5.8 * HS, 4.4 * HS, 9.6 * HS, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, headYaw - s * 0.16, headPitch, neckRoll
      );
      // Long sweeping crown horns flaring cleanly outward and backward (no forehead crossing)
      renderer.pushClaw(
        endX + hRightX * (s * 3.8 * HS) - hFwdX * (3.2 * HS) + hUpX * (3.5 * HS),
        endY - hFwdY * (3.2 * HS) + hUpY * (3.5 * HS),
        endZ + hRightZ * (s * 3.8 * HS) - hFwdZ * (3.2 * HS) + hUpZ * (3.5 * HS),
        headYaw - s * 0.22, -0.82 + headPitch, -s * 0.32 + neckRoll,
        1.4 * HS, 10.6 * HS, 1.4 * HS, 0.88, 0.78, 0.36, 1, glowAmt * 0.45
      );
      // Angular cheek-jaw horns flaring outward from rear jaw
      renderer.pushClaw(
        endX + hRightX * (s * 5.4 * HS) - hFwdX * (3.4 * HS) + hUpX * (0.1 * HS),
        endY - hFwdY * (3.4 * HS) + hUpY * (0.1 * HS),
        endZ + hRightZ * (s * 5.4 * HS) - hFwdZ * (3.4 * HS) + hUpZ * (0.1 * HS),
        headYaw - s * 0.48, -0.48 + headPitch, -s * 0.46 + neckRoll,
        1.1 * HS, 6.6 * HS, 1.1 * HS, 0.86, 0.74, 0.32, 1, 0
      );
    }

    // Sharper elongated dragon snout
    const snoutFwd = 8.4 * HS;
    const snoutUp = -0.5 * HS;
    const snoutX = endX + hFwdX * snoutFwd + hUpX * snoutUp;
    const snoutY = endY + hFwdY * snoutFwd + hUpY * snoutUp;
    const snoutZ = endZ + hFwdZ * snoutFwd + hUpZ * snoutUp;
    renderer.pushHiSphere(snoutX, snoutY, snoutZ, 6.8 * HS, 4.2 * HS, 13.0 * HS, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, headYaw, headPitch, neckRoll);

    // Fierce hooded ruby-red/crimson eyes (turn electric gold during Gravity Lightning)
    const eyeR = glowAmt > 0.15 ? 1.0 : 0.92;
    const eyeG = glowAmt > 0.15 ? 0.90 : 0.18;
    const eyeB = glowAmt > 0.15 ? 0.25 : 0.05;
    const eyeEm = glowAmt > 0.15 ? 0.95 : 0.45;
    for (const s of [-1, 1]) {
      renderer.pushSphere(
        endX + hFwdX * (5.4 * HS) + hRightX * (s * 3.1 * HS) + hUpX * (2.6 * HS),
        endY + hFwdY * (5.4 * HS) + hUpY * (2.6 * HS),
        endZ + hFwdZ * (5.4 * HS) + hRightZ * (s * 3.1 * HS) + hUpZ * (2.6 * HS),
        3.2 * HS, 1.3 * HS, 4.6 * HS, DARK_GOLD_R, DARK_GOLD_G, DARK_GOLD_B, 1, SKIN, headYaw - s * 0.22, 0.12 + headPitch, s * 0.34 + neckRoll
      );
      renderer.pushSphere(
        endX + hFwdX * (6.1 * HS) + hRightX * (s * 3.1 * HS) + hUpX * (1.75 * HS),
        endY + hFwdY * (6.1 * HS) + hUpY * (1.75 * HS),
        endZ + hFwdZ * (6.1 * HS) + hRightZ * (s * 3.1 * HS) + hUpZ * (1.75 * HS),
        1.55 * HS, 1.0 * HS, 1.7 * HS, eyeR, eyeG, eyeB, 1, eyeEm, headYaw - s * 0.15, headPitch
      );
      renderer.pushSphere(
        endX + hFwdX * (6.8 * HS) + hRightX * (s * 3.08 * HS) + hUpX * (1.75 * HS),
        endY + hFwdY * (6.8 * HS) + hUpY * (1.75 * HS),
        endZ + hFwdZ * (6.8 * HS) + hRightZ * (s * 3.08 * HS) + hUpZ * (1.75 * HS),
        0.54 * HS, 1.0 * HS, 0.72 * HS, 0.03, 0.03, 0.03, 1, 0, headYaw - s * 0.15, headPitch
      );
    }

    // Snarling dragon lower jaw, tongue & 6 gleaming fangs
    const jawOpen = Math.max(0.32, jawExtra);
    const jawDrop = jawOpen * 5.2 * HS;
    const jawPitch = headPitch - 0.06 + jawOpen * 0.44;
    const jawUp = -2.9 * HS - jawDrop * 0.56;
    const jawX = endX + hFwdX * (4.8 * HS) + hUpX * jawUp;
    const jawY = endY + hFwdY * (4.8 * HS) + hUpY * jawUp;
    const jawZ = endZ + hFwdZ * (4.8 * HS) + hUpZ * jawUp;
    renderer.pushSphere(jawX, jawY, jawZ, 6.8 * HS, 2.6 * HS, 13.8 * HS, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, headYaw, jawPitch, neckRoll);
    renderer.pushSphere(
      endX + hFwdX * (6.2 * HS) + hUpX * (jawUp + 0.9 * HS),
      endY + hFwdY * (6.2 * HS) + hUpY * (jawUp + 0.9 * HS),
      endZ + hFwdZ * (6.2 * HS) + hUpZ * (jawUp + 0.9 * HS),
      4.0 * HS, 1.4 * HS, 7.6 * HS,
      glowAmt > 0.1 ? 1.0 : 0.45, glowAmt > 0.1 ? 0.86 : 0.10, glowAmt > 0.1 ? 0.25 : 0.10, 1, glowAmt * 0.9, headYaw, jawPitch, neckRoll
    );

    for (let t = 0; t < 3; t++) {
      const fwd = (4.2 + t * 2.8) * HS;
      const wOff = (3.1 - t * 0.55) * HS;
      for (const s of [-1, 1]) {
        renderer.pushClaw(
          endX + hFwdX * fwd + hRightX * (s * wOff) + hUpX * (-2.6 * HS),
          endY + hFwdY * fwd + hUpY * (-2.6 * HS),
          endZ + hFwdZ * fwd + hRightZ * (s * wOff) + hUpZ * (-2.6 * HS),
          headYaw, Math.PI + headPitch, 0, 0.72 * HS, 2.0 * HS, 0.72 * HS, 0.94, 0.92, 0.84, 1, 0
        );
      }
    }

    // Anchor mouthPos inside open jaws for Triple Gravity Lightning Breath
    const mouthFwd = 6.6 * HS;
    const mouthUp = -1.4 * HS - jawDrop * 0.25;
    const mx = endX + hFwdX * mouthFwd + hUpX * mouthUp;
    const my = endY + hFwdY * mouthFwd + hUpY * mouthUp;
    const mz = endZ + hFwdZ * mouthFwd + hUpZ * mouthUp;
    if (kaiju.mouthPositions && kaiju.mouthPositions[mouthIdx]) {
      kaiju.mouthPositions[mouthIdx].x = mx;
      kaiju.mouthPositions[mouthIdx].y = my;
      kaiju.mouthPositions[mouthIdx].z = mz;
    }
    if (mouthIdx === 1 && kaiju.mouthPos) {
      kaiju.mouthPos.x = mx;
      kaiju.mouthPos.y = my;
      kaiju.mouthPos.z = mz;
    }
    if (glowAmt > 0.08) {
      renderer.pushSphere(mx, my, mz, (2.6 + glowAmt * 1.1) * HS, (1.8 + glowAmt * 0.8) * HS, (4.0 + glowAmt * 1.2) * HS, 1.0, 0.88, 0.26, 0.9 * glowAmt, 1.0, headYaw, headPitch);
    }
  }

  window.Kaiju3D.KaijuRegistry.register({
    id: 'ghidorah',
    name: 'King Ghidorah',
    title: 'The Three-Headed Terror',
    description: 'Golden winged space dragon with 3 independent crescent-horned heads, Spacebar toggle flight, Triple Gravity Lightning Beams, and Hurricane Wing Gale.',
    capabilities: {
      canFly: true,
      maxAltitude: 215,
      cruiseAltitude: 162,
      ascendSpeed: 145,
      flySpeedMultiplier: 1.58
    },
    stats: {
      speed: 60,
      sprintSpeedMultiplier: 1.85,
      sprintCadenceMultiplier: 1.50,
      sprintStompDpsMultiplier: 3.2,
      ramImpactDamage: 180,
      ramImpactCooldown: 0.34,
      ramShake: 6.5,
      walkCadence: 2.9,
      radius: 58,
      height: 184,
      mouthHeight: 152,
      sweepHeight: 54,
      meleeHeight: 120,
      maxEnergy: 200,
      energyRegen: 15,
      stompDps: 105,
      footstepShake: 4.2,
      footstepShakeDuration: 0.24,
      tailSegments: 14,
      tailSegmentLength: 15.8,
      tailBaseY: 38,
      cameraDistanceY: 475,
      cameraDistanceZ: 425,
      cameraTargetY: 60
    },
    theme: {
      primaryColor: '#b5891d',
      accentColor: '#fbbf24'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'lightning',
        beamCount: 3,
        key: 'B',
        id: 'gravity-beams',
        name: 'Gravity Beams',
        description: 'Unleash triple jagged golden lightning beams from all three mouths toward the cursor.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.68,
        fireDuration: 2.65,
        range: 860,
        beamRadius: 20,
        dps: 340,
        coreRgb: [1.0, 0.99, 0.84],
        glowRgb: [1.0, 0.80, 0.16]
      },
      sweep: {
        kind: 'wingGale',
        key: 'T',
        id: 'hurricane-gale',
        name: 'Wing Gale',
        description: 'Beat the colossal golden wings in a titanic downstroke to unleash a building-crushing hurricane shockwave.',
        cooldown: 1.8,
        energyCost: 18,
        animDuration: 0.62,
        arcRadians: Math.PI * 1.45,
        range: 295,
        verticalReach: 230,
        damage: 165,
        shake: 11.0,
        glowRgb: [1.0, 0.84, 0.25]
      },
      melee: {
        kind: 'melee',
        key: 'Left Click',
        id: 'tricranial-snap',
        name: 'Tricranial Bite',
        description: 'Snap one dragon head far forward in an alternating lunging bite (Left, Right, Center).',
        cooldown: 0.78,
        energyCost: 10,
        animDuration: 0.62,
        windUpRatio: 0.28,
        arcRadians: 1.45,
        range: 210,
        verticalReach: 185,
        damage: 170,
        lungeSpeed: 105,
        clawMarks: 3,
        shake: 6.5,
        glowRgb: [1.0, 0.80, 0.16]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'ghidorah-roar',
        name: 'Bidibidibidi',
        description: 'Spread the golden wings skyward and loose a trilling cosmic roar.',
        cooldown: 2.8,
        energyCost: 0,
        animDuration: 2.05,
        shake: 5.0
      }
    },

    render3D(renderer, kaiju, time) {
      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const beamGather = (beamRatio > 0.005 && !beamFiring && !beamRecovering) ? Math.sin(Math.min(1, beamRatio / 0.68) * Math.PI) : 0;
      const beamBraceRaw = beamFiring ? 1.0 : beamRecovering ? beamRatio : (beamRatio > 0.58 ? Math.min(1, (beamRatio - 0.58) / 0.36) : 0);
      const beamBrace = beamBraceRaw * beamBraceRaw * (3 - 2 * beamBraceRaw);
      const mouthCharge = beamRatio > 0.005 ? (beamFiring ? 1 : beamRecovering ? Math.max(0, (beamRatio - 0.15) / 0.85) : Math.max(0, Math.min(1, (beamRatio - 0.55) * 2.5))) : roarAmt * 0.25;

      let galeAmt = 0;
      let galeBeat = 0;
      let galeUp = 0;
      let galeForwardSweep = 0;
      if (kaiju.wingGaleTimer > 0) {
        const gDur = kaiju.wingGaleDuration || kaiju.def.abilities.sweep?.animDuration || 0.62;
        const gp = Math.max(0, Math.min(1, 1 - kaiju.wingGaleTimer / gDur));
        galeAmt = Math.sin(gp * Math.PI);
        if (gp < 0.28) {
          const u = Math.sin((gp / 0.28) * Math.PI * 0.5);
          galeUp = u;
          galeBeat = u * 1.10;
          galeForwardSweep = -u * 0.40;
        } else {
          const dp = (gp - 0.28) / 0.72;
          const slam = Math.sin(Math.min(1, dp * 1.65) * Math.PI * 0.5) * (1 - dp * 0.35);
          galeUp = Math.max(0, 1 - dp * 3.5);
          galeBeat = 1.10 * Math.max(0, 1 - dp * 4.2) - 1.20 * slam;
          galeForwardSweep = Math.sin(dp * Math.PI) * 1.35;
        }
      }

      // Alternating single-head bite lunge envelope (active head whips dramatically forward; idle heads pull visibly back)
      let biteLunge = 0;
      let biteJaw = 0;
      if (kaiju.clawTimer > 0) {
        const dur = kaiju.clawDuration || 0.62;
        const prog = Math.max(0, Math.min(1, 1 - kaiju.clawTimer / dur));
        if (prog < 0.28) {
          const ease = Math.sin((prog / 0.28) * Math.PI * 0.5);
          biteLunge = -0.65 * ease;
          biteJaw = 0.90 * ease;
        } else {
          const swing = Math.sin(((prog - 0.28) / 0.72) * Math.PI);
          biteLunge = 1.75 * swing;
          biteJaw = (prog < 0.64 ? 1.10 : 0.25) * swing;
        }
      }
      const activeBiteHead = kaiju.meleeHeadIndex ?? 0;

      const flyBlend = Math.min(1, kaiju.y / 45);
      const grounded = 1 - flyBlend;
      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * grounded;
      const rawStride = Math.sin(kaiju.walkPhase);
      const swingVel = Math.cos(kaiju.walkPhase);
      const stride = rawStride * walkInt;

      const sprintInt = kaiju.sprintIntensity || 0;
      const lateralSway = -stride * 4.2 * S * (1 - beamBrace * 0.55);
      const strikeSettle = Math.pow(Math.abs(rawStride), 1.6);
      const flightBob = flyBlend * (-Math.cos(kaiju.wingPhase - 0.35)) * 2.1 * S;
      const verticalHeave = (((1 - strikeSettle * 2.0) * 2.0 - 0.2) * walkInt - beamBrace * 2.0 - sprintInt * 1.5) * S + flightBob;
      const walkRoll = stride * 0.052 * (1 - beamBrace * 0.4);
      const walkPitch = strikeSettle * 0.04 * walkInt + sprintInt * 0.24 - beamGather * 0.08 + beamBrace * 0.14 + flyBlend * 0.22 - galeUp * 0.14 + Math.max(0, galeForwardSweep) * 0.12;
      const walkTwist = -stride * 0.075 * (1 - beamBrace * 0.5);

      const bodyYaw = kaiju.yaw + walkTwist;
      const kSin = Math.sin(kaiju.yaw);
      const kCos = Math.cos(kaiju.yaw);
      const kRightX = kCos;
      const kRightZ = -kSin;

      const bodyX = kaiju.x + kRightX * lateralSway;
      const bodyZ = kaiju.z + kRightZ * lateralSway;
      const baseY = kaiju.y + verticalHeave;

      const sinY = Math.sin(bodyYaw);
      const cosY = Math.cos(bodyYaw);
      const rightX = cosY;
      const rightZ = -sinY;

      // 1. Ground shadow shrinking gracefully as Ghidorah climbs into flight
      const shadowScale = Math.max(0.40, 1 - kaiju.y / 380);
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 56 * S * shadowScale, 0.3, 56 * S * shadowScale, 0.03, 0.04, 0.06, 0.45 * shadowScale, 0);

      // 2. Smooth tapered muscular twin dragon whip-tails splitting seamlessly from lower pelvis
      const tailLen = kaiju.tail.length;
      const tailBaseY = kaiju.def.stats.tailBaseY ?? 36;
      for (const side of SIDE_PAIR) {
        let prevTX = bodyX + rightX * (side * 5.0 * S) - sinY * (5.5 * S);
        let prevTY = baseY + tailBaseY;
        let prevTZ = bodyZ + rightZ * (side * 5.0 * S) - cosY * (5.5 * S);
        for (let i = 0; i < Math.min(12, tailLen); i++) {
          const seg = kaiju.tail[i];
          const refPrev = i === 0 ? { x: bodyX, z: bodyZ } : kaiju.tail[i - 1];
          const t = i / 11;
          const spread = side * (6.2 + t * 21.0) * S;
          const spineYaw = Math.atan2(refPrev.x - seg.x, refPrev.z - seg.z);
          const sR = Math.cos(spineYaw), sRZ = -Math.sin(spineYaw);
          const tx = seg.x + sR * spread;
          const ty = seg.y + Math.sin(time * 3.0 + side + i * 0.4) * (1.2 * S);
          const tz = seg.z + sRZ * spread;
          const segYaw = Math.atan2(prevTX - tx, prevTZ - tz);
          const segR = (5.4 - t * 3.7) * S;
          drawNeckSegment(renderer, prevTX, prevTY, prevTZ, tx, ty, tz, segR, GOLD_R, GOLD_G, GOLD_B);

          if (i >= 9) {
            renderer.pushTohoFin(tx, ty + segR * 0.72, tz, segYaw, -0.35, side * 0.3, 2.0 * S, 9.5 * S, 6.8 * S, DARK_GOLD_R, DARK_GOLD_G, DARK_GOLD_B, 1, 0);
            if (i === 11) {
              renderer.pushClaw(tx + Math.sin(segYaw + Math.PI) * 4.5 * S, ty, tz + Math.cos(segYaw + Math.PI) * 4.5 * S, segYaw + Math.PI, 1.5, side * 0.25, 2.0 * S, 8.8 * S, 2.0 * S, 0.85, 0.76, 0.38, 1, 0);
            }
          }
          prevTX = tx; prevTY = ty; prevTZ = tz;
        }
      }

      // 3. Bipedal dragon legs (organic ground stride, sweeping cleanly backward in flight)
      const leftSwing = Math.pow(Math.max(0, swingVel), 0.78) * walkInt;
      const rightSwing = Math.pow(Math.max(0, -swingVel), 0.78) * walkInt;
      drawDragonLeg(renderer, kaiju, -1, stride, leftSwing, kRightX * lateralSway, kRightZ * lateralSway, verticalHeave, kaiju.yaw + walkTwist * 0.22, flyBlend);
      drawDragonLeg(renderer, kaiju, 1, -stride, rightSwing, kRightX * lateralSway, kRightZ * lateralSway, verticalHeave, kaiju.yaw + walkTwist * 0.22, flyBlend);

      // 4. Sleek V-tapered modern MonsterVerse dragon torso (muscular waist -> broad winged pectoral yoke -> sloped neck collar)
      const upperFwd = (beamBrace * 4.0 - beamGather * 1.8 + sprintInt * 4.2 + flyBlend * 6.5) * S;
      const upperOffX = rightX * (walkRoll * 14 * S) + sinY * upperFwd;
      const upperOffZ = rightZ * (walkRoll * 14 * S) + cosY * upperFwd;

      // Narrower sculpted pelvis & athletic waist curving up into wide powerful pectoral chest
      renderer.pushHiSphere(bodyX - sinY * (1.8 * S), baseY + 20.5 * SY, bodyZ - cosY * (1.8 * S), 21.5 * S, 24.5 * SY, 26.5 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.50);
      renderer.pushHiSphere(bodyX + sinY * (0.2 * S), baseY + 28.0 * SY, bodyZ + cosY * (0.2 * S), 20.0 * S, 24.0 * SY, 25.0 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.72);
      renderer.pushHiSphere(bodyX + sinY * (2.6 * S) + upperOffX * 0.55, baseY + 36.5 * SY, bodyZ + cosY * (2.6 * S) + upperOffZ * 0.55, 24.5 * S, 23.0 * SY, 27.0 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw, walkPitch, walkRoll * 0.90);
      renderer.pushHiSphere(bodyX + upperOffX + sinY * (5.2 * S), baseY + 44.5 * SY, bodyZ + upperOffZ + cosY * (5.2 * S), 29.5 * S, 16.5 * SY, 22.0 * S, GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);

      // Sloped trapezius-collar yoke blending the broad chest smoothly into the 3 neck bases (eliminates pineapple shoulder step!)
      for (const s of SIDE_PAIR) {
        renderer.pushSphere(
          bodyX + upperOffX + rightX * (s * 7.2 * S) + sinY * (5.5 * S),
          baseY + 47.0 * SY + s * walkRoll * 7 * SY,
          bodyZ + upperOffZ + rightZ * (s * 7.2 * S) + cosY * (5.5 * S),
          12.8 * S, 11.5 * SY, 14.5 * S,
          GOLD_R, GOLD_G, GOLD_B, 1, SKIN, bodyYaw, walkPitch, walkRoll
        );
      }

      // Sleek flush keeled sternum plates (width <= 12.2*S prevents bubbly pineapple displacement)
      for (let st = 0; st < 5; st++) {
        const t = st / 4;
        const sy = baseY + (20.0 + t * 23.5) * SY;
        const fwd = (10.5 - Math.abs(t * 4.0 - 1.5) * 0.9 + t * upperFwd / S) * S;
        const sw = (10.2 + Math.sin(t * Math.PI) * 2.4) * S;
        renderer.pushSphere(bodyX + upperOffX * t + sinY * fwd, sy, bodyZ + upperOffZ * t + cosY * fwd, sw, 5.8 * SY, 8.6 * S, CHEST_R, CHEST_G, CHEST_B, 1, SKIN, bodyYaw, walkPitch, walkRoll);
      }

      // 5. Colossal Articulated Golden Wings
      const wingRaise = Math.max(roarAmt * 0.9, beamGather * 0.7, beamBrace * 0.85, flyBlend * 0.45, galeUp * 0.95);
      const wingSweepYaw = galeForwardSweep + beamBrace * 0.25 + roarAmt * 0.35;
      for (const side of SIDE_PAIR) {
        drawBatWing(
          renderer,
          bodyX + upperOffX + rightX * (side * 10.8 * S) - sinY * (2.5 * S),
          baseY + 44.5 * SY + side * walkRoll * 8 * SY,
          bodyZ + upperOffZ + rightZ * (side * 10.8 * S) - cosY * (2.5 * S),
          bodyX + rightX * (side * 8.5 * S) - sinY * (3.5 * S),
          baseY + 21.5 * SY,
          bodyZ + rightZ * (side * 8.5 * S) - cosY * (3.5 * S),
          bodyYaw, side, kaiju.wingPhase, flyBlend, wingSweepYaw, wingRaise, time,
          galeBeat, Math.min(1, galeAmt * 1.45)
        );
      }

      // 6. Three Independent Serpentine Dragon Necks rooted seamlessly in sloped shoulder collar & sternum
      const baseHeadPitch = -roarAmt * 0.36 - beamGather * 0.20 + beamBrace * 0.05 + walkPitch * 0.25 + sprintInt * 0.14;
      const beamGlow = beamRatio > 0.005 ? mouthCharge : 0;

      for (let h = 0; h < 3; h++) {
        const cfg = HEAD_CFGS[h];
        const isStriker = kaiju.clawTimer > 0 && h === activeBiteHead;
        const isIdleBiter = kaiju.clawTimer > 0 && h !== activeBiteHead;
        const headBite = isStriker ? biteLunge : (isIdleBiter ? -0.35 * Math.abs(biteLunge) : 0);
        const strikeFocus = isStriker ? Math.max(0, biteLunge) * 0.55 : 0;
        const yawOff = cfg.yawMul * (1 - beamBrace * 0.85 - Math.min(0.85, strikeFocus));
        const arch = roarAmt * (cfg.side === 0 ? 1.0 : 0.8) + beamGather * (cfg.side === 0 ? 0.8 : 0.6) + (isIdleBiter ? 0.22 : 0);
        const ext = beamBrace * cfg.extScale + sprintInt * (cfg.side === 0 ? 0.90 : 0.75);
        const jawOpen = Math.max(mouthCharge, roarAmt * 1.15, beamBrace * 1.0, isStriker ? biteJaw : 0);
        const rootLat = cfg.side * 6.8 * S;
        const rootFwd = (cfg.side === 0 ? 7.2 : 5.4) * S;
        const rootY = baseY + (cfg.side === 0 ? 48.2 : 46.2) * SY;
        drawDragonNeckAndHead(
          renderer, kaiju, h, cfg.side,
          bodyX + upperOffX + rightX * rootLat + sinY * rootFwd,
          rootY,
          bodyZ + upperOffZ + rightZ * rootLat + cosY * rootFwd,
          bodyYaw + yawOff,
          baseHeadPitch + cfg.pitchOff + headBite * 0.14,
          walkRoll * 0.35 + cfg.side * 0.08,
          arch, ext, h, beamGlow, beamFiring,
          jawOpen,
          headBite, time
        );
      }
    }
  });
})();
