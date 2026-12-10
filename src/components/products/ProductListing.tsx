import type {
  PaginatedResponse,
  Product,
  ProductFiltersResponse,
  ProductListParams,
} from "@spree/sdk";
import { Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { type ReactElement, Suspense } from "react";
import { InfiniteProductList } from "@/components/products/InfiniteProductList";
import { ListingAnalytics } from "@/components/products/ListingAnalytics";
import { ListingFilterBar } from "@/components/products/ListingFilterBar";
import { ProductListingSkeleton } from "@/components/products/ProductListingSkeleton";
import { PRODUCT_LIST_FIELDS } from "@/lib/data/cached";
import {
  type ListingSearchParams,
  listingKey,
} from "@/lib/utils/listing-search-params";
import {
  buildProductQueryParams,
  wrapInRansackParams,
} from "@/lib/utils/product-query";

const PAGE_SIZE = 12;

interface ProductListingProps {
  state: ListingSearchParams;
  basePath: string;
  currency?: string;
  locale: Locale;
  listId: string;
  listName: string;
  categoryId?: string;
  /** Extra params always merged into the products list fetch (e.g. in_category). */
  baseParams?: ProductListParams;
  availableOnly?: boolean;
  hideAvailability?: boolean;
  hideOptionFilters?: boolean;
  /**
   * Server action fetching a page of products. Must be a server action
   * reference (not an inline closure) so it can be passed to the client
   * InfiniteProductList island for subsequent load-more calls.
   */
  fetchProducts: (
    params: ProductListParams,
  ) => Promise<PaginatedResponse<Product>>;
  /** Fetcher for the facet data (filters + sort options). Server-only. */
  fetchFilters: (
    params: Record<string, unknown>,
  ) => Promise<ProductFiltersResponse>;
  /** Shown when the fetch returns zero results. */
  emptyMessage?: string;
  heading?: string;
  /** Category landings can present their own collection below an empty list. */
  hideWhenEmpty?: boolean;
}

/**
 * Server-rendered product listing. Fetches products + facet data in
 * parallel inside a Suspense boundary so the surrounding shell (header,
 * breadcrumbs, banner) can stream immediately.
 *
 * Filter / sort / query state lives in the URL via ListingSearchParams.
 * Click handlers in the filter bar write to the URL with router.push
 * inside a startTransition, which triggers a soft navigation and
 * re-runs this server component.
 *
 * The Suspense boundary is intentionally NOT keyed on listing state.
 * On first load the fallback shows the skeleton, but on subsequent
 * filter / sort / query changes useTransition keeps the previous tree
 * visible while the new server render resolves — the filter bar and
 * grid then swap atomically, without flashing a skeleton in between.
 *
 * Pagination uses infinite scroll: the server renders page 1, and
 * the client InfiniteProductList island fetches subsequent pages via
 * the same server action on scroll. The island is keyed on the full
 * listing state so every filter / sort / query change remounts it
 * with the new server-provided page 1, atomically replacing the old
 * grid without any loading fallback being shown.
 */
export function ProductListing(props: ProductListingProps): ReactElement {
  return (
    <Suspense fallback={<ProductListingSkeleton />}>
      <ProductListingInner {...props} />
    </Suspense>
  );
}

async function ProductListingInner({
  state,
  basePath,
  currency,
  locale,
  listId,
  listName,
  categoryId,
  baseParams,
  availableOnly,
  hideAvailability,
  hideOptionFilters,
  fetchProducts,
  fetchFilters,
  emptyMessage,
  heading,
  hideWhenEmpty,
}: ProductListingProps): Promise<ReactElement | null> {
  const showAvailability = !availableOnly && !hideAvailability;
  const activeFilters = {
    ...state.filters,
    availability: showAvailability ? state.filters.availability : undefined,
    optionValues: hideOptionFilters ? [] : state.filters.optionValues,
  };
  const queryParams = buildProductQueryParams(activeFilters, state.query);
  const availabilityParams = availableOnly ? { in_stock: true } : {};

  // Base SDK list params for the current filter/sort/query state.
  // The client island reuses this when fetching subsequent pages.
  //
  // `fields` is applied LAST so neither `queryParams` nor `baseParams`
  // can accidentally override the listing field set. This
  // restricts the payload to what <ProductCard> and listing analytics
  // actually read — shrinking the cached entry, the RSC→client
  // serialization, and the streaming HTML.
  const listParams: ProductListParams = {
    limit: PAGE_SIZE,
    ...queryParams,
    ...baseParams,
    ...availabilityParams,
    fields: PRODUCT_LIST_FIELDS,
  };

  // Filters fetch: Ransack-wrapped with the same active filter
  // context, so facet counts reflect the user's current selection.
  // Sort is stripped because facet counts are independent of sort
  // order — keeping it in the args would bust the cache on every
  // sort change for no functional reason.
  const { sort: _sort, ...filterQueryParams } = queryParams;
  const filterFetchParams = wrapInRansackParams({
    ...filterQueryParams,
    ...baseParams,
    ...availabilityParams,
  });

  // Products fetch intentionally un-caught: a failure here is a real
  // error (backend down, bad params) and should bubble to the route
  // error boundary rather than masquerade as a legitimate empty
  // results page. Filters fetch is cosmetic (facet counts) so we fall
  // back to a bare filter bar on failure.
  const loadFilters = () =>
    fetchFilters(filterFetchParams).catch((error) => {
      console.error("ProductListing: filters fetch failed", error);
      return null;
    });
  const productsRequest = fetchProducts({ ...listParams, page: 1 });
  // An empty stock section is omitted when a category has its own editorial
  // selection. Loading filter facets for that section would be a wasted call.
  const filtersRequest = hideWhenEmpty
    ? productsRequest.then(({ data }) => data.length > 0 ? loadFilters() : null)
    : loadFilters();
  const [productsResponse, filtersResponse] = await Promise.all([productsRequest, filtersRequest]);

  const products = productsResponse.data;
  const totalCount = productsResponse.meta.count;
  const totalPages = productsResponse.meta.pages;

  const hasResults = products.length > 0;
  if (!hasResults && hideWhenEmpty) return null;
  const t = await getTranslations({ locale, namespace: "products" });
  const visibleFilters = filtersResponse && {
    ...filtersResponse,
    filters: filtersResponse.filters.filter((filter) => {
      if (filter.type === "availability") return showAvailability;
      if (filter.type === "option") return !hideOptionFilters;
      return true;
    }),
  };

  return (
    <>
      {heading && <h2 className="mb-3 text-2xl font-bold tracking-tight text-foreground">{heading}</h2>}
      <ListingFilterBar
        filtersData={visibleFilters}
        activeFilters={activeFilters}
        totalCount={totalCount}
      />

      {hasResults ? (
        <>
          <InfiniteProductList
            // Remount on any filter / sort / query change so the
            // island picks up the new initialProducts and resets its
            // accumulated scroll state. The swap is atomic — because
            // the surrounding Suspense boundary isn't keyed and the
            // new instance mounts with products already populated,
            // the user sees the grid update in place with no loading
            // fallback shown.
            key={listingKey(state)}
            initialProducts={products}
            initialPage={1}
            totalPages={totalPages}
            listParams={listParams}
            fetchPage={fetchProducts}
            basePath={basePath}
            categoryId={categoryId}
            listId={listId}
            listName={listName}
            currency={currency}
          />
          <ListingAnalytics
            products={products}
            listId={listId}
            listName={listName}
            query={state.query}
            currency={currency}
            stateKey={listingKey(state)}
          />
        </>
      ) : (
        <div className="text-center py-12">
          <Search
            className="mx-auto h-12 w-12 text-gray-400"
            strokeWidth={1.5}
          />
          <h3 className="mt-4 text-lg font-medium text-gray-900">
            {t("noProductsFound")}
          </h3>
          <p className="mt-2 text-gray-500">
            {emptyMessage ?? t("tryAdjustingFilters")}
          </p>
        </div>
      )}
    </>
  );
}
