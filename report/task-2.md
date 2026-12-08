# Task 2 Report — API Consumption, Lazy Loading and Measured Performance
**Course:** ITUE301 – SET A – Full Stack Practical Examination  
**Marks:** 4 Marks  

---

## 1. Task Title and Marks
**Task 2: API Consumption, Lazy Loading and Measured Performance (4 Marks)**

---

## 2. Objective
Connect the React + Vite frontend to the Express + MongoDB REST API using `VITE_API_URL`, implement authenticated parcel fetching (`GET /api/v1/parcels/my`), client-side status filtering, atomic parcel cancellation (`PATCH /api/v1/parcels/:id/cancel`), parcel booking (`POST /api/v1/parcels`), role-based `/agent` redirection to `/my-parcels`, and measure bundle sizes **before** and **after** `React.lazy()` code splitting.

---

## 3. Technologies Used
- **Frontend:** React 19 (`useState`, `useEffect`, `React.lazy`, `Suspense`), React Router DOM 7, Axios (`VITE_API_URL`), Vite 6
- **Backend:** Express.js 5, MongoDB + Mongoose 9, JWT (`authGuard`)

---

## 4. Files Created or Modified
- **Created:**
  - `frontend/.env` and `frontend/.env.example` (`VITE_API_URL=http://localhost:5000/api/v1`)
  - `report/task-2.md`
  - `report/screenshots/task-2/` (directory prepared for manual Chrome DevTools screenshots)
- **Modified:**
  - `backend/controllers/parcelController.js` (added `cancelParcel`)
  - `backend/routes/parcelRoutes.js` (added `PATCH /api/v1/parcels/:id/cancel`)
  - `backend/tests/api.test.js` (added Test 9 for parcel cancellation)
  - `frontend/src/services/api.js` (added `parcelAPI.cancelParcel(id)`)
  - `frontend/src/pages/MyParcelsPage.jsx` (API fetch, 401 logout, client-side filter, `PATCH /:id/cancel`)
  - `frontend/src/pages/BookParcelPage.jsx` (hub loading, `POST /api/v1/parcels`, server `trackingId` & `charge`)
  - `frontend/src/pages/AgentPanel.jsx` (heading & placeholder status update section)
  - `frontend/src/components/ProtectedRoute.jsx` (redirects non-agents to `/my-parcels`)
  - `frontend/src/App.jsx` (`Suspense` fallback `"Loading agent tools..."`)
  - `frontend/src/index.css` (`.filter-control` styling)
  - `README.md` (added Task 2 completion section)

---

## 5. API Integration Explanation
`frontend/src/services/api.js` creates an Axios instance with `baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'`. A request interceptor reads `localStorage.getItem('swiftparcel_token')` and attaches `Authorization: Bearer <token>` to every protected API call.

---

## 6. MyParcelsPage Fetching Logic
In `frontend/src/pages/MyParcelsPage.jsx`, `useEffect` invokes `parcelAPI.getMyParcels()` (`GET /api/v1/parcels/my`) on mount. The returned parcel array is stored in `parcels` state and rendered through `ParcelCard`.

---

## 7. Loading and Error Handling
`MyParcelsPage` maintains `parcels`, `loading`, and `error` states:
- `loading` is initialized to `true` before the request and reset to `false` inside `finally`.
- While `loading` is `true`, a loading indicator is rendered.
- On non-401 request failures, `error` is set to the exact message: `"Unable to load your parcels. Please try again."`.

---

## 8. HTTP 401 Logout Behavior
If `GET /api/v1/parcels/my`, `PATCH /api/v1/parcels/:id/cancel`, or `POST /api/v1/parcels` returns HTTP `401` (missing/expired/invalid JWT), the catch block calls `logout()` from `AuthContext` and navigates to `/` (`navigate('/', { replace: true })`).

---

## 9. Client-Side Status Filtering
`statusFilter` state holds one of `All`, `booked`, `in-transit`, `out-for-delivery`, `delivered`, `cancelled`. `filteredParcels` is derived during render:
```js
const filteredParcels =
  statusFilter === 'All'
    ? parcels
    : parcels.filter((parcel) => parcel.status === statusFilter);
```
Changing the dropdown never triggers another API request, and the original `parcels` array remains intact.

---

## 10. Parcel Cancellation API
- Backend route: `PATCH /api/v1/parcels/:id/cancel` (`parcelController.cancelParcel`).
- Uses atomic `Parcel.findOneAndUpdate({ _id: id, customerId: req.user.id, status: 'booked' }, { $set: { status: 'cancelled' } })`.
- Frontend `handleCancel(trackingId)` resolves the parcel's MongoDB `_id` from `parcels`, calls `parcelAPI.cancelParcel(targetParcel._id)`, and replaces only the updated parcel in `parcels` state using the server response (no full re-fetch).

