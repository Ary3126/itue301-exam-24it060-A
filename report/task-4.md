# Task 4 Report — MongoDB + Mongoose Schema Design, Validation and Business Rules
**Course:** ITUE301 – SET A – Full Stack Practical Examination  

---

## 1. Task 4 Objective
Design and enforce Mongoose schemas (`Customer`, `Hub`, `Parcel`) with timestamps, validation, a compound index for fast customer parcel sorting, hub seeding (including a non-operational hub), backend-enforced booking & charge business rules, forward-only status transitions, owner-only booked-parcel cancellation, and centralized MongoDB error handling.

---

## 2. MongoDB Connection Approach
`backend/config/db.js` exports `connectDB()`, which reads `process.env.MONGO_URI` from `backend/.env`, connects via `mongoose.connect(uri)`, logs only host/database name (never credentials), and exits cleanly on fatal connection errors.

---

## 3. Customer, Hub, and Parcel Schema Field Tables
All three schemas use `{ timestamps: true }` and preserve the project's explicit collection names (`Customer`, `Hub`, `Parcel`).

### Customer (`backend/models/Customer.js`)
| Field | Type | Validation / Options |
| :--- | :--- | :--- |
| `name` | String | `required`, `trim`, `minlength: 2`, `maxlength: 100` |
| `email` | String | `required`, `unique`, `lowercase`, `trim`, email regex |
| `password` | String | `required`, `minlength: 6`, `select: false` (bcrypt hash) |
| `phone` | String | `trim`, phone regex |
| `role` | String | `required`, `enum: ['customer', 'agent', 'admin']`, `default: 'customer'` |

### Hub (`backend/models/Hub.js`)
| Field | Type | Validation / Options |
| :--- | :--- | :--- |
| `name` | String | `required`, `trim`, `minlength: 2`, `maxlength: 120` |
| `city` | String | `required`, `trim`, `minlength: 2`, `maxlength: 80` |
| `pincode` | String | `required`, `trim`, `/^\d{6}$/` |
| `isOperational` | Boolean | `required`, `default: true` |

### Parcel (`backend/models/Parcel.js`)
| Field | Type | Validation / Options |
| :--- | :--- | :--- |
| `trackingId` | String | `required`, `unique`, `trim` |
| `customerId` | ObjectId (`ref: 'Customer'`) | `required` |
| `originHubId` | ObjectId (`ref: 'Hub'`) | `required` |
| `destinationCity` | String | `required`, `trim`, `minlength: 2`, `maxlength: 80` |
| `weightKg` | Number | `required`, `min: 0.1`, `max: 30` |
| `serviceType` | String | `required`, `enum: ['standard', 'express']`, `default: 'standard'` |
| `charge` | Number | `required`, `min: 0` |
| `status` | String | `required`, `enum: ['booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled']`, `default: 'booked'` |

---

## 4. Compound Index Explanation
`Parcel.js` defines:
```js
parcelSchema.index({ customerId: 1, createdAt: -1 });
```
This compound index enables MongoDB to satisfy `Parcel.find({ customerId: req.user.id }).sort({ createdAt: -1 })` using a direct index scan in newest-first order without an in-memory sort.

---

## 5. Hub Seed Data
Seeded idempotently via `backend/seed.js` (`updateOne` with `$setOnInsert` + `upsert: true`, preventing duplicates):

| Hub Name | City | Pincode | `isOperational` |
| :--- | :--- | :--- | :--- |
| `Ahmedabad Central Hub` | Ahmedabad | `380001` | `true` |
| `Surat Express Hub` | Surat | `395003` | `true` |
| `Vadodara Regional Hub` | Vadodara | `390001` | `true` |
| `Rajkot Maintenance Hub` | Rajkot | `360001` | `false` |

---

## 6. Parcel Charge Calculation (with ₹135 Example)
Implemented in `backend/services/chargeService.js` (`calculateParcelCharge(weightKg, serviceType)`):
- Base charge = `₹50 + (₹20 × weightKg)`
- Express multiplier = `× 1.5` when `serviceType === 'express'`, rounded via `Math.round(...)`.
- **Example (`2 kg` express):** `(50 + 20 × 2) × 1.5 = 90 × 1.5 = ₹135`.
- Any client-submitted `charge` in `POST /api/v1/parcels` is ignored.

