# ShopKart

ShopKart is a MERN e-commerce application with a React/Vite/Tailwind frontend, an Express API, and MongoDB persistence.

## Run locally

Install dependencies in both application folders, configure local environment files from the corresponding `.env.example` files, then start the backend and frontend in separate terminals:

```powershell
cd backend
npm install
npm start
```

```powershell
cd frontend
npm install
npm run dev
```

The frontend defaults to `http://localhost:3000/api`; set `VITE_API_BASE_URL` when the backend uses another URL. Keep credentials in the backend environment only.

### Installable app and offline behavior

Production builds include the ShopKart web app manifest, app icon, service worker, and a static offline page. Service-worker registration is limited to production builds and requires HTTPS (or localhost). The worker caches only same-origin built frontend assets and the offline/icon files; it bypasses all `/api` requests and does not cache account, seller, admin, cart, checkout, or payment data. Browsing, cart changes, and checkout still require a network connection. No push-notification keys or new environment variables are required; web push is not configured.

## Authentication and role assignment

Email/password authentication remains on the existing backend. Email/password registration creates customer accounts only; login continues to use the database user and existing JWT HttpOnly-cookie session.

Google sign-in uses **Firebase Authentication** in the React frontend. Enable the Google provider in Firebase Console and authorize each frontend host under Firebase Authentication's authorized domains. Set the public Firebase web-app configuration in `frontend/.env` using `frontend/.env.example`. The frontend uses redirect sign-in on Android/mobile browsers and popup sign-in on desktop, then sends the Firebase ID token to `POST /api/auth/firebase/google`.

The backend verifies ID tokens with Firebase Admin SDK, configured with backend-only `FIREBASE_PROJECT_ID` and Application Default Credentials (ADC). Verification checks token revocation. Never put a Firebase service-account key in frontend code or commit it; use workload identity/ADC in deployed environments and configure local ADC outside the repository. The frontend Firebase web-app values are public client configuration, not service-account credentials.

After Firebase verification, the backend requires a verified email and a Google sign-in provider, then issues the existing JWT in an HttpOnly cookie. The cookie, CORS allowlist, CSRF/origin validation, and database-derived role authorization remain the application session and authorization mechanism; Firebase does not replace them. The Firebase Google provider identity is stored in the existing `User.googleId` field, preserving the existing user model and linked Google account records.

`ADMIN_EMAIL` is backend-only. Only a verified Firebase Google identity whose normalized email matches this configured value can receive the admin role; client-supplied roles are ignored. New Google users default to customer; existing roles remain unchanged except that the verified configured admin identity is granted admin. Seller permissions continue to require admin approval. Google sign-in does not automatically link an existing password account: the user must authenticate first and then submit a same-email verified Firebase identity to authenticated `POST /api/auth/firebase/google/link`.

Configure `FIREBASE_PROJECT_ID` in `backend/.env`, the public Firebase web-app settings in `frontend/.env`, and backend ADC credentials independently. The frontend and backend project IDs must refer to the same Firebase project. The backend `.env` remains local; its payment merchant settings are not repeated in this documentation.

Seller registration is an authenticated customer application (`POST /api/auth/seller-application`). Applicants remain customers with no seller permissions until an admin approves them through `GET /api/admin/seller-applications` and `PATCH /api/admin/seller-applications/:userId` with `{ "status": "approved" }`. Rejection leaves the account a customer. Admin and seller APIs continue to enforce the database role resolved by authentication middleware; request-body role values are not trusted.

Use the placeholders in `backend/.env.example` and `frontend/.env.example` to configure the local environment. Never place `ADMIN_EMAIL` or backend credentials in frontend configuration.

## Checkout and manual UPI verification

Checkout offers **Cash on Delivery (COD)** and **manual UPI QR payment**. The supplied QR is served as `frontend/public/images/shopkart-upi-qr.jpeg`; it does not encode an order amount, so the customer must enter the exact server-calculated total in their UPI app. The local backend `.env` contains the merchant VPA/name and QR path; configure the corresponding placeholders in `backend/.env.example` for another environment. Keep merchant configuration on the backend, and do not commit local `.env` files.

