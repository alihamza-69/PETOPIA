# Petopia System Architecture

See the [Petopia 3.0 report](Petopia-FYP-Documentation.pdf), [Roman Urdu boarding flow](Petopia-Stay-Roman-Urdu.pdf) and [service diagrams](fyp-diagrams.md#vendor-services-and-review). Pages 12–28 of the report follow the web workflows. Pages 31–32 explain the data and permissions behind the screens.

## High-Level Diagram

```text
Pet Owner / Vendor / Admin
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
   TF-IDF / gte-small / optional Gemini
              |
   Validated AI Results +
   Deterministic Allergy Check
```

## Approved Technology Stack

- **Web Frontend:** React, Vite, TypeScript, Tailwind CSS, `@supabase/supabase-js`
- **Mobile Frontend:** Flutter, Dart, `supabase_flutter`
- **Backend Platform:** Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions)
- **Product ranking** uses TF-IDF for more than four eligible products. Smaller sets can use `gte-small`. Gemini is optional. Host search uses a separate score based on species, preference words and reviews.
- **Local demo** uses Vite on localhost, Supabase, Flutter for Android, and Postman for API testing.

## Key Architectural Decisions

1. **Single Backend for Web & Mobile:** Both clients authenticate against the same Supabase project and read/write the same PostgreSQL tables so accounts and data stay synchronized across devices.
2. **Backend-Enforced Security (RLS):** Frontend role checks are strictly for navigation/UX. Data access boundaries (`owner`, `vendor`, `admin`) are enforced in PostgreSQL Row Level Security policies and Edge Functions.
3. **Safe AI Recommendation Pipeline:** The Gemini API key lives exclusively in Supabase Edge Function secrets. Returned product IDs are verified against approved products in PostgreSQL, and allergy conflicts are checked deterministically in application code.
4. **Price Snapshots on Orders:** `order_items.unit_price_snapshot` stores the product price at order time so historical orders remain accurate when catalog prices change.

## Vendor services and pet stays

Owners can find hosts and book appointments. A vendor can run a store, operate a clinic or offer overnight stays through the same email and password. Each service needs its own approval. The Flutter client still supports its earlier features, including owner appointment requests. The new provider application and boarding screens are on the web.

PostgreSQL checks the signed-in account and the booking state on each transition. The service-files bucket keeps review documents separate from the public room photo. The assigned host can retrieve care instructions and allergy notes during a confirmed or ongoing stay. The owner confirms the final return. A scheduled job checks for late care updates every five minutes. Payments are simulated.
