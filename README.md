# SwiftParcel — Courier Booking & Tracking System
**ITUE301 – SET A – Full Stack Practical Examination**

## 1. Project Overview
SwiftParcel is a full-stack courier booking, tracking, and dispatch management system. It replaces manual phone bookings and spreadsheet tracking with:
- Role-based customer, delivery agent, and admin authentication (JWT + bcryptjs).
- Backend-enforced parcel charge calculation and unique tracking ID generation.
- Concurrency-safe atomic parcel status updates for delivery agents.
- In-memory caching (`node-cache`) for high-frequency hub listings.
- Asynchronous in-process background logging/notification using Node.js `EventEmitter`.
- A responsive React + Vite frontend with a lazy-loaded `AgentPanel` chunk.

---

## 2. Technology Stack
- **Frontend:** React 19, Vite 6, React Router DOM 7, Axios, React Context API, `React.lazy` & `Suspense`, CSS
- **Backend:** Node.js, Express.js 5, MongoDB, Mongoose 9, `jsonwebtoken`, `bcryptjs`, `dotenv`, `cors`, `node-cache`, Node.js `events` (`EventEmitter`)
- **Testing & Build:** Node.js `node:test` + `supertest`, Vite production bundler

---

## 3. Folder Structure
```text
c:\itue301-exam-24it060-A\
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── hubController.js
│   │   └── parcelController.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   └── requestLogger.js
│   ├── models/
│   │   ├── Customer.js
│   │   ├── Hub.js
│   │   └── Parcel.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── hubRoutes.js
│   │   └── parcelRoutes.js
│   ├── services/
│   │   ├── cacheService.js
│   │   ├── chargeService.js
│   │   └── eventService.js
│   ├── tests/
│   │   └── api.test.js
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── ParcelCard.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── AgentPanel.jsx
│   │   │   ├── BookParcel.jsx
│   │   │   ├── Login.jsx
│   │   │   └── MyParcels.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
└── README.md
```

---

## 4. Installation Instructions
```bash
# Backend dependencies
cd backend
npm install

# Frontend dependencies
cd ../frontend
npm install
```

---

## 5. MongoDB Configuration
Ensure MongoDB is running locally on `127.0.0.1:27017` (default service `MongoDB` on Windows). The application uses database `swiftparcel` (and `swiftparcel_test` during automated tests).

---

