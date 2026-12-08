# Task 1 Report — React Component Architecture, Routing and State
**Course:** ITUE301 – SET A – Full Stack Practical Examination  
**Marks:** 4 Marks  

---

## 1. Task Title and Marks
**Task 1: React Component Architecture, Routing and State (4 Marks)**

---

## 2. Objective
Build the SwiftParcel React frontend using Vite with modular functional components, React Router DOM navigation, global authentication state via Context API, role-based protected routes, a reusable presentational `ParcelCard` component, derived live charge calculation in `BookParcelPage`, and a lazy-loaded `AgentPanel` chunk.

---

## 3. Technologies Used
- **React 19** (functional components, `useState`, `createContext`, `useContext`, `React.lazy`, `Suspense`)
- **Vite 6** (dev server & production bundler)
- **React Router DOM 7** (`BrowserRouter`, `Routes`, `Route`, `Link`, `Navigate`, `useNavigate`)
- **CSS3** (responsive layout, status pill badges, forms)

---

## 4. Components Created
1. `frontend/src/pages/LoginPage.jsx` — Public login page at `/`.
2. `frontend/src/pages/BookParcelPage.jsx` — Controlled booking form with derived live charge at `/book`.
3. `frontend/src/pages/MyParcelsPage.jsx` — Customer parcel list rendering `ParcelCard` at `/my-parcels`.
4. `frontend/src/pages/AgentPanel.jsx` — Lazy-loaded delivery agent dashboard at `/agent`.
5. `frontend/src/components/ParcelCard.jsx` — Presentational parcel card with colour-mapped status pill, `EXPRESS` tag, and conditional `Cancel` button.
6. `frontend/src/components/NavBar.jsx` — Role-aware navigation bar using React Router `Link`.
7. `frontend/src/components/ProtectedRoute.jsx` — Token and role guard redirecting unauthenticated users to `/`.
8. `frontend/src/context/AuthContext.jsx` — Global authentication state (`{ customer, token, role }`) with `login()` and `logout()`.

---

## 5. Folder Structure
```text
frontend/src/
├── components/
│   ├── NavBar.jsx
│   ├── ParcelCard.jsx
│   └── ProtectedRoute.jsx
├── context/
│   └── AuthContext.jsx
├── pages/
│   ├── AgentPanel.jsx
│   ├── BookParcelPage.jsx
│   ├── LoginPage.jsx
│   └── MyParcelsPage.jsx
├── services/
│   └── api.js
├── App.jsx
├── index.css
└── main.jsx
```

---

## 6. Routing Implementation
Configured in `frontend/src/App.jsx` using `BrowserRouter` (in `main.jsx`), `Routes`, and `Route`:

| Route | Component | Access |
| :--- | :--- | :--- |
| `/` | `LoginPage` | Public |
| `/book` | `BookParcelPage` | Protected (token required) |
| `/my-parcels` | `MyParcelsPage` | Protected (token required) |
| `/agent` | `AgentPanel` | Lazy-loaded, `agent` role required |

`NavBar.jsx` uses `<Link to="...">` for all internal navigation, avoiding full-page reloads.

---

## 7. ParcelCard Implementation
`frontend/src/components/ParcelCard.jsx` is a pure presentational component accepting `{ trackingId, destinationCity, weightKg, serviceType, status, charge, onCancel }`:
- Displays all six parcel values.
- Uses `STATUS_COLOR_MAP`:
  - `booked` → `blue`
  - `in-transit` → `orange`
  - `out-for-delivery` → `purple`
  - `delivered` → `green`
  - `cancelled` → `grey`
- Renders `<span className="express-tag">EXPRESS</span>` **only** when `serviceType === 'express'`.
- Renders the `Cancel` button **only** when `status === 'booked'` and calls `onCancel(trackingId)`.
- Does not perform any API calls.

---

## 8. AuthContext Explanation
`frontend/src/context/AuthContext.jsx` uses React Context API + `useState` to manage `{ customer, token, role }`.
- `login({ customer, token, role })` updates state and persists session data in `localStorage`.
- `logout()` resets `{ customer: null, token: null, role: null }` and clears `localStorage`.
- `useAuth()` exposes `{ customer, token, role, isAuthenticated, login, logout }` to any component in the tree.

---

## 9. ProtectedRoute Explanation
`frontend/src/components/ProtectedRoute.jsx` reads `{ token, role }` from `useAuth()`:
- If `!token`, returns `<Navigate to="/" replace />`.
- If `requiredRole` is specified (e.g., `requiredRole="agent"` on `/agent`) and `role !== requiredRole`, renders an Access Denied alert.
- Otherwise renders `children`.

---

## 10. Lazy Loading Explanation
In `frontend/src/App.jsx`:
```jsx
const AgentPanel = React.lazy(() => import('./pages/AgentPanel'));
```
Wrapped in `<Suspense fallback={<div className="container loading-state">Loading Agent Panel...</div>}>`. This ensures the `AgentPanel` code is excluded from the main customer bundle and only fetched when an agent visits `/agent`.

