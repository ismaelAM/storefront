/** Keep equivalent searches on one cache key and bound the upstream query. */
export function normalizeProductSearch(value: string | undefined): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, 120).trimEnd();
}

export type CatalogScope = "stock" | "under-order";

export function readCatalogScope(value: string | string[] | undefined): CatalogScope {
  const first = Array.isArray(value) ? value[0] : value;
  return first === "under-order" ? "under-order" : "stock";
}

export function catalogHref(basePath: string, scope: CatalogScope, query?: string): string {
  const params = new URLSearchParams();
  if (scope === "under-order") params.set("scope", scope);
  if (query) params.set("q", query);
  const search = params.toString();
  return `${basePath}/products${search ? `?${search}` : ""}`;
}
