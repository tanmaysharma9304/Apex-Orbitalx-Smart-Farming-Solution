# Apex OrbitalX: progress and handover (Steps 2b + 2c done, awaiting approval)

_Last updated: 2026-12-14. Read this first when resuming in a new session. **Phase 3 has started: see `PHASE3_PROGRESS.md`** (weather now comes through the backend)._

Apex OrbitalX is an agricultural decision-support system **only for Sindhanur Taluk, Raichur district, Karnataka**.
Stack: React 19 + Vite (frontend), FastAPI + SQLAlchemy 2 + PostgreSQL (backend), JWT (PyJWT, HS256), Argon2id (pwdlib).

---

## 1. Ground rules agreed with the owner (still in force)

- Work in **small approved phases or steps**. Stop and wait for approval after each one.
- **Do not change the database schema** without explicit approval. Only the `farmers` table exists.
- **Do not install packages** without approval. Nothing has been installed so far.
- **Never read out or commit `.env` values**: no DB password, no JWT secret. The GitHub repo is **public**.
- **Never delete or overwrite** `reference/existing-frontend.html` (the design reference) or the repo-root `index.html`.
- **Never present fake data as real.** Label everything `LIVE`, `ESTIMATE`, `GENERAL GUIDANCE`, `SIMULATED` or `YOUR INPUT`.
- **Sindhanur only.** No location pickers. Coordinates come from `frontend/src/config/location.js` (15.77 N, 76.76 E).
- The owner is a student: explain decisions clearly.

## 2. Completed work

### Phase 0: repository safety ✅
- Root `.gitignore` covers `.env*` (except `.env.example`), venvs, `__pycache__`, `node_modules`, `dist`.
- `backend/.env.example` and `frontend/.env.example` contain placeholders only.
- `backend/requirements.txt` is pinned to the versions installed in `backend/.venv`.
- Root `index.html` investigated: an older copy of the dashboard prototype. GitHub Pages is **not** enabled. Kept until the owner decides.

### Phase 1: authentication hardening ✅ (44/44 backend checks, 17/17 frontend session checks)
- `backend/config.py`: typed `Settings` (pydantic-settings). Secrets are `SecretStr`. Startup fails if the secret is shorter than 32 characters, the algorithm isn't HS256, or a setting is missing (the error names the setting, never its value).
- `backend/security.py`: Argon2id hashing; a dummy-hash timing equaliser; JWT with `sub`/`iat`/`exp` required and the algorithm pinned; clean 401 + `WWW-Authenticate`.
- `backend/rate_limit.py`: in-memory limit of 5 failed logins per phone or 20 per IP per 15 min, then 429 + `Retry-After`.
- `backend/schemas.py`: Indian mobile numbers normalised to 10 digits; password length caps; `LoginResponse`.
- `backend/main.py`: `/api/database-check` works in development only and returns no raw errors; CORS is restricted.
- Frontend: `src/api.js` (`VITE_API_URL`, readable errors, `restoreSession()`), session restored via `/api/farmers/me` after a refresh, automatic logout at token expiry, registration page (`components/RegisterForm.jsx`).

### Phase 2, Step 2a: dashboard shell ✅ (26/26 headless-browser scenarios passed)
- `src/styles/dashboard.css` is a **verbatim** copy of reference lines 7–219. Do not restyle it; put new styles in `dashboard-react.css`.
- Logo extracted from the reference and resized to 520×198 (86 KB): `src/assets/brand/apex-orbitalx-logo.png`.
- `IconSprite.jsx` was generated from the reference's 25 SVG symbols; `<Icon name="…"/>`.
- Language (en/hi/kn), theme (system/light/dark, localStorage key `apexTheme`), and °C/°F preference.
- Sidebar (17 items, original order), sticky top bar with a fixed "Sindhanur, Raichur" chip, mobile drawer, notifications popover (empty, honest), profile menu (real farmer name and village, Sign out).
- Hash navigation (`#/page`): refresh keeps the page, Back works, no router package.
- Working pages: **Settings** and **My Profile**. All others show `ComingSoon` (what, when and why).
- Phone top bar fixed below 640 px. The original pushed its buttons off-screen too.

