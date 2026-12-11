# Smart Kassir Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Store Ownership & Membership**: No subcollection document under `/stores/{storeId}/...` can be read or written unless the caller is an authenticated, email-verified active member of that store (or the bootstrapped super-admin `bmw.m5.sila7@gmail.com` for `main-store`).
2. **Role Isolation & No Self-Escalation**: A user cannot assign themselves `admin`, `cashier`, or `warehouse` on `/stores/{storeId}/staff/{uid}` unless they are the store `ownerId`, the verified bootstrap admin on `main-store`, or hold a matching server-verified invite in `/stores/{storeId}/invites/{email}`. Only active `admin` staff can modify `role` or `active`.
3. **PII Isolation**: Staff emails (`/staff`) are readable only by the staff member themselves (`uid == request.auth.uid`) or an `admin`. Customer phone records (`/customers`) are readable only by `admin` and `cashier`.
4. **POS Financial Ledger Integrity**: Sales (`/sales`) and Returns (`/returns`) and AuditLogs (`/auditLogs`) cannot be deleted (`allow delete: if false`). Cashiers can create sales only with `cashierId == request.auth.uid`, valid non-negative totals, `items.size() >= 1 && items.size() <= 50`, and server timestamp `createdAt == request.time`.
5. **Tiered Product Updates**: Only `admin` and `warehouse` can create/delete products or modify prices (`costPrice`, `salePrice`). A `cashier` may ONLY update `['stock', 'updatedAt']` with `stock >= 0` during checkout or return.
6. **Temporal Integrity & Anti-Shadow-Write**: Every document enforces strict `keys().hasAll(...) && keys().hasOnly(...)` on `create`, `diff(existing()).affectedKeys().hasOnly(...)` on `update`, strict `.size()` bounds on all strings/arrays, and `createdAt == request.time` / `updatedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Product Read/Write**: Unauthenticated request tries `GET /stores/main-store/products/p1` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Caller with `email: "bmw.m5.sila7@gmail.com"` and `email_verified: false` tries to create admin staff doc -> `PERMISSION_DENIED`.
3. **Self-Role Escalation**: Authenticated uninvited user tries `CREATE /stores/main-store/staff/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: Admin tries `CREATE /stores/main-store/products/p1` with extra field `isFeatured: true` -> `PERMISSION_DENIED`.
5. **ID Poisoning (1KB Doc ID)**: Admin tries `CREATE /stores/main-store/products/{1000-char-id}` -> `PERMISSION_DENIED`.
6. **Cashier Price Tampering**: Cashier tries `UPDATE /stores/main-store/products/p1` changing `salePrice` to `1` -> `PERMISSION_DENIED`.
7. **Cashier Negative Stock**: Cashier tries `UPDATE /stores/main-store/products/p1` setting `stock: -5` -> `PERMISSION_DENIED`.
8. **Fake Cashier Identity on Sale**: Cashier A tries `CREATE /stores/main-store/sales/s1` with `cashierId: "cashier-B"` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Cashier tries `CREATE /stores/main-store/sales/s1` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
10. **Sale Deletion Tampering**: Cashier or Admin tries `DELETE /stores/main-store/sales/s1` -> `PERMISSION_DENIED`.
11. **PII Blanket Read on Staff**: Cashier tries `LIST /stores/main-store/staff` -> `PERMISSION_DENIED`.
12. **Orphan Return Creation**: Cashier tries `CREATE /stores/main-store/returns/r1` referencing nonexistent `saleId: "fake-sale-999"` -> `PERMISSION_DENIED`.
