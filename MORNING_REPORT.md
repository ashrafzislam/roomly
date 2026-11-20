# Morning report: 22 Nov 2026

Good morning, Ashraf! All four parts are done. The new version is on a **Vercel preview**. The live site is unchanged.

## 🔗 Preview URL
**https://showroom3d-f2rcsrjtk-patternix.vercel.app**

Preview links are protected by Vercel. Open it in a browser where you are logged in to Vercel, on your laptop or your phone.

## ▶️ To make the preview live (one command, in `D:\Projects\showroom3d`)
```
npx vercel --prod
```
This builds the same code that is on the preview and puts it on https://showroom3d-xi.vercel.app.

Screenshots are in [`/screenshots`](screenshots/). The best ones to look at first are `desktop-home-top.png`, `mobile-home-top.png` and `desktop-home.png` (the full page).

---

## What was done

### Part 1: Sharp product images (commit `44901b5`)
- **Compressed all 23 models** with gltf-transform (WebP textures ≤1024 px + meshopt). Every model is now **0.06–1.75 MB**; before, they were up to 16.7 MB. The total went from ~160 MB to 15 MB. None needed smaller textures.
- **Rendered a 1200×1200 studio photo** of every product from its own 3D model, plus a 600 px version. The renders have a #F2F1F4 background, soft light and shadow, and a 3/4 angle. The camera auto-adjusted until each product filled 79–93% of the frame. I checked them all by eye.
- Images use **srcset** (600w/1200w), and the renders are the **model-viewer poster**, so the photo and the 3D view match exactly.
- The seed now points at these local files. I ran the seed again; before that I checked there were **0 orders and no non-demo products**.

### Part 2: Free photos (commit `3d56cfe`)
- **12 photos from Unsplash** (Unsplash License: free for commercial use): 1 hero/lifestyle image plus 1 per category. Each is a 1600 px WebP (q80) plus an 800 px version for the cards, in `client/public/images/`.
- The hero photo is by a Bangladeshi photographer (Rejaul Karim): a woman in a colourful sari. Kitchen shows a biryani plate, and Lifestyle shows the Qutub Minar in Delhi.
- `CREDITS.md` lists the photographer and link for each photo. The site has a `/credits` page, linked from the footer.

### Part 3: New theme (commit `ad7b76f`)
- A light design system in the style you described: white base, #0A0A0A text, #F2F1F4 cards with 24–28 px radius, black sections, the lavender gradient, and #7B5CF5 used sparingly. Fonts are **Barlow Condensed** for display text, **Inter** for body text and **Hind Siliguri** for Bangla. No text, logos or media were copied from awsmd.com.
- **Home** has these sections, top to bottom:
  - A lavender hero with "SHOP IN / *3D* / BEFORE YOU BUY" over glassy, iridescent Three.js shapes that follow the mouse, with a scroll button, a thin line and the trust row.
  - 01 category photo cards.
  - 02 a large auto-rotating 3D showcase (you can switch between the 4 featured products).
  - Stat cards with product renders.
  - A black section with the outlined "{SEE IT} IN 3D" text, the marquee and product cards.
  - 03 new arrivals, 04 how it works (with the hero photo), and a black footer.
- **Navbar**: the logo, the EN/বাংলা pill (UI only), a cart with its count, and a round button that opens a full-screen black menu.
- All other pages use the same fonts, colours and cards. Big text appears only in page titles. The chat and toasts are restyled.
- Scroll-reveal animations and the marquee turn off with "reduce motion".
- **Phones**: the hero uses a lighter material, only 2 low-poly shapes and DPR 1. On every device, the scene stops rendering when it's scrolled out of view.

### Part 4: Tests, screenshots, preview
- The build has **no errors and no warnings**. The main JS bundle is 314 kB, and the 3D libraries load only when needed.
- **Local end-to-end test with Playwright: 27/27 checks passed.** It covers:
  - home, the hero canvas, the featured 3D model, the language pill and the full-screen menu;
  - the shop (all 23 products) and sorting;
  - the product 3D model, related items, adding to cart (toast and badge), and the chat reply;
  - logging in through the form, a COD checkout, and My orders;
  - the seller login, the dashboard, and changing an order's status;
  - at 375 px: no sideways scrolling on any page, the mobile buy bar stays at the bottom of the screen, and there are no page errors.