## 3. Current architecture

```
Browser (React SPA)                       FastAPI (backend/)                  PostgreSQL
main.jsx  Preferences + Language providers
App.jsx   auth gate: checking | offline | login | register | <Dashboard/>
  api.js ── fetch ──► POST /api/farmers (register) ─► security.hash_password ─► farmers
                      POST /api/login ─► rate_limit ─► verify_password ─► JWT
                      GET  /api/farmers/me ─► get_current_farmer (JWT) ─► farmers
Dashboard.jsx  useHashRoute → page component, inside DashboardLayout
  DashboardLayout = IconSprite + Sidebar + scrim + TopBar + <main id="view">
```

Frontend files (`Apex-OrbitalX/frontend/src/`):

| Path | Purpose |
|---|---|
| `App.jsx` | Session restore, expiry timer, provides `AuthContext` {farmer, token, logout, refreshProfile} |
| `Dashboard.jsx` | Picks the page from the URL hash; `PAGES` map = implemented pages |
| `api.js` | All HTTP calls, token storage (sessionStorage), `ApiError` |
| `config/location.js` | `SERVICE_AREA` (Sindhanur constants) |
| `config/navigation.js` | `NAV_ITEMS` and `HIDDEN_PAGES`: label, icon, `ready`, `plannedFor`, `about`, `why` |
| `context/AuthContext.jsx`, `context/PreferencesContext.jsx` | `useAuth()`, `usePreferences()` |
| `i18n/translations.js`, `i18n/LanguageContext.jsx` | `useLanguage()` → `t("English text", {vars})` |
| `hooks/useHashRoute.js`, `hooks/useDismiss.js` | Navigation; closing popovers on outside click or Escape |
| `components/layout/*` | `DashboardLayout`, `Sidebar`, `TopBar` |
| `components/ui/*` | `Icon`, `IconSprite`, `Panel`, `DataBadge` |
| `components/LoginForm.jsx`, `RegisterForm.jsx`, `Notice.jsx` | Login and registration screens (styled by `App.css`, scoped to `.app-container`) |
| `pages/*` | `Home`, the 10 Step 2c pages (`TodayPage`, `CropGroupsPage`, `HazardsPage`, `CropGrowthPage`, `SoilHealthPage`, `ProfitPage`, `SchemesPage`, `AdvisoryPage`, `HandbookPage`, `WeatherPage`), `Settings`, `Profile`, `ComingSoon`, `PageHeader` |
| `hooks/useFarmerStorage.js` | Per-farmer localStorage for typed-in values (until Phase 4 tables) |
| `context/ForecastContext.jsx`, `lib/*` | Shared live forecast; `openMeteo`, `weatherRisk`, `format` (pure, Node-testable) |
| `components/widgets/*`, `data/*` | Home widgets; crop groups and the general sowing calendar |
| `styles/dashboard.css` | Original design, verbatim |
| `styles/dashboard-react.css` | React-only additions (chip, popovers, coming-soon, profile, phone top bar, data badges, Step 2b widgets) |

## 4. Phase 2, Step 2b: Home dashboard ✅ (done 2026-12-14, awaiting owner approval)

Owner-approved decisions, all applied:
1. **Weather:** Open-Meteo is called **directly from the browser** (real data, no key). Phase 3 moves it behind FastAPI by changing only `lib/openMeteo.js` / `context/ForecastContext.jsx`.
2. **NDVI:** the original panel and image are kept, labelled **SIMULATED** three times (header badge, stamp on the image, caption "not a satellite observation of your fields").
3. **Hero:** the reference `hero()` SVG scene ported to JSX. **No external image request.**

