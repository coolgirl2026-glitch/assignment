# StayFinder: Architecture & Plan (Phase 1)

> *Find a place that feels like home.*

StayFinder is a PG (Paying Guest) discovery platform for Chennai. People can search, filter, compare and shortlist PGs, and admins manage the listings.

---

## 1. How the pieces talk to each other

```
┌──────────────────────┐   HTTP + JSON (Axios)   ┌──────────────────────┐   Mongoose   ┌──────────────────┐
│  React app (client)  │ ──────────────────────▶ │ Express API (server) │ ───────────▶ │  MongoDB Atlas   │
│  Vite · Tailwind     │ ◀────────────────────── │  Node.js             │ ◀─────────── │  (cloud DB)      │
│  runs in the browser │   JSON response         │  routes→controllers  │   documents  │                  │
└──────────────────────┘                         └──────────────────────┘              └──────────────────┘
        :5173                                            :5000
```

**Example: a user filters by "Velachery, under ₹8,000"**

1. React builds the URL `GET /api/pgs?locality=Velachery&maxRent=8000&page=1` and sends it with Axios.
2. Express matches the URL to a **route**, which runs any **middleware** (validation, and auth if needed) and then calls a **controller**.
3. The controller turns the query string into a MongoDB filter, `{ locality: "Velachery", monthlyRent: { $lte: 8000 } }`, and asks the **Mongoose model** for the results.
4. MongoDB returns the matching documents. Express sends back JSON, `{ success, data, pagination }`.
5. React saves the data in state and re-renders the cards. While it waits it shows a loading state, and it shows an empty or error state when needed.

**Why each technology?**

| Tech | Why it's used |
|---|---|
| React | Builds the UI from reusable components, and the screen updates automatically when state changes. |
| Vite | Fast dev server and build tool, much faster than the old Create React App. |
| Tailwind CSS | Utility classes keep spacing and colours consistent without writing lots of custom CSS. |
| React Router | Maps URLs such as `/pgs/:id` to pages without full page reloads (a single-page app). |
| Axios | HTTP client. One shared instance sets the base URL (`/api`) and handles errors in one place. The auth cookie is sent by the browser automatically. |
| Lucide React | A clean, consistent icon set. |
| Express | A small, popular Node.js framework for building REST APIs. |
| MongoDB + Mongoose | Stores data as JSON-like documents. Mongoose adds schemas, validation and relationships. |
| JWT | A signed "ticket" proving who you are. The server doesn't need to keep session state. |
| bcrypt | Stores passwords as one-way hashes, so even the database never holds the real password. |
| dotenv | Loads secrets from a `.env` file, so they never appear in code or on GitHub. |

---

## 2. Folder structure

```
stayfinder/
├── README.md
├── .gitignore
├── docs/
│   └── ARCHITECTURE.md        ← this file
│
├── server/                     ← Express + MongoDB API
│   ├── .env.example            ← template; copy to .env (git-ignored)
│   ├── package.json
│   ├── scripts/
│   │   ├── seed.js             ← inserts 20 DEMO listings
│   │   ├── createAdmin.js      ← creates the first admin from .env values
│   │   ├── importListings.js   ← imports real, permitted listings from JSON later
│   │   └── data/
│   │       └── demoListings.js
│   ├── tests/                  ← Jest + Supertest API tests
│   └── src/
│       ├── server.js           ← starts the HTTP server after the DB connects
│       ├── app.js              ← builds the Express app (middleware + routes); exported for tests
│       ├── config/
│       │   ├── db.js           ← mongoose.connect()
│       │   └── env.js          ← reads and checks required env variables
│       ├── models/             ← PG.js, User.js, Favourite.js
│       ├── controllers/        ← the logic of each endpoint
│       ├── routes/             ← URL → middleware → controller
│       ├── middleware/         ← auth, roles, validation, errors, 404
│       ├── validators/         ← express-validator rule sets
│       └── utils/              ← ApiError, response helper, buildPgQuery, constants
│
└── client/                     ← React + Vite frontend
    ├── .env.example
    ├── index.html
    └── src/
        ├── main.jsx / App.jsx  ← app entry + route table
        ├── services/           ← api.js (Axios instance), pgService, authService, …
        ├── context/            ← AuthContext, FavouritesContext, CompareContext
        ├── hooks/              ← useDebounce, usePgs, …
        ├── components/
        │   ├── layout/         ← Navbar, Footer, Layout
        │   ├── common/         ← Button, Badge, Spinner, EmptyState, ErrorState, Pagination
        │   ├── pg/             ← PgCard, FilterSidebar, SearchBar, Gallery, CompareBar
        │   └── admin/          ← StatCard, PgForm, PgTable
        ├── pages/              ← Home, Listings, PgDetails, Compare, Favourites, Login, Register, NotFound
        │   └── admin/          ← AdminDashboard, AdminPgForm
        └── utils/              ← formatCurrency, formatDate, constants
```

