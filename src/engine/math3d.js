window.Kaiju3D = window.Kaiju3D || {};

window.Kaiju3D.Math = (function () {
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  function angleDiff(a, b) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff);
  }

  function turnTowards(a, b, maxStep, easeRate = 0, dt = 0) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    let step = maxStep;
    if (easeRate > 0 && dt > 0) {
      step = Math.min(maxStep, Math.abs(diff) * Math.min(1, easeRate * dt));
    }
    if (Math.abs(diff) <= step) return b;
    return a + Math.sign(diff) * step;
  }

  function dist2D(x1, z1, x2, z2) {
    return Math.hypot(x2 - x1, z2 - z1);
  }

  function pointToSegmentDist3D(px, py, pz, ax, ay, az, bx, by, bz) {
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const lenSq = abx * abx + aby * aby + abz * abz;
    if (lenSq === 0) return Math.hypot(px - ax, py - ay, pz - az);
    let t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    const cz = az + abz * t;
    return Math.hypot(px - cx, py - cy, pz - cz);
  }

  // Distance from a 3D line segment to an axis-aligned 3D bounding box [minX..maxX, minY..maxY, minZ..maxZ]
  function segmentIntersectsBox3D(ax, ay, az, bx, by, bz, minX, minY, minZ, maxX, maxY, maxZ, radius) {
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const halfX = (maxX - minX) * 0.5;
    const halfY = (maxY - minY) * 0.5;
    const halfZ = (maxZ - minZ) * 0.5;

    // Sample closest point on segment to box center, then measure clamped box distance
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const lenSq = abx * abx + aby * aby + abz * abz;
    let t = lenSq > 0 ? ((cx - ax) * abx + (cy - ay) * aby + (cz - az) * abz) / lenSq : 0;
    t = clamp(t, 0, 1);
    const sx = ax + abx * t;
    const sy = ay + aby * t;
    const sz = az + abz * t;

    const qx = clamp(sx, minX, maxX);
    const qy = clamp(sy, minY, maxY);
    const qz = clamp(sz, minZ, maxZ);
    const dSq = (sx - qx) * (sx - qx) + (sy - qy) * (sy - qy) + (sz - qz) * (sz - qz);
    return dSq <= radius * radius;
  }

  function rayIntersectsBox3D(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ) {
    let tmin = 0;
    let tmax = 1e9;

    const axes = [
      [ox, dx, minX, maxX],
      [oy, dy, minY, maxY],
      [oz, dz, minZ, maxZ]
    ];
    for (let i = 0; i < 3; i++) {
      const o = axes[i][0];
      const d = axes[i][1];
      const lo = axes[i][2];
      const hi = axes[i][3];
      if (Math.abs(d) < 1e-8) {
        if (o < lo || o > hi) return -1;
      } else {
        let t1 = (lo - o) / d;
        let t2 = (hi - o) / d;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return -1;
      }
    }
    return tmin >= 0 ? tmin : -1;
  }

  const Mat4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },

    perspective(out, fovyRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovyRad * 0.5);
      const nf = 1 / (near - far);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },

    lookAt(out, ex, ey, ez, tx, ty, tz, ux, uy, uz) {
      let zx = ex - tx;
      let zy = ey - ty;
      let zz = ez - tz;
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      let xx = uy * zz - uz * zy;
      let xy = uz * zx - ux * zz;
      let xz = ux * zy - uy * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * ex + xy * ey + xz * ez);
      out[13] = -(yx * ex + yy * ey + yz * ez);
      out[14] = -(zx * ex + zy * ey + zz * ez);
      out[15] = 1;
      return out;
    },

    multiply(out, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      for (let i = 0; i < 4; i++) {
        const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
        out[i * 4] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
        out[i * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
        out[i * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
        out[i * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
      }
      return out;
    },

    invert(out, a) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      const b00 = a00 * a11 - a01 * a10;
      const b01 = a00 * a12 - a02 * a10;
      const b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11;
      const b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30;
      const b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31;
      const b10 = a21 * a33 - a23 * a31;
      const b11 = a22 * a33 - a23 * a32;

      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return null;
      det = 1.0 / det;

      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },

    // Compose column-major TRS matrix with Euler order Y (yaw) -> X (pitch) -> Z (roll)
    composeYXZ(out, tx, ty, tz, yaw, pitch, roll, sx, sy, sz) {
      const cy = Math.cos(yaw), sy_ = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cr = Math.cos(roll), sr = Math.sin(roll);

      const m00 = cy * cr + sy_ * sp * sr;
      const m10 = cp * sr;
      const m20 = -sy_ * cr + cy * sp * sr;

      const m01 = cy * -sr + sy_ * sp * cr;
      const m11 = cp * cr;
      const m21 = -sy_ * -sr + cy * sp * cr;

      const m02 = sy_ * cp;
      const m12 = -sp;
      const m22 = cy * cp;

      out[0] = m00 * sx; out[1] = m10 * sx; out[2] = m20 * sx; out[3] = 0;
      out[4] = m01 * sy; out[5] = m11 * sy; out[6] = m21 * sy; out[7] = 0;
      out[8] = m02 * sz; out[9] = m12 * sz; out[10] = m22 * sz; out[11] = 0;
      out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
      return out;
    },

    projectToScreen(wx, wy, wz, viewProj, viewW, viewH, out) {
      const x = viewProj[0] * wx + viewProj[4] * wy + viewProj[8] * wz + viewProj[12];
      const y = viewProj[1] * wx + viewProj[5] * wy + viewProj[9] * wz + viewProj[13];
      const w = viewProj[3] * wx + viewProj[7] * wy + viewProj[11] * wz + viewProj[15];
      if (w <= 0.001) {
        out.visible = false;
        return out;
      }
      out.x = (x / w * 0.5 + 0.5) * viewW;
      out.y = (0.5 - y / w * 0.5) * viewH;
      out.visible = true;
      return out;
    },

    screenToRay(screenX, screenY, viewW, viewH, invViewProj, outOrigin, outDir) {
      const ndcX = (screenX / viewW) * 2 - 1;
      const ndcY = 1 - (screenY / viewH) * 2;

      const nx = invViewProj[0] * ndcX + invViewProj[4] * ndcY - invViewProj[8] + invViewProj[12];
      const ny = invViewProj[1] * ndcX + invViewProj[5] * ndcY - invViewProj[9] + invViewProj[13];
      const nz = invViewProj[2] * ndcX + invViewProj[6] * ndcY - invViewProj[10] + invViewProj[14];
      const nw = invViewProj[3] * ndcX + invViewProj[7] * ndcY - invViewProj[11] + invViewProj[15];

      const fx = invViewProj[0] * ndcX + invViewProj[4] * ndcY + invViewProj[8] + invViewProj[12];
      const fy = invViewProj[1] * ndcX + invViewProj[5] * ndcY + invViewProj[9] + invViewProj[13];
      const fz = invViewProj[2] * ndcX + invViewProj[6] * ndcY + invViewProj[10] + invViewProj[14];
      const fw = invViewProj[3] * ndcX + invViewProj[7] * ndcY + invViewProj[11] + invViewProj[15];

      outOrigin.x = nx / nw;
      outOrigin.y = ny / nw;
      outOrigin.z = nz / nw;

      const dx = fx / fw - outOrigin.x;
      const dy = fy / fw - outOrigin.y;
      const dz = fz / fw - outOrigin.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      outDir.x = dx / len;
      outDir.y = dy / len;
      outDir.z = dz / len;
    }
  };

  return {
    clamp,
    lerp,
    lerpAngle,
    angleDiff,
    turnTowards,
    dist2D,
    pointToSegmentDist3D,
    segmentIntersectsBox3D,
    rayIntersectsBox3D,
    Mat4
  };
})();