## 6. Environment Setup
Copy `.env.example` to `backend/.env` and set a secure `JWT_SECRET`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
JWT_SECRET=replace_with_a_secure_secret
```
`backend/.env` is excluded via `.gitignore` and never exposed to the React frontend.

---

## 7. Frontend Run Command
```bash
cd frontend
npm run dev
```
Production build:
```bash
cd frontend
npm run build
```

---

## 8. Backend Run Command
```bash
cd backend
npm run dev      # Development with nodemon
# or
npm start        # Production start
```

---

## 9. API Endpoint Table
Base path: `/api/v1`

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register user with `bcryptjs` hashed password & return JWT |
| `POST` | `/api/v1/auth/login` | Public | Verify credentials & return JWT + user role |
| `GET` | `/api/v1/hubs` | Public | List all hubs (cached with `node-cache`, 60s TTL) |
| `POST` | `/api/v1/hubs` | `authGuard` + `admin` | Create a new hub & invalidate hub cache |
| `PATCH` | `/api/v1/hubs/:id` | `authGuard` + `admin` | Update hub & invalidate hub cache |
| `POST` | `/api/v1/parcels` | `authGuard` | Book parcel, compute backend charge, emit `parcelBooked` |
| `GET` | `/api/v1/parcels/my` | `authGuard` | List parcels belonging only to logged-in user |
| `GET` | `/api/v1/parcels/:trackingId` | `authGuard` | Track parcel by ID (owner or agent/admin) |
| `GET` | `/api/v1/parcels` | `authGuard` + `agent`/`admin` | List all parcels for delivery dispatch |
| `PATCH` | `/api/v1/parcels/:id/status` | `authGuard` + `agent`/`admin` | Atomic status update with transition & conflict (`409`) check |

---

## 10. Database Collection Details
Explicit Mongoose collection names are configured so MongoDB creates exact names without pluralization:
- **`Customer`**: `name`, `email` (unique, validated), `password` (bcrypt hash, `select: false`), `phone`, `role` (`customer` | `agent` | `admin`)
- **`Hub`**: `name`, `city`, `pincode` (6-digit regex), `isOperational` (Boolean)
- **`Parcel`**: `trackingId` (unique), `customerId` (ref `Customer`), `originHubId` (ref `Hub`), `destinationCity`, `weightKg` (> 0), `serviceType` (`standard` | `express`), `charge` (>= 0), `status` (`booked` | `in-transit` | `out-for-delivery` | `delivered` | `cancelled`)

---

## 11. Charge Formula
Implemented in `backend/services/chargeService.js`:
- `Base charge = ₹50 + (₹20 × weightKg)`
- If `serviceType === 'express'`, multiply by `1.5`
- Round to nearest rupee (`Math.round`)
- Example (`2 kg express`): `(50 + 20 × 2) × 1.5 = ₹135`
- The backend always computes `charge` and ignores any client-submitted amount.

---

## 12. Authentication Explanation
1. **Password Hashing:** `authController.register` hashes passwords with `bcryptjs` (10 salt rounds) before saving to `Customer`.
2. **JWT Issuance:** `authController.login` verifies the password via `bcrypt.compare` and signs a 1-day JWT containing `{ id, email, name, role }`.
3. **Middleware Enforcement:** `authGuard` extracts `Authorization: Bearer <token>`, verifies it with `JWT_SECRET`, and sets `req.user`. `authorize(...roles)` checks `req.user.role` and returns `403` for unauthorized roles.
4. **Frontend Protection:** `AuthContext` stores session state and `ProtectedRoute` guards `/book-parcel`, `/my-parcels`, and `/agent` (`allowedRoles={['agent']}`).

---

## 13. Caching Explanation & Measurement Table
`GET /api/v1/hubs` uses `node-cache` (`stdTTL: 60` seconds) in `backend/services/cacheService.js`.
- On **Cache Miss**, hubs are queried from MongoDB, stored in memory under `hubs:all`, and returned with `source: 'database'`.
- On **Cache Hit**, hubs are returned directly from RAM (`source: 'cache'`), avoiding MongoDB round-trips.
- On `POST /api/v1/hubs` or `PATCH /api/v1/hubs/:id`, `delCache('hubs:all')` invalidates stale cache entries.

### Actual Measured Results (`npm test` run against local MongoDB)
| Request | Source | Handler Time (ms) | Total HTTP Time (ms) |
| :--- | :--- | :--- | :--- |
| 1st `GET /api/v1/hubs` (Cold) | `database` (CACHE MISS) | `3.536 ms` | `4.27 ms` |
| 2nd `GET /api/v1/hubs` (Warm) | `cache` (CACHE HIT) | `0.182 ms` | `0.59 ms` |
| 3rd `GET /api/v1/hubs` (Warm) | `cache` (CACHE HIT) | `0.048 ms` | `0.53 ms` |
| 4th `GET /api/v1/hubs` (Post-`POST /hubs` invalidation) | `database` (CACHE MISS) | `1.549 ms` | `1.89 ms` |

Caching eliminates repeated database queries and BSON deserialization, reducing handler latency from `3.536 ms` to `0.048–0.182 ms`.

---

## 14. EventEmitter Explanation
`backend/services/eventService.js` extends Node.js's built-in `events.EventEmitter`.
- When a parcel is booked, `parcelController.bookParcel` calls `parcelEvents.emit('parcelBooked', ...)`.
- The registered listener schedules background logging via `setImmediate(...)` with ISO timestamps so the HTTP `201` response is never blocked.
- An `'error'` listener catches any listener failures safely.
- *Scope note:* `EventEmitter` is an in-process asynchronous event bus, not a durable distributed message queue.

---

## 15. Lazy-Loading Evidence
In `frontend/src/App.jsx`, `AgentPanel` is loaded dynamically with `React.lazy(() => import('./pages/AgentPanel'))` inside `<Suspense>`.

Actual `npm run build` (`vite build`) output:
```text
dist/index.html                       0.43 kB │ gzip:   0.29 kB
dist/assets/index-DNSekeAH.css        5.40 kB │ gzip:   1.73 kB
dist/assets/AgentPanel-RcgOpke4.js    2.21 kB │ gzip:   1.00 kB
dist/assets/index-DjPSGkyA.js       338.80 kB │ gzip: 110.24 kB
✓ built in 2.24s
```
`AgentPanel` is emitted as a separate JS chunk (`AgentPanel-RcgOpke4.js`) and is only downloaded when an agent navigates to `/agent`.

---

## 16. Testing Results
Command: `cd backend && npm test` (`node --test tests/api.test.js`)

| # | Test Case | Result |
| :--- | :--- | :--- |
| 1 | Exact MongoDB collection names (`Customer`, `Hub`, `Parcel`) | PASS |
| 2 | Charge calculation formula (`2 kg express = ₹135`, `3 kg standard = ₹110`) | PASS |
| 3 | Password hashing (`bcryptjs`) & JWT login | PASS |
| 4 | `authGuard` (`401`) & `authorize` (`403`) enforcement | PASS |
| 5 | Hub creation, `node-cache` HIT/MISS, and cache invalidation | PASS |
| 6 | Parcel booking backend charge calculation & `EventEmitter` async log | PASS |
| 7 | Private parcel isolation (`GET /parcels/my` & `403` on other customer's tracking ID) | PASS |
| 8 | Atomic agent status update & `409 Conflict` on stale concurrent/invalid transitions | PASS |

**Summary:** 8 passed, 0 failed (`duration_ms: 2315.90`).


---

## Task 1 Completion — React Component Architecture, Routing and State
- **Report:** [report/task-1.md](report/task-1.md)
- **Routes Implemented:** `/` (`LoginPage`), `/book` (`BookParcelPage`), `/my-parcels` (`MyParcelsPage`), `/agent` (`AgentPanel` lazy-loaded, `agent` role required).
- **Key Components:** `ParcelCard` (presentational with colour-mapped status pills, `EXPRESS` badge, conditional `Cancel` button), `NavBar` (`Link` navigation), `ProtectedRoute`, and `AuthContext` (`{ customer, token, role }`).
- **Build Verification:** `cd frontend && npm run build` succeeded in `2.12s` with `dist/assets/AgentPanel-CcYZYLpb.js` (`1252` bytes) emitted as a separate chunk.
- **Runtime Verification:** Live frontend (`http://localhost:5173/` -> `200 OK`) and live login API (`POST /api/v1/auth/login` -> `200 OK` with JWT for `customer`, `agent`, and `admin` roles) verified; Chrome DevTools UI automation was skipped because remote debugging was not enabled on Chrome.


