window.Kaiju3D = window.Kaiju3D || {};

window.Kaiju3D.Renderer = (function () {
  const { Mat4 } = window.Kaiju3D.Math;

  const VERT_SRC = `#version 300 es
  precision highp float;

  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec3 aNormal;
  layout(location = 2) in mat4 aModel;
  layout(location = 6) in vec4 aColor;
  layout(location = 7) in float aEmissive;

  uniform mat4 uViewProj;

  out vec3 vNormal;
  out vec3 vWorldPos;
  out vec3 vSkinPos;
  out mat3 vModelRot;
  out vec4 vColor;
  out float vEmissive;

  void main() {
    vec4 worldPos = aModel * vec4(aPos, 1.0);
    vec3 col0 = vec3(aModel[0].xyz);
    vec3 col1 = vec3(aModel[1].xyz);
    vec3 col2 = vec3(aModel[2].xyz);
    vec3 modelScale = vec3(length(col0), length(col1), length(col2));
    mat3 modelRot = mat3(
      col0 / max(modelScale.x, 0.0001),
      col1 / max(modelScale.y, 0.0001),
      col2 / max(modelScale.z, 0.0001)
    );
    vec3 wNorm = normalize(mat3(aModel) * aNormal);

    // Rigid object-space scaled coordinates stay 100% locked onto each body part while moving/animating
    vec3 skinPos = aPos * modelScale;

    // Subtle organic lumpy silhouette displacement on large hide volumes (aEmissive < -0.5)
    // Kept calm on small facial features (<14 units) and smooth Hulk muscle skin (aEmissive <= -3.8)
    if (aEmissive < -0.5 && aEmissive > -3.8) {
      float lumpAmp = clamp((modelScale.x - 14.0) * 0.05, 0.0, 1.35);
      float lump = sin(skinPos.x * 0.24 + 0.9 * cos(skinPos.z * 0.22)) * sin(skinPos.y * 0.26 + 0.8 * sin(skinPos.x * 0.20));
      worldPos.xyz += wNorm * (lump * lumpAmp);
    }

    vWorldPos = worldPos.xyz;
    vSkinPos = skinPos;
    vModelRot = modelRot;
    vNormal = wNorm;
    vColor = aColor;
    vEmissive = aEmissive;
    gl_Position = uViewProj * worldPos;
  }`;

  const FRAG_SRC = `#version 300 es
  precision highp float;

  in vec3 vNormal;
  in vec3 vWorldPos;
  in vec3 vSkinPos;
  in mat3 vModelRot;
  in vec4 vColor;
  in float vEmissive;

  uniform vec3 uCamPos;
  uniform vec3 uFogColor;
  uniform float uFogStart;
  uniform float uFogRange;
  uniform float uFogMax;
  uniform vec3 uLightDir;
  uniform vec3 uAmbientLow;
  uniform vec3 uAmbientHigh;
  uniform float uLightStrength;
  uniform float uCrystalPass;
  uniform vec4 uGammaZones[6];
  uniform vec4 uGammaZoneMeta[6];

  out vec4 fragColor;

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  // Exact 2nd-nearest Voronoi perpendicular edge distance for sharp polyhedral geological rock cracks
  float voronoiEdge(vec2 x) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    vec2 mg = vec2(0.0);
    vec2 mr = vec2(0.0);
    float md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md) {
          md = d;
          mr = r;
          mg = g;
        }
      }
    }
    md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = mg + vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        vec2 r = g + o - f;
        if (dot(mr - r, mr - r) > 0.00001) {
          md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
        }
      }
    }
    return md;
  }

  // Procedural 3D lumpy keloid/osteoderm Godzilla skin heightfield
  float keloidScale(vec3 p) {
    vec3 q = p * 0.30;
    float b1 = sin(q.x + 0.85 * cos(q.z * 1.15)) * cos(q.y * 1.1 + 0.75 * sin(q.x * 0.9));
    float b2 = sin((q.z * 1.2 + q.x * 0.7) * 1.18 + 0.6 * cos(q.y * 1.3));
    float coarse = sqrt(abs(b1 * 0.62 + b2 * 0.38) + 0.05);
    vec3 f = p * 0.78;
    float fine = sqrt(abs(sin(f.x + 0.6 * sin(f.z * 1.3)) * sin(f.y * 1.25 + 0.6 * cos(f.x))) + 0.06);
    return coarse * 0.68 + fine * 0.32;
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(uLightDir);

    vec3 baseRgb = vColor.rgb;
    float rimStr = 0.05;

    // Apply fixed part-locked bumpy scale normal perturbation & crease darkening on hide (vEmissive < -0.5)
    float burnEmissive = 0.0;
    float isHulk = 0.0;
    vec3 rimCol = vec3(0.24, 0.30, 0.40);
    if (vEmissive <= -3.8) {
      isHulk = 1.0;
      // Hulk 2D surface-shaded muscle vasculature: subtle shaded veins at rest -> glowing green on B charge
      float gammaLvl = clamp(-vEmissive - 4.0, 0.0, 1.5);
      vec3 hp = vSkinPos * 14.5;
      vec3 warp = vec3(
        sin(hp.y * 1.4 + hp.z * 0.9),
        sin(hp.z * 1.3 - hp.x * 1.1),
        cos(hp.x * 1.2 + hp.y * 1.0)
      ) * 0.65;
      float v1 = abs(sin((hp.x + warp.x) * 1.55 + 0.85 * sin((hp.y + warp.y) * 1.75)));
      float v2 = abs(cos((hp.y + warp.y) * 1.65 - 0.80 * sin((hp.z + warp.z) * 1.45)));
      float dMin = min(v1, v2 * 1.12);
      float vein = smoothstep(0.09 + 0.07 * min(1.0, gammaLvl), 0.014, dMin);
      float muscleTone = 0.985 + 0.025 * sin(vSkinPos.y * 8.0 + sin(vSkinPos.x * 10.0));
      baseRgb *= muscleTone;
      vec3 calmVein = baseRgb * vec3(0.76, 0.84, 0.74);
      vec3 gammaGreen = mix(vec3(0.18, 0.96, 0.24), vec3(0.68, 1.0, 0.48), clamp(gammaLvl, 0.0, 1.0));
      vec3 veinColor = mix(calmVein, gammaGreen, clamp(gammaLvl * 1.15, 0.0, 1.0));
      baseRgb = mix(baseRgb, veinColor, vein * (0.34 + 0.66 * min(1.0, gammaLvl)));
      burnEmissive = vein * clamp(gammaLvl, 0.0, 1.35);
      rimCol = mix(rimCol, vec3(0.28, 0.95, 0.32), clamp(gammaLvl * 0.8, 0.0, 1.0));
      rimStr = 0.05 + 0.08 * min(1.0, gammaLvl);
    } else if (vEmissive < -0.5) {
      float eps = 0.28;
      float h0 = keloidScale(vSkinPos);
      float hx = keloidScale(vSkinPos + vec3(eps, 0.0, 0.0)) - h0;
      float hy = keloidScale(vSkinPos + vec3(0.0, eps, 0.0)) - h0;
      float hz = keloidScale(vSkinPos + vec3(0.0, 0.0, eps)) - h0;

      // Rotate object-space bump gradient by exact limb orientation so scales never swim or shift lighting
      vec3 worldGrad = vModelRot * (vec3(hx, hy, hz) / eps);
      N = normalize(N - worldGrad * 0.50);

      // Deepen scale crevices and highlight organic charcoal-olive osteoderm mounds
      float isBurnSkin = step(-1.5, -vEmissive) * clamp(-vEmissive - 1.5, 0.0, 1.3);
      float crevice = mix(mix(0.60, 0.44, clamp(isBurnSkin, 0.0, 1.0)), 1.28, h0);
      float toneVar = 0.92 + 0.16 * sin(vSkinPos.y * 0.14 + vSkinPos.z * 0.09);
      baseRgb = baseRgb * crevice * toneVar;
      rimStr = 0.09;

      // Burning Godzilla deep-orange molten cracks & branching magma veins locked inside scale crevices!
      if (vEmissive < -1.5) {
        float burnLvl = clamp(-vEmissive - 1.5, 0.0, 1.3);
        vec3 vp = vSkinPos * 0.24;
        vec3 warp = vec3(
          sin(vp.y * 1.35 + vp.z * 0.92),
          sin(vp.z * 1.42 - vp.x * 1.14),
          cos(vp.x * 1.26 + vp.y * 1.04)
        ) * 0.72;
        float v1 = abs(sin((vp.x + warp.x) * 1.38 + 0.72 * sin((vp.y + warp.y) * 1.54)));
        float v2 = abs(cos((vp.y + warp.y) * 1.46 - 0.78 * sin((vp.z + warp.z) * 1.24)));
        float v3 = abs(sin((vp.z - warp.z) * 1.62 + 0.65 * cos((vp.x + warp.x) * 1.35)));
        float dMin = min(v1, min(v2, v3 * 1.12));
        float vein = smoothstep(0.14 + 0.12 * min(1.0, burnLvl), 0.014, dMin);
        float fineCrack = smoothstep(0.55 + 0.11 * min(1.0, burnLvl), 0.25, h0);
        float crackGlow = clamp(vein * 0.98 + fineCrack * (0.46 + 0.34 * min(1.0, burnLvl)), 0.0, 1.0) * smoothstep(0.02, 0.28, burnLvl);
        vec3 crimsonRim = vec3(0.56, 0.06, 0.008);
        vec3 deepOrange = vec3(0.98, 0.24, 0.015);
        vec3 hotTangerine = vec3(1.0, 0.48, 0.045);
        vec3 veinCol = mix(crimsonRim, deepOrange, smoothstep(0.12, 0.62, crackGlow));
        veinCol = mix(veinCol, hotTangerine, smoothstep(0.70, 1.0, crackGlow) * min(1.0, 0.55 + 0.45 * burnLvl));
        baseRgb = mix(baseRgb * 0.80, veinCol, crackGlow);
        burnEmissive = crackGlow * (0.80 + 0.25 * burnLvl);
        rimCol = mix(rimCol, vec3(0.92, 0.28, 0.04), min(1.0, burnLvl));
        rimStr = 0.14;
      }
    } else if (N.y > 0.86 && vWorldPos.y <= 0.90 && vEmissive > -0.1 && vEmissive < 0.1) {
      // Zero-elevation anti-aliased geological crater & fracture cracks on ground/road/park surfaces
      float worldPx = max(0.025, length(uCamPos - vWorldPos) * 0.0014);
      for (int zi = 0; zi < 6; zi++) {
        vec4 gz = uGammaZones[zi];
        if (gz.z <= 0.5 || gz.w <= 0.001) continue;
        vec2 rel = vWorldPos.xz - gz.xy;
        float rad = gz.z;
        if (abs(rel.x) > rad * 1.42 || abs(rel.y) > rad * 1.42) continue;
        float d = length(rel);
        float ang = atan(rel.y, rel.x);
        float wob = 1.0 + 0.095 * sin(ang * 5.0 + 0.7) + 0.055 * cos(ang * 9.0 - 1.3);
        float rn = (d * wob) / rad;
        if (rn > 1.38) continue;

        vec4 gm = uGammaZoneMeta[zi];
        float fade = clamp(gz.w, 0.0, 1.0);
        float phase = gm.y;
        float cracksOnly = gm.z;

        if (cracksOnly < 0.5) {
          // Charred obsidian-basalt blast bowl & outer soot halo + subtle concave rim normal lighting
          float scorch = smoothstep(1.26, 0.22, rn) * fade;
          float rimCurve = sin(clamp((rn - 0.30) / 0.75, 0.0, 1.0) * 3.14159) * 0.28 * fade;
          if (d > 0.15) {
            N = normalize(N - vec3(rel.x / d, 0.0, rel.y / d) * rimCurve);
          }
          baseRgb = mix(baseRgb, vec3(0.024, 0.034, 0.022), scorch * 0.90);
          float centerVent = exp(-rn * rn * 36.0) * fade * (0.85 + 0.15 * sin(phase));
          baseRgb = mix(baseRgb, vec3(0.16, 0.72, 0.22), centerVent * 0.45);
          burnEmissive = max(burnEmissive, centerVent * 0.48);
        }

        // Two-scale domain-warped Voronoi geological fracture network (no polar pinwheel singularity or ring seam)
        float baseScale = cracksOnly > 0.5 ? 0.15 : 0.046;
        vec2 wpMajor = rel * baseScale;
        vec2 warpMajor = vec2(
          sin(wpMajor.y * 1.42 + 0.45 * cos(wpMajor.x * 1.85)),
          cos(wpMajor.x * 1.50 - 0.45 * sin(wpMajor.y * 1.65))
        ) * 0.42;
        float vMajor = voronoiEdge(wpMajor + warpMajor);

        vec2 wpMinor = rel * (baseScale * 2.35) + vec2(3.7, -2.1);
        vec2 warpMinor = vec2(
          sin(wpMinor.y * 1.6 - 0.35 * cos(wpMinor.x * 1.3)),
          cos(wpMinor.x * 1.5 + 0.35 * sin(wpMinor.y * 1.4))
        ) * 0.32;
        float vMinor = voronoiEdge(wpMinor + warpMinor);

        // Inner zone shatters finely with secondary rock slabs; outer zone propagates major tectonic faults cleanly
        float innerMix = smoothstep(0.92, 0.15, rn);
        float crackDist = min(vMajor, mix(1.0, vMinor * 1.18, innerMix));

        float taper = smoothstep(1.26, 0.12, rn);
        float aa = clamp(worldPx * baseScale * 1.45, 0.008, 0.075);
        float chasmW = (0.046 + 0.018 * (1.0 - smoothstep(0.0, 1.0, rn))) * taper;
        float coreW = (0.016 + 0.008 * (1.0 - smoothstep(0.0, 1.0, rn))) * taper;

        // Energy-conserving AA width clamp keeps distant cracks continuous instead of breaking into dashed dots
        float chasmEffW = max(chasmW, aa * 0.95);
        float coreEffW = max(coreW, aa * 0.85);
        float chasmMask = smoothstep(chasmEffW + aa, max(0.0, chasmEffW - aa), crackDist) * min(1.0, chasmW / max(chasmEffW, 0.001)) * taper * fade;
        float coreMask = smoothstep(coreEffW + aa * 0.8, max(0.0, coreEffW - aa * 0.8), crackDist) * min(1.0, coreW / max(coreEffW, 0.001)) * taper * fade;

        baseRgb = mix(baseRgb, vec3(0.010, 0.016, 0.010), chasmMask * 0.95);
        vec3 magmaCol = mix(vec3(0.12, 0.82, 0.20), vec3(0.46, 1.0, 0.36), coreMask);
        baseRgb = mix(baseRgb, magmaCol, coreMask * 0.95);
        burnEmissive = max(burnEmissive, coreMask * (0.72 + 0.16 * sin(phase)));
      }
    }

    // Smooth wrap-around half-Lambert shading blends overlapping organic parts seamlessly (extra dermal wrap on Hulk skin)
    float wrapDiff = isHulk > 0.5
      ? clamp((dot(N, L) + 0.72) / 1.72, 0.0, 1.0)
      : clamp((dot(N, L) + 0.45) / 1.45, 0.0, 1.0);
    float hemi = N.y * 0.5 + 0.5;
    vec3 ambient = mix(uAmbientLow, uAmbientHigh, isHulk > 0.5 ? mix(hemi, 0.62, 0.38) : hemi);
    float alpha = vColor.a;
    vec3 shaded;
    if (vEmissive > 1.5) {
      // Soft volumetric fire/plasma falloff: incandescent center core fading smoothly to zero at polygon silhouette edges
      float ndotv = max(abs(dot(N, V)), 0.0);
      if (vEmissive >= 3.5) {
        // Axial plasma beam: normalize view normal perpendicular to cylinder axis so horizontal beams stay as solid as vertical beams
        vec3 U = normalize(vModelRot[1]);
        float vpLen = length(V - U * dot(U, V));
        float maxSpine = mix(max(vpLen, 0.03), 1.0, abs(dot(N, U)));
        ndotv = clamp(ndotv / maxSpine, 0.0, 1.0);
      }
      float radial = pow(ndotv, vEmissive >= 3.5 ? 1.45 : 1.85);
      float hotCore = pow(ndotv, vEmissive >= 3.5 ? 3.2 : 4.0);
      vec3 fireTint = mix(baseRgb, vec3(0.96, 0.995, 1.0), hotCore * 0.62);
      shaded = fireTint * (1.28 + hotCore * 1.15);
      alpha = vColor.a * radial;
    } else if (uCrystalPass > 0.5) {
      // Faceted translucent glass/mineral crystal shader (sharp specular glints, Fresnel rim & internal refraction)
      float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, 2.2);
      vec3 H = normalize(L + V);
      vec3 H2 = normalize(normalize(vec3(-L.x, abs(L.y) + 0.55, -L.z)) + V);
      float spec = pow(max(dot(N, H), 0.0), 46.0) * 1.25 + pow(max(dot(N, H2), 0.0), 20.0) * 0.45;
      float emFactor = clamp(vEmissive, 0.0, 1.2);
      float shimmer = 0.5 + 0.5 * sin(vSkinPos.x * 0.35 + vSkinPos.y * 0.22 - vSkinPos.z * 0.31);
      vec3 deepCore = mix(vec3(0.08, 0.46, 0.78), baseRgb, 0.52);
      vec3 glassBody = mix(deepCore, baseRgb * vec3(0.88, 1.02, 1.12), fresnel * 0.65 + wrapDiff * 0.35);
      vec3 glowCore = mix(vec3(0.32, 0.88, 1.0), vec3(0.92, 0.99, 1.0), shimmer * 0.45 + fresnel * 0.40);
      if (uCrystalPass > 1.5) {
        // Additive outer glass shell: only Fresnel edges + crisp facet specular glints shimmer over sky/city
        float sheen = clamp(fresnel * 0.85 + spec * 0.90, 0.0, 1.4);
        shaded = mix(glowCore, vec3(0.96, 0.99, 1.0), clamp(spec, 0.0, 1.0)) * (0.55 + emFactor * 0.85);
        alpha = vColor.a * sheen;
      } else {
        vec3 litCrystal = glassBody * (ambient * 0.85 + wrapDiff * (uLightStrength * 1.05))
          + glowCore * (emFactor * (0.48 + 0.38 * ndotv + 0.32 * fresnel))
          + vec3(0.70, 0.96, 1.0) * (fresnel * (0.45 + emFactor * 0.35))
          + vec3(0.96, 0.995, 1.0) * spec;
        shaded = litCrystal;
      }
    } else {
      float rim = pow(1.0 - max(dot(N, V), 0.0), 4.0) * rimStr;
      float emFactor = max(clamp(vEmissive, 0.0, 1.0), burnEmissive);
      vec3 lit = baseRgb * (ambient + wrapDiff * uLightStrength) + rimCol * rim * (1.0 - emFactor);
      shaded = mix(lit, baseRgb * (1.0 + emFactor * 0.9), emFactor);
    }

    float dist = length(vWorldPos - uCamPos);
    float fog = clamp((dist - uFogStart) / max(uFogRange, 1.0), 0.0, uFogMax);
    if (vEmissive >= 3.5) fog *= 0.22;
    vec3 finalRgb = mix(shaded, uFogColor, fog);
    fragColor = vec4(finalRgb, alpha);
  }`;

  const SKY_VERT = `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aPos;
  out vec2 vNdc;
  void main() {
    vNdc = aPos;
    gl_Position = vec4(aPos, 1.0, 1.0);
  }`;

  const SKY_FRAG = `#version 300 es
  precision highp float;
  in vec2 vNdc;
  uniform mat4 uInvViewProj;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform float uDay;
  uniform float uTime;
  uniform float uSunAlpha;
  uniform float uMoonAlpha;
  uniform float uStarAlpha;
  uniform float uCloudAlpha;
  out vec4 fragColor;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash(i);
    float n100 = hash(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  void main() {
    vec4 nearP = uInvViewProj * vec4(vNdc, -1.0, 1.0);
    vec4 farP = uInvViewProj * vec4(vNdc, 1.0, 1.0);
    vec3 ray = normalize(farP.xyz / farP.w - nearP.xyz / nearP.w);
    float h = ray.y;
    vec3 sky = mix(uHorizon, uZenith, smoothstep(-0.08, 0.62, h));
    sky = mix(sky, uHorizon * 0.72, smoothstep(0.02, -0.18, h));

    float sunDot = max(dot(ray, normalize(uSunDir)), 0.0);
    float sunDisk = smoothstep(0.9972, 0.9991, sunDot) * uSunAlpha;
    float sunGlow = pow(sunDot, 18.0) * 0.28 * uSunAlpha;
    sky += vec3(1.0, 0.86, 0.52) * (sunDisk * 1.35 + sunGlow);

    float moonDot = max(dot(ray, normalize(uMoonDir)), 0.0);
    float moonDisk = smoothstep(0.9978, 0.9992, moonDot) * uMoonAlpha;
    sky += vec3(0.82, 0.86, 0.95) * moonDisk;
    sky += vec3(0.35, 0.42, 0.62) * pow(moonDot, 24.0) * 0.16 * uMoonAlpha;

    if (uStarAlpha > 0.01 && h > -0.02) {
      vec3 sp = floor(ray * 180.0);
      float star = step(0.9965, hash(sp)) * uStarAlpha * smoothstep(-0.02, 0.12, h);
      sky += vec3(0.86, 0.90, 1.0) * star;
    }

    if (uCloudAlpha > 0.01 && h > 0.02) {
      vec3 cp = vec3(ray.x, ray.y * 1.6, ray.z) * 3.4 + vec3(uTime * 0.012, 0.0, uTime * 0.007);
      float clouds = noise(cp) * 0.62 + noise(cp * 2.1) * 0.38;
      float band = smoothstep(0.52, 0.74, clouds) * smoothstep(0.02, 0.18, h) * uCloudAlpha;
      vec3 cloudCol = mix(vec3(0.55, 0.60, 0.70), vec3(0.96, 0.97, 0.99), uDay);
      sky = mix(sky, cloudCol, band);
    }

    fragColor = vec4(sky, 1.0);
  }`;

  // Sculpted 1965–1975 Showa-era rounded coral / maple-leaf dorsal plate (smooth pillowed 5-lobe cauliflower silhouette)
  function createShowaFinGeometry() {
    const RINGS = 6;
    const COLS = 24;
    const vertsPerGrid = (RINGS + 1) * (COLS + 1);
    // 2 sides (+X and -X) sharing the outer rim edge positions
    const totalVerts = vertsPerGrid * 2;
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const indices = [];

    function lobeRadius(theta) {
      const t = theta / (Math.PI * 0.5); // -1 (rear) .. +1 (front)
      const env = 0.16 + 0.84 * Math.cos(t * Math.PI * 0.48);
      // 5 puffy rounded coral lobes across rear shoulder, upper rear, central crown, upper front, front spur
      const lobe = Math.pow(Math.abs(Math.cos(t * 2.5 * Math.PI)), 0.68);
      const scallop = 0.58 + 0.42 * lobe;
      const crownBias = 1.0 + 0.08 * Math.exp(-t * t * 10.0);
      return { rad: Math.min(1.04, env * scallop * crownBias), puff: 0.74 + 0.26 * lobe };
    }

    for (let s = 0; s < 2; s++) {
      const sideSign = s === 0 ? 1 : -1;
      const baseOff = s * vertsPerGrid;
      for (let r = 0; r <= RINGS; r++) {
        const phi = (r / RINGS) * Math.PI * 0.5;
        const radFrac = Math.sin(phi);
        const thickFrac = Math.cos(phi);
        for (let c = 0; c <= COLS; c++) {
          const theta = -Math.PI * 0.5 + (c / COLS) * Math.PI;
          const { rad, puff } = lobeRadius(theta);
          const rr = rad * radFrac;
          const y = 0.04 * (1 - radFrac) + rr * Math.cos(theta);
          const zSweep = -0.05 * radFrac * radFrac;
          const z = rr * Math.sin(theta) * 0.44 + zSweep;
          const x = sideSign * 0.50 * thickFrac * puff * (1.0 - 0.16 * radFrac);
          const vIdx = (baseOff + r * (COLS + 1) + c) * 3;
          pos[vIdx] = x;
          pos[vIdx + 1] = y;
          pos[vIdx + 2] = z;
        }
      }
    }

    function accumTri(a, b, c) {
      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
      const ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az;
      const vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      norm[a * 3] += nx; norm[a * 3 + 1] += ny; norm[a * 3 + 2] += nz;
      norm[b * 3] += nx; norm[b * 3 + 1] += ny; norm[b * 3 + 2] += nz;
      norm[c * 3] += nx; norm[c * 3 + 1] += ny; norm[c * 3 + 2] += nz;
      indices.push(a, b, c);
    }

    for (let s = 0; s < 2; s++) {
      const baseOff = s * vertsPerGrid;
      for (let r = 0; r < RINGS; r++) {
        for (let c = 0; c < COLS; c++) {
          const a = baseOff + r * (COLS + 1) + c;
          const b = a + (COLS + 1);
          const d = a + 1;
          const e = b + 1;
          if (s === 0) {
            accumTri(a, b, e);
            accumTri(a, e, d);
          } else {
            accumTri(a, e, b);
            accumTri(a, d, e);
          }
        }
      }
    }

    // Blend outer rim normals smoothly across +X and -X halves so coral edge has no hard seam
    for (let c = 0; c <= COLS; c++) {
      const rIdx0 = (RINGS * (COLS + 1) + c) * 3;
      const rIdx1 = (vertsPerGrid + RINGS * (COLS + 1) + c) * 3;
      const nx = norm[rIdx0] + norm[rIdx1];
      const ny = norm[rIdx0 + 1] + norm[rIdx1 + 1];
      const nz = norm[rIdx0 + 2] + norm[rIdx1 + 2];
      norm[rIdx0] = norm[rIdx1] = nx;
      norm[rIdx0 + 1] = norm[rIdx1 + 1] = ny;
      norm[rIdx0 + 2] = norm[rIdx1 + 2] = nz;
    }

    const verts = new Float32Array(totalVerts * 6);
    for (let i = 0; i < totalVerts; i++) {
      const pOff = i * 3;
      const vOff = i * 6;
      const len = Math.hypot(norm[pOff], norm[pOff + 1], norm[pOff + 2]) || 1;
      verts[vOff] = pos[pOff];
      verts[vOff + 1] = pos[pOff + 1];
      verts[vOff + 2] = pos[pOff + 2];
      verts[vOff + 3] = norm[pOff] / len;
      verts[vOff + 4] = norm[pOff + 1] / len;
      verts[vOff + 5] = norm[pOff + 2] / len;
    }
    return { verts, indices: new Uint16Array(indices) };
  }

  // Shared surface point helper for Megalon's curved beetle elytron shell & flush chevron stripes
  function sampleElytronPoint(u, v, isOuter, zLift = 0, thickMul = 1.0) {
    const halfW = 0.50 * (0.48 + 0.52 * Math.sin(Math.pow(v, 0.70) * Math.PI * 0.88)) * (1.0 - 0.84 * Math.pow(v, 3.0));
    const y = -v;
    const archZ = -0.34 * Math.sin(v * Math.PI * 0.90);
    const bellySin = Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.90);
    const uSq = u * u;
    const x = u * halfW;
    const edgePinch = 1.0 - uSq;
    const rib = 0.018 * Math.cos(u * Math.PI * 4.0) * edgePinch * bellySin;
    const dome = -(0.36 * edgePinch * bellySin) - rib;
    const z = archZ + dome - zLift + (isOuter ? 0 : 0.095 * thickMul * (0.35 + 0.65 * Math.sqrt(Math.max(0, edgePinch))));
    return [x, y, z];
  }

  // Flush 4-band burnt-orange beetle chevron carapace stripes matching createElytronGeometry curvature
  function createElytronStripesGeometry() {
    const US = 14;
    const bandVS = 4;
    const bands = [
      [0.14, 0.25],
      [0.34, 0.46],
      [0.54, 0.66],
      [0.74, 0.85]
    ];
    const vertsPerSidePerBand = (US + 1) * (bandVS + 1);
    const vertsPerBand = vertsPerSidePerBand * 2;
    const totalVerts = bands.length * vertsPerBand;
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const indices = [];

    function accumTri(a, b, c) {
      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
      const ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az;
      const vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      norm[a * 3] += nx; norm[a * 3 + 1] += ny; norm[a * 3 + 2] += nz;
      norm[b * 3] += nx; norm[b * 3 + 1] += ny; norm[b * 3 + 2] += nz;
      norm[c * 3] += nx; norm[c * 3 + 1] += ny; norm[c * 3 + 2] += nz;
      indices.push(a, b, c);
    }

    const row = US + 1;
    for (let bi = 0; bi < bands.length; bi++) {
      const [vStart, vEnd] = bands[bi];
      const bOff = bi * vertsPerBand;
      for (let s = 0; s < 2; s++) {
        const isOuter = s === 0;
        const sOff = bOff + s * vertsPerSidePerBand;
        for (let iv = 0; iv <= bandVS; iv++) {
          const tv = iv / bandVS;
          for (let iu = 0; iu <= US; iu++) {
            const u = -0.92 + (iu / US) * 1.84;
            // Subtle beetle chevron curve dipping gently down toward outer edge
            const chevronShift = 0.045 * Math.abs(u);
            const v = Math.min(0.96, vStart + (vEnd - vStart) * tv + chevronShift);
            const pt = sampleElytronPoint(u, v, isOuter, 0.022, 0.32);
            const idx = (sOff + iv * row + iu) * 3;
            pos[idx] = pt[0];
            pos[idx + 1] = pt[1];
            pos[idx + 2] = pt[2];
          }
        }
      }

      for (let iv = 0; iv < bandVS; iv++) {
        for (let iu = 0; iu < US; iu++) {
          const a0 = bOff + iv * row + iu;
          const b0 = a0 + row;
          const d0 = a0 + 1;
          const e0 = b0 + 1;
          accumTri(a0, d0, e0);
          accumTri(a0, e0, b0);

          const a1 = bOff + vertsPerSidePerBand + iv * row + iu;
          const b1 = a1 + row;
          const d1 = a1 + 1;
          const e1 = b1 + 1;
          accumTri(a1, e1, d1);
          accumTri(a1, b1, e1);
        }
      }
      // Close top/bottom bevel lips of each band so there are zero paper-thin cutouts
      for (let iu = 0; iu < US; iu++) {
        const t0 = bOff + iu, t1 = t0 + 1;
        accumTri(t0, vertsPerSidePerBand + t1, t1);
        accumTri(t0, vertsPerSidePerBand + t0, vertsPerSidePerBand + t1);
        const bm0 = bOff + bandVS * row + iu, bm1 = bm0 + 1;
        accumTri(bm0, bm1, vertsPerSidePerBand + bm1);
        accumTri(bm0, vertsPerSidePerBand + bm1, vertsPerSidePerBand + bm0);
      }
    }

    const verts = new Float32Array(totalVerts * 6);
    for (let i = 0; i < totalVerts; i++) {
      const pOff = i * 3;
      const vOff = i * 6;
      const len = Math.hypot(norm[pOff], norm[pOff + 1], norm[pOff + 2]) || 1;
      verts[vOff] = pos[pOff];
      verts[vOff + 1] = pos[pOff + 1];
      verts[vOff + 2] = pos[pOff + 2];
      verts[vOff + 3] = norm[pOff] / len;
      verts[vOff + 4] = norm[pOff + 1] / len;
      verts[vOff + 5] = norm[pOff + 2] / len;
    }
    return { verts, indices: new Uint16Array(indices) };
  }

  // Curved beetle wing-case (elytron) shell anchored at top hinge (0,0,0), sweeping downward (0..-1 in Y) with convex outer dome & concave inner shell
  function createElytronGeometry() {
    const US = 14;
    const VS = 16;
    const gridVerts = (US + 1) * (VS + 1);
    const totalVerts = gridVerts * 2;
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const indices = [];

    for (let s = 0; s < 2; s++) {
      const baseOff = s * gridVerts;
      const isOuter = s === 0;
      for (let iv = 0; iv <= VS; iv++) {
        const v = iv / VS; // 0 = top shoulder hinge, 1 = rounded lower rear tip
        const halfW = 0.50 * (0.48 + 0.52 * Math.sin(Math.pow(v, 0.70) * Math.PI * 0.88)) * (1.0 - 0.84 * Math.pow(v, 3.0));
        const y = -v;
        const archZ = -0.34 * Math.sin(v * Math.PI * 0.90);
        const bellySin = Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.90);
        for (let iu = 0; iu <= US; iu++) {
          const u = -1.0 + (iu / US) * 2.0; // -1..+1 across shell width
          const uSq = u * u;
          const x = u * halfW;
          const edgePinch = 1.0 - uSq;
          const rib = 0.022 * Math.cos(u * Math.PI * 4.0) * edgePinch * bellySin;
          const dome = -(0.36 * edgePinch * bellySin) - rib;
          const z = archZ + dome + (isOuter ? 0 : 0.095 * (0.35 + 0.65 * Math.sqrt(Math.max(0, edgePinch))));
          const idx = (baseOff + iv * (US + 1) + iu) * 3;
          pos[idx] = x;
          pos[idx + 1] = y;
          pos[idx + 2] = z;
        }
      }
    }

    function accumTri(a, b, c) {
      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
      const ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az;
      const vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      norm[a * 3] += nx; norm[a * 3 + 1] += ny; norm[a * 3 + 2] += nz;
      norm[b * 3] += nx; norm[b * 3 + 1] += ny; norm[b * 3 + 2] += nz;
      norm[c * 3] += nx; norm[c * 3 + 1] += ny; norm[c * 3 + 2] += nz;
      indices.push(a, b, c);
    }

    const row = US + 1;
    for (let iv = 0; iv < VS; iv++) {
      for (let iu = 0; iu < US; iu++) {
        // Outer shell faces -Z (back of Megalon): look at -Z -> +X right, -Y down -> CCW = a -> d -> e -> b! Wait:
        // (x+dx, y) is right (+X), (x, y-dy) is down (-Y). From -Z looking toward +Z, +X is LEFT! So (a -> b(down) -> e(left-down)) is CW; (a -> e -> d) is CCW!
        // Verify cross(pos[e]-pos[a], pos[b]-pos[a]): pos[e]-pos[a] = (+dx, -dy, 0), pos[b]-pos[a] = (0, -dy, 0) -> (+dx*-dy - 0) -> -Z!
        const a0 = iv * row + iu;
        const b0 = a0 + row;
        const d0 = a0 + 1;
        const e0 = b0 + 1;
        accumTri(a0, d0, e0);
        accumTri(a0, e0, b0);

        // Inner concave shell faces +Z (opposite winding)
        const a1 = gridVerts + a0;
        const b1 = gridVerts + b0;
        const d1 = gridVerts + d0;
        const e1 = gridVerts + e0;
        accumTri(a1, e1, d1);
        accumTri(a1, b1, e1);
      }
    }

    // Stitch perimeter walls cleanly along left/right & top/bottom edges
    for (let iv = 0; iv < VS; iv++) {
      const l0 = iv * row, l1 = (iv + 1) * row;
      accumTri(l0, l1, gridVerts + l1);
      accumTri(l0, gridVerts + l1, gridVerts + l0);

      const r0 = iv * row + US, r1 = (iv + 1) * row + US;
      accumTri(r0, gridVerts + r1, r1);
      accumTri(r0, gridVerts + r0, gridVerts + r1);
    }
    for (let iu = 0; iu < US; iu++) {
      const t0 = iu, t1 = iu + 1;
      accumTri(t0, gridVerts + t1, t1);
      accumTri(t0, gridVerts + t0, gridVerts + t1);

      const bm0 = VS * row + iu, bm1 = VS * row + iu + 1;
      accumTri(bm0, bm1, gridVerts + bm1);
      accumTri(bm0, gridVerts + bm1, gridVerts + bm0);
    }

    const verts = new Float32Array(totalVerts * 6);
    for (let i = 0; i < totalVerts; i++) {
      const pOff = i * 3;
      const vOff = i * 6;
      const len = Math.hypot(norm[pOff], norm[pOff + 1], norm[pOff + 2]) || 1;
      verts[vOff] = pos[pOff];
      verts[vOff + 1] = pos[pOff + 1];
      verts[vOff + 2] = pos[pOff + 2];
      verts[vOff + 3] = norm[pOff] / len;
      verts[vOff + 4] = norm[pOff + 1] / len;
      verts[vOff + 5] = norm[pOff + 2] / len;
    }
    return { verts, indices: new Uint16Array(indices) };
  }

  // Unit cube (-0.5..0.5) with crisp per-face flat normals (24 verts, 36 indices)
  function createBoxGeometry() {
    const p = [
      // +Z
      -0.5,-0.5, 0.5,  0,0,1,   0.5,-0.5, 0.5, 0,0,1,   0.5, 0.5, 0.5, 0,0,1,  -0.5, 0.5, 0.5, 0,0,1,
      // -Z
       0.5,-0.5,-0.5,  0,0,-1, -0.5,-0.5,-0.5, 0,0,-1, -0.5, 0.5,-0.5, 0,0,-1,  0.5, 0.5,-0.5, 0,0,-1,
      // +X
       0.5,-0.5, 0.5,  1,0,0,   0.5,-0.5,-0.5, 1,0,0,   0.5, 0.5,-0.5, 1,0,0,   0.5, 0.5, 0.5, 1,0,0,
      // -X
      -0.5,-0.5,-0.5, -1,0,0,  -0.5,-0.5, 0.5,-1,0,0,  -0.5, 0.5, 0.5,-1,0,0,  -0.5, 0.5,-0.5,-1,0,0,
      // +Y
      -0.5, 0.5, 0.5,  0,1,0,   0.5, 0.5, 0.5, 0,1,0,   0.5, 0.5,-0.5, 0,1,0,  -0.5, 0.5,-0.5, 0,1,0,
      // -Y
      -0.5,-0.5,-0.5,  0,-1,0,  0.5,-0.5,-0.5, 0,-1,0,  0.5,-0.5, 0.5, 0,-1,0, -0.5,-0.5, 0.5, 0,-1,0
    ];
    const idx = [];
    for (let f = 0; f < 6; f++) {
      const o = f * 4;
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    return { verts: new Float32Array(p), indices: new Uint16Array(idx) };
  }

  // Unit pyramid / dorsal fin (base -0.5..0.5 on XZ at y=0, apex at y=1)
  function createWedgeGeometry() {
    const verts = [];
    const indices = [];
    function pushTri(a, b, c) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const base = verts.length / 6;
      verts.push(a[0], a[1], a[2], nx, ny, nz);
      verts.push(b[0], b[1], b[2], nx, ny, nz);
      verts.push(c[0], c[1], c[2], nx, ny, nz);
      indices.push(base, base + 1, base + 2);
    }
    const bl = [-0.5, 0, 0.5], br = [0.5, 0, 0.5], tr = [0.5, 0, -0.5], tl = [-0.5, 0, -0.5];
    const tip = [0, 1, 0];
    pushTri(bl, br, tip);
    pushTri(br, tr, tip);
    pushTri(tr, tl, tip);
    pushTri(tl, bl, tip);
    pushTri(bl, tl, tr);
    pushTri(bl, tr, br);
    return { verts: new Float32Array(verts), indices: new Uint16Array(indices) };
  }

  // Faceted hexagonal quartz crystal prism (base y=0..shoulder y=0.68..sharp off-center crystal point y=1.0)
  function createCrystalGeometry() {
    const verts = [];
    const indices = [];
    function pushTri(a, b, c) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const base = verts.length / 6;
      verts.push(a[0], a[1], a[2], nx, ny, nz);
      verts.push(b[0], b[1], b[2], nx, ny, nz);
      verts.push(c[0], c[1], c[2], nx, ny, nz);
      indices.push(base, base + 1, base + 2);
    }

    const SIDES = 6;
    const radScale = [1.0, 0.94, 1.04, 0.92, 1.02, 0.96];
    const shYScale = [0.66, 0.72, 0.64, 0.71, 0.65, 0.70];
    const baseRing = [];
    const shRing = [];
    for (let i = 0; i < SIDES; i++) {
      const ang = (i / SIDES) * Math.PI * 2 + 0.18;
      const rb = 0.50 * radScale[i];
      const rs = 0.36 * radScale[i];
      baseRing.push([Math.sin(ang) * rb, 0, Math.cos(ang) * rb]);
      shRing.push([Math.sin(ang) * rs, shYScale[i], Math.cos(ang) * rs]);
    }
    const apex = [0.025, 1.0, -0.02];
    const baseCenter = [0, 0, 0];

    for (let i = 0; i < SIDES; i++) {
      const n = (i + 1) % SIDES;
      // Hexagonal shaft side quad (2 flat-shaded triangles, CCW outward)
      pushTri(baseRing[i], baseRing[n], shRing[n]);
      pushTri(baseRing[i], shRing[n], shRing[i]);
      // Pyramidal termination crystal facet
      pushTri(shRing[i], shRing[n], apex);
      // Base cap
      pushTri(baseCenter, baseRing[n], baseRing[i]);
    }
    return { verts: new Float32Array(verts), indices: new Uint16Array(indices) };
  }

  // Smooth 18-sided cylinder centered on Y (-0.5..0.5, radius 0.5)
  function createCylinderGeometry(sides = 18) {
    const verts = [];
    const indices = [];
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      const x0 = Math.cos(a0) * 0.5, z0 = Math.sin(a0) * 0.5;
      const x1 = Math.cos(a1) * 0.5, z1 = Math.sin(a1) * 0.5;
      const nx0 = Math.cos(a0), nz0 = Math.sin(a0);
      const nx1 = Math.cos(a1), nz1 = Math.sin(a1);

      const b = verts.length / 6;
      verts.push(x0, -0.5, z0, nx0, 0, nz0);
      verts.push(x1, -0.5, z1, nx1, 0, nz1);
      verts.push(x1,  0.5, z1, nx1, 0, nz1);
      verts.push(x0,  0.5, z0, nx0, 0, nz0);
      indices.push(b, b + 2, b + 1, b, b + 3, b + 2);

      // Top & bottom caps
      const tc = verts.length / 6;
      verts.push(0, 0.5, 0, 0, 1, 0, x0, 0.5, z0, 0, 1, 0, x1, 0.5, z1, 0, 1, 0);
      indices.push(tc, tc + 2, tc + 1);
      const bc = verts.length / 6;
      verts.push(0, -0.5, 0, 0, -1, 0, x0, -0.5, z0, 0, -1, 0, x1, -0.5, z1, 0, -1, 0);
      indices.push(bc, bc + 1, bc + 2);
    }
    return { verts: new Float32Array(verts), indices: new Uint16Array(indices) };
  }

  // High-poly organic curved muscle capsule (height 1.0 centered at 0, diameter 1.0, spherical endcaps)
  function createCapsuleGeometry(segs = 28, hemiRings = 6, bodyRings = 6) {
    const verts = [];
    const indices = [];
    const cylHalf = 0.36;
    const capH = 0.5 - cylHalf;
    const profile = [];

    for (let i = 0; i <= hemiRings; i++) {
      const a = -Math.PI * 0.5 + (i / hemiRings) * (Math.PI * 0.5);
      profile.push({ y: -cylHalf + Math.sin(a) * capH, r: Math.cos(a) * 0.5, ny: Math.sin(a), nr: Math.cos(a) });
    }
    for (let i = 1; i < bodyRings; i++) {
      const t = i / bodyRings;
      const swell = 1.0 + 0.02 * Math.sin(t * Math.PI);
      profile.push({ y: -cylHalf + t * (cylHalf * 2), r: 0.5 * swell, ny: 0.0, nr: 1.0 });
    }
    for (let i = 0; i <= hemiRings; i++) {
      const a = (i / hemiRings) * (Math.PI * 0.5);
      profile.push({ y: cylHalf + Math.sin(a) * capH, r: Math.cos(a) * 0.5, ny: Math.sin(a), nr: Math.cos(a) });
    }

    for (let r = 0; r < profile.length; r++) {
      const p = profile[r];
      for (let s = 0; s <= segs; s++) {
        const phi = (s / segs) * Math.PI * 2;
        const c = Math.cos(phi), sn = Math.sin(phi);
        verts.push(c * p.r, p.y, sn * p.r, c * p.nr, p.ny, sn * p.nr);
      }
    }
    const stride = segs + 1;
    for (let r = 0; r < profile.length - 1; r++) {
      for (let s = 0; s < segs; s++) {
        const a = r * stride + s;
        const b = a + 1;
        const c = (r + 1) * stride + s + 1;
        const d = (r + 1) * stride + s;
        indices.push(a, b, c, a, c, d);
      }
    }
    return { verts: new Float32Array(verts), indices: new Uint16Array(indices) };
  }

  // Smooth indexed sphere builder (shared vertices = 4x less vertex work & RAM)
  function createSphereGeometry(rings = 12, segs = 20) {
    const verts = [];
    const indices = [];
    for (let r = 0; r <= rings; r++) {
      const t = (r / rings) * Math.PI;
      const sinT = Math.sin(t);
      const cosT = Math.cos(t);
      for (let s = 0; s <= segs; s++) {
        const p = (s / segs) * Math.PI * 2;
        const nx = sinT * Math.cos(p);
        const ny = cosT;
        const nz = sinT * Math.sin(p);
        verts.push(nx * 0.5, ny * 0.5, nz * 0.5, nx, ny, nz);
      }
    }
    const stride = segs + 1;
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < segs; s++) {
        const a = r * stride + s;
        const b = a + 1;
        const c = (r + 1) * stride + s + 1;
        const d = (r + 1) * stride + s;
        indices.push(a, b, c, a, c, d);
      }
    }
    return { verts: new Float32Array(verts), indices: new Uint16Array(indices) };
  }

  // Sculpted high-detail Toho-era maple-leaf / coral dorsal fin (5 serrated peaks + beveled coral ribs)
  function createTohoFinGeometry() {
    const verts = [];
    const indices = [];
    function pushTri(a, b, c) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const base = verts.length / 6;
      verts.push(a[0], a[1], a[2], nx, ny, nz);
      verts.push(b[0], b[1], b[2], nx, ny, nz);
      verts.push(c[0], c[1], c[2], nx, ny, nz);
      indices.push(base, base + 1, base + 2);
    }

    // 13-point serrated coral/maple-leaf outline in YZ (Y up, Z forward)
    const profile = [
      [0.00,  0.46, 0.50], // front base
      [0.34,  0.48, 0.16], // front spur 1
      [0.28,  0.32, 0.18], // notch 1
      [0.64,  0.34, 0.14], // front spur 2
      [0.54,  0.16, 0.16], // notch 2
      [0.86,  0.14, 0.12], // upper front peak
      [0.78,  0.02, 0.14], // crown notch
      [1.00, -0.06, 0.10], // main jagged Toho apex
      [0.72, -0.18, 0.14], // rear notch 1
      [0.76, -0.32, 0.12], // rear spur 1
      [0.46, -0.32, 0.16], // rear notch 2
      [0.48, -0.46, 0.14], // rear spur 2
      [0.00, -0.44, 0.50]  // rear base
    ];

    // Two-tier coral ridge hub for sculpted thickness
    const midHubY = 0.28;
    const upperHubY = 0.52;

    for (let i = 0; i < profile.length - 1; i++) {
      const p0 = profile[i];
      const p1 = profile[i + 1];
      const hubY0 = p0[0] > 0.55 ? upperHubY : midHubY;
      const hubY1 = p1[0] > 0.55 ? upperHubY : midHubY;
      const hubY = (hubY0 + hubY1) * 0.5;

      const aL = [-p0[2] * 0.35, p0[0], p0[1]];
      const bL = [-p1[2] * 0.35, p1[0], p1[1]];
      const lc = [-0.42, hubY, 0.0];
      pushTri(lc, aL, bL);

      const aR = [p0[2] * 0.35, p0[0], p0[1]];
      const bR = [p1[2] * 0.35, p1[0], p1[1]];
      const rc = [0.42, hubY, 0.0];
      pushTri(rc, bR, aR);

      // Coral edge bevel
      pushTri(aL, aR, bR);
      pushTri(aL, bR, bL);
    }

    // Close base cap
    pushTri([-0.42, midHubY, 0.0], [-0.18, 0, 0.46], [0.18, 0, 0.46]);
    pushTri([-0.42, midHubY, 0.0], [0.18, 0, 0.46], [0.42, midHubY, 0.0]);
    pushTri([-0.42, midHubY, 0.0], [0.42, midHubY, 0.0], [0.18, 0, -0.44]);
    pushTri([-0.42, midHubY, 0.0], [0.18, 0, -0.44], [-0.18, 0, -0.44]);

    return { verts: new Float32Array(verts), indices: new Uint16Array(indices) };
  }

  // Smooth high-poly curved tapered claw / fang geometry (10 rings x 14 sides = 280 tris)
  function createClawGeometry(rings = 10, sides = 14) {
    const verts = [];
    const indices = [];
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      const rad = 0.5 * Math.pow(1 - t * 0.92, 0.85);
      const zOff = t * t * 0.42;
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        const c = Math.cos(a), sn = Math.sin(a);
        verts.push(c * rad, t, sn * rad + zOff, c, 0.25, sn);
      }
    }
    const stride = sides + 1;
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < sides; s++) {
        const a = r * stride + s;
        const b = a + 1;
        const c = (r + 1) * stride + s + 1;
        const d = (r + 1) * stride + s;
        indices.push(a, b, c, a, c, d);
      }
    }
    return { verts: new Float32Array(verts), indices: new Uint16Array(indices) };
  }

  // Smooth thin curved bat-wing membrane triangle (origin A=(0,0,0), edge B=(1,0,0), edge C=(0,1,0))
  function createWingTriGeometry(subdivs = 4) {
    const verts = [];
    const indices = [];
    const gridT = [];
    const gridB = [];

    for (let i = 0; i <= subdivs; i++) {
      gridT[i] = [];
      gridB[i] = [];
      for (let j = 0; j <= subdivs - i; j++) {
        let u = i / subdivs;
        let v = j / subdivs;
        const sum = u + v;
        if (sum > 0.001 && u > 0 && v > 0) {
          // Subtle concave scallop curving inward between outer wingtips while keeping bone edges straight
          const alongEdge = u / sum;
          const scallop = Math.sin(alongEdge * Math.PI) * sum * sum * 0.085;
          u *= (1 - scallop);
          v *= (1 - scallop);
        }
        const edgeFade = Math.max(0.08, 1 - sum * 0.85);
        const halfThick = 0.5 * (0.22 + 0.78 * edgeFade);
        const camber = (u > 0 && v > 0 && sum < 0.99) ? Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.14 : 0;

        gridT[i][j] = verts.length / 6;
        verts.push(u, v, halfThick + camber, 0, 0, 1);

        gridB[i][j] = verts.length / 6;
        verts.push(u, v, -halfThick + camber, 0, 0, -1);
      }
    }

    for (let i = 0; i < subdivs; i++) {
      for (let j = 0; j < subdivs - i; j++) {
        indices.push(gridT[i][j], gridT[i + 1][j], gridT[i][j + 1]);
        indices.push(gridB[i][j], gridB[i][j + 1], gridB[i + 1][j]);
        if (j + 1 <= subdivs - i - 1) {
          indices.push(gridT[i + 1][j], gridT[i + 1][j + 1], gridT[i][j + 1]);
          indices.push(gridB[i + 1][j], gridB[i][j + 1], gridB[i + 1][j + 1]);
        }
      }
    }
    return { verts: new Float32Array(verts), indices: new Uint16Array(indices) };
  }

  const FLOATS_PER_INSTANCE = 21; // 16 mat4 + 4 rgba + 1 emissive
  const STRIDE_BYTES = FLOATS_PER_INSTANCE * 4;

  class InstancedBatch {
    constructor(gl, geom, capacity) {
      this.gl = gl;
      this.capacity = capacity;
      this.count = 0;
      this.dropped = 0; // instances rejected because the batch was full (perf/debug stat)
      this.data = new Float32Array(capacity * FLOATS_PER_INSTANCE);
      this.indexCount = geom.indices.length;

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, geom.verts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);

      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);

      this.instanceVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);

      for (let col = 0; col < 4; col++) {
        const loc = 2 + col;
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, STRIDE_BYTES, col * 16);
        gl.vertexAttribDivisor(loc, 1);
      }
      gl.enableVertexAttribArray(6);
      gl.vertexAttribPointer(6, 4, gl.FLOAT, false, STRIDE_BYTES, 64);
      gl.vertexAttribDivisor(6, 1);

      gl.enableVertexAttribArray(7);
      gl.vertexAttribPointer(7, 1, gl.FLOAT, false, STRIDE_BYTES, 80);
      gl.vertexAttribDivisor(7, 1);

      gl.bindVertexArray(null);
    }

    reset() {
      this.count = 0;
      this.dropped = 0;
    }

    pushMatrix(mat, r, g, b, a = 1, emissive = 0) {
      if (this.count >= this.capacity) { this.dropped++; return; }
      const off = this.count * FLOATS_PER_INSTANCE;
      this.data.set(mat, off);
      this.data[off + 16] = r;
      this.data[off + 17] = g;
      this.data[off + 18] = b;
      this.data[off + 19] = a;
      this.data[off + 20] = emissive;
      this.count++;
    }

    flush() {
      if (this.count === 0) return;
      const gl = this.gl;
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.count * FLOATS_PER_INSTANCE));
      gl.drawElementsInstanced(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0, this.count);
    }
  }

  class Renderer3D {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
      if (!gl) {
        throw new Error('WebGL2 is required for the 3D simulator');
      }
      this.gl = gl;
      this.program = this._createProgram(VERT_SRC, FRAG_SRC);
      this.uViewProj = gl.getUniformLocation(this.program, 'uViewProj');
      this.uCamPos = gl.getUniformLocation(this.program, 'uCamPos');
      this.uFogColor = gl.getUniformLocation(this.program, 'uFogColor');
      this.uFogStart = gl.getUniformLocation(this.program, 'uFogStart');
      this.uFogRange = gl.getUniformLocation(this.program, 'uFogRange');
      this.uFogMax = gl.getUniformLocation(this.program, 'uFogMax');
      this.uLightDir = gl.getUniformLocation(this.program, 'uLightDir');
      this.uAmbientLow = gl.getUniformLocation(this.program, 'uAmbientLow');
      this.uAmbientHigh = gl.getUniformLocation(this.program, 'uAmbientHigh');
      this.uLightStrength = gl.getUniformLocation(this.program, 'uLightStrength');
      this.uCrystalPass = gl.getUniformLocation(this.program, 'uCrystalPass');
      this.uGammaZones = gl.getUniformLocation(this.program, 'uGammaZones[0]');
      this.uGammaZoneMeta = gl.getUniformLocation(this.program, 'uGammaZoneMeta[0]');
      this.gammaZones = new Float32Array(24);
      this.gammaZoneMeta = new Float32Array(24);

      this.skyProgram = this._createProgram(SKY_VERT, SKY_FRAG);
      this.uSkyInvViewProj = gl.getUniformLocation(this.skyProgram, 'uInvViewProj');
      this.uSkyCamPos = gl.getUniformLocation(this.skyProgram, 'uCamPos');
      this.uSkySunDir = gl.getUniformLocation(this.skyProgram, 'uSunDir');
      this.uSkyMoonDir = gl.getUniformLocation(this.skyProgram, 'uMoonDir');
      this.uSkyZenith = gl.getUniformLocation(this.skyProgram, 'uZenith');
      this.uSkyHorizon = gl.getUniformLocation(this.skyProgram, 'uHorizon');
      this.uSkyDay = gl.getUniformLocation(this.skyProgram, 'uDay');
      this.uSkyTime = gl.getUniformLocation(this.skyProgram, 'uTime');
      this.uSkySunAlpha = gl.getUniformLocation(this.skyProgram, 'uSunAlpha');
      this.uSkyMoonAlpha = gl.getUniformLocation(this.skyProgram, 'uMoonAlpha');
      this.uSkyStarAlpha = gl.getUniformLocation(this.skyProgram, 'uStarAlpha');
      this.uSkyCloudAlpha = gl.getUniformLocation(this.skyProgram, 'uCloudAlpha');
      this.skyVao = gl.createVertexArray();
      this.skyVbo = gl.createBuffer();
      gl.bindVertexArray(this.skyVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      this.atmosphere = {
        fog: [0.055, 0.08, 0.125],
        clear: [0.055, 0.08, 0.125],
        lightDir: [0.45, 0.85, 0.35],
        ambientLow: [0.18, 0.22, 0.30],
        ambientHigh: [0.40, 0.46, 0.58],
        lightStrength: 0.68,
        fogStart: 750,
        fogRange: 1150,
        fogMax: 0.65
      };

      this.batches = {
        box: new InstancedBatch(gl, createBoxGeometry(), 12288),
        wedge: new InstancedBatch(gl, createWedgeGeometry(), 1280),
        crystal: new InstancedBatch(gl, createCrystalGeometry(), 1024),
        cylinder: new InstancedBatch(gl, createCylinderGeometry(18), 1792),
        capsule: new InstancedBatch(gl, createCapsuleGeometry(28, 6, 6), 384),
        sphere: new InstancedBatch(gl, createSphereGeometry(10, 16), 2048),
        hiSphere: new InstancedBatch(gl, createSphereGeometry(20, 32), 512),
        tohoFin: new InstancedBatch(gl, createTohoFinGeometry(), 320),
        showaFin: new InstancedBatch(gl, createShowaFinGeometry(), 320),
        elytron: new InstancedBatch(gl, createElytronGeometry(), 128),
        elytronStripes: new InstancedBatch(gl, createElytronStripesGeometry(), 64),
        claw: new InstancedBatch(gl, createClawGeometry(6, 8), 512),
        wingTri: new InstancedBatch(gl, createWingTriGeometry(4), 256),
        glowCylinder: new InstancedBatch(gl, createCylinderGeometry(24), 256),
        glowSphere: new InstancedBatch(gl, createSphereGeometry(16, 24), 512),
        glowCrystal: new InstancedBatch(gl, createCrystalGeometry(), 512)
      };

      this.scratchMat = Mat4.create();

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    _compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile error');
      }
      return sh;
    }

    _createProgram(vs, fs) {
      const gl = this.gl;
      const p = gl.createProgram();
      gl.attachShader(p, this._compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, this._compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(p) || 'Shader link error');
      }
      return p;
    }

    setAtmosphere(state) {
      if (!state) return;
      this.atmosphere.fog = state.fog;
      this.atmosphere.clear = state.clear;
      this.atmosphere.lightDir = state.lightDir;
      this.atmosphere.ambientLow = state.ambientLow;
      this.atmosphere.ambientHigh = state.ambientHigh;
      this.atmosphere.lightStrength = state.lightStrength;
      if (state.fogStart != null) this.atmosphere.fogStart = state.fogStart;
      if (state.fogRange != null) this.atmosphere.fogRange = state.fogRange;
      if (state.fogMax != null) this.atmosphere.fogMax = state.fogMax;
    }

    beginFrame() {
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      const clear = this.atmosphere.clear;
      gl.clearColor(clear[0], clear[1], clear[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.batches.box.reset();
      this.batches.wedge.reset();
      this.batches.crystal.reset();
      this.batches.cylinder.reset();
      this.batches.capsule.reset();
      this.batches.sphere.reset();
      this.batches.hiSphere.reset();
      this.batches.tohoFin.reset();
      this.batches.showaFin.reset();
      this.batches.elytron.reset();
      this.batches.elytronStripes.reset();
      this.batches.claw.reset();
      this.batches.wingTri.reset();
      this.batches.glowCylinder.reset();
      this.batches.glowSphere.reset();
      this.batches.glowCrystal.reset();
    }

    pushShape(kind, tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      Mat4.composeYXZ(this.scratchMat, tx, ty, tz, yaw, pitch, roll, sx, sy, sz);
      this.batches[kind].pushMatrix(this.scratchMat, r, g, b, a, emissive);
    }

    pushBox(tx, ty, tz, sx, sy, sz, r, g, b, a = 1, emissive = 0, yaw = 0, pitch = 0, roll = 0) {
      this.pushShape('box', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushWedge(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      this.pushShape('wedge', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushCrystal(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0.5) {
      this.pushShape('crystal', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
      if (emissive > 0.12 && this.batches.glowCrystal) {
        this.pushShape('glowCrystal', tx, ty, tz, yaw, pitch, roll, sx * 1.05, sy * 1.03, sz * 1.05, r, g, b, 0.34, emissive);
      }
    }

    pushTohoFin(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      this.pushShape('tohoFin', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushShowaFin(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      this.pushShape('showaFin', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushElytron(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      this.pushShape('elytron', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushElytronStripes(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      this.pushShape('elytronStripes', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushClaw(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      this.pushShape('claw', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushWingTri(ax, ay, az, bx, by, bz, cx, cy, cz, thickness, r, g, b, a = 1, emissive = -1) {
      const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
      const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx = (nx / nLen) * thickness;
      ny = (ny / nLen) * thickness;
      nz = (nz / nLen) * thickness;

      const m = this.scratchMat;
      m[0] = e1x; m[1] = e1y; m[2] = e1z; m[3] = 0;
      m[4] = e2x; m[5] = e2y; m[6] = e2z; m[7] = 0;
      m[8] = nx;  m[9] = ny;  m[10] = nz; m[11] = 0;
      m[12] = ax; m[13] = ay; m[14] = az; m[15] = 1;
      this.batches.wingTri.pushMatrix(m, r, g, b, a, emissive);
    }

    pushCylinder(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      this.pushShape('cylinder', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushCapsule(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 0) {
      this.pushShape('capsule', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushSphere(tx, ty, tz, sx, sy, sz, r, g, b, a = 1, emissive = 0, yaw = 0, pitch = 0, roll = 0) {
      this.pushShape('sphere', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushHiSphere(tx, ty, tz, sx, sy, sz, r, g, b, a = 1, emissive = 0, yaw = 0, pitch = 0, roll = 0) {
      this.pushShape('hiSphere', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, emissive);
    }

    pushGlowCylinder(tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a = 1, emissive = 2.0) {
      const em = emissive >= 0.9 ? Math.max(emissive, 2.0) : emissive;
      this.pushShape('glowCylinder', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, em);
    }

    pushGlowSphere(tx, ty, tz, sx, sy, sz, r, g, b, a = 1, emissive = 2.0, yaw = 0, pitch = 0, roll = 0) {
      const em = emissive >= 0.9 ? Math.max(emissive, 2.0) : emissive;
      this.pushShape('glowSphere', tx, ty, tz, yaw, pitch, roll, sx, sy, sz, r, g, b, a, em);
    }

    drawSky(invViewProj, camX, camY, camZ, state) {
      if (!state) return;
      const gl = this.gl;
      gl.useProgram(this.skyProgram);
      gl.uniformMatrix4fv(this.uSkyInvViewProj, false, invViewProj);
      gl.uniform3f(this.uSkyCamPos, camX, camY, camZ);
      gl.uniform3f(this.uSkySunDir, state.sunDir[0], state.sunDir[1], state.sunDir[2]);
      gl.uniform3f(this.uSkyMoonDir, state.moonDir[0], state.moonDir[1], state.moonDir[2]);
      gl.uniform3f(this.uSkyZenith, state.zenith[0], state.zenith[1], state.zenith[2]);
      gl.uniform3f(this.uSkyHorizon, state.horizon[0], state.horizon[1], state.horizon[2]);
      gl.uniform1f(this.uSkyDay, state.day);
      gl.uniform1f(this.uSkyTime, state.time);
      gl.uniform1f(this.uSkySunAlpha, state.sunAlpha);
      gl.uniform1f(this.uSkyMoonAlpha, state.moonAlpha);
      gl.uniform1f(this.uSkyStarAlpha, state.starAlpha);
      gl.uniform1f(this.uSkyCloudAlpha, state.cloudAlpha);
      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(this.skyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    }

    setGammaZones(zones, meta) {
      if (zones) this.gammaZones.set(zones.subarray(0, 24));
      else this.gammaZones.fill(0);
      if (meta) this.gammaZoneMeta.set(meta.subarray(0, 24));
      else this.gammaZoneMeta.fill(0);
    }

    endFrame(viewProj, camX, camY, camZ) {
      const gl = this.gl;
      gl.useProgram(this.program);
      gl.uniformMatrix4fv(this.uViewProj, false, viewProj);
      gl.uniform3f(this.uCamPos, camX, camY, camZ);
      const fog = this.atmosphere.fog;
      const light = this.atmosphere.lightDir;
      const ambLo = this.atmosphere.ambientLow;
      const ambHi = this.atmosphere.ambientHigh;
      gl.uniform3f(this.uFogColor, fog[0], fog[1], fog[2]);
      gl.uniform1f(this.uFogStart, this.atmosphere.fogStart);
      gl.uniform1f(this.uFogRange, this.atmosphere.fogRange);
      gl.uniform1f(this.uFogMax, this.atmosphere.fogMax);
      gl.uniform3f(this.uLightDir, light[0], light[1], light[2]);
      gl.uniform3f(this.uAmbientLow, ambLo[0], ambLo[1], ambLo[2]);
      gl.uniform3f(this.uAmbientHigh, ambHi[0], ambHi[1], ambHi[2]);
      gl.uniform1f(this.uLightStrength, this.atmosphere.lightStrength);
      gl.uniform1f(this.uCrystalPass, 0.0);
      if (this.uGammaZones) gl.uniform4fv(this.uGammaZones, this.gammaZones);
      if (this.uGammaZoneMeta) gl.uniform4fv(this.uGammaZoneMeta, this.gammaZoneMeta);

      // Opaque world + Kaiju pass
      gl.depthMask(true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.batches.box.flush();
      this.batches.wedge.flush();
      this.batches.cylinder.flush();
      this.batches.capsule.flush();
      this.batches.sphere.flush();
      this.batches.hiSphere.flush();
      this.batches.tohoFin.flush();
      this.batches.showaFin.flush();
      this.batches.elytron.flush();
      this.batches.elytronStripes.flush();
      this.batches.claw.flush();
      this.batches.wingTri.flush();
      if (this.batches.crystal && this.batches.crystal.count > 0) {
        gl.uniform1f(this.uCrystalPass, 1.0);
        this.batches.crystal.flush();
        gl.uniform1f(this.uCrystalPass, 0.0);
      }

      // Additive translucent glow pass (fiery Atomic Breath, plasma plumes & glassy crystal facets)
      gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      this.batches.glowCylinder.flush();
      this.batches.glowSphere.flush();
      if (this.batches.glowCrystal && this.batches.glowCrystal.count > 0) {
        gl.uniform1f(this.uCrystalPass, 2.0);
        this.batches.glowCrystal.flush();
        gl.uniform1f(this.uCrystalPass, 0.0);
      }
      gl.depthMask(true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.bindVertexArray(null);
    }

    getStats(out = { triangles: 0, instances: 0, dropped: 0 }) {
      let tris = 0;
      let inst = 0;
      let drop = 0;
      for (const k in this.batches) {
        const b = this.batches[k];
        inst += b.count;
        drop += b.dropped;
        tris += b.count * (b.indexCount / 3);
      }
      out.triangles = tris;
      out.instances = inst;
      out.dropped = drop;
      return out;
    }
  }

  return { Renderer3D };
})();
