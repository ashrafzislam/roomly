# Roomly — See it in your room before you buy

> Formerly Showroom3D. The GitHub repo, folder and database keep the old `showroom3d` name.

A full-stack shop for Bangladeshi online sellers. Customers rotate products in 3D (and see them in their room with AR), chat with a Bangla/English AI assistant, and pay with bKash, Nagad or cash on delivery. Sellers manage products and orders from a dashboard.

**Stack:** React + Vite · Three.js (React Three Fiber) · Google model-viewer · Node.js + Express · MongoDB Atlas (Mongoose) · JWT auth · Gemini API (optional)

## Features
- Customer: browse/search/filter, 360° 3D product view + AR, cart, checkout (COD / bKash / Nagad with TrxID), order tracking
- Seller: dashboard stats, add/edit/delete products (with live 3D preview), manage order and payment status
- AI chat: answers from the real product database in Bangla, English or Banglish (Gemini if a key is set, otherwise a built-in rule-based bot), and shows matching products as swipeable cards (photo, price, stock, Add to cart, View in 3D)
- Security: bcrypt password hashing, JWT login, role-based routes, prices checked on the server, stock updated on order/cancel

## Setup
1. Create a free MongoDB Atlas cluster and copy its connection string.
2. Copy `server/.env.example` to `server/.env` and fill in `MONGO_URI` and `JWT_SECRET` (and `GEMINI_API_KEY` if you have one).
3. In the project folder:
   ```
   npm run install-all
   npm run seed
   npm run dev
   ```
4. Open http://localhost:5173

Demo logins (after seeding): `seller@demo.com` / `123456` and `customer@demo.com` / `123456`

## Folder structure
```
api/index.js          Vercel serverless entry (reuses the Express app)
server/src/
  app.js              Express app (routes, error handler)
  index.js            local dev server (app.listen)
  db.js               cached MongoDB connection
  models/             User, Product, Order (Mongoose)
  routes/             auth, products, orders, chat, uploads
  chat/search.js      product search for the chat (English / Bangla / Banglish words, prices, colours, follow-ups)
  middleware/auth.js  JWT + seller-only checks
  seed.js             demo data
client/src/
  components/         Navbar, HeroScene (Three.js), ProductCard, ChatWidget
  pages/              Home, Shop, ProductPage, Cart, Checkout, Orders, Login, Register
  pages/seller/       Dashboard, ProductForm
```

## API
| Method | Route | Who |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | anyone |
| GET | /api/auth/me | logged in |
| GET | /api/products, /api/products/:id, /api/products/categories | anyone |
| GET | /api/products/mine | seller |
| POST/PUT/DELETE | /api/products(/:id) | seller (own products) |
| POST | /api/orders | logged in |
| GET | /api/orders/my | logged in |
| GET | /api/orders/seller, /api/orders/stats | seller |
| PATCH | /api/orders/:id/status | seller |
| POST | /api/chat | anyone |

## Asset pipeline (`tools/`)
Run `npm install` in `tools/` once. Uses your installed Chrome (no browser download). Products come from
`server/src/catalog.js` (Poly Haven CC0 models + a few Khronos sample models).
| Command (in `tools/`) | What it does |
|---|---|
| `node catalog-copy.mjs 0 30` | Drafts names, descriptions, prices and stock with Ollama (`qwen2.5-coder:14b`, ~12 products per call), validates them, saves `server/src/catalog-copy.json` |
| `node polyhaven.mjs 0 30` | Poly Haven API → 1k glTF → .glb (WebP ≤1024 px + meshopt, < 3 MB) → 2 studio photos (1200/600 px WebP) → model uploaded to Vercel Blob (`server/src/media-manifest.json`) |
| `node khronos.mjs` | Same for the kept Khronos sample products |
| `node ar-models.mjs` | AR copy of each model for Android Scene Viewer: no meshopt/quantization, JPEG (PNG if see-through) textures ≤1024 px, validated → Blob `models/ar/` (`arModel` in the manifest, `arModelUrl` in the database) |
| `node usdz-models.mjs` | iPhone Quick Look file: runs model-viewer's own USDZ export on the AR copy in headless Chrome → Blob `models/usdz/` (`iosModel` → `iosModelUrl`). Run after `ar-models.mjs` |
| `node ar-check.mjs <site> slug1 slug2` | Checks AR for those products: files online with the right type/CORS/contents, the Android Scene Viewer intent (emulated), and the "doesn't support AR" message |
| `node credits-models.mjs` | Writes the model credits (CREDITS.md and `client/public/model-credits.json` for /credits) |
| `node process-photos.mjs` | Builds the banner/category photos in `client/public/images` from `tools/photos.json` |
| `BASE=http://localhost:5173 node screenshots.mjs` | End-to-end test and screenshots into `/screenshots` (places a test order: run `npm run seed:clean` afterwards) |
| `BASE=... node quick-shots.mjs out / /shop` | Quick 375 px + 1440 px screenshots and a broken-image check |

