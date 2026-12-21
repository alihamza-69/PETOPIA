# Petopia

**AI-Powered Pet Nutrition Recommendation and Organic Pet Marketplace**  
University Final Year Project (FYP)

## Overview

Petopia is a unified pet-focused platform connecting **Pet Owners**, **Food Vendors**, and **Administrators** across a responsive web app and a mobile app backed by a single Supabase backend.

- **Web App (`web/`):** React + TypeScript + Vite + Tailwind CSS + Supabase JS SDK
- **Mobile App (`mobile/`):** Flutter + Dart + Supabase Flutter SDK
- **Backend (`supabase/`):** Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions)
- **AI Engine:** Google Gemini API called exclusively from Supabase Edge Functions

## Team Responsibilities

| Member | Focus Area |
|---|---|
| **Ali Hamza** | AI Integration & System Coordination (Gemini, Edge Function, validation, allergy conflict checks, testing) |
| **Ammar Ishfaq** | Backend & Database (Supabase, PostgreSQL schema, Auth, RLS, vendor/product/order data ops) |
| **Abu Hurarah** | Frontend & Mobile (React website, Flutter app, UI components, role-based screens) |

## Repository Structure

```text
PETOPIA/
├── web/                  # React + Vite + Tailwind CSS + TypeScript
├── mobile/               # Flutter mobile application (Android MVP)
├── supabase/
│   ├── migrations/       # Version-controlled PostgreSQL migrations
│   ├── functions/
│   │   └── ai-recommendation/  # Gemini AI recommendation Edge Function
│   └── config.toml       # Supabase CLI project configuration
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   ├── setup-guide.md
│   └── testing.md
├── .gitignore
└── README.md
```

## Implementation Phases

- [x] **Phase 1:** Repository & project foundation
- [x] **Phase 2:** Supabase database, Auth, RLS, Storage & seed data
- [x] **Phase 3:** Shared core backend workflows (profiles, pets, categories, vendor submissions, admin approval, Data API grants)
- [x] **Phase 4:** React website (public pages + owner, vendor & admin dashboards)
- [x] **Phase 5:** Flutter mobile application code complete (needs modern Flutter SDK + Android SDK for `flutter create`, `pub get`, and APK build)
- [x] **Phase 6:** Google Gemini AI recommendation Edge Function & allergy conflict validation
- [x] **Phase 7:** Cart, COD demo checkout & order management (integrated in web app)
- [x] **Phase 8:** Integration test suite, Postman collection & live REST/Edge probes complete
- [x] **Phase 9:** React website deployed live to Vercel ([petopia-sandy.vercel.app](https://petopia-sandy.vercel.app)); Android APK awaiting local Flutter SDK upgrade

## Live Deployment

- **Web App (Vercel Production):** https://petopia-sandy.vercel.app
- **Supabase Project:** `aushxavtyjgfumocblgk` (`eu-north-1`)

## Local Setup

See [docs/setup-guide.md](docs/setup-guide.md) for step-by-step instructions.

### Security Reminder

- Never commit `.env` files, `GEMINI_API_KEY`, database passwords, or `service_role` keys.
- Only use the Supabase Project URL and publishable/anon key in client apps (`web/` and `mobile/`).
- Store `GEMINI_API_KEY` exclusively in **Supabase Edge Function Secrets**.