---

## 11. Parcel Booking API
`BookParcelPage.jsx` loads operational hubs via `GET /api/v1/hubs`, keeps Task 1's derived `estimatedCharge` during render, disables the submit button while `submitting` is `true`, and posts `{ originHubId, destinationCity, weightKg, serviceType }` to `POST /api/v1/parcels`. After booking, it displays the server-generated `trackingId` and backend-calculated `charge`.

---

## 12. AgentPanel Lazy Loading
`App.jsx` imports `AgentPanel` using `React.lazy(() => import('./pages/AgentPanel'))` wrapped in `<Suspense fallback={<div className="container loading-state">Loading agent tools...</div>}>`. `ProtectedRoute` redirects non-`agent` roles to `/my-parcels`.

---

## 13. Before / After Bundle Measurement Table
Measured using `cd frontend && npm run build` (`vite v6.4.6`) on the same environment:

| Build Variant | Main JS Bundle | Separate `AgentPanel` Chunk |
| :--- | :--- | :--- |
| **BEFORE** lazy loading (static `import AgentPanel`) | `dist/assets/index-wKd4XbwF.js` — `336.96 kB` (`gzip: 109.78 kB`) | None (`0` — bundled in main JS) |
| **AFTER** lazy loading (`React.lazy()`) | `dist/assets/index-B2eBZ6Wm.js` — `337.67 kB` (`gzip: 110.20 kB`) | `dist/assets/AgentPanel-CNTrRT24.js` — `0.57 kB` (`gzip: 0.31 kB`) |

---

## 14. Network Tab Lazy-Loading Evidence
Because Chrome remote debugging (`DevToolsActivePort`) was not enabled in this environment, live Chrome DevTools Slow 3G Network screenshots could not be captured automatically. The separate `AgentPanel-CNTrRT24.js` chunk is verified in `frontend/dist/assets/`, and manual Slow 3G Network capture steps are listed in Section 16.

---

## 15. Testing Results
- **Backend API & Service Tests (`cd backend && npm test`):** **9 passed, 0 failed** (`1793.16 ms`), including `PATCH /api/v1/parcels/:id/cancel` (`200` for owner's `booked` parcel, `403` for another customer, `409` on repeat cancel).
- **Frontend Production Build (`cd frontend && npm run build`):** **PASS** (`✓ built in 1.56s`, `110` modules transformed, `AgentPanel-CNTrRT24.js` emitted).

---

## 16. Screenshots and Captions
Target folder: `report/screenshots/task-2/`

The following screenshots were **not** captured automatically because Chrome remote debugging was unavailable, and should be captured manually in Chrome before final submission:
1. `01-my-parcels-api-data.png` — MyParcelsPage displaying API-fetched parcels.
2. `02-my-parcels-loading-state.png` — Loading indicator during `GET /api/v1/parcels/my`.
3. `03-my-parcels-status-filter.png` — Status dropdown filtering parcels client-side.
4. `04-parcel-cancellation.png` — Parcel status updated to `cancelled` after `PATCH /:id/cancel`.
5. `05-book-parcel-api-response.png` — BookParcelPage showing server-generated `trackingId` and charge.
6. `06-agent-panel-loading-fallback.png` — `"Loading agent tools..."` Suspense fallback.
7. `07-before-lazy-build.png` — Terminal screenshot of `npm run build` before lazy loading.
8. `08-after-lazy-build.png` — Terminal screenshot of `npm run build` after lazy loading.
9. `09-agent-panel-network-slow3g.png` — Chrome DevTools Network tab (Slow 3G, JS filter) showing `AgentPanel` chunk downloaded only on `/agent`.

---

## 17. Conclusion
Task 2 is implemented and verified against the Express + MongoDB backend and Vite production bundler.

---

## 18. Short Viva Questions and Answers
1. **Why use `parcel._id` instead of `trackingId` for `PATCH /api/v1/parcels/:id/cancel`?**  
   The Express route `/:id/cancel` queries MongoDB by `_id` (`Parcel.findOneAndUpdate({ _id: id, ... })`). Passing `trackingId` would fail `CastError` for ObjectId.
2. **Why derive `filteredParcels` during render instead of storing it in `useState`?**  
   Deriving it from `parcels` and `statusFilter` avoids state duplication, keeps `parcels` as the single source of truth, and prevents unnecessary API calls.
3. **Why does `MyParcelsPage` call `logout()` on HTTP `401`?**  
   A `401` means the JWT is missing, invalid, or expired; clearing auth state and redirecting to `/` forces re-authentication cleanly.
4. **How do we verify lazy loading worked?**  
   In `npm run build`, Vite emits a separate `AgentPanel-CNTrRT24.js` chunk, which is only requested by the browser when navigating to `/agent`.
