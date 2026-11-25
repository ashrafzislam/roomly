# Credits

## Photos (banners and categories)
All photos are from [Unsplash](https://unsplash.com) and used under the [Unsplash License](https://unsplash.com/license)
(free for commercial use; attribution appreciated, not required). Resized to 1600px WebP by `tools/process-photos.mjs`.

| File | Used for | Photo | Photographer |
|---|---|---|---|
| `client/public/images/hero.webp` | Home hero / lifestyle | [A smiling woman wears a sari](https://unsplash.com/photos/GP4DkFcEu5c) | Rejaul Karim |
| `client/public/images/furniture.webp` | Category: Furniture | [Modern and bright living space with minimalist design](https://unsplash.com/photos/Hu_6KP4m9xA) | Home Makers Interior |
| `client/public/images/lighting.webp` | Category: Lighting | [Pendant lamp hanged on white room](https://unsplash.com/photos/VtppxC-GfZs) | Tormius |
| `client/public/images/home-decor.webp` | Category: Home Decor | [A white vase with flowers in it on a shelf](https://unsplash.com/photos/P-W0iA-6iz4) | Georgia de Lotz |
| `client/public/images/kitchen.webp` | Category: Kitchen | [Cooked food on white ceramic plate](https://unsplash.com/photos/0j4bisyPo3M) | Shreyak Singh |
| `client/public/images/accessories.webp` | Category: Accessories | [Wayfarer-style sunglasses on a desk](https://unsplash.com/photos/qr2cn19ixQs) | Kirill |
| `client/public/images/footwear.webp` | Category: Footwear | [A pair of white sneakers on a white background](https://unsplash.com/photos/8GzbKs74yq4) | Maria Fernanda Pissioli |
| `client/public/images/fashion.webp` | Category: Fashion | [Clothing hangs on a rack in a minimalist boutique](https://unsplash.com/photos/pkOSF1frs1g) | Samuel Sng |
| `client/public/images/electronics.webp` | Category: Electronics | [Black and brown speaker on white table](https://unsplash.com/photos/EKfkHf2ftkw) | Med Badr Chemmaoui |
| `client/public/images/collectibles.webp` | Category: Collectibles | [An old camera sitting on top of a shelf](https://unsplash.com/photos/qghTEHmwoY4) | Jen Theodore |
| `client/public/images/toys.webp` | Category: Toys | [Colourful wooden toy cars](https://unsplash.com/photos/soPzKshLkfk) | Eric Prouzet |
| `client/public/images/lifestyle.webp` | Category: Lifestyle | [Man with backpack near tower (Qutub Minar, Delhi)](https://unsplash.com/photos/ofplmxR0II8) | Arun Anoop |

## 3D models and product photos
**110 products use 3D models from [Poly Haven](https://polyhaven.com)**, licensed [CC0](https://polyhaven.com/license)
(public domain: free for any use, including commercial; credit is not required but appreciated, so here it is).
The models were downloaded through the [Poly Haven API](https://polyhaven.com/our-api) with a unique User-Agent and are
self-hosted (Vercel Blob), never hotlinked. The studio light in every product photo and in the 3D viewer is the
[Studio Small 09](https://polyhaven.com/a/studio_small_09) HDRI by Poly Haven (CC0).

**10 products use models from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets)**
(CC-BY 4.0 or CC0 depending on the model; see each model's folder for its author and licence).

Models were compressed by `tools/polyhaven.mjs` / `tools/khronos.mjs` (gltf-transform: WebP textures ≤1024 px + meshopt),
and every product photo in `client/public/products` was rendered from that same model, so photos match the 3D view.

| Product | Model | Author(s) | Licence |
|---|---|---|---|
| Gothic Victorian Arm Chair | [Arm Chair 01](https://polyhaven.com/a/ArmChair_01) | Kirill Sannikov | CC0 |
| Gothic Vintage Console | [Classic Console 01](https://polyhaven.com/a/ClassicConsole_01) | Kirill Sannikov | CC0 |
| Gothic Wooden Bed | [Gothic Bed 01](https://polyhaven.com/a/GothicBed_01) | Kirill Sannikov | CC0 |
| Gothic Wood Cabinet | [Gothic Cabinet 01](https://polyhaven.com/a/GothicCabinet_01) | Kirill Sannikov | CC0 |
| Gothic Green Chair | [Green Chair 01](https://polyhaven.com/a/GreenChair_01) | Kirill Sannikov | CC0 |
| Leather Ottoman | [Ottoman 01](https://polyhaven.com/a/Ottoman_01) | Caspian Fortune | CC0 |
| Vintage Wooden Rocking Chair | [Rockingchair 01](https://polyhaven.com/a/Rockingchair_01) | Jorge Camacho | CC0 |
| Rococo Three-Seater Sofa | [Sofa 01](https://polyhaven.com/a/Sofa_01) | Kirill Sannikov | CC0 |
| Classic Wooden Bar Chair | [Bar Chair Round 01](https://polyhaven.com/a/bar_chair_round_01) | Dairon Sanchez | CC0 |
| Elegant Chinese Armchair | [Chinese Armchair](https://polyhaven.com/a/chinese_armchair) | Kirill Sannikov | CC0 |
| Oriental Display Cabinet | [Chinese Cabinet](https://polyhaven.com/a/chinese_cabinet) | Kirill Sannikov | CC0 |
| Elegant Chinese Commode | [Chinese Commode](https://polyhaven.com/a/chinese_commode) | Kirill Sannikov | CC0 |
| Embroidered Folding Room Divider | [Chinese Screen Panels](https://polyhaven.com/a/chinese_screen_panels) | Kirill Sannikov | CC0 |
| Wooden Daybed Settee | [Chinese Sofa](https://polyhaven.com/a/chinese_sofa) | Kirill Sannikov | CC0 |
| Ornate Chinese Tea Table | [Chinese Tea Table](https://polyhaven.com/a/chinese_tea_table) | Kirill Sannikov | CC0 |
| Modern Marble Coffee Table | [Coffee Table Round 01](https://polyhaven.com/a/coffee_table_round_01) | Ulan Cabanilla | CC0 |
| Elegant Leather Dining Chair | [Dining Chair 02](https://polyhaven.com/a/dining_chair_02) | James Ray Cock | CC0 |
| Modern Drawer Cabinet | [Drawer Cabinet](https://polyhaven.com/a/drawer_cabinet) | Ulan Cabanilla | CC0 |
| Mid-Century Swivel Lounge Chair | [Mid Century Lounge Chair](https://polyhaven.com/a/mid_century_lounge_chair) | Kuutti Siitonen | CC0 |
| Elegant Wooden Arm Chair | [Modern Arm Chair 01](https://polyhaven.com/a/modern_arm_chair_01) | Vibrant Nordic | CC0 |
| Contemporary Stone Coffee Table | [Modern Coffee Table 01](https://polyhaven.com/a/modern_coffee_table_01) | Amin | CC0 |
| Modern Rectangular Coffee Table | [Modern Coffee Table 02](https://polyhaven.com/a/modern_coffee_table_02) | Amin | CC0 |
| Modern Wooden Cabinet | [Modern Wooden Cabinet](https://polyhaven.com/a/modern_wooden_cabinet) | Patrik Pangerl | CC0 |
| Vintage Wooden Nightstand | [Painted Wooden Nightstand](https://polyhaven.com/a/painted_wooden_nightstand) | Kirill Sannikov | CC0 |
| Vintage Dark Round Wooden Table | [Round Wooden Table 01](https://polyhaven.com/a/round_wooden_table_01) | Ulan Cabanilla | CC0 |
| Minimalist Wooden Side Table | [Side Table 01](https://polyhaven.com/a/side_table_01) | James Ray Cock | CC0 |
| Rustic Vintage Side Table | [Side Table Tall 01](https://polyhaven.com/a/side_table_tall_01) | James Ray Cock | CC0 |
| Leather Sofa | [Sofa 02](https://polyhaven.com/a/sofa_02) | Kirill Sannikov | CC0 |
| Classic Carved Fabric Sofa | [Sofa 03](https://polyhaven.com/a/sofa_03) | Fran Calvente | CC0 |
| Rustic Vintage Cabinet | [Vintage Cabinet 01](https://polyhaven.com/a/vintage_cabinet_01) | Rico Cilliers | CC0 |
| Vintage Brass Goblets | [Brass Goblets](https://polyhaven.com/a/brass_goblets) | Tina | CC0 |
| Antique Ceramic Vase | [Antique Ceramic Vase 01](https://polyhaven.com/a/antique_ceramic_vase_01) | James Ray Cock | CC0 |
| Ficus Plant in Terracotta Pot | [Potted Plant 01](https://polyhaven.com/a/potted_plant_01) | Rico Cilliers | CC0 |
| Outdoor Wicker Basket | [Wicker Basket 01](https://polyhaven.com/a/wicker_basket_01) | Kuutti Siitonen | CC0 |
| 18V Cordless Drill | [Drill 01](https://polyhaven.com/a/Drill_01) | Fernando Quinn | CC0 |
| Magnifying Glass | [Magnifying Glass 01](https://polyhaven.com/a/magnifying_glass_01) | Nazar Borodavka | CC0 |
| Ornate Chandelier | [Chandelier 01](https://polyhaven.com/a/Chandelier_01) | Kirill Sannikov | CC0 |
| Retro Digital Wrist Watch | [Digital Wrist Watch](https://polyhaven.com/a/digital_wrist_watch) | Adrian C | CC0 |
| Old Brass Pan | [Brass Pan 01](https://polyhaven.com/a/brass_pan_01) | Rico Cilliers | CC0 |
| Ornate Brass Vase | [Brass Vase 03](https://polyhaven.com/a/brass_vase_03) | Rico Cilliers | CC0 |
| Syngonium in Clay Pot | [Potted Plant 02](https://polyhaven.com/a/potted_plant_02) | Rico Cilliers | CC0 |
| Handwoven Wicker Basket | [Wicker Basket 02](https://polyhaven.com/a/wicker_basket_02) | Kuutti Siitonen | CC0 |
| Compact Measuring Tape | [Measuring Tape 01](https://polyhaven.com/a/measuring_tape_01) | Kuutti Siitonen | CC0 |
| Vintage Camera | [Camera 01](https://polyhaven.com/a/Camera_01) | Rajil Jose Macatangay | CC0 |
| Elegant Chandelier | [Chandelier 03](https://polyhaven.com/a/Chandelier_03) | Kirill Sannikov | CC0 |
| Brass Cooking Pot | [Brass Pot 01](https://polyhaven.com/a/brass_pot_01) | Rico Cilliers | CC0 |
| Modern Ceramic Vase | [Ceramic Vase 01](https://polyhaven.com/a/ceramic_vase_01) | James Ray Cock | CC0 |
| Zebra Haworthia Succulent | [Potted Plant 04](https://polyhaven.com/a/potted_plant_04) | James Ray Cock | CC0 |
| Vintage Wooden Crate | [Wooden Crate 01](https://polyhaven.com/a/wooden_crate_01) | James Ray Cock | CC0 |
| Screwdriver Set (2) | [Screwdrivers 02](https://polyhaven.com/a/screwdrivers_02) | BKS | CC0 |
| Leather Binoculars | [Vintage Binoculars](https://polyhaven.com/a/vintage_binocular) | Luke | CC0 |
| Antique Metal Lantern | [Lantern 01](https://polyhaven.com/a/Lantern_01) | Rajil Jose Macatangay | CC0 |
| Antique Wooden Plate | [Carved Wooden Plate](https://polyhaven.com/a/carved_wooden_plate) | Jan Martens | CC0 |
| Bronze Whale Statue | [Bronze Whale Statue](https://polyhaven.com/a/bronze_whale_statue) | Tina | CC0 |
| Wooden Planter Box | [Planter Box 01](https://polyhaven.com/a/planter_box_01) | James Ray Cock | CC0 |
| Steel Frame Shelves | [Steel Frame Shelves 03](https://polyhaven.com/a/steel_frame_shelves_03) | Ulan Cabanilla | CC0 |
| Wooden Handsaw | [Handsaw Wood](https://polyhaven.com/a/handsaw_wood) | Konrad Szałankiewicz | CC0 |
| Vintage Cassette Player | [Portable Cassette Player](https://polyhaven.com/a/portable_cassette_player) | Mateusz Sadek | CC0 |
| Brass Diya Lantern | [Brass Diya Lantern](https://polyhaven.com/a/brass_diya_lantern) | Bhargav Kubal | CC0 |
| Milk Jug | [Jug 01](https://polyhaven.com/a/jug_01) | Kuutti Siitonen | CC0 |
| Carved Wooden Elephant | [Carved Wooden Elephant](https://polyhaven.com/a/carved_wooden_elephant) | Greg Zaal | CC0 |
| Raised Wooden Garden Bed | [Planter Box 03](https://polyhaven.com/a/planter_box_03) | James Ray Cock | CC0 |
| Wooden Storage Shelf | [Shelf 01](https://polyhaven.com/a/Shelf_01) | Gabriel Radić | CC0 |
| No. 4 Smoothing Hand Plane | [Hand Plane No4](https://polyhaven.com/a/hand_plane_no4) | Satyaki Mandal | CC0 |
| Retro Stereo Boombox | [Boombox](https://polyhaven.com/a/boombox) | Thomas Paul Mouilleron | CC0 |
| Ornate Brass Candleholders | [Brass Candleholders](https://polyhaven.com/a/brass_candleholders) | Tina | CC0 |
| Metal Milk Jug | [Metal Jug](https://polyhaven.com/a/metal_jug) | Anzor Lezhava | CC0 |
| Gilded Landscape Painting | [Fancy Picture Frame 01](https://polyhaven.com/a/fancy_picture_frame_01) | Rob Tuytel, Rico Cilliers | CC0 |
| Handmade Terracotta Planter | [Planter Pot Clay](https://polyhaven.com/a/planter_pot_clay) | Amal Kumar | CC0 |
| Modern Wooden Display Shelves | [Wooden Display Shelves 01](https://polyhaven.com/a/wooden_display_shelves_01) | James Ray Cock | CC0 |
| Rustic Metal Toolbox | [Metal Toolbox](https://polyhaven.com/a/metal_toolbox) | Mateusz Sadek | CC0 |
| Vintage Chess Set | [Chess Set](https://polyhaven.com/a/chess_set) | Riley Queen | CC0 |
| Oriental Lantern Pendant | [Chinese Chandelier](https://polyhaven.com/a/chinese_chandelier) | Kirill Sannikov | CC0 |
| Enamel Cooking Pot | [Pot Enamel 01](https://polyhaven.com/a/pot_enamel_01) | Kuutti Siitonen | CC0 |
| Arched Gold Wall Mirror | [Ornate Mirror 01](https://polyhaven.com/a/ornate_mirror_01) | James Ray Cock | CC0 |
| Wooden Crate Planter | [Planter Box 02](https://polyhaven.com/a/planter_box_02) | James Ray Cock | CC0 |
| Vintage Suitcase | [Vintage Suitcase](https://polyhaven.com/a/vintage_suitcase) | Maximilian Schuster | CC0 |
| Metal Watering Can | [Watering Can Metal 01](https://polyhaven.com/a/watering_can_metal_01) | Charles Nderitu | CC0 |
| Brass Nautical Compass | [Seadogs Compass](https://polyhaven.com/a/seadogs_compass) | Benny Weimer | CC0 |
| Adjustable Arm Desk Lamp | [Desk Lamp Arm 01](https://polyhaven.com/a/desk_lamp_arm_01) | Yann Kervran, Kuutti Siitonen | CC0 |
| Antique Tea Set | [Tea Set 01](https://polyhaven.com/a/tea_set_01) | James Ray Cock, Rico Cilliers, Jurita Burger | CC0 |
| Analog Wall Clock | [Wall Clock](https://polyhaven.com/a/wall_clock) | PierreB3D | CC0 |
| Vintage Wooden Storage Box | [CheeseBox_01](https://polyhaven.com/a/CheeseBox_01) | Gabriel Radić | CC0 |
| Garden Trowel | [Trowel 01](https://polyhaven.com/a/trowel_01) | Satyaki Mandal | CC0 |
| Vintage Microscope | [Vintage Microscope](https://polyhaven.com/a/vintage_microscope) | Luis José Fernández Rodríguez | CC0 |
| Industrial Pipe Lamp | [Industrial Pipe Lamp](https://polyhaven.com/a/industrial_pipe_lamp) | Mateusz Sadek | CC0 |
| Wooden Fruit Bowl | [Wooden Bowl 01](https://polyhaven.com/a/wooden_bowl_01) | Oliver Harries | CC0 |
| Vintage Wooden Mantel Clock | [Mantel Clock 01](https://polyhaven.com/a/mantel_clock_01) | Yann Kervran, Rico Cilliers | CC0 |
| Iron-Bound Wooden Chest | [Treasure Chest](https://polyhaven.com/a/treasure_chest) | Rico Cilliers | CC0 |
| Wooden Step Ladder | [Wooden Ladder 02](https://polyhaven.com/a/wooden_ladder_02) | JN_3DPRINTINGNERD | CC0 |
| Vintage Film Movie Camera | [Vintage Video Camera](https://polyhaven.com/a/vintage_video_camera) | James Ray Cock, Jenelle van Heerden | CC0 |
| Retro Steel Electric Kettle | [Vintage Electric Kettle](https://polyhaven.com/a/vintage_electric_kettle) | SV Garip | CC0 |
| Retro Twin-Bell Alarm Clock | [Alarm Clock 01](https://polyhaven.com/a/alarm_clock_01) | Yann Kervran, James Ray Cock | CC0 |
| Carved Wooden Keepsake Box | [Wooden Crate 02](https://polyhaven.com/a/wooden_crate_02) | James Ray Cock, Jurita Burger | CC0 |
| Wooden Picnic Table with Benches | [Wooden Picnic Table](https://polyhaven.com/a/wooden_picnic_table) | Ulan Cabanilla | CC0 |
| Vintage Ukulele | [Ukulele 01](https://polyhaven.com/a/Ukulele_01) | Joseph Burgan | CC0 |
| Classic Vacuum Flask 1L | [Plastic Thermos](https://polyhaven.com/a/plastic_thermos) | PierreB3D | CC0 |
| Antique Grandfather Clock | [Vintage Grandfather Clock 01](https://polyhaven.com/a/vintage_grandfather_clock_01) | Yann Kervran, James Ray Cock | CC0 |
| Outdoor Table & Chair Set | [Outdoor Table Chair Set 01](https://polyhaven.com/a/outdoor_table_chair_set_01) | James Ray Cock | CC0 |
| Rubber Duck Toy | [Rubber Duck Toy](https://polyhaven.com/a/rubber_duck_toy) | Plat251 | CC0 |
| Electric Cooker with Oven | [Electric Stove](https://polyhaven.com/a/electric_stove) | Kuutti Siitonen | CC0 |
| Chevron Throw Pillows (Pair) | [Throw Pillows 01](https://polyhaven.com/a/throw_pillows_01) | Serhii Khromov | CC0 |
| Garden Gnome | [Garden Gnome](https://polyhaven.com/a/garden_gnome) | Bhargav Kubal | CC0 |
| Glazed Clay Cooking Pot | [Ceramic Pot](https://polyhaven.com/a/ceramic_pot) | Aron Łyczek | CC0 |
| Combination Pliers | [Pliers](https://polyhaven.com/a/pliers) | PierreB3D | CC0 |
| Polished Brass Serving Pot | [Brass Pot 02](https://polyhaven.com/a/brass_pot_02) | Rico Cilliers | CC0 |
| Pipe Wrench | [Pipe Wrench](https://polyhaven.com/a/pipe_wrench) | Will Evarts | CC0 |
| Wooden Cutting Board | [Wooden Cutting Board](https://polyhaven.com/a/wooden_cutting_board) | Kuutti Siitonen | CC0 |
| Hand-Carved Wooden Bowl | [Wooden Bowl 02](https://polyhaven.com/a/wooden_bowl_02) | Kuutti Siitonen | CC0 |
| Wooden Spoon | [Wooden Spoon](https://polyhaven.com/a/wooden_spoon) | Ronnie Barter | CC0 |
| Urban Runner Sneaker | [MaterialsVariantsShoe](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Chronograph Steel Watch | [ChronographWatch](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ChronographWatch) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Classic Sunglasses | [SunglassesKhronos](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SunglassesKhronos) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Velvet Lounge Chair | [SheenChair](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenChair) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Glam Velvet Sofa | [GlamVelvetSofa](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Walnut Leather Sofa | [SheenWoodLeatherSofa](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenWoodLeatherSofa) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Royal Damask Armchair | [ChairDamaskPurplegold](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ChairDamaskPurplegold) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Industrial Barn Lamp | [AnisotropyBarnLamp](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/AnisotropyBarnLamp) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Iridescent Table Lamp | [IridescenceLamp](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/IridescenceLamp) | — | CC-BY 4.0 / CC0 (see the model folder) |
| Vintage Street Lantern | [Lantern](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Lantern) | — | CC-BY 4.0 / CC0 (see the model folder) |

## Fonts
Barlow Condensed, Inter and Hind Siliguri from Google Fonts (SIL Open Font License).

## Code
meshoptimizer decoder (`client/public/vendor/meshopt_decoder.js`), MIT License, by Arseny Kapoulkine.
