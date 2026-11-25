// Demo catalogue: realistic products for the showroom.
//   ph       = Poly Haven model id (CC0, https://polyhaven.com/a/<id>), processed by tools/polyhaven.mjs
//   khronos  = Khronos glTF Sample Assets folder (kept from the first demo), processed by tools/khronos.mjs
// Model URLs (Vercel Blob) and sizes come from media-manifest.json, written by the tools.
// Names, descriptions, prices, stock and options of Poly Haven products are written by a local LLM
// (tools/catalog-copy.mjs -> catalog-copy.json, validated there); the entries below are the reference/fallback.
// Prices are in BDT. Product photos live in client/public/products/<slug>.webp (+ -600, -2, -2-600).
import { existsSync, readFileSync } from 'node:fs';

export const slugify = (name) =>
  name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const P = (ph, name, category, price, stock, description, extra = {}) => ({ ph, name, category, price, stock, description, ...extra });
const K = (khronos, name, category, price, stock, description, extra = {}) => ({ khronos, name, category, price, stock, description, ...extra });

const FURNITURE = 'Furniture';
const LIGHTING = 'Lighting';
const DECOR = 'Home Decor';
const KITCHEN = 'Kitchen & Dining';
const PLANTS = 'Plants & Planters';
const STORAGE = 'Storage';
const TOOLS = 'Tools & Outdoor';
const COLLECT = 'Collectibles';
const FASHION = 'Fashion & Accessories';

