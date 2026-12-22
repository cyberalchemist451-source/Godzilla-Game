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
| `Space` (street scale) | Jump |
| `G` (street scale) | Grab / throw a nearby soldier, if the character can grab |
| `P` / `F3` | Toggle real-time performance & triangle-count overlay |
| `Sky` button | Cycle auto day/night, locked day, or locked night |

Touch devices (or narrow viewports) automatically show an on-screen virtual joystick and action buttons (`Touch: Auto` in the header can also be toggled manually). In street scale the joystick walks and turns, **LEFT/RIGHT** sidestep, **JUMP** jumps and a second tap starts flight, holding **CLIMB** rises, holding **DOWN** descends, **HOLD** charges the palm laser, **CHEST** holds the unibeam, **T** slams, **ATK** punches, **GRAB** grabs or throws, and **QUOTE** speaks. Tap the view to aim; while a beam is firing, the joystick steers the shot.

The city sky runs a day/night cycle: sun and clouds by day, moon and stars by night. Day turns to night over 30 minutes, then night returns to day over the next 30 minutes. Lighting shifts with the sky in both street and kaiju play. The **Sky** button next to Sound locks day, locks night, or resumes the cycle.

## Street-Scale Humans

A second **Human** dropdown sits next to the kaiju list. Selecting a human zooms the camera down to street level; selecting a kaiju zooms back out. The first street-scale hero is **Iron Man**:

- Human movement is separate from kaiju `WASD` map controls: `W/S` walk forward and back, `A/D` turn, `Q/E` strafe left and right
- `Shift` sprint, `Space` jump, hold click for palm repulsors, `B` chest unibeam, `F` punch, `T` ground slam, `R` "I am... Iron man"
- Double-tap `Space` to fly. While airborne, hold `Space` to climb and hold `X` to descend; release either key to hover. Keep holding `X` to settle onto the street or a rooftop
- Flight cruise is twice sprint speed. Hold `Shift` while flying to double that cruise speed. Flight poses lean into the motion, and palm/boot repulsors fire as boosters
- Hold click for a two-second audible charge, then fire a continuous palm laser aimed by the cursor. The next click swaps to the other arm. Hold `B` for a larger chest repulsor laser that turns the torso toward the aim. `T` dives or hops into a superhero landing that cracks the pavement in an area around him
- Flight boosters follow the boots and palms, stay short, and taper to a point. Sprint flight lengthens those boosters a little and raises the thruster sound with the speed increase
- `G` grab a nearby soldier, `G` again to throw
- Humanoid mode starts with the street camera locked behind the character. `C` or the **Cam** button unlocks the free street camera. While unlocked, firing turns the character to face the shot
- Moving the mouse to the top of the street view tilts the humanoid camera up; moving it to the bottom tilts the view down. Moving it to the left or right edge glances the camera that way without turning the character. The middle of the screen stays level
- In humanoid mode the street camera stops at building walls instead of clipping inside them
- The mouse reticle can aim freely across the street view, including ground, soldiers, buildings, and sky. Repulsor blasts and the chest unibeam fire toward that aim point
- Punch and kick show a short swipe trail on the attack, without a persistent hitbox range marker
- Buildings are solid at this scale. A humanoid only damages buildings if `canDamageBuildings` is enabled. Iron Man can. Punches leave scuffs, and repulsor / unibeam hits leave burns that linger, then fade
- Humanoids stand on the street, park, and path surfaces. Cars and rubble block walking unless the character jumps on top
- Cars drive the roads in both street and kaiju play. Stationary parked cars sit along the curbs, out of the traffic lanes. Cars spawn only around the current view, out to the active render distance. Humanoid punches, kicks, and gunfire chip cars until they smoke and explode. Kaiju attacks and footsteps destroy cars instantly
- Building hits no longer flash the whole structure white, at kaiju or humanoid scale. Kaiju building damage is otherwise unchanged
- In kaiju mode, damaged buildings keep standing while showing cracks, chipped corners, broken floors, roof wreckage, and street rubble instead of only shrinking until they collapse
- Tanks and jets are replaced by soldiers posted across the city. They render in nearby, walk a small patrol, and shoot inside aggro range. Hitting one soldier alerts nearby soldiers
- Small street details such as lamps, hydrants, and park trees draw in street mode and despawn in kaiju mode. Cars stay visible at both scales
- Street mode uses closer fog and cheap distant building silhouettes so the skyline stays blocked without drawing full detail at long range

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
- `src/engine/` — Instanced WebGL2 renderer (`renderer3d.js`), city sky cycle (`sky3d.js`), city & LOD (`city3d.js`), military (`military3d.js`), Godzilla Junior (`junior3d.js`), VFX (`vfx3d.js`), Web Audio (`sfx.js` + `sfxKaiju.js`), math (`math3d.js`)
- `src/abilities/` — Core ability engine & extension hooks (`abilitySystem3d.js`) and monster-specific abilities/beam styles (`specialAbilities3d.js`)
- `src/kaiju/` — Registry & shared kaiju physics (`registry.js`), wing helper (`wingHelper3d.js`), and the 14 individual kaiju definitions
- `src/humans/` — Street-scale human registry and the Iron Man hero
- `src/engine/soldiers3d.js` — Street-scale soldier squads, ragdolls, grab/throw
