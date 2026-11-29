# Roomly: Product Requirements Document

**Owner:** Ashraful Islam · **Status:** v1 built, moving to production · **Last updated:** 21 Nov 2026

## 1. Summary
Roomly (tagline: "See it in your room before you buy.", formerly Showroom3D) is an online shop platform for Bangladeshi Facebook and Instagram sellers. Every product can be viewed in 3D (and in AR on phones), an AI assistant answers customers in Bangla, English or Banglish, and customers pay with bKash, Nagad or cash on delivery. Sellers manage products and orders from one dashboard instead of Messenger and notebooks.

It starts as a Web Engineering lab project and becomes the first product of the startup.

## 2. Problem
- Sellers spend hours answering the same Messenger questions (price, stock, delivery charge).
- Customers don't trust product photos, which leads to returns and lost sales.
- Orders are tracked by hand and get lost.

## 3. Users
| User | Needs |
|---|---|
| Customer | See the real product (3D/AR), quick answers, easy local payment, order tracking |
| Seller | List products quickly, get orders in one place, fewer repeated questions |
| Admin (platform owner) | Approve sellers, moderate products, see platform activity |

## 4. Goals and success measures
- A seller can list a product with a 3D view in under 5 minutes.
- At least 70% of customer chat questions are answered without the seller.
- Checkout completion rate of at least 60% of carts that reach checkout.
- Product page loads in under 3 seconds on a mid-range Android phone over 4G.

## 5. Scope by release

### v1: Lab release (DONE)
- Customer: browse, search, filter, 3D/AR product view, cart, checkout (COD, or bKash/Nagad with a manual TrxID), order tracking
- Seller: dashboard stats, product CRUD with 3D preview, order and payment status
- AI chat answering from the product database (Gemini, with a rule-based fallback)
- JWT auth, bcrypt passwords, server-side prices, stock control

### v1.1: Production hardening (NEXT)
- Security: helmet, rate limits (login, register, chat), input validation, CORS restricted to known domains, mongo sanitising
- Admin role: approve or suspend sellers, hide products, view all orders (`ADMIN_EMAIL` in env)
- Sellers start as "pending" until approved
- Dedicated Atlas project and cluster for Roomly, with a least-privilege DB user (readWrite on `showroom3d` only)
- Error handling, error logging (Sentry or similar), and health checks
- Policy pages: Privacy Policy, Terms, Return and Refund Policy, Contact
- Deployed on Vercel (Hobby for testing; Pro before any commercial use)

### v1.2: Real selling
- Image and 3D model uploads (Cloudinary or Vercel Blob) instead of pasted URLs
- 360° photo spin as a fallback for products without a 3D model, such as clothing
- Order SMS to customer and seller (Bangladeshi SMS gateway); email as a backup
- Payment gateway (SSLCommerz, or bKash/Nagad merchant APIs), keeping manual TrxID as an option
- Courier integration (Steadfast / Pathao / RedX): create a parcel, get tracking
- Invoices (PDF), order notes, customer address book
- Bangla/English language switch for the whole interface
- Custom domain and SEO (meta tags, sitemap, product share previews for Facebook)

### v2: Platform
- Multi-shop: each seller gets their own shop page and link (`/s/shopname`), with their own logo and colours
- Photo-to-3D generation (Meshy / Tripo API) inside the seller dashboard
- AI chat connected to Facebook Messenger and WhatsApp
- Subscription plans for sellers (free tier with limited products, paid tiers)
- Analytics: views, 3D interactions, conversion per product
- Reviews and ratings, coupons, wishlists

## 6. Functional requirements (current and v1.1)
1. Users register as customer or seller; sellers need admin approval before selling (v1.1).
2. Products have a name, description, category, price (BDT), stock, colours, sizes, image and an optional .glb model.
3. The cart is stored in the browser; at checkout the server re-checks prices and stock.
4. Delivery charge depends on area (inside or outside Dhaka) and is set in env.
5. Payment methods: COD, bKash, Nagad. Non-COD orders need a TrxID and start as "pending_verification".
6. Order status flow: pending → confirmed → shipped → delivered, or cancelled (cancelling returns the stock).
7. The AI chat only uses real shop data and never invents products, prices or stock.

## 7. Non-functional requirements
- **Security:** OWASP basics, no secrets in git, least-privilege database access, HTTPS only
- **Performance:** lazy-load 3D; models under 5 MB; thumbnails before models
- **Mobile first:** works well at 375 px width; AR on Android (Scene Viewer) and iPhone (Quick Look)
- **Reliability:** daily database backups before launch; the API never crashes on bad input
- **Accessibility:** good contrast, keyboard navigation, alt text

## 8. Tech stack
React + Vite, Three.js (React Three Fiber), Google model-viewer · Node.js + Express · MongoDB Atlas (Mongoose) · JWT · Gemini API · Vercel

## 9. Business requirements before the first real order
- Trade licence, business bank account, merchant accounts for the payment gateway
- Vercel Pro (or another host that allows commercial use)
- Policy pages published; the real bKash/Nagad numbers in env

## 10. Risks
| Risk | Mitigation |
|---|---|
| Sellers don't have 3D models | Photo-to-3D (v2), 360° photo spin fallback (v1.2) |
| Sellers stay on Facebook only | Shareable product links that work in Messenger; Messenger bot (v2) |
| Payment fraud (fake TrxIDs) | Manual verification now, gateway (v1.2) |
| Free-tier limits | Upgrade the database and hosting before launch |
| Competition (Daraz, Shopify, local builders) | Focus on 3D + Bangla AI + local payments for Facebook sellers |

## 11. Open questions
- Brand and company name (the startup name is still undecided)
- Pricing for sellers
- Which SMS gateway and courier to integrate first
