# Petopia Mobile App (Flutter)

Flutter mobile application sharing the exact same Supabase backend, authentication, PostgreSQL database, RLS policies, Storage buckets, and `ai-recommendation` Edge Function as the React website.

## Implemented Features (`lib/`)

- **Auth (`auth_screen.dart`):** Login, Owner/Vendor registration, Forgot password, session persistence.
- **Role-Based Navigation (`home_shell.dart`):** Automatically routes `owner`, `vendor`, and `admin` accounts from `public.profiles`.
- **Owner (`marketplace_screen.dart`, `owner_screens.dart`):**
  - Browse approved marketplace products, search & category filters, product details
  - Pet profile CRUD with private `pet-images` upload & signed URL display
  - AI Nutrition Recommendations (calls `ai-recommendation` Edge Function, shows allergy warnings & history, blocks cart add on conflict)
  - Cart, Cash on Delivery (COD) checkout via server-validated `create_order_cod` RPC, Order history
  - Profile management
- **Vendor (`vendor_screens.dart`):**
  - Vendor business profile & approval status
  - Product CRUD with `product-images` upload, approval status & rejection reason display
  - Relevant customer orders & permitted status updates
- **Admin (`admin_screens.dart`):**
  - Overview stats (users, pending vendors, pending products, total orders)
  - Product approvals/rejections (with required reason)
  - Vendor approvals/rejections
  - Category management (add/delete)
  - Order monitoring & status updates

## Local Setup & Android Run

> **Environment Note:** This project targets modern **Flutter (3.33+)** / **Dart (3.4+)** with `supabase_flutter: ^2.10.0` (`publishableKey`). If your machine currently has an older SDK (e.g., Flutter 3.16.9 / Dart 3.2.6), upgrade first with `flutter upgrade`, make sure `C:\flutter\bin` and `C:\Program Files\Git\cmd` are in `PATH`, and install the Android SDK via Android Studio.

```powershell
cd mobile

# 1. Verify Flutter & Android SDK
flutter doctor

# 2. Generate native Android/platform folders (preserves lib/ & pubspec.yaml)
flutter create --org com.petopia --project-name petopia_mobile .

# 3. Copy .env.example to .env and fill in safe client keys only:
#    SUPABASE_URL=...
#    SUPABASE_PUBLISHABLE_KEY=...
Copy-Item .env.example .env

# 4. Install dependencies & analyze
flutter pub get
flutter analyze

# 5. Run on emulator or physical Android device
flutter run --dart-define-from-file=.env

# 6. Build APK for FYP demonstration
flutter build apk --release --dart-define-from-file=.env
```

> **Security:** Never commit `mobile/.env` (already excluded by `.gitignore`) and never place `GEMINI_API_KEY`, DB passwords, or `service_role` keys in the mobile app.
