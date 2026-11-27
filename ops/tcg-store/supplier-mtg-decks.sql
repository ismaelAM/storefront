-- Canonical catalog project. Retire bulk cartons without changing stock or orders.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '25s';
LOCK TABLE public.devir_sync_config, public.catalog_products, public.catalog_variants,
  public.catalog_supplier_offers, public.catalog_supplier_discovery IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE mtg_cartons (id uuid PRIMARY KEY, sku text NOT NULL) ON COMMIT DROP;
INSERT INTO mtg_cartons VALUES
  ('0987e77b-c79a-47f4-95c7-57a955a80f77', '00195166228549'),
  ('5ff03c9d-69cf-4c58-9500-63b620458745', '5010996238160'),
  ('67b4dd6d-7213-4a3d-a6bd-6793acf11aac', '05010996267993');

DO $guard$
BEGIN
  IF (SELECT count(*) FROM mtg_cartons c JOIN public.catalog_products p USING (id)
      WHERE p.category_key = 'tcg/mtg' AND EXISTS (SELECT FROM public.catalog_variants v
        WHERE v.product_id = c.id AND v.canonical_sku = c.sku)) <> 3
     OR NOT EXISTS (SELECT FROM cron.job WHERE jobname = 'devir-cloud-sync-tick' AND NOT active)
     OR EXISTS (SELECT FROM public.devir_sync_config WHERE id = 'primary' AND lock_until > now())
     OR EXISTS (SELECT FROM bison_ops.owner_cleanup_audit WHERE batch_key = 'owner-mtg-decks:2026-11-26')
  THEN RAISE EXCEPTION 'MTG carton identity or worker state changed'; END IF;
END $guard$;

CREATE TEMP TABLE mtg_discoveries ON COMMIT DROP AS
SELECT DISTINCT d.id FROM public.catalog_supplier_discovery d JOIN mtg_cartons c ON c.sku IN (d.gtin, d.supplier_sku)
WHERE d.active;

INSERT INTO bison_ops.owner_cleanup_audit(batch_key, table_name, record_id, before_row)
SELECT 'owner-mtg-decks:2026-11-26', 'catalog_products', p.id::text,
  jsonb_build_object('review_decision', p.review_decision, 'review_note', p.review_note, 'updated_at', p.updated_at)
FROM public.catalog_products p JOIN mtg_cartons c USING (id)
UNION ALL
SELECT 'owner-mtg-decks:2026-11-26', 'catalog_variants', v.id::text,
  jsonb_build_object('requires_review', v.requires_review, 'fulfillment_mode', v.fulfillment_mode, 'updated_at', v.updated_at)
FROM public.catalog_variants v JOIN mtg_cartons c ON c.id = v.product_id
UNION ALL
SELECT 'owner-mtg-decks:2026-11-26', 'catalog_supplier_offers', o.id::text,
  jsonb_build_object('active', o.active, 'updated_at', o.updated_at)
FROM public.catalog_supplier_offers o JOIN public.catalog_variants v ON v.id = o.variant_id
JOIN mtg_cartons c ON c.id = v.product_id WHERE o.active
UNION ALL
SELECT 'owner-mtg-decks:2026-11-26', 'catalog_supplier_discovery', d.id::text,
  jsonb_build_object('active', d.active, 'updated_at', d.updated_at)
FROM public.catalog_supplier_discovery d JOIN mtg_discoveries m USING (id);

UPDATE public.catalog_products p SET review_decision = 'rejected',
  review_note = 'owner-unpublished-cleanup:2026-11-26: bulk deck carton', updated_at = now()
FROM mtg_cartons c WHERE c.id = p.id;
UPDATE public.catalog_variants v SET requires_review = true, fulfillment_mode = 'disabled', updated_at = now()
FROM mtg_cartons c WHERE c.id = v.product_id;
UPDATE public.catalog_supplier_offers o SET active = false, updated_at = now()
FROM public.catalog_variants v JOIN mtg_cartons c ON c.id = v.product_id
WHERE o.variant_id = v.id AND o.active;
UPDATE public.catalog_supplier_discovery d SET active = false, updated_at = now()
FROM mtg_discoveries m WHERE m.id = d.id;
COMMIT;
