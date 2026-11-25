# Morning report: 26 Nov 2026

Good morning, Ashraf! All 5 steps are finished, and everything is **live**.

## 🔗 Live site
**https://showroom3d-xi.vercel.app**

It has the new light theme, **120 products** with sharp studio photos, 3D/AR on every product, and the new shop filters.

| | |
|---|---|
| Products | **120**: 110 from Poly Haven (CC0) and 10 good Khronos models that we kept |
| Categories | Furniture 34 · Kitchen & Dining 17 · Tools & Outdoor 14 · Home Decor 12 · Collectibles 11 · Lighting 11 · Storage 10 · Plants & Planters 7 · Fashion & Accessories 4 |
| 3D models | 120 `.glb` files, **45.1 MB in total**, in **Vercel Blob** (average 0.38 MB, largest 1.82 MB, all under 3 MB) |
| Photos | 480 WebP files (a main photo and a second angle, each 1200 px and 600 px), **15 MB** |
| Studio light (HDRI) | 1.6 MB, self-hosted |
| One deploy | about 21 MB (the Hobby CLI upload limit is 100 MB) |
| Live end-to-end test | **34/34 passed**, two runs in a row |

New screenshots (desktop 1440 px and mobile 375 px) are in [`/screenshots`](screenshots/).

---

## 📱 Please check on your phone
1. **"View in your room" (AR).** This is the most important check, because I can't test real AR from a computer.
   - Open a product, for example a sofa or the **Gothic Victorian Arm Chair**. Tap **3D / AR**, then **📱 View in your room**.
   - **Android:** it should open the camera and place the chair in your room at its real size. Try 2–3 products.
   - **iPhone:** it should open Quick Look.
   - If the AR button doesn't appear, or the model doesn't load in AR, tell me which phone and which product. The fix is known (see "Worth knowing" below).
2. **Home page on your phone.** The hero should fit the screen with no empty gap. One purple 3D knot should be fully inside the panel. The chat button must not cover "COD · bKash · Nagad · 3-day returns".
3. **Shop:**
   - Scroll down and tap **Load more**.
   - Type a price range.
   - Tap a category. Its chip should scroll into view and show the count.
   - Search for "brass" or "wooden chair".
4. **Product page:** swipe between **3D / AR** and the 2 photos. The 3D light should look the same as the photos.
5. **Is a price wrong for Bangladesh?** Tell me which product, or change it in the seller dashboard.

---

## ✅ What was done

### Step 1: Theme fixes (commit `8cd086a`)
- **Mobile hero:**
  - The hero is now as tall as its content, so there is no big empty space.
  - Phones show **one** 3D knot. It is placed using the panel size, so it is never cut off.
- **Chat button:** the trust row uses short labels on phones (**COD** · bKash · Nagad · 3-day returns) and stays clear of the chat button.
- **Image fallbacks:** every product image now has a fallback, in this order: optimised photo → original image → a neutral placeholder. A missing file never shows a broken image. I tested this by blocking all the photos.
- **Iridescent Serving Dish:** I removed the glass lid (the white blob) from the model itself. That product was later dropped with the other Khronos items (Step 3).

### Step 2: New theme live
- Deployed with `npx vercel --prod`. I checked that the live HTML loads the new bundle, that the API returns the new image URLs, and that the pages look right.

### Step 3: 120 realistic products
- **Poly Haven API terms:** I read them. Every request sends a unique User-Agent (`Showroom3D-AssetPipeline/1.0`), and requests are made one at a time so the API isn't overloaded. Self-hosted CC0 files need no credit, but **we credit Poly Haven anyway**:
  - on `/credits`, which lists all 110 models and their authors;
  - in `CREDITS.md`;
  - in the site footer.
- **Pipeline** (`tools/`, explained in the README). For each product:
  - download the 1k glTF;
  - compress it to a `.glb` (WebP textures ≤1024 px + meshopt);
  - render a main photo and a second-angle photo;
  - upload the model to Vercel Blob.
- **Photos:**
  - Lit with Poly Haven's **"Studio Small 09"** HDRI.
  - Off-white `#F2F1F4` background, soft contact shadow, a natural 3/4 product angle, and the product filling about 80% of the frame.
  - The **product page 3D viewer uses the same HDRI** on the same background, so the 3D matches the photo.
- **Names, descriptions, prices, stock:**
  - Drafted by **Ollama `qwen2.5-coder:14b`** on your GPU, about 12 products per call, as the CLAUDE.md section says.
  - Then checked in code: clean names with no codes, 2–3 sentences, a price within a fair range, no "Elevate…" openers and no real brand names.
  - 98 of 110 came from Ollama, and I hand-corrected 26 of those (`tools/fixes/`). 12 failed the checks twice and use my own reference text.
  - Colours and sizes come from my list, so they match what the 3D model shows.
- **Khronos models:** I removed the fake-looking ones (corset, fridge, helmet, toy car, bottle and others). I kept the 2 sofas, the 2 chairs, the 3 lamps, the watch, the sneaker and the sunglasses, and re-rendered them with the same HDRI.
- **4 batches:** each one was seeded, deployed, tested live and committed (`afd6d47`, `3e6d879`, `8ebf1de`, `9ea6005`).
  - After your message, batches 2–4 were **mixed across categories** (`de11ee8`).
  - The picks were rebalanced at the same time: +12 kitchen, planter, storage and tool items, −12 repetitive lamps, vases and frames.

### Step 4: Shop improvements (commit `95c6359`, plus fixes in `3e6d879`)
- **Shop:**
  - 24 products per page with **Load more** and "Showing X of Y".
  - **Price range** (min/max, showing the range for the current category).
  - **Category chips with counts**.
  - **Sort** (newest, price low→high, price high→low).
  - **Search** across the name, category and description, with every word matched ("brass lamp").
  - All filters are kept in the URL, so a filtered page can be shared on Facebook.
