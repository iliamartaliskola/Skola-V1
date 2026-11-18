# Security Specification — Ilia Martali School Firestore Rules

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified path in Firestore is explicitly denied (`allow read, write: if false;`).
2. **PII Isolation**: `studentRegistrations`, `bookReservations`, `contactMessages`, and `admins` contain personal contact details (`email`, `phone`, `studentName`, `parentName`) and are NEVER readable (`get` or `list`) by unauthenticated visitors or non-admin users.
3. **Initial State Pinning**: Public submissions (`bookReservations`, `studentRegistrations`, `contactMessages`) must enter with their initial workflow status (`'pending'`, `'new'`, `'unread'`) and exact `request.time` server timestamp.
4. **Relational Existence**: Every `bookReservations` document must reference an existing `books/{bookId}` document (`exists(...)`).
5. **Immutable Audit Fields & Strict Keys**: Every write validates exact required and allowed field sets (`hasAll` + `hasOnly`), preventing shadow fields, oversized strings, or tampered `createdAt` timestamps.
6. **Verified Admin Auth**: Admin access requires `request.auth != null && request.auth.token.email_verified == true` and either the bootstrapped school email (`ilia.martali.skola@gmail.com`) or an active `/admins/{uid}` record.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated PII Read**: Anonymous `get`/`list` on `/studentRegistrations` or `/bookReservations` or `/contactMessages`.
2. **Unverified Email Admin Spoof**: Authenticated user with `email: "ilia.martali.skola@gmail.com"` and `email_verified: false` attempting to read `/studentRegistrations`.
3. **Self-Assigned Admin Escalation**: Regular signed-in user attempting `create` on `/admins/{uid}` with `role: "admin"`.
4. **Shadow Field Injection**: Creating a `bookReservations` document with an extra ghost field `{ isApproved: true }`.
5. **Status Shortcutting on Create**: Creating a `studentRegistrations` document directly with `status: "enrolled"` instead of `"new"`.
6. **Orphaned Book Reservation**: Creating a `bookReservations` document referencing a non-existent `bookId: "fake_book_999"`.
7. **Timestamp Forgery**: Creating a `contactMessages` document with a backdated client `createdAt` instead of `request.time`.
8. **ID Poisoning**: Writing to `/books/{1500_char_junk_id}` or `/books/bad$id!`.
9. **Resource Exhaustion (1MB String)**: Creating a `contactMessages` document with `message` exceeding `1500` chars.
10. **Unpublished Draft Scraping**: Unauthenticated `list` on `/blogPosts` without `where('isPublished', '==', true)` or reading a document with `isPublished: false`.
11. **Public Mutation of Catalog**: Non-admin attempting `update` or `delete` on `/books/{bookId}` or `/events/{eventId}`.
12. **Consent Bypass**: Creating a `studentRegistrations` document with `consent: false` or non-boolean `consent`.
