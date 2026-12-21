# Petopia Testing Checklist

This document tracks verification across all implementation phases.

## Phase 1 — Foundation
- [x] Git repository linked to `https://github.com/alihamza-69/PETOPIA.git` on `main` (root flattened, no nested `PETOPIA/PETOPIA`)
- [x] React + Vite + Tailwind + TypeScript installs and builds cleanly
- [x] `.gitignore` excludes all `.env`, keystores, and secret files
- [x] Environment templates (`web/.env.example`, `mobile/.env.example`) contain placeholders only

## Phase 2 — Supabase Database, Auth, RLS & Storage
- [x] SQL migrations written (`00001`–`00004`) + safe `seed.sql`
- [x] Migrations executed in Supabase (`aushxavtyjgfumocblgk`) via Supabase MCP
- [x] `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` added to local gitignored `web/.env`
- [x] All 8 tables verified with `rls_enabled = true`, 3 storage buckets configured, 6 categories seeded
- [x] Security & performance advisors reviewed (0 errors)
- [x] End-to-end `anon` grant & RLS smoke test passed (6 categories readable, `pets` blocked)

## Phase 3 & 4 — Core Workflows & React Website
- [x] Explicit least-privilege Data API grants migration (`00005_data_api_grants.sql`) applied
- [x] AuthContext (login, register owner/vendor, logout, forgot/reset password, role guards)
- [x] CartContext + COD checkout wired to server-validated `create_order_cod` RPC
- [x] Public pages: Home, About, Marketplace (search & category filter), Product Details
- [x] Owner Dashboard: Overview, Pets CRUD (with private image upload/signed URLs), AI page shell, Cart, Orders, Profile
- [x] Vendor Dashboard: Overview, Vendor Profile, Products CRUD (image upload, status, rejection reason), Orders
- [x] Admin Dashboard: Stats, Product Approvals, Vendors, Categories CRUD, Orders, Users
- [x] TypeScript (`tsc -b`) and Vite production build pass with 0 errors

## Phase 5 — Flutter Mobile Application
- [x] Shared models, Supabase `ApiService`, `CartController`, theme & formatters implemented
- [x] Auth screen (login, owner/vendor register, forgot password) & role-based `HomeShell`
- [x] Owner screens (Marketplace, Product Details, Pets CRUD + image upload, AI Picks, Cart, COD Checkout, Orders, Profile)
- [x] Vendor screens (Store Profile, Products CRUD + image upload + rejection reason, Orders)
- [x] Admin screens (Stats, Product Approvals, Vendors, Categories, Orders)
- [x] `mobile/.env` confirmed gitignored via `.gitignore`
- [x] Error handling (`try/catch` + snackbar feedback) added across all mutating actions
- [ ] Run `flutter upgrade`, `flutter create`, `flutter pub get`, `flutter analyze`, and Android APK test (blocked locally: installed SDK is Flutter `3.16.9` / Dart `3.2.6`, `git` missing from cmd `PATH`, Android SDK not installed)

## Phase 6 — Gemini AI Edge Function
- [x] `ai-recommendation` Edge Function deployed (`ACTIVE`, `verify_jwt: true`)
- [x] Validates product IDs against approved in-stock catalog (rejects invented IDs)
- [x] Independent deterministic allergy conflict check & unknown-ingredient warning
- [x] React UI wired with recommendation cards, allergy block badges, and history
- [ ] `GEMINI_API_KEY` set in Supabase Edge Function Secrets & live end-to-end call tested

## Phase 8 — Integration Testing & Deployment Prep
- [x] Live `anon` REST probe passed: `categories` returned 6 rows, `products` returned 0 approved rows, `pets` blocked with HTTP `401`
- [x] Live Edge Function probe verified JWT gate (`401` without header); detected `GEMINI_API_KEY` not yet set (`503`)
- [x] Hardened `ai-recommendation/index.ts` locally to authenticate caller before checking `GEMINI_API_KEY` (redeploy needed after setting secret)
- [x] Production `web/` build verified (`tsc -b && vite build`, 0 errors, 0 warnings, `npm audit --omit=dev`: 0 vulnerabilities)
- [x] Code audit bugs fixed: profile load retry/error state, cart cleared on sign-out, stock guard on `addToCart`, admin stats error checking, product detail reset on ID change, quantity clamping, disabled status dropdown for cancelled orders, placeholder/error state polish
- [x] Unused placeholder files removed (`web/src/assets/.gitkeep`, `web/src/hooks/.gitkeep`, `supabase/migrations/README.md`)
- [x] 12-case auto-rolling-back SQL test suite written ([supabase/tests/rls_and_rpc_tests.sql](../supabase/tests/rls_and_rpc_tests.sql))
- [x] Postman collection created ([docs/postman_collection.json](./postman_collection.json))
- [x] Vercel SPA rewrite config added (`web/vercel.json`)
- [x] Mermaid ERD added to [docs/database-schema.md](./database-schema.md)
- [x] Viva defense notes created ([docs/viva-guide.md](./viva-guide.md))
- [x] Deployed React website to Vercel production: https://petopia-sandy.vercel.app (`READY`, HTTP `200` on `/`, `/marketplace`, `/about`, `/login`)
- [x] `web/.env` & `mobile/.env` confirmed gitignored; secret scan clean (0 leaked secrets)
- [ ] Browser E2E visual check (blocked locally: Chrome remote debugging port not enabled)
- [ ] Run `supabase/tests/rls_and_rpc_tests.sql` in Supabase SQL Editor and confirm `ALL_12_INTEGRATION_TESTS_PASSED_AND_ROLLED_BACK`
- [ ] Set `GEMINI_API_KEY` in Supabase Edge Function Secrets & redeploy `ai-recommendation` (reconnect Supabase MCP or use CLI)
- [ ] Add `https://petopia-sandy.vercel.app/**` to Supabase Auth Redirect URLs
- [ ] Upgrade Flutter SDK (`3.16.9` → `3.33+`), install Android SDK, run `flutter analyze`, and build Android APK