The backend calculates prices from MongoDB, stores an idempotent order request, and keeps a UPI order in `awaiting_payment`. Customers submit a UTR and reported amount against their own order. The server requires the amount to match the total to the paise, stores a normalized globally unique UTR, and leaves the order unconfirmed while the payment is `verification_pending`. A rejected attempt remains in history and the customer may submit a different UTR before the order's 24-hour payment window expires. A submitted UTR, screenshot, or customer-entered amount is never treated as proof of payment.

Only an admin can approve or reject a pending attempt. The admin review screen requires an explicit confirmation that the UTR and amount were checked against actual merchant bank/UPI records. Payment and order status changes plus the audit entry run in one MongoDB transaction. Sellers cannot see or fulfill UPI orders before verification. COD behavior and the existing JWT HttpOnly-cookie session, CORS allowlist, CSRF/origin checks, and database role authorization are preserved.

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `POST /api/orders` | Authenticated customer | Create a server-priced COD order |
| `GET /api/orders/upi/config` | Authenticated customer | Load merchant display details and QR path |
| `POST /api/orders/upi/order` | Authenticated customer | Create/retry a UPI order; requires an `Idempotency-Key` header |
| `POST /api/orders/:id/upi/payment` | Owning customer | Submit a UTR and amount for manual verification |
| `GET /api/orders/:id/upi/payments` | Owning customer | View safe payment-attempt history and rejection reason |
| `GET /api/admin/payments/stats` and `GET /api/admin/payments` | Admin | Review payment queue, filters, and summary |
| `GET /api/admin/payments/:paymentId` | Admin | View payment details and audit history |
| `PATCH /api/admin/payments/:paymentId/verify` | Admin | Verify against merchant records and confirm the order |
| `PATCH /api/admin/payments/:paymentId/reject` | Admin | Reject with a customer-visible reason |

UPI order/payment submissions, verification, and rejection rely on MongoDB transactions. Use a transaction-capable replica set (MongoDB Atlas supports this); a standalone MongoDB instance cannot complete those workflows. No payment provider callback, bank reconciliation, automated UPI confirmation, or screenshot upload is implemented. Historical gateway-specific fields remain in the order schema only for old records; no active gateway checkout routes, credentials, or backend package remain.

## Smart search and recommendations

The customer catalog reads real active products from MongoDB. Search is a debounced, case-insensitive partial match against product name, description, brand, specifications, and category. The autocomplete dropdown reuses the paginated catalog endpoint; no second search API or product model is introduced.

`GET /api/products/all` accepts:

| Parameter | Behavior |
| --- | --- |
| `search` | Optional text, up to 100 characters; treated as a literal, not a regular-expression expression |
| `category` | Exact category match |
| `minPrice`, `maxPrice` | Inclusive non-negative bounds |
| `minRating`, `maxRating` | Inclusive average-rating bounds from 0 to 5 |
| `inStock` | `true` for positive stock; `false` for zero stock |
| `sort` | `newest`, `price-asc`, `price-desc`, `rating`, or `popular` |
| `page`, `limit` | Positive integers; defaults are page 1 and 24 products; limit is capped at 100 |

Filters compose with search, sorting, and pagination. The response includes the filtered product count and pagination metadata. Popularity uses qualifying stored order quantities and clearly falls back to newest matches if no qualifying sales exist.

`GET /api/products/categories` lists active catalog categories. `GET /api/products/related/:id` ranks up to eight similar, active, in-stock products using shared category and product text attributes, excluding the viewed product. The homepage recommendation section uses the live catalog's popularity ranking and limits results to in-stock products.

`GET /api/products/recently-viewed?ids=<comma-separated-ids>` returns at most eight currently active products in the supplied order. The browser stores only product IDs locally and always reloads current public product details from the API.

The catalog's rating filter and `rating` sort use published customer-review aggregates. Products without published reviews have a zero rating and are shown as unrated. Popularity excludes unpaid online orders and cancelled order lines.

## Seller and admin analytics

