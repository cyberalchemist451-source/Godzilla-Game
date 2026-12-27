window.Kaiju3D = window.Kaiju3D || {};

/**
 * Biollante (1989) — Movie-faithful bio-genetic plant-kaiju colossus combining her
 * Final Beast Form (mossy rooted bulb, glowing amber nuclear belly sac, splayed giant
 * emerald fronds, 4 writhing Venus-flytrap vine tendrils, and elongated fanged crocodilian
 * maw with petal cheek-frills) with her iconic Spacebar Rose/Flower Form, folding her
 * colossal leaves into a stationary glowing crimson rose bud that fires a devastating
 * Solar Bud Hyper-Laser on B.
 */
(function () {
  const S = 1.92;
  const V = 1.22;
  const SY = S * V;
  const SKIN = -1.0;
  const SIDE_PAIR = [-1, 1];

  // 1989 Godzilla vs. Biollante botanical palette
  const MOSS_R = 0.13, MOSS_G = 0.28, MOSS_B = 0.12;     // Dark mossy-olive reptilian hide
  const DARK_R = 0.08, DARK_G = 0.17, DARK_B = 0.08;     // Deep gnarled root & vine armor
  const LEAF_R = 0.14, LEAF_G = 0.36, LEAF_B = 0.13;     // Giant veined emerald-green fronds
  const LEAF_TIP_R = 0.22, LEAF_TIP_G = 0.44, LEAF_TIP_B = 0.15;
  const VEIN_R = 0.34, VEIN_G = 0.48, VEIN_B = 0.18;     // Pale olive-chartreuse leaf ribs
  const ROSE_R = 0.84, ROSE_G = 0.12, ROSE_B = 0.24;     // Classic 1989 crimson-rose petals
  const ROSE_IN_R = 0.96, ROSE_IN_G = 0.26, ROSE_IN_B = 0.38;
  const CORE_R = 1.0, CORE_G = 0.48, CORE_B = 0.08;      // Glowing amber-orange nuclear belly sac

  window.Kaiju3D.KaijuRegistry.register({
    id: 'biollante',
    name: 'Biollante',
    title: 'Bio-Genetic Plant Colossus',
    description: '1989 botanical titan that sprouts snapping vines from the ground on Left Click, whips a 360° thorny vine cyclone on T, and folds her colossal leaves on Spacebar into a stationary Rose Flower firing a devastating Bud Laser on B.',
    capabilities: {
      canFly: false,
      canBloom: true,
      maxAltitude: 0,
      ascendSpeed: 0,
      flySpeedMultiplier: 1
    },
    stats: {
      speed: 52,
      sprintSpeedMultiplier: 1.58,
      sprintCadenceMultiplier: 1.45,
      sprintStompDpsMultiplier: 3.0,
      ramImpactDamage: 185,
      ramImpactCooldown: 0.36,
      ramShake: 6.2,
      walkCadence: Math.PI,
      radius: 64,
      height: 172,
      mouthHeight: 132,
      sweepHeight: 54,
      meleeHeight: 72,
      maxEnergy: 200,
      energyRegen: 16,
      stompDps: 115,
      footstepShake: 3.2,
      footstepShakeDuration: 0.22,
      tailSegments: 6,
      tailSegmentLength: 10,
      tailBaseY: 16,
      cameraDistanceY: 465,
      cameraDistanceZ: 415,
      cameraTargetY: 58
    },
    theme: {
      primaryColor: '#14532d',
      accentColor: '#f43f5e'
    },
    abilities: {
      beam: {
        kind: 'beam',
        beamStyle: 'bioLaser',
        key: 'B',
        id: 'biollante-bud-laser',
        name: 'Sap Spray / Bud Laser',
        description: 'In Beast Form, lob a short-range arcing spray of radioactive toxic sap that poisons the street and corrodes tanks rolling over it. In stationary Flower Form (Space), fire a long-range Rose Bud Hyper-Laser.',
        cooldown: 1.0,
        energyCost: 12,
        energyDrain: 14,
        chargeDuration: 0.34,
        fireDuration: 2.65,
        range: 340,
        beamRadius: 26,
        dps: 230,
        coreRgb: [0.95, 1.0, 0.36],
        glowRgb: [0.38, 0.94, 0.14],
        // Massive supercharged long-range Rose Bud Laser stats when closed in stationary Flower Form!
        bloomRange: 940,
        bloomBeamRadius: 38,
        bloomDps: 680,
        bloomCoreRgb: [1.0, 0.96, 0.72],
        bloomGlowRgb: [1.0, 0.18, 0.34]
      },
      sweep: {
        kind: 'vineWhip',
        key: 'T',
        id: 'vine-whip-cyclone',
        name: 'Vine Whip Cyclone',
        description: 'Lash 6 colossal thorny flytrap vines 360° around Biollante to shred everything nearby.',
        cooldown: 1.85,
        energyCost: 18,
        duration: 1.05,
        range: 295,
        verticalReach: 145,
        damage: 210,
        shake: 10.5,
        glowRgb: [0.26, 0.88, 0.30]
      },
      melee: {
        kind: 'vineSprout',
        key: 'Left Click',
        id: 'ground-vine-sprout',
        name: 'Ground Vine Eruption',
        description: 'Sprout a cluster of snapping thorny Venus-flytrap vines straight out of the ground at the cursor.',
        cooldown: 0.72,
        energyCost: 10,
        duration: 0.96,
        range: 460,
        impactRadius: 118,
        damage: 205,
        shake: 6.4,
        glowRgb: [0.26, 0.92, 0.32]
      },
      roar: {
        kind: 'roar',
        key: 'R',
        id: 'biollante-cry',
        name: 'Botanical Screech',
        description: 'Flare the petal cheek-frills and loose Biollante’s haunting resonant 1989 monster cry.',
        cooldown: 2.6,
        energyCost: 0,
        animDuration: 2.0,
        shake: 4.8
      }
    },

    render3D(renderer, kaiju, time) {
      const Wings = window.Kaiju3D.Wings;
      const bloom = Math.max(0, Math.min(1, kaiju.bloomBlend || 0));
      const beastVis = Math.max(0, 1 - bloom * 1.35);

      const roarAmt = kaiju.roarTimer > 0
        ? Math.sin((1 - kaiju.roarTimer / (kaiju.roarDuration || 1.4)) * Math.PI)
        : 0;
      const beamRatio = kaiju.beamChargeRatio || 0;
      const beamFiring = Boolean(kaiju.beamFiring);
      const beamRecovering = Boolean(kaiju.beamReleaseTimer > 0 && !kaiju.activeBeam);
      const beamGlow = beamFiring ? 1.0 : beamRecovering ? beamRatio : beamRatio;
      const budOpen = bloom * (0.18 + beamGlow * 0.68 + roarAmt * 0.25);

      const walkInt = (kaiju.walkIntensity ?? (Math.hypot(kaiju.vx, kaiju.vz) > 4 ? 1 : 0)) * (1 - bloom);
      const rawStride = Math.sin(kaiju.walkPhase);
      const sway = rawStride * walkInt;
      const bodyYaw = kaiju.yaw;
      const sinY = Math.sin(bodyYaw), cosY = Math.cos(bodyYaw);
      const rightX = cosY, rightZ = -sinY;

      const bodyX = kaiju.x + rightX * (sway * 2.2 * S);
      const bodyZ = kaiju.z + rightZ * (sway * 2.2 * S);
      const baseY = kaiju.y;
      const corePulse = 0.5 + 0.5 * Math.sin(time * 3.8);
      const idleBlend = Math.max(0, 1 - walkInt * 1.25) * Math.max(0, 1 - beamGlow * 0.7 - roarAmt * 0.7);
      const breathIn = (Math.sin(time * 1.45) * 0.5 + 0.5) * idleBlend;
      const breathExpand = 1 + breathIn * 0.048;
      const breathRise = breathIn * 1.55 * SY;

      // Ground contact shadow
      renderer.pushCylinder(bodyX, 0.45, bodyZ, 0, 0, 0, 62 * S, 0.3, 62 * S, 0.02, 0.05, 0.03, 0.48, 0);

      // =========================================================================
      // 1. MASSIVE ROOTED BULB TRUNK, CRAWLING GROUND ROOTS & GLOWING NUCLEAR SAC
      // =========================================================================
      // 8 thick gnarled crawling mossy roots radiating outward onto the pavement
      for (let r = 0; r < 8; r++) {
        const ang = bodyYaw + (r / 8) * Math.PI * 2 + 0.2;
        const rSin = Math.sin(ang), rCos = Math.cos(ang);
        const crawl = Math.sin(kaiju.walkPhase * 1.4 + r * 1.3) * 3.2 * walkInt;
        const rLen = (27 + (r % 2) * 5 + crawl) * S * (1 - bloom * 0.18);
        const midX = bodyX + rSin * (rLen * 0.58);
        const midY = baseY + (7.5 + bloom * 2.0) * SY;
        const midZ = bodyZ + rCos * (rLen * 0.58);
        const tipX = bodyX + rSin * rLen;
        const tipY = baseY + 2.2 * SY;
        const tipZ = bodyZ + rCos * rLen;
        Wings.drawBone(renderer, bodyX + rSin * (12 * S), baseY + 12 * SY, bodyZ + rCos * (12 * S), midX, midY, midZ, 5.2 * S, DARK_R, DARK_G, DARK_B, SKIN);
        Wings.drawBone(renderer, midX, midY, midZ, tipX, tipY, tipZ, 3.4 * S, MOSS_R, MOSS_G, MOSS_B, SKIN);
      }

      // Colossal bulbous plant-kaiju lower body & ribbed emerald waist
      renderer.pushHiSphere(bodyX, baseY + 18.5 * SY + breathRise * 0.35, bodyZ, 39.5 * S * (1 - bloom * 0.10) * breathExpand, 28.5 * SY * (1 + breathIn * 0.03), 42.0 * S * (1 - bloom * 0.10) * breathExpand, MOSS_R, MOSS_G, MOSS_B, 1, SKIN, bodyYaw);
      renderer.pushHiSphere(bodyX + sinY * (2.5 * S * beastVis), baseY + 32.5 * SY + breathRise, bodyZ + cosY * (2.5 * S * beastVis), 31.5 * S * (1 - bloom * 0.12) * breathExpand, 25.0 * SY * (1 + breathIn * 0.032), 33.0 * S * (1 - bloom * 0.12) * breathExpand, MOSS_R, MOSS_G, MOSS_B, 1, SKIN, bodyYaw);

      // Iconic 1989 glowing amber-orange radioactive nuclear energy sac inside her belly!
      const sacVis = Math.max(0.15, 1 - bloom * 0.65);
      const sacX = bodyX + sinY * (14.5 * S * sacVis);
      const sacY = baseY + 23.0 * SY;
      const sacZ = bodyZ + cosY * (14.5 * S * sacVis);
      renderer.pushHiSphere(
        sacX, sacY, sacZ,
        (16.5 + corePulse * 1.4) * S * sacVis, (14.5 + corePulse * 1.2) * SY * sacVis, (13.0 + corePulse * 1.2) * S * sacVis,
        CORE_R, CORE_G + corePulse * 0.18, CORE_B, 1, 0.72 + corePulse * 0.24, bodyYaw
      );
      if (renderer.pushGlowSphere && sacVis > 0.2) {
        renderer.pushGlowSphere(sacX + sinY * (3 * S), sacY, sacZ + cosY * (3 * S),
          22 * S * sacVis, 18 * SY * sacVis, 16 * S * sacVis, CORE_R, 0.44, 0.06, (0.28 + corePulse * 0.14) * sacVis, 2.0);
      }

      // =========================================================================
      // 2. 10 COLOSSAL OUTER EMERALD LEAVES / FRONDS
      //    Splayed wide in Beast Form (bloom=0) -> Fold upward into Flower Calyx (bloom=1)!
      // =========================================================================
      const leafCount = 10;
      for (let li = 0; li < leafCount; li++) {
        const ang = bodyYaw + (li / leafCount) * Math.PI * 2 + 0.15;
        const lSin = Math.sin(ang), lCos = Math.cos(ang);
        const lRightX = lCos, lRightZ = -lSin;
        const rustle = Math.sin(time * 2.4 + li * 1.1) * 0.045;

        // Hinge from wide splayed Beast Form (out=42, up=18) -> towering vertical closed Flower Form (out=18, up=66)!
        const outReach = (44.0 * (1 - bloom) + (20.5 + budOpen * 10.5) * bloom) * S;
        const tipUp = (19.5 * (1 - bloom) + (68.0 - budOpen * 5.0) * bloom + rustle * 22) * SY;
        const midOut = (27.0 * (1 - bloom) + (28.5 + budOpen * 5.5) * bloom) * S;
        const midUp = (26.0 * (1 - bloom) + 46.5 * bloom) * SY;
        const leafHalfW = (13.5 * (1 - bloom * 0.12)) * S;

        const rootX = bodyX + lSin * (14.0 * S);
        const rootY = baseY + (15.5 + (li % 2) * 2.0) * SY;
        const rootZ = bodyZ + lCos * (14.0 * S);

        const mLX = bodyX + lSin * midOut - lRightX * leafHalfW;
        const mLY = baseY + midUp;
        const mLZ = bodyZ + lCos * midOut - lRightZ * leafHalfW;

        const mRX = bodyX + lSin * midOut + lRightX * leafHalfW;
        const mRY = baseY + midUp;
        const mRZ = bodyZ + lCos * midOut + lRightZ * leafHalfW;

        const tipX = bodyX + lSin * outReach;
        const tipY = baseY + tipUp;
        const tipZ = bodyZ + lCos * outReach;

        // Twin broad veined emerald leaf blade membranes meeting cleanly along the midrib
        Wings.drawMembrane(renderer, rootX, rootY, rootZ, mLX, mLY, mLZ, tipX, tipY, tipZ, 1.35 * S, LEAF_R, LEAF_G, LEAF_B, 0.05);
        Wings.drawMembrane(renderer, rootX, rootY, rootZ, tipX, tipY, tipZ, mRX, mRY, mRZ, 1.35 * S, LEAF_TIP_R, LEAF_TIP_G, LEAF_TIP_B, 0.05);
        // Sculpted pale olive leaf midrib vein
        Wings.drawBone(renderer, rootX, rootY, rootZ, (mLX + mRX) * 0.5, midUp + baseY, (mLZ + mRZ) * 0.5, 1.15 * S, VEIN_R, VEIN_G, VEIN_B, 0.08);
        Wings.drawBone(renderer, (mLX + mRX) * 0.5, midUp + baseY, (mLZ + mRZ) * 0.5, tipX, tipY, tipZ, 0.85 * S, VEIN_R, VEIN_G, VEIN_B, 0.08);
      }

      // =========================================================================
      // 3. ROSE / FLOWER FORM CRIMSON PETAL CROWN & GLOWING LASER BUD CORE
      //    Rises & blooms majestically inside the folded leaves when Spacebar toggled!
      // =========================================================================
      const budX = bodyX;
      const budY = baseY + (52.0 + bloom * 21.0) * SY + breathRise;
      const budZ = bodyZ;
      if (kaiju.budPos) {
        kaiju.budPos.x = budX;
        kaiju.budPos.y = budY + 6 * SY;
        kaiju.budPos.z = budZ;
      }

      if (bloom > 0.06) {
        // 2 concentric rings of 6 curved crimson-scarlet rose petals (12 petals total!)
        for (let ring = 0; ring < 2; ring++) {
          const isInner = ring === 1;
          const pCount = 6;
          const pScale = bloom * (isInner ? 0.86 : 1.0);
          for (let pi = 0; pi < pCount; pi++) {
            const ang = bodyYaw + (pi / pCount) * Math.PI * 2 + (isInner ? Math.PI / 6 : 0);
            const pSin = Math.sin(ang), pCos = Math.cos(ang);
            const pRightX = pCos, pRightZ = -pSin;

            const openFlare = budOpen * (isInner ? 15.0 : 12.0);
            const rBase = (isInner ? 7.0 : 11.0) * S * pScale;
            const rMid = ((isInner ? 15.5 : 22.0) + openFlare * 0.65) * S * pScale;
            const rTip = ((isInner ? 9.5 : 15.5) + openFlare * 1.15) * S * pScale;
            const yBase = baseY + (34.0 + (isInner ? 6.0 : 0)) * SY;
            const yMid = baseY + (58.0 + bloom * 14.0 - budOpen * 2.5) * SY;
            const yTip = baseY + (68.0 + bloom * (isInner ? 21.5 : 17.5) - budOpen * 5.0) * SY;
            const pHalfW = (isInner ? 10.5 : 13.5) * S * pScale;

            const rx = bodyX + pSin * rBase, rz = bodyZ + pCos * rBase;
            const lx = bodyX + pSin * rMid - pRightX * pHalfW, lz = bodyZ + pCos * rMid - pRightZ * pHalfW;
            const rrx = bodyX + pSin * rMid + pRightX * pHalfW, rrz = bodyZ + pCos * rMid + pRightZ * pHalfW;
            const tx = bodyX + pSin * rTip, tz = bodyZ + pCos * rTip;

            const pr = isInner ? ROSE_IN_R : ROSE_R;
            const pg = isInner ? ROSE_IN_G : ROSE_G;
            const pb = isInner ? ROSE_IN_B : ROSE_B;
            const pEm = 0.22 + beamGlow * 0.58 + corePulse * 0.12;
            Wings.drawMembrane(renderer, rx, yBase, rz, lx, yMid, lz, tx, yTip, tz, 1.15 * S, pr, pg, pb, pEm);
            Wings.drawMembrane(renderer, rx, yBase, rz, tx, yTip, tz, rrx, yMid, rrz, 1.15 * S, pr * 0.94, pg * 0.92, pb * 0.96, pEm);
          }
        }

        // Blazing Solar-Crimson & Gold Laser Heart nestled right inside the top of the Rose Bud!
        const heartR = (10.5 + beamGlow * 7.5 + corePulse * 1.5) * S * bloom;
        renderer.pushHiSphere(
          budX, budY, budZ,
          heartR, heartR * 0.92, heartR,
          1.0, 0.36 + beamGlow * 0.56, 0.32 + beamGlow * 0.42, 1, 0.85 + beamGlow * 0.15, bodyYaw
        );
        if (renderer.pushGlowSphere) {
          renderer.pushGlowSphere(
            budX, budY + 4 * SY, budZ,
            heartR * (1.8 + beamGlow * 1.1), heartR * (1.7 + beamGlow * 1.0), heartR * (1.8 + beamGlow * 1.1),
            1.0, 0.22 + beamGlow * 0.50, 0.34, (0.42 + beamGlow * 0.46) * bloom, 2.0
          );
        }
      }

      // =========================================================================
      // 4. BEAST FORM: 4 WRITHING VENUS-FLYTRAP VINE TENDRILS & CROCODILIAN PLANT HEAD
      //    Gracefully tuck inside the closing rose calyx when morphing to Flower Form!
      // =========================================================================
      if (beastVis > 0.04) {
        // 4 swaying flanking thorny vine tendrils tipped with snapping toothy Venus-flytrap mouths
        for (let v = 0; v < 4; v++) {
          const side = v < 2 ? -1 : 1;
          const backIdx = v % 2;
          const phase = time * (2.6 + backIdx * 0.55) + v * 1.7;
          const baseAng = bodyYaw + side * (0.92 + backIdx * 0.55);
          const vSin = Math.sin(baseAng), vCos = Math.cos(baseAng);
          const whipBoost = kaiju.activeVineWhip ? 1.35 : 1.0;

          let px = bodyX + vSin * (19.0 * S);
          let py = baseY + (22.0 + backIdx * 7.0) * SY;
          let pz = bodyZ + vCos * (19.0 * S);

          const vSegs = 5;
          let prevX = px, prevY = py, prevZ = pz;
          let tipYaw = baseAng;
          for (let s = 1; s <= vSegs; s++) {
            const u = s / vSegs;
            const waveLat = Math.sin(phase - u * 2.4) * (10.5 * u) * S * whipBoost;
            const waveUp = Math.cos(phase * 0.85 - u * 1.9) * (6.5 * u) * SY;
            const reach = (18.0 + u * 34.0 * beastVis) * S;
            const nx = bodyX + vSin * reach + Math.cos(baseAng) * waveLat;
            const ny = baseY + (22.0 + Math.sin(u * Math.PI * 0.85) * 26.0 * beastVis + backIdx * 6.0) * SY + waveUp;
            const nz = bodyZ + vCos * reach - Math.sin(baseAng) * waveLat;
            const thick = (3.4 - u * 1.5) * S * beastVis;
            Wings.drawBone(renderer, prevX, prevY, prevZ, nx, ny, nz, thick, DARK_R, DARK_G + 0.04, DARK_B, SKIN);
            tipYaw = Math.atan2(nx - prevX, nz - prevZ);
            prevX = nx; prevY = ny; prevZ = nz;
          }
          // Snapping Venus-flytrap vine-head jaws with glowing crimson inner throat!
          const snap = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 5.2 + v * 2.1));
          renderer.pushSphere(prevX, prevY, prevZ, 5.2 * S * beastVis, 4.4 * SY * beastVis, 7.6 * S * beastVis, MOSS_R, MOSS_G, MOSS_B, 1, SKIN, tipYaw, -snap * 0.3, 0);
          renderer.pushWedge(prevX, prevY + 1.4 * SY * beastVis, prevZ, tipYaw, 1.35 - snap * 0.5, 0, 4.4 * S * beastVis, 8.2 * S * beastVis, 3.0 * SY * beastVis, LEAF_R, LEAF_G, LEAF_B, 1, 0.06);
          renderer.pushWedge(prevX, prevY - 1.2 * SY * beastVis, prevZ, tipYaw, 1.78 + snap * 0.5, 0, 4.0 * S * beastVis, 7.6 * S * beastVis, 2.6 * SY * beastVis, ROSE_R, ROSE_G, ROSE_B, 1, 0.28);
        }

        // Long sinuous armored green crocodile-plant neck rising from bulb core
        const neckSink = bloom * 34.0 * SY;
        let nx = bodyX + sinY * (4.0 * S);
        let ny = baseY + 38.0 * SY + breathRise - neckSink;
        let nz = bodyZ + cosY * (4.0 * S);
        for (let n = 0; n < 6; n++) {
          const t = n / 5;
          const swayN = Math.sin(time * 2.2 - t * 1.5) * 1.8 * S * beastVis;
          nx = bodyX + sinY * ((5.0 + t * (14.0 - roarAmt * 2.2)) * S) + rightX * swayN;
          ny = baseY + (38.0 + t * (26.0 + roarAmt * 3.5)) * SY + breathRise - neckSink;
          nz = bodyZ + cosY * ((5.0 + t * (14.0 - roarAmt * 2.2)) * S) + rightZ * swayN;
          const nr = (15.5 - t * 4.8) * S * beastVis;
          renderer.pushHiSphere(nx, ny, nz, nr, 8.8 * SY * beastVis, nr * 1.15, MOSS_R, MOSS_G, MOSS_B, 1, SKIN, bodyYaw);
          // Thorny botanical neck spines along the back of the neck
          renderer.pushWedge(nx - sinY * (nr * 0.45), ny + 1.5 * SY, nz - cosY * (nr * 0.45),
            bodyYaw, -0.75, 0, 3.2 * S * beastVis, 8.5 * S * beastVis, 5.2 * S * beastVis, DARK_R, DARK_G, DARK_B, 1, 0.04);
        }

        // Iconic 1989 Elongated Crocodilian Plant-Beast Head with Jagged Cheek Petal-Frills & Needle Fangs!
        const HS = S * 0.88 * beastVis;
        const headYaw = bodyYaw;
        const headPitch = -roarAmt * 0.34 - (beamFiring ? 0.05 : 0);
        const hpCos = Math.cos(headPitch), hpSin = Math.sin(headPitch);
        const hFwdX = sinY * hpCos, hFwdY = -hpSin, hFwdZ = cosY * hpCos;
        const hUpX = sinY * hpSin, hUpY = hpCos, hUpZ = cosY * hpSin;

        const hx = nx + hFwdX * (3.2 * HS);
        const hy = ny + 2.8 * HS + hFwdY * (3.2 * HS);
        const hz = nz + hFwdZ * (3.2 * HS);

        // Armored cranium & thorny brow crown
        renderer.pushHiSphere(hx, hy, hz, 12.2 * HS, 8.6 * HS, 15.8 * HS, MOSS_R, MOSS_G, MOSS_B, 1, SKIN, headYaw, headPitch, 0);
        // Dramatic flaring jagged green/crimson petal-frills behind both cheeks!
        for (const side of SIDE_PAIR) {
          const fAng = headYaw + side * (1.18 - roarAmt * 0.24);
          renderer.pushWedge(
            hx + rightX * (side * 6.5 * HS) - hFwdX * (2.5 * HS) + hUpX * (1.2 * HS),
            hy - hFwdY * (2.5 * HS) + hUpY * (1.2 * HS),
            hz + rightZ * (side * 6.5 * HS) - hFwdZ * (2.5 * HS) + hUpZ * (1.2 * HS),
            fAng, 0.42 + headPitch, side * 0.45,
            3.8 * HS, 15.5 * HS, 9.2 * HS, LEAF_R, LEAF_G, LEAF_B, 1, 0.06
          );
          renderer.pushWedge(
            hx + rightX * (side * 6.0 * HS) - hFwdX * (1.5 * HS) - hUpX * (1.0 * HS),
            hy - hFwdY * (1.5 * HS) - hUpY * (1.0 * HS),
            hz + rightZ * (side * 6.0 * HS) - hFwdZ * (1.5 * HS) - hUpZ * (1.0 * HS),
            fAng, 0.65 + headPitch, side * 0.55,
            2.8 * HS, 11.8 * HS, 6.8 * HS, ROSE_R, ROSE_G, ROSE_B, 1, 0.16
          );
        }

        // Elongated alligator/crocodile upper snout (iconic Biollante silhouette!)
        const snX = hx + hFwdX * (11.2 * HS) - hUpX * (0.4 * HS);
        const snY = hy + hFwdY * (11.2 * HS) - hUpY * (0.4 * HS);
        const snZ = hz + hFwdZ * (11.2 * HS) - hUpZ * (0.4 * HS);
        renderer.pushHiSphere(snX, snY, snZ, 9.4 * HS, 4.8 * HS, 18.8 * HS, MOSS_R, MOSS_G, MOSS_B, 1, SKIN, headYaw, headPitch, 0);

        // Glowing crimson-amber predator eyes set under ridged plant-scale brows
        for (const side of SIDE_PAIR) {
          renderer.pushSphere(
            hx + hFwdX * (5.8 * HS) + rightX * (side * 4.4 * HS) + hUpX * (2.4 * HS),
            hy + hFwdY * (5.8 * HS) + hUpY * (2.4 * HS),
            hz + hFwdZ * (5.8 * HS) + rightZ * (side * 4.4 * HS) + hUpZ * (2.4 * HS),
            3.8 * HS, 1.5 * HS, 5.2 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw - side * 0.2, 0.12 + headPitch, side * 0.3
          );
          renderer.pushSphere(
            hx + hFwdX * (6.6 * HS) + rightX * (side * 4.4 * HS) + hUpX * (1.4 * HS),
            hy + hFwdY * (6.6 * HS) + hUpY * (1.4 * HS),
            hz + hFwdZ * (6.6 * HS) + rightZ * (side * 4.4 * HS) + hUpZ * (1.4 * HS),
            1.9 * HS, 1.25 * HS, 2.0 * HS, 1.0, 0.34 + beamGlow * 0.4, 0.10, 1, 0.78 + beamGlow * 0.2, headYaw - side * 0.15, headPitch
          );
        }

        // 12 Pale translucent upper needle fangs lining Biollante's long crocodile jaw
        for (let t = 0; t < 6; t++) {
          const fwd = (4.2 + t * 2.7) * HS;
          const wOff = (4.4 - t * 0.35) * HS;
          for (const side of SIDE_PAIR) {
            renderer.pushClaw(
              hx + hFwdX * fwd + rightX * (side * wOff) - hUpX * (2.2 * HS),
              hy + hFwdY * fwd - hUpY * (2.2 * HS),
              hz + hFwdZ * fwd + rightZ * (side * wOff) - hUpZ * (2.2 * HS),
              headYaw, Math.PI + headPitch, 0, 0.65 * HS, 3.0 * HS, 0.65 * HS, 0.90, 0.95, 0.82, 1, 0.12
            );
          }
        }

        // Massive articulated lower crocodile jaw + glowing crimson-green maw + 10 lower needle fangs
        const jawOpen = Math.max(0.32, beamGlow * 1.1, roarAmt * 1.25);
        const jawDrop = jawOpen * 6.8 * HS;
        const jawPitch = headPitch - 0.06 + jawOpen * 0.44;
        const jawUp = -2.8 * HS - jawDrop * 0.58;
        const jx = hx + hFwdX * (9.2 * HS) + hUpX * jawUp;
        const jy = hy + hFwdY * (9.2 * HS) + hUpY * jawUp;
        const jz = hz + hFwdZ * (9.2 * HS) + hUpZ * jawUp;
        renderer.pushSphere(jx, jy, jz, 8.6 * HS, 3.2 * HS, 21.0 * HS, DARK_R, DARK_G, DARK_B, 1, SKIN, headYaw, jawPitch, 0);
        // Crimson-emerald bioluminescent throat inside jaws
        renderer.pushSphere(jx - hFwdX * (1.2 * HS) + hUpX * (1.2 * HS), jy - hFwdY * (1.2 * HS) + hUpY * (1.2 * HS), jz - hFwdZ * (1.2 * HS) + hUpZ * (1.2 * HS),
          5.6 * HS, 1.8 * HS, 14.0 * HS,
          beamGlow > 0.08 ? 0.55 : 0.68, beamGlow > 0.08 ? 0.96 : 0.16, beamGlow > 0.08 ? 0.25 : 0.24, 1, 0.30 + beamGlow * 0.70, headYaw, jawPitch, 0);

        for (let t = 0; t < 5; t++) {
          const fwd = (5.0 + t * 2.8) * HS;
          const wOff = (3.9 - t * 0.34) * HS;
          const fUp = jawUp + (1.1 + t * 0.14) * HS;
          for (const side of SIDE_PAIR) {
            renderer.pushClaw(
              hx + hFwdX * fwd + rightX * (side * wOff) + hUpX * fUp,
              hy + hFwdY * fwd + hUpY * fUp,
              hz + hFwdZ * fwd + rightZ * (side * wOff) + hUpZ * fUp,
              headYaw, jawPitch * 0.45, 0, 0.62 * HS, 2.9 * HS, 0.62 * HS, 0.90, 0.95, 0.82, 1, 0.12
            );
          }
        }

        // Anchor mouthPos inside Biollante's jaws (when Beast Form); Flower Form uses kaiju.budPos!
        if (kaiju.mouthPos) {
          kaiju.mouthPos.x = hx + hFwdX * (10.5 * HS) - hUpX * (1.5 * HS + jawDrop * 0.22);
          kaiju.mouthPos.y = hy + hFwdY * (10.5 * HS) - hUpY * (1.5 * HS + jawDrop * 0.22);
          kaiju.mouthPos.z = hz + hFwdZ * (10.5 * HS) - hUpZ * (1.5 * HS + jawDrop * 0.22);
        }
      } else if (kaiju.mouthPos) {
        // When fully closed in Flower Form, point mouthPos cleanly to budPos too
        kaiju.mouthPos.x = budX;
        kaiju.mouthPos.y = budY + 6 * SY;
        kaiju.mouthPos.z = budZ;
      }
    }
  });
})();