**Why split routes, controllers and models?** Each file has one job. *Routes* say which URL goes where. *Controllers* hold the logic. *Models* define the data. If something breaks, you know which file to open. It's also an easy pattern to explain in an interview.

---

## 3. Database design

There are three collections. `Favourite` links a `User` to a `PG` using references (ObjectIds), much like a join table in SQL.

```
User 1 ──── * Favourite * ──── 1 PG
```

### 3.1 PG (`pgs` collection)

| Field | Type | Rules / notes |
|---|---|---|
| `name` | String | required, trimmed, 3–100 chars |
| `description` | String | required, max 2,000 chars |
| `locality` | String | required. Chennai area, e.g. "Velachery" (from a known list) |
| `address` | String | required |
| `city` | String | default `"Chennai"` *(extra field: makes expanding to other cities easy later)* |
| `monthlyRent` | Number | required, min 1,000, max 100,000 (₹) |
| `deposit` | Number | required, min 0 |
| `sharingType` | String | enum: `single`, `double`, `triple`, `quad` |
| `genderPreference` | String | enum: `male`, `female`, `any` |
| `facilities` | [String] | each value from a fixed list: `wifi`, `ac`, `laundry`, `parking`, `power-backup`, `housekeeping`, `cctv`, `gym`, `hot-water`, `attached-bathroom`, `study-table`, `tv`, `refrigerator` |
| `foodAvailability` | Boolean | default `false` |
| `images` | [String] | `https://` image URLs only, max 10 (no upload service in v1) |
| `availability` | Boolean | default `true` (rooms available or not) |
| `verificationStatus` | String | enum: `unverified`, `pending`, `verified`, `rejected`; default `unverified` |
| `source` | String | enum: `demo`, `owner-submitted`, `admin-entered`, `imported`; says where the data came from. **Immutable**: it can never change after creation |
| `lastVerifiedAt` | Date | set automatically when an admin marks a listing `verified` |
| `lastUpdatedAt` | Date | **listing freshness**: set automatically when the listing's *details* change (rent, availability, facilities…). Admin-only status changes don't count. Different from `updatedAt`, which changes on any write |
| `houseRules` | [String] | e.g. "Gate closes at 10:30 PM" |
| `contact` | `{ name, phone, email }` | *(extra)* `select: false`: hidden from every query unless code explicitly asks for it. Phone/email format validated |
| `showContact` | Boolean | *(extra)* default `false`, the owner/admin permission flag |
| `createdAt`, `updatedAt` | Date | added automatically by `{ timestamps: true }` |

**Computed fields (virtuals) in every JSON response:** `isDemo`, `isVerified` (true only when status is `verified` **and** the listing is not a demo; this is the only field the UI uses for the "Verified" badge) and `freshness: { status: fresh | ageing | stale, daysSinceUpdate }` (≤30 days fresh, ≤90 days ageing).

**Demo listings can never appear as verified. The guarantee is layered and covered by tests:**
1. The `pre('validate')` hook rejects `source: "demo"` + `verified` on `create()`, `save()` and `insertMany()`.
2. A query hook rejects the same thing on `findOneAndUpdate`, `updateOne` and `updateMany`.
3. `source` is immutable, so a demo listing can't be relabelled as real and then verified.
4. `isVerified` is computed as `false` for demo listings, even if the stored data were somehow wrong.
5. The UI shows a "Demo listing" badge from `isDemo`.

