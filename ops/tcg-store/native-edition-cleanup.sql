-- Run on the native Spree project after supplier-edition-cleanup.sql.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
LOCK TABLE spree.spree_products, spree.spree_variants, spree.spree_stock_items,
  spree.spree_line_items IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE tcg_retire_editions ON COMMIT DROP AS
SELECT id, status, updated_at FROM spree.spree_products
WHERE store_id = 4 AND status = 'active' AND deleted_at IS NULL
  AND id IN (914, 1369, 2915, 3213, 3728, 5075, 5085);

DO $guard$
BEGIN
  IF (SELECT count(*) FROM tcg_retire_editions) <> 7
     OR (SELECT count(*) FROM spree.spree_products
       WHERE store_id = 4 AND status = 'active' AND deleted_at IS NULL) <> 87
     OR EXISTS (SELECT FROM spree.spree_variants v JOIN tcg_retire_editions r ON r.id = v.product_id
       JOIN spree.spree_stock_items s ON s.variant_id = v.id WHERE s.deleted_at IS NULL AND s.count_on_hand > 0)
     OR EXISTS (SELECT FROM spree.spree_variants v JOIN tcg_retire_editions r ON r.id = v.product_id
       JOIN spree.spree_line_items li ON li.variant_id = v.id)
  THEN RAISE EXCEPTION 'edition selection changed; review before archiving'; END IF;
END $guard$;

INSERT INTO bison_ops.owner_cleanup_audit(batch_key, table_name, record_id, before_row)
SELECT 'owner-tcg-shop:2026-11-26-editions', 'spree_products', id::text,
  jsonb_build_object('status', status, 'updated_at', updated_at)
FROM tcg_retire_editions;

UPDATE spree.spree_products p SET status = 'archived', updated_at = now()
FROM tcg_retire_editions r WHERE r.id = p.id;
COMMIT;
