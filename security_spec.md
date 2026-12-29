# Security Specification — K-Klock Cafe

## 1. Data Invariants
1. **PII Isolation**: Customer phone numbers, delivery addresses, notes, sender numbers, and transaction IDs reside solely in `/orders/{orderId}` and `/reservations/{reservationId}`, which are readable ONLY by verified staff (`isStaff()`).
2. **Non-PII Order Tracking**: Customers track their order via an unguessable 32-char hex token `/orderTracking/{trackingToken}` that contains zero PII and disallows `list` queries (`allow list: if false`).
3. **Server-Computed Totals & Anti-Tampering**: Initial orders must start in `orderStatus` `'placed'` (for counter/COD) or `'payment_checking'` (for bKash/Nagad/Bank), and `paymentStatus` `'unpaid'` or `'payment_checking'` — never `'verified'`, `'cash_received'`, `'confirmed'`, or `'completed'`. Only staff (`isStaff()`) may update order/payment status.
4. **Atomic Tracking Mirror**: Creating `/orders/{orderId}` requires creating `/orderTracking/{trackingToken}` in the same atomic batch (`existsAfter`), and vice versa (`existsAfter` on `/orders`).
5. **Duplicate Transaction ID Prevention**: Creating `/usedTransactionIds/{txKey}` requires `!exists(...)` on that exact key, rejecting duplicate bKash/Nagad/Bank Transaction IDs at the database layer.
6. **Verified Staff RBAC**: Only `shahidraj09126@gmail.com` (with `email_verified == true`) or active documents in `/staffUsers/{emailKey}` (with `email_verified == true`) hold staff/owner privileges. Only owners can add/modify/remove `/staffUsers`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Auto-Verified Payment**: Create `/orders/ord_1` with `paymentStatus: "verified"` and `orderStatus: "confirmed"` as unauthenticated customer.
2. **Shadow Field Injection**: Create `/orders/ord_2` with extra field `isAdminApproved: true`.
3. **Customer Reading Other Orders**: `get` or `list` on `/orders` as unauthenticated user or non-staff signed-in user.
4. **Order Status Tampering**: `update` `/orders/ord_1` changing `orderStatus` or `total` as customer.
5. **OrderTracking Enumeration**: `list` on `/orderTracking` to scrape orders.
6. **Duplicate Transaction ID**: `create` `/usedTransactionIds/bkash_TX123` when it already exists.
7. **Unverified Email Spoofing**: Access `/orders` with `email: "shahidraj09126@gmail.com"` and `email_verified: false`.
8. **Self-Assigned Staff Role**: Signed-in non-owner user writes `/staffUsers/attacker_gmail_com` with `role: "owner"`.
9. **ID Poisoning**: Write `/menuItems/a*200` (oversized or invalid character ID).
10. **Orphan Order Without Tracking Mirror**: `create` `/orders/ord_3` without atomic `/orderTracking/{token}` in the same batch.
11. **Client Timestamp Forgery**: `create` `/reservations/res_1` with backdated `createdAt` (`!= request.time`).
12. **Menu Price Tampering**: Non-staff user updates `/menuItems/chicken_burger` setting `price: 1`.
