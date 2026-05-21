# Stage 2 DB Migration Plan (Safe Rollout)

## Objective
Menambahkan constraint/index baru secara aman pada database production tanpa downtime hard-cut.

## Phase 1 - Additive Changes (Safe)
1. Tambah index non-breaking:
- `orders(user_id)`
- `orders(status)`
- `orders(payment_status)`
- `orders(created_at)`
- `payments(order_id)`
- `payments(status)`
- `payments(created_at)`
- `order_items(order_id)`
- `order_items(product_id)`

2. Tambah unique index:
- `cart_items(cart_id, product_id)`

3. Tambah unique index nullable:
- `payments(transaction_id)`

Catatan:
- Pada MySQL, unique nullable tetap mengizinkan banyak `NULL`, aman untuk data lama.

## Phase 2 - Data Backfill & Cleanup
1. Cek data `orders.user_id IS NULL`.
2. Cek duplikasi `cart_items(cart_id, product_id)` dan merge quantity.
3. Cek duplikasi `payments.transaction_id` (non-null).
4. Cek `order_items.product_id IS NULL`, tentukan strategi data correction.

## Phase 3 - Tighten Constraints
Setelah data bersih:
1. Alter `orders.user_id` jadi `NOT NULL`.
2. Alter `order_items.product_id` jadi `NOT NULL`.

## Rollback Strategy
1. Drop index/constraint yang baru ditambahkan jika terjadi error query plan.
2. Revert app release ke versi sebelum Stage 2.
3. Restore snapshot jika ada data rewrite saat Phase 2.

## Execution Notes
- Jalankan preflight checker sebelum migrasi.
- Jalankan perubahan saat low-traffic window.
- Pantau metrik error rate API order/payment selama 30 menit setelah release.
