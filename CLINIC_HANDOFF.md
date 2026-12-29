# Aastha Clinic Management System — AI handoff

> Current checkpoint is in [REMAINING_WORK.md](REMAINING_WORK.md). The original phase prompts below are retained for reference.

**Resume at Phase 4A — Appointment Management & Booking.** The owner reports that Phases 1–3, including 3E, are implemented in Google AI Studio. There are **12 main phases, 3 complete and 9 remaining**. Letters are small implementation steps within a phase. Phase 4A has not been confirmed complete.

## Instructions for the next ChatGPT session

The owner can attach this file and say `next phase bro`. Treat that as a request for **one short English prompt to paste into the existing Google AI Studio project**. Explain it briefly in friendly Roman Gujarati. Start with 4A below. Do not paste the whole handoff into AI Studio. Do not start coding in another checkout unless explicitly asked.

- Give the current step ID, its purpose, one standalone copyable prompt, a quick manual check and the next step ID. No long mockups or repeated roadmap.
- When the owner asks for the next prompt after receiving one, advance one step. Track “prompt sent” separately from “owner confirmed complete”. If an error or screenshot arrives, stay on that step and give one focused fix. Do not restart previous phases.
- Large pasted prompts previously appeared as attachments and failed with “Permission denied”. A short text request worked. The cause was never confirmed. Keep prompts short enough to paste as text. If needed split one step into two smaller requests.
- The active AI Studio project is the implementation source. The local checkout inspected for this handoff showed the public site and appointment route but no `app/admin`. Do not infer the owner's work was lost. If editing locally, use the latest AI Studio export first. Prior scope below is based on prompts and owner confirmation, not a code audit.
- If resuming later, use the latest owner update over this snapshot. Record the last confirmed step and next pending step in the progress log.

## Product and fixed decisions

Aastha Clinic, Rajkot, Gujarat. Dr. Vijay J. Sagar, BHMS. The goal is an interactive static demo for the doctor before any backend work. Demo language is English. Use Indian rupees, en-IN formatting, Asia/Kolkata, DD MMM YYYY and 12-hour times. Allow Gujarati and Hindi patient instructions where relevant. Verify clinic details before printing. Never invent contact numbers, registration numbers or signatures.

- **No WhatsApp automation or integration.** No backend, cloud database, external APIs, real authentication, real payments, email or SMS delivery. No real patient data. Authentication, roles and notifications are demo simulations. Browser storage provides no real access control.
- Preserve the existing public homepage `/`, animations, branding and `/appointment` design. Phase 4C deliberately connects its submission flow. Preserve existing patient history and print templates.
- Existing stack reported as Next.js App Router, TypeScript, Tailwind CSS, Lucide and Bun. Inspect installed versions and existing components before editing. Follow AGENTS.md and read the relevant installed Next.js guide before code changes. Keep admin styles isolated. Reuse existing charts and print utilities.
- Design is emerald green, white surfaces, soft gray background, restrained borders and compact responsive layouts. Use labels, keyboard access, clear errors, empty states and mobile layouts. Avoid duplicate navigation and unnecessary redesigns.
- Reuse the existing shared demo store, stable IDs, linked records and localStorage preferences. File blobs belong in IndexedDB. Inspect actual key names and types first. Never clear all browser storage or reseed over user edits. Use browser APIs only after client initialization.
- Same-browser sync requires the same origin, browser profile and storage context. Different preview and published domains or separate devices do not share data. Use simulated sessions only. Original demo login was `admin@aasthaclinic.demo` / `Aastha@123`. Check current login UI if changed.

## Work already covered

| Step | Scope reported through Phase 3E |
|---|---|
| 1A | /admin demo sign-in, remember me, password reset simulation, dashboard guard and logout |
| 1B | Responsive admin shell, collapsible sidebar, breadcrumbs and future route placeholders |
| 1C | Global search, quick create, doctor availability, notifications and profile menu |
| 1D | Shared fictional data, linked IDs, persistence, reusable forms, tables, drawers, statuses and formatting |
| 2A | /admin/dashboard metrics, appointments, queue, shortcuts, follow-ups and activity |
| 2B | Collection trends, appointment breakdown, patient growth, payment charts, date ranges and CSV |
| 2C | Quick registration, booking, patient preview, appointment actions, tokens, billing, receipt and summary printing |
| 3A | /admin/patients directory, search, filters, list/grid, CSV import/export and archive/restore |
| 3B | /admin/patients/new and /admin/patients/[id]/edit, drafts, duplicate warnings, family links, medical alerts |
| 3C | /admin/patients/[id] profile with history, appointments, prescriptions, vitals, labs, billing, follow-ups, documents and notes |
| 3D | Timeline and /admin/documents with linked uploads, previews, print, download and reports |
| 3E | /admin/print-templates, patient ID cards, barcode/QR, slips, registration forms, case stationery, patient summary and print preview |

