-- Run on the supplier catalog project, with the supplier worker stopped.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
LOCK TABLE public.devir_sync_config, public.catalog_products, public.catalog_variants,
  public.catalog_supplier_offers, public.catalog_supplier_discovery IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE tcg_retire_editions ON COMMIT DROP AS
SELECT DISTINCT p.id FROM public.catalog_products p
JOIN public.catalog_variants v ON v.product_id = p.id
WHERE v.canonical_sku IN ('5010996448293', '8885021123813', '5010996445148',
  '5010996448354', '5010996465412', '8885021124179', '850082551286');

CREATE TEMP TABLE tcg_retire_discoveries ON COMMIT DROP AS
SELECT DISTINCT d.id FROM public.catalog_supplier_discovery d
JOIN public.catalog_variants v ON v.canonical_sku IN (d.gtin, d.supplier_sku)
JOIN tcg_retire_editions r ON r.id = v.product_id
WHERE d.active;

DO $guard$
BEGIN
  IF (SELECT count(*) FROM tcg_retire_editions) <> 7
     OR NOT EXISTS (SELECT FROM cron.job WHERE jobname = 'devir-cloud-sync-tick' AND NOT active)
     OR EXISTS (SELECT FROM public.devir_sync_config WHERE id = 'primary' AND lock_until > now())
     OR EXISTS (SELECT FROM bison_ops.owner_cleanup_audit WHERE batch_key = 'owner-tcg-shop:2026-11-26-editions')
  THEN RAISE EXCEPTION 'unexpected edition mapping or supplier state'; END IF;
END $guard$;

INSERT INTO bison_ops.owner_cleanup_audit(batch_key, table_name, record_id, before_row)
SELECT 'owner-tcg-shop:2026-11-26-editions', 'catalog_products', p.id::text,
  jsonb_build_object('review_decision', p.review_decision, 'review_note', p.review_note, 'updated_at', p.updated_at)
FROM public.catalog_products p JOIN tcg_retire_editions r USING (id)
UNION ALL
SELECT 'owner-tcg-shop:2026-11-26-editions', 'catalog_variants', v.id::text,
  jsonb_build_object('requires_review', v.requires_review, 'fulfillment_mode', v.fulfillment_mode, 'updated_at', v.updated_at)
FROM public.catalog_variants v JOIN tcg_retire_editions r ON r.id = v.product_id
UNION ALL
SELECT 'owner-tcg-shop:2026-11-26-editions', 'catalog_supplier_offers', o.id::text,
  jsonb_build_object('active', o.active, 'updated_at', o.updated_at)
FROM public.catalog_supplier_offers o JOIN public.catalog_variants v ON v.id = o.variant_id
JOIN tcg_retire_editions r ON r.id = v.product_id WHERE o.active
UNION ALL
SELECT 'owner-tcg-shop:2026-11-26-editions', 'catalog_supplier_discovery', d.id::text,
  jsonb_build_object('active', d.active, 'updated_at', d.updated_at)
FROM public.catalog_supplier_discovery d JOIN tcg_retire_discoveries r USING (id);

UPDATE public.catalog_products p SET review_decision = 'rejected',
  review_note = 'owner-unpublished-cleanup:2026-11-26: edition or presentation excluded', updated_at = now()
FROM tcg_retire_editions r WHERE r.id = p.id;
UPDATE public.catalog_variants v SET requires_review = true, fulfillment_mode = 'disabled', updated_at = now()
FROM tcg_retire_editions r WHERE r.id = v.product_id;
UPDATE public.catalog_supplier_offers o SET active = false, updated_at = now()
FROM public.catalog_variants v JOIN tcg_retire_editions r ON r.id = v.product_id
WHERE o.variant_id = v.id AND o.active;
UPDATE public.catalog_supplier_discovery d SET active = false, updated_at = now()
FROM tcg_retire_discoveries r WHERE r.id = d.id;
COMMIT;
