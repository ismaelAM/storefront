import type { Data } from "@puckeditor/core";
import { STORE_CONTACT } from "@/lib/constants/contact";
import { isSupplierPhotoPlaceholder } from "@/lib/utils/product-photo";

export interface OrderConsultation {
  description: string;
  href: string;
  label: string;
}

interface UnderOrderCard {
  slug: string;
  title: string;
  description: string;
  photo?: string;
}

const cardId = /^bison-upcoming-under-order-(\d+)$/;
const productPath = /^\/(?:[a-z]{2}\/[a-z]{2}\/)?products\/([a-z0-9-]+)$/;

/** Reuse the published product links and the photos already paired with them. */
export function readCategoryConsultations(data: Data) {
  const cards: UnderOrderCard[] = [];
  const consumed = new Set<number>();

  for (const [index, block] of data.content.entries()) {
    const id = typeof block.props.id === "string" && cardId.exec(block.props.id);
    if (block.type !== "Banner" || !id) continue;

    const { buttonUrl, title, text } = block.props;
    const slug = typeof buttonUrl === "string" && productPath.exec(buttonUrl)?.[1];
    if (!slug || typeof title !== "string" || !title.trim()) continue;

    const image = data.content[index - 1];
    const src = image?.props.src;
    const pairedPhoto =
      image?.type === "Image" &&
      image.props.id === `bison-photo-${id[1]}` &&
      typeof src === "string" &&
      src.startsWith("/_next/image?url=")
        ? src
        : undefined;

    // The first sentence describes the format. Current prices live in Spree.
    const description = typeof text === "string" ? text.split(". ", 1)[0] : "";
    const photo = isSupplierPhotoPlaceholder(pairedPhoto) ? undefined : pairedPhoto;
    cards.push({ slug, title, description, photo });
    consumed.add(index);
    if (pairedPhoto) consumed.add(index - 1);
  }

  return { cards, data: { ...data, content: data.content.filter((_, i) => !consumed.has(i)) } };
}

/** Promote the store's individual consultation block into the purchase panel. */
export function readProductConsultation(data: Data) {
  let consultation: OrderConsultation | undefined;
  const content = data.content.filter((block) => {
    const { id, text, buttonUrl, buttonText } = block.props;
    const channel = typeof buttonUrl === "string" ? buttonUrl.split("?", 1)[0] : null;
    if (
      block.type !== "ProductEditorial" ||
      typeof id !== "string" ||
      !(cardId.test(id) || /^bison-upcoming-product-(?:eb-06|op-19)$/.test(id)) ||
      typeof text !== "string" ||
      typeof buttonText !== "string" ||
      typeof buttonUrl !== "string" ||
      (channel !== STORE_CONTACT.whatsappHref && channel !== STORE_CONTACT.emailHref)
    ) return true;

    consultation ??= { description: text, href: buttonUrl, label: buttonText };
    return false;
  });
  return { consultation, data: { ...data, content } };
}
