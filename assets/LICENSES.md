# Asset licenses

Every downloaded asset goes here: file name, source URL, license.

| File | Source | License |
|---|---|---|
| libs/draco/draco_decoder.wasm, libs/draco/draco_wasm_wrapper.js | Google Draco decoder as shipped with three.js 0.187.0 (node_modules/three/examples/jsm/libs/draco/gltf), https://github.com/google/draco | Apache-2.0 |
| hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr | Poly Haven, "Kloofendal 48d Partly Cloudy (Pure Sky)", https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | CC0 |
| textures/asphalt_02/asphalt_02_{diff,nor_gl,rough}_1k.jpg | Poly Haven, "Asphalt 02", https://polyhaven.com/a/asphalt_02 | CC0 |
| textures/concrete_pavement/concrete_pavement_{diff,nor_gl,rough}_1k.jpg | Poly Haven, "Concrete Pavement", https://polyhaven.com/a/concrete_pavement | CC0 |
| textures/facades/Facade002_* | ambientCG, "Facade 002", https://ambientcg.com/view?id=Facade002 | CC0 |
| textures/facades/Facade018A_* | ambientCG, "Facade 018 A", https://ambientcg.com/view?id=Facade018A | CC0 |
| textures/facades/Facade019A_* | ambientCG, "Facade 019 A", https://ambientcg.com/view?id=Facade019A | CC0 |
| textures/facades/Facade020A_* | ambientCG, "Facade 020 A", https://ambientcg.com/view?id=Facade020A | CC0 |
| textures/facades/Facade021A_* | ambientCG, "Facade 021 A", https://ambientcg.com/view?id=Facade021A | CC0 |
| textures/facades/Facade022A_* | ambientCG, "Facade 022 A", https://ambientcg.com/view?id=Facade022A | CC0 |
| textures/facades/Facade024A_* | ambientCG, "Facade 024 A", https://ambientcg.com/view?id=Facade024A | CC0 |
| models/props/street_lamp_01.glb | Poly Haven, "Street Lamp 01", https://polyhaven.com/a/street_lamp_01 | CC0 |
| models/props/fire_hydrant.glb | Poly Haven, "Fire Hydrant", https://polyhaven.com/a/fire_hydrant | CC0 |
| models/props/street_bench.glb | Poly Haven, "Modular Street Seating", https://polyhaven.com/a/modular_street_seating | CC0 |
| models/props/metal_trash_can.glb | Poly Haven, "Metal Trash Can", https://polyhaven.com/a/metal_trash_can | CC0 |
| models/props/utility_box_01.glb | Poly Haven, "Utility Box 01", https://polyhaven.com/a/utility_box_01 | CC0 |
| models/cars/sedan.glb, sedan-sports.glb, hatchback-sports.glb, suv.glb, suv-luxury.glb, taxi.glb, van.glb, delivery.glb, truck.glb, truck-flat.glb, garbage-truck.glb, police.glb, Textures/colormap.png | Kenney, "Car Kit", https://kenney.nl/assets/car-kit | CC0 |
| models/buildings/commercial/building-a.glb ... building-n.glb, Textures/colormap.png | Kenney, "City Kit (Commercial)" 2.1, https://kenney.nl/assets/city-kit-commercial | CC0 |
| models/buildings/towers/building-skyscraper-a.glb ... building-skyscraper-e.glb, Textures/colormap.png | Kenney, "City Kit (Commercial)" 2.1, https://kenney.nl/assets/city-kit-commercial | CC0 |
| models/buildings/industrial/building-a.glb ... building-t.glb, Textures/colormap.png | Kenney, "City Kit (Industrial)", https://kenney.nl/assets/city-kit-industrial | CC0 |
| models/buildings/suburban/building-type-a.glb ... building-type-u.glb, Textures/colormap.png | Kenney, "City Kit (Suburban)", https://kenney.nl/assets/city-kit-suburban | CC0 |
| models/people/character-male-a.glb ... character-male-g.glb, character-female-a.glb ... character-female-f.glb, character-worker.glb, Textures/colormap.png | Kenney, "Mini Characters" 2.0, https://kenney.nl/assets/mini-characters-1 (zip downloaded by the project owner and uploaded) | CC0 |
| textures/grass/leafy_grass_detail_1k.jpg | Poly Haven, "Leafy Grass", https://polyhaven.com/a/leafy_grass | CC0 |

## How the files were prepared
- Poly Haven textures and the sky are the 1k downloads, unchanged.
- ambientCG facades are the 1K-JPG downloads; normal and roughness maps were resized to 512 px and file names shortened (`Facade018A_1K-JPG_Color.jpg` -> `Facade018A_Color.jpg`).
- Poly Haven models are the 1k glTF downloads, converted to .glb with gltf-transform: unused variants removed (aged hydrant, rusted can, the chain on the hydrant, the bench connectors), polygons reduced with meshoptimizer, textures resized to 512 px, meshopt compressed.

- Kenney Car Kit models are the GLB files from the pack, unchanged (they share one palette texture, Textures/colormap.png). The game finds each car's paint patch in the palette and recolours it in a shader.
- leafy_grass_detail_1k.jpg is the Poly Haven 1k diffuse map, mostly desaturated and normalised so the district ground colours tint it.

- Kenney Mini Characters are the GLB files from the pack, unchanged (rigged, with their own animation clips). character-female-d is used for Jo; the rest make up the crowd.
- Kenney City Kit buildings are the GLB files from each pack, unchanged, each kit with its own Textures/colormap.png. The game recolours their white walls and green roofs per building in a shader (src/world/kit-buildings.ts).

## Made for the game (no outside source)
- Shop signs: every brand name (Peach Pit Bodega, Kudzu Koffee, Fizz-O Mart and the rest in src/world/signs.ts) is invented for the game and drawn in code. None is a real business.
- Rain streak, sky, window and wet-road effects are drawn in code.

## Notes on sources
Kenney downloads work from this build environment again (2026-12-13). The Kenney City Kit packs (Commercial, Industrial, Suburban) are used for the low and mid-rise buildings; the Roads pack (also CC0) is kept in the project files but not bundled.
poly.pizza still refuses automated downloads. Quaternius packs come from itch.io, which is not reachable from the build machine, so Alan downloaded them.

## Quaternius Universal Animation Library (CC0 1.0)
- models/people/ual-anims.glb: the Standard (free) Universal Animation Library by Quaternius, https://quaternius.com/packs/universalanimationlibrary.html, CC0 1.0 (public domain). Taken from UAL1_Standard.glb (no root motion), with the swim, sword, spell and torch clips removed, resampled and meshopt-compressed. Its clips play on any character with the same humanoid skeleton (bone names pelvis, hand_r, and so on).

## Quaternius Universal Base Characters (CC0 1.0)
- models/people/ubc/body-female.glb, body-male.glb, hair-*.glb, skin-*-light.jpg: the Standard (free) Universal Base Characters kit by Quaternius, https://quaternius.com/packs/universalbasecharacters.html, CC0 1.0. The two Superhero full bodies and six hairstyles (rigged to the head bone), converted from glTF to GLB with textures shrunk to 1024 px JPEG (512 for hair) and the roughness maps dropped. The free kit has no clothes, so src/characters/outfit.ts paints shirts, trousers and shoes on in the shader. These replace the Kenney Mini Characters for Jo and the crowd (the Kenney files stay in the repo as a fallback).

## Code libraries bundled in the page
- three.js 0.187.0, MIT license: licenses/three.js-LICENSE.txt (includes the meshopt decoder and loaders from its examples folder).
- Google Draco decoder, Apache-2.0: licenses/draco-LICENSE.txt.
