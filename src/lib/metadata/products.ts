import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

interface ProductsMetadataParams {
  country: string;
  locale: string;
}

export async function generateProductsMetadata({
  country,
  locale,
}: ProductsMetadataParams): Promise<Metadata> {
  void country;
  const t = await getTranslations({ locale: locale as Locale, namespace: "products" });
  const title = t("allProducts");
  const description = t("browseCollection");

  return {
    title,
    description,
    robots: {
      index: false,
      follow: true,
    },
    openGraph: {
      title,
      description,
      type: "website",
    },
  };
}
