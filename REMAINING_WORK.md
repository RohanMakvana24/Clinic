# Aastha Clinic · Remaining work

Resume from the current main branch. Phases 1–11 are implemented in the local demo. Phase 12 is partially implemented. Use this file for current progress and [the original handoff](CLINIC_HANDOFF.md#12a--staff-and-permissions) for the longer scope. Its Phase 4 starting point is historical.

## Current checkpoint

- Phase 10 includes medicines, stock, suppliers, purchases, dispensing, labels and inventory reports.
- Phase 11 includes expense records and receipts, reports, estimated profit, analytics, CSV and print/PDF.
- Phase 12A includes a staff directory and a tab-specific demo role switch. Doctor has the full workspace. Receptionist has a separate appointment and queue view with check-in, token creation and slip printing. Pharmacist uses the pharmacy workspace. These views provide no real access security.
- Phase 12B includes profile editing, activity filters, settings links, a reset confirmation and a calendar redirect. The settings page reuses the billing, schedule and print screens. Reset replaces the clinic register. Separate schedules, uploads, site preferences and login are outside its scope.

## Next implementation · 12C

The website screen currently links to the homepage and availability settings. **The content editor and local preview are pending.**

1. Start in `components/admin/management/Website.tsx`. Add editable clinic details, services, FAQs, reviews and announcements. Keep existing service IDs, icons, ordering and animation metadata.
2. Store only draft text overrides under a dedicated browser storage key. Provide save, discard and confirmed revert. Show a clear error on invalid data or storage failure.
3. Add a local preview URL using the existing `app/page.tsx` sections. Keep the normal homepage unchanged. Reuse `lib/clinic-availability.ts` for timings and exceptions. Keep fallback content, responsive layout and animations.
4. Verify draft persistence after refresh, edits in a second tab, revert and unchanged normal homepage. Do not publish externally.

## Remaining validation and fixes

- [ ] **12A** Test each role at /admin/staff, refresh and switch back. Try direct links, browser back, Ctrl/Cmd+K, print and action shortcuts. Confirm receptionist tokens appear once and pharmacy users cannot start billing. Check role and actor attribution in logs. Review inactive staff handling.
- [ ] **12B** Test staff edits, profile persistence, fee and numbering changes on a new invoice, activity filters and preferences. Confirm reset cancellation leaves data unchanged. Test confirmed reset only in a disposable browser context with unrelated storage keys. Check document links and settings persistence.
- [ ] **12D** Audit navigation, drawers, searches and print shortcuts across all modules. Test keyboard, focus, mobile, tablet, desktop, contrast, loading and empty states. Review optional dark mode. Add role, reset and website regression tests. Check clean dependency installation because an earlier npm ci reported a lockfile mismatch.
- [ ] **12E** Rehearse the script below with fictional records. Record failures, refresh results, counts and totals. The full workflow has not been verified at this checkpoint.

## Doctor demo script

Open the website and admin in two tabs on the same origin in a fresh browser context. Submit a fictional appointment and retain its reference. Match or register the patient, approve the request, preview the slip, check in once and issue one token. Call the patient at Doctor Desk, complete a visit and finalize the prescription. Preview the prescription, dispense stock, bill once, collect payment and preview the receipt. Schedule a follow-up. Refresh and verify the patient timeline, queue, stock, balance, follow-up and dashboard counts.

## Verification commands

Run `node --test tests/*.mjs`, `npx tsc --noEmit`, ESLint for changed files and `npm run build`. Use the installed Next.js guides and project AGENTS.md. Keep the demo browser-local. Preserve existing records. No backend or WhatsApp automation is planned in this phase.
