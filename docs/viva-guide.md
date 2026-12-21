# Petopia Viva & Architecture Defense Notes

Quick reference for explaining key implementation and security decisions during the FYP viva.

## 1. Why Supabase as Single Backend?
- One unified backend serves both the **React website** (`web/`) and **Flutter mobile app** (`mobile/`): same Auth accounts, PostgreSQL tables, RLS policies, Storage buckets, and Edge Functions.
- Eliminates duplicate Express/Node APIs, reduces attack surface, and keeps the project manageable.

## 2. How Role-Based Security Is Enforced (Never Frontend-Only)
- Client routes (`ProtectedRoute.tsx` / `HomeShell`) only improve UX; **PostgreSQL Row Level Security (RLS)** is the real boundary.
- `handle_new_user()` trigger blocks self-assignment of `admin` during signup (coerces anything except `vendor` to `owner`).
- Guard triggers (`prevent_profile_role_change`, `prevent_vendor_self_approval`, `prevent_product_self_approval`) stop non-admins from escalating roles or self-approving listings even via raw REST API calls.
- Explicit least-privilege Data API grants (`00005_data_api_grants.sql`) ensure `anon` can only `SELECT` public catalog tables (`categories`, `vendor_profiles`, `products`), and RLS hides pending/rejected listings.

## 3. How Order Totals & Prices Stay Tamper-Proof
- Clients cannot `INSERT` directly into `orders` or `order_items`.
- Checkout calls the atomic PostgreSQL RPC `create_order_cod()`, which:
  1. Locks each product row (`FOR UPDATE`).
  2. Verifies `approval_status = 'approved'` and sufficient `stock_quantity`.
  3. Deducts stock atomically.
  4. Copies the authoritative catalog price into `order_items.unit_price_snapshot`.
  5. Computes `subtotal` and `orders.total_amount` strictly on the server.
- Future price edits never alter historical orders.

## 4. Why the Gemini AI Recommendation Flow Is Safe
- `GEMINI_API_KEY` lives **exclusively** in Supabase Edge Function Secrets — never in React, Flutter, or Git.
- `ai-recommendation` verifies the caller's JWT (`verify_jwt: true`) and queries the selected pet with the caller's JWT so RLS prevents accessing another user's pet.
- Only **approved, in-stock** catalog products are sent to Gemini.
- **Anti-hallucination check:** Every returned `product_id` is matched against the real approved catalog `Map`; invented/unapproved IDs are discarded.
- **Independent allergy check:** Server-side code parses the pet's allergies and regex-matches product ingredients/names independently of Gemini. Missing ingredients trigger an explicit unconfirmed-suitability warning.
- Output always includes a non-veterinary disclaimer and is saved to `ai_recommendations` via service role (clients have `SELECT`-only access).

## 5. Storage Privacy
- `pet-images`: **private** bucket (5 MB, JPEG/PNG/WebP). Files live under `<auth.uid()>/...` and are displayed via short-lived signed URLs.
- `product-images` & `vendor-images`: public-read buckets with owner-scoped write policies.

## 6. Testing Evidence
- `supabase/tests/rls_and_rpc_tests.sql`: 12 automated PostgreSQL integration assertions wrapped in an auto-rolling-back subtransaction.
- `docs/postman_collection.json`: API & Edge Function smoke-test collection for Postman.
- `docs/testing.md`: Phase-by-phase verification checklist.