---

## Task 2 Completion — API Consumption, Lazy Loading and Measured Performance
- **Report:** [report/task-2.md](report/task-2.md)
- **API Base URL:** Configured via `VITE_API_URL=http://localhost:5000/api/v1` in `frontend/.env` (`frontend/src/services/api.js` attaches `Authorization: Bearer <token>`).
- **Endpoints Used:**
  - `GET /api/v1/parcels/my` — Fetch customer parcels (`loading`, `error`, `parcels` states + HTTP `401` logout/redirect).
  - `PATCH /api/v1/parcels/:id/cancel` — Atomic cancellation by MongoDB `_id`, updating single parcel in React state without full re-fetch.
  - `POST /api/v1/parcels` — Book parcel using backend-calculated charge and display server-generated `trackingId`.
  - `GET /api/v1/hubs` — Populate operational origin hubs in `BookParcelPage`.
- **Status Filtering:** Client-side `filteredParcels` derived during render (`All`, `booked`, `in-transit`, `out-for-delivery`, `delivered`, `cancelled`) with zero extra API calls.
- **AgentPanel Lazy Loading:** `React.lazy()` + `Suspense` fallback `"Loading agent tools..."`; non-`agent` roles redirect to `/my-parcels`.

### Before / After Lazy Loading Bundle Measurement
| Build Variant | Main JS Bundle | Separate `AgentPanel` Chunk |
| :--- | :--- | :--- |
| **BEFORE** lazy loading | `dist/assets/index-wKd4XbwF.js` (`336.96 kB`, gzip `109.78 kB`) | None |
| **AFTER** lazy loading | `dist/assets/index-B2eBZ6Wm.js` (`337.67 kB`, gzip `110.20 kB`) | `dist/assets/AgentPanel-CNTrRT24.js` (`0.57 kB`, gzip `0.31 kB`) |

