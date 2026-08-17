# Product Complaint Management System

A small-business web app for collecting product complaints from customers
and managing them through to resolution — built for a manufacturing
business, running entirely on Firebase's free **Spark** plan.

**Live app:** https://complaint-form-e5523.web.app

Customers fill out a guided, multi-step complaint form (no account needed).
Staff sign in to a dashboard to triage, investigate, record a factory
response, resolve the complaint, and export a clean PDF record — with a
full audit history kept on every change.

---

## Features

- **Customer complaint form** — 4-step wizard (customer details, product
  details, complaint details, review) with inline validation, autosave to
  `localStorage` so a refresh or closed tab doesn't lose progress, and a
  generated reference number (e.g. `PCR-2026-XPLLOF26VZFW7H`) shown on
  submission.
- **Staff dashboard** — real-time list of all complaints with search,
  filtering, sorting, and at-a-glance stats. New complaints appear via a
  live toast notification without reloading.
- **Complaint management** — a detail view separating the customer's
  original, unchangeable submission from staff-editable sections: internal
  assessment, factory response, and resolution. Every change is atomically
  paired with an audit-history entry, so there's always a record of who
  changed what and when.
- **PDF export** — a one-click, paginated PDF of a complaint's customer-
  facing record. Internal-only fields (staff notes, assignment) are
  deliberately excluded from the export.
