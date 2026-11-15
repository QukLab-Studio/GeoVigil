# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Catch-All:** All unmatched paths under `/databases/{database}/documents` deny all `read` and `write` operations.
2. **PII Split Isolation:** Personally identifiable data (`email`, `displayName`, `uid`, `providerId`) resides solely at `/users/{userId}/private/accountability` and is readable (`get` only; `list` and `delete` forbidden) exclusively by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
3. **Strict Identity & Email Verification Integrity:**
   - `data.uid == request.auth.uid && data.uid == userId`
   - `data.email == request.auth.token.email` (preventing client-supplied spoofed emails)
   - `request.auth.token.email_verified == true`
4. **Immutable Audit History Fields:** On `update`, `uid` and `createdAt` must remain equal to `existing()`.
5. **Temporal Integrity:** `createdAt == request.time` on `create`; `updatedAt == request.time` on both `create` and `update`.
6. **Strict Keys & Bounded Lengths:** Every key is allowlisted via `hasAll` + `hasOnly` and every string adheres to blueprint `minLength`/`maxLength` and regex patterns (`isValidId`).

## 2. Adversarial "Dirty Dozen" Red-Team Payloads (All Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Read:** `GET /users/uid1/private/accountability` with `request.auth == null`.
2. **Cross-User PII Read:** `GET /users/victimUid/private/accountability` authenticated as `attackerUid`.
3. **Collection Scraping List:** `LIST /users/uid1/private` even as `uid1` (`allow list: if false`).
4. **Unverified Email Spoof:** `CREATE /users/uid1/private/accountability` with `email_verified: false`.
5. **Mismatched Email Spoof:** `CREATE /users/uid1/private/accountability` where `data.email` differs from `request.auth.token.email`.
6. **UID Impersonation:** `CREATE /users/victimUid/private/accountability` where `data.uid == 'victimUid'` as `attackerUid`.
7. **Shadow Field Injection:** `CREATE` or `UPDATE` adding extra ghost key `{ ..., isAdmin: true }`.
8. **False Acknowledgment Bypass:** `CREATE` or `UPDATE` setting `acknowledged: false`.
9. **Client Timestamp Forgery:** `CREATE` with backdated `createdAt` instead of `request.time`.
10. **Immortal Field Mutation:** `UPDATE` attempting to alter `createdAt` or `uid`.
11. **Path ID Poisoning:** `CREATE` with `userId` > 128 chars or containing illegal path chars.
12. **Arbitrary Subdocument Creation / Deletion:** `CREATE /users/uid1/private/otherDoc` or `DELETE /users/uid1/private/accountability`.
