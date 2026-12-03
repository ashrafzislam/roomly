# Morning report: 4 Dec 2026 (Roomly v2)

Good morning, Ashraf! All 11 steps of `NEXT_TASK.md` (0–10) are finished, and everything is **live**.

**Live site:** https://roomly-bd.vercel.app
**Demo accounts:** `customer@demo.com` and `seller@demo.com`, password `123456`

## Tests: all passing on the live site

| What | Command | Result |
|---|---|---|
| API tests (reviews, wishlist, orders and status changes, filters, sizes, dashboard) | `npm run test:api` | **26 / 26 pass** |
| Browser tests (wishlist, compare, review, checkout, seller status change, shop filters, will-it-fit) | `npm run test:e2e` | **7 / 7 pass** |
| Screenshots of every page at 375 px and 1440 px | see `screenshots/v2/` | **38 pages, 0 console errors, 0 overflow** |

To run the tests against the live site instead of your PC, put this in front of the command (in Git Bash):
`API_BASE=https://roomly-bd.vercel.app BASE=https://roomly-bd.vercel.app npm test`
(In PowerShell: `$env:API_BASE='https://roomly-bd.vercel.app'; $env:BASE='https://roomly-bd.vercel.app'; npm test`)
Locally, start `npm run dev` first.

## What was done (one commit per step)

| Step | What you get |
|---|---|
| 0 | AR fix: "View in your room" opens Scene Viewer (Android) / Quick Look (iPhone) straight from the tap |
| 1 | **Reviews and ratings**: stars on cards, a rating summary with 5→1 bars, a "Write a review" form with a star picker, a "Verified purchase" badge, a "Top rated" sort and a "4★ & up" filter |
| 2 | **Wishlist**: a heart on cards and the product page, a heart with a count in the navbar, and a `/wishlist` page. Guests' hearts are saved on the phone and **moved into the account when they log in** |
| 3 | **Checkout**: a Cart → Delivery → Payment → Confirmation step bar, Division → District lists (all 8 / 64), mobile number check, a delivery charge that updates live, the last address filled in automatically, bKash/Nagad steps, a confirmation page with the order number, and an order **timeline** on "My orders" |
| 4 | **Will it fit?**: on the product page, enter your free space (cm or feet) and see Fits / Tight fit / Too big with a to-scale plan seen from above. It is remembered for other products |
| 5 | **Compare**: up to 3 products, a tray that slides up from the bottom, a `/compare` table (sideways scroll on phones), and "Lowest price" / "Best rated" tags |
| 6 | **Shop**: a filter sidebar (a bottom sheet on phones) for category, price, rating, in stock, colour and 3D/AR; filter chips with "Clear all"; a relevance sort; everything saved in the URL (so links can be shared on Facebook) |
| 7 | **Product page**: a clearer buy box, a Share button, a "Delivery & payment" box, and Description / Specifications / Reviews sections |
| 8 | **Home**: "Shop now" + "See how AR works" buttons, a strip of the shop's real features, Top rated (appears once reviews exist), the 3-step "How it works", and a bigger footer |
| 9 | **Seller dashboard**: 6 KPI cards, a 30-day revenue/sales chart, top sellers, recent reviews, order search and status filter, valid next-step buttons only, cancel with an in-page confirmation (the stock goes back), and a product table with a low-stock filter |
| 10 | Tests, screenshots, fixes for what they found, and the PRD update |

## ⚠️ Things you should know

1. **I fixed wrong product sizes.** All 120 demo products had **height and depth swapped** in their size text (the 3D pipeline stores the model box as width × height × depth, but it was labelled W × D × H). Example: the wooden bowl said 12 cm tall, but it is really 7 cm. I fixed the database (`server/scripts/sizes.js --fix-demo`) and `seed.js`. I did **not** re-run the seed, so no prices or stock were touched.
2. **The tests left cancelled test orders** for the demo customer (all cancelled, stock returned). To remove them: `npm run seed:clean`. The tests delete their own reviews and wishlist items.
3. **I removed "3-day returns"** from the hero, the menu and the stats. It was a shop policy that isn't written anywhere yet. Add it back once you have a real return policy page (v1.1).
4. **Still Vercel Hobby.** Fine for testing; move to **Pro before taking real orders**.
5. **Ollama was not used.** This task was code, database and testing work, with no bulk text to write, so nothing fitted the "delegate to Ollama" list.

