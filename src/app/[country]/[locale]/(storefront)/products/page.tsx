import {
  TCG_CATALOG_TAG,
  TCG_UNDER_ORDER_TAG,
} from "../../../../../../supabase/functions/_shared/tcg-shop";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ProductListing } from "@/components/products/ProductListing";
import { resolveCurrency } from "@/lib/data/markets";
import { getProductFilters, getProducts } from "@/lib/data/products";
import { generateProductsMetadata } from "@/lib/metadata/products";
import { parseListingSearchParams } from "@/lib/utils/listing-search-params";
import { catalogHref, readCatalogScope } from "@/lib/utils/product-search";

interface ProductsPageProps {
  params: Promise<{
    country: string;
    locale: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: ProductsPageProps): Promise<Metadata> {
  const { country, locale } = await params;
  return generateProductsMetadata({ country, locale });
}

export default async function ProductsPage({
  params,
  searchParams,
}: ProductsPageProps) {
  const { country, locale } = await params;
  const rawSearchParams = await searchParams;
  const basePath = `/${country}/${locale}`;
  const currency = await resolveCurrency(country);

  const listingState = parseListingSearchParams(rawSearchParams);
  const query = listingState.query;
  const scope = readCatalogScope(rawSearchParams.scope);
  const underOrder = scope === "under-order";

  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "products",
  });

  const listId = underOrder ? "under-order-catalog" : query ? "search-results" : "all-products";
  const listName = underOrder ? "Under Order" : query ? "Search Results" : "All Products";

  if (underOrder && !query && !listingState.filters.sortBy) {
    listingState.filters.sortBy = "-available_on";
  }

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        {query ? (
          <h1 className="text-3xl font-bold text-gray-900">
            {t("searchResultsFor", { query })}
          </h1>
        ) : (
          <h1 className="text-3xl font-bold text-gray-900">
            {t("allProducts")}
          </h1>
        )}
      </div>

      <nav aria-label={t("availability")} className="mb-4 flex flex-wrap gap-2">
        {(["stock", "under-order"] as const).map((option) => (
          <Link
            key={option}
            href={catalogHref(basePath, option, query)}
            prefetch={false}
            aria-current={option === scope ? "page" : undefined}
            className={option === scope
              ? "rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              : "rounded-full border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"}
          >
            {t(option === "stock" ? "inStock" : "underOrder")}
          </Link>
        ))}
      </nav>
      {underOrder && (
        <p className="mb-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          {t("underOrderHelp")}
        </p>
      )}
      <ProductListing
        key={scope}
        state={listingState}
        basePath={basePath}
        currency={currency}
        locale={locale as Locale}
        listId={listId}
        listName={listName}
        baseParams={{ tags_name_in: [underOrder ? TCG_UNDER_ORDER_TAG : TCG_CATALOG_TAG] }}
        availableOnly={!underOrder}
        hideAvailability
        hideOptionFilters={underOrder}
        fetchProducts={getProducts}
        fetchFilters={getProductFilters}
        emptyMessage={
          query ? t("noMatchingProducts", { query }) : t("tryAdjustingFilters")
        }
      />
    </div>
  );
}
