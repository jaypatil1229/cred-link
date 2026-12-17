# CredLink Mobile: the complete guide

This one file replaces the two documents you were given earlier. Nothing was removed. The earlier **mobile plan** is Appendix A and the earlier **"CredLink explained from zero"** guide is Appendix B, both unchanged except for a note at the top of each saying what is out of date.

## How to read this

| If you want to… | Read |
|---|---|
| Know what changed in this round | Part 0 |
| See the answers to your four questions | Part 1 |
| Know which frontend folder is the right one | Part 2 |
| Understand the QR feature | Part 3 |
| See how the app now matches the web design | Part 4 |
| Learn the codebase in a sensible order | Part 5 |
| Learn React Native from nothing | Part 6 |
| Run and test everything | Part 7 |
| See what is verified, what is not, and what is next | Part 8 |
| Re-read the original plan, or the beginner explanation | Appendix A, Appendix B |

---

## Part 0: What changed in this round

- **QR code sharing and scanning is built**, both sides: backend, citizen screen, verifier screen.
- **The app's look was rebuilt** to match your web portal's design ("The Trustline"): same colours, fonts, credential card, claim toggles, status wording and verification checklist.
- **Screen-lock fallback is confirmed and made visible** in the UI (Part 1, question 1).
- **Approvals now have an expiry choice** (7 days, 30 days, 90 days, 1 year), like the web portal.
- **Verifier accounts get their own tab** (Verify), and a scan from the phone's own camera also works.
- **The app checks for new requests every minute** while open, so it no longer depends only on push (Part 1, question 2).
- **Two new database migrations are needed**: `003_push_tokens.sql` (from before) and `004_share_tokens.sql` (new).

---

## Part 1: Your four questions

### Question 1: "If the phone has no fingerprint sensor, use the lock screen password"

**This was already how it worked, but I had not shown it or proved it. I checked the library's own code this time, and I made the app say it on screen.**

What happens, step by step, whenever the app asks "is it really you?":

| Phone situation | What the user sees |
|---|---|
| Fingerprint enrolled | Fingerprint prompt. If it keeps failing, the prompt offers the screen lock |
| Face ID phone (iPhone) | Face ID. If it fails, the passcode |
| **No fingerprint sensor** | **The phone's own PIN / pattern / password screen** |
| Sensor exists but **no finger enrolled** | The PIN / pattern / password screen |
| Fingerprint temporarily locked after too many tries | The PIN / pattern / password screen |
| **No screen lock at all** | A warning ("Your phone has no screen lock...") and the user must explicitly continue |

Where the proof is:

- On **Android**, the library's `authenticate` code, when biometrics are unavailable and the phone is secure and fallback is not disabled, retries with the device PIN/pattern/password. (File: `expo-local-authentication/android/.../LocalAuthenticationModule.kt`, the `onAuthenticationError` handler.)
- On **iOS**, with fallback enabled, the library uses the system policy that accepts the passcode. (File: `ios/LocalAuthenticationModule.swift`.)
- Our code passes `disableDeviceFallback: false` (fallback on). See `src/biometric.ts`.

What I changed so you can see it:

- `src/biometric.ts` now also reports a friendly sentence such as "fingerprint or screen lock", or just "screen lock" on a phone without a sensor.
- **Account → Security** states which method this phone uses, in plain words.
- The **approval screen** and **lock screen** use the same wording.

Honest limit: I verified this by reading the library code, not on a physical phone. To test it yourself, on a phone with a fingerprint sensor go to Settings → remove all fingerprints, keep a PIN, then try to approve a request. You should get the PIN screen.

### Question 2: "Do we really need FCM? It isn't reliable. What are the alternatives? Why did you choose it?"

**Short answer: for push to a normal Android phone you can't avoid Google's system. Every Android push service sits on top of it, including the alternatives you might think of. What you can do is stop depending on push alone, and I did.**

First, what FCM is. **FCM (Firebase Cloud Messaging)** is Google's delivery pipe for notifications on Android phones that have Google Play services. Apple's equivalent is **APNs**. Your server never talks to the phone directly; it hands the message to Google or Apple, which hold one always-open connection to the phone for everyone's apps.

Why I chose it, honestly: Expo's push service is a thin layer on top of FCM (Android) and APNs (iPhone). It needs no extra libraries on your backend, only an HTTPS call, which is why the backend code is small. It was the **cheapest** way to get working notifications, not a claim that FCM is the best.

What the research found:

| Option | What it is | Fits CredLink? |
|---|---|---|
| **Expo Push (what I used)** | Expo's service; forwards to FCM and APNs | Yes, simplest. One extra middleman |
| **Direct FCM + APNs** | Your backend talks to Google and Apple itself (using the device token from Expo and Firebase's admin library) | Yes, and the natural next step if you want one fewer middleman |
| **OneSignal** | A dashboard service on top of FCM and APNs | Works, but its own documentation says it uses FCM for Android, so it does not escape the issue |
| **Vendor channels** (Xiaomi, Oppo, vivo, Huawei push) | Push services made by phone makers | Only useful if you target China-brand phones heavily. Costs extra work per vendor |
| **UnifiedPush / ntfy** | Open push protocol without Google | Needs each user to install a second "distributor" app. Fine for hobbyists, not for ordinary citizens |
| **SMS or email as a second channel** | Not push at all | A good **backup**, not a replacement. Needs an SMS/email provider and costs money |

About the claim "FCM isn't reliable": the part that is real is that **some phone makers kill background apps aggressively** (battery saving). The articles that say FCM under-delivers on Xiaomi, Oppo, vivo and Huawei phones are written by companies that sell alternatives, so treat the numbers as marketing. The effect is still plausible, and those makers have large shares in India. The honest answer is: test on your users' phones.

What I did about reliability (all in this version):

1. **The app checks for new requests every 60 seconds while open**, and again every time you return to it. (`src/usePendingCount.ts`)
2. The **Requests tab badge** always shows the real count from the server, whether or not a notification arrived.
3. Notifications use a **high-importance channel**, which phones are less likely to silence.
4. Tapping a notification opens the exact request.
5. Pull-to-refresh everywhere.

What I recommend next, in order:

1. Keep Expo Push for now. Test it on 3–4 real phones from different makers.
2. If it misses on some brands, add a short in-app tip for those users: "Allow CredLink to run in the background".
3. For important cases (for example a request that expires), add SMS or email as a second channel. This is a product decision because it costs money.
4. Only switch to direct FCM if you want fewer dependencies. It does not make delivery more reliable by itself.

### Question 3: "How should I approach the codebase, and in what order do I read the files? Which terms do I need?"

See **Part 5**. It has the approach, a numbered reading order with real file paths, the words you will meet in each file, and small exercises.

### Question 4: "I don't know much about React Native"

See **Part 6**. It is a crash course that uses your own app's files as the examples.

---

## Part 2: There are two frontend folders. Which one is right?

I compared them by reading the code and the documents inside them. There is no Git history in the export, so I cannot prove which one your team deploys today.

### The facts

| | `frontend/` | `frontend-v2/` |
|---|---|---|
| What it is | The **original** web app, inside a pnpm workspace | A **redesigned** standalone web app ("credlink-frontend", version 3.0.0) |
| Design | Mostly generic grey/slate styling (about 1,100 uses of `slate-` classes), with some of the new colours copied in | The full "The Trustline" design: forest green, paper, celadon, Onest and Newsreader fonts. Almost no slate |
| Structure | `apps/web` plus shared `packages/` (`api-client`, `shared-types`, `validation`) | One Next.js app. Not part of the workspace. Uses none of the shared packages |
| Talks to the backend | Directly, with a token kept in the browser (`localStorage`) | Through its own server proxy, with a secure cookie. Has its own data layer and adapters (`lib/data/`) |
| Has the website pages | Basic landing and marketing | Full marketing site (landing, how it works, trust, demo) plus the portal |
| Has a PWA | Yes (the original one) | Yes (ported across) |
| Extra documents | A few audits | A full set of design and integration documents under `frontend-v2/docs/` |

### What the V2 documents say

`FRONTEND_V2_INTEGRATION_COMPLETION_REPORT.md` (dated 3 October 2026) says V2 now runs against the real backend, that "the approved V2 UI was preserved", and that the old frontend's **behaviour** was reused while its **design system and pages were not copied**. The design direction document calls V2's look "The Trustline" and treats it as the product's design source of truth.

### My conclusion

- **`frontend-v2/` is the newer, redesigned, intended frontend.**
- **`frontend/` is the older one.** It still matters because it holds the **shared packages** that this mobile app reuses.
- Both talk to **the same backend**, so the backend does not care which you use.

Please confirm with your team which one is deployed. The quickest check is to open your live site and see whether it looks like the green "Trustline" design (V2) or the grey-slate one (old).

Two honest caveats:

1. The V2 documents describe the backend's CORS check as substring matching, but the current backend code uses `origin: true`. So the **backend was changed after the V2 documents were written**. That tells you nothing about the frontend.
2. Some pages in the old `frontend/` still fall back to fake data. V2 does not use the shared packages at all. Over time it would be cleaner to put V2 in the workspace and share one API client.

### What this means for the mobile app

- The **look** follows **V2** (colours, type, credential card, wording).
- The **code** reuses the **shared `api-client` package** from `frontend/packages/`, as you asked.
- Because V2 is separate, there is no clash: the mobile app lives at `frontend/apps/mobile`.

---

## Part 3: The QR feature

### What it does, in one story

1. Riya opens her degree, taps **Share by QR code**, chooses which fields to show (say Name and Degree, not CGPA), and confirms with her fingerprint or screen lock.
2. A QR appears with a five-minute countdown.
3. The bank officer opens the **Verify** tab and scans it.
4. In about a second the officer sees **Verified** or **Rejected**, the fields Riya chose, and the checks that ran.
5. Riya sees "Verified by Fresh Bank" on her phone and gets a notification. The event is on her activity log.

### How it works inside

```text
CITIZEN PHONE                    BACKEND                         VERIFIER PHONE
 choose fields + fingerprint
 POST /api/shares  ----------->  make random secret (24 bytes)
                                 store only its SHA-256 hash
                                 expires in 5 minutes
 <--- QR = credlink://verify/<secret>
 show QR on screen  ........................................... scan
                                                                POST /api/shares/redeem {secret}
                                 1. caller must be an ACTIVE ADMIN/VERIFIER
                                    of an APPROVED organization
                                 2. claim the secret atomically
                                    (only one scan can ever win)
                                 3. create a consent for THIS org,
                                    ONLY the chosen fields, 5 minutes
                                 4. run the normal verification pipeline:
                                    signature -> issuer trust -> domain
                                    accreditation -> revoked/expired -> consent
                                 5. audit log + push to the citizen
                                                          <----- verdict + chosen fields + checks
 poll GET /api/shares/:id  --->  "used by Fresh Bank: verified"
```

### Why it is built this way (the security reasoning)

| Risk | How it is handled |
|---|---|
| Someone photographs the QR | It stops working after **five minutes** and after **one scan** |
| The QR is guessed | It holds a 24-byte random secret. Only a **hash** is stored |
| The QR contains the credential ID | It does **not**. The old static `qr_payload` is not used at all |
| A verifier sees more than the citizen agreed to | The scan creates a consent limited to the **chosen fields**. The existing pipeline filters the result by that consent |
| Two scanners race for one QR | The "claim" is a single conditional database update. Only one succeeds |
| An unapproved or wrong-role organization scans | Rejected (403). Needs an active **ADMIN** or **VERIFIER** member of an **approved** organization |
| Verification fails | The consent is closed immediately so nothing usable is left behind |
| The citizen does not know it was used | They get a push notification and an activity-log entry |
| Showing a QR on an unlocked phone | Creating a QR asks for fingerprint or screen lock first |

Reusing the platform's own verification pipeline means a QR result is judged exactly like any other verification on the platform.

### The new pieces

- **Backend**: `migrations/004_share_tokens.sql`, `validators/share.validator.ts`, `services/share.service.ts` (plus `share.helpers.ts`), `controllers/share.controller.ts`, `routes/share.routes.ts`, mounted at `/api/shares`.
- **Shared client**: `createShare`, `getShareStatus`, `redeemShare` in `packages/api-client`.
- **Citizen app**: `app/(app)/share/[id].tsx` (choose fields → QR → result).
- **Verifier app**: `app/(app)/(tabs)/scan.tsx` (camera) and `src/components/ScanResult.tsx` (verdict, fields, checks). `app/(app)/verify/[token].tsx` handles a scan from the phone's own camera app.
- **Who sees which tabs**: citizens get Overview, Requests, Credentials, Account. Staff of an organization get Overview, **Verify**, Account.

### Important limits

1. **The old endpoint still leaks.** `POST /api/verification/verify-credential` still returns every claim when no `consentId` is sent, and any logged-in user can call it with a credential ID. The QR feature does **not** use it, but it is still a hole. The fix is small: require a consent unless the caller is the holder or the issuer. I did not change it because your web portal may rely on it.
2. **One signing key** (from the earlier findings): a verifier scanning a non-education credential probably gets "issuer not accredited for this domain". For your first test, use an **education** credential issued by NIT.
3. **Scanning with the phone's own camera** works only if the CredLink app is installed and the verifier is signed in. If they are signed out, they are taken to sign-in and the link is lost.
4. A QR proves what the **citizen chose to show now**. It does not prove the person holding the phone is the person named. The verifier must still match the name against a photo ID. That is a business-process point, not a code one.

---

## Part 4: The mobile UI now matches the web design

I read the V2 design system (`frontend-v2/app/globals.css`, `tailwind.config.ts`, `components/ui/*`, the credential artifact, the portal pages and the design direction document) and rebuilt the app on the same rules.

| Web (V2) | Mobile app |
|---|---|
| Colour tokens: ink, paper, line, forest, celadon, success/warning/danger/info | Same names and values in `src/theme.ts` |
| **Onest** for interface text | Onest (via `@expo-google-fonts/onest`) |
| **Newsreader** only for the credential's award title | Same: only on the credential card |
| **IBM Plex Mono** only for identifiers | Same |
| Radii: 8 controls, 12 panels, 16 surfaces, 20 stage | Same |
| Credential "artifact" card with fine-line imprint, status chip and claim grid | `CredentialArtifact.tsx`, drawn with SVG using the same geometry |
| CredLink linked-C logo | `Brand.tsx`, same paths |
| Status wording: Awaiting decision, Shared, Declined, Withdrawn, No longer usable | `src/format.ts`, identical |
| Panels with header + description, list rows, stat tiles, definition lists | `ui.tsx` equivalents |
| Claim list with checkboxes, "Approve N claims", expiry picker | `ClaimToggleRow`, same copy, same 7/30/90/365 choices |
| Ordered verification ledger (Signature, Issuer trust, Status, Consent) | `CheckRow` in `ScanResult.tsx` |
| Evergreen auth panel with the three-step story, paper form | `AuthShell.tsx` |
| Sidebar navigation | Bottom tab bar (the phone equivalent) |
| Light only | Light only (the earlier dark mode was removed to match) |

Not copied on purpose: marketing animations and the hover states. The design direction itself says portal screens should have short, quiet transitions.

---

## Part 5: How to approach the codebase

### The approach (and why)

Read **from the data outward, one thin slice at a time**, not file by file from A to Z.

1. **Product first.** If you don't know what the app is for, every file looks random.
2. **Then the database.** Every feature is "save something, read something". Once you know the tables, the code stops being mysterious.
3. **Then follow one request** all the way through. Pick "citizen approves a consent". Learning one complete path teaches you the pattern that every other path repeats.
4. **Then the shared client**, because both web and mobile talk through it.
5. **Last, a screen.** A screen is just "call the client, show the result".

Rules that keep you sane:

- **Don't read big files top to bottom.** Read the list of function names first, then open one.
- **Run it while you read.** Add a `console.log` and watch it fire when you tap a button.
- **Ask of every file: what comes in, what goes out, who calls it.**
- **Never start with `package-lock.json`, `pnpm-lock.yaml`, or `node_modules`.** They are machine-made.

### Reading order

**Stage 0: the product (30 minutes)**

1. `README.md` (repo root)
2. Appendix B of this file
3. `CRED_LINK_WORKFLOW_SPEC.md` (skim the headings)

**Stage 1: the data (1 hour)**

4. `backend/migrations/001_initial_schema_and_rls.sql`: the tables. Draw them on paper.
5. `002_credential_revocation_fields.sql`, `003_push_tokens.sql`, `004_share_tokens.sql`

**Stage 2: how a request enters the backend (1 hour)**

6. `backend/src/server.ts`: starts everything.
7. `backend/src/app.ts`: lists every URL group.
8. `backend/src/config/env.ts` and `config/supabase.ts`: settings and database connection.
9. `backend/src/middleware/authMiddleware.ts`: "who is calling?"
10. `backend/src/middleware/errorHandler.ts` and `types/index.ts`: how errors and replies look.

**Stage 3: one full slice, consents (2 hours)**

11. `routes/consent.routes.ts`: the URLs.
12. `controllers/consent.controller.ts`: unpack the request, call the service, send the reply.
13. `validators/consent.validator.ts`: what input is allowed.
14. `services/consent.service.ts`: **the real rules**. Read `requestConsent`, `respondConsent`, `revokeConsent`.

**Stage 4: the cryptography (2 hours)**

15. `veramo/agent.ts` and `veramo/issuer.ts`: keys and signing.
16. `services/credential.service.ts`, function `createCredential`.
17. `services/trust.service.ts`, function `verifyCredentialComprehensive`. **This is the heart of the project.**

**Stage 5: the newer features (1 hour)**

18. `services/share.service.ts` (QR) and `services/push.service.ts` (notifications)

**Stage 6: the shared client (30 minutes)**

19. `frontend/packages/api-client/index.ts`: one method per backend URL, plus the types.

**Stage 7: the web app (as needed)**

20. `frontend-v2/lib/data/` and `frontend-v2/app/(portal)/portal/`

**Stage 8: the mobile app (see Part 6 for the order)**

### Words you will meet, by layer

| Where | Word | Meaning |
|---|---|---|
| Database | **table / row / column** | spreadsheet sheet / line / heading |
| | **foreign key (`REFERENCES`)** | "this value must exist in that other table" |
| | **`CHECK (… IN (…))`** | the database refuses values outside this list |
| | **RLS (Row Level Security)** | the database itself filters rows per user. Our server bypasses it |
| | **migration** | a numbered SQL file that changes the database |
| | **UUID** | a long random ID such as `123e4567-e89b-…` |
| Backend | **route** | a URL and method, such as `POST /api/shares` |
| | **middleware** | a function that runs before the route (for example "is the user logged in?") |
| | **controller** | unpacks the request and sends the reply |
| | **service** | the business rules |
| | **validator / Zod schema** | declares what a valid input looks like |
| | **`async` / `await`** | "this takes time; wait for the answer" |
| | **Promise** | a value that will arrive later |
| | **envelope** | the standard reply wrapper `{ success, data, error }` |
| Identity | **JWT** | a signed text token. Readable by anyone, changeable by no one |
| | **access token / refresh token** | short-lived pass / long-lived way to get a new pass |
| | **Bearer token** | sending the pass in the `Authorization` header |
| Crypto | **DID** | an ID that also tells you the public key |
| | **VC (Verifiable Credential)** | a standard digital certificate |
| | **signature / Ed25519** | the tamper-proof seal / the algorithm used |
| | **hash (SHA-256)** | a fingerprint of data. Cannot be reversed |
| | **trust registry** | the list of issuers the network trusts |
| Consent | **claim** | one fact inside a credential |
| | **consent** | the citizen's permission, scoped to one organization and some claims |
| | **audit log** | the permanent diary of events |
| Frontend | **component** | a reusable piece of screen |
| | **props** | the inputs to a component |
| | **state** | values a screen remembers and re-draws when they change |
| | **hook** (`useState`, `useEffect`) | built-in tools for state and side effects |
| | **monorepo / workspace** | several projects in one repo that can share code |
| | **TypeScript type / interface** | a description of the shape of data |

### Exercises (do these in order)

1. On paper, draw the tables of migration 001 and the arrows between them.
2. Start the backend and open `/api/health`.
3. In `consent.service.ts`, add a `console.log` at the top of `respondConsent`. Approve a request from the app. Find your message in the terminal.
4. Trace what happens when you tap **Approve** in `app/(app)/request/[id].tsx`: which API method, which URL, which route, which service function.
5. Change the 30-day default expiry to 7 days in that screen and see it on the app.

---

## Part 6: React Native from zero (using your own app)

### What it is

**React Native** lets you write phone apps in JavaScript/TypeScript with React. You describe the screen as components; React Native turns them into **real native views** (not a web page inside the app).

**Expo** is a toolkit on top that handles the hard parts: building, camera, notifications, secure storage. You use it for almost everything, and you can leave it later if you must.

### The web-to-phone dictionary

| Web (HTML/CSS) | React Native |
|---|---|
| `<div>` | `<View>` |
| `<p>`, `<span>`, `<h1>` | `<Text>` (**all text must be inside `<Text>`**) |
| `<img>` | `<Image>` |
| `<input>` | `<TextInput>` |
| `<button>` | `<Pressable>` |
| a scrolling page | `<ScrollView>` (or `<FlatList>` for long lists) |
| CSS files | `style={{ … }}` objects or `StyleSheet.create` |
| `px` units | plain numbers (density-independent) |
| `display: flex` | already on; and the direction is **column** by default |
| `<a href>` | `router.push('/path')` from Expo Router |
| `localStorage` | `expo-secure-store` (encrypted) |

### Four ideas that cover 80% of the code

1. **Components are functions that return screen pieces.**
   ```tsx
   function Greeting({ name }: { name: string }) {
     return <Text>Hello {name}</Text>;
   }
   ```
   `name` is a **prop**: an input.

2. **State is a value the screen remembers.** When it changes, the screen re-draws.
   ```tsx
   const [count, setCount] = useState(0);
   <Button label="Add" onPress={() => setCount(count + 1)} />
   ```

3. **`useEffect` runs code after the screen appears** (or when something changes), for example to load data.

4. **Layout is flexbox.** `flexDirection: 'row'` puts children side by side, `gap` spaces them, `flex: 1` means "take the remaining space", `justifyContent` / `alignItems` position them.

### Expo Router: screens are files

Like Next.js, **the folder structure is the navigation**.

| File | Screen |
|---|---|
| `app/(auth)/login.tsx` | `/login` |
| `app/(app)/(tabs)/index.tsx` | the Overview tab |
| `app/(app)/request/[id].tsx` | `/request/<any id>`. `[id]` is a variable |
| `app/_layout.tsx` | wraps everything: fonts, login state, the lock screen |

Folders in brackets like `(auth)` are **groups**: they organise files but don't appear in the URL. `Stack.Protected` in `app/_layout.tsx` decides which group a signed-in or signed-out user may see.

### Running it: three terms people confuse

| Term | Meaning |
|---|---|
| **Expo Go** | A ready-made app from the store. You scan a QR and your code runs inside it. Fast, but it can't do push notifications or Face ID |
| **Development build** | Your own app, built once with all native features, that still loads your code live. You need this for push and Face ID |
| **Metro** | The bundler that packs your TypeScript into what the phone runs. It prints the errors you see |

### Reading the mobile app, in order

1. `app.json`: app name, permissions, plugins.
2. `app/_layout.tsx`: fonts, providers, the signed-in/signed-out gate.
3. `src/theme.ts`: every colour, font and radius.
4. `src/components/ui.tsx`: the building blocks (`Panel`, `ListRow`, `Button`...). Read the props, not every line.
5. `src/api.ts`: the shared client plus automatic token refresh.
6. `src/auth/AuthContext.tsx`: login, register, logout, session restore.
7. `app/(auth)/login.tsx`: the simplest complete screen.
8. `app/(app)/(tabs)/requests.tsx`: a list screen (load → show).
9. `app/(app)/request/[id].tsx`: the most important screen (select fields, fingerprint, approve).
10. `src/biometric.ts` and `src/useConfirmedAction.ts`: how fingerprint and screen lock work.
11. `app/(app)/share/[id].tsx` and `app/(app)/(tabs)/scan.tsx`: the QR flow.
12. `src/push.ts`: notifications.

### Where beginners get stuck (and the fix)

| Symptom | Usual cause |
|---|---|
| "Text strings must be rendered within a `<Text>`" | Loose text inside a `<View>` |
| Red screen "Network request failed" | The phone can't reach the backend. Same Wi-Fi? Backend running on port 5000? |
| Changes don't appear | Shake the phone, Reload. Or restart with `pnpm start --clear` |
| "Module not found" | You skipped `pnpm install` in `frontend/` |
| Push works nowhere | You are in Expo Go. Use a development build on a real phone |
| Face ID missing | Same: needs a development build |

---

## Part 7: Run and test everything

### Apply the files

1. In your repo root (the folder containing `backend/` and `frontend/`), unzip `credlink-mobile-changes.zip` over it. `credlink-mobile.patch` shows exactly what changed.
2. In the Supabase SQL editor run, in order: `backend/migrations/003_push_tokens.sql`, then `backend/migrations/004_share_tokens.sql`.
3. `cd frontend && pnpm install`. Delete `frontend/package-lock.json` (you use pnpm, and two lock files confuse EAS).
4. Start the backend: `cd backend && npm run dev`.
5. Start the app: `cd frontend/apps/mobile && pnpm start`, scan with Expo Go.

### Test the QR flow (two phones, or a phone and an emulator)

You need:

- a **citizen** account with an **education credential issued by NIT** (status Active);
- a **verifier** account that belongs to an **approved** organization as **ADMIN** or **VERIFIER**. (Accounts created by the seed script are ADMIN.)

| Step | Expected |
|---|---|
| Citizen: Credentials → open the degree → **Share by QR code** | Field list with checkboxes |
| Clear one field, tap **Show QR code**, confirm fingerprint or screen lock | QR with a 5:00 countdown |
| Verifier: **Verify** tab → allow camera → scan | "Checking the record…", then **Verified** |
| | Shared fields shown are exactly the ones selected. Four checks show Passed |
| Citizen phone | Switches to "Verified" by the organization's name, plus a notification if push is set up |
| Scan the same QR again | "This QR code has already been used" |
| Wait 5 minutes, then scan | "This QR code has expired" |
| Citizen account tries the Verify flow | The tab does not exist for citizens |

### Test the fallback and the lock

- Turn on **Account → App lock**, put the app in the background for over 30 seconds, reopen: lock screen.
- Remove all fingerprints from the phone but keep a PIN: approvals and app lock should use the PIN.

### Test push (needs a development build)

See Appendix A, section 6, "Test push and Face ID". Also verify the **60-second refresh** by leaving the app open on Requests while a request is created from the web portal.

---

## Part 8: What is verified, and what is next

### Verified in the sandbox

- Backend typechecks cleanly (strict).
- Mobile app typechecks cleanly (strict).
- The app **bundles for Android and iOS**, including the camera, QR, SVG, fonts and the shared package.
- Unit tests pass for: the QR parser (accepts only the right link, rejects look-alikes), the backend field-selection and hashing helpers, the share request validators, the push token validator, and the date/claim formatting helpers.

### Not verified (please test on real devices)

- **I did not see the app on a screen.** The layout follows the web design closely, but spacing and feel need your eyes.
- The camera scan, fingerprint prompt, screen-lock fallback and push were written to the documentation and library source but not exercised on hardware.
- The two new endpoints were not run against a live Supabase database. Their logic is written against the same tables and helpers as your existing consent flow, but run the test table in Part 7 before trusting them.
- App icons and splash are still the Expo placeholders. Your logo image files were not in the export.

### Next steps

| Priority | Item |
|---|---|
| 1 | Close the old verification leak (Part 3, limit 1), lock down `/api/demo/dashboard`, restrict `GET /api/profiles/citizens` by role, and replace `origin: true` in CORS |
| 2 | Test QR and push on 3–4 real phones |
| 3 | Add your real icon and splash |
| 4 | Per-organisation signing keys, so non-education credentials verify |
| 5 | Device-bound approval signatures (the stronger form of fingerprint approval, Appendix A section 4) |
| 6 | Move `frontend-v2` into the workspace so web and mobile share one API client |
| 7 | Offline view of credentials |

---

## Appendix A: The original mobile plan (as first delivered)

> **Read this with Parts 0 to 8 beside it.** These points in the original text are now out of date:
>
> - Section 3 says QR and scan-to-verify are **not in this version**. They are built now (Part 3).
> - Section 5 lists the first set of screens. The screens were rebuilt in the web design and QR screens were added (Parts 3 and 4).
> - Section 7 says custom fonts were not used and that there is a dark mode in the earlier version. Fonts are now Onest, Newsreader and IBM Plex Mono, and the app is light only to match the web.
> - Section 8's "Phase 2: QR" is done. Its prerequisite warning about the old verification endpoint still stands (Part 3, limit 1).
> - The text speaks only of "the web portal". There are two web folders; see Part 2.
> - Section 6 mentions migration 003 only. Migration **004** is also needed now.

### 1. What I think (the short answer)

Yes, build it, and build it with **Expo (React Native)** inside your existing `frontend/` workspace. The reasons:

- Your `@credlink/api-client` is plain TypeScript using `fetch`, so the mobile app can use it **unchanged**. One client, one set of types, one set of error messages for web and mobile.
- Expo gives you biometrics, secure storage and push notifications as maintained modules. You don't touch Xcode or Android Studio until you want to.
- Start with the **citizen** side. A phone is where a citizen gets asked "may this bank see your degree?" and where fingerprint approval makes sense. Issuing credentials and approving organisations are desk jobs and stay on the web.

**Do you need push notifications?** Yes, for one thing only. The whole consent flow is "someone asks, the citizen answers". Without push, requests sit unseen until the citizen happens to open the app. I added exactly one notification type (new data request) and kept it free of personal data.

**Is fingerprint worth it?** Yes, with a clear understanding of what it does (section 4).

### 2. Research findings

| Topic | What I found | What it means for you |
|---|---|---|
| Expo version | Expo SDK 58 (released 15 Oct 2026) is current: React Native 0.88, React 19.3 | The app is built on it |
| Monorepos | Expo detects pnpm workspaces automatically. From SDK 54 isolated installs work | Your pnpm workspace needs no Metro tweaks. I confirmed by bundling for Android and iOS |
| Biometrics | `expo-local-authentication` returns only "success or failure". Fingerprint works in Expo Go on Android. **Face ID does not work in Expo Go** | Test fingerprint immediately; Face ID needs a development build |
| Secure storage | `expo-secure-store` uses Keychain / Keystore. Its `requireAuthentication` option is not supported in Expo Go on iOS, and protected data **becomes unreadable if the user adds a new fingerprint** | I used plain secure storage plus an app-lock screen instead, so users can't be locked out by enrolling a finger |
| Push | Since SDK 53, **remote push does not work in Expo Go on Android**. A development build is required. Push needs an EAS `projectId` and Android needs Firebase (FCM) credentials | You can't test push in Expo Go. See section 6 |
| Sending push | Expo's push service takes a token and a message over HTTPS | The backend does this with a plain `fetch`, no new library |

### 3. Decisions

| Question | Decision | Why |
|---|---|---|
| Expo or bare React Native? | Expo | Faster, you can eject later |
| Who is the app for? | Citizens | Biggest benefit, smallest risk |
| Navigation | Expo Router (folders = screens, like Next.js) | Matches how your web app works |
| Registration on mobile | Always `CITIZEN` | The web form lets people pick BANK or COLLEGE, which is confusing |
| Token storage | Secure storage, with refresh | Access tokens last about an hour, so the backend needed a refresh endpoint |
| QR code / scan-to-verify | **Not in this version** | See section 7, prerequisite 1 |

### 4. How the fingerprint works, honestly

There are two levels, and it matters which one you have.

**Level 1: local check (built).**
Before approving, denying or revoking, the phone asks for fingerprint, face or PIN. It stops someone who picks up your unlocked phone from approving requests. It also powers an optional **app lock** that appears when you open the app or return after 30 seconds away.
What it does **not** do: prove anything to the server. The server only sees "a valid login token approved this", so a stolen token could still approve from another device.

**Level 2: device-bound approval (planned, Phase 3).**
The phone holds a private key that can only be used after a fingerprint. To approve, it signs "I approve request X for fields Y" and the server checks that signature against the public key registered for that user. Now the approval is cryptographic proof, and it ties neatly into the signed-credential model you already have. This needs a new backend table and a library that can create hardware-backed keys (passkeys or a biometrics key library), so I left it as its own phase.

Behaviour details I handled:

- Phone has fingerprint: it is used. Wrong too many times: the PIN is accepted.
- Phone has only a PIN: the PIN is used.
- Phone has **no screen lock at all**: the user gets a clear warning and must explicitly continue.
- On Android, strong (Class 3) biometrics are required for approvals.

### 5. What was built

**Mobile app** at `frontend/apps/mobile`:

| Area | Files |
|---|---|
| Screens | Login, Register, Home, Requests (Pending / Sharing / History), Request detail, Credentials, Credential detail, Activity, Settings |
| Security | `src/biometric.ts`, `src/auth/LockContext.tsx`, `src/components/LockScreen.tsx`, `src/auth/storage.ts`, `src/useConfirmedAction.ts` |
| Networking | `src/api.ts` wraps the shared client and refreshes expired tokens once, with one shared refresh when many calls fail together |
| Push | `src/push.ts`, plus tap-to-open handling in `app/_layout.tsx` |

Approval details worth knowing:

- The citizen can **switch off individual fields** before approving.
- If a request lists no fields, or asks for everything, the screen shows a warning. Reason: the backend treats an empty list as "share everything".
- The app never sends an empty selection, because the backend reads an empty list as "everything requested".

**Backend changes**:

| Change | Files |
|---|---|
| `POST /api/auth/refresh` | auth validator, service, controller, routes |
| `POST` and `DELETE /api/push-tokens` | `push.validator.ts`, `push.service.ts`, `push.controller.ts`, `push.routes.ts`, `app.ts` |
| Push on new consent request (single and batch) | `consent.service.ts` |
| New table | `migrations/003_push_tokens.sql` |

Push sending never throws, so a failed notification cannot break creating a request. Dead tokens (uninstalled apps) are removed automatically. The notification text only says which organisation is asking, nothing about your documents.

**Shared package**: `packages/api-client` gained `refreshSession`, `registerPushToken`, `unregisterPushToken`, `getConsent`, the `ConsentRecord` and `AuditLogRecord` types, and a fix so it doesn't crash in React Native (where `window` exists but `window.location` doesn't). Existing web code is unaffected, since everything added is new.