The existing `GET /api/seller/copilot` endpoint accepts optional `from` and `to` dates in `YYYY-MM-DD` format (inclusive UTC dates, maximum 366 days). Its range report and CSV export use only the authenticated seller's order lines; cancelled lines and unpaid/failed online orders are excluded. COD placed order value is not payment settlement or profit. The route remains restricted to approved sellers.

The admin-only `GET /api/admin/stats` endpoint accepts the same date range and provides platform daily order-line totals plus active inventory and low-stock counts. `stats.totalOrders` counts all order records across all time; `stats.eligibleOrders` counts eligible orders within the selected report range. Admin dashboard exports contain aggregate daily totals only, not customer information. Revenue/value metrics are based on real order records and are not represented as profit or payment settlement.

## Product reviews and ratings

Customers can submit one review per product after an order item is marked `delivered`. Review ownership is derived from the authenticated HTTP-only JWT session. Customers can edit or delete only their own reviews; admins can hide and republish reviews through the admin moderation page. Only published reviews appear publicly and contribute to `averageRating` and `numReviews`.

Review writes and product aggregate changes run in a MongoDB transaction. The backend creates the review collection indexes on startup, including the unique `{ product, customer }` index that prevents duplicate reviews at the database level. This requires MongoDB transaction support (MongoDB Atlas replica sets support transactions) and permission to create indexes.

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `GET /api/products/:id/reviews?page=1&limit=10` | Public; optional session | Paginated published reviews and rating summary; includes the caller's own review when signed in |
| `POST /api/products/:id/reviews` | Authenticated customer | Create a review after a delivered purchase |
| `PUT /api/reviews/:reviewId` | Authenticated owner | Edit own review |
| `DELETE /api/reviews/:reviewId` | Authenticated owner | Delete own review |
| `GET /api/admin/reviews?page=1&limit=20&status=published` | Admin | Paginated moderation queue |
| `PATCH /api/admin/reviews/:reviewId` | Admin | Hide or republish a review with an audit reason |

Review submissions accept an integer `rating` from 1 to 5, an optional title, and a comment. A review is eligible only when the authenticated customer has an order line for the product with `orderStatus: "delivered"`; unpaid, cancelled, and failed orders do not qualify.

### Implementation files

- `backend/controllers/productController.js` — validated catalog search, filters, sorting, bounded pagination, and related-product ranking.
- `backend/models/Review.js`, `backend/controllers/reviewsController.js`, and `backend/routes/reviewRoutes.js` — review persistence, purchase eligibility, ownership, moderation, and transactional rating aggregates.
- `backend/config/db.js` — ensures review indexes are present after connecting to MongoDB.
- `backend/tests/reviewsController.test.js` and `backend/tests/securityAccess.test.js` — review validation, eligibility, ownership, aggregates, moderation, and access-control coverage.
- `backend/tests/productController.test.js` — catalog filter/sort/pagination and recommendation regression tests.
- `frontend/src/components/ProductCard.jsx` — shared product cards and loading skeleton.
- `frontend/src/components/ProductReviews.jsx` — responsive review list, form, own-review actions, and guest sign-in prompt.
- `frontend/src/pages/admin/Reviews.jsx` — admin review moderation and audit history.
- `frontend/src/components/ProductSearchBox.jsx` — debounced autocomplete, clear action, and suggestion states.
- `frontend/src/pages/customer/Products.jsx` — catalog filters, sorting, pagination, and responsive search results.
- `frontend/src/pages/customer/Home.jsx` — live catalog-based homepage recommendations and manual featured-product slider.
- `frontend/src/pages/customer/ProductDetails.jsx` — related-product presentation.
- `frontend/src/components/RecentlyViewedProducts.jsx` and `frontend/src/utils/recentlyViewed.js` — local ID history rendered from active API products.
- `frontend/src/components/SalesChart.jsx` — responsive SVG daily sales visualization.
- `frontend/public/manifest.webmanifest`, `frontend/public/sw.js`, and `frontend/public/offline.html` — PWA shell, safe asset caching, and offline fallback.
- `backend/utils/dateRange.js` — validated inclusive UTC report date ranges.
- `PROJECT_PROGRESS.md` — implementation and verification record.

### Review feature files

