import type { Data } from "@puckeditor/core";
import { describe, expect, it } from "vitest";
import { readCategoryConsultations, readProductConsultation } from "./under-order";

describe("published consultation content", () => {
  const photo = "/_next/image?url=fixture&w=384&q=75";
  const image = { type: "Image", props: { id: "bison-photo-1619", src: photo } };
  const banner = {
    type: "Banner",
    props: {
      id: "bison-upcoming-under-order-1619",
      title: "East Blue",
      text: "Caja en inglés. 100,00 €. Bajo pedido, sujeto a disponibilidad.",
      buttonUrl: "/es/es/products/east-blue",
    },
  };
  const unrelated = { type: "Image", props: { id: "editor-photo", src: "/banner.webp" } };
  const page = (content: Data["content"]) => ({ root: {}, content });

  it("pairs the exact image and preserves unrelated editorial blocks", () => {
    const result = readCategoryConsultations(page([unrelated, image, banner]));
    expect(result.cards).toEqual([
      { slug: "east-blue", title: "East Blue", description: "Caja en inglés", photo },
    ]);
    expect(result.data.content).toEqual([unrelated]);
  });

  it("keeps a legacy banner usable without appropriating a different image", () => {
    const result = readCategoryConsultations(page([unrelated, banner]));
    expect(result.cards[0]?.photo).toBeUndefined();
    expect(result.data.content).toEqual([unrelated]);
  });

  it("keeps the consultation while hiding a known supplier marker", () => {
    const source = "https://example.com/rails/recovery-dee9673ca7ee301c6276b342.webp";
    const supplierMarker = {
      ...image,
      props: { ...image.props, src: `/_next/image?url=${encodeURIComponent(source)}&w=384&q=75` },
    };
    const result = readCategoryConsultations(page([unrelated, supplierMarker, banner]));

    expect(result.cards[0]).toMatchObject({ slug: "east-blue", photo: undefined });
    expect(result.data.content).toEqual([unrelated]);
  });

  it("promotes a managed contact block without using unrelated editorial calls to action", () => {
    const contact = {
      type: "ProductEditorial",
      props: {
        id: "bison-upcoming-product-eb-06",
        text: "Consulta el plazo",
        buttonText: "WhatsApp",
        buttonUrl: "https://wa.me/34618444626?text=Consulta",
      },
    };
    const other = { ...contact, props: { ...contact.props, id: "editor-note" } };
    const result = readProductConsultation(page([contact, other]));
    expect(result.consultation).toEqual({
      description: "Consulta el plazo",
      label: "WhatsApp",
      href: contact.props.buttonUrl,
    });
    expect(result.data.content).toEqual([other]);
  });
});
