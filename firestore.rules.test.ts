/**
 * Security Rule Verification Harness for Leroi Store (Dirty Dozen Invariants)
 * Run against Firebase Emulator Suite when validating rules locally.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Shadow Field Injection on User Create', expected: 'PERMISSION_DENIED', collection: 'users' },
  { name: 'Self-Assigned Prime 3 on Signup', expected: 'PERMISSION_DENIED', collection: 'users' },
  { name: 'Spoofed User ID in Order', expected: 'PERMISSION_DENIED', collection: 'orders' },
  { name: 'Forged Completed Order Status', expected: 'PERMISSION_DENIED', collection: 'orders' },
  { name: 'User Creating Official Admin Listing', expected: 'PERMISSION_DENIED', collection: 'accounts_for_sale' },
  { name: 'Unauthorized Site Settings Write', expected: 'PERMISSION_DENIED', collection: 'site_settings' },
  { name: 'Unverified Email Admin Spoofing', expected: 'PERMISSION_DENIED', collection: 'admins' },
  { name: 'Blanket Order List Scraping', expected: 'PERMISSION_DENIED', collection: 'orders' },
  { name: 'ID Poisoning > 128 chars', expected: 'PERMISSION_DENIED', collection: 'accounts_for_sale' },
  { name: 'Oversized Photo Array / Blob Injection', expected: 'PERMISSION_DENIED', collection: 'accounts_for_sale' },
  { name: 'Backdated Timestamp Forgery', expected: 'PERMISSION_DENIED', collection: 'orders' },
  { name: 'Cross-User PII Read Leak', expected: 'PERMISSION_DENIED', collection: 'users' },
] as const;
