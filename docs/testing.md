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
- [x] Owner Dashboard: Overview, Pets CRUD (with private image upload/signed URLs), AI recommendations, Cart, Orders, Profile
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
- [x] Flutter 3.50.3 and Android SDK installed. Migrated to `material_ui`. `flutter analyze` reports no issues.
- [ ] Install the release APK on Android and test sign-in and navigation.

## Phase 6 — AI Edge Function
- [x] Local Chrome tests generated and reloaded `gte-small` recommendations for a cat and a dog.
- [x] Verified private pet access, invalid IDs, ingredient exclusion and no saved history when no products qualify.
- [x] Verified profile edits, private pet image uploads, pet removal, local password recovery and sign-in with the new password.
- [x] Verified vendor registration and approval, product submission, publication, COD checkout, stock deduction and order status across all three roles.
- [x] `ai-recommendation` Edge Function deployed (`ACTIVE`, `verify_jwt: true`)
- [x] Validates product IDs against approved in-stock catalog (rejects invented IDs)
- [x] Independent deterministic allergy conflict check & unknown-ingredient warning
- [x] React UI wired with recommendation cards, allergy block badges, and history
- [ ] Deploy the updated recommendation function and test it against hosted catalog data. Gemini is optional.

## Phase 8 — Integration Testing & Deployment Prep
- [x] Live `anon` REST probe passed: `categories` returned 6 rows, `products` returned 0 approved rows, `pets` blocked with HTTP `401`
- [x] Live Edge Function probe verified JWT gate (`401` without header); detected `GEMINI_API_KEY` not yet set (`503`)
- [x] Hardened `ai-recommendation/index.ts` locally to authenticate caller before checking `GEMINI_API_KEY` (redeploy needed after setting secret)
- [x] Production `web/` build verified (`tsc -b && vite build`, 0 errors, 0 warnings, `npm audit --omit=dev`: 0 vulnerabilities)
- [x] Code audit bugs fixed: profile load retry/error state, cart cleared on sign-out, stock guard on `addToCart`, admin stats error checking, product detail reset on ID change, quantity clamping, disabled status dropdown for cancelled orders, placeholder/error state polish
- [x] Unused placeholder files removed (`web/src/assets/.gitkeep`, `web/src/hooks/.gitkeep`, `supabase/migrations/README.md`)
- [x] 12-case auto-rolling-back SQL test suite written ([supabase/tests/rls_and_rpc_tests.sql](../supabase/tests/rls_and_rpc_tests.sql))
- [x] Postman collection created ([docs/postman_collection.json](./postman_collection.json))
- [x] Mermaid ERD added to [docs/database-schema.md](./database-schema.md)
- [x] Viva defense notes created ([docs/viva-guide.md](./viva-guide.md))
- [x] `web/.env` & `mobile/.env` confirmed gitignored; secret scan clean (0 leaked secrets)
- [x] Chrome on localhost passed owner and vendor signup, login in new sessions, and pet creation and retrieval.
- [x] Dart Supabase client passed both role logins and pet visibility checks against localhost.
- [x] Local `supabase/tests/rls_and_rpc_tests.sql` returned `ALL_12_INTEGRATION_TESTS_PASSED_AND_ROLLED_BACK`.
- [x] Run `node tests/email-confirmation.mjs` in web after building to check both roles with mocked signup responses.
- [x] Hosted owner signup opened the dashboard immediately. Logout, rejection of a wrong password and login with the correct password passed. The temporary account was removed.
- [x] Six Flutter tests passed with the local service, covering the small-screen auth form, cart and both account roles.
- [x] Chrome exercised immediate signup, session persistence, logout, login, search and profile creation on localhost.
- [x] Build a signed Android APK from `mobile/` with `flutter build apk --release --dart-define-from-file=.env` and verify its signature with `apksigner verify --verbose`.
