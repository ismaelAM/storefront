import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ProductPhotoPending } from "@/components/products/ProductPhotoPending";
import type { readCategoryConsultations } from "@/lib/puck/under-order";

interface UnderOrderShelfProps {
  cards: ReturnType<typeof readCategoryConsultations>["cards"];
  basePath: string;
  locale: Locale;
}

export async function UnderOrderShelf({ cards, basePath, locale }: UnderOrderShelfProps) {
  const t = await getTranslations({ locale, namespace: "products" });

  return (
    <section id="bajo-pedido" aria-labelledby="under-order-title" className="mt-8 scroll-mt-24 border-t border-border pt-7 sm:mt-10 sm:pt-8">
      <h2 id="under-order-title" className="text-2xl font-bold tracking-tight text-foreground">
        {t("underOrder")}
      </h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{t("extendedFulfillment")}</p>
      <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 sm:gap-5">
        {cards.map(({ slug, title, description, photo }) => (
          <li key={slug} className="min-w-0">
            <Link
              href={`${basePath}/products/${slug}`}
              prefetch={false}
              className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {/* Published photo URLs are already optimized at 384 px. */}
              <div className="aspect-[4/3] bg-muted p-3 sm:p-4">
                {photo ? (
                  <img
                    src={photo}
                    alt=""
                    width={384}
                    height={288}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <ProductPhotoPending label={t("officialPhotoPending")} />
                )}
              </div>
              <div className="flex flex-1 flex-col p-3 sm:p-4">
                <h3 className="break-words font-semibold leading-snug text-foreground">{title}</h3>
                {description && <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">{description}</p>}
                <span className="mt-auto pt-3 text-xs font-semibold text-primary group-hover:underline sm:text-sm">
                  {t("consultAvailability")}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
