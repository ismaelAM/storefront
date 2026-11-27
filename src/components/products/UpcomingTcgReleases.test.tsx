import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { UpcomingTcgReleases } from "./UpcomingTcgReleases";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string, values?: { title: string }) =>
    values?.title ?? key,
}));

describe("TCG release announcements", () => {
  it("shows a relevant launch and a consultation link for its game", async () => {
    const section = await UpcomingTcgReleases({
      locale: "es",
      now: new Date("2026-11-27T12:00:00Z"),
      gamePath: "tcg/one-piece",
    });
    const html = renderToStaticMarkup(section);
    expect(html).toContain("East Blue (EB-06)");
    expect(html).toContain('dateTime="2027-01-29"');
    expect(html).toContain("mailto:ayuda@bisontcg.com?subject=East%20Blue");
    expect(html).not.toContain("Glorious Victors");
  });

  it("retires a launch after its calendar day in Madrid", async () => {
    const section = await UpcomingTcgReleases({
      locale: "es",
      now: new Date("2026-12-03T23:30:00Z"),
      gamePath: "tcg/yugioh",
    });
    expect(section).toBeNull();
  });

  it("lets an existing editor announcement take precedence", async () => {
    const section = await UpcomingTcgReleases({
      locale: "es",
      now: new Date("2026-11-27T12:00:00Z"),
      editorialContent: [{ type: "Banner", props: { id: "bison-upcoming-overview-20261127" } }],
    });
    expect(section).toBeNull();
  });
});
