# Oculus Health — Security Specification

## 1. Access Control Model
- **Authentication:** Google Sign-In only (`request.auth != null && request.auth.token.email_verified == true`).
- **Tenant Isolation:** Every health record lives under `/users/{userId}/...`. A user may only read, create, update, or delete records where `request.auth.uid == userId` AND (on writes/data checks) `incoming().ownerId == request.auth.uid` AND `existing().ownerId == request.auth.uid`.
- **Default Deny:** Root catch-all `match /{document=**} { allow read, write: if false; }` ensures no unmapped collection (including `/test/connection`) is readable or writable.
- **No Cross-User Leakage:** Zero public lists, zero unauthenticated access, zero cross-user queries. Triage links shared with doctors remain protected by server-side `scrypt`-hashed PIN verification outside Firestore.

## 2. Data Invariants & Limits
- Every document ID matches `^[a-zA-Z0-9_-]{1,80}$`.
- `ownerId` and `createdAt` are immutable after creation; `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
- Zero base64 image payloads (`data:` URLs rejected by `isSafeUrl()`). URLs must be empty, relative (`/assets/...`, `/src/...`), or `https://...`, max 300 chars.
- Exact `hasAll` / `hasOnly` field whitelists on create; `affectedKeys().hasOnly(...)` action-scoped whitelists on update.
- Strict upper bounds on all strings, lists (plus `[0]` type/length checks), and physiologically valid numeric ranges.
- Schema-level privacy isolation across `/profile/settings`, `/private/info`, `/meals`, `/prescriptions`, `/pregnancy/state`, `/newbornEvents`, and `/triageLogs`.

## 3. Dirty Dozen Attack Scenarios (Must All Fail)
1. Unauthenticated read of `/users/alice/meals/m1` → **DENY**.
2. Authenticated user `bob` reading `/users/alice/prescriptions/rx1` → **DENY**.
3. Authenticated user with `email_verified == false` writing `/users/alice/profile/settings` → **DENY**.
4. User `alice` creating a meal doc with spoofed `ownerId: "bob"` → **DENY**.
5. User `alice` updating `ownerId` or `createdAt` on an existing prescription → **DENY**.
6. User `alice` injecting an undeclared field (`isAdmin: true`, `extraBlob: "..."`) on create or update → **DENY**.
7. User `alice` uploading a `data:image/jpeg;base64,...` URI in `imageUrl` or `sourceImageUrl` → **DENY**.
8. User `alice` sending an oversized `dishName` (> 140 chars) or `notes` (> 500 chars) → **DENY**.
9. User `alice` writing a forged past/future timestamp for `createdAt` or `updatedAt` instead of `request.time` → **DENY**.
10. User `alice` submitting out-of-range numbers (`caloriesKcal: 99999`, `portionMultiplier: 50`, `tempC: 99`) → **DENY**.
11. User `alice` creating an invalid enum value (`lifeStage: "root"`, `eventType: "hack"`) → **DENY**.
12. User `alice` attempting to write to an unmapped collection `/admin/config` or `/public/patients` → **DENY**.
