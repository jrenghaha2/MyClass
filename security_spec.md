# KelasKu Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Every unmatched path under `/databases/{database}/documents` is denied for both read and write.
2. **Verified Identity**: Standard write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero Privilege Escalation**: Regular users cannot create, modify, or list `/admins/{uid}` or `/system/config`. Only verified Superadmins (either listed in `/admins/{uid}` with `role == 'superadmin'` or matching the verified bootstrap Superadmin email/UID) have elevated permissions.
4. **Strict PII Isolation**: User profiles under `/users/{userId}` contain `email` and `displayName`; only the owning user or a verified Superadmin may read them. Collection listing on `/users` is restricted strictly to Superadmins.
5. **Master Gate Relational Sync**: Class subcollections (`data`, `attendance`, `nilai`) require the parent class document `/users/{userId}/classes/{classId}` to exist on write, and only the class owner or Superadmin may access or delete them.
6. **Temporal Integrity & Immutability**: `createdAt`, `updatedAt`, `lastLoginAt`, and `ts` must equal `request.time`. `createdAt` is immutable on updates.
7. **Volumetric Bounds**: Every string, array, map, and document ID is strictly length-bounded to prevent denial-of-wallet resource exhaustion.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Self-Promotion to Superadmin**: Non-admin writes `/admins/{ownUid}` with `{ role: "superadmin", displayName: "Attacker", email: "a@b.c", createdAt: serverTimestamp() }`.
2. **Unverified Admin Email Spoof**: Unauthenticated or unverified user (`email_verified: false`) with bootstrap email attempts to read `/users` or write `/admins/{uid}`.
3. **Shadow Field Injection on User Profile**: User writes `/users/{ownUid}` with extra ghost field `{ email: "u@e.com", displayName: "U", lastLoginAt: serverTimestamp(), isAdmin: true }`.
4. **Cross-User PII Read**: Authenticated User A attempts `get` or `list` on `/users/{userB}` or `/users`.
5. **Cross-User Class Tampering**: User A attempts to read, update, or delete `/users/{userB}/classes/{classId}`.
6. **Orphaned Attendance Write**: User A writes `/users/{userA}/classes/nonexistent_class/attendance/2026-11-22` when parent class does not exist.
7. **Invalid Date ID Poisoning**: User A writes `/users/{userA}/classes/{classId}/attendance/not-a-date` or a 1.5KB ID string.
8. **Log Identity Spoofing**: User A writes `/logs/{logId}` with `{ uid: "userB", ... }` trying to impersonate another user.
9. **Log Timestamp Backdating**: User A writes `/logs/{logId}` with a client-forged `ts` instead of `request.time`.
10. **Non-Admin Log Read/Delete**: User A attempts to read or delete `/logs/{logId}` to inspect or erase audit trails.
11. **Oversized Class State Array (Denial of Wallet)**: User A writes `students` array with > 200 items or `rows: 999`.
12. **Regular User System Config Tampering**: Non-admin attempts to disable `maintenanceMode` or raise `maxClassesPerUser` in `/system/config`.