### Task 2 Test Results & Screenshots
- **Backend Tests (`cd backend && npm test`):** **9 passed, 0 failed** (`1793.16 ms`), including `PATCH /api/v1/parcels/:id/cancel` (`200`/`403`/`409`).
- **Frontend Build (`cd frontend && npm run build`):** **PASS** (`1.56s`, `110` modules).
- **Screenshots:** Folder `report/screenshots/task-2/` created; manual Chrome DevTools screenshots pending (Chrome remote debugging not enabled in environment).


---

## Task 3 Completion — Express REST API, Middleware Pipeline and JWT Authentication
- **Report:** [report/task-3.md](report/task-3.md)
- **Middleware Execution Order (`backend/server.js`):**
  1. `requestLogger` (`[METHOD] [PATH] [STATUS] [DURATIONms]`)
  2. `express.json()`
  3. `/api/v1/auth`, `/api/v1/hubs`, `/api/v1/parcels`
  4. `notFoundHandler` (`404`: `{ success: false, message: "Route not found" }`)
  5. `errorHandler` (last, no stack traces)
- **Security & Auth Updates:**
  - `POST /api/v1/auth/register` always assigns `role: "customer"` regardless of client input.
  - `POST /api/v1/auth/login` issues a 1-hour JWT (`expiresIn: "1h"`) with `{ id, role }`.
  - `validateParcel` validates `destinationCity`, `weightKg`, and `serviceType` before any DB call.
  - `PATCH /api/v1/hubs/:id` restricted to `agent` role and toggles `isOperational`.
- **Automated Test Results (`cd backend && npm test`):** **9 passed, 0 failed** (`2008.78 ms`).

## Richardson Maturity Model
SwiftParcel is at **Level 2 (Resources, HTTP Methods, and Status Codes)** because it exposes distinct resource URIs (`/api/v1/hubs`, `/api/v1/parcels`) using semantic HTTP verbs (`GET`, `POST`, `PATCH`) and standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not reach Level 3 because responses do not embed HATEOAS hypermedia link controls.


---

## Task 4 Completion — MongoDB + Mongoose Schema Design, Validation and Business Rules
- **Report:** [report/task-4.md](report/task-4.md)
- **Schemas & Index:**
  - All three schemas (`Customer`, `Hub`, `Parcel`) enforce `{ timestamps: true }`.
  - `Customer`: `email` lowercase & unique, `password` `select: false` (bcrypt hash).
  - `Hub`: 6-digit `pincode` regex, `isOperational` default `true`.
  - `Parcel`: `weightKg` `min: 0.1`, `max: 30`; `serviceType` default `'standard'`; compound index `{ customerId: 1, createdAt: -1 }`.
- **Seeded Hubs (`backend/seed.js`):** 3 operational hubs (`Ahmedabad Central Hub`, `Surat Express Hub`, `Vadodara Regional Hub`) + 1 non-operational hub (`Rajkot Maintenance Hub`, `isOperational: false`).
- **Business Rules:**
  - `POST /api/v1/parcels` rejects missing/non-operational `originHubId` with `400`, computes charge on backend (`2 kg` express = `₹135`), and handles `trackingId` collisions.
  - `PATCH /api/v1/parcels/:id/cancel` allows cancellation only when `status === 'booked'` (`400` otherwise).
  - `PATCH /api/v1/parcels/:id/status` enforces forward-only `FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered']` (`400` on invalid/skipped/backward/same-status).
  - `GET /api/v1/parcels/my` sorts by `createdAt: -1` and populates `originHubId` with `name` and `city` only.
- **Verification:** `cd backend && npm test` (**9 passed, 0 failed**, `2921.80 ms`); `cd frontend && npm run build` (**PASS**, `1.26s`).


