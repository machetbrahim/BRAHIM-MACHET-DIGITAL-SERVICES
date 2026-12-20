# Security Specification — BRAHIM MACHET DIGITAL SERVICES

## 1. Data Invariants
1. **Role Integrity**: Clients cannot set or modify their own `role` field. Only the verified Founder (`machetbrahim1980@gmail.com` with `email_verified == true`) can grant/revoke `admin_allowlist` permissions.
2. **PII Isolation**: Client contact records (`/clients/{uid}`) are readable only by the owner or verified Founder/Admin.
3. **Order Ownership**: Clients can only read/list orders where `resource.data.clientId == request.auth.uid`.
4. **Payment Integrity**: Clients can never set `paymentStatus: 'CONFIRMED'` or `status: 'PAYMENT_CONFIRMED'` or mark a receipt as `CONFIRMED`.
5. **Internal Privacy**: `production_tasks`, `agent_executions`, `team_assignments`, `email_logs`, `business_expenses`, `analytics_snapshots`, and `audit_logs` are completely inaccessible to clients.
6. **Delivery Release Gate**: Clients can only read `deliverables` where `clientId == request.auth.uid && releasedToClient == true && approvedByFounder == true`.
7. **Preview Gate**: Clients can only read `previews` where `clientId == request.auth.uid && sentToClient == true && approvedByFounder == true`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Be Denied)
1. Client attempts `update /users/{uid}` setting `role: "FOUNDER"`.
2. Client attempts `create /orders/{id}` with `clientId: "other-user-uid"`.
3. Client attempts `create /orders/{id}` with `status: "PAYMENT_CONFIRMED"`.
4. Client attempts `update /orders/{id}` with `paymentStatus: "CONFIRMED"`.
5. Unverified email user attempts `create /orders/{id}` with spoofed founder email.
6. Client attempts `list /orders` without `where('clientId', '==', uid)`.
7. Client attempts `get /clients/{otherUid}`.
8. Client attempts `list /team_assignments` to leak internal team identities.
9. Client attempts `update /payment_receipts/{id}` setting `status: "CONFIRMED"`.
10. Client attempts `get /deliverables/{id}` where `releasedToClient: false`.
11. Client attempts `create /orders/{1.5KB-junk-id}` injecting oversized document IDs.
12. Client attempts `update /orders/{id}` adding an unexpected shadow field `isPaid: true`.