const list = [
  // ---------- Furniture ----------
  P('ArmChair_01', 'Victoria Upholstered Armchair', FURNITURE, 24500, 4, 'A Victorian-style armchair with a carved, dark-varnished wooden frame and a deep, padded seat in soft grey fabric. The curved back hugs you while you read or have tea.', { colors: ['Dove Grey', 'Charcoal'], featured: true }),
  P('ClassicConsole_01', 'Baroque Carved Console Table', FURNITURE, 32000, 2, 'A black console table with hand-carved scroll legs and an ornate apron. Place it in the entrance with a mirror and a vase for a grand first impression.'),
  P('GothicBed_01', 'Gothic Four-Post Wooden Bed', FURNITURE, 68000, 2, 'A solid wooden bed with carved Gothic spires on every post and a tall decorative headboard. Fits a standard queen mattress (mattress not included).', { sizes: ['Queen'] }),
  P('GothicCabinet_01', 'Gothic Carved Storage Cabinet', FURNITURE, 46000, 2, 'A tall two-part cabinet with carved door panels and four closed compartments. Ideal for linen, crockery or files in a classic interior.'),
  P('GreenChair_01', 'Louis Fabric Accent Chair', FURNITURE, 16500, 5, 'A French-style accent chair with a sage-green upholstered seat and back and gently curved wooden arms. Lovely in a bedroom corner or a drawing room.', { colors: ['Sage Green'] }),
  P('Ottoman_01', 'Leather Ottoman Footrest', FURNITURE, 9800, 6, 'A plump, square ottoman in dark leather-look upholstery on short wooden feet. Use it as a footrest, extra seat or coffee table with a tray.', { colors: ['Espresso Brown'] }),
  P('Rockingchair_01', 'Classic Wooden Rocking Chair', FURNITURE, 14500, 4, 'A traditional spindle-back rocking chair in warm varnished wood. Smooth curved rockers make it perfect for a balcony or a nursery.'),
  P('Sofa_01', 'Rococo Three-Seater Sofa', FURNITURE, 58000, 2, 'A three-seater sofa with a carved dark-wood frame, curved back and light grey fabric cushions. A classic centrepiece for a formal drawing room.', { colors: ['Pearl Grey'] }),
  P('bar_chair_round_01', 'Round Wooden Bar Stool', FURNITURE, 7200, 8, 'A tall round bar stool in dark-stained wood with a low backrest and a footrest ring. Fits kitchen counters and home bars around 105 cm high.'),
  P('chinese_armchair', 'Ming-Style Yoke Back Armchair', FURNITURE, 18500, 3, 'A rosewood-finish armchair with the classic yoke-shaped top rail and a slender splat back. Simple lines that suit both modern and traditional rooms.'),
  P('chinese_cabinet', 'Oriental Display Cabinet', FURNITURE, 34000, 2, 'An open-shelf display cabinet with fretwork panels on top and a closed cupboard below. Show off china, books and souvenirs.'),
  P('chinese_commode', 'Oriental Three-Drawer Sideboard', FURNITURE, 29500, 3, 'A low sideboard with three drawers, round brass pulls and gently upturned ends. Great as a TV unit or a dining-room buffet.'),
  P('chinese_screen_panels', 'Embroidered Folding Room Divider', FURNITURE, 21000, 3, 'A two-panel folding screen with gold peacock and floral embroidery on black. Separates a space or hides clutter in style.'),
  P('chinese_sofa', 'Wooden Daybed Settee', FURNITURE, 36000, 2, 'A solid wooden daybed with low rails on three sides and a woven cane seat. Add cushions for a relaxed seat or an extra bed for guests.'),
  P('chinese_tea_table', 'Low Wooden Tea Table', FURNITURE, 11500, 5, 'A sturdy low table in dark wood with decorative corner brackets. Made for floor seating, tea time and family adda.'),
  P('coffee_table_round_01', 'Round Marble-Top Coffee Table', FURNITURE, 15800, 4, 'A round coffee table with a white marble-look top on sweeping black metal legs. Easy to clean and very modern.', { colors: ['White / Black'] }),
  P('dining_chair_02', 'Tufted Leather Dining Chair', FURNITURE, 8900, 12, 'A high-back dining chair with button-tufted leatherette upholstery and black wooden legs. Comfortable for long family dinners. Price per chair.', { colors: ['Chocolate Brown'] }),
  P('drawer_cabinet', 'Industrial Shelf with Drawers', FURNITURE, 17500, 4, 'A black steel-frame unit with wooden shelves on top and four drawers below. Organises a study, bedroom or hallway.'),
  P('mid_century_lounge_chair', 'Mid-Century Swivel Lounge Chair', FURNITURE, 27500, 3, 'A retro lounge chair with a curved shell, tan leather-look cushions and a four-star swivel base. Spins 360° and looks great in any living room.', { colors: ['Tan Brown'], featured: true }),
  P('modern_arm_chair_01', 'Scandinavian Wooden Armchair', FURNITURE, 19500, 4, 'A light wooden frame armchair with black cushions on the seat and back. Clean Scandinavian lines that fit small flats.', { colors: ['Black / Oak'] }),
  P('modern_coffee_table_01', 'Two-Tone Wooden Coffee Table', FURNITURE, 13800, 5, 'A rectangular coffee table with a grey top, oak inlay detail and solid wooden sled legs. Plenty of room for snacks and remotes.'),
  P('modern_coffee_table_02', 'Lattice Glass Coffee Table', FURNITURE, 22500, 2, 'A square coffee table with a carved wooden lattice under a clear glass top on a black base. A conversation piece for a modern lounge.'),
  P('modern_wooden_cabinet', 'Slatted Media Console', FURNITURE, 24000, 3, 'A long, low TV console with slatted wooden doors and slim black legs. Hides cables, routers and set-top boxes neatly.'),
  P('painted_wooden_nightstand', 'Painted Wooden Nightstand', FURNITURE, 6500, 7, 'A small bedside table with a soft-blue painted finish, a drawer and tapered legs. Rustic charm for any bedroom.', { colors: ['Slate Blue'] }),
  P('round_wooden_table_01', 'Round Pedestal Dining Table', FURNITURE, 26500, 3, 'A round dining table in dark wood on a turned pedestal with four curved feet. Seats four comfortably.', { sizes: ['4-seater'] }),
  P('side_table_01', 'Oak Side Table with Shelf', FURNITURE, 5800, 9, 'A simple square side table in light oak with a handy lower shelf. Works beside a sofa or as a bedside table.'),
  P('side_table_tall_01', 'Tall Plant Stand Table', FURNITURE, 4800, 10, 'A tall, slim round stand in dark wood with a lower shelf. Raise a plant, lamp or vase to eye level.'),
  P('sofa_02', 'Chesterfield Leather Loveseat', FURNITURE, 49500, 2, 'A two-seater Chesterfield with deep button tufting, rolled arms and black leatherette. Timeless and easy to wipe clean.', { colors: ['Black'] }),
  P('sofa_03', 'Classic Carved Fabric Sofa', FURNITURE, 62000, 2, 'A three-seater sofa with a carved wooden frame, rolled arms and patterned tapestry fabric with matching cushions.', { colors: ['Golden Beige'] }),
  P('vintage_cabinet_01', 'Vintage Glass-Front Hutch', FURNITURE, 54000, 1, 'A tall hutch with glass-front doors on top, closed cupboards below and an arched crown. Display your best crockery.'),

  // ---------- Lighting ----------
  P('Chandelier_01', 'Six-Arm Shaded Chandelier', LIGHTING, 16500, 4, 'A brass chandelier with six curved arms and white fabric shades. Gives a warm, even light over a dining table. Fits E14 bulbs.', { colors: ['Antique Brass'], featured: true }),
  P('Chandelier_03', 'Crystal Candle Chandelier', LIGHTING, 28000, 2, 'A classic chandelier with candle-style lights and hanging glass crystals on a dark metal frame. Takes 9 E14 bulbs.'),
  P('Lantern_01', 'Hurricane Kerosene Lantern', LIGHTING, 1650, 20, 'A classic metal hurricane lantern with a glass globe and carry handle. A reliable light for load-shedding nights, camping or décor.', { colors: ['Rust Brown'] }),
  P('brass_diya_lantern', 'Brass Hanging Diya Lantern', LIGHTING, 2400, 12, 'A small brass lantern with a hanging chain that holds a diya or tea light. Beautiful for puja corners, balconies and festivals.'),
  P('brass_candleholders', 'Brass Candle Holder Set (3)', LIGHTING, 3900, 8, 'A set of three brass candle holders: one single, one three-arm and one tall five-arm candelabra. Candles included.'),
  P('chinese_chandelier', 'Oriental Lantern Pendant', LIGHTING, 12500, 3, 'A hexagonal wooden pendant lantern with painted silk panels and red tassels. Soft, warm light for a restaurant or a living room.'),
  P('desk_lamp_arm_01', 'Adjustable Arm Desk Lamp', LIGHTING, 2600, 14, 'A spring-balanced desk lamp with a metal shade that moves where you need it. Perfect for study tables and workbenches.', { colors: ['Orange', 'White'] }),
  P('industrial_pipe_lamp', 'Industrial Pipe Table Lamp', LIGHTING, 3800, 7, 'A table lamp made from metal pipe fittings with a black dome shade and a vintage Edison bulb. Café style at home.'),

  // ---------- Home Decor ----------
  P('antique_ceramic_vase_01', 'Blue & White Ceramic Vase', DECOR, 2800, 10, 'A tall ceramic vase with a hand-painted blue floral pattern on white. Lovely with fresh rajanigandha or on its own.', { featured: true }),
  P('brass_vase_03', 'Engraved Copper Urn Vase', DECOR, 4200, 6, 'A large copper-tone urn vase with engraved floral bands. A traditional showpiece for a drawing room.'),
  P('ceramic_vase_01', 'White Ceramic Pitcher Vase', DECOR, 1500, 15, 'A matte white ceramic vase with a pitcher spout. Minimal and modern, pretty with pampas grass.'),
  P('bronze_whale_statue', 'Bronze Whale Sculpture', DECOR, 5600, 5, 'A dark bronze-finish whale diving over a wave on a round base. An elegant gift and desk piece.'),
  P('carved_wooden_elephant', 'Hand-Carved Wooden Elephant', DECOR, 2200, 10, 'A hand-carved wooden elephant with a smooth polished finish. A traditional symbol of good luck for any shelf.'),
  P('fancy_picture_frame_01', 'Gilded Landscape Painting', DECOR, 7500, 4, 'A framed landscape painting of a quiet riverside house in an ornate gold frame. Ready to hang.'),
  P('ornate_mirror_01', 'Arched Gold Wall Mirror', DECOR, 8900, 4, 'An arched wall mirror in an antique gold frame with a carved crest. Makes a small room look bigger.'),
  P('wall_clock', 'Modern Silver Wall Clock', DECOR, 1800, 18, 'A 30 cm wall clock with a silver rim, clear numbers and a silent sweep movement. No ticking at night.'),
  P('mantel_clock_01', 'Wooden Mantel Clock', DECOR, 4600, 5, 'A classic arched mantel clock in dark wood with a brass bezel. Sits beautifully on a shelf or a desk.'),
  P('alarm_clock_01', 'Retro Twin-Bell Alarm Clock', DECOR, 1100, 22, 'A teal twin-bell alarm clock with Roman numerals and a loud ring that really wakes you up.', { colors: ['Teal'] }),
  P('vintage_grandfather_clock_01', 'Walnut Grandfather Clock', DECOR, 45000, 1, 'A tall floor-standing clock in walnut-finish wood with a moon-phase dial and a pendulum. An heirloom piece for a hallway.'),
  P('throw_pillows_01', 'Chevron Cushion Covers (Pair)', DECOR, 1200, 30, 'Two cushion covers with a bold chevron pattern in rust, orange and cream. Hidden zip, cushions included.', { sizes: ['16×16 in', '18×18 in'] }),

  // ---------- Kitchen & Dining ----------
  P('brass_goblets', 'Brass Goblet Set (3)', KITCHEN, 3600, 8, 'Three engraved brass goblets with a polished gold-tone finish. For special occasions, gifts or display.'),
  P('brass_pan_01', 'Hammered Brass Kadai', KITCHEN, 2900, 10, 'A wide brass cooking pan with a long wooden-grip handle. Traditional cookware that heats evenly.', { sizes: ['26 cm'] }),
  P('brass_pot_01', 'Brass Handi Pot with Lid', KITCHEN, 5400, 6, 'A heavy brass handi with a fitted lid and knob. Slow-cook biryani, rezala and dal the traditional way.', { sizes: ['3 litre'], featured: true }),
  P('carved_wooden_plate', 'Hand-Carved Wooden Platter', KITCHEN, 1400, 15, 'A round wooden platter carved from one piece of wood. Serve fruit, pitha or snacks.'),
  P('jug_01', 'Tulip Ceramic Water Jug', KITCHEN, 1150, 18, 'A white ceramic jug painted with pink tulips. Holds about 1.2 litres of water, juice or borhani.'),
  P('metal_jug', 'Galvanised Milk Can', KITCHEN, 2400, 9, 'A galvanised steel milk can with side handles and a lid. Use it for storage or as a rustic flower vase.'),
  P('pot_enamel_01', 'Enamel Cooking Pot', KITCHEN, 2200, 12, 'A deep enamel pot with a lid in dark red with a flame pattern. Easy to clean and great for curries and soups.', { sizes: ['4 litre'] }),
  P('tea_set_01', 'Floral Porcelain Tea Set', KITCHEN, 4800, 6, 'A porcelain tea set with a teapot, sugar pot, cups and saucers, decorated with tiny flowers. Perfect for guests.'),
  P('wooden_bowl_01', 'Rustic Wooden Serving Bowl', KITCHEN, 1300, 14, 'A wide, shallow bowl carved from natural wood. Serve salads, muri or fruit.'),
  P('vintage_electric_kettle', 'Retro Steel Electric Kettle', KITCHEN, 3900, 8, 'A chrome-finish kettle with a classic shape and a wooden handle. Boils 1.7 litres for tea in minutes.'),
  P('plastic_thermos', 'Classic Vacuum Flask 1L', KITCHEN, 850, 30, 'A 1-litre vacuum flask with a cup lid. Keeps tea hot for hours, ideal for office and travel.', { colors: ['Olive Green'] }),
  P('electric_stove', 'Electric Cooker with Oven', KITCHEN, 32000, 3, 'A freestanding electric cooker with four hot plates and an oven below. Bake, roast and cook at the same time.', { colors: ['White'] }),
  P('ceramic_pot', 'Glazed Clay Cooking Pot', KITCHEN, 1650, 12, 'A glazed clay pot with a lid and two handles. Slow-cooks dal, curry and khichuri with an earthy flavour.', { sizes: ['2.5 litre'] }),
  P('brass_pot_02', 'Polished Brass Serving Pot', KITCHEN, 3200, 8, 'A shiny brass pot with side handles for serving or slow cooking. Brass is a traditional choice for festive meals.'),
  P('wooden_cutting_board', 'Wooden Chopping Board', KITCHEN, 750, 30, 'A thick wooden chopping board for vegetables, fish and meat. Kind to knife edges and easy to wash.', { sizes: ['40 × 25 cm'] }),
  P('wooden_bowl_02', 'Hand-Carved Wooden Bowl', KITCHEN, 1250, 15, 'A deep bowl carved from one piece of wood with a natural uneven rim. Lovely for fruit, muri or salad.'),
  P('wooden_spoon', 'Wooden Cooking Spoon', KITCHEN, 250, 50, 'A long wooden spoon that will not scratch non-stick pans. Stir curries, dal and payesh.'),

  // ---------- Plants & Planters ----------
  P('potted_plant_01', 'Ficus Plant in Terracotta Pot', PLANTS, 1350, 12, 'A young ficus with fresh green leaves in a terracotta pot. Grows well in bright indirect light.'),
  P('potted_plant_02', 'Syngonium in Clay Pot', PLANTS, 950, 15, 'A leafy arrowhead plant in a round clay pot. Easy to care for and great for beginners.'),
  P('potted_plant_04', 'Zebra Haworthia Succulent', PLANTS, 650, 20, 'A striped haworthia succulent in a white pot. Needs water only every 2-3 weeks, perfect for desks.'),
  P('planter_box_01', 'Long Wooden Planter Box', PLANTS, 2600, 8, 'A long rectangular wooden planter with a liner. Grow herbs, flowers or chillies on a balcony railing.'),
  P('planter_box_03', 'Raised Wooden Garden Bed', PLANTS, 4900, 5, 'A raised wooden planter on legs, at a comfortable height for gardening on a rooftop or balcony.'),
  P('planter_pot_clay', 'Handmade Terracotta Planter', PLANTS, 850, 25, 'A wide, handmade terracotta pot with a natural rustic finish. Clay breathes, so roots stay healthy on a balcony or windowsill.'),
  P('planter_box_02', 'Wooden Crate Planter', PLANTS, 2200, 10, 'A rectangular wooden crate planter with a liner inside. Grow herbs, marigolds or chillies on a rooftop or balcony.'),

  // ---------- Storage ----------
  P('wicker_basket_01', 'Wicker Storage Basket', STORAGE, 1100, 20, 'A rectangular woven wicker basket. Tidy toys, towels or magazines.'),
  P('wicker_basket_02', 'Lidded Wicker Basket Set (2)', STORAGE, 2600, 10, 'Two round woven baskets with lids. Natural cane, handmade, great for laundry or blankets.'),
  P('wooden_crate_01', 'Vintage Wooden Trunk', STORAGE, 6800, 4, 'A wooden trunk with metal corners, a latch and side handles. Store quilts or use it as a coffee table.'),
  P('steel_frame_shelves_03', 'Steel Frame Open Shelving', STORAGE, 12500, 5, 'A tall open shelf unit with a black steel frame and four wooden shelves plus two small drawers.'),
  P('Shelf_01', 'Tall Narrow Bookshelf', STORAGE, 8200, 6, 'A slim six-tier bookshelf in grey wood. Fits in tight corners and holds plenty of books.'),
  P('wooden_display_shelves_01', 'Cube Display Shelf with Bins', STORAGE, 9800, 5, 'A nine-cube wooden shelf with three fabric bins on the bottom row. Organises a kids room or living room.'),
  P('vintage_suitcase', 'Vintage Travel Suitcase Pair', STORAGE, 7200, 4, 'Two retro hard-shell suitcases with sticker designs. Stack them as decorative storage or a side table.'),
  P('CheeseBox_01', 'Vintage Wooden Storage Box', STORAGE, 1450, 12, 'A divided wooden box with a sliding lid and a retro print. Store spices, sewing kit or small tools.'),
  P('treasure_chest', 'Iron-Bound Wooden Chest', STORAGE, 9500, 3, 'A domed wooden chest with iron straps and a latch. Keeps quilts and keepsakes and looks great at the foot of a bed.'),
  P('wooden_crate_02', 'Carved Wooden Keepsake Box', STORAGE, 3400, 6, 'A solid wooden box with a hinged lid and carved initials on the front. Store letters, jewellery or documents.'),

  // ---------- Tools & Outdoor ----------
  P('Drill_01', '18V Cordless Drill', TOOLS, 6500, 8, 'A cordless drill/driver with an 18V lithium-ion battery and two speeds. Hang curtains, shelves and frames easily.'),
  P('measuring_tape_01', '3m Measuring Tape', TOOLS, 350, 50, 'A compact 3-metre tape measure with a lock button and belt clip.'),
  P('screwdrivers_02', 'Screwdriver Set (2)', TOOLS, 450, 40, 'One flat and one Phillips screwdriver with comfortable wooden handles.'),
  P('handsaw_wood', 'Wood Hand Saw', TOOLS, 850, 15, 'A 50 cm hand saw with sharp teeth and a wooden handle for clean cuts in wood.'),
  P('hand_plane_no4', 'No. 4 Smoothing Hand Plane', TOOLS, 3800, 5, 'A cast-iron smoothing plane with an adjustable blade for flattening and finishing wood.'),
  P('metal_toolbox', 'Steel Cantilever Toolbox', TOOLS, 2900, 9, 'A steel toolbox with fold-out trays and a strong carry handle. Keeps tools sorted and safe.'),
  P('watering_can_metal_01', 'Galvanised Watering Can', TOOLS, 1350, 12, 'A 5-litre galvanised watering can with a long spout and a rose head for gentle watering.'),
  P('trowel_01', 'Garden Hand Trowel', TOOLS, 300, 40, 'A strong steel trowel with a wooden handle for potting and planting.'),
  P('wooden_ladder_02', 'Folding Wooden Step Ladder', TOOLS, 5200, 5, 'A five-step folding wooden ladder for home jobs, painting and reaching high shelves.'),
  P('wooden_picnic_table', 'Wooden Picnic Table with Benches', TOOLS, 22000, 2, 'A solid wooden picnic table with attached benches. Seats six on a rooftop, lawn or café terrace.'),
  P('outdoor_table_chair_set_01', 'Folding Bistro Set (Table + 2 Chairs)', TOOLS, 14500, 4, 'A folding wooden table with two slatted chairs on black metal frames. Perfect for a small balcony.'),
  P('garden_gnome', 'Garden Gnome with Lantern', TOOLS, 1600, 10, 'A cheerful painted garden gnome holding a lantern. Adds fun to a garden or a balcony.'),
  P('pliers', 'Combination Pliers', TOOLS, 550, 30, 'Steel combination pliers with insulated grips for gripping, bending and cutting wire. A must-have in every home toolbox.'),
  P('pipe_wrench', 'Heavy-Duty Pipe Wrench', TOOLS, 1350, 12, 'An adjustable cast-iron pipe wrench for plumbing jobs and tight nuts. Strong jaws that grip round pipes.'),

  // ---------- Collectibles ----------
  P('magnifying_glass_01', 'Classic Magnifying Glass', COLLECT, 650, 25, 'A large reading magnifier with a black handle and a clear glass lens. Useful for small print, stamps and coins.'),
  P('Camera_01', 'Vintage Rangefinder Camera', COLLECT, 12500, 2, 'A black vintage film rangefinder camera with a leather strap. A collector piece and a beautiful shelf display.', { featured: true }),
  P('vintage_binocular', 'Vintage Field Binoculars', COLLECT, 4500, 5, 'Classic black binoculars with brass details. For bird-watching, travel or display.'),
  P('portable_cassette_player', 'Retro Cassette Player', COLLECT, 3800, 4, 'A portable cassette player with a tape included. For 90s music fans and collectors.'),
  P('boombox', 'Retro Stereo Boombox', COLLECT, 6800, 3, 'A classic twin-speaker boombox with a cassette deck, radio and telescopic antenna.'),
  P('chess_set', 'Classic Chess Set', COLLECT, 2400, 12, 'A full chess set with weighted black and white pieces on a checked board. Great for family games.'),
  P('seadogs_compass', 'Brass Nautical Compass', COLLECT, 2900, 8, 'A brass pocket compass in a rotating ring stand. A lovely gift for travellers and sailors.'),
  P('vintage_microscope', 'Antique Brass Microscope', COLLECT, 9500, 3, 'A vintage-style brass and black microscope for display. A classic piece for a study or a doctor\'s chamber.'),
  P('vintage_video_camera', 'Vintage Film Movie Camera', COLLECT, 8900, 2, 'A retro movie camera with a three-lens turret. A collector item for film lovers.'),
  P('Ukulele_01', 'Wooden Soprano Ukulele', COLLECT, 4200, 6, 'A soprano ukulele with a natural wood body and nylon strings. Easy to learn and fun to play.'),
  P('rubber_duck_toy', 'Giant Rubber Duck', COLLECT, 550, 30, 'A big yellow rubber duck. A fun bath toy for kids and a cheerful desk mascot.'),

  // ---------- Fashion & Accessories ----------
  P('digital_wrist_watch', 'Retro Steel Digital Watch', FASHION, 2400, 15, 'A retro digital watch with a stainless-steel band, alarm, stopwatch and backlight.', { colors: ['Silver'] }),

  // ---------- kept from the first demo (Khronos glTF Sample Assets) ----------
  K('MaterialsVariantsShoe', 'Urban Runner Sneaker', FASHION, 3450, 12, 'A lightweight everyday sneaker with a cushioned sole and breathable upper. Comfortable for long days on your feet.', { colors: ['Beige', 'Midnight', 'Street'], sizes: ['40', '41', '42', '43', '44'] }),
  K('ChronographWatch', 'Chronograph Steel Watch', FASHION, 6800, 7, 'A bold chronograph watch with a gold-tone steel case, black dial and rubber strap. Stopwatch and water resistance for daily wear.', { colors: ['Gold / Black'] }),
  K('SunglassesKhronos', 'Classic Sunglasses', FASHION, 1850, 20, 'Sunglasses with UV400 protection and a lightweight frame. Comes with a soft pouch.', { colors: ['Black'] }),
  K('SheenChair', 'Velvet Lounge Chair', FURNITURE, 14500, 4, 'A soft velvet lounge chair with solid wooden legs. Perfect for a reading corner.', { colors: ['Peach', 'Grey'] }),
  K('GlamVelvetSofa', 'Glam Velvet Sofa', FURNITURE, 42000, 2, 'A three-seater velvet sofa with gold-finish legs and plump cushions.', { colors: ['Champagne', 'Navy'] }),
  K('SheenWoodLeatherSofa', 'Walnut Leather Sofa', FURNITURE, 38500, 3, 'A two-seater sofa in soft full-grain leather with a solid walnut frame. Firm foam cushions keep their shape.', { colors: ['Cognac', 'Espresso'] }),
  K('ChairDamaskPurplegold', 'Royal Damask Armchair', FURNITURE, 18900, 4, 'A classic carved armchair upholstered in purple and gold damask fabric. A statement piece for a drawing room.', { colors: ['Purple Gold'] }),
  K('AnisotropyBarnLamp', 'Industrial Barn Lamp', LIGHTING, 3600, 8, 'A wall-mounted barn lamp in brushed metal. Fits an E27 bulb; great for porches, cafés and kitchens.', { colors: ['Brushed Steel'] }),
  K('IridescenceLamp', 'Iridescent Table Lamp', LIGHTING, 2900, 6, 'A table lamp with a colour-shifting iridescent shade that glows differently from every angle.'),
  K('Lantern', 'Vintage Street Lantern', LIGHTING, 1450, 15, 'A street-lamp style lantern with an antique black finish. Lights up a garden path or a gate.', { colors: ['Antique Black'] }),
];

