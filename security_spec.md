# Security Specification — Degree of Control in Bipolar Patients (BD-Control Jordan)

## 1. Master Source of Truth & Data Invariants

1. **Master Gate (`/researchers/{uid}`)**: All access to clinical participant records (`/participants/{id}`), STROBE logs (`/strobe_logs/{id}`), and study settings (`/study_config/default`) is derived from either the bootstrapped PI (`noobyesnoob@gmail.com` with `email_verified == true`) or an active `status == 'approved'` document in `/researchers/{uid}`. Revoking a colleague synchronously terminates access to all collections and subcollections.
2. **Zero Self-Assigned Privilege**: Users creating their own `/researchers/{uid}` document can ONLY set `role: 'researcher'` and `status: 'pending'` unless they present a valid `/team_invites/{inviteId}` document whose `email` matches `request.auth.token.email` (with `email_verified == true`).
3. **PII Isolation (Split Collection)**: Optional administrative street addresses (`pii_address`) are strictly forbidden in `/participants/{participantId}` and isolated in `/participants/{participantId}/private_pii/address`, readable and writable ONLY by the collecting researcher (`createdBy == request.auth.uid`) or the PI (`isAdmin()`). Private user profiles (`/users/{uid}`) are strictly readable only by `isOwner(uid) || isAdmin()`.
4. **Terminal State Locking**: Once a participant record reaches `status == 'completed'`, non-PI researchers cannot overwrite or delete it. Only `isAdmin()` (PI) may amend or reopen completed clinical records.
5. **Temporal Integrity & Immutability**: All `createdAt` and `updatedAt` fields must strictly equal `request.time`. Ownership fields (`createdBy`, `uid`, `loggedBy`, `ownerId`) and `createdAt` are immutable after creation.
6. **Strict Schema & Bounds**: Every document enforces `hasAll` + `hasOnly` on creation, `affectedKeys().hasOnly(...)` on update, string `.size()` caps, regex ID guards (`^[a-zA-Z0-9_\-]+$`), and bounded arrays with element-type guards.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Collection | Malicious Payload / Action | Expected Result |
|---|---------------|-------------------|----------------------------|-----------------|
| 1 | Self-Assigned PI Escalation | `/researchers/{uid}` | Non-PI creates own doc with `{ role: "pi", status: "approved" }` | `PERMISSION_DENIED` |
| 2 | Unverified Email Admin Spoof | `/study_config/default` | Request with `email: "noobyesnoob@gmail.com"` and `email_verified: false` | `PERMISSION_DENIED` |
| 3 | Unapproved User Clinical Scrape | `/participants` | Authenticated non-member attempts `list` query | `PERMISSION_DENIED` |
| 4 | Shadow Field Injection | `/participants/{id}` | Approved member creates record with extra ghost field `{ isVerified: true }` | `PERMISSION_DENIED` |
| 5 | PII Leakage into Clinical Doc | `/participants/{id}` | Approved member puts `pii_address: "123 Main St"` inside `/participants/{id}` | `PERMISSION_DENIED` |
| 6 | Cross-Researcher PII Read | `/participants/{id}/private_pii/address` | Colleague B attempts `get` on Colleague A's participant PII doc | `PERMISSION_DENIED` |
| 7 | Terminal State Tampering | `/participants/{id}` | Non-PI researcher attempts `update` on a `status: "completed"` record | `PERMISSION_DENIED` |
| 8 | Creator Identity Spoofing | `/participants/{id}` | Approved member creates record with `createdBy: "other_user_uid"` | `PERMISSION_DENIED` |
| 9 | Client Timestamp Backdating | `/strobe_logs/{id}` | Approved member creates log with client timestamp `2020-01-01T00:00:00Z` instead of `request.time` | `PERMISSION_DENIED` |
| 10 | Resource Poisoning (1MB ID / String) | `/participants/{poisonId}` | Doc ID with 300 chars or `interviewer` string > 100 chars | `PERMISSION_DENIED` |
| 11 | Array Overflow / Type Poisoning | `/participants/{id}` | `clinical.meds_list` with 50 items or non-string first element `[123]` | `PERMISSION_DENIED` |
| 12 | Immutable Audit Log Mutation | `/strobe_logs/{id}` | Approved researcher attempts `update` or `delete` on an existing STROBE log | `PERMISSION_DENIED` |
