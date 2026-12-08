# Task 3 Report — Express REST API, Middleware Pipeline and JWT Authentication
**Course:** ITUE301 – SET A – Full Stack Practical Examination  
**Marks:** 4 Marks  

---

## 1. Task Title and Marks
**Task 3: Express REST API, Middleware Pipeline and JWT Authentication (4 Marks)**

---

## 2. Objective
Build and verify the SwiftParcel Express REST API under `/api/v1/` with `bcryptjs` password hashing, 1-hour JWT authentication (`{ id, role }`), role-based access control, request validation before database access, ordered Express middleware pipeline (`requestLogger` → `express.json()` → routers → 404 → `errorHandler`), and complete status code enforcement.

---

## 3. Technologies Used
- **Runtime & Framework:** Node.js v24.16.0, Express.js 5
- **Database:** MongoDB + Mongoose 9
- **Security & Auth:** `bcryptjs`, `jsonwebtoken` (`1h` expiry), `dotenv`, `cors`
- **Testing:** `node:test`, `node:assert/strict`, `supertest`

---

## 4. Eight REST Endpoints and Access Levels
| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a customer (always `role: 'customer'`) |
| `POST` | `/api/v1/auth/login` | Public | Verify password with `bcrypt.compare` and issue 1h JWT |
| `GET` | `/api/v1/hubs` | Public | List hubs |
| `PATCH` | `/api/v1/hubs/:id` | Agent (`authGuard` + `authorize('agent')`) | Toggle `isOperational` |
| `POST` | `/api/v1/parcels` | Customer (`authGuard` + `authorize('customer')` + `validateParcel`) | Book a parcel |
| `GET` | `/api/v1/parcels/my` | Customer (`authGuard` + `authorize('customer')`) | List logged-in customer's parcels |
| `PATCH` | `/api/v1/parcels/:id/cancel` | Owner only (`authGuard`) | Cancel own `booked` parcel |
| `PATCH` | `/api/v1/parcels/:id/status` | Agent (`authGuard` + `authorize('agent')`) | Move parcel to next permitted status |

---

## 5. Registration and bcrypt Explanation
`POST /api/v1/auth/register` (`authController.register`) validates `name`, `email`, `password` (≥ 6 chars), and `phone`, checks for duplicate email (`409`), hashes the password with `bcryptjs` (`genSalt(10)` + `hash`), and **always** creates `role: 'customer'` regardless of any `role` field sent by the client. Password hashes are excluded via `select: false` and omitted from JSON responses.

---

## 6. Login and JWT Explanation
`POST /api/v1/auth/login` (`authController.login`) fetches the user with `.select('+password')`, verifies the plaintext password with `bcrypt.compare()`, and signs a JWT with `{ id: user._id.toString(), role: user.role }` using `process.env.JWT_SECRET` and `{ expiresIn: '1h' }`.

---

## 7. Middleware File Structure
```text
backend/middleware/
├── authGuard.js       # JWT Bearer verification -> req.user = { id, role }
├── authorize.js       # Role-based access check -> HTTP 403
├── errorHandler.js    # Global error handler -> clean JSON (no stack traces)
├── requestLogger.js   # Global logger -> [METHOD] [PATH] [STATUS] [DURATIONms]
└── validateParcel.js  # Pre-DB validation for POST /api/v1/parcels -> HTTP 400
```

---

## 8. Middleware Execution Order
Configured in `backend/server.js`:
1. `app.use(requestLogger);`
2. `app.use(express.json());`
3. API routers (`/api/v1/auth`, `/api/v1/hubs`, `/api/v1/parcels`)
4. `app.use(notFoundHandler);` (404 handler)
5. `app.use(errorHandler);` (registered last)

---

## 9. requestLogger Explanation
`backend/middleware/requestLogger.js` records `process.hrtime.bigint()` at request start and listens to `res.on('finish', ...)` to capture the final `res.statusCode` and elapsed milliseconds, logging `[${req.method}] [${req.originalUrl}] [${res.statusCode}] [${durationMs}ms]` without logging passwords, JWTs, or request bodies.

---

