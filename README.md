# Petopia

See the [Petopia 2.0 FYP guide](docs/petopia-2.md) for the demo, new workflows, benchmark results and release checks.

**AI-Powered Pet Nutrition Recommendation and Organic Pet Marketplace**  
University Final Year Project (FYP)

## Overview

Petopia is a unified pet-focused platform connecting **Pet Owners**, **Food Vendors**, and **Administrators** across a responsive web app and a mobile app backed by a single Supabase backend.

- **Web App (`web/`):** React + TypeScript + Vite + Tailwind CSS + Supabase JS SDK
- **Mobile App (`mobile/`):** Flutter + Dart + Supabase Flutter SDK
- **Backend (`supabase/`):** Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions)
- **AI Engine** uses local `gte-small` embeddings in Supabase Edge Functions, with optional server-side Gemini.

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
│   │   └── ai-recommendation/  # Product ranking and allergy filtering
│   └── config.toml       # Supabase CLI project configuration
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   ├── setup-guide.md
│   └── testing.md
├── .gitignore
└── README.md
```

## Accounts

Choose Pet owner or Vendor, enter your name, email and password, and sign in on either client.
New accounts open immediately on web and Android. Supabase checks passwords against the existing accounts in `auth.users`. The linked `public.profiles` table stores profile details and roles.
Email ownership is not verified on signup. Password recovery still uses email. See [Auth settings](docs/setup-guide.md#4-signup-and-password-recovery).
A vendor account still needs administrator review before publication.

## Local Setup

On the configured Windows PC, double-click `start-local.cmd` to start Supabase and [Petopia](http://localhost:5173).

See [docs/setup-guide.md](docs/setup-guide.md) for step-by-step instructions.

### Security Reminder

- Never commit `.env` files, `GEMINI_API_KEY`, database passwords, or `service_role` keys.
- Only use the Supabase Project URL and publishable/anon key in client apps (`web/` and `mobile/`).
- Store `GEMINI_API_KEY` exclusively in **Supabase Edge Function Secrets**.
