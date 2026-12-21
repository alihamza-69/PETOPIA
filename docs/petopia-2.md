# Petopia 2.0 release and FYP guide

See the [domain, sequence and state diagrams](fyp-diagrams.md).

## Demo route

1. Start at the [public label explorer](https://petopia-sandy.vercel.app/research). Change species, include a term and exclude another. Choose a record to inspect the source. This dataset is separate from inventory.
2. Register as an owner. In **My Pets**, record a cat with a known allergy. Open **Care journal**, add two dated weights, a meal plan, a vaccine reminder, a refill and an expense. Inspect the chart and monthly total. The QR contains pet ID, species and name. The PDF printout may include private records, so use a simulated profile.
3. Use **Label scanner & assistant**. Scan a clear English ingredients panel, correct transcription mistakes, check the known terms and save the reviewed text. Ask about scheduled care. The browser downloads OCR resources on first use. Assistant routing uses keyword matching. Food questions invoke the recommendation service.
4. Use two approved vendor accounts in a separate demo environment. Create products with species, pack weight, stock and ingredient details. An admin approves the submissions. Compare three listings, save one, then use a coupon at checkout. Each shop receives one order linked by the same checkout ID. Confirm, process, ship and deliver. Test a review, invoice and return request.
5. Apply as a clinic under **Vet appointments**. Use a different administrator account for approval, then publish a future slot. Request the slot from an owner account. Verify the clinic can confirm the request and the same slot cannot be booked twice. Only simulated schedules should be used. Clinic permissions are attached to an approved account, not a separate signup role.
6. Publish a community story and reply. Report the post from a second account. Demonstrate moderation, announcements and the audit log from **Insights & operations**. Lost and found posts support approximate area links. Do not publish private contact information.
7. On Android, use the heart icon for the care journal, camera OCR and booking. Verify cross-device entries. The web UI provides advanced administration and comparison.

## System boundaries

```mermaid
flowchart LR
  Web[React web] --> Auth[Supabase Auth]
  App[Flutter Android] --> Auth
  Web --> OCR[Browser OCR]
  App --> ML[Android Latin OCR]
  Auth --> DB[(PostgreSQL with RLS)]
  DB --> N[Realtime notifications]
  DB --> O[Vendor orders and timeline]
  DB --> V[Appointments and unique slots]
  Web --> AI[Authenticated recommendation function]
  App --> AI
  AI --> DB
  AI --> E[gte-small or optional Gemini]
  Web --> S[Private records bucket]
```

- Migrations 00006–00008 add care records, clinic access, community, catalog metadata, checkout history, coupon and return management, operational notifications and moderation audit logs.
- COD checkout uses row locks, validates eligible vendors and expiry, then calls the existing server-side price calculation for each shop in one database transaction. The legacy mobile function returns the first order ID. Owners can view all orders through order history.
- The account email is unverified on signup. Never rely on it alone to approve a clinic. The medical document bucket is owner-only and private. Opening a file requests a 90-second signed URL.
- Reminders are visible inside the application. Background device alarms are not enabled. Realtime notifications cover orders, bookings and product approval changes.
- Approval of a listing does not certify nutrition or organic status. Blank ingredient information blocks recommendations. Text comparisons can miss aliases, untranslated claims, contamination and incomplete labels.

## Research method

The [Open Pet Food Facts export](https://static.openpetfoodfacts.org/data/en.openpetfoodfacts.org.products.csv.gz) contributed 549 categorized records after deduplication and ingredient vocabulary filtering. Credit goes to Open Pet Food Facts contributors. The [derived data](../web/public/label-features.json) includes the original archive SHA-256 and is distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Only codes, species and selected terms are retained. Do not interpret a missing term as evidence of absence.

From web, use Node 24 and run `node tests/catalog.mjs` to regenerate the derived file from the current export. Pass a local compressed archive path to use a fixed snapshot. Run `node tests/evaluation.mjs` for the benchmark.

| Offline method | Proxy precision at 5 |
| --- | ---: |
| Literal keyword | 0.9987 |
| Normalized binary TF-IDF cosine | 1.0000 |
| Hybrid using TF-IDF in place of semantic scores | 1.0000 |

The 152 synthetic queries combine species, one preferred term and a different exclusion. Only queries with at least five eligible positives are evaluated. Relevance is defined by normalized term presence, which is also used by the ranking algorithms. This deliberately simple regression benchmark has a ceiling effect. It cannot establish generalization, clinical accuracy, user satisfaction or improvement over a language model. A separate blinded relevance study and an OCR transcription study remain outstanding.

Live ranking scans approved inventory in pages of 250, checks availability, species, expiry and allergy mentions, then shortlists 30 candidates by token overlap and feedback. For more than four eligible products, the hosted service uses binary TF-IDF cosine similarity across all eligible listings to avoid per-item inference limits. For smaller sets it can run gte-small. In both cases similarity gets 55 parts, preference overlap 35 and recorded feedback 10. Missing components are omitted and weights renormalized. The service falls back to deterministic scoring on timeout. Gemini, if configured, ranks a shortlist independently. Its displayed match score is calculated from preference and feedback, not medical confidence.

## Verification and deployment

Run `npm ci` and `npm run test:workspace` in web with Chrome and the documented public environment variables. This runs TypeScript, a production build, PGlite migrations, policy and transaction tests, benchmark assertions and browser tests with mocked responses at 375 and 1280 pixels. Set TEST_OCR=1 when running the workspace test to include recognition of a synthetic English image with real browser OCR. This check requires internet access to the OCR resources. PGlite simulates Auth and Storage schemas. Hosted policies and actual devices require separate checks. Run Flutter analysis, tests and the signed release build from mobile per the setup guide.

For the existing Supabase production project only, `node supabase/prepare-hosted.mjs` prints a temporary CLI work directory with migration versions matching hosted history. Pass it as `--workdir` to `supabase db push --dry-run` and inspect the project reference and pending files before applying. Never replay the original schema over production. For a clean local database use the numbered migrations directly. Deploy ai-recommendation with JWT verification. Publish the web directory to the existing Vercel project using production Vite variables.

If web deployment fails, restore the previous Vercel build. The original checkout signature and existing columns are retained. Keep new data in place and apply corrective forward migrations for database issues. Never reset production. Check the function health, admin audit log, permission errors and transaction totals after rollout.
