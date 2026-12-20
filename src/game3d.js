window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const { CityMap3D } = window.Kaiju3D.City;
  const { MilitaryManager3D } = window.Kaiju3D.Military;
  const { Renderer3D } = window.Kaiju3D.Renderer;
  const { VFXManager3D } = window.Kaiju3D.VFX;
  const { SoundEngine } = window.Kaiju3D.SFX;
  const KaijuRegistry = window.Kaiju3D.KaijuRegistry;
  const MathUtil = window.Kaiju3D.Math;
  const { Mat4 } = MathUtil;

  const glCanvas = document.getElementById('gl-canvas');
  const overlayCanvas = document.getElementById('overlay-canvas');
  const ctx2d = overlayCanvas.getContext('2d');
  const renderer = new Renderer3D(glCanvas);

  const ui = {
    kaijuTitle: document.getElementById('kaiju-title'),
    kaijuSelect: document.getElementById('kaiju-select'),
    destructionFill: document.getElementById('destruction-fill'),
    destructionText: document.getElementById('destruction-text'),
    buildingsText: document.getElementById('buildings-text'),
    scoreText: document.getElementById('score-text'),
    energyFill: document.getElementById('energy-fill'),
    energyText: document.getElementById('energy-text'),
    altitudeStat: document.getElementById('altitude-stat'),
    altitudeText: document.getElementById('altitude-text'),
    flightHint: document.getElementById('flight-hint'),
    abilitiesBar: document.getElementById('abilities-bar'),
    musicBtn: document.getElementById('music-btn'),
    soundBtn: document.getElementById('sound-btn'),
    touchToggleBtn: document.getElementById('touch-toggle-btn'),
    resetBtn: document.getElementById('reset-btn'),
    victoryBanner: document.getElementById('victory-banner'),
    victoryScore: document.getElementById('victory-score'),
    victoryResetBtn: document.getElementById('victory-reset-btn'),
    errorBanner: document.getElementById('error-banner'),
    errorMessage: document.getElementById('error-message'),
    errorResumeBtn: document.getElementById('error-resume-btn'),
    errorResetBtn: document.getElementById('error-reset-btn'),
    perfOverlay: document.getElementById('perf-overlay'),
    touchControls: document.getElementById('touch-controls'),
    touchJoystick: document.getElementById('touch-joystick'),
    touchKnob: document.getElementById('touch-stick-knob'),
    touchBtnBeam: document.getElementById('touch-btn-beam'),
    touchBtnSweep: document.getElementById('touch-btn-sweep'),
    touchBtnMelee: document.getElementById('touch-btn-melee'),
    touchBtnRoar: document.getElementById('touch-btn-roar'),
    touchBtnSprint: document.getElementById('touch-btn-sprint'),
    touchBtnFly: document.getElementById('touch-btn-fly'),
    touchBtnDescend: document.getElementById('touch-btn-descend'),
    touchLabelSweep: document.getElementById('touch-label-sweep'),
    touchLabelMelee: document.getElementById('touch-label-melee'),
    touchLabelBeam: document.getElementById('touch-label-beam')
  };

  let city = new CityMap3D();
  const military = new MilitaryManager3D();
  const junior = window.Kaiju3D.Junior ? new window.Kaiju3D.Junior.JuniorManager3D() : null;
  const vfx = new VFXManager3D();
  const sfx = new SoundEngine();
  vfx.sfx = sfx;
  let currentKaijuId = 'godzilla';
  let kaiju = null;

  const view = { width: 1280, height: 720, zoom: 1.0 };
  const cam = { x: 0, y: 330, z: 0, targetX: 0, targetY: 20, targetZ: 0 };
  const projMat = Mat4.create();
  const viewMat = Mat4.create();
  const viewProjMat = Mat4.create();
  const invViewProjMat = Mat4.create();

  const mouse = { screenX: 640, screenY: 360, active: false };
  const rayOrigin = { x: 0, y: 0, z: 0 };
  const rayDir = { x: 0, y: -1, z: 0 };
  const aimProj = { x: 0, y: 0, visible: false };

  const pressedCodes = new Set();
  let hudBeamHeld = false;
  let mouseMeleeHeld = false;
  const abilityCardNodes = {};

  const touchState = {
    mode: 'auto', // 'auto' | 'on' | 'off'
    detected: ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches),
    active: false,
    stickPointerId: null,
    beamPointerId: null,
    meleePointerId: null,
    descendPointerId: null,
    moveX: 0,
    moveY: 0,
    beamHeld: false,
    meleeHeld: false,
    sprintToggled: false,
    descendHeld: false,
    steeringBeam: false,
    steerYaw: 0,
    touchAimOverride: false,
    aimTouches: new Map(),
    pinchDist: 0
  };

  const frameInput = { up: false, down: false, left: false, right: false, moveX: 0, moveY: 0, sprint: false, ascend: false, descend: false, beam: false, meleeHeld: false };
  const frameWorld = { city, military, junior, vfx, sfx, input: frameInput, aim: { x: 0, y: 0, z: 0 } };
  const frameShake = { x: 0, y: 0 };

  // Cached offscreen minimap to avoid redrawing 350+ rects per frame
  const minimapCache = {
    canvas: document.createElement('canvas'),
    ctx: null,
    w: 184,
    h: 122,
    lastDestroyed: -1,
    lastCity: null
  };
  minimapCache.ctx = minimapCache.canvas.getContext('2d');
  const hudCache = {
    pct: -1,
    destroyed: -1,
    total: -1,
    score: -1,
    enPct: -1,
    enText: -1,
    altText: '',
    titleText: '',
    victory: false,
    cards: {}
  };

  function populateKaijuSelector() {
    const list = KaijuRegistry.list();
    ui.kaijuSelect.innerHTML = '';
    for (const def of list) {
      const opt = document.createElement('option');
      opt.value = def.id;
      opt.textContent = def.name;
      ui.kaijuSelect.appendChild(opt);
    }
    if (list.length > 0 && !KaijuRegistry.get(currentKaijuId)) {
      currentKaijuId = list[0].id;
    }
    ui.kaijuSelect.value = currentKaijuId;
  }

  function buildAbilityHUD() {
    ui.abilitiesBar.innerHTML = '';
    for (const k of Object.keys(abilityCardNodes)) delete abilityCardNodes[k];
    hudCache.cards = {};

    const slotOrder = ['beam', 'sweep', 'melee', 'roar'];
    for (const slotKey of slotOrder) {
      const ability = kaiju.def.abilities[slotKey];
      if (!ability) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ability-card';
      btn.title = ability.description || ability.name;

      const pill = document.createElement('span');
      pill.className = 'key-pill';
      pill.textContent = ability.key || slotKey;

      const info = document.createElement('div');
      info.className = 'ability-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'ability-name';
      nameEl.textContent = ability.name;

      const metaEl = document.createElement('span');
      metaEl.className = 'ability-meta';
      const cost = ability.energyCost ?? 0;
      metaEl.textContent = cost > 0 ? `${cost} EN · Ready` : 'Emote · Ready';

      const cdBar = document.createElement('div');
      cdBar.className = 'ability-cd-bar';

      info.appendChild(nameEl);
      info.appendChild(metaEl);
      btn.appendChild(pill);
      btn.appendChild(info);
      btn.appendChild(cdBar);

      if (slotKey === 'beam') {
        btn.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          hudBeamHeld = true;
          sfx.unlock();
          updateAim3D();
          kaiju.triggerAbility('beam', frameWorld);
        });
        const releaseHudBeam = () => { hudBeamHeld = false; };
        btn.addEventListener('pointerup', releaseHudBeam);
        btn.addEventListener('pointerleave', releaseHudBeam);
        btn.addEventListener('pointercancel', releaseHudBeam);
      } else if (slotKey === 'melee' && ability.kind === 'mechaAssault') {
        btn.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          mouseMeleeHeld = true;
          frameInput.meleeHeld = true;
          sfx.unlock();
          updateAim3D();
          kaiju.triggerAbility('melee', frameWorld);
        });
        const releaseHudMelee = () => { mouseMeleeHeld = false; };
        btn.addEventListener('pointerup', releaseHudMelee);
        btn.addEventListener('pointerleave', releaseHudMelee);
        btn.addEventListener('pointercancel', releaseHudMelee);
      } else {
        btn.addEventListener('click', () => {
          sfx.unlock();
          updateAim3D();
          kaiju.triggerAbility(slotKey, frameWorld);
        });
      }

      ui.abilitiesBar.appendChild(btn);
      abilityCardNodes[slotKey] = { btn, metaEl, cdBar, ability };
    }
  }

  function spawnKaiju(kaijuId, preservePosition = false) {
    if (sfx && typeof sfx.stopBeamAudio === 'function') sfx.stopBeamAudio(0.05);
    touchState.beamHeld = false;
    touchState.beamPointerId = null;
    touchState.meleeHeld = false;
    touchState.meleePointerId = null;
    touchState.descendHeld = false;
    touchState.descendPointerId = null;
    hudBeamHeld = false;
    mouseMeleeHeld = false;
    const def = KaijuRegistry.get(kaijuId) || KaijuRegistry.list()[0];
    if (!def) throw new Error('No Kaiju registered');
    currentKaijuId = def.id;
    const spawn = preservePosition && kaiju ? { x: kaiju.x, z: kaiju.z } : city.getSpawnPoint();
    kaiju = new KaijuRegistry.KaijuInstance3D(def, spawn.x, spawn.z);

    ui.kaijuTitle.textContent = `${def.name} — ${def.title}`;
    hudCache.titleText = ui.kaijuTitle.textContent;
    ui.kaijuSelect.value = def.id;
    if (junior) junior.syncForKaiju(kaiju, city);

    const canFly = kaiju.canFly();
    const canBurrow = kaiju.canBurrow();
    const canTeleport = kaiju.canTeleport();
    const canBurn = kaiju.canBurn();
    const canBloom = kaiju.canBloom();
    const hasVertical = canFly || canBurrow;
    const hasSpaceAction = hasVertical || canTeleport || canBurn || canBloom;
    ui.altitudeStat.classList.toggle('hidden', !hasVertical);
    const altLabel = ui.altitudeStat.querySelector('.stat-label');
    if (altLabel) altLabel.textContent = canBurrow ? 'Depth' : 'Altitude';
    ui.flightHint.classList.toggle('hidden', !hasSpaceAction);
    if (hasSpaceAction) {
      ui.flightHint.innerHTML = canBurn
        ? '<span class="sep">&middot;</span> <span class="key-pill">Space</span> Burning Mode'
        : canBloom
          ? '<span class="sep">&middot;</span> <span class="key-pill">Space</span> Flower / Beast'
          : canTeleport
            ? '<span class="sep">&middot;</span> <span class="key-pill">Space</span> Teleport'
            : canBurrow
              ? '<span class="sep">&middot;</span> <span class="key-pill">Space</span> Burrow / Surface'
              : '<span class="sep">&middot;</span> <span class="key-pill">Space</span> Fly / Land';
    }
    if (ui.touchBtnFly) {
      ui.touchBtnFly.classList.toggle('hidden', !hasSpaceAction);
      ui.touchBtnFly.classList.remove('on-cooldown');
      ui.touchBtnFly.classList.remove('active-toggle');
    }

    if (ui.touchLabelSweep && def.abilities.sweep) {
      const sKind = def.abilities.sweep.kind || '';
      const sName = def.abilities.sweep.name;
      ui.touchLabelSweep.textContent = sKind === 'vineWhip' ? 'Whip'
        : sKind === 'dorsalRays' ? 'Rays'
          : sKind === 'weaponsSalvo' ? 'Salvo'
            : sKind === 'crystalEruption' ? 'Crystals'
              : sName.length > 10 ? sName.split(' ').slice(-1)[0] : sName;
    }
    if (ui.touchLabelMelee && def.abilities.melee) {
      const mKind = def.abilities.melee.kind || '';
      const mName = def.abilities.melee.name;
      ui.touchLabelMelee.textContent = mKind === 'vineSprout' ? 'Vines'
        : mKind === 'silkShot' ? 'Silk'
          : mKind === 'mechaAssault' ? 'Guns'
            : mName.split(' ').slice(-1)[0];
    }
    if (ui.touchLabelBeam && def.abilities.beam) {
      const bStyle = (def.abilities.beam.beamStyle || '').toLowerCase();
      ui.touchLabelBeam.textContent = bStyle.includes('sonic') ? 'Sonic'
        : bStyle === 'biolaser' ? 'Sap'
          : bStyle === 'minusone' ? 'Heat Ray'
            : bStyle === 'lightning' ? 'Bolt'
              : bStyle.includes('laser') ? 'Laser'
                : 'Breath';
    }
    if (ui.touchBtnBeam) {
      ui.touchBtnBeam.classList.remove('burning-active', 'bloom-active');
    }

    buildAbilityHUD();
  }

  function syncTouchVisibility() {
    const show = touchState.mode === 'on' || (touchState.mode === 'auto' && (touchState.detected || window.innerWidth <= 900));
    touchState.active = show;
    if (ui.touchControls) ui.touchControls.classList.toggle('hidden', !show);
    if (!show) {
      touchState.beamHeld = false;
      touchState.descendHeld = false;
      touchState.moveX = 0;
      touchState.moveY = 0;
      touchState.stickPointerId = null;
      if (ui.touchJoystick) ui.touchJoystick.classList.remove('active');
      if (ui.touchKnob) ui.touchKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  function resetCity() {
    city = new CityMap3D();
    frameWorld.city = city;
    minimapCache.lastCity = null;
    minimapCache.lastDestroyed = -1;
    military.clear();
    if (junior) junior.active = false;
    vfx.clear();
    hudCache.victory = false;
    ui.victoryBanner.classList.add('hidden');
    spawnKaiju(currentKaijuId, false);
    snapCamera();
  }

  function getEffectiveZoom() {
    if (!touchState.active) return view.zoom;
    const mobileScale = view.width < view.height ? 1.50 : 1.38;
    return view.zoom * mobileScale;
  }

  function snapCamera() {
    const camHeight = kaiju.def.stats.cameraDistanceY ?? 420;
    const camBack = kaiju.def.stats.cameraDistanceZ ?? 370;
    const targetY = kaiju.def.stats.cameraTargetY ?? 42;
    const effZoom = getEffectiveZoom();
    cam.targetX = kaiju.x;
    cam.targetY = kaiju.y + targetY;
    cam.targetZ = kaiju.z - 22;
    cam.x = kaiju.x;
    cam.y = kaiju.y + camHeight * effZoom;
    cam.z = kaiju.z + camBack * effZoom;
  }

  function resizeCanvases() {
    const rect = glCanvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    view.width = Math.max(320, Math.floor(rect.width));
    view.height = Math.max(240, Math.floor(rect.height));

    glCanvas.width = Math.floor(view.width * dpr);
    glCanvas.height = Math.floor(view.height * dpr);

    overlayCanvas.width = Math.floor(view.width * dpr);
    overlayCanvas.height = Math.floor(view.height * dpr);
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateMatrices() {
    const aspect = view.width / view.height;
    Mat4.perspective(projMat, Math.PI / 4, aspect, 10, 2800);
    Mat4.lookAt(
      viewMat,
      cam.x + frameShake.x,
      cam.y + frameShake.y,
      cam.z,
      cam.targetX + frameShake.x,
      cam.targetY + frameShake.y,
      cam.targetZ,
      0, 1, 0
    );
    Mat4.multiply(viewProjMat, projMat, viewMat);
    Mat4.invert(invViewProjMat, viewProjMat);
  }

  function updateAim3D() {
    frameWorld.city = city;
    if (!mouse.active) {
      frameWorld.aim.x = kaiju.x + Math.sin(kaiju.yaw) * 240;
      frameWorld.aim.y = 12;
      frameWorld.aim.z = kaiju.z + Math.cos(kaiju.yaw) * 240;
      return;
    }

    Mat4.screenToRay(mouse.screenX, mouse.screenY, view.width, view.height, invViewProjMat, rayOrigin, rayDir);

    let bestT = typeof city.raycastBuildings === 'function'
      ? city.raycastBuildings(rayOrigin.x, rayOrigin.y, rayOrigin.z, rayDir.x, rayDir.y, rayDir.z, 2600)
      : 1e9;

    if (rayDir.y < -0.001) {
      const groundT = -rayOrigin.y / rayDir.y;
      if (groundT > 0 && groundT < bestT) {
        bestT = groundT;
      }
    }

    if (bestT < 1e8) {
      frameWorld.aim.x = rayOrigin.x + rayDir.x * bestT;
      frameWorld.aim.y = Math.max(2, rayOrigin.y + rayDir.y * bestT);
      frameWorld.aim.z = rayOrigin.z + rayDir.z * bestT;
    } else {
      frameWorld.aim.x = kaiju.x + Math.sin(kaiju.yaw) * 240;
      frameWorld.aim.y = 12;
      frameWorld.aim.z = kaiju.z + Math.cos(kaiju.yaw) * 240;
    }
  }

  function updateHUD() {
    const pct = city.getDestructionPercent();
    if (pct !== hudCache.pct) {
      hudCache.pct = pct;
      ui.destructionFill.style.width = `${pct}%`;
      ui.destructionText.textContent = `${pct}%`;
    }

    if (city.destroyedBuildings !== hudCache.destroyed || city.totalBuildings !== hudCache.total) {
      hudCache.destroyed = city.destroyedBuildings;
      hudCache.total = city.totalBuildings;
      ui.buildingsText.textContent = `${city.destroyedBuildings} / ${city.totalBuildings}`;
    }

    if (city.score !== hudCache.score) {
      hudCache.score = city.score;
      ui.scoreText.textContent = city.score.toLocaleString();
    }

    const enPct = Math.round((kaiju.energy / kaiju.maxEnergy) * 100);
    const enFloor = Math.floor(kaiju.energy);
    if (enPct !== hudCache.enPct) {
      hudCache.enPct = enPct;
      ui.energyFill.style.width = `${enPct}%`;
    }
    if (enFloor !== hudCache.enText) {
      hudCache.enText = enFloor;
      ui.energyText.textContent = enFloor;
    }

    if (kaiju.canFly()) {
      const alt = `${Math.round(kaiju.y)}m`;
      if (alt !== hudCache.altText) {
        hudCache.altText = alt;
        ui.altitudeText.textContent = alt;
      }
      if (ui.touchBtnFly) {
        ui.touchBtnFly.textContent = kaiju.isFlying ? 'LAND' : 'FLY';
        ui.touchBtnFly.classList.remove('on-cooldown');
      }
      if (ui.touchBtnDescend) ui.touchBtnDescend.classList.toggle('hidden', !kaiju.isFlying && !kaiju.isAirborne());
    } else if (kaiju.canBurrow()) {
      const alt = `${Math.round(kaiju.y)}m`;
      if (alt !== hudCache.altText) {
        hudCache.altText = alt;
        ui.altitudeText.textContent = alt;
      }
      if (ui.touchBtnFly) {
        ui.touchBtnFly.textContent = kaiju.isBurrowed ? 'SURFACE' : 'BURROW';
        ui.touchBtnFly.classList.remove('on-cooldown');
      }
      if (ui.touchBtnDescend) ui.touchBtnDescend.classList.add('hidden');
    } else if (kaiju.canTeleport()) {
      if (ui.touchBtnFly) {
        const tpCd = kaiju.teleportCooldown || 0;
        const tpCost = kaiju.def.capabilities?.teleportEnergyCost ?? 12;
        ui.touchBtnFly.textContent = tpCd > 0 ? `${tpCd.toFixed(1)}s` : 'WARP';
        ui.touchBtnFly.classList.toggle('on-cooldown', tpCd > 0 || Boolean(kaiju.activeTeleport) || kaiju.energy < tpCost);
        ui.touchBtnFly.classList.remove('active-toggle');
      }
      if (ui.touchBtnDescend) ui.touchBtnDescend.classList.add('hidden');
    } else if (kaiju.canBurn()) {
      const wantTitle = kaiju.isBurning ? 'Burning Godzilla — Nuclear Meltdown' : `${kaiju.def.name} — ${kaiju.def.title}`;
      if (wantTitle !== hudCache.titleText) {
        hudCache.titleText = wantTitle;
        ui.kaijuTitle.textContent = wantTitle;
      }
      if (ui.touchBtnFly) {
        ui.touchBtnFly.textContent = kaiju.isBurning ? 'NORMAL' : 'BURN';
        ui.touchBtnFly.classList.toggle('active-toggle', Boolean(kaiju.isBurning));
        ui.touchBtnFly.classList.remove('on-cooldown');
      }
      if (ui.touchBtnDescend) ui.touchBtnDescend.classList.add('hidden');
    } else if (kaiju.canBloom()) {
      const wantTitle = kaiju.isBloomed ? 'Biollante — Rose Flower Form (Stationary)' : `${kaiju.def.name} — ${kaiju.def.title}`;
      if (wantTitle !== hudCache.titleText) {
        hudCache.titleText = wantTitle;
        ui.kaijuTitle.textContent = wantTitle;
      }
      if (ui.touchBtnFly) {
        ui.touchBtnFly.textContent = kaiju.isBloomed ? 'BEAST' : 'FLOWER';
        ui.touchBtnFly.classList.toggle('active-toggle', Boolean(kaiju.isBloomed));
        ui.touchBtnFly.classList.remove('on-cooldown');
      }
      if (ui.touchBtnDescend) ui.touchBtnDescend.classList.add('hidden');
    } else if (ui.touchBtnDescend) {
      ui.touchBtnDescend.classList.add('hidden');
    }

    if (ui.touchBtnBeam) {
      ui.touchBtnBeam.classList.toggle('pressed', Boolean(kaiju.activeBeam));
      ui.touchBtnBeam.classList.toggle('burning-active', Boolean(kaiju.isBurning));
      ui.touchBtnBeam.classList.toggle('bloom-active', Boolean(kaiju.isBloomed));
      ui.touchBtnBeam.classList.toggle('on-cooldown', !kaiju.activeBeam && ((kaiju.cooldowns.beam || 0) > 0 || kaiju.energy < (kaiju.def.abilities.beam?.energyCost || 0)));
      if (ui.touchLabelBeam) {
        if (kaiju.canBurn()) {
          ui.touchLabelBeam.textContent = kaiju.isBurning ? 'Spiral' : 'Breath';
        } else if (kaiju.canBloom()) {
          ui.touchLabelBeam.textContent = kaiju.isBloomed ? 'Laser' : 'Sap';
        }
      }
    }
    if (ui.touchBtnSprint) {
      ui.touchBtnSprint.classList.toggle('on-cooldown', Boolean(kaiju.canBloom() && kaiju.isBloomed));
    }
    if (ui.touchBtnSweep) {
      ui.touchBtnSweep.classList.toggle('on-cooldown', (kaiju.cooldowns.sweep || 0) > 0 || kaiju.energy < (kaiju.def.abilities.sweep?.energyCost || 0));
    }
    if (ui.touchBtnMelee) {
      ui.touchBtnMelee.classList.toggle('pressed', Boolean(kaiju.activeMechaFire));
      ui.touchBtnMelee.classList.toggle('on-cooldown', !kaiju.activeMechaFire && ((kaiju.cooldowns.melee || 0) > 0 || kaiju.energy < (kaiju.def.abilities.melee?.energyCost || 0)));
      if (ui.touchLabelMelee && kaiju.def.abilities.melee?.kind === 'mechaAssault') {
        const curMode = kaiju.activeMechaFire
          ? kaiju.activeMechaFire.mode
          : (((kaiju.mechaWeaponToggle || 0) % 2 === 0) ? 'guns' : 'rockets');
        ui.touchLabelMelee.textContent = curMode === 'guns' ? 'Guns' : 'Rockets';
      }
    }

    for (const [slotKey, node] of Object.entries(abilityCardNodes)) {
      const isActiveBeam = slotKey === 'beam' && kaiju.activeBeam;
      const cd = kaiju.cooldowns[slotKey] || 0;
      const maxCd = node.ability.cooldown || 1;
      const cost = node.ability.energyCost || 0;
      const isBeamSlot = node.ability.kind === 'beam';
      const cdTenth = cd > 0 ? cd.toFixed(1) : '';
      const beamStateTag = isActiveBeam ? (kaiju.beamFiring ? `active:fire:${enPct}` : 'active:charge') : null;
      const stateKey = beamStateTag || (cd > 0 ? `cd:${cdTenth}` : kaiju.energy < cost ? 'low' : 'ready');

      if (hudCache.cards[slotKey] !== stateKey) {
        hudCache.cards[slotKey] = stateKey;
        const costLabel = isBeamSlot ? 'Hold B' : cost > 0 ? `${cost} EN` : 'Emote';
        if (isActiveBeam) {
          node.btn.classList.remove('on-cooldown');
          node.metaEl.textContent = kaiju.beamFiring ? 'Firing · Release to stop' : 'Charging...';
          node.cdBar.style.width = `${Math.max(4, enPct)}%`;
        } else if (cd > 0) {
          node.btn.classList.add('on-cooldown');
          node.metaEl.textContent = `${costLabel} · ${cdTenth}s`;
          node.cdBar.style.width = `${Math.min(100, (cd / maxCd) * 100)}%`;
        } else if (kaiju.energy < cost) {
          node.btn.classList.add('on-cooldown');
          node.metaEl.textContent = `${costLabel} · Need ${cost} EN`;
          node.cdBar.style.width = '0%';
        } else {
          node.btn.classList.remove('on-cooldown');
          node.metaEl.textContent = isBeamSlot ? 'Hold · Ready' : `${costLabel} · Ready`;
          node.cdBar.style.width = '0%';
        }
      }
    }

    const won = city.totalBuildings > 0 && city.destroyedBuildings >= city.totalBuildings;
    if (won && !hudCache.victory) {
      hudCache.victory = true;
      ui.victoryBanner.classList.remove('hidden');
      ui.victoryScore.textContent = `Total Score: ${city.score.toLocaleString()}`;
    }
  }

  function drawAimReticle2D(time) {
    if (!mouse.active) return;
    Mat4.projectToScreen(frameWorld.aim.x, frameWorld.aim.y, frameWorld.aim.z, viewProjMat, view.width, view.height, aimProj);
    const rx = aimProj.visible ? aimProj.x : mouse.screenX;
    const ry = aimProj.visible ? aimProj.y : mouse.screenY;

    const pulse = 1 + Math.sin(time * 6) * 0.12;
    const color = kaiju.def.theme?.accentColor || '#38d9ff';

    ctx2d.save();
    ctx2d.translate(rx, ry);
    ctx2d.strokeStyle = color;
    ctx2d.lineWidth = 1.6;
    ctx2d.globalAlpha = 0.85;
    ctx2d.beginPath();
    ctx2d.arc(0, 0, 14 * pulse, 0, Math.PI * 2);
    ctx2d.stroke();

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx2d.beginPath();
      ctx2d.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx2d.lineTo(Math.cos(a) * 19, Math.sin(a) * 19);
      ctx2d.stroke();
    }

    ctx2d.fillStyle = color;
    ctx2d.beginPath();
    ctx2d.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.restore();
  }

  function drawMinimap2D() {
    const mobileCompact = touchState.active || view.width <= 760;
    const mapW = mobileCompact ? Math.min(126, Math.round(view.width * 0.28)) : minimapCache.w;
    const mapH = Math.round((city.depth / city.width) * mapW);
    const pad = mobileCompact ? 10 : 14;
    const x0 = view.width - mapW - pad;
    const y0 = mobileCompact ? pad : (view.height - mapH - pad);
    const sx = mapW / city.width;
    const sz = mapH / city.depth;

    if (minimapCache.lastCity !== city || minimapCache.lastDestroyed !== city.destroyedBuildings || minimapCache.h !== mapH) {
      minimapCache.h = mapH;
      minimapCache.canvas.width = mapW;
      minimapCache.canvas.height = mapH;
      minimapCache.lastCity = city;
      minimapCache.lastDestroyed = city.destroyedBuildings;

      const mctx = minimapCache.ctx;
      mctx.fillStyle = 'rgba(10, 14, 20, 0.82)';
      mctx.fillRect(0, 0, mapW, mapH);
      mctx.strokeStyle = '#334155';
      mctx.lineWidth = 1.5;
      mctx.strokeRect(0.5, 0.5, mapW - 1, mapH - 1);

      mctx.fillStyle = '#13314d';
      mctx.fillRect(0, (city.depth - city.bayDepth) * sz, mapW, city.bayDepth * sz);

      for (let i = 0; i < city.buildings.length; i++) {
        const b = city.buildings[i];
        mctx.fillStyle = b.destroyed
          ? '#252a34'
          : b.explosive
            ? '#ff8c42'
            : b.type === 'stadium'
              ? '#e2e8f0'
              : b.type === 'landmark'
                ? '#ef4444'
                : b.type === 'skyscraper'
                  ? '#60a5fa'
                  : b.type === 'commercial'
                    ? '#c084fc'
                    : b.type === 'warehouse'
                      ? '#78716c'
                      : '#94a3b8';
        mctx.fillRect(b.x * sx, b.z * sz, Math.max(2, b.w * sx), Math.max(2, b.d * sz));
      }
    }

    ctx2d.drawImage(minimapCache.canvas, x0, y0);
    if (junior) junior.renderMinimap2D(ctx2d, x0, y0, sx, sz);
    ctx2d.fillStyle = kaiju.def.theme?.accentColor || '#38d9ff';
    ctx2d.beginPath();
    ctx2d.arc(x0 + kaiju.x * sx, y0 + kaiju.z * sz, 4, 0, Math.PI * 2);
    ctx2d.fill();
  }

  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    const code = e.code;
    pressedCodes.add(code);

    if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (code === 'Space' && kaiju && kaiju.hasSpaceAbility()) {
        e.preventDefault();
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        frameInput.up = pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp');
        frameInput.down = pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown');
        frameInput.left = pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft');
        frameInput.right = pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight');
        frameInput.moveX = touchState.moveX;
        frameInput.moveY = touchState.moveY;
        updateAim3D();
        kaiju.toggleFlight(frameWorld);
      } else if (code === 'KeyB') {
        e.preventDefault();
        updateAim3D();
        kaiju.triggerAbility('beam', frameWorld);
      } else if (code === 'KeyT') {
        e.preventDefault();
        updateAim3D();
        kaiju.triggerAbility('sweep', frameWorld);
      } else if (code === 'KeyR') {
        e.preventDefault();
        updateAim3D();
        kaiju.triggerAbility('roar', frameWorld);
      } else if (code === 'KeyP' || code === 'F3') {
        e.preventDefault();
        togglePerfOverlay();
      }
    }
  }, { capture: true });

  window.addEventListener('keyup', (e) => {
    pressedCodes.delete(e.code);
  });

  const unlockAudioFromGesture = () => {
    sfx.unlock();
  };
  for (const evtName of ['touchstart', 'touchend', 'pointerup', 'mousedown', 'keydown']) {
    window.addEventListener(evtName, unlockAudioFromGesture, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && sfx.ctx) sfx.unlock();
  });

  window.addEventListener('blur', () => {
    pressedCodes.clear();
    hudBeamHeld = false;
    mouseMeleeHeld = false;
    touchState.beamHeld = false;
    touchState.beamPointerId = null;
    touchState.meleeHeld = false;
    touchState.meleePointerId = null;
    touchState.descendHeld = false;
    touchState.descendPointerId = null;
    touchState.moveX = 0;
    touchState.moveY = 0;
    touchState.stickPointerId = null;
    touchState.aimTouches.clear();
    touchState.pinchDist = 0;
    if (ui.touchJoystick) ui.touchJoystick.classList.remove('active');
    if (ui.touchKnob) ui.touchKnob.style.transform = 'translate(0px, 0px)';
  });

  function updateCanvasPointer(e) {
    const rect = glCanvas.getBoundingClientRect();
    mouse.screenX = e.clientX - rect.left;
    mouse.screenY = e.clientY - rect.top;
    mouse.active = true;
  }

  glCanvas.addEventListener('mousemove', (e) => {
    updateCanvasPointer(e);
  });

  glCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    view.zoom = MathUtil.clamp(view.zoom + e.deltaY * 0.0008, 0.65, 1.55);
  }, { passive: false });

  glCanvas.addEventListener('pointerdown', (e) => {
    sfx.unlock();
    if (e.pointerType === 'touch') {
      touchState.detected = true;
      syncTouchVisibility();
      touchState.touchAimOverride = true;
      touchState.steeringBeam = false;
      touchState.aimTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      updateCanvasPointer(e);
      if (touchState.aimTouches.size === 2) {
        const pts = Array.from(touchState.aimTouches.values());
        touchState.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
      return;
    }
    if (e.button === 0) {
      mouseMeleeHeld = true;
      frameInput.meleeHeld = true;
      updateCanvasPointer(e);
      updateAim3D();
      kaiju.triggerAbility('melee', frameWorld);
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) mouseMeleeHeld = false;
  });

  glCanvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !touchState.aimTouches.has(e.pointerId)) return;
    touchState.aimTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touchState.aimTouches.size === 2) {
      const pts = Array.from(touchState.aimTouches.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (touchState.pinchDist > 0 && dist > 0) {
        view.zoom = MathUtil.clamp(view.zoom * (touchState.pinchDist / dist), 0.65, 1.55);
      }
      touchState.pinchDist = dist;
    } else {
      touchState.touchAimOverride = true;
      touchState.steeringBeam = false;
      updateCanvasPointer(e);
    }
  });

  const endAimTouch = (e) => {
    touchState.aimTouches.delete(e.pointerId);
    if (touchState.aimTouches.size < 2) touchState.pinchDist = 0;
  };
  glCanvas.addEventListener('pointerup', endAimTouch);
  glCanvas.addEventListener('pointercancel', endAimTouch);

  // Virtual Analog Touch Joystick & Action Pad
  if (ui.touchJoystick) {
    const updateStick = (clientX, clientY) => {
      const rect = ui.touchJoystick.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = rect.width * 0.36;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, dist);
      const scale = dist > 0 ? clamped / dist : 0;
      const kx = dx * scale;
      const ky = dy * scale;
      if (ui.touchKnob) ui.touchKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
      touchState.moveX = maxR > 0 ? kx / maxR : 0;
      touchState.moveY = maxR > 0 ? ky / maxR : 0;
    };

    ui.touchJoystick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      touchState.stickPointerId = e.pointerId;
      ui.touchJoystick.classList.add('active');
      if (typeof ui.touchJoystick.setPointerCapture === 'function') {
        try { ui.touchJoystick.setPointerCapture(e.pointerId); } catch (_) {}
      }
      updateStick(e.clientX, e.clientY);
    });

    ui.touchJoystick.addEventListener('pointermove', (e) => {
      if (touchState.stickPointerId !== e.pointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    const releaseStick = (e) => {
      if (touchState.stickPointerId !== e.pointerId) return;
      touchState.stickPointerId = null;
      touchState.moveX = 0;
      touchState.moveY = 0;
      ui.touchJoystick.classList.remove('active');
      if (ui.touchKnob) ui.touchKnob.style.transform = 'translate(0px, 0px)';
    };
    ui.touchJoystick.addEventListener('pointerup', releaseStick);
    ui.touchJoystick.addEventListener('pointercancel', releaseStick);
  }

  if (ui.touchBtnBeam) {
    ui.touchBtnBeam.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      touchState.beamPointerId = e.pointerId;
      touchState.beamHeld = true;
      if (typeof ui.touchBtnBeam.setPointerCapture === 'function') {
        try { ui.touchBtnBeam.setPointerCapture(e.pointerId); } catch (_) {}
      }
      updateAim3D();
      kaiju.triggerAbility('beam', frameWorld);
    });
    const endTouchBeam = (e) => {
      if (e && touchState.beamPointerId !== null && e.pointerId !== touchState.beamPointerId) return;
      touchState.beamPointerId = null;
      touchState.beamHeld = false;
    };
    ui.touchBtnBeam.addEventListener('pointerup', endTouchBeam);
    ui.touchBtnBeam.addEventListener('pointercancel', endTouchBeam);
  }

  if (ui.touchBtnSweep) {
    ui.touchBtnSweep.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      updateAim3D();
      kaiju.triggerAbility('sweep', frameWorld);
    });
  }

  if (ui.touchBtnMelee) {
    ui.touchBtnMelee.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      touchState.meleePointerId = e.pointerId;
      touchState.meleeHeld = true;
      frameInput.meleeHeld = true;
      if (typeof ui.touchBtnMelee.setPointerCapture === 'function') {
        try { ui.touchBtnMelee.setPointerCapture(e.pointerId); } catch (_) {}
      }
      updateAim3D();
      kaiju.triggerAbility('melee', frameWorld);
    });
    const endTouchMelee = (e) => {
      if (e && touchState.meleePointerId !== null && e.pointerId !== touchState.meleePointerId) return;
      touchState.meleePointerId = null;
      touchState.meleeHeld = false;
    };
    ui.touchBtnMelee.addEventListener('pointerup', endTouchMelee);
    ui.touchBtnMelee.addEventListener('pointercancel', endTouchMelee);
  }

  if (ui.touchBtnRoar) {
    ui.touchBtnRoar.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      updateAim3D();
      kaiju.triggerAbility('roar', frameWorld);
    });
  }

  if (ui.touchBtnSprint) {
    ui.touchBtnSprint.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      touchState.sprintToggled = !touchState.sprintToggled;
      ui.touchBtnSprint.classList.toggle('active-toggle', touchState.sprintToggled);
    });
  }

  if (ui.touchBtnFly) {
    ui.touchBtnFly.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      if (kaiju && kaiju.hasSpaceAbility()) {
        frameInput.moveX = touchState.moveX;
        frameInput.moveY = touchState.moveY;
        updateAim3D();
        kaiju.toggleFlight(frameWorld);
      }
    });
  }

  if (ui.touchBtnDescend) {
    ui.touchBtnDescend.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      touchState.descendPointerId = e.pointerId;
      touchState.descendHeld = true;
      if (typeof ui.touchBtnDescend.setPointerCapture === 'function') {
        try { ui.touchBtnDescend.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });
    const endDesc = (e) => {
      if (e && touchState.descendPointerId !== null && e.pointerId !== touchState.descendPointerId) return;
      touchState.descendPointerId = null;
      touchState.descendHeld = false;
    };
    ui.touchBtnDescend.addEventListener('pointerup', endDesc);
    ui.touchBtnDescend.addEventListener('pointercancel', endDesc);
  }

  ui.musicBtn.addEventListener('click', () => {
    sfx.setMusicEnabled(!sfx.musicEnabled);
    ui.musicBtn.textContent = sfx.musicEnabled ? 'Music: On' : 'Music: Off';
    ui.musicBtn.blur();
  });

  ui.soundBtn.addEventListener('click', () => {
    sfx.setMuted(!sfx.muted);
    ui.soundBtn.textContent = sfx.muted ? 'Sound: Off' : 'Sound: On';
    ui.soundBtn.blur();
  });

  if (ui.touchToggleBtn) {
    ui.touchToggleBtn.addEventListener('click', () => {
      const order = ['auto', 'on', 'off'];
      touchState.mode = order[(order.indexOf(touchState.mode) + 1) % order.length];
      ui.touchToggleBtn.textContent = `Touch: ${touchState.mode[0].toUpperCase() + touchState.mode.slice(1)}`;
      syncTouchVisibility();
      ui.touchToggleBtn.blur();
    });
  }

    ui.kaijuSelect.addEventListener('change', (e) => {
    clearFrameError();
    spawnKaiju(e.target.value, true);
    ui.kaijuSelect.blur();
  });

  ui.resetBtn.addEventListener('click', () => {
    clearFrameError();
    resetCity();
    ui.resetBtn.blur();
  });
  ui.victoryResetBtn.addEventListener('click', resetCity);
  window.addEventListener('resize', () => {
    resizeCanvases();
    syncTouchVisibility();
  });

  // Boot & Main Loop
  populateKaijuSelector();
  spawnKaiju(currentKaijuId, false);
  resizeCanvases();
  syncTouchVisibility();
  snapCamera();
  updateMatrices();

  // Simulation step: input sampling, kaiju/military/city/vfx updates, camera follow.
  function stepSimulation(dt) {
    frameInput.up = pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp');
    frameInput.down = pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown');
    frameInput.left = pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft');
    frameInput.right = pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight');
    frameInput.moveX = touchState.moveX;
    frameInput.moveY = touchState.moveY;
    frameInput.sprint = pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight') || touchState.sprintToggled;
    frameInput.ascend = false;
    frameInput.descend = pressedCodes.has('ControlLeft') || pressedCodes.has('ControlRight') || pressedCodes.has('KeyF') || touchState.descendHeld;
    frameInput.beam = pressedCodes.has('KeyB') || hudBeamHeld || touchState.beamHeld;
    frameInput.meleeHeld = mouseMeleeHeld || touchState.meleeHeld;

    const stickMag = Math.hypot(touchState.moveX, touchState.moveY);
    const stickMoving = touchState.active && stickMag > 0.12;
    const firingAimWeapon = Boolean(kaiju.activeBeam || kaiju.activeMechaFire);
    if (stickMoving && (touchState.aimTouches.size === 0 || firingAimWeapon)) {
      touchState.touchAimOverride = false;
    }
    if (!firingAimWeapon) {
      touchState.steeringBeam = false;
      if (stickMoving && !touchState.touchAimOverride) {
        mouse.active = false;
      }
    }

    updateAim3D();

    if (touchState.active && firingAimWeapon && (stickMoving || touchState.steeringBeam)) {
      if (!touchState.steeringBeam) {
        touchState.steerYaw = kaiju.yaw;
        touchState.steeringBeam = true;
      }
      if (stickMoving) {
        const stickYaw = Math.atan2(touchState.moveX, touchState.moveY);
        touchState.steerYaw = MathUtil.turnTowards(touchState.steerYaw, stickYaw, 4.6 * dt, 11, dt);
      }
      const bAb = kaiju.activeBeam ? kaiju.activeBeam.ability : kaiju.activeMechaFire.ability;
      const maxR = (kaiju.isBloomed && bAb.bloomRange) ? bAb.bloomRange : (bAb.range || 640);
      const steerDist = MathUtil.clamp(maxR * 0.56, 220, 460);
      frameWorld.aim.x = kaiju.x + Math.sin(touchState.steerYaw) * steerDist;
      frameWorld.aim.y = 18;
      frameWorld.aim.z = kaiju.z + Math.cos(touchState.steerYaw) * steerDist;
      Mat4.projectToScreen(frameWorld.aim.x, frameWorld.aim.y, frameWorld.aim.z, viewProjMat, view.width, view.height, aimProj);
      if (aimProj.visible) {
        mouse.screenX = aimProj.x;
        mouse.screenY = aimProj.y;
        mouse.active = true;
      }
    }

    if (frameInput.beam && !kaiju.activeBeam) {
      kaiju.triggerAbility('beam', frameWorld);
    }
    // On mobile/touch, keep the kaiju stationary while firing breath so the left joystick cleanly steers aim.
    if (touchState.active && (kaiju.activeBeam || kaiju.activeMechaFire)) {
      frameInput.moveX = 0;
      frameInput.moveY = 0;
    }
    kaiju.update(dt, frameInput, frameWorld);
    if (junior) junior.update(dt, kaiju, frameWorld);
    military.update(dt, kaiju, frameWorld);
    city.update(dt, vfx);
    vfx.update(dt);

    const camHeight = kaiju.def.stats.cameraDistanceY ?? 420;
    const camBack = kaiju.def.stats.cameraDistanceZ ?? 370;
    const targetY = kaiju.def.stats.cameraTargetY ?? 42;
    const effZoom = getEffectiveZoom();
    const goalTargetX = kaiju.x;
    const goalTargetY = Math.max(0, kaiju.y) + targetY;
    const goalTargetZ = kaiju.z - 22;
    const goalCamX = kaiju.x;
    const goalCamY = Math.max(0, kaiju.y) + camHeight * effZoom;
    const goalCamZ = kaiju.z + camBack * effZoom;

    const camFollow = Math.min(1, dt * 7);
    cam.targetX = MathUtil.lerp(cam.targetX, goalTargetX, camFollow);
    cam.targetY = MathUtil.lerp(cam.targetY, goalTargetY, camFollow);
    cam.targetZ = MathUtil.lerp(cam.targetZ, goalTargetZ, camFollow);
    cam.x = MathUtil.lerp(cam.x, goalCamX, camFollow);
    cam.y = MathUtil.lerp(cam.y, goalCamY, camFollow);
    cam.z = MathUtil.lerp(cam.z, goalCamZ, camFollow);

    vfx.writeShakeOffset(frameShake);
    updateMatrices();
  }

  // Render pass: instanced WebGL scene, then 2D overlay and HUD.
  // `timing` (optional) receives per-phase CPU milliseconds for benchmarking.
  function renderScene(elapsedSec, timing) {
    const t0 = timing ? performance.now() : 0;
    const cullRadius = 760 * getEffectiveZoom();
    renderer.beginFrame();
    city.render3D(renderer, elapsedSec, kaiju.x, kaiju.z, cullRadius);
    military.render3D(renderer, elapsedSec, kaiju.x, kaiju.z, cullRadius);
    if (junior) junior.render3D(renderer, elapsedSec);
    kaiju.render3D(renderer, elapsedSec);
    vfx.render3D(renderer, kaiju.x, kaiju.z, cullRadius);
    const t1 = timing ? performance.now() : 0;
    renderer.endFrame(viewProjMat, cam.x, cam.y, cam.z);
    const t2 = timing ? performance.now() : 0;

    ctx2d.clearRect(0, 0, view.width, view.height);
    vfx.renderOverlay2D(ctx2d, viewProjMat, view.width, view.height);
    if (junior) junior.renderOverlay2D(ctx2d, viewProjMat, view.width, view.height);
    drawAimReticle2D(elapsedSec);
    drawMinimap2D();

    updateHUD();
    if (timing) {
      timing.build = t1 - t0;
      timing.submit = t2 - t1;
      timing.overlay = performance.now() - t2;
    }
  }

  const perfState = {
    visible: false,
    frames: 0,
    accumMs: 0,
    simMs: 0,
    buildMs: 0,
    submitMs: 0,
    lastReport: performance.now(),
    timing: { build: 0, submit: 0, overlay: 0 },
    stats: { triangles: 0, instances: 0, dropped: 0 }
  };

  function togglePerfOverlay(force) {
    perfState.visible = typeof force === 'boolean' ? force : !perfState.visible;
    if (ui.perfOverlay) ui.perfOverlay.classList.toggle('hidden', !perfState.visible);
    perfState.frames = 0;
    perfState.accumMs = 0;
    perfState.simMs = 0;
    perfState.buildMs = 0;
    perfState.submitMs = 0;
    perfState.lastReport = performance.now();
  }

  function updatePerfOverlay(now, simMs) {
    if (!perfState.visible || !ui.perfOverlay) return;
    perfState.frames++;
    perfState.simMs += simMs;
    perfState.buildMs += perfState.timing.build;
    perfState.submitMs += perfState.timing.submit;
    const elapsed = now - perfState.lastReport;
    if (elapsed < 250) return;
    const n = perfState.frames || 1;
    const fps = (n * 1000) / elapsed;
    const st = renderer.getStats(perfState.stats);
    const dropStr = st.dropped > 0 ? `  drop:${st.dropped}` : '';
    ui.perfOverlay.textContent =
      `${fps.toFixed(0)} FPS (${(elapsed / n).toFixed(1)} ms)\n` +
      `tris:${(st.triangles / 1000).toFixed(1)}k  inst:${st.instances}${dropStr}\n` +
      `sim:${(perfState.simMs / n).toFixed(1)}  bld:${(perfState.buildMs / n).toFixed(1)}  gpu:${(perfState.submitMs / n).toFixed(1)}`;
    perfState.frames = 0;
    perfState.simMs = 0;
    perfState.buildMs = 0;
    perfState.submitMs = 0;
    perfState.lastReport = now;
  }

  // Dev/benchmark hooks (see bench_cdp.mjs). Harmless in normal play.
  window.Kaiju3D.debug = {
    get kaiju() { return kaiju; },
    get city() { return city; },
    renderer, military, junior, vfx, sfx, frameWorld, frameInput, pressedCodes,
    setMouseMeleeHeld(v) { mouseMeleeHeld = Boolean(v); },
    togglePerf: togglePerfOverlay,
    spawnKaiju, resetCity, snapCamera, updateAim3D, stepSimulation, renderScene
  };

  function clearFrameError() {
    loopPaused = false;
    if (ui.errorBanner) ui.errorBanner.classList.add('hidden');
  }

  function reportFrameError(err) {
    loopPaused = true;
    console.error('[Kaiju3D] Frame error:', err);
    if (ui.errorMessage) {
      const msg = (err && err.message) ? err.message : String(err);
      ui.errorMessage.textContent = `${currentKaijuId}: ${msg}`;
    }
    if (ui.errorBanner) ui.errorBanner.classList.remove('hidden');
  }

  if (ui.errorResumeBtn) ui.errorResumeBtn.addEventListener('click', clearFrameError);
  if (ui.errorResetBtn) ui.errorResetBtn.addEventListener('click', () => { clearFrameError(); resetCity(); });

  let loopPaused = false;
  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!loopPaused && !document.hidden) {
      try {
        const t0 = perfState.visible ? performance.now() : 0;
        stepSimulation(dt);
        const t1 = perfState.visible ? performance.now() : 0;
        renderScene(now / 1000, perfState.visible ? perfState.timing : null);
        if (perfState.visible) updatePerfOverlay(now, t1 - t0);
      } catch (err) {
        reportFrameError(err);
      }
    }

    requestAnimationFrame(frame);
  }

  if (!window.Kaiju3D.BENCH) {
    requestAnimationFrame(frame);
  }
})();