### 6. How to run it

#### Apply the changes

1. In your repo root (the folder containing `backend/` and `frontend/`), unzip `credlink-mobile-changes.zip` over it. `credlink-mobile.patch` shows exactly what changed if you want to review first.
2. Run `backend/migrations/003_push_tokens.sql` in the Supabase SQL editor.
3. In `frontend/`, run `pnpm install`.
4. Delete `frontend/package-lock.json`. You use pnpm, and two lock files confuse EAS builds.

#### Try it today (no build needed)

```bash
cd backend && npm run dev                 # backend on port 5000
cd frontend/apps/mobile && pnpm start     # scan the QR with Expo Go
```

Your phone and computer must be on the same Wi-Fi. Create a citizen account in the app, then have a bank or employer account on the web portal send you a request.

This tests login, credentials, requests, approve and deny, and **fingerprint on Android**.

#### Test push and Face ID (needs a development build)

1. `pnpm dlx eas-cli login`, then `eas init` in `apps/mobile` (this fills in `extra.eas.projectId` in `app.json`).
2. Add a Firebase project and upload the FCM credentials (EAS guides you through it).
3. `eas build --profile development --platform android`, install the app, and use a **real phone**.
4. Turn on **New request alerts** in Settings, then send a request from the web portal.

#### Before using a real backend URL

Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env`. It must be `https://` for release builds.