Early dashboard actions and profile tabs provide shortcuts. Full operational modules follow below. Check for existing implementations before replacing placeholders. Physical printer alignment and production readiness remain unverified.

## Remaining roadmap

| Phase | Steps | Deliverable |
|---|---|---|
| 4 | 4A–4E | Appointments and website requests |
| 5 | 5A–5C | Live queue and reception display |
| 6 | 6A–6D | Digital case papers and consultations |
| 7 | 7A–7C | Prescriptions and follow-ups |
| 8 | 8A–8C | Billing and payments |
| 9 | 9A–9C | Clinical documents and printing |
| 10 | 10A–10C | Pharmacy and inventory |
| 11 | 11A–11C | Expenses, reports and analytics |
| 12 | 12A–12E | Staff, settings, website management and final demo |

Phase 4 follows the agreed sequence. The lettered breakdown for Phases 5–12 is a suggested delivery order. Adapt it to the doctor's feedback. Backend work is outside these 12 demo phases.

## Shared workflow rules

- Keep patient → appointment → token → consultation → prescription → invoice → payment → follow-up linked by IDs. Support repeat visits without overwriting old cases. Preserve patient context across routes.
- Normal appointment flow is Requested → Confirmed → Checked In → Waiting → In Consultation → Completed. Handle cancellation, rescheduling and No Show separately. Check-in and token actions must not duplicate queue entries. Archived patients require restoration before new visits.
- A request from the public page is pending until approved. Recheck availability on confirmation. Match existing patients carefully. A shared family number alone is insufficient for automatic merging.
- Calculate collections from payments minus refunds. Keep billed, paid and outstanding amounts distinct. Existing quick actions, full pages, profile tabs and dashboard must read the same records.
- Keep clinical choices doctor-entered. No generated diagnoses, treatment advice or automatically signed certificates. Exclude internal notes from patient printouts. Use fictional records in every demo.
- For each step, inspect existing behavior, implement only that scope, run available targeted checks, lint, types and build as appropriate. Report anything unverified. Test mobile and desktop, refresh persistence and the relevant earlier flow.

## First reply to the owner — send this now

**Phase 4A — Appointment Management & Booking**

Bro, have dashboard na quick booking ne full appointment page sathe connect kariye. Aa prompt existing Google AI Studio project ma paste karje.

```text
Continue Aastha Clinic after Phase 3E. Implement only Phase 4A at /admin/appointments. Inspect the current dashboard booking drawer, patient actions, schedule helpers and shared store first. Reuse them. Preserve all earlier screens and public pages. Frontend demo only, fictional data, no backend or WhatsApp.

Replace the placeholder with a responsive appointment directory. Show date, time, patient name and ID, visit type, source, status and actions. Add Today and date filters, status tabs, patient/reference search, pagination and a details drawer.

Connect + New Appointment and /admin/appointments/new to the existing booking flow. Support patient search, quick registration, walk-in or online source, new visit or follow-up, valid slot, reason, fee and notes. Preserve patient context. Block archived patients, conflicting slots and double submissions.

Reuse valid confirm, check-in, token, reschedule, cancel and no-show actions. Prevent duplicate tokens. Sync dashboard, patient profile, search and notification counts. Persist changes across refresh. Keep calendar and public form integration for later.

Test booking, conflicting slots, rescheduling, cancellation and refresh. Run available checks and report results.
```

**Quick check** — Ek patient book kar, same slot fari try kar, pachhi reschedule kari refresh kar. Dashboard ane patient profile ma ek j updated appointment dekhavi joie. **Next 4B.**

## Short prompt bank for later turns

Send only one block per turn. Keep the scope and test in each block. Add this one line to each prompt so it works in a fresh AI Studio session.

```text
Continue the existing Aastha Clinic frontend demo. Reuse shared data and UI, preserve prior work, use fictional data only, no backend or WhatsApp. Run relevant checks and report results.
```

### 4B — Interactive calendar

```text
Phase 4B. Build /admin/appointments/calendar with day, week and month views, Today, previous/next, status colors and a mobile agenda. Open the existing drawer from a slot or event. Respect clinic hours. Test that one reschedule updates calendar and list without duplication.
```

### 4C — Website appointment integration

```text
Phase 4C. Connect /appointment to the shared appointment store. Preserve public request history, existing reference IDs and confirmation UI. Submit one Requested record and admin notification per request, with no private data exposed publicly. Sync same-origin tabs and the current page. Let staff link or register a patient before confirming. Test two tabs, repeated submit and refresh.
```