### Task 3 Postman Collection Execution (Newman CLI)
- **Collection:** `postman/SwiftParcel-Task-3.postman_collection.json`
- **Environment:** `postman/SwiftParcel-Task-3.postman_environment.json`
- **Execution Command:** `npx --yes newman run postman/SwiftParcel-Task-3.postman_collection.json -e postman/SwiftParcel-Task-3.postman_environment.json --env-var demoPassword=<password>`
- **Actual Result:** **23 requests, 23 test-scripts, 38 assertions — 0 failed** (`2.5s` total, `29ms` avg response time).


---

## Task 5 – Caching, Event-Driven Processing and Scaling Analysis
- **Report:** [report/task-5.md](report/task-5.md)
- **Postman Collection:** [postman/SwiftParcel-Task-5.postman_collection.json](postman/SwiftParcel-Task-5.postman_collection.json)

### 1. In-Memory Caching (`node-cache`)
- Configured a single shared `NodeCache` instance in `backend/config/cache.js` with `stdTTL: 60` seconds and key `hubs:all`.
- **`GET /api/v1/hubs`:**
  - **Cache MISS:** Queries MongoDB, stores result in `hubs:all` for 60s, and sets `X-Cache: MISS`.
  - **Cache HIT:** Returns cached hubs directly from memory without querying MongoDB, and sets `X-Cache: HIT`.
- **Cache Invalidation (`PATCH /api/v1/hubs/:id`):** After an authorized agent successfully toggles a hub, `cache.del('hubs:all')` invalidates the cache (failed/unauthorized updates leave the cache intact).

### 2. Postman / Newman Response-Time Measurement (3 MISS & 3 HIT)
Measured on `GET http://localhost:5000/api/v1/hubs` using `postman/SwiftParcel-Task-5.postman_collection.json`:

| Request | Cache Status | Response Time (ms) |
|---|---|---:|
| MISS 1 | MISS | 6 |
| MISS 2 | MISS | 5 |
| MISS 3 | MISS | 4 |
| Average MISS | MISS | 5.00 |
| HIT 1 | HIT | 3 |
| HIT 2 | HIT | 3 |
| HIT 3 | HIT | 2 |
| Average HIT | HIT | 2.67 |

Caching reduced the average `GET /api/v1/hubs` response time from `5.00 ms` (MISS) to `2.67 ms` (HIT) by serving hub data from RAM instead of querying MongoDB.

### 3. Event-Driven Asynchronous Processing (`EventEmitter`)
- **Shared Emitter (`backend/events/parcelEvents.js`):** Exports a single `ParcelEvents` instance extending `EventEmitter`.
- **Notification Listener (`backend/listeners/notificationListener.js`):** Registered once in `backend/server.js`, listens for `parcel-booked` with `{ trackingId, destinationCity, customerEmail }`, simulates a 2-second SMS dispatch (`setTimeout`, 2000 ms), logs `[NOTIFY] start` and `[NOTIFY] done` with timestamps, and catches errors safely.
- **Actual Console Execution Order (`POST /api/v1/parcels`):**
  ```text
  [NOTIFY] start [2026-12-08T09:49:20.677Z] trackingId=SP17967233606685876 destination=Surat email=customer@swiftparcel.com
  [POST] [/api/v1/parcels] [201] [12ms]
  [NOTIFY] done [2026-12-08T09:49:22.687Z] trackingId=SP17967233606685876 destination=Surat email=customer@swiftparcel.com
  ```
  The HTTP `201` response and `requestLogger` line complete in `12 ms` before `[NOTIFY] done` runs ~2 seconds later.

### 4. Scaling Analysis (3 Backend Instances Behind a Load Balancer)
With 3 backend instances behind a load balancer, `node-cache` creates isolated per-instance memory caches where invalidating `hubs:all` on one instance leaves stale data on the other two. Similarly, in-process `EventEmitter` events stay trapped in the originating Node.js process and are lost if that process crashes or restarts. To maintain stateless service design—where API servers hold no local shared state or background jobs—replace `node-cache` with a shared distributed **Redis** cache and replace `EventEmitter` with a durable message broker such as **RabbitMQ** or **Redis Streams** consumed by independent worker processes.