---

## 7. Tracking ID Generation Approach
`generateTrackingId()` produces `SP${Date.now()}${random4Digits}` (e.g., `SP17967208748084220`). `bookParcel` wraps `Parcel.create` in a 3-attempt retry loop to recover safely if a rare `11000` duplicate `trackingId` collision occurs.

---

## 8. Hub Operational Validation
In `POST /api/v1/parcels`:
- Queries `Hub.findById(originHubId)`.
- Missing hub → HTTP `400` (`"Selected origin hub does not exist."`).
- Inactive hub (`isOperational === false`) → HTTP `400` (`"Selected origin hub is currently not operational."`).

---

## 9. Cancellation and Forward-Only Status Rules
- **`PATCH /api/v1/parcels/:id/cancel`:** Enforces owner-only (`403` for non-owner, `404` if missing) and allows cancellation **only** when `status === 'booked'` (returns `400` otherwise).
- **`PATCH /api/v1/parcels/:id/status`:** Enforces `const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];`. Only `index + 1` transitions are allowed atomically via `findOneAndUpdate`. Skipped (`booked → delivered`), backward (`delivered → in-transit`), same-status, or `'cancelled'` targets return HTTP `400`.

---

## 10. GET My Parcels Sorting and Populate Behavior
`parcelController.getMyParcels` executes:
```js
Parcel.find({ customerId: req.user.id })
  .sort({ createdAt: -1 })
  .populate('originHubId', 'name city')
```
This guarantees customer isolation, newest-first ordering, and minimal hub projection (`name` and `city` only).

---

## 11. MongoDB Error Handling Table & Actual Demonstration
Handled in `backend/middleware/errorHandler.js` without exposing stack traces:

| Error | HTTP Status | Behavior |
| :--- | :---: | :--- |
| Mongoose `ValidationError` | `400` | Returns `errors` array + combined message |
| Duplicate key (`code === 11000`) | `409` | Returns duplicate-field conflict message |
| Invalid ObjectId (`CastError`) | `400` | Returns `Invalid _id: <value>` |

**Actual Test Demonstration (`CastError`):**
- Request: `PATCH /api/v1/hubs/not-a-valid-objectid` (with agent JWT)
- Response (`400`): `{ "success": false, "message": "Invalid _id: not-a-valid-objectid" }` (no `stack` field).

---

## 12. Actual Test Results
- **Backend Tests (`cd backend && npm test`):** **9 passed, 0 failed** (`duration_ms: 2921.80`).
- **Frontend Production Build (`cd frontend && npm run build`):** **PASS** (`✓ built in 1.26s`, `110` modules, `AgentPanel-CnsHW1KY.js` separate chunk).

---

## 13. Screenshot Evidence Checklist
Folder created: `report/screenshots/task-4/`. Capture these manually in Postman / Thunder Client / MongoDB Compass:
1. `01-mongodb-collections-and-index.png` — `Customer`, `Hub`, `Parcel` collections & `{ customerId: 1, createdAt: -1 }` index in Compass.
2. `02-seeded-hubs-with-inactive.png` — `GET /api/v1/hubs` showing operational and non-operational hubs.
3. `03-book-parcel-201-charge-135.png` — `POST /api/v1/parcels` (2 kg express) returning `201` and `charge: 135`.
4. `04-book-inactive-hub-400.png` — `POST /api/v1/parcels` with `Rajkot Maintenance Hub` returning `400`.
5. `05-weight-validation-400.png` — `POST /api/v1/parcels` with `weightKg: 35` or `0.05` returning `400`.
6. `06-forward-status-flow-200-400.png` — `PATCH /parcels/:id/status` valid step (`200`) and skipped/backward step (`400`).
7. `07-cancel-booked-only-200-400.png` — `PATCH /parcels/:id/cancel` on `booked` (`200`) vs non-booked (`400`).
8. `08-my-parcels-sorted-populated.png` — `GET /api/v1/parcels/my` newest-first with `originHubId.name` and `city`.
9. `09-error-handling-400-409.png` — `CastError` (`400`) or duplicate email (`409`) without stack trace.