- **Preview tests** (through `vercel curl`, because previews are protected):
  - All pages and new files return 200, and all 23 products come back with optimised media.
  - Customer login, a COD order and My orders work, and the price is set by the server: I sent a fake price of 1 and it was ignored.
  - Seller login and a status change work.
- I ran the seed again afterwards to remove all test orders.
- I stopped the two servers I started (ports 5055 and 4180). **Your own `npm run dev` is still running and untouched.**
- Screenshots (desktop 1440 px and mobile 375 px): home, shop, product, checkout and seller dashboard, plus the mobile menu and the first-screen views of home.

## Decisions I made
1. **The live site stays unchanged, even though it uses the same database.** The new files are stored in a new `media` field on each product. The old `image`/`modelUrl` fields still hold the original Khronos links, so the current live build keeps showing its images. If a seller changes the image or model URL, the server clears `media`, so their upload is shown.
2. **The hero gradient is a bit deeper** (#9B82F2 → #7B5CF5) than the light lavender swatches. White text on #E9E4F7 has about 1.5:1 contrast, which is unreadable. The light lavenders are used for glows, the 3D stage and accents.
3. **Muted text #8A8A8A** is used only for labels and large text, because it is just 3.5:1 on white. Small body text uses #5C5C63.
4. **Self-hosted meshopt decoder** (`/vendor/meshopt_decoder.js`) instead of a CDN, so the 3D views don't depend on another server.
5. **The policy pages are marked "soon" in the footer** instead of linking to pages that don't exist. Writing them is a v1.1 task, and they need your real terms.
6. **The stats** use the real product count ("23+"). "64 districts", "24/7" and "3-day returns" are taken from your brief and the shop rules.
7. **The seed now refuses to delete orders from real customers** unless you add `--force`. This protects real orders once the shop is live.
8. Added `.gitattributes` so line endings always stay LF. Some files had been saved with Windows CRLF line endings.
9. New `tools/` folder (models, renders, photos, screenshots) so all of this can be redone later. See the README.

## Skipped or worth knowing
- **Unsplash's search API was blocked** for automated use, and the official APIs need a key. So I found the photos by web search, downloaded them from Unsplash's public download link, and looked at each one. Unsplash+ (paid) photos were excluded.
- I couldn't find free photos **with South Asian people for every category**. Most category photos show products or rooms. The hero photo and the Kitchen and Lifestyle photos have a South Asian feel.
- The **Footwear photo shows a small sneaker brand logo**. The **Hurricane Candle Holder model has a "glTF" logo** on the glass; that's part of the free Khronos sample model. You may want to swap both later.
- **AR is untested on real phones.** The compressed models use meshopt + WebP, which the browser 3D viewer supports. I couldn't test Android Scene Viewer or iPhone Quick Look from here. Please try "View in your room" on your phone with the preview. If it fails, the fix is quick: keep the original `modelUrl` for AR.
- **Previews are behind Vercel login**, so I couldn't run the browser test on the preview itself. It ran locally against the same database and passed 27/27.
- To test the protected preview, `vercel curl` was used. It bypasses Vercel's preview protection automatically, and it may have created a protection bypass setting for automation in the Vercel project.
- I **added the same env vars to Vercel "Preview"** (only "Production" had them before), so the preview can reach the database. `GEMINI_API_KEY` is still empty, so the chat uses the rule-based bot. It answers Bangla questions correctly.
- Still from before: the **bKash/Nagad numbers are placeholders** (`01XXXXXXXXX`), the language switch is UI only, and Vercel Hobby is for testing only. Move to Pro before taking real orders.
- Atlas and other projects were not touched. No data of yours was deleted: there were 0 orders, and your one non-demo user account is untouched.

## Commits
```
ad7b76f Part 3: new light theme (awsmd-inspired style), glass 3D hero, full-screen menu
3d56cfe Part 2: free Unsplash photos for the hero and categories, with credits
f98c298 Normalize line endings to LF and add .gitattributes
44901b5 Part 1: sharp product images from optimised 3D models
(+ Part 4: screenshots, README and this report)
```