### 4D — Doctor availability and slots

```text
Phase 4D. Extend the existing schedule helper with locally saved working sessions, breaks, holidays, leave, slot duration and blocked slots. Apply to public and admin booking. Keep live doctor status separate from future schedules. Flag affected existing bookings for review. Test Sunday hours, session boundaries and a holiday.
```

### 4E — Confirmation and printing

```text
Phase 4E. Complete approval, rejection with reason, rescheduling, cancellation and no-show history. Revalidate slots, update public request status by reference in this browser and reuse print preview for A5 and thermal appointment slips. Test a conflicting approval, released slot and print.
```

### 5A — Queue and tokens

```text
Phase 5A. Build /admin/queue using existing check-in records. Support booked and walk-in visits, one active token per visit, clinic-day numbering, waiting time, priority and thermal token print. Test repeated check-in and a new clinic day.
```

### 5B — Consultation controls

```text
Phase 5B. Add Call Next, Skip, Recall, Start and Complete with valid transitions. Keep one current consultation per doctor. Preserve skipped patients and link the selected visit to the case route. Test dashboard and profile synchronization after refresh.
```

### 5C — Reception display

```text
Phase 5C. Build /admin/queue/display as a fullscreen standalone display without admin chrome. Show only current and upcoming tokens, waiting count and clinic branding. Sync same-origin tabs. Test Call Next and an empty queue. Never display names or clinical data.
```

### 6A — Case directory

```text
Phase 6A. Build /admin/cases with search by patient or case ID, date and status filters, draft and completed lists. Start /admin/cases/new from patient or queue with the correct visit. Test repeat visits and resuming an existing draft.
```

### 6B — Clinical case paper

```text
Phase 6B. Implement /admin/cases/[id] and the new-case form. Include complaints, duration, vitals, allergies, histories, examination, investigations, diagnosis, doctor notes and plan. Autosave per visit. Test two patients and draft recovery without cross-patient data.
```

### 6C — Homeopathy case taking

```text
Phase 6C. Add optional sections for appetite, thirst, sleep, dreams, perspiration, cravings, aversions, thermal preference, mental and physical symptoms, stool, urine, modalities and constitutional history. Support reusable blank templates. Test switching templates without losing notes. Never suggest remedies.
```

### 6D — Consultation completion

```text
Phase 6D. Compare previous and current visits, link reports, retain edit history and require explicit doctor review before finalizing. Connect follow-up date, queue completion, timeline, prescription handoff and existing case print. Verify the previous visit remains unchanged.
```

### 7A — Prescription builder

```text
Phase 7A. Build /admin/prescriptions and /admin/prescriptions/new linked to patient, case and visit. Add medicine search, potency, dose, frequency, duration, food timing, instructions, advice and follow-up. Support English, Gujarati and Hindi. Test draft recovery. Leave clinical choices to the doctor.
```

### 7B — Prescription history and print

```text
Phase 7B. Add favorites, templates, copy previous into a new draft, explicit review, history and A4/A5 preview using existing print tools. Do not auto-sign. Test Gujarati output, long lists and unchanged source prescriptions.
```

### 7C — Follow-up management

```text
Phase 7C. Build /admin/follow-ups with due today, upcoming, missed, completed and cancelled views. Support reschedule, in-app reminders, linked appointment booking and doctor-entered progress comparisons. Test that repeated saves create no duplicate reminders.
```

### 8A — Invoice management

```text
Phase 8A. Build /admin/billing and /admin/billing/new using existing quick billing. Link visits, itemize consultation, medicines and services, validate quantities and discounts, issue unique invoices and prevent duplicate charges. Test totals, profile history and print preview.
```

### 8B — Payments and outstanding

```text
Phase 8B. Implement /admin/payments and /admin/outstanding. Support partial and split demo payments, cash, UPI, card, online, refunds with reasons and receipts. Preserve payment history. Test overpayment, duplicate clicks, excessive refund and outstanding balances.
```

### 8C — Daily closing

```text
Phase 8C. Add date and payment-method reconciliation, opening dues, billed amounts, receipts, refunds, net collections and closing dues. Export CSV and print closing summary. Verify an earlier invoice paid today counts in today's receipts only once.
```

### 9A — Clinical certificates

```text
Phase 9A. Extend /admin/documents with doctor-entered medical and fitness certificates, referral letters and investigation requests. Add patient selection, drafts, preview and blank signature area. Mark demo output clearly. Test one document per type and exclude internal notes.
```

### 9B — Template expansion