- **Created:** `backend/models/Review.js`, `backend/controllers/reviewsController.js`, `backend/routes/reviewRoutes.js`, `backend/tests/reviewsController.test.js`, `frontend/src/components/ProductReviews.jsx`, and `frontend/src/pages/admin/Reviews.jsx`.
- **Updated:** `backend/config/db.js`, `backend/controllers/productController.js`, `backend/models/Product.js`, `backend/routes/adminRoutes.js`, `backend/routes/productRoutes.js`, `backend/server.js`, `backend/tests/productController.test.js`, `backend/tests/securityAccess.test.js`, `frontend/src/App.jsx`, `frontend/src/components/ProductCard.jsx`, `frontend/src/layouts/AdminLayout.jsx`, `frontend/src/pages/customer/ProductDetails.jsx`, and `frontend/src/pages/customer/Products.jsx`.

## Verification

### Firebase authentication migration

| Check | Result | Evidence and limits |
| --- | --- | --- |
| Backend test suite | **PASS** | `backend`: `npm.cmd test` — 92 passed, 0 failed. Firebase token claims and Admin SDK calls are mocked; this does not authenticate with a live Firebase project. |
| Firebase Admin token verification | **PASS in focused tests** | Tests verify configured project selection, ADC credential use, revocation checking, missing/mismatched project errors, invalid/expired token handling, verified Google-provider claims, account linking, and role assignment. |
| Email/password authentication and JWT session | **PASS in backend tests** | Existing password login, customer-only registration, HttpOnly cookie creation, database-backed roles, and logout behavior remain covered. A successful browser login was not attempted. |
| Frontend ESLint | **PASS** | `frontend`: `npm.cmd run lint` — exit 0. |
| Frontend production build | **PASS with warning** | `frontend`: `npm.cmd run build` — exit 0; Vite reports a non-blocking 705.96 KB minified JavaScript chunk. |
| Firebase button at narrow mobile width | **Layout only** | Playwright Chromium 161 with Android 14 / Pixel 7 user-agent and touch emulation at 320x780 rendered the button at 238x40px with no horizontal overflow. It was disabled because Firebase frontend configuration is absent; this does not verify Google sign-in. |
| Firebase Google sign-in in Android Chrome | **NOT VERIFIED** | Firebase project/web configuration, provider-console setup, and backend ADC are unavailable in this workspace; no real Firebase ID token or redirect return was tested. The UI check used Chromium emulation, not Chrome on a physical Android device. |
| Dependency audit | **Findings remain** | `npm audit --omit=dev` reported critical advisories in the backend MongoDB/Mongoose dependency chain and frontend Vite, plus a moderate backend `semver` advisory. These were not changed as part of the authentication migration. |

### Historical mobile browser verification — GIS only

The earlier mobile browser run used headless Chrome 159 with Android 14 / Pixel 7 emulation at 390x844, 360x800, and 320x780 CSS pixels. Those results predate the Firebase migration and are **not Firebase verification**.

| Check | Historical result | Evidence and limits |
| --- | --- | --- |
| GIS Android Chrome sign-in initiation | **Popup opened; identity flow incomplete** | GIS and the old backend config endpoint returned HTTP 200; the button rendered and a click opened Google's sign-in popup. No credentials were entered and no ID token was returned. |
| Guest mobile browsing and shopping gates | **Verified in emulation** | Homepage, catalog, product navigation, mobile menu, and guest cart/Add to Cart/Wishlist login gates worked without horizontal overflow. No shopping writes were made. |
| Email/password login | **Invalid-credentials path only** | A deliberate invalid login returned HTTP 401; no successful login was attempted. |
| Customer profile and signed-in navbar | **Mocked UI only** | Synthetic customer API responses rendered the profile and navigation. No real customer session or profile mutation was used. |
| Firebase sign-in, successful password login, authenticated shopping, profile persistence, seller/admin journeys | **Not verified** | No Firebase account/config or test credentials were available; a physical Android handset was not tested. |

### Manual UPI payment migration

