/**
 * Dirty Dozen Security Rule Verification Specification
 * Reference suite covering the 12 adversarial payloads from security_spec.md.
 * Run with Firebase Emulator Suite (@firebase/rules-unit-testing) when testing locally.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated PII Read on studentRegistrations', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Admin Spoof (email_verified: false)', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Self-Assigned Admin Escalation in /admins/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow Field Injection (isApproved: true) in bookReservations', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Status Shortcutting (status: enrolled on create)', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Orphaned Book Reservation (non-existent bookId)', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Timestamp Forgery (client timestamp != request.time)', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'ID Poisoning (invalid characters or >128 length)', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Resource Exhaustion (message > 1500 chars)', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unpublished Draft Scraping (isPublished: false)', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Public Account Directory Enumeration on studentPortalAccounts', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Password Reset Hijack without cryptographic preimage proof', expected: 'PERMISSION_DENIED' },
] as const;