- **Home:**
  - Category cards with real counts.
  - "Featured in 3D" mixes 6 categories.
  - New arrivals show the newest products.
  - The home page now loads 8 products instead of the whole catalogue.
- **Product page:**
  - A gallery: **3D / AR** plus 2 photo angles.
  - Real size (W × D × H cm) and the model credit.
  - Up to 8 "You may also like" items from the same category.
- **AI chat:** it now sees **all** products (it used to see only 50), including their sizes. It still answers only from the database.

### Step 5: Final check
The end-to-end test ran on the **live site**: home, shop (category, sort, price, search, load more), product 3D and gallery, add to cart, a COD checkout, My orders, seller login and an order status change. **34/34 passed.**

I then ran `npm run seed:clean`, which deleted 3 test orders from the demo customer only.

---

## 🧠 Decisions I made
1. **The 3D models are in Vercel Blob; the photos stay in the site.**
   - Vercel Hobby only accepts 100 MB per CLI upload, and the models are 45 MB (they were heading past 100 MB with the originals).
   - I created a public Blob store, `showroom3d-media` (region Mumbai, `bom1`), connected to the project. Its token is in `.env.local` (git-ignored) and in Vercel's env settings.
   - The photos are small (15 MB), so they stay as normal site files, which is faster.
2. **Glass fix:** Poly Haven's 1k downloads use JPG textures, which can't be see-through. That made glass solid: clock faces were black, and lanterns and the oven window were opaque. The pipeline now turns that glass clear (`tools/lib/fix-glass.mjs`), and I re-rendered the 11 affected products.
3. **The seed is now safe to run any time.**
   - `npm run seed` updates the demo products by their slug, so product links stay the same.
   - It never deletes real customers' orders, and it only touches the demo seller's products.
   - `npm run seed:clean` also removes the **demo customer's** test orders.
4. **No 3D "instancing"** in the compressed models (it broke the chess set's size), so the models stay simple for AR viewers.
5. **Category names:** "Kitchen & Dining", "Plants & Planters", "Tools & Outdoor" and "Fashion & Accessories". The old Unsplash category photos are reused for the matching categories. Tools, Storage and Plants use a product photo.
6. **Brand names are not allowed** in the product text. Ollama once wrote "vintage Casio look", so the checker now blocks brand names.
7. I updated one line in CLAUDE.md (how the seed works). **The "Saving Claude tokens" section is unchanged.**

## ⚠️ Skipped or worth knowing
- **No potted plants from Poly Haven:** every Poly Haven plant model is a loose plant without a pot, so none was sellable. Plants & Planters has 7 products: 3 potted plants, a succulent and 3 planters.
- **AR is still untested on real phones.**
  - The models use meshopt + WebP. The browser 3D view and WebXR AR (tried first on Android Chrome) handle these, and so does iPhone Quick Look (model-viewer converts the model).
  - **Android's Scene Viewer fallback** may not support meshopt. If AR fails on your phone, the fix is to also upload a plain `.glb` for AR. That is easy to add to the pipeline, and the Blob store has room (1 GB).
- **Vercel Blob free limits:** 1 GB storage and **10 GB downloads a month** (about 25,000 model views). If you go over, Vercel doesn't charge you; it **blocks Blob for 30 days**. Like Vercel Hobby itself, it is for testing only. **Move to Pro before taking real orders.**
- **Small framing:** a few photos show the product smaller than the rest, because of the product's shape:
  - the brass diya lantern (long chain);
  - the digital watch (open strap);
  - the tea set (spread-out pieces).
- **Product ids:** the 10 kept Khronos products got new ids when they were re-added (there were no real orders, so nothing broke). Since then, ids stay the same.
- **Still from before:**
  - the bKash/Nagad numbers are placeholders;
  - the language switch is UI only;
  - the policy pages are marked "soon".
- `claude-local.ps1` (your file) is untracked, and I left it alone.
- I stopped the two servers I started this session (ports 5055 and 4180). Nothing else is running from me.

## 🔁 To redo or extend later (in `D:\Projects\showroom3d\tools`)
```
node catalog-copy.mjs <start> <count>   # Ollama drafts names, descriptions and prices, then they are checked
node polyhaven.mjs <start> <count>      # model -> .glb -> 2 photos -> Vercel Blob
node edit-copy.mjs fixes/<file>.json    # hand fixes (renames the photos, no re-render)
node credits-models.mjs                 # update the credits
cd .. && npm run seed && npx vercel --prod
```

## Commits (oldest first)
```
8cd086a Step 1: mobile hero fits content with one 3D shape, trust row clear of chat, image fallbacks, dish without lid
95c6359 Shop: load more (24 per page), price range, category counts, sort, word search; product gallery; leaner home
afd6d47 Batch 1: 30 Poly Haven products + 10 kept Khronos products, models on Vercel Blob
d32888f Morning report: batch 1 live
de11ee8 Rebalance Poly Haven picks: more Kitchen, Plants, Storage and Tools; interleave batches 2-4 by category
3e6d879 Batch 2: 30 more products across Kitchen, Decor, Plants, Storage, Tools, Collectibles (74 live)
5195938 E2E test: pagination, load more, category counts, price range, search and product gallery checks
8ebf1de Batch 3: 30 more products (100 live); tools/edit-copy.mjs for hand edits of the Ollama drafts
9ea6005 Batch 4: last 20 products (120 live); clear glass fix; mixed featured products; credits
26c11fa Final check: live e2e 34/34, new screenshots, footer credits Poly Haven; e2e waits for real conditions
(+ this report)
```
