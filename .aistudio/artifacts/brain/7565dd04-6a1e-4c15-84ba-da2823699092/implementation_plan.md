# App Store & Google Play Launch Flow, Optional Auth, and Account Deletion

This refactor brings GeoVigil's onboarding, authentication, and data-deletion lifecycle into compliance with Apple App Store and Google Play guidelines. Users can acknowledge the liability disclaimer locally (`v2026.1`) and enter the map immediately without mandatory sign-in, optionally link a Google account from the top bar or About modal, permanently delete both their Firestore record and Firebase Auth account in-app, and inspect clickable official **Data Sources** links in the legal modal.

## User Review & Critical Decisions

> [!IMPORTANT]
> All core launch-flow preferences below were confirmed during clarification and govern this plan:

- **Confirmed Persistence Across Reloads**: Saving the `v2026.1` liability acknowledgment status and timestamp in `localStorage` allows returning users to enter the map directly on reload until the disclaimer version changes or they explicitly exit/reset their session.
- **Confirmed Direct Map Entry**: Checking the liability box and entering from the launch screen takes the user straight to the map and location prompt without triggering a second automatic About & Legal popup.
- **Confirmed Top-Bar Account Control**: Always display the Account icon in the top bar—opening the Account & Legal modal for optional **Sign in with Google** when browsing as a guest, or showing the signed-in email status when authenticated.
- **Firestore Deletion Rule Update**: Current security rules explicitly block document deletion (`allow delete: if false`). Enabling user-initiated **Delete Account & Data** requires updating the owner rule on the private accountability path to allow self-deletion, linting rules with ESLint, and deploying the updated ruleset before client deletion runs.

---

## 1. Overview & Core Concept

- **What It Does**: Decouples emergency-disclaimer accountability from mandatory Google authentication so anyone can review the terms, confirm personal accountability locally, and immediately access live global telemetry. Authenticated features (cloud-synced accountability, sign-out, and permanent account + data deletion) become cleanly optional inside the top-bar account modal.
- **Target Audience**: First-time mobile/web visitors, store policy reviewers (App Store Guideline 5.1.1 / Google Play Account Deletion Policy), and returning users who prefer guest access or optional Google linking.
- **Key Value**: Zero login-wall friction on launch, complete local + cloud accountability traceability (`v2026.1`), and compliant self-service account & data removal (`deleteUser()` + Firestore cleanup).

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Guest Launch & Local Acknowledgment**:
     - On first visit, the **Accountability & Quick-Reference Gate** appears over the dimmed map. Checking the acknowledgment checkbox enables the primary **Acknowledge & Enter GeoVigil** button immediately—no Google Sign-In required.
     - Confirming writes `{ acknowledged: true, version: "v2026.1", timestamp }` to `localStorage` and unlocks the map immediately (proceeding straight to the one-time location prompt when applicable).
     - On subsequent visits/reloads, the stored `v2026.1` acknowledgment is detected automatically and skips the launch gate.
  2. **Optional Google Sign-In (Top Bar & About Modal)**:
     - The top bar always displays a compact Account button: a neutral guest icon (`Account` / `Sign In`) when signed out, or the existing emerald verified-email chip when signed in.
     - Clicking it opens the **About & Legal Disclaimer** modal, whose top Account section presents a **Sign in with Google** button when signed out (allowing optional Firebase Auth linking without disrupting map state) or account metadata + actions when signed in.
     - The launch gate can also retain a clearly marked secondary/optional **Sign in with Google** link or leave Google Auth strictly optional once acknowledged, keeping focus on frictionless entry.
  3. **In-App Account & Data Deletion (`Delete Account & Data`)**:
     - When signed in inside the **About & Legal Disclaimer** modal, a red **Delete Account & Data** button sits alongside **Sign Out**.
     - Clicking **Delete Account & Data** opens a dedicated in-modal confirmation dialog clearly explaining that all linked user data in Firestore and the Firebase Auth account will be permanently deleted, with **Cancel** and **Confirm Permanent Deletion** controls.
     - Upon confirmation, the app deletes the user's private Firestore accountability document (if it exists), invokes Firebase Auth `deleteUser()` (gracefully triggering popup re-authentication if Firebase returns `auth/requires-recent-login`), clears local session state & acknowledgment storage, closes active drawers/modals, and resets cleanly to the initial gate.
  4. **Data Sources Links**:
     - The **About & Legal Disclaimer** modal displays a clearly labeled **Data Sources** section with clickable external links to **USGS** (`https://earthquake.usgs.gov`), **GDACS** (`https://www.gdacs.org`), **NASA EONET** (`https://eonet.gsfc.nasa.gov`), and **UN News** (`https://news.un.org`) alongside the complete audited source attribution catalog.