### 7. What I verified, and what I did not

**Verified:**

- Backend typechecks cleanly.
- Mobile app typechecks cleanly in strict mode.
- The app bundles for **both Android and iOS**, which proves the monorepo, the shared package and every dependency resolve.
- Helper functions and the push-token validator pass small tests.

**Not verified:**

- I could not run the app on a phone or emulator here, so layout and feel are unchecked.
- Push has not been tested end to end (it needs your EAS and Firebase accounts).
- Fingerprint prompts and the lock screen were written to the Expo documentation but not exercised on hardware.
- App icons are the Expo placeholders. The logo image files were not in your export.
- I didn't use your custom fonts (Onest, Newsreader).

Please test on a real device before relying on any of this.

### 8. Roadmap

#### Prerequisites (do these first)

1. **Make verification require consent.** Today `consentId` is optional in `POST /api/verification/verify-credential`, so any logged-in user with a credential ID gets all claims. Also fix `accessSharedCredential`, which falls back to all claims. Until then, do **not** add QR scan-to-verify, because it would make this leak easy to use.
2. **Remove or lock down `/api/demo/dashboard`** (no login required).
3. Restrict `GET /api/profiles/citizens` by role.
4. Replace `cors({ origin: true })` with an allow-list. Native apps don't need CORS, so this only affects web.

