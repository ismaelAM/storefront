-- Intended for the canonical catalog project. Run before native-catalog.sql
-- and keep the supplier worker stopped until the native cutover finishes.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '45s';
LOCK TABLE public.catalog_suppliers, public.catalog_supplier_crawl_state,
  public.catalog_products, public.catalog_variants, public.catalog_supplier_offers,
  public.catalog_supplier_discovery, public.devir_sync_config IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE tcg_games (path text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO tcg_games SELECT unnest(ARRAY['tcg/mtg', 'tcg/one-piece', 'tcg/yugioh', 'tcg/lorcana', 'tcg/pokemon', 'tcg/digimon', 'tcg/dbscg-fusion-world', 'tcg/dbscg-masters', 'tcg/gundam', 'tcg/cyberpunk', 'tcg/vanguard', 'tcg/weiss-schwarz', 'tcg/hololive', 'tcg/palworld', 'tcg/shadowverse']);

-- Verified across both databases via the recovery mapping and exact SKUs.
CREATE TEMP TABLE tcg_keep_sources (id uuid PRIMARY KEY) ON COMMIT DROP;
INSERT INTO tcg_keep_sources (id) VALUES
  ('010dcfb2-e3b0-41bc-8c4c-b7f344274944'),
  ('04de0b19-2a63-4931-a5ba-092ce5573142'),
  ('0987e77b-c79a-47f4-95c7-57a955a80f77'),
  ('15ddf19a-9bb8-428e-b512-ea4ff6bfcc59'),
  ('1ea38ab2-9973-43d4-9be3-f8a275b4c967'),
  ('22e4069c-2172-4616-b33c-084dd861694a'),
  ('23ffc357-20ec-4f40-bfd9-511b5b8483b5'),
  ('25b70fa7-e0e6-48d9-a449-09e533c245db'),
  ('2a010caf-08ef-4aed-b6e8-6ac856b21391'),
  ('2b88bda4-87af-4fc0-beb4-049643011af8'),
  ('30cb1e26-a271-4db8-a1f6-f401b2adcb60'),
  ('32aa7e51-e335-4543-804a-d28b2361f238'),
  ('337a2fe9-d429-400d-9d79-69c7a9c32f59'),
  ('3637f7a5-61a5-4c53-a0f2-e4bb7cddfed8'),
  ('38312f35-e024-4fb9-86b3-48d9f501e402'),
  ('39f3ccae-52e0-42c5-9701-8aa5649ab400'),
  ('3b96b63c-1748-4be4-8ef9-de60c787de82'),
  ('3d0cdb54-5908-49cc-9f96-fc8aa2b527b8'),
  ('401c221f-3370-462b-b48a-aacfa0e83d42'),
  ('46d3c86d-d2b0-4a71-a132-7375334a05dc'),
  ('483304f3-8599-48a5-9bc1-c484384b371b'),
  ('4836dd68-5846-4f18-97c5-d7c80af0fa51'),
  ('4b21bc18-31bd-4359-a4f1-80b71aafefce'),
  ('4ed3e79f-9647-42c5-8e28-aa22a8b8a1d6'),
  ('4eeec310-afc6-4920-b7fc-20f3354df612'),
  ('4f1babda-e974-4777-94d8-9d384daf75da'),
  ('501cd28f-0777-44eb-87a5-5f229d6e339d'),
  ('518883af-918f-4626-92aa-0b8c00a93eed'),
  ('52ee8c48-f098-40cf-8658-1d9349517e67'),
  ('53e89d47-8058-4f98-bf08-bda407646152'),
  ('56d5a242-11a9-4b1f-9f04-4b73289ccda5'),
  ('58459902-2856-44c6-87ad-e7ae60dd2186'),
  ('59adb488-3dc9-4cc5-a824-ee34eb4ff0a2'),
  ('5bf275e7-142a-4628-91d0-52454e7cae79'),
  ('5d6a86d7-f046-4fe9-a7d0-bda866ee39ea'),
  ('5dce7655-fe0d-4d56-ac89-03dce60c95b6'),
  ('5ebfee0f-36de-4271-8fed-cc98c4c5c745'),
  ('5ff03c9d-69cf-4c58-9500-63b620458745'),
  ('67b4dd6d-7213-4a3d-a6bd-6793acf11aac'),
  ('6d043fae-bfe4-40b6-8d2f-3f558991d89f'),
  ('704063ad-5840-44d7-b193-086296dbb2c6'),
  ('708d26c4-ceca-409d-bd31-4e5655c50c05'),
  ('73b344a1-526c-4c3d-b26d-13190969f015'),
  ('76f2df2a-24d1-4e72-9f64-d29ce90030b5'),
  ('7bd87443-cd49-40cb-b171-0a134010fa31'),
  ('7c2af849-9c31-4d78-8ad7-1f9c1ae5cbe3'),
  ('7cd1b852-645c-473c-b797-324dbc18fdfa'),
  ('7d4da46c-af2e-4709-b0aa-6a4f9086f3ea'),
  ('7ff96d08-f1bf-4394-87c1-86fdb48731e5'),
  ('80fff50f-a3ba-4c5b-a32b-93bfdd4917a0'),
  ('821e1e0c-da29-44ab-abec-4d93b694094c'),
  ('8b4c4b7a-2c9d-464d-8079-09e80bbf4c95'),
  ('8be6a087-c78c-471b-bdcf-41e193be2f61'),
  ('8fda2eb5-a2a1-4265-a3cf-acfe97c6018f'),
  ('94381f64-84d5-4319-81df-766b6678ebdc'),
  ('94fa6d67-1b28-4d1a-8c41-ce5a52e86ebe'),
  ('97322c3b-ebc9-4c65-977a-0cb41c67b811'),
  ('995617ad-a22a-45bc-870d-6ebb41623bd7'),
  ('9d7cf01b-9204-4d39-af5d-fa55e605b6cf'),
  ('9e00c605-c040-4bff-8f5e-2211e791440b'),
  ('a077ccea-521e-49be-9418-e08f36b7ea41'),
  ('a13a9b8f-a550-4259-be2a-90af728928a7'),
  ('a271e932-bdad-4f0a-9749-c8af968cddd0'),
  ('a467a0ed-1202-44e9-910f-1258d5064a3f'),
  ('a46b11d8-3d66-4f41-85dd-4dc2895dd2ad'),
  ('a903364c-d57d-40f1-8d9b-bbda6b87db5c'),
  ('af163a28-62f4-4a96-a73a-90a4cebbc3a6'),
  ('afe81275-85aa-4879-93b2-b6647afdbd53'),
  ('b95e13bc-9290-4945-bb2d-7c4e51cae83e'),
  ('baa13b69-7ac8-491a-bab4-2b2ed19f6ddf'),
  ('bb5ceccd-8f47-42d9-958f-06d81d580126'),
  ('bf62d041-d77a-499e-ad0f-744165529e9e'),
  ('bfc4fc37-9a3e-4a1a-b16d-9ba6693cf0c0'),
  ('c40af24c-2347-4e53-9b88-b0cbebb09bf2'),
  ('cb91d483-381f-4108-99bd-8b24e91bd5b0'),
  ('cfd241ee-c839-43cc-9ef1-b1164eb05897'),
  ('d52593fd-5290-4a05-a17e-621af270bc21'),
  ('d6acba26-c5eb-470f-be78-31d9958eda10'),
  ('dd97b16b-57e9-4047-b5b6-3a9ea9fbad38'),
  ('de6ab77a-2191-4740-89f6-c17988d843ab'),
  ('e3b9ccc6-5475-436a-9e76-70dc86298b70'),
  ('e891e9b2-918a-4051-b499-694236335da8'),
  ('f060b031-da3a-4fa5-ad00-2f0f759715cb'),
  ('f12a56bd-9bf6-456e-aa2c-8c7aa1d2d2a2'),
  ('f2cd3694-39cb-44ab-b217-5dee90653732'),
  ('f2fb327c-170e-4e07-8bc6-d592d4476e5c'),
  ('f936c4b7-629d-43d2-a034-c62a020dcf35');

DO $guard$
BEGIN
  IF (SELECT count(*) FROM public.catalog_products p JOIN tcg_keep_sources k USING (id)
      WHERE p.review_decision IS DISTINCT FROM 'rejected') <> 87
     OR (SELECT count(*) FROM public.catalog_suppliers WHERE code = 'tcgfactory' AND enabled) <> 1
     OR EXISTS (SELECT FROM public.catalog_supplier_crawl_state st JOIN public.catalog_suppliers s
       ON st.supplier_id = s.id WHERE s.code = 'tcgfactory' AND st.status = 'running' AND st.section <> 'tcg')
  THEN RAISE EXCEPTION 'supplier configuration or crawl changed; inspect before cutover'; END IF;
  IF EXISTS (SELECT FROM bison_ops.owner_cleanup_audit WHERE batch_key = 'owner-tcg-shop:2026-11-26')
  THEN RAISE EXCEPTION 'supplier catalog already updated'; END IF;
  IF NOT EXISTS (SELECT FROM cron.job WHERE jobname = 'devir-cloud-sync-tick' AND NOT active)
     OR EXISTS (SELECT FROM cron.job_run_details d JOIN cron.job j USING (jobid)
       WHERE j.jobname = 'devir-cloud-sync-tick' AND d.status = 'running')
     OR EXISTS (SELECT FROM public.devir_sync_config WHERE id = 'primary' AND lock_until > now())
     OR EXISTS (SELECT FROM public.catalog_selected_supply s JOIN public.catalog_products p ON p.id = s.product_id
       JOIN tcg_games g ON g.path = lower(trim(p.category_key))
       WHERE s.supplier_enabled AND s.fulfillment_mode = 'supplier_or_physical'
         AND s.availability IN ('available', 'preorder')
         AND s.last_seen_at >= now() - make_interval(hours => s.supplier_stale_after_hours))
  THEN RAISE EXCEPTION 'supplier still running or has current stock; review before clearing native supplier flags'; END IF;
END $guard$;

CREATE TEMP TABLE tcg_excluded_products ON COMMIT DROP AS
SELECT p.id FROM public.catalog_products p
WHERE NOT EXISTS (SELECT FROM tcg_keep_sources k WHERE k.id = p.id);
CREATE TEMP TABLE tcg_excluded_discoveries ON COMMIT DROP AS
SELECT d.id FROM public.catalog_supplier_discovery d
JOIN public.catalog_suppliers s ON s.id = d.supplier_id AND s.code = 'tcgfactory'
WHERE d.active AND NOT EXISTS (
  SELECT FROM public.catalog_variants v JOIN tcg_keep_sources k ON k.id = v.product_id
  LEFT JOIN public.catalog_supplier_offers o ON o.variant_id = v.id AND o.supplier_id = d.supplier_id
  WHERE (v.canonical_sku = d.gtin OR v.canonical_sku = d.supplier_sku OR o.supplier_sku = d.supplier_sku)
);

DO $guard$
BEGIN
  IF (SELECT count(*) FROM tcg_excluded_products) <> 5011
    OR (SELECT count(*) FROM tcg_excluded_discoveries) <> 5469
  THEN RAISE EXCEPTION 'supplier assortment changed; review the manifest'; END IF;
END $guard$;

INSERT INTO bison_ops.owner_cleanup_audit(batch_key, table_name, record_id, before_row)
SELECT 'owner-tcg-shop:2026-11-26', 'catalog_suppliers', id::text,
  jsonb_build_object('sections', config->'sections', 'updated_at', updated_at) FROM public.catalog_suppliers WHERE code = 'tcgfactory'
UNION ALL
SELECT 'owner-tcg-shop:2026-11-26', 'catalog_products', id::text,
  jsonb_build_object('review_decision', review_decision, 'review_note', review_note, 'updated_at', updated_at)
FROM public.catalog_products WHERE id IN (SELECT id FROM tcg_excluded_products)
UNION ALL
SELECT 'owner-tcg-shop:2026-11-26', 'catalog_variants', id::text,
  jsonb_build_object('requires_review', requires_review, 'fulfillment_mode', fulfillment_mode, 'updated_at', updated_at)
FROM public.catalog_variants WHERE product_id IN (SELECT id FROM tcg_excluded_products)
UNION ALL
SELECT 'owner-tcg-shop:2026-11-26', 'catalog_supplier_offers', id::text,
  jsonb_build_object('active', active, 'updated_at', updated_at)
FROM public.catalog_supplier_offers
WHERE active AND variant_id IN (SELECT id FROM public.catalog_variants WHERE product_id IN (SELECT id FROM tcg_excluded_products))
UNION ALL
SELECT 'owner-tcg-shop:2026-11-26', 'catalog_supplier_discovery', id::text,
  jsonb_build_object('active', active, 'updated_at', updated_at)
FROM public.catalog_supplier_discovery WHERE id IN (SELECT id FROM tcg_excluded_discoveries);

UPDATE public.catalog_products SET review_decision = 'rejected',
  review_note = 'owner-unpublished-cleanup:2026-11-26: curated TCG catalog',
  updated_at = now()
WHERE id IN (SELECT id FROM tcg_excluded_products)
  AND NOT (review_decision IS NOT DISTINCT FROM 'rejected'
    AND coalesce(review_note, '') LIKE 'owner-unpublished-cleanup:%');
UPDATE public.catalog_variants SET requires_review = true, fulfillment_mode = 'disabled', updated_at = now()
WHERE product_id IN (SELECT id FROM tcg_excluded_products)
  AND (requires_review IS DISTINCT FROM true OR fulfillment_mode IS DISTINCT FROM 'disabled');
UPDATE public.catalog_supplier_offers SET active = false, updated_at = now()
WHERE active AND variant_id IN (SELECT id FROM public.catalog_variants WHERE product_id IN (SELECT id FROM tcg_excluded_products));
UPDATE public.catalog_supplier_discovery SET active = false, updated_at = now()
WHERE id IN (SELECT id FROM tcg_excluded_discoveries);
UPDATE public.catalog_suppliers SET config = jsonb_set(config, '{sections}', '["tcg"]'::jsonb), updated_at = now()
WHERE code = 'tcgfactory';

DO $verify$
BEGIN
  IF EXISTS (SELECT FROM public.catalog_products p JOIN tcg_excluded_products e USING (id)
     WHERE p.review_decision IS DISTINCT FROM 'rejected')
     OR EXISTS (SELECT FROM public.catalog_variants v JOIN tcg_excluded_products e ON e.id = v.product_id
       WHERE v.fulfillment_mode IS DISTINCT FROM 'disabled')
     OR EXISTS (SELECT FROM public.catalog_supplier_discovery d JOIN tcg_excluded_discoveries e USING (id)
       WHERE d.active)
  THEN RAISE EXCEPTION 'supplier curation verification failed'; END IF;
END $verify$;
COMMIT;
