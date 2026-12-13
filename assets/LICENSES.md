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
| models/cars/sedan.glb, sedan-sports.glb, hatchback-sports.glb, suv.glb, suv-luxury.glb, taxi.glb, van.glb, delivery.glb, police.glb, Textures/colormap.png | Kenney, "Car Kit", https://kenney.nl/assets/car-kit | CC0 |
| textures/grass/leafy_grass_detail_1k.jpg | Poly Haven, "Leafy Grass", https://polyhaven.com/a/leafy_grass | CC0 |

## How the files were prepared
- Poly Haven textures and the sky are the 1k downloads, unchanged.
- ambientCG facades are the 1K-JPG downloads; normal and roughness maps were resized to 512 px and file names shortened (`Facade018A_1K-JPG_Color.jpg` -> `Facade018A_Color.jpg`).
- Poly Haven models are the 1k glTF downloads, converted to .glb with gltf-transform: unused variants removed (aged hydrant, rusted can, the chain on the hydrant, the bench connectors), polygons reduced with meshoptimizer, textures resized to 512 px, meshopt compressed.

- Kenney Car Kit models are the GLB files from the pack, unchanged (they share one palette texture, Textures/colormap.png). The game finds each car's paint patch in the palette and recolours it in a shader.
- leafy_grass_detail_1k.jpg is the Poly Haven 1k diffuse map, mostly desaturated and normalised so the district ground colours tint it.

## Notes on sources
Kenney downloads work from this build environment again (2026-12-13). The Kenney City Kit packs (Commercial, Industrial, Roads, Suburban, all CC0) were downloaded for evaluation but are not used yet.
poly.pizza still refuses automated downloads, and Quaternius hosts its files on Google Drive, which is not reachable here.
