# Kaiju Rampage 3D — Design Criteria, Godzilla Action Reference & Future Kaiju Catalog

Reference blueprint extracted from the implemented Godzilla 3D benchmark (`src/kaiju/godzilla3d.js`, `src/kaiju/registry.js`, `src/abilities/abilitySystem3d.js`, `src/engine/renderer3d.js`). Every new playable Kaiju registers through `window.Kaiju3D.KaijuRegistry.register({ id, name, title, capabilities, stats, theme, abilities, render3D })` and shares the pooled WebGL2 instanced renderer, audio engine, city/military simulation, and input bindings.

---

## 1. Godzilla Action & Animation Catalog

| Action | Trigger | Duration / Timing | Physical Pose & Animation Behavior | VFX, SFX & Gameplay Mechanics |
| :--- | :--- | :--- | :--- | :--- |
| **Titanic Walk** | `W` `A` `S` `D` | Continuous (`walkCadence: 2.9`) | Alternating plantigrade foot stride & swing-foot lift (`6.5 * S`); lateral weight sway (`5.8 * S`) over planted leg, vertical body heave, opposing hip/shoulder roll (`0.068 rad`), shoulder counter-twist (`0.095 rad`), and tail sinusoidal sway. | Ground dust puff + camera footstep shake (`4.0`, `0.24s`) + heavy sub-bass footstep SFX + crushes trees (`radius * 0.9`) and military units (`radius * 1.42`). |
| **Shift Run & Ram** | Hold `Shift` + `W` `A` `S` `D` | Continuous while moving (disabled during beam) | Speed multiplier `1.78×`, cadence `1.55×`, forward torso sprint lean (`+0.14 rad` pitch), heavier camera shake (`1.45×`). | Stomp DPS boosted (`3.4×`); high-speed building contact (`ramImpactCooldown: 0.34s`) deals `185` ram burst damage with radial dust shockwave, rubble chunks, and building-hit SFX. |
| **Atomic Breath (`beam`)** | `B` (aimed toward cursor) | Charge `0.72s` + Fire `1.25s`, Cooldown `2.6s`, Cost `34 EN` | **2-Stage Pose:**<br>1. *Inhale Windup (`0–0.72s`)*: Dorsal plates ignite tail-to-neck (`calcSpineGlow`), chest draws back, chin lifts (`-0.20 rad`), jaw parts as energy crests in throat, arms gather wide.<br>2. *Forward Blast Stance (`0.60s–end`)*: Torso leans forward (`+0.16 rad`), head points decisively toward aim vector, jaws open wide, clawed arms splay wide outward (`±0.88 rad`), glowing eyes turn Cherenkov cyan. | Climbing electric sparks + converging mouth vortex during charge; tapered nozzle (`0.11×` inside jaws) flares `72` units ahead into 11-segment multi-layer beam (`320 DPS`, `range: 820`, `beamRadius: 34`), nuclear flame particles, impact scorch/fireball, and deep layered fire SFX. |
| **Tail Swipe (`sweep`)** | `T` | `0.48s` anim, Cooldown `1.7s`, Cost `18 EN` | Direction alternates left/right (`tailSide *= -1`) on each press. Quick `28%` windup draw-back followed by wide `2.55 rad` whip propagating down all `16` tail segments (`followRate: 30`). | Wide rearward cone (`arcRadians: Math.PI * 1.48`, `range: 250`, `verticalReach: 95`) deals `150` damage + destroys jets/tanks (`range + 25`), spawns cyan slash arc + shockwave (`shake: 10`), heavy whoosh/boom SFX. |
| **Claw Bash (`melee`)** | `Left Click` (aimed toward cursor) | `0.44s` anim (`36%` windup), Cooldown `0.75s`, Cost `10 EN` | Alternating left/right arms (`clawSide *= -1`): winds arm high/back (`raiseAmt +10.5`, `swingYaw ±0.48`), then slams across chest (`0.28` dash snap) with torso yaw lunge into target. | Forward lunge speed (`95`), narrow front cone (`1.38 rad`, `range: 195`, `verticalReach: 115`) dealing `165` damage; spawns wall-colored concrete chunks + dust clouds thrown along the arm swing vector on hit. |
| **Kaiju Roar (`roar`)** | `R` | `2.2s` emote, Cooldown `2.8s`, Cost `0 EN` | Throws head back (`-0.34 rad`), drops lower jaw wide (`1.15×`), raises/spreads arms, ignites soft dorsal pulse. | Periodic sonic shockwave rings (`0.28s` interval) from mouth (`radius * 3.4`), sustained `1.05s` camera tremor (`5.2`), signature titanic SKREEONK roar SFX. |