## Decisions I made (change any of them if you want)

- **"Inside Dhaka" = Dhaka district.** Every other district pays the outside-Dhaka charge. The **server** decides this from the district, so the browser can't pick the cheaper charge.
- **Admin role:** reviews can be deleted by their author or an "admin". There is no admin page yet (that's v1.1). An admin can only be made by setting `role: "admin"` on a user in Atlas.
- **Only customers can write reviews.** Sellers can't review (not even other sellers' products), to avoid fake reviews. Customers see only the reviewer's first name.
- **"Verified purchase"** = the customer has an order with that product that is not cancelled (it doesn't have to be delivered yet).
- **Order status:** pending → confirmed → shipped → delivered. Cancelling is allowed until delivered (also after shipping, e.g. a returned parcel) and returns the stock **once**. A cancelled or delivered order can't change again.
- **Revenue** on the dashboard = the seller's own items in **delivered** orders. "Sales" = orders placed and not cancelled. The chart can show either.
- **Sellers now see only their own lines** in an order that also has another seller's products.
- **Product sections instead of hidden tabs** (Description · Specifications · Reviews with a sticky mini-menu), so "No reviews yet → write one" links and Google can reach everything.
- **"Tight fit"** = less than 10 cm to spare. The product may be turned 90° to fit.
- **Contact in the footer** says "Phone and e-mail: coming soon". Put your real shop phone/e-mail there (`client/src/App.jsx`, the comment marks the spot).

## Not finished / known limits

- **AR on real phones** still needs your test (Android in Chrome, iPhone in Safari). Automated browsers can't open AR.
- **Top rated** on the home page and the **average rating** KPI stay empty until real customers write reviews. That's on purpose: no fake reviews.
- **The revenue chart is empty** until an order is marked **Delivered**.
- **Colour filter**: most demo products have no colours, so only a few colour chips appear.
- **New seller products without a size**: run `npm run sizes --prefix server`. It fills the size from the description or measures the 3D model, and prints which ones it measured.
- **Chart keyboard use:** each of the 30 days is its own Tab stop. It works, but it's a lot of tabbing.
- **The seller order list** shows the latest 500 orders (fine for now; add paging when you are busy).

## How to test each feature on the live site

1. **Reviews**: log in as the customer → open a product → scroll to **Reviews** → pick stars, write, **Post review**. Edit or delete it. Then try **Shop → Sort: Top rated** and the **4★ & up** filter.
2. **Wishlist**: logged **out**, tap a ♥ on a product → log in as the customer → the ♥ count stays and `/wishlist` shows it. Try **Add to cart** and **Remove**.
3. **Checkout**: add something to the cart → **Cart** shows step 1 → **Continue to delivery** → type a wrong phone (e.g. `0123`) to see the message → choose **Dhaka / Dhaka** (৳70), then another district (৳130) → **Continue** → try bKash without a TrxID → **Place order** → the confirmation page → **Track your order**. Log in again later: the address is filled in already.
4. **Will it fit?**: open a sofa → **Specifications** → type a width/depth smaller than the sofa ("Too big"), then bigger ("Fits"). Switch to **feet**. Open another product: your space is remembered.
5. **Compare**: in the Shop, tap the ⫼ button on 3 products (a 4th shows a polite message) → **Compare (3)** in the bottom tray. On a phone, scroll the table sideways.
6. **Shop filters**: on a phone, tap **Filters** → choose a category, In stock, 3D/AR → **Show N products**. Copy the URL and open it in another tab: the same filters.
7. **Product page**: the **Share** button (on a phone it opens the share sheet; on a computer it copies the link), the Delivery & payment box, and the sticky Add to cart bar on phones.
8. **Seller dashboard**: log in as the seller → `/seller`. Search an order number → **Confirm** → **Mark shipped** → **Mark delivered** (only valid next steps are shown). On another order: **Details → Cancel order… → Yes, cancel** (the stock goes back). In **Products**, try **Low stock**.

## Useful commands

```
npm run dev                       # API on 5000 + website on 5173
npm test                          # all API + browser tests (start npm run dev first)
npm run sizes --prefix server     # fill missing product sizes
npm run seed:clean                # remove the demo customer's test orders
node tools/v2-shots.mjs screenshots/v2 / /shop     # screenshots at 375 px and 1440 px
```