| Check | Result | Evidence and limits |
| --- | --- | --- |
| Backend automated tests | **PASS** | `backend`: `npm.cmd test` — 108 passed, 0 failed. Controller tests mock MongoDB operations and do not prove live transaction behavior. |
| Frontend ESLint | **PASS** | `frontend`: `npm.cmd run lint` — exit 0. |
| Frontend production build | **PASS with warning** | `frontend`: `npm.cmd run build` — exit 0; Vite reports a non-blocking 728.63 KB minified JavaScript chunk. |
| Local UPI configuration and QR asset | **PASS** | Backend configuration validated without outputting merchant values; supplied QR is present in `frontend/public/images` and the production build output. |
| Actual UPI transfer, admin bank-record verification, or replica-set transaction | **NOT VERIFIED** | No real customer/admin session, transaction-capable MongoDB run, UPI transfer, or merchant-bank check was performed. |
| UPI customer/admin browser flow and mobile layout | **NOT VERIFIED** | The earlier 320-pixel attempt stayed at session checking while the API was unavailable. The backend now starts and public catalog routes load, but no authenticated UPI order/payment flow was exercised. No physical Android Chrome test was performed. Historical mobile GIS checks above are not evidence for UPI. |

### Current local startup and mobile-width smoke check (2026-12-20)

| Check | Result | Evidence and limits |
| --- | --- | --- |
| MongoDB connection and startup index initialization | **PASS** | Backend `config/db` connected and completed Review, Payment, and Order index initialization. The corrected Payment order-index declaration no longer blocks startup. No application documents were written. |
| Backend startup | **PASS** | `npm.cmd start` reported that the server is listening on port 3000. |
| Reported API requests | **PASS** | `/api/health`, `/api/products/categories`, and both homepage catalog queries returned HTTP 200. `/api/auth/me` returned HTTP 401 without a session cookie, as expected. |
| Homepage, catalog, product details and mobile navigation | **PASS in integrated Chromium smoke check** | Loaded at `http://localhost:5173` with live catalog data; opened the mobile menu, catalog and product details at 390px viewport width. This is not a physical Android Chrome test. |
| Guest shopping/account protection | **PASS in browser smoke check** | Add to Cart opened the sign-in-required dialog without submitting a cart write; direct `/profile` navigation redirected to `/login`. |
| Login form and Google button at narrow width | **PARTIAL** | At 320px, email/password fields rendered and the Google button measured 223x40px with no horizontal overflow. It was disabled because frontend Firebase configuration is absent. No credentials were submitted. |
| Physical Android Chrome, successful email/password or Firebase login, signed-in profile/navbar | **NOT VERIFIED** | No physical handset, configured Firebase frontend, or test-account credentials were available. |
| Frontend ESLint and production build | **PASS** | `npm.cmd run lint` exited 0; `npm.cmd run build` exited 0. Vite emitted the existing non-blocking 728.63 KB chunk-size warning. |

The configured exact-origin CORS allowlist accepts the app at `localhost:5173`; a second dev server that selected port 5174 was correctly rejected by CORS. Use the existing configured frontend origin rather than broadening the allowlist. No deployment, commit, push, or application-document writes were performed. Startup index initialization did update/verify database index metadata. Firebase service-account credentials were not read or modified. The backend was left running on port 3000 after the checks.

Review controller tests mock database operations; no customer review/order records were created for testing. Review mutations and transaction behavior have not been tested against live Atlas data. A standalone MongoDB deployment without transaction support cannot process review writes. Browser smoke testing did not verify real customer login, admin moderation, wishlist persistence, or authenticated cart actions.
# ShopKart

## Guest browsing and protected actions

The storefront is public. Visitors can browse active MongoDB-backed products, search the catalog, filter and sort listings, open product pages, and read published reviews without an account.

Cart, wishlist, Buy Now, checkout, order, and account actions require an authenticated customer. Guest attempts open a sign-in modal with Google and email/password paths. The original catalog or product location is carried through login and restored after a successful customer sign-in. Backend cart-adjacent APIs remain protected by JWT HttpOnly-cookie middleware and role authorization.

Public routes: `/`, `/products`, and `/products/:id`. Customer routes: `/cart`, `/checkout`, `/wishlist`, `/orders`, and `/profile`. Seller and admin routes remain role-protected.
