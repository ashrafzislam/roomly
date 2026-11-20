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
server/src/
  index.js            Express app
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

## Credits
3D models and screenshots in the demo data come from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) (licensed CC-BY 4.0 or CC0, depending on the model; see each model's folder for its author and licence).