- **Visual Identity & Theme**:
  - Preserves GeoVigil's calibrated dark/light dual-theme palette (`bg-slate-950` / `bg-slate-900` dark surfaces with `src/index.css` light-mode counterparts), `Inter` UI typography, and `JetBrains Mono` tabular figures for versions (`v2026.1`) and UTC timestamps.
  - **Destructive Action Hierarchy**: **Delete Account & Data** uses high-contrast rose/crimson styling (`bg-rose-700 hover:bg-rose-600 border-rose-500 text-white`) paired with a calm confirmation guard so accidental taps cannot trigger deletion.
  - **Zero-Pill Discipline & Contrast**: Account status, version (`v2026.1`), and license/source labels render as unboxed typographic metadata with `·` separators and ≥ 4.5:1 WCAG AA contrast across both light and dark modes.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Preserve Returning Guest Sessions Instead of Wiping Storage on Mount**
  - *Chosen Approach*: Remove the startup full-wipe (`signOut` + `localStorage.clear()`) on initial mount, and only clear local session/acknowledgment data when the user explicitly triggers **Exit App**, **Delete Account & Data**, or when the stored disclaimer version differs from `v2026.1`.
  - *Why*: Wiping `localStorage` on every mount would invalidate `v2026.1` persistence and violate the user's confirmed requirement that returning visits remember acknowledgment. UI preferences (`theme`, `fontSize`, etc.) also stay intact across reloads.
  - *Alternatives Considered*: Session-only memory state (rejected because both store compliance and the prompt specifically mandate `localStorage` persistence with `v2026.1` and timestamp).
- **Decision 2: Delete Firestore Document Before Calling Firebase `deleteUser()`**
  - *Chosen Approach*: Update Firestore security rules to permit `allow delete` strictly when `request.auth.uid == userId` on `/users/{userId}/private/accountability`, validate rules via ESLint, deploy them via Firebase RPC, and delete the Firestore document *while the user still holds an active auth token*, followed immediately by `deleteUser()`. Handle `auth/requires-recent-login` by prompting Google popup re-authentication and retrying cleanly.
  - *Why*: Calling `deleteUser()` first revokes the Firebase ID token immediately, which would make any subsequent Firestore `deleteDoc()` fail with `PERMISSION_DENIED` and leave orphaned user data behind.
  - *Alternatives Considered*: Calling `deleteUser()` alone and leaving orphaned Firestore documents (rejected because Google Play Data Safety & Apple Guideline 5.1.1(v) explicitly require deleting associated user data alongside the account).
- **Decision 3: Single Clear Liability Gate + Optional Auth Section**
  - *Chosen Approach*: Refactor the launch gate into a neutral **Accountability & Usage Disclaimer** screen with immediate **Acknowledge & Enter GeoVigil** access, while placing optional **Sign in with Google** inside the top-bar account trigger and **About & Legal Disclaimer** modal.
  - *Why*: Directly satisfies Apple App Store Guideline 5.1.1 (apps must not force account registration/sign-in when core features do not require an account).

---

## 4. Technical Architecture & Data Strategy

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         Launch & Session Bootstrap                        │
│  • Reads localStorage accountability record { acknowledged, v2026.1, ts } │
│  • Listens to Firebase onAuthStateChanged (optional linked Google user)    │
└───────────────┬───────────────────────────────────────────┬───────────────┘
                │ Not Acknowledged (or exited)              │ v2026.1 Valid
                ▼                                           ▼
┌───────────────────────────────┐             ┌─────────────────────────────┐
│  Launch Accountability Gate   │             │    Main GeoVigil Workspace     │
│ • Quick-Reference Terms       │             │ • Top Bar Account Button    │
│ • Checkbox -> localStorage    │             │   (Guest or Verified Email) │
│   { acknowledged, v2026.1,ts} │             │ • Direct Map & Telemetry    │
│ • Enter Map Immediately       │             └──────────────┬──────────────┘
└───────────────────────────────┘                            │ Opens Modal
                                                             ▼
                                  ┌─────────────────────────────────────────┐
                                  │     About & Legal Disclaimer Modal      │
                                  │ • Signed Out -> Optional Google Sign-In │
                                  │ • Signed In  -> Sign Out                │
                                  │              -> Delete Account & Data   │
                                  │                 └─ Confirm Dialog       │
                                  │                    1. Delete Firestore  │
                                  │                    2. Auth deleteUser() │
                                  │                    3. Clear local state │
                                  │ • Clickable "Data Sources" Section      │
                                  │   (USGS, GDACS, NASA EONET, UN News +   │
                                  │    full audited attribution registry)   │
                                  └─────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Local Accountability State** (stored in `localStorage`): `{ acknowledged: boolean, version: "v2026.1", timestamp: string }`.
  - **Optional Cloud Accountability Record** (Firestore `/users/{uid}/private/accountability`): unchanged entity shape; updated with self-deletion permission for the authenticated owner (`allow delete: if isVerifiedOwner(userId) && isValidId(userId) && docId == 'accountability'`).
- **Interactive Component & State Mapping**:
  - **Launch Gate**: Checkbox toggles CTA state; confirming saves `v2026.1` + ISO timestamp to `localStorage`, closes the gate, and enters the map directly.
  - **Top-Bar Account Button**: Always visible; opens **About & Legal Disclaimer** modal whether browsing as a guest or signed in with Google.
  - **About & Legal Disclaimer Modal**: Renders optional **Sign in with Google** when signed out (syncing accountability if successful), **Sign Out** and red **Delete Account & Data** when signed in, an inline/nested confirmation modal with busy/error feedback (including re-auth recovery if `requires-recent-login` occurs), and the clickable **Data Sources** section (`USGS`, `GDACS`, `NASA EONET`, `UN News`, plus the full verified provider directory).
- **Security & Rules Verification**:
  - Update Firestore security rules for owner-scoped deletion on `/users/{userId}/private/accountability`, execute `@firebase/eslint-plugin-security-rules` validation, and deploy rules via `DeployRules` RPC prior to testing and finishing.