// Batch order: batch 1 (the first 30 Poly Haven items) was furniture; after that the Poly Haven products are
// interleaved by category, so every batch mixes Kitchen, Home Decor, Plants, Storage, Tools & Outdoor and Collectibles.
const BATCH1 = 30;
const ROTATION = [KITCHEN, DECOR, PLANTS, STORAGE, TOOLS, COLLECT, LIGHTING, FASHION, FURNITURE];
function interleave(items) {
  const queues = ROTATION.map((c) => items.filter((p) => p.category === c));
  const outList = [];
  while (queues.some((q) => q.length)) for (const q of queues) if (q.length) outList.push(q.shift());
  return outList;
}
const ph = list.filter((p) => p.ph);
const ordered = [...ph.slice(0, BATCH1), ...interleave(ph.slice(BATCH1)), ...list.filter((p) => !p.ph)];

// hand-written reference list (category, reference price, featured flag)
export const reference = ordered.map((p) => ({ colors: [], sizes: [], featured: false, ...p, slug: slugify(p.name) }));

const COPY_FILE = new URL('./catalog-copy.json', import.meta.url);
const copy = existsSync(COPY_FILE) ? JSON.parse(readFileSync(COPY_FILE, 'utf8')) : {};

// final catalogue: reference + validated LLM copy (name, description, price, stock, colors, sizes)
export const catalog = reference.map((p) => {
  const c = p.ph && copy[p.ph];
  if (!c) return p;
  const { name, description, price, stock, colors, sizes } = c;
  return { ...p, name, description, price, stock, colors, sizes, slug: slugify(name) };
});
