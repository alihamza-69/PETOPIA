# Petopia · FYP walkthrough

Use fictional accounts and sample addresses. Orders do not trigger payments, shipping or real clinic bookings. The demo includes simulated activity and actual output from the live recommendation function. Keep login files off the projector.

## Before the presentation

Open the [marketplace](https://petopia-sandy.vercel.app/marketplace) and [login](https://petopia-sandy.vercel.app/login) in separate browser profiles. Sign in as Ayesha Malik, Umar Sabir and the administrator. Use another profile for the veterinarian. Ordinary tabs share a login. Keep a connection available for Supabase and the browser OCR model.

## Petopia Stay and provider applications

Use separate browser profiles for these fictional accounts. The same email/password login serves every role.

- **Ayesha Malik** can open Pet stays → My stays to see Luna at Willow Cat Lodge. Use dates after her current stay for a fresh booking. Choose a pet without an overlapping reservation for a same-day handover.
- **Umar Sabir** can open My services to switch between the Pawloom shop and Willow Cat Lodge. Open Pet hosting for the calendar, incoming requests, daily updates, label checks and pickup.
- **Zoya Shah** signs in as a vendor with clinic access. Her clinic, slots and patient appointments stay linked to the same login.
- **Admin** can open Service applications, expand The Nook or Harbour Paws Clinic and inspect the fictional documents. Review store applications in Vendors. A decision changes the shared demonstration. Use Boarding & reports for complaints.

For a new reservation use today's date in Pakistan and a pickup one or more nights later. In separate sessions, refresh after each action. Host accepts and chooses Pet received. Owner chooses Confirm handover. Host posts a meal, activity or photo update and then selects Ready for pickup. Owner selects Pet received back only after pickup. The app records confirmations. No OTP, SMS, real payments or government checks are used.

An unresolved complaint holds simulated payment after pickup. Admin can refund the owner or resolve the issue. In-app task reminders run every five minutes on the hosted database for updates more than 30 minutes overdue. A late update is not proof that care was missed.

## Suggested six-minute sequence

| Time | Account | Show |
|---|---|---|
| 0:00 | Public | Browse six shops. Filter by cat, compare two products and open a product photo and its second nutrition label. |
| 0:45 | Ayesha Malik | Show Luna and Bruno, select a pet, open the passport, weight chart, monthly expenses and a private PDF under Record. |
| 1:30 | Ayesha Malik | In Label scanner select Luna. Choose Scan sample label, review OCR, then Check listed allergies. The sample contains chicken. Explain that text matching cannot prove safety. |
| 2:15 | Ayesha Malik | Show five saved food picks per pet. Generate fresh results, demonstrate feedback and ask about care reminders. |
| 3:00 | Ayesha Malik | Open the wishlist and cart. Apply PAWS10. For a live demo order use a fictional address. Each shop receives a separate COD order. |
| 3:45 | Umar Sabir | Refresh Pawloom orders, confirm the new order, then show the six-month sales chart, inventory warnings and return requests. |
| 4:30 | Zoya Shah | Open Vet appointments. Review the clinic slots, requests and consultation history. |
| 5:00 | Administrator | Show product and clinic approvals, AI usage, reports, community moderation and audit history. Approving a pending record changes what the next run will show. |
| 5:45 | Public | Finish with [the research explorer](https://petopia-sandy.vercel.app/research). Its 549 label records are distinct from the 24 fictional commercial listings. |

The account marked Pending approval is intentionally an applicant. Use Pawloom for the store walkthrough. Demo owners receive a starter basket on an empty login. Signed-in personal accounts keep their own data. Changes made to a demo account persist on the shared server, including orders and moderation decisions.

## Data provenance

The product lines, package mockups, sample label values, people, shops, prices, bookings, reviews and order histories are fictional. The seeded database is a demonstration of application workflows, not evidence of real users, revenue, medical advice or business traction. No email addresses, passwords or session tokens are committed with this guide.

The showcase fixture is deliberately separate from normal migrations. The embedded test runner creates test-only accounts and validates the fixture. Do not run the fixture over existing demo accounts. The hosted demonstration already has attached PDFs and per-pet recommendations generated after importing the sample data.
