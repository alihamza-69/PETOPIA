# Petopia Database Schema Plan

PostgreSQL schema managed through version-controlled migrations in `supabase/migrations/` (implemented in **Phase 2**).

## Core Tables

| Table | Purpose | Key Relationships |
|---|---|---|
| `profiles` | User profile & role (`owner`, `vendor`, `admin`) | `id` → `auth.users(id)` |
| `vendor_profiles` | Vendor business details & approval status | `user_id` → `profiles(id)` |
| `pets` | Owner pet profiles (species, breed, age, weight, allergies, dietary preferences) | `owner_id` → `profiles(id)` |
| `categories` | Product categories managed by admins | — |
| `products` | Vendor food listings, ingredients, nutrition info, price, stock, approval status | `vendor_id` → `vendor_profiles(id)`, `category_id` → `categories(id)` |
| `orders` | Customer orders (COD demo checkout, totals, status) | `owner_id` → `profiles(id)` |
| `order_items` | Line items with `unit_price_snapshot` & `subtotal` | `order_id` → `orders(id)`, `product_id` → `products(id)` |
| `ai_recommendations` | Stored AI recommendation outputs, referenced product IDs & disclaimer | `owner_id` → `profiles(id)`, `pet_id` → `pets(id)` |

## Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1"
    PROFILES ||--o| VENDOR_PROFILES : "vendor details"
    PROFILES ||--o{ PETS : "owns"
    PROFILES ||--o{ ORDERS : "places"
    PROFILES ||--o{ AI_RECOMMENDATIONS : "receives"
    PETS ||--o{ AI_RECOMMENDATIONS : "subject of"
    VENDOR_PROFILES ||--o{ PRODUCTS : "lists"
    CATEGORIES ||--o{ PRODUCTS : "classifies"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    PRODUCTS ||--o{ ORDER_ITEMS : "ordered as"
```

## Migration Files (`supabase/migrations/`)

1. `00001_initial_schema.sql` — All 8 core tables, foreign keys, `CHECK` constraints, indexes, and `updated_at` triggers.
2. `00002_auth_and_rls.sql` — `handle_new_user()` Auth trigger, privilege-escalation guard triggers, `is_admin()`/`current_vendor_id()`/`vendor_has_order()` helpers, and RLS policies on every table.
3. `00003_storage_buckets.sql` — `pet-images` (private), `product-images` (public read), and `vendor-images` (public read) buckets with 5 MB image-only limits and RLS policies.
4. `00004_order_checkout_rpc.sql` — `create_order_cod()` atomic server-side checkout RPC (price snapshot, approval check, stock deduction) and `update_order_status_by_vendor()`.
5. `00005_data_api_grants.sql` — Explicit least-privilege Data API grants for `anon` and `authenticated`.
6. `supabase/seed.sql` — Safe demonstration categories and instructions to promote the first admin user.
