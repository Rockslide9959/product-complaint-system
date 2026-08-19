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
- **Supporting-evidence attachments** — customers can attach up to 5 photos
  or documents (JPG/PNG/WebP/PDF/DOC/DOCX, 10MB each, 50MB combined) to a
  complaint. Files are stored in **Neon Object Storage** (private,
  S3-compatible), not Firestore or Firebase Storage — see
  [Neon Object Storage setup](#neon-object-storage-setup). Optional; the
  form works exactly as before if none are attached or Neon isn't
  configured.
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
| File storage       | Neon Object Storage (S3-compatible, private) — attachment bytes, via AWS SDK for JavaScript  |
| Attachment backend | Neon Functions (Node.js, Hono) — this app's one trusted backend; see `neon-backend/`         |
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
    customer-form/        The 4-step public complaint wizard (incl. attachment UI)
    dashboard/             Staff complaint list, stats, filters
    complaint-detail/       Complaint detail view + editable sections (incl. attachments)
    settings/, home/, misc/  Everything else (404, errors, etc.)
  lib/
    firestore/           Typed Firestore read/write helpers
    attachments/           Attachment validation, upload orchestration, Neon storage client
    pdf/                 PDF data prep + generation
  schemas/                Zod schemas — one file per domain concept
  types/                  Shared TypeScript types

neon-backend/               The app's one trusted backend — a Neon Function that mints
                             presigned Neon Object Storage URLs and authorizes staff
                             downloads. Separate deployable package; see its own
                             package.json and the setup section below.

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
attachments               array    supporting-evidence metadata (see below) — up to 5 entries
createdAt / updatedAt / submittedAt   Firestore timestamps
```

`customer`, `product`, `complaint`, and `attachments` are written once, by
the customer, at creation time and are **immutable** afterward — see
[Security model](#security-model). `internalAssessment`, `factoryResponse`,
and `resolution` start as empty maps and are the only fields staff can ever
write to.

Each entry in `attachments` is a pointer to a file in Neon Object Storage,
never the file bytes themselves:

```
originalFileName    string   customer's filename, for display only
storageObjectKey     string   complaints/{complaintId}/{server-minted-uuid}.{ext} —
                                never derived from the customer's filename
contentType           string   one of the allowed MIME types
fileSizeBytes          number   1 – 10,485,760 (10MB)
uploadedAtUtc            Firestore timestamp (set client-side at upload time —
                                see the note on serverTimestamp() below)
uploadedByUserId          string   the uploader's Firebase Auth uid
```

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
- **Attachments** are validated as part of the same create rule: each entry
  must point into _this_ complaint's own storage folder (never another
  complaint's), the per-file size must be ≤10MB, and the uploader must
  match the authenticated writer. The array is capped at 5 entries, which
  is not an arbitrary number — 5 × 10MB = the 50MB combined limit exactly,
  so the combined limit is a mathematical consequence of the per-file cap
  rather than something the rules compute. That design choice is itself a
  consequence of a real, hard Firestore Rules limit: rules cannot loop or
  reduce over a list, and (confirmed empirically against the emulator) a
  more thorough per-attachment validation blows past Firestore's
  ~1000-expression-per-request evaluation budget once 5 real attachments
  are present. Content-type and upload-timestamp validity are therefore
  **not** re-checked in Firestore rules — they're enforced upstream, in the
  Neon Function that mints upload URLs and re-verifies each file's real
  magic bytes after upload (see
  [Neon Object Storage setup](#neon-object-storage-setup)). The full
  reasoning is documented inline above `validAttachment()` in
  `firestore.rules`.

All of this is covered by an automated test suite
(`firestore.rules.test.ts`, 45 tests) that runs against the real Firestore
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

`VITE_NEON_FUNCTIONS_URL` (also in `.env.example`) is **optional** for
local development. Leave it unset and the app works exactly as it did
before this feature: the complaint form and dashboard all function
normally, just with the "Supporting evidence" section unable to upload
(it fails safely with a clear in-app message the moment someone tries,
rather than at app startup — see
[Neon Object Storage setup](#neon-object-storage-setup) to actually wire
it up).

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
  Library). Includes attachment validation (magic-byte signature checks,
  size/type/combined-size boundaries, filename sanitization) and the
  upload-orchestration/cleanup-on-failure logic
  (`src/lib/attachments/*.test.ts`,
  `src/features/customer-form/submitWithAttachments.test.ts`) — all
  mocked, no real Neon credentials needed.
- **Security rules tests** — `npm run test:rules` runs 45 tests directly
  against the Firestore Emulator (via `@firebase/rules-unit-testing`),
  covering every allow/deny path described above: customer creation shape
  enforcement, staff read/update boundaries, immutability of customer
  fields, history append-only behavior, `staffUsers` admin-only writes, and
  attachment metadata validation (per-file and combined size boundaries,
  cross-complaint key rejection, staff unable to add attachments via
  update). This command is self-contained (`firebase emulators:exec`) — it
  starts its own emulator instance, so it doesn't require
  `npm run emulators` to already be running.
- **Neon Function tests** — `cd neon-backend && npm test` runs 42 tests
  covering presign/confirm/cleanup/download-authorization logic, magic-byte
  verification, and cross-complaint access rejection — all with mocked
  S3/Firestore/JWT, no real Neon credentials needed. See
  [Neon Object Storage setup](#neon-object-storage-setup).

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

## Neon Object Storage setup

Supporting-evidence attachments are stored in **Neon Object Storage**
(private, S3-compatible) instead of Firebase Storage, specifically so this
app can stay on Firebase's free Spark plan (Storage requires the paid
Blaze plan). The one piece of server-side logic this needs — minting
short-lived presigned upload/download URLs, and authorizing staff
downloads — runs as a **Neon Function** (`neon-backend/`), a small Node.js
service deployed onto a Neon branch. It's the only trusted backend this
app has; everything else is still a static SPA talking directly to
Firestore.

**Current beta considerations** (as of this writing): Neon Object Storage
and Neon Functions are both in beta and, during beta, only available in
the **`aws-us-east-2`** region. If your Neon project is (or must be) in a
different region, attachments cannot be enabled until broader region
support lands — everything else in this app is unaffected either way.

### One-time setup

1. **Create a Neon account and project** at [neon.com](https://neon.com) if
   you don't already have one, in the `aws-us-east-2` region.
2. **Install the Neon CLI** and authenticate:
   ```bash
   npm install -g neon
   neon auth
   ```
3. **Link this repo's backend to your Neon project:**
   ```bash
   cd neon-backend
   neon link
   neon checkout main
   ```
4. **Deploy the bucket and function**, defined in `neon-backend/neon.ts`:
   ```bash
   neon deploy
   ```
   This provisions a private `complaint-evidence` bucket and the
   `attachments` function, and writes S3-compatible credentials
   (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`,
   `AWS_REGION`) into `neon-backend/.env.local` automatically — these are
   never typed in by hand and never committed (gitignored).
5. **Set the two custom environment variables the function needs** (these
   are _not_ injected automatically):
   ```bash
   neon functions deploy attachments \
     --env FIREBASE_PROJECT_ID=your-firebase-project-id \
     --env ALLOWED_ORIGINS=https://your-app.web.app,http://localhost:5173
   ```
   - `FIREBASE_PROJECT_ID` — used to verify Firebase Auth ID tokens against
     Google's public keys, and to call the Firestore REST API as the
     caller (no Firebase Admin service-account secret is ever needed — see
     the comment in `neon-backend/functions/lib/auth.ts`).
   - `ALLOWED_ORIGINS` — comma-separated list of origins allowed to call
     the function (your deployed app's URL, plus `http://localhost:5173`
     for local dev against a real Neon backend).
6. **Note the deployed function's URL** (printed by `neon deploy`, also
   available via `neon functions get attachments`) — it looks like
   `https://<branch-id>-attachments.compute.<cell>.us-east-2.aws.neon.tech`.
7. **Set `VITE_NEON_FUNCTIONS_URL`** to that URL in `.env.local` (for local
   dev against real attachments) and `.env.production.local` (for
   production).
8. **Deploy the updated Firestore rules** (already checked into
   `firestore.rules` — see [Deploying](#deploying-to-a-real-firebase-project)):
   ```bash
   npm run deploy:rules
   ```

### Required environment variables — summary

| Variable                  | Where                                             | Set by                         |
| ------------------------- | ------------------------------------------------- | ------------------------------ |
| `AWS_ACCESS_KEY_ID`       | `neon-backend/.env.local`                         | `neon deploy` (automatic)      |
| `AWS_SECRET_ACCESS_KEY`   | `neon-backend/.env.local`                         | `neon deploy` (automatic)      |
| `AWS_ENDPOINT_URL_S3`     | `neon-backend/.env.local`                         | `neon deploy` (automatic)      |
| `AWS_REGION`              | `neon-backend/.env.local`                         | `neon deploy` (automatic)      |
| `FIREBASE_PROJECT_ID`     | Neon Function env (deployed)                      | `neon functions deploy --env`  |
| `ALLOWED_ORIGINS`         | Neon Function env (deployed)                      | `neon functions deploy --env`  |
| `VITE_NEON_FUNCTIONS_URL` | this app's `.env.local` / `.env.production.local` | you, from `neon deploy` output |

### How private downloads work

Uploaded files are never publicly accessible. A staff member viewing a
complaint calls the Neon Function's `/downloads/presign` endpoint with
their Firebase ID token; the function re-checks — fresh, every time, never
cached — that they're active staff and that the requested file actually
belongs to that complaint, by reading Firestore through the REST API
**with the caller's own token**, so `firestore.rules` (the same rules
covered above) is the actual authority, not a second copy of the same
logic. Only then does it mint a 60-second presigned GET URL. Presigned
URLs are never stored anywhere (they expire, so persisting them would be
meaningless) — every view/download mints a fresh one.

### Testing uploads without a deployed Neon backend

`npm test` and `npm run test:rules` never need real Neon credentials — the
storage service is mocked in `src/lib/attachments/*.test.ts` and
`neon-backend/functions/*.test.ts`. To exercise the real upload/download
flow end-to-end, you need a deployed Neon Function (steps above) and
`VITE_NEON_FUNCTIONS_URL` set locally.

The Neon Function has its own test suite, independent of the main app's:

```bash
cd neon-backend
npm install
npm test          # 42 tests — mocked S3/Firestore/JWT, no real credentials needed
npm run typecheck
```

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
- **No Firebase Storage** — Storage requires the paid Blaze plan, so
  supporting-evidence file uploads use **Neon Object Storage** instead (a
  separate, free-during-beta service) rather than Firebase Storage. See
  [Neon Object Storage setup](#neon-object-storage-setup). Evidence links
  (pasting a URL to a photo hosted elsewhere) remain available too, as an
  alternative that needs no setup at all.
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
- **Attachments upload before the complaint document is created, not
  after.** The complaint's Firestore document id is reserved client-side
  (`reserveComplaintId()`) before any file upload starts, so storage
  object keys can be namespaced under the right complaint from the first
  byte, and the complaint document's single `create` write already
  includes the finished `attachments` array — there's never a window where
  a complaint exists in Firestore with missing or partial attachment
  metadata. See `src/features/customer-form/submitWithAttachments.ts`.
- **Presigned uploads, not proxied uploads — with a server-side integrity
  check after the fact.** The browser PUTs file bytes directly to Neon
  Object Storage using a presigned URL, so a 50MB submission is never
  buffered through the Neon Function's own memory. Because of that, the
  function can't inspect the real bytes _during_ upload — instead, a
  separate `/uploads/confirm` step afterward reads back a small ranged
  slice of the object it actually received and verifies the real magic
  bytes, deleting the object immediately on a mismatch. See the comment
  above `app.post('/uploads/confirm', ...)` in
  `neon-backend/functions/attachments.ts`.
- **Failed submissions clean up after themselves, best-effort.** If a file
  fails to upload or fails its post-upload integrity check, everything
  uploaded so far _in that attempt_ is deleted before the error is shown.
  If every file uploads fine but the Firestore write itself then fails,
  the same cleanup runs afterward. A retry always reserves a fresh
  complaint id, so it can never collide with a previous failed attempt.
  What this doesn't cover: a customer who uploads files and then closes
  the tab before ever clicking Submit. Those objects are real orphans —
  privately stored, unreachable (a download is only ever authorized
  against a real complaint's own `attachments` array, which an orphan was
  never added to), but not automatically deleted. There's no server-side
  cron on this stack to sweep them; if that ever becomes worth doing, the
  Neon Function's `/uploads/cleanup` endpoint already does the deletion —
  it would just need a scheduled caller.