**"Contact details only when permitted":** the API leaves out `contact` unless `showContact` is `true` **and** the request comes from a logged-in user. Admins always see it. This is decided on the server, so it can't be bypassed through the frontend. Demo listings have no contact details.

**Indexes** (they make searches fast; without them MongoDB scans every document):

| Index | Used for |
|---|---|
| Text index on `name`, `locality`, `description`, `address` | keyword search (`?q=near metro`) |
| `{ locality: 1, monthlyRent: 1 }` | "PGs in Adyar under ₹9k", the most common filter combination |
| `{ monthlyRent: 1 }` | sorting by rent |
| `{ sharingType: 1 }`, `{ facilities: 1 }` | filters |
| `{ availability: 1, verificationStatus: 1 }` | admin stats and the "available only" filter |

**All database writes are validated:** `mongoose.set('runValidators', true)` makes update queries run the schema validators (by default Mongoose only validates on `save()`), and `strictQuery` drops filters on unknown fields.

### 3.2 User (`users` collection)

| Field | Type | Rules |
|---|---|---|
| `name` | String | required, 2–50 chars |
| `email` | String | required, **unique**, lowercase, valid email format |
| `password` | String | required, min 8 chars, **stored as a bcrypt hash**, `select: false` so queries never return it by default |
| `role` | String | enum `user` / `admin`, default `user` |
| timestamps | | |

Security decisions:

- `POST /api/auth/register` **ignores any `role` sent by the client**, so every new account is a `user`. Admins are only created by `scripts/createAdmin.js`, which reads its values from `.env`.
- A `pre('save')` hook hashes the password. A `comparePassword()` method checks it at login.

### 3.3 Favourite (`favourites` collection)

| Field | Type | Rules |
|---|---|---|
| `user` | ObjectId → `User` | required |
| `pg` | ObjectId → `PG` | required |
| timestamps | | |

- **Unique compound index `{ user: 1, pg: 1 }`**: the same PG can't be saved twice by one user. The database enforces this, not just the UI.
- `GET /api/favourites` uses `.populate('pg')` to return the full PG data.
- Deleting a PG also deletes its favourites, so nothing is left pointing at a missing PG.

**Guest-friendly favourites:** guests' favourites are saved in the browser (`localStorage`). After login or registration, the client sends them to `POST /api/favourites` (duplicates are ignored), then clears the local copy. From then on MongoDB is the single source of truth. The same `FavouritesContext` handles both cases, so pages don't need to know whether the user is logged in.

**Compare list:** comparing is a temporary browsing action, so it is stored only on the client (context + `localStorage`, max 3 items). The Compare page fetches the selected PGs with `GET /api/pgs?ids=a,b,c`.

---

## 4. API endpoints

Base URL: `http://localhost:5000/api`. Every response has the same shape:

```json
// success
{ "success": true, "data": { ... }, "pagination": { "page": 1, "limit": 12, "total": 20, "totalPages": 2 } }
// error
{ "success": false, "message": "PG not found", "errors": [ { "field": "monthlyRent", "message": "..." } ] }
```

Access levels: 🌐 Public · 🔐 Logged-in user · 🛡️ Admin only. Admin routes are checked **on the server** by the `protect` → `authorize('admin')` middleware chain.

### Auth
| Method | Endpoint | Access | Purpose | Success | Errors |
|---|---|---|---|---|---|
| POST | `/auth/register` | 🌐 | Create a **user** account (a `role` field, or any other unknown field, is rejected with 400), set the auth cookie | 201 | 400 validation, 409 email exists |
| POST | `/auth/login` | 🌐 | Check credentials, set the auth cookie | 200 | 400, 401 wrong credentials, 429 too many attempts |
| POST | `/auth/logout` | 🌐 | *(extra)* Clear the auth cookie | 200 | — |
| GET | `/auth/me` | 🔐 | Get the current user from the cookie | 200 | 401 |

The JWT is **never** included in a response body. It travels only inside the httpOnly cookie (see §5a).

