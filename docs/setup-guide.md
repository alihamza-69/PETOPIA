# Petopia Local Setup Guide

## Prerequisites

- **Git** (`2.x+`)
- **Node.js** (`20+` LTS recommended; verified with `v24.15.0`)
- **Flutter SDK** (for Phase 5 mobile development; add `<flutter>\bin` to `PATH`)
- **Android Studio / Android SDK** (for Android emulator/APK build in Phase 5)
- **Supabase CLI** (optional for Phase 2/6 migrations & Edge Function deployment)
- **Postman** (for API & Edge Function testing in Phase 8)

## 1. Web Setup (`web/`)

```bash
cd web
cp .env.example .env
npm install
npm run dev
```

Fill in `web/.env` with your Supabase project values (safe client-side values only):

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
```

> **Windows PowerShell tip:** If `npm` is blocked by execution policy, use `npm.cmd` (or adjust user execution policy as desired).

## 2. Mobile Setup (`mobile/`)

Will be initialized in Phase 5 once Flutter is added to `PATH` and Android SDK is configured.

Copy `mobile/.env.example` to your local configuration mechanism (e.g., `--dart-define-from-file=.env`) and never commit real credentials.

## 3. Supabase & Gemini Secrets

- Do **not** place `GEMINI_API_KEY`, `service_role` keys, or database passwords in `web/` or `mobile/`.
- Set `GEMINI_API_KEY` only inside **Supabase Dashboard → Edge Functions → Secrets** (or `supabase secrets set GEMINI_API_KEY=...`).

## 4. Deploying Web App to Vercel (Phase 9)

1. Commit and push the repository to GitHub (`main` branch).
2. In Vercel, import `alihamza-69/PETOPIA`.
3. Set **Root Directory** to `web` (Framework Preset: **Vite**).
4. Add Environment Variables:
   - `VITE_SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `<your-publishable-key>`
5. Deploy. `web/vercel.json` handles SPA rewrites so refreshes on `/marketplace`, `/owner/*`, `/vendor/*`, and `/admin/*` work cleanly.
6. In Supabase Dashboard → **Authentication → URL Configuration**, add your Vercel production URL to **Site URL** / **Redirect URLs** so password resets redirect properly.

## 5. Recommended Git Branches

- `main`: stable release branch
- `development`: integration branch
- Feature branches: `feature/auth`, `feature/pet-management`, `feature/marketplace`, `feature/ai-recommendation`, `feature/orders`, `feature/flutter-app`
