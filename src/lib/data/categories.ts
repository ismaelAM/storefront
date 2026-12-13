"use server";

import {
  type CategoryListParams,
  type ProductListParams,
  SpreeError,
} from "@spree/sdk";
import { cacheLife, cacheTag } from "next/cache";
import { getAccessToken, getClient, getLocaleOptions } from "@/lib/spree";

const CATEGORY_PRODUCTS_CACHE_VERSION =
  "2026-09-23-role-taxonomy-customer-pricing-v8";

async function cachedListCategories(
  params: CategoryListParams | undefined,
  options: { locale?: string; country?: string },
) {
  "use cache: remote";
  cacheLife("hours");
  cacheTag("categories");
  return getClient().categories.list(params, options);
}

export async function getCategories(
  params?: CategoryListParams,
  options?: { locale?: string; country?: string },
) {
  const localeOptions = options ?? (await getLocaleOptions());
  return cachedListCategories(params, localeOptions);
}

export async function cachedGetCategory(
  idOrPermalink: string,
  params: { expand?: string[] } | undefined,
  options: { locale?: string; country?: string },
) {
  "use cache: remote";
  cacheTag("category");
  // The remote cache serializes thrown errors without their custom status.
  // Carry a confirmed absence as data and restore the SDK error outside it.
  try {
    const category = await getClient().categories.get(idOrPermalink, params, options);
    // Taxonomy changes less often than the prices and stock fetched separately.
    cacheLife("hours");
    return category;
  } catch (error) {
    if (error instanceof SpreeError && error.status === 404) {
      if (idOrPermalink === "tcg") cacheLife("hours");
      else cacheLife("tenMinutes");
      return null;
    }
    throw error;
  }
}

export async function getCategory(
  idOrPermalink: string,
  params?: { expand?: string[] },
) {
  const options = await getLocaleOptions();
  const category = await cachedGetCategory(idOrPermalink, params, options);
  if (!category)
    throw new SpreeError(
      { error: { code: "record_not_found", message: "Category not found" } },
      404,
    );
  return category;
}

/**
 * Persistent cached category products fetch. Cache key is derived from
 * all function arguments (categoryId, params, locale, country, userToken).
 * Guest users pass undefined so the cache entry is shared.
 */
async function cachedListCategoryProducts(
  categoryId: string,
  params: ProductListParams | undefined,
  options: { locale?: string; country?: string },
  userToken?: string,
  cacheVersion = CATEGORY_PRODUCTS_CACHE_VERSION,
) {
  "use cache: remote";
  void cacheVersion;
  if (userToken) cacheLife("catalogProducts");
  else cacheLife("catalogGuestProducts");
  cacheTag("products", `category-products:${categoryId}`);
  return getClient().products.list(
    { ...params, in_category: categoryId },
    { ...options, ...(userToken ? { token: userToken } : undefined) },
  );
}

export async function getCategoryProducts(
  categoryId: string,
  params?: ProductListParams,
) {
  const options = await getLocaleOptions();
  const userToken = await getAccessToken();
  return cachedListCategoryProducts(
    categoryId,
    params,
    options,
    userToken,
    CATEGORY_PRODUCTS_CACHE_VERSION,
  );
}