What was built (`frontend/src/`):
- `lib/openMeteo.js`: 16-day forecast plus current conditions for `SERVICE_AREA`, `timezone=Asia/Kolkata`, parsing that keeps missing values as `null`.
- `lib/weatherRisk.js`: pure risk rules. Dry spell (<10 mm in 16 days → High, <25 → Medium; outside Jun–Oct capped at Medium), flood (max 3-day rain ≥100 → High, ≥50 → Medium), heat (max ≥40 °C → High, ≥37 → Medium), thunderstorm (WMO code ≥95 within 7 days: 2+ → High, 1 → Medium).
- `lib/format.js`: °C/°F, mm, %, km/h, ₹ (en-IN), dates and months in en-IN / hi-IN / kn-IN.
- `context/ForecastContext.jsx`: **one** fetch shared by Home and the bell. It has loading / error / retry states and **no sample-data fallback**. `Dashboard.jsx` wraps the layout in `<ForecastProvider>`.
- `components/ui/DataBadge.jsx` (LIVE / ESTIMATE / GENERAL GUIDANCE / SIMULATED / YOUR INPUT) and `components/ui/Panel.jsx` (original `.panel > .ph` markup).
- `components/widgets/`:
  - `HeroBanner`: SVG scene plus a "Namaskara, {name} · {village}" greeting.
  - `CropGroupsPanel`: original crop tiles with Sindhanur crops; GUIDANCE badge.
  - `HazardRiskPanel`: top computed risk as the original alert card; ESTIMATE badge; "Estimated from the forecast. Not an official warning."; IMD and KSNDMC links that stay visible even when the weather fails.
  - `SowingCalendarPanel`: replaces "Agriculture Prediction", whose numbers were invented. Shows the general sowing calendar for this month and next; GUIDANCE badge; "confirm with your Raitha Samparka Kendra".
  - `WeatherForecastPanel`: original `wWx`, with a 3/5/7/16-day select, day buttons, the LIVE · Open-Meteo badge with the update time, 4 hazard tabs (no cyclone) and a detail box.
  - `NdviPanel`.
  - `AdvisoryPanel`: 4 original tiles built from the forecast plus general practice; ESTIMATE badge; no cyclone text.
  - Helpers: `WeatherIcons`, `WidgetStatus` (loading/error + Retry), `riskText.js` (`HAZARD_NAMES`, summaries, advice).
- Data files: `data/cropGroups.js`, `data/cropCalendar.js` (general Sindhanur sowing months, crop names in en/hi/kn). Asset: `assets/simulated/ndvi-sample-simulated.jpg` (734×353, 91 KB, extracted from the reference).
- `pages/Home.jsx` rebuilt with the original layout: hero → `.work` → `.g2` (crops, hazards) → `.g3` (sowing, weather, NDVI) → advisory.
- `TopBar.jsx` bell: lists risks above Low (badge, name, one-line summary → `#/hazards`), with a red dot only when a risk is High, the footer "Estimated… not an official warning", and honest loading, error and empty texts.
- `config/navigation.js`: home `ready: true`.
- `i18n/translations.js`: ~90 hi/kn entries added. 6 are `[ref]` (from the original dictionary); the rest are `[new]` and need native-speaker review.
- `styles/dashboard-react.css`: data-badge colours, SIMULATED stamp, notes, error state, bell items, panel headers that wrap, and sowing rows that wrap. `dashboard.css` is untouched.

Validation (2026-12-14):
- `oxlint`: 0 warnings, 0 errors. `vite build` ok (JS 281 KB / 88 KB gzip).
- Logic tests (Node, pure functions plus the live Open-Meteo parse): **33/33 passed**. Live result for Sindhanur on 14 Dec: dry spell **Medium** (0 mm in 16 days, capped outside the monsoon), flood Low, heat Low (34.7 °C max), storm Low.
- Headless Edge against a test API (rollback DB, throwaway farmer) passed all **8 scenarios**:
  - Home at 1280 / 768 / 375 px.
  - 16-day range with day and flood-tab selection.
  - The bell popover.
  - Kannada + dark theme + °F.
  - Open-Meteo blocked (error and Retry in the hazard and weather panels; advisory says "Live weather is unavailable"; bell shows the error; official links still shown).
  - Blocked weather with the bell open on a phone.
  - Results: 0 console errors, no horizontal overflow, every panel has a data badge, and no panel-header overlap in Kannada.