## 10. authGuard Explanation
`backend/middleware/authGuard.js` reads `Authorization: Bearer <token>`, verifies it with `jwt.verify(token, process.env.JWT_SECRET)`, attaches `{ id: decoded.id, role: decoded.role }` to `req.user`, and returns HTTP `401` if the token is missing, invalid, or expired.

---

## 11. authorize Explanation
`backend/middleware/authorize.js` accepts `(...allowedRoles)` and checks whether `allowedRoles.includes(req.user.role)`. If not, it returns HTTP `403`.

---

## 12. validateParcel Explanation
`backend/middleware/validateParcel.js` runs before `parcelController.bookParcel` on `POST /api/v1/parcels` and validates `destinationCity` (non-empty string), `weightKg` (positive finite number), and `serviceType` (`standard` or `express`), returning HTTP `400` before any database call.

---

## 13. 404 and Error Handler Explanation
- **404 Handler (`notFoundHandler`):** Returns HTTP `404` with `{ success: false, message: 'Route not found' }`.
- **Global Error Handler (`errorHandler`):** Registered last; maps Mongoose `ValidationError`/`CastError` (`400`), duplicate key `11000` (`409`), and unexpected errors (`500`, `'Internal server error'`) without leaking stack traces.

---

## 14. Hub API Implementation
- `GET /api/v1/hubs` (Public): Returns all hubs from `Hub` model.
- `PATCH /api/v1/hubs/:id` (`authGuard` + `authorize('agent')`): Finds hub by ID, toggles `hub.isOperational = !hub.isOperational`, saves it, invalidates cache, and handles invalid IDs (`400`) and missing hubs (`404`).

---

