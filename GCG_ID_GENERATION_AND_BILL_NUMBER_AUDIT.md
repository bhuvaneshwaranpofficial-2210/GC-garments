# GCG ID Generation and Bill Number Allocation Audit

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Audit Scope:** Atomic Customer ID, Bill Number, E-commerce User ID, Online Order ID, and Order Item ID allocation under concurrent multi-device load.

---

## 1. Summary of Defects Found & Repaired

1. **Customer ID Generation (`server/repositories/customerRepository.ts` — `generateNextCustomerId`)**
   - **Previous behaviour:** Non-atomic `SELECT` scan across `customers` to find the highest numeric suffix for a given initial letter, allowing concurrent registrations to collide on the same ID.
   - **Repair:** Replaced with an atomic sequence counter stored in `site_contents` (`CUST_SEQ_<LETTER>`) using `SELECT ... FOR UPDATE` inside `prisma.$transaction(..., { maxWait: 20000, timeout: 25000 })`, pre-inserting the sequence row outside the transaction via `INSERT IGNORE` and retrying on transient deadlock/transaction errors (`1213`, `P2028`, `P2034`) to prevent InnoDB gap-lock deadlocks.

2. **Bill Number Allocation (`server/repositories/orderRepository.ts` — `allocateNextBillNumber`)**
   - **Previous behaviour:** Non-atomic `SELECT` scan across `orders` to compute the next `DDMMYY###` bill number, allowing concurrent bill allocations to receive identical numbers.
   - **Repair:** Replaced with an atomic sequence counter in `site_contents` (`BILL_SEQ_<DDMMYY>`) using `SELECT ... FOR UPDATE` inside `prisma.$transaction(..., { maxWait: 20000, timeout: 25000 })` with `INSERT IGNORE` pre-initialization and retry loop for `1213`/`P2028`/`P2034`.

3. **Order Item ID Scoping (`server/repositories/orderRepository.ts` — `upsertOrderRecord`)**
   - **Previous behaviour:** `order_items.id` could collide across concurrent orders when client-generated item IDs were reused or short.
   - **Repair:** Scoped `order_items.id` to `${oid}-${rawItemId}` (bounded to 64 characters) and increased `upsertOrderRecord` transaction timeouts to `{ maxWait: 25000, timeout: 30000 }`.

4. **E-commerce Registration & Online Order IDs (`server/routes/erpRoutes.ts`)**
   - **Previous behaviour:** Timestamp-truncated IDs (`USR-${Date.now().toString().slice(-6)}`, `ONL-${Date.now().toString().slice(-8)}`, `b-item-${Date.now()}`) could collide within the same millisecond across devices.
   - **Repair:** Replaced customer auth user IDs with `USR-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}` (+ `P2002` -> `409`) and online order / item IDs with `crypto.randomBytes`-suffixed IDs.

---

## 2. Stress Test Verification (`tests/multiDeviceConcurrency.test.ts`)

Executed against the isolated test database (`TEST_DATABASE_URL`):

| Scenario | Concurrency | Unique IDs Generated | Collisions | Latency (`min / avg / max`) | Result |
|---|---:|---:|---:|---|---|
| Customer Registration (`10x`) | 10 simultaneous | 10 / 10 | 0 | `2742ms / 4822ms / 6829ms` | **PASS** |
| Customer Registration (`25x`) | 25 simultaneous | 25 / 25 | 0 | `2714ms / 8711ms / 15124ms` | **PASS** |
| Bill Number Allocation (`25x`) | 25 simultaneous | 25 / 25 sequential | 0 | `1173ms / 3044ms / 4838ms` | **PASS** |

---

## 3. Conclusion

Customer ID and daily Bill Number allocation are now serialized atomically at the database row level via `site_contents` + `SELECT ... FOR UPDATE`, eliminating duplicate IDs and InnoDB gap-lock deadlocks under `25x` parallel load.