---

## 2. Structural & Technical Design Criteria (Engine & Art Standards)

Apply these standards to keep all future Kaiju cohesive, movie-faithful, and fast on low-end hardware:

### A. Silhouette & Proportions
- **Cohesive Anatomical Hierarchy**: Size head/neck smaller relative to torso height so the monster reads giant-scale (Godzilla uses compact `HS = S * 0.78` skull over a tapered 7-ring neck into an upright `168`-unit height).
- **Avoid "Balloon Limb" Silhouettes**: Seat shoulders/hips deeply into the ribcage or pelvis (`pushHiSphere` overlap) rather than flaring wide lateral spheres; favor front-to-back chest/thigh depth over excessive lateral width.
- **Unified Rigid Facial Basis**: Compute pitched/yawed orthogonal basis (`hFwd`, `hUp`, `hRight`) for skull features (`cranium`, `brows`, `eyes`, `pupils`, `snout`, `jaw`, `fangs`, `mouthPos`) so roaring, diving, or aiming pitches the head cleanly without parts sliding apart.
- **Overhanging Brow Framing & Emission Balance**: Seat eyes beneath distinct upper/lower orbital rims and moderate idle iris emissive glow (`~0.34`), saving high emissive brightness (`0.85–1.0`) for ability states.

### B. Shader, Texture & Geometry Budgets
- **Object-Space Scale Shader (`SKIN = -1.0`)**: Pass `emissive = -1.0` for hide primitives so `keloidScale(vSkinPos)` normal perturbations stay rigidly locked onto moving limbs without swimming. Keep small facial spheres `< 14` world units wide so shader vertex displacement (`clamp((modelScale.x - 14.0) * 0.05, 0, 1.35)`) stays suppressed on eyes and snouts.
- **Instanced Geometry Primitives**: Compose creatures using pooled primitives (`pushBox`, `pushWedge`, `pushCylinder`, `pushSphere`, `pushHiSphere`, `pushTohoFin`, `pushClaw`, `pushGlowCylinder`, `pushGlowSphere`).
- **Performance Targets**:
  - Keep per-Kaiju triangle count under **`~60,000`–`90,000` triangles** (`~60,240` benchmark on Godzilla).
  - Reserve `pushHiSphere` (`320` tris) for major silhouette volumes (torso, thighs, skull); use `pushSphere` (`160` tris) for toes, fingers, neck rings, teeth mounts, and distal tail segments.
  - Perform **zero per-frame heap allocations** inside `render3D`; mutate pre-allocated objects like `kaiju.mouthPos` in place.

### C. Controls, Flight & Audio Rules
- **Standardized Control Mapping**:
  - `WASD`: Ground/flight movement
  - `Shift`: Sprint / Ram (or Wing Dash / Dive Charge)
  - `Space` / `C` or `F`: Ascend / Descend (enabled automatically when `capabilities.canFly === true`; buildings shorter than `kaiju.y + 4` are flown over cleanly)
  - `B` (`beam`), `T` (`sweep`), `Left Click` (`melee`), `R` (`roar`)
- **Mouth / Nozzle Alignment**: Mutate `kaiju.mouthPos` (or weapon origin in `render3D`) and taper `beam` origins inside jaws/emissive emitters (`0.11×` -> `1.0×` over `~70` units) before flaring to full width.
- **Audio Bus Safety**: Route all new SFX/roars through the isolated Web Audio `sfx` module (separate dynamically compressed SFX bus from music bus) to avoid clipping/static during overlapping destruction impacts.

