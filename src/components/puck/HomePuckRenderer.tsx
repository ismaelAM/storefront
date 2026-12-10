"use client";

import { Render } from "@puckeditor/core";
import type { Data } from "@puckeditor/core";
import type { Product } from "@spree/sdk";
import { PuckProductsProvider } from "@/components/puck/PuckProductsContext";
import { enhancedConfig } from "@/puck/enhanced-config";

interface HomePuckRendererProps {
  products: Product[];
  catalogProducts?: Product[];
  basePath: string;
  data: Data;
}

export function HomePuckRenderer({
  products,
  catalogProducts,
  basePath,
  data,
}: HomePuckRendererProps) {
  const hasOffers = products.some((product) => !product.preorder);
  const hasPreorders = products.some((product) => product.preorder);
  const content = data.content.filter((block) => {
    if (block.type !== "ProductGrid") return true;
    if (block.props.productFilter === "sale") return hasOffers;
    if (block.props.productFilter === "preorder") return hasPreorders;
    return true;
  });

  return (
    <PuckProductsProvider products={products} catalogProducts={catalogProducts} basePath={basePath}>
      <Render config={enhancedConfig} data={{ ...data, content }} />
    </PuckProductsProvider>
  );
}
