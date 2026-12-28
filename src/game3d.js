window.Kaiju3D = window.Kaiju3D || {};

(function () {
  const { CityMap3D } = window.Kaiju3D.City;
  const { MilitaryManager3D } = window.Kaiju3D.Military;
  const { SoldierManager3D } = window.Kaiju3D.Soldiers;
  const { Renderer3D } = window.Kaiju3D.Renderer;
  const { SkyCycle3D } = window.Kaiju3D.Sky;
  const { VFXManager3D } = window.Kaiju3D.VFX;
  const { SoundEngine } = window.Kaiju3D.SFX;
  const KaijuRegistry = window.Kaiju3D.KaijuRegistry;
  const HumanRegistry = window.Kaiju3D.HumanRegistry;
  const MathUtil = window.Kaiju3D.Math;
  const { Mat4 } = MathUtil;

  const glCanvas = document.getElementById('gl-canvas');
  const overlayCanvas = document.getElementById('overlay-canvas');
  const ctx2d = overlayCanvas.getContext('2d');
  const renderer = new Renderer3D(glCanvas);

  const ui = {
    kaijuTitle: document.getElementById('kaiju-title'),
    kaijuSelect: document.getElementById('kaiju-select'),
    humanSelect: document.getElementById('human-select'),
    kaijuPickerBtn: document.getElementById('kaiju-picker-btn'),
    kaijuPickerMenu: document.getElementById('kaiju-picker-menu'),
    humanPickerBtn: document.getElementById('human-picker-btn'),
    humanPickerMenu: document.getElementById('human-picker-menu'),
    destructionFill: document.getElementById('destruction-fill'),
    destructionText: document.getElementById('destruction-text'),
    buildingsText: document.getElementById('buildings-text'),
    scoreText: document.getElementById('score-text'),
    energyFill: document.getElementById('energy-fill'),
    energyText: document.getElementById('energy-text'),
    altitudeStat: document.getElementById('altitude-stat'),
    altitudeText: document.getElementById('altitude-text'),
    musicBtn: document.getElementById('music-btn'),
    soundBtn: document.getElementById('sound-btn'),
    skyBtn: document.getElementById('sky-btn'),
    touchToggleBtn: document.getElementById('touch-toggle-btn'),
    camLockBtn: document.getElementById('cam-lock-btn'),
    controlsBtn: document.getElementById('controls-btn'),
    controlsModal: document.getElementById('controls-modal'),
    controlsModalTitle: document.getElementById('controls-modal-title'),
    controlsMoveList: document.getElementById('controls-move-list'),
    controlsAbilityList: document.getElementById('controls-ability-list'),
    controlsCloseBtn: document.getElementById('controls-close-btn'),
    controlsResumeBtn: document.getElementById('controls-resume-btn'),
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
    touchStrafeRow: document.getElementById('touch-strafe-row'),
    touchBtnStrafeLeft: document.getElementById('touch-btn-strafe-left'),
    touchBtnStrafeRight: document.getElementById('touch-btn-strafe-right'),
    touchBtnBeam: document.getElementById('touch-btn-beam'),
    touchBtnSweep: document.getElementById('touch-btn-sweep'),
    touchBtnMelee: document.getElementById('touch-btn-melee'),
    touchBtnRoar: document.getElementById('touch-btn-roar'),
    touchBtnSprint: document.getElementById('touch-btn-sprint'),
    touchBtnGrab: document.getElementById('touch-btn-grab'),
    touchBtnFly: document.getElementById('touch-btn-fly'),
    touchBtnDescend: document.getElementById('touch-btn-descend'),
    touchBtnChest: document.getElementById('touch-btn-chest'),
    touchLabelSweep: document.getElementById('touch-label-sweep'),
    touchLabelMelee: document.getElementById('touch-label-melee'),
    touchLabelBeam: document.getElementById('touch-label-beam')
  };

  let city = new CityMap3D();
  const military = new MilitaryManager3D();
  const soldiers = new SoldierManager3D();
  const junior = window.Kaiju3D.Junior ? new window.Kaiju3D.Junior.JuniorManager3D() : null;
  const vfx = new VFXManager3D();
  const sky = new SkyCycle3D();
  const sfx = new SoundEngine();
  const KAIJU_BASE_ATMOS = {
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
  const HUMAN_FOG = {
    fogStart: 105,
    fogRange: 340,
    fogMax: 0.9
  };

  function mix3(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    ];
  }

  function blendSkyAtmosphere(state) {
    const humanMix = Math.max(0, Math.min(1, scaleBlend));
    const kaijuMix = 0.28;
    const t = kaijuMix + (1 - kaijuMix) * humanMix;
    return {
      fog: mix3(KAIJU_BASE_ATMOS.fog, state.fog, t),
      clear: mix3(KAIJU_BASE_ATMOS.clear, state.clear, t),
      lightDir: mix3(KAIJU_BASE_ATMOS.lightDir, state.lightDir, t),
      ambientLow: mix3(KAIJU_BASE_ATMOS.ambientLow, state.ambientLow, t),
      ambientHigh: mix3(KAIJU_BASE_ATMOS.ambientHigh, state.ambientHigh, t),
      lightStrength: KAIJU_BASE_ATMOS.lightStrength + (state.lightStrength - KAIJU_BASE_ATMOS.lightStrength) * t,
      fogStart: KAIJU_BASE_ATMOS.fogStart + (HUMAN_FOG.fogStart - KAIJU_BASE_ATMOS.fogStart) * humanMix,
      fogRange: KAIJU_BASE_ATMOS.fogRange + (HUMAN_FOG.fogRange - KAIJU_BASE_ATMOS.fogRange) * humanMix,
      fogMax: KAIJU_BASE_ATMOS.fogMax + (HUMAN_FOG.fogMax - KAIJU_BASE_ATMOS.fogMax) * humanMix
    };
  }
  vfx.sfx = sfx;
  let currentKaijuId = 'godzilla';
  let currentHumanId = '';
  let playScale = 'kaiju';
  let kaiju = null;
  let cameraNear = 10;
  let scaleBlend = 0;
  let scaleBlendTarget = 0;
  renderer.setAtmosphere(blendSkyAtmosphere(sky.state));
  let humanCamLocked = true;
  let humanCamYaw = Math.PI;
  let humanCamPitch = 0;
  let humanCamLookYaw = 0;
  const lastKaijuCam = { y: 420, z: 370, targetY: 42, back: 22 };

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
  let mouseShootHeld = false;
  let hudChestHeld = false;
  let controlsOpen = false;
  let controlsNeedsRender = false;

  const touchState = {
    mode: 'auto', // 'auto' | 'on' | 'off'
    detected: ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches),
    active: false,
    stickPointerId: null,
    beamPointerId: null,
    meleePointerId: null,
    descendPointerId: null,
    flyPointerId: null,
    chestPointerId: null,
    strafeLeftPointerId: null,
    strafeRightPointerId: null,
    moveX: 0,
    moveY: 0,
    beamHeld: false,
    meleeHeld: false,
    sprintToggled: false,
    descendHeld: false,
    ascendHeld: false,
    chestHeld: false,
    strafeLeftHeld: false,
    strafeRightHeld: false,
    steeringBeam: false,
    steerYaw: 0,
    touchAimOverride: false,
    aimTouches: new Map(),
    pinchDist: 0
  };

  const frameInput = { up: false, down: false, left: false, right: false, moveX: 0, moveY: 0, sprint: false, ascend: false, descend: false, beam: false, meleeHeld: false, humanoid: false, turn: 0, strafe: 0, forward: 0 };
  const frameWorld = { city, military, soldiers, junior, vfx, sfx, input: frameInput, aim: { x: 0, y: 0, z: 0 } };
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
    victory: false
  };

  function createControlRow(keyText, nameText, descText, metaText) {
    const row = document.createElement('div');
    row.className = 'control-row';

    const pill = document.createElement('span');
    pill.className = 'key-pill';
    pill.textContent = keyText;

    const textWrap = document.createElement('div');
    textWrap.className = 'control-row-text';

    const head = document.createElement('div');
    head.className = 'control-row-head';

    const nameEl = document.createElement('span');
    nameEl.className = 'control-row-name';
    nameEl.textContent = nameText;
    head.appendChild(nameEl);

    if (metaText) {
      const metaEl = document.createElement('span');
      metaEl.className = 'control-row-meta';
      metaEl.textContent = metaText;
      head.appendChild(metaEl);
    }

    textWrap.appendChild(head);

    if (descText) {
      const descEl = document.createElement('span');
      descEl.className = 'control-row-desc';
      descEl.textContent = descText;
      textWrap.appendChild(descEl);
    }

    row.appendChild(pill);
    row.appendChild(textWrap);
    return row;
  }

  function clearHeldInputs(stopSustainedAudio = true) {
    pressedCodes.clear();
    hudBeamHeld = false;
    hudChestHeld = false;
    mouseMeleeHeld = false;
    mouseShootHeld = false;
    touchState.beamHeld = false;
    touchState.beamPointerId = null;
    touchState.meleeHeld = false;
    touchState.meleePointerId = null;
    touchState.descendHeld = false;
    touchState.descendPointerId = null;
    touchState.ascendHeld = false;
    touchState.flyPointerId = null;
    touchState.chestHeld = false;
    touchState.chestPointerId = null;
    touchState.strafeLeftHeld = false;
    touchState.strafeRightHeld = false;
    touchState.strafeLeftPointerId = null;
    touchState.strafeRightPointerId = null;
    touchState.moveX = 0;
    touchState.moveY = 0;
    touchState.stickPointerId = null;
    touchState.aimTouches.clear();
    touchState.pinchDist = 0;
    if (ui.touchJoystick) ui.touchJoystick.classList.remove('active');
    if (ui.touchKnob) ui.touchKnob.style.transform = 'translate(0px, 0px)';
    if (stopSustainedAudio && sfx) {
      if (typeof sfx.stopBeamAudio === 'function') sfx.stopBeamAudio(0.05);
      if (typeof sfx.stopUnibeam === 'function') sfx.stopUnibeam();
      if (typeof sfx.stopFlightThruster === 'function') sfx.stopFlightThruster();
      if (typeof sfx.stopRepulsorCharge === 'function') sfx.stopRepulsorCharge();
      if (typeof sfx.stopRepulsorSustain === 'function') sfx.stopRepulsorSustain(true);
      if (typeof sfx.stopCarEngine === 'function') sfx.stopCarEngine();
      if (typeof sfx.stopChainsawLoop === 'function') sfx.stopChainsawLoop();
    }
  }

  function syncPickerUI(selectEl, pickerBtn, pickerMenu, activeValue, placeholder) {
    if (selectEl) selectEl.value = activeValue;
    let label = placeholder;
    if (pickerMenu) {
      for (const item of pickerMenu.querySelectorAll('.char-picker-item')) {
        const isMatch = item.dataset.value === activeValue && activeValue !== '';
        item.classList.toggle('active', isMatch);
        if (isMatch) label = item.textContent;
      }
    } else if (selectEl && selectEl.selectedOptions && selectEl.selectedOptions[0]) {
      label = selectEl.selectedOptions[0].textContent || placeholder;
    }
    if (pickerBtn) pickerBtn.textContent = label;
  }

  function closeAllCharPickers() {
    for (const [btn, menu] of [[ui.kaijuPickerBtn, ui.kaijuPickerMenu], [ui.humanPickerBtn, ui.humanPickerMenu]]) {
      if (menu) menu.classList.add('hidden');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  }

  function syncBothPickers() {
    syncPickerUI(ui.kaijuSelect, ui.kaijuPickerBtn, ui.kaijuPickerMenu, playScale === 'kaiju' ? currentKaijuId : '', '—');
    syncPickerUI(ui.humanSelect, ui.humanPickerBtn, ui.humanPickerMenu, playScale === 'human' ? currentHumanId : '', '—');
  }

  function populateCharPicker(selectEl, pickerMenu, list, activeId, placeholder) {
    if (selectEl) {
      selectEl.innerHTML = '';
      const none = document.createElement('option');
      none.value = '';
      none.textContent = placeholder;
      selectEl.appendChild(none);
      for (const def of list) {
        const opt = document.createElement('option');
        opt.value = def.id;
        opt.textContent = def.name;
        selectEl.appendChild(opt);
      }
    }
    if (pickerMenu) {
      pickerMenu.innerHTML = '';
      for (const def of list) {
        const item = document.createElement('div');
        item.className = 'char-picker-item';
        item.setAttribute('role', 'option');
        item.dataset.value = def.id;
        item.textContent = def.name;
        pickerMenu.appendChild(item);
      }
    }
  }

  function populateKaijuSelector() {
    const list = KaijuRegistry.list();
    if (list.length > 0 && !KaijuRegistry.get(currentKaijuId)) {
      currentKaijuId = list[0].id;
    }
    populateCharPicker(ui.kaijuSelect, ui.kaijuPickerMenu, list, playScale === 'kaiju' ? currentKaijuId : '', '—');
    syncPickerUI(ui.kaijuSelect, ui.kaijuPickerBtn, ui.kaijuPickerMenu, playScale === 'kaiju' ? currentKaijuId : '', '—');
  }

  function populateHumanSelector() {
    const list = HumanRegistry.list();
    populateCharPicker(ui.humanSelect, ui.humanPickerMenu, list, playScale === 'human' ? currentHumanId : '', '—');
    syncPickerUI(ui.humanSelect, ui.humanPickerBtn, ui.humanPickerMenu, playScale === 'human' ? currentHumanId : '', '—');
  }

  function isHumanMode() {
    return playScale === 'human';
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function buildControlsWindow() {
    if (!kaiju || !ui.controlsMoveList || !ui.controlsAbilityList) return;
    const def = kaiju.def;
    const isHuman = isHumanMode();
    if (ui.controlsModalTitle) {
      ui.controlsModalTitle.textContent = `Controls — ${def.name}`;
    }

    ui.controlsMoveList.innerHTML = '';
    const moveRows = [];
    if (isHuman) {
      const canDrive = Boolean(def.capabilities && def.capabilities.drivingCapable);
      const canFly = !(def.capabilities && def.capabilities.canFly === false);
      moveRows.push(['W / S', canDrive ? 'Walk / Gas & Brake' : 'Move', canDrive ? 'Walk on foot, or accelerate / brake / reverse when driving a car.' : 'Walk forward or step backward.']);
      moveRows.push(['A / D', canDrive ? 'Turn / Steer' : 'Turn', canDrive ? 'Turn heading on foot, or steer front wheels when driving.' : 'Turn character heading left or right.']);
      moveRows.push(['Q / E', 'Strafe', 'Sidestep on the ground; bank and steer while flying.']);
      moveRows.push(['Shift', 'Sprint / Boost', kaiju.canChargeJump() ? 'Feral sprint; greatly increases Space jump distance.' : 'Hold while moving or flying to boost speed.']);
      if (kaiju.canChargeJump()) {
        moveRows.push(['Space', 'Jump / Super Leap', 'Tap for a 10 ft jump; hold 1s+ to charge a super leap.']);
      } else if (!canFly) {
        moveRows.push(['Space', canDrive ? 'Jump / Drift Brake' : 'Jump', canDrive ? 'Jump on foot, or hold while turning in a car to handbrake drift.' : 'Regular jump over street obstacles.']);
      } else {
        moveRows.push(['Space', 'Jump / Fly', 'Tap to jump; double-tap to fly and hold to climb.']);
        moveRows.push(['X', 'Descend / Land', 'Hold while airborne to drop altitude and land.']);
      }
      moveRows.push(['C', 'Camera Lock', 'Toggle street-follow lock vs. free camera orbit.']);
      moveRows.push(['Mouse', 'Aim', 'Aim attacks and throws at cursor.']);
    } else {
      moveRows.push(['WASD', 'Move & Steer', 'Walk and steer toward your facing direction.']);
      moveRows.push(['Shift', 'Run & Ram', 'Hold while moving to charge and smash buildings.']);
      if (typeof kaiju.canLeap === 'function' && kaiju.canLeap()) {
        moveRows.push(['Space', 'Squat Leap', 'Trigger an aggressive midair squat leap; sprint multiplies distance.']);
      } else if (typeof kaiju.hasSpaceAbility === 'function' && kaiju.hasSpaceAbility()) {
        const spaceName = kaiju.canBurn()
          ? 'Burning Mode'
          : kaiju.canBloom()
            ? 'Flower / Beast'
            : kaiju.canTeleport()
              ? 'Teleport'
              : kaiju.canBurrow()
                ? 'Burrow / Surface'
                : 'Fly / Land';
        moveRows.push(['Space', spaceName, 'Trigger character mobility or transformation mode.']);
      }
      moveRows.push(['Mouse', 'Aim', 'Aim beams, breath attacks, and ranged salvos.']);
    }
    moveRows.push(['Scroll', 'Zoom Camera', 'Adjust camera zoom distance.']);
    moveRows.push(['Esc', 'Controls / Pause', 'Toggle this Controls window and pause simulation.']);
    moveRows.push(['P / F3', 'Performance', 'Toggle frame-time performance overlay.']);

    for (const [key, name, desc] of moveRows) {
      ui.controlsMoveList.appendChild(createControlRow(key, name, desc));
    }

    ui.controlsAbilityList.innerHTML = '';
    const slotOrder = ['beam', 'chest', 'sweep', 'special', 'melee', 'roar', 'grab'];
    for (const slotKey of slotOrder) {
      const ability = def.abilities[slotKey];
      if (!ability) continue;
      const isBeamSlot = ability.kind === 'beam' || ability.kind === 'repulsor' || ability.kind === 'unibeam' || ability.kind === 'gammaSmash';
      const cost = ability.energyCost ?? 0;
      const metaText = isBeamSlot
        ? (cost > 0 ? `Hold · ${cost} EN` : 'Hold')
        : slotKey === 'grab'
          ? (ability.kind === 'driveVehicle' ? 'Enter / Exit' : 'Grab / Throw')
          : cost > 0
            ? `${cost} EN`
            : 'Emote';
      ui.controlsAbilityList.appendChild(
        createControlRow(ability.key || slotKey, ability.name, ability.description || '', metaText)
      );
    }
  }

  function setControlsOpen(open) {
    controlsOpen = Boolean(open);
    if (ui.controlsModal) ui.controlsModal.classList.toggle('hidden', !controlsOpen);
    if (ui.controlsBtn) {
      ui.controlsBtn.classList.toggle('is-active', controlsOpen);
      ui.controlsBtn.setAttribute('aria-expanded', controlsOpen ? 'true' : 'false');
    }
    if (controlsOpen) {
      clearHeldInputs(true);
      buildControlsWindow();
    } else {
      lastTime = performance.now();
    }
  }

  function beginScaleTransition(toHuman) {
    scaleBlendTarget = toHuman ? 1 : 0;
  }

  function applyStreetHud(isHuman, def) {
    syncCamLockButton();
    if (ui.camLockBtn) ui.camLockBtn.classList.toggle('hidden', !isHuman);
    if (ui.touchBtnGrab) ui.touchBtnGrab.classList.toggle('hidden', !isHuman || !(def.capabilities && (def.capabilities.canGrab || def.capabilities.drivingCapable)));
    if (ui.touchBtnChest) ui.touchBtnChest.classList.toggle('hidden', !isHuman || !(def.abilities && def.abilities.chest));
    if (ui.touchStrafeRow) ui.touchStrafeRow.classList.toggle('hidden', !isHuman);
    if (ui.humanSelect) ui.humanSelect.value = isHuman ? def.id : '';
    if (ui.kaijuSelect) ui.kaijuSelect.value = isHuman ? '' : def.id;
    syncBothPickers();
  }

  function spawnKaiju(kaijuId, preservePosition = false) {
    clearHeldInputs(true);
    const def = KaijuRegistry.get(kaijuId) || KaijuRegistry.list()[0];
    if (!def) throw new Error('No Kaiju registered');
    if (kaiju && kaiju.drivingCar) {
      kaiju.drivingCar.driver = null;
      kaiju.drivingCar = null;
    }
    const switchingFromHuman = playScale === 'human';
    playScale = 'kaiju';
    currentKaijuId = def.id;
    currentHumanId = '';
    if (typeof soldiers.setUndeadMode === 'function') soldiers.setUndeadMode(false, true);
    else soldiers.clear();
    if (city) city.activeHeldCar = null;
    if (sfx && typeof sfx.stopCarEngine === 'function') sfx.stopCarEngine();
    if (sfx && typeof sfx.stopChainsawLoop === 'function') sfx.stopChainsawLoop();
    if (sfx && typeof sfx.stopGammaCharge === 'function') sfx.stopGammaCharge();
    if (sfx && typeof sfx.setMusicTheme === 'function') sfx.setMusicTheme('godzilla');
    const spawn = preservePosition && kaiju ? { x: kaiju.x, z: kaiju.z } : city.getSpawnPoint();
    kaiju = new KaijuRegistry.KaijuInstance3D(def, spawn.x, spawn.z);
    lastKaijuCam.y = def.stats.cameraDistanceY ?? 420;
    lastKaijuCam.z = def.stats.cameraDistanceZ ?? 370;
    lastKaijuCam.targetY = def.stats.cameraTargetY ?? 42;
    lastKaijuCam.back = 22;
    if (switchingFromHuman) beginScaleTransition(false);
    else {
      scaleBlend = 0;
      scaleBlendTarget = 0;
      cameraNear = 10;
    }

    ui.kaijuTitle.textContent = `${def.name} — ${def.title}`;
    hudCache.titleText = ui.kaijuTitle.textContent;
    applyStreetHud(false, def);
    if (junior) junior.syncForKaiju(kaiju, city);

    const canFly = kaiju.canFly();
    const canBurrow = kaiju.canBurrow();
    const canTeleport = kaiju.canTeleport();
    const canBurn = kaiju.canBurn();
    const canBloom = kaiju.canBloom();
    const canLeap = typeof kaiju.canLeap === 'function' && kaiju.canLeap();
    const hasVertical = canFly || canBurrow;
    const hasSpaceAction = hasVertical || canTeleport || canBurn || canBloom || canLeap;
    ui.altitudeStat.classList.toggle('hidden', !hasVertical);
    const altLabel = ui.altitudeStat.querySelector('.stat-label');
    if (altLabel) altLabel.textContent = canBurrow ? 'Depth' : 'Altitude';
    if (ui.touchBtnFly) {
      ui.touchBtnFly.classList.toggle('hidden', !hasSpaceAction);
      ui.touchBtnFly.classList.remove('on-cooldown');
      ui.touchBtnFly.classList.remove('active-toggle');
      if (canLeap) ui.touchBtnFly.textContent = 'LEAP';
    }
    if (ui.touchBtnChest) ui.touchBtnChest.classList.add('hidden');
    if (ui.touchBtnGrab) {
      const hasSpecial = Boolean(def.abilities && def.abilities.special);
      ui.touchBtnGrab.classList.toggle('hidden', !hasSpecial);
      if (hasSpecial) ui.touchBtnGrab.textContent = 'CRYSTAL';
    }
    if (ui.touchStrafeRow) ui.touchStrafeRow.classList.add('hidden');
    if (ui.touchBtnRoar) ui.touchBtnRoar.textContent = 'ROAR';

    if (ui.touchLabelSweep && def.abilities.sweep) {
      const sKind = def.abilities.sweep.kind || '';
      const sName = def.abilities.sweep.name;
      ui.touchLabelSweep.textContent = sKind === 'vineWhip' ? 'Whip'
        : sKind === 'dorsalRays' ? 'Rays'
          : sKind === 'weaponsSalvo' ? 'Salvo'
            : sKind === 'crystalEruption' ? 'Crystals'
              : sKind === 'evaBerserk' ? 'Berserk'
                : sName.length > 10 ? sName.split(' ').slice(-1)[0] : sName;
    }
    if (ui.touchLabelMelee && def.abilities.melee) {
      const mKind = def.abilities.melee.kind || '';
      const mName = def.abilities.melee.name;
      ui.touchLabelMelee.textContent = mKind === 'vineSprout' ? 'Vines'
        : mKind === 'silkShot' ? 'Silk'
          : mKind === 'mechaAssault' ? 'Guns'
            : kaiju.id === 'eva01' ? (kaiju.isBerserk ? 'Frenzy' : 'Claw')
              : mName.split(' ').slice(-1)[0];
    }
    if (ui.touchLabelBeam && def.abilities.beam) {
      const bKind = def.abilities.beam.kind || '';
      const bStyle = (def.abilities.beam.beamStyle || '').toLowerCase();
      ui.touchLabelBeam.textContent = bKind === 'longinusSpear' ? 'Longinus'
        : bStyle.includes('sonic') ? 'Sonic'
          : bStyle === 'biolaser' ? 'Sap'
            : bStyle === 'minusone' ? 'Heat Ray'
              : bStyle === 'lightning' ? 'Bolt'
                : bStyle.includes('laser') ? 'Laser'
                  : 'Breath';
    }
    if (ui.touchBtnBeam) {
      ui.touchBtnBeam.classList.remove('burning-active', 'bloom-active');
    }

    buildControlsWindow();
    controlsNeedsRender = true;
  }

  function spawnHuman(humanId, preservePosition = false) {
    clearHeldInputs(true);
    const def = HumanRegistry.get(humanId) || HumanRegistry.list()[0];
    if (!def) throw new Error('No human registered');
    const switchingFromKaiju = playScale !== 'human';
    if (switchingFromKaiju && kaiju && kaiju.def && kaiju.def.stats) {
      lastKaijuCam.y = kaiju.def.stats.cameraDistanceY ?? 420;
      lastKaijuCam.z = kaiju.def.stats.cameraDistanceZ ?? 370;
      lastKaijuCam.targetY = kaiju.def.stats.cameraTargetY ?? 42;
    }
    playScale = 'human';
    currentHumanId = def.id;
    if (kaiju && kaiju.drivingCar) {
      kaiju.drivingCar.driver = null;
      kaiju.drivingCar = null;
    }
    military.clear();
    if (city) city.activeHeldCar = null;
    if (sfx && typeof sfx.stopCarEngine === 'function') sfx.stopCarEngine();
    if (sfx && typeof sfx.stopChainsawLoop === 'function') sfx.stopChainsawLoop();
    if (sfx && typeof sfx.stopGammaCharge === 'function') sfx.stopGammaCharge();
    if (junior) junior.active = false;
    if (sfx && typeof sfx.setMusicTheme === 'function') sfx.setMusicTheme('avengers');
    const spawn = preservePosition && kaiju ? { x: kaiju.x, z: kaiju.z } : city.getSpawnPoint();
    kaiju = new HumanRegistry.HumanInstance3D(def, spawn.x, spawn.z);
    if (typeof city.getHumanoidSupportY === 'function') {
      kaiju.y = city.getHumanoidSupportY(kaiju.x, kaiju.z, kaiju.radius, 99);
      kaiju.groundY = kaiju.y;
    } else if (typeof city.getStreetGroundY === 'function') {
      kaiju.y = city.getStreetGroundY(kaiju.x, kaiju.z);
      kaiju.groundY = kaiju.y;
    }
    if (switchingFromKaiju) setHumanCamLocked(true);
    else if (humanCamLocked) humanCamYaw = kaiju.yaw;
    if (typeof soldiers.setUndeadMode === 'function') {
      soldiers.setUndeadMode(Boolean(def.capabilities && def.capabilities.spawnsUndead), true);
    } else {
      soldiers.clear();
    }
    if (switchingFromKaiju) beginScaleTransition(true);
    else {
      scaleBlend = 1;
      scaleBlendTarget = 1;
      cameraNear = 0.12;
    }

    ui.kaijuTitle.textContent = `${def.name} — ${def.title}`;
    hudCache.titleText = ui.kaijuTitle.textContent;
    applyStreetHud(true, def);
    ui.altitudeStat.classList.remove('hidden');
    const humanAltLabel = ui.altitudeStat.querySelector('.stat-label');
    if (humanAltLabel) humanAltLabel.textContent = 'Altitude';
    if (ui.touchBtnFly) {
      ui.touchBtnFly.classList.remove('hidden');
      ui.touchBtnFly.textContent = (kaiju && kaiju.canChargeJump()) ? 'LEAP' : 'JUMP';
    }
    if (ui.touchBtnDescend) ui.touchBtnDescend.classList.add('hidden');
    if (ui.touchBtnChest) {
      ui.touchBtnChest.classList.toggle('hidden', !(def.abilities && def.abilities.chest));
      ui.touchBtnChest.textContent = (def.abilities && def.abilities.chest && def.abilities.chest.kind === 'gammaSmash') ? 'SMASH' : 'CHEST';
    }
    if (ui.touchBtnGrab && def.capabilities) {
      if (def.capabilities.drivingCapable) ui.touchBtnGrab.textContent = 'DRIVE';
      else if (def.capabilities.canGrab) ui.touchBtnGrab.textContent = def.capabilities.canGrabCars ? 'CAR' : 'GRAB';
    }
    if (ui.touchStrafeRow) ui.touchStrafeRow.classList.remove('hidden');
    if (ui.touchLabelSweep && def.abilities.sweep) {
      const sKind = def.abilities.sweep.kind || '';
      const sweepName = def.abilities.sweep.name || 'Kick';
      ui.touchLabelSweep.textContent = sKind === 'weaponSwap' ? 'Swap' : sweepName.length > 10 ? 'Slam' : sweepName;
    }
    if (ui.touchLabelMelee && def.abilities.melee) {
      const mKind = def.abilities.melee.kind || '';
      ui.touchLabelMelee.textContent = mKind === 'necronomicon' ? 'Book' : (def.abilities.melee.name || 'Fight');
    }
    if (ui.touchLabelBeam && def.abilities.beam) {
      const bKind = def.abilities.beam.kind || '';
      const beamName = def.abilities.beam.name || 'Rifle';
      ui.touchLabelBeam.textContent = bKind === 'ashAttack' ? 'Boom' : beamName.length > 10 ? 'Beam' : beamName;
    }
    if (ui.touchBtnRoar && def.abilities.roar) {
      const roarName = def.abilities.roar.name || 'ROAR';
      ui.touchBtnRoar.textContent = roarName.length > 8 ? 'QUOTE' : roarName;
    }
    buildControlsWindow();
    controlsNeedsRender = true;
  }

  function syncTouchVisibility() {
    const coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const show = touchState.mode === 'on' || (touchState.mode === 'auto' && (coarsePointer || (touchState.detected && window.innerWidth <= 900)));
    touchState.active = show;
    if (ui.touchControls) ui.touchControls.classList.toggle('hidden', !show);
    if (!show) {
      touchState.beamHeld = false;
      touchState.flyHeld = false;
      touchState.descendHeld = false;
      touchState.ascendHeld = false;
      touchState.chestHeld = false;
      touchState.strafeLeftHeld = false;
      touchState.strafeRightHeld = false;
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
    if (city) {
      city.activeHeldCar = null;
      if (city.thrownCars) city.thrownCars.length = 0;
    }
    military.clear();
    soldiers.clear();
    if (junior) junior.active = false;
    vfx.clear();
    hudCache.victory = false;
    ui.victoryBanner.classList.add('hidden');
    if (playScale === 'human' && currentHumanId) spawnHuman(currentHumanId, false);
    else spawnKaiju(currentKaijuId, false);
    snapCamera();
  }

  function syncCamLockButton() {
    if (!ui.camLockBtn) return;
    ui.camLockBtn.textContent = humanCamLocked ? 'Cam: Lock' : 'Cam: Free';
  }

  function setHumanCamLocked(locked) {
    humanCamLocked = Boolean(locked);
    if (kaiju) humanCamYaw = humanCamLocked ? kaiju.yaw : Math.PI;
    syncCamLockButton();
  }

  function toggleHumanCamLock() {
    if (!isHumanMode()) return;
    setHumanCamLocked(!humanCamLocked);
  }

  function sampleHumanControls() {
    frameInput.humanoid = true;
    frameInput.up = false;
    frameInput.down = false;
    frameInput.left = false;
    frameInput.right = false;
    frameInput.forward = 0;
    frameInput.turn = 0;
    frameInput.strafe = 0;
    if (pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp')) frameInput.forward += 1;
    if (pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown')) frameInput.forward -= 1;
    if (pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft')) frameInput.turn += 1;
    if (pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight')) frameInput.turn -= 1;
    if (pressedCodes.has('KeyQ')) frameInput.strafe -= 1;
    if (pressedCodes.has('KeyE')) frameInput.strafe += 1;
    if (touchState.active) {
      frameInput.forward += -touchState.moveY;
      frameInput.turn -= touchState.moveX;
      if (touchState.strafeLeftHeld) frameInput.strafe -= 1;
      if (touchState.strafeRightHeld) frameInput.strafe += 1;
    }
    frameInput.forward = MathUtil.clamp(frameInput.forward, -1, 1);
    frameInput.turn = MathUtil.clamp(frameInput.turn, -1, 1);
    frameInput.strafe = MathUtil.clamp(frameInput.strafe, -1, 1);
    frameInput.handbrake = Boolean(pressedCodes.has('Space') || touchState.flyHeld || touchState.ascendHeld);
    frameInput.moveX = 0;
    frameInput.moveY = 0;
  }

  function getEffectiveZoom() {
    if (isHumanMode()) return view.zoom;
    if (!touchState.active) return view.zoom;
    const mobileScale = view.width < view.height ? 1.50 : 1.38;
    return view.zoom * mobileScale;
  }

  function getBlendedCameraRig() {
    const blend = easeInOut(MathUtil.clamp(scaleBlend, 0, 1));
    const isDriving = Boolean(isHumanMode() && kaiju && kaiju.drivingCar);
    const humanY = isDriving ? 3.85 : ((isHumanMode() ? kaiju.def.stats.cameraDistanceY : 2.35) ?? 2.35);
    const humanZ = isDriving ? 9.8 : ((isHumanMode() ? kaiju.def.stats.cameraDistanceZ : 5.1) ?? 5.1);
    const humanTarget = isDriving ? 1.65 : ((isHumanMode() ? kaiju.def.stats.cameraTargetY : 1.42) ?? 1.42);
    const kaijuY = isHumanMode() ? lastKaijuCam.y : (kaiju.def.stats.cameraDistanceY ?? 420);
    const kaijuZ = isHumanMode() ? lastKaijuCam.z : (kaiju.def.stats.cameraDistanceZ ?? 370);
    const kaijuTarget = isHumanMode() ? lastKaijuCam.targetY : (kaiju.def.stats.cameraTargetY ?? 42);
    return {
      camHeight: MathUtil.lerp(kaijuY, humanY, blend),
      camBack: MathUtil.lerp(kaijuZ, humanZ, blend),
      targetY: MathUtil.lerp(kaijuTarget, humanTarget, blend),
      back: MathUtil.lerp(22, 0.35, blend),
      near: MathUtil.lerp(10, 0.12, blend)
    };
  }

  function humanStreetCameraActive() {
    return isHumanMode() && scaleBlend >= 0.92;
  }

  function clipHumanCamera(fromX, fromY, fromZ, toX, toY, toZ) {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1e-4) return { x: toX, y: Math.max(0.35, toY), z: toZ };

    const inv = 1 / dist;
    const ndx = dx * inv;
    const ndy = dy * inv;
    const ndz = dz * inv;
    const pad = 0.42;
    const minDist = 0.62;
    let travel = dist;
    const hitT = city.raycastBuildings(fromX, fromY, fromZ, ndx, ndy, ndz, dist + pad);
    if (hitT >= 0 && hitT < 1e8 && hitT < dist + pad) {
      travel = Math.max(minDist, hitT - pad);
    }

    let x = fromX + ndx * travel;
    let y = Math.max(0.35, fromY + ndy * travel);
    if (isHumanMode() && kaiju) y = Math.max(y, (kaiju.groundY ?? 0) + 0.28);
    let z = fromZ + ndz * travel;
    const inside = city.findBuildingAtCircle(x, z, 0.22);
    if (inside && y <= inside.curHeight + 0.2) {
      const clear = city.resolveCircleCollision(x, z, 0.46);
      x = clear.x;
      z = clear.z;
    }
    return { x, y, z };
  }

  function applyHumanCameraWalls() {
    if (!humanStreetCameraActive()) return;
    const clipped = clipHumanCamera(cam.targetX, cam.targetY, cam.targetZ, cam.x, cam.y, cam.z);
    cam.x = clipped.x;
    cam.y = clipped.y;
    cam.z = clipped.z;
  }

  function snapCamera() {
    const rig = getBlendedCameraRig();
    const effZoom = getEffectiveZoom();
    const camYaw = ((isHumanMode() && humanCamLocked) ? humanCamYaw : Math.PI) + humanLookYawAmount();
    const sinY = Math.sin(camYaw);
    const cosY = Math.cos(camYaw);
    cam.targetX = kaiju.x + sinY * rig.back;
    cam.targetY = kaiju.y + rig.targetY;
    cam.targetZ = kaiju.z + cosY * rig.back;
    cam.x = kaiju.x - sinY * rig.camBack * effZoom;
    cam.y = kaiju.y + rig.camHeight * effZoom;
    cam.z = kaiju.z - cosY * rig.camBack * effZoom;
    applyHumanCamPitch(cam, sinY, cosY);
    cameraNear = rig.near;
    applyHumanCameraWalls();
  }

  function humanPitchTarget() {
    if (!isHumanMode() || !mouse.active) return 0;
    const ny = MathUtil.clamp(mouse.screenY / Math.max(1, view.height), 0, 1);
    const edge = 0.30;
    const maxPitch = 0.38;
    if (ny < edge) return ((edge - ny) / edge) * maxPitch;
    if (ny > 1 - edge) return -((ny - (1 - edge)) / edge) * maxPitch;
    return 0;
  }

  function humanLookYawTarget() {
    if (!isHumanMode() || !mouse.active) return 0;
    const nx = MathUtil.clamp(mouse.screenX / Math.max(1, view.width), 0, 1);
    const edge = 0.30;
    const maxLook = 0.40;
    if (nx < edge) return ((edge - nx) / edge) * maxLook;
    if (nx > 1 - edge) return -((nx - (1 - edge)) / edge) * maxLook;
    return 0;
  }

  function humanLookYawAmount() {
    if (!isHumanMode()) return 0;
    return humanCamLookYaw * MathUtil.clamp(scaleBlend, 0, 1);
  }

  function applyHumanCamPitch(pose, sinY, cosY) {
    if (!isHumanMode() || scaleBlend < 0.2) return;
    const pitch = humanCamPitch * MathUtil.clamp(scaleBlend, 0, 1);
    if (Math.abs(pitch) < 0.0001) return;
    const look = 7.2;
    pose.targetY += Math.sin(pitch) * look;
    pose.targetX += sinY * (Math.cos(pitch) - 1) * 1.4;
    pose.targetZ += cosY * (Math.cos(pitch) - 1) * 1.4;
    pose.y = Math.max(0.42, pose.y - Math.sin(pitch) * 0.85);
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
    Mat4.perspective(projMat, Math.PI / 4, aspect, cameraNear, 2800);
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
    const human = isHumanMode();
    const aimDist = human ? 80 : 240;
    const aimY = human ? (kaiju.y + 1.35) : 12;
    if (!mouse.active && human) {
      mouse.screenX = view.width * 0.5;
      mouse.screenY = view.height * 0.52;
      mouse.active = true;
    }
    if (!mouse.active) {
      frameWorld.aim.x = kaiju.x + Math.sin(kaiju.yaw) * aimDist;
      frameWorld.aim.y = aimY;
      frameWorld.aim.z = kaiju.z + Math.cos(kaiju.yaw) * aimDist;
      return;
    }

    Mat4.screenToRay(mouse.screenX, mouse.screenY, view.width, view.height, invViewProjMat, rayOrigin, rayDir);

    const maxRay = human ? 180 : 2600;
    let bestT = typeof city.raycastBuildings === 'function'
      ? city.raycastBuildings(rayOrigin.x, rayOrigin.y, rayOrigin.z, rayDir.x, rayDir.y, rayDir.z, maxRay)
      : 1e9;

    if (rayDir.y < -0.0001) {
      const groundT = -rayOrigin.y / rayDir.y;
      if (groundT > 0 && groundT < bestT) {
        bestT = groundT;
      }
    }

    if (human && soldiers && typeof soldiers.raycast === 'function') {
      const soldierHit = soldiers.raycast(
        rayOrigin.x, rayOrigin.y, rayOrigin.z,
        rayDir.x, rayDir.y, rayDir.z,
        Math.min(bestT, maxRay)
      );
      if (soldierHit && soldierHit.t < bestT) bestT = soldierHit.t;
    }

    if (bestT < 1e8) {
      frameWorld.aim.x = rayOrigin.x + rayDir.x * bestT;
      frameWorld.aim.y = human
        ? (rayOrigin.y + rayDir.y * bestT)
        : Math.max(2, rayOrigin.y + rayDir.y * bestT);
      frameWorld.aim.z = rayOrigin.z + rayDir.z * bestT;
    } else if (human) {
      frameWorld.aim.x = rayOrigin.x + rayDir.x * aimDist;
      frameWorld.aim.y = rayOrigin.y + rayDir.y * aimDist;
      frameWorld.aim.z = rayOrigin.z + rayDir.z * aimDist;
    } else {
      frameWorld.aim.x = kaiju.x + Math.sin(kaiju.yaw) * aimDist;
      frameWorld.aim.y = aimY;
      frameWorld.aim.z = kaiju.z + Math.cos(kaiju.yaw) * aimDist;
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
    const enLabel = isHumanMode() && typeof kaiju.hp === 'number'
      ? `${enFloor} · HP ${Math.ceil(kaiju.hp)}`
      : String(enFloor);
    if (enLabel !== hudCache.enText) {
      hudCache.enText = enLabel;
      ui.energyText.textContent = enLabel;
    }
    if (ui.touchBtnGrab && isHumanMode()) {
      const carrying = Boolean(kaiju.heldCar || soldiers.held);
      if (typeof kaiju.canDrive === 'function' && kaiju.canDrive()) {
        ui.touchBtnGrab.textContent = kaiju.drivingCar ? 'EXIT' : 'DRIVE';
      } else {
        ui.touchBtnGrab.textContent = carrying ? 'THROW' : (typeof kaiju.canGrabCars === 'function' && kaiju.canGrabCars() ? 'CAR' : 'GRAB');
      }
    }
    if (isHumanMode() && kaiju && kaiju.id === 'ash') {
      if (ui.touchBtnFly) ui.touchBtnFly.textContent = kaiju.drivingCar ? 'DRIFT' : 'JUMP';
      if (ui.touchLabelBeam) ui.touchLabelBeam.textContent = (kaiju.ashWeapon === 'chainsaw') ? 'Slash' : 'Boom';
    }

    if (kaiju.canFly() || (typeof kaiju.canChargeJump === 'function' && kaiju.canChargeJump())) {
      const alt = `${Math.round(kaiju.y)}m`;
      if (alt !== hudCache.altText) {
        hudCache.altText = alt;
        ui.altitudeText.textContent = alt;
      }
      const isChargeJump = typeof kaiju.canChargeJump === 'function' && kaiju.canChargeJump();
      if (ui.touchBtnFly) {
        ui.touchBtnFly.textContent = isChargeJump
          ? 'LEAP'
          : isHumanMode()
            ? (kaiju.isFlying ? 'CLIMB' : 'JUMP')
            : (kaiju.isFlying ? 'LAND' : 'FLY');
        ui.touchBtnFly.classList.toggle('active-toggle', Boolean(isChargeJump ? (kaiju.jumpCharge > 0) : (isHumanMode() && kaiju.isFlying)));
        ui.touchBtnFly.classList.remove('on-cooldown');
      }
      if (ui.touchBtnDescend) ui.touchBtnDescend.classList.toggle('hidden', isChargeJump || (!kaiju.isFlying && !kaiju.isAirborne()));
      if (ui.touchBtnChest && isHumanMode()) {
        ui.touchBtnChest.classList.toggle('pressed', Boolean(kaiju.activeChest));
        ui.touchBtnChest.classList.toggle('on-cooldown', !kaiju.activeChest && ((kaiju.cooldowns.chest || 0) > 0 || kaiju.energy < (kaiju.def.abilities.chest?.energyCost || 0)));
      }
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
    } else if (typeof kaiju.canLeap === 'function' && kaiju.canLeap()) {
      if (ui.touchBtnFly) {
        ui.touchBtnFly.textContent = 'LEAP';
        ui.touchBtnFly.classList.toggle('active-toggle', Boolean(kaiju.isLeaping));
        ui.touchBtnFly.classList.toggle('on-cooldown', Boolean(kaiju.isLeaping || kaiju.activeLonginus));
      }
      if (ui.touchBtnDescend) ui.touchBtnDescend.classList.add('hidden');
    } else if (ui.touchBtnDescend) {
      ui.touchBtnDescend.classList.add('hidden');
    }

    if (ui.touchBtnBeam) {
      ui.touchBtnBeam.classList.toggle('pressed', Boolean(kaiju.activeBeam || kaiju.activeLonginus));
      ui.touchBtnBeam.classList.toggle('burning-active', Boolean(kaiju.isBurning));
      ui.touchBtnBeam.classList.toggle('bloom-active', Boolean(kaiju.isBloomed));
      ui.touchBtnBeam.classList.toggle('on-cooldown', !kaiju.activeBeam && !kaiju.activeLonginus && ((kaiju.cooldowns.beam || 0) > 0 || kaiju.energy < (kaiju.def.abilities.beam?.energyCost || 0)));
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
      ui.touchBtnSweep.classList.toggle('active-toggle', Boolean(kaiju.isBerserk));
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
      } else if (ui.touchLabelMelee && kaiju.id === 'eva01') {
        ui.touchLabelMelee.textContent = kaiju.isBerserk ? 'Frenzy' : 'Claw';
      }
    }

    if (ui.touchBtnGrab && !isHumanMode() && kaiju.def.abilities && kaiju.def.abilities.special) {
      ui.touchBtnGrab.classList.toggle('on-cooldown', (kaiju.cooldowns.special || 0) > 0 || kaiju.energy < (kaiju.def.abilities.special.energyCost || 0));
    }
    const won = city.totalBuildings > 0 && city.destroyedBuildings >= city.totalBuildings;
    if (won && !hudCache.victory) {
      hudCache.victory = true;
      if (typeof city.clearSpawnedCrystals === 'function') city.clearSpawnedCrystals(vfx);
      ui.victoryBanner.classList.remove('hidden');
      ui.victoryScore.textContent = `Total Score: ${city.score.toLocaleString()}`;
    }
  }

  function drawAimReticle2D(time) {
    if (!mouse.active && !isHumanMode()) return;
    if (!mouse.active && isHumanMode()) {
      mouse.screenX = view.width * 0.5;
      mouse.screenY = view.height * 0.5;
    }
    Mat4.projectToScreen(frameWorld.aim.x, frameWorld.aim.y, frameWorld.aim.z, viewProjMat, view.width, view.height, aimProj);
    const rx = isHumanMode() ? mouse.screenX : (aimProj.visible ? aimProj.x : mouse.screenX);
    const ry = isHumanMode() ? mouse.screenY : (aimProj.visible ? aimProj.y : mouse.screenY);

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

  function drawChargeBar2D() {
    if (!isHumanMode() || !kaiju) return;
    const isGamma = Boolean(kaiju.activeChest && kaiju.activeChest.ability && kaiju.activeChest.ability.kind === 'gammaSmash');
    const isJump = !isGamma && (kaiju.jumpCharge || 0) > 0.02;
    if (!isGamma && !isJump) return;

    const frac = MathUtil.clamp(isGamma ? (kaiju.chestChargeRatio || 0) : (kaiju.jumpCharge || 0), 0, 1);
    const barW = isGamma ? 132 : 108;
    const barH = 6;
    const bx = Math.round((view.width - barW) * 0.5);
    const by = Math.round(view.height * 0.78);

    ctx2d.save();
    ctx2d.fillStyle = 'rgba(8, 12, 16, 0.58)';
    ctx2d.fillRect(bx - 2, by - 2, barW + 4, barH + 4);

    if (isGamma) {
      const grad = ctx2d.createLinearGradient(bx, by, bx + barW, by);
      grad.addColorStop(0, '#27b849');
      grad.addColorStop(0.65, '#4cff4c');
      grad.addColorStop(1, '#c6ff70');
      ctx2d.fillStyle = grad;
      ctx2d.fillRect(bx, by, Math.round(barW * frac), barH);
      ctx2d.fillStyle = 'rgba(0, 0, 0, 0.55)';
      for (const tick of [0.34, 0.65, 0.94]) {
        ctx2d.fillRect(Math.round(bx + barW * tick), by, 1.5, barH);
      }
      ctx2d.strokeStyle = frac >= 0.94 ? 'rgba(130, 255, 110, 0.92)' : 'rgba(120, 220, 140, 0.55)';
    } else {
      ctx2d.fillStyle = kaiju.isSprinting ? '#5eff88' : '#3ee69a';
      ctx2d.fillRect(bx, by, Math.round(barW * frac), barH);
      ctx2d.strokeStyle = 'rgba(160, 240, 195, 0.55)';
    }
    ctx2d.lineWidth = 1;
    ctx2d.strokeRect(bx - 1.5, by - 1.5, barW + 3, barH + 3);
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
    if (city.spawnedCrystals && city.spawnedCrystals.length > 0) {
      ctx2d.fillStyle = '#38bdf8';
      ctx2d.strokeStyle = '#e0f2fe';
      ctx2d.lineWidth = 1;
      for (let i = 0; i < city.spawnedCrystals.length; i++) {
        const sc = city.spawnedCrystals[i];
        const mx = x0 + sc.x * sx;
        const mz = y0 + sc.z * sz;
        ctx2d.beginPath();
        ctx2d.moveTo(mx, mz - 3.5);
        ctx2d.lineTo(mx + 3, mz);
        ctx2d.lineTo(mx, mz + 3.5);
        ctx2d.lineTo(mx - 3, mz);
        ctx2d.closePath();
        ctx2d.fill();
        ctx2d.stroke();
      }
    }
    if (junior && !isHumanMode()) junior.renderMinimap2D(ctx2d, x0, y0, sx, sz);
    ctx2d.fillStyle = kaiju.def.theme?.accentColor || '#38d9ff';
    ctx2d.beginPath();
    ctx2d.arc(x0 + kaiju.x * sx, y0 + kaiju.z * sz, 4, 0, Math.PI * 2);
    ctx2d.fill();
  }

  function releaseControlFocus(el) {
    if (el && typeof el.blur === 'function') el.blur();
    if (glCanvas && typeof glCanvas.focus === 'function') {
      glCanvas.focus({ preventScroll: true });
    }
    setTimeout(() => {
      if (el && document.activeElement === el) el.blur();
      if (glCanvas && document.activeElement !== glCanvas && !controlsOpen) {
        glCanvas.focus({ preventScroll: true });
      }
    }, 0);
  }

  function isMovementOrGameKey(code) {
    return code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
      code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' ||
      code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight';
  }

  window.addEventListener('keypress', (e) => {
    const activeEl = document.activeElement;
    if ((activeEl && (activeEl.tagName === 'SELECT' || activeEl.tagName === 'BUTTON')) ||
        (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'BUTTON'))) {
      e.preventDefault();
      releaseControlFocus(activeEl);
    }
  }, { capture: true });

  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    const code = e.code;

    closeAllCharPickers();

    if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && code === 'Escape') {
      e.preventDefault();
      setControlsOpen(!controlsOpen);
      return;
    }

    if (controlsOpen) return;

    const activeEl = document.activeElement;
    const isSelectOrBtn = (el) => el && (el.tagName === 'SELECT' || el.tagName === 'BUTTON');
    if (isSelectOrBtn(activeEl) || isSelectOrBtn(e.target)) {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
      }
      if (isSelectOrBtn(activeEl)) releaseControlFocus(activeEl);
      if (isSelectOrBtn(e.target) && e.target !== activeEl) releaseControlFocus(e.target);
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && isMovementOrGameKey(code)) {
      e.preventDefault();
    }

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
        if (isHumanMode() && typeof kaiju.canChargeJump === 'function' && kaiju.canChargeJump()) {
          if (kaiju.y <= (kaiju.groundY ?? 0) + 0.16 && !kaiju.slamState) {
            kaiju.jumpQueued = true;
          }
        } else if (isHumanMode() && typeof kaiju.handleSpacePress === 'function') kaiju.handleSpacePress(frameWorld);
        else kaiju.toggleFlight(frameWorld);
      } else if (code === 'KeyX' && isHumanMode()) {
        e.preventDefault();
      } else if (code === 'KeyB') {
        e.preventDefault();
        updateAim3D();
        if (isHumanMode() && kaiju && kaiju.def.abilities.chest) kaiju.triggerAbility('chest', frameWorld);
        else kaiju.triggerAbility('beam', frameWorld);
      } else if (code === 'KeyF') {
        if (isHumanMode()) {
          e.preventDefault();
          updateAim3D();
          kaiju.triggerAbility('melee', frameWorld);
        } else if (kaiju && kaiju.def.abilities && kaiju.def.abilities.special) {
          e.preventDefault();
          updateAim3D();
          kaiju.triggerAbility('special', frameWorld);
        }
      } else if (code === 'KeyT') {
        e.preventDefault();
        updateAim3D();
        kaiju.triggerAbility('sweep', frameWorld);
      } else if (code === 'KeyR') {
        e.preventDefault();
        updateAim3D();
        kaiju.triggerAbility('roar', frameWorld);
      } else if (code === 'KeyG') {
        e.preventDefault();
        updateAim3D();
        kaiju.triggerAbility('grab', frameWorld);
      } else if (code === 'KeyC') {
        e.preventDefault();
        toggleHumanCamLock();
      } else if ((code === 'KeyQ' || code === 'KeyE') && isHumanMode()) {
        e.preventDefault();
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
    clearHeldInputs(false);
    if (sfx && typeof sfx.stopUnibeam === 'function') sfx.stopUnibeam();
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
  overlayCanvas.addEventListener('mousemove', (e) => {
    updateCanvasPointer(e);
  });

  glCanvas.addEventListener('wheel', (e) => {
    if (controlsOpen) return;
    e.preventDefault();
    view.zoom = MathUtil.clamp(view.zoom + e.deltaY * 0.0008, 0.65, 1.55);
  }, { passive: false });

  glCanvas.addEventListener('pointerdown', (e) => {
    if (controlsOpen) return;
    if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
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
      updateCanvasPointer(e);
      updateAim3D();
      if (isHumanMode()) {
        mouseShootHeld = true;
        kaiju.triggerAbility('beam', frameWorld);
      } else {
        mouseMeleeHeld = true;
        frameInput.meleeHeld = true;
        kaiju.triggerAbility('melee', frameWorld);
      }
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) {
      mouseMeleeHeld = false;
      mouseShootHeld = false;
    }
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

  if (ui.touchBtnGrab) {
    ui.touchBtnGrab.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      updateAim3D();
      if (isHumanMode()) {
        kaiju.triggerAbility('grab', frameWorld);
        ui.touchBtnGrab.textContent = soldiers.held ? 'THROW' : 'GRAB';
      } else if (kaiju && kaiju.def.abilities && kaiju.def.abilities.special) {
        kaiju.triggerAbility('special', frameWorld);
      }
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
        if (isHumanMode() && typeof kaiju.canChargeJump === 'function' && kaiju.canChargeJump()) {
          if (kaiju.y <= (kaiju.groundY ?? 0) + 0.16 && !kaiju.slamState) {
            kaiju.jumpQueued = true;
          }
        } else if (isHumanMode() && typeof kaiju.handleSpacePress === 'function') kaiju.handleSpacePress(frameWorld);
        else kaiju.toggleFlight(frameWorld);
        if (isHumanMode() && typeof kaiju.canChargeJump === 'function' && kaiju.canChargeJump()) {
          touchState.flyPointerId = e.pointerId;
          touchState.flyHeld = true;
          if (typeof ui.touchBtnFly.setPointerCapture === 'function') {
            try { ui.touchBtnFly.setPointerCapture(e.pointerId); } catch (_) {}
          }
        } else if (isHumanMode() && kaiju.isFlying) {
          touchState.flyPointerId = e.pointerId;
          touchState.ascendHeld = true;
          if (typeof ui.touchBtnFly.setPointerCapture === 'function') {
            try { ui.touchBtnFly.setPointerCapture(e.pointerId); } catch (_) {}
          }
        }
      }
    });
    const endFly = (e) => {
      if (e && touchState.flyPointerId !== null && e.pointerId !== touchState.flyPointerId) return;
      touchState.flyPointerId = null;
      touchState.ascendHeld = false;
      touchState.flyHeld = false;
    };
    ui.touchBtnFly.addEventListener('pointerup', endFly);
    ui.touchBtnFly.addEventListener('pointercancel', endFly);
  }

  if (ui.touchBtnChest) {
    ui.touchBtnChest.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      if (!isHumanMode() || !kaiju || !kaiju.def.abilities.chest) return;
      touchState.chestPointerId = e.pointerId;
      touchState.chestHeld = true;
      if (typeof ui.touchBtnChest.setPointerCapture === 'function') {
        try { ui.touchBtnChest.setPointerCapture(e.pointerId); } catch (_) {}
      }
      updateAim3D();
      kaiju.triggerAbility('chest', frameWorld);
    });
    const endChest = (e) => {
      if (e && touchState.chestPointerId !== null && e.pointerId !== touchState.chestPointerId) return;
      touchState.chestPointerId = null;
      touchState.chestHeld = false;
    };
    ui.touchBtnChest.addEventListener('pointerup', endChest);
    ui.touchBtnChest.addEventListener('pointercancel', endChest);
  }

  const bindStrafeButton = (btn, side) => {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      if (side < 0) {
        touchState.strafeLeftPointerId = e.pointerId;
        touchState.strafeLeftHeld = true;
      } else {
        touchState.strafeRightPointerId = e.pointerId;
        touchState.strafeRightHeld = true;
      }
      if (typeof btn.setPointerCapture === 'function') {
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });
    const endStrafe = (e) => {
      if (side < 0) {
        if (e && touchState.strafeLeftPointerId !== null && e.pointerId !== touchState.strafeLeftPointerId) return;
        touchState.strafeLeftPointerId = null;
        touchState.strafeLeftHeld = false;
      } else {
        if (e && touchState.strafeRightPointerId !== null && e.pointerId !== touchState.strafeRightPointerId) return;
        touchState.strafeRightPointerId = null;
        touchState.strafeRightHeld = false;
      }
    };
    btn.addEventListener('pointerup', endStrafe);
    btn.addEventListener('pointercancel', endStrafe);
  };
  bindStrafeButton(ui.touchBtnStrafeLeft, -1);
  bindStrafeButton(ui.touchBtnStrafeRight, 1);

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

  function syncSkyButton() {
    if (!ui.skyBtn) return;
    const label = sky.mode === 'day' ? 'Sky: Day' : (sky.mode === 'night' ? 'Sky: Night' : 'Sky: Cycle');
    ui.skyBtn.textContent = label;
  }

  if (ui.skyBtn) {
    ui.skyBtn.addEventListener('click', () => {
      sky.cycleMode();
      renderer.setAtmosphere(blendSkyAtmosphere(sky.state));
      syncSkyButton();
      ui.skyBtn.blur();
    });
  }

  if (ui.camLockBtn) {
    ui.camLockBtn.addEventListener('click', () => {
      toggleHumanCamLock();
      ui.camLockBtn.blur();
    });
  }

  if (ui.controlsBtn) {
    ui.controlsBtn.addEventListener('click', () => {
      setControlsOpen(!controlsOpen);
      ui.controlsBtn.blur();
    });
  }
  if (ui.controlsCloseBtn) {
    ui.controlsCloseBtn.addEventListener('click', () => {
      setControlsOpen(false);
    });
  }
  if (ui.controlsResumeBtn) {
    ui.controlsResumeBtn.addEventListener('click', () => {
      setControlsOpen(false);
    });
  }
  if (ui.controlsModal) {
    ui.controlsModal.addEventListener('click', (e) => {
      if (e.target === ui.controlsModal) setControlsOpen(false);
    });
  }

  if (ui.touchToggleBtn) {
    ui.touchToggleBtn.addEventListener('click', () => {
      const order = ['auto', 'on', 'off'];
      touchState.mode = order[(order.indexOf(touchState.mode) + 1) % order.length];
      ui.touchToggleBtn.textContent = `Touch: ${touchState.mode[0].toUpperCase() + touchState.mode.slice(1)}`;
      syncTouchVisibility();
      ui.touchToggleBtn.blur();
    });
  }

  function bindCharacterSelect(selectEl, pickerBtn, pickerMenu, getFallbackId, onSelectCharacter) {
    if (pickerBtn && pickerMenu) {
      pickerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = pickerMenu.classList.contains('hidden');
        closeAllCharPickers();
        if (willOpen) {
          pickerMenu.style.left = '';
          pickerMenu.style.right = '';
          pickerMenu.classList.remove('hidden');
          const rect = pickerMenu.getBoundingClientRect();
          if (rect.right > window.innerWidth - 8) {
            pickerMenu.style.left = 'auto';
            pickerMenu.style.right = '0';
          }
          pickerBtn.setAttribute('aria-expanded', 'true');
        }
        releaseControlFocus(pickerBtn);
      });
      pickerMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        const item = e.target.closest('.char-picker-item');
        if (!item) return;
        const val = item.dataset.value;
        closeAllCharPickers();
        clearFrameError();
        if (val) onSelectCharacter(val);
        syncBothPickers();
        releaseControlFocus(pickerBtn);
      });
    }
    if (!selectEl) return;
    selectEl.addEventListener('keydown', (e) => {
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.code !== 'Escape') {
        e.preventDefault();
        releaseControlFocus(selectEl);
      }
    });
    selectEl.addEventListener('change', (e) => {
      clearFrameError();
      if (!e.target.value) {
        selectEl.value = getFallbackId();
        syncBothPickers();
        releaseControlFocus(selectEl);
        return;
      }
      onSelectCharacter(e.target.value);
      syncBothPickers();
      releaseControlFocus(selectEl);
    });
  }

  window.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.char-picker')) closeAllCharPickers();
  });

  bindCharacterSelect(ui.kaijuSelect, ui.kaijuPickerBtn, ui.kaijuPickerMenu, () => (playScale === 'kaiju' ? currentKaijuId : ''), (id) => spawnKaiju(id, true));
  bindCharacterSelect(ui.humanSelect, ui.humanPickerBtn, ui.humanPickerMenu, () => (playScale === 'human' ? currentHumanId : ''), (id) => spawnHuman(id, true));

  ui.resetBtn.addEventListener('click', () => {
    clearFrameError();
    resetCity();
    ui.resetBtn.blur();
  });
  ui.victoryResetBtn.addEventListener('click', resetCity);
  window.addEventListener('resize', () => {
    resizeCanvases();
    syncTouchVisibility();
    controlsNeedsRender = true;
  });

  // Boot & Main Loop
  populateKaijuSelector();
  populateHumanSelector();
  spawnKaiju(currentKaijuId, false);
  resizeCanvases();
  syncTouchVisibility();
  snapCamera();
  updateMatrices();

  // Simulation step: input sampling, kaiju/military/city/vfx updates, camera follow.
  function stepSimulation(dt) {
    frameInput.sprint = pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight') || touchState.sprintToggled;
    frameInput.jumpChargeHeld = isHumanMode() && Boolean(kaiju && typeof kaiju.canChargeJump === 'function' && kaiju.canChargeJump() && (pressedCodes.has('Space') || touchState.flyHeld));
    frameInput.ascend = isHumanMode()
      ? Boolean(kaiju && kaiju.isFlying && (pressedCodes.has('Space') || touchState.ascendHeld))
      : false;
    const hasFSpecial = Boolean(!isHumanMode() && kaiju && kaiju.def.abilities && kaiju.def.abilities.special);
    frameInput.descend = isHumanMode()
      ? Boolean(kaiju && kaiju.isFlying && (pressedCodes.has('KeyX') || touchState.descendHeld))
      : (pressedCodes.has('ControlLeft') || pressedCodes.has('ControlRight') || (!hasFSpecial && pressedCodes.has('KeyF')) || touchState.descendHeld);
    frameInput.beam = isHumanMode()
      ? Boolean(hudBeamHeld || touchState.beamHeld || mouseShootHeld)
      : (pressedCodes.has('KeyB') || hudBeamHeld || touchState.beamHeld);
    frameInput.chest = isHumanMode() && Boolean(kaiju && kaiju.def.abilities.chest && (pressedCodes.has('KeyB') || hudChestHeld || touchState.chestHeld));
    frameInput.meleeHeld = mouseMeleeHeld || touchState.meleeHeld;
    if (isHumanMode()) {
      sampleHumanControls();
    } else {
      frameInput.humanoid = false;
      frameInput.turn = 0;
      frameInput.strafe = 0;
      frameInput.forward = 0;
      frameInput.up = pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp');
      frameInput.down = pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown');
      frameInput.left = pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft');
      frameInput.right = pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight');
      frameInput.moveX = touchState.moveX;
      frameInput.moveY = touchState.moveY;
    }

    const stickMag = Math.hypot(touchState.moveX, touchState.moveY);
    const stickMoving = touchState.active && stickMag > 0.12;
    const firingAimWeapon = Boolean(kaiju.activeBeam || kaiju.activeMechaFire || kaiju.activeChest);
    if (stickMoving && (touchState.aimTouches.size === 0 || firingAimWeapon)) {
      touchState.touchAimOverride = false;
    }
    if (!firingAimWeapon) {
      touchState.steeringBeam = false;
      if (!isHumanMode() && stickMoving && !touchState.touchAimOverride) {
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
      const aimAbility = (kaiju.activeBeam && kaiju.activeBeam.ability)
        || (kaiju.activeChest && kaiju.activeChest.ability)
        || (kaiju.activeMechaFire && kaiju.activeMechaFire.ability)
        || {};
      const maxR = (kaiju.isBloomed && aimAbility.bloomRange) ? aimAbility.bloomRange : (aimAbility.range || 640);
      const steerDist = isHumanMode()
        ? MathUtil.clamp(maxR * 0.56, 10, 28)
        : MathUtil.clamp(maxR * 0.56, 220, 460);
      frameWorld.aim.x = kaiju.x + Math.sin(touchState.steerYaw) * steerDist;
      frameWorld.aim.y = isHumanMode() ? (kaiju.y + 1.35) : 18;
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
    if (frameInput.chest && kaiju && !kaiju.activeChest) {
      kaiju.triggerAbility('chest', frameWorld);
    }
    // On mobile/touch, keep the kaiju stationary while firing breath so the left joystick cleanly steers aim.
    if (touchState.active && (kaiju.activeBeam || kaiju.activeMechaFire || kaiju.activeChest)) {
      frameInput.moveX = 0;
      frameInput.moveY = 0;
      if (isHumanMode()) {
        frameInput.forward = 0;
        frameInput.turn = 0;
        frameInput.strafe = 0;
      }
    }
    frameInput.faceAim = isHumanMode() && !humanCamLocked && Boolean(frameInput.beam || kaiju.activeBeam);
    kaiju.update(dt, frameInput, frameWorld);
    if (isHumanMode()) {
      soldiers.update(dt, kaiju, frameWorld);
    } else {
      if (junior) junior.update(dt, kaiju, frameWorld);
      military.update(dt, kaiju, frameWorld);
      if (typeof soldiers.updateAggregatesOnly === 'function') soldiers.updateAggregatesOnly(dt, kaiju, frameWorld);
    }
    city.update(dt, vfx, kaiju.x, kaiju.z, (isHumanMode() ? 280 : 760) * getEffectiveZoom());
    if (typeof city.updateSpawnedCrystals === 'function') city.updateSpawnedCrystals(dt, frameWorld);
    if (typeof city.updateThrownCars === 'function') city.updateThrownCars(dt, frameWorld);
    vfx.update(dt);
    sky.update(dt);
    renderer.setAtmosphere(blendSkyAtmosphere(sky.state));

    if (scaleBlend !== scaleBlendTarget) {
      const dir = scaleBlendTarget > scaleBlend ? 1 : -1;
      scaleBlend = MathUtil.clamp(scaleBlend + dir * dt / 1.15, 0, 1);
      if ((dir > 0 && scaleBlend >= 1) || (dir < 0 && scaleBlend <= 0)) scaleBlend = scaleBlendTarget;
    }

    const rig = getBlendedCameraRig();
    cameraNear = rig.near;
    const effZoom = getEffectiveZoom();
    if (isHumanMode() && humanCamLocked) {
      humanCamYaw = MathUtil.turnTowards(humanCamYaw, kaiju.yaw, 8.5 * dt, 12, dt);
      humanCamYaw = Math.atan2(Math.sin(humanCamYaw), Math.cos(humanCamYaw));
    } else {
      humanCamYaw = Math.PI;
    }
    const pitchTarget = humanPitchTarget();
    humanCamPitch = MathUtil.lerp(humanCamPitch, pitchTarget, Math.min(1, dt * 2.6));
    if (!isHumanMode()) humanCamPitch = MathUtil.lerp(humanCamPitch, 0, Math.min(1, dt * 4));
    const lookTarget = humanLookYawTarget();
    humanCamLookYaw = MathUtil.lerp(humanCamLookYaw, lookTarget, Math.min(1, dt * 2.6));
    if (!isHumanMode()) humanCamLookYaw = MathUtil.lerp(humanCamLookYaw, 0, Math.min(1, dt * 4));
    const camYaw = ((isHumanMode() && humanCamLocked) ? humanCamYaw : Math.PI) + humanLookYawAmount();
    const sinY = Math.sin(camYaw);
    const cosY = Math.cos(camYaw);
    let goalTargetX = kaiju.x + sinY * rig.back;
    let goalTargetY = Math.max(0, kaiju.y) + rig.targetY;
    let goalTargetZ = kaiju.z + cosY * rig.back;
    let goalCamX = kaiju.x - sinY * rig.camBack * effZoom;
    let goalCamY = Math.max(0, kaiju.y) + rig.camHeight * effZoom;
    let goalCamZ = kaiju.z - cosY * rig.camBack * effZoom;
    const pitchedGoal = {
      targetX: goalTargetX,
      targetY: goalTargetY,
      targetZ: goalTargetZ,
      x: goalCamX,
      y: goalCamY,
      z: goalCamZ
    };
    applyHumanCamPitch(pitchedGoal, sinY, cosY);
    goalTargetX = pitchedGoal.targetX;
    goalTargetY = pitchedGoal.targetY;
    goalTargetZ = pitchedGoal.targetZ;
    goalCamX = pitchedGoal.x;
    goalCamY = pitchedGoal.y;
    goalCamZ = pitchedGoal.z;
    if (humanStreetCameraActive()) {
      const clippedGoal = clipHumanCamera(goalTargetX, goalTargetY, goalTargetZ, goalCamX, goalCamY, goalCamZ);
      goalCamX = clippedGoal.x;
      goalCamY = clippedGoal.y;
      goalCamZ = clippedGoal.z;
    }

    const camFollow = Math.min(1, dt * (scaleBlend !== scaleBlendTarget ? 4.2 : 7));
    cam.targetX = MathUtil.lerp(cam.targetX, goalTargetX, camFollow);
    cam.targetY = MathUtil.lerp(cam.targetY, goalTargetY, camFollow);
    cam.targetZ = MathUtil.lerp(cam.targetZ, goalTargetZ, camFollow);
    cam.x = MathUtil.lerp(cam.x, goalCamX, camFollow);
    cam.y = MathUtil.lerp(cam.y, goalCamY, camFollow);
    cam.z = MathUtil.lerp(cam.z, goalCamZ, camFollow);
    applyHumanCameraWalls();

    vfx.writeShakeOffset(frameShake);
    updateMatrices();
  }

  // Render pass: instanced WebGL scene, then 2D overlay and HUD.
  // `timing` (optional) receives per-phase CPU milliseconds for benchmarking.
  function renderScene(elapsedSec, timing) {
    const t0 = timing ? performance.now() : 0;
    const zoom = getEffectiveZoom();
    const cullRadius = (isHumanMode() ? 280 : 760) * zoom;
    const silhouetteRadius = isHumanMode() ? 620 * zoom : 0;
    renderer.beginFrame();
    renderer.drawSky(invViewProjMat, cam.x, cam.y, cam.z, sky.state);
    city.render3D(renderer, elapsedSec, kaiju.x, kaiju.z, cullRadius, isHumanMode(), silhouetteRadius);
    if (isHumanMode()) soldiers.render3D(renderer, elapsedSec, kaiju.x, kaiju.z, cullRadius);
    else {
      military.render3D(renderer, elapsedSec, kaiju.x, kaiju.z, cullRadius);
      if (typeof soldiers.renderAggregates3D === 'function') soldiers.renderAggregates3D(renderer, elapsedSec, kaiju.x, kaiju.z, cullRadius);
    }
    if (junior && !isHumanMode()) junior.render3D(renderer, elapsedSec);
    kaiju.render3D(renderer, elapsedSec);
    vfx.render3D(renderer, kaiju.x, kaiju.z, cullRadius);
    const t1 = timing ? performance.now() : 0;
    renderer.endFrame(viewProjMat, cam.x, cam.y, cam.z);
    const t2 = timing ? performance.now() : 0;

    ctx2d.clearRect(0, 0, view.width, view.height);
    vfx.renderOverlay2D(ctx2d, viewProjMat, view.width, view.height);
    if (isHumanMode() && typeof soldiers.renderOverlay2D === 'function') soldiers.renderOverlay2D(ctx2d, viewProjMat, view.width, view.height);
    if (junior && !isHumanMode()) junior.renderOverlay2D(ctx2d, viewProjMat, view.width, view.height);
    drawAimReticle2D(elapsedSec);
    drawChargeBar2D();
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
    renderer, military, soldiers, junior, vfx, sfx, sky, frameWorld, frameInput, pressedCodes, mouse,
    get humanCamLocked() { return humanCamLocked; },
    get humanCamYaw() { return humanCamYaw; },
    get humanCamPitch() { return humanCamPitch; },
    get humanCamLookYaw() { return humanCamLookYaw; },
    get controlsOpen() { return controlsOpen; },
    setHumanCamLocked,
    setControlsOpen,
    setMouseMeleeHeld(v) { mouseMeleeHeld = Boolean(v); },
    togglePerf: togglePerfOverlay,
    spawnKaiju, spawnHuman, resetCity, snapCamera, updateAim3D, stepSimulation, renderScene,
    get cam() { return cam; }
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
  let animClockSec = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!loopPaused && !controlsOpen && !document.hidden) {
      try {
        animClockSec += dt;
        const t0 = perfState.visible ? performance.now() : 0;
        stepSimulation(dt);
        const t1 = perfState.visible ? performance.now() : 0;
        renderScene(animClockSec, perfState.visible ? perfState.timing : null);
        if (perfState.visible) updatePerfOverlay(now, t1 - t0);
      } catch (err) {
        reportFrameError(err);
      }
    } else if (controlsOpen && controlsNeedsRender && !loopPaused && !document.hidden) {
      controlsNeedsRender = false;
      try {
        renderScene(animClockSec, null);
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