### PGs
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/pgs` | 🌐 | Paginated list with filters (see below) |
| GET | `/pgs/search` | 🌐 | Keyword search (`q`) + the same filters, sorted by relevance |
| GET | `/pgs/:id` | 🌐 | One PG (contact shown only if permitted). 400 for a bad id, 404 if missing |
| POST | `/pgs` | 🛡️ | Create a PG → 201 |
| PUT | `/pgs/:id` | 🛡️ | Update a PG → 200 / 404 |
| DELETE | `/pgs/:id` | 🛡️ | Delete a PG and its favourites → 200 / 404 |

**Query parameters for `/pgs` and `/pgs/search`** (all optional, all work together):

| Param | Example | Effect |
|---|---|---|
| `q` | `q=metro` | keyword (text index) |
| `locality` | `locality=Adyar,Velachery` | one or more localities |
| `minRent` / `maxRent` | `minRent=5000&maxRent=9000` | rent range |
| `sharingType` | `sharingType=double,triple` | one or more |
| `facilities` | `facilities=wifi,ac` | must have **all** of them (`$all`) |
| `gender` | `gender=female` | gender preference |
| `food` | `food=true` | food included |
| `available` | `available=true` | only available listings |
| `ids` | `ids=a,b,c` | fetch specific PGs (used by Compare, max 3) |
| `sort` | `rent_asc`, `rent_desc`, `newest` | sorting |
| `page`, `limit` | `page=2&limit=12` | pagination (limit capped at 50) |

Both endpoints use the same `buildPgQuery()` helper, so the filtering logic is written once.
**Route order matters:** `/pgs/search` is registered **before** `/pgs/:id`. Otherwise Express would treat "search" as an `:id`.

### Favourites (all 🔐, always limited to the logged-in user)
| Method | Endpoint | Purpose | Codes |
|---|---|---|---|
| GET | `/favourites` | My saved PGs (populated) | 200 |
| POST | `/favourites` | Body `{ pgId }`, save a PG | 201 created / 200 already saved / 404 PG missing |
| DELETE | `/favourites/:id` | Remove by **PG id** (simpler for the UI) | 200 / 404 |

### Admin (all 🛡️)
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/admin/dashboard` | Totals: all, available, unavailable, verified, average rent (one MongoDB aggregation) |
| GET | `/admin/pgs` | All listings with contact details and admin-only filters (e.g. by verification status) |
| PATCH | `/admin/pgs/:id/verification` | Body `{ status }`, set the status; `verified` also sets `lastVerifiedAt`. Rejected for demo listings |
| PATCH | `/admin/pgs/:id/availability` | *(extra)* Body `{ availability }`, a quick toggle from the admin table |

### Utility
| GET | `/health` | 🌐 | Shows the API is running and whether the DB is connected |
|---|---|---|---|

**Status codes used:** 200 OK · 201 Created · 400 Bad Request (validation or bad id) · 401 Unauthorized (no or invalid token) · 403 Forbidden (logged in but not an admin) · 404 Not Found · 409 Conflict (duplicate email) · 429 Too Many Requests (login rate limit) · 500 Server Error (details hidden in production).

---

## 5. Middleware pipeline (server)

```
request → helmet → cors(CLIENT_URL, credentials) → verifyOrigin → requireJson
        → express.json(100kb) → cookieParser → rejectMongoOperators → morgan (dev logs)
        → Cache-Control: no-store → apiLimiter (600 / 15 min / IP)
        → route → [rateLimit] → [protect] → [authorize('admin')] → [validate] → controller
        → notFound (404) → errorHandler (central)
```

## 5a. Authentication: httpOnly cookie + JWT, and CSRF

**How it works**
1. On login/register the server signs a JWT `{ sub: userId, role }` with `JWT_SECRET` (7-day expiry).
2. It sends it as a cookie: `Set-Cookie: sf_token=…; HttpOnly; SameSite=Lax; Secure (production); Path=/; Max-Age=7d`.
3. The browser stores it and attaches it to every later request to our API automatically. React never touches the token.
4. The `protect` middleware reads `req.cookies.sf_token`, verifies the signature, **re-loads the user from MongoDB** (so a deleted user or changed role takes effect immediately), and sets `req.user`.
5. Logout clears the cookie.

