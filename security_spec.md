# SplitSmart Security Specification & Adversarial Audit

## 1. Data Invariants
1. **PII Isolation**: User profile documents (`/users/{userId}`) contain personal `email`, budget thresholds, and preferences. Only the authenticated owner (`request.auth.uid == userId`) may read or write their own profile.
2. **Group Membership Isolation**: Users can only read (`get` or `list`) `/groups/{groupId}` if `request.auth.uid in resource.data.memberUids`.
3. **Master Gate Subcollection Sync**: Expenses (`/groups/{groupId}/expenses/{expenseId}`) and Settlements (`/groups/{groupId}/settlements/{settlementId}`) enforce synchronous `get(/databases/$(database)/documents/groups/$(groupId))` parent membership validation on every operation.
4. **Identity Integrity**: `ownerId` on Group creation, `createdBy` on Expense creation, and `confirmedBy` on Settlement creation must strictly equal `request.auth.uid` and remain immutable on updates.
5. **Temporal Integrity**: `createdAt` and `updatedAt` are server-validated against `request.time`.
6. **Terminal Settlement Locking**: Confirmed settlements (`status == 'completed'`) cannot be mutated after recording (`allow update: if false`).
7. **Financial & Array Bounds**: `amount > 0`, `budgetLimit >= 0`, `memberUids.size() <= 25`, `members.size() <= 25`, `splits.size() <= 25`, and all string fields enforce explicit `.size()` ceilings.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Group Scrape**: Anonymous `list` on `/groups` -> `PERMISSION_DENIED`.
2. **Cross-User PII Read**: Authenticated User B reads `/users/{userA}` -> `PERMISSION_DENIED`.
3. **Non-Member Group Peek**: Authenticated User B reads `/groups/{groupA}` where User B is not in `memberUids` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Profile**: User A creates `/users/{userA}` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Owner Spoofing on Group Create**: User B creates a group with `ownerId: userA` -> `PERMISSION_DENIED`.
6. **Unverified Email Write**: User with `email_verified: false` attempts to create a group or expense -> `PERMISSION_DENIED`.
7. **Path ID Poisoning**: Creating `/groups/a*150chars...` or invalid characters in `{groupId}` -> `PERMISSION_DENIED`.
8. **Orphan Expense Creation**: Creating `/groups/nonexistent/expenses/exp1` -> `PERMISSION_DENIED`.
9. **Negative / Zero Expense Injection**: Creating an expense with `amount: -500` or `amount: 0` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: Member tries to update `createdBy` or `groupId` on an existing expense -> `PERMISSION_DENIED`.
11. **Terminal Settlement Tampering**: Member tries to update `amount` on an existing settlement (`status == 'completed'`) -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating a group with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
