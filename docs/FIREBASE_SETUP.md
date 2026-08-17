# Firebase Setup Guide

This walks you through connecting this app to a real Firebase project, from
scratch, assuming you've never used Firebase before. Every step stays on the
**free Spark plan** — nothing here requires a credit card, and we'll
explicitly check that billing is not enabled.

You do not need to follow this document alone — it's designed to be worked
through interactively with Claude, one step at a time. Claude will tell you
exactly what to click, wait for you to confirm you've done it, and only then
move to the next step. This file is here as a permanent reference so you can
also do it solo, or come back to any step later.

**You will never be asked to paste a password, private key, or service
account file into the chat.** The values you copy in Part 2 (the "Firebase
config") are not secret — they identify your project, not authenticate you.

---

## Part 1 — Create your Firebase project

### Step 1: Sign in to Firebase

Go to [console.firebase.google.com](https://console.firebase.google.com) and
sign in with a Google account. If you don't have one, you'll need to create
one first — Firebase is a Google product and always requires a Google
account.

### Step 2: Create a Firebase project

1. Click **"Create a project"** (or **"Add project"** if you already have others).
2. Give it a name — e.g. "Complaint Form" or your company name. Firebase will
   generate a unique **Project ID** from this (like `complaint-form-a1b2c`)
   — you can edit the ID before continuing if you want, but it's not
   something customers ever see, so the auto-generated one is fine.
3. You'll be asked about **Google Analytics** — you can safely **disable**
   it. This app doesn't use Firebase Analytics, and turning it off keeps
   the project simpler.
4. Click **"Create project"** and wait for it to finish provisioning
   (a progress bar, usually under a minute).

### Step 3 & 4: Confirm you're on the free Spark plan, with no billing enabled

New Firebase projects start on the **Spark plan** (free) by default — you
don't need to do anything to "choose" it. We're just going to double-check
nothing nudged you onto the paid Blaze plan and no billing account is
attached:

1. In the Firebase Console, click the **gear icon** next to "Project
   Overview" (top left) → **"Usage and billing"**.
2. Confirm the plan shown is **"Spark"**. If you ever see an "Upgrade"
   button, that means you're still on Spark — the button just advertises
   the paid plan. As long as it says Spark at the top, you're fine.
3. There should be no billing account linked. If Firebase ever prompts you
   to "upgrade to enable this feature" for anything in this project, **stop
   and don't proceed** — everything this app needs is available on Spark,
   so a prompt like that usually means we're about to try something the
   free plan doesn't support, and we should look for another way.

---

## Part 2 — Register a web app and connect this project to it

### Step 5: Register a Firebase web app

1. From the Project Overview page, click the **web icon** (`</>`) to add a
   web app. If you don't see it, click "Add app" and choose "Web".
2. Give the app a nickname (e.g. "Complaint Form Web App") — this is just a
   label inside Firebase, not shown to users.
3. **Do not** check "Also set up Firebase Hosting" here — we'll do that
   later via the command line, where we have more control over the
   configuration (SPA rewrites, cache headers) that's already written into
   this project's `firebase.json`.
4. Click **"Register app"**.

### Step 6: Copy the Firebase configuration

Firebase will show you a code snippet that looks like:

```js
const firebaseConfig = {
  apiKey: 'AIza...',
  authDomain: 'your-project.firebaseapp.com',
  projectId: 'your-project',
  storageBucket: 'your-project.appspot.com',
  messagingSenderId: '123456789',
  appId: '1:123456789:web:abc123',
}
```

Keep this visible (or copy it somewhere temporarily) — you'll need five of
these six values in the next step. **This is not a secret** — it identifies
your project publicly; it doesn't grant access to anything by itself. Real
access control happens entirely in `firestore.rules`.

You can always find this again later: gear icon → **Project settings** →
scroll to **"Your apps"** → your web app → **"SDK setup and configuration"**.

### Step 7: Create `.env.production.local`

Your project already has a `.env.local` file pointing local development
(`npm run dev`) at the Firebase Emulator Suite — that's what's let you build
and test everything so far without touching a real project or any cost.

For the real project's config, create a **separate** file named
`.env.production.local`. Vite automatically loads this file only when
building for production (`npm run build`), layered on top of — and
overriding — `.env.local`. That split means `npm run dev` keeps using the
free local emulator as always, while only the production build talks to
your real Firebase project:

```env
VITE_FIREBASE_API_KEY=<apiKey>
VITE_FIREBASE_AUTH_DOMAIN=<authDomain>
VITE_FIREBASE_PROJECT_ID=<projectId>
VITE_FIREBASE_MESSAGING_SENDER_ID=<messagingSenderId>
VITE_FIREBASE_APP_ID=<appId>
VITE_RECAPTCHA_V3_SITE_KEY=
VITE_USE_FIREBASE_EMULATORS=false
```

Note there's no `storageBucket` line — this app doesn't use Firebase
Storage (it requires the paid plan), so that value is simply unused.
Leave `VITE_RECAPTCHA_V3_SITE_KEY` blank for now — we'll come back to
App Check near the end, optionally.

`.env.production.local` matches the `.env.*.local` pattern already in
`.gitignore`, so it will never be committed — each environment (your
machine, a future CI setup, etc.) gets its own copy.

---

## Part 3 — Enable Cloud Firestore

### Step 8: Enable Firestore

1. In the left sidebar, under **Build**, click **"Firestore Database"**.
2. Click **"Create database"**.

### Step 9 & 10: Choose a region — carefully, it can't be changed later

Firebase will ask you to choose a **Cloud Firestore location**. Pick the
region physically closest to where your dad and his customers mostly are
— for example:

- `us-central1` (Iowa) — good general-purpose US choice
- `europe-west1` (Belgium) — good general-purpose EU choice
- `nam5` / `eur3` — multi-region options, more redundant, slightly higher
  latency variance

**This cannot be changed later without deleting and recreating the entire
Firestore database** (losing all data), so take a moment on this one. If
you're unsure, a regional option close to your primary users is usually the
right call for a small business app like this — the multi-region options
are overkill unless you specifically need the extra redundancy.

3. For security rules mode, it doesn't matter which you pick here —
   **we will overwrite whatever is selected** when we deploy
   `firestore.rules` from the command line in Part 6. (If asked, "Start in
   production mode" is the safer default in the meantime.)
4. Click **"Create"** / **"Enable"**.

---

## Part 4 — Enable Authentication

### Step 11: Enable Email/Password authentication

1. In the left sidebar, under **Build**, click **"Authentication"**.
2. Click **"Get started"** if this is your first time here.
3. Under the **"Sign-in method"** tab, click **"Email/Password"**.
4. Toggle it **On** (the first toggle — leave "Email link (passwordless
   sign-in)" off, we don't use it).
5. Click **"Save"**.

### Step 12: Enable Anonymous authentication

Still on the **Sign-in method** tab:

1. Click **"Anonymous"** in the provider list.
2. Toggle it **On**.
3. Click **"Save"**.

This is what lets customers submit a complaint without creating an account
— the app signs them in anonymously behind the scenes the moment they open
the complaint form.

---

## Part 5 — Create the first staff (admin) account

There's no public sign-up for staff by design (see the Security section of
the main README) — the very first account has to be created by hand in the
Console.

### Step 13: Create your dad's Authentication account

1. Still in **Authentication**, click the **"Users"** tab.
2. Click **"Add user"**.
3. Enter his email address and a password (share the password with him
   directly — don't send it through this chat).
4. Click **"Add user"**.

### Step 14: Find his Firebase UID

In the Users table, find the row for the account you just created. There's
a **"User UID"** column — click the copy icon next to it, or click into the
row to see the full UID. It's a long string like
`xY7z...` (around 28 characters). Copy it — you'll need it in the next step.

### Step 15: Create his `staffUsers/{uid}` document

This is the step that actually grants staff/admin access — without it, he
can sign in with the account above but the app will correctly treat him as
not-approved and sign him back out.

1. In the left sidebar, click **"Firestore Database"**.
2. Click **"Start collection"** (or the **+** next to an existing
   collection list if you already have one).
3. **Collection ID**: type `staffUsers` exactly (case-sensitive) → Next.
4. **Document ID**: paste the UID you copied in Step 14 — **do not** let
   Firestore auto-generate one here; it must be exactly his UID.
5. Add these fields, matching the types shown (use the "Field type"
   dropdown for each):

   | Field         | Type      | Value                                        |
   | ------------- | --------- | -------------------------------------------- |
   | `email`       | string    | his email address (same as the Auth account) |
   | `displayName` | string    | his name, e.g. `Dad Admin`                   |
   | `role`        | string    | `admin`                                      |
   | `active`      | boolean   | `true`                                       |
   | `createdAt`   | timestamp | click the field, pick today's date/time      |

6. Click **"Save"**.

He should now be able to sign in at `/staff/login` and reach the dashboard
once the app is deployed (or even now, if you point `.env.local` at this
real project and run `npm run dev`).

---

## Part 6 — Deploy from the command line

Everything from here happens in a terminal, in this project's folder.

### Step 16: Install and sign in to the Firebase CLI

The Firebase CLI is already listed as a project dependency (`firebase-tools`),
so you don't need to install anything globally — `npx firebase <command>`
will always use the right version automatically.

Sign in once:

```bash
npx firebase login
```

This opens a browser window asking you to authorize the Firebase CLI with
your Google account (the same one you used to create the project). Approve
it, then return to the terminal.

### Step 17: Connect this project folder to your real Firebase project

Unlike a typical `firebase init`, **this project's `firebase.json`,
`firestore.rules`, and `firestore.indexes.json` already exist** — they were
written and tested (against the local emulator) throughout earlier stages,
so we don't want to run the interactive `firebase init` wizard and risk it
overwriting them. Instead, `.firebaserc` maps short aliases to real project
IDs, with two entries:

```json
{
  "projects": {
    "default": "demo-complaint-form",
    "production": "your-real-project-id"
  }
}
```

`"default"` stays pointed at the offline demo project used by
`npm run emulators` and `npm run test:rules` — those commands never touch
your real project, on purpose, so routine local development and testing
can't accidentally read or write real data. `"production"` is the alias the
deploy commands use explicitly (see Step 21 onward). `.firebaserc` is
gitignored since the project ID is environment-specific — a committed
`.firebaserc.example` shows the shape.

### Steps 18 & 19: Build output directory and SPA rewrites

These are already configured correctly in `firebase.json` — `"public":
"dist"` (matching Vite's build output folder) and a rewrite sending every
route to `index.html` (so React Router's client-side routing works when
someone refreshes or deep-links to, say, `/staff/dashboard`). Nothing to do
here.

### Step 20: Test with the Firebase Emulator Suite (recap)

You've actually already been doing this throughout development. As a
refresher, the commands are:

```bash
npm run emulators      # starts local Auth + Firestore emulators
npm run test:rules     # runs the automated security-rules test suite
```

Emulator data is temporary (reset each time you restart, unless you export
it) and completely separate from your real Firebase project — nothing you
do in the emulator ever touches production data or counts against your
Spark plan quotas.

### Step 21: Deploy Firestore rules and indexes

This publishes `firestore.rules` and `firestore.indexes.json` to your real
project (using the `production` alias from Step 17), without touching the
website itself yet:

```bash
npm run deploy:rules
```

### Step 22: Build and deploy the website

```bash
npm run build
npm run deploy:hosting
```

(`npm run build` runs TypeScript's checker and then Vite's production
build into `dist/`, loading real config from `.env.production.local` —
which is what the hosting deploy uploads. There's also a combined
`npm run deploy` that does both rules/indexes and hosting in one command,
once you're comfortable doing both at once.)

### Step 23: Find your live URL

After the hosting deploy finishes, the CLI prints a **Hosting URL** in the
terminal, something like:

```
https://your-project-id.web.app
```

You can also find it anytime in the Console under **Hosting** in the left
sidebar. That's the link your dad shares with customers.

---

## Part 7 — Optional, for later

### Step 24: Connecting a custom domain (optional)

If you'd like the app at your own domain (e.g. `complaints.yourcompany.com`)
instead of the `.web.app` one, that's done later from **Hosting → Add
custom domain** in the Console. It involves adding a couple of DNS records
at your domain registrar and waiting for SSL certificate provisioning
(usually under 24 hours). This is entirely optional and doesn't cost
anything extra on Spark — skip it for now if you just want the app working.

### Step 25: Keeping an eye on Spark-plan usage

Spark's free quotas are generous for a small business tool like this
(50,000 Firestore reads/day, 20,000 writes/day, 10GB Hosting storage,
360MB/day Hosting transfer), but it's worth knowing where to check:

**Console → gear icon → Usage and billing** shows current usage against
each quota. If usage ever approaches a limit, Firebase does **not**
silently start charging you (there's no billing account attached) — reads
and writes simply start failing until usage resets the next day. This is
called out explicitly in the main README's "Free-plan limitations" section.

---

## Troubleshooting

**"Missing or insufficient permissions" errors in the app after deploying**
— usually means `firestore.rules` wasn't deployed yet, or your dad's
`staffUsers/{uid}` document is missing, misspelled, or has `active: false`.
Double check Step 15.

**The deployed site shows a blank page** — open the browser console
(F12) and check for an error about missing Firebase config. This usually
means `.env.local` wasn't picked up during `npm run build` — the build
must run _after_ `.env.local` exists, on the same machine.

**Staff login says "not an approved staff account"** — the Auth account
exists but the matching `staffUsers/{uid}` document doesn't, or the
document ID doesn't exactly match the UID from Step 14. UIDs are
case-sensitive and easy to mistype if typed by hand instead of copied.

**I deployed to the wrong Firebase project** — run `npx firebase use
--add` again and pick the correct one, or `npx firebase projects:list` to
see all projects you have access to and `npx firebase use <project-id>` to
switch.
