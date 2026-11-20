# Showroom3D — 3D Product Showroom Shop

A full-stack shop for Bangladeshi online sellers. Customers rotate products in 3D (and see them in their room with AR), chat with a Bangla/English AI assistant, and pay with bKash, Nagad or cash on delivery. Sellers manage products and orders from a dashboard.

**Stack:** React + Vite · Three.js (React Three Fiber) · Google model-viewer · Node.js + Express · MongoDB Atlas (Mongoose) · JWT auth · Gemini API (optional)

## Features
- Customer: browse/search/filter, 360° 3D product view + AR, cart, checkout (COD / bKash / Nagad with TrxID), order tracking
- Seller: dashboard stats, add/edit/delete products (with live 3D preview), manage order and payment status
- AI chat: answers from the real product database in Bangla, English or Banglish (Gemini if a key is set, otherwise a built-in rule-based bot)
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
  routes/             auth, products, orders, chat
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
Run `npm install` in `tools/` once. Uses your installed Chrome (no browser download).
| Command (in `tools/`) | What it does |
|---|---|
| `npm run models` | Compresses every demo model (WebP textures ≤1024px + meshopt) into `client/public/models` (all under 3 MB) |
| `npm run renders` | Renders a 1200px + 600px studio photo of each model into `client/public/products` |
| `npm run photos` | Builds the banner/category photos in `client/public/images` and `CREDITS.md` from `tools/photos.json` |
| `BASE=http://localhost:5173 npm run screenshots` | End-to-end test (27 checks) and screenshots into `/screenshots` (places one test order: run `npm run seed` afterwards) |

Products store the optimised files in `media` (`model`, `photo`, `thumb`); the site prefers them over `image`/`modelUrl`.

## Deploy to Vercel
One Vercel project serves both the React site (`client/dist`) and the API (`api/index.js`, see `vercel.json`).
1. In MongoDB Atlas → Network Access, allow `0.0.0.0/0` (Vercel has no fixed IP addresses).
2. `npx vercel login`, then `npx vercel link` in the project folder.
3. Add the variables from `server/.env` with `npx vercel env add NAME production` (MONGO_URI, JWT_SECRET, SHOP_NAME, DELIVERY_DHAKA, DELIVERY_OUTSIDE, BKASH_NUMBER, NAGAD_NUMBER, GEMINI_API_KEY, GEMINI_MODEL).
4. `npx vercel --prod`

Vercel Hobby (free) is for testing only; move to Pro before taking real orders.

## Credits
See [CREDITS.md](CREDITS.md): 3D models from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) (CC-BY 4.0 / CC0), photos from Unsplash (Unsplash License). The site also has a `/credits` page.
