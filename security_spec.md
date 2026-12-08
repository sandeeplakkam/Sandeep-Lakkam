# Daily Jobs — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any unmatched path in `/databases/{database}/documents` is strictly denied for all reads and writes.
2. **Verified Owner Isolation**: Every document in `workspaceRecords/{recordId}` and `laborComplianceConsents/{userId}` belongs strictly to `request.auth.uid` with `request.auth.token.email_verified == true` required for all writes.
3. **Path ID Hardening**: All single-document operations (`get`, `create`, `update`, `delete`) validate document IDs via `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).
4. **Strict Schema & Size Bounds**: Every string field enforces `.size()` bounds matching `firebase-blueprint.json`. No shadow/ghost keys allowed (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update).
5. **Temporal & Immutability Integrity**: `createdAt` and `ownerId` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
6. **Terminal State Lock**: Once a `workspaceRecords` document has `status == 'archived'`, no further client updates are permitted.
7. **Secure List Enforcement**: `allow list` on `workspaceRecords` explicitly enforces `resource.data.ownerId == request.auth.uid`. `laborComplianceConsents` disables `list` completely (owner-only single-doc `get`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /workspaceRecords/rec1` with `auth == null`.
2. **Unverified Email Write**: `CREATE /workspaceRecords/rec1` with `auth.token.email_verified == false`.
3. **Identity Spoofing on Create**: `CREATE /workspaceRecords/rec1` with `ownerId: "victim_uid"` while signed in as `attacker_uid`.
4. **Shadow/Ghost Field Injection**: `CREATE /workspaceRecords/rec1` with extra field `isAdmin: true`.
5. **Oversized Title Resource Poisoning**: `CREATE /workspaceRecords/rec1` with `title` of length `250` (> `160`).
6. **Malicious Non-HTTPS External URL**: `CREATE /workspaceRecords/rec1` with `externalUrl: "javascript:alert(1)"`.
7. **Client-Spoofed Timestamp**: `CREATE /workspaceRecords/rec1` with `createdAt` set to a past client timestamp instead of `serverTimestamp()`.
8. **ID Poisoning**: `CREATE /workspaceRecords/bad$id!!with..invalid` violating `isValidId()`.
9. **Owner Transfer on Update**: `UPDATE /workspaceRecords/rec1` attempting to mutate `ownerId` or `createdAt`.
10. **Terminal State Bypass**: `UPDATE /workspaceRecords/rec1` when existing `status == 'archived'`.
11. **Cross-Tenant PII Read**: `GET /laborComplianceConsents/victim_uid` while signed in as `attacker_uid`.
12. **Blanket List Scraping**: `LIST /workspaceRecords` without filtering to `ownerId == request.auth.uid`, or `LIST /laborComplianceConsents`.