- **Security** — every access rule lives in `firestore.rules` and is
  covered by an automated test suite (see [Security model](#security-model)
  below).

---

## Tech stack

| Layer              | Choice                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------- |
| Framework          | React 19 + TypeScript (strict) + Vite                                                        |
| Styling            | Tailwind CSS v4                                                                              |
| Forms & validation | React Hook Form + Zod                                                                        |
| Backend            | Firebase (Firestore + Authentication + Hosting) — Spark (free) plan only, no Cloud Functions |
| PDF generation     | jsPDF, hand-rolled pagination                                                                |
| Testing            | Vitest + React Testing Library (unit), `@firebase/rules-unit-testing` (security rules)       |
| Tooling            | ESLint + Prettier                                                                            |

---

## Project structure

```
src/
  components/ui/        Shared, presentational UI components
  config/                Firebase initialization, branding config
  features/
    auth/                Staff login, session context, protected routes
    customer-form/        The 4-step public complaint wizard
    dashboard/             Staff complaint list, stats, filters
    complaint-detail/       Complaint detail view + editable sections
    settings/, home/, misc/  Everything else (404, errors, etc.)
  lib/
    firestore/           Typed Firestore read/write helpers
    pdf/                 PDF data prep + generation
  schemas/                Zod schemas — one file per domain concept
  types/                  Shared TypeScript types

firestore.rules            Security rules (the entire access-control layer)
firestore.rules.test.ts    Automated tests for the rules above
firestore.indexes.json     Composite indexes required by dashboard queries
docs/FIREBASE_SETUP.md     Step-by-step guide to connecting a real Firebase project
```

---

## Firestore data model

Two top-level collections:

### `complaints/{complaintId}`

```
referenceNumber       string   e.g. "PCR-2026-XPLLOF26VZFW7H" — client-generated
customerUid            string   the anonymous auth UID that submitted it
customer               map      name, email, phone, preferredContactMethod, companyName?, location?
product                 map      productName, skuOrModelNumber, dateOfPurchase, ...
complaint                map      summary, category, dateIssueDiscovered, injuryOccurred, ...
status                    string   new | under_review | awaiting_customer_info |
                                    awaiting_factory_response | in_progress | resolved |
                                    closed | rejected
priority                  string   low | normal | high | urgent
internalAssessment        map      staff-only: assignment, initial assessment, notes
factoryResponse           map      staff-only: investigation, root cause, corrective/preventive action
resolution                 map      staff-only: resolution type, summary, whether customer accepted
createdAt / updatedAt / submittedAt   Firestore timestamps
```

`customer`, `product`, and `complaint` are written once, by the customer, at
creation time and are **immutable** afterward — see
[Security model](#security-model). `internalAssessment`, `factoryResponse`,
and `resolution` start as empty maps and are the only fields staff can ever
write to.

### `complaints/{complaintId}/history/{eventId}` (subcollection)

An append-only audit log. Every staff-initiated change to a complaint
(status change, priority change, assignment, factory response update,
resolution added, complaint closed) writes one of these alongside the
complaint update, in the same atomic batch:

```
type              string   e.g. "status_changed"
description       string   human-readable summary of the change
timestamp          Firestore timestamp
staffUid           string?  who made the change
staffDisplayName   string?
```

### `staffUsers/{uid}`

Grants dashboard access. Document ID is the Firebase Auth UID.

```
email         string
displayName   string
role           "admin" | "staff"
active        boolean
createdAt     Firestore timestamp
```

There's no public sign-up for staff — the first account is created by hand
in the Firebase Console (see `docs/FIREBASE_SETUP.md`, Part 5). Admins can
create/manage further `staffUsers` documents; deactivating an account is
done by setting `active: false` rather than deleting the document.

---

## Security model

This app has **no trusted backend** — Cloud Functions require Firebase's
paid Blaze plan, so everything runs client-side against Firestore directly.
That means `firestore.rules` is not a secondary safety net; it is the
**entire** access-control layer. Hiding a button in the UI provides no
security on its own — only the rules do.

Summary of what the rules (`firestore.rules`) enforce:

- **Anonymous customers** (auto-signed-in when they open the complaint
  form) can only **create** a complaint, and only in an exact "freshly
  submitted" shape — `status`/`priority` are forced to their default
  values, and every staff-only section must be an empty map. This is what
  stops a customer from faking a status or writing their own factory
  response. They can never read, update, or delete anything.
- **Staff** (signed in with email/password, with an `active: true`
  `staffUsers/{uid}` document) can read every complaint, but can only
  update the internal-management fields (`status`, `priority`,
  `internalAssessment`, `factoryResponse`, `resolution`). The customer's
  original submission is permanently immutable, enforced server-side via
  `diff().affectedKeys()`.
- **Nobody** — staff included — can delete a complaint from the client.
- The `history` subcollection is append-only and staff-write-only.
- Only admins can create or modify `staffUsers` documents; that collection
  can never be deleted from, to prevent someone re-approving themselves
  after deactivation.

All of this is covered by an automated test suite
(`firestore.rules.test.ts`, 36 tests) that runs against the real Firestore
Emulator — see [Testing](#testing).

---

## Getting started (local development)

Local development runs entirely against the **Firebase Emulator Suite** —
no real Firebase project, Google Cloud billing, or internet-dependent
backend is needed to develop or test this app.

### Prerequisites

- Node.js 20+
- Java (JDK 11+) — required by the Firebase Emulator Suite. Any recent
  Temurin/OpenJDK build works.

### Setup

```bash
npm install
cp .env.example .env.local
```

The default `.env.local` values (see `.env.example`) already point at the
Firebase Emulator Suite with a fake `demo-` project ID — no editing needed
for local development.

### Run it

Two terminals:

```bash
npm run emulators   # starts local Auth + Firestore emulators
npm run dev          # starts the Vite dev server
```

Open the URL Vite prints (typically http://localhost:5173). The customer
form is at `/`, staff login at `/staff/login`.

To create a local staff account for testing, sign up isn't exposed in the
UI — use the Emulator Suite's UI (printed in the terminal when
`npm run emulators` starts, typically http://localhost:4000) to add an Auth
user by hand and create a matching `staffUsers/{uid}` document, the same
way it's done for the real project in `docs/FIREBASE_SETUP.md` Part 5.

### Available scripts

| Command                           | What it does                                                        |
| --------------------------------- | ------------------------------------------------------------------- |
| `npm run dev`                     | Start the Vite dev server (emulator-backed)                         |
| `npm run build`                   | Type-check and build for production (loads `.env.production.local`) |
| `npm run preview`                 | Preview the production build locally                                |
| `npm run test`                    | Run unit/component tests (Vitest)                                   |
| `npm run test:rules`              | Run the 36 Firestore security rules tests against the emulator      |
| `npm run lint` / `lint:fix`       | ESLint                                                              |
| `npm run format` / `format:check` | Prettier                                                            |
| `npm run typecheck`               | TypeScript project-wide type check                                  |
| `npm run emulators`               | Start the local Firebase Auth + Firestore emulators                 |
| `npm run deploy`                  | Deploy hosting + rules + indexes to the real Firebase project       |
| `npm run deploy:rules`            | Deploy only Firestore rules + indexes                               |
| `npm run deploy:hosting`          | Deploy only the built site                                          |

---

## Testing

- **Unit/component tests** — `npm run test` (Vitest + React Testing
  Library).
- **Security rules tests** — `npm run test:rules` runs 36 tests directly
  against the Firestore Emulator (via `@firebase/rules-unit-testing`),
  covering every allow/deny path described above: customer creation shape
  enforcement, staff read/update boundaries, immutability of customer
  fields, history append-only behavior, and `staffUsers` admin-only writes.
  This command is self-contained (`firebase emulators:exec`) — it starts
  its own emulator instance, so it doesn't require `npm run emulators` to
  already be running.

---

## Deploying to a real Firebase project

See **[docs/FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)** for a complete,
beginner-friendly walkthrough — from creating the Firebase project through
to a live URL. It covers:

- Creating the Firebase project and confirming it stays on the free plan
- Registering a web app and setting up `.env.production.local`
- Enabling Firestore and Authentication (email/password + anonymous)
- Creating the first staff account by hand
- Connecting this project folder to your real project (`.firebaserc`)
- Deploying rules, indexes, and hosting from the command line
- Troubleshooting common issues after deploying

---

## Free-plan (Spark) limitations

This app is designed to run indefinitely on Firebase's free Spark plan —
no credit card required, no risk of unexpected charges (there's no billing
account attached, so usage simply stops working rather than costing
money if a quota is ever hit). Worth knowing:

- **No Cloud Functions** — everything runs client-side, which is why
  Firestore Security Rules carry all access control (see
  [Security model](#security-model)). There is no server-side email
  sending, PDF generation, or scheduled jobs.
- **No Firebase Storage** — evidence for a complaint is captured as
  external links (e.g. a photo hosted elsewhere) rather than file uploads,
  since Storage requires the paid Blaze plan.
- **Daily quotas** (generous for a small business tool, but finite):
  50,000 Firestore reads/day, 20,000 writes/day, 10GB Hosting storage,
  360MB/day Hosting transfer. Check current usage anytime in the Firebase
  Console under **gear icon → Usage and billing**.
- **Firestore region is permanent** — once chosen at project creation, it
  can't be changed without deleting and recreating the database (and all
  its data).

---

## Architecture notes

- **No server-generated reference numbers.** Since there's no trusted
  backend to run an atomic counter, reference numbers
  (`PCR-{year}-{6-char timestamp}{8-char random}`) are generated
  client-side and designed to be collision-safe by construction rather than
  by coordination.
- **Anonymous auth for customers.** Every visitor to the complaint form is
  silently signed in via Firebase Anonymous Authentication before
  submitting. This isn't a real account — it exists purely so Security
  Rules have a `request.auth` to check (`customerUid == request.auth.uid`),
  without requiring the customer to create a password.
- **Atomic batched writes.** Every staff edit to a complaint (e.g. changing
  status) is written in the same Firestore batch as its corresponding
  `history` entry, so the audit log can never drift out of sync with the
  complaint document itself.
- **Route-based code splitting.** The PDF export library (`jspdf`) only
  loads when a staff member actually clicks "Export PDF," keeping the
  customer-facing form's initial bundle small.