#### Phases

| Phase | What | Notes |
|---|---|---|
| 1 (done) | Citizen app, app lock, biometric approval, push | This delivery |
| 2 | QR on credentials and a verifier scan screen | Needs prerequisite 1 |
| 3 | Device-bound approval signatures (Level 2 above) | New `devices` table plus challenge and verify endpoints |
| 4 | Offline view of credentials, cached securely | |
| 5 | Issuer features on mobile (issue, revoke) for staff | Only after role handling is cleaned up |
| 6 | Per-organisation signing keys | Fixes a backend limit below |

### 9. What else can we improve

**Found while reading the backend:**

- **Only one signing key exists** (NIT's). Credentials from organisations created in the app are signed with it, and verification then checks that issuer against the domain it is accredited for. I expect non-education credentials to fail verification. Test it.
- The batch request path writes the audit event `CONSENT_REQUESTED`, which the database `CHECK` constraint does not allow, so those audit rows are probably silently dropped. Add it to the constraint or use an existing event name.
- `batchRequestConsent` contains a hard-coded organisation ID for admin users.
- `requireRole` exists but is never used on any route.
- There is no password reset or email verification.
- Revocation reasons live in the audit log, while migration 002 added unused columns for it.

**Product ideas:**

- Time-boxed sharing ("share for 7 days") with an expiry picker on the approval screen.
- A "who has seen my data" history per credential.
- A trusted issuer badge from the trust registry.
- Notify the citizen when a credential is revoked or about to expire.
- Multi-language support (English, Hindi, Marathi), likely valuable in India.
- Automated tests for permission rules on the backend, since RLS does not protect the API.
- Screen tests and an EAS build pipeline in CI.


---

## Appendix B: CredLink explained from zero (as first delivered)

> **Note:** this guide describes the **older** `frontend/` folder. A redesigned `frontend-v2/` folder also exists and is the newer one (Part 2). The backend sections apply to both. Since this was written, the backend also gained `push` and `share` features (Parts 1 and 3).

Read it in order. Parts 1 and 2 need no technical knowledge. Part 3 onwards is for working on the code. Don't try to absorb it all in one sitting.

---

### Part 1: The very simple version

#### The problem

You finish college and apply for a job. The company asks: "Prove you have this degree."

Today you send a scanned PDF. But anyone can edit a PDF. So the company emails your college, waits days, and maybe never gets a reply. A bank or hospital asks for documents and the same thing happens again.

#### The idea

CredLink is like **a digital locker for official certificates**, where:

1. The **college** puts your degree in, with a tamper-proof seal.
2. **You** decide who may see it.
3. The **company** checks the seal and knows in seconds that it is real.

#### One story

| Step | What happens |
|---|---|
| 1 | The network admin says "NIT is a real college. Trust it." |
| 2 | NIT issues Riya a B.Tech degree inside CredLink. |
| 3 | A bank sends Riya a request: "May I see your degree?" |
| 4 | Riya taps **Approve**. |
| 5 | The bank clicks **Verify**. The system checks: seal OK? college trusted? not cancelled? not expired? |
| 6 | The bank sees a green or red result. Everything is written in a logbook. |

That is the whole project. Everything else is detail about doing these six steps safely.

#### The scary words, in plain language

| Word | Plain meaning | Everyday comparison |
|---|---|---|
| **Credential** | A digital certificate | Your marksheet |
| **Claim** | One fact inside it | "CGPA: 8.9" |
| **Issuer** | Who gives the certificate | The college |
| **Holder / Subject** | Who the certificate is about | You |
| **Verifier** | Who checks it | The company or bank |
| **Consent** | Your permission to look | "Yes, you may see it" |
| **Revoke** | Cancel it | College withdraws a degree |
| **Trust Registry** | List of approved issuers | List of recognised universities |
| **Audit log** | Diary of who did what | A visitor register |
| **Digital signature** | A seal that breaks if anything changes | A wax seal on a letter |
| **Private key** | The secret stamp that makes the seal | The principal's stamp, locked away |
| **Public key** | What anyone uses to check the seal | A sample of the stamp impression |
| **DID** | A unique ID for an organisation or person | A roll number that also helps find the public key |
| **VC (Verifiable Credential)** | A certificate in a standard format that software can check | A certificate with a built-in seal |
| **JWT** | The long string that holds the data plus the seal | A sealed envelope written as text |
| **Hash** | A short fingerprint of some data | Change one letter and the fingerprint changes completely |

---

### Part 2: The user's point of view

#### Who uses it

| Role | Can do |
|---|---|
| **Citizen** | See their certificates, approve or reject requests, take permission back |
| **College** (issuer) | Issue and cancel certificates |
| **Hospital / Employer / Bank** | Ask citizens for documents and verify them |
| **Network Admin** | Approve organisations, manage the trusted list |

The design has all of these, but **only the college (NIT) has a working seal today**. See Part 5.

#### The screens

| Screen | What it is for |
|---|---|
| Landing page | Marketing page explaining the product |
| Login / Register | Getting in |
| Dashboard | Summary for your role |
| Credentials | List, issue, cancel and view certificates |
| Verification | Request documents, approve them, check them |
| Organizations | Register and approve institutions |
| Audit | The logbook |
| Trust Registry | Currently just sends you to Organizations |

It is also a **PWA**: a website you can "install" on a phone like an app.

---

### Part 3: The developer view, still beginner friendly

#### Think of a restaurant

| Restaurant | Software | In this project |
|---|---|---|
| Dining area and menu | **Frontend**: what you see and click | Next.js + React |
| Kitchen | **Backend**: does the work and enforces rules | Node.js + Express |
| Store room | **Database**: keeps the data | PostgreSQL, hosted by Supabase |
| Waiter | **API**: carries requests and answers | URLs like `/api/credentials` |
| Bouncer | **Authentication**: who are you? | Supabase Auth |
| "Staff only" sign | **Authorization**: what may you do? | Checks in the backend services |

Other terms:

- **TypeScript**: JavaScript that also checks you use the right kind of data.
- **Supabase**: a ready-made online service giving you a database and a login system.
- **Veramo**: a library that creates and checks the digital seals.
- **Zod**: checks that incoming data has the right shape.
- **Tailwind**: styling by adding short class names.

#### How a click travels

```text
You click "Issue credential"
  -> Frontend page                 credentials/page.tsx
  -> API client                    packages/api-client/index.ts
  -> Route  (which URL?)           routes/credential.routes.ts
  -> Middleware (logged in?)       middleware/authMiddleware.ts
  -> Controller (read request)     controllers/credential.controller.ts
  -> Validator (data correct?)     validators/credential.validator.ts
  -> Service (the real rules)      services/credential.service.ts
  -> Veramo (seal it) + Database (save it)
  -> Answer goes back to the screen
```

**This is the most important thing to learn.** Every backend feature follows this pattern: route → controller → service.

#### Folder map

```text
backend/
  src/server.ts        starts the server
  src/app.ts           connects all the URLs
  src/routes/          list of URLs
  src/middleware/      login check, error handling
  src/controllers/     take the request, send the reply
  src/validators/      check input
  src/services/        THE BRAIN: business rules
  src/veramo/          keys and signing
  src/config/          environment settings, database connection
  migrations/          SQL that creates the database tables
  scripts/, tests/     helper and test programs
frontend/
  apps/web/src/app/        pages (folder name = URL)
  apps/web/src/components/ reusable UI pieces
  apps/web/src/hooks/      shared logic (who is logged in)
  apps/web/src/lib/        helpers and FAKE sample data
  packages/api-client/     all calls to the backend
```

---

### Part 4: Advanced, how it really works

#### 4.1 The database

| Table | Holds | Links to |
|---|---|---|
| `profiles` | Every user | Supabase login account |
| `organizations` | Colleges, banks and so on | |
| `organization_members` | Who works where, and as what | user + organization |
| `credentials` | Certificates, claims and the signed JWT | subject + issuer |
| `consents` | Permission requests | citizen + requesting org + credential |
| `trust_registry` | Trusted issuers | organization |
| `audit_logs` | History | actor + organization |

There are **two kinds of role**. Keep them separate in your head:

- `profiles.role`: what you are on the platform (CITIZEN, COLLEGE, BANK, HOSPITAL, EMPLOYER, ADMIN).
- `organization_members.member_role`: your job inside one organisation (ADMIN, ISSUER, VERIFIER, MEMBER).

Issuing depends mainly on the second one.

Also, two vocabularies for "domain": organisations use `college / bank / hospital / employer`, credentials use `education / finance / healthcare / employment`.

#### 4.2 Login

1. You send email and password to `POST /api/auth/login`.
2. Supabase checks them and returns an **access token** (a temporary entry pass).
3. The browser stores it in `localStorage` as `credlink_auth_token`.
4. Later requests carry `Authorization: Bearer <token>`.
5. `authenticateUser` checks the token, loads your profile and membership, and puts them in `req.user`.

#### 4.3 RLS, and why you shouldn't rely on it here

**Row Level Security** means the database itself decides which rows a user may see. The migration sets it up.

But the backend connects with `supabaseAdmin`, which uses the **secret key and bypasses RLS**. So for API requests, the only protection is the `if` checks written in the service files. **If you add a new endpoint and forget the check, the data is exposed.**

#### 4.4 Issuing a credential

`CredentialService.createCredential`:

1. If you are not ADMIN, your organisation is taken from your membership.
2. Checks the student exists.
3. Checks you are ADMIN or ISSUER in that organisation.
4. Checks the organisation is APPROVED, is an issuer, and may issue this type.
5. Builds the credential:

```json
{
  "id": "urn:uuid:<credential id>",
  "issuer": { "id": "did:key:..." },
  "issuanceDate": "...",
  "credentialSubject": { "id": "urn:uuid:<student id>", "name": "Riya", "cgpa": "8.9" }
}
```

6. Veramo signs it with an **Ed25519** private key and produces a **JWT**.
7. Saves it to the database (the JWT goes in the column `issuer_signature`).
8. Writes an audit log.

A JWT looks like `header.payload.signature`. The first two parts are only **encoded, not encrypted**: anyone holding it can read it. The signature only stops them **changing** it.

`did:key` is a DID that contains the public key inside the ID itself, so no lookup server is needed.

#### 4.5 Verification: the heart of the project

`TrustService.verifyCredentialComprehensive` asks these questions in order. Any "no" means **REJECTED**.

```text
1. Do I have the JWT?
2. Is the signature valid?                  (maths)
3. Does this credential exist in our DB?
4. Is the issuer in the trust registry as VERIFIED?
5. Is the issuer approved for this domain?
6. Is it not revoked, not expired, and VALID?
7. If a consentId was sent: is the consent approved, unexpired,
   for this citizen? Keep only approved claims, then use up the consent.
8. APPROVED + audit log
```

Why both 2 and 4? A valid signature only proves **who signed**. The trust registry answers **whether we should believe that signer**. A fake university can sign perfectly well.

#### 4.6 Consent lifecycle

```text
PENDING --> APPROVED --> REVOKED   (citizen takes it back)
   |            |
   |            +------> EXPIRED   (time ran out, or used once)
   +------> DENIED
```

**Selective disclosure** means showing only some facts, for example "degree: yes" without your CGPA. Here it is done by the server filtering the fields. It is not a cryptographic technique.

#### 4.7 Startup

`server.ts` calls `initIssuerAgent()`, which loads the private key from environment variables, signs a test credential to check the key works, makes sure the NIT organisation and its trust entry exist, and only then starts listening. Keys are held in memory only.

#### 4.8 Frontend

- **Next.js App Router**: `app/(dashboard)/audit/page.tsx` becomes the URL `/audit`. Brackets group folders without appearing in the URL.
- `useRoleContext.tsx` holds the logged-in user and decides which view to show.
- `app/api/[...path]/route.ts` is a **proxy**: the deployed site forwards `/api/...` to the backend.
- Several pages **fall back to fake data** from `mockData.ts`. A screen that looks like it works may not be talking to the server at all.

---

### Part 5: The honest state of the project

This is a working **prototype**, not a production system. These come from reading the code; I have not run it, so test each one.

#### Fix first (security)

| # | Problem | Where | Why it matters | Fix idea |
|---|---|---|---|---|
| 1 | `/api/demo/dashboard` needs **no login** | `routes/demo.routes.ts` | Returns credentials including signed JWTs, plus consents and audit logs | Remove it, or require login and return fake data |
| 2 | Consent is **optional** during verification | `trust.validator.ts`, `trust.service.ts` | A logged-in user with a credential ID gets all claims | Require consent unless you are the owner or issuer |
| 3 | Sharing **falls back to all claims** | `consent.service.ts`, `accessSharedCredential` | If approved field names don't match, everything is shown | Show nothing when nothing matches |
| 4 | Any logged-in user can list all citizens | `GET /api/profiles/citizens` | Leaks names, emails, phones | Restrict by role |
| 5 | CORS accepts any website (`origin: true`) | `app.ts` | Too open | Allow only your own domains |

If this is deployed with real people's data, tell whoever owns it about number 1 **today**.

#### Design gaps

- **Only one signing key.** Organisations created in the app get `did:credlink:...`, so their credentials are signed with **NIT's key**. NIT is accredited only for education, so I expect non-education credentials to fail verification.
- **No real wallet.** Credentials live on the server; the citizen holds no key.
- **Anyone can register as BANK, COLLEGE and so on.** Only ADMIN is blocked. It doesn't by itself grant issuing rights, but it is confusing.
- A user in several organisations only gets one of them.
- `requireRole` middleware exists but no route uses it.
- `generateCredentialSignature` in `credential.service.ts` appears to be unused old code.
- Migration 002 adds revocation columns, but the code stores the reason in the audit log instead.
- No password reset, no token refresh.

#### About the `docs/` folder

It contains older audit reports, and some are out of date. For example, they say the demo endpoint queries a table that doesn't exist, but the current code uses the right table. **Trust the code over the documents.**

---

### Part 6: Running it on your laptop

**Use your own Supabase project**, never the live one.

1. Install Node.js (a current LTS), pnpm and Git.
2. Create a free Supabase project. In its SQL editor run `001_...sql`, then `002_...sql`.
3. Backend:

```bash
cd backend
npm install
# copy .env.example to .env and fill in the Supabase values
npx tsx scripts/generate-issuer-identity.ts   # put the output in .env
npm run dev                                   # http://localhost:5000/api/health
```

4. Frontend, in a second terminal:

```bash
cd frontend
pnpm install
pnpm dev                                      # http://localhost:3000
```

**Watch out:**

- `frontend/.env.example` sets `NEXT_PUBLIC_API_URL=http://localhost:3000`, which is the frontend itself. Use `http://localhost:5000`.
- The proxy defaults to a **deployed Railway backend**. Set `BACKEND_URL=http://localhost:5000` so you never touch live data by accident.
- Open the test and seed scripts before running them. They change database data.

---

### Part 7: How to upgrade it

#### What to learn, in order

1. JavaScript basics: variables, functions, objects, arrays
2. `async` / `await`
3. HTTP: GET, POST, status codes (200, 401, 403, 404)
4. Express: routes and middleware
5. SQL basics, then Supabase queries
6. TypeScript types
7. React components and state, then Next.js pages
8. JWT and public/private keys

#### Roadmap

| Stage | Task | Difficulty |
|---|---|---|
| 0 | Run it, log in, follow one request with `console.log` | Easy |
| 1 | Fix the 5 security problems, one commit each | Easy to medium |
| 2 | Remove fake data fallbacks; show real loading and error states | Medium |
| 3 | Add automated tests for the permission rules | Medium |
| 4 | Password reset and token refresh | Medium |
| 5 | A separate signing key per organisation, stored securely | Hard |
| 6 | QR code verification page for verifiers | Medium |
| 7 | Citizen wallet and cryptographic selective disclosure (e.g. SD-JWT) | Very hard |

#### A good first change

Fix number 3 (sharing all claims). It is small, it is in one function, and it teaches you consent, claims and testing.

---

### Check yourself

1. Who are the issuer, holder and verifier?
2. Why isn't a valid signature enough?
3. Which file holds the rules for issuing a credential?
4. Why doesn't RLS protect the API?
5. Can someone read what is inside a JWT?

<details>
<summary>Answers</summary>

1. College, you, the company or bank.
2. It proves who signed, not that the signer is trustworthy.
3. `backend/src/services/credential.service.ts`
4. The backend uses the secret key, which bypasses it.
5. Yes. It is signed, not encrypted.

</details>

#### One-line summary

> CredLink lets trusted organisations give you tamper-proof digital certificates, which others can check, ideally only with your permission.
