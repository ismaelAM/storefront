import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/social/publication", () => ({
  runDailySocialPublication: vi.fn(async () => ({ status: "prepared" })),
}));
vi.mock("@/lib/social/data", () => ({
  hasCurrentDailyOfferRotation: vi.fn(async () => true),
}));

import { hasCurrentDailyOfferRotation } from "@/lib/social/data";
import { runDailySocialPublication } from "@/lib/social/publication";
import { GET } from "./route";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
describe("secured daily offer cron", () => {
  it("does not prepare without an exact server cron secret", async () => {
    vi.stubEnv("CRON_SECRET", "internal-secret");
    const cases: Record<string, string>[] = [
      {},
      { authorization: "Bearer wrong" },
      { cookie: "bison_shipping_ops=forged" },
    ];
    for (const headers of cases) {
      expect(
        (
          await GET(
            new Request("https://www.bisontcg.com/api/cron/offers", {
              headers,
            }),
          )
        ).status,
      ).toBe(401);
    }
    expect(hasCurrentDailyOfferRotation).not.toHaveBeenCalled();
    expect(runDailySocialPublication).not.toHaveBeenCalled();
  });
  it("prepares daily images with the configured bearer and disables caching", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-07T04:00:00Z"));
    vi.stubEnv("CRON_SECRET", "internal-secret");
    const result = await GET(
      new Request("https://www.bisontcg.com/api/cron/offers", {
        headers: { authorization: "Bearer internal-secret" },
      }),
    );
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ status: "prepared" });
    expect(result.headers.get("Cache-Control")).toBe("no-store");
    expect(hasCurrentDailyOfferRotation).toHaveBeenCalledWith("2026-11-07");
  });
  it.each([
    "2026-11-07T03:00:00Z",
    "2026-07-07T04:00:00Z",
    "2026-11-07T08:15:00Z",
    "2026-11-07T20:17:00Z",
    "2026-11-07T04:15:00Z",
  ])("skips the unused DST slot without touching the catalogue: %s", async (now) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(now));
    vi.stubEnv("CRON_SECRET", "internal-secret");
    const result = await GET(
      new Request("https://www.bisontcg.com/api/cron/offers", {
        headers: { authorization: "Bearer internal-secret" },
      }),
    );
    expect(await result.json()).toMatchObject({ status: "outside_window" });
    expect(hasCurrentDailyOfferRotation).not.toHaveBeenCalled();
    expect(runDailySocialPublication).not.toHaveBeenCalled();
  });
  it("uses the summer slot at 05:00 Madrid", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-07T03:00:00Z"));
    vi.stubEnv("CRON_SECRET", "internal-secret");
    await GET(
      new Request("https://www.bisontcg.com/api/cron/offers", {
        headers: { authorization: "Bearer internal-secret" },
      }),
    );
    expect(runDailySocialPublication).toHaveBeenCalledOnce();
    expect(hasCurrentDailyOfferRotation).toHaveBeenCalledWith("2026-07-07");
  });
  it.each(["05", "10", "13"])("accepts an early retry at minute %s", async (minute) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`2026-11-07T04:${minute}:00Z`));
    vi.stubEnv("CRON_SECRET", "internal-secret");
    await GET(
      new Request("https://www.bisontcg.com/api/cron/offers", {
        headers: { authorization: "Bearer internal-secret" },
      }),
    );
    expect(runDailySocialPublication).toHaveBeenCalledOnce();
  });

  it("waits for today's rotation without claiming or preparing a publication", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-07T04:00:00Z"));
    vi.stubEnv("CRON_SECRET", "internal-secret");
    vi.mocked(hasCurrentDailyOfferRotation).mockResolvedValueOnce(false);

    const response = await GET(
      new Request("https://www.bisontcg.com/api/cron/offers", {
        headers: { authorization: "Bearer internal-secret" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "waiting_for_rotation" });
    expect(runDailySocialPublication).not.toHaveBeenCalled();
  });
});
