# Petopia System Architecture

## High-Level Diagram

```text
Pet Owner / Food Vendor / Admin
              |
      +-------+-------+
      |               |
React Website   Flutter Mobile App
  (web/)            (mobile/)
      |               |
      +-------+-------+
              |
           Supabase
   +----------+----------+
   |          |          |
  Auth   PostgreSQL   Storage
              |
       Row Level Security
              |
        Edge Functions
   (ai-recommendation, etc.)
              |
       gte-small / optional Gemini
              |
   Validated AI Results +
   Deterministic Allergy Check
```

## Approved Technology Stack

- **Web Frontend:** React, Vite, TypeScript, Tailwind CSS, `@supabase/supabase-js`
- **Mobile Frontend:** Flutter, Dart, `supabase_flutter`
- **Backend Platform:** Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions)
- **Product ranking** uses the Edge Runtime's local `gte-small` model or a configured Gemini API.
- **Local demo** uses Vite on localhost, Supabase, Flutter for Android, and Postman for API testing.

## Key Architectural Decisions

1. **Single Backend for Web & Mobile:** Both clients authenticate against the same Supabase project and read/write the same PostgreSQL tables so accounts and data stay synchronized across devices.
2. **Backend-Enforced Security (RLS):** Frontend role checks are strictly for navigation/UX. Data access boundaries (`owner`, `vendor`, `admin`) are enforced in PostgreSQL Row Level Security policies and Edge Functions.
3. **Safe AI Recommendation Pipeline:** The Gemini API key lives exclusively in Supabase Edge Function secrets. Returned product IDs are verified against approved products in PostgreSQL, and allergy conflicts are checked deterministically in application code.
4. **Price Snapshots on Orders:** `order_items.unit_price_snapshot` stores the product price at order time so historical orders remain accurate when catalog prices change.
