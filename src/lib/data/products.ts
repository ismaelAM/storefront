"use server";

import { type ProductListParams, SpreeError } from "@spree/sdk";

const CATALOG_CACHE_VERSION = "2026-09-23-customer-pricing-v6";

import { cacheLife, cacheTag } from "next/cache";
import { normalizeProductSearch } from "@/lib/utils/product-search";
import { TCG_CATALOG_TAG } from "../../../supabase/functions/_shared/tcg-shop";
import {
  cacheTagSuffix,
  DEFAULT_SURFACE,
  getAccessToken,
  getClientForSurface,
  getLocaleOptions,
  type Surface,
} from "@/lib/spree";

/**
 * Cached product list fetch. Cache key is derived from all function
 * arguments by Next.js "use cache":
 *
 * - locale/country: determines language and market-specific pricing
 * - surface: DTC vs wholesale — different catalog + channel pricing. Baked
 *   into both the cache tag and the arguments so the two never share entries.
 * - userToken: per-user cache segmentation and authenticated SDK pricing.
 *   Authenticated users may see different prices (B2B, loyalty).
 *   Each user's JWT is unique so the cache is segmented per user.
 *   Guest users pass undefined. On the wholesale surface the token is
 *   always present — the channel 401s guests.
 */
export async function cachedListProducts(
  params: ProductListParams | undefined,
  options: { locale?: string; country?: string },
  surface: Surface,
  userToken?: string,
  cacheVersion = CATALOG_CACHE_VERSION,
) {
  "use cache: remote";
  void cacheVersion;
  const tags = params?.tags_name_in;
  const selectionTags = Array.isArray(tags) ? tags : [tags];
  if (
    selectionTags.some(
      (tag) => typeof tag === "string" && /^offer-date:\d{4}-\d{2}-\d{2}$/.test(tag),
    )
  )
    cacheLife("catalogDailyOffers");
  else if (!userToken && surface === DEFAULT_SURFACE)
    cacheLife("catalogGuestProducts");
  else cacheLife("catalogProducts");
  cacheTag(`products${cacheTagSuffix(surface)}`);
  return getClientForSurface(surface).products.list(params, {
    ...options,
    // Spree resolves customer-specific prices on both storefront surfaces.
    ...(userToken ? { token: userToken } : undefined),
  });
}

export async function getProducts(
  params?: ProductListParams,
  surface: Surface = DEFAULT_SURFACE,
) {
  const options = await getLocaleOptions();
  const userToken = await getAccessToken();
  return cachedListProducts(
    params,
    options,
    surface,
    userToken,
    CATALOG_CACHE_VERSION,
  );
}

export async function getProductSearchSuggestions(query: string) {
  const search = normalizeProductSearch(query);
  if (search.length < 2) return [];
  const { data } = await getProducts({
    search,
    fields: ["id", "name", "slug", "price", "thumbnail_url"],
    limit: 6,
    in_stock: true,
    tags_name_in: [TCG_CATALOG_TAG],
  });
  return data;
}

/**
 * Persistent cached product detail fetch. Cache key is derived from:
 *
 * - slugOrId, expand: identify the product and response shape
 * - locale/country: determines language and market-specific pricing
 * - surface: DTC vs wholesale — see cachedListProducts
 * - userToken: per-user cache segmentation and authenticated SDK pricing.
 *   Authenticated users may see different prices (B2B, loyalty).
 *   Guest users pass undefined, so all guests share one entry.
 */
export async function cachedGetProduct(
  slugOrId: string,
  expand: string[],
  options: { locale?: string; country?: string },
  surface: Surface,
  userToken?: string,
  cacheVersion = CATALOG_CACHE_VERSION,
  fields?: string[],
) {
  "use cache: remote";
  void cacheVersion;
  if (!userToken && surface === DEFAULT_SURFACE)
    cacheLife("catalogGuestProducts");
  else cacheLife("catalogProducts");
  cacheTag(
    `products${cacheTagSuffix(surface)}`,
    `product:${slugOrId}${cacheTagSuffix(surface)}`,
  );
  // Absence must cross the remote cache as data, not a thrown SDK error
  // whose custom status is stripped by the server-component transport.
  try {
    return await getClientForSurface(surface).products.get(
      slugOrId,
      { expand, ...(fields ? { fields } : {}) },
      {
        ...options,
        ...(userToken ? { token: userToken } : undefined),
      },
    );
  } catch (error) {
    if (error instanceof SpreeError && error.status === 404) return null;
    throw error;
  }
}

export async function getProduct(
  slugOrId: string,
  params?: { expand?: string[]; fields?: string[] },
  surface: Surface = DEFAULT_SURFACE,
) {
  const options = await getLocaleOptions();
  const userToken = await getAccessToken();
  const product = await cachedGetProduct(
    slugOrId,
    params?.expand ?? [],
    options,
    surface,
    userToken,
    CATALOG_CACHE_VERSION,
    params?.fields,
  );
  if (!product)
    throw new SpreeError(
      { error: { code: "record_not_found", message: "Product not found" } },
      404,
    );
  return product;
}

async function cachedGetProductFilters(
  params: Record<string, unknown> | undefined,
  options: { locale?: string; country?: string },
  surface: Surface,
  userToken?: string,
  cacheVersion = CATALOG_CACHE_VERSION,
) {
  "use cache: remote";
  void cacheVersion;
  if (!userToken && surface === DEFAULT_SURFACE)
    cacheLife("catalogGuestProducts");
  else cacheLife("catalogProducts");
  cacheTag(`product-filters${cacheTagSuffix(surface)}`);
  return getClientForSurface(surface).products.filters(params, {
    ...options,
    ...(userToken ? { token: userToken } : undefined),
  });
}

export async function getProductFilters(
  params?: Record<string, unknown>,
  surface: Surface = DEFAULT_SURFACE,
) {
  const options = await getLocaleOptions();
  const userToken = await getAccessToken();
  return cachedGetProductFilters(params, options, surface, userToken);
}
