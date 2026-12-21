# Petopia Local Setup Guide

## Prerequisites

- **Git** (`2.x+`)
- **Node.js** (`20+` LTS recommended; verified with `v24.15.0`)
- **Flutter 3.50+** with Dart 3.12+ on your PATH
- **Android Studio / Android SDK** (for Android emulator/APK build in Phase 5)
- **Supabase CLI** (optional for Phase 2/6 migrations & Edge Function deployment)
- **Postman** (for API & Edge Function testing in Phase 8)

## 1. Start Petopia locally

On the configured Windows PC, double-click `start-local.cmd` in the project root.
It starts the local Supabase stack in the `PetopiaLocal` WSL distribution, then opens
[the login page](http://localhost:5173/login). Keep the Vite window open.
The launcher starts the database, authentication, REST, storage, mail and Edge Functions.
Open [AI Recommendations](http://localhost:5173/owner/recommendations) as a pet owner.
The first request can take longer while the Edge Runtime downloads the embedding model.
Check the latest history card for `gte-small`. The model ranks product text against the pet
profile. Product labels and ingredient checks determine which items are eligible.
If the model is unavailable, the card says **Catalog filters**. This mode has no AI ranking.

The PetopiaLocal WSL installation uses the CPU library `libonnxruntime.so.1` from
`onnxruntime-node@1.23.2` in `/home/petopia/.local/lib`. Its Edge Runtime v1.82.0
loads the library through a `libonnxruntime.so` symlink under the runtime's `lib`
directory. If a new runtime lacks that library, set `ORT_DYLIB_PATH` to its absolute
path in the runtime environment and restart the local services.
Gemini is optional. Only configure its secret if you intend to send the selected pet
profile and product details to Google for ranking.

On another machine with the Supabase CLI and Docker, run `supabase start` in the
repository root. Use the resulting local API URL and publishable key in
`web/.env.development.local`. Vite reads this file ahead of `web/.env` in development.

```bash
cd web
npm ci
npm run dev
```

Example for `web/.env.development.local`

```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
```

> **Windows PowerShell tip:** If `npm` is blocked by execution policy, use `npm.cmd` (or adjust user execution policy as desired).

## 2. Mobile Setup (`mobile/`)

For Android debugging, connect a device with USB debugging enabled or start an emulator.
Use `mobile/.env.local` with the same local values as the web app, removing the
`VITE_` prefix from both variable names. This file is already configured on this PC.

```sh
cd mobile
adb reverse tcp:54321 tcp:54321
flutter run --dart-define-from-file=.env.local
```

## 3. Supabase & Gemini Secrets

- Do **not** place `GEMINI_API_KEY`, `service_role` keys, or database passwords in `web/` or `mobile/`.
- Set `GEMINI_API_KEY` only inside **Supabase Dashboard → Edge Functions → Secrets** (or `supabase secrets set GEMINI_API_KEY=...`).

## 4. Signup and password recovery

Both clients use Supabase email and password sign-in. Local Supabase reads
`auth.email.enable_confirmations = false` from `supabase/config.toml`.
For hosted Petopia, open [Authentication → Sign In / Providers](https://supabase.com/dashboard/project/aushxavtyjgfumocblgk/auth/providers),
allow new signups and leave **Confirm email** off for immediate access. Emails are unverified, so do not rely on email ownership for vendor approval.
Deploying web or Android code does not change hosted Auth settings. Avoid pushing the entire
local config to production because it contains localhost redirect URLs.

Set the hosted Site URL to `https://petopia-sandy.vercel.app` and allow
`https://petopia-sandy.vercel.app/login` for signup confirmation and
`https://petopia-sandy.vercel.app/reset-password` for password recovery.
Use the same project URL and publishable key in both production clients.
For development use the local service on both clients. Test accounts and hosted accounts are separate.
Verify immediate signup locally and on hosted Petopia. Also test logout, login, and password recovery.
Email is still used for password resets. Accounts created while confirmation was required may need recovery.

## 5. Release and test

- From `web/`, run `npm ci` and `npm run build`. Publish `dist/` with the production Vite environment.
- With Chrome, the dev server on localhost:5173 and local Supabase running, use `npm run test:local`.
  It creates local owner and vendor test accounts and records. Set `TEST_CATALOG=1` to additionally
  place a local order and generate suggestions. This needs approved stock and the local Edge Function.
- From `mobile/`, run `flutter pub get`, `flutter analyze` and `flutter test --dart-define-from-file=.env.local`.
  Without local settings, the network tests skip and the widget and cart tests still run.
- For release signing, set `PETOPIA_SIGNING_PROPERTIES` to a private properties file with
  `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. The keystore path is relative to that file.
  On this PC the default location is `%LOCALAPPDATA%/Petopia/signing/key.properties`.
  Keep the keystore and credentials outside the repository.
- Run `flutter build apk --release --dart-define-from-file=.env` with the public production config.
  Verify `build/app/outputs/flutter-apk/app-release.apk` with `apksigner verify --verbose`.
