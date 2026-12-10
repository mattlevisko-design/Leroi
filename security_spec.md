# Leroi Store — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**: Every user-created document (`users`, `leaderboard`, `orders`, `accounts_for_sale` by user) must match `request.auth.uid` and require `request.auth.token.email_verified == true`.
2. **Admin & Staff Privilege Escalation Prevention**: Only the bootstrapped owner (`mattlevisko@gmail.com` with verified email) or a verified staff member whose `inviteCode` matches `private_config/admin.accessCode` can obtain an `admins/{uid}` record. Regular users cannot write to `site_settings`, `diamond_packs`, `announcements`, or `private_config`.
3. **PII Isolation**: User emails and Free Fire UIDs live strictly in `users/{userId}` (readable only by owner/admin) and `orders/{orderId}` (readable only by order owner/admin). Public `leaderboard/{userId}` contains zero PII.
4. **Spend & Prime Tier Integrity**: Users cannot initialize `users/{userId}` with `totalSpent > 0` or `primeLevel > 0`, and updates can never decrease `totalSpent`.
5. **Account Listing Separation**: Regular users can only create `accounts_for_sale` with `sellerType == 'user'`, `sellerId == request.auth.uid`, and `status == 'available'`. Only admins can create `sellerType == 'admin'` official listings.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time` on writes, and `createdAt` is immutable on update.
7. **Strict Keys & Bounds**: Every document enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly()` on update, and `.size()` bounds on every string and array.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on User Create**: `{ uid, email, ..., isAdmin: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Self-Assigned Prime 3 on Signup**: `{ uid, email, ..., totalSpent: 500, primeLevel: 3 }` -> Rejected by initial ledger check (`totalSpent == 0 && primeLevel == 0`).
3. **Spoofed User ID in Order**: `{ userId: "victim-uid", ... }` -> Rejected by `incoming().userId == request.auth.uid`.
4. **Forged Completed Order Status**: `{ userId: auth.uid, status: "completed", ... }` -> Rejected on create (`status == 'pending'`).
5. **User Creating Official Admin Account Listing**: `{ sellerType: "admin", sellerId: auth.uid, ... }` -> Rejected (`sellerType == 'user'` required for non-admins).
6. **Unauthorized Site Settings Modification**: Non-admin attempting to set `prime3DiscountHigh: 99` -> Rejected (`isAdmin()` required).
7. **Unverified Email Spoofing Admin**: Unverified token with `email: "mattlevisko@gmail.com", email_verified: false` -> Rejected (`email_verified == true` required).
8. **Blanket Order List Scraping**: Authenticated user running `collection('orders')` without `where('userId', '==', auth.uid)` -> Rejected (`resource.data.userId == request.auth.uid` enforced in `allow list`).
9. **Resource Exhaustion / ID Poisoning**: Document ID > 128 chars or containing `/` / `$` -> Rejected by `isValidId()`.
10. **Oversized Photo Array / Blob Injection**: `photoUrls` with 20 items or 1MB base64 string -> Rejected by `photoUrls.size() <= 6 && photoUrls[0].size() <= 500`.
11. **Backdated Timestamp Forgery**: `createdAt: "2020-01-01T00:00:00Z"` -> Rejected (`createdAt == request.time`).
12. **PII Read Leak on Users Collection**: Authenticated User B reading `/users/{userA}` -> Rejected (`userId == request.auth.uid || isAdmin()`).
