# Tidenlicht: ein eigenes Spiel (Browser, Three.js, isometrisch, Handy zuerst)
Original world. Do not borrow characters, names, designs or music from any existing game, film or book.

World: a lonely red-and-white lighthouse stands on a reef in the night sea. Its two opposite light beams sweep a board of 61 hexagons.
Two peoples fight for the reef. In the beam the Lampenwacht is stronger, in darkness the Tiefenvolk. Contested hexes are fought over in a real-time arena.

Look: stylised, characterful, richly detailed miniature figures (like hand-painted tabletop models), chunky readable silhouettes, seen from above at ~45 degrees and often SMALL on a phone.
- Lampenwacht: storm-coast lighthouse crew. Brass 0xc8963e, oilskin yellow 0xe0a92e, signal red 0xc8382a, sailcloth 0xe8dcc0, leather 0x5b3a26, dark iron 0x3b4449, warm glowing glass 0xffc46b (e 1.5-2.5).
- Tiefenvolk: bioluminescent abyss dwellers. Deep violet 0x4a2a6b, plum 0x7a2f6e, abyss teal 0x135e63, wet slate 0x26404a, coral pink 0xff6f91, bone 0xd9cfae, glow cyan 0x5dfbe0 / magenta 0xff4fc0 (e 1.5-2.5).

## Figures (id: role, look, attack, special)
Lampenwacht
- waerterin: leader. Old lighthouse keeper woman in long oilskin coat, sou'wester hat, grey braid, big staff topped with a Fresnel-lens lantern. Attack: thrusts lantern staff, light bolt. Special: raises lantern high, blinding flash.
- funken: small quick lamplighter youth, short jacket, goggles, satchel of sparklers, burning sparkler in each hand. Attack: fast throw. Special: dash with sparks.
- harpunier: broad bearded harpooner, knitted jumper, rope coil, heavy brace-mounted harpoon gun. Attack: recoil shot. Special: braced heavy shot.
- taucher: huge brass deep-sea diving suit, riveted, round grilled porthole glowing warm, air hoses, dragging an anchor as weapon. Attack: anchor swing. Special: anchor slam on the ground.
- moewe: giant storm gull with leather flying harness, brass beak-guard and small lamp on its chest, hovers with flapping wings. Attack: wing gust/feather. Special: swoop dive.
- krebs: clockwork brass crab the size of a cart, visible gears, boiler with chimney, one big pincer and one flame nozzle. Attack: nozzle flame. Special: drops/ejects a steam mine from the back.
Tiefenvolk
- anglerin: leader. Witch of the deep with anglerfish head, needle teeth, glowing lure on a stalk, flowing fin robe, bone sceptre. Attack: lure flicks out an orb. Special: arms spread, pulling whirl.
- graetling: small wiry fish-bone imp, exposed glowing ribs, big eyes, back spines, fishbone spear. Attack: spear jab. Special: leaping lunge.
- qualle: floating jellyfish priestess, translucent layered bell, glowing organs, frilly arms and long tentacles around a slender torso. Attack: bell pulse. Special: discharge, tentacles flare outward.
- muraene: thick moray serpent reared up like a cobra, coiled body on the ground, patterned skin, fins, gaping second jaw. Attack: head snap/spit. Special: coiled spring bite.
- koloss: massive giant grown out of coral, sponges, barnacles, shells and anemones, glowing cracks, one arm a boulder fist. Attack: throws reef chunk. Special: two-fist ground slam.
- tinte: octopus sorcerer walking on curled arms, big mantle head, slit eyes, wearing a sunken ship's wheel as a collar, holding curved coral blades. Attack: blade slash. Special: squirts ink cloud.

## Figure contract (js/fig_<group>.js)
`export const figures = { id: { height, build(){... return bake(root)}, animate(fig, s){...} }, ... }`
- Import only from './kit.js' (read it first: M, G, joint, add, pair, bake, ease). js/fig_demo.js is a minimal sample.
- Face +Z, right-hand weapon on -X side (viewer's left when seen from front), feet/base at y=0. Heights: funken/graetling ~1.5, waerterin/anglerin/harpunier ~2.0, moewe/qualle/muraene/tinte/krebs ~1.7-2.1, taucher/koloss ~2.5. Footprint radius <= 0.85 (wings/anchor/pincers may stick out to 1.3).
- 6,000-14,000 triangles, 6-14 joints (each joint = 1 draw call, +1 if it holds translucent parts). Many parts per joint are fine: they merge. Never create own materials or lights.
- Real detail: faces, fingers or gripping hands, belts, buckles, rivets, stitching, folds, straps, scales, fins, suckers; layered silhouettes, not plain primitives stuck together. Use lathe/tube/plate/warp/noise. No floating or gaping parts. Avoid large pure-metal dark areas: metal m 0.6-0.9 with r 0.3-0.45 reads best.
- animate(fig, s) sets joint transforms ABSOLUTELY from s every frame (no accumulation, no allocation). s = { t: seconds, dt, move: 0..1 blend, attack: -1 or 0..1 progress (hit/launch at 0.4), special: -1 or 0..1 (effect at 0.5), hurt: 1..0 decaying, death: -1 or 0..1 (collapse, ends flat/sunk, stays) }. Animate only inside root's joints; do not touch root position/rotation/scale. Idle must breathe and move secondary parts (braid, tentacles, flames, gears). Strong anticipation and follow-through.
- Optional: fig.muzzle = joint name + offset is not needed.

## Checking
`node shot.mjs "viewer.html?mod=js/<file>.js&id=<id>&pose=idle" shots/<id>.png` gives game view, front, side, back; `&pose=strip` gives 2x move, 3x attack, 2x special, death; `&lit=1` in the light beam. View the PNG with Read, criticise it honestly like an art director, fix and repeat (about 3-5 rounds per figure). It prints tris/meshes and any errors.
Only touch your own file(s). Do not edit kit.js; if it has a bug, report it at the end. Machine is shared (4 cores): one render at a time.
Final answer: under 120 words: files, tris per figure, anything unusual.