- External hosts contacted: only `fonts.googleapis.com`, `fonts.gstatic.com`, `api.open-meteo.com` (plus the app's own API).
- Afterwards the DB still has **1 farmer** (test data rolled back); `reference/existing-frontend.html` (1,924,160 B) and the root `index.html` (1,923,083 B) are unchanged.

**Still NOT ported from the reference (on purpose):** the `ALERTS0` fake alerts, `sowVerdict()` with its hardcoded cyclone, the `LOCS` districts, "Demo: drought", `FIELDS`, the `CROPS` yield/suitability numbers, random mandi prices, the Unsplash hero, and the fake login.

Next: Step 2c (done, see section 4b).
Later phases: 3 (weather behind FastAPI), 4 (fields + history tables: schema change, needs approval), 5 (suitability, yield, planner), 6 (mandi via Agmarknet), 7 (chatbot, key on the server), 8 (tests, Alembic, deployment).

## 4b. Phase 2, Step 2c: inner pages ✅ (done 2026-12-14, awaiting owner approval)

This step changed only the frontend: **no backend, database schema or auth changes, and no new packages**. All 10 pages planned for "Step 2c" now work and are `ready: true` in `config/navigation.js`. The pages planned for later phases still show ComingSoon on purpose: Agriculture Prediction and Crop Planner (Phase 5), My Fields, Irrigation and Farm History (Phase 4, they need new tables), and Mandi Prices (Phase 6).

| Page (`#/…`) | File | Data and label |
|---|---|---|
| What to Do Today (`today`) | `pages/TodayPage.jsx` + `lib/todayTasks.js` | Today's LIVE weather. Irrigation, spraying (wind >15 km/h or rain ≥40 % → avoid), pest (humidity ≥75 %), fertilizer and heat (≥37 °C) checks are ESTIMATE. The farmer's crop stage from Crop Growth is YOUR INPUT. |
| Crop Groups (`crops`) | `pages/CropGroupsPage.jsx`, `data/crops.js` | 14 Sindhanur crops: season, water need, duration (GENERAL GUIDANCE). Search; tiles pick the group; "Open" goes to the Handbook. No suitability or yield numbers. |
| Hazard Alerts (`hazards`) | `pages/HazardsPage.jsx` | The 4 estimated risks with All/High/Medium/Low filters (ESTIMATE), IMD/KSNDMC links, and how the estimate works. |
| Crop Growth (`growth`) | `pages/CropGrowthPage.jsx`, `data/growthStages.js` | Crop + sowing date (validated: no future date, not over a year past harvest) → stage, progress, timeline and expected harvest, using typical durations. |
| Soil Health (`soil`) | `pages/SoilHealthPage.jsx`, `lib/soil.js`, `data/soilGuide.js` | The form starts **empty** (the original had sample values). Ranges are checked. Ratings use Soil Health Card ranges (N 280–560, P 10–25, K 108–280 kg/ha, OC 0.5–0.75 %). Gives fixes and crops that usually suit the pH. |
| Profit Calculator (`profit`) | `pages/ProfitPage.jsx`, `lib/profit.js` | Farmer's own numbers (area, production and price required; empty costs = ₹0). Shows cost, revenue, profit/loss, cost per acre and break-even price (ESTIMATE). |
| Schemes (`schemes`) | `pages/SchemesPage.jsx`, `data/schemes.js` | PM-KISAN, PMFBY, Soil Health Card, KCC, PM-KUSUM with official `.gov.in` links and "verify before applying"; Kisan Call Centre 1800-180-1551. |
| Advisory (`advisory`) | `pages/AdvisoryPage.jsx` | Category tabs and expandable steps. Forecast-based cards are ESTIMATE, the General card is GUIDANCE. No cyclone card and no fixed fertilizer dose. |
| Handbook (`handbook`) | `pages/HandbookPage.jsx`, `data/handbook.js` | The original en/hi/kn guide for Paddy, Wheat, Sugarcane, Maize and Cotton, with its own language tabs. |
| Weather & Satellite (`weather`) | `pages/WeatherPage.jsx` | LIVE 16-day chart (max temperature / rain / wind), the weather panel and the SIMULATED NDVI panel. The original "30-day outlook" was dropped because the forecast covers 16 days. |

Shared pieces:
- `hooks/useFarmerStorage.js` saves farmer inputs (soil, profit, growth, handbook crop) in **this browser's localStorage only**, under keys `apex:{farmer_id}:…`, and never sends them to the server. They move to PostgreSQL in Phase 4.
- `data/handbook.js`, `growthStages.js`, `soilGuide.js` and `schemes.js` were extracted by script from the reference's trilingual data, so the original wording is kept.
- `CropGroupsPanel` gained optional `selected`/`onSelect` props.
- On Home, the sowing card's "View Details" now opens Crop Groups (it pointed at the Phase 5 page).
- `dashboard-react.css` gained a "Step 2c" block: auto-fit grids, form errors, chart scrolling, task tones, advisory cards and the stage timeline.
- `translations.js`: 131 hi/kn entries per language. 47 are `[ref]` (exact matches from the original `T()` calls); the rest are `[new]` and need native-speaker review.

Validation (2026-12-14):
- `oxlint`: clean. `vite build` ok (JS 348 KB / 108 KB gzip).
- Logic tests: **34/34** new checks pass (soil parsing and ratings, profit validation and arithmetic, today rules, growth stages, data integrity: 3 languages, `.gov.in` https links, no cyclone text). The **33/33** Step 2b checks still pass.
- Backend Phase 1 auth suite: **44/44** (DB rolled back).
- Headless Edge, all with 0 console errors and no horizontal overflow:
  - **39 Step 2c scenarios:**
    - every page at 1280 and 375 px
    - soil: empty submit, out-of-range pH, then a full result
    - profit: missing required fields, then the result (₹12,000 cost / ₹46,000 revenue checked in unit tests)
    - growth: future date rejected; a saved Paddy date shows "43 days, Vegetative growth" on Today
    - crop search for "gram" gives 3 rows, and "Open" goes to the Handbook with Paddy selected
    - hazard filter; advisory expand; weather rain layer with 16 points
    - Kannada on Today and on Soil at 375 px
    - Open-Meteo blocked on Today, Weather, Hazards and Advisory (error + Retry, no fallback data)
    - invalid token → login; refresh keeps `#/profit`
  - **8/8** Step 2b Home scenarios rerun.
  - Hosts contacted: only the app, its API, Google Fonts and `api.open-meteo.com`.
- Afterwards the DB still has **1 farmer**; the reference HTML (1,924,160 B) and the root `index.html` (1,923,083 B) are unchanged.

### Step 2c verification pass (2026-12-14)

Checked the manual-test areas from the Step 2c report with headless Edge against a test API (rollback DB, two throwaway farmers):
- **Farmer data isolation:** Farmer A saved profit, soil and growth values (keys `apex:11:profit|soil|growth`). Farmer B, in the same browser, saw empty forms and no crop on Today. Farmer A saw their own values and "Paddy · 43 days after sowing" again. Inputs are keyed by the authenticated `farmer_id` from `/api/farmers/me` / login.
- **Real login through the UI form** lands on `#/home` with the farmer's own name and village. Sign out removes the token and shows login. A wrong password shows "Invalid phone number or password" and stays on login.
- **Offline → Retry:** with Open-Meteo blocked, Today shows the error. After unblocking, Retry loads the forecast (4 tasks, LIVE badge) without reloading the page.
- **Link audit:** both "View All" links, "View Details", the crop tiles, the advisory tiles and the bell item all open working pages (`#/crops`, `#/hazards`, `#/advisory`). None leads to ComingSoon.
- **Dark mode + Hindi** on Advisory, Profit, Soil and Today (also at 375 px): no untranslated English labels, no overflow.
- **Fixed:** data badges inside Advisory cards were washed out, because the original `.adv span` / `.a-red span` colours overrode the badge colours. Badge selectors are now more specific (`dashboard-react.css`).
- Reruns after the fix: Step 2c browser suite **39/39**, Step 2b Home suite **8/8**, logic **34/34 + 33/33**, backend **44/44**. 0 console errors. The DB still has 1 farmer and the reference files are unchanged.
- Still ComingSoon by design: Agriculture Prediction, Crop Planner (Phase 5); My Fields, Irrigation, Farm History (Phase 4, schema change); Mandi Prices (Phase 6). The profile menu's "My Fields" item opens the Phase 4 ComingSoon page.

## 5. Known issues and notes

- **Nothing is committed yet.** All work is untracked (`git status`: `?? .gitignore`, `?? Apex-OrbitalX/`). `.env` and the venvs are correctly ignored. Commit only when the owner asks.
- Hindi and Kannada strings marked `[new]` in `translations.js` were written by Claude and **need a native-speaker review**. ComingSoon descriptions are English only.
- `components/ProfileCard.jsx` is unused (replaced by `pages/Profile.jsx`); kept because of the no-delete rule.
- `src/index.css`, `assets/hero.png`, `react.svg`, `vite.svg` and `public/favicon.svg` are unused Vite template files; kept for the same reason.
- The login rate limiter is in-memory (resets on restart, one process only). Registration has no rate limit yet.
- The owner had **3 processes listening on port 8000** (probably stale uvicorn servers). Restart the backend cleanly.
- VS Code may show "import could not be resolved": select the `backend/.venv` interpreter.
- Weather risks are **rule-of-thumb estimates** from the forecast (thresholds in section 4), not IMD/KSNDMC warnings, and are labelled that way. The sowing calendar is general guidance only.
- If Open-Meteo is down or blocked, Home shows an error with Retry (no fallback data). Crop groups, sowing guidance and the NDVI sample still render.
- Step 2b test scripts (`test_2b_logic.mjs`, `shoot.mjs` with URL blocking, `make_jobs_2b.mjs`) are in the temporary scratchpad, which may be cleared.
- **Farmer inputs live only in the browser** (localStorage, per farmer id): they are lost if the browser data is cleared and are not shared across devices. Anyone using the same browser profile can read them. Phase 4 moves them to the database (needs schema approval).
- Today, Advisory and Hazards use **rule-of-thumb thresholds** (sections 4 and 4b), labelled ESTIMATE. They are not validated agronomic models.
- Crop Growth covers only the 5 crops with stage data (Paddy, Wheat, Sugarcane, Maize, Cotton), and the Handbook covers the same 5. Other Sindhanur crops show "–" in the Handbook column.
- The Weather chart and the crop table scroll sideways inside their panel on phones (by design; the page itself does not overflow).
- Scheme summaries come from the original prototype and were not re-verified against the current official rules. The page tells farmers to verify them.
- Step 2c test scripts (`test_2c_logic.mjs`, `make_jobs_2c.mjs`) are in the temporary scratchpad.
- No automated test suite is in the repo yet (Phase 8). The Phase 1 and 2a test scripts lived in a temporary scratchpad and may be gone. How they worked, so they can be recreated:
  - **Backend:** FastAPI `TestClient` with `get_db` overridden to a session bound to one connection inside an outer transaction (`join_transaction_mode="create_savepoint"`), rolled back at the end, so the real DB is never changed. Guard the shared connection with a `threading.Lock`.
  - **Browser:** headless Microsoft Edge (`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe --headless=new --remote-debugging-port=…`) driven over the DevTools protocol using Node 24's built-in `WebSocket` (no packages). Navigate to `about:blank` between URLs, because hash-only changes fire no load event.
  - A second Vite dev server is refused while the owner's runs on 5173 (Vite command lock), so tests build with `VITE_API_URL=http://127.0.0.1:8001 npx vite build --outDir <temp>` and serve the result with `python -m http.server`.

## 6. Exact next steps for the new session

1. Read this file. Do not edit `styles/dashboard.css` or `reference/existing-frontend.html`.
2. Baseline: `cd Apex-OrbitalX/frontend && npx oxlint && npx vite build --outDir <temp dir>` (clean on 2026-12-14).
3. Run the app (backend: `.venv/Scripts/python -m uvicorn main:app --reload`; frontend: `npm run dev`) and do the manual browser checks listed in the Step 2c report.
4. Get the owner's approval of Steps 2b and 2c. **Phase 2 is then complete.**
5. The next phase needs owner approval before starting: **Phase 3** (move Open-Meteo behind FastAPI with caching; change only `lib/openMeteo.js` / `ForecastContext`). Phase 4 (fields and history tables) needs a **schema change**, so ask first.
6. Ask the owner before any git commit. Nothing is committed yet.
