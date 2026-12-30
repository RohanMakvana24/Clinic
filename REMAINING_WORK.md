# Aastha Clinic · Demo handoff

Phases 1–12 are implemented for a browser-local demonstration. Use fictional records only. Demo roles simulate interface permissions and provide no server-side protection. Use this file for current progress and [the original handoff](CLINIC_HANDOFF.md#12a--staff-and-permissions) for the longer scope. Its Phase 4 starting point is historical.

## Current checkpoint

- Phase 10 includes medicines, stock, suppliers, purchases, dispensing, labels and inventory reports.
- Phase 11 includes expense records and receipts, reports, estimated profit, analytics, CSV and print/PDF.
- Phase 12A includes a staff directory and a tab-specific demo role switch. Doctor has the full workspace. Receptionist has a separate appointment and queue view with check-in, token creation and slip printing. Pharmacist uses the pharmacy workspace. These views provide no real access security.
- Phase 12B includes profile editing, activity filters, settings links, a reset confirmation and a calendar redirect. The settings page reuses the billing, schedule and print screens. Reset replaces the clinic register. Separate schedules, uploads, site preferences and login are outside its scope.
- Phase 12C adds a local website draft under `aastha_website_preview_v1`. Open `/admin/website`, edit the clinic details, announcement, services, FAQs or reviews, then select **Save draft** and **Preview saved draft**. Only `/?preview=clinic` reads this copy. Revert restores the original text. Booking hours and exceptions come from the separate shared availability editor. Changes there affect appointment availability.
- Phase 12D fixes masked phone editing, role attribution for appointment and stock events, receipt print isolation, prescription logo and letterhead printing. The npm lockfile now includes the dependencies declared in package.json.

## Phase 12E · Doctor demo script

Use a fresh browser profile and two tabs on the same origin. Do not reset an existing demonstration.

1. At `/appointment`, send a fictional request for an open slot today. Keep its reference.
2. In `/admin/appointments`, match or register the patient, approve the request and preview the slip. Check in once, issue a token and find it in the queue.
3. Call the patient at Doctor Desk. Complete a case visit, finalize a demonstration prescription with a follow-up date and preview the printout.
4. In Pharmacy, dispense one unit from an available batch. Confirm the stock change. Issue one invoice, collect the balance and print the receipt.
5. Reload. Check the patient history, follow-up, queue, remaining balance and dashboard. Open Reports for today and compare collections with the receipt.
6. Show the staff role switch, then return to Doctor. Save a website announcement, show the local preview beside the normal homepage and restore the original text.

## Verification and limits

- Browser checks covered saving, reloading, editing in a separate preview tab, reverting drafts, role switching, denied direct routes, activity filters, cancelling and confirming a reset, unrelated storage preservation, profile and staff edits, service fees and invoice prefix settings.
- Management screens were checked at 390, 820 and 1366 px. A production smoke check opened 53 admin URLs. The automated suite includes schedule, pharmacy, finance, role and draft tests.
- In an isolated browser, a public appointment request produced a linked patient, one queue token, case, prescription, one-unit stock deduction, invoice, ₹500 payment and follow-up. Receipt and prescription PDFs were inspected. Intermediate clinical and billing steps used the application's store actions. The full click-by-click workflow, every drawer and shortcut, exact dashboard counter changes and physical printer output remain manual checks.
- A clean npm install via `npm ci` succeeded in a temporary directory. npm reported ESLint peer dependency warnings. Optional dark mode was left out. No backend, external publishing or WhatsApp automation is included.

Run `node --test tests/*.mjs`, lint changed files, and run `npm run build` for the production and TypeScript checks.
