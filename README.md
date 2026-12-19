# Kaiju Rampage 3D

A zero-build-step WebGL2 3D kaiju destruction simulator featuring 15 playable monsters, destructible city blocks with 3-tier LOD culling, military units (tanks and fighter jets), procedural Web Audio SFX & orchestral music, and desktop + mobile touch controls.

## Running Locally

No bundler or build step is required—serve the repository root with any static HTTP server:

```bash
python -m http.server 5180
```

Then open `http://localhost:5180/` in a WebGL2-capable browser.

## Controls

| Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` / Arrow Keys | Move |
| `Shift` | Run & Ram (boosts stomp DPS and building ram damage) |
| `Mouse` / `Scroll` | Aim / Camera zoom |
| `B` (hold) | Primary Beam / Breath attack |
| `T` | Tail Swipe / Signature Special |
| `Left Click` | Melee / Assault attack |
| `R` | Kaiju Roar |
| `Space` / `F` (or `Ctrl`) | Kaiju-specific Space ability (Fly/Land, Burrow/Surface, Teleport, Burning Mode, Flower/Beast toggle) & Descend |
| `P` / `F3` | Toggle real-time performance & triangle-count overlay |

Touch devices (or narrow viewports) automatically show an on-screen virtual joystick and action buttons (`Touch: Auto` in the header can also be toggled manually).

## Playable Roster (15 Kaiju)

1. **Godzilla** — Classic atomic breath, 360° tail swipe, claw slash, and `Space` Burning Godzilla meltdown mode
2. **Godzilla Minus One** — Sequential pistoning dorsal plates, high-impact nuclear heat ray, and G-cell regeneration
3. **Shin Godzilla** — Smoke-to-photon laser escalation, dorsal spine rays, and jaw/body ram
4. **Biollante** — `Space` Flower / Beast form toggle, toxic sap / bud laser, vine whip, and ground vine sprout
5. **Mechagodzilla (Kiryu)** — `Space` jetpack flight, Plasma Mega Buster, All-Weapons Missile Salvo, and alternating hand machine guns & rockets
6. **King Ghidorah** — `Space` flight, Triple Gravity Beams, Hurricane Wing Gale, and alternating 3-head bite
7. **Rodan** — `Space` flight, Sonic Scream Blast, Sonic Wing Clap, and Talon Dive Strike
8. **Mothra** — `Space` flight, Prism Antennae Lasers, Golden Powder Cyclone, and Silk String Shot
9. **SpaceGodzilla** — `Space` flight, Corona Beam, Crystal Fortress Eruption, and Godzilla Junior NPC interactions
10. **Gigan** — `Space` cyber-warp teleport, Cluster Laser Vision, Buzzsaw Cyclone, and Scythe Hook Slash
11. **Destoroyah** — `Space` flight, Micro-Oxygen Ray, Oxygen Pincer Lash, and Laser Horn Slicer
12. **Megalon** — `Space` burrowing, Horn Lightning, Seatopian Quake, and Twin Drill Gore
13. **Jet Jaguar** — `Space` flight, Twin Wrist Beams, Somersault Smash, and Martial Combo
14. **Showa Godzilla** — `Space` Atomic Breath flight, Flying Dropkick, Drop Chop, and 1965 Victory Dance
15. **Anguirus** — Low-slung quadrupedal armored juggernaut with Sonic Spine Quake, Carapace Ball Charge, Horn Gore & Tail Club, and Earth-Shaker Bellow

## Project Structure

- `index.html`, `styles.css`, `vercel.json` — HUD shell, touch controls, and static hosting config
- `src/game3d.js` — Main loop, camera, input/touch handling, HUD, minimap, error recovery, and perf overlay
- `src/engine/` — Instanced WebGL2 renderer (`renderer3d.js`), city & LOD (`city3d.js`), military (`military3d.js`), Godzilla Junior (`junior3d.js`), VFX (`vfx3d.js`), Web Audio (`sfx.js` + `sfxKaiju.js`), math (`math3d.js`)
- `src/abilities/` — Core ability engine & extension hooks (`abilitySystem3d.js`) and monster-specific abilities/beam styles (`specialAbilities3d.js`)
- `src/kaiju/` — Registry & shared kaiju physics (`registry.js`), wing helper (`wingHelper3d.js`), and the 14 individual kaiju definitions
