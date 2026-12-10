import { describe, expect, it, vi } from "vitest";
import { ProductListing } from "@/components/products/ProductListing";
import ProductsPage from "./page";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));
vi.mock("@/lib/data/markets", () => ({ resolveCurrency: async () => "EUR" }));
vi.mock("@/lib/data/products", () => ({
  getProducts: vi.fn(),
  getProductFilters: vi.fn(),
}));
vi.mock("@/components/products/ProductListing", () => ({ ProductListing: () => null }));

describe("public catalog selection", () => {
  const params = Promise.resolve({ country: "es", locale: "es" });

  it.each([
    [undefined, "/es/es/products?scope=under-order&q=Nauctis", true, "bison-tcg-catalog"],
    ["under-order", "/es/es/products?q=Nauctis", false, "bison-tcg-under-order"],
    ["unknown", "/es/es/products?scope=under-order&q=Nauctis", true, "bison-tcg-catalog"],
  ] as const)("preserves the query across catalog views for scope %s", async (scope, otherHref, availableOnly, tag) => {
    const tree = await ProductsPage({
      params,
      searchParams: Promise.resolve({ scope, q: "Nauctis" }),
    });
    const children = tree.props.children;
    const navigation = children.find((child: { type?: string }) => child?.type === "nav");
    const listing = children.find((child: { type?: unknown }) => child?.type === ProductListing);
    expect(navigation.props.children.map((link: { props: { href: string } }) => link.props.href)).toContain(otherHref);
    expect(listing.props).toMatchObject({
      availableOnly,
      hideAvailability: true,
      hideOptionFilters: scope === "under-order",
      baseParams: { tags_name_in: [tag] },
      state: { query: "Nauctis" },
    });
  });

  it("shows recently added references first without overriding a chosen sort", async () => {
    const renderListing = async (sort?: string) => {
      const tree = await ProductsPage({
        params,
        searchParams: Promise.resolve({ scope: "under-order", sort }),
      });
      return tree.props.children.find((child: { type?: unknown }) => child?.type === ProductListing);
    };

    expect((await renderListing()).props.state.filters.sortBy).toBe("-available_on");
    expect((await renderListing("price")).props.state.filters.sortBy).toBe("price");
  });
});
