import { SpreeError } from "@spree/sdk";
import { cacheLife } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ product: vi.fn(), category: vi.fn() }));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/lib/spree", () => ({
  DEFAULT_SURFACE: "dtc",
  cacheTagSuffix: (surface: string) => (surface === "dtc" ? "" : ":wholesale"),
  getAccessToken: async () => undefined,
  getLocaleOptions: async () => ({ country: "es", locale: "es" }),
  getClient: () => ({ categories: { get: api.category } }),
  getClientForSurface: () => ({ products: { get: api.product } }),
}));

import { cachedGetCategory, getCategory } from "./categories";
import { cachedGetProduct, getProduct } from "./products";

beforeEach(() => vi.resetAllMocks());

// A thrown SDK error loses custom status/code fields across the remote cache.
// A confirmed absence must cross that boundary as data; request wrappers retain
// the existing status404 API for page, metadata and legacy redirect callers.
describe.each([
  {
    name: "category",
    fetch: api.category,
    cached: () =>
      cachedGetCategory("retired", undefined, { country: "es", locale: "es" }),
    read: () => getCategory("retired"),
  },
  {
    name: "product",
    fetch: api.product,
    cached: () =>
      cachedGetProduct("retired", [], { country: "es", locale: "es" }, "dtc"),
    read: () => getProduct("retired"),
  },
  {
    name: "wholesale product",
    fetch: api.product,
    cached: () =>
      cachedGetProduct(
        "retired",
        [],
        { country: "es", locale: "es" },
        "wholesale",
        "buyer-token",
      ),
    read: () => getProduct("retired", undefined, "wholesale"),
  },
])("$name absence at the remote cache boundary", ({ fetch, cached, read }) => {
  it("transports an upstream404 as null and restores status404 outside the cache", async () => {
    fetch.mockRejectedValue(
      new SpreeError(
        { error: { code: "record_not_found", message: "Missing" } },
        404,
      ),
    );
    await expect(cached()).resolves.toBeNull();
    await expect(read()).rejects.toMatchObject({ status: 404 });
  });
  it.each([
    401, 403, 500,
  ])("does not cache an upstream%s failure as absence", async (status) => {
    const error = new SpreeError(
      { error: { code: "api_failure", message: "Upstream failure" } },
      status,
    );
    fetch.mockRejectedValue(error);
    await expect(cached()).rejects.toBe(error);
    await expect(read()).rejects.toBe(error);
  });
  it("does not turn transport errors into missing resources", async () => {
    const error = new TypeError("fetch failed");
    fetch.mockRejectedValue(error);
    await expect(cached()).rejects.toBe(error);
  });
  it("preserves a successful resource across the cache and request wrappers", async () => {
    const resource = {
      id: "resource",
      name: "Existing",
      slug: "existing",
      permalink: "existing",
    };
    fetch.mockResolvedValue(resource);
    await expect(cached()).resolves.toBe(resource);
    await expect(read()).resolves.toBe(resource);
  });
});

describe("catalogue cache policy and customer pricing", () => {
  it("reuses category metadata longer and checks missing categories sooner", async () => {
    api.category.mockResolvedValueOnce({ id: "tcg-game" });
    await expect(getCategory("tcg/game")).resolves.toMatchObject({ id: "tcg-game" });
    expect(cacheLife).toHaveBeenLastCalledWith("hours");

    api.category.mockRejectedValueOnce(
      new SpreeError({ error: { code: "record_not_found", message: "Missing" } }, 404),
    );
    await expect(getCategory("tcg/future-game")).rejects.toMatchObject({ status: 404 });
    expect(cacheLife).toHaveBeenLastCalledWith("tenMinutes");
  });

  it("forwards sparse detail fields and relation expansions together", async () => {
    const resource = { id: "sample", name: "Cards" };
    api.product.mockResolvedValue(resource);
    await expect(getProduct("sample", {
      expand: ["variants"],
      fields: ["id", "name", "price"],
    })).resolves.toBe(resource);
    expect(api.product).toHaveBeenCalledExactlyOnceWith(
      "sample",
      { expand: ["variants"], fields: ["id", "name", "price"] },
      { country: "es", locale: "es" },
    );
  });

  it.each([
    {
      surface: "dtc" as const,
      token: undefined,
      profile: "catalogGuestProducts",
      price: "139.99",
    },
    {
      surface: "dtc" as const,
      token: "customer-jwt",
      profile: "catalogProducts",
      price: "129.99",
    },
    {
      surface: "wholesale" as const,
      token: "wholesale-jwt",
      profile: "catalogProducts",
      price: "99.99",
    },
    {
      surface: "wholesale" as const,
      token: undefined,
      profile: "catalogProducts",
      price: "139.99",
    },
  ])("keeps $surface/$token pricing in its own freshness policy", async ({
    surface,
    token,
    profile,
    price,
  }) => {
    api.product.mockImplementation(async (_id, _params, options) => ({
      price: {
        amount:
          options.token === "customer-jwt"
            ? "129.99"
            : options.token === "wholesale-jwt"
              ? "99.99"
              : "139.99",
        currency: "EUR",
      },
    }));
    const result = await cachedGetProduct(
      "stock-box",
      [],
      { country: "es", locale: "es" },
      surface,
      token,
    );
    expect(result?.price.amount).toBe(price);
    expect(cacheLife).toHaveBeenCalledWith(profile);
    expect(api.product).toHaveBeenCalledWith(
      "stock-box",
      { expand: [] },
      { country: "es", locale: "es", ...(token ? { token } : {}) },
    );
  });
});