## 15. Parcel API Implementation
- `POST /api/v1/parcels` (`authGuard` + `authorize('customer')` + `validateParcel`): Associates parcel with `req.user.id`, computes backend charge, generates `trackingId`, saves to `Parcel`.
- `GET /api/v1/parcels/my` (`authGuard` + `authorize('customer')`): Queries `{ customerId: req.user.id }` only.
- `PATCH /api/v1/parcels/:id/cancel` (`authGuard`): Verifies ownership (`403` if another customer's parcel), enforces `status === 'booked'` (`409` otherwise), updates to `'cancelled'`.
- `PATCH /api/v1/parcels/:id/status` (`authGuard` + `authorize('agent')`): Atomically transitions status through permitted states (`booked` → `in-transit` → `out-for-delivery` → `delivered`), returning `409` on invalid or concurrent stale updates.

---

## 16. HTTP Status Code Table
| Status | Usage in SwiftParcel |
| :--- | :--- |
| `200` | Login, hub list/toggle, parcel list, cancel, status update |
| `201` | Customer registration, parcel booking, hub creation |
| `400` | Invalid parcel input (`validateParcel`), invalid ObjectId, schema validation |
| `401` | Missing, invalid, or expired JWT; invalid login credentials |
| `403` | Wrong role (`authorize`) or cancelling/tracking another customer's parcel |
| `404` | Unknown route (`Route not found`) or missing hub/parcel |
| `409` | Duplicate email, invalid/stale parcel status transition, non-booked cancel |
| `500` | Unexpected internal server error |

---

## 17. Testing Table with Actual Results
Command: `cd backend && npm test` (`node --test tests/api.test.js`) — **9 passed, 0 failed (`2008.78 ms`)**

| # | Test Scenario | Observed Result |
| :--- | :--- | :--- |
| 1 | Exact collection names (`Customer`, `Hub`, `Parcel`) | **PASS** |
| 2 | Charge calculation (`2 kg express = ₹135`, `3 kg standard = ₹110`) | **PASS** |
| 3 | Register ignores `role: 'admin'/'agent'`, hashes password, issues 1h JWT (`exp - iat = 3600`), invalid login → `401` | **PASS** |
| 4 | Missing/invalid/expired JWT → `401`, wrong role → `403`, invalid parcel → `400` before DB, unknown route → `404` | **PASS** |
| 5 | Public `GET /hubs`, agent `PATCH /hubs/:id` toggles `isOperational` (`true → false → true`), customer `403`, missing `404` | **PASS** |
| 6 | Customer `POST /parcels` computes backend charge (`135`) & emits `parcelBooked` | **PASS** |
| 7 | Customer `GET /parcels/my` isolated, agent accessing `/my` → `403`, other customer tracking → `403` | **PASS** |
| 8 | Agent `PATCH /parcels/:id/status` atomic update, customer → `403`, stale/invalid transition → `409` | **PASS** |
| 9 | Owner `PATCH /parcels/:id/cancel` → `200`, non-owner → `403`, repeat cancel → `409` | **PASS** |

---

## 18. Screenshots and Evidence References
Directory created: `report/screenshots/task-3/`  
Manual Postman / Thunder Client screenshots (`01`–`14`) were not captured automatically because GUI/browser automation is unavailable in this environment; capture them manually against `http://localhost:5000/api/v1`.

---

## 19. Richardson Maturity Model
**Level 2 (HTTP Verbs & Status Codes):** SwiftParcel uses distinct resource URIs (`/api/v1/auth/*`, `/api/v1/hubs`, `/api/v1/parcels/*`) with semantic HTTP methods (`GET`, `POST`, `PATCH`) and accurate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It is not Level 3 because responses do not include HATEOAS hypermedia links (`_links` / `href` actions).

---

## 20. Conclusion
Task 3 is complete and verified with 9/9 automated integration tests passing against local MongoDB.

---

## 21. Short Viva Questions and Answers
1. **Why must `register` ignore `req.body.role`?**  
   To prevent privilege escalation where an attacker registers as `admin` or `agent` via a public endpoint.
2. **Why is `requestLogger` registered before `express.json()` and routes?**  
   So it wraps every incoming request—including malformed JSON or 404s—and measures total request handling time via `res.on('finish')`.
3. **Why use `validateParcel` middleware before the controller?**  
   Rejecting invalid input with `400` before touching MongoDB saves database round-trips and keeps controllers clean.
4. **Why must `errorHandler` be registered last in `server.js`?**  
   Express routes errors via `next(err)` forward down the middleware chain; only middleware registered after all routes and the 404 handler can catch errors from every route.


---

## 22. Live Postman / Newman Collection Execution Summary
- **Collection:** `postman/SwiftParcel-Task-3.postman_collection.json` (`SwiftParcel - Task 3 Evaluation`)
- **Environment:** `postman/SwiftParcel-Task-3.postman_environment.json`
- **Runner Summary:** **23 requests executed, 38 assertions passed, 0 failed** (`2.5s` total, `29ms` avg response time).

| Test | Expected | Actual | Result |
| :--- | :--- | :--- | :--- |
| Customer registration | `201` | `201 Created`, `role: "customer"`, no password | **PASS** |
| Role escalation prevention (`role: "admin"`) | `customer` role | `201 Created`, forced `role: "customer"` | **PASS** |
| Valid login (customer, agent, admin) | `200` + 1h JWT | `200 OK`, `exp - iat === 3600` | **PASS** |
| Invalid login | `401` | `401 Unauthorized` | **PASS** |
| Public hubs | `200` | `200 OK` | **PASS** |
| Agent hub update (`PATCH /hubs/:id`) | `200` | `200 OK` (`isOperational` toggled) | **PASS** |
| Customer hub update | `403` | `403 Forbidden` | **PASS** |
| Parcel creation (`2 kg` express) | `201`, `₹135` | `201 Created`, `SP...` trackingId, `charge: 135` | **PASS** |
| My parcels | `200` | `200 OK` (newest-first, populated `name` & `city`) | **PASS** |
| Owner cancellation | `200` | `200 OK`, `status: "cancelled"` | **PASS** |
| Non-booked cancellation | `409` (Task 3) / `400` (Task 4) | `400 Bad Request` (per Task 4 rule) | **PASS** |
| Non-owner cancellation | `403` | `403 Forbidden` | **PASS** |
| Agent status update | `200` | `200 OK`, `status: "in-transit"` | **PASS** |
| Customer status update | `403` | `403 Forbidden` | **PASS** |
| Skipped status transition | `400` | `400 Bad Request` | **PASS** |
| Missing / Invalid token | `401` | `401 Unauthorized` | **PASS** |
| Invalid parcel request | `400` | `400 Bad Request` | **PASS** |
| Unknown route | `404` | `404 Not Found` (`"Route not found"`) | **PASS** |