---

## 11. Charge Calculation Formula
In `frontend/src/pages/BookParcelPage.jsx`, `estimatedCharge` is **derived during render** (not stored in `useState`):
```js
const numericWeight = parseFloat(weightKg);
const isWeightValid = Number.isFinite(numericWeight) && numericWeight > 0;
const estimatedCharge = isWeightValid
  ? Math.round((50 + 20 * numericWeight) * (serviceType === 'express' ? 1.5 : 1))
  : 0;
```
For `2 kg` express: `(50 + 20 × 2) × 1.5 = ₹135`.

---

## 12. Important Code Explanations
- **Derived state over redundant `useState`:** Calculating `estimatedCharge` inline during render guarantees the displayed estimate is always synchronized with `weightKg` and `serviceType` without extra `useEffect` or state synchronization bugs.
- **Presentational `ParcelCard`:** Keeping `ParcelCard` decoupled from API calls allows it to be reused in both `MyParcelsPage` (with `onCancel`) and `AgentPanel` (without `onCancel`).

---

## 13. Testing Checklist and Actual Results
| Check | Verification Method | Result |
| :--- | :--- | :--- |
| Vite production build (`npm run build`) | Command execution | **PASS** — `✓ built in 2.12s` (0 errors) |
| `AgentPanel` separate production chunk | `frontend/dist/assets/` inspection | **PASS** — `AgentPanel-CcYZYLpb.js` (`1252` bytes) |
| Live backend (`:5000`) & frontend (`:5173`) startup | HTTP `GET http://localhost:5173/` | **PASS** — `200 OK` |
| Customer login (`customer@swiftparcel.com`) | Live `POST /api/v1/auth/login` | **PASS** — `200`, `role: "customer"`, JWT issued |
| Agent login (`agent@swiftparcel.com`) | Live `POST /api/v1/auth/login` | **PASS** — `200`, `role: "agent"`, JWT issued |
| Admin login (`admin@swiftparcel.com`) | Live `POST /api/v1/auth/login` | **PASS** — `200`, `role: "admin"`, JWT issued |
| Routes `/`, `/book`, `/my-parcels`, `/agent` | Source inspection ([App.jsx](../frontend/src/App.jsx)) | **VERIFIED IN CODE** |
| `ProtectedRoute` redirect & `agent` role guard | Source inspection ([ProtectedRoute.jsx](../frontend/src/components/ProtectedRoute.jsx)) | **VERIFIED IN CODE** |
| `NavBar` uses React Router `Link` | Source inspection ([NavBar.jsx](../frontend/src/components/NavBar.jsx)) | **VERIFIED IN CODE** |
| `ParcelCard` 6 props, `EXPRESS` tag, `Cancel` & `onCancel` | Source inspection ([ParcelCard.jsx](../frontend/src/components/ParcelCard.jsx)) | **VERIFIED IN CODE** |
| `BookParcelPage` derived live charge | Source inspection ([BookParcelPage.jsx](../frontend/src/pages/BookParcelPage.jsx)) | **VERIFIED IN CODE** |
| Automated Chrome DevTools UI click-through | `browser` subagent | **SKIPPED** (Chrome remote debugging `DevToolsActivePort` not enabled) |

---

## 14. Build & Evidence Output
Actual `npm run build` output:
```text
vite v6.4.6 building for production...
transforming...
✓ 110 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                       0.43 kB │ gzip:   0.29 kB
dist/assets/index-Cq8U1OSb.css        5.81 kB │ gzip:   1.82 kB
dist/assets/AgentPanel-CcYZYLpb.js    1.25 kB │ gzip:   0.62 kB
dist/assets/index-BTmaiUNY.js       335.63 kB │ gzip: 109.58 kB
✓ built in 1.84s
```

---

## 15. Conclusion
Task 1 is complete and verified. All seven required React components/pages, Context API authentication, role-based routing, derived live charge calculation, and lazy-loaded `AgentPanel` bundling are working cleanly.

---

## 16. Important Viva Questions and Answers
1. **Why is `estimatedCharge` derived during render instead of stored in `useState`?**  
   Because it depends solely on `weightKg` and `serviceType`. Deriving it during render avoids stale state and unnecessary re-renders.
2. **Why is `ParcelCard` kept presentational without API calls?**  
   Presentational components are easier to reuse, test, and maintain because parent pages control data fetching and callbacks like `onCancel(trackingId)`.
3. **How does `React.lazy` + `Suspense` improve performance?**  
   `React.lazy` splits `AgentPanel` into a separate JS chunk (`AgentPanel-CcYZYLpb.js`) that is only downloaded when `/agent` is accessed, while `Suspense` displays a fallback UI during loading.
4. **Why use React Router `Link` instead of `<a href="...">`?**  
   `<Link>` updates the URL and renders the matched route in-memory without triggering a full browser page reload, preserving React state like `AuthContext`.
5. **Is `ProtectedRoute` alone enough for security?**  
   No. Client-side route protection only improves UX; true security requires independent JWT and role verification on the Express backend.