---

## 3. Future Kaiju Concepts & Custom Ability Hooks

Note: `AbilitySystem3D` supports full custom behavior on any ability slot via **`onTrigger(kaiju, ability, world)`** and **`onUpdate(kaiju, ability, world, dt)`**, or by reusing built-in `kind: 'beam' | 'sweep' | 'melee' | 'roar'`.

### Concept 1: **Rodan** (*The Fire Demon — High-Speed Aerial Striker*)
- **Role / Mobility**: Fast supersonic flyer (`canFly: true`, `maxAltitude: 230`, `ascendSpeed: 155`, `flySpeedMultiplier: 1.65`).
- **Model Blueprint (`src/kaiju/rodan3d.js`)**: Angular spiked crests behind narrow armored beak, articulated multi-segment membranous wings flapping (`Math.sin(time * speed)` with banked `kaiju.roll` during turns), chest magma plates (`SKIN` + molten orange crack accents), talons tucked cleanly in flight and extended near `y < 30`.
- **Signature Powers**:
  - `B` (**Uranium Heat Beam** — `kind: 'beam'`): Warm volcanic crimson-amber thermal ray (`coreRgb: [1.0, 0.96, 0.85]`, `glowRgb: [1.0, 0.36, 0.08]`), short charge (`0.38s`), tight beak-tip taper.
  - `T` (**Sonic Boom Shockwave** — `kind: 'sweep'` or custom `onTrigger`): Banking wing-clap overfly emitting an expanding supersonic ring (`range: 310`) that flattens shorter buildings directly underneath flight path and downs nearby fighter jets.
  - `Left Click` (**Talon Dive Strike** — `kind: 'melee'`): Forward banking wing-lunge & dual talon rake (`lungeSpeed: 160`, wide vertical reach `140` so airborne strikes shred skyscraper rooftops cleanly).
  - `R` (**Volcanic Screech** — `kind: 'roar'`): Wing-spread hover crest flare with fiery ash particles.

### Concept 2: **King Ghidorah** (*The Three-Headed Terror — Triple-Beam Siege Colossus*)
- **Role / Mobility**: Towering heavy flyer/walker (`canFly: true`, `maxAltitude: 210`, `speed: 58`, `flySpeedMultiplier: 1.35`, massive dual golden bat wings, twin spiked tails).
- **Model Blueprint (`src/kaiju/ghidorah3d.js`)**: Golden metallic scaled hide (custom gold palette on `SKIN` shader), **3 independent sinuous 6-ring necks & crowned crescent-horned heads** (`leftHead`, `centerHead`, `rightHead`) with independent slight phase offsets and yaw tracking toward cursor!
- **Signature Powers**:
  - `B` (**Triple Gravity Beams** — custom `onTrigger` + `onUpdate`): Fires 3 jagged/waving lightning-gold gravity beams originating from all 3 `mouthPos` anchors that converge onto `world.aim` (`coreRgb: [1.0, 1.0, 0.90]`, `glowRgb: [1.0, 0.82, 0.14]`), causing wide cluster devastation at impact.
  - `T` (**Hurricane Wing Gale** — custom `onTrigger`): Massive twin wing beats pushing cone rubble/dust clouds outward around flanks (`range: 290`, high vertical reach `150` clearing tall towers).
  - `Left Click` (**Twin-Tail & Tricranial Snap** — `kind: 'melee'`): Alternating outer heads whip forward in biting strikes while twin tails lash backward (`360°` threat control).
  - `R` (**Bidibidibidi Wing Flare**): Raises all 3 heads and unfurls golden wings skyward while crackling electric sparks ripple along wingtips.