**Why httpOnly is safer than localStorage:** JavaScript can't read an httpOnly cookie. If an attacker ever injected a script into the page (XSS), it couldn't steal the token. With localStorage, it could.

**The new risk: CSRF.** Because the browser sends the cookie *automatically*, a malicious site could try to make your browser send `DELETE /api/pgs/123`, and the cookie would ride along. We block this in layers:

| Layer | What it stops |
|---|---|
| `SameSite=Lax` cookie | The browser does not attach the cookie to cross-site POST/PUT/PATCH/DELETE requests at all |
| `verifyOrigin` middleware | State-changing requests whose `Origin`/`Referer` is not our frontend → 403. Browsers always send `Origin` on these and scripts can't fake it |
| `requireJson` middleware | Bodies must be `application/json`. A plain HTML `<form>` on another site can't send JSON without a CORS preflight, which our CORS policy denies (→ 415) |
| Strict CORS | Only `CLIENT_URL` may make credentialed requests and read responses |
| GET is read-only | No GET endpoint changes data, so GETs are safe to allow |

**Same-site deployment (required for `SameSite=Lax`):** the frontend calls `/api/...` on **its own origin**.
- In development, Vite's dev server proxies `/api` → `http://localhost:5000`.
- In production, a Vercel rewrite proxies `/api/*` → the Render API. Step-by-step guide: [DEPLOYMENT.md](DEPLOYMENT.md). Full threat list: [SECURITY.md](SECURITY.md).

The cookie is then a normal first-party cookie, so there are no third-party cookie problems and no `SameSite=None` is needed.

**Admins can only be created by `npm run create-admin`**, which reads `ADMIN_*` from `server/.env` and requires a strong password (12+ chars, upper, lower, digit, symbol). It is idempotent and refuses to promote an existing user unless you pass `--promote`. `POST /auth/register` never reads `role`.

- **Express 5** automatically forwards errors thrown in `async` route handlers to `errorHandler`, so we need neither `try/catch` in every controller nor an `asyncHandler` wrapper.
- **`errorHandler`** turns Mongoose errors into clean responses: `CastError` → 400 "Invalid id", `ValidationError` → 400 with a message for each field, duplicate key `11000` → 409, JWT errors → 401.
- **Packages beyond the required stack** (small and standard, explained when added): `express-validator` (input validation), `helmet` (security headers), `cors`, `express-rate-limit` (slows down login brute-force), `morgan` (request logs), `nodemon` (dev auto-restart), `jest` + `supertest` (automated tests).
- `cookie-parser` reads the auth cookie.
- **bcrypt note:** we use **`bcryptjs`**. It's the same bcrypt algorithm written in pure JavaScript, so it installs on Windows/Mac/Linux without native build tools, which beginners often get stuck on.

---

## 6. Frontend plan

| Route | Page | Access |
|---|---|---|
| `/` | Home: hero, search (location, budget, sharing), featured PGs, popular localities, why StayFinder | public |
| `/pgs` | Listings: filter sidebar, sort, pagination. Filters are kept **in the URL**, so links can be shared and Back works | public |
| `/pgs/:id` | Details: gallery, all fields, verification info, contact if permitted | public |
| `/compare` | Side-by-side table for up to 3 PGs | public |
| `/favourites` | Shortlist | public (guest = localStorage, user = MongoDB) |
| `/login`, `/register` | Auth forms | public |
| `/admin` | Dashboard stats + listings table (edit, delete, toggles) | admin |
| `/admin/pgs/new`, `/admin/pgs/:id/edit` | Add / edit form | admin |
| `*` | 404 page | — |

**Design tokens (Tailwind theme):**

- Ink / navy `#0F1B2D` for text and headings
- Slate greys for secondary text
- Surface `#F7F8FA` and white for backgrounds
- Accent green `#1F7A5C` (a deep emerald, not neon) for buttons, links and "Verified"
- Amber for "Demo listing" and "Unverified" badges
- Font: Inter
- Cards: `rounded-2xl` with a soft shadow

All demo listings show a clear **"Demo listing"** badge.

