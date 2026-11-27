import type { Data } from "@puckeditor/core";
import { getTranslations } from "next-intl/server";
import { tcgGameForPath } from "../../../supabase/functions/_shared/tcg-shop";

// Announced dates from Konami Europe, Bandai and Wizards. These entries are
// editorial listings. Spree alone controls inventory, orders and prices.
const releases = [
  { path: "tcg/yugioh", date: "2026-12-03", title: "Glorious Victors", detail: "gloriousVictors" },
  { path: "tcg/digimon", date: "2027-01-22", title: "Malevolent VII (EX-14)", detail: "malevolent" },
  { path: "tcg/one-piece", date: "2027-01-29", title: "East Blue (EB-06)", detail: "eastBlue" },
  { path: "tcg/mtg", date: "2027-02-05", title: "Nauctis", detail: "nauctis" },
] as const;

export async function UpcomingTcgReleases({
  locale,
  now,
  gamePath,
  editorialContent,
}: {
  locale: Locale;
  now: Date;
  gamePath?: string;
  editorialContent?: Data["content"];
}) {
  if (editorialContent?.some((block) => typeof block.props.id === "string" && block.props.id.startsWith("bison-upcoming-"))) {
    return null;
  }
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(now);
  const upcoming = releases.filter((release) => release.date >= day && (!gamePath || release.path === gamePath));
  if (!upcoming.length) return null;

  const t = await getTranslations({ locale, namespace: "tcgUpcoming" });
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });

  return (
    <section id="proximos" aria-labelledby="tcg-upcoming-title" className="container mx-auto scroll-mt-6 px-4 py-8 sm:px-6 lg:px-8">
      <h2 id="tcg-upcoming-title" className="text-2xl font-bold tracking-tight">{t("heading")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{t("availability")}</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {upcoming.map((release) => {
          const title = release.detail === "nauctis" ? t("nauctisTitle") : release.title;
          const email = `mailto:ayuda@bisontcg.com?subject=${encodeURIComponent(t("emailSubject", { title }))}`;
          return (
            <li key={release.title} className="rounded-lg border bg-card p-4 text-card-foreground">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>{tcgGameForPath(release.path)?.[1]}</span>
                <time dateTime={release.date}>{dateFormat.format(new Date(release.date))}</time>
              </div>
              <h3 className="mt-2 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t(release.detail)}</p>
              <a href={email} className="mt-3 inline-block text-sm font-medium underline underline-offset-4">
                {t("ask")}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
