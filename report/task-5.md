# Task 5 Report — Caching, Event-Driven Processing and Scaling Analysis
**Course:** ITUE301 – SET A – Full Stack Practical Examination  

---

## 1. Task Objective
Implement in-memory caching (`node-cache`) with `X-Cache` HIT/MISS headers and cache invalidation on `GET`/`PATCH /api/v1/hubs`, measure 3 MISS and 3 HIT response times via Postman/Newman, implement non-blocking `EventEmitter` SMS notification simulation on `POST /api/v1/parcels`, and analyze multi-instance horizontal scaling.

---

## 2. Cache Implementation (`backend/config/cache.js`)
- Uses a single shared `NodeCache` instance configured with `stdTTL: 60` seconds and cache key `'hubs:all'`.
- `GET /api/v1/hubs`:
  - **Cache HIT:** Returns cached hubs immediately and sets response header `X-Cache: HIT`.
  - **Cache MISS:** Queries MongoDB (`Hub.find().sort({ city: 1, name: 1 }).lean()`), stores under `'hubs:all'` for 60s, and sets `X-Cache: MISS`.

---

## 3. Cache Invalidation
In `PATCH /api/v1/hubs/:id` (`hubController.toggleHubOperational`), `cache.del('hubs:all')` is called **only after** `await hub.save()` succeeds. Unauthorized (`403`) or invalid/missing (`400`/`404`) requests never clear the cache.

---

## 4. Actual Performance Measurements (Newman / Postman Runner)
Executed `postman/SwiftParcel-Task-5.postman_collection.json` against `http://localhost:5000`:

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

Caching reduced the average `GET /api/v1/hubs` response time from `5.00 ms` to `2.67 ms` by avoiding repeated MongoDB queries and BSON deserialization.

---

## 5. EventEmitter Class and Shared Instance
`backend/events/parcelEvents.js` defines `class ParcelEvents extends EventEmitter {}` and exports a single shared instance (`new ParcelEvents()`), ensuring controllers and listeners share the exact same emitter.

---

## 6. Notification Listener Behavior
`backend/listeners/notificationListener.js` is required **once** in `backend/server.js` at startup and registers a single listener for `'parcel-booked'`:
- Receives `{ trackingId, destinationCity, customerEmail }` (obtained from `Customer` record).
- Logs `[NOTIFY] start` with ISO timestamp and parcel details (no passwords or JWTs).
- Simulates a 2-second SMS delay via `setTimeout(..., 2000)` and logs `[NOTIFY] done` with ISO timestamp.
- Wraps execution in `try/catch` and registers an `'error'` listener so notification failures never crash the server.

---

## 7. Asynchronous API Response Proof
In `POST /api/v1/parcels`, `parcelEvents.emit('parcel-booked', ...)` is called after `Parcel.create(...)` without awaiting the 2-second timer. Actual live server console output from the Newman run:
```text
[NOTIFY] start [2026-12-08T09:49:20.677Z] trackingId=SP17967233606685876 destination=Surat email=customer@swiftparcel.com
[POST] [/api/v1/parcels] [201] [12ms]
[NOTIFY] done [2026-12-08T09:49:22.687Z] trackingId=SP17967233606685876 destination=Surat email=customer@swiftparcel.com
```
The `requestLogger` completion line (`[POST] [/api/v1/parcels] [201] [12ms]`) appeared before `[NOTIFY] done` (`~2.01s` later).

---

## 8. Actual Backend Test & Build Results
- **Backend Automated Tests (`cd backend && npm test`):** **10 passed, 0 failed** (`duration_ms: 4300.35`).
- **Postman Task 5 Collection (`newman run`):** **11 requests, 18 assertions — 0 failed** (`1201 ms`).
- **Frontend Production Build (`cd frontend && npm run build`):** **PASS** (`✓ built in 1.63s`, `110` modules, `AgentPanel-CnsHW1KY.js` separate chunk).

---

## 9. Scaling Analysis (3 Instances Behind a Load Balancer)
With 3 backend instances behind a load balancer, `node-cache` creates isolated per-instance memory caches where invalidating `hubs:all` on one instance leaves stale data on the other two. Similarly, in-process `EventEmitter` events stay trapped in the originating Node.js process and are lost if that process crashes or restarts. To maintain stateless service design—where API servers hold no local shared state or background jobs—replace `node-cache` with a shared distributed **Redis** cache and replace `EventEmitter` with a durable message broker such as **RabbitMQ** or **Redis Streams** consumed by independent worker processes.

---

## 10. Limitations & Remaining Manual Steps
- Capture Postman Desktop screenshots manually if required for PDF submission (`GET /api/v1/hubs` showing `X-Cache: MISS` and `X-Cache: HIT`, plus `POST /api/v1/parcels` and backend console logs).