The frontend `ProtectedRoute` only improves the user experience: it redirects non-admins away. **The real security is the server returning 401/403.**

---

## 7. Data policy

- The seed script inserts **20 clearly labelled demo listings** across Chennai localities (e.g. Adyar, Velachery, T. Nagar, Anna Nagar, OMR–Sholinganallur, Guindy, Porur, Tambaram, Kodambakkam, Nungambakkam). Their names start with "[Demo]", they have `source: "demo"` and `verificationStatus: "unverified"`, and they have no contact details. They cover a range of rents, sharing types and genders.
- No scraping of Google Maps or third-party sites. No real business names or claims.
- Images: plain `https://` URLs stored in `images[]` (https only, max 10). No upload service in v1. Seed data uses royalty-free stock photos of generic rooms, with the source documented.
- **Importing real data later:** `scripts/importListings.js` reads a JSON file of listings you collected yourself with permission. It runs each one through the same Mongoose validation, sets `source: "imported"` and `verificationStatus: "pending"`, and reports any rows that fail validation.

---

## 8. Development roadmap

| Phase | Deliverables | How we verify it |
|---|---|---|
| **1 · Plan** ✅ | Requirements, architecture, folders, schema, API list, roadmap | You review this doc |
| **2 · Backend** ✅ | Express setup, Atlas connection, 3 models, all controllers/routes/middleware, seed + createAdmin scripts | `npm run dev`, `/api/health`, Postman requests for every endpoint, including error cases |
| **3 · Frontend** ✅ | Vite + Tailwind + Router, layout, Home, Listings (filters/sort/pagination), Details, connected to the API with loading/empty/error states | Browser walkthrough; filters change the network requests and the results |
| **4 · Features** ✅ | Auth pages + AuthContext, favourites (guest + DB sync), Compare, Admin dashboard + CRUD forms | Register → login → favourite → refresh (still there); admin CRUD persists; a normal user gets 403 on admin APIs |
| **5 · Quality & ship** ✅ | Jest/Supertest test suite, Postman collection, security review, bug fixes, deploy (Atlas + Render for the API + Vercel for the client), final README | `npm test` passes; the live URLs work |

At the end of each phase I'll explain what was built, walk through the key code, list the files, give you the run and test steps, and **wait for your go-ahead**.

---

## 9. Interview talking points (to grow each phase)

- **REST:** resources (`/pgs`) and HTTP verbs (GET reads, POST creates, PUT replaces, PATCH changes part, DELETE removes).
- **Stateless auth with JWT:** login → server signs `{ sub, role }` → stores it in an httpOnly cookie → the browser sends the cookie automatically → middleware verifies it on every request.
- **Authentication vs authorization:** *who are you* (401) vs *what may you do* (403).
- **Why indexes matter**, and **why validation happens on the server** even when the frontend validates too.
- **Token storage tradeoff:** `localStorage` is readable by any script (XSS can steal it). An httpOnly cookie can't be read by scripts but is sent automatically, which creates CSRF risk. We chose httpOnly cookies and defend against CSRF with SameSite + Origin checks + JSON-only bodies (§5a).
- **URL as state (Phase 3):** listing filters live in the query string, so searches can be shared and bookmarked, Back/Forward work, and React reads them from `useSearchParams` instead of keeping a second copy in state. An `AbortController` cancels stale requests so a slow old response can't overwrite a newer one.
- **Optimistic UI with rollback (Phase 4):** the favourite heart changes instantly; if the API call fails, it changes back and a toast explains why.
- **Guest → account sync (Phase 4):** guests' favourites live in `localStorage` and are sent to the API on login, then cleared locally.
- **Defence in depth (Phase 5):** one rule enforced in several places, e.g. "demo listings are never verified" is checked by a schema hook, an update hook, the controller and the UI. Breaking one layer doesn't break the guarantee.
- **Fail fast on bad configuration (Phase 5):** the server refuses to start with a placeholder secret or an `http://` frontend URL in production, instead of running insecurely.
- **Test pyramid:** many fast unit/API tests (Jest + Supertest with an in-memory MongoDB, Vitest for frontend logic), plus a Postman collection that exercises the real running API end to end.
