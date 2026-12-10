-- Owned Spree project, store 4. Tag verified retail decks and archive cartons.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '25s';
LOCK TABLE spree.spree_products, spree.spree_products_taxons, spree.spree_taxons,
  spree.spree_variants, spree.spree_stock_items, spree.spree_line_items,
  spree.spree_tags, spree.spree_taggings IN SHARE ROW EXCLUSIVE MODE;

DO $guard$
BEGIN
  IF (SELECT count(*) FROM spree.spree_products p
      WHERE p.id IN (206, 1857, 2005, 5061, 5062, 5063, 5064) AND p.store_id = 4
        AND p.status = 'active' AND p.deleted_at IS NULL
        AND EXISTS (SELECT FROM spree.spree_products_taxons pt JOIN spree.spree_taxons t ON t.id = pt.taxon_id
          WHERE pt.product_id = p.id AND t.permalink = 'tcg/mtg')) <> 7
     OR EXISTS (SELECT FROM spree.spree_variants v JOIN spree.spree_stock_items s ON s.variant_id = v.id
       WHERE v.product_id IN (206, 1857, 2005) AND s.deleted_at IS NULL
         AND (s.count_on_hand > 0 OR s.backorderable))
     OR EXISTS (SELECT FROM spree.spree_variants v JOIN spree.spree_line_items li ON li.variant_id = v.id
       WHERE v.product_id IN (206, 1857, 2005))
     OR EXISTS (SELECT FROM spree.spree_tags WHERE name IN ('bison-format:commander', 'bison-format:standard'))
     OR EXISTS (SELECT FROM bison_ops.owner_cleanup_audit WHERE batch_key = 'owner-mtg-decks:2026-11-26')
  THEN RAISE EXCEPTION 'MTG inventory or format tags changed; review the selection'; END IF;
END $guard$;

INSERT INTO bison_ops.owner_cleanup_audit(batch_key, table_name, record_id, before_row)
SELECT 'owner-mtg-decks:2026-11-26', 'spree_products', id::text,
  jsonb_build_object('status', status, 'updated_at', updated_at)
FROM spree.spree_products WHERE id IN (206, 1857, 2005);

UPDATE spree.spree_products SET status = 'archived', updated_at = now()
WHERE id IN (206, 1857, 2005);

INSERT INTO spree.spree_tags(name, created_at, updated_at, taggings_count)
VALUES ('bison-format:commander', now(), now(), 4), ('bison-format:standard', now(), now(), 0);
INSERT INTO spree.spree_taggings(tag_id, taggable_type, taggable_id, context, created_at)
SELECT t.id, 'Spree::Product', p.id, 'tags', now()
FROM spree.spree_tags t CROSS JOIN spree.spree_products p
WHERE t.name = 'bison-format:commander' AND p.id IN (5061, 5062, 5063, 5064);
COMMIT;