### Concept 3: **Mothra** (*Queen of the Monsters — Agile Radiant Support/Caster*)
- **Role / Mobility**: Agile hovering flyer (`canFly: true`, `maxAltitude: 245`, `ascendSpeed: 150`, crisp acceleration & tight turn radius).
- **Model Blueprint (`src/kaiju/mothra3d.js`)**: Segmented fuzzy thorax/abdomen, large glowing geometric patterned forewings/hindwings (layered translucent-looking glowing wedges using `pushWedge` + `pushGlowSphere` accent eyespots), large glowing blue compound eyes, 6 folded forelimbs.
- **Signature Powers**:
  - `B` (**Antennae Prism Beams** — `kind: 'beam'`): Dual synchronized golden-violet laser beams firing cleanly from dual antennae tips (`beamRadius: 22`, fast `0.32s` charge, sustained precision building slicer).
  - `T` (**Reflective Poison Powder Cloud** — custom `onTrigger` / `onUpdate`): Releases a lingering shimmering golden-emerald scale cloud beneath Mothra that continuously damages/collapses buildings underneath and short-circuits incoming jet squadrons while soaring overhead.
  - `Left Click` (**Wing Gust Dash** — `kind: 'melee'` + short dash): Rapid wing-beat surge (`lungeSpeed: 185`) knocking structures over with concentrated wind shockwaves.
  - `R` (**Luminous Chorus**): Bright bioluminescent wing pulse + shimmering spore rings (`energy` bonus regen spike during pulse).

### Concept 4: **Mechagodzilla (Kiryu / Heisei)** (*Armored Precision Artillery*)
- **Role / Mobility**: Heavy armored ground walker with thruster bursts (`canFly: false` or short hover-jet booster via `capabilities.canFly: true, maxAltitude: 85`!).
- **Model Blueprint (`src/kaiju/mechagodzilla3d.js`)**: Flat-shaded silver-titanium angular armor panels (`emissive: 0` instead of `SKIN`), exposed mechanical piston joints, glowing crimson/gold visor optic band, angular titanium dorsal fins, chest Absolute Zero / Plasma Grenade hatch.
- **Signature Powers**:
  - `B` (**Mega-Buster / Chest Plasma Cannon** — `kind: 'beam'`): Rapid multi-color/orange or icy cryo-white chest hatch beam (chest panels slide open during `0.5s` windup, beam anchors cleanly inside open chest aperture).
  - `T` (**All-Weapons Missile Salvo** — custom `onTrigger` + `onUpdate`): Fires 12 arcing homing micro-missiles from shoulder pods fan-spreading across `360°` buildings and incoming jets.
  - `Left Click` (**Electrified Titan Punch / Plasma Blade** — `kind: 'melee'`): Piston-driven straight punch / wrist-blade jab with crisp metallic spark bursts.
  - `R` (**Targeting Lock Override / Thruster Vent**): Jet-pack steam exhaust + visor flare scan ring.

### Concept 5: **Anguirus** (*Relentless Armored Brawler & Rolling Siege Tank*)
- **Role / Mobility**: Quadrupedal low-slung ground juggernaut (`canFly: false`, ultra-high `ramImpactDamage: 260`, fast sprint charge).
- **Model Blueprint (`src/kaiju/anguirus3d.js`)**: Wide spiked dorsal carapace (`pushTohoFin` + jagged horn clusters across armored back), 4 sturdy clawed legs, horned snout & spiked tail club.
- **Signature Powers**:
  - `B` (**Sonic Spine Quake / Roar Beam** — `kind: 'beam'`): Short-range directional ground-hugging ultrasonic shock cone crumbling foundations in front.
  - `T` (**Carapace Ball Charge / Spin Slam** — custom `onTrigger` + `onUpdate`): Curls into an armored spiky ball hurtling across the map and smashing straight through multiple city blocks.
  - `Left Click` (**Horned Lunge & Tail Club** — `kind: 'melee'`): Alternates fierce nasal-horn gore forward with spiked carapace shoulder smash.
  - `R` (**Ground-Shaking Bellow**): Plants all 4 legs and shatters nearby windows/military units (`range: 180`).
