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
  - `Space` / `C` or `F`: Ascend / Descend / Mode Toggle (enabled via `capabilities.canFly`, `canBurrow`, `canTeleport`, `canBurn`, `canBloom`; buildings shorter than `kaiju.y + 4` are flown over cleanly)
  - `B` (`beam`), `T` (`sweep`), `Left Click` (`melee`), `R` (`roar`)
  - `P` / `F3`: Toggle live FPS, triangle count, instance count, and CPU timing overlay (`renderer.getStats()`)
- **Mouth / Nozzle Alignment**: Mutate `kaiju.mouthPos` (or weapon origin in `render3D`) and taper `beam` origins inside jaws/emissive emitters (`0.11×` -> `1.0×` over `~70` units) before flaring to full width.
- **Audio Bus Safety**: Route all new SFX/roars through the isolated Web Audio `sfx` module (`src/engine/sfx.js` core + `src/engine/sfxKaiju.js` monster SFX, or `sfx.registerRoar(kaijuId, fn)`).

---

## 3. Roster Status, Custom Ability Hooks & Next Kaiju Concept

Note: `AbilitySystem3D` (`src/abilities/abilitySystem3d.js`) supports custom behavior without editing core files via:
- Per-ability **`onTrigger(kaiju, ability, world)`** and **`onUpdate(kaiju, ability, world, dt)`**
- **`Abilities.registerKind(kind, { trigger, update, render3D })`** and **`Abilities.registerBeamStyle(style, renderFn)`** (used by `src/abilities/specialAbilities3d.js`)

### Implemented Roster (14 Kaiju)
`godzilla`, `minusone`, `shingodzilla`, `biollante`, `mechagodzilla` (Kiryu), `ghidorah`, `rodan`, `mothra`, `spacegodzilla`, `gigan`, `destoroyah`, `megalon`, `jetjaguar`, and `showagodzilla` are all implemented in `src/kaiju/`. (Original concepts 1–4 — Rodan, King Ghidorah, Mothra, and Mechagodzilla — are now live.)

### Next Planned Concept: **Anguirus** (*Relentless Armored Brawler & Rolling Siege Tank*)
- **Role / Mobility**: Quadrupedal low-slung ground juggernaut (`canFly: false`, ultra-high `ramImpactDamage: 260`, fast sprint charge).
- **Model Blueprint (`src/kaiju/anguirus3d.js`)**: Wide spiked dorsal carapace (`pushTohoFin` + jagged horn clusters across armored back), 4 sturdy clawed legs, horned snout & spiked tail club.
- **Signature Powers**:
  - `B` (**Sonic Spine Quake / Roar Beam** — `kind: 'beam'`): Short-range directional ground-hugging ultrasonic shock cone crumbling foundations in front.
  - `T` (**Carapace Ball Charge / Spin Slam** — custom `onTrigger` + `onUpdate`): Curls into an armored spiky ball hurtling across the map and smashing straight through multiple city blocks.
  - `Left Click` (**Horned Lunge & Tail Club** — `kind: 'melee'`): Alternates fierce nasal-horn gore forward with spiked carapace shoulder smash.
  - `R` (**Ground-Shaking Bellow**): Plants all 4 legs and shatters nearby windows/military units (`range: 180`).