```text
Phase 9B. Extend /admin/print-templates with prescription, invoice, receipt, token, appointment, referral and certificate layouts. Reuse Phase 3E settings. Support letterhead, preprinted margins and suitable A4, A5 or 80mm sizes. Test template changes do not affect unrelated layouts.
```

### 9C — Print quality review

```text
Phase 9C. Audit print and browser Save as PDF across all document types. Fix clipping, extra pages, split rows, missing Gujarati glyphs or visible navigation. Check long and empty fields. Report print preview tests separately from physical printer tests.
```

### 10A — Medicines and stock

```text
Phase 10A. Build /admin/pharmacy and /admin/inventory with medicine master, potency, units, batch, expiry, purchase and selling price, low-stock thresholds and alerts. Reuse prescription search. Test multiple batches of one medicine.
```

### 10B — Suppliers and purchases

```text
Phase 10B. Build /admin/suppliers and /admin/purchases with supplier records, order lines, batch receipt, purchase history and stock adjustments with reasons. Increase stock only on receipt. Test repeated receipt and negative quantity rejection.
```

### 10C — Dispensing

```text
Phase 10C. Link confirmed dispensing to visit, prescription, stock movements and billing. Block expired or insufficient stock. Prevent duplicate deductions and charges. Record reversals explicitly. Test that drafting a prescription alone never changes stock.
```

### 11A — Expenses

```text
Phase 11A. Build /admin/expenses with categories, date, amount, payment method, receipt attachment and notes. Support edit history and filtered totals. Test date boundaries and avoid double-counting pharmacy purchases.
```

### 11B — Reports and analytics

```text
Phase 11B. Build /admin/reports and /admin/analytics using shared dashboard calculations. Include visits, new and returning patients, cancellations, follow-ups, collections, dues, expenses, medicine sales and a clearly labeled demo profit estimate with visible assumptions. Test custom date ranges against source records.
```

### 11C — Report exports

```text
Phase 11C. Add filtered CSV, print and browser PDF options to reports. Use INR, clinic dates, selected filters and totals. Escape CSV cells safely and omit unnecessary patient identifiers. Verify exported rows and totals against filtered UI.
```

### 12A — Staff and permissions

```text
Phase 12A. Build /admin/staff with simulated doctor, receptionist and pharmacist roles. Apply role visibility to navigation, routes, search, actions and print. Clearly label as demo only. Test switching roles and direct links without implying real security.
```

### 12B — Settings and activity

```text
Phase 12B. Complete /admin/settings, /admin/profile and /admin/activity-logs. Reuse schedule and print settings. Add fees, numbering, preferences and a confirmed demo reset scoped to demo storage. Test cancellations, preserved unrelated data and activity filtering.
```

### 12C — Website management

```text
Phase 12C. Implement /admin/website for local preview of clinic details, services, timings, FAQs, reviews and announcements. Preserve existing design, animations and fallback content. Use the shared schedule. Test preview, revert and refresh. Do not publish externally.
```

### 12D — Polish and regression

```text
Phase 12D. Check every route, action, drawer, search result and print shortcut. Remove remaining placeholders within scope. Check desktop, tablet, mobile, keyboard, contrast, loading and empty states. Review optional dark mode and preferences. Run available tests, lint, type checks and build. Fix regressions and list unresolved issues.
```

### 12E — Doctor demo rehearsal

```text
Phase 12E. Run website request → approval → check-in → token → case → prescription → payment → print → follow-up → dashboard with fictional data in the same browser. Verify records, counts, totals, refresh persistence and print preview at each step. Prepare a concise demo script and list unverified items. Preserve existing demo records and stop before backend work.
```

## Doctor demo walkthrough

1. Open the public site and admin in two tabs of the same browser and origin. Submit one fictional appointment. Show its reference and pending status.
2. In admin, match or register the patient, approve the slot and print the appointment slip. Check in once and show the token on the reception display.
3. Call the patient, open their profile, review allergies and prior records, save a case and create a doctor-reviewed demo prescription.
4. Complete the visit, issue an invoice, record a partial payment and settle the remaining balance. Print the receipt and prescription.
5. Schedule a follow-up. Refresh and verify patient timeline, queue, daily collection and follow-up count. Show the difference between a saved record and a PDF preview.
6. Collect feedback on the doctor's actual case sheet, prescription stationery, paper sizes, pharmacy workflow and staff access. Keep production decisions separate.

## Progress log

| Last confirmed | Last prompt sent to AI Studio | Next pending | Evidence |
|---|---|---|---|
| 3E | Through Phase 3 per owner | 4A | Owner reports completion in AI Studio. No independent implementation check here. |

Append a row when progress changes. If file editing is unavailable, give the owner one updated row to carry into the next chat.