The photos use Poly Haven's *Studio Small 09* HDRI (`client/public/hdri`), the same light the product page 3D viewer uses.
Models are stored in **Vercel Blob** (the Vercel Hobby CLI upload limit is 100 MB); the token is in `.env.local`
(created by `vercel blob create-store`, git-ignored). Photos are normal static files.

Then `npm run seed` (in the project root) adds every product whose model and photos are ready. It upserts by slug,
so product ids stay the same, and it never deletes real customers' orders.

## Seller uploads (photos and 3D models)
In the seller product form, sellers upload up to 5 photos (JPG/PNG/WebP, max 5 MB each) and an optional .glb model
(max 20 MB). Pasting URLs is still possible under "Advanced".
- Files go **straight from the browser to Vercel Blob** (Vercel functions can't receive bodies over 4.5 MB).
  `POST /api/uploads` gives a short-lived upload token, only to logged-in sellers, only for `uploads/<sellerId>/raw/`,
  only for those file types.
- `POST /api/uploads/photo` makes 1200 px and 600 px WebP copies (phone EXIF rotation applied) and deletes the original.
- `POST /api/uploads/model` checks the .glb opens and makes the Android AR copy (same steps as `tools/ar-models.mjs`:
  no meshopt/Draco/quantization, JPEG/PNG textures ≤1024 px) → `arModelUrl`. iPhone AR uses model-viewer's automatic
  USDZ conversion. Files are checked again on the server (size, type) because Blob doesn't always enforce the token limits.
- Saving a product only accepts the seller's own uploads (or files the product already had). Removed or replaced
  photos/models, and all files of a deleted product, are deleted from Blob. Only `uploads/` is ever deleted, never the
  demo catalogue's files. Unsaved uploads are removed when the seller leaves the form, and any left over (closed tab)
  are swept a day later, the next time that seller saves a product.
- Code: `server/src/routes/uploads.js`, `server/src/media/process.js`, `server/src/blob.js`, `client/src/uploads.js`.
- Needs `BLOB_READ_WRITE_TOKEN` in `server/.env` for local development (same value as in `.env.local`).

## Chat product search
When a customer asks to see products, `/api/chat` searches the database and returns up to 6 product cards with the reply:
`{ reply, products: [{ id, name, price, stock, thumbnail, has3D, hasAR }], search, source }`.
- It understands English, Bangla and Banglish words ("sofa", "সোফা", "gach", "pitoler jinish"), prices ("under 10000",
  "৫০০০ টাকার নিচে", "5k-15k", "kom daamer" = cheapest first) and colours ("kalo" / "কালো" = black). The word list is in
  `server/src/chat/search.js`; add words there when customers use new ones.
- Follow-ups refine the last search: "cheaper ones", "show more" / "aro dekhao", "only black" / "শুধু কালো", "under 5000?".
  The browser sends back the `search` of the previous answer as `lastSearch`.
- With `GEMINI_API_KEY`, Gemini gets a `search_products` tool and decides when to search; it writes the reply around the
  real results. Without a key (or if Gemini fails), the rule-based bot runs the same search.
- Cards only ever come from the database. If nothing matches, the reply says so and shows the closest real products
  (same item at other prices or colours, or popular products) and the shop's categories.

## Deploy to Vercel
One Vercel project serves both the React site (`client/dist`) and the API (`api/index.js`, see `vercel.json`).
1. In MongoDB Atlas → Network Access, allow `0.0.0.0/0` (Vercel has no fixed IP addresses).
2. `npx vercel login`, then `npx vercel link` in the project folder.
3. Add the variables from `server/.env` with `npx vercel env add NAME production` (MONGO_URI, JWT_SECRET, BLOB_READ_WRITE_TOKEN, SHOP_NAME, DELIVERY_DHAKA, DELIVERY_OUTSIDE, BKASH_NUMBER, NAGAD_NUMBER, GEMINI_API_KEY, GEMINI_MODEL).
4. `npx vercel --prod`

Vercel Hobby (free) is for testing only; move to Pro before taking real orders.

## Credits
See [CREDITS.md](CREDITS.md): 3D models from [Poly Haven](https://polyhaven.com) (CC0) and the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) (CC-BY 4.0 / CC0), photos from Unsplash (Unsplash License). The site also has a `/credits` page.
